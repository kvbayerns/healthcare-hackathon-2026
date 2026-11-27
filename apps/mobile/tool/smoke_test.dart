// Kleiner End-to-End-Check des Status-Clients gegen das laufende Backend:
//
//   dart run tool/smoke_test.dart [http://localhost:8080/]
//
// Schickt eine LIMITED-Meldung an POST /api/status. Das Backend hat noch
// keine Anmeldung, deshalb ohne Login mit einer synthetischen Demo-Praxis.
import 'dart:io';

import 'package:kvb_status_app/core/auth/auth_service.dart';
import 'package:kvb_status_app/core/status/http_status_sender.dart';
import 'package:kvb_status_app/core/status/status_sender.dart';

Future<void> main(List<String> args) async {
  final baseUrl = Uri.parse(args.isEmpty ? 'http://localhost:8080/' : args.first);

  const user = AuthUser(id: 'smoke', displayName: 'Smoke-Test Praxis (synthetic)');
  final sender = HttpStatusSender(baseUrl: baseUrl);
  final result = await sender.send(
    user: user,
    kind: StatusKind.limited,
    note: 'Smoke-Test aus dem Flutter-Client',
  );
  if (!result.isSuccess) {
    stderr.writeln('Senden fehlgeschlagen: ${result.errorMessage}');
    exit(1);
  }
  stdout.writeln('Meldung gesendet um ${result.reportedAt}');
}
