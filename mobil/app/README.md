# Plan B – Practice app (Flutter)

The app a doctor's practice uses in a crisis. It is the channel **KVB ⇄ practice**.
A practice only talks to the KVB and never sees other practices.

| Priority | What the practice can do |
|---|---|
| 1 | Read **messages from the KVB** (`Meldungen`) |
| 2 | Answer **surveys from the KVB** (`Umfragen`) |
| 3 | **Report a disruption** (`Störung melden`) and mark it **resolved** (`Behoben`) |

There is **no open/limited/closed button**. The KVB asks "Are you open?" as a survey.
No answer = unknown, never "all fine".

The UI is German by default and can be switched to English (top right, `DE`/`EN`).
Unless stated otherwise, commands below start at the repository root.

## 1. Try it in 2 minutes (no backend)

```bash
cd mobil/app
flutter pub get
flutter run            # pick a device, e.g. the iOS simulator or Chrome
```

With an empty server address, demo login is **`praxis` / `praxis`** (practice
"Praxis Dr. Huber"); `admin` / `admin` also works offline.
Without a backend the app shows demo messages; a demo survey appears after 15 seconds.

## 2. Connect it to the dashboard / backend

Start the Spring Boot backend (Java 25 or newer; configure staff credentials as
described in the [root README](../../README.md#3-configure-staff-access-and-start-the-backend)):

```bash
./scripts/run-dashboard.sh --share      # prints e.g. http://10.39.0.135:8080/
```

Then start the app so that it talks to it:

```bash
# iOS simulator on the same Mac (finds the running simulator itself)
./scripts/run-app.sh

# any device: set the address at build time
cd mobil/app
flutter run --dart-define=API_BASE_URL=http://<backend-host>:8080/ \
            --dart-define=MESSAGES_FROM_BACKEND=true
```

Or **type the address on the login screen** (field "Server-Adresse"):
`10.39.0.135` becomes `http://10.39.0.135:8080/`. Empty field = demo mode.
No rebuild is needed when the laptop's IP changes. A nonempty server address
uses backend login, not the offline demo credentials. Configure the backend's
staff credentials, then create a practice account using the authenticated
`POST /api/kvb/accounts` request in the [root README](../../README.md#5-create-a-practice-account).

Test it: in the dashboard open **Message Campaigns → New message**, choose
**"App practice: Praxis Dr. Huber"** as centre. The message shows up in the app within
5 seconds. Surveys can be answered in the app and the answer appears in the dashboard.

| `--dart-define` | Meaning |
|---|---|
| `API_BASE_URL` | Backend address (practice messages, surveys, disruptions) |
| `MESSAGES_FROM_BACKEND=true` (or `PRACTICE_API=true`) | Use the backend instead of demo data. Needs `API_BASE_URL` |
| `AUTH_BASE_URL` | Fixed login server; if empty, the server address field selects backend or offline demo login |
| `REQUIRE_HTTPS=true` | Require HTTPS for authentication and practice API requests; reject redirects. Set with `--dart-define` when building the app. Defaults to `false` for local demos. |

For a production app, build with `--dart-define=REQUIRE_HTTPS=true` and HTTPS
server addresses. Enter the `https://` scheme explicitly; saved HTTP addresses
must be corrected or explicitly cleared. All redirects are rejected in this mode.
Flutter embeds this value at build time; it is not a runtime environment variable
on a phone. To build the web app with the same protection, run
`REQUIRE_HTTPS=true ./scripts/build-web-app.sh` from the repository root.
The server or its ingress must also be configured for HTTPS with a trusted
certificate; this client flag does not enable TLS on the server. See the
[Spring deployment and HTTPS instructions](../../docs/azure-container-apps-deployment.md#9-configure-ingress-and-health-probes).


## 2a. Practice app in a browser

From the repository root, build the Flutter web app and start or restart the
Spring Boot backend:

```bash
./scripts/build-web-app.sh
./scripts/run-dashboard.sh --share
```

The build script **replaces** `services/planb_backend/src/main/resources/static/app/`;
preserve any files there that you need first. Open `http://localhost:8080/app/`
on the backend machine or the printed network address followed by `/app/` on a
phone, and use the practice credentials created in the root guide. The web app
uses the same backend origin. The generated web build is ignored by Git; build
it before packaging if the JAR or Docker image must serve it. Share local HTTP
only on a trusted network; use HTTPS for production.

## 2b. Mock backend (no Java, data is saved, every request is logged)

The legacy mock is useful for inspecting its older API without the real backend:

```bash
python3 mobil/app/tool/mock_server.py  # port 8080; --port 8081 if 8080 is busy
```

- Implements the older status and message endpoints, not the current login or disruption APIs;
  it cannot currently be used as the login backend for this app.
- Data is saved in `mobil/app/tool/mock_server_data.json` and survives restarts.
- Prints every request the app sends and the answer (add `--verbose` to also see the 5 s polling).
- Prints the address to type into "Server-Adresse" on the phone.
- Debug helpers: `GET /mock/state` (all data), `POST /mock/reset`, `POST /mock/seed`,
  `POST /mock/block` / `/mock/unblock` with `{"practiceName":"Praxis Dr. Huber"}` (app gets `401` and signs out).
- There is no dashboard. Send a message to the app with curl:

```bash
curl -X POST http://localhost:8080/api/kvb/messages -H 'Content-Type: application/json' \
  -d '{"type":"SURVEY","title":"Können Sie arbeiten?","options":["Geöffnet","Eingeschränkt","Geschlossen"],"recipients":["Praxis Dr. Huber"]}'
curl http://localhost:8080/api/kvb/messages/1/answers        # see the app's answer
```

The real backend stays the reference: test against it before a demo.

## 3. Install on a real iPhone

1. `open mobil/app/ios/Runner.xcworkspace`, select target **Runner → Signing & Capabilities**,
   tick *Automatically manage signing*, choose your **Team** (a free Apple ID works).
   If the bundle id is taken, change it, e.g. `de.kvb.kvbStatusApp.<yourname>`.
2. Plug in the iPhone, trust the computer, enable *Developer Mode* (Settings → Privacy & Security).
3. Find the Mac's local name: `scutil --get LocalHostName` (e.g. `seong-macbook-14`).
4. Run a **release** build (it keeps running without the cable):
   ```bash
   cd mobil/app
   flutter devices                                  # copy the iPhone id
   flutter run --release -d <iphone-id> \
     --dart-define=API_BASE_URL=http://<LocalHostName>.local:8080/ \
     --dart-define=MESSAGES_FROM_BACKEND=true
   ```
5. On the iPhone: allow **Local Network**, and trust the developer under
   Settings → General → VPN & Device Management.
6. iPhone and laptop must be on the **same Wi-Fi**. Some event Wi-Fis block device-to-device
   traffic. Then use the hotspot of one phone for all devices.

iOS only allows plain `http` to local addresses (`.local` names, simulator). For anything
else use HTTPS.

The Android release has Internet access. Cleartext HTTP is enabled only in the
debug manifest for local development.

## How the app talks to the backend

The app sends a URL-encoded `X-Practice-Name` header and, after backend login,
an `Authorization: Bearer` token. Backend access rules are described in the
canonical contract.

| App action | Endpoint |
|---|---|
| Fetch messages and surveys (polled every 5 s) | `GET /api/practice/messages` |
| Answer a survey | `POST /api/practice/messages/{id}/answers` `{ "answer": "…" }` |
| Report a disruption | `POST /api/practice/disruptions` |
| Mark a disruption resolved | `POST /api/practice/disruptions/{id}/resolve` |

If the server answers `401`, the app signs out (planned: KVB blocks a practice).
Disruption types are the same as in the dashboard: Hochwasser, Stromausfall, Unwetter,
Waldbrand, Epidemie, Telefon-/Internetausfall, Chemieunfall, Zivilschutz / Krieg, Sonstiges.
Full contract: [`contracts/mobile-api.md`](../../contracts/mobile-api.md),
[`contracts/practice-openapi.yaml`](../../contracts/practice-openapi.yaml). What the app needs from the API:
[`contracts/mobile-requirements.md`](../../contracts/mobile-requirements.md).

## Screens

- **Login**: username, password, server address, language.
- **Aktuell** (tab 1): three tiles with a preview of the newest entries:
  KVB messages (large), KVB surveys (badge = unanswered), disruptions (open ones).
  Button **Störung melden** at the bottom.
- **Archiv** (tab 2): answered surveys, KVB messages, resolved disruptions; filter chips.
- **Störungen**: open disruptions with a **Behoben** button (only for disruptions this
  practice reported).

## Code map

Each area has the same shape: an interface, a mock for demos/tests and an HTTP implementation.

```
lib/
  main.dart                    wiring: --dart-define → services
  app.dart                     theme, login gate, language, server address
  core/
    auth/                      login (Mock + HTTP), session
    messages/                  KVB messages/surveys: inbox, polling controller
    disruptions/               reported disruptions: service, controller, types
    server/server_config.dart  address typed on the login screen
    i18n/strings.dart          all UI texts, DE/EN (S.of(context))
    status/                    old status sender, no longer used by the UI
  features/
    auth/ home/ messages/ disruptions/ archive/   screens
test/                          widget flow + service tests (flutter test)
integration_test/              end-to-end against a running backend
tool/mock_server.py            mock backend (Python, no packages)
scripts/run-app.sh             (repo root) start on simulator against the local backend
```

To add a language, edit `lib/core/i18n/strings.dart` only.
To change an endpoint, update the practice OpenAPI contract and run
`tool/generate_practice_api.sh`; the HTTP adapters use the generated client.
`tool/generate_practice_api.sh --check` verifies the generated client is current.

## Tests

```bash
cd mobil/app
flutter analyze
flutter test
```

End-to-end against a running backend (`./scripts/run-dashboard.sh` in another terminal):

```bash
flutter test integration_test/backend_flow_test.dart -d <device> \
  --dart-define=API_BASE_URL=http://localhost:8080/ --dart-define=MESSAGES_FROM_BACKEND=true
```

## Not built yet

- Blocking a practice or a device from the dashboard (the app already signs out on `401`)
- Secure storage for the persisted login token (Keychain/Keystore); the current app uses shared preferences
- Push notifications (today: polling every 5 s while the app is open)
- Offline queue, map with the practice's own location

Keep real patient data, credentials and tokens out of this repository, logs and screenshots.
