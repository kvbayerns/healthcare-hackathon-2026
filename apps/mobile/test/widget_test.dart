import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kvb_status_app/app.dart';
import 'package:kvb_status_app/core/auth/auth_controller.dart';
import 'package:kvb_status_app/core/auth/auth_service.dart';
import 'package:kvb_status_app/core/auth/mock_auth_service.dart';
import 'package:kvb_status_app/core/status/status_sender.dart';

void main() {
  AuthController buildController() =>
      AuthController(MockAuthService(latency: Duration.zero));

  Future<void> login(WidgetTester tester) async {
    await tester.enterText(find.byType(TextFormField).at(0), 'admin');
    await tester.enterText(find.byType(TextFormField).at(1), 'admin');
    await tester.tap(find.widgetWithText(FilledButton, 'Anmelden'));
    await tester.pumpAndSettle();
  }

  testWidgets('Login mit admin/admin öffnet den Status-Screen', (tester) async {
    await tester.pumpWidget(KvbStatusApp(authController: buildController()));
    await tester.pumpAndSettle();

    expect(find.text('Anmelden'), findsOneWidget);

    await login(tester);

    expect(find.widgetWithText(FilledButton, 'Geöffnet'), findsOneWidget);
    expect(find.widgetWithText(FilledButton, 'Geschlossen'), findsOneWidget);
    expect(find.text('Demo Administrator'), findsOneWidget);
    // Rolle aus dem Login wird angezeigt.
    expect(find.text('Administrator'), findsOneWidget);
  });

  testWidgets('Falsches Passwort zeigt Fehlermeldung', (tester) async {
    await tester.pumpWidget(KvbStatusApp(authController: buildController()));
    await tester.pumpAndSettle();

    await tester.enterText(find.byType(TextFormField).at(0), 'admin');
    await tester.enterText(find.byType(TextFormField).at(1), 'falsch');
    await tester.tap(find.widgetWithText(FilledButton, 'Anmelden'));
    await tester.pumpAndSettle();

    expect(find.text('Benutzername oder Passwort ist falsch.'), findsOneWidget);
    expect(find.widgetWithText(FilledButton, 'Geöffnet'), findsNothing);
  });

  testWidgets('Geöffnet-Button bestätigt die Meldung lokal', (tester) async {
    await tester.pumpWidget(KvbStatusApp(authController: buildController()));
    await tester.pumpAndSettle();
    await login(tester);

    await tester.tap(find.widgetWithText(FilledButton, 'Geöffnet'));
    await tester.pump();

    expect(
      find.text('Geöffnet wurde gemeldet (lokal, ohne Server).'),
      findsOneWidget,
    );
  });

  testWidgets('Meldung geht an den StatusSender', (tester) async {
    final sender = _FakeStatusSender();
    await tester.pumpWidget(
      KvbStatusApp(
        authController: buildController(),
        statusSender: sender,
      ),
    );
    await tester.pumpAndSettle();
    await login(tester);

    // Mit Backend gibt es den Offline-Hinweis nicht.
    expect(
      find.text('Kein Backend konfiguriert – Meldungen bleiben lokal.'),
      findsNothing,
    );

    await tester.tap(find.widgetWithText(FilledButton, 'Geschlossen'));
    await tester.pumpAndSettle();

    expect(sender.sent, [StatusKind.closed]);
    expect(find.text('Geschlossen wurde gemeldet.'), findsOneWidget);
  });

  testWidgets('Fehler beim Senden wird angezeigt', (tester) async {
    final sender = _FakeStatusSender(
      failure: 'Server nicht erreichbar – Meldung nicht gesendet.',
    );
    await tester.pumpWidget(
      KvbStatusApp(
        authController: buildController(),
        statusSender: sender,
      ),
    );
    await tester.pumpAndSettle();
    await login(tester);

    await tester.tap(find.widgetWithText(FilledButton, 'Geöffnet'));
    await tester.pumpAndSettle();

    expect(
      find.text('Server nicht erreichbar – Meldung nicht gesendet.'),
      findsOneWidget,
    );
    expect(
      find.text('Nicht gesendet: Server nicht erreichbar – Meldung nicht gesendet.'),
      findsOneWidget,
    );
  });

  testWidgets('Status-Screen passt auf ein kleines Handy-Display', (tester) async {
    tester.view.physicalSize = const Size(360, 640);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    await tester.pumpWidget(KvbStatusApp(authController: buildController()));
    await tester.pumpAndSettle();
    await login(tester);

    await tester.tap(find.widgetWithText(FilledButton, 'Geschlossen'));
    await tester.pump();

    // Kein Overflow: Flutter wirft bei Layout-Fehlern eine Exception,
    // die den Test scheitern lassen würde.
    expect(find.widgetWithText(FilledButton, 'Geschlossen'), findsOneWidget);
  });
}

class _FakeStatusSender implements StatusSender {
  _FakeStatusSender({this.failure});

  final String? failure;
  final List<StatusKind> sent = [];

  @override
  Future<StatusSendResult> send({
    required AuthUser user,
    required StatusKind kind,
    String? note,
  }) async {
    sent.add(kind);
    final error = failure;
    return error == null
        ? StatusSendResult.success(DateTime.now())
        : StatusSendResult.failure(error);
  }
}
