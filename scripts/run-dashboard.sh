#!/usr/bin/env bash
# Start the backend + Angular operator dashboard on this laptop (dev mode, in-memory database, no Docker).
#   ./scripts/run-dashboard.sh          only this laptop:      http://localhost:8080/operator/
#   ./scripts/run-dashboard.sh --share  also teammates on the same Wi-Fi (prints the address)
set -euo pipefail
cd "$(dirname "$0")/../services/planb_backend"

java_bin="${JAVA_HOME:+$JAVA_HOME/bin/}java"
if ! command -v "$java_bin" >/dev/null 2>&1; then
  echo "Java 25 or newer is required. Install it from https://adoptium.net (Temurin 25)" >&2
  echo "or on macOS: brew install --cask temurin@25" >&2
  exit 1
fi
major=$("$java_bin" -version 2>&1 | sed -n 's/.*version "\([0-9]*\).*/\1/p' | head -1)
if [ "${major:-0}" -lt 25 ]; then
  echo "Found Java ${major:-unknown}, but Java 25 or newer is required (https://adoptium.net)." >&2
  echo "If it is installed already, point JAVA_HOME at it and run this script again." >&2
  exit 1
fi

host=localhost
if [ "${1:-}" = "--share" ]; then
  host=0.0.0.0
  ip=$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || hostname -I 2>/dev/null | awk '{print $1}' || true)
  echo "Sharing on your network. Teammates open: http://${ip:-<your-ip>}:8080/operator/"
  echo "Only share on a trusted network; HTTP does not protect credentials."
fi
echo "Starting… first run downloads dependencies (a few minutes). Then open http://localhost:8080/operator/"
exec ./mvnw spring-boot:run -Dspring-boot.run.arguments="--server.address=$host"
