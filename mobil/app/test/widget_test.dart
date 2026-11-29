import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kvb_status_app/app.dart';
import 'package:kvb_status_app/core/auth/auth_controller.dart';
import 'package:kvb_status_app/core/auth/auth_service.dart';
import 'package:kvb_status_app/core/auth/mock_auth_service.dart';
import 'package:kvb_status_app/core/disruptions/disruption.dart';
import 'package:kvb_status_app/core/disruptions/mock_disruption_service.dart';

void main() {
  AuthController buildController() =>
      AuthController(MockAuthService(latency: Duration.zero));

  Widget buildApp({DisruptionService? service}) => KvbStatusApp(
        authController: buildController(),
        disruptionService:
            service ?? MockDisruptionService(latency: Duration.zero),
      );

  Future<void> login(WidgetTester tester) async {
    await tester.enterText(find.byType(TextFormField).at(0), 'praxis');
    await tester.enterText(find.byType(TextFormField).at(1), 'praxis');
    await tester.tap(find.widgetWithText(FilledButton, 'Anmelden'));
    await tester.pumpAndSettle();
  }

  Future<void> reportPower(WidgetTester tester) async {
    await tester.tap(find.text('Störung melden'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Stromausfall'));
    await tester.pump();
    await tester.tap(find.text('An die KVB senden'));
    await tester.pumpAndSettle();
  }

  testWidgets('Login öffnet den Praxis-Screen ohne Status-Buttons',
      (tester) async {
    await tester.pumpWidget(buildApp());
    await tester.pumpAndSettle();
    expect(find.text('Demo-Zugang: praxis / praxis'), findsOneWidget);

    await login(tester);

    expect(find.text('Praxis Dr. Huber'), findsOneWidget);
    expect(find.text('Umfragen der KVB'), findsOneWidget);
    expect(find.text('Meldungen der KVB'), findsOneWidget);
    expect(find.text('Störungen'), findsOneWidget);
    expect(find.text('Störung melden'), findsOneWidget);
    expect(find.text('Geöffnet'), findsNothing);
  });

  testWidgets('Sprache umschalten: DE → EN, auch nach dem Login',
      (tester) async {
    await tester.pumpWidget(buildApp());
    await tester.pumpAndSettle();

    await tester.tap(find.text('DE'));
    await tester.pumpAndSettle();
    expect(find.text('Sign in'), findsOneWidget);
    expect(find.text('Demo login: praxis / praxis'), findsOneWidget);

    await tester.enterText(find.byType(TextFormField).at(0), 'praxis');
    await tester.enterText(find.byType(TextFormField).at(1), 'praxis');
    await tester.tap(find.widgetWithText(FilledButton, 'Sign in'));
    await tester.pumpAndSettle();

    expect(find.text('KVB surveys'), findsOneWidget);
    expect(find.text('KVB messages'), findsOneWidget);
    expect(find.text('Report disruption'), findsOneWidget);
    expect(find.text('Archive'), findsOneWidget);

    // Zurück auf Deutsch.
    await tester.tap(find.text('EN'));
    await tester.pumpAndSettle();
    expect(find.text('Störung melden'), findsOneWidget);
  });

  testWidgets('Falsches Passwort zeigt Fehlermeldung', (tester) async {
    await tester.pumpWidget(buildApp());
    await tester.pumpAndSettle();

    await tester.enterText(find.byType(TextFormField).at(0), 'praxis');
    await tester.enterText(find.byType(TextFormField).at(1), 'falsch');
    await tester.tap(find.widgetWithText(FilledButton, 'Anmelden'));
    await tester.pumpAndSettle();

    expect(find.text('Benutzername oder Passwort ist falsch.'), findsOneWidget);
    expect(find.text('Störung melden'), findsNothing);
  });

  testWidgets('Störung melden: Art wählen, senden, erscheint auf dem Hauptscreen',
      (tester) async {
    await tester.pumpWidget(buildApp());
    await tester.pumpAndSettle();
    await login(tester);

    expect(find.text('Keine offenen Störungen.'), findsOneWidget);

    await reportPower(tester);

    expect(find.text('Störung „Stromausfall“ an die KVB gemeldet.'), findsOneWidget);
    // Neuester Eintrag in der Kachel „Störungen“.
    expect(find.text('Stromausfall'), findsOneWidget);
    expect(find.text('Keine offenen Störungen.'), findsNothing);
  });

  testWidgets('„Behoben“ erscheint erst nach einer Störung und schließt sie',
      (tester) async {
    await tester.pumpWidget(buildApp());
    await tester.pumpAndSettle();
    await login(tester);

    await tester.tap(find.text('Störungen'));
    await tester.pumpAndSettle();
    expect(find.text('Behoben'), findsNothing);
    await tester.pageBack();
    await tester.pumpAndSettle();

    await reportPower(tester);
    // Bestätigungs-SnackBar liegt kurz über der Kachel; warten, bis sie weg ist.
    await tester.pump(const Duration(seconds: 5));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Störungen'));
    await tester.pumpAndSettle();
    expect(find.text('Behoben'), findsOneWidget);

    await tester.tap(find.text('Behoben'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Ja, behoben'));
    await tester.pumpAndSettle();

    expect(find.text('„Stromausfall“ als behoben gemeldet.'), findsOneWidget);
    expect(find.text('Behoben'), findsNothing);
    expect(find.text('Keine offenen Störungen.'), findsOneWidget);

    // Behobene Störung steht im Archiv.
    await tester.pageBack();
    await tester.pumpAndSettle();
    await tester.tap(find.text('Archiv'));
    await tester.pumpAndSettle();
    expect(find.text('Stromausfall'), findsOneWidget);
    expect(find.textContaining('Störung behoben'), findsOneWidget);
  });

  testWidgets('Senden ist erst nach Wahl der Art möglich', (tester) async {
    await tester.pumpWidget(buildApp());
    await tester.pumpAndSettle();
    await login(tester);

    await tester.tap(find.text('Störung melden'));
    await tester.pumpAndSettle();

    final send = tester.widget<FilledButton>(
      find.ancestor(
        of: find.text('An die KVB senden'),
        matching: find.byWidgetPredicate((w) => w is FilledButton),
      ),
    );
    expect(send.onPressed, isNull);
  });

  testWidgets('Fehler beim Senden wird angezeigt, Screen bleibt offen',
      (tester) async {
    await tester.pumpWidget(buildApp(service: _FailingService()));
    await tester.pumpAndSettle();
    await login(tester);

    await reportPower(tester);

    expect(
      find.text('Server nicht erreichbar – Meldung nicht gesendet.'),
      findsOneWidget,
    );
    expect(find.text('An die KVB senden'), findsOneWidget);
  });

  testWidgets('Passt auf ein kleines Handy-Display', (tester) async {
    tester.view.physicalSize = const Size(360, 640);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    await tester.pumpWidget(buildApp());
    await tester.pumpAndSettle();
    await login(tester);
    await reportPower(tester);

    expect(find.text('Störung melden'), findsOneWidget);
  });
}

class _FailingService implements DisruptionService {
  @override
  Future<List<Disruption>> openDisruptions(AuthUser user) async => const [];

  @override
  Future<Disruption> report(
    AuthUser user, {
    required DisruptionKind kind,
    String? note,
  }) async =>
      throw const DisruptionException(
        'Server nicht erreichbar – Meldung nicht gesendet.',
      );

  @override
  Future<void> resolve(AuthUser user, String disruptionId) async {}

  @override
  Future<List<Disruption>> closedDisruptions(AuthUser user) async => const [];
}
