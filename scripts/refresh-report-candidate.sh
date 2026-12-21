#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
out="${1:-data/processed/review-candidate-$(date -u +%Y%m%dT%H%M%S)}"
if [ -e "$out" ]; then echo "Choose a fresh candidate directory: $out" >&2; exit 1; fi
bash scripts/refresh-site.sh --output "$out/data"
PYTHONPATH=backend/src .venv/bin/python -m poundlens.reports.build build --data "$out/data" --reports "$out/reports" --raw-root data/raw --scope modern
PYTHONPATH=backend/src .venv/bin/python -m poundlens.release.verify "$out/data"
python3 scripts/build-journeys.py --snapshot "$out/data" --raw-root data/raw --output "$out/journeys"
echo "Review candidate: $out (data/ + reports/). The live snapshot is unchanged."
