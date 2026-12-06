"""Battery Buddy local dashboard API."""
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from copy import deepcopy
import asyncio
from pathlib import Path
import voluptuous as vol
from homeassistant.components import frontend, panel_custom, websocket_api
from homeassistant.components.http import StaticPathConfig
from homeassistant.core import CoreState
from homeassistant.helpers import area_registry, device_registry, entity_registry, floor_registry
from homeassistant.helpers.storage import Store
from homeassistant.helpers.event import async_track_time_interval
from .model import classify, category, percentage, BATTERY_LIBRARY, SAFETY
from .replacement import eligible, observe

DOMAIN = "battery_buddy"
VERSION = "1.0.1"
PANEL_PATH = "battery-buddy"
STATIC_URL = f"/battery_buddy_static/{VERSION}/battery-buddy.js"
DEFAULTS = {"low": 25, "critical": 10, "stale_hours": 168}
UNAVAILABLE = {"unknown", "unavailable"}

def now():
    return datetime.now(timezone.utc)

def timestamp(state):
    return getattr(state, "last_reported", state.last_updated)

def discover(hass, data):
    er = entity_registry.async_get(hass)
    dr = device_registry.async_get(hass)
    ar = area_registry.async_get(hass)
    fr = floor_registry.async_get(hass)
    siblings = defaultdict(list)
    candidates = defaultdict(list)
    for state in hass.states.async_all():
        entry = er.async_get(state.entity_id)
        key = entry.device_id if entry and entry.device_id else state.entity_id
        siblings[key].append((state, entry))
        if state.attributes.get("device_class") == "battery" and state.domain in ("sensor", "binary_sensor"):
            candidates[key].append({"entity_id": state.entity_id, "state": state.state,
                                    "kind": "level" if state.domain == "sensor" else "warning"})
    # Include enabled registered battery entities whose state is absent (e.g. offline).
    for entry in er.entities.values():
        if entry.disabled_by or hass.states.get(entry.entity_id):
            continue
        if entry.domain not in ("sensor", "binary_sensor") or (entry.device_class or entry.original_device_class) != "battery":
            continue
        key = entry.device_id or entry.entity_id
        candidates[key].append({"entity_id": entry.entity_id, "state": "unavailable",
                                "kind": "level" if entry.domain == "sensor" else "warning"})
    rows = []
    for key, readings in candidates.items():
        device = dr.async_get(key)
        primary = next((r for r in readings if r["kind"] == "level"), readings[0])
        entry = er.async_get(primary["entity_id"])
        state = hass.states.get(primary["entity_id"])
        name = (device.name_by_user or device.name) if device else None
        name = name or (state.name if state else primary["entity_id"])
        area_id = (entry.area_id if entry else None) or (device.area_id if device else None)
        area = ar.async_get_area(area_id) if area_id else None
        floor = fr.async_get_floor(area.floor_id) if area and area.floor_id else None
        states = siblings[key]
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
        age = (now() - last).total_seconds() / 3600 if last else None
        stale_hours = cfg.get("stale_hours", data["defaults"]["stale_hours"])
        stale = stale_hours > 0 and age is not None and age >= stale_hours
        offline = not reports
        model = (device.model_id or device.model or "") if device else ""
        known = BATTERY_LIBRARY.get(model.upper(), ("", None))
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
            "battery_type": cfg.get("battery_type") or known[0], "quantity": cfg.get("quantity") or known[1],
            "battery_source": "manual" if cfg.get("battery_type") else ("verified model" if known[0] else "unknown"),
            "charging_capable": "battery_charging" in classes or any(s.domain in ("sensor", "binary_sensor") and ("charg" in s.entity_id.lower()) and ("battery" in s.entity_id.lower() or s.state in ("charging", "discharging", "not_charging")) for s, _ in states),
            "last_report": last.isoformat() if last else None, "report_age_hours": age,
            "stale": stale, "offline": offline, "stale_hours": stale_hours,
            "replacement": replacement, "replacement_history": history, "age_days": days,
            "replacement_events": [{"at": t, "estimated": t in evidence, **evidence.get(t, {})} for t in history],
            "average_life_days": sum(intervals)/len(intervals) if intervals else None,
            "completed_cycles": len(intervals), "settings": cfg, **health}
        row["auto_replacement_eligible"] = eligible(row)
        rows.append(row)
    return rows

async def scan_replacements(hass):
    """Observe HA state reports independently of the frontend, every five minutes."""
    runtime = hass.data[DOMAIN]
    if not runtime["active"] or hass.state is not CoreState.running:
        return
    async with runtime["lock"]:
        if not runtime["active"]:
            return
        data = runtime["data"]
        previous = runtime["observations"]
        observations = {}
        events = []
        observed = now()
        for row in discover(hass, data):
            key = row["id"]
            if not row["auto_replacement_eligible"]:
                continue
            reading = next(r for r in row["readings"] if r["kind"] == "level")
            state = hass.states.get(reading["entity_id"])
            level = percentage(state.state) if state else None
            sample = None
            if state and level is not None and not state.attributes.get("restored") and not (row["warning"] and level >= 90):
                sample = {"entity": state.entity_id, "level": level,
                          "report": timestamp(state), "observed": observed}
            latest = datetime.fromisoformat(row["replacement"]) if row["replacement"] else None
            next_observation, event = observe(previous.get(key), sample, latest)
            if next_observation is not None:
                observations[key] = next_observation
            if event:
                events.append((key, event))
        if events:
            updated = deepcopy(data)
            for key, event in events:
                at = event["at"]
                history = updated["replacements"].setdefault(key, [])
                if at not in history:
                    history.append(at)
                    updated["replacement_evidence"].setdefault(key, {})[at] = event
            await runtime["store"].async_save(updated)
            data.clear()
            data.update(updated)
        runtime["observations"] = observations


DEVICE_PATCH = vol.Schema({
    vol.Optional("hidden"): bool, vol.Optional("favorite"): bool, vol.Optional("priority"): bool,
    vol.Optional("category"): vol.All(str, vol.Length(max=80)), vol.Optional("zone"): vol.All(str, vol.Length(max=80)),
    vol.Optional("battery_type"): vol.All(str, vol.Length(max=80)), vol.Optional("quantity"): vol.Any(None, vol.All(int, vol.Range(min=1,max=100))),
    vol.Optional("low"): vol.Any(None, vol.All(int, vol.Range(min=0,max=100))),
    vol.Optional("critical"): vol.Any(None, vol.All(int, vol.Range(min=0,max=100))),
    vol.Optional("stale_hours"): vol.Any(None, vol.All(int, vol.Range(min=0,max=8760))),
})
DEFAULT_PATCH = vol.Schema({
    vol.Optional("low"): vol.All(int, vol.Range(min=0,max=100)),
    vol.Optional("critical"): vol.All(int, vol.Range(min=0,max=100)),
    vol.Optional("stale_hours"): vol.All(int, vol.Range(min=0,max=8760)),
})

async def async_setup(hass, config):
    store = Store(hass, 1, DOMAIN)
    saved = await store.async_load() or {}
    data = {"defaults": {**DEFAULTS, **saved.get("defaults", {})},
            "devices": saved.get("devices", {}), "replacements": saved.get("replacements", {}),
            "replacement_evidence": saved.get("replacement_evidence", {})}
    lock = asyncio.Lock()
    hass.data[DOMAIN] = {"store": store, "data": data, "lock": lock, "observations": {}, "active": False, "static_registered": False, "stop_scan": None}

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
        if allowed(connection, msg):
            async with lock:
                connection.send_result(msg["id"], {"version": VERSION, "devices": discover(hass, data), "defaults": data["defaults"]})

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
            await store.async_save(updated)
            data.clear()
            data.update(updated)
            if key and (set(msg["patch"]) & {"category", "battery_type", "quantity"} or "dismiss_estimate" in msg):
                hass.data[DOMAIN]["observations"].pop(key, None)
            connection.send_result(msg["id"], {"version": VERSION, "devices": discover(hass, data), "defaults": data["defaults"]})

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
            connection.send_result(msg["id"], {"version": VERSION, "devices": discover(hass, data), "defaults": data["defaults"]})

    websocket_api.async_register_command(hass, snapshot)
    websocket_api.async_register_command(hass, save)
    websocket_api.async_register_command(hass, selection)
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
        require_admin=True,
        embed_iframe=False,
    )
    runtime["active"] = True
    runtime["observations"] = {}

    async def scan(_time):
        await scan_replacements(hass)

    runtime["stop_scan"] = async_track_time_interval(hass, scan, timedelta(minutes=5), cancel_on_shutdown=True)
    return True

async def async_unload_entry(hass, entry):
    """Remove sidebar access without deleting maintenance history."""
    runtime = hass.data[DOMAIN]
    runtime["active"] = False
    if runtime["stop_scan"]:
        runtime["stop_scan"]()
        runtime["stop_scan"] = None
    async with runtime["lock"]:
        runtime["observations"].clear()
    frontend.async_remove_panel(hass, PANEL_PATH)
    return True

