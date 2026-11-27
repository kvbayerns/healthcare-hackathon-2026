import '../auth/auth_service.dart';
import 'disruption.dart';

/// Störungsmeldungen ohne Server: bleiben im Speicher der App.
class MockDisruptionService implements DisruptionService {
  MockDisruptionService({this.latency = const Duration(milliseconds: 300)});

  final Duration latency;
  final List<Disruption> _open = [];
  final List<Disruption> _closed = [];
  int _nextId = 1;

  @override
  Future<List<Disruption>> openDisruptions(AuthUser user) async {
    await _wait();
    return List.unmodifiable(_open);
  }

  @override
  Future<List<Disruption>> closedDisruptions(AuthUser user) async {
    await _wait();
    return List.unmodifiable(_closed);
  }

  @override
  Future<Disruption> report(
    AuthUser user, {
    required DisruptionKind kind,
    String? note,
  }) async {
    await _wait();
    final disruption = Disruption(
      id: 'demo-${_nextId++}',
      kind: kind,
      reportedAt: DateTime.now(),
      note: note,
    );
    _open.insert(0, disruption);
    return disruption;
  }

  @override
  Future<void> resolve(AuthUser user, String disruptionId) async {
    await _wait();
    final index = _open.indexWhere((d) => d.id == disruptionId);
    if (index < 0) return;
    _closed.insert(0, _open.removeAt(index).resolved(DateTime.now()));
  }

  Future<void> _wait() async {
    if (latency > Duration.zero) {
      await Future<void>.delayed(latency);
    }
  }
}
