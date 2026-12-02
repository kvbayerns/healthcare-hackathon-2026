import 'package:http/http.dart' as http;

/// Compile-time app option; mobile builds cannot change it at runtime.
const requireHttpsTransport = bool.fromEnvironment('REQUIRE_HTTPS');

/// Validates an explicitly configured URL without falling back to demo mode.
Uri secureConfiguredBaseUrl(String value, {required String name, Uri? origin}) {
  final uri = value == '/' && origin != null
      ? origin.resolve('/')
      : Uri.tryParse(value);
  if (uri == null || uri.scheme != 'https' || !uri.hasAuthority || uri.host.isEmpty) {
    throw FormatException('$name must be a valid absolute HTTPS URL.');
  }
  return uri;
}

/// Rejects insecure destinations and disables redirects before the request is sent.
/// BrowserClient maps followRedirects=false to fetch's redirect:error.
class HttpsOnlyClient extends http.BaseClient {
  HttpsOnlyClient(this._inner);

  final http.Client _inner;

  @override
  Future<http.StreamedResponse> send(http.BaseRequest request) {
    final url = request.url;
    if (url.scheme != 'https' || !url.hasAuthority || url.host.isEmpty) {
      throw http.ClientException('A valid HTTPS URL is required.', url);
    }
    request.followRedirects = false;
    return _inner.send(request);
  }

  @override
  void close() => _inner.close();
}
