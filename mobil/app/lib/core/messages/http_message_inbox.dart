import 'dart:async';
import 'dart:convert';

import 'package:http/http.dart' as http;
import '../../generated/practice_api/api.dart' as api;
import '../server/practice_api_client.dart';

import '../auth/auth_service.dart';
import 'message_inbox.dart';

/// Nachrichten der KVB über die generierte Practice-API.
/// Das Token bestimmt die Praxis; der Name bleibt als Legacy-Header erhalten.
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
    final response = await _call(() => _api(user).listPracticeMessagesWithHttpInfo(
          xPracticeName: Uri.encodeComponent(user.displayName),
        ));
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
    final response = await _call(() => _api(user).answerPracticeMessageWithHttpInfo(
          Uri.encodeComponent(messageId),
          api.AnswerRequest(answer: answer),
          xPracticeName: Uri.encodeComponent(user.displayName),
        ));
    _check(response.statusCode, const {200, 201, 204});
  }

  api.PracticeApi _api(AuthUser user) => api.PracticeApi(PracticeApiClient(
        baseUrl: baseUrl,
        client: _client,
        token: user.accessToken,
      ));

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
