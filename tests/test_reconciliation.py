"""Validate actual reconciliation scheduler and targeted notification logic without HA."""
import ast
from pathlib import Path
from datetime import timedelta, datetime, timezone
from types import SimpleNamespace
from unittest import TestCase
from unittest.mock import Mock, AsyncMock

BASE=Path(__file__).resolve().parents[1]/"custom_components"/"battery_buddy"

def extract(path,name,namespace):
    tree=ast.parse(path.read_text())
    node=next(n for n in tree.body if isinstance(n,(ast.FunctionDef,ast.AsyncFunctionDef)) and n.name==name)
    exec(compile(ast.Module(body=[node],type_ignores=[]),str(path),"exec"),namespace)
    return namespace[name]

class ReconciliationTests(TestCase):
    def test_replaces_timer_and_respects_integer_hours(self):
        previous=Mock()
        tracker=Mock(side_effect=[Mock(),Mock(),Mock()])
        scan=AsyncMock()
        runtime={"stop_scan":previous,"active":True,"data":{"defaults":{"reconcile_hours":24}}}
        hass=SimpleNamespace(data={"battery_buddy":runtime})
        fn=extract(BASE/"__init__.py","schedule_reconciliation",{"DOMAIN":"battery_buddy","async_track_time_interval":tracker,"timedelta":timedelta,"scan_replacements":scan})
        fn(hass)
        previous.assert_called_once()
        self.assertEqual(tracker.call_args.args[2],timedelta(hours=24))
        first=runtime["stop_scan"]
        runtime["data"]["defaults"]["reconcile_hours"]=1
        fn(hass)
        first.assert_called_once()
        self.assertEqual(tracker.call_args.args[2],timedelta(hours=1))
        runtime["data"]["defaults"]["reconcile_hours"]=168
        fn(hass)
        self.assertEqual(tracker.call_args.args[2],timedelta(days=7))
        runtime["active"]=False
        fn(hass)
        self.assertIsNone(runtime["stop_scan"])
        self.assertEqual(tracker.call_count,3)

    def test_targeted_notification_does_not_clear_other_devices(self):
        notifications=SimpleNamespace(async_dismiss=Mock(),async_create=Mock())
        now=datetime(2026,12,9,tzinfo=timezone.utc)
        runtime={"data":{"defaults":{"notify_hours":72,"priority_hours":24,"digest_hours":0}},
                 "telemetry":{"alerts":{"other":{"at":now.isoformat(),"reason":"critical"}}},"dirty":False}
        hass=SimpleNamespace(bus=SimpleNamespace(async_fire=Mock()))
        parse=extract(BASE/"analytics.py","dt",{"datetime":datetime})
        fn=extract(BASE/"monitor.py","update_notifications",{"persistent_notification":notifications,"alert_reason":lambda *args:None,"dt":parse,"timedelta":timedelta})
        fn(hass,runtime,[{"id":"current"}],now,full=False)
        self.assertIn("other",runtime["telemetry"]["alerts"])
        notifications.async_dismiss.assert_not_called()
        fn(hass,runtime,[{"id":"current"}],now,full=True)
        self.assertNotIn("other",runtime["telemetry"]["alerts"])
        notifications.async_dismiss.assert_called_once()
