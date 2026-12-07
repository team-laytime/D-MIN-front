#!/usr/bin/env bash
# Local AI-risk-summary review only. Does not rebuild or restart the existing server.
set -eu
preview_root="$(cd "$(dirname "$0")/../.." && pwd)"
preview_agent="$preview_root/D-MIN-agent"
preview_front="$preview_root/D-MIN-front"
preview_container="${DMIN_PREVIEW_CREDENTIAL_CONTAINER:-dmin-feb2025-agent-1}"

uv sync --locked --project "$preview_agent"
uv run --no-sync --project "$preview_agent" python "$preview_agent/tools/local_risk_summary.py" \
  --credentials-container "$preview_container" &
preview_agent_pid=$!
trap 'kill "$preview_agent_pid" 2>/dev/null || true; wait "$preview_agent_pid" 2>/dev/null || true' EXIT INT TERM
cd "$preview_front"
VITE_RISK_SUMMARY_PREVIEW=1 npm run dev -- --host localhost --strictPort
