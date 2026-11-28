# Challenge #2: InstHealthCom – App for emergency- or crisis-situations

**Challenge owner:** [Kassenärztliche Vereinigung Bayern](https://www.kvb.de/)
**Event:** [Healthcare Hackathon Bayern München](https://www.bayern-innovativ.de/events-termine/detail/events-termine/healthcare-hackathon-bayern-hacken-bis-der-arzt-kommt-november2026), 26-28 November 2026, Microsoft Deutschland GmbH, Munich

![Challenge #2](docs/challenge.png)

## Challenge description

In situations of natural, medical or political crises, we - the associations of statutory health care professionals in Germany - need to reach our members (the ambulatory health care professionals) very quickly in order to attain vital data or transmit important information. A smartphone-app could ensure a communication channel, even if the doctor's office has been hit by a flood and all computers are down. A survey function would provide for the possibility of collecting ad hoc data needed in crisis situations (e.g. medical products / materials needed, devices / resources available, etc.).

**Topics:** #ad hoc information #diverse crises #bilateral #target audience #intuitive interface

## Project summary

**CrisisConnect** has two parts that talk to the same backend:

- **Practice app** (Flutter, [`CrisisConnect-App/apps/mobile`](CrisisConnect-App/apps/mobile/README.md)): a practice reads KVB
  messages, answers KVB surveys and reports a disruption, even when the office computers
  are down. Start there: [how to run it and install it on a phone](CrisisConnect-App/apps/mobile/README.md).
- **KVB dashboard** (web): a live map of Bavarian practices. When a practice reports a
  disruption, KVB staff see where it is, draw the affected area, and with one click ask
  every practice within a chosen radius *"Can you work?"*. Answers come back live and
  turn into availability statistics per district, region and specialty.

| KVB webapp | Doctors app |
|---|---|
| ![KVB webapp overview](screenshots/kvb-webapp/uebersicht.jpg) | ![Doctors app screenshot](screenshots/doctors-app/Screenshot_20261128-093846.png) |

## Run the dashboard on your laptop

> **Demo database reset:** Every backend start recreates the managed tables and
> deletes dashboard and mobile demo data, including messages and answers. This
> also applies to PostgreSQL. Use a dedicated demo database, never a shared or
> production database.

You need **Java 21 or newer** ([Temurin 21](https://adoptium.net); on macOS
`brew install --cask temurin@21`). No Docker, no database, no Azure.

```bash
git clone https://github.com/hackathon-white-fish-26/challenge-02-kv-bayern.git
cd challenge-02-kv-bayern
./scripts/run-dashboard.sh            # Windows: scripts\run-dashboard.cmd
```

The first start downloads dependencies (a few minutes). Then open:

| Page | URL |
|---|---|
| KVB dashboard | <http://localhost:8080/> |
| Live crisis map | <http://localhost:8080/#live> |
| API docs (Swagger) | <http://localhost:8080/q/swagger-ui> |

Stop with `Ctrl+C`. Data is in memory and resets on restart.

**Show it to teammates on the same Wi-Fi:** start with `./scripts/run-dashboard.sh --share`;
it prints the address to share (e.g. `http://10.39.0.210:8080/`). There is no login yet,
so only share on a network you trust. macOS may ask to allow Java through the firewall.

**Troubleshooting**

- *"Java 21 or newer is required"*: install it, or point `JAVA_HOME` at an installed JDK 21+.
- *Port 8080 in use*: stop the other server, or run
  `cd services/status-backend && ./mvnw quarkus:dev -Dquarkus.http.port=8081`.
- *Map is empty*: the map, fonts and map library load from the internet.

## Two-minute demo

1. **Live Crisis Map** → **+ New incident** → pick a type → click the practice that
   reported the crisis (it becomes the purple starting point) → set the radius → **Activate**.
2. **Can you work?** sends a status request to every practice inside the area, plus a
   1 km watch zone. Replies arrive live and recolour the map.
3. **Send message / status request** (Overview, or `⌘K`): choose a centre and a range in
   km, see who is in range and how available they are, then send.
4. **Reports & Statistics**: availability by region, most affected districts, specialties
   and trend. Click a bar to filter, or open the district on the map.
5. Toggle **dark mode** (moon icon), **3D terrain** and **DE/EN**.

## Connect the practice app

With the dashboard running, start the app against it. Create a practice account
with `POST /api/kvb/accounts` in the [API docs](http://localhost:8080/q/swagger-ui)
and use those credentials for backend login:

```bash
cd CrisisConnect-App/apps/mobile
flutter pub get
flutter run --dart-define=API_BASE_URL=http://localhost:8080/ --dart-define=MESSAGES_FROM_BACKEND=true
```

Use `http://10.0.2.2:8080/` for the Android emulator, or the `--share` address for a real
phone. A status request sent from the dashboard appears in the app; the app's answer and
any disruption report can be sent to the backend. With an empty server address the app
runs offline in demo mode (`praxis` / `praxis`). Details: [practice app README](CrisisConnect-App/apps/mobile/README.md).

## API contract

The app and dashboard share one backend and one contract:
[`contracts/openapi.yaml`](contracts/openapi.yaml) (machine-readable) and
[`contracts/mobile-api.md`](contracts/mobile-api.md) (decisions, in German).
Change the contract first, then app and backend.

| Who | Endpoints |
|---|---|
| Practice app | `POST /auth/login`, `GET /api/practice/messages`, `POST /api/practice/messages/{id}/answers`, `/api/practice/disruptions` |
| KVB dashboard | `GET /api/status`, `POST/GET /api/kvb/messages`, `GET /api/kvb/messages/{id}/answers` |

## Repository structure

```text
CrisisConnect-App/apps/mobile/ Flutter practice app
services/status-backend/      Quarkus API + KVB dashboard (static files in src/main/resources/META-INF/resources)
contracts/                    Shared API contract (OpenAPI + decisions)
docs/                         Challenge docs, handover spec, crisis-map concept
scripts/                      run-dashboard.sh/.cmd, build_bavaria_data.py
testdata/synthetic/           Synthetic-only demo and test data
infra/local/                  Local development infrastructure
presentation/                 Final slides and demo materials
```

More on the backend (tests, Docker + PostgreSQL setup, dashboard files):
[`services/status-backend/README.md`](services/status-backend/README.md).

## Data, privacy and limits

- **Practice locations and specialties are real** (© OpenStreetMap contributors, ODbL,
  snapshot 27 Nov 2026), and so are the 96 Bavarian districts. **Names, doctors and
  availability are fictional.** OSM covers about 7,200 of KVB's 17,000+ practices.
- No patient data. Never commit real personal data, credentials or tokens.
- The KVB dashboard and administrative endpoints are not authenticated; demo on trusted networks only.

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
