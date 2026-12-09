"""Event-driven monitoring, persistent telemetry and opt-in notifications."""
from copy import deepcopy
from datetime import datetime, timedelta, timezone
from time import monotonic
import json
import logging
_LOGGER=logging.getLogger(__name__)
from homeassistant.components import persistent_notification
from homeassistant.core import CoreState, callback
from homeassistant.helpers.event import async_track_state_change_event, async_track_state_report_event, async_call_later
from .model import percentage
from .replacement import observe
from .analytics import dt, encode_observation, record, compact, alert_reason

DOMAIN="battery_buddy"

def diagnostics(runtime):
    index=runtime["inventory"]
    telemetry=runtime["telemetry"]
    return {**runtime["metrics"], "devices":len(index.batteries), "cache_hits":index.hits,
        "index_rebuilds":index.rebuilds,"index_ms":index.last_ms,
        "history_points":sum(len(x) for x in telemetry["history"].values()),
        "storage_bytes":runtime.get("storage_bytes",0), "monitoring":"event-driven + reconciliation",
        "reconcile_hours":runtime["data"]["defaults"]["reconcile_hours"]}

async def flush_telemetry(runtime):
    if not runtime["dirty"]:
        return
    telemetry=runtime["telemetry"]
    telemetry["observations"]={k:encode_observation(v) for k,v in runtime["observations"].items()}
    await runtime["telemetry_store"].async_save(telemetry)
    runtime["storage_bytes"]=len(json.dumps(telemetry,separators=(",",":")).encode())
    runtime["dirty"]=False

def update_notifications(hass,runtime,rows,observed,full=True):
    config=runtime["data"]["defaults"]
    sent=runtime["telemetry"]["alerts"]
    active=set()
    for row in rows:
        key=row["id"]
        nid="battery_buddy_"+key
        reason=alert_reason(row,config,observed)
        old=sent.get(key)
        if not reason:
            if old:
                persistent_notification.async_dismiss(hass,nid)
                sent.pop(key,None)
                runtime["dirty"]=True
            continue
        active.add(key)
        hours=config["priority_hours"] if row["priority"] else config["notify_hours"]
        previous=dt(old.get("at")) if old else None
        if not old or old.get("reason")!=reason or previous is None or observed-previous>=timedelta(hours=hours):
            level=("-" if row["level"] is None else str(round(row["level"],1))+"%")
            persistent_notification.async_create(hass,f"{row['name']}: {reason} ({level}). Inspect Battery Buddy for details.",title="Battery Buddy",notification_id=nid)
            hass.bus.async_fire("battery_buddy_alert",{"device_id":key,"entity_id":row["entity_id"],"reason":reason,"level":row["level"],"priority":row["priority"]})
            sent[key]={"reason":reason,"at":observed.isoformat()}
            runtime["dirty"]=True
    if not full:
        return
    for key in set(sent)-active:
        persistent_notification.async_dismiss(hass,"battery_buddy_"+key)
        sent.pop(key,None)
        runtime["dirty"]=True
    interval=config["digest_hours"]
    last=dt(runtime["telemetry"].get("last_digest"))
    if interval and (last is None or observed-last>=timedelta(hours=interval)):
        attention=[r for r in rows if r["monitored"] and (r["status"] in ("critical","low") or r["stale"] or r["offline"] or r["invalid"])]
        persistent_notification.async_create(hass,f"{len(attention)} monitored devices need attention; {len(active)} have enabled, unsnoozed warnings. Open Battery Buddy to review.",title="Battery Buddy maintenance summary",notification_id="battery_buddy_summary")
        runtime["telemetry"]["last_digest"]=observed.isoformat()
        runtime["dirty"]=True
    elif not interval and last:
        persistent_notification.async_dismiss(hass,"battery_buddy_summary")
        runtime["telemetry"]["last_digest"]=None
        runtime["dirty"]=True

def schedule_flush(hass,runtime):
    """Coalesce event-driven storage writes independently of the full scan."""
    if runtime.get("flush_stop") or not runtime["dirty"]:
        return
    async def save(_now):
        runtime["flush_stop"]=None
        async with runtime["lock"]:
            if runtime["active"]:
                await flush_telemetry(runtime)
    runtime["flush_stop"]=async_call_later(hass,60,save)

async def scan_replacements(hass,only=None):
    try:
        await _scan_replacements(hass,only)
    except Exception:
        metrics=hass.data[DOMAIN]["metrics"]
        metrics["monitor_errors"]=metrics.get("monitor_errors",0)+1
        _LOGGER.exception("Battery Buddy monitor pass failed")

async def _scan_replacements(hass,only=None):
    runtime=hass.data[DOMAIN]
    if not runtime["active"] or hass.state is not CoreState.running:
        return
    async with runtime["lock"]:
        if not runtime["active"]:
            return
        start=monotonic()
        data=runtime["data"]
        inventory=runtime["inventory"]
        inventory.ensure()
        if runtime.get("listener_generation")!=inventory.generation:
            bind_reports(hass)
        rows=runtime["discover"](hass,data,only)
        observed=datetime.now(timezone.utc)
        observations=runtime["observations"]
        events=[]
        for row in rows:
            key=row["id"]
            if not row["monitored"]:
                if observations.pop(key,None) is not None:
                    runtime["dirty"]=True
                continue
            numeric=[r for r in row["readings"] if r["kind"]=="level"]
            state=hass.states.get(numeric[0]["entity_id"]) if len(numeric)==1 else None
            level=percentage(state.state) if state else None
            report=getattr(state,"last_reported",state.last_updated) if state else None
            fresh=state and report>=runtime["started"]+timedelta(seconds=60) and not state.attributes.get("restored")
            if fresh and level is not None:
                cadence=runtime["telemetry"]["cadence"].setdefault(key,{})
                last=dt(cadence.get("at"))
                if last is None or report>last:
                    if last and (report-last).total_seconds()>=60:
                        gap=(report-last).total_seconds()/3600
                        if gap<=720:
                            cadence["mean"]=gap if "mean" not in cadence else cadence["mean"]*.8+gap*.2
                            cadence["samples"]=min(1000,cadence.get("samples",0)+1)
                    cadence["at"]=report.isoformat()
                    runtime["dirty"]=True
                series=runtime["telemetry"]["history"].setdefault(key,[])
                if record(series,report,level):
                    runtime["dirty"]=True
            if not row["auto_replacement_eligible"]:
                if observations.pop(key,None) is not None:
                    runtime["dirty"]=True
                continue
            if state and not fresh:
                continue
            sample=None
            if fresh and level is not None and not (row["warning"] and level>=90):
                sample={"entity":state.entity_id,"level":level,"report":report,"observed":observed}
            latest=dt(row["replacement"])
            previous=observations.get(key)
            # A pre-restart pending candidate must get a fresh post-boot
            # baseline; preserve valid low baselines, not pending confirmations.
            if previous and previous["report"]<runtime["started"] and previous.get("pending"):
                previous={k:v for k,v in previous.items() if k!="pending"}
            following,event=observe(previous,sample,latest)
            if following!=observations.get(key):
                runtime["dirty"]=True
            if following is None:
                observations.pop(key,None)
            else:
                observations[key]=following
            if event:
                events.append((key,event))
        if events:
            updated=deepcopy(data)
            for key,event in events:
                at=event["at"]
                history=updated["replacements"].setdefault(key,[])
                if at not in history:
                    history.append(at)
                    history.sort()
                    updated["replacement_evidence"].setdefault(key,{})[at]=event
            await runtime["store"].async_save(updated)
            data.clear()
            data.update(updated)
            await flush_telemetry(runtime)
        if only is None:
            for key in set(observations)-set(inventory.batteries):
                observations.pop(key,None)
                runtime["dirty"]=True
            if runtime.get("compacted_day")!=observed.date():
                for key,series in runtime["telemetry"]["history"].items():
                    runtime["telemetry"]["history"][key]=compact(series,observed)
                runtime["compacted_day"]=observed.date()
                runtime["dirty"]=True
            update_notifications(hass,runtime,rows,observed)
            await flush_telemetry(runtime)
            runtime["metrics"]["last_reconciliation"]=observed.isoformat()
        else:
            update_notifications(hass,runtime,rows,observed,full=False)
            schedule_flush(hass,runtime)
        runtime["metrics"]["scans"]+=1
        runtime["metrics"]["last_monitor_ms"]=round((monotonic()-start)*1000,2)

def bind_reports(hass):
    runtime=hass.data[DOMAIN]
    inventory=runtime["inventory"]
    for stop in runtime["report_stops"]:
        stop()
    runtime["report_stops"]=[]
    ids=inventory.report_ids()
    @callback
    def report(event):
        key=inventory.keys.get(event.data["entity_id"])
        if key and runtime["active"]:
            runtime["queue"].add(key)
            if runtime["debounce"] is None:
                async def process(_now):
                    runtime["debounce"]=None
                    keys=set(runtime["queue"])
                    runtime["queue"].clear()
                    if keys:
                        await scan_replacements(hass,keys)
                runtime["debounce"]=async_call_later(hass,1,process)
    if ids:
        runtime["report_stops"]=[async_track_state_change_event(hass,ids,report),async_track_state_report_event(hass,ids,report)]
    runtime["listener_generation"]=inventory.generation
