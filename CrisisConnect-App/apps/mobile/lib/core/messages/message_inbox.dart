import 'package:meta/meta.dart';

import '../auth/auth_service.dart';

/// Art einer Nachricht der KVB.
enum MessageKind {
  /// Reine Information, keine Antwort nötig.
  info('INFO'),

  /// Abfrage mit festen Antwortmöglichkeiten.
  survey('SURVEY');

  const MessageKind(this.wire);

  /// Wert im JSON (`type`).
  final String wire;

  static MessageKind fromWire(Object? value) =>
      value?.toString().toUpperCase().trim() == 'SURVEY'
          ? MessageKind.survey
          : MessageKind.info;
}

/// Nachricht der KVB an den angemeldeten Benutzer.
///
/// Der Server liefert nur Nachrichten, die die KVB für diesen Benutzer
/// freigegeben hat. Die App filtert nichts selbst.
@immutable
class KvbMessage {
  const KvbMessage({
    required this.id,
    required this.kind,
    required this.title,
    required this.body,
    required this.sentAt,
    this.options = const <String>[],
    this.answer,
  });

  final String id;
  final MessageKind kind;
  final String title;
  final String body;
  final DateTime sentAt;

  /// Antwortmöglichkeiten bei einer Abfrage, z. B. `["Geöffnet", "Geschlossen"]`.
  final List<String> options;

  /// Bereits gegebene Antwort, `null` solange offen.
  final String? answer;

  bool get needsAnswer =>
      kind == MessageKind.survey && options.isNotEmpty && answer == null;

  KvbMessage withAnswer(String? value) => KvbMessage(
        id: id,
        kind: kind,
        title: title,
        body: body,
        sentAt: sentAt,
        options: options,
        answer: value,
      );

  factory KvbMessage.fromJson(Map<String, dynamic> json) {
    final rawOptions = json['options'];
    return KvbMessage(
      id: '${json['id']}',
      kind: MessageKind.fromWire(json['type']),
      title: (json['title'] ?? '').toString(),
      body: (json['body'] ?? '').toString(),
      sentAt: DateTime.tryParse('${json['sentAt']}')?.toLocal() ??
          DateTime.now(),
      options: rawOptions is List
          ? rawOptions.map((o) => o.toString()).toList(growable: false)
          : const <String>[],
      answer: json['answer']?.toString(),
    );
  }
}

/// Fehler beim Laden oder Beantworten, mit Text für die UI.
class MessageInboxException implements Exception {
  const MessageInboxException(this.message, {this.isUnauthorized = false});

  final String message;

  /// `true` bei 401: Token ungültig oder Zugang von der KVB gesperrt.
  final bool isUnauthorized;

  @override
  String toString() => message;
}

/// Vertrag für den Nachrichtenempfang.
///
/// Implementierungen: [MockMessageInbox] (Demo) und `HttpMessageInbox`
/// (Backend). Die UI kennt nur dieses Interface.
abstract interface class MessageInbox {
  /// Alle Nachrichten der KVB an diesen Benutzer.
  Future<List<KvbMessage>> fetch(AuthUser user);

  /// Beantwortet eine Abfrage mit einer der [KvbMessage.options].
  Future<void> answer(AuthUser user, String messageId, String answer);
}
