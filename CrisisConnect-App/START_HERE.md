# CrisisConnect – Practice app: start here

The practice app lives in `CrisisConnect-App/apps/mobile/` in this repository.

Requirements: Flutter with Dart 3.13.7 or later (see `pubspec.yaml`), and Xcode for iOS.
From the repository root:

```bash
cd CrisisConnect-App/apps/mobile
flutter pub get          # pubspec.lock is included: same package versions as ours
flutter test             # should be green
flutter run              # offline: login praxis / praxis, leave Server-Adresse empty
```

Everything else (backend login, iPhone install, endpoints, code map): [app README](apps/mobile/README.md).
Canonical API contract: [openapi.yaml](../contracts/openapi.yaml). Requirements: [mobile-requirements.md](../contracts/mobile-requirements.md).
Source of truth is GitHub: hackathon-white-fish-26/challenge-02-kv-bayern.
