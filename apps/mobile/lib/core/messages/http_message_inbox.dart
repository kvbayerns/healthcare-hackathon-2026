import 'dart:async';
import 'dart:convert';

import 'package:http/http.dart' as http;

import '../auth/auth_service.dart';
import 'message_inbox.dart';

/// Nachrichten der KVB vom Quarkus-Backend.
///
/// Erwartetes API (siehe `contracts/mobile-api.md`):
///   GET  {baseUrl}api/practice/messages
///     -> 200 [{"id": "m-1", "type": "INFO"|"SURVEY", "title": "...",
///              "body": "...", "sentAt": "2026-11-27T10:15:00Z",
///              "options": ["Geöffnet", "Geschlossen"], "answer": null}]
///   POST {baseUrl}api/practice/messages/{id}/answers  {"answer": "Geöffnet"}
///     -> 200, 201 oder 204
/// Bis es Authentifizierung gibt, identifiziert der Header `X-Practice-Name`
/// die Praxis; danach `Authorization: Bearer TOKEN`. Der Server liefert nur
/// Nachrichten für diese Praxis.
class HttpMessageInbox implements MessageInbox {
  HttpMessageInbox({
    required this.baseUrl,
    http.Client? client,
    this.timeout = const Duration(seconds: 10),
  }) : _client = client ?? http.Client();

  /// Muss mit `/` enden, z. B. `http://localhost:8080/`.
  final Uri baseUrl;

  final http.Client _client;
  final Duration timeout;

  @override
  Future<List<KvbMessage>> fetch(AuthUser user) async {
    final response = await _call(
      () => _client.get(
        baseUrl.resolve('api/practice/messages'),
        headers: _headers(user),
      ),
    );
    _check(response.statusCode, const {200});

    final Object? payload;
    try {
      payload = jsonDecode(utf8.decode(response.bodyBytes));
    } catch (_) {
      throw const MessageInboxException('Unerwartete Antwort des Servers.');
    }
    if (payload is! List) {
      throw const MessageInboxException('Unerwartete Antwort des Servers.');
    }
    return [
      for (final item in payload)
        if (item is Map<String, dynamic>) KvbMessage.fromJson(item),
    ];
  }

  @override
  Future<void> answer(AuthUser user, String messageId, String answer) async {
    final response = await _call(
      () => _client.post(
        baseUrl.resolve(
          'api/practice/messages/${Uri.encodeComponent(messageId)}/answers',
        ),
        headers: {..._headers(user), 'Content-Type': 'application/json'},
        body: jsonEncode({'answer': answer}),
      ),
    );
    _check(response.statusCode, const {200, 201, 204});
  }

  Map<String, String> _headers(AuthUser user) {
    final token = user.accessToken;
    return {
      'Accept': 'application/json',
      'X-Practice-Name': Uri.encodeComponent(user.displayName),
      if (token != null && token.isNotEmpty) 'Authorization': 'Bearer $token',
    };
  }

  Future<http.Response> _call(Future<http.Response> Function() request) async {
    try {
      return await request().timeout(timeout);
    } on TimeoutException {
      throw const MessageInboxException(
        'Zeitüberschreitung – Server nicht erreichbar.',
      );
    } on MessageInboxException {
      rethrow;
    } catch (_) {
      throw const MessageInboxException('Server nicht erreichbar.');
    }
  }

  void _check(int statusCode, Set<int> ok) {
    if (ok.contains(statusCode)) return;
    if (statusCode == 401) {
      throw const MessageInboxException(
        'Sitzung abgelaufen oder Zugang gesperrt.',
        isUnauthorized: true,
      );
    }
    throw MessageInboxException(switch (statusCode) {
      401 => 'Sitzung abgelaufen – bitte neu anmelden.',
      403 => 'Keine Berechtigung.',
      404 => 'Nachricht nicht gefunden.',
      _ => 'Serverfehler ($statusCode) – bitte erneut versuchen.',
    });
  }
}
