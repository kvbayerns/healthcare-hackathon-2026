# CrisisConnect – Practice app: full rebuild guide

> **Historical snapshot:** This document preserves the app and paths as they
> were at commit `6bf5b80`; its embedded source and `apps/mobile` paths are
> not the current repository layout. The maintained app is now at
> [`CrisisConnect-App/apps/mobile/`](../CrisisConnect-App/apps/mobile/README.md).

This one file contains **everything** to rebuild the snapshot version of the practice app
(Flutter) from scratch, 1:1 and run it against the backend on your computer: setup, every source file, tests, platform settings and how to
connect it to the backend.

- Source at that commit: repo `hackathon-white-fish-26/challenge-02-kv-bayern`, folder `apps/mobile`
- Version: `main` at commit 6bf5b80 Merge pull request #16 from hackathon-white-fish-26/bugfix/database (2026-11-27)
- Generated: 2026-11-27. All code below is copied from the files, not retyped.

> The GitHub organization is deleted on **30.11.2026**. Keep this file.

## Contents

1. What the app does
2. Requirements
3. Rebuild in 6 steps
4. Run it (demo, backend, iPhone)
5. How the app is built (flow, backend requests, file map)
6. All source files (`pubspec.yaml`, `lib/`)
7. Tests
8. Platform files (iOS / Android)
9. Helper script and known limits

---

## 1. What the app does

The app is the channel **KVB ⇄ doctor's practice** in a crisis (flood, power cut, …). A practice
only talks to the KVB and never sees other practices.

| Priority | Feature |
|---|---|
| 1 | Read **messages from the KVB** (Meldungen) |
| 2 | Answer **surveys from the KVB** (Umfragen) |
| 3 | **Report a disruption** (Störung melden) and mark it **resolved** (Behoben) |

- No open/limited/closed button: the KVB asks "Are you open?" as a survey. No answer = unknown.
- Home screen: three tiles (surveys, messages large, disruptions) + red button "Störung melden".
- Second tab "Archiv": answered surveys, messages, resolved disruptions, with filters.
- Language switch DE/EN (top right). Login: one account per practice, several devices.
- Without a backend the app runs with demo data (login `praxis` / `praxis`).

## 2. Requirements

| Tool | Version used |
|---|---|
| Flutter | 3.50.x (Dart 3.14) – `flutter --version` |
| Xcode | for iOS simulator / iPhone (macOS) |
| Java | 21+ only for the real backend |

## 3. Rebuild in 6 steps

```bash
# 1. empty Flutter project with the same name and ids
flutter create --org de.kvb --project-name kvb_status_app --platforms ios,android,web kvb_status_app
cd kvb_status_app

# 2. delete the generated example code
rm -rf lib test

# 3. create every file from sections 6, 7 and 8 with exactly the shown path
#    (path is relative to apps/mobile, e.g. lib/main.dart, ios/Runner/Info.plist)

# 4. packages
flutter pub get

# 5. check
flutter analyze        # 0 errors; "material.dart is deprecated" infos are expected
flutter test

# 6. run (demo mode, no backend)
flutter run
```

Ids that `flutter create --org de.kvb` produces and the app uses:
iOS bundle id `de.kvb.kvbStatusApp`, Android `de.kvb.kvb_status_app`.

## 4. Run it

**Demo, no backend:** `flutter run`, login `praxis` / `praxis`, leave "Server-Adresse" empty.
A demo survey appears after 15 seconds.

**With the real backend** (repo root, Java 21):

```bash
./scripts/run-dashboard.sh --share     # prints e.g. http://10.39.0.135:8080/
```

Then in the app type the address in **Server-Adresse** on the login screen:

| App runs on | Server-Adresse |
|---|---|
| iOS simulator on the same Mac | `localhost:8080` |
| iPhone / other laptop, same Wi-Fi | `<laptop IP>:8080` (`ipconfig getifaddr en0`) |

`10.39.0.135` is completed to `http://10.39.0.135:8080/`. Or set it at build time:

```bash
flutter run --dart-define=API_BASE_URL=http://localhost:8080/ --dart-define=MESSAGES_FROM_BACKEND=true
```

Test: dashboard → Message Campaigns → New message → centre "App practice: Praxis Dr. Huber".
The message appears in the app within 5 seconds.

**Only one backend on port 8080.** Check with `lsof -nP -iTCP:8080 -sTCP:LISTEN`. Two Java
processes (one on `127.0.0.1`, one on `*`) mean app and dashboard talk to different servers.

**Real iPhone:**
1. `open ios/Runner.xcworkspace` → target Runner → Signing & Capabilities → Automatically manage
   signing → choose your Team (free Apple ID works). Bundle id taken? Use `de.kvb.kvbStatusApp.<name>`.
2. iPhone: Developer Mode on, trust the computer.
3. `flutter devices`, then
   `flutter run --release -d <iphone-id> --dart-define=API_BASE_URL=http://<LocalHostName>.local:8080/ --dart-define=MESSAGES_FROM_BACKEND=true`
   (`scutil --get LocalHostName`). Allow "Local Network" on the phone.
4. iOS allows plain http only to local addresses (see `NSAllowsLocalNetworking` in Info.plist).

## 5. How the app is built

### 5.1 Layers

```
Screens (features/)          what the user sees; only talk to controllers
   │
Controllers (core/*/…_controller.dart)   state + logic, ChangeNotifier, the UI listens
   │
Service interfaces (core/*/…)            MessageInbox, DisruptionService, AuthService
   ├── Mock…   demo data in memory (no backend, also used by tests)
   └── Http…   talks to the backend (package:http, JSON)
```

Rule: **only the `http_*.dart` files and `KvbMessage.fromJson` know the backend.**
Everything above them stays the same whichever backend you connect.

### 5.2 What happens, step by step

**Start** – `lib/main.dart`
- Reads the `--dart-define` values (`API_BASE_URL`, `MESSAGES_FROM_BACKEND`, `AUTH_BASE_URL`).
- Creates `AuthController` (Mock login unless `AUTH_BASE_URL` is set), the demo services
  (`MockMessageInbox`, `MockDisruptionService`) and a `ServerConfig` pre-filled with `API_BASE_URL`.
- `KvbStatusApp` (`lib/app.dart`) sets theme, language (`LanguageScope`) and auth (`AuthScope`)
  and shows `_AuthGate`: login screen or home screen.

**Login** – `features/auth/login_screen.dart`
- Fields: username, password, **Server-Adresse**.
- `AuthController.signIn` → `MockAuthService`: `praxis/praxis` → user "Praxis Dr. Huber";
  `admin/admin` → "Demo Administrator". The user's `displayName` is the practice name.
- The Server-Adresse goes to `ServerConfig.update` (`core/server/server_config.dart`):
  `10.39.0.135` → `http://10.39.0.135:8080/`, empty → demo mode.
- `_AuthGate` (`app.dart`): address set → creates `HttpMessageInbox` + `HttpDisruptionService`
  with that URL; empty → uses the Mock services.

**Home** – `features/home/home_screen.dart`
- Creates `MessagesController` (polls the inbox **every 5 s**) and `DisruptionsController`.
- Tab "Aktuell": tiles Umfragen (badge = unanswered), Meldungen (large), Störungen (open ones),
  red button "Störung melden". Tapping a tile opens the list screen.
- Tab "Archiv": `features/archive/archive_view.dart` builds the archive from the two
  controllers (messages, answered surveys, resolved disruptions), filter chips.

**KVB messages and surveys** – `core/messages/`
- `MessagesController.refresh()` → `MessageInbox.fetch(user)` → list of `KvbMessage`
  (`kind` INFO or SURVEY, `options`, own `answer`).
- Answering a survey (`features/messages/messages_screen.dart`) → `MessageInbox.answer(user, id, option)`.

**Disruptions** – `core/disruptions/`
- 9 types in `DisruptionKind` (same as the KVB dashboard): Hochwasser, Stromausfall, Unwetter,
  Waldbrand, Epidemie, Telefon-/Internetausfall, Chemieunfall, Zivilschutz / Krieg, Sonstiges.
- "Störung melden" (`report_disruption_screen.dart`): choose type, optional note
  (no patient data) → `DisruptionService.report`.
- "Behoben" (`disruptions_screen.dart`) → `DisruptionService.resolve`.
- The backend has no list of disruptions per practice, so the app **keeps open and resolved
  disruptions itself** (in memory) and only sends status reports.

**Errors**
- HTTP `401` → `onUnauthorized` → `AuthController.signOutBecauseBlocked()` (back to login with reason).
- Other errors → a banner/SnackBar with a German/English text from `strings.dart`.

**Language** – `core/i18n/strings.dart`: class `S`, `S.of(context).xyz`, every text in DE and EN.
`LanguageButton` toggles. No other file contains UI text.

### 5.3 What the app sends to and expects from the backend

Base URL = Server-Adresse. Identity: header `X-Practice-Name` = URL-encoded practice name
(e.g. `Praxis%20Dr.%20Huber`). Optional `Authorization: Bearer <token>` once real login exists.

**1. Fetch messages and surveys** – `http_message_inbox.dart`, every 5 s

```
GET {base}api/practice/messages
X-Practice-Name: Praxis%20Dr.%20Huber
→ 200
[
  { "id": "7", "type": "SURVEY", "title": "Können Sie arbeiten?", "body": "Hochwasser …",
    "sentAt": "2026-11-27T12:40:00Z", "options": ["Geöffnet","Eingeschränkt","Geschlossen"],
    "answer": null },
  { "id": "6", "type": "INFO", "title": "…", "body": "…", "sentAt": "…", "options": [], "answer": null }
]
```

**2. Answer a survey** – `http_message_inbox.dart`

```
POST {base}api/practice/messages/{id}/answers
X-Practice-Name: …        Content-Type: application/json
{ "answer": "Eingeschränkt" }
→ 201 (first answer) / 200 (changed) / 204
```

**3. Report a disruption** – `http_disruption_service.dart`

```
POST {base}api/status
{ "practiceName": "Praxis Dr. Huber", "status": "LIMITED",
  "message": "Störung: Stromausfall – Notstrom läuft" }
→ 200 / 201 / 204
```

**4. Disruption resolved** – same endpoint

```
POST {base}api/status
{ "practiceName": "Praxis Dr. Huber", "status": "OPERATIONAL", "message": "Störung behoben: Stromausfall" }
```
If other disruptions are still open: `"status": "LIMITED"`, message `"… Weiter offen: …"`.

Any request → `401` = practice blocked → sign out.

To connect the app to a backend with different paths or field names, change only:
the path strings in `http_message_inbox.dart` / `http_disruption_service.dart`, the request
body in `_postStatus()`, and the field names in `KvbMessage.fromJson` (`message_inbox.dart`).

### 5.4 Configuration options

| `--dart-define` | Meaning |
|---|---|
| `API_BASE_URL` | Pre-fills Server-Adresse (e.g. `http://localhost:8080/`) |
| `MESSAGES_FROM_BACKEND=true` (= `PRACTICE_API=true`) | Use `API_BASE_URL` from the start |
| `AUTH_BASE_URL` | Real login server; empty = demo login |

### 5.5 File map

```
lib/
  main.dart                          start, --dart-define → services
  app.dart                           theme, language, login gate, Server-Adresse → Http services
  core/auth/                         AuthService (+Mock, +Http), AuthController, AuthScope, SessionStore
  core/messages/                     KvbMessage, MessageInbox (+Mock, +Http), MessagesController (5 s polling)
  core/disruptions/                  DisruptionKind, Disruption, DisruptionService (+Mock, +Http), DisruptionsController
  core/server/server_config.dart     Server-Adresse parsing (adds http:// and :8080)
  core/i18n/                         strings.dart (all texts DE/EN), language_button.dart
  core/status/                       old status sender, not used by the UI any more
  features/auth/login_screen.dart
  features/home/home_screen.dart     tabs Aktuell / Archiv, tiles
  features/messages/messages_screen.dart
  features/disruptions/              report_disruption_screen.dart, disruptions_screen.dart
  features/archive/archive_view.dart
test/                                widget flow + service tests
integration_test/                    end-to-end against a running backend
```

---

## 6. All source files

Create each file at the shown path (relative to `apps/mobile`).

### `apps/mobile/pubspec.yaml`

```yaml
name: kvb_status_app
description: "KVB crisis status reporting app for healthcare professionals."
# The following line prevents the package from being accidentally published to
# pub.dev using `flutter pub publish`. This is preferred for private packages.
publish_to: 'none' # Remove this line if you wish to publish to pub.dev

# The following defines the version and build number for your application.
# A version number is three numbers separated by dots, like 1.2.43
# followed by an optional build number separated by a +.
# Both the version and the builder number may be overridden in flutter
# build by specifying --build-name and --build-number, respectively.
# In Android, build-name is used as versionName while build-number used as versionCode.
# Read more about Android versioning at https://developer.android.com/studio/publish/versioning
# In iOS, build-name is used as CFBundleShortVersionString while build-number is used as CFBundleVersion.
# Read more about iOS versioning at
# https://developer.apple.com/library/archive/documentation/General/Reference/InfoPlistKeyReference/Articles/CoreFoundationKeys.html
# In Windows, build-name is used as the major, minor, and patch parts
# of the product and file versions while build-number is used as the build suffix.
version: 1.0.0+1

environment:
  sdk: ^3.13.7

# Dependencies specify other packages that your package needs in order to work.
# To automatically upgrade your package dependencies to the latest versions
# consider running `flutter pub upgrade --major-versions`. Alternatively,
# dependencies can be manually updated by changing the version numbers below to
# the latest version available on pub.dev. To see which dependencies have newer
# versions available, run `flutter pub outdated`.
dependencies:
  flutter:
    sdk: flutter

  # The following adds the Cupertino Icons font to your application.
  # Use with the CupertinoIcons class for iOS style icons.
  cupertino_icons: ^1.0.8
  http: ^1.6.0
  meta: ^1.19.0

dev_dependencies:
  flutter_test:
    sdk: flutter
  integration_test:
    sdk: flutter

  # The "flutter_lints" package below contains a set of recommended lints to
  # encourage good coding practices. The lint set provided by the package is
  # activated in the `analysis_options.yaml` file located at the root of your
  # package. See that file for information about deactivating specific lint
  # rules and activating additional ones.
  flutter_lints: ^6.0.0

# For information on the generic Dart part of this file, see the
# following page: https://dart.dev/tools/pub/pubspec

# The following section is specific to Flutter packages.
flutter:

  # The following line ensures that the Material Icons font is
  # included with your application, so that you can use the icons in
  # the material Icons class.
  uses-material-design: true

  # To add assets to your application, add an assets section, like this:
  # assets:
  #   - images/a_dot_burr.jpeg
  #   - images/a_dot_ham.jpeg

  # An image asset can refer to one or more resolution-specific "variants", see
  # https://flutter.dev/to/resolution-aware-images

  # For details regarding adding assets from package dependencies, see
  # https://flutter.dev/to/asset-from-package

  # To add custom fonts to your application, add a fonts section here,
  # in this "flutter" section. Each entry in this list should have a
  # "family" key with the font family name, and a "fonts" key with a
  # list giving the asset and other descriptors for the font. For
  # example:
  # fonts:
  #   - family: Schyler
  #     fonts:
  #       - asset: fonts/Schyler-Regular.ttf
  #       - asset: fonts/Schyler-Italic.ttf
  #         style: italic
  #   - family: Trajan Pro
  #     fonts:
  #       - asset: fonts/TrajanPro.ttf
  #       - asset: fonts/TrajanPro_Bold.ttf
  #         weight: 700
  #
  # For details regarding fonts from package dependencies,
  # see https://flutter.dev/to/font-from-package
```

### `apps/mobile/analysis_options.yaml`

```yaml
# This file configures the analyzer, which statically analyzes Dart code to
# check for errors, warnings, and lints.
#
# The issues identified by the analyzer are surfaced in the UI of Dart-enabled
# IDEs (https://dart.dev/tools#ides-and-editors). The analyzer can also be
# invoked from the command line by running `flutter analyze`.

# The following line activates a set of recommended lints for Flutter apps,
# packages, and plugins designed to encourage good coding practices.
include: package:flutter_lints/flutter.yaml

analyzer:
  exclude:
    - build/**
    - android/**
    - ios/**
    - web/**
    - macos/**

linter:
  # The lint rules applied to this project can be customized in the
  # section below to disable rules from the `package:flutter_lints/flutter.yaml`
  # included above or to enable additional rules. A list of all available lints
  # and their documentation is published at https://dart.dev/lints.
  #
  # Instead of disabling a lint rule for the entire project in the
  # section below, it can also be suppressed for a single line of code
  # or a specific dart file by using the `// ignore: name_of_lint` and
  # `// ignore_for_file: name_of_lint` syntax on the line or in the file
  # producing the lint.
  rules:
    # avoid_print: false  # Uncomment to disable the `avoid_print` rule
    # prefer_single_quotes: true  # Uncomment to enable the `prefer_single_quotes` rule

# Additional information about this file can be found at
# https://dart.dev/guides/language/analysis-options
```

### `apps/mobile/lib/app.dart`

```dart
import 'package:flutter/material.dart';

import 'core/auth/auth_controller.dart';
import 'core/auth/auth_scope.dart';
import 'core/disruptions/disruption.dart';
import 'core/disruptions/http_disruption_service.dart';
import 'core/disruptions/mock_disruption_service.dart';
import 'core/i18n/strings.dart';
import 'core/messages/http_message_inbox.dart';
import 'core/messages/message_inbox.dart';
import 'core/server/server_config.dart';
import 'features/auth/login_screen.dart';
import 'features/home/home_screen.dart';

/// Root-Widget: Theme, AuthScope und Weiche zwischen Login und Hauptscreen.
class KvbStatusApp extends StatelessWidget {
  KvbStatusApp({
    super.key,
    required this.authController,
    this.disruptionService,
    this.messageInbox,
    this.serverConfig,
    LanguageController? languageController,
  }) : languageController = languageController ?? LanguageController();

  /// Sprache der App (DE/EN).
  final LanguageController languageController;

  final AuthController authController;

  /// `null` = Demo: Störungen bleiben in der App.
  final DisruptionService? disruptionService;

  /// `null` = kein Nachrichtenempfang (z. B. in Widget-Tests).
  final MessageInbox? messageInbox;

  /// Server-Adresse aus dem Login-Screen. Gesetzt = Backend statt der
  /// Demo-Dienste oben; `null` = kein Eingabefeld.
  final ServerConfig? serverConfig;

  @override
  Widget build(BuildContext context) {
    final base = ColorScheme.fromSeed(seedColor: const Color(0xFF005CA9));

    return LanguageScope(
      controller: languageController,
      child: AuthScope(
      controller: authController,
      child: MaterialApp(
        title: 'Statusmeldung',
        debugShowCheckedModeBanner: false,
        theme: ThemeData(
          colorScheme: base,
          scaffoldBackgroundColor: base.surface,
          inputDecorationTheme: const InputDecorationTheme(
            border: OutlineInputBorder(),
            filled: true,
          ),
          filledButtonTheme: FilledButtonThemeData(
            style: FilledButton.styleFrom(
              minimumSize: const Size.fromHeight(52),
              textStyle: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600),
            ),
          ),
        ),
        home: _AuthGate(
          controller: authController,
          disruptionService: disruptionService ?? MockDisruptionService(),
          messageInbox: messageInbox,
          serverConfig: serverConfig,
        ),
      ),
      ),
    );
  }
}

class _AuthGate extends StatefulWidget {
  const _AuthGate({
    required this.controller,
    required this.disruptionService,
    this.messageInbox,
    this.serverConfig,
  });

  final AuthController controller;
  final DisruptionService disruptionService;
  final MessageInbox? messageInbox;
  final ServerConfig? serverConfig;

  @override
  State<_AuthGate> createState() => _AuthGateState();
}

class _AuthGateState extends State<_AuthGate> {
  @override
  void initState() {
    super.initState();
    // Gespeicherte Session prüfen (bei Mock sofort: keine Session).
    widget.controller.restoreSession();
  }

  String? _backendUrl;
  MessageInbox? _backendInbox;
  DisruptionService? _backendDisruptions;

  /// Http-Dienste für die eingegebene Server-Adresse (einmal pro Adresse).
  void _syncBackend(String url) {
    if (url == _backendUrl) return;
    _backendUrl = url;
    final uri = Uri.parse(url);
    _backendInbox = HttpMessageInbox(baseUrl: uri);
    _backendDisruptions = HttpDisruptionService(baseUrl: uri);
  }

  @override
  Widget build(BuildContext context) {
    final auth = AuthScope.of(context);
    final url = widget.serverConfig?.url ?? '';
    final useBackend = url.isNotEmpty;
    if (useBackend) _syncBackend(url);

    return switch (auth.status) {
      AuthStatus.unknown => const _SplashScreen(),
      AuthStatus.unauthenticated =>
        LoginScreen(serverConfig: widget.serverConfig),
      AuthStatus.authenticated => HomeScreen(
          key: ValueKey(url),
          user: auth.user!,
          disruptionService:
              useBackend ? _backendDisruptions! : widget.disruptionService,
          messageInbox: useBackend ? _backendInbox : widget.messageInbox,
        ),
    };
  }
}

class _SplashScreen extends StatelessWidget {
  const _SplashScreen();

  @override
  Widget build(BuildContext context) {
    return const Scaffold(
      body: Center(child: CircularProgressIndicator()),
    );
  }
}
```

### `apps/mobile/lib/core/auth/auth_controller.dart`

```dart
import 'package:flutter/foundation.dart';

import 'auth_service.dart';

enum AuthStatus {
  /// Session wird geprüft (App-Start).
  unknown,
  unauthenticated,
  authenticated,
}

/// Hält den Login-Zustand und kapselt den [AuthService].
///
/// Die UI beobachtet diesen Controller und kennt keine Serverdetails.
class AuthController extends ChangeNotifier {
  AuthController(this._authService);

  final AuthService _authService;

  AuthStatus _status = AuthStatus.unknown;
  AuthUser? _user;
  bool _isBusy = false;
  String? _errorMessage;

  AuthStatus get status => _status;
  AuthUser? get user => _user;
  bool get isBusy => _isBusy;
  String? get errorMessage => _errorMessage;
  bool get isAuthenticated => _status == AuthStatus.authenticated;

  /// Beim App-Start aufrufen: stellt eine gespeicherte Session wieder her.
  Future<void> restoreSession() async {
    final user = await _authService.restoreSession();
    _user = user;
    _status = user == null ? AuthStatus.unauthenticated : AuthStatus.authenticated;
    notifyListeners();
  }

  /// Liefert `true` bei erfolgreichem Login; die Fehlermeldung steht danach
  /// in [errorMessage].
  Future<bool> signIn(String username, String password) async {
    if (_isBusy) return false;
    _isBusy = true;
    _errorMessage = null;
    notifyListeners();

    try {
      final result = await _authService.signIn(
        username: username,
        password: password,
      );

      switch (result) {
        case AuthSuccess(:final user):
          _user = user;
          _status = AuthStatus.authenticated;
          return true;
        case AuthFailure(:final message):
          _errorMessage = message;
          return false;
      }
    } finally {
      _isBusy = false;
      notifyListeners();
    }
  }

  Future<void> signOut() async {
    final current = _user;
    _user = null;
    _status = AuthStatus.unauthenticated;
    _errorMessage = null;
    notifyListeners();
    if (current != null) {
      await _authService.signOut(current);
    }
  }

  /// Der Server lehnt das Token ab (z. B. Gerät oder Praxis von der KVB
  /// gesperrt): abmelden und den Grund auf dem Login-Screen zeigen.
  Future<void> signOutBecauseBlocked() async {
    if (_status != AuthStatus.authenticated) return;
    await signOut();
    _errorMessage = 'Ihr Zugang ist nicht mehr gültig oder wurde von der KVB '
        'gesperrt. Bitte wenden Sie sich an die KVB.';
    notifyListeners();
  }

  void clearError() {
    if (_errorMessage == null) return;
    _errorMessage = null;
    notifyListeners();
  }

  /// Beispiel für Rollenprüfung in der UI:
  /// `AuthScope.of(context).hasRole(AuthRole.admin)`
  bool hasRole(AuthRole role) => _user?.hasRole(role) ?? false;
}
```

### `apps/mobile/lib/core/auth/auth_scope.dart`

```dart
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
```

### `apps/mobile/lib/core/auth/auth_service.dart`

```dart
import 'package:meta/meta.dart';

/// Rollen, die ein Authserver liefern kann.
///
/// [unknown] sorgt dafür, dass unbekannte Rollen aus einem Server-Response
/// nicht verloren gehen und die App nicht crasht.
enum AuthRole {
  admin,
  user,
  unknown;

  static AuthRole fromWire(Object? value) {
    return switch (value?.toString().toLowerCase().trim()) {
      'admin' => AuthRole.admin,
      'user' => AuthRole.user,
      _ => AuthRole.unknown,
    };
  }

  String get label => switch (this) {
        AuthRole.admin => 'Administrator',
        AuthRole.user => 'Benutzer',
        AuthRole.unknown => 'Unbekannt',
      };
}

/// Angemeldeter Benutzer inklusive Rollen.
@immutable
class AuthUser {
  const AuthUser({
    required this.id,
    required this.displayName,
    this.roles = const <AuthRole>{},
    this.accessToken,
    this.expiresAt,
  });

  final String id;
  final String displayName;
  final Set<AuthRole> roles;

  /// Token für spätere API-Aufrufe (bei Mock `null`).
  final String? accessToken;

  /// Ablaufzeitpunkt des Tokens, falls der Server `expiresIn` liefert.
  final DateTime? expiresAt;

  bool hasRole(AuthRole role) => roles.contains(role);

  bool get isTokenExpired =>
      expiresAt != null && DateTime.now().isAfter(expiresAt!);

  @override
  String toString() => 'AuthUser($id, roles: ${roles.map((r) => r.name).join(", ")})';
}

/// Warum ein Login fehlgeschlagen ist.
enum AuthFailureReason {
  invalidCredentials,
  network,
  server,
  cancelled;

  static String get defaultMessage => 'Anmeldung fehlgeschlagen.';
}

sealed class AuthResult {
  const AuthResult();
}

final class AuthSuccess extends AuthResult {
  const AuthSuccess(this.user);

  final AuthUser user;
}

final class AuthFailure extends AuthResult {
  const AuthFailure({
    required this.message,
    this.reason = AuthFailureReason.invalidCredentials,
  });

  final String message;
  final AuthFailureReason reason;

  bool get isCredentialError => reason == AuthFailureReason.invalidCredentials;
}

/// Vertrag für jede Authentifizierungs-Quelle.
///
/// Implementierungen: [MockAuthService] (Demo) und `HttpAuthService`
/// (echter Authserver). Die UI kennt nur dieses Interface.
abstract interface class AuthService {
  /// Meldet den Benutzer an. Fehler werden als [AuthFailure] zurückgegeben,
  /// nicht als Exception geworfen.
  Future<AuthResult> signIn({
    required String username,
    required String password,
  });

  /// Meldet den Benutzer ab und räumt ein eventuell gespeichertes Token auf.
  Future<void> signOut(AuthUser user);

  /// Stellt eine bestehende Session wieder her (z. B. Token aus dem
  /// Secure Storage). Liefert `null`, wenn keine gültige Session existiert.
  Future<AuthUser?> restoreSession();
}
```

### `apps/mobile/lib/core/auth/http_auth_service.dart`

```dart
import 'dart:async';
import 'dart:convert';

import 'package:http/http.dart' as http;

import 'auth_service.dart';
import 'session_store.dart';

/// Auth-Client für einen echten Authserver.
///
/// Erwartetes API (anpassbar):
///   POST {baseUrl}auth/login  {"username": "...", "password": "..."}
///     -> 200 {"accessToken": "...", "expiresIn": 3600,
///             "user": {"id": "42", "displayName": "Erika M.",
///                      "roles": ["admin", "user"]}}
///     -> 401 bei falschen Zugangsdaten
///   GET  {baseUrl}auth/me   (Authorization: Bearer TOKEN)
///     -> 200 {"id": "42", "displayName": "...", "roles": [...]}
///
/// [baseUrl] muss mit `/` enden, z. B. `https://api.example.com/v1/`.
class HttpAuthService implements AuthService {
  HttpAuthService({
    required this.baseUrl,
    http.Client? client,
    SessionStore? sessionStore,
    this.timeout = const Duration(seconds: 15),
  })  : _client = client ?? http.Client(),
        _sessionStore = sessionStore ?? InMemorySessionStore();

  final Uri baseUrl;
  final http.Client _client;
  final SessionStore _sessionStore;
  final Duration timeout;

  static const _jsonHeaders = {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  };

  @override
  Future<AuthResult> signIn({
    required String username,
    required String password,
  }) async {
    try {
      final response = await _client
          .post(
            baseUrl.resolve('auth/login'),
            headers: _jsonHeaders,
            body: jsonEncode({'username': username, 'password': password}),
          )
          .timeout(timeout);

      if (response.statusCode == 401 || response.statusCode == 403) {
        return const AuthFailure(
          message: 'Benutzername oder Passwort ist falsch.',
          reason: AuthFailureReason.invalidCredentials,
        );
      }
      if (response.statusCode != 200) {
        return AuthFailure(
          message: 'Der Anmeldeserver antwortet mit Fehler ${response.statusCode}.',
          reason: AuthFailureReason.server,
        );
      }

      final payload = _decodeJson(response.body);
      final token = payload['accessToken'] as String?;
      final userJson = payload['user'];
      if (token == null || userJson is! Map<String, dynamic>) {
        return const AuthFailure(
          message: 'Unerwartete Antwort des Anmeldeservers.',
          reason: AuthFailureReason.server,
        );
      }

      final expiresIn = payload['expiresIn'];
      final user = _userFromJson(
        userJson,
        accessToken: token,
        expiresAt: expiresIn is num
            ? DateTime.now().add(Duration(seconds: expiresIn.toInt()))
            : null,
      );

      await _sessionStore.save(token);
      return AuthSuccess(user);
    } on TimeoutException {
      return const AuthFailure(
        message: 'Zeitüberschreitung beim Anmeldeserver. Bitte erneut versuchen.',
        reason: AuthFailureReason.network,
      );
    } catch (_) {
      return const AuthFailure(
        message: 'Anmeldeserver nicht erreichbar. Bitte Netzwerk prüfen.',
        reason: AuthFailureReason.network,
      );
    }
  }

  @override
  Future<AuthUser?> restoreSession() async {
    final token = await _sessionStore.read();
    if (token == null || token.isEmpty) return null;

    try {
      final response = await _client.get(
        baseUrl.resolve('auth/me'),
        headers: {..._jsonHeaders, 'Authorization': 'Bearer $token'},
      ).timeout(timeout);

      if (response.statusCode != 200) {
        await _sessionStore.clear();
        return null;
      }

      final payload = _decodeJson(response.body);
      return _userFromJson(payload, accessToken: token);
    } catch (_) {
      // Offline o. ä.: Session bleibt gespeichert, App startet ohne Login.
      return null;
    }
  }

  @override
  Future<void> signOut(AuthUser user) async {
    await _sessionStore.clear();
    try {
      await _client.post(
        baseUrl.resolve('auth/logout'),
        headers: {..._jsonHeaders, 'Authorization': 'Bearer ${user.accessToken}'},
      ).timeout(timeout);
    } catch (_) {
      // Logout lokal trotzdem abgeschlossen.
    }
  }

  AuthUser _userFromJson(
    Map<String, dynamic> json, {
    required String accessToken,
    DateTime? expiresAt,
  }) {
    final roles = (json['roles'] as List<dynamic>? ?? const [])
        .map(AuthRole.fromWire)
        .toSet();

    return AuthUser(
      id: '${json['id'] ?? json['sub'] ?? 'unknown'}',
      displayName: (json['displayName'] ?? json['name'] ?? json['id'] ?? 'Benutzer')
          .toString(),
      roles: roles,
      accessToken: accessToken,
      expiresAt: expiresAt,
    );
  }

  Map<String, dynamic> _decodeJson(String body) =>
      jsonDecode(body) as Map<String, dynamic>;
}
```

### `apps/mobile/lib/core/auth/mock_auth_service.dart`

```dart
import 'dart:async';

import 'auth_service.dart';

/// Demo-Auth ohne Server.
///
/// Zugangsdaten: `admin` / `admin` (Rolle: Administrator) und
/// `praxis` / `praxis` (Demo-Praxis).
/// Das ist ausschließlich für Hackathon-Demos gedacht – niemals produktiv
/// verwenden, die Credentials landen im Binary.
class MockAuthService implements AuthService {
  MockAuthService({this.latency = const Duration(milliseconds: 450)});

  /// Künstliche Verzögerung, damit der Ladezustand sichtbar wird.
  final Duration latency;

  static const Map<String, _DemoAccount> _accounts = {
    'admin': _DemoAccount(
      password: 'admin',
      displayName: 'Demo Administrator',
      roles: {AuthRole.admin, AuthRole.user},
    ),
    // Demo-Praxis für Präsentationen (Name geht als practiceName ans Backend).
    'praxis': _DemoAccount(
      password: 'praxis',
      displayName: 'Praxis Dr. Huber',
      roles: {AuthRole.user},
    ),
  };

  @override
  Future<AuthResult> signIn({
    required String username,
    required String password,
  }) async {
    if (latency > Duration.zero) {
      await Future<void>.delayed(latency);
    }

    final account = _accounts[username.trim().toLowerCase()];
    if (account == null || account.password != password) {
      return const AuthFailure(
        message: 'Benutzername oder Passwort ist falsch.',
        reason: AuthFailureReason.invalidCredentials,
      );
    }

    return AuthSuccess(
      AuthUser(
        id: username.trim().toLowerCase(),
        displayName: account.displayName,
        roles: account.roles,
      ),
    );
  }

  @override
  Future<void> signOut(AuthUser user) async {}

  @override
  Future<AuthUser?> restoreSession() async => null;
}

class _DemoAccount {
  const _DemoAccount({
    required this.password,
    required this.displayName,
    required this.roles,
  });

  final String password;
  final String displayName;
  final Set<AuthRole> roles;
}
```

### `apps/mobile/lib/core/auth/session_store.dart`

```dart
/// Ablage für das Session-Token.
///
/// Default ist [InMemorySessionStore] (Token geht beim App-Neustart verloren).
/// Für Produktion: Implementierung mit `flutter_secure_storage` (Keychain /
/// Keystore) ergänzen und in `HttpAuthService` injizieren.
abstract interface class SessionStore {
  Future<void> save(String token);

  Future<String?> read();

  Future<void> clear();
}

class InMemorySessionStore implements SessionStore {
  String? _token;

  @override
  Future<void> save(String token) async => _token = token;

  @override
  Future<String?> read() async => _token;

  @override
  Future<void> clear() async => _token = null;
}
```

### `apps/mobile/lib/core/disruptions/disruption.dart`

```dart
import 'package:meta/meta.dart';

import '../auth/auth_service.dart';

/// Art der Störung, die eine Praxis an die KVB meldet.
///
/// Gleiche Arten und Schlüssel wie „New incident“ im KVB-Dashboard
/// (`TYPES` in services/status-backend/.../crisis.js).
enum DisruptionKind {
  flood('flood', 'Hochwasser'),
  power('power', 'Stromausfall'),
  storm('storm', 'Unwetter'),
  fire('fire', 'Waldbrand'),
  epidemic('epidemic', 'Epidemie'),
  comms('comms', 'Telefon-/Internetausfall'),
  chemical('chemical', 'Chemieunfall'),
  defence('defence', 'Zivilschutz / Krieg'),
  other('other', 'Sonstiges');

  const DisruptionKind(this.wire, this.label);

  /// Schlüssel wie im Dashboard (`flood`, `power`, …).
  final String wire;

  /// Deutsche Bezeichnung wie im Dashboard; geht im Text an die KVB.
  /// In der App wird über `S.kind()` übersetzt.
  final String label;

  static DisruptionKind fromWire(Object? value) {
    final text = value?.toString().toLowerCase().trim();
    for (final kind in values) {
      if (kind.wire == text) return kind;
    }
    return DisruptionKind.other;
  }
}

/// Eine von der Praxis gemeldete Störung.
///
/// Die Praxis meldet sie als „behoben“, sobald das Problem gelöst ist.
/// Die KVB kann sie zusätzlich im Dashboard schließen.
@immutable
class Disruption {
  const Disruption({
    required this.id,
    required this.kind,
    required this.reportedAt,
    this.note,
    this.resolvedAt,
  });

  final String id;
  final DisruptionKind kind;
  final DateTime reportedAt;
  final String? note;

  /// Zeitpunkt der Behebung, `null` solange offen.
  final DateTime? resolvedAt;

  bool get isResolved => resolvedAt != null;

  Disruption resolved(DateTime at) => Disruption(
        id: id,
        kind: kind,
        reportedAt: reportedAt,
        note: note,
        resolvedAt: at,
      );

  factory Disruption.fromJson(Map<String, dynamic> json) => Disruption(
        id: '${json['id']}',
        kind: DisruptionKind.fromWire(json['kind']),
        reportedAt: DateTime.tryParse('${json['reportedAt']}')?.toLocal() ??
            DateTime.now(),
        note: json['note']?.toString(),
        resolvedAt: json['resolvedAt'] == null
            ? null
            : DateTime.tryParse('${json['resolvedAt']}')?.toLocal(),
      );
}

/// Fehler beim Melden oder Laden, mit Text für die UI.
class DisruptionException implements Exception {
  const DisruptionException(this.message, {this.isUnauthorized = false});

  final String message;

  /// `true` bei 401: Token ungültig oder Zugang von der KVB gesperrt.
  final bool isUnauthorized;

  @override
  String toString() => message;
}

/// Vertrag für Störungsmeldungen.
///
/// Implementierungen: [MockDisruptionService] (Demo) und
/// `HttpDisruptionService` (Backend, Pfade bis zur API-Spezifikation vorläufig).
abstract interface class DisruptionService {
  /// Offene Störungen der eigenen Praxis (alle Geräte sehen dieselben).
  Future<List<Disruption>> openDisruptions(AuthUser user);

  /// Behobene/geschlossene Störungen der eigenen Praxis (Archiv).
  Future<List<Disruption>> closedDisruptions(AuthUser user);

  /// Meldet eine neue Störung an die KVB.
  Future<Disruption> report(
    AuthUser user, {
    required DisruptionKind kind,
    String? note,
  });

  /// Meldet eine eigene Störung als behoben.
  Future<void> resolve(AuthUser user, String disruptionId);
}
```

### `apps/mobile/lib/core/disruptions/disruptions_controller.dart`

```dart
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
```

### `apps/mobile/lib/core/disruptions/http_disruption_service.dart`

```dart
import 'dart:async';
import 'dart:convert';

import 'package:http/http.dart' as http;

import '../auth/auth_service.dart';
import 'disruption.dart';

/// Störungsmeldungen an das Backend laut `contracts/openapi.yaml`.
///
/// Die Spezifikation hat (noch) keinen eigenen Störungs-Endpunkt. Eine Störung
/// ist dort ein Status-Report, den das Dashboard live auf der Karte zeigt:
///   Störung melden → POST {baseUrl}api/status
///     {"practiceName", "status": "LIMITED", "message": "Störung: Strom – …"}
///   Behoben → POST {baseUrl}api/status
///     - keine weitere offene Störung: "status": "OPERATIONAL"
///     - sonst weiter "LIMITED" mit den noch offenen Störungen
/// `GET /api/status` ist nur für die KVB, deshalb merkt sich die App ihre
/// offenen und behobenen Störungen selbst.
class HttpDisruptionService implements DisruptionService {
  HttpDisruptionService({
    required this.baseUrl,
    http.Client? client,
    this.timeout = const Duration(seconds: 10),
  }) : _client = client ?? http.Client();

  /// Muss mit `/` enden, z. B. `http://localhost:8080/`.
  final Uri baseUrl;

  final http.Client _client;
  final Duration timeout;

  final List<Disruption> _open = [];
  final List<Disruption> _closed = [];
  int _nextId = 1;

  @override
  Future<List<Disruption>> openDisruptions(AuthUser user) async =>
      List.unmodifiable(_open);

  @override
  Future<List<Disruption>> closedDisruptions(AuthUser user) async =>
      List.unmodifiable(_closed);

  @override
  Future<Disruption> report(
    AuthUser user, {
    required DisruptionKind kind,
    String? note,
  }) async {
    final trimmed = note?.trim();
    final text = trimmed == null || trimmed.isEmpty
        ? 'Störung: ${kind.label}'
        : 'Störung: ${kind.label} – $trimmed';
    await _postStatus(user, status: 'LIMITED', message: text);

    final disruption = Disruption(
      id: 'local-${_nextId++}',
      kind: kind,
      reportedAt: DateTime.now(),
      note: trimmed == null || trimmed.isEmpty ? null : trimmed,
    );
    _open.insert(0, disruption);
    return disruption;
  }

  @override
  Future<void> resolve(AuthUser user, String disruptionId) async {
    final index = _open.indexWhere((d) => d.id == disruptionId);
    if (index < 0) return;
    final disruption = _open[index];
    final remaining = [
      for (final d in _open)
        if (d.id != disruptionId) d.kind.label,
    ];

    await _postStatus(
      user,
      status: remaining.isEmpty ? 'OPERATIONAL' : 'LIMITED',
      message: remaining.isEmpty
          ? 'Störung behoben: ${disruption.kind.label}'
          : 'Störung behoben: ${disruption.kind.label}. '
              'Weiter offen: ${remaining.join(', ')}',
    );

    _open.removeAt(index);
    _closed.insert(0, disruption.resolved(DateTime.now()));
  }

  Future<void> _postStatus(
    AuthUser user, {
    required String status,
    required String message,
  }) async {
    final token = user.accessToken;
    final http.Response response;
    try {
      response = await _client
          .post(
            baseUrl.resolve('api/status'),
            headers: {
              'Content-Type': 'application/json',
              'Accept': 'application/json',
              if (token != null && token.isNotEmpty)
                'Authorization': 'Bearer $token',
            },
            body: jsonEncode({
              'practiceName': user.displayName,
              'status': status,
              'message': message,
            }),
          )
          .timeout(timeout);
    } on TimeoutException {
      throw const DisruptionException(
        'Zeitüberschreitung – Server nicht erreichbar.',
      );
    } catch (_) {
      throw const DisruptionException(
        'Server nicht erreichbar – Meldung nicht gesendet.',
      );
    }

    switch (response.statusCode) {
      case 200 || 201 || 204:
        return;
      case 401:
        throw const DisruptionException(
          'Sitzung abgelaufen oder Zugang gesperrt.',
          isUnauthorized: true,
        );
      default:
        throw DisruptionException(
          'Serverfehler (${response.statusCode}) – bitte erneut versuchen.',
        );
    }
  }
}
```

### `apps/mobile/lib/core/disruptions/mock_disruption_service.dart`

```dart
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
```

### `apps/mobile/lib/core/i18n/language_button.dart`

```dart
import 'package:flutter/material.dart';

import 'strings.dart';

/// Umschalter DE/EN für die AppBar bzw. den Login.
class LanguageButton extends StatelessWidget {
  const LanguageButton({super.key});

  @override
  Widget build(BuildContext context) {
    final controller = LanguageScope.controllerOf(context);
    return Tooltip(
      message: S.of(context).switchLanguage,
      child: TextButton.icon(
        onPressed: controller.toggle,
        icon: const Icon(Icons.language, size: 20),
        label: Text(controller.language.code),
      ),
    );
  }
}
```

### `apps/mobile/lib/core/i18n/strings.dart`

```dart
import 'package:flutter/widgets.dart';

import '../disruptions/disruption.dart';

/// Sprachen der App. Inhalte der KVB (Titel, Texte, Antwortoptionen) kommen
/// vom Server und werden nicht übersetzt.
enum AppLanguage {
  de('DE'),
  en('EN');

  const AppLanguage(this.code);
  final String code;
}

/// Aktuelle Sprache, umschaltbar in der App (DE/EN).
class LanguageController extends ChangeNotifier {
  LanguageController([this._language = AppLanguage.de]);

  AppLanguage _language;
  AppLanguage get language => _language;

  set language(AppLanguage value) {
    if (value == _language) return;
    _language = value;
    notifyListeners();
  }

  void toggle() => language =
      _language == AppLanguage.de ? AppLanguage.en : AppLanguage.de;
}

/// Stellt Sprache und Texte im Widget-Baum bereit: `S.of(context).xyz`.
class LanguageScope extends InheritedNotifier<LanguageController> {
  const LanguageScope({
    super.key,
    required LanguageController controller,
    required super.child,
  }) : super(notifier: controller);

  static LanguageController controllerOf(BuildContext context) => context
      .dependOnInheritedWidgetOfExactType<LanguageScope>()!
      .notifier!;
}

/// Alle UI-Texte in Deutsch und Englisch.
class S {
  const S(this.language);

  final AppLanguage language;

  /// Ohne LanguageScope (z. B. in Einzeltests): Deutsch.
  static S of(BuildContext context) {
    final scope = context.dependOnInheritedWidgetOfExactType<LanguageScope>();
    return S(scope?.notifier?.language ?? AppLanguage.de);
  }

  bool get _en => language == AppLanguage.en;
  String _t(String de, String en) => _en ? en : de;

  // Allgemein
  String get appTitle => _t('Statusmeldung', 'Status report');
  String get switchLanguage => _t('Sprache: Englisch', 'Language: German');
  String get loading => _t('Wird geladen …', 'Loading …');
  String get logout => _t('Abmelden', 'Sign out');

  // Login
  String get loginPrompt => _t('Bitte melden Sie sich an.', 'Please sign in.');
  String get username => _t('Benutzername', 'Username');
  String get password => _t('Passwort', 'Password');
  String get showPassword => _t('Passwort anzeigen', 'Show password');
  String get hidePassword => _t('Passwort verbergen', 'Hide password');
  String get enterUsername =>
      _t('Bitte Benutzername eingeben.', 'Please enter your username.');
  String get enterPassword =>
      _t('Bitte Passwort eingeben.', 'Please enter your password.');
  String get signIn => _t('Anmelden', 'Sign in');
  String get server => _t('Server-Adresse', 'Server address');
  String get serverHint => _t('z. B. 10.39.0.135:8080 – leer = Demo',
      'e.g. 10.39.0.135:8080 – empty = demo');
  String get invalidServer =>
      _t('Ungültige Server-Adresse.', 'Invalid server address.');
  String get demoAccess =>
      _t('Demo-Zugang: praxis / praxis', 'Demo login: praxis / praxis');

  // Startseite
  String get tabCurrent => _t('Aktuell', 'Current');
  String get tabArchive => _t('Archiv', 'Archive');
  String get surveys => _t('Umfragen der KVB', 'KVB surveys');
  String get messages => _t('Meldungen der KVB', 'KVB messages');
  String get disruptions => _t('Störungen', 'Disruptions');
  String get noSurveys => _t('Keine Umfragen.', 'No surveys.');
  String get noMessages => _t('Keine Meldungen.', 'No messages.');
  String get noOpenDisruptions =>
      _t('Keine offenen Störungen.', 'No open disruptions.');
  String more(int n) => _t('+ $n weitere', '+ $n more');

  // Nachrichten
  String get survey => _t('Abfrage', 'Survey');
  String get information => _t('Information', 'Information');
  String yourAnswer(String answer) =>
      _t('Ihre Antwort: $answer', 'Your answer: $answer');
  String answerSent(String option) => _t(
        'Antwort „$option“ an die KVB gesendet.',
        'Answer “$option” sent to the KVB.',
      );

  // Störungen
  String get reportDisruption => _t('Störung melden', 'Report disruption');
  String get whatIsTheProblem => _t('Was ist das Problem?', 'What is the problem?');
  String get noteForKvb =>
      _t('Hinweis für die KVB (optional)', 'Note for the KVB (optional)');
  String get noPatientData =>
      _t('Keine Patientendaten eingeben', 'Do not enter patient data');
  String get sendToKvb => _t('An die KVB senden', 'Send to the KVB');
  String get sending => _t('Wird gesendet …', 'Sending …');
  String get resolved => _t('Behoben', 'Resolved');
  String resolveQuestion(String kind) => _t('„$kind“ behoben?', '“$kind” resolved?');
  String get resolveExplanation => _t(
        'Die KVB sieht danach, dass diese Störung nicht mehr besteht.',
        'The KVB will see that this disruption no longer exists.',
      );
  String get cancel => _t('Abbrechen', 'Cancel');
  String get yesResolved => _t('Ja, behoben', 'Yes, resolved');
  String reported(String kind) => _t(
        'Störung „$kind“ an die KVB gemeldet.',
        'Disruption “$kind” reported to the KVB.',
      );
  String markedResolved(String kind) => _t(
        '„$kind“ als behoben gemeldet.',
        '“$kind” reported as resolved.',
      );
  String reportedAt(String time) => _t('gemeldet $time', 'reported $time');
  String get sendFailed => _t(
        'Meldung konnte nicht gesendet werden.',
        'Report could not be sent.',
      );

  /// Gleiche Texte wie im KVB-Dashboard (DE/EN).
  String kind(DisruptionKind kind) => switch (kind) {
        DisruptionKind.flood => _t('Hochwasser', 'Flood'),
        DisruptionKind.power => _t('Stromausfall', 'Power outage'),
        DisruptionKind.storm => _t('Unwetter', 'Severe storm'),
        DisruptionKind.fire => _t('Waldbrand', 'Wildfire'),
        DisruptionKind.epidemic => _t('Epidemie', 'Epidemic'),
        DisruptionKind.comms =>
          _t('Telefon-/Internetausfall', 'Phone / internet outage'),
        DisruptionKind.chemical => _t('Chemieunfall', 'Chemical accident'),
        DisruptionKind.defence => _t('Zivilschutz / Krieg', 'Civil defence / war'),
        DisruptionKind.other => _t('Sonstiges', 'Other'),
      };

  // Archiv
  String get filterAll => _t('Alle', 'All');
  String get archiveEmpty =>
      _t('Noch keine Einträge im Archiv.', 'No entries in the archive yet.');
  String get kvbMessage => _t('Meldung der KVB', 'KVB message');
  String get surveyAnswered => _t('Umfrage beantwortet', 'Survey answered');
  String get disruptionResolved => _t('Störung behoben', 'Disruption resolved');
  String reportedAndResolved(String reported, String resolved) => _t(
        'gemeldet $reported, behoben $resolved',
        'reported $reported, resolved $resolved',
      );

  /// Bekannte Fehlermeldungen aus den Diensten (dort auf Deutsch) übersetzen.
  String error(String message) {
    if (!_en) return message;
    const map = {
      'Benutzername oder Passwort ist falsch.':
          'Username or password is incorrect.',
      'Server nicht erreichbar – Meldung nicht gesendet.':
          'Server not reachable – report not sent.',
      'Server nicht erreichbar.': 'Server not reachable.',
      'Zeitüberschreitung – Server nicht erreichbar.':
          'Timeout – server not reachable.',
      'Sitzung abgelaufen oder Zugang gesperrt.':
          'Session expired or access blocked.',
      'Nachrichten konnten nicht geladen werden.':
          'Messages could not be loaded.',
      'Antwort konnte nicht gesendet werden.': 'Answer could not be sent.',
      'Unerwartete Antwort des Servers.': 'Unexpected server response.',
      'Keine Berechtigung.': 'No permission.',
    };
    if (map[message] case final english?) return english;
    if (message.startsWith('Ihr Zugang')) {
      return 'Your access is no longer valid or was blocked by the KVB. '
          'Please contact the KVB.';
    }
    if (message.startsWith('Serverfehler')) {
      return message
          .replaceFirst('Serverfehler', 'Server error')
          .replaceFirst('bitte erneut versuchen', 'please try again');
    }
    return message;
  }
}
```

### `apps/mobile/lib/core/messages/http_message_inbox.dart`

```dart
import 'dart:async';
import 'dart:convert';

import 'package:http/http.dart' as http;

import '../auth/auth_service.dart';
import 'message_inbox.dart';

/// Nachrichten der KVB vom Quarkus-Backend.
///
/// Erwartetes API (siehe `contracts/mobile-api.md`):
///   GET  {baseUrl}api/practice/messages
///     -> 200 [{"id": "m-1", "type": "INFO"|"SURVEY", "title": "...",
///              "body": "...", "sentAt": "2026-11-27T10:15:00Z",
///              "options": ["Geöffnet", "Geschlossen"], "answer": null}]
///   POST {baseUrl}api/practice/messages/{id}/answers  {"answer": "Geöffnet"}
///     -> 200, 201 oder 204
/// Bis es Authentifizierung gibt, identifiziert der Header `X-Practice-Name`
/// die Praxis; danach `Authorization: Bearer TOKEN`. Der Server liefert nur
/// Nachrichten für diese Praxis.
class HttpMessageInbox implements MessageInbox {
  HttpMessageInbox({
    required this.baseUrl,
    http.Client? client,
    this.timeout = const Duration(seconds: 10),
  }) : _client = client ?? http.Client();

  /// Muss mit `/` enden, z. B. `http://localhost:8080/`.
  final Uri baseUrl;

  final http.Client _client;
  final Duration timeout;

  @override
  Future<List<KvbMessage>> fetch(AuthUser user) async {
    final response = await _call(
      () => _client.get(
        baseUrl.resolve('api/practice/messages'),
        headers: _headers(user),
      ),
    );
    _check(response.statusCode, const {200});

    final Object? payload;
    try {
      payload = jsonDecode(utf8.decode(response.bodyBytes));
    } catch (_) {
      throw const MessageInboxException('Unerwartete Antwort des Servers.');
    }
    if (payload is! List) {
      throw const MessageInboxException('Unerwartete Antwort des Servers.');
    }
    return [
      for (final item in payload)
        if (item is Map<String, dynamic>) KvbMessage.fromJson(item),
    ];
  }

  @override
  Future<void> answer(AuthUser user, String messageId, String answer) async {
    final response = await _call(
      () => _client.post(
        baseUrl.resolve(
          'api/practice/messages/${Uri.encodeComponent(messageId)}/answers',
        ),
        headers: {..._headers(user), 'Content-Type': 'application/json'},
        body: jsonEncode({'answer': answer}),
      ),
    );
    _check(response.statusCode, const {200, 201, 204});
  }

  Map<String, String> _headers(AuthUser user) {
    final token = user.accessToken;
    return {
      'Accept': 'application/json',
      'X-Practice-Name': Uri.encodeComponent(user.displayName),
      if (token != null && token.isNotEmpty) 'Authorization': 'Bearer $token',
    };
  }

  Future<http.Response> _call(Future<http.Response> Function() request) async {
    try {
      return await request().timeout(timeout);
    } on TimeoutException {
      throw const MessageInboxException(
        'Zeitüberschreitung – Server nicht erreichbar.',
      );
    } on MessageInboxException {
      rethrow;
    } catch (_) {
      throw const MessageInboxException('Server nicht erreichbar.');
    }
  }

  void _check(int statusCode, Set<int> ok) {
    if (ok.contains(statusCode)) return;
    if (statusCode == 401) {
      throw const MessageInboxException(
        'Sitzung abgelaufen oder Zugang gesperrt.',
        isUnauthorized: true,
      );
    }
    throw MessageInboxException(switch (statusCode) {
      401 => 'Sitzung abgelaufen – bitte neu anmelden.',
      403 => 'Keine Berechtigung.',
      404 => 'Nachricht nicht gefunden.',
      _ => 'Serverfehler ($statusCode) – bitte erneut versuchen.',
    });
  }
}
```

### `apps/mobile/lib/core/messages/message_inbox.dart`

```dart
import 'package:meta/meta.dart';

import '../auth/auth_service.dart';

/// Art einer Nachricht der KVB.
enum MessageKind {
  /// Reine Information, keine Antwort nötig.
  info('INFO'),

  /// Abfrage mit festen Antwortmöglichkeiten.
  survey('SURVEY');

  const MessageKind(this.wire);

  /// Wert im JSON (`type`).
  final String wire;

  static MessageKind fromWire(Object? value) =>
      value?.toString().toUpperCase().trim() == 'SURVEY'
          ? MessageKind.survey
          : MessageKind.info;
}

/// Nachricht der KVB an den angemeldeten Benutzer.
///
/// Der Server liefert nur Nachrichten, die die KVB für diesen Benutzer
/// freigegeben hat. Die App filtert nichts selbst.
@immutable
class KvbMessage {
  const KvbMessage({
    required this.id,
    required this.kind,
    required this.title,
    required this.body,
    required this.sentAt,
    this.options = const <String>[],
    this.answer,
  });

  final String id;
  final MessageKind kind;
  final String title;
  final String body;
  final DateTime sentAt;

  /// Antwortmöglichkeiten bei einer Abfrage, z. B. `["Geöffnet", "Geschlossen"]`.
  final List<String> options;

  /// Bereits gegebene Antwort, `null` solange offen.
  final String? answer;

  bool get needsAnswer =>
      kind == MessageKind.survey && options.isNotEmpty && answer == null;

  KvbMessage withAnswer(String? value) => KvbMessage(
        id: id,
        kind: kind,
        title: title,
        body: body,
        sentAt: sentAt,
        options: options,
        answer: value,
      );

  factory KvbMessage.fromJson(Map<String, dynamic> json) {
    final rawOptions = json['options'];
    return KvbMessage(
      id: '${json['id']}',
      kind: MessageKind.fromWire(json['type']),
      title: (json['title'] ?? '').toString(),
      body: (json['body'] ?? '').toString(),
      sentAt: DateTime.tryParse('${json['sentAt']}')?.toLocal() ??
          DateTime.now(),
      options: rawOptions is List
          ? rawOptions.map((o) => o.toString()).toList(growable: false)
          : const <String>[],
      answer: json['answer']?.toString(),
    );
  }
}

/// Fehler beim Laden oder Beantworten, mit Text für die UI.
class MessageInboxException implements Exception {
  const MessageInboxException(this.message, {this.isUnauthorized = false});

  final String message;

  /// `true` bei 401: Token ungültig oder Zugang von der KVB gesperrt.
  final bool isUnauthorized;

  @override
  String toString() => message;
}

/// Vertrag für den Nachrichtenempfang.
///
/// Implementierungen: [MockMessageInbox] (Demo) und `HttpMessageInbox`
/// (Backend). Die UI kennt nur dieses Interface.
abstract interface class MessageInbox {
  /// Alle Nachrichten der KVB an diesen Benutzer.
  Future<List<KvbMessage>> fetch(AuthUser user);

  /// Beantwortet eine Abfrage mit einer der [KvbMessage.options].
  Future<void> answer(AuthUser user, String messageId, String answer);
}
```

### `apps/mobile/lib/core/messages/messages_controller.dart`

```dart
import 'dart:async';

import 'package:flutter/foundation.dart';

import '../auth/auth_service.dart';
import 'message_inbox.dart';

/// Hält die Nachrichten des angemeldeten Benutzers und fragt den Server
/// regelmäßig ab (Polling statt Push für das MVP).
class MessagesController extends ChangeNotifier {
  MessagesController({
    required this.inbox,
    required this.user,
    this.pollInterval = const Duration(seconds: 5),
    this.onUnauthorized,
  });

  final MessageInbox inbox;
  final AuthUser user;
  final Duration pollInterval;

  /// Wird bei 401 aufgerufen (Zugang gesperrt). Polling stoppt dann.
  final VoidCallback? onUnauthorized;

  List<KvbMessage> _messages = const [];
  final Set<String> _answering = {};
  String? _errorMessage;
  bool _isLoading = false;
  bool _disposed = false;
  Timer? _timer;

  /// Neueste zuerst.
  List<KvbMessage> get messages => _messages;
  String? get errorMessage => _errorMessage;
  bool get isLoading => _isLoading;
  int get openCount => _messages.where((m) => m.needsAnswer).length;

  /// Nachrichten einer Art. Umfragen: offene zuerst, sonst neueste zuerst.
  List<KvbMessage> messagesOf(MessageKind kind) {
    final list = _messages.where((m) => m.kind == kind).toList()
      ..sort((a, b) {
        if (a.needsAnswer != b.needsAnswer) return a.needsAnswer ? -1 : 1;
        return b.sentAt.compareTo(a.sentAt);
      });
    return list;
  }
  bool isAnswering(String messageId) => _answering.contains(messageId);

  void start() {
    refresh();
    _timer?.cancel();
    _timer = Timer.periodic(pollInterval, (_) => refresh());
  }

  Future<void> refresh() async {
    if (_isLoading || _disposed) return;
    _isLoading = true;
    try {
      final loaded = await inbox.fetch(user);
      final local = {for (final m in _messages) m.id: m.answer};
      _messages = [
        // Eine lokal gerade gesendete Antwort nicht durch ältere Daten verlieren.
        for (final m in loaded)
          m.answer == null && local[m.id] != null
              ? m.withAnswer(local[m.id])
              : m,
      ]..sort((a, b) => b.sentAt.compareTo(a.sentAt));
      _errorMessage = null;
    } on MessageInboxException catch (e) {
      _errorMessage = e.message;
      if (e.isUnauthorized) _handleUnauthorized();
    } catch (_) {
      _errorMessage = 'Nachrichten konnten nicht geladen werden.';
    } finally {
      _isLoading = false;
      _notify();
    }
  }

  /// Liefert `null` bei Erfolg, sonst die Fehlermeldung.
  Future<String?> answer(KvbMessage message, String option) async {
    if (_answering.contains(message.id)) return null;
    _answering.add(message.id);
    _notify();
    try {
      await inbox.answer(user, message.id, option);
      _messages = [
        for (final m in _messages) m.id == message.id ? m.withAnswer(option) : m,
      ];
      return null;
    } on MessageInboxException catch (e) {
      if (e.isUnauthorized) _handleUnauthorized();
      return e.message;
    } catch (_) {
      return 'Antwort konnte nicht gesendet werden.';
    } finally {
      _answering.remove(message.id);
      _notify();
    }
  }

  void _handleUnauthorized() {
    _timer?.cancel();
    _timer = null;
    onUnauthorized?.call();
  }

  void _notify() {
    if (!_disposed) notifyListeners();
  }

  @override
  void dispose() {
    _disposed = true;
    _timer?.cancel();
    super.dispose();
  }
}
```

### `apps/mobile/lib/core/messages/mock_message_inbox.dart`

```dart
import '../auth/auth_service.dart';
import 'message_inbox.dart';

/// Demo-Nachrichten ohne Server.
///
/// Sofort eine Information, nach [surveyDelay] eine Abfrage der KVB,
/// damit der Empfang in der Demo sichtbar wird.
class MockMessageInbox implements MessageInbox {
  MockMessageInbox({
    this.surveyDelay = const Duration(seconds: 15),
    this.latency = const Duration(milliseconds: 250),
    DateTime Function()? clock,
  }) : _clock = clock ?? DateTime.now;

  final Duration surveyDelay;
  final Duration latency;
  final DateTime Function() _clock;

  DateTime? _start;
  final Map<String, String> _answers = {};

  @override
  Future<List<KvbMessage>> fetch(AuthUser user) async {
    await _wait();
    final start = _start ??= _clock();
    final now = _clock();

    final all = [
      KvbMessage(
        id: 'demo-notdienst',
        kind: MessageKind.info,
        title: 'Notdienst-Regelung ab heute 18 Uhr',
        body: 'Der ärztliche Bereitschaftsdienst im Raum Passau wird '
            'verstärkt. Patienten können an die 116117 verwiesen werden.',
        sentAt: start.subtract(const Duration(hours: 3)),
      ),
      KvbMessage(
        id: 'demo-strom',
        kind: MessageKind.info,
        title: 'Stromausfall Landkreis Passau',
        body: 'Der Netzbetreiber rechnet mit Ausfällen bis morgen früh. '
            'Bitte Notstrom und Kühlketten prüfen.',
        sentAt: start.subtract(const Duration(hours: 1)),
      ),
      KvbMessage(
        id: 'demo-material',
        kind: MessageKind.survey,
        title: 'Fehlt Ihnen Material?',
        body: 'Die KVB koordiniert Lieferungen. Bitte kurz angeben.',
        sentAt: start.subtract(const Duration(minutes: 30)),
        options: const ['Nein', 'Ja, Verbandsmaterial', 'Ja, Medikamente'],
      ),
      KvbMessage(
        id: 'demo-info',
        kind: MessageKind.info,
        title: 'Hochwasserlage an der Donau',
        body: 'Die KVB beobachtet die Lage in Ihrer Region. Bitte melden Sie '
            'Einschränkungen Ihrer Praxis über diese App.',
        sentAt: start,
      ),
      KvbMessage(
        id: 'demo-survey',
        kind: MessageKind.survey,
        title: 'Ist Ihre Praxis heute geöffnet?',
        body: 'Abfrage der KVB für Ihr Gebiet. Bitte antworten Sie mit '
            'einem Tipp.',
        sentAt: start.add(surveyDelay),
        options: const ['Geöffnet', 'Eingeschränkt', 'Geschlossen'],
      ),
    ];

    return [
      for (final message in all)
        if (!message.sentAt.isAfter(now))
          message.withAnswer(_answers[message.id]),
    ];
  }

  @override
  Future<void> answer(AuthUser user, String messageId, String answer) async {
    await _wait();
    _answers[messageId] = answer;
  }

  Future<void> _wait() async {
    if (latency > Duration.zero) {
      await Future<void>.delayed(latency);
    }
  }
}
```

### `apps/mobile/lib/core/server/server_config.dart`

```dart
import 'package:flutter/foundation.dart';

/// Backend-Adresse, die auf dem Login-Screen eingegeben wird.
///
/// Leer = Demo-Modus (Daten bleiben in der App). Für die Demo muss die
/// Laptop-IP so nicht fest in die App gebaut werden.
class ServerConfig extends ChangeNotifier {
  ServerConfig({String initialUrl = ''}) : _url = normalize(initialUrl) ?? '';

  String _url;

  /// Normalisierte Adresse, z. B. `http://10.39.0.135:8080/`; leer = Demo.
  String get url => _url;

  Uri? get uri => _url.isEmpty ? null : Uri.parse(_url);

  bool get isDemo => _url.isEmpty;

  /// Übernimmt eine Eingabe. Gibt `false` zurück, wenn sie ungültig ist.
  bool update(String input) {
    final normalized = normalize(input);
    if (normalized == null) return false;
    if (normalized != _url) {
      _url = normalized;
      notifyListeners();
    }
    return true;
  }

  /// `10.39.0.135` → `http://10.39.0.135:8080/`.
  /// Ohne Schema wird `http://` ergänzt, ohne Port bei http `:8080`
  /// (Quarkus-Standard). `''` = Demo, `null` = ungültig.
  static String? normalize(String input) {
    var text = input.trim();
    if (text.isEmpty) return '';
    final hadScheme = text.contains('://');
    if (!hadScheme) text = 'http://$text';

    final parsed = Uri.tryParse(text);
    if (parsed == null ||
        parsed.host.isEmpty ||
        (parsed.scheme != 'http' && parsed.scheme != 'https')) {
      return null;
    }

    var uri = parsed;
    if (!hadScheme && !parsed.hasPort) uri = uri.replace(port: 8080);
    final path = uri.path.endsWith('/') ? uri.path : '${uri.path}/';
    return uri.replace(path: path, query: null, fragment: null).toString();
  }
}
```

### `apps/mobile/lib/core/status/http_status_sender.dart`

```dart
import 'dart:async';
import 'dart:convert';

import 'package:http/http.dart' as http;

import '../auth/auth_service.dart';
import 'status_sender.dart';

/// Schickt Statusmeldungen an das Quarkus-Backend.
///
/// `POST {baseUrl}api/status` mit
/// `{"practiceName": "...", "status": "OPERATIONAL"|"LIMITED"|"CLOSED",
///   "message": "..."}` (siehe `StatusResource.java`).
///
/// Noch ohne Authentifizierung: die Praxis wird über `practiceName`
/// (Anzeigename aus dem Login) identifiziert. Ein Token wird mitgeschickt,
/// sobald es eins gibt.
class HttpStatusSender implements StatusSender {
  HttpStatusSender({
    required this.baseUrl,
    http.Client? client,
    this.timeout = const Duration(seconds: 10),
  }) : _client = client ?? http.Client();

  /// Muss mit `/` enden, z. B. `http://localhost:8080/`.
  final Uri baseUrl;

  final http.Client _client;
  final Duration timeout;

  @override
  Future<StatusSendResult> send({
    required AuthUser user,
    required StatusKind kind,
    String? note,
  }) async {
    final token = user.accessToken;

    try {
      final response = await _client
          .post(
            baseUrl.resolve('api/status'),
            headers: {
              'Content-Type': 'application/json',
              'Accept': 'application/json',
              if (token != null && token.isNotEmpty)
                'Authorization': 'Bearer $token',
            },
            body: jsonEncode({
              'practiceName': user.displayName,
              'status': kind.wire,
              if (note != null && note.trim().isNotEmpty)
                'message': note.trim(),
            }),
          )
          .timeout(timeout);

      return switch (response.statusCode) {
        200 || 201 => StatusSendResult.success(DateTime.now()),
        401 => const StatusSendResult.failure(
            'Sitzung abgelaufen oder Zugang gesperrt.',
            isUnauthorized: true,
          ),
        403 => const StatusSendResult.failure(
            'Keine Berechtigung für diese Meldung.',
          ),
        _ => StatusSendResult.failure(
            'Serverfehler (${response.statusCode}) – bitte erneut versuchen.',
          ),
      };
    } on TimeoutException {
      return const StatusSendResult.failure(
        'Zeitüberschreitung – Server nicht erreichbar.',
      );
    } catch (_) {
      return const StatusSendResult.failure(
        'Server nicht erreichbar – Meldung nicht gesendet.',
      );
    }
  }
}
```

### `apps/mobile/lib/core/status/status_sender.dart`

```dart
import '../../core/auth/auth_service.dart';

/// Die drei Status einer Praxis. Werte wie im Backend (`PracticeStatus.status`).
enum StatusKind {
  open('OPERATIONAL', 'Geöffnet'),
  limited('LIMITED', 'Eingeschränkt'),
  closed('CLOSED', 'Geschlossen');

  const StatusKind(this.wire, this.label);

  /// Wert, den das Backend erwartet (`type` im JSON).
  final String wire;

  /// Beschriftung in der UI.
  final String label;
}

/// Ergebnis eines Sendeversuchs.
class StatusSendResult {
  const StatusSendResult.success(this.reportedAt)
      : errorMessage = null,
        isUnauthorized = false;

  const StatusSendResult.failure(this.errorMessage, {this.isUnauthorized = false})
      : reportedAt = null;

  final DateTime? reportedAt;
  final String? errorMessage;

  /// `true` bei 401: Token ungültig oder Zugang von der KVB gesperrt.
  final bool isUnauthorized;

  bool get isSuccess => errorMessage == null;
}

/// Vertrag für das Melden eines Status.
///
/// Implementierung: [HttpStatusSender] (Backend). Ohne Backend bleibt der
/// Parameter in der App einfach `null` und die Meldung wird nur lokal
/// angezeigt.
abstract interface class StatusSender {
  Future<StatusSendResult> send({
    required AuthUser user,
    required StatusKind kind,
    String? note,
  });
}
```

### `apps/mobile/lib/features/archive/archive_view.dart`

```dart
import 'package:flutter/material.dart';

import '../../core/disruptions/disruption.dart';
import '../../core/disruptions/disruptions_controller.dart';
import '../../core/i18n/strings.dart';
import '../../core/messages/message_inbox.dart';
import '../../core/messages/messages_controller.dart';
import '../disruptions/report_disruption_screen.dart';

enum _Filter { all, messages, surveys, disruptions }

/// Archiv (zweiter Tab): alles Abgeschlossene und der Verlauf.
///   - Meldungen der KVB
///   - beantwortete Umfragen mit der eigenen Antwort
///   - behobene Störungen mit Zeit von Meldung und Behebung
/// Neueste zuerst, filterbar.
class ArchiveView extends StatefulWidget {
  const ArchiveView({
    super.key,
    required this.disruptions,
    this.messages,
  });

  final DisruptionsController disruptions;
  final MessagesController? messages;

  @override
  State<ArchiveView> createState() => _ArchiveViewState();
}

class _ArchiveViewState extends State<ArchiveView> {
  _Filter _filter = _Filter.all;

  @override
  Widget build(BuildContext context) {
    final messages = widget.messages;
    return ListenableBuilder(
      listenable: Listenable.merge([?messages, widget.disruptions]),
      builder: (context, _) {
        final entries = _entries()..sort((a, b) => b.time.compareTo(a.time));
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.fromLTRB(16, 4, 16, 8),
              child: Row(
                children: [
                  for (final f in _Filter.values) ...[
                    ChoiceChip(
                      label: Text(_label(f)),
                      selected: _filter == f,
                      onSelected: (_) => setState(() => _filter = f),
                    ),
                    const SizedBox(width: 8),
                  ],
                ],
              ),
            ),
            Expanded(
              child: RefreshIndicator(
                onRefresh: () async {
                  await Future.wait([
                    if (messages != null) messages.refresh(),
                    widget.disruptions.load(),
                  ]);
                },
                child: entries.isEmpty
                    ? ListView(
                        children: [
                          const SizedBox(height: 120),
                          Center(child: Text(S.of(context).archiveEmpty)),
                        ],
                      )
                    : ListView.separated(
                        padding: const EdgeInsets.fromLTRB(16, 0, 16, 24),
                        itemCount: entries.length,
                        separatorBuilder: (_, _) => const Divider(height: 1),
                        itemBuilder: (context, i) =>
                            _ArchiveTile(entry: entries[i]),
                      ),
              ),
            ),
          ],
        );
      },
    );
  }

  String _label(_Filter f) {
    final s = S.of(context);
    return switch (f) {
      _Filter.all => s.filterAll,
      _Filter.messages => s.messages,
      _Filter.surveys => s.surveys,
      _Filter.disruptions => s.disruptions,
    };
  }

  List<_Entry> _entries() {
    final show = _filter;
    final s = S.of(context);
    final all = widget.messages?.messages ?? const <KvbMessage>[];
    return [
      if (show == _Filter.all || show == _Filter.messages)
        for (final m in all.where((m) => m.kind == MessageKind.info))
          _Entry(
            icon: Icons.campaign_outlined,
            title: m.title,
            subtitle: m.body,
            time: m.sentAt,
            label: s.kvbMessage,
          ),
      if (show == _Filter.all || show == _Filter.surveys)
        for (final m in all.where(
          (m) => m.kind == MessageKind.survey && m.answer != null,
        ))
          _Entry(
            icon: Icons.check_circle_outline,
            title: m.title,
            subtitle: s.yourAnswer(m.answer!),
            time: m.sentAt,
            label: s.surveyAnswered,
          ),
      if (show == _Filter.all || show == _Filter.disruptions)
        for (final d in widget.disruptions.closed) _disruptionEntry(d),
    ];
  }

  _Entry _disruptionEntry(Disruption d) {
    String clock(DateTime t) => TimeOfDay.fromDateTime(t).format(context);
    final resolvedAt = d.resolvedAt ?? d.reportedAt;
    final note = d.note == null ? '' : ' · ${d.note}';
    final s = S.of(context);
    return _Entry(
      icon: d.kind.icon,
      title: s.kind(d.kind),
      subtitle:
          '${s.reportedAndResolved(clock(d.reportedAt), clock(resolvedAt))}'
          '$note',
      time: resolvedAt,
      label: s.disruptionResolved,
      done: true,
    );
  }
}

class _Entry {
  const _Entry({
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.time,
    required this.label,
    this.done = false,
  });

  final IconData icon;
  final String title;
  final String subtitle;
  final DateTime time;

  /// Art des Eintrags, z. B. „Störung behoben“.
  final String label;
  final bool done;
}

class _ArchiveTile extends StatelessWidget {
  const _ArchiveTile({required this.entry});

  final _Entry entry;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    String two(int n) => n.toString().padLeft(2, '0');
    final t = entry.time;
    final when = '${two(t.day)}.${two(t.month)}. '
        '${TimeOfDay.fromDateTime(t).format(context)}';
    return ListTile(
      contentPadding: const EdgeInsets.symmetric(vertical: 4),
      leading: Icon(
        entry.icon,
        color: entry.done ? const Color(0xFF2E7D32) : theme.colorScheme.primary,
      ),
      title: Text(entry.title, maxLines: 1, overflow: TextOverflow.ellipsis),
      subtitle: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(entry.subtitle, maxLines: 2, overflow: TextOverflow.ellipsis),
          const SizedBox(height: 2),
          Text(
            '${entry.label} · $when',
            style: theme.textTheme.bodySmall?.copyWith(
              color: theme.colorScheme.onSurfaceVariant,
            ),
          ),
        ],
      ),
    );
  }
}
```

### `apps/mobile/lib/features/auth/login_screen.dart`

```dart
import 'package:flutter/material.dart';

import '../../core/auth/auth_scope.dart';
import '../../core/i18n/language_button.dart';
import '../../core/i18n/strings.dart';
import '../../core/server/server_config.dart';

/// Loginmaske. Kennt nur den [AuthController], nicht den Server dahinter.
class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key, this.serverConfig});

  /// `null` = kein Feld für die Server-Adresse (feste Konfiguration).
  final ServerConfig? serverConfig;

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _formKey = GlobalKey<FormState>();
  final _usernameController = TextEditingController();
  final _passwordController = TextEditingController();
  late final _serverController =
      TextEditingController(text: widget.serverConfig?.url ?? '');
  bool _obscurePassword = true;

  @override
  void dispose() {
    _usernameController.dispose();
    _passwordController.dispose();
    _serverController.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final auth = AuthScope.of(context);
    if (auth.isBusy) return;
    FocusScope.of(context).unfocus();

    if (!(_formKey.currentState?.validate() ?? false)) return;
    widget.serverConfig?.update(_serverController.text);

    // Ergebnis wird nicht direkt ausgewertet: der Controller benachrichtigt
    // die UI, die bei Erfolg automatisch auf den Hauptscreen wechselt.
    await auth.signIn(
      _usernameController.text.trim(),
      _passwordController.text,
    );
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final auth = AuthScope.of(context);
    final error = auth.errorMessage;
    final s = S.of(context);

    return Scaffold(
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        actions: const [LanguageButton(), SizedBox(width: 8)],
      ),
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 420),
              child: AutofillGroup(
                child: Form(
                  key: _formKey,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Icon(
                        Icons.health_and_safety_outlined,
                        size: 56,
                        color: theme.colorScheme.primary,
                      ),
                      const SizedBox(height: 16),
                      Text(
                        s.appTitle,
                        textAlign: TextAlign.center,
                        style: theme.textTheme.headlineSmall?.copyWith(
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                      const SizedBox(height: 8),
                      Text(
                        s.loginPrompt,
                        textAlign: TextAlign.center,
                        style: theme.textTheme.bodyMedium?.copyWith(
                          color: theme.colorScheme.onSurfaceVariant,
                        ),
                      ),
                      const SizedBox(height: 32),
                      TextFormField(
                        controller: _usernameController,
                        enabled: !auth.isBusy,
                        autofocus: true,
                        autocorrect: false,
                        textInputAction: TextInputAction.next,
                        autofillHints: const [AutofillHints.username],
                        decoration: InputDecoration(
                          labelText: s.username,
                          prefixIcon: const Icon(Icons.person_outline),
                        ),
                        validator: (value) =>
                            (value == null || value.trim().isEmpty)
                                ? s.enterUsername
                                : null,
                      ),
                      const SizedBox(height: 16),
                      TextFormField(
                        controller: _passwordController,
                        enabled: !auth.isBusy,
                        obscureText: _obscurePassword,
                        textInputAction: TextInputAction.done,
                        autofillHints: const [AutofillHints.password],
                        onFieldSubmitted: (_) => _submit(),
                        decoration: InputDecoration(
                          labelText: s.password,
                          prefixIcon: const Icon(Icons.lock_outline),
                          suffixIcon: IconButton(
                            tooltip: _obscurePassword
                                ? s.showPassword
                                : s.hidePassword,
                            icon: Icon(
                              _obscurePassword
                                  ? Icons.visibility_outlined
                                  : Icons.visibility_off_outlined,
                            ),
                            onPressed: () => setState(
                              () => _obscurePassword = !_obscurePassword,
                            ),
                          ),
                        ),
                        validator: (value) => (value == null || value.isEmpty)
                            ? s.enterPassword
                            : null,
                      ),
                      if (widget.serverConfig != null) ...[
                        const SizedBox(height: 16),
                        TextFormField(
                          key: const Key('server-field'),
                          controller: _serverController,
                          enabled: !auth.isBusy,
                          autocorrect: false,
                          keyboardType: TextInputType.url,
                          decoration: InputDecoration(
                            labelText: s.server,
                            hintText: s.serverHint,
                            prefixIcon: const Icon(Icons.dns_outlined),
                          ),
                          validator: (value) =>
                              ServerConfig.normalize(value ?? '') == null
                                  ? s.invalidServer
                                  : null,
                        ),
                      ],
                      if (error != null) ...[
                        const SizedBox(height: 16),
                        _ErrorBanner(message: s.error(error)),
                      ],
                      const SizedBox(height: 24),
                      FilledButton(
                        onPressed: auth.isBusy ? null : _submit,
                        child: auth.isBusy
                            ? const SizedBox(
                                height: 22,
                                width: 22,
                                child: CircularProgressIndicator(strokeWidth: 2.5),
                              )
                            : Text(s.signIn),
                      ),
                      const SizedBox(height: 24),
                      Text(
                        s.demoAccess,
                        textAlign: TextAlign.center,
                        style: theme.textTheme.bodySmall?.copyWith(
                          color: theme.colorScheme.onSurfaceVariant,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _ErrorBanner extends StatelessWidget {
  const _ErrorBanner({required this.message});

  final String message;

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;

    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: colors.errorContainer,
        borderRadius: BorderRadius.circular(12),
      ),
      child: Row(
        children: [
          Icon(Icons.error_outline, color: colors.onErrorContainer),
          const SizedBox(width: 12),
          Expanded(
            child: Text(
              message,
              style: TextStyle(color: colors.onErrorContainer),
            ),
          ),
        ],
      ),
    );
  }
}
```

### `apps/mobile/lib/features/disruptions/disruptions_screen.dart`

```dart
import 'package:flutter/material.dart';

import '../../core/disruptions/disruption.dart';
import '../../core/disruptions/disruptions_controller.dart';
import '../../core/i18n/strings.dart';
import 'report_disruption_screen.dart';

/// Offene Störungen der Praxis. „Behoben“ gibt es nur bei gemeldeten Störungen.
class DisruptionsScreen extends StatelessWidget {
  const DisruptionsScreen({
    super.key,
    required this.controller,
    required this.onReport,
  });

  final DisruptionsController controller;

  /// Öffnet den Meldedialog (gleiche Funktion wie auf dem Hauptscreen).
  final VoidCallback onReport;

  Future<void> _resolve(BuildContext context, Disruption disruption) async {
    final confirmed = await confirmResolve(context, disruption);
    if (!confirmed || !context.mounted) return;
    final s = S.of(context);
    final messenger = ScaffoldMessenger.of(context)..hideCurrentSnackBar();
    final error = await controller.resolve(disruption);
    messenger.showSnackBar(
      SnackBar(
        content: Text(
          error == null
              ? s.markedResolved(s.kind(disruption.kind))
              : s.error(error),
        ),
        behavior: SnackBarBehavior.floating,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(S.of(context).disruptions)),
      body: SafeArea(
        child: ListenableBuilder(
          listenable: controller,
          builder: (context, _) {
            final open = controller.open;
            final error = controller.errorMessage;
            return RefreshIndicator(
              onRefresh: controller.load,
              child: ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  if (error != null) ...[
                    Text(
                      S.of(context).error(error),
                      style: TextStyle(
                        color: Theme.of(context).colorScheme.error,
                      ),
                    ),
                    const SizedBox(height: 12),
                  ],
                  if (open.isEmpty)
                    Padding(
                      padding: const EdgeInsets.only(top: 80),
                      child: Center(
                        child: Text(S.of(context).noOpenDisruptions),
                      ),
                    ),
                  for (final d in open)
                    DisruptionTile(
                      disruption: d,
                      onResolve: () => _resolve(context, d),
                    ),
                ],
              ),
            );
          },
        ),
      ),
      bottomNavigationBar: SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 16),
          child: ReportDisruptionButton(onPressed: onReport),
        ),
      ),
    );
  }
}

/// Rückfrage vor „Behoben“, damit eine bestehende Störung nicht aus Versehen
/// bei der KVB verschwindet.
Future<bool> confirmResolve(BuildContext context, Disruption disruption) async {
  final s = S.of(context);
  final confirmed = await showDialog<bool>(
    context: context,
    builder: (context) => AlertDialog(
      title: Text(s.resolveQuestion(s.kind(disruption.kind))),
      content: Text(s.resolveExplanation),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(false),
          child: Text(s.cancel),
        ),
        FilledButton(
          onPressed: () => Navigator.of(context).pop(true),
          style: FilledButton.styleFrom(minimumSize: const Size(0, 44)),
          child: Text(s.yesResolved),
        ),
      ],
    ),
  );
  return confirmed == true;
}

/// Großer roter Button „Störung melden“.
class ReportDisruptionButton extends StatelessWidget {
  const ReportDisruptionButton({super.key, required this.onPressed});

  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    return FilledButton.icon(
      onPressed: onPressed,
      icon: const Icon(Icons.warning_amber_rounded, size: 28),
      label: Text(S.of(context).reportDisruption),
      style: FilledButton.styleFrom(
        backgroundColor: const Color(0xFFC62828),
        foregroundColor: Colors.white,
        minimumSize: const Size.fromHeight(60),
        textStyle: const TextStyle(fontSize: 20, fontWeight: FontWeight.bold),
      ),
    );
  }
}

/// Eine offene Störung mit „Behoben“-Button.
class DisruptionTile extends StatelessWidget {
  const DisruptionTile({
    super.key,
    required this.disruption,
    required this.onResolve,
  });

  final Disruption disruption;
  final VoidCallback onResolve;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final time = TimeOfDay.fromDateTime(disruption.reportedAt).format(context);
    final note = disruption.note;
    return Card(
      elevation: 0,
      margin: const EdgeInsets.only(bottom: 8),
      color: theme.colorScheme.errorContainer.withValues(alpha: 0.5),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 12, 12, 12),
        child: Row(
          children: [
            Icon(disruption.kind.icon, color: theme.colorScheme.error),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    S.of(context).kind(disruption.kind),
                    style: theme.textTheme.titleSmall,
                  ),
                  Text(
                    S.of(context).reportedAt(time),
                    style: theme.textTheme.bodySmall,
                  ),
                  if (note != null)
                    Text(note, maxLines: 2, overflow: TextOverflow.ellipsis),
                ],
              ),
            ),
            const SizedBox(width: 8),
            OutlinedButton.icon(
              onPressed: onResolve,
              icon: const Icon(Icons.check, size: 18),
              label: Text(S.of(context).resolved),
              style: OutlinedButton.styleFrom(
                foregroundColor: const Color(0xFF2E7D32),
                side: const BorderSide(color: Color(0xFF2E7D32)),
                visualDensity: VisualDensity.compact,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
```

### `apps/mobile/lib/features/disruptions/report_disruption_screen.dart`

```dart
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
```

### `apps/mobile/lib/features/home/home_screen.dart`

```dart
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
```

### `apps/mobile/lib/features/messages/messages_screen.dart`

```dart
import 'package:flutter/material.dart';

import '../../core/i18n/strings.dart';
import '../../core/messages/message_inbox.dart';
import '../../core/messages/messages_controller.dart';

/// Liste von KVB-Nachrichten einer Art (Umfragen oder Meldungen).
///
/// Umfragen: offene zuerst, direkt mit einem Tipp beantwortbar.
class MessagesScreen extends StatelessWidget {
  const MessagesScreen({
    super.key,
    required this.controller,
    required this.kind,
  });

  final MessagesController controller;
  final MessageKind kind;

  @override
  Widget build(BuildContext context) {
    final s = S.of(context);
    final survey = kind == MessageKind.survey;
    final empty = survey ? s.noSurveys : s.noMessages;
    return Scaffold(
      appBar: AppBar(title: Text(survey ? s.surveys : s.messages)),
      body: SafeArea(
        child: ListenableBuilder(
          listenable: controller,
          builder: (context, _) {
            final messages = controller.messagesOf(kind);
            final error = controller.errorMessage;

            return RefreshIndicator(
              onRefresh: controller.refresh,
              child: ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  if (error != null) ...[
                    MessagesErrorBanner(message: s.error(error)),
                    const SizedBox(height: 12),
                  ],
                  if (messages.isEmpty)
                    Padding(
                      padding: const EdgeInsets.only(top: 80),
                      child: Center(
                        child: Text(
                          controller.isLoading ? s.loading : empty,
                        ),
                      ),
                    ),
                  for (final message in messages) ...[
                    MessageCard(message: message, controller: controller),
                    const SizedBox(height: 12),
                  ],
                ],
              ),
            );
          },
        ),
      ),
    );
  }
}

/// Karte für eine KVB-Nachricht; Abfragen direkt beantwortbar.
class MessageCard extends StatelessWidget {
  const MessageCard({super.key, required this.message, required this.controller});

  final KvbMessage message;
  final MessagesController controller;

  Future<void> _answer(BuildContext context, String option) async {
    final s = S.of(context);
    final messenger = ScaffoldMessenger.of(context);
    final error = await controller.answer(message, option);
    messenger
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          content: Text(
            error == null ? s.answerSent(option) : s.error(error),
          ),
          behavior: SnackBarBehavior.floating,
        ),
      );
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final s = S.of(context);
    final isSurvey = message.kind == MessageKind.survey;
    final busy = controller.isAnswering(message.id);
    final answer = message.answer;

    return Card(
      elevation: 0,
      margin: EdgeInsets.zero,
      color: message.needsAnswer
          ? theme.colorScheme.primaryContainer
          : theme.colorScheme.surfaceContainerLow,
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Icon(
                  isSurvey ? Icons.help_outline : Icons.campaign_outlined,
                  size: 18,
                  color: theme.colorScheme.primary,
                ),
                const SizedBox(width: 6),
                Text(
                  '${isSurvey ? s.survey : s.information} · '
                  '${_formatTime(context, message.sentAt)}',
                  style: theme.textTheme.labelMedium,
                ),
              ],
            ),
            const SizedBox(height: 8),
            Text(
              message.title,
              style: theme.textTheme.titleMedium?.copyWith(
                fontWeight: FontWeight.w600,
              ),
            ),
            if (message.body.isNotEmpty) ...[
              const SizedBox(height: 4),
              Text(message.body),
            ],
            if (message.needsAnswer) ...[
              const SizedBox(height: 12),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  for (final option in message.options)
                    FilledButton(
                      onPressed: busy ? null : () => _answer(context, option),
                      style: FilledButton.styleFrom(
                        minimumSize: const Size(0, 44),
                      ),
                      child: Text(option),
                    ),
                ],
              ),
            ] else if (answer != null) ...[
              const SizedBox(height: 12),
              Row(
                children: [
                  Icon(Icons.check_circle, size: 18, color: Colors.green.shade700),
                  const SizedBox(width: 6),
                  Expanded(child: Text(s.yourAnswer(answer))),
                ],
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class MessagesErrorBanner extends StatelessWidget {
  const MessagesErrorBanner({super.key, required this.message});

  final String message;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Card(
      elevation: 0,
      margin: EdgeInsets.zero,
      color: theme.colorScheme.errorContainer,
      child: ListTile(
        leading: Icon(Icons.cloud_off_outlined,
            color: theme.colorScheme.onErrorContainer),
        title: Text(
          message,
          style: TextStyle(color: theme.colorScheme.onErrorContainer),
        ),
      ),
    );
  }
}

String _formatTime(BuildContext context, DateTime time) {
  String two(int n) => n.toString().padLeft(2, '0');
  final clock = TimeOfDay.fromDateTime(time).format(context);
  return '${two(time.day)}.${two(time.month)}. $clock';
}
```

### `apps/mobile/lib/main.dart`

```dart
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';

import 'app.dart';
import 'core/auth/auth_controller.dart';
import 'core/auth/auth_service.dart';
import 'core/auth/http_auth_service.dart';
import 'core/auth/mock_auth_service.dart';
import 'core/disruptions/mock_disruption_service.dart';
import 'core/messages/mock_message_inbox.dart';
import 'core/server/server_config.dart';

/// Backend-URL für den echten Authserver, z. B.
/// `flutter run --dart-define=AUTH_BASE_URL=http://localhost:8080/`
/// Leer = Demo-Login (praxis/praxis, admin/admin).
const _authBaseUrl = String.fromEnvironment('AUTH_BASE_URL');

/// URL des Backends für Nachrichten und Störungen.
/// Fällt auf [AUTH_BASE_URL] zurück (im Demo-Setup dasselbe Backend).
const _apiBaseUrl = String.fromEnvironment(
  'API_BASE_URL',
  defaultValue: _authBaseUrl,
);

/// Praxis-Endpunkte (Nachrichten, Umfragen, Störungen) erst vom Backend holen,
/// wenn es sie laut API-Spezifikation gibt:
/// `--dart-define=PRACTICE_API=true`. Sonst Demo-Daten in der App.
/// `MESSAGES_FROM_BACKEND=true` gilt weiter als gleichbedeutend.
const _practiceApi = bool.fromEnvironment('PRACTICE_API') ||
    bool.fromEnvironment('MESSAGES_FROM_BACKEND');

bool get _useBackend => _apiBaseUrl.isNotEmpty && _practiceApi;

/// Backend-Adresse. `API_BASE_URL=/` heißt: dasselbe Backend, von dem die
/// Web-App geladen wurde (Web-Version unter `http://HOST:8080/app/`).
Uri get _apiUri => kIsWeb && _apiBaseUrl == '/'
    ? Uri.base.resolve('/')
    : Uri.parse(_apiBaseUrl);

/// Vorbelegung für das Feld „Server-Adresse“ auf dem Login-Screen.
/// Leer = Demo-Daten. Die Adresse kann beim Login geändert werden.
String get _initialServerUrl => _useBackend ? _apiUri.toString() : '';

void main() {
  runApp(
    KvbStatusApp(
      authController: AuthController(_authService()),
      // Demo-Dienste; bei eingegebener Server-Adresse nutzt die App das Backend.
      disruptionService: MockDisruptionService(),
      messageInbox: MockMessageInbox(),
      serverConfig: ServerConfig(initialUrl: _initialServerUrl),
    ),
  );
}

AuthService _authService() {
  if (_authBaseUrl.isEmpty) {
    return MockAuthService();
  }
  return HttpAuthService(baseUrl: Uri.parse(_authBaseUrl));
}
```

---

## 7. Tests

`flutter test` runs `test/`. `integration_test/` needs a running backend:
`flutter test integration_test/backend_flow_test.dart -d <device> --dart-define=API_BASE_URL=http://localhost:8080/ --dart-define=MESSAGES_FROM_BACKEND=true`

### `apps/mobile/integration_test/backend_flow_test.dart`

```dart
// End-to-End-Test der App auf Simulator/Gerät.
//
//   flutter test integration_test/backend_flow_test.dart -d <simulator-id>
//
// Läuft mit Demo-Daten. Gegen ein Backend mit den Praxis-Endpunkten
// (laut API-Spezifikation) zusätzlich:
//   --dart-define=API_BASE_URL=http://localhost:8080/ --dart-define=PRACTICE_API=true
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:kvb_status_app/main.dart' as app;

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  testWidgets('Login, Störung melden, erscheint auf dem Hauptscreen',
      (tester) async {
    app.main();

    await _waitFor(tester, find.text('Anmelden'),
        timeout: const Duration(seconds: 20));

    await tester.enterText(find.byType(TextFormField).at(0), 'praxis');
    await tester.enterText(find.byType(TextFormField).at(1), 'praxis');
    await tester.tap(find.widgetWithText(FilledButton, 'Anmelden'));

    await _waitFor(tester, find.text('Störung melden'),
        timeout: const Duration(seconds: 20));

    await tester.tap(find.text('Störung melden'));
    await _waitFor(tester, find.text('Stromausfall'));
    await tester.tap(find.text('Stromausfall'));
    await tester.pump();
    await tester.tap(find.text('An die KVB senden'));

    await _waitFor(tester, find.text('Störung „Stromausfall“ an die KVB gemeldet.'));
  });
}

Future<void> _waitFor(
  WidgetTester tester,
  Finder finder, {
  Duration timeout = const Duration(seconds: 10),
}) async {
  final deadline = DateTime.now().add(timeout);
  while (DateTime.now().isBefore(deadline)) {
    await tester.pump(const Duration(milliseconds: 100));
    if (finder.evaluate().isNotEmpty) return;
    await Future<void>.delayed(const Duration(milliseconds: 100));
  }
  throw TestFailure('Nicht gefunden innerhalb $timeout: $finder');
}
```

### `apps/mobile/test/core/auth/mock_auth_service_test.dart`

```dart
import 'package:flutter_test/flutter_test.dart';
import 'package:kvb_status_app/core/auth/auth_service.dart';
import 'package:kvb_status_app/core/auth/mock_auth_service.dart';

void main() {
  final service = MockAuthService(latency: Duration.zero);

  test('admin/admin liefert Benutzer mit Rollen', () async {
    final result = await service.signIn(username: 'admin', password: 'admin');

    expect(result, isA<AuthSuccess>());
    final user = (result as AuthSuccess).user;
    expect(user.id, 'admin');
    expect(user.hasRole(AuthRole.admin), isTrue);
    expect(user.hasRole(AuthRole.user), isTrue);
  });

  test('Benutzername wird getrimmt und ist case-insensitiv', () async {
    final result = await service.signIn(username: ' Admin ', password: 'admin');

    expect(result, isA<AuthSuccess>());
  });

  test('falsches Passwort erzeugt AuthFailure', () async {
    final result = await service.signIn(username: 'admin', password: 'geheim');

    expect(result, isA<AuthFailure>());
    final failure = result as AuthFailure;
    expect(failure.reason, AuthFailureReason.invalidCredentials);
    expect(failure.isCredentialError, isTrue);
  });

  test('restoreSession liefert beim Mock keine Session', () async {
    expect(await service.restoreSession(), isNull);
  });
}
```

### `apps/mobile/test/core/disruptions/http_disruption_service_test.dart`

```dart
import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:kvb_status_app/core/auth/auth_service.dart';
import 'package:kvb_status_app/core/disruptions/disruption.dart';
import 'package:kvb_status_app/core/disruptions/http_disruption_service.dart';

void main() {
  const user = AuthUser(id: 'praxis', displayName: 'Praxis Dr. Huber');

  test('Störung und Behebung gehen als Status-Report an POST /api/status',
      () async {
    final sent = <Map<String, dynamic>>[];
    final client = MockClient((request) async {
      expect(request.method, 'POST');
      expect(request.url.path, '/api/status');
      sent.add(jsonDecode(request.body) as Map<String, dynamic>);
      return http.Response('{}', 201);
    });
    final service = HttpDisruptionService(
      baseUrl: Uri.parse('http://localhost:8080/'),
      client: client,
    );

    final power =
        await service.report(user, kind: DisruptionKind.power, note: 'Keller');
    final water = await service.report(user, kind: DisruptionKind.flood);
    await service.resolve(user, power.id);
    await service.resolve(user, water.id);

    expect(sent.map((b) => b['status']),
        ['LIMITED', 'LIMITED', 'LIMITED', 'OPERATIONAL']);
    expect(sent.first['practiceName'], 'Praxis Dr. Huber');
    expect(sent.first['message'], 'Störung: Stromausfall – Keller');
    expect(sent[2]['message'], contains('Weiter offen: Hochwasser'));
    expect(await service.openDisruptions(user), isEmpty);
    expect((await service.closedDisruptions(user)).length, 2);
  });
}
```

### `apps/mobile/test/core/disruptions/mock_disruption_service_test.dart`

```dart
import 'package:flutter_test/flutter_test.dart';
import 'package:kvb_status_app/core/auth/auth_service.dart';
import 'package:kvb_status_app/core/disruptions/disruption.dart';
import 'package:kvb_status_app/core/disruptions/mock_disruption_service.dart';

void main() {
  const user = AuthUser(id: 'praxis', displayName: 'Praxis Dr. Huber');

  test('Gemeldete Störung ist danach offen, neueste zuerst', () async {
    final service = MockDisruptionService(latency: Duration.zero);

    await service.report(user, kind: DisruptionKind.power);
    await service.report(user, kind: DisruptionKind.flood, note: 'Keller');

    final open = await service.openDisruptions(user);
    expect(open.map((d) => d.kind), [DisruptionKind.flood, DisruptionKind.power]);
    expect(open.first.note, 'Keller');
  });

  test('Behobene Störung ist nicht mehr offen', () async {
    final service = MockDisruptionService(latency: Duration.zero);
    final d = await service.report(user, kind: DisruptionKind.comms);

    await service.resolve(user, d.id);

    expect(await service.openDisruptions(user), isEmpty);
  });

  test('Unbekannte Art vom Server wird zu „Sonstiges“', () {
    final d = Disruption.fromJson({'id': 1, 'kind': 'earthquake'});
    expect(d.kind, DisruptionKind.other);
  });
}
```

### `apps/mobile/test/core/messages/messages_controller_test.dart`

```dart
import 'package:flutter_test/flutter_test.dart';
import 'package:kvb_status_app/core/auth/auth_service.dart';
import 'package:kvb_status_app/core/messages/message_inbox.dart';
import 'package:kvb_status_app/core/messages/messages_controller.dart';

class _BlockedInbox implements MessageInbox {
  @override
  Future<List<KvbMessage>> fetch(AuthUser user) async =>
      throw const MessageInboxException('gesperrt', isUnauthorized: true);

  @override
  Future<void> answer(AuthUser user, String messageId, String answer) async {}
}

void main() {
  test('401 beim Abrufen meldet „gesperrt“ an die App', () async {
    var blocked = false;
    final controller = MessagesController(
      inbox: _BlockedInbox(),
      user: const AuthUser(id: 'p-1', displayName: 'Praxis'),
      onUnauthorized: () => blocked = true,
    );

    await controller.refresh();

    expect(blocked, isTrue);
    expect(controller.errorMessage, 'gesperrt');
    controller.dispose();
  });
}
```

### `apps/mobile/test/core/messages/mock_message_inbox_test.dart`

```dart
import 'package:flutter_test/flutter_test.dart';
import 'package:kvb_status_app/core/auth/auth_service.dart';
import 'package:kvb_status_app/core/messages/mock_message_inbox.dart';

void main() {
  const user = AuthUser(id: 'admin', displayName: 'Demo');

  test('Abfrage erscheint erst nach der Verzögerung und lässt sich beantworten',
      () async {
    var now = DateTime(2026, 11, 27, 10);
    final inbox = MockMessageInbox(latency: Duration.zero, clock: () => now);

    final first = await inbox.fetch(user);
    expect(first.map((m) => m.id), isNot(contains('demo-survey')));
    expect(first.map((m) => m.id), contains('demo-info'));

    now = now.add(const Duration(seconds: 15));
    final second = await inbox.fetch(user);
    final survey = second.singleWhere((m) => m.id == 'demo-survey');
    expect(survey.needsAnswer, isTrue);

    await inbox.answer(user, survey.id, 'Geöffnet');
    final third = await inbox.fetch(user);
    final answered = third.singleWhere((m) => m.id == 'demo-survey');
    expect(answered.answer, 'Geöffnet');
    expect(answered.needsAnswer, isFalse);
  });
}
```

### `apps/mobile/test/widget_test.dart`

```dart
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kvb_status_app/app.dart';
import 'package:kvb_status_app/core/auth/auth_controller.dart';
import 'package:kvb_status_app/core/auth/auth_service.dart';
import 'package:kvb_status_app/core/auth/mock_auth_service.dart';
import 'package:kvb_status_app/core/disruptions/disruption.dart';
import 'package:kvb_status_app/core/disruptions/mock_disruption_service.dart';

void main() {
  AuthController buildController() =>
      AuthController(MockAuthService(latency: Duration.zero));

  Widget buildApp({DisruptionService? service}) => KvbStatusApp(
        authController: buildController(),
        disruptionService:
            service ?? MockDisruptionService(latency: Duration.zero),
      );

  Future<void> login(WidgetTester tester) async {
    await tester.enterText(find.byType(TextFormField).at(0), 'praxis');
    await tester.enterText(find.byType(TextFormField).at(1), 'praxis');
    await tester.tap(find.widgetWithText(FilledButton, 'Anmelden'));
    await tester.pumpAndSettle();
  }

  Future<void> reportPower(WidgetTester tester) async {
    await tester.tap(find.text('Störung melden'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Stromausfall'));
    await tester.pump();
    await tester.tap(find.text('An die KVB senden'));
    await tester.pumpAndSettle();
  }

  testWidgets('Login öffnet den Praxis-Screen ohne Status-Buttons',
      (tester) async {
    await tester.pumpWidget(buildApp());
    await tester.pumpAndSettle();
    expect(find.text('Demo-Zugang: praxis / praxis'), findsOneWidget);

    await login(tester);

    expect(find.text('Praxis Dr. Huber'), findsOneWidget);
    expect(find.text('Umfragen der KVB'), findsOneWidget);
    expect(find.text('Meldungen der KVB'), findsOneWidget);
    expect(find.text('Störungen'), findsOneWidget);
    expect(find.text('Störung melden'), findsOneWidget);
    expect(find.text('Geöffnet'), findsNothing);
  });

  testWidgets('Sprache umschalten: DE → EN, auch nach dem Login',
      (tester) async {
    await tester.pumpWidget(buildApp());
    await tester.pumpAndSettle();

    await tester.tap(find.text('DE'));
    await tester.pumpAndSettle();
    expect(find.text('Sign in'), findsOneWidget);
    expect(find.text('Demo login: praxis / praxis'), findsOneWidget);

    await tester.enterText(find.byType(TextFormField).at(0), 'praxis');
    await tester.enterText(find.byType(TextFormField).at(1), 'praxis');
    await tester.tap(find.widgetWithText(FilledButton, 'Sign in'));
    await tester.pumpAndSettle();

    expect(find.text('KVB surveys'), findsOneWidget);
    expect(find.text('KVB messages'), findsOneWidget);
    expect(find.text('Report disruption'), findsOneWidget);
    expect(find.text('Archive'), findsOneWidget);

    // Zurück auf Deutsch.
    await tester.tap(find.text('EN'));
    await tester.pumpAndSettle();
    expect(find.text('Störung melden'), findsOneWidget);
  });

  testWidgets('Falsches Passwort zeigt Fehlermeldung', (tester) async {
    await tester.pumpWidget(buildApp());
    await tester.pumpAndSettle();

    await tester.enterText(find.byType(TextFormField).at(0), 'praxis');
    await tester.enterText(find.byType(TextFormField).at(1), 'falsch');
    await tester.tap(find.widgetWithText(FilledButton, 'Anmelden'));
    await tester.pumpAndSettle();

    expect(find.text('Benutzername oder Passwort ist falsch.'), findsOneWidget);
    expect(find.text('Störung melden'), findsNothing);
  });

  testWidgets('Störung melden: Art wählen, senden, erscheint auf dem Hauptscreen',
      (tester) async {
    await tester.pumpWidget(buildApp());
    await tester.pumpAndSettle();
    await login(tester);

    expect(find.text('Keine offenen Störungen.'), findsOneWidget);

    await reportPower(tester);

    expect(find.text('Störung „Stromausfall“ an die KVB gemeldet.'), findsOneWidget);
    // Neuester Eintrag in der Kachel „Störungen“.
    expect(find.text('Stromausfall'), findsOneWidget);
    expect(find.text('Keine offenen Störungen.'), findsNothing);
  });

  testWidgets('„Behoben“ erscheint erst nach einer Störung und schließt sie',
      (tester) async {
    await tester.pumpWidget(buildApp());
    await tester.pumpAndSettle();
    await login(tester);

    await tester.tap(find.text('Störungen'));
    await tester.pumpAndSettle();
    expect(find.text('Behoben'), findsNothing);
    await tester.pageBack();
    await tester.pumpAndSettle();

    await reportPower(tester);
    // Bestätigungs-SnackBar liegt kurz über der Kachel; warten, bis sie weg ist.
    await tester.pump(const Duration(seconds: 5));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Störungen'));
    await tester.pumpAndSettle();
    expect(find.text('Behoben'), findsOneWidget);

    await tester.tap(find.text('Behoben'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Ja, behoben'));
    await tester.pumpAndSettle();

    expect(find.text('„Stromausfall“ als behoben gemeldet.'), findsOneWidget);
    expect(find.text('Behoben'), findsNothing);
    expect(find.text('Keine offenen Störungen.'), findsOneWidget);

    // Behobene Störung steht im Archiv.
    await tester.pageBack();
    await tester.pumpAndSettle();
    await tester.tap(find.text('Archiv'));
    await tester.pumpAndSettle();
    expect(find.text('Stromausfall'), findsOneWidget);
    expect(find.textContaining('Störung behoben'), findsOneWidget);
  });

  testWidgets('Senden ist erst nach Wahl der Art möglich', (tester) async {
    await tester.pumpWidget(buildApp());
    await tester.pumpAndSettle();
    await login(tester);

    await tester.tap(find.text('Störung melden'));
    await tester.pumpAndSettle();

    final send = tester.widget<FilledButton>(
      find.ancestor(
        of: find.text('An die KVB senden'),
        matching: find.byWidgetPredicate((w) => w is FilledButton),
      ),
    );
    expect(send.onPressed, isNull);
  });

  testWidgets('Fehler beim Senden wird angezeigt, Screen bleibt offen',
      (tester) async {
    await tester.pumpWidget(buildApp(service: _FailingService()));
    await tester.pumpAndSettle();
    await login(tester);

    await reportPower(tester);

    expect(
      find.text('Server nicht erreichbar – Meldung nicht gesendet.'),
      findsOneWidget,
    );
    expect(find.text('An die KVB senden'), findsOneWidget);
  });

  testWidgets('Passt auf ein kleines Handy-Display', (tester) async {
    tester.view.physicalSize = const Size(360, 640);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    await tester.pumpWidget(buildApp());
    await tester.pumpAndSettle();
    await login(tester);
    await reportPower(tester);

    expect(find.text('Störung melden'), findsOneWidget);
  });
}

class _FailingService implements DisruptionService {
  @override
  Future<List<Disruption>> openDisruptions(AuthUser user) async => const [];

  @override
  Future<Disruption> report(
    AuthUser user, {
    required DisruptionKind kind,
    String? note,
  }) async =>
      throw const DisruptionException(
        'Server nicht erreichbar – Meldung nicht gesendet.',
      );

  @override
  Future<void> resolve(AuthUser user, String disruptionId) async {}

  @override
  Future<List<Disruption>> closedDisruptions(AuthUser user) async => const [];
}
```

---

## 8. Platform files

Replace the generated files with these. Everything else from `flutter create` stays as generated.

### `apps/mobile/ios/Runner/Info.plist`

```xml
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>CADisableMinimumFrameDurationOnPhone</key>
	<true/>
	<key>CFBundleDevelopmentRegion</key>
	<string>$(DEVELOPMENT_LANGUAGE)</string>
	<key>CFBundleDisplayName</key>
	<string>KVB Statusmeldung</string>
	<key>CFBundleExecutable</key>
	<string>$(EXECUTABLE_NAME)</string>
	<key>CFBundleIdentifier</key>
	<string>$(PRODUCT_BUNDLE_IDENTIFIER)</string>
	<key>CFBundleInfoDictionaryVersion</key>
	<string>6.0</string>
	<key>CFBundleName</key>
	<string>KVB Statusmeldung</string>
	<key>CFBundlePackageType</key>
	<string>APPL</string>
	<key>CFBundleShortVersionString</key>
	<string>$(FLUTTER_BUILD_NAME)</string>
	<key>CFBundleSignature</key>
	<string>????</string>
	<key>CFBundleVersion</key>
	<string>$(FLUTTER_BUILD_NUMBER)</string>
	<key>LSRequiresIPhoneOS</key>
	<true/>
	<key>NSAppTransportSecurity</key>
	<dict>
		<!-- Nur für lokale Entwicklung: erlaubt HTTP zu localhost/.local -->
		<key>NSAllowsLocalNetworking</key>
		<true/>
	</dict>
	<key>UIApplicationSceneManifest</key>
	<dict>
		<key>UIApplicationSupportsMultipleScenes</key>
		<false/>
		<key>UISceneConfigurations</key>
		<dict>
			<key>UIWindowSceneSessionRoleApplication</key>
			<array>
				<dict>
					<key>UISceneClassName</key>
					<string>UIWindowScene</string>
					<key>UISceneConfigurationName</key>
					<string>flutter</string>
					<key>UISceneDelegateClassName</key>
					<string>$(PRODUCT_MODULE_NAME).SceneDelegate</string>
					<key>UISceneStoryboardFile</key>
					<string>Main</string>
				</dict>
			</array>
		</dict>
	</dict>
	<key>UIApplicationSupportsIndirectInputEvents</key>
	<true/>
	<key>UILaunchStoryboardName</key>
	<string>LaunchScreen</string>
	<key>UIMainStoryboardFile</key>
	<string>Main</string>
	<key>UISupportedInterfaceOrientations</key>
	<array>
		<string>UIInterfaceOrientationPortrait</string>
		<string>UIInterfaceOrientationLandscapeLeft</string>
		<string>UIInterfaceOrientationLandscapeRight</string>
	</array>
	<key>UISupportedInterfaceOrientations~ipad</key>
	<array>
		<string>UIInterfaceOrientationPortrait</string>
		<string>UIInterfaceOrientationPortraitUpsideDown</string>
		<string>UIInterfaceOrientationLandscapeLeft</string>
		<string>UIInterfaceOrientationLandscapeRight</string>
	</array>
</dict>
</plist>
```

### `apps/mobile/android/app/src/main/AndroidManifest.xml`

```xml
<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <application
        android:label="KVB Statusmeldung"
        android:name="${applicationName}"
        android:icon="@mipmap/ic_launcher">
        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:launchMode="singleTop"
            android:taskAffinity=""
            android:theme="@style/LaunchTheme"
            android:configChanges="orientation|keyboardHidden|keyboard|screenSize|smallestScreenSize|locale|layoutDirection|fontScale|screenLayout|density|uiMode"
            android:hardwareAccelerated="true"
            android:windowSoftInputMode="adjustResize">
            <!-- Specifies an Android theme to apply to this Activity as soon as
                 the Android process has started. This theme is visible to the user
                 while the Flutter UI initializes. After that, this theme continues
                 to determine the Window background behind the Flutter UI. -->
            <meta-data
              android:name="io.flutter.embedding.android.NormalTheme"
              android:resource="@style/NormalTheme"
              />
            <intent-filter>
                <action android:name="android.intent.action.MAIN"/>
                <category android:name="android.intent.category.LAUNCHER"/>
            </intent-filter>
        </activity>
        <!-- Don't delete the meta-data below.
             This is used by the Flutter tool to generate GeneratedPluginRegistrant.java -->
        <meta-data
            android:name="flutterEmbedding"
            android:value="2" />
    </application>
    <!-- Required to query activities that can process text, see:
         https://developer.android.com/training/package-visibility and
         https://developer.android.com/reference/android/content/Intent#ACTION_PROCESS_TEXT.

         In particular, this is used by the Flutter engine in io.flutter.plugin.text.ProcessTextPlugin. -->
    <queries>
        <intent>
            <action android:name="android.intent.action.PROCESS_TEXT"/>
            <data android:mimeType="text/plain"/>
        </intent>
    </queries>
</manifest>
```

### `apps/mobile/android/app/src/debug/AndroidManifest.xml`

```xml
<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <!-- The INTERNET permission is required for development. Specifically,
         the Flutter tool needs it to communicate with the running application
         to allow setting breakpoints, to provide hot reload, etc.
    -->
    <uses-permission android:name="android.permission.INTERNET"/>

    <!-- Lokales Quarkus-Backend per HTTP (nur Debug-Build). -->
    <application android:usesCleartextTraffic="true"/>
</manifest>
```

---

## 9. Helper script and known limits

Repo root, starts the app on the running iOS simulator against the local backend:

### `scripts/run-app.sh`

```bash
#!/usr/bin/env bash
# Start the practice app on the iOS simulator, connected to the local backend.
#   ./scripts/run-app.sh            uses the simulator that is already running
#   ./scripts/run-app.sh <device>   e.g. a device id from `flutter devices`
# Start the backend first: ./scripts/run-dashboard.sh
set -euo pipefail
cd "$(dirname "$0")/../apps/mobile"

device="${1:-}"
if [ -z "$device" ]; then
  device=$(xcrun simctl list devices booted 2>/dev/null | grep -Eo '[0-9A-F-]{36}' | head -1 || true)
fi
if [ -z "$device" ]; then
  echo "No running iOS simulator found." >&2
  echo "Start one, e.g.: xcrun simctl boot \"iPhone 18 Pro\"" >&2
  exit 1
fi

echo "Starting the app on $device (first build takes 1-2 minutes, please wait)…"
exec flutter run -d "$device" \
  --dart-define=API_BASE_URL=http://localhost:8080/ \
  --dart-define=MESSAGES_FROM_BACKEND=true
```

**Not built yet**
- KVB blocks a practice/device (the app already signs out on `401`)
- Login stays saved on the device (Keychain) and real authentication (token per device)
- Push notifications (today: polling every 5 s while the app is open)
- Practice → KVB free messages (`/api/practice/notes`, backend PR #13, not merged yet)
- Offline queue, map with the practice's own location

**Exact package versions:** `pubspec.lock` is in the repo (`apps/mobile/pubspec.lock`). Without it
`flutter pub get` picks the newest versions allowed by `pubspec.yaml`.

Keep real patient data, credentials and tokens out of code, logs and screenshots.
