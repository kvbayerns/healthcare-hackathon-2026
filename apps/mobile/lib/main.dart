import 'package:flutter/material.dart';

import 'app.dart';
import 'core/auth/auth_controller.dart';
import 'core/auth/auth_service.dart';
import 'core/auth/http_auth_service.dart';
import 'core/auth/mock_auth_service.dart';
import 'core/messages/http_message_inbox.dart';
import 'core/messages/message_inbox.dart';
import 'core/messages/mock_message_inbox.dart';
import 'core/status/http_status_sender.dart';
import 'core/status/status_sender.dart';

/// Backend-URL für den echten Authserver, z. B.
/// `flutter run --dart-define=AUTH_BASE_URL=http://localhost:8080/`
const _authBaseUrl = String.fromEnvironment('AUTH_BASE_URL');

/// URL für die Statusmeldungen. Fällt auf [AUTH_BASE_URL] zurück, weil im
/// Demo-Setup beides dasselbe Quarkus-Backend ist.
const _apiBaseUrl = String.fromEnvironment(
  'API_BASE_URL',
  defaultValue: _authBaseUrl,
);

void main() {
  runApp(
    KvbStatusApp(
      authController: AuthController(_authService()),
      statusSender: _statusSender(),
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

StatusSender? _statusSender() {
  if (_apiBaseUrl.isEmpty) {
    return null;
  }
  return HttpStatusSender(baseUrl: Uri.parse(_apiBaseUrl));
}

/// Nachrichten vom Backend erst, wenn es die Endpunkte gibt:
/// `--dart-define=MESSAGES_FROM_BACKEND=true`. Sonst Demo-Nachrichten
/// (Abfrage kommt nach 15 Sekunden).
const _messagesFromBackend = bool.fromEnvironment('MESSAGES_FROM_BACKEND');

MessageInbox _messageInbox() {
  if (_apiBaseUrl.isEmpty || !_messagesFromBackend) {
    return MockMessageInbox();
  }
  return HttpMessageInbox(baseUrl: Uri.parse(_apiBaseUrl));
}
