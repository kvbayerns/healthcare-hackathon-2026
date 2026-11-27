# Status Backend (Quarkus)

> **Destructive demo configuration:** Every backend start recreates the
> Hibernate-managed tables in the configured database and loads the SQL seed.
> Existing dashboard changes, mobile status reports, messages and answers are
> deleted, including in PostgreSQL. Use a dedicated demo database only; never
> point this configuration at a shared or production database. Multiple backend
> instances must not use the same database.

Quarkus starter service under `services/status-backend/` providing:
- KVB dashboard (static, served by Quarkus):
  - `/`: KVB dashboard (live crisis map, range targeting, statistics, dark mode); old `/v2/` links redirect here
  - `/starter.html`: the original starter status form
- REST API per [`contracts/openapi.yaml`](../../contracts/openapi.yaml) and
  [`contracts/mobile-api.md`](../../contracts/mobile-api.md): `/api/status`,
  `/api/practice/messages` (app), `/api/kvb/messages` (dashboard)
- OpenAPI / Swagger UI (`/q/openapi`, `/q/swagger-ui`) and MicroProfile Health (`/q/health`)
- Database access via Hibernate ORM with Panache:
  - **Local dev/test (`%dev`, `%test`)**: in-memory H2
  - **Container (`%prod`)**: PostgreSQL

## KVB dashboard

Open <http://localhost:8080/> after starting the backend (`./mvnw quarkus:dev`,
Java 21+). Deep link to the crisis map: `/#live`. The original client mockup is kept for reference in `docs/crisisconnect/`.

- **Data:** practice locations and specialties are real (OpenStreetMap, ODbL) and
  the 96 districts are real; practice/doctor names and availability are fictional.
  `src/main/resources/dashboard-seed.sql` holds the demo register and map data;
  `import.sql` seeds the mobile status API. Both run automatically at startup
  on H2 and PostgreSQL. Rebuild the dashboard seed from the source snapshots with
  `scripts/build_bavaria_data.py` (usage in the file header).
- **Storage:** `/api/dashboard/data` reads practices, doctors and map metadata
  from the database, and `/api/dashboard/offices/{id}/status` updates a practice.
  `/api/dashboard/state` stores the shared dashboard simulation (including
  reports, incidents, requests and surveys); `/api/dashboard/reset` restores
  its initial state and practice statuses without resetting mobile messages.
  The snapshot-based dashboard is for a single active editor; simultaneous
  editors can overwrite each other's changes. An unsuccessful save is shown
  in the dashboard. Browser-local dashboard data from older versions is ignored.
- **App link:** campaigns sent from the dashboard reach the practice app via
  `/api/kvb/messages`; app status reports and answers appear live. The app's demo
  practice "Praxis Dr. Huber" is pinned to Regensburg in `api.js` (`DEMO_LINKS`).
- **Files:** `index.html` (page shell), `app.js`/`app.css` (core logic from the mockup), `crisis.js` (live map),
  `compose.js` (send message / status request), `stats.js` (statistics),
  `api.js` (backend bridge), `dashboard-loader.js` (database-backed startup),
  `v2/` (KVB theme, navigation, command palette).
- **Needs internet** for map tiles, fonts and the MapLibre library (pinned with
  SRI hashes). No authentication yet: synthetic data and trusted networks only.

## Local Docker demo

This runs the existing container image and a local PostgreSQL database without
Azure. It requires Docker with Compose and OpenSSL. The dashboard and API have
no authentication: only use synthetic demo data. The API is bound to the local
machine, and PostgreSQL has no published host port.

From the repository root:

```bash
cd services/status-backend
if [ ! -e .env ]; then
  (umask 077; printf 'LOCAL_POSTGRES_PASSWORD=%s\n' "$(openssl rand -hex 24)" > .env)
fi
docker compose up --build -d
```

The generated `.env` is ignored by Git and is only for the local demo. Keep it
private and do not replace it while reusing the database volume: PostgreSQL
only uses the password during initial database creation. Never use real
credentials or patient data in this setup.

Open <http://localhost:8080/>. Check the service and API:

```bash
curl -f http://localhost:8080/q/health/ready
curl -f http://localhost:8080/api/status
```

The production-profile database is seeded at every backend start. **All
previous demo data is deleted on restart**, even though the Docker volume
remains. This includes mobile reports, messages and survey answers.
The localhost-only Compose setup permits four-character passwords for the demo.
Other deployments require at least ten characters by default. Short passwords
are insecure; never enable this demo setting outside a trusted local environment.
Stop containers without deleting data with `docker compose stop`; start them
again with `docker compose up -d`. To remove the containers while retaining the
volume, use `docker compose down`. Deleting the volume permanently deletes the
demo data; do so only when that data is no longer needed.

If port 8080 is already in use, set `LOCAL_HTTP_PORT` in `.env`, for example
`LOCAL_HTTP_PORT=8081`, and use that port in the URLs above. This setup is
localhost-only by default. To allow another device on a trusted network, set
`LOCAL_HTTP_HOST` to this machine's network IP when starting Compose, e.g.
`LOCAL_HTTP_HOST=192.168.1.20 docker compose up -d`. This exposes the
unauthenticated dashboard and API, including short demo passwords, to that
network. Never use real data or expose this setup to the public internet. A
backend restart resets all demo data, including accounts.

## Local development

```bash
cd services/status-backend
./mvnw quarkus:dev
```

Open `http://localhost:8080`.

Run tests:

```bash
cd services/status-backend
./mvnw test
```

The dev and test profiles use an in-memory H2 database and do not require
Docker. All profiles reset their data on restart.
