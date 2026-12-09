"""Validate the explicit release request against every shipped version."""
import json
from pathlib import Path
import re

root=Path(__file__).resolve().parents[1]
base=root/"custom_components"/"battery_buddy"
version=json.loads((root/".github"/"release-request.json").read_text())["version"]
assert re.fullmatch(r"\d+\.\d+\.\d+",version),version
assert json.loads((base/"manifest.json").read_text())["version"]==version
assert f'VERSION = "{version}"' in (base/"__init__.py").read_text()
assert f'const VERSION = "{version}";' in (base/"frontend"/"battery-buddy.js").read_text()
assert f"Current version: {version}" in (root/"README.md").read_text()
assert version in (root/"RELEASE_NOTES.md").read_text()
assert (root/"RELEASE_NOTES.md").read_text().strip() in (root/"README.md").read_text(), "README and release notes differ"
assert (base/"brand"/"icon.png").read_bytes()==(root/"assets"/"icon.png").read_bytes()
for path in base.rglob("*.py"): compile(path.read_text(),str(path),"exec")
print("Release version, icon and Python syntax checks passed:",version)
