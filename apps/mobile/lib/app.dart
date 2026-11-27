import 'package:flutter/material.dart';

import 'core/auth/auth_controller.dart';
import 'core/auth/auth_scope.dart';
import 'core/disruptions/disruption.dart';
import 'core/disruptions/mock_disruption_service.dart';
import 'core/i18n/strings.dart';
import 'core/messages/message_inbox.dart';
import 'features/auth/login_screen.dart';
import 'features/home/home_screen.dart';

/// Root-Widget: Theme, AuthScope und Weiche zwischen Login und Hauptscreen.
class KvbStatusApp extends StatelessWidget {
  KvbStatusApp({
    super.key,
    required this.authController,
    this.disruptionService,
    this.messageInbox,
    LanguageController? languageController,
  }) : languageController = languageController ?? LanguageController();

  /// Sprache der App (DE/EN).
  final LanguageController languageController;

  final AuthController authController;

  /// `null` = Demo: Störungen bleiben in der App.
  final DisruptionService? disruptionService;

  /// `null` = kein Nachrichtenempfang (z. B. in Widget-Tests).
  final MessageInbox? messageInbox;

  @override
  Widget build(BuildContext context) {
    final base = ColorScheme.fromSeed(seedColor: const Color(0xFF005CA9));

    return LanguageScope(
      controller: languageController,
      child: AuthScope(
      controller: authController,
      child: MaterialApp(
        title: 'Statusmeldung',
        debugShowCheckedModeBanner: false,
        theme: ThemeData(
          colorScheme: base,
          scaffoldBackgroundColor: base.surface,
          inputDecorationTheme: const InputDecorationTheme(
            border: OutlineInputBorder(),
            filled: true,
          ),
          filledButtonTheme: FilledButtonThemeData(
            style: FilledButton.styleFrom(
              minimumSize: const Size.fromHeight(52),
              textStyle: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600),
            ),
          ),
        ),
        home: _AuthGate(
          controller: authController,
          disruptionService: disruptionService ?? MockDisruptionService(),
          messageInbox: messageInbox,
        ),
      ),
      ),
    );
  }
}

class _AuthGate extends StatefulWidget {
  const _AuthGate({
    required this.controller,
    required this.disruptionService,
    this.messageInbox,
  });

  final AuthController controller;
  final DisruptionService disruptionService;
  final MessageInbox? messageInbox;

  @override
  State<_AuthGate> createState() => _AuthGateState();
}

class _AuthGateState extends State<_AuthGate> {
  @override
  void initState() {
    super.initState();
    // Gespeicherte Session prüfen (bei Mock sofort: keine Session).
    widget.controller.restoreSession();
  }

  @override
  Widget build(BuildContext context) {
    final auth = AuthScope.of(context);

    return switch (auth.status) {
      AuthStatus.unknown => const _SplashScreen(),
      AuthStatus.unauthenticated => const LoginScreen(),
      AuthStatus.authenticated => HomeScreen(
          user: auth.user!,
          disruptionService: widget.disruptionService,
          messageInbox: widget.messageInbox,
        ),
    };
  }
}

class _SplashScreen extends StatelessWidget {
  const _SplashScreen();

  @override
  Widget build(BuildContext context) {
    return const Scaffold(
      body: Center(child: CircularProgressIndicator()),
    );
  }
}
