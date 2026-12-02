import 'package:meta/meta.dart';

/// Rollen, die ein Authserver liefern kann.
///
/// [unknown] sorgt dafür, dass unbekannte Rollen aus einem Server-Response
/// nicht verloren gehen und die App nicht crasht.
enum AuthRole {
  admin,
  user,
  unknown;

  static AuthRole fromWire(Object? value) {
    return switch (value?.toString().toLowerCase().trim()) {
      'admin' => AuthRole.admin,
      'user' => AuthRole.user,
      _ => AuthRole.unknown,
    };
  }

  String get label => switch (this) {
        AuthRole.admin => 'Administrator',
        AuthRole.user => 'Benutzer',
        AuthRole.unknown => 'Unbekannt',
      };
}

/// Angemeldeter Benutzer inklusive Rollen.
@immutable
class AuthUser {
  const AuthUser({
    required this.id,
    required this.displayName,
    this.roles = const <AuthRole>{},
    this.accessToken,
    this.expiresAt,
  });

  final String id;
  final String displayName;
  final Set<AuthRole> roles;

  /// Token für spätere API-Aufrufe (bei Mock `null`).
  final String? accessToken;

  /// Ablaufzeitpunkt des Tokens, falls der Server `expiresIn` liefert.
  final DateTime? expiresAt;

  bool hasRole(AuthRole role) => roles.contains(role);

  bool get isTokenExpired =>
      expiresAt != null && DateTime.now().isAfter(expiresAt!);

  @override
  String toString() => 'AuthUser($id, roles: ${roles.map((r) => r.name).join(", ")})';
}

/// Warum ein Login fehlgeschlagen ist.
enum AuthFailureReason {
  invalidCredentials,
  network,
  server,
  cancelled;

  static String get defaultMessage => 'Anmeldung fehlgeschlagen.';
}

sealed class AuthResult {
  const AuthResult();
}

final class AuthSuccess extends AuthResult {
  const AuthSuccess(this.user);

  final AuthUser user;
}

final class AuthFailure extends AuthResult {
  const AuthFailure({
    required this.message,
    this.reason = AuthFailureReason.invalidCredentials,
  });

  final String message;
  final AuthFailureReason reason;

  bool get isCredentialError => reason == AuthFailureReason.invalidCredentials;
}

/// Vertrag für jede Authentifizierungs-Quelle.
///
/// Implementierungen: [MockAuthService] (Demo) und `HttpAuthService`
/// (echter Authserver). Die UI kennt nur dieses Interface.
abstract interface class AuthService {
  /// Meldet den Benutzer an. Fehler werden als [AuthFailure] zurückgegeben,
  /// nicht als Exception geworfen.
  Future<AuthResult> signIn({
    required String username,
    required String password,
  });

  /// Meldet den Benutzer ab und räumt ein eventuell gespeichertes Token auf.
  Future<void> signOut(AuthUser user);

  /// Stellt eine bestehende Session wieder her (z. B. Token aus dem
  /// Secure Storage). Liefert `null`, wenn keine gültige Session existiert.
  Future<AuthUser?> restoreSession();
}
