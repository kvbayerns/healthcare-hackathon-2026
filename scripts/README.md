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

Windows helpers (step-by-step usage in [CONTRIBUTING.md](../CONTRIBUTING.md)):

- `scripts\building-all.bat [--no-app]`: build the backend with the operator dashboard
  and the Android debug APK.
- `scripts\run-backend.bat [--share] [--docker] [--oidc]`: start the built backend,
  asking for the staff password if `STAFF_AUTH_PASSWORD` is not set.
- `scripts\create-practice-account.bat [username] [practice name] [password]`: create a
  practice login on the running backend. Omit the password to generate one. Short demo
  passwords require `--insthealthcom.demo.allow-short-passwords=true` at backend startup;
  command-line passwords can appear in shell history and process listings.
- `scripts\install-android-app.bat [ip:port]`: replace the app on a connected Android
  device and forward its `localhost:8080` to the backend via `adb reverse`.
- `scripts\check-java.bat`: Java 25+ check used by the other scripts.

For tests and PostgreSQL production setup, see the [backend test guide](../README.md#backend-tests)
and [deployment guide](../docs/azure-container-apps-deployment.md). Keep local
secrets out of the repository.
