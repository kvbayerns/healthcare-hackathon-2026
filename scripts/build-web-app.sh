#!/usr/bin/env bash
# Build the practice app for the web and put it into the backend, so it is served
# next to the KVB dashboard:
#   dashboard  http://<host>:8080/
#   app        http://<host>:8080/app/      (open on a phone, no install)
# The web app talks to the same backend it was loaded from.
#
#   ./scripts/build-web-app.sh
#   ./scripts/run-dashboard.sh --share     then open the printed address + /app/
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
target="$root/services/status-backend/src/main/resources/META-INF/resources/app"

cd "$root/CrisisConnect-App/apps/mobile"
flutter build web --release \
  --base-href /app/ \
  --dart-define=API_BASE_URL=/ \
  --dart-define=MESSAGES_FROM_BACKEND=true

rm -rf "$target"
mkdir -p "$target"
cp -R build/web/. "$target/"
echo
echo "Web app copied to services/status-backend/.../META-INF/resources/app"
echo "Start (or keep running) ./scripts/run-dashboard.sh --share and open <address>/app/"
