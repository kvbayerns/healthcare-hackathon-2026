import 'package:flutter_test/flutter_test.dart';
import 'package:kvb_status_app/core/auth/auth_service.dart';
import 'package:kvb_status_app/core/auth/mock_auth_service.dart';
import 'package:kvb_status_app/core/auth/server_auth_service.dart';
import 'package:kvb_status_app/core/auth/session_store.dart';
import 'package:kvb_status_app/core/server/server_config.dart';

void main() {
  test('Ohne Server-Adresse: Demo-Login, kein Token gespeichert', () async {
    final store = InMemorySessionStore();
    final auth = ServerAuthService(serverConfig: ServerConfig(), sessionStore: store, fallback: MockAuthService(latency: Duration.zero));
    final result = await auth.signIn(username: 'praxis', password: 'praxis');
    expect(result, isA<AuthSuccess>());
    expect((result as AuthSuccess).user.displayName, 'Praxis Dr. Huber');
    expect(await store.read(), isNull);
  });

  test('Mit Server-Adresse: echter Login am Backend (nicht Demo)', () async {
    // Unerreichbarer Server: ein Demo-Login würde hier fälschlich gelingen.
    final config = ServerConfig(initialUrl: 'http://127.0.0.1:1/');
    final auth = ServerAuthService(serverConfig: config, sessionStore: InMemorySessionStore(), fallback: MockAuthService(latency: Duration.zero));
    final result = await auth.signIn(username: 'praxis', password: 'praxis');
    expect(result, isA<AuthFailure>());
    expect((result as AuthFailure).reason, AuthFailureReason.network);
  });

  test('Abmelden löscht das gespeicherte Token', () async {
    final store = InMemorySessionStore()..save('alt');
    final auth = ServerAuthService(serverConfig: ServerConfig(), sessionStore: store, fallback: MockAuthService(latency: Duration.zero));
    await auth.signOut(const AuthUser(id: 'praxis', displayName: 'Praxis Dr. Huber'));
    expect(await store.read(), isNull);
  });
}
