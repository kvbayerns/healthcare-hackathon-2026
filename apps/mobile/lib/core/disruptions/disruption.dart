import 'package:meta/meta.dart';

import '../auth/auth_service.dart';

/// Art der Störung, die eine Praxis an die KVB meldet.
enum DisruptionKind {
  power('STROM', 'Strom'),
  water('WASSER', 'Wasser'),
  it('IT', 'IT / Telefon'),
  staff('PERSONAL', 'Personal'),
  material('MATERIAL', 'Material'),
  other('SONSTIGES', 'Sonstiges');

  const DisruptionKind(this.wire, this.label);

  /// Wert im JSON (`kind`).
  final String wire;

  /// Beschriftung in der App.
  final String label;

  static DisruptionKind fromWire(Object? value) {
    final text = value?.toString().toUpperCase().trim();
    for (final kind in values) {
      if (kind.wire == text) return kind;
    }
    return DisruptionKind.other;
  }
}

/// Eine von der Praxis gemeldete Störung.
///
/// Die Praxis meldet sie als „behoben“, sobald das Problem gelöst ist.
/// Die KVB kann sie zusätzlich im Dashboard schließen.
@immutable
class Disruption {
  const Disruption({
    required this.id,
    required this.kind,
    required this.reportedAt,
    this.note,
    this.resolvedAt,
  });

  final String id;
  final DisruptionKind kind;
  final DateTime reportedAt;
  final String? note;

  /// Zeitpunkt der Behebung, `null` solange offen.
  final DateTime? resolvedAt;

  bool get isResolved => resolvedAt != null;

  Disruption resolved(DateTime at) => Disruption(
        id: id,
        kind: kind,
        reportedAt: reportedAt,
        note: note,
        resolvedAt: at,
      );

  factory Disruption.fromJson(Map<String, dynamic> json) => Disruption(
        id: '${json['id']}',
        kind: DisruptionKind.fromWire(json['kind']),
        reportedAt: DateTime.tryParse('${json['reportedAt']}')?.toLocal() ??
            DateTime.now(),
        note: json['note']?.toString(),
        resolvedAt: json['resolvedAt'] == null
            ? null
            : DateTime.tryParse('${json['resolvedAt']}')?.toLocal(),
      );
}

/// Fehler beim Melden oder Laden, mit Text für die UI.
class DisruptionException implements Exception {
  const DisruptionException(this.message, {this.isUnauthorized = false});

  final String message;

  /// `true` bei 401: Token ungültig oder Zugang von der KVB gesperrt.
  final bool isUnauthorized;

  @override
  String toString() => message;
}

/// Vertrag für Störungsmeldungen.
///
/// Implementierungen: [MockDisruptionService] (Demo) und
/// `HttpDisruptionService` (Backend, Pfade bis zur API-Spezifikation vorläufig).
abstract interface class DisruptionService {
  /// Offene Störungen der eigenen Praxis (alle Geräte sehen dieselben).
  Future<List<Disruption>> openDisruptions(AuthUser user);

  /// Behobene/geschlossene Störungen der eigenen Praxis (Archiv).
  Future<List<Disruption>> closedDisruptions(AuthUser user);

  /// Meldet eine neue Störung an die KVB.
  Future<Disruption> report(
    AuthUser user, {
    required DisruptionKind kind,
    String? note,
  });

  /// Meldet eine eigene Störung als behoben.
  Future<void> resolve(AuthUser user, String disruptionId);
}
