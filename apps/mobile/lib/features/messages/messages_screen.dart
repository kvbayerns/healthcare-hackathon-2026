import 'package:flutter/material.dart';

import '../../core/messages/message_inbox.dart';
import '../../core/messages/messages_controller.dart';

/// Nachrichten der KVB, neueste zuerst. Abfragen mit einem Tipp beantworten.
class MessagesScreen extends StatelessWidget {
  const MessagesScreen({super.key, required this.controller});

  final MessagesController controller;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Nachrichten der KVB')),
      body: SafeArea(
        child: ListenableBuilder(
          listenable: controller,
          builder: (context, _) {
            final messages = controller.messages;
            final error = controller.errorMessage;

            return RefreshIndicator(
              onRefresh: controller.refresh,
              child: ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  if (error != null) ...[
                    _ErrorBanner(message: error),
                    const SizedBox(height: 12),
                  ],
                  if (messages.isEmpty)
                    Padding(
                      padding: const EdgeInsets.only(top: 80),
                      child: Center(
                        child: Text(
                          controller.isLoading
                              ? 'Nachrichten werden geladen …'
                              : 'Keine Nachrichten der KVB.',
                        ),
                      ),
                    ),
                  for (final message in messages) ...[
                    _MessageCard(message: message, controller: controller),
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

class _MessageCard extends StatelessWidget {
  const _MessageCard({required this.message, required this.controller});

  final KvbMessage message;
  final MessagesController controller;

  Future<void> _answer(BuildContext context, String option) async {
    final messenger = ScaffoldMessenger.of(context);
    final error = await controller.answer(message, option);
    messenger
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          content: Text(error ?? 'Antwort „$option“ an die KVB gesendet.'),
          behavior: SnackBarBehavior.floating,
        ),
      );
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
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
                  '${isSurvey ? 'Abfrage' : 'Information'} · '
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
                  Expanded(child: Text('Ihre Antwort: $answer')),
                ],
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _ErrorBanner extends StatelessWidget {
  const _ErrorBanner({required this.message});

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
