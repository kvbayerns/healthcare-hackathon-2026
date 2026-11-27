import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:kvb_status_app/core/auth/auth_service.dart';
import 'package:kvb_status_app/core/disruptions/disruption.dart';
import 'package:kvb_status_app/core/disruptions/http_disruption_service.dart';

void main() {
  const user = AuthUser(id: 'praxis', displayName: 'Praxis Dr. Huber');

  test('Störung und Behebung gehen als Status-Report an POST /api/status',
      () async {
    final sent = <Map<String, dynamic>>[];
    final client = MockClient((request) async {
      expect(request.method, 'POST');
      expect(request.url.path, '/api/status');
      sent.add(jsonDecode(request.body) as Map<String, dynamic>);
      return http.Response('{}', 201);
    });
    final service = HttpDisruptionService(
      baseUrl: Uri.parse('http://localhost:8080/'),
      client: client,
    );

    final power =
        await service.report(user, kind: DisruptionKind.power, note: 'Keller');
    final water = await service.report(user, kind: DisruptionKind.flood);
    await service.resolve(user, power.id);
    await service.resolve(user, water.id);

    expect(sent.map((b) => b['status']),
        ['LIMITED', 'LIMITED', 'LIMITED', 'OPERATIONAL']);
    expect(sent.first['practiceName'], 'Praxis Dr. Huber');
    expect(sent.first['message'], 'Störung: Stromausfall – Keller');
    expect(sent[2]['message'], contains('Weiter offen: Hochwasser'));
    expect(await service.openDisruptions(user), isEmpty);
    expect((await service.closedDisruptions(user)).length, 2);
  });
}
