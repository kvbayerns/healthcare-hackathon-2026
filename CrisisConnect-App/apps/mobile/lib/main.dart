import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'app.dart';
import 'core/auth/auth_controller.dart';
import 'core/auth/auth_service.dart';
import 'core/auth/http_auth_service.dart';
import 'core/auth/mock_auth_service.dart';
import 'core/auth/server_auth_service.dart';
import 'core/auth/session_store.dart';
import 'core/disruptions/mock_disruption_service.dart';
import 'core/messages/mock_message_inbox.dart';
import 'core/server/server_config.dart';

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

/// Backend-Adresse. `API_BASE_URL=/` heißt: dasselbe Backend, von dem die
/// Web-App geladen wurde (Web-Version unter `http://HOST:8080/app/`).
Uri get _apiUri => kIsWeb && _apiBaseUrl == '/'
    ? Uri.base.resolve('/')
    : Uri.parse(_apiBaseUrl);

/// Vorbelegung für das Feld „Server-Adresse“ auf dem Login-Screen.
/// Leer = Demo-Daten. Die Adresse kann beim Login geändert werden.
String get _initialServerUrl => _useBackend ? _apiUri.toString() : '';

const _serverKey = 'crisisconnect.serverUrl';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  // Server-Adresse und Login-Token bleiben nach einem Neustart erhalten
  // (vorher: beides weg, die App fiel in den Demo-Modus zurück).
  final prefs = await SharedPreferences.getInstance();
  final serverConfig = ServerConfig(initialUrl: prefs.getString(_serverKey) ?? _initialServerUrl);
  serverConfig.addListener(() => prefs.setString(_serverKey, serverConfig.url));

  runApp(
    KvbStatusApp(
      authController: AuthController(_authService(serverConfig, PreferencesSessionStore(prefs))),
      // Demo-Dienste; bei eingegebener Server-Adresse nutzt die App das Backend.
      disruptionService: MockDisruptionService(),
      messageInbox: MockMessageInbox(),
      serverConfig: serverConfig,
    ),
  );
}

AuthService _authService(ServerConfig serverConfig, SessionStore sessions) {
  if (_authBaseUrl.isNotEmpty) {
    return HttpAuthService(baseUrl: Uri.parse(_authBaseUrl), sessionStore: sessions);
  }
  // Mit Server-Adresse: Login am Backend (Zugangsdaten der KVB). Ohne: Demo.
  return ServerAuthService(serverConfig: serverConfig, sessionStore: sessions, fallback: MockAuthService());
}
