# CrisisConnect – Practice app: start here

Latest app version (27.11.2026, branch `feature/app-docs-server-field`, PR #14).

Requirements: Flutter 3.50+ (Dart 3.14), Xcode for iOS, Python 3 for the mock backend.

```bash
cd apps/mobile
flutter pub get          # pubspec.lock is included: same package versions as ours
flutter test             # should be green
python3 tool/mock_server.py      # terminal 1: mock backend on :8080
flutter run                      # terminal 2: login praxis / praxis, Server-Adresse localhost:8080
```

Everything else (real backend, iPhone install, endpoints, code map): `apps/mobile/README.md`.
API contract: `contracts/openapi.yaml`. Requirements of the app: `contracts/mobile-requirements.md`.
Source of truth is GitHub: hackathon-white-fish-26/challenge-02-kv-bayern.
