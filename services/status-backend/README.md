# Status Backend (Quarkus)

Quarkus starter service under `services/status-backend/` providing:
- Static status dashboard served at `/` (`src/main/resources/META-INF/resources/index.html`)
- REST endpoints at `/api/status` (`GET` list, `POST` create) and `/hello`
- OpenAPI / Swagger UI (`/q/openapi`, `/q/swagger-ui`) and MicroProfile Health (`/q/health`)
- Database access via Hibernate ORM with Panache:
  - **Local dev/test (`%dev`, `%test`)**: in-memory H2
  - **Container (`%prod`)**: PostgreSQL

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

The production-profile database starts empty; submit a synthetic status through
the dashboard to test it. Data persists in a Docker volume across restarts.
Stop containers without deleting data with `docker compose stop`; start them
again with `docker compose up -d`. To remove the containers while retaining the
volume, use `docker compose down`. Deleting the volume permanently deletes the
demo data; do so only when that data is no longer needed.

If port 8080 is already in use, set `LOCAL_HTTP_PORT` in `.env`, for example
`LOCAL_HTTP_PORT=8081`, and use that port in the URLs above. This setup is
localhost-only; another device cannot reach the API without an explicit network
and security decision.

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
Docker. Unlike the container demo, their data does not persist across restarts.
