#!/usr/bin/env python3
"""Backward-compatible entry point for the canonical 32x13 ASCII renderer."""
from pathlib import Path
import runpy
import sys
script = Path(__file__).resolve().parents[1] / "scripts" / "render-ascii.py"
sys.argv[0] = str(script)
runpy.run_path(str(script), run_name="__main__")
