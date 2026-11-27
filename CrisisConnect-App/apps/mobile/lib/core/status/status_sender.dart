import '../../core/auth/auth_service.dart';

/// Die drei Status einer Praxis. Werte wie im Backend (`PracticeStatus.status`).
enum StatusKind {
  open('OPERATIONAL', 'Geöffnet'),
  limited('LIMITED', 'Eingeschränkt'),
  closed('CLOSED', 'Geschlossen');

  const StatusKind(this.wire, this.label);

  /// Wert, den das Backend erwartet (`type` im JSON).
  final String wire;

  /// Beschriftung in der UI.
  final String label;
}

/// Ergebnis eines Sendeversuchs.
class StatusSendResult {
  const StatusSendResult.success(this.reportedAt)
      : errorMessage = null,
        isUnauthorized = false;

  const StatusSendResult.failure(this.errorMessage, {this.isUnauthorized = false})
      : reportedAt = null;

  final DateTime? reportedAt;
  final String? errorMessage;

  /// `true` bei 401: Token ungültig oder Zugang von der KVB gesperrt.
  final bool isUnauthorized;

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
