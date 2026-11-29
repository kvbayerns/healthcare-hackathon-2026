import 'dart:async';

import 'auth_service.dart';

/// Demo-Auth ohne Server.
///
/// Zugangsdaten: `admin` / `admin` (Rolle: Administrator) und
/// `praxis` / `praxis` (Demo-Praxis).
/// Das ist ausschließlich für Hackathon-Demos gedacht – niemals produktiv
/// verwenden, die Credentials landen im Binary.
class MockAuthService implements AuthService {
  MockAuthService({this.latency = const Duration(milliseconds: 450)});

  /// Künstliche Verzögerung, damit der Ladezustand sichtbar wird.
  final Duration latency;

  static const Map<String, _DemoAccount> _accounts = {
    'admin': _DemoAccount(
      password: 'admin',
      displayName: 'Demo Administrator',
      roles: {AuthRole.admin, AuthRole.user},
    ),
    // Demo-Praxis für Präsentationen (Name geht als practiceName ans Backend).
    'praxis': _DemoAccount(
      password: 'praxis',
      displayName: 'Praxis Dr. Huber',
      roles: {AuthRole.user},
    ),
  };

  @override
  Future<AuthResult> signIn({
    required String username,
    required String password,
  }) async {
    if (latency > Duration.zero) {
      await Future<void>.delayed(latency);
    }

    final account = _accounts[username.trim().toLowerCase()];
    if (account == null || account.password != password) {
      return const AuthFailure(
        message: 'Benutzername oder Passwort ist falsch.',
        reason: AuthFailureReason.invalidCredentials,
      );
    }

    return AuthSuccess(
      AuthUser(
        id: username.trim().toLowerCase(),
        displayName: account.displayName,
        roles: account.roles,
      ),
    );
  }

  @override
  Future<void> signOut(AuthUser user) async {}

  @override
  Future<AuthUser?> restoreSession() async => null;
}

class _DemoAccount {
  const _DemoAccount({
    required this.password,
    required this.displayName,
    required this.roles,
  });

  final String password;
  final String displayName;
  final Set<AuthRole> roles;
}
