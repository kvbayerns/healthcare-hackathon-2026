import 'package:flutter/foundation.dart';

import '../auth/auth_service.dart';
import 'disruption.dart';

/// Offene Störungen der Praxis, geteilt zwischen Hauptscreen und Störungsliste.
class DisruptionsController extends ChangeNotifier {
  DisruptionsController({
    required this.service,
    required this.user,
    this.onUnauthorized,
  });

  final DisruptionService service;
  final AuthUser user;

  /// Wird bei 401 aufgerufen (Zugang gesperrt).
  final VoidCallback? onUnauthorized;

  List<Disruption> _open = const [];
  List<Disruption> _closed = const [];
  String? _errorMessage;
  bool _isLoading = false;
  bool _disposed = false;

  /// Neueste zuerst.
  List<Disruption> get open => _open;

  /// Behobene Störungen (Archiv), zuletzt behobene zuerst.
  List<Disruption> get closed => _closed;
  String? get errorMessage => _errorMessage;
  bool get isLoading => _isLoading;

  Future<void> load() async {
    if (_isLoading || _disposed) return;
    _isLoading = true;
    _notify();
    try {
      final results = await Future.wait([
        service.openDisruptions(user),
        service.closedDisruptions(user),
      ]);
      _open = results[0];
      _closed = results[1];
      _errorMessage = null;
    } on DisruptionException catch (e) {
      _errorMessage = e.message;
      if (e.isUnauthorized) onUnauthorized?.call();
    } finally {
      _isLoading = false;
      _notify();
    }
  }

  /// Nach erfolgreicher Meldung (ReportDisruptionScreen) einfügen.
  void added(Disruption disruption) {
    _open = [disruption, ..._open.where((d) => d.id != disruption.id)];
    _notify();
  }

  /// Liefert `null` bei Erfolg, sonst die Fehlermeldung.
  Future<String?> resolve(Disruption disruption) async {
    try {
      await service.resolve(user, disruption.id);
      _open = _open.where((d) => d.id != disruption.id).toList();
      _closed = [disruption.resolved(DateTime.now()), ..._closed];
      _notify();
      return null;
    } on DisruptionException catch (e) {
      if (e.isUnauthorized) onUnauthorized?.call();
      return e.message;
    }
  }

  void _notify() {
    if (!_disposed) notifyListeners();
  }

  @override
  void dispose() {
    _disposed = true;
    super.dispose();
  }
}
