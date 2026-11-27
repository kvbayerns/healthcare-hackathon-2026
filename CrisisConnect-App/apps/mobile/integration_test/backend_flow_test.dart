// End-to-End-Test der App auf Simulator/Gerät.
//
//   flutter test integration_test/backend_flow_test.dart -d <simulator-id>
//
// Läuft mit Demo-Daten. Gegen ein Backend mit den Praxis-Endpunkten
// (laut API-Spezifikation) zusätzlich:
//   --dart-define=API_BASE_URL=http://localhost:8080/ --dart-define=PRACTICE_API=true
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:kvb_status_app/main.dart' as app;

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  testWidgets('Login, Störung melden, erscheint auf dem Hauptscreen',
      (tester) async {
    app.main();

    await _waitFor(tester, find.text('Anmelden'),
        timeout: const Duration(seconds: 20));

    await tester.enterText(find.byType(TextFormField).at(0), 'praxis');
    await tester.enterText(find.byType(TextFormField).at(1), 'praxis');
    await tester.tap(find.widgetWithText(FilledButton, 'Anmelden'));

    await _waitFor(tester, find.text('Störung melden'),
        timeout: const Duration(seconds: 20));

    await tester.tap(find.text('Störung melden'));
    await _waitFor(tester, find.text('Stromausfall'));
    await tester.tap(find.text('Stromausfall'));
    await tester.pump();
    await tester.tap(find.text('An die KVB senden'));

    await _waitFor(tester, find.text('Störung „Stromausfall“ an die KVB gemeldet.'));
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
