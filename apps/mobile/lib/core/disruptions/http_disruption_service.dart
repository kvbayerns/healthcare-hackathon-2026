import 'dart:async';
import 'dart:convert';
import 'dart:math';

import 'package:http/http.dart' as http;

import '../auth/auth_service.dart';
import 'disruption.dart';

/// Störungsmeldungen an das Backend.
///
/// VORLÄUFIG bis zur API-Spezifikation:
///   GET  {baseUrl}api/practice/disruptions
///     -> 200 [{"id", "kind", "note", "reportedAt"}]
///   POST {baseUrl}api/practice/disruptions
///     {"kind": "STROM", "note": "...", "reportedAt": "...", "clientId": "..."}
///     -> 200/201 mit der gespeicherten Störung (oder leer)
///   GET  {baseUrl}api/practice/disruptions?state=closed   (Archiv, mit resolvedAt)
///   POST {baseUrl}api/practice/disruptions/{id}/resolve
///     -> 200/204
/// `clientId` verhindert doppelte Meldungen, wenn das Gerät erneut sendet.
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
  final Random _random = Random();

  Uri get _endpoint => baseUrl.resolve('api/practice/disruptions');

  @override
  Future<List<Disruption>> openDisruptions(AuthUser user) =>
      _list(user, _endpoint);

  @override
  Future<List<Disruption>> closedDisruptions(AuthUser user) => _list(
        user,
        _endpoint.replace(queryParameters: const {'state': 'closed'}),
      );

  Future<List<Disruption>> _list(AuthUser user, Uri uri) async {
    final response =
        await _call(() => _client.get(uri, headers: _headers(user)));
    _check(response.statusCode, const {200});
    final payload = _decode(response);
    if (payload is! List) {
      throw const DisruptionException('Unerwartete Antwort des Servers.');
    }
    return [
      for (final item in payload)
        if (item is Map<String, dynamic>) Disruption.fromJson(item),
    ];
  }

  @override
  Future<Disruption> report(
    AuthUser user, {
    required DisruptionKind kind,
    String? note,
  }) async {
    final reportedAt = DateTime.now();
    final clientId =
        '${reportedAt.microsecondsSinceEpoch}-${_random.nextInt(0x7fffffff)}';
    final response = await _call(
      () => _client.post(
        _endpoint,
        headers: {..._headers(user), 'Content-Type': 'application/json'},
        body: jsonEncode({
          'kind': kind.wire,
          if (note != null && note.trim().isNotEmpty) 'note': note.trim(),
          'reportedAt': reportedAt.toUtc().toIso8601String(),
          'clientId': clientId,
        }),
      ),
    );
    _check(response.statusCode, const {200, 201, 204});

    final payload = response.bodyBytes.isEmpty ? null : _decode(response);
    if (payload is Map<String, dynamic>) return Disruption.fromJson(payload);
    return Disruption(
      id: clientId,
      kind: kind,
      reportedAt: reportedAt,
      note: note,
    );
  }

  @override
  Future<void> resolve(AuthUser user, String disruptionId) async {
    final response = await _call(
      () => _client.post(
        baseUrl.resolve(
          'api/practice/disruptions/${Uri.encodeComponent(disruptionId)}/resolve',
        ),
        headers: _headers(user),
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

  Object? _decode(http.Response response) {
    try {
      return jsonDecode(utf8.decode(response.bodyBytes));
    } catch (_) {
      throw const DisruptionException('Unerwartete Antwort des Servers.');
    }
  }

  Future<http.Response> _call(Future<http.Response> Function() request) async {
    try {
      return await request().timeout(timeout);
    } on TimeoutException {
      throw const DisruptionException(
        'Zeitüberschreitung – Server nicht erreichbar.',
      );
    } catch (_) {
      throw const DisruptionException(
        'Server nicht erreichbar – Meldung nicht gesendet.',
      );
    }
  }

  void _check(int statusCode, Set<int> ok) {
    if (ok.contains(statusCode)) return;
    if (statusCode == 401) {
      throw const DisruptionException(
        'Sitzung abgelaufen oder Zugang gesperrt.',
        isUnauthorized: true,
      );
    }
    throw DisruptionException(switch (statusCode) {
      403 => 'Keine Berechtigung.',
      _ => 'Serverfehler ($statusCode) – bitte erneut versuchen.',
    });
  }
}
