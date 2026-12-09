"""Battery Buddy local dashboard API."""
from datetime import datetime, timedelta, timezone
from time import monotonic
from copy import deepcopy
import asyncio
from pathlib import Path
import voluptuous as vol
from homeassistant.components import frontend, panel_custom, websocket_api
from homeassistant.components.http import StaticPathConfig
from homeassistant.core import callback
from homeassistant.auth.permissions.const import POLICY_READ
from homeassistant.helpers import area_registry, device_registry, entity_registry, floor_registry
from homeassistant.helpers.storage import Store
from homeassistant.helpers.event import async_track_time_interval, async_call_later
from .model import classify, category, percentage, BATTERY_LIBRARY, SAFETY
from .replacement import eligible
from .inventory import Inventory
from .analytics import dt, decode_observation, estimate, metadata_from_notes
from .monitor import scan_replacements, bind_reports, flush_telemetry, diagnostics

DOMAIN = "battery_buddy"
VERSION = "1.3.1"
PANEL_PATH = "battery-buddy"
STATIC_URL = f"/battery_buddy_static/{VERSION}/battery-buddy.js"
DEFAULTS = {"low": 25, "critical": 10, "stale_hours": 168,
    "notify_critical": False, "notify_low": False, "notify_stale": False,
    "notify_hours": 72, "priority_hours": 24, "digest_hours": 0,
    "allow_viewers": False, "battery_notes": True, "reconcile_hours": 24,
    "stale_mqtt": 0, "stale_zha": 0, "stale_zwave_js": 0, "stale_hue": 0, "stale_mobile_app": 0}
UNAVAILABLE = {"unknown", "unavailable"}

def now():
    return datetime.now(timezone.utc)

def timestamp(state):
    return getattr(state, "last_reported", state.last_updated)

def discover(hass, data, only=None):
    runtime = hass.data[DOMAIN]
    start = monotonic()
    inventory = runtime["inventory"]
    inventory.ensure()
    if runtime["active"] and runtime.get("listener_generation")!=inventory.generation:
        bind_reports(hass)
    er = entity_registry.async_get(hass)
    dr = device_registry.async_get(hass)
    ar = area_registry.async_get(hass)
    fr = floor_registry.async_get(hass)
    rows = []
    for key in sorted(inventory.batteries if only is None else set(only) & inventory.batteries.keys()):
        readings = inventory.readings(key)
        if not readings:
            continue
        device = dr.async_get(key)
        primary = next((r for r in readings if r["kind"] == "level"), readings[0])
        entry = er.async_get(primary["entity_id"])
        state = hass.states.get(primary["entity_id"])
        name = (device.name_by_user or device.name) if device else None
        name = name or (state.name if state else primary["entity_id"])
        area_id = (entry.area_id if entry else None) or (device.area_id if device else None)
        area = ar.async_get_area(area_id) if area_id else None
        floor = fr.async_get_floor(area.floor_id) if area and area.floor_id else None
        states = inventory.states(key)
        classes = {s.attributes.get("device_class") for s, _ in states}
        domains = {s.domain for s, _ in states}
        guessed = category(name, classes, domains)
        cfg = data["devices"].get(key, {})
        kind = cfg.get("category") or guessed
        low = cfg.get("low", data["defaults"]["low"])
        critical = cfg.get("critical", data["defaults"]["critical"])
        if critical > low:
            critical = low
        health = classify(readings, low, critical)
        # Prefer operational entities to diagnostic battery entities. HA writes
        # are a proxy for communication, not proof of physical radio contact.
        operational = [s for s, e in states if s.attributes.get("device_class") != "battery"
                       and (not e or not e.entity_category)
                       and s.domain not in ("update", "button", "number", "select", "switch", "text")]
        tracked = operational or [s for s, _ in states]
        reports = [timestamp(s) for s in tracked if s.state not in UNAVAILABLE]
        last = max(reports) if reports else None
        heartbeat_source = "operational HA report" if operational else "battery / device report"
        explicit = []
        for s, _ in states:
            value = s.state if s.attributes.get("device_class") == "timestamp" and s.entity_id.endswith("_last_seen") else s.attributes.get("last_seen")
            parsed = dt(value)
            if parsed and parsed <= now():
                explicit.append(parsed)
        if explicit:
            last = max(explicit)
            heartbeat_source = "device last_seen timestamp"
        age = (now() - last).total_seconds() / 3600 if last else None
        platform_default = data["defaults"].get("stale_"+(entry.platform if entry else ""),0) or data["defaults"]["stale_hours"]
        stale_hours = cfg.get("stale_hours", platform_default)
        stale = stale_hours > 0 and age is not None and age >= stale_hours
        offline = not reports
        model = (device.model_id or device.model or "") if device else ""
        known = BATTERY_LIBRARY.get(model.upper(), ("", None))
        source = "verified model" if known[0] else "unknown"
        if data["defaults"]["battery_notes"]:
            notes = metadata_from_notes(inventory.note_states(key))
            if notes[0]:
                known, source = notes, "Battery Notes"
        quantity = cfg.get("quantity") or (known[1] if not cfg.get("battery_type") or cfg["battery_type"].upper()==known[0].upper() else None)
        series = runtime["telemetry"]["history"].get(key, [])
        trend = estimate(series, health["level"], critical, (data["replacements"].get(key) or [None])[-1]) if not health["missing"] and not health["invalid"] and not health["warning"] and not stale and not offline else None
        history = data["replacements"].get(key, [])
        intervals = []
        for a, b in zip(history, history[1:]):
            delta = (datetime.fromisoformat(b) - datetime.fromisoformat(a)).total_seconds() / 86400
            if delta > 0:
                intervals.append(delta)
        replacement = history[-1] if history else None
        days = (now() - datetime.fromisoformat(replacement)).total_seconds() / 86400 if replacement else None
        evidence = data.get("replacement_evidence", {}).get(key, {})
        row = {"id": key, "name": name, "entity_id": primary["entity_id"], "readings": readings,
            "area": area.name if area else "Unassigned", "zone": cfg.get("zone") or (floor.name if floor else "No floor"),
            "category": kind, "suggested_category": guessed, "manufacturer": device.manufacturer if device else None,
            "model": model, "platform": entry.platform if entry else None, "hidden": cfg.get("hidden", False), "monitored": cfg.get("monitored", True),
            "favorite": cfg.get("favorite", False), "priority": cfg.get("priority", kind in SAFETY),
            "battery_type": cfg.get("battery_type") or known[0], "quantity": quantity,
            "battery_source": "manual" if cfg.get("battery_type") else source,
            "charging_capable": "battery_charging" in classes or any(s.domain in ("sensor", "binary_sensor") and ("charg" in s.entity_id.lower()) and ("battery" in s.entity_id.lower() or s.state in ("charging", "discharging", "not_charging")) for s, _ in states),
            "last_report": last.isoformat() if last else None, "report_age_hours": age,
            "stale": stale, "offline": offline, "stale_hours": stale_hours,
            "replacement": replacement, "replacement_history": history, "age_days": days,
            "replacement_events": [{"at": t, "estimated": t in evidence, **evidence.get(t, {})} for t in history],
            "average_life_days": sum(intervals)/len(intervals) if intervals else None,
            "completed_cycles": len(intervals), "settings": cfg, **health}
        row["auto_replacement_eligible"] = eligible(row)
        row["trend"] = trend if row["auto_replacement_eligible"] else None
        row["history_points"] = len(series)
        cadence=runtime["telemetry"]["cadence"].get(key,{})
        row["report_cadence_hours"] = round(cadence["mean"],1) if cadence.get("samples",0)>=5 else None
        row["heartbeat_source"] = heartbeat_source
        rows.append(row)
    runtime["metrics"]["last_snapshot_ms"] = round((monotonic()-start)*1000,2)
    return rows

def visible_rows(hass, connection, rows):
    if connection.user.is_admin:
        return rows
    if not hass.data[DOMAIN]["data"]["defaults"]["allow_viewers"]:
        return []
    inventory=hass.data[DOMAIN]["inventory"]
    allowed=[]
    for row in rows:
        if row["hidden"] or not row["monitored"]:
            continue
        ids=inventory.groups.get(row["id"],set())
        if not ids or not all(connection.user.permissions.check_entity(eid,POLICY_READ) for eid in ids):
            continue
        allowed.append({k:v for k,v in row.items() if k not in ("settings","replacement_history","replacement_events","replacement","age_days","average_life_days","completed_cycles","trend","history_points")})
    return allowed

def payload(hass, connection):
    runtime=hass.data[DOMAIN]
    rows=visible_rows(hass,connection,discover(hass,runtime["data"]))
    result={"version":VERSION,"devices":rows,"readonly":not connection.user.is_admin}
    if connection.user.is_admin:
        result.update(defaults=runtime["data"]["defaults"], diagnostics=diagnostics(runtime))
    return result

DEVICE_PATCH = vol.Schema({
    vol.Optional("hidden"): bool, vol.Optional("favorite"): bool, vol.Optional("priority"): bool,
    vol.Optional("category"): vol.All(str, vol.Length(max=80)), vol.Optional("zone"): vol.All(str, vol.Length(max=80)),
    vol.Optional("battery_type"): vol.All(str, vol.Length(max=80)), vol.Optional("quantity"): vol.Any(None, vol.All(int, vol.Range(min=1,max=100))),
    vol.Optional("low"): vol.Any(None, vol.All(int, vol.Range(min=0,max=100))),
    vol.Optional("critical"): vol.Any(None, vol.All(int, vol.Range(min=0,max=100))),
    vol.Optional("stale_hours"): vol.Any(None, vol.All(int, vol.Range(min=0,max=8760))),
    vol.Optional("snooze_until"): vol.Any(None,vol.All(str,vol.Length(max=80))),
    vol.Optional("snooze_level"): vol.Any(None,vol.All(int,vol.Range(min=0,max=100))),
})
DEFAULT_PATCH = vol.Schema({
    vol.Optional("low"): vol.All(int, vol.Range(min=0,max=100)),
    vol.Optional("critical"): vol.All(int, vol.Range(min=0,max=100)),
    vol.Optional("stale_hours"): vol.All(int, vol.Range(min=0,max=8760)),
    **{vol.Optional(k):bool for k in ("notify_critical","notify_low","notify_stale","allow_viewers","battery_notes")},
    **{vol.Optional(k):vol.All(int,vol.Range(min=1,max=8760)) for k in ("notify_hours","priority_hours")},
    vol.Optional("digest_hours"):vol.All(int,vol.Range(min=0,max=8760)),
    vol.Optional("reconcile_hours"):vol.All(int,vol.Range(min=1,max=8760)),
    **{vol.Optional("stale_"+k):vol.All(int,vol.Range(min=0,max=8760)) for k in ("mqtt","zha","zwave_js","hue","mobile_app")},
})

def schedule_reconciliation(hass):
    """Replace the existing timer; saving settings does not accumulate listeners."""
    runtime = hass.data[DOMAIN]
    if runtime["stop_scan"]:
        runtime["stop_scan"]()
        runtime["stop_scan"] = None
    if not runtime["active"]:
        return
    async def scan(_time):
        runtime["inventory"].dirty=True
        await scan_replacements(hass)
    hours = runtime["data"]["defaults"]["reconcile_hours"]
    runtime["stop_scan"] = async_track_time_interval(hass, scan, timedelta(hours=hours), cancel_on_shutdown=True)

async def async_setup(hass, config):
    store = Store(hass, 1, DOMAIN)
    saved = await store.async_load() or {}
    data = {"defaults": {**DEFAULTS, **saved.get("defaults", {})},
            "devices": saved.get("devices", {}), "replacements": saved.get("replacements", {}),
            "replacement_evidence": saved.get("replacement_evidence", {})}
    lock = asyncio.Lock()
    telemetry_store=Store(hass,1,DOMAIN+".telemetry")
    telemetry=await telemetry_store.async_load() or {}
    telemetry={"history":telemetry.get("history",{}),"observations":telemetry.get("observations",{}),"alerts":telemetry.get("alerts",{}),"last_digest":telemetry.get("last_digest"),"cadence":telemetry.get("cadence",{})}
    observations={k:v for k,x in telemetry["observations"].items() if (v:=decode_observation(x)) is not None}
    hass.data[DOMAIN] = {"store": store, "data": data, "lock": lock, "observations": observations,
        "telemetry_store":telemetry_store,"telemetry":telemetry,"dirty":False,"inventory":Inventory(hass),
        "metrics":{"scans":0,"last_snapshot_ms":0,"last_monitor_ms":0},"active": False, "static_registered": False,
        "stop_scan": None,"report_stops":[],"registry_stops":[],"queue":set(),"debounce":None,"started":now(),"discover":discover}

    def allowed(connection, msg):
        if not connection.user.is_admin:
            connection.send_error(msg["id"], "unauthorized", "Battery Buddy requires a Home Assistant administrator.")
            return False
        if not hass.data[DOMAIN]["active"]:
            connection.send_error(msg["id"], "not_loaded", "Battery Buddy is not set up.")
            return False
        return True

    @websocket_api.websocket_command({vol.Required("type"): "battery_buddy/snapshot"})
    @websocket_api.async_response
    async def snapshot(hass, connection, msg):
        if not hass.data[DOMAIN]["active"]:
            connection.send_error(msg["id"],"not_loaded","Battery Buddy is not set up.")
            return
        if not connection.user.is_admin and not data["defaults"]["allow_viewers"]:
            connection.send_error(msg["id"],"unauthorized","Ask your administrator to enable read-only viewing.")
            return
        async with lock:
            connection.send_result(msg["id"],payload(hass,connection))

    @websocket_api.websocket_command({vol.Required("type"):"battery_buddy/history",vol.Required("device"):str})
    @websocket_api.async_response
    async def history(hass,connection,msg):
        if allowed(connection,msg):
            async with lock:
                rows=discover(hass,data,{msg["device"]})
                if not rows or not rows[0]["monitored"]:
                    connection.send_error(msg["id"],"not_found","Monitored device not found.")
                    return
                connection.send_result(msg["id"],hass.data[DOMAIN]["telemetry"]["history"].get(msg["device"],[]))

    @websocket_api.websocket_command({vol.Required("type"): "battery_buddy/save", vol.Optional("device"): str,
        vol.Optional("patch", default={}): DEVICE_PATCH, vol.Optional("defaults", default={}): DEFAULT_PATCH,
        vol.Optional("replace", default=False): bool, vol.Optional("undo_replace", default=False): bool,
        vol.Optional("dismiss_estimate"): vol.All(str, vol.Length(max=80))})
    @websocket_api.async_response
    async def save(hass, connection, msg):
        if not allowed(connection, msg):
            return
        async with lock:
            from copy import deepcopy
            updated = deepcopy(data)
            key = msg.get("device")
            if key and key not in {r["id"] for r in discover(hass, data)}:
                connection.send_error(msg["id"], "not_found", "Device is no longer discovered.")
                return
            if sum((msg["replace"], msg["undo_replace"], "dismiss_estimate" in msg)) > 1:
                connection.send_error(msg["id"], "invalid", "Choose one replacement action.")
                return
            if not key and (msg["patch"] or msg["replace"] or msg["undo_replace"] or "dismiss_estimate" in msg):
                connection.send_error(msg["id"], "invalid", "Device required.")
                return
            updated["defaults"].update(msg["defaults"])
            if msg["patch"].get("snooze_until") and dt(msg["patch"]["snooze_until"]) is None:
                connection.send_error(msg["id"],"invalid","Snooze time must be a timezone-aware timestamp.")
                return
            if key:
                cfg = updated["devices"].setdefault(key, {})
                for k, v in msg["patch"].items():
                    if v is None or (isinstance(v, str) and not v.strip()):
                        cfg.pop(k, None)
                    else:
                        cfg[k] = v.strip() if isinstance(v, str) else v
                history = updated["replacements"].setdefault(key, [])
                if msg["replace"]:
                    if history and (now() - datetime.fromisoformat(history[-1])).total_seconds() < 60:
                        connection.send_error(msg["id"], "duplicate", "Replacement already logged in the last minute.")
                        return
                    history.append(now().isoformat())
                evidence = updated["replacement_evidence"].setdefault(key, {})
                if msg["undo_replace"] and history:
                    evidence.pop(history.pop(), None)
                if "dismiss_estimate" in msg:
                    at = msg["dismiss_estimate"]
                    if at not in evidence or at not in history:
                        connection.send_error(msg["id"], "not_found", "That automatic estimate no longer exists.")
                        return
                    history.remove(at)
                    evidence.pop(at)
            defaults = updated["defaults"]
            if defaults["critical"] > defaults["low"] or any(
                c.get("critical", defaults["critical"]) > c.get("low", defaults["low"])
                for c in updated["devices"].values()):
                connection.send_error(msg["id"], "invalid_threshold", "Critical threshold must not exceed low threshold, including device overrides.")
                return
            old_interval = data["defaults"]["reconcile_hours"]
            await store.async_save(updated)
            data.clear()
            data.update(updated)
            if old_interval != data["defaults"]["reconcile_hours"]:
                schedule_reconciliation(hass)
            if key and (set(msg["patch"]) & {"category", "battery_type", "quantity"} or "dismiss_estimate" in msg):
                hass.data[DOMAIN]["observations"].pop(key, None)
                hass.data[DOMAIN]["dirty"]=True
            connection.send_result(msg["id"], payload(hass,connection))

    @websocket_api.websocket_command({
        vol.Required("type"): "battery_buddy/selection",
        vol.Required("changes"): vol.All({str: vol.Any(bool, vol.In(("visible", "hidden", "excluded")))}, vol.Length(min=1, max=10000)),
    })
    @websocket_api.async_response
    async def selection(hass, connection, msg):
        """Persist a batch of explicit monitoring decisions without losing history."""
        if not allowed(connection, msg):
            return
        async with lock:
            from copy import deepcopy
            changes = msg["changes"]
            known = {row["id"] for row in discover(hass, data)}
            if set(changes) - known:
                connection.send_error(msg["id"], "not_found", "A selected device is no longer discovered. Refresh and try again.")
                return
            updated = deepcopy(data)
            reset = []
            for key, status in changes.items():
                cfg = updated["devices"].setdefault(key, {})
                was_monitored = cfg.get("monitored", True)
                # Boolean requests from older cached frontends remain supported.
                if status is False or status == "excluded":
                    cfg["monitored"] = False
                else:
                    cfg.pop("monitored", None)
                    if status == "visible":
                        cfg["hidden"] = False
                    elif status == "hidden":
                        cfg["hidden"] = True
                if was_monitored != cfg.get("monitored", True):
                    reset.append(key)
            await store.async_save(updated)
            data.clear()
            data.update(updated)
            for key in reset:
                hass.data[DOMAIN]["observations"].pop(key, None)
                hass.data[DOMAIN]["dirty"]=True
            connection.send_result(msg["id"], payload(hass,connection))

    websocket_api.async_register_command(hass, snapshot)
    websocket_api.async_register_command(hass, save)
    websocket_api.async_register_command(hass, selection)
    websocket_api.async_register_command(hass, history)
    return True

async def async_setup_entry(hass, entry):
    """Register the bundled panel after the config entry is loaded."""
    runtime = hass.data[DOMAIN]
    if not runtime["static_registered"]:
        path = Path(__file__).parent / "frontend" / "battery-buddy.js"
        await hass.http.async_register_static_paths([
            StaticPathConfig(STATIC_URL, str(path), cache_headers=False),
            StaticPathConfig(f"/battery_buddy_static/{VERSION}/icon.png", str(path.parent / "icon.png"), cache_headers=False)
        ])
        runtime["static_registered"] = True
    await panel_custom.async_register_panel(
        hass=hass,
        frontend_url_path=PANEL_PATH,
        webcomponent_name="battery-buddy-panel",
        module_url=STATIC_URL,
        sidebar_title="Battery Buddy",
        sidebar_icon="mdi:battery-charging",
        require_admin=False,
        embed_iframe=False,
    )
    runtime["active"] = True
    runtime["started"]=now()
    runtime["inventory"].dirty=True
    runtime["inventory"].ensure()
    bind_reports(hass)
    @callback
    def invalidate(_event):
        runtime["inventory"].dirty=True
        if runtime.get("registry_refresh"):
            return
        async def refresh_index(_now):
            runtime["registry_refresh"]=None
            async with runtime["lock"]:
                if not runtime["active"]:
                    return
                index=runtime["inventory"]
                index.ensure()
                if runtime.get("listener_generation")!=index.generation:
                    bind_reports(hass)
        runtime["registry_refresh"]=async_call_later(hass,2,refresh_index)
    @callback
    def new_entity(event):
        state=event.data.get("new_state")
        old=event.data.get("old_state")
        if (state is None or old is None or state.attributes.get("device_class")!=old.attributes.get("device_class")) and ((state and state.attributes.get("device_class")=="battery") or (old and old.attributes.get("device_class")=="battery")):
            invalidate(event)
    runtime["registry_stops"]=[hass.bus.async_listen(event,invalidate) for event in ("entity_registry_updated","device_registry_updated","area_registry_updated","floor_registry_updated")]
    runtime["registry_stops"].append(hass.bus.async_listen("state_changed",new_entity))
    async def shutdown(_event):
        async with runtime["lock"]:
            await flush_telemetry(runtime)
    runtime["registry_stops"].append(hass.bus.async_listen_once("homeassistant_stop",shutdown))

    schedule_reconciliation(hass)
    return True

async def async_unload_entry(hass, entry):
    """Remove sidebar access without deleting maintenance history."""
    runtime = hass.data[DOMAIN]
    runtime["active"] = False
    if runtime["stop_scan"]:
        runtime["stop_scan"]()
        runtime["stop_scan"] = None
    for stop in runtime["report_stops"]+runtime["registry_stops"]:
        stop()
    runtime["report_stops"]=[]
    runtime["registry_stops"]=[]
    if runtime["debounce"]:
        runtime["debounce"]()
        runtime["debounce"]=None
    runtime["queue"].clear()
    for pending in ("flush_stop","registry_refresh"):
        if runtime.get(pending):
            runtime[pending]()
            runtime[pending]=None
    async with runtime["lock"]:
        await flush_telemetry(runtime)
    frontend.async_remove_panel(hass, PANEL_PATH)
    return True

