#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if command -v python3.12 >/dev/null 2>&1; then py=python3.12
elif [ -x .venv/bin/python ]; then py=.venv/bin/python
elif command -v brew >/dev/null 2>&1 && [ -x "$(brew --prefix python@3.12)/bin/python3.12" ]; then py="$(brew --prefix python@3.12)/bin/python3.12"
else py=python3; fi
out="${1:-data/processed/history-candidate-$(date -u +%Y%m%dT%H%M%S)}"
# Preserve a versioned cache; re-run against the same cache after an interruption.
raw="${2:-data/raw/ipsa-history-$(date -u +%Y%m%d)}"
PYTHONPATH=backend/src "$py" -m poundlens.archive.build --fetch --raw "$raw" --output "$out"
echo "Historical review candidate: $out"
echo "The included archive has not been replaced. Review before copying it into apps/web/archive."
