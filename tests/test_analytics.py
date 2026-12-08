"""Pure telemetry and notification regression tests."""
import importlib.util
from pathlib import Path
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
import unittest

spec=importlib.util.spec_from_file_location("analytics",Path(__file__).resolve().parents[1]/"custom_components/battery_buddy/analytics.py")
m=importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
T=datetime(2026,1,1,tzinfo=timezone.utc)

class AnalyticsTests(unittest.TestCase):
    def test_observation_round_trip(self):
        value={"entity":"sensor.test","level":95,"report":T,"pending":{"at":T,"before":5,"after":95}}
        self.assertEqual(m.decode_observation(m.encode_observation(value)),value)
        self.assertIsNone(m.decode_observation({"report":"invalid","level":100}))
    def test_record_invalid_and_duplicate(self):
        series=[]
        self.assertTrue(m.record(series,T,80))
        self.assertFalse(m.record(series,T+timedelta(minutes=5),80))
        self.assertFalse(m.record(series,T+timedelta(minutes=6),180))
        self.assertTrue(m.record(series,T+timedelta(days=1),80))
        self.assertEqual(len(series),2)
    def test_daily_cap_and_extrema(self):
        series=[]
        for i in range(50): m.record(series,T+timedelta(minutes=i),100-i)
        self.assertLessEqual(len(series),24)
        self.assertEqual(min(x["min"] for x in series),51)
        self.assertEqual(series[-1]["last"],51)
    def test_compaction(self):
        series=[]
        for i in range(800): m.record(series,T+timedelta(days=i),80-i%20)
        result=m.compact(series,T+timedelta(days=800))
        self.assertLess(len(result),250)
        self.assertEqual(sum(x["count"] for x in result),800)
        self.assertEqual(result[-1]["last"],61)
        self.assertEqual(min(x["min"] for x in result),61)
        self.assertEqual(m.compact(result,T+timedelta(days=800)),result)
    def test_forecast(self):
        series=[]
        for i in range(21): m.record(series,T+timedelta(days=i),90-i)
        self.assertEqual(m.estimate(series,70,10)["days_to_critical"],60)
        self.assertIsNone(m.estimate(series[:4],87,10))
        m.record(series,T+timedelta(days=21),100)
        self.assertIsNone(m.estimate(series,100,10))
    def test_fast_drain(self):
        series=[]
        for i in range(21): m.record(series,T+timedelta(days=i),100-i*.3 if i<12 else 96.4-(i-12)*3)
        self.assertTrue(m.estimate(series,72.4,10)["fast_drain"])
    def test_snooze_and_hidden(self):
        row={"status":"low","level":18,"monitored":True,"hidden":True,"settings":{}}
        config={"notify_low":True,"notify_stale":True}
        self.assertEqual(m.alert_reason(row,config,T),"low")
        row["settings"]={"snooze_level":10}
        self.assertIsNone(m.alert_reason(row,config,T))
        row["stale"]=True
        self.assertEqual(m.alert_reason(row,config,T),"unresponsive")
        row["level"]=10
        self.assertEqual(m.alert_reason(row,config,T),"low")
        row["monitored"]=False
        self.assertIsNone(m.alert_reason(row,config,T))
    def test_time_snooze(self):
        config={"snooze_until":(T+timedelta(hours=1)).isoformat()}
        self.assertTrue(m.snoozed(config,2,T))
        self.assertFalse(m.snoozed(config,2,T+timedelta(hours=2)))
    def test_notes_metadata(self):
        state=SimpleNamespace(attributes={"battery_type":"CR2450","battery_quantity":1})
        self.assertEqual(m.metadata_from_notes([state]),("CR2450",1))
        conflicting=SimpleNamespace(attributes={"battery_type":"AA","battery_quantity":2})
        self.assertEqual(m.metadata_from_notes([state,conflicting]),("",None))
        self.assertEqual(m.metadata_from_notes([]),("",None))

if __name__=="__main__": unittest.main()
