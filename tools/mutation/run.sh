#!/usr/bin/env bash
# run.sh — thin wrapper around the mutation audit script.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")" && pwd)"
CLI="$SCRIPT_DIR/../../scripts/lib/mutation.mts"

if ! command -v node >/dev/null 2>&1; then
    echo "node is required for the mutation audit (Node 26+)." >&2
    exit 1
fi

exec node "$CLI" "$@"
