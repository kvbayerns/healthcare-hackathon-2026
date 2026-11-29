import 'package:flutter/material.dart';

import 'core/auth/auth_controller.dart';
import 'core/auth/auth_scope.dart';
import 'core/disruptions/disruption.dart';
import 'core/disruptions/http_disruption_service.dart';
import 'core/disruptions/mock_disruption_service.dart';
import 'core/i18n/strings.dart';
import 'core/messages/http_message_inbox.dart';
import 'core/messages/message_inbox.dart';
import 'core/server/server_config.dart';
import 'features/auth/login_screen.dart';
import 'features/home/home_screen.dart';

/// Root-Widget: Theme, AuthScope und Weiche zwischen Login und Hauptscreen.
class KvbStatusApp extends StatelessWidget {
  KvbStatusApp({
    super.key,
    required this.authController,
    this.disruptionService,
    this.messageInbox,
    this.serverConfig,
    LanguageController? languageController,
  }) : languageController = languageController ?? LanguageController();

  /// Sprache der App (DE/EN).
  final LanguageController languageController;

  final AuthController authController;

  /// `null` = Demo: Störungen bleiben in der App.
  final DisruptionService? disruptionService;

  /// `null` = kein Nachrichtenempfang (z. B. in Widget-Tests).
  final MessageInbox? messageInbox;

  /// Server-Adresse aus dem Login-Screen. Gesetzt = Backend statt der
  /// Demo-Dienste oben; `null` = kein Eingabefeld.
  final ServerConfig? serverConfig;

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
          serverConfig: serverConfig,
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
    this.serverConfig,
  });

  final AuthController controller;
  final DisruptionService disruptionService;
  final MessageInbox? messageInbox;
  final ServerConfig? serverConfig;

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

  String? _backendUrl;
  MessageInbox? _backendInbox;
  DisruptionService? _backendDisruptions;

  /// Http-Dienste für die eingegebene Server-Adresse (einmal pro Adresse).
  void _syncBackend(String url) {
    if (url == _backendUrl) return;
    _backendUrl = url;
    final uri = Uri.parse(url);
    _backendInbox = HttpMessageInbox(baseUrl: uri);
    _backendDisruptions = HttpDisruptionService(baseUrl: uri);
  }

  @override
  Widget build(BuildContext context) {
    final auth = AuthScope.of(context);
    final url = widget.serverConfig?.url ?? '';
    final useBackend = url.isNotEmpty && (widget.serverConfig?.isValid ?? false);
    if (useBackend) _syncBackend(url);

    return switch (auth.status) {
      AuthStatus.unknown => const _SplashScreen(),
      AuthStatus.unauthenticated =>
        LoginScreen(serverConfig: widget.serverConfig),
      AuthStatus.authenticated => HomeScreen(
          key: ValueKey(url),
          user: auth.user!,
          disruptionService:
              useBackend ? _backendDisruptions! : widget.disruptionService,
          messageInbox: useBackend ? _backendInbox : widget.messageInbox,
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
