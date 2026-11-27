// Kleiner End-to-End-Check der Client-Klassen gegen das laufende Backend:
//
//   dart run tool/smoke_test.dart [http://localhost:8080/]
//
// Loggt sich ein, schickt eine PROBLEM-Meldung und listet sie wieder.
import 'dart:io';

import 'package:kvb_status_app/core/auth/auth_service.dart';
import 'package:kvb_status_app/core/auth/http_auth_service.dart';
import 'package:kvb_status_app/core/status/http_status_sender.dart';
import 'package:kvb_status_app/core/status/status_sender.dart';

Future<void> main(List<String> args) async {
  final baseUrl = Uri.parse(args.isEmpty ? 'http://localhost:8080/' : args.first);

  final authService = HttpAuthService(baseUrl: baseUrl);
  final login = await authService.signIn(username: 'admin', password: 'admin');

  switch (login) {
    case AuthFailure(:final message):
      stderr.writeln('Login fehlgeschlagen: $message');
      exit(1);
    case AuthSuccess(:final user):
      stdout.writeln('Login ok: ${user.displayName}, Rollen: ${user.roles}');
      final sender = HttpStatusSender(baseUrl: baseUrl);
      final result = await sender.send(
        user: user,
        kind: StatusKind.problem,
        note: 'Smoke-Test aus dem Flutter-Client',
      );
      if (!result.isSuccess) {
        stderr.writeln('Senden fehlgeschlagen: ${result.errorMessage}');
        exit(1);
      }
      stdout.writeln('Meldung gesendet um ${result.reportedAt}');
  }
}
