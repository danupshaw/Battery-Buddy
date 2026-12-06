#!/usr/bin/env bash
# Install or update from a locally cloned Battery Buddy repository.
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
source_dir="$PWD"
echo "The terminal installer was retired in v0.2.0. See README.md for Marketplace setup."
exit 1

config=""
for candidate in /config /homeassistant; do
  if [[ -f "$candidate/configuration.yaml" ]]; then config="$candidate"; break; fi
done
[[ -n "$config" ]] || { echo "Run in the Home Assistant Advanced SSH & Web Terminal app."; exit 1; }
command -v ha >/dev/null
command -v python3 >/dev/null
command -v flock >/dev/null || { echo "flock is required; install the util-linux package in the SSH app."; exit 1; }
export PYTHONDONTWRITEBYTECODE=1
[[ -f custom_components/battery_buddy/manifest.json && -f www/battery-buddy.js && -f dashboard.yaml ]]
git diff --quiet && git diff --cached --quiet || { echo "Repository has local edits; refusing to install."; exit 1; }
commit=$(git rev-parse HEAD)
echo "Battery Buddy preview — commit ${commit:0:12}"
echo "This will install or update Battery Buddy, restart Home Assistant Core if files changed, and configure the separate test dashboard."
echo "No existing Climate or Batteries dashboard will be changed."
read -r -p "Type YES to proceed: " answer
[[ "$answer" == YES ]] || { echo "Cancelled."; exit 0; }

work="$config/.battery-buddy-installer"
mkdir -p "$work" "$config/custom_components" "$config/www"
chmod 700 "$work"
exec 9>"$work/lock"
flock -n 9 || { echo "Another Battery Buddy installation is running."; exit 1; }
deps=$(mktemp -d)
trap 'rm -rf -- "$deps"' EXIT
python3 -m pip install --disable-pip-version-check --quiet --target "$deps" 'websocket-client>=1.8,<2' 'PyYAML>=6,<7'
export PYTHONPATH="$deps${PYTHONPATH:+:$PYTHONPATH}"
python3 -m unittest discover -s tests -v
python3 - <<'PY'
import ast, json
from pathlib import Path
for p in Path("custom_components/battery_buddy").rglob("*.py"):
    ast.parse(p.read_text(), filename=str(p))
for p in Path("custom_components/battery_buddy").rglob("*.json"):
    json.loads(p.read_text())
PY
python3 installer/provision.py --check
component="$config/custom_components/battery_buddy"
frontend="$config/www/battery-buddy.js"
[[ ! -L "$component" && ! -L "$frontend" ]] || { echo "Refusing symlinked targets."; exit 1; }
backup=$(mktemp -d "$work/backup-$(date -u +%Y%m%dT%H%M%S)-XXXXXX")
echo "Backup directory: $backup"
if [[ -d "$component" ]]; then cp -a "$component" "$backup/component"; fi
if [[ -f "$frontend" ]]; then cp -a "$frontend" "$backup/frontend.js"; fi
if [[ -f "$work/installed-commit" && "$(cat "$work/installed-commit")" == "$commit" ]] &&
   [[ -d "$component" && -f "$frontend" ]] &&
   diff -qr -x __pycache__ "$source_dir/custom_components/battery_buddy" "$component" >/dev/null &&
   cmp -s "$source_dir/www/battery-buddy.js" "$frontend"; then
  echo "Files already current; checking dashboard setup."
else
  stage=$(mktemp -d "$work/stage-XXXXXX")
  cp -a "$source_dir/custom_components/battery_buddy" "$stage/component"
  cp -a "$source_dir/www/battery-buddy.js" "$stage/frontend.js"
  restore_files() {
    rm -rf -- "$component"
    rm -f -- "$frontend"
    if [[ -d "$backup/component" ]]; then cp -a "$backup/component" "$component"; fi
    if [[ -f "$backup/frontend.js" ]]; then cp -a "$backup/frontend.js" "$frontend"; fi
    echo "Previous Battery Buddy files restored."
  }
  if ! { rm -rf -- "$component" && mv "$stage/component" "$component" &&
         mv -f "$stage/frontend.js" "$frontend" && ha core check; }; then
    restore_files
    rm -rf -- "$stage"
    exit 1
  fi
  rm -rf -- "$stage"
  echo "Restarting HA Core..."
  if ! ha core restart; then
    echo "Restart failed; inspect HA logs and backup before retrying."
    exit 1
  fi
fi
python3 installer/provision.py --apply "$commit" "$work" "$backup"
printf '%s\n' "$commit" > "$work/installed-commit"
echo "Installation verified. Open Battery Buddy Test in the sidebar."
echo "Previous project files are in $backup."
