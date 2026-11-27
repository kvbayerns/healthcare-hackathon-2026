import '../server/server_config.dart';
import 'auth_service.dart';
import 'http_auth_service.dart';
import 'session_store.dart';

/// Meldet sich bei dem Server an, dessen Adresse auf dem Login-Screen steht.
///
/// - Server-Adresse leer → Demo-Login ([fallback], z. B. `praxis` / `praxis`).
/// - Server-Adresse gesetzt → echter Login am Backend (`POST auth/login`,
///   Zugangsdaten von der KVB). Das Token bestimmt dann, welche Praxis spricht.
///
/// Vorher blieb der Login immer im Demo-Modus, auch mit Server-Adresse; damit
/// konnte sich jedes Gerät als jede Praxis ausgeben.
class ServerAuthService implements AuthService {
  ServerAuthService({
    required this.serverConfig,
    required this.sessionStore,
    required this.fallback,
  });

  final ServerConfig serverConfig;
  final SessionStore sessionStore;
  final AuthService fallback;

  HttpAuthService? _http;
  String? _httpUrl;

  HttpAuthService _server() {
    final url = serverConfig.url;
    if (_http == null || _httpUrl != url) {
      _http = HttpAuthService(baseUrl: serverConfig.uri!, sessionStore: sessionStore);
      _httpUrl = url;
    }
    return _http!;
  }

  @override
  Future<AuthResult> signIn({required String username, required String password}) {
    if (serverConfig.isDemo) {
      return fallback.signIn(username: username, password: password);
    }
    return _server().signIn(username: username, password: password);
  }

  @override
  Future<AuthUser?> restoreSession() async {
    if (serverConfig.isDemo) return fallback.restoreSession();
    return _server().restoreSession();
  }

  @override
  Future<void> signOut(AuthUser user) async {
    final token = user.accessToken;
    if (token == null || token.isEmpty || serverConfig.isDemo) {
      await sessionStore.clear();
      return fallback.signOut(user);
    }
    return _server().signOut(user);
  }
}
