import '../../core/auth/auth_service.dart';

/// Die beiden Status, die in der App gemeldet werden können.
enum StatusKind {
  ok('OK', 'OK'),
  problem('PROBLEM', 'Problem');

  const StatusKind(this.wire, this.label);

  /// Wert, den das Backend erwartet (`type` im JSON).
  final String wire;

  /// Beschriftung in der UI.
  final String label;
}

/// Ergebnis eines Sendeversuchs.
class StatusSendResult {
  const StatusSendResult.success(this.reportedAt) : errorMessage = null;

  const StatusSendResult.failure(this.errorMessage) : reportedAt = null;

  final DateTime? reportedAt;
  final String? errorMessage;

  bool get isSuccess => errorMessage == null;
}

/// Vertrag für das Melden eines Status.
///
/// Implementierung: [HttpStatusSender] (Backend). Ohne Backend bleibt der
/// Parameter in der App einfach `null` und die Meldung wird nur lokal
/// angezeigt.
abstract interface class StatusSender {
  Future<StatusSendResult> send({
    required AuthUser user,
    required StatusKind kind,
    String? note,
  });
}
