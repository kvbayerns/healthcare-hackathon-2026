import 'dart:async';
import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:kvb_status_app/core/auth/auth_service.dart';
import 'package:kvb_status_app/core/auth/http_auth_service.dart';
import 'package:kvb_status_app/core/auth/session_store.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  final baseUrl = Uri.parse('https://example.test/v1/');

  test('login saves the token, restores the user and logs out', () async {
    final requests = <http.Request>[];
    final store = InMemorySessionStore();
    final client = MockClient((request) async {
      requests.add(request);
      switch (request.url.path) {
        case '/v1/auth/login':
          return http.Response(
            jsonEncode({
              'accessToken': 'token-123',
              'expiresIn': 3600,
              'user': {
                'id': 42,
                'displayName': 'Praxis Müller',
                'roles': ['ADMIN', 'user', 'future-role'],
              },
            }),
            200,
            headers: {'content-type': 'application/json; charset=utf-8'},
          );
        case '/v1/auth/me':
          return http.Response(
            jsonEncode({
              'sub': '42',
              'name': 'Praxis Müller',
              'roles': ['user'],
            }),
            200,
            headers: {'content-type': 'application/json; charset=utf-8'},
          );
        case '/v1/auth/logout':
          return http.Response('', 204);
        default:
          return http.Response('', 404);
      }
    });
    addTearDown(client.close);
    final auth = HttpAuthService(baseUrl: baseUrl, client: client, sessionStore: store);

    final before = DateTime.now();
    final result = await auth.signIn(username: 'arzt', password: 'secret');
    final after = DateTime.now();
    expect(result, isA<AuthSuccess>());
    final user = (result as AuthSuccess).user;
    expect(user.id, '42');
    expect(user.displayName, 'Praxis Müller');
    expect(user.roles, {AuthRole.admin, AuthRole.user, AuthRole.unknown});
    expect(user.accessToken, 'token-123');
    expect(user.expiresAt, isNotNull);
    expect(user.expiresAt!.isBefore(before.add(const Duration(hours: 1))), isFalse);
    expect(user.expiresAt!.isAfter(after.add(const Duration(hours: 1))), isFalse);
    expect(await store.read(), 'token-123');

    final restored = await auth.restoreSession();
    expect(restored, isNotNull);
    expect(restored!.id, '42');
    expect(restored.displayName, 'Praxis Müller');
    expect(restored.roles, {AuthRole.user});
    expect(restored.accessToken, 'token-123');
    await auth.signOut(restored);
    expect(await store.read(), isNull);

    expect(requests.map((r) => r.method), ['POST', 'GET', 'POST']);
    expect(requests.map((r) => r.url.toString()), [
      'https://example.test/v1/auth/login',
      'https://example.test/v1/auth/me',
      'https://example.test/v1/auth/logout',
    ]);
    expect(requests.first.headers['Content-Type'], 'application/json');
    expect(requests.first.headers['Accept'], 'application/json');
    expect(jsonDecode(requests.first.body), {'username': 'arzt', 'password': 'secret'});
    expect(requests[1].headers['Authorization'], 'Bearer token-123');
    expect(requests[2].headers['Authorization'], 'Bearer token-123');
  });

  for (final status in [401, 403, 500]) {
    test('login returns a failure for HTTP $status without replacing the session', () async {
      final store = InMemorySessionStore();
      await store.save('existing');
      final client = MockClient((_) async => http.Response('', status));
      addTearDown(client.close);
      final auth = HttpAuthService(baseUrl: baseUrl, client: client, sessionStore: store);

      final result = await auth.signIn(username: 'arzt', password: 'wrong');
      expect(result, isA<AuthFailure>());
      final failure = result as AuthFailure;
      expect(failure.reason, status == 500 ? AuthFailureReason.server : AuthFailureReason.invalidCredentials);
      expect(failure.isCredentialError, status != 500);
      expect(await store.read(), 'existing');
    });
  }

  test('login rejects a successful response without a token or user', () async {
    final store = InMemorySessionStore();
    final client = MockClient((_) async => http.Response('{"user": {}}', 200));
    addTearDown(client.close);
    final auth = HttpAuthService(baseUrl: baseUrl, client: client, sessionStore: store);
    final result = await auth.signIn(username: 'arzt', password: 'secret');
    expect(result, isA<AuthFailure>());
    expect((result as AuthFailure).reason, AuthFailureReason.server);
    expect(await store.read(), isNull);
  });

  for (final timedOut in [false, true]) {
    test('login reports ${timedOut ? 'timeout' : 'network failure'}', () async {
      final client = MockClient((_) {
        if (timedOut) return Completer<http.Response>().future;
        throw http.ClientException('offline');
      });
      addTearDown(client.close);
      final auth = HttpAuthService(baseUrl: baseUrl, client: client, timeout: Duration.zero);
      final result = await auth.signIn(username: 'arzt', password: 'secret');
      expect(result, isA<AuthFailure>());
      final failure = result as AuthFailure;
      expect(failure.reason, AuthFailureReason.network);
      expect(failure.message, timedOut
          ? 'Zeitüberschreitung beim Anmeldeserver. Bitte erneut versuchen.'
          : 'Anmeldeserver nicht erreichbar. Bitte Netzwerk prüfen.');
    });
  }

  test('empty session does not contact the server', () async {
    final requests = <http.Request>[];
    final client = MockClient((request) async {
      requests.add(request);
      return http.Response('', 500);
    });
    addTearDown(client.close);
    final store = InMemorySessionStore();
    final auth = HttpAuthService(baseUrl: baseUrl, client: client, sessionStore: store);
    expect(await auth.restoreSession(), isNull);
    await store.save('');
    expect(await auth.restoreSession(), isNull);
    expect(requests, isEmpty);
  });

  test('rejected session is cleared; offline session is retained', () async {
    final store = InMemorySessionStore();
    await store.save('saved-token');
    var offline = false;
    final requests = <http.Request>[];
    final client = MockClient((request) async {
      requests.add(request);
      if (offline) throw http.ClientException('offline');
      return http.Response('', 401);
    });
    addTearDown(client.close);
    final auth = HttpAuthService(baseUrl: baseUrl, client: client, sessionStore: store);
    expect(await auth.restoreSession(), isNull);
    expect(await store.read(), isNull);
    await store.save('saved-token');
    offline = true;
    expect(await auth.restoreSession(), isNull);
    expect(await store.read(), 'saved-token');
    expect(requests.map((r) => r.headers['Authorization']), ['Bearer saved-token', 'Bearer saved-token']);
  });

  test('logout clears the local session even when the server is offline', () async {
    final store = InMemorySessionStore();
    await store.save('saved-token');
    http.Request? sent;
    final client = MockClient((request) async {
      sent = request;
      throw http.ClientException('offline');
    });
    addTearDown(client.close);
    final auth = HttpAuthService(baseUrl: baseUrl, client: client, sessionStore: store);
    await auth.signOut(const AuthUser(id: '1', displayName: 'Praxis', accessToken: 'saved-token'));
    expect(await store.read(), isNull);
    expect(sent!.method, 'POST');
    expect(sent!.url.toString(), 'https://example.test/v1/auth/logout');
    expect(sent!.headers['Authorization'], 'Bearer saved-token');
  });

  test('preferences session survives a new store instance and can be cleared', () async {
    TestWidgetsFlutterBinding.ensureInitialized();
    SharedPreferences.setMockInitialValues({});
    final prefs = await SharedPreferences.getInstance();
    await PreferencesSessionStore(prefs).save('persisted');
    final reloaded = PreferencesSessionStore(await SharedPreferences.getInstance());
    expect(await reloaded.read(), 'persisted');
    await reloaded.clear();
    expect(await PreferencesSessionStore(prefs).read(), isNull);
  });
}
