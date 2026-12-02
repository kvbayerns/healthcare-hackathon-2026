import 'package:flutter_test/flutter_test.dart';
import 'package:kvb_status_app/core/auth/auth_service.dart';
import 'package:kvb_status_app/core/messages/message_inbox.dart';
import 'package:kvb_status_app/core/messages/messages_controller.dart';

class _BlockedInbox implements MessageInbox {
  @override
  Future<List<KvbMessage>> fetch(AuthUser user) async =>
      throw const MessageInboxException('gesperrt', isUnauthorized: true);

  @override
  Future<void> answer(AuthUser user, String messageId, String answer) async {}
}

void main() {
  test('401 beim Abrufen meldet „gesperrt“ an die App', () async {
    var blocked = false;
    final controller = MessagesController(
      inbox: _BlockedInbox(),
      user: const AuthUser(id: 'p-1', displayName: 'Praxis'),
      onUnauthorized: () => blocked = true,
    );

    await controller.refresh();

    expect(blocked, isTrue);
    expect(controller.errorMessage, 'gesperrt');
    controller.dispose();
  });
}
