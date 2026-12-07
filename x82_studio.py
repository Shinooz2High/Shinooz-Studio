"""Dedicated launcher for Attack Shark X82 Pro HE — Hall Effect Studio."""

from __future__ import annotations

import sys

from main import main

if __name__ == "__main__":
    sys.exit(main(["--device", "x82-pro-he", *sys.argv[1:]]))
