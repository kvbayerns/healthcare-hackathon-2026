import 'package:flutter/material.dart';

import 'core/auth/auth_controller.dart';
import 'core/auth/auth_scope.dart';
import 'core/messages/message_inbox.dart';
import 'core/status/status_sender.dart';
import 'features/auth/login_screen.dart';
import 'features/home/home_screen.dart';

/// Root-Widget: Theme, AuthScope und Weiche zwischen Login und Hauptscreen.
class KvbStatusApp extends StatelessWidget {
  const KvbStatusApp({
    super.key,
    required this.authController,
    this.statusSender,
    this.messageInbox,
  });

  final AuthController authController;

  /// `null` = Demo ohne Backend.
  final StatusSender? statusSender;

  /// `null` = kein Nachrichtenempfang (z. B. in Widget-Tests).
  final MessageInbox? messageInbox;

  @override
  Widget build(BuildContext context) {
    final base = ColorScheme.fromSeed(seedColor: const Color(0xFF005CA9));

    return AuthScope(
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
          statusSender: statusSender,
          messageInbox: messageInbox,
        ),
      ),
    );
  }
}

class _AuthGate extends StatefulWidget {
  const _AuthGate({
    required this.controller,
    this.statusSender,
    this.messageInbox,
  });

  final AuthController controller;
  final StatusSender? statusSender;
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
          statusSender: widget.statusSender,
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
