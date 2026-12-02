# Shared scripts

Run these helpers from the repository root:

- `./scripts/run-dashboard.sh` or `scripts\run-dashboard.cmd`: start the Spring Boot
  backend and dashboard with the default in-memory demo profile. Configure staff
  credentials first as described in the [root README](../README.md#3-configure-staff-access-and-start-the-backend).
  Add `--share` only on a trusted network; local HTTP does not protect credentials.
- `./scripts/run-app.sh [device]`: run the Flutter app on a booted iOS simulator or
  a specified device that can reach the backend at `localhost:8080`.
- `./scripts/build-web-app.sh`: build the standalone Flutter web artifact into
  `mobil/app/build/web`. It is not copied into or served by the backend; see the
  [practice app instructions](../mobil/app/README.md#2a-practice-app-in-a-browser).

For tests and PostgreSQL production setup, see the [backend test guide](../README.md#backend-tests)
and [deployment guide](../docs/azure-container-apps-deployment.md). Keep local
secrets out of the repository.
