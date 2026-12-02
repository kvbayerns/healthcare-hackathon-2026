import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:kvb_status_app/core/auth/auth_service.dart';
import 'package:kvb_status_app/core/auth/http_auth_service.dart';
import 'package:kvb_status_app/core/auth/mock_auth_service.dart';
import 'package:kvb_status_app/core/auth/server_auth_service.dart';
import 'package:kvb_status_app/core/auth/session_store.dart';
import 'package:kvb_status_app/core/messages/http_message_inbox.dart';
import 'package:kvb_status_app/core/messages/message_inbox.dart';
import 'package:kvb_status_app/core/server/practice_api_client.dart';
import 'package:kvb_status_app/core/server/server_config.dart';
import 'package:kvb_status_app/core/server/transport_security.dart';
import 'package:kvb_status_app/generated/practice_api/api.dart' as api;

void main() {
  test('configured URLs require absolute HTTPS, including same-origin web', () {
    for (final name in ['AUTH_BASE_URL', 'API_BASE_URL']) {
      for (final url in ['http://example.test/', 'not a url', '/', 'https://']) {
        expect(() => secureConfiguredBaseUrl(url, name: name), throwsFormatException);
      }
      expect(secureConfiguredBaseUrl('https://example.test/', name: name).scheme, 'https');
      expect(
        () => secureConfiguredBaseUrl('/', name: name, origin: Uri.parse('http://example.test/app/')),
        throwsFormatException,
      );
      expect(
        secureConfiguredBaseUrl('/', name: name, origin: Uri.parse('https://example.test/app/')),
        Uri.parse('https://example.test/'),
      );
    }
  });

  test('editable URLs keep HTTP in demo mode and reject it in secure mode', () {
    final demo = ServerConfig(requireHttps: false);
    expect(demo.update('example.test'), isTrue);
    expect(demo.url, 'http://example.test:8080/');
    final secure = ServerConfig(requireHttps: true);
    expect(secure.update('http://example.test/'), isFalse);
    expect(secure.update('example.test'), isFalse);
    expect(secure.update('https://example.test/'), isTrue);
    expect(secure.url, 'https://example.test/');
    expect(secure.update('http://example.test/'), isFalse);
    expect(secure.url, 'https://example.test/');
  });

  test('invalid saved URL cannot fall back to demo or fixed authentication', () async {
    for (final saved in ['http://example.test/', 'https://']) {
      final config = ServerConfig(initialUrl: saved, requireHttps: true);
      final store = InMemorySessionStore();
      final auth = ServerAuthService(
        serverConfig: config,
        sessionStore: store,
        fallback: MockAuthService(latency: Duration.zero),
        fixed: MockAuthService(latency: Duration.zero),
      );
      expect(config.url, saved);
      expect(config.isDemo, isFalse);
      expect(config.isValid, isFalse);
      expect(await auth.restoreSession(), isNull);
      final result = await auth.signIn(username: 'praxis', password: 'praxis');
      expect(result, isA<AuthFailure>());
      expect((result as AuthFailure).message, contains('HTTPS'));
      expect(config.update('https://example.test/'), isTrue);
      expect(config.isValid, isTrue);
    }
  });

  test('compile-time flag protects actual auth and practice HTTP requests', () async {
    var requests = 0;
    final client = MockClient((request) async {
      requests++;
      if (request.url.path.endsWith('/auth/login')) {
        return http.Response(jsonEncode({
          'accessToken': 'token',
          'user': {'id': '1', 'displayName': 'Practice', 'roles': ['user']},
        }), 200);
      }
      return http.Response('[]', 200);
    });
    addTearDown(client.close);
    final baseUrl = Uri.parse('http://example.test/');
    final auth = HttpAuthService(baseUrl: baseUrl, client: client);
    final inbox = HttpMessageInbox(baseUrl: baseUrl, client: client);
    final result = await auth.signIn(username: 'name', password: 'password');
    if (requireHttpsTransport) {
      expect(result, isA<AuthFailure>());
      await expectLater(
        inbox.fetch(const AuthUser(id: '1', displayName: 'Practice', accessToken: 'token')),
        throwsA(isA<MessageInboxException>()),
      );
      expect(requests, 0);
    } else {
      expect(result, isA<AuthSuccess>());
      expect(await inbox.fetch((result as AuthSuccess).user), isEmpty);
      expect(requests, 2);
    }
  });

  test('actual HTTPS auth and practice requests apply the redirect policy', () async {
    final requests = <http.Request>[];
    final client = MockClient((request) async {
      requests.add(request);
      return http.Response('', 307, headers: {'location': 'http://example.test/steal'});
    });
    addTearDown(client.close);
    final baseUrl = Uri.parse('https://example.test/');
    final auth = HttpAuthService(baseUrl: baseUrl, client: client);
    final inbox = HttpMessageInbox(baseUrl: baseUrl, client: client);
    expect(await auth.signIn(username: 'name', password: 'password'), isA<AuthFailure>());
    await expectLater(
      inbox.fetch(const AuthUser(id: '1', displayName: 'Practice', accessToken: 'token')),
      throwsA(isA<MessageInboxException>()),
    );
    expect(requests, hasLength(2));
    expect(requests.every((request) => request.followRedirects == !requireHttpsTransport), isTrue);
    expect(requests.last.headers['Authorization'], 'Bearer token');
  });

  test('generated HTTPS auth and bearer requests never follow redirects', () async {
    final requests = <http.Request>[];
    final client = MockClient((request) async {
      requests.add(request);
      return http.Response('', 307, headers: {'location': 'http://example.test/steal'});
    });
    addTearDown(client.close);
    final transport = PracticeApiClient(
      baseUrl: Uri.parse('https://example.test/'),
      client: HttpsOnlyClient(client),
      token: 'secret-token',
      jsonContentType: true,
    );
    final login = await api.AuthApi(transport).loginWithHttpInfo(
      api.LoginRequest(username: 'name', password: 'password'),
    );
    final messages = await api.PracticeApi(transport).listPracticeMessagesWithHttpInfo();
    expect(login.statusCode, 307);
    expect(messages.statusCode, 307);
    expect(requests, hasLength(2));
    expect(requests.every((request) => request.url.scheme == 'https' && !request.followRedirects), isTrue);
    expect(jsonDecode(requests.first.body), containsPair('password', 'password'));
    expect(requests.last.headers['Authorization'], 'Bearer secret-token');
  });
}
