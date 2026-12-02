import 'package:flutter_test/flutter_test.dart';
import 'package:kvb_status_app/core/server/transport_security.dart';
import 'package:kvb_status_app/main.dart' as app;

const _authUrl = String.fromEnvironment('AUTH_BASE_URL');
const _apiUrl = String.fromEnvironment('API_BASE_URL', defaultValue: _authUrl);

void main() {
  testWidgets('insecure AUTH_BASE_URL fails closed at startup', (tester) async {
    await app.main();
    await tester.pump();
    expect(find.textContaining('AUTH_BASE_URL must be a valid absolute HTTPS URL'), findsOneWidget);
  }, skip: !requireHttpsTransport || !_authUrl.startsWith('http://'));

  testWidgets('insecure API_BASE_URL fails closed at startup', (tester) async {
    await app.main();
    await tester.pump();
    expect(find.textContaining('API_BASE_URL must be a valid absolute HTTPS URL'), findsOneWidget);
  }, skip: !requireHttpsTransport || _authUrl.isNotEmpty || !_apiUrl.startsWith('http://'));
}
