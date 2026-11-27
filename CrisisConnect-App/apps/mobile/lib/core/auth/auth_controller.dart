import 'package:flutter/foundation.dart';

import 'auth_service.dart';

enum AuthStatus {
  /// Session wird geprüft (App-Start).
  unknown,
  unauthenticated,
  authenticated,
}

/// Hält den Login-Zustand und kapselt den [AuthService].
///
/// Die UI beobachtet diesen Controller und kennt keine Serverdetails.
class AuthController extends ChangeNotifier {
  AuthController(this._authService);

  final AuthService _authService;

  AuthStatus _status = AuthStatus.unknown;
  AuthUser? _user;
  bool _isBusy = false;
  String? _errorMessage;

  AuthStatus get status => _status;
  AuthUser? get user => _user;
  bool get isBusy => _isBusy;
  String? get errorMessage => _errorMessage;
  bool get isAuthenticated => _status == AuthStatus.authenticated;

  /// Beim App-Start aufrufen: stellt eine gespeicherte Session wieder her.
  Future<void> restoreSession() async {
    final user = await _authService.restoreSession();
    _user = user;
    _status = user == null ? AuthStatus.unauthenticated : AuthStatus.authenticated;
    notifyListeners();
  }

  /// Liefert `true` bei erfolgreichem Login; die Fehlermeldung steht danach
  /// in [errorMessage].
  Future<bool> signIn(String username, String password) async {
    if (_isBusy) return false;
    _isBusy = true;
    _errorMessage = null;
    notifyListeners();

    try {
      final result = await _authService.signIn(
        username: username,
        password: password,
      );

      switch (result) {
        case AuthSuccess(:final user):
          _user = user;
          _status = AuthStatus.authenticated;
          return true;
        case AuthFailure(:final message):
          _errorMessage = message;
          return false;
      }
    } finally {
      _isBusy = false;
      notifyListeners();
    }
  }

  Future<void> signOut() async {
    final current = _user;
    _user = null;
    _status = AuthStatus.unauthenticated;
    _errorMessage = null;
    notifyListeners();
    if (current != null) {
      await _authService.signOut(current);
    }
  }

  /// Der Server lehnt das Token ab (z. B. Gerät oder Praxis von der KVB
  /// gesperrt): abmelden und den Grund auf dem Login-Screen zeigen.
  Future<void> signOutBecauseBlocked() async {
    if (_status != AuthStatus.authenticated) return;
    await signOut();
    _errorMessage = 'Ihr Zugang ist nicht mehr gültig oder wurde von der KVB '
        'gesperrt. Bitte wenden Sie sich an die KVB.';
    notifyListeners();
  }

  void clearError() {
    if (_errorMessage == null) return;
    _errorMessage = null;
    notifyListeners();
  }

  /// Beispiel für Rollenprüfung in der UI:
  /// `AuthScope.of(context).hasRole(AuthRole.admin)`
  bool hasRole(AuthRole role) => _user?.hasRole(role) ?? false;
}
