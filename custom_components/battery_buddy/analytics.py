"""Pure analytics, persistence and alert helpers."""
from datetime import datetime, timezone, timedelta
from math import isfinite

def dt(value):
    try:
        result = datetime.fromisoformat(value)
        return result if result.tzinfo else None
    except (TypeError, ValueError):
        return None

def encode_observation(value):
    result = dict(value)
    result["report"] = value["report"].isoformat()
    if "pending" in value:
        result["pending"] = {**value["pending"], "at": value["pending"]["at"].isoformat()}
    return result

def decode_observation(value):
    try:
        result = dict(value)
        result["report"] = dt(value["report"])
        if result["report"] is None or not 0 <= value["level"] <= 100:
            return None
        if "pending" in value:
            result["pending"] = {**value["pending"], "at": dt(value["pending"]["at"])}
            if result["pending"]["at"] is None:
                result.pop("pending")
        return result
    except (KeyError, TypeError, ValueError):
        return None

def bucket_at(when, today):
    age = (today.date() - when.date()).days
    if age < 7:
        return when.isoformat(), "sample"
    if age < 90:
        return when.replace(hour=0,minute=0,second=0,microsecond=0).isoformat(), "day"
    if age < 365:
        return (when-timedelta(days=when.weekday())).replace(hour=0,minute=0,second=0,microsecond=0).isoformat(), "week"
    return when.replace(day=1,hour=0,minute=0,second=0,microsecond=0).isoformat(), "month"

def record(series, when, level):
    """Keep changes plus one daily anchor; at most 24 points per UTC day."""
    if not isinstance(level,(float,int)) or not isfinite(level) or not 0<=level<=100:
        return False
    stamp=when.isoformat()
    if series:
        last=series[-1]
        prev=dt(last["last_at"])
        if prev and when<=prev:
            return False
        if prev and prev.date()==when.date() and last["last"]==level:
            return False
        today=[x for x in series[-24:] if x["last_at"][:10]==stamp[:10]]
        if len(today)>=24:
            last["min"]=min(last["min"],level)
            last["max"]=max(last["max"],level)
            last["last"]=level
            last["last_at"]=stamp
            last["count"]+=1
            return True
    series.append({"at":stamp,"last_at":stamp,"last":level,"min":level,"max":level,"count":1,"resolution":"sample"})
    return True

def compact(series, today):
    buckets={}
    for point in series:
        when=dt(point["last_at"])
        if when is None:
            continue
        key,resolution=bucket_at(when,today)
        # Never refine an already aggregated bucket.
        if {"sample":0,"day":1,"week":2,"month":3}.get(point.get("resolution"),0)>{"sample":0,"day":1,"week":2,"month":3}[resolution]:
            key,resolution=point["at"],point["resolution"]
        if key not in buckets:
            buckets[key]={**point,"at":key,"resolution":resolution}
        else:
            p=buckets[key]
            p["min"]=min(p["min"],point["min"]);p["max"]=max(p["max"],point["max"]);p["count"]+=point["count"]
            if point["last_at"]>=p["last_at"]:
                p["last_at"],p["last"]=point["last_at"],point["last"]
    return sorted(buckets.values(),key=lambda p:p["last_at"])

def estimate(series, current, critical, replacement=None):
    """Conservative trend, with insufficient-data and recharge safeguards."""
    if current is None:
        return None
    boundary=dt(replacement)
    points=[(dt(x["last_at"]),x["last"]) for x in series]
    points=[(t,v) for t,v in points if t and (boundary is None or t>=boundary)]
    points=points[-90:]
    if not points:
        return None
    # Split at a large rise even if no replacement was confirmed.
    for i in range(len(points)-1,0,-1):
        if points[i][1]-points[i-1][1]>=20:
            points=points[i:];break
    days={}
    for t,v in points:
        days[t.date()]=(t,v)
    points=list(days.values())
    if len(points)<5:
        return None
    span=(points[-1][0]-points[0][0]).total_seconds()/86400
    drop=points[0][1]-points[-1][1]
    if span<14 or drop<10:
        return None
    rate=drop/span
    if rate<=0 or rate>30:
        return None
    recent=[p for p in points if (points[-1][0]-p[0]).days<=10]
    fast=False
    if len(recent)>=3:
        recent_days=(recent[-1][0]-recent[0][0]).total_seconds()/86400
        earlier_days=(recent[0][0]-points[0][0]).total_seconds()/86400
        if recent_days>=3 and earlier_days>=7:
            previous_rate=(points[0][1]-recent[0][1])/earlier_days
            recent_rate=(recent[0][1]-recent[-1][1])/recent_days
            fast=recent_rate>=max(0.5,previous_rate*2.5) and recent[0][1]-recent[-1][1]>=10
    return {"days_to_critical":round(max(0,min(3650,(current-critical)/rate))),"rate":round(rate,3),"observed_days":round(span),"fast_drain":fast}

def snoozed(config, level, now):
    until=dt(config.get("snooze_until"))
    target=config.get("snooze_level")
    # Time and level are alternative modes in UI.
    return bool(until and until>now) or (isinstance(target,(int,float)) and (level is None or level>target))

def alert_reason(row, settings, now):
    if not row.get("monitored",True):
        return None
    muted=snoozed(row.get("settings",{}),row.get("level"),now)
    if not muted and settings.get("notify_critical") and row["status"]=="critical":
        return "critical"
    if not muted and settings.get("notify_low") and row["status"]=="low":
        return "low"
    if settings.get("notify_stale") and (row.get("stale") or row.get("offline")):
        return "unresponsive"
    return None

def metadata_from_notes(states):
    """Only consume documented typed metadata; no dependency or writes."""
    pairs=set()
    for state in states:
        kind=state.attributes.get("battery_type")
        qty=state.attributes.get("battery_quantity")
        if isinstance(kind,str) and 0<len(kind.strip())<=80 and kind.upper()!="MANUAL":
            pairs.add((kind.strip(),qty if type(qty) is int and 1<=qty<=100 else None))
    return next(iter(pairs)) if len(pairs)==1 else ("",None)
