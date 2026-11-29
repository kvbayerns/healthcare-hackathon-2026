import 'dart:convert';

import 'package:http/http.dart' as http;

import '../../generated/practice_api/api.dart' as api;
import 'transport_security.dart';

/// Configures the generated transport for the app's base URL and session.
class PracticeApiClient extends api.ApiClient {
  PracticeApiClient({
    required Uri baseUrl,
    required http.Client client,
    String? token,
    bool jsonContentType = false,
  }) : super(
          basePath: _basePath(baseUrl),
          authentication: api.HttpBearerAuth()..accessToken = token ?? '',
        ) {
    this.client.close();
    this.client = requireHttpsTransport ? HttpsOnlyClient(client) : client;
    addDefaultHeader('Accept', 'application/json');
    if (jsonContentType) addDefaultHeader('Content-Type', 'application/json');
  }

  static String _basePath(Uri baseUrl) {
    final directory = baseUrl.resolve('.').toString();
    return directory.endsWith('/')
        ? directory.substring(0, directory.length - 1)
        : directory;
  }

  // Generated models emit optional null properties. The existing app omits
  // absent request fields, while still accepting nullable response fields.
  @override
  Future<String> serializeAsync(Object? value) async {
    if (value == null) return '';
    return jsonEncode(value, toEncodable: (object) {
      final encoded = (object as dynamic).toJson();
      if (encoded is Map) encoded.removeWhere((_, value) => value == null);
      return encoded;
    });
  }
}
