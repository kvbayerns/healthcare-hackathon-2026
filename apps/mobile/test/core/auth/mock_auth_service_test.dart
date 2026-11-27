import 'package:flutter_test/flutter_test.dart';
import 'package:kvb_status_app/core/auth/auth_service.dart';
import 'package:kvb_status_app/core/auth/mock_auth_service.dart';

void main() {
  final service = MockAuthService(latency: Duration.zero);

  test('admin/admin liefert Benutzer mit Rollen', () async {
    final result = await service.signIn(username: 'admin', password: 'admin');

    expect(result, isA<AuthSuccess>());
    final user = (result as AuthSuccess).user;
    expect(user.id, 'admin');
    expect(user.hasRole(AuthRole.admin), isTrue);
    expect(user.hasRole(AuthRole.user), isTrue);
  });

  test('Benutzername wird getrimmt und ist case-insensitiv', () async {
    final result = await service.signIn(username: ' Admin ', password: 'admin');

    expect(result, isA<AuthSuccess>());
  });

  test('falsches Passwort erzeugt AuthFailure', () async {
    final result = await service.signIn(username: 'admin', password: 'geheim');

    expect(result, isA<AuthFailure>());
    final failure = result as AuthFailure;
    expect(failure.reason, AuthFailureReason.invalidCredentials);
    expect(failure.isCredentialError, isTrue);
  });

  test('restoreSession liefert beim Mock keine Session', () async {
    expect(await service.restoreSession(), isNull);
  });
}
