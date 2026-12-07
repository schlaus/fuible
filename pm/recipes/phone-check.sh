#!/usr/bin/env bash
set -euo pipefail

python3 -c 'import importlib.metadata as m; print("playwright", m.version("playwright"))'
PYTHONDONTWRITEBYTECODE=1 python3 pm/recipes/phone-check.py
