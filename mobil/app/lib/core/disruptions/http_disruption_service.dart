import 'dart:async';
import 'dart:convert';
import 'dart:math';

import 'package:http/http.dart' as http;
import '../../generated/practice_api/api.dart' as api;
import '../server/practice_api_client.dart';

import '../auth/auth_service.dart';
import 'disruption.dart';

/// Störungen auf dem Server, über die generierte Practice-API.
///
/// Offene und behobene Störungen können geladen, gemeldet und behoben werden.
///
/// Der Server speichert die Störungen. Damit sehen alle Geräte der Praxis
/// dieselben Störungen (auch nach einem Neustart der App), und die KVB sieht
/// sie im Dashboard. Der Server schreibt weiterhin die Statusmeldung
/// „Störung: …“ / „Störung behoben: …“, die das Dashboard auswertet.
///
/// `clientId` wird auf dem Gerät erzeugt: Schickt die App dieselbe Meldung
/// nach einem Netzfehler erneut, zählt der Server sie nicht doppelt.
class HttpDisruptionService implements DisruptionService {
  HttpDisruptionService({
    required this.baseUrl,
    http.Client? client,
    this.timeout = const Duration(seconds: 10),
  }) : _client = client ?? http.Client();

  final Uri baseUrl;

  final http.Client _client;
  final Duration timeout;
  final Random _random = Random.secure();

  @override
  Future<List<Disruption>> openDisruptions(AuthUser user) =>
      _list(user, 'open');

  @override
  Future<List<Disruption>> closedDisruptions(AuthUser user) =>
      _list(user, 'resolved');

  @override
  Future<Disruption> report(
    AuthUser user, {
    required DisruptionKind kind,
    String? note,
  }) async {
    final trimmed = note?.trim();
    final response = await _send(() => _api(user).reportDisruptionWithHttpInfo(
          api.ReportDisruptionRequest(
            kind: api.DisruptionKind.fromJson(kind.wire)!,
            note: trimmed != null && trimmed.isNotEmpty ? trimmed : null,
            clientId: _clientId(),
          ),
          xPracticeName: Uri.encodeComponent(user.displayName),
        ));
    return Disruption.fromJson(_object(response));
  }

  @override
  Future<void> resolve(AuthUser user, String disruptionId) async {
    await _send(() => _api(user).resolveOwnDisruptionWithHttpInfo(
          Uri.encodeComponent(disruptionId),
          xPracticeName: Uri.encodeComponent(user.displayName),
        ));
  }

  Future<List<Disruption>> _list(AuthUser user, String state) async {
    final response = await _send(() => _api(user).listOwnDisruptionsWithHttpInfo(
          state: state,
          xPracticeName: Uri.encodeComponent(user.displayName),
        ));
    final Object? payload;
    try {
      payload = jsonDecode(utf8.decode(response.bodyBytes));
    } catch (_) {
      throw const DisruptionException('Unerwartete Antwort des Servers.');
    }
    if (payload is! List) {
      throw const DisruptionException('Unerwartete Antwort des Servers.');
    }
    return [
      for (final item in payload)
        if (item is Map<String, dynamic>) Disruption.fromJson(item),
    ];
  }

  api.PracticeDisruptionsApi _api(AuthUser user) =>
      api.PracticeDisruptionsApi(PracticeApiClient(
        baseUrl: baseUrl,
        client: _client,
        token: user.accessToken,
      ));

  Future<http.Response> _send(Future<http.Response> Function() request) async {
    final http.Response response;
    try {
      response = await request().timeout(timeout);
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
        return response;
      case 401:
        throw const DisruptionException(
          'Sitzung abgelaufen oder Zugang gesperrt.',
          isUnauthorized: true,
        );
      case 404:
        throw const DisruptionException('Störung nicht gefunden.');
      default:
        throw DisruptionException(
          'Serverfehler (${response.statusCode}) – bitte erneut versuchen.',
        );
    }
  }

  Map<String, dynamic> _object(http.Response response) {
    try {
      final payload = jsonDecode(utf8.decode(response.bodyBytes));
      if (payload is Map<String, dynamic>) return payload;
    } catch (_) {}
    throw const DisruptionException('Unerwartete Antwort des Servers.');
  }

  // 0x7fffffff, not 1 << 32: on the web Dart ints are JS numbers and 1 << 32 is not 2^32 (nextInt would throw).
  String _clientId() =>
      '${DateTime.now().microsecondsSinceEpoch}-${_random.nextInt(0x7fffffff)}';
}
