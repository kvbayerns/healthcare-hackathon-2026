import 'package:flutter/material.dart';

import '../../core/auth/auth_scope.dart';
import '../../core/auth/auth_service.dart';
import '../../core/status/status_sender.dart';

/// Hauptscreen nach erfolgreichem Login: OK- und Problem-Button.
class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key, required this.user, this.statusSender});

  final AuthUser user;

  /// `null` = kein Backend konfiguriert, Meldungen bleiben lokal.
  final StatusSender? statusSender;

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  static const _maxEntries = 5;

  final List<_StatusEntry> _entries = [];
  bool _isSending = false;

  Future<void> _report(StatusKind kind) async {
    if (_isSending) return;
    setState(() => _isSending = true);

    final sender = widget.statusSender;
    final result = sender == null
        ? StatusSendResult.success(DateTime.now())
        : await sender.send(user: widget.user, kind: kind);

    if (!mounted) return;
    setState(() {
      _isSending = false;
      _entries.insert(0, _StatusEntry(kind: kind, result: result));
      if (_entries.length > _maxEntries) {
        _entries.removeLast();
      }
    });

    _showResult(kind: kind, result: result);
  }

  void _showResult({required StatusKind kind, required StatusSendResult result}) {
    final messenger = ScaffoldMessenger.of(context)..hideCurrentSnackBar();

    if (result.isSuccess) {
      final suffix = widget.statusSender == null ? ' (lokal, ohne Server)' : '';
      messenger.showSnackBar(
        SnackBar(
          content: Text('${kind.label} wurde gemeldet$suffix.'),
          backgroundColor: kind.color,
          behavior: SnackBarBehavior.floating,
          duration: const Duration(seconds: 2),
        ),
      );
    } else {
      messenger.showSnackBar(
        SnackBar(
          content: Text(result.errorMessage ?? 'Meldung fehlgeschlagen.'),
          backgroundColor: Theme.of(context).colorScheme.error,
          behavior: SnackBarBehavior.floating,
          duration: const Duration(seconds: 4),
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = AuthScope.of(context);

    return Scaffold(
      appBar: AppBar(
        title: const Text('Statusmeldung'),
        actions: [
          IconButton(
            tooltip: 'Abmelden',
            onPressed: auth.signOut,
            icon: const Icon(Icons.logout),
          ),
        ],
      ),
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              _UserCard(user: widget.user),
              if (widget.statusSender == null) ...[
                const SizedBox(height: 12),
                _OfflineHint(),
              ],
              const SizedBox(height: 20),
              Expanded(
                flex: 3,
                child: _StatusButton(
                  kind: StatusKind.ok,
                  onPressed: _isSending ? null : () => _report(StatusKind.ok),
                ),
              ),
              const SizedBox(height: 16),
              Expanded(
                flex: 3,
                child: _StatusButton(
                  kind: StatusKind.problem,
                  onPressed:
                      _isSending ? null : () => _report(StatusKind.problem),
                ),
              ),
              if (_entries.isNotEmpty) ...[
                const SizedBox(height: 20),
                Expanded(
                  flex: 2,
                  child: _ReportHistory(entries: _entries),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

extension StatusKindUi on StatusKind {
  IconData get icon => switch (this) {
        StatusKind.ok => Icons.check_circle_outline,
        StatusKind.problem => Icons.report_problem_outlined,
      };

  Color get color => switch (this) {
        StatusKind.ok => const Color(0xFF2E7D32),
        StatusKind.problem => const Color(0xFFC62828),
      };
}

class _StatusButton extends StatelessWidget {
  const _StatusButton({required this.kind, required this.onPressed});

  final StatusKind kind;
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) {
    return FilledButton(
      onPressed: onPressed,
      style: FilledButton.styleFrom(
        backgroundColor: kind.color,
        foregroundColor: Colors.white,
        disabledBackgroundColor: kind.color.withValues(alpha: 0.5),
        disabledForegroundColor: Colors.white70,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(20),
        ),
        elevation: 2,
      ),
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(kind.icon, size: 48),
          const SizedBox(height: 8),
          Text(
            kind.label,
            style: const TextStyle(
              fontSize: 28,
              fontWeight: FontWeight.bold,
              letterSpacing: 0.5,
            ),
          ),
        ],
      ),
    );
  }
}

class _UserCard extends StatelessWidget {
  const _UserCard({required this.user});

  final AuthUser user;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final initials = user.displayName
        .trim()
        .split(RegExp(r'\s+'))
        .where((part) => part.isNotEmpty)
        .take(2)
        .map((part) => part[0].toUpperCase())
        .join();

    return Card(
      elevation: 0,
      color: theme.colorScheme.surfaceContainerHighest,
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            CircleAvatar(
              radius: 24,
              backgroundColor: theme.colorScheme.primary,
              foregroundColor: theme.colorScheme.onPrimary,
              child: Text(
                initials.isEmpty ? '?' : initials,
                style: const TextStyle(fontWeight: FontWeight.bold),
              ),
            ),
            const SizedBox(width: 16),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Angemeldet als',
                    style: theme.textTheme.labelSmall?.copyWith(
                      color: theme.colorScheme.onSurfaceVariant,
                    ),
                  ),
                  Text(
                    user.displayName,
                    style: theme.textTheme.titleMedium?.copyWith(
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  if (user.roles.isNotEmpty) ...[
                    const SizedBox(height: 8),
                    Wrap(
                      spacing: 8,
                      runSpacing: 4,
                      children: [
                        for (final role in user.roles)
                          Chip(
                            label: Text(role.label),
                            visualDensity: VisualDensity.compact,
                            materialTapTargetSize:
                                MaterialTapTargetSize.shrinkWrap,
                          ),
                      ],
                    ),
                  ],
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _OfflineHint extends StatelessWidget {
  const _OfflineHint();

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return Row(
      children: [
        Icon(
          Icons.cloud_off_outlined,
          size: 16,
          color: theme.colorScheme.onSurfaceVariant,
        ),
        const SizedBox(width: 8),
        Expanded(
          child: Text(
            'Kein Backend konfiguriert – Meldungen bleiben lokal.',
            style: theme.textTheme.bodySmall?.copyWith(
              color: theme.colorScheme.onSurfaceVariant,
            ),
          ),
        ),
      ],
    );
  }
}

class _ReportHistory extends StatelessWidget {
  const _ReportHistory({required this.entries});

  final List<_StatusEntry> entries;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return Card(
      elevation: 0,
      margin: EdgeInsets.zero,
      color: theme.colorScheme.surfaceContainerLow,
      child: ListView.builder(
        padding: const EdgeInsets.symmetric(vertical: 4),
        itemCount: entries.length,
        itemBuilder: (context, index) {
          final entry = entries[index];
          final time = TimeOfDay.fromDateTime(entry.at).format(context);

          return ListTile(
            dense: true,
            visualDensity: VisualDensity.compact,
            leading: Icon(entry.kind.icon, color: entry.kind.color),
            title: Text('${entry.kind.label} gemeldet'),
            subtitle: entry.result.isSuccess
                ? null
                : Text(
                    'Nicht gesendet: ${entry.result.errorMessage}',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
            trailing: entry.result.isSuccess
                ? Text(time, style: theme.textTheme.bodySmall)
                : Icon(Icons.error_outline, color: theme.colorScheme.error),
          );
        },
      ),
    );
  }
}

class _StatusEntry {
  _StatusEntry({required this.kind, required this.result})
      : at = DateTime.now();

  final StatusKind kind;
  final StatusSendResult result;
  final DateTime at;
}
