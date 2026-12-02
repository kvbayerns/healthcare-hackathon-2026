# Architecture and work boundaries

This repository holds the Flutter client and Spring Boot backend in one Git
repository while keeping their code and release concerns separated.

## Component boundaries

- `mobil/app/`: Flutter UI, platform code, and client tests.
- `services/planb_backend/`: Spring Boot API, backend tests, and dashboard
  static resources served by Spring MVC from `src/main/resources/static/`.
- `archive/status-backend/`: historical Quarkus service retained for comparison.
- `contracts/`: the canonical API contract shared by the client and backend.
- `testdata/synthetic/`: synthetic-only development and demo data.
- `scripts/` and `infra/local/`: repository-level developer tooling and local
  infrastructure.

## Collaboration

Prefer changes contained within one component. For cross-component API work,
agree on and update the contract first, then implement the matching changes in
the client and backend. Keep changes small and reviewable so integration stays
green.

`mobil/contracts/` contains an older app-side snapshot; the root
`contracts/` directory remains the canonical shared contract.
