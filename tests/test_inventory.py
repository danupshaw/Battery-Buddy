"""Test cached discovery using a small synthetic HA registry."""
import importlib.util
from pathlib import Path
from types import SimpleNamespace, ModuleType
from unittest.mock import patch
import unittest

def entry(eid,device,platform="mqtt",kind=None,disabled=False):
    return SimpleNamespace(entity_id=eid,device_id=device,platform=platform,domain=eid.split(".")[0],device_class=kind,original_device_class=kind,disabled_by=disabled)
def state(eid,kind=None,**attrs):
    return SimpleNamespace(entity_id=eid,domain=eid.split(".")[0],attributes={"device_class":kind,**attrs},state="80")

class InventoryTests(unittest.TestCase):
    def test_cache_and_notes(self):
        entries={x.entity_id:x for x in [entry("sensor.battery","d",kind="battery"),entry("sensor.temp","d"),entry("sensor.disabled","d",kind="battery",disabled=True),entry("sensor.battery_plus","notes","battery_notes","battery")]}
        registry=SimpleNamespace(entities=entries,async_get=entries.get)
        states={x.entity_id:x for x in [state("sensor.battery","battery"),state("sensor.temp","temperature"),state("sensor.disabled","battery"),state("sensor.battery_plus","battery",source_entity_id="sensor.battery",battery_type="CR2450",battery_quantity=1)]}
        h=SimpleNamespace(states=SimpleNamespace(async_all=lambda:list(states.values()),get=states.get))
        ha=ModuleType("homeassistant");helpers=ModuleType("homeassistant.helpers");helpers.entity_registry=SimpleNamespace(async_get=lambda _:registry)
        with patch.dict("sys.modules",{"homeassistant":ha,"homeassistant.helpers":helpers}):
            spec=importlib.util.spec_from_file_location("inventory",Path(__file__).resolve().parents[1]/"custom_components/battery_buddy/inventory.py")
            m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
            inv=m.Inventory(h);inv.ensure();inv.ensure()
            self.assertEqual(inv.rebuilds,1)
            self.assertEqual(inv.hits,1)
            self.assertEqual(inv.report_ids(),{"sensor.battery"})
            self.assertEqual(len(inv.readings("d")),1)
            self.assertEqual(len(inv.note_states("d")),1)
            states["sensor.new"]=state("sensor.new","battery")
            inv.dirty=True;inv.ensure()
            self.assertIn("sensor.new",inv.report_ids())
            self.assertEqual(inv.rebuilds,2)

if __name__=="__main__": unittest.main()
