import 'dart:async';
import 'dart:convert';

import 'package:http/http.dart' as http;

import '../auth/auth_service.dart';
import 'status_sender.dart';

/// Schickt Statusmeldungen an das Quarkus-Backend.
///
/// Erwartet `POST {baseUrl}statuses` mit
/// `{"type": "OK"|"PROBLEM", "note": "..."}` und Bearer-Token aus dem Login.
class HttpStatusSender implements StatusSender {
  HttpStatusSender({
    required this.baseUrl,
    http.Client? client,
    this.timeout = const Duration(seconds: 10),
  }) : _client = client ?? http.Client();

  /// Muss mit `/` enden, z. B. `http://localhost:8080/`.
  final Uri baseUrl;

  final http.Client _client;
  final Duration timeout;

  @override
  Future<StatusSendResult> send({
    required AuthUser user,
    required StatusKind kind,
    String? note,
  }) async {
    final token = user.accessToken;
    if (token == null || token.isEmpty) {
      return const StatusSendResult.failure(
        'Keine gültige Sitzung – bitte neu anmelden.',
      );
    }

    try {
      final response = await _client
          .post(
            baseUrl.resolve('statuses'),
            headers: {
              'Content-Type': 'application/json',
              'Accept': 'application/json',
              'Authorization': 'Bearer $token',
            },
            body: jsonEncode({
              'type': kind.wire,
              if (note != null && note.trim().isNotEmpty) 'note': note.trim(),
            }),
          )
          .timeout(timeout);

      return switch (response.statusCode) {
        201 => StatusSendResult.success(DateTime.now()),
        401 => const StatusSendResult.failure(
            'Sitzung abgelaufen oder Zugang gesperrt.',
            isUnauthorized: true,
          ),
        403 => const StatusSendResult.failure(
            'Keine Berechtigung für diese Meldung.',
          ),
        _ => StatusSendResult.failure(
            'Serverfehler (${response.statusCode}) – bitte erneut versuchen.',
          ),
      };
    } on TimeoutException {
      return const StatusSendResult.failure(
        'Zeitüberschreitung – Server nicht erreichbar.',
      );
    } catch (_) {
      return const StatusSendResult.failure(
        'Server nicht erreichbar – Meldung nicht gesendet.',
      );
    }
  }
}
