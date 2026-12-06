"""Regression tests for automatic replacement detection."""
import importlib.util
from pathlib import Path
from datetime import datetime, timedelta, timezone
import unittest

spec = importlib.util.spec_from_file_location("replacement", Path(__file__).resolve().parents[1] / "custom_components/battery_buddy/replacement.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
T = datetime(2026, 1, 1, tzinfo=timezone.utc)

def sample(level, minutes=0, entity="sensor.test", observed=None):
    report = T + timedelta(minutes=minutes)
    return {"entity": entity, "level": level, "report": report, "observed": observed or report}

class ReplacementTests(unittest.TestCase):
    def test_confirmed_jump(self):
        prev, event = m.observe(None, sample(8))
        self.assertIsNone(event)
        prev, event = m.observe(prev, sample(100, 5))
        self.assertIsNone(event)
        self.assertIn("pending", prev)
        prev, event = m.observe(prev, sample(100, 10))
        self.assertEqual((event["before"], event["after"]), (8, 100))
        self.assertEqual(event["at"], sample(100, 5)["report"].isoformat())
        prev, event = m.observe(prev, sample(100, 15))
        self.assertIsNone(event)

    def test_same_report_not_confirmation(self):
        prev, _ = m.observe(None, sample(0))
        high = sample(100, 5)
        prev, _ = m.observe(prev, high)
        prev, event = m.observe(prev, {**high, "observed": T + timedelta(hours=1)})
        self.assertIsNone(event)
        self.assertIn("pending", prev)

    def test_ordinary_fluctuation(self):
        prev, _ = m.observe(None, sample(65))
        prev, event = m.observe(prev, sample(100, 5))
        self.assertNotIn("pending", prev)
        self.assertIsNone(event)

    def test_invalid_missing_and_startup(self):
        for invalid in (None, sample(180, 5), sample(-1, 5)):
            prev, _ = m.observe(None, sample(0))
            prev, event = m.observe(prev, invalid)
            self.assertIsNone(prev)
            prev, event = m.observe(prev, sample(100, 10))
            self.assertNotIn("pending", prev)
            self.assertIsNone(event)

    def test_high_then_drop(self):
        prev, _ = m.observe(None, sample(15))
        prev, _ = m.observe(prev, sample(95, 5))
        prev, event = m.observe(prev, sample(60, 10))
        self.assertNotIn("pending", prev)
        self.assertIsNone(event)

    def test_expired_confirmation_and_baseline(self):
        prev, _ = m.observe(None, sample(15))
        prev, _ = m.observe(prev, sample(95, 5))
        prev, event = m.observe(prev, sample(100, 15*1440))
        self.assertIsNone(event)
        self.assertNotIn("pending", prev)
        prev, _ = m.observe(None, sample(0))
        prev, event = m.observe(prev, sample(100, 31*1440))
        self.assertNotIn("pending", prev)

    def test_cooldown_and_entity_change(self):
        prev, _ = m.observe(None, sample(0))
        prev, event = m.observe(prev, sample(100, 5), latest=T)
        self.assertNotIn("pending", prev)
        prev, _ = m.observe(None, sample(0))
        prev, event = m.observe(prev, sample(100, 5, "sensor.other"))
        self.assertNotIn("pending", prev)

    def test_confirmation_minimum_interval(self):
        prev, _ = m.observe(None, sample(0))
        prev, _ = m.observe(prev, sample(100, 5))
        prev, event = m.observe(prev, sample(95, 5.5))
        self.assertIsNone(event)
        prev, event = m.observe(prev, sample(92, 6))
        self.assertIsNotNone(event)

    def test_eligibility(self):
        row = {"battery_type": "CR2450", "category": "Climate", "readings": [{"kind": "level"}]}
        self.assertTrue(m.eligible(row))
        for patch in ({"monitored": False}, {"category": "Rechargeable electronics"}, {"charging_capable": True}, {"battery_type": ""}, {"battery_type": "Li-ion"}, {"readings": [{"kind":"warning"}]}, {"readings": [{"kind":"level"},{"kind":"level"}]}):
            self.assertFalse(m.eligible({**row, **patch}))
        self.assertTrue(m.eligible({**row, "hidden": True}))

if __name__ == "__main__":
    unittest.main()
