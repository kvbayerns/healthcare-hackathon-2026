import 'package:flutter_test/flutter_test.dart';
import 'package:kvb_status_app/core/auth/auth_service.dart';
import 'package:kvb_status_app/core/disruptions/disruption.dart';
import 'package:kvb_status_app/core/disruptions/mock_disruption_service.dart';

void main() {
  const user = AuthUser(id: 'praxis', displayName: 'Praxis Dr. Huber');

  test('Gemeldete Störung ist danach offen, neueste zuerst', () async {
    final service = MockDisruptionService(latency: Duration.zero);

    await service.report(user, kind: DisruptionKind.power);
    await service.report(user, kind: DisruptionKind.flood, note: 'Keller');

    final open = await service.openDisruptions(user);
    expect(open.map((d) => d.kind), [DisruptionKind.flood, DisruptionKind.power]);
    expect(open.first.note, 'Keller');
  });

  test('Behobene Störung ist nicht mehr offen', () async {
    final service = MockDisruptionService(latency: Duration.zero);
    final d = await service.report(user, kind: DisruptionKind.comms);

    await service.resolve(user, d.id);

    expect(await service.openDisruptions(user), isEmpty);
  });

  test('Unbekannte Art vom Server wird zu „Sonstiges“', () {
    final d = Disruption.fromJson({'id': 1, 'kind': 'earthquake'});
    expect(d.kind, DisruptionKind.other);
  });
}
