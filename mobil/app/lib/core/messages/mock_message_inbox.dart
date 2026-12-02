import '../auth/auth_service.dart';
import 'message_inbox.dart';

/// Demo-Nachrichten ohne Server.
///
/// Sofort eine Information, nach [surveyDelay] eine Abfrage der KVB,
/// damit der Empfang in der Demo sichtbar wird.
class MockMessageInbox implements MessageInbox {
  MockMessageInbox({
    this.surveyDelay = const Duration(seconds: 15),
    this.latency = const Duration(milliseconds: 250),
    DateTime Function()? clock,
  }) : _clock = clock ?? DateTime.now;

  final Duration surveyDelay;
  final Duration latency;
  final DateTime Function() _clock;

  DateTime? _start;
  final Map<String, String> _answers = {};

  @override
  Future<List<KvbMessage>> fetch(AuthUser user) async {
    await _wait();
    final start = _start ??= _clock();
    final now = _clock();

    final all = [
      KvbMessage(
        id: 'demo-notdienst',
        kind: MessageKind.info,
        title: 'Notdienst-Regelung ab heute 18 Uhr',
        body: 'Der ärztliche Bereitschaftsdienst im Raum Passau wird '
            'verstärkt. Patienten können an die 116117 verwiesen werden.',
        sentAt: start.subtract(const Duration(hours: 3)),
      ),
      KvbMessage(
        id: 'demo-strom',
        kind: MessageKind.info,
        title: 'Stromausfall Landkreis Passau',
        body: 'Der Netzbetreiber rechnet mit Ausfällen bis morgen früh. '
            'Bitte Notstrom und Kühlketten prüfen.',
        sentAt: start.subtract(const Duration(hours: 1)),
      ),
      KvbMessage(
        id: 'demo-material',
        kind: MessageKind.survey,
        title: 'Fehlt Ihnen Material?',
        body: 'Die KVB koordiniert Lieferungen. Bitte kurz angeben.',
        sentAt: start.subtract(const Duration(minutes: 30)),
        options: const ['Nein', 'Ja, Verbandsmaterial', 'Ja, Medikamente'],
      ),
      KvbMessage(
        id: 'demo-info',
        kind: MessageKind.info,
        title: 'Hochwasserlage an der Donau',
        body: 'Die KVB beobachtet die Lage in Ihrer Region. Bitte melden Sie '
            'Einschränkungen Ihrer Praxis über diese App.',
        sentAt: start,
      ),
      KvbMessage(
        id: 'demo-survey',
        kind: MessageKind.survey,
        title: 'Ist Ihre Praxis heute geöffnet?',
        body: 'Abfrage der KVB für Ihr Gebiet. Bitte antworten Sie mit '
            'einem Tipp.',
        sentAt: start.add(surveyDelay),
        options: const ['Geöffnet', 'Eingeschränkt', 'Geschlossen'],
      ),
    ];

    return [
      for (final message in all)
        if (!message.sentAt.isAfter(now))
          message.withAnswer(_answers[message.id]),
    ];
  }

  @override
  Future<void> answer(AuthUser user, String messageId, String answer) async {
    await _wait();
    _answers[messageId] = answer;
  }

  Future<void> _wait() async {
    if (latency > Duration.zero) {
      await Future<void>.delayed(latency);
    }
  }
}
