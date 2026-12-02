import 'dart:async';
import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:kvb_status_app/core/auth/auth_service.dart';
import 'package:kvb_status_app/core/disruptions/disruption.dart';
import 'package:kvb_status_app/core/disruptions/http_disruption_service.dart';

void main() {
  final baseUrl = Uri.parse('https://example.test/v1/');
  const user = AuthUser(id: '1', displayName: 'Praxis Müller', accessToken: 'token-123');
  const anonymous = AuthUser(id: '2', displayName: 'Praxis Müller');

  test('open and resolved lists use distinct queries and decode server values', () async {
    final requests = <http.Request>[];
    final client = MockClient((request) async {
      requests.add(request);
      if (request.url.queryParameters['state'] == 'open') {
        return http.Response(jsonEncode([
          {'id': 'd-1', 'kind': 'power', 'note': 'Keller', 'reportedAt': '2026-11-27T10:15:00Z', 'resolvedAt': null},
        ]), 200);
      }
      return http.Response(jsonEncode([
        {'id': 'd-2', 'kind': 'flood', 'reportedAt': '2026-11-27T09:00:00Z', 'resolvedAt': '2026-11-27T11:00:00Z'},
      ]), 200);
    });
    addTearDown(client.close);
    final service = HttpDisruptionService(baseUrl: baseUrl, client: client);
    final open = await service.openDisruptions(user);
    final closed = await service.closedDisruptions(anonymous);
    expect(requests.map((r) => r.method), ['GET', 'GET']);
    expect(requests.map((r) => r.url.toString()), [
      'https://example.test/v1/api/practice/disruptions?state=open',
      'https://example.test/v1/api/practice/disruptions?state=resolved',
    ]);
    expect(requests[0].headers['X-Practice-Name'], 'Praxis%20M%C3%BCller');
    expect(requests[0].headers['Authorization'], 'Bearer token-123');
    expect(requests[1].headers['X-Practice-Name'], 'Praxis%20M%C3%BCller');
    expect(requests[1].headers.containsKey('Authorization'), isFalse);
    expect(open.single.id, 'd-1');
    expect(open.single.kind, DisruptionKind.power);
    expect(open.single.note, 'Keller');
    expect(open.single.reportedAt.toUtc(), DateTime.utc(2026, 11, 27, 10, 15));
    expect(open.single.isResolved, isFalse);
    expect(closed.single.id, 'd-2');
    expect(closed.single.kind, DisruptionKind.flood);
    expect(closed.single.isResolved, isTrue);
    expect(closed.single.resolvedAt!.toUtc(), DateTime.utc(2026, 11, 27, 11));
  });

  test('report omits blank note and resolve encodes the disruption ID', () async {
    final requests = <http.Request>[];
    final client = MockClient((request) async {
      requests.add(request);
      if (requests.length == 1) {
        return http.Response('{"id":"a/1 ?","kind":"power","reportedAt":"2026-11-27T10:15:00Z"}', 201);
      }
      return http.Response('', 204);
    });
    addTearDown(client.close);
    final service = HttpDisruptionService(baseUrl: baseUrl, client: client);
    final reported = await service.report(user, kind: DisruptionKind.power, note: '   ');
    await service.resolve(user, reported.id);
    expect(reported.id, 'a/1 ?');
    expect(reported.kind, DisruptionKind.power);
    expect(reported.note, isNull);
    expect(requests[0].method, 'POST');
    expect(requests[0].url.toString(), 'https://example.test/v1/api/practice/disruptions');
    expect(requests[0].headers['Content-Type'], 'application/json');
    expect(requests[0].headers['Authorization'], 'Bearer token-123');
    final body = jsonDecode(requests[0].body) as Map<String, dynamic>;
    expect(body.keys, unorderedEquals(['kind', 'clientId']));
    expect(body['kind'], 'power');
    expect(body['clientId'], isA<String>().having((id) => id.isNotEmpty, 'isNotEmpty', isTrue));
    expect(requests[1].method, 'POST');
    expect(requests[1].url.toString(), 'https://example.test/v1/api/practice/disruptions/a%2F1%20%3F/resolve');
    expect(requests[1].headers['Authorization'], 'Bearer token-123');
  });

  for (final entry in <(int, String, bool)>[
    (401, 'Sitzung abgelaufen oder Zugang gesperrt.', true),
    (404, 'Störung nicht gefunden.', false),
    (500, 'Serverfehler (500) – bitte erneut versuchen.', false),
  ]) {
    test('HTTP ${entry.$1} is surfaced for list, report and resolve', () async {
      final client = MockClient((_) async => http.Response('', entry.$1));
      addTearDown(client.close);
      final service = HttpDisruptionService(baseUrl: baseUrl, client: client);
      final error = isA<DisruptionException>()
          .having((e) => e.message, 'message', entry.$2)
          .having((e) => e.isUnauthorized, 'isUnauthorized', entry.$3);
      await expectLater(service.openDisruptions(user), throwsA(error));
      await expectLater(service.report(user, kind: DisruptionKind.power), throwsA(error));
      await expectLater(service.resolve(user, 'd-1'), throwsA(error));
    });
  }

  test('invalid list and report responses produce a server response error', () async {
    final client = MockClient((request) async => http.Response(request.method == 'GET' ? '{}' : '[]', 200));
    addTearDown(client.close);
    final service = HttpDisruptionService(baseUrl: baseUrl, client: client);
    final error = isA<DisruptionException>().having(
      (e) => e.message, 'message', 'Unerwartete Antwort des Servers.',
    );
    await expectLater(service.openDisruptions(user), throwsA(error));
    await expectLater(service.report(user, kind: DisruptionKind.power), throwsA(error));
  });

  for (final timedOut in [false, true]) {
    test('list, report and resolve report ${timedOut ? 'timeouts' : 'network failures'}', () async {
      final client = MockClient((_) {
        if (timedOut) return Completer<http.Response>().future;
        throw http.ClientException('offline');
      });
      addTearDown(client.close);
      final service = HttpDisruptionService(baseUrl: baseUrl, client: client, timeout: Duration.zero);
      final error = isA<DisruptionException>().having(
        (e) => e.message,
        'message',
        timedOut ? 'Zeitüberschreitung – Server nicht erreichbar.' : 'Server nicht erreichbar – Meldung nicht gesendet.',
      );
      await expectLater(service.openDisruptions(user), throwsA(error));
      await expectLater(service.report(user, kind: DisruptionKind.power), throwsA(error));
      await expectLater(service.resolve(user, 'd-1'), throwsA(error));
    });
  }
}
