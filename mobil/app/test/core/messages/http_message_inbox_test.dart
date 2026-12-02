import 'dart:async';
import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:kvb_status_app/core/auth/auth_service.dart';
import 'package:kvb_status_app/core/messages/http_message_inbox.dart';
import 'package:kvb_status_app/core/messages/message_inbox.dart';

void main() {
  final baseUrl = Uri.parse('https://example.test/v1/');
  const user = AuthUser(id: '1', displayName: 'Praxis Müller', accessToken: 'token-123');
  const anonymous = AuthUser(id: '2', displayName: 'Praxis Müller');

  test('fetch decodes information and surveys with the practice and token headers', () async {
    http.Request? sent;
    final client = MockClient((request) async {
      sent = request;
      return http.Response(
        jsonEncode([
          {
            'id': 'info-1',
            'type': 'INFO',
            'title': 'Hinweis',
            'body': 'Änderung',
            'sentAt': '2026-11-27T10:15:00Z',
          },
          {
            'id': 'survey-1',
            'type': 'SURVEY',
            'title': 'Status?',
            'body': 'Bitte antworten',
            'sentAt': '2026-11-27T11:00:00Z',
            'options': ['Geöffnet', 'Geschlossen'],
            'answer': null,
          },
          {
            'id': 'survey-2',
            'type': 'SURVEY',
            'title': 'Schon beantwortet',
            'body': '',
            'sentAt': '2026-11-27T12:00:00Z',
            'options': ['Ja', 'Nein'],
            'answer': 'Ja',
          },
        ]),
        200,
        headers: {'content-type': 'application/json; charset=utf-8'},
      );
    });
    addTearDown(client.close);
    final inbox = HttpMessageInbox(baseUrl: baseUrl, client: client);
    final messages = await inbox.fetch(user);

    expect(sent!.method, 'GET');
    expect(sent!.url.toString(), 'https://example.test/v1/api/practice/messages');
    expect(sent!.headers['Accept'], 'application/json');
    expect(sent!.headers['X-Practice-Name'], 'Praxis%20M%C3%BCller');
    expect(sent!.headers['Authorization'], 'Bearer token-123');
    expect(messages, hasLength(3));
    expect(messages[0].id, 'info-1');
    expect(messages[0].kind, MessageKind.info);
    expect(messages[0].title, 'Hinweis');
    expect(messages[0].body, 'Änderung');
    expect(messages[0].sentAt.toUtc(), DateTime.utc(2026, 11, 27, 10, 15));
    expect(messages[0].needsAnswer, isFalse);
    expect(messages[1].kind, MessageKind.survey);
    expect(messages[1].options, ['Geöffnet', 'Geschlossen']);
    expect(messages[1].answer, isNull);
    expect(messages[1].needsAnswer, isTrue);
    expect(messages[2].answer, 'Ja');
    expect(messages[2].needsAnswer, isFalse);
  });

  for (final status in [200, 201, 204]) {
    test('answer posts an encoded ID and accepts HTTP $status', () async {
      http.Request? sent;
      final client = MockClient((request) async {
        sent = request;
        return http.Response('', status);
      });
      addTearDown(client.close);
      final inbox = HttpMessageInbox(baseUrl: baseUrl, client: client);
      await inbox.answer(user, 'survey/1 ?', 'Geöffnet');
      expect(sent!.method, 'POST');
      expect(sent!.url.toString(), 'https://example.test/v1/api/practice/messages/survey%2F1%20%3F/answers');
      expect(sent!.headers['Authorization'], 'Bearer token-123');
      expect(sent!.headers['X-Practice-Name'], 'Praxis%20M%C3%BCller');
      expect(sent!.headers['Content-Type'], 'application/json');
      expect(jsonDecode(sent!.body), {'answer': 'Geöffnet'});
    });
  }

  test('a user without a token sends only the practice identity', () async {
    http.Request? sent;
    final client = MockClient((request) async {
      sent = request;
      return http.Response('[]', 200);
    });
    addTearDown(client.close);
    final inbox = HttpMessageInbox(baseUrl: baseUrl, client: client);
    expect(await inbox.fetch(anonymous), isEmpty);
    expect(sent!.headers['X-Practice-Name'], 'Praxis%20M%C3%BCller');
    expect(sent!.headers.containsKey('Authorization'), isFalse);
  });

  for (final entry in <(int, String, bool)>[
    (401, 'Sitzung abgelaufen oder Zugang gesperrt.', true),
    (403, 'Keine Berechtigung.', false),
    (404, 'Nachricht nicht gefunden.', false),
    (500, 'Serverfehler (500) – bitte erneut versuchen.', false),
  ]) {
    test('HTTP ${entry.$1} is surfaced for fetch and answer', () async {
      final client = MockClient((_) async => http.Response('', entry.$1));
      addTearDown(client.close);
      final inbox = HttpMessageInbox(baseUrl: baseUrl, client: client);
      final error = isA<MessageInboxException>()
          .having((e) => e.message, 'message', entry.$2)
          .having((e) => e.isUnauthorized, 'isUnauthorized', entry.$3);
      await expectLater(inbox.fetch(user), throwsA(error));
      await expectLater(inbox.answer(user, 'm-1', 'Ja'), throwsA(error));
    });
  }

  for (final body in ['not json', '{"messages": []}']) {
    test('fetch rejects a malformed or non-list response: $body', () async {
      final client = MockClient((_) async => http.Response(body, 200));
      addTearDown(client.close);
      final inbox = HttpMessageInbox(baseUrl: baseUrl, client: client);
      await expectLater(
        inbox.fetch(user),
        throwsA(isA<MessageInboxException>().having(
          (e) => e.message, 'message', 'Unerwartete Antwort des Servers.',
        )),
      );
    });
  }

  for (final timedOut in [false, true]) {
    test('fetch and answer report ${timedOut ? 'timeouts' : 'network failures'}', () async {
      final client = MockClient((_) {
        if (timedOut) return Completer<http.Response>().future;
        throw http.ClientException('offline');
      });
      addTearDown(client.close);
      final inbox = HttpMessageInbox(baseUrl: baseUrl, client: client, timeout: Duration.zero);
      final error = isA<MessageInboxException>().having(
        (e) => e.message,
        'message',
        timedOut ? 'Zeitüberschreitung – Server nicht erreichbar.' : 'Server nicht erreichbar.',
      );
      await expectLater(inbox.fetch(user), throwsA(error));
      await expectLater(inbox.answer(user, 'm-1', 'Ja'), throwsA(error));
    });
  }
}
