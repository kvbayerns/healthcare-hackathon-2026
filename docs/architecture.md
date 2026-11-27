# Initial architecture and work boundaries

This repository is intended to hold the Flutter client and Quarkus backend in
one Git repository while keeping their code and release concerns separated.

## Component boundaries

- `CrisisConnect-App/apps/mobile/`: Flutter UI, platform code, and client tests.
- `services/status-backend/`: Quarkus API, backend tests, and the dashboard
  while the backend serves it as a static resource.
- `contracts/`: the canonical API contract shared by the client and backend.
- `testdata/synthetic/`: synthetic-only development and demo data.
- `scripts/` and `infra/local/`: repository-level developer tooling and local
  infrastructure.

## Collaboration

Prefer changes contained within one component. For cross-component API work,
agree on and update the contract first, then implement the matching changes in
the client and backend. Keep changes small and reviewable so integration stays
green.

`CrisisConnect-App/contracts/` contains an older app-side snapshot; the root
`contracts/` directory remains the canonical shared contract.
