import 'dart:async';

import 'package:flutter/foundation.dart';

import '../auth/auth_service.dart';
import 'message_inbox.dart';

/// Hält die Nachrichten des angemeldeten Benutzers und fragt den Server
/// regelmäßig ab (Polling statt Push für das MVP).
class MessagesController extends ChangeNotifier {
  MessagesController({
    required this.inbox,
    required this.user,
    this.pollInterval = const Duration(seconds: 5),
    this.onUnauthorized,
  });

  final MessageInbox inbox;
  final AuthUser user;
  final Duration pollInterval;

  /// Wird bei 401 aufgerufen (Zugang gesperrt). Polling stoppt dann.
  final VoidCallback? onUnauthorized;

  List<KvbMessage> _messages = const [];
  final Set<String> _answering = {};
  String? _errorMessage;
  bool _isLoading = false;
  bool _disposed = false;
  Timer? _timer;

  /// Neueste zuerst.
  List<KvbMessage> get messages => _messages;
  String? get errorMessage => _errorMessage;
  bool get isLoading => _isLoading;
  int get openCount => _messages.where((m) => m.needsAnswer).length;

  /// Nachrichten einer Art. Umfragen: offene zuerst, sonst neueste zuerst.
  List<KvbMessage> messagesOf(MessageKind kind) {
    final list = _messages.where((m) => m.kind == kind).toList()
      ..sort((a, b) {
        if (a.needsAnswer != b.needsAnswer) return a.needsAnswer ? -1 : 1;
        return b.sentAt.compareTo(a.sentAt);
      });
    return list;
  }
  bool isAnswering(String messageId) => _answering.contains(messageId);

  void start() {
    refresh();
    _timer?.cancel();
    _timer = Timer.periodic(pollInterval, (_) => refresh());
  }

  Future<void> refresh() async {
    if (_isLoading || _disposed) return;
    _isLoading = true;
    try {
      final loaded = await inbox.fetch(user);
      final local = {for (final m in _messages) m.id: m.answer};
      _messages = [
        // Eine lokal gerade gesendete Antwort nicht durch ältere Daten verlieren.
        for (final m in loaded)
          m.answer == null && local[m.id] != null
              ? m.withAnswer(local[m.id])
              : m,
      ]..sort((a, b) => b.sentAt.compareTo(a.sentAt));
      _errorMessage = null;
    } on MessageInboxException catch (e) {
      _errorMessage = e.message;
      if (e.isUnauthorized) _handleUnauthorized();
    } catch (_) {
      _errorMessage = 'Nachrichten konnten nicht geladen werden.';
    } finally {
      _isLoading = false;
      _notify();
    }
  }

  /// Liefert `null` bei Erfolg, sonst die Fehlermeldung.
  Future<String?> answer(KvbMessage message, String option) async {
    if (_answering.contains(message.id)) return null;
    _answering.add(message.id);
    _notify();
    try {
      await inbox.answer(user, message.id, option);
      _messages = [
        for (final m in _messages) m.id == message.id ? m.withAnswer(option) : m,
      ];
      return null;
    } on MessageInboxException catch (e) {
      if (e.isUnauthorized) _handleUnauthorized();
      return e.message;
    } catch (_) {
      return 'Antwort konnte nicht gesendet werden.';
    } finally {
      _answering.remove(message.id);
      _notify();
    }
  }

  void _handleUnauthorized() {
    _timer?.cancel();
    _timer = null;
    onUnauthorized?.call();
  }

  void _notify() {
    if (!_disposed) notifyListeners();
  }

  @override
  void dispose() {
    _disposed = true;
    _timer?.cancel();
    super.dispose();
  }
}
