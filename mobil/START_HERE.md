# Plan B – Practice app: start here

The practice app lives in `mobil/app/` in this repository.

Requirements: Flutter with Dart 3.13.7 or later (see `pubspec.yaml`), and Xcode for iOS.
From the repository root:

```bash
cd mobil/app
flutter pub get          # pubspec.lock is included: same package versions as ours
flutter test             # should be green
flutter run              # offline: login praxis / praxis, leave Server-Adresse empty
```

Everything else (backend login, iPhone install, endpoints, code map): [app README](app/README.md).
Canonical API contract: [practice-openapi.yaml](../contracts/practice-openapi.yaml). Requirements: [mobile-requirements.md](../contracts/mobile-requirements.md).
Source of truth is GitHub: hackathon-white-fish-26/challenge-02-kv-bayern.
