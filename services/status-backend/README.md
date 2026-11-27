# Status Backend (Quarkus)

Quarkus starter service under `services/status-backend/` providing:
- Static status dashboard served at `/` (`src/main/resources/META-INF/resources/index.html`)
- REST endpoints at `/api/status` (`GET` list, `POST` create) and `/hello`
- OpenAPI / Swagger UI (`/q/openapi`, `/q/swagger-ui`) and MicroProfile Health (`/q/health`)
- Database access via Hibernate ORM with Panache:
  - **Local dev/test (`%dev`, `%test`)**: in-memory H2
  - **Production (`%prod`)**: PostgreSQL (compatible with Azure Database for PostgreSQL or Azure Cosmos DB for PostgreSQL)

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

## Container build (AKS / Azure Container Apps)

Build the multi-stage image from `services/status-backend/`:

```bash
cd services/status-backend
docker build -t status-backend:latest .
```

Run locally against PostgreSQL or Azure Cosmos DB for PostgreSQL:

```bash
docker run -p 8080:8080 \
  -e QUARKUS_DATASOURCE_JDBC_URL="jdbc:postgresql://<host>:5432/<db>?sslmode=require" \
  -e QUARKUS_DATASOURCE_USERNAME="<user>" \
  -e QUARKUS_DATASOURCE_PASSWORD="<password>" \
  status-backend:latest
```

## Azure Cosmos DB note

- **Cosmos DB for PostgreSQL**: works out of the box with the included `quarkus-jdbc-postgresql` driver via `QUARKUS_DATASOURCE_JDBC_URL`.
- **Cosmos DB NoSQL API**: add the Azure Cosmos SDK or Quarkiverse extension later if switching away from relational/PostgreSQL.
