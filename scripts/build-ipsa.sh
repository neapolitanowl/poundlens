#!/usr/bin/env bash
# Run from the repository root. Compatible with the macOS system Bash 3.2.
set -euo pipefail
if [ "$#" -ne 1 ] || [ ! -f "$1" ]; then
    echo "Usage from the repository root: bash scripts/build-ipsa.sh path/to/contract-audit-....json" >&2
    exit 2
fi
test -f backend/src/poundlens/warehouse/ipsa.py || { echo "Use the repository root." >&2; exit 2; }
if [ ! -x .venv/bin/python ]; then
    if [ -e .venv ] || [ -L .venv ]; then
        echo "Existing .venv has no Python interpreter. Leaving it untouched." >&2
        exit 2
    fi
    if command -v python3.12 >/dev/null 2>&1; then
        py=python3.12
    elif command -v brew >/dev/null 2>&1 && [ -x "$(brew --prefix python@3.12)/bin/python3.12" ]; then
        py="$(brew --prefix python@3.12)/bin/python3.12"
    else
        py=python3
    fi
    "$py" -c 'import sys; sys.version_info >= (3, 12) or sys.exit("Python 3.12+ required")'
    "$py" -m venv .venv
fi
py=.venv/bin/python
"$py" -c 'import sys; sys.version_info >= (3, 12) or sys.exit("The existing .venv needs Python 3.12+")'
if ! "$py" -c 'import importlib.metadata as md; print("duckdb==" + md.version("duckdb"))' 2>/dev/null | grep -Fxq -f requirements/warehouse.txt; then
    "$py" -m pip install --disable-pip-version-check --only-binary=:all: -r requirements/warehouse.txt
fi
export PYTHONPATH=backend/src
"$py" -m unittest discover -s tests/unit -b
"$py" -m unittest discover -s tests/integration -b
"$py" -m poundlens.warehouse.ipsa --audit "$1"
