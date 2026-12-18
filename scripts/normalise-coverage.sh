#!/usr/bin/env bash
# normalise-coverage.sh — thin wrapper around the Cobertura path normaliser.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")" && pwd)"
CLI="$SCRIPT_DIR/lib/coverage-report-cli.mts"

if ! command -v node >/dev/null 2>&1; then
    echo "node is required for normalise-coverage (Node 26+)." >&2
    exit 1
fi

exec node "$CLI" "$@"
