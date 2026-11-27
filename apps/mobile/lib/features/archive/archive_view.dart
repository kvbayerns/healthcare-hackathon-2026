import 'package:flutter/material.dart';

import '../../core/disruptions/disruption.dart';
import '../../core/disruptions/disruptions_controller.dart';
import '../../core/i18n/strings.dart';
import '../../core/messages/message_inbox.dart';
import '../../core/messages/messages_controller.dart';
import '../disruptions/report_disruption_screen.dart';

enum _Filter { all, messages, surveys, disruptions }

/// Archiv (zweiter Tab): alles Abgeschlossene und der Verlauf.
///   - Meldungen der KVB
///   - beantwortete Umfragen mit der eigenen Antwort
///   - behobene Störungen mit Zeit von Meldung und Behebung
/// Neueste zuerst, filterbar.
class ArchiveView extends StatefulWidget {
  const ArchiveView({
    super.key,
    required this.disruptions,
    this.messages,
  });

  final DisruptionsController disruptions;
  final MessagesController? messages;

  @override
  State<ArchiveView> createState() => _ArchiveViewState();
}

class _ArchiveViewState extends State<ArchiveView> {
  _Filter _filter = _Filter.all;

  @override
  Widget build(BuildContext context) {
    final messages = widget.messages;
    return ListenableBuilder(
      listenable: Listenable.merge([?messages, widget.disruptions]),
      builder: (context, _) {
        final entries = _entries()..sort((a, b) => b.time.compareTo(a.time));
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.fromLTRB(16, 4, 16, 8),
              child: Row(
                children: [
                  for (final f in _Filter.values) ...[
                    ChoiceChip(
                      label: Text(_label(f)),
                      selected: _filter == f,
                      onSelected: (_) => setState(() => _filter = f),
                    ),
                    const SizedBox(width: 8),
                  ],
                ],
              ),
            ),
            Expanded(
              child: RefreshIndicator(
                onRefresh: () async {
                  await Future.wait([
                    if (messages != null) messages.refresh(),
                    widget.disruptions.load(),
                  ]);
                },
                child: entries.isEmpty
                    ? ListView(
                        children: [
                          const SizedBox(height: 120),
                          Center(child: Text(S.of(context).archiveEmpty)),
                        ],
                      )
                    : ListView.separated(
                        padding: const EdgeInsets.fromLTRB(16, 0, 16, 24),
                        itemCount: entries.length,
                        separatorBuilder: (_, _) => const Divider(height: 1),
                        itemBuilder: (context, i) =>
                            _ArchiveTile(entry: entries[i]),
                      ),
              ),
            ),
          ],
        );
      },
    );
  }

  String _label(_Filter f) {
    final s = S.of(context);
    return switch (f) {
      _Filter.all => s.filterAll,
      _Filter.messages => s.messages,
      _Filter.surveys => s.surveys,
      _Filter.disruptions => s.disruptions,
    };
  }

  List<_Entry> _entries() {
    final show = _filter;
    final s = S.of(context);
    final all = widget.messages?.messages ?? const <KvbMessage>[];
    return [
      if (show == _Filter.all || show == _Filter.messages)
        for (final m in all.where((m) => m.kind == MessageKind.info))
          _Entry(
            icon: Icons.campaign_outlined,
            title: m.title,
            subtitle: m.body,
            time: m.sentAt,
            label: s.kvbMessage,
          ),
      if (show == _Filter.all || show == _Filter.surveys)
        for (final m in all.where(
          (m) => m.kind == MessageKind.survey && m.answer != null,
        ))
          _Entry(
            icon: Icons.check_circle_outline,
            title: m.title,
            subtitle: s.yourAnswer(m.answer!),
            time: m.sentAt,
            label: s.surveyAnswered,
          ),
      if (show == _Filter.all || show == _Filter.disruptions)
        for (final d in widget.disruptions.closed) _disruptionEntry(d),
    ];
  }

  _Entry _disruptionEntry(Disruption d) {
    String clock(DateTime t) => TimeOfDay.fromDateTime(t).format(context);
    final resolvedAt = d.resolvedAt ?? d.reportedAt;
    final note = d.note == null ? '' : ' · ${d.note}';
    final s = S.of(context);
    return _Entry(
      icon: d.kind.icon,
      title: s.kind(d.kind),
      subtitle:
          '${s.reportedAndResolved(clock(d.reportedAt), clock(resolvedAt))}'
          '$note',
      time: resolvedAt,
      label: s.disruptionResolved,
      done: true,
    );
  }
}

class _Entry {
  const _Entry({
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.time,
    required this.label,
    this.done = false,
  });

  final IconData icon;
  final String title;
  final String subtitle;
  final DateTime time;

  /// Art des Eintrags, z. B. „Störung behoben“.
  final String label;
  final bool done;
}

class _ArchiveTile extends StatelessWidget {
  const _ArchiveTile({required this.entry});

  final _Entry entry;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    String two(int n) => n.toString().padLeft(2, '0');
    final t = entry.time;
    final when = '${two(t.day)}.${two(t.month)}. '
        '${TimeOfDay.fromDateTime(t).format(context)}';
    return ListTile(
      contentPadding: const EdgeInsets.symmetric(vertical: 4),
      leading: Icon(
        entry.icon,
        color: entry.done ? const Color(0xFF2E7D32) : theme.colorScheme.primary,
      ),
      title: Text(entry.title, maxLines: 1, overflow: TextOverflow.ellipsis),
      subtitle: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(entry.subtitle, maxLines: 2, overflow: TextOverflow.ellipsis),
          const SizedBox(height: 2),
          Text(
            '${entry.label} · $when',
            style: theme.textTheme.bodySmall?.copyWith(
              color: theme.colorScheme.onSurfaceVariant,
            ),
          ),
        ],
      ),
    );
  }
}
