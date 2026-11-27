import 'package:flutter/material.dart';

import '../../core/disruptions/disruption.dart';
import '../../core/disruptions/disruptions_controller.dart';
import 'report_disruption_screen.dart';

/// Offene Störungen der Praxis. „Behoben“ gibt es nur bei gemeldeten Störungen.
class DisruptionsScreen extends StatelessWidget {
  const DisruptionsScreen({
    super.key,
    required this.controller,
    required this.onReport,
  });

  final DisruptionsController controller;

  /// Öffnet den Meldedialog (gleiche Funktion wie auf dem Hauptscreen).
  final VoidCallback onReport;

  Future<void> _resolve(BuildContext context, Disruption disruption) async {
    final confirmed = await confirmResolve(context, disruption);
    if (!confirmed || !context.mounted) return;
    final messenger = ScaffoldMessenger.of(context)..hideCurrentSnackBar();
    final error = await controller.resolve(disruption);
    messenger.showSnackBar(
      SnackBar(
        content: Text(error ?? '„${disruption.kind.label}“ als behoben gemeldet.'),
        behavior: SnackBarBehavior.floating,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Störungen')),
      body: SafeArea(
        child: ListenableBuilder(
          listenable: controller,
          builder: (context, _) {
            final open = controller.open;
            final error = controller.errorMessage;
            return RefreshIndicator(
              onRefresh: controller.load,
              child: ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  if (error != null) ...[
                    Text(
                      error,
                      style: TextStyle(
                        color: Theme.of(context).colorScheme.error,
                      ),
                    ),
                    const SizedBox(height: 12),
                  ],
                  if (open.isEmpty)
                    const Padding(
                      padding: EdgeInsets.only(top: 80),
                      child: Center(child: Text('Keine offenen Störungen.')),
                    ),
                  for (final d in open)
                    DisruptionTile(
                      disruption: d,
                      onResolve: () => _resolve(context, d),
                    ),
                ],
              ),
            );
          },
        ),
      ),
      bottomNavigationBar: SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 16),
          child: ReportDisruptionButton(onPressed: onReport),
        ),
      ),
    );
  }
}

/// Rückfrage vor „Behoben“, damit eine bestehende Störung nicht aus Versehen
/// bei der KVB verschwindet.
Future<bool> confirmResolve(BuildContext context, Disruption disruption) async {
  final confirmed = await showDialog<bool>(
    context: context,
    builder: (context) => AlertDialog(
      title: Text('„${disruption.kind.label}“ behoben?'),
      content: const Text(
        'Die KVB sieht danach, dass diese Störung nicht mehr besteht.',
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(false),
          child: const Text('Abbrechen'),
        ),
        FilledButton(
          onPressed: () => Navigator.of(context).pop(true),
          style: FilledButton.styleFrom(minimumSize: const Size(0, 44)),
          child: const Text('Ja, behoben'),
        ),
      ],
    ),
  );
  return confirmed == true;
}

/// Großer roter Button „Störung melden“.
class ReportDisruptionButton extends StatelessWidget {
  const ReportDisruptionButton({super.key, required this.onPressed});

  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    return FilledButton.icon(
      onPressed: onPressed,
      icon: const Icon(Icons.warning_amber_rounded, size: 28),
      label: const Text('Störung melden'),
      style: FilledButton.styleFrom(
        backgroundColor: const Color(0xFFC62828),
        foregroundColor: Colors.white,
        minimumSize: const Size.fromHeight(60),
        textStyle: const TextStyle(fontSize: 20, fontWeight: FontWeight.bold),
      ),
    );
  }
}

/// Eine offene Störung mit „Behoben“-Button.
class DisruptionTile extends StatelessWidget {
  const DisruptionTile({
    super.key,
    required this.disruption,
    required this.onResolve,
  });

  final Disruption disruption;
  final VoidCallback onResolve;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final time = TimeOfDay.fromDateTime(disruption.reportedAt).format(context);
    final note = disruption.note;
    return Card(
      elevation: 0,
      margin: const EdgeInsets.only(bottom: 8),
      color: theme.colorScheme.errorContainer.withValues(alpha: 0.5),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 12, 12, 12),
        child: Row(
          children: [
            Icon(disruption.kind.icon, color: theme.colorScheme.error),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(disruption.kind.label, style: theme.textTheme.titleSmall),
                  Text('gemeldet $time', style: theme.textTheme.bodySmall),
                  if (note != null)
                    Text(note, maxLines: 2, overflow: TextOverflow.ellipsis),
                ],
              ),
            ),
            const SizedBox(width: 8),
            OutlinedButton.icon(
              onPressed: onResolve,
              icon: const Icon(Icons.check, size: 18),
              label: const Text('Behoben'),
              style: OutlinedButton.styleFrom(
                foregroundColor: const Color(0xFF2E7D32),
                side: const BorderSide(color: Color(0xFF2E7D32)),
                visualDensity: VisualDensity.compact,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
