#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [ ! -x .venv/bin/python ]; then
    if command -v python3.12 >/dev/null 2>&1; then py=python3.12
    elif command -v brew >/dev/null 2>&1 && [ -x "$(brew --prefix python@3.12)/bin/python3.12" ]; then py="$(brew --prefix python@3.12)/bin/python3.12"
    else py=python3; fi
    "$py" -c 'import sys; sys.version_info >= (3,12) or sys.exit("Python 3.12+ required")'
    "$py" -m venv .venv
fi
.venv/bin/python -m pip install --disable-pip-version-check --only-binary=:all: -r requirements/warehouse.txt
export PYTHONPATH=backend/src
exec .venv/bin/python -m poundlens.release.refresh "$@"
