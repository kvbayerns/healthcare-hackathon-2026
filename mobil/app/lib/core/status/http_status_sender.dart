import 'dart:async';

import 'package:http/http.dart' as http;
import '../../generated/practice_api/api.dart' as api;
import '../server/practice_api_client.dart';

import '../auth/auth_service.dart';
import 'status_sender.dart';

/// Sendet Statusmeldungen über die generierte Practice-API.
/// Ein vorhandenes Token wird als Bearer-Token mitgeschickt.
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
    final trimmed = note?.trim();
    try {
      final client = PracticeApiClient(
        baseUrl: baseUrl,
        client: _client,
        token: user.accessToken,
      );
      final response = await api.PracticeStatusApi(client)
          .createStatusWithHttpInfo(api.CreateStatusRequest(
            practiceName: user.displayName,
            status: api.Status.fromJson(kind.wire)!,
            message: trimmed != null && trimmed.isNotEmpty ? trimmed : null,
          ))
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
