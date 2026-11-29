import 'package:flutter/material.dart';

import '../../core/auth/auth_service.dart';
import '../../core/disruptions/disruption.dart';
import '../../core/i18n/strings.dart';

/// Störung an die KVB melden: Art wählen, optional kurzer Text, senden.
///
/// Gibt die gemeldete [Disruption] per `Navigator.pop` zurück.
class ReportDisruptionScreen extends StatefulWidget {
  const ReportDisruptionScreen({
    super.key,
    required this.service,
    required this.user,
    required this.onUnauthorized,
  });

  final DisruptionService service;
  final AuthUser user;

  /// Zugang gesperrt (401): zurück zum Login.
  final VoidCallback onUnauthorized;

  @override
  State<ReportDisruptionScreen> createState() => _ReportDisruptionScreenState();
}

class _ReportDisruptionScreenState extends State<ReportDisruptionScreen> {
  final _note = TextEditingController();
  DisruptionKind? _kind;
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _note.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final kind = _kind;
    if (kind == null || _busy) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    final note = _note.text.trim();
    try {
      final disruption = await widget.service.report(
        widget.user,
        kind: kind,
        note: note.isEmpty ? null : note,
      );
      if (!mounted) return;
      Navigator.of(context).pop(disruption);
    } on DisruptionException catch (e) {
      if (e.isUnauthorized) {
        if (mounted) Navigator.of(context).pop();
        widget.onUnauthorized();
        return;
      }
      if (mounted) setState(() => _error = e.message);
    } catch (_) {
      if (mounted) {
        setState(() => _error = S.of(context).sendFailed);
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final s = S.of(context);
    return Scaffold(
      appBar: AppBar(title: Text(s.reportDisruption)),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            Text(s.whatIsTheProblem, style: theme.textTheme.titleMedium),
            const SizedBox(height: 12),
            GridView.count(
              crossAxisCount: 2,
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              mainAxisSpacing: 10,
              crossAxisSpacing: 10,
              childAspectRatio: 2.3,
              children: [
                for (final kind in DisruptionKind.values)
                  _KindTile(
                    kind: kind,
                    selected: _kind == kind,
                    onTap: _busy ? null : () => setState(() => _kind = kind),
                  ),
              ],
            ),
            const SizedBox(height: 20),
            TextField(
              controller: _note,
              enabled: !_busy,
              maxLines: 3,
              maxLength: 200,
              decoration: InputDecoration(
                labelText: s.noteForKvb,
                helperText: s.noPatientData,
              ),
            ),
          ],
        ),
      ),
      // Fehler direkt über dem Button: immer sichtbar, auch wenn die Liste
      // länger als der Bildschirm ist.
      bottomNavigationBar: SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 16),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (_error != null) ...[
                Row(
                  children: [
                    Icon(Icons.error_outline, color: theme.colorScheme.error),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        s.error(_error!),
                        style: TextStyle(color: theme.colorScheme.error),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
              ],
              FilledButton.icon(
                onPressed: _kind == null || _busy ? null : _submit,
                icon: const Icon(Icons.send),
                label: Text(_busy ? s.sending : s.sendToKvb),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

extension DisruptionKindUi on DisruptionKind {
  IconData get icon => switch (this) {
        DisruptionKind.flood => Icons.flood_outlined,
        DisruptionKind.power => Icons.power_off_outlined,
        DisruptionKind.storm => Icons.thunderstorm_outlined,
        DisruptionKind.fire => Icons.local_fire_department_outlined,
        DisruptionKind.epidemic => Icons.coronavirus_outlined,
        DisruptionKind.comms => Icons.phone_disabled_outlined,
        DisruptionKind.chemical => Icons.science_outlined,
        DisruptionKind.defence => Icons.shield_outlined,
        DisruptionKind.other => Icons.more_horiz,
      };
}

class _KindTile extends StatelessWidget {
  const _KindTile({
    required this.kind,
    required this.selected,
    required this.onTap,
  });

  final DisruptionKind kind;
  final bool selected;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final foreground = selected ? scheme.onErrorContainer : scheme.onSurface;
    return Material(
      color: selected ? scheme.errorContainer : scheme.surfaceContainerHighest,
      borderRadius: BorderRadius.circular(14),
      child: InkWell(
        borderRadius: BorderRadius.circular(14),
        onTap: onTap,
        child: Container(
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(14),
            border: Border.all(
              color: selected ? scheme.error : Colors.transparent,
              width: 2,
            ),
          ),
          padding: const EdgeInsets.symmetric(horizontal: 12),
          child: Row(
            children: [
              Icon(kind.icon, color: foreground),
              const SizedBox(width: 10),
              Expanded(
                child: Text(
                  S.of(context).kind(kind),
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    color: foreground,
                    fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
