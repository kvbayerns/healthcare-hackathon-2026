# Challenge #2: InstHealthCom - App for emergency- or crisis-situations

**Challenge owner:** [Kassenärztliche Vereinigung Bayern](https://www.kvb.de/)
**Event:** [Healthcare Hackathon Bayern München](https://www.bayern-innovativ.de/events-termine/detail/events-termine/healthcare-hackathon-bayern-hacken-bis-der-arzt-kommt-november2026), 26-28 November 2026, Microsoft Deutschland GmbH, Munich

![Challenge #2](docs/challenge.png)

## Challenge description

In situations of natural, medical or political crises, we - the associations of statutory health care professionals in Germany - need to reach our members (the ambulatory health care professionals) very quickly in order to attain vital data or transmit important information. A smartphone-app could ensure a communication channel, even if the doctor's office has been hit by a flood and all computers are down. A survey function would provide for the possibility of collecting ad hoc data needed in crisis situations (e.g. medical products / materials needed, devices / resources available, etc.).

**Topics:** #ad hoc information #diverse crises #bilateral #target audience #intuitive interface

## Project summary

_Describe your solution in a few sentences._

## Repository structure

The repository is organized by independently buildable components so work can
be split across the mobile, backend and integration tracks. The Flutter client
and the backend are runnable; the shared API contract remains a landing zone.

```text
apps/mobile/                  Flutter status-reporting client
services/status-backend/      Quarkus API and local Docker demo
contracts/                    Shared API contract
docs/                         Challenge and project documentation
testdata/synthetic/           Synthetic-only demo and test data
scripts/                      Shared developer commands
infra/local/                  Local development infrastructure
presentation/                 Final slides and demo materials
```

Coordinate API changes through `contracts/` before implementing them in both
the client and backend. Keep the dashboard with the backend while it is served
as a static backend resource. Use synthetic data only; never commit real
patient data, credentials or tokens.

## How to run

Run the backend and PostgreSQL locally with Docker Compose:

```bash
cd services/status-backend
if [ ! -e .env ]; then
  (umask 077; printf 'LOCAL_POSTGRES_PASSWORD=%s\n' "$(openssl rand -hex 24)" > .env)
fi
docker compose up --build -d
```

Open <http://localhost:8080/>. The API has no authentication and is bound to
localhost for synthetic demo data only. See
[`services/status-backend/README.md`](services/status-backend/README.md) for
health checks, persistence, stopping the containers and configuration.

Run the mobile app in local demo mode (no backend required):

```bash
cd apps/mobile
flutter pub get
flutter run
flutter test
```

See [`apps/mobile/README.md`](apps/mobile/README.md) for backend configuration
and platform notes. The demo uses synthetic/non-patient data only.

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
