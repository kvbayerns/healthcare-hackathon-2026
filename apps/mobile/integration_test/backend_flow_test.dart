// End-to-End-Test gegen das laufende Quarkus-Backend.
//
// Voraussetzung: Backend läuft (cd ../status-backend && ./mvnw quarkus:dev)
//
//   flutter test integration_test/backend_flow_test.dart \
//     -d <simulator-id> \
//     --dart-define=AUTH_BASE_URL=http://localhost:8080/
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:integration_test/integration_test.dart';
import 'package:kvb_status_app/main.dart' as app;

const _backend = 'http://localhost:8080/';

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  testWidgets('Login und Statusmeldung landen im Backend', (tester) async {
    app.main();

    await _waitFor(tester, find.text('Anmelden'), timeout: const Duration(seconds: 20));

    await tester.enterText(find.byType(TextFormField).at(0), 'admin');
    await tester.enterText(find.byType(TextFormField).at(1), 'admin');
    await tester.tap(find.widgetWithText(FilledButton, 'Anmelden'));

    // Login geht über echtes HTTP gegen Quarkus.
    await _waitFor(
      tester,
      find.widgetWithText(FilledButton, 'Problem'),
      timeout: const Duration(seconds: 20),
    );

    final before = await _reportCount();
    await tester.tap(find.widgetWithText(FilledButton, 'OK'));
    await _waitFor(tester, find.text('OK wurde gemeldet.'));

    final after = await _reportCount();
    expect(after, before + 1, reason: 'Backend muss die Meldung erhalten haben');
  });
}

Future<void> _waitFor(
  WidgetTester tester,
  Finder finder, {
  Duration timeout = const Duration(seconds: 10),
}) async {
  final deadline = DateTime.now().add(timeout);
  while (DateTime.now().isBefore(deadline)) {
    await tester.pump(const Duration(milliseconds: 100));
    if (finder.evaluate().isNotEmpty) return;
    await Future<void>.delayed(const Duration(milliseconds: 100));
  }
  throw TestFailure('Nicht gefunden innerhalb $timeout: $finder');
}

Future<int> _reportCount() async {
  final base = Uri.parse(_backend);
  final login = await http.post(
    base.resolve('auth/login'),
    headers: {'Content-Type': 'application/json'},
    body: jsonEncode({'username': 'admin', 'password': 'admin'}),
  );
  final token = (jsonDecode(login.body) as Map<String, dynamic>)['accessToken'];

  final response = await http.get(
    base.resolve('statuses?limit=100'),
    headers: {'Authorization': 'Bearer $token'},
  );
  return (jsonDecode(response.body) as List<dynamic>).length;
}
