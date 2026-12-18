#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RULES_SRC="${SCRIPT_DIR}/99-shinooz-studio.rules"
RULES_DST="/etc/udev/rules.d/99-shinooz-studio.rules"

if [[ ! -f "${RULES_SRC}" ]]; then
  echo "ERROR: Cannot find ${RULES_SRC}" >&2
  exit 1
fi

echo "Installing udev rules to ${RULES_DST}..."
sudo install -m 644 "${RULES_SRC}" "${RULES_DST}"
sudo udevadm control --reload-rules
sudo udevadm trigger

echo "Done! Unplug and replug your keyboard (or restart your browser for WebHID)."
