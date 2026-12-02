# Status Backend (Quarkus)

> **Historical archive:** This Quarkus service is retained for local comparison only.
> Use `services/planb_backend` for the active service; the production instructions
> below are historical and are not a recommendation to deploy this archive.

> **Demo and production data:** The default packaged image, dev and test use
> in-memory H2, seed synthetic data and reset on restart. A separately built
> production image uses PostgreSQL, Flyway migrations and no demo seed.
> Existing nonempty schemas without Flyway history are never silently baselined;
> back up and migrate them explicitly before deployment.

Quarkus starter service under `archive/status-backend/` providing:
- KVB dashboard (static, served by Quarkus):
  - `/`: KVB dashboard (live crisis map, range targeting, statistics, dark mode); old `/v2/` links redirect here
  - `/starter.html`: the original starter status form
- REST API per [`contracts/practice-openapi.yaml`](../../contracts/practice-openapi.yaml),
  [`contracts/operator-openapi.yaml`](../../contracts/operator-openapi.yaml), and
  [`contracts/mobile-api.md`](../../contracts/mobile-api.md): `/api/status`,
  `/api/practice/messages` (app), `/api/kvb/messages` (dashboard)
- OpenAPI / Swagger UI (`/q/openapi`, `/q/swagger-ui`) and MicroProfile Health (`/q/health`)
- Database access via Hibernate ORM with Panache:
  - **Default demo, local dev/test**: in-memory H2, reset on restart
  - **Explicitly built production**: PostgreSQL, persistent and not seeded

## KVB dashboard

Set `STAFF_AUTH_USERNAME` and `STAFF_AUTH_PASSWORD` in your environment, then
start the backend (`./mvnw quarkus:dev`, Java 21+) and open
<http://localhost:8080/>. Sign in with those staff credentials when prompted.
Deep link to the crisis map: `/#live`. The original client mockup is kept for reference in `docs/plan_b/`.

- **Data:** Demo/dev/test seed synthetic practice and doctor names and
  availability; locations and specialties are based on OpenStreetMap (ODbL),
  and the 96 districts are real. `dashboard-seed.sql` and `import.sql` load
  automatically on every demo startup. Production starts with geographic
  reference data and an empty register. Rebuild the demo seed using
  `scripts/build_bavaria_data.py`.
- **Modes:** Simulation is available only in the demo; simulated responses are
  not real app responses. Production never simulates. Each dashboard uses the
  backend that serves it. Optionally set `DASHBOARD_OTHER_MODE_URL` to the URL
  of a separately deployed other-mode dashboard; this is a link, not a database
  or mode switch within the same instance. Do not share demo and live storage.
  `GET /api/dashboard/data` reports `mode.demo` and `mode.switchUrl` (null if
  unconfigured), independently of browser input. Legacy campaigns and queued
  messages are archived rather than replayed.
- **Storage:** `/api/dashboard/data` reads practices, doctors and map metadata
  from the database, and `/api/dashboard/offices/{id}/status` updates a practice.
  `/api/dashboard/state` stores the shared dashboard state (including reports,
  incidents, requests and surveys); `/api/dashboard/reset` restores its initial
  state and practice statuses without resetting mobile messages.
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
- **Access:** Staff endpoints require configured Basic credentials. Practice
  endpoints require a device Bearer token. Staff writes require
  `X-Requested-With: XMLHttpRequest`; browser Origin, when supplied, must match
  the backend origin. Use HTTPS outside local demos and configure trusted proxy
  forwarding as needed. Map tiles, fonts and MapLibre require internet access.

## Local Docker demo

This runs the default image with in-memory H2 and seeds synthetic data on each
restart. It requires Docker with Compose. Set `STAFF_AUTH_USERNAME` and
`STAFF_AUTH_PASSWORD` before starting; no staff credentials are configured by
default. The API binds to the local machine by default.

```bash
cd archive/status-backend
docker compose up --build -d
curl -f http://localhost:8080/q/health/ready
```

Never use real credentials or patient data in this setup.

Open <http://localhost:8080/> and sign in with the configured staff credentials.
Check readiness:

```bash
curl -f http://localhost:8080/q/health/ready
```

The demo database and its changes disappear on restart; each startup reloads
the seed. Compose permits four-character passwords for the local demo. Other
deployments require at least ten characters by default. Short passwords are
insecure; never enable this demo setting outside a trusted local environment.
Stop and start using `docker compose stop` and `docker compose up -d`, or remove
the container with `docker compose down`.

If port 8080 is already in use, set `LOCAL_HTTP_PORT` in `.env`, for example
`LOCAL_HTTP_PORT=8081`, and use that port in the URLs above. This setup is
localhost-only by default. To allow another device on a trusted network, set
`LOCAL_HTTP_HOST` to this machine's network IP when starting Compose, e.g.
`LOCAL_HTTP_HOST=192.168.1.20 docker compose up -d`. This exposes the dashboard
and API, including short demo passwords, to that network over unencrypted HTTP.
Never use real data or expose this setup to the public internet.

## Local development

```bash
cd archive/status-backend
./mvnw quarkus:dev
```

Open `http://localhost:8080`.

Java 21+, Node.js 20+ and npm are required. The Maven build generates the
server interfaces and operator client from both contracts. Run backend and
operator regression tests:

```bash
cd archive/status-backend
./mvnw test
npm ci
node --test src/test/js/dashboard.test.js src/test/js/dashboard-mode.test.js src/test/js/dashboard-operator.test.js
```

The Flyway tests use an isolated PostgreSQL container when Docker is available;
they are skipped when Docker is unavailable. Dev and test application data uses
in-memory H2 and resets on restart; production PostgreSQL data does not.

## Packaged demo and production builds

Quarkus fixes the database kind at build time. Do not switch a built image
between demo and prod by changing only `QUARKUS_PROFILE`: build a separate
artifact for each. Startup requires exactly one compatible runtime profile and
checks the build profile and database URL before Hibernate starts. The demo
accepts only in-memory H2; production accepts only PostgreSQL, validates the
schema, disables SQL seed loading and applies non-destructive Flyway settings.
Unsafe production overrides and build-time configuration mismatches fail at
startup.

```bash
cd archive/status-backend
# Default demo: in-memory, seeded afresh at every process start
./mvnw package -DskipTests
java -jar target/quarkus-app/quarkus-run.jar

# Production: PostgreSQL; set DB_URL, DB_USERNAME, DB_PASSWORD and staff credentials
./mvnw package -DskipTests -Dquarkus.profile=prod
java -jar target/quarkus-app/quarkus-run.jar

# Production image (run from the repository root; default Docker build is demo)
cd ../..
docker build -f archive/status-backend/Dockerfile --build-arg QUARKUS_BUILD_PROFILE=prod -t plan_b:prod .
docker run --rm -p 127.0.0.1:8080:8080 --env DB_URL --env DB_USERNAME \
  --env DB_PASSWORD --env STAFF_AUTH_USERNAME --env STAFF_AUTH_PASSWORD plan_b:prod
```

Production runs Flyway and Hibernate schema validation, never demo SQL or
automatic baselining. PostgreSQL must be reachable from the container, and its
credentials and staff credentials must be supplied securely. Back up and plan a
data-preserving migration for any existing nonempty schema without Flyway
history. Do not enable the short-password demo option in production.

## HTTPS

For direct TLS termination in Quarkus, mount a trusted PEM certificate and its
private key, then set these runtime environment variables:

```bash
export QUARKUS_HTTP_INSECURE_REQUESTS=disabled
export QUARKUS_HTTP_SSL_CERTIFICATE_FILES=/path/to/server.crt
export QUARKUS_HTTP_SSL_CERTIFICATE_KEY_FILES=/path/to/server.key
export QUARKUS_HTTP_SSL_PORT=8443
```

Quarkus serves HTTPS on port 8443 and does not open its HTTP listener. The
private key must be supplied securely and never committed. Without a usable
certificate and key, this configuration fails to start. Local demos keep the
default HTTP setup. The practice app has a separate build-time
`--dart-define=REQUIRE_HTTPS=true` option; see the
[app instructions](../../mobil/app/README.md#2-connect-it-to-the-dashboard--backend).

With TLS terminated by a reverse proxy instead, require HTTPS at the ingress,
restrict access to the backend's internal HTTP port, and do not disable the
internal HTTP listener needed by the proxy and health probes. Configure proxy
forwarding only for verified trusted proxy addresses. A redirect from an HTTP
request cannot protect credentials already sent in that request; clients must
start with HTTPS. The proxy-to-backend hop remains unencrypted unless separately
protected.
