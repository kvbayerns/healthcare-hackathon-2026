import 'dart:async';
import 'dart:convert';

import 'package:http/http.dart' as http;

import '../auth/auth_service.dart';
import 'disruption.dart';

/// Störungsmeldungen an das Backend laut `contracts/openapi.yaml`.
///
/// Die Spezifikation hat (noch) keinen eigenen Störungs-Endpunkt. Eine Störung
/// ist dort ein Status-Report, den das Dashboard live auf der Karte zeigt:
///   Störung melden → POST {baseUrl}api/status
///     {"practiceName", "status": "LIMITED", "message": "Störung: Strom – …"}
///   Behoben → POST {baseUrl}api/status
///     - keine weitere offene Störung: "status": "OPERATIONAL"
///     - sonst weiter "LIMITED" mit den noch offenen Störungen
/// `GET /api/status` ist nur für die KVB, deshalb merkt sich die App ihre
/// offenen und behobenen Störungen selbst.
class HttpDisruptionService implements DisruptionService {
  HttpDisruptionService({
    required this.baseUrl,
    http.Client? client,
    this.timeout = const Duration(seconds: 10),
  }) : _client = client ?? http.Client();

  /// Muss mit `/` enden, z. B. `http://localhost:8080/`.
  final Uri baseUrl;

  final http.Client _client;
  final Duration timeout;

  final List<Disruption> _open = [];
  final List<Disruption> _closed = [];
  int _nextId = 1;

  @override
  Future<List<Disruption>> openDisruptions(AuthUser user) async =>
      List.unmodifiable(_open);

  @override
  Future<List<Disruption>> closedDisruptions(AuthUser user) async =>
      List.unmodifiable(_closed);

  @override
  Future<Disruption> report(
    AuthUser user, {
    required DisruptionKind kind,
    String? note,
  }) async {
    final trimmed = note?.trim();
    final text = trimmed == null || trimmed.isEmpty
        ? 'Störung: ${kind.label}'
        : 'Störung: ${kind.label} – $trimmed';
    await _postStatus(user, status: 'LIMITED', message: text);

    final disruption = Disruption(
      id: 'local-${_nextId++}',
      kind: kind,
      reportedAt: DateTime.now(),
      note: trimmed == null || trimmed.isEmpty ? null : trimmed,
    );
    _open.insert(0, disruption);
    return disruption;
  }

  @override
  Future<void> resolve(AuthUser user, String disruptionId) async {
    final index = _open.indexWhere((d) => d.id == disruptionId);
    if (index < 0) return;
    final disruption = _open[index];
    final remaining = [
      for (final d in _open)
        if (d.id != disruptionId) d.kind.label,
    ];

    await _postStatus(
      user,
      status: remaining.isEmpty ? 'OPERATIONAL' : 'LIMITED',
      message: remaining.isEmpty
          ? 'Störung behoben: ${disruption.kind.label}'
          : 'Störung behoben: ${disruption.kind.label}. '
              'Weiter offen: ${remaining.join(', ')}',
    );

    _open.removeAt(index);
    _closed.insert(0, disruption.resolved(DateTime.now()));
  }

  Future<void> _postStatus(
    AuthUser user, {
    required String status,
    required String message,
  }) async {
    final token = user.accessToken;
    final http.Response response;
    try {
      response = await _client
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
              'status': status,
              'message': message,
            }),
          )
          .timeout(timeout);
    } on TimeoutException {
      throw const DisruptionException(
        'Zeitüberschreitung – Server nicht erreichbar.',
      );
    } catch (_) {
      throw const DisruptionException(
        'Server nicht erreichbar – Meldung nicht gesendet.',
      );
    }

    switch (response.statusCode) {
      case 200 || 201 || 204:
        return;
      case 401:
        throw const DisruptionException(
          'Sitzung abgelaufen oder Zugang gesperrt.',
          isUnauthorized: true,
        );
      default:
        throw DisruptionException(
          'Serverfehler (${response.statusCode}) – bitte erneut versuchen.',
        );
    }
  }
}
