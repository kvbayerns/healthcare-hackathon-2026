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

## Run it locally

Plan B runs on a laptop with Java 25, Node.js and Flutter: a single script starts the
backend and the KVB dashboard at <http://localhost:8080/operator/>, and the practice app
connects to it from an emulator, Chrome or a real phone (USB-C or Wi-Fi). The local demo
uses an in-memory database with synthetic data only.

- **Setup, build, run, tests, API contracts:** [CONTRIBUTING.md](CONTRIBUTING.md)
- **Fast Windows demo over USB-C or Wi-Fi:** [Windows cheatsheet](CHEATSHEET-windows.md)
- **Practice app details (iPhone, browser):** [mobil/app/README.md](mobil/app/README.md)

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

## Data, privacy and limits

- The demo register uses OpenStreetMap locations and specialties (© OpenStreetMap
  contributors, ODbL, snapshot 27 Nov 2026) and 96 real Bavarian districts.
  Practice and doctor names are fictional; seeded availability is not live evidence.
- No patient data. Never commit real personal data, credentials or tokens.
- Staff sign in to the dashboard (optionally via OIDC); each practice app has its own
  account and device token. Use HTTPS outside local demos.

