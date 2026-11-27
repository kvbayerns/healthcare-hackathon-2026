import 'package:flutter/material.dart';

import '../../core/auth/auth_scope.dart';
import '../../core/auth/auth_service.dart';
import '../../core/disruptions/disruption.dart';
import '../../core/disruptions/disruptions_controller.dart';
import '../../core/i18n/language_button.dart';
import '../../core/i18n/strings.dart';
import '../../core/messages/message_inbox.dart';
import '../../core/messages/messages_controller.dart';
import '../archive/archive_view.dart';
import '../disruptions/disruptions_screen.dart';
import '../disruptions/report_disruption_screen.dart';
import '../messages/messages_screen.dart';

/// Hauptscreen der Praxis: drei große Kacheln mit Vorschau, darunter
/// „Störung melden“.
///   - Umfragen der KVB (offene zählen als Badge)
///   - Meldungen der KVB
///   - Störungen (eigene, offene)
/// Tippen öffnet die jeweilige Liste.
class HomeScreen extends StatefulWidget {
  const HomeScreen({
    super.key,
    required this.user,
    required this.disruptionService,
    this.messageInbox,
  });

  final AuthUser user;
  final DisruptionService disruptionService;

  /// `null` = kein Nachrichtenempfang (z. B. in Widget-Tests).
  final MessageInbox? messageInbox;

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  MessagesController? _messages;
  late final DisruptionsController _disruptions;

  /// 0 = Aktuell, 1 = Archiv.
  int _tab = 0;

  @override
  void initState() {
    super.initState();
    final inbox = widget.messageInbox;
    if (inbox != null) {
      _messages = MessagesController(
        inbox: inbox,
        user: widget.user,
        onUnauthorized: _onBlocked,
      )..start();
    }
    _disruptions = DisruptionsController(
      service: widget.disruptionService,
      user: widget.user,
      onUnauthorized: _onBlocked,
    )..load();
  }

  @override
  void dispose() {
    _messages?.dispose();
    _disruptions.dispose();
    super.dispose();
  }

  /// Server lehnt das Token ab (z. B. von der KVB gesperrt): zurück zum Login.
  void _onBlocked() {
    if (!mounted) return;
    Navigator.of(context).popUntil((route) => route.isFirst);
    AuthScope.of(context).signOutBecauseBlocked();
  }

  void _openMessages(MessageKind kind) {
    final messages = _messages;
    if (messages == null) return;
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => MessagesScreen(controller: messages, kind: kind),
      ),
    );
  }

  void _openDisruptions() {
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => DisruptionsScreen(
          controller: _disruptions,
          onReport: _openReport,
        ),
      ),
    );
  }

  Future<void> _openReport() async {
    final created = await Navigator.of(context).push<Disruption>(
      MaterialPageRoute(
        builder: (_) => ReportDisruptionScreen(
          service: widget.disruptionService,
          user: widget.user,
          onUnauthorized: _onBlocked,
        ),
      ),
    );
    if (created == null || !mounted) return;
    _disruptions.added(created);
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          content: Text(
            S.of(context).reported(S.of(context).kind(created.kind)),
          ),
          behavior: SnackBarBehavior.floating,
        ),
      );
  }

  @override
  Widget build(BuildContext context) {
    final auth = AuthScope.of(context);
    final messages = _messages;

    return Scaffold(
      appBar: AppBar(
        title: Text(widget.user.displayName),
        actions: [
          const LanguageButton(),
          IconButton(
            tooltip: S.of(context).logout,
            onPressed: auth.signOut,
            icon: const Icon(Icons.logout),
          ),
        ],
      ),
      // Tab „Aktuell“: drei Kacheln mit den neuesten Einträgen.
      // Tab „Archiv“: Verlauf inkl. behobener Störungen.
      body: SafeArea(
        child: _tab == 1
            ? ArchiveView(disruptions: _disruptions, messages: messages)
            : ListenableBuilder(
          listenable: Listenable.merge([?messages, _disruptions]),
          builder: (context, _) => Padding(
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 0),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                // Umfragen und Störungen kompakt (nur so hoch wie der Inhalt),
                // Meldungen der KVB füllen den restlichen Platz.
                _surveyTile(messages),
                const SizedBox(height: 12),
                Expanded(child: _infoTile(messages)),
                const SizedBox(height: 12),
                _disruptionTile(),
              ],
            ),
          ),
        ),
      ),
      bottomNavigationBar: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (_tab == 0)
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
              child: ReportDisruptionButton(onPressed: _openReport),
            ),
          NavigationBar(
            selectedIndex: _tab,
            onDestinationSelected: (i) => setState(() => _tab = i),
            destinations: [
              NavigationDestination(
                icon: const Icon(Icons.home_outlined),
                selectedIcon: const Icon(Icons.home),
                label: S.of(context).tabCurrent,
              ),
              NavigationDestination(
                icon: const Icon(Icons.inventory_2_outlined),
                selectedIcon: const Icon(Icons.inventory_2),
                label: S.of(context).tabArchive,
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _surveyTile(MessagesController? messages) {
    final surveys = messages?.messagesOf(MessageKind.survey) ?? const [];
    final open = surveys.where((m) => m.needsAnswer).length;
    return _HubTile(
      icon: Icons.help_outline,
      title: S.of(context).surveys,
      compact: true,
      badge: open,
      highlight: open > 0,
      empty: _loadingOr(messages, S.of(context).noSurveys),
      items: [
        for (final m in surveys)
          _HubItem(
            text: m.title,
            time: m.sentAt,
            emphasized: m.needsAnswer,
            leading: m.needsAnswer
                ? Icons.radio_button_unchecked
                : Icons.check_circle_outline,
          ),
      ],
      onTap: messages == null ? null : () => _openMessages(MessageKind.survey),
    );
  }

  Widget _infoTile(MessagesController? messages) {
    final infos = messages?.messagesOf(MessageKind.info) ?? const [];
    return _HubTile(
      icon: Icons.campaign_outlined,
      title: S.of(context).messages,
      empty: _loadingOr(messages, S.of(context).noMessages),
      items: [
        for (final m in infos) _HubItem(text: m.title, time: m.sentAt),
      ],
      onTap: messages == null ? null : () => _openMessages(MessageKind.info),
    );
  }

  Widget _disruptionTile() {
    final open = _disruptions.open;
    return _HubTile(
      icon: Icons.report_problem_outlined,
      title: S.of(context).disruptions,
      compact: true,
      badge: open.length,
      empty: _disruptions.errorMessage == null
          ? S.of(context).noOpenDisruptions
          : S.of(context).error(_disruptions.errorMessage!),
      items: [
        for (final d in open)
          _HubItem(
            text: d.note == null
                ? S.of(context).kind(d.kind)
                : '${S.of(context).kind(d.kind)} – ${d.note}',
            time: d.reportedAt,
            leading: d.kind.icon,
          ),
      ],
      onTap: _openDisruptions,
    );
  }

  String _loadingOr(MessagesController? messages, String empty) =>
      messages != null && messages.isLoading && messages.messages.isEmpty
          ? S.of(context).loading
          : empty;
}

/// Ein Eintrag in der Vorschau einer Kachel.
class _HubItem {
  const _HubItem({
    required this.text,
    required this.time,
    this.leading,
    this.emphasized = false,
  });

  final String text;
  final DateTime time;
  final IconData? leading;

  /// Fett, wenn etwas zu tun ist (offene Umfrage).
  final bool emphasized;
}

/// Große Kachel: Titel oben, darunter die neuesten Einträge.
/// Zeigt so viele Einträge, wie in die Höhe passen; Tippen öffnet die Liste.
class _HubTile extends StatelessWidget {
  const _HubTile({
    required this.icon,
    required this.title,
    required this.items,
    required this.empty,
    required this.onTap,
    this.badge = 0,
    this.highlight = false,
    this.compact = false,
  });

  /// Kompakt: höchstens [_compactItems] Einträge, Höhe nach Inhalt.
  /// Sonst füllt die Kachel ihren Platz und zeigt, was hineinpasst.
  final bool compact;
  static const _compactItems = 2;

  final IconData icon;
  final String title;
  final List<_HubItem> items;

  /// Text, wenn es keine Einträge gibt.
  final String empty;
  final VoidCallback? onTap;
  final int badge;

  /// Hervorheben, wenn etwas zu tun ist (offene Umfrage).
  final bool highlight;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final text = Theme.of(context).textTheme;
    return Material(
      color: highlight ? scheme.primaryContainer : scheme.surfaceContainerHigh,
      borderRadius: BorderRadius.circular(20),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 14, 8, 8),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  Icon(icon, size: 28, color: scheme.primary),
                  const SizedBox(width: 10),
                  // Titel nimmt den ganzen freien Platz (vorher teilte er
                  // ihn mit einem Spacer und wurde abgeschnitten).
                  Expanded(
                    child: Text(
                      title,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: text.titleLarge?.copyWith(
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                  if (badge > 0) ...[
                    const SizedBox(width: 8),
                    Badge(label: Text('$badge'), backgroundColor: scheme.error),
                  ],
                  if (onTap != null)
                    Icon(Icons.chevron_right, color: scheme.onSurfaceVariant),
                ],
              ),
              const SizedBox(height: 6),
              if (compact)
                _compactBody(context, text, scheme)
              else
                Expanded(
                child: items.isEmpty
                    ? Align(
                        alignment: Alignment.topLeft,
                        child: Padding(
                          padding: const EdgeInsets.only(left: 38, top: 4),
                          child: Text(
                            empty,
                            style: text.bodyMedium?.copyWith(
                              color: scheme.onSurfaceVariant,
                            ),
                          ),
                        ),
                      )
                    // Nicht scrollbar: was nicht passt, wird abgeschnitten;
                    // die ganze Liste gibt es nach dem Tippen.
                    : ListView(
                        padding: EdgeInsets.zero,
                        physics: const NeverScrollableScrollPhysics(),
                        children: [
                          for (final item in items)
                            _HubItemRow(item: item),
                        ],
                      ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _compactBody(BuildContext context, TextTheme text, ColorScheme scheme) {
    if (items.isEmpty) {
      return Padding(
        padding: const EdgeInsets.only(left: 38, top: 2, bottom: 6),
        child: Text(
          empty,
          style: text.bodyMedium?.copyWith(color: scheme.onSurfaceVariant),
        ),
      );
    }
    final hidden = items.length - _compactItems;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final item in items.take(_compactItems)) _HubItemRow(item: item),
        if (hidden > 0)
          Padding(
            padding: const EdgeInsets.only(left: 38, bottom: 4),
            child: Text(
              S.of(context).more(hidden),
              style: text.bodySmall?.copyWith(color: scheme.onSurfaceVariant),
            ),
          ),
      ],
    );
  }
}

class _HubItemRow extends StatelessWidget {
  const _HubItemRow({required this.item});

  final _HubItem item;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final text = Theme.of(context).textTheme;
    final time = TimeOfDay.fromDateTime(item.time).format(context);
    return Padding(
      padding: const EdgeInsets.fromLTRB(4, 5, 8, 5),
      child: Row(
        children: [
          SizedBox(
            width: 34,
            child: item.leading == null
                ? null
                : Icon(item.leading, size: 18, color: scheme.onSurfaceVariant),
          ),
          Expanded(
            child: Text(
              item.text,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: text.bodyLarge?.copyWith(
                fontWeight:
                    item.emphasized ? FontWeight.w700 : FontWeight.normal,
              ),
            ),
          ),
          const SizedBox(width: 8),
          Text(
            time,
            style: text.bodySmall?.copyWith(color: scheme.onSurfaceVariant),
          ),
        ],
      ),
    );
  }
}
