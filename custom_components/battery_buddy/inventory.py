"""Cached discovery index, rebuilt on registry changes and periodically."""
from collections import defaultdict
from time import monotonic
from homeassistant.helpers import entity_registry

class Inventory:
    def __init__(self,hass):
        self.hass=hass
        self.groups={}
        self.batteries={}
        self.keys={}
        self.notes={}
        self.dirty=True
        self.built=0
        self.rebuilds=0
        self.hits=0
        self.last_ms=0
        self.generation=0

    def ensure(self):
        if not self.dirty and monotonic()-self.built<1800:
            self.hits+=1
            return
        start=monotonic()
        hass=self.hass
        er=entity_registry.async_get(hass)
        groups=defaultdict(set)
        batteries=defaultdict(set)
        notes=defaultdict(set)
        keys={}
        for entry in er.entities.values():
            if entry.disabled_by:
                continue
            key=entry.device_id or entry.entity_id
            keys[entry.entity_id]=key
            groups[key].add(entry.entity_id)
            if entry.platform=="battery_notes":
                notes[key].add(entry.entity_id)
            elif entry.domain in ("sensor","binary_sensor") and (entry.device_class or entry.original_device_class)=="battery":
                batteries[key].add(entry.entity_id)
        for state in hass.states.async_all():
            entry=er.async_get(state.entity_id)
            if entry and entry.disabled_by:
                continue
            key=keys.get(state.entity_id,state.entity_id)
            keys[state.entity_id]=key
            groups[key].add(state.entity_id)
            if state.domain in ("sensor","binary_sensor") and state.attributes.get("device_class")=="battery" and not (entry and entry.platform=="battery_notes"):
                batteries[key].add(state.entity_id)
        # Battery Notes may associate an entity with a different registry device.
        # Map only its documented source_entity_id or device_id, never by name.
        for ids in [set(x) for x in notes.values()]:
            for eid in ids:
                state=hass.states.get(eid)
                if not state:
                    continue
                source=state.attributes.get("source_entity_id")
                target=keys.get(source) or state.attributes.get("device_id")
                if target in batteries:
                    notes[target].add(eid)
                    groups[target].add(eid)
        self.groups={k:groups[k] for k in batteries}
        self.batteries=dict(batteries)
        self.keys={eid:k for k,ids in self.groups.items() for eid in ids}
        self.notes={k:notes[k] for k in batteries}
        # Battery+ is a duplicate of the original source; use metadata only.
        self.built=monotonic()
        self.dirty=False
        self.rebuilds+=1
        self.generation+=1
        self.last_ms=round((monotonic()-start)*1000,2)

    def report_ids(self):
        return set().union(*self.batteries.values()) if self.batteries else set()

    def states(self,key):
        er=entity_registry.async_get(self.hass)
        return [(state,er.async_get(eid)) for eid in sorted(self.groups.get(key,())) if (state:=self.hass.states.get(eid)) is not None]

    def readings(self,key):
        result=[]
        for eid in sorted(self.batteries.get(key,())):
            state=self.hass.states.get(eid)
            result.append({"entity_id":eid,"state":state.state if state else "unavailable","kind":"level" if eid.startswith("sensor.") else "warning"})
        return result

    def note_states(self,key):
        return [s for eid in self.notes.get(key,()) if (s:=self.hass.states.get(eid)) is not None]
