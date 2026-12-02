import 'dart:async';
import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:kvb_status_app/core/auth/auth_service.dart';
import 'package:kvb_status_app/core/status/http_status_sender.dart';
import 'package:kvb_status_app/core/status/status_sender.dart';

void main() {
  final baseUrl = Uri.parse('https://example.test/v1/');
  const user = AuthUser(id: '1', displayName: 'Praxis Müller', accessToken: 'token-123');

  for (final entry in <(StatusKind, String, int)>[
    (StatusKind.open, 'OPERATIONAL', 200),
    (StatusKind.limited, 'LIMITED', 201),
    (StatusKind.closed, 'CLOSED', 200),
  ]) {
    test('sends ${entry.$2} with a trimmed note and accepts HTTP ${entry.$3}', () async {
      http.Request? sent;
      final client = MockClient((request) async {
        sent = request;
        return http.Response('', entry.$3);
      });
      addTearDown(client.close);
      final sender = HttpStatusSender(baseUrl: baseUrl, client: client);
      final before = DateTime.now();
      final result = await sender.send(user: user, kind: entry.$1, note: '  Notdienst  ');
      final after = DateTime.now();

      expect(sent!.method, 'POST');
      expect(sent!.url.toString(), 'https://example.test/v1/api/status');
      expect(sent!.headers['Content-Type'], 'application/json');
      expect(sent!.headers['Accept'], 'application/json');
      expect(sent!.headers['Authorization'], 'Bearer token-123');
      expect(jsonDecode(sent!.body), {
        'practiceName': 'Praxis Müller',
        'status': entry.$2,
        'message': 'Notdienst',
      });
      expect(result.isSuccess, isTrue);
      expect(result.errorMessage, isNull);
      expect(result.isUnauthorized, isFalse);
      expect(result.reportedAt, isNotNull);
      expect(result.reportedAt!.isBefore(before), isFalse);
      expect(result.reportedAt!.isAfter(after), isFalse);
    });
  }

  for (final note in <String?>[null, '   ']) {
    test('omits empty note and token when sending anonymously (note: $note)', () async {
      http.Request? sent;
      final client = MockClient((request) async {
        sent = request;
        return http.Response('', 201);
      });
      addTearDown(client.close);
      final sender = HttpStatusSender(baseUrl: baseUrl, client: client);
      final result = await sender.send(
        user: const AuthUser(id: '2', displayName: 'Praxis', accessToken: ''),
        kind: StatusKind.open,
        note: note,
      );
      expect(result.isSuccess, isTrue);
      expect(sent!.headers.containsKey('Authorization'), isFalse);
      expect(jsonDecode(sent!.body), {'practiceName': 'Praxis', 'status': 'OPERATIONAL'});
    });
  }

  for (final entry in <(int, String, bool)>[
    (401, 'Sitzung abgelaufen oder Zugang gesperrt.', true),
    (403, 'Keine Berechtigung für diese Meldung.', false),
    (404, 'Serverfehler (404) – bitte erneut versuchen.', false),
    (500, 'Serverfehler (500) – bitte erneut versuchen.', false),
  ]) {
    test('HTTP ${entry.$1} is returned as a failure', () async {
      final client = MockClient((_) async => http.Response('', entry.$1));
      addTearDown(client.close);
      final sender = HttpStatusSender(baseUrl: baseUrl, client: client);
      final result = await sender.send(user: user, kind: StatusKind.closed);
      expect(result.isSuccess, isFalse);
      expect(result.reportedAt, isNull);
      expect(result.errorMessage, entry.$2);
      expect(result.isUnauthorized, entry.$3);
    });
  }

  for (final timedOut in [false, true]) {
    test('reports ${timedOut ? 'timeout' : 'network failure'} without success', () async {
      final client = MockClient((_) {
        if (timedOut) return Completer<http.Response>().future;
        throw http.ClientException('offline');
      });
      addTearDown(client.close);
      final sender = HttpStatusSender(baseUrl: baseUrl, client: client, timeout: Duration.zero);
      final result = await sender.send(user: user, kind: StatusKind.open);
      expect(result.isSuccess, isFalse);
      expect(result.reportedAt, isNull);
      expect(result.isUnauthorized, isFalse);
      expect(result.errorMessage, timedOut
          ? 'Zeitüberschreitung – Server nicht erreichbar.'
          : 'Server nicht erreichbar – Meldung nicht gesendet.');
    });
  }
}
