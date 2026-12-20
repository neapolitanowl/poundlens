#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if command -v python3.12 >/dev/null 2>&1; then py=python3.12
elif [ -x .venv/bin/python ]; then py=.venv/bin/python
elif command -v brew >/dev/null 2>&1 && [ -x "$(brew --prefix python@3.12)/bin/python3.12" ]; then py="$(brew --prefix python@3.12)/bin/python3.12"
else py=python3; fi
echo "PoundLens is available at http://127.0.0.1:${1:-8000}"
exec "$py" -m http.server "${1:-8000}" --bind 127.0.0.1 --directory apps/web
