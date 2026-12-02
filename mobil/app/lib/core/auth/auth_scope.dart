import 'package:flutter/widgets.dart';

import 'auth_controller.dart';

/// Stellt den [AuthController] im Widget-Baum bereit.
///
/// `AuthScope.of(context)` baut das aufrufende Widget bei Statusänderungen neu.
class AuthScope extends InheritedNotifier<AuthController> {
  const AuthScope({
    super.key,
    required AuthController controller,
    required super.child,
  }) : super(notifier: controller);

  static AuthController of(BuildContext context) {
    final scope = context.dependOnInheritedWidgetOfExactType<AuthScope>();
    assert(scope != null, 'Kein AuthScope im Widget-Baum gefunden.');
    return scope!.notifier!;
  }
}
