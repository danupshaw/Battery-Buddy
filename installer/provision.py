"""Provision Battery Buddy through HA's documented internal app API proxy."""
import hashlib
import json
import os
from pathlib import Path
import sys
import time
import urllib.request

import websocket
import yaml

DASH = "battery-buddy-test"
BASE = "http://supervisor/core/api/"
WS = "ws://supervisor/core/websocket"

class APIError(RuntimeError):
    def __init__(self, error):
        self.code = error.get("code")
        super().__init__(error.get("message", "HA API error"))

class HA:
    def __init__(self):
        # Advanced SSH & Web Terminal already has homeassistant_api access.
        # Its app credential is used only with the local Supervisor proxy.
        self.token = os.environ["SUPERVISOR_TOKEN"]
        self.ws = websocket.create_connection(WS, timeout=30)
        self.id = 0
        if json.loads(self.ws.recv()).get("type") != "auth_required":
            self.ws.close()
            raise RuntimeError("Unexpected HA handshake")
        self.ws.send(json.dumps({"type": "auth", "access_token": self.token}))
        if json.loads(self.ws.recv()).get("type") != "auth_ok":
            self.ws.close()
            raise RuntimeError("HA app authentication failed")

    def call(self, kind, **data):
        self.id += 1
        self.ws.send(json.dumps({"id": self.id, "type": kind, **data}))
        while True:
            msg = json.loads(self.ws.recv())
            if msg.get("id") == self.id and msg.get("type") == "result":
                if not msg.get("success"):
                    raise APIError(msg.get("error", {}))
                return msg.get("result")

    def post(self, path, data):
        request = urllib.request.Request(BASE + path, data=json.dumps(data).encode(),
            headers={"Authorization": "Bearer " + self.token, "Content-Type": "application/json"})
        with urllib.request.urlopen(request, timeout=45) as response:
            return json.load(response)

def connect(wait=False):
    deadline = time.monotonic() + (180 if wait else 0)
    while True:
        try:
            return HA()
        except Exception:
            if time.monotonic() >= deadline:
                raise
            time.sleep(5)

def fingerprint(obj):
    return hashlib.sha256(json.dumps(obj, sort_keys=True, separators=(",", ":")).encode()).hexdigest()

def write(path, value):
    temp = path.with_suffix(".tmp")
    temp.write_text(json.dumps(value, indent=2))
    temp.replace(path)

def apply(ha, commit, work, backup):
    config = yaml.safe_load(Path("dashboard.yaml").read_text())
    state_file = work / "dashboard-state.json"
    state = json.loads(state_file.read_text()) if state_file.exists() else {}
    try:
        snapshot = ha.call("battery_buddy/snapshot")
    except APIError as exc:
        if exc.code != "unknown_command":
            raise
        flow = ha.post("config/config_entries/flow", {"handler": "battery_buddy"})
        if flow.get("type") == "form":
            flow = ha.post("config/config_entries/flow/" + flow["flow_id"], {})
        if flow.get("type") != "create_entry" and not (
            flow.get("type") == "abort" and flow.get("reason") == "already_configured"
        ):
            raise RuntimeError("Battery Buddy integration setup did not complete; check Settings > Devices & services.")
        snapshot = ha.call("battery_buddy/snapshot")
    print("Battery Buddy API responding:", len(snapshot["devices"]), "devices")
    resources = ha.call("lovelace/resources")
    found = [r for r in resources if r.get("url", "").split("?")[0] == "/local/battery-buddy.js"]
    if len(found) > 1:
        raise RuntimeError("Duplicate Battery Buddy resources: resolve before retrying")
    write(backup / "previous-resource.json", found)
    url = "/local/battery-buddy.js?v=" + commit[:12]
    if found:
        if found[0]["url"] != url:
            ha.call("lovelace/resources/update", resource_id=found[0]["id"], url=url, res_type="module")
    else:
        ha.call("lovelace/resources/create", url=url, res_type="module")
    verified_resources = ha.call("lovelace/resources")
    if not any(r.get("url") == url for r in verified_resources):
        raise RuntimeError("Resource registration verification failed")
    existing = next((d for d in ha.call("lovelace/dashboards/list") if d.get("url_path") == DASH), None)
    if not existing:
        ha.call("lovelace/dashboards/create", url_path=DASH, title="Battery Buddy Test",
            icon="mdi:battery-charging", show_in_sidebar=True, require_admin=True)
        state["pending"] = True
        write(state_file, state)
        current = None
    else:
        if existing.get("mode") != "storage":
            raise RuntimeError("Dashboard path is occupied by a non-storage dashboard")
        try:
            current = ha.call("lovelace/config", url_path=DASH, force=True)
        except APIError as exc:
            if exc.code != "config_not_found" or not state.get("pending"):
                raise
            current = None
        if current is not None and fingerprint(current) not in {fingerprint(config), state.get("hash")}:
            raise RuntimeError("Existing Battery Buddy Test dashboard has local edits; it was preserved. Review its config before retrying.")
    write(backup / "previous-dashboard.json", current)
    if current != config:
        ha.call("lovelace/config/save", url_path=DASH, config=config)
    actual = ha.call("lovelace/config", url_path=DASH, force=True)
    if fingerprint(actual) != fingerprint(config):
        raise RuntimeError("Dashboard readback differs from source")
    write(state_file, {"hash": fingerprint(actual)})
    print("Resource and test dashboard verified")

def main():
    mode = sys.argv[1]
    ha = connect(wait=mode == "--apply")
    try:
        ha.call("lovelace/dashboards/list")
        ha.call("lovelace/resources")
        if mode == "--apply":
            apply(ha, sys.argv[2], Path(sys.argv[3]), Path(sys.argv[4]))
        else:
            print("HA local API connection verified")
    finally:
        ha.ws.close()

if __name__ == "__main__":
    main()
