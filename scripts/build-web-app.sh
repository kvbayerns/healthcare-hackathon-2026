#!/usr/bin/env bash
# Build the practice app as a standalone Flutter web artifact. It is not served
# or copied into the Spring Boot backend.
#
#   dashboard  http://<host>:8080/operator/
#   app        separate hosting under /app/
#
#   ./scripts/build-web-app.sh
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"

cd "$root/mobil/app"
./tool/generate_practice_api.sh --check
flutter build web --release \
  --base-href /app/ \
  --dart-define=API_BASE_URL=/ \
  --dart-define=MESSAGES_FROM_BACKEND=true \
  --dart-define=REQUIRE_HTTPS="${REQUIRE_HTTPS:-false}"

echo
echo "Standalone Flutter web build is in mobil/app/build/web"
echo "It is not included in or served by the Spring Boot backend."
