#!/usr/bin/env bash
set -euo pipefail

if [ ! -x .venv/bin/python ]; then
  echo "Creating .venv with Python 3.12+..."
  python3 -c 'import sys; sys.version_info >= (3, 12) or exit("Python 3.12+ required")'
  python3 -m venv .venv
fi
if ! .venv/bin/python -c 'import sys; sys.version_info >= (3, 12)' 2>/dev/null; then
  echo "Error: .venv must use Python 3.12+."
  exit 1
fi
echo "Venv ready. Next: source .venv/bin/activate && pip install -e '.[dev]'"
