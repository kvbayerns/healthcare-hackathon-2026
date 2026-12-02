import 'package:flutter/foundation.dart';

import 'transport_security.dart';

/// Backend-Adresse, die auf dem Login-Screen eingegeben wird.
///
/// Leer = Demo-Modus (Daten bleiben in der App). Für die Demo muss die
/// Laptop-IP so nicht fest in die App gebaut werden.
class ServerConfig extends ChangeNotifier {
  ServerConfig({String initialUrl = '', this.requireHttps = requireHttpsTransport})
      : _url = normalize(initialUrl, requireHttps: requireHttps) ??
            (requireHttps ? initialUrl : '');

  final bool requireHttps;

  String _url;

  /// Normalisierte Adresse, z. B. `http://10.39.0.135:8080/`; leer = Demo.
  String get url => _url;

  Uri? get uri => _url.isEmpty || !isValid ? null : Uri.parse(_url);

  bool get isValid => normalize(_url, requireHttps: requireHttps) != null;

  bool get isDemo => _url.isEmpty;

  /// Übernimmt eine Eingabe. Gibt `false` zurück, wenn sie ungültig ist.
  bool update(String input) {
    final normalized = normalize(input, requireHttps: requireHttps);
    if (normalized == null) return false;
    if (normalized != _url) {
      _url = normalized;
      notifyListeners();
    }
    return true;
  }

  /// `10.39.0.135` → `http://10.39.0.135:8080/`.
  /// Ohne Schema wird `http://` ergänzt, ohne Port bei http `:8080`
  /// (Standard des lokalen Spring-Boot-Backends). `''` = Demo, `null` = ungültig.
  static String? normalize(String input, {bool requireHttps = requireHttpsTransport}) {
    var text = input.trim();
    if (text.isEmpty) return '';
    final hadScheme = text.contains('://');
    if (!hadScheme) text = 'http://$text';

    final parsed = Uri.tryParse(text);
    if (parsed == null ||
        parsed.host.isEmpty ||
        (parsed.scheme != 'http' && parsed.scheme != 'https') ||
        (requireHttps && parsed.scheme != 'https')) {
      return null;
    }

    var uri = parsed;
    if (!hadScheme && !parsed.hasPort) uri = uri.replace(port: 8080);
    final path = uri.path.endsWith('/') ? uri.path : '${uri.path}/';
    return uri.replace(path: path, query: null, fragment: null).toString();
  }
}
