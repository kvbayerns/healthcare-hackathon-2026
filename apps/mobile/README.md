# KVB Statusmeldung (Flutter)

A small crisis-status reporting app for KVB members. Users sign in, see their
role, and report **OK** or **Problem**. When no backend is configured, the app
runs with a local demo account and keeps reports in memory for the current
session.

## Run locally

From the repository root:

```bash
cd apps/mobile
flutter pub get
flutter run
```

The local demo login is `admin` / `admin`. It is hard-coded for demonstration
only and must not be used in a production build. Run the client tests with:

```bash
flutter test
```

## Backend configuration

The backend component and canonical API contract are still landing zones in
this monorepo. The client can use a compatible backend when one is available:

```bash
flutter run --dart-define=AUTH_BASE_URL=http://localhost:8080/
```

`AUTH_BASE_URL` enables HTTP authentication (`POST auth/login`, `GET auth/me`,
`POST auth/logout`) and status reporting (`POST statuses`). Set
`API_BASE_URL` separately if status reporting uses a different base URL; it
defaults to `AUTH_BASE_URL`. Without either define, authentication and reports
stay local. The API shape is implemented in `lib/core/auth/http_auth_service.dart`
and `lib/core/status/http_status_sender.dart`; align it with
[`../../contracts/`](../../contracts/) before connecting a production backend.

For an Android emulator, use `http://10.0.2.2:8080/` rather than `localhost`.
Debug builds allow local HTTP for Android; iOS allows local networking for the
simulator. Use HTTPS for deployed services.

## App structure

- `lib/features/auth/login_screen.dart`: validated login form and error state.
- `lib/features/home/home_screen.dart`: member card, status buttons, report
  history, and sign-out.
- `lib/core/auth/`: authentication contract, controller, mock and HTTP clients.
- `lib/core/status/`: status-reporting contract and HTTP client.
- `test/`: widget-flow and mock-auth tests.
- `integration_test/`: optional end-to-end flow for a compatible running API.

The demo contains no patient data. Keep real patient data, credentials, and
tokens out of this repository, logs, screenshots, and demo recordings.
