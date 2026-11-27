import 'package:shared_preferences/shared_preferences.dart';

/// Ablage für das Session-Token.
///
/// Default ist [InMemorySessionStore] (Token geht beim App-Neustart verloren).
/// Für Produktion: Implementierung mit `flutter_secure_storage` (Keychain /
/// Keystore) ergänzen und in `HttpAuthService` injizieren.
abstract interface class SessionStore {
  Future<void> save(String token);

  Future<String?> read();

  Future<void> clear();
}

class InMemorySessionStore implements SessionStore {
  String? _token;

  @override
  Future<void> save(String token) async => _token = token;

  @override
  Future<String?> read() async => _token;

  @override
  Future<void> clear() async => _token = null;
}

/// Token bleibt nach einem Neustart der App erhalten (G4: kein automatisches
/// Logout). Auf iOS/Android in den App-Einstellungen, im Web im localStorage.
class PreferencesSessionStore implements SessionStore {
  PreferencesSessionStore(this._prefs);

  static const _key = 'crisisconnect.sessionToken';
  final SharedPreferences _prefs;

  @override
  Future<void> save(String token) => _prefs.setString(_key, token);

  @override
  Future<String?> read() async => _prefs.getString(_key);

  @override
  Future<void> clear() => _prefs.remove(_key);
}
