import 'package:flutter/material.dart';

import '../../core/i18n/strings.dart';
import '../../core/messages/message_inbox.dart';
import '../../core/messages/messages_controller.dart';

/// Liste von KVB-Nachrichten einer Art (Umfragen oder Meldungen).
///
/// Umfragen: offene zuerst, direkt mit einem Tipp beantwortbar.
class MessagesScreen extends StatelessWidget {
  const MessagesScreen({
    super.key,
    required this.controller,
    required this.kind,
  });

  final MessagesController controller;
  final MessageKind kind;

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final survey = kind == MessageKind.survey;
    final empty = survey ? s.noSurveys : s.noMessages;
    return Scaffold(
      appBar: AppBar(title: Text(survey ? s.surveys : s.messages)),
      body: SafeArea(
        child: ListenableBuilder(
          listenable: controller,
          builder: (context, _) {
            final messages = controller.messagesOf(kind);
            final error = controller.errorMessage;

            return RefreshIndicator(
              onRefresh: controller.refresh,
              child: ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  if (error != null) ...[
                    MessagesErrorBanner(message: s.error(error)),
                    const SizedBox(height: 12),
                  ],
                  if (messages.isEmpty)
                    Padding(
                      padding: const EdgeInsets.only(top: 80),
                      child: Center(
                        child: Text(
                          controller.isLoading ? s.loading : empty,
                        ),
                      ),
                    ),
                  for (final message in messages) ...[
                    MessageCard(message: message, controller: controller),
                    const SizedBox(height: 12),
                  ],
                ],
              ),
            );
          },
        ),
      ),
    );
  }
}

/// Karte für eine KVB-Nachricht; Abfragen direkt beantwortbar.
class MessageCard extends StatelessWidget {
  const MessageCard({super.key, required this.message, required this.controller});

  final KvbMessage message;
  final MessagesController controller;

  Future<void> _answer(BuildContext context, String option) async {
    final s = S.of(context);
    final messenger = ScaffoldMessenger.of(context);
    final error = await controller.answer(message, option);
    messenger
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          content: Text(
            error == null ? s.answerSent(option) : s.error(error),
          ),
          behavior: SnackBarBehavior.floating,
        ),
      );
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final s = S.of(context);
    final isSurvey = message.kind == MessageKind.survey;
    final busy = controller.isAnswering(message.id);
    final answer = message.answer;

    return Card(
      elevation: 0,
      margin: EdgeInsets.zero,
      color: message.needsAnswer
          ? theme.colorScheme.primaryContainer
          : theme.colorScheme.surfaceContainerLow,
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Icon(
                  isSurvey ? Icons.help_outline : Icons.campaign_outlined,
                  size: 18,
                  color: theme.colorScheme.primary,
                ),
                const SizedBox(width: 6),
                Text(
                  '${isSurvey ? s.survey : s.information} · '
                  '${_formatTime(context, message.sentAt)}',
                  style: theme.textTheme.labelMedium,
                ),
              ],
            ),
            const SizedBox(height: 8),
            Text(
              message.title,
              style: theme.textTheme.titleMedium?.copyWith(
                fontWeight: FontWeight.w600,
              ),
            ),
            if (message.body.isNotEmpty) ...[
              const SizedBox(height: 4),
              Text(message.body),
            ],
            if (message.needsAnswer) ...[
              const SizedBox(height: 12),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  for (final option in message.options)
                    FilledButton(
                      onPressed: busy ? null : () => _answer(context, option),
                      style: FilledButton.styleFrom(
                        minimumSize: const Size(0, 44),
                      ),
                      child: Text(option),
                    ),
                ],
              ),
            ] else if (answer != null) ...[
              const SizedBox(height: 12),
              Row(
                children: [
                  Icon(Icons.check_circle, size: 18, color: Colors.green.shade700),
                  const SizedBox(width: 6),
                  Expanded(child: Text(s.yourAnswer(answer))),
                ],
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class MessagesErrorBanner extends StatelessWidget {
  const MessagesErrorBanner({super.key, required this.message});

  final String message;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Card(
      elevation: 0,
      margin: EdgeInsets.zero,
      color: theme.colorScheme.errorContainer,
      child: ListTile(
        leading: Icon(Icons.cloud_off_outlined,
            color: theme.colorScheme.onErrorContainer),
        title: Text(
          message,
          style: TextStyle(color: theme.colorScheme.onErrorContainer),
        ),
      ),
    );
  }
}

String _formatTime(BuildContext context, DateTime time) {
  String two(int n) => n.toString().padLeft(2, '0');
  final clock = TimeOfDay.fromDateTime(time).format(context);
  return '${two(time.day)}.${two(time.month)}. $clock';
}
