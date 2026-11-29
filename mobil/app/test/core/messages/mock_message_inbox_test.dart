import 'package:flutter_test/flutter_test.dart';
import 'package:kvb_status_app/core/auth/auth_service.dart';
import 'package:kvb_status_app/core/messages/mock_message_inbox.dart';

void main() {
  const user = AuthUser(id: 'admin', displayName: 'Demo');

  test('Abfrage erscheint erst nach der Verzögerung und lässt sich beantworten',
      () async {
    var now = DateTime(2026, 11, 27, 10);
    final inbox = MockMessageInbox(latency: Duration.zero, clock: () => now);

    final first = await inbox.fetch(user);
    expect(first.map((m) => m.id), isNot(contains('demo-survey')));
    expect(first.map((m) => m.id), contains('demo-info'));

    now = now.add(const Duration(seconds: 15));
    final second = await inbox.fetch(user);
    final survey = second.singleWhere((m) => m.id == 'demo-survey');
    expect(survey.needsAnswer, isTrue);

    await inbox.answer(user, survey.id, 'Geöffnet');
    final third = await inbox.fetch(user);
    final answered = third.singleWhere((m) => m.id == 'demo-survey');
    expect(answered.answer, 'Geöffnet');
    expect(answered.needsAnswer, isFalse);
  });
}
