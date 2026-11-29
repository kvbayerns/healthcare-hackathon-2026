# API contracts

- [`practice-openapi.yaml`](practice-openapi.yaml): practice app and service.
- [`operator-openapi.yaml`](operator-openapi.yaml): operator dashboard and service.
- [`mobile-api.md`](mobile-api.md): background and domain rules.

Change the relevant contract before changing an endpoint. Shared component schemas
must agree in both contracts: the service build rejects conflicting definitions.
The service generates its JAX-RS interfaces and the operator client at build time.
The Flutter app uses a generated client; regenerate it with
`mobil/app/tool/generate_practice_api.sh` and verify it with
`--check`. OpenAPI Generator 7.28.0 is pinned for all three clients.

After packaging the default demo with `cd services/status-backend && ./mvnw package`,
`cd services/operator-client && npm run test:contracts` starts an isolated
in-memory service and checks actual practice and operator responses against
their corresponding schemas through a complete workflow.
