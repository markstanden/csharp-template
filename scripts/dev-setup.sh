#!/usr/bin/env bash
# dev-setup.sh — thin wrapper around the dev-setup script.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")" && pwd)"
CLI="$SCRIPT_DIR/lib/dev-setup.mts"

if ! command -v node >/dev/null 2>&1; then
    echo "node is required for dev-setup (Node 26+)." >&2
    exit 1
fi

exec node "$CLI" "$@"
