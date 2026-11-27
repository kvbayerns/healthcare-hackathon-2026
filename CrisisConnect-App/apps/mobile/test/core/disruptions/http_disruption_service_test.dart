import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:kvb_status_app/core/auth/auth_service.dart';
import 'package:kvb_status_app/core/disruptions/disruption.dart';
import 'package:kvb_status_app/core/disruptions/http_disruption_service.dart';

void main() {
  const user = AuthUser(id: 'huber', displayName: 'Praxis Dr. Huber', accessToken: 'tok');

  /// Kleiner Server im Speicher mit denselben Regeln wie das Backend.
  MockClient fakeServer(List<http.Request> log) {
    final store = <Map<String, dynamic>>[];
    var next = 1;
    return MockClient((request) async {
      log.add(request);
      expect(request.headers['Authorization'], 'Bearer tok');
      final path = request.url.path;
      if (request.method == 'GET' && path == '/api/practice/disruptions') {
        final resolved = request.url.queryParameters['state'] == 'resolved';
        return http.Response(
            jsonEncode(store.where((d) => (d['resolvedAt'] != null) == resolved).toList()), 200,
            headers: {'content-type': 'application/json; charset=utf-8'});
      }
      if (request.method == 'POST' && path == '/api/practice/disruptions') {
        final body = jsonDecode(request.body) as Map<String, dynamic>;
        final d = {
          'id': '${next++}',
          'practiceName': 'Praxis Dr. Huber',
          'kind': body['kind'],
          'note': body['note'],
          'reportedAt': DateTime.now().toUtc().toIso8601String(),
          'resolvedAt': null,
        };
        store.insert(0, d);
        return http.Response(jsonEncode(d), 201, headers: {'content-type': 'application/json'});
      }
      final m = RegExp(r'^/api/practice/disruptions/(\w+)/resolve$').firstMatch(path);
      if (request.method == 'POST' && m != null) {
        final d = store.firstWhere((x) => x['id'] == m.group(1));
        d['resolvedAt'] = DateTime.now().toUtc().toIso8601String();
        return http.Response(jsonEncode(d), 200, headers: {'content-type': 'application/json'});
      }
      return http.Response('', 404);
    });
  }

  test('Störungen liegen auf dem Server: melden, auflisten, beheben', () async {
    final log = <http.Request>[];
    final service = HttpDisruptionService(baseUrl: Uri.parse('http://localhost:8080/'), client: fakeServer(log));

    final power = await service.report(user, kind: DisruptionKind.power, note: ' Keller ');
    await service.report(user, kind: DisruptionKind.flood);
    expect(power.kind, DisruptionKind.power);
    expect(power.note, 'Keller');

    final first = jsonDecode(log.first.body) as Map<String, dynamic>;
    expect(first['kind'], 'power');
    expect(first['note'], 'Keller');
    expect(first['clientId'], isNotEmpty, reason: 'damit der Server Wiederholungen nicht doppelt zählt');

    expect((await service.openDisruptions(user)).map((d) => d.kind), [DisruptionKind.flood, DisruptionKind.power]);
    await service.resolve(user, power.id);
    expect(log.last.url.path, '/api/practice/disruptions/${power.id}/resolve');
    expect((await service.openDisruptions(user)).single.kind, DisruptionKind.flood);
    expect((await service.closedDisruptions(user)).single.isResolved, isTrue);
  });

  test('401 meldet die App ab (gesperrt oder Token ungültig)', () async {
    final service = HttpDisruptionService(
      baseUrl: Uri.parse('http://localhost:8080/'),
      client: MockClient((_) async => http.Response('', 401)),
    );
    await expectLater(
      service.openDisruptions(user),
      throwsA(isA<DisruptionException>().having((e) => e.isUnauthorized, 'isUnauthorized', isTrue)),
    );
  });

  test('Server nicht erreichbar ergibt eine verständliche Meldung', () async {
    final service = HttpDisruptionService(
      baseUrl: Uri.parse('http://localhost:8080/'),
      client: MockClient((_) async => throw http.ClientException('offline')),
    );
    await expectLater(service.report(user, kind: DisruptionKind.other), throwsA(isA<DisruptionException>()));
  });
}
