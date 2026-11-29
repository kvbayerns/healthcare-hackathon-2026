# Challenge #2: InstHealthCom – App for emergency- or crisis-situations

**Challenge owner:** [Kassenärztliche Vereinigung Bayern](https://www.kvb.de/)
**Event:** [Healthcare Hackathon Bayern München](https://www.bayern-innovativ.de/events-termine/detail/events-termine/healthcare-hackathon-bayern-hacken-bis-der-arzt-kommt-november2026), 26-28 November 2026, Microsoft Deutschland GmbH, Munich

![Challenge #2](docs/challenge.png)

## Challenge description

In situations of natural, medical or political crises, we - the associations of statutory health care professionals in Germany - need to reach our members (the ambulatory health care professionals) very quickly in order to attain vital data or transmit important information. A smartphone-app could ensure a communication channel, even if the doctor's office has been hit by a flood and all computers are down. A survey function would provide for the possibility of collecting ad hoc data needed in crisis situations (e.g. medical products / materials needed, devices / resources available, etc.).

**Topics:** #ad hoc information #diverse crises #bilateral #target audience #intuitive interface

## Project summary

**Plan B** has two parts that talk to the same backend:

- **Practice app** (Flutter, [`mobil/app`](mobil/app/README.md)): a practice reads KVB
  messages, answers KVB surveys and reports a disruption, even when the office computers
  are down. Start there: [how to run it and install it on a phone](mobil/app/README.md).
- **KVB dashboard** (web): a live map of Bavarian practices. When a practice reports a
  disruption, KVB staff see where it is, draw the affected area, and with one click ask
  every practice within a chosen radius *"Can you work?"*. Answers come back live and
  turn into availability statistics per district, region and specialty.

| KVB webapp | Doctors app |
|---|---|
| ![KVB webapp overview](screenshots/kvb-webapp/uebersicht.jpg) | ![Doctors app screenshot](screenshots/doctors-app/Screenshot_20261128-093846.png) |

## Start Plan B locally: step by step

This starts the Spring Boot backend and dashboard, then connects a practice app.
The default demo uses in-memory H2 and synthetic data; **all demo changes and
accounts are lost when the backend stops**. The production profile uses
PostgreSQL and never loads demo data. Do not use real patient data or production credentials.

### 1. Install the prerequisites

- Git, Java 25 or newer, Node.js 22.22.3–22.x, 24.15.0–24.x or 26+, npm and curl. Maven is
  provided by the repository's wrapper; Docker and a separate database are not needed.
- For the practice app: [Flutter](https://docs.flutter.dev/get-started/install)
  with Dart 3.13.7 or newer, plus Chrome, an emulator/simulator, or a connected
  phone. Run `flutter doctor` and follow its device-specific setup instructions.
- An internet connection for the first dependency download and the dashboard's
  map library, tiles and fonts.

Check your installation:

```bash
java -version
node --version
npm --version
flutter --version
flutter devices
```

### 2. Get the repository

If you do not have the repository yet, clone it and enter the directory:

```bash
git clone https://github.com/hackathon-white-fish-26/challenge-02-kv-bayern.git
cd challenge-02-kv-bayern
```

If it is already cloned, open a terminal in its root directory instead.

### 3. Configure staff access and start the backend

Choose a staff password for this local demo. There are no default staff
credentials. In a Bash terminal on macOS or Linux:

```bash
export STAFF_AUTH_USERNAME=staffdemo
read -r -s -p 'Staff password: ' STAFF_AUTH_PASSWORD; echo
export STAFF_AUTH_PASSWORD
./scripts/run-dashboard.sh
```

On macOS's default zsh, enter `bash` first. The password prompt keeps it out of
shell history. On Windows, use PowerShell in the repository root:

```powershell
$env:STAFF_AUTH_USERNAME = 'staffdemo'
$securePassword = Read-Host 'Staff password' -AsSecureString
$env:STAFF_AUTH_PASSWORD = [System.Net.NetworkCredential]::new('', $securePassword).Password
.\scripts\run-dashboard.cmd
```

The first start downloads dependencies and may take a few minutes. Leave this
terminal running. For a phone on the same Wi-Fi, use `./scripts/run-dashboard.sh
--share` instead, or `.\scripts\run-dashboard.cmd --share` on Windows. The
script prints the network address; Windows users can find their IP with
`ipconfig`. This exposes unencrypted HTTP and credentials to the local network:
use only a trusted network and synthetic data.
For production HTTPS configuration, see the [deployment guide](docs/azure-container-apps-deployment.md)
and [practice app](mobil/app/README.md#2-connect-it-to-the-dashboard--backend) instructions.

### 4. Open the dashboard

Open <http://localhost:8080/operator/> and sign in with `staffdemo` and the staff
password from step 3. Use **Crisis map** in the navigation to open the live map.
If the dashboard cannot load, check the backend terminal for startup errors.
The previous dashboard remains available at <http://localhost:8080/>. Both use
the same saved dashboard state; avoid editing them concurrently to prevent one
dashboard from overwriting the other's changes.

Optional: To use Keycloak OIDC in `/operator/`, start the local demo realm and enable the runtime configuration before starting the backend:

```bash
docker compose --project-name planb-oidc-demo -f infra/local/oidc/compose.yaml up -d
export OPERATOR_OIDC_ENABLED=true
export OPERATOR_OIDC_AUTHORITY=http://localhost:8180/realms/kvb-demo
export OPERATOR_OIDC_CLIENT_ID=operator-web
export OPERATOR_OIDC_ISSUER_URI=http://localhost:8180/realms/kvb-demo
export OPERATOR_OIDC_JWK_SET_URI=http://localhost:8180/realms/kvb-demo/protocol/openid-connect/certs
export OPERATOR_OIDC_AUDIENCE=operator-api
./scripts/run-dashboard.sh
```

Sign in to the Angular dashboard with the synthetic local account `operatordemo` / `operator-demo-password`. This realm is for local testing only; never use its credentials in production. OIDC sign-out applies to `/operator/`; the previous dashboard at `/` keeps its separate Basic authentication. Stop the local identity provider with `docker compose --project-name planb-oidc-demo -f infra/local/oidc/compose.yaml down --volumes`.

### 5. Create a practice account

Open a second terminal in the repository root. On Windows, use Git Bash for
this command. It prompts for the same **staff** password; the request creates
separate practice credentials and includes the required CSRF header:

```bash
curl -fsS --user staffdemo \
  -H 'Content-Type: application/json' \
  -H 'X-Requested-With: XMLHttpRequest' \
  --data '{"username":"praxis_demo","practiceName":"Praxis Dr. Huber"}' \
  http://localhost:8080/api/kvb/accounts
```

The JSON response contains `username` and a generated `password`. Use those
for the app login; do not commit or share the response. Creating the same
username again issues a new password. After a backend restart, create the
account again because the demo database is reset.

### 6. Start and sign in to the practice app

In the second terminal, start a simulator/emulator or connect a device, then:

```bash
cd mobil/app
flutter pub get
flutter devices
flutter run --dart-define=API_BASE_URL=http://localhost:8080/ --dart-define=MESSAGES_FROM_BACKEND=true
```

Choose a device if Flutter asks. In the login screen, verify **Server-Adresse**:
use `http://localhost:8080/` for Chrome or an iOS simulator on the backend
machine, `http://10.0.2.2:8080/` for the Android emulator, or the network address
printed in step 3 for a real device. For an iPhone, use the Mac's `.local` host
name as described in the [practice app guide](mobil/app/README.md#3-install-on-a-real-iphone).
Then sign in with `praxis_demo` and the generated practice password. A previously
saved server address takes precedence over the build-time default; change it in
the login screen if necessary. An empty address selects the separate offline demo
(`praxis` / `praxis`), not the backend account.

### 7. Check the connection and stop

In the dashboard, open **Message Campaigns → New survey**, select **Practices**
and **Add all app practices**, then send the survey. The practice app polls for
messages approximately every five seconds. Answer the survey in the app and
check its response in the dashboard. Demo simulations are labelled and are not
real practice responses.

Stop Flutter with `q` in its terminal and the backend with `Ctrl+C` in its
terminal. On restart, repeat steps 3–6 to recreate the demo account.

### Optional: run the practice app in a browser

With Flutter installed, build the web app from the repository root:

```bash
./scripts/build-web-app.sh
```

This replaces `services/planb_backend/src/main/resources/static/app/` with the
generated build; preserve any files there that you need before running it.
Start or restart the Spring Boot backend, open <http://localhost:8080/app/>,
and sign in with the practice account from step 5. The web app uses the same
backend origin. For a phone, use the trusted-network address from `--share`.
The generated build is not checked in and must be built before packaging if it
should be included in the JAR or Docker image. See the
[practice app guide](mobil/app/README.md#2a-practice-app-in-a-browser).

**Troubleshooting:**

- Java or Flutter not found: finish installation and reopen the terminal; use
  `JAVA_HOME` if the wrong JDK is selected.
- Port 8080 in use: stop the other server, or run `cd services/planb_backend &&
  ./mvnw spring-boot:run -Dspring-boot.run.arguments=--server.port=8081` and use
  port 8081 for the dashboard, account request and app.
- Phone cannot connect: confirm both devices are on the same trusted network,
  use `--share`, check the firewall and use the backend machine's address rather
  than the phone's `localhost`. Android release builds require HTTPS; use the
  default debug build for the local HTTP demo.
- `401` on staff access: check the staff username/password and restart with the
  environment variables set. A practice login requires the separate account from
  step 5. A `403` on a staff write requires the `X-Requested-With` header.
- Map is empty: check internet access to the map tiles; the practice list remains available.

## Two-minute demo

1. **Crisis map** → **New incident** → choose a type and select a practice or
   enter coordinates → set the radius → **Activate incident**.
2. **Status request** opens the composer for practices inside the area, optionally
   including a 1 km watch zone. Demo responses are clearly marked; actual app
   replies remain separate.
3. **Create new** opens a campaign composer. Choose recipients by region,
   distance or individual practice and review them before sending.
4. **Reports & statistics** shows availability by region, district and specialty.
5. Toggle **Theme**, **3D terrain** and **DE/EN**.


## API contract

The app and operator dashboard have separate machine-readable contracts:
[`contracts/practice-openapi.yaml`](contracts/practice-openapi.yaml) and
[`contracts/operator-openapi.yaml`](contracts/operator-openapi.yaml).
The Spring Boot build merges both contracts and uses OpenAPI Generator 7.28.0's
`spring` server generator for the interfaces implemented by the Spring MVC service.
It also generates the TypeScript operator client. The Flutter practice client is
generated from the practice contract using the same generator version. Domain decisions are in
[`contracts/mobile-api.md`](contracts/mobile-api.md); change the relevant contract
first when changing an endpoint.

| Who | Endpoints |
|---|---|
| Practice app | `POST /auth/login`, `GET /api/practice/messages`, `POST /api/practice/messages/{id}/answers`, `/api/practice/disruptions` |
| KVB dashboard | `GET /api/status`, `POST/GET /api/kvb/messages`, `GET /api/kvb/messages/{id}/answers` |

## Repository structure

```text
mobil/app/                    Flutter practice app
services/planb_backend/       Spring Boot API + KVB dashboard (default backend)
archive/status-backend/       Historical Quarkus service for comparison
contracts/                    Shared API contract (OpenAPI + decisions)
docs/                         Challenge docs, handover spec, crisis-map concept
services/operator-client/     Generated TypeScript client build and contract tests
services/operator-frontend/   Angular operator dashboard and integration tests
scripts/                      Local start, Flutter web build and data helpers
testdata/synthetic/           Synthetic-only demo and test data
infra/local/                  Local development infrastructure
presentation/                 Final slides and demo materials
```

The default backend runs with `cd services/planb_backend && ./mvnw spring-boot:run`.
For a packaged demo without running tests, use `./mvnw -DskipTests package` and
`java -jar target/planb-backend.jar` in that directory. Configure staff credentials
as in step 3. The [Azure deployment guide](docs/azure-container-apps-deployment.md)
describes the Spring Boot PostgreSQL production profile. The original Quarkus service
is retained under [`archive/status-backend/`](archive/status-backend/) for comparison;
its documentation is historical.

## Backend tests

From the repository root, with Java 25+, Node.js 22.22.3–22.x, 24.15.0–24.x or 26+ and a
running Docker-compatible container runtime:

```bash
(cd services/planb_backend && ./mvnw verify)
(cd services/operator-client && npm ci && npm run test:contracts)
(cd services/planb_backend && npm ci && node --test src/test/js/dashboard.test.js src/test/js/dashboard-mode.test.js src/test/js/dashboard-operator.test.js)
```

`verify` runs the Spring HTTP tests and PostgreSQL/Flyway integration tests using
isolated Testcontainers, including a packaged production-profile restart. It needs
Docker even though the local H2 demo does not. The contract test starts the JAR
produced by `verify` against an isolated in-memory demo database. The Node command
matches the dashboard regression tests in CI.

The Angular dashboard tests run separately against an isolated demo backend:

```bash
cd services/operator-frontend
npm ci
npm test
npx playwright install chromium
npx playwright test
npm run test:oidc
npm run build
```

The default Playwright run packages and starts its own H2-backed demo server. Map tiles require
network access; the incident and practice lists remain usable without them. `npm run test:oidc`
starts an isolated local Keycloak realm and Spring backend, then checks OIDC login, an API read,
CSRF rejection/acceptance and OIDC logout; it requires Docker and stops its Keycloak container.

## Data, privacy and limits

- The demo register uses OpenStreetMap locations and specialties (© OpenStreetMap
  contributors, ODbL, snapshot 27 Nov 2026) and 96 real Bavarian districts.
  Practice and doctor names are fictional; seeded availability is not live evidence.
- No patient data. Never commit real personal data, credentials or tokens.
- The legacy dashboard at `/` uses HTTP Basic; `/operator/` can use OIDC bearer tokens when enabled. The practice app uses a separate device Bearer token. Use HTTPS and trusted proxy configuration outside local demos.

## Demo

_Link to your demo video (YouTube, OneDrive, etc.). Plain git rejects files over 100 MB, so link large videos instead of committing them._

## Request Azure Services

Open **Issues > New issue > Request Azure Services** ([open the request form](https://github.com/hackathon-white-fish-26/challenge-02-kv-bayern/issues/new?template=azure-services.yml)). Describe your services/models, purpose, capacity, preferred region, GitHub usernames needing access and when you need them. Requests are automatically assigned to **[ishasalania](https://github.com/ishasalania)**; follow updates in the issue.

Submit **2-4 hours before** resources are needed and **no later than Friday, 27 November 2026 at 12:00 noon (Europe/Berlin / CET)**, including Saturday needs. Provisioning depends on availability and quota. Never post credentials, patient data or confidential information.

For participant assignment changes, contact the hackathon organizers. See the [GitHub Projects guide](https://github.com/hackathon-white-fish-26/hackathon-info#use-github-projects-to-organize-your-work) and [Microsoft coaches](https://github.com/hackathon-white-fish-26/hackathon-info#your-microsoft-coaches).

## Final submission

1. Push your final code and slides to the `main` branch. Put your presentation or demo slides in [`/presentation/`](presentation/).
2. Open a **Final submission** issue (Issues > New issue > Final submission). Any member of your challenge team can do this, once.

The state of `main` at the deadline is your submission. After the deadline, organizers archive the repository, which makes it read-only.
