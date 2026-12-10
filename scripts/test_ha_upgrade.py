"""Actual disposable HA Core upgrade test. No real HA credentials or devices."""
import io
import json
from pathlib import Path
import secrets
import subprocess
import tarfile
import tempfile
import time
import shutil
import requests
import websocket

BASE="http://127.0.0.1:18123"
IMAGE="ghcr.io/home-assistant/home-assistant:2026.11.0"
OLD="bfcc33efa79d132f9ff7414f937979273669e901"
NAME="battery-buddy-migration"
CONFIG=Path(tempfile.mkdtemp(prefix="bb-migration-"))
ROOT=Path(__file__).resolve().parents[1]
COMPONENT=Path("custom_components/battery_buddy")
TOKEN=None
IDS=["sensor.bb_fixture_a","sensor.bb_fixture_b","sensor.bb_fixture_c"]

def command(*args):
    subprocess.run(args,check=True,timeout=300)

def request(path, payload=None, token=None, form=False):
    headers={"Authorization":"Bearer "+token} if token else {}
    result=requests.request("GET" if payload is None else "POST",BASE+path,headers=headers,
        json=None if form else payload,data=payload if form else None,timeout=30)
    result.raise_for_status()
    return result.json()

def wait_http():
    for _ in range(120):
        try:
            if requests.get(BASE+"/manifest.json",timeout=3).ok: return
        except requests.RequestException: pass
        time.sleep(2)
    raise RuntimeError("Disposable HA did not start")

def start():
    command("docker","run","-d","--name",NAME,"-p","127.0.0.1:18123:8123","-v",str(CONFIG)+":/config","-e","TZ=UTC",IMAGE)
    wait_http()

def stop():
    command("docker","stop","-t","60",NAME)
    command("docker","rm",NAME)

def ws_call(kind, **data):
    ws=websocket.create_connection(BASE.replace("http:","ws:")+"/api/websocket",timeout=30)
    try:
        assert json.loads(ws.recv())["type"]=="auth_required"
        ws.send(json.dumps({"type":"auth","access_token":TOKEN}))
        assert json.loads(ws.recv())["type"]=="auth_ok"
        ws.send(json.dumps({"id":1,"type":kind,**data}))
        while True:
            result=json.loads(ws.recv())
            if result.get("id")==1 and result["type"]=="result":
                assert result["success"], f"{kind}: {result.get('error')}"
                return result.get("result")
    finally:
        ws.close()

def snapshot(version):
    for _ in range(60):
        try:
            value=ws_call("battery_buddy/snapshot")
            assert value["version"]==version
            return value
        except (AssertionError, OSError, websocket.WebSocketException):
            time.sleep(2)
    raise RuntimeError("Battery Buddy API did not become available for "+version)

def states(level=8):
    for i,entity in enumerate(IDS):
        request("/api/states/"+entity,{"state":str(level if i==0 else 80),
            "attributes":{"device_class":"battery","unit_of_measurement":"%","friendly_name":"Synthetic battery "+str(i)}},TOKEN)

    for name, state in (("ok","off"),("low","on"),("missing","unavailable")):
        request("/api/states/binary_sensor.bb_warning_"+name,{"state":state,
            "attributes":{"device_class":"battery","friendly_name":"Synthetic warning "+name}},TOKEN)

def by_id(snapshot):
    return {r["id"]:r for r in snapshot["devices"]}

def main():
    global TOKEN
    print("Creating isolated HA Core 2026.11.0 test, starting Battery Buddy 1.3.5",flush=True)
    (CONFIG/"configuration.yaml").write_text("default_config:\nlogger:\n  default: warning\n")
    archive=subprocess.check_output(["git","archive",OLD,str(COMPONENT)],cwd=ROOT)
    with tarfile.open(fileobj=io.BytesIO(archive)) as tar:
        tar.extractall(CONFIG,filter="data")
    start()
    client=BASE+"/"
    onboarding=request("/api/onboarding/users",{"client_id":client,"name":"BB Migration","username":"migration","password":secrets.token_urlsafe(32),"language":"en"})
    token=request("/auth/token",{"client_id":client,"grant_type":"authorization_code","code":onboarding["auth_code"]},form=True)
    TOKEN=token["access_token"]
    TOKEN=ws_call("auth/long_lived_access_token",client_name="Ephemeral migration test",lifespan=1)
    flow=request("/api/config/config_entries/flow",{"handler":"battery_buddy"},TOKEN)
    if flow.get("type")=="form":
        flow=request("/api/config/config_entries/flow/"+flow["flow_id"],{},TOKEN)
    assert flow["type"]=="create_entry",flow.get("type")
    states()
    snapshot("1.3.5")
    ws_call("battery_buddy/save",device=IDS[0],patch={"battery_type":"CR2450","quantity":1,"favorite":True,"priority":True},replace=True,defaults={"low":30,"critical":9,"stale_hours":96})
    ws_call("battery_buddy/selection",changes={IDS[1]:"hidden",IDS[2]:"excluded"})
    before=snapshot("1.3.5")
    original=by_id(before)
    assert all(x in original for x in IDS)
    assert len(original[IDS[0]]["replacement_history"])==1
    assert original[IDS[1]]["hidden"] and not original[IDS[2]]["monitored"]
    print("Populated old instance: catalog, thresholds, favorite, priority, hidden/excluded, replacement history.",flush=True)
    time.sleep(65)
    states(7)
    for _ in range(30):
        before_history=ws_call("battery_buddy/history",device=IDS[0])
        if before_history and before_history[-1]["last"]==7: break
        time.sleep(2)
    else: raise AssertionError("Old installation failed to record history")
    print("Populated existing telemetry before upgrade.",flush=True)
    stop()
    command("sudo","rm","-rf","--",str(CONFIG/COMPONENT))
    shutil.copytree(ROOT/COMPONENT,CONFIG/COMPONENT)
    start()
    states()
    after=snapshot("1.3.6")
    old_samples=ws_call("battery_buddy/history",device=IDS[0])
    assert all(any(x["last_at"]==p["last_at"] and x["last"]==p["last"] for x in old_samples) for p in before_history), "Existing telemetry lost"
    updated=by_id(after)
    for eid in IDS:
        for key in ("id","entity_id","battery_type","quantity","favorite","priority","hidden","monitored","replacement_history"):
            assert updated[eid][key]==original[eid][key],(eid,key)
    for key in ("low","critical","stale_hours"):
        assert before["defaults"][key]==after["defaults"][key]
    assert not after["defaults"]["allow_viewers"] and not after["defaults"]["notify_critical"] and not after["defaults"]["notify_low"] and not after["defaults"]["notify_stale"]
    assert after["defaults"]["digest_hours"]==0
    assert after["defaults"]["reconcile_hours"]==24
    for interval in (1,12,156,168,24):
        saved=ws_call("battery_buddy/save",defaults={"reconcile_hours":interval})
        assert saved["defaults"]["reconcile_hours"]==interval
    print("PASS: configurable whole-hour reconciliation and 24-hour default.",flush=True)
    asset=requests.get(BASE+"/battery_buddy_static/1.3.6/battery-buddy.js",headers={"Authorization":"Bearer "+TOKEN},timeout=20)
    asset.raise_for_status()
    assert 'const VERSION = "1.3.6";' in asset.text
    assert "data:image/png;base64," in asset.text
    assert "Sand & Midnight" in asset.text and "Always use primary theme" in asset.text
    for name,status in (("ok","no warning"),("low","critical"),("missing","unavailable")):
        row=by_id(snapshot("1.3.6"))["binary_sensor.bb_warning_"+name]
        assert row["level"] is None and row["status"]==status,(name,row["status"])
    from test_browser_startup import verify_browser_startup
    verify_browser_startup(asset.text, snapshot("1.3.6"))
    print("PASS: in-place 1.3.5 → 1.3.6 migration, identical old device settings/history and matching frontend; alerts/viewers disabled.",flush=True)
    # Test the actual event-driven listener after the documented startup grace.
    time.sleep(65)
    states(6)
    for _ in range(30):
        history=ws_call("battery_buddy/history",device=IDS[0])
        if history and history[-1]["last"]==6: break
        time.sleep(2)
    else: raise AssertionError("No fresh event-driven history sample")
    assert by_id(snapshot("1.3.6"))[IDS[0]]["replacement_history"]==original[IDS[0]]["replacement_history"]
    print("PASS: new history recorded under the same device identity while old replacement history remains.",flush=True)
    stop()
    start()
    states(6)
    snapshot("1.3.6")
    history=ws_call("battery_buddy/history",device=IDS[0])
    assert history and history[-1]["last"]==6
    print("PASS: telemetry persisted across a second real Core restart.",flush=True)

try:
    main()
finally:
    subprocess.run(["docker","rm","-f",NAME],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,check=False)
