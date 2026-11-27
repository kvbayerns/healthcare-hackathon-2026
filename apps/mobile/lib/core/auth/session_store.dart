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
