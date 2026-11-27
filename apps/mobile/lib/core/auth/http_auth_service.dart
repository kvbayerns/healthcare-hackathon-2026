import 'dart:async';
import 'dart:convert';

import 'package:http/http.dart' as http;

import 'auth_service.dart';
import 'session_store.dart';

/// Auth-Client für einen echten Authserver.
///
/// Erwartetes API (anpassbar):
///   POST {baseUrl}auth/login  {"username": "...", "password": "..."}
///     -> 200 {"accessToken": "...", "expiresIn": 3600,
///             "user": {"id": "42", "displayName": "Erika M.",
///                      "roles": ["admin", "user"]}}
///     -> 401 bei falschen Zugangsdaten
///   GET  {baseUrl}auth/me   (Authorization: Bearer TOKEN)
///     -> 200 {"id": "42", "displayName": "...", "roles": [...]}
///
/// [baseUrl] muss mit `/` enden, z. B. `https://api.example.com/v1/`.
class HttpAuthService implements AuthService {
  HttpAuthService({
    required this.baseUrl,
    http.Client? client,
    SessionStore? sessionStore,
    this.timeout = const Duration(seconds: 15),
  })  : _client = client ?? http.Client(),
        _sessionStore = sessionStore ?? InMemorySessionStore();

  final Uri baseUrl;
  final http.Client _client;
  final SessionStore _sessionStore;
  final Duration timeout;

  static const _jsonHeaders = {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  };

  @override
  Future<AuthResult> signIn({
    required String username,
    required String password,
  }) async {
    try {
      final response = await _client
          .post(
            baseUrl.resolve('auth/login'),
            headers: _jsonHeaders,
            body: jsonEncode({'username': username, 'password': password}),
          )
          .timeout(timeout);

      if (response.statusCode == 401 || response.statusCode == 403) {
        return const AuthFailure(
          message: 'Benutzername oder Passwort ist falsch.',
          reason: AuthFailureReason.invalidCredentials,
        );
      }
      if (response.statusCode != 200) {
        return AuthFailure(
          message: 'Der Anmeldeserver antwortet mit Fehler ${response.statusCode}.',
          reason: AuthFailureReason.server,
        );
      }

      final payload = _decodeJson(response.body);
      final token = payload['accessToken'] as String?;
      final userJson = payload['user'];
      if (token == null || userJson is! Map<String, dynamic>) {
        return const AuthFailure(
          message: 'Unerwartete Antwort des Anmeldeservers.',
          reason: AuthFailureReason.server,
        );
      }

      final expiresIn = payload['expiresIn'];
      final user = _userFromJson(
        userJson,
        accessToken: token,
        expiresAt: expiresIn is num
            ? DateTime.now().add(Duration(seconds: expiresIn.toInt()))
            : null,
      );

      await _sessionStore.save(token);
      return AuthSuccess(user);
    } on TimeoutException {
      return const AuthFailure(
        message: 'Zeitüberschreitung beim Anmeldeserver. Bitte erneut versuchen.',
        reason: AuthFailureReason.network,
      );
    } catch (_) {
      return const AuthFailure(
        message: 'Anmeldeserver nicht erreichbar. Bitte Netzwerk prüfen.',
        reason: AuthFailureReason.network,
      );
    }
  }

  @override
  Future<AuthUser?> restoreSession() async {
    final token = await _sessionStore.read();
    if (token == null || token.isEmpty) return null;

    try {
      final response = await _client.get(
        baseUrl.resolve('auth/me'),
        headers: {..._jsonHeaders, 'Authorization': 'Bearer $token'},
      ).timeout(timeout);

      if (response.statusCode != 200) {
        await _sessionStore.clear();
        return null;
      }

      final payload = _decodeJson(response.body);
      return _userFromJson(payload, accessToken: token);
    } catch (_) {
      // Offline o. ä.: Session bleibt gespeichert, App startet ohne Login.
      return null;
    }
  }

  @override
  Future<void> signOut(AuthUser user) async {
    await _sessionStore.clear();
    try {
      await _client.post(
        baseUrl.resolve('auth/logout'),
        headers: {..._jsonHeaders, 'Authorization': 'Bearer ${user.accessToken}'},
      ).timeout(timeout);
    } catch (_) {
      // Logout lokal trotzdem abgeschlossen.
    }
  }

  AuthUser _userFromJson(
    Map<String, dynamic> json, {
    required String accessToken,
    DateTime? expiresAt,
  }) {
    final roles = (json['roles'] as List<dynamic>? ?? const [])
        .map(AuthRole.fromWire)
        .toSet();

    return AuthUser(
      id: '${json['id'] ?? json['sub'] ?? 'unknown'}',
      displayName: (json['displayName'] ?? json['name'] ?? json['id'] ?? 'Benutzer')
          .toString(),
      roles: roles,
      accessToken: accessToken,
      expiresAt: expiresAt,
    );
  }

  Map<String, dynamic> _decodeJson(String body) =>
      jsonDecode(body) as Map<String, dynamic>;
}
