import 'package:flutter/material.dart';

import 'app.dart';
import 'core/auth/auth_controller.dart';
import 'core/auth/auth_service.dart';
import 'core/auth/http_auth_service.dart';
import 'core/auth/mock_auth_service.dart';
import 'core/disruptions/disruption.dart';
import 'core/disruptions/http_disruption_service.dart';
import 'core/disruptions/mock_disruption_service.dart';
import 'core/messages/http_message_inbox.dart';
import 'core/messages/message_inbox.dart';
import 'core/messages/mock_message_inbox.dart';

/// Backend-URL für den echten Authserver, z. B.
/// `flutter run --dart-define=AUTH_BASE_URL=http://localhost:8080/`
/// Leer = Demo-Login (praxis/praxis, admin/admin).
const _authBaseUrl = String.fromEnvironment('AUTH_BASE_URL');

/// URL des Backends für Nachrichten und Störungen.
/// Fällt auf [AUTH_BASE_URL] zurück (im Demo-Setup dasselbe Backend).
const _apiBaseUrl = String.fromEnvironment(
  'API_BASE_URL',
  defaultValue: _authBaseUrl,
);

/// Praxis-Endpunkte (Nachrichten, Umfragen, Störungen) erst vom Backend holen,
/// wenn es sie laut API-Spezifikation gibt:
/// `--dart-define=PRACTICE_API=true`. Sonst Demo-Daten in der App.
/// `MESSAGES_FROM_BACKEND=true` gilt weiter als gleichbedeutend.
const _practiceApi = bool.fromEnvironment('PRACTICE_API') ||
    bool.fromEnvironment('MESSAGES_FROM_BACKEND');

bool get _useBackend => _apiBaseUrl.isNotEmpty && _practiceApi;

void main() {
  runApp(
    KvbStatusApp(
      authController: AuthController(_authService()),
      disruptionService: _disruptionService(),
      messageInbox: _messageInbox(),
    ),
  );
}

AuthService _authService() {
  if (_authBaseUrl.isEmpty) {
    return MockAuthService();
  }
  return HttpAuthService(baseUrl: Uri.parse(_authBaseUrl));
}

/// Ohne Backend: Demo-Nachrichten (Abfrage kommt nach 15 Sekunden).
MessageInbox _messageInbox() => _useBackend
    ? HttpMessageInbox(baseUrl: Uri.parse(_apiBaseUrl))
    : MockMessageInbox();

/// Ohne Backend: Störungen bleiben in der App.
DisruptionService _disruptionService() => _useBackend
    ? HttpDisruptionService(baseUrl: Uri.parse(_apiBaseUrl))
    : MockDisruptionService();
