#!/usr/bin/env bash
# Start the practice app on the iOS simulator, connected to the local backend.
#   ./scripts/run-app.sh            uses the simulator that is already running
#   ./scripts/run-app.sh <device>   e.g. a device id from `flutter devices`
# From the repository root, start the backend first: ./scripts/run-dashboard.sh
set -euo pipefail
cd "$(dirname "$0")/../apps/mobile"

device="${1:-}"
if [ -z "$device" ]; then
  device=$(xcrun simctl list devices booted 2>/dev/null | grep -Eo '[0-9A-F-]{36}' | head -1 || true)
fi
if [ -z "$device" ]; then
  echo "No running iOS simulator found." >&2
  echo "Start one, e.g.: xcrun simctl boot \"iPhone 18 Pro\"" >&2
  exit 1
fi

echo "Starting the app on $device (first build takes 1-2 minutes, please wait)…"
exec flutter run -d "$device" \
  --dart-define=API_BASE_URL=http://localhost:8080/ \
  --dart-define=MESSAGES_FROM_BACKEND=true
