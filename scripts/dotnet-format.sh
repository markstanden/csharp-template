#!/usr/bin/env bash
# dotnet-format.sh — thin wrapper around the dotnet-format script.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")" && pwd)"
CLI="$SCRIPT_DIR/lib/dotnet-format.mts"

if ! command -v node >/dev/null 2>&1; then
    echo "node is required for dotnet-format (Node 26+)." >&2
    exit 1
fi

exec node "$CLI" "$@"
