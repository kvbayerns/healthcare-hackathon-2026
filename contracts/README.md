# API contracts

- [`practice-openapi.yaml`](practice-openapi.yaml): practice app and service.
- [`operator-openapi.yaml`](operator-openapi.yaml): operator dashboard and service.
- [`mobile-api.md`](mobile-api.md): background and domain rules.

Change the relevant contract before changing an endpoint. The Spring Boot build
merges both contracts, rejects conflicting shared component schemas, and uses
OpenAPI Generator's `spring` server generator for the interfaces implemented by
the Spring MVC service. It also generates the TypeScript operator client. The
Flutter practice client is generated from the practice contract;
regenerate it with `mobil/app/tool/generate_practice_api.sh` and verify it with
`--check`. OpenAPI Generator 7.28.0 is pinned for all three generators.

After packaging the default Spring demo with `cd services/planb_backend && ./mvnw package`,
run `cd services/operator-client && npm ci && npm run test:contracts` from the
repository root. The test starts an isolated in-memory service and checks actual
practice and operator responses against their schemas through a complete workflow.
