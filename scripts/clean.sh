#!/usr/bin/env bash
# clean.sh — thin wrapper around the clean script.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")" && pwd)"
CLI="$SCRIPT_DIR/lib/clean.mts"

if ! command -v node >/dev/null 2>&1; then
    echo "node is required for clean (Node 26+)." >&2
    exit 1
fi

exec node "$CLI" "$@"
