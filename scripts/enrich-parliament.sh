#!/usr/bin/env bash
set -euo pipefail
if [ "$#" -lt 1 ] || [ "$#" -gt 2 ] || [ ! -f "$1" ]; then
    echo "Usage from the repository root: bash scripts/enrich-parliament.sh <ipsa-database> [parliament-manifest.json]" >&2
    exit 2
fi
test -f backend/src/poundlens/parliament/enrich.py || { echo "Use the repository root." >&2; exit 2; }
py=.venv/bin/python
if [ ! -x "$py" ]; then
    echo "Run the IPSA database build first to create the Python environment." >&2
    exit 2
fi
export PYTHONPATH=backend/src
"$py" -m unittest discover -s tests/unit -b
"$py" -m unittest discover -s tests/integration -b
if [ "$#" -eq 2 ]; then
    "$py" -m poundlens.parliament.enrich --database "$1" --snapshot "$2"
else
    "$py" -m poundlens.parliament.enrich --database "$1"
fi
