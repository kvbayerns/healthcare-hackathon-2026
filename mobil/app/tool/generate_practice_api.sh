#!/usr/bin/env bash
set -euo pipefail

mobile="$(cd "$(dirname "$0")/.." && pwd)"
root="$(cd "$mobile/../.." && pwd)"
version=7.28.0
sha256=5790e99b92fb0d3c423aebe524222fbb7b835e7088bafcc4f241f93f73845b00
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
jar="${OPENAPI_GENERATOR_JAR:-$work/openapi-generator-cli-$version.jar}"
if [[ ! -f "$jar" ]]; then
  if [[ -n "${OPENAPI_GENERATOR_JAR:-}" ]]; then
    echo "Generator jar not found: $jar" >&2
    exit 1
  fi
  curl -fsSL --retry 2 -o "$jar" "https://repo.maven.apache.org/maven2/org/openapitools/openapi-generator-cli/$version/openapi-generator-cli-$version.jar"
fi
actual="$(shasum -a 256 "$jar" | cut -d ' ' -f 1)"
if [[ "$actual" != "$sha256" ]]; then
  echo "OpenAPI Generator $version checksum mismatch" >&2
  exit 1
fi
java -jar "$jar" generate -g dart -i "$root/contracts/practice-openapi.yaml" \
  -o "$work/generated" \
  --additional-properties=pubName=practice_api,pubVersion=1.0.0,enumUnknownDefaultCase=true \
  --global-property=apis,models,supportingFiles,apiDocs=false,modelDocs=false,apiTests=false,modelTests=false

target="$mobile/lib/generated/practice_api"
case "${1:-}" in
  --check)
    if ! diff -ru "$target" "$work/generated/lib"; then
      echo "Practice API client is stale; run tool/generate_practice_api.sh" >&2
      exit 1
    fi
    ;;
  '')
    rm -rf "$target"
    mkdir -p "$target"
    cp -R "$work/generated/lib/." "$target/"
    ;;
  *)
    echo "Usage: $0 [--check]" >&2
    exit 2
    ;;
esac
