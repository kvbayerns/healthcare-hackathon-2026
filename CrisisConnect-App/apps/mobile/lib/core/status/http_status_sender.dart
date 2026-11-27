import 'dart:async';
import 'dart:convert';

import 'package:http/http.dart' as http;

import '../auth/auth_service.dart';
import 'status_sender.dart';

/// Schickt Statusmeldungen an das Quarkus-Backend.
///
/// `POST {baseUrl}api/status` mit
/// `{"practiceName": "...", "status": "OPERATIONAL"|"LIMITED"|"CLOSED",
///   "message": "..."}` (siehe `StatusResource.java`).
///
/// Noch ohne Authentifizierung: die Praxis wird über `practiceName`
/// (Anzeigename aus dem Login) identifiziert. Ein Token wird mitgeschickt,
/// sobald es eins gibt.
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

    try {
      final response = await _client
          .post(
            baseUrl.resolve('api/status'),
            headers: {
              'Content-Type': 'application/json',
              'Accept': 'application/json',
              if (token != null && token.isNotEmpty)
                'Authorization': 'Bearer $token',
            },
            body: jsonEncode({
              'practiceName': user.displayName,
              'status': kind.wire,
              if (note != null && note.trim().isNotEmpty)
                'message': note.trim(),
            }),
          )
          .timeout(timeout);

      return switch (response.statusCode) {
        200 || 201 => StatusSendResult.success(DateTime.now()),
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
