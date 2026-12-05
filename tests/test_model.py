"""Synthetic edge cases for the pure classification layer."""
import importlib.util
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location("model", Path(__file__).resolve().parents[1] / "custom_components/battery_buddy/model.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

def level(s):
    return {"kind": "level", "state": str(s)}

def warning(s):
    return {"kind": "warning", "state": s}

class BatteryTests(unittest.TestCase):
    def test_invalid_values(self):
        for s in ("180", "-1", "NaN", "inf", "nonsense"):
            self.assertIsNone(m.percentage(s))
            self.assertEqual(m.classify([level(s)])["status"], "invalid")
    def test_thresholds(self):
        for v, expected in [(0,"critical"),(10,"critical"),(10.1,"low"),(25,"low"),(25.1,"normal"),(100,"normal")]:
            self.assertEqual(m.classify([level(v)])["status"], expected)
        self.assertEqual(m.classify([level(35)],40,20)["status"],"low")
    def test_binary(self):
        self.assertEqual(m.classify([warning("off")])["status"],"no warning")
        self.assertEqual(m.classify([warning("on"),level(100)])["status"],"critical")
    def test_unavailable(self):
        self.assertEqual(m.classify([level("unavailable")])["status"],"unavailable")
        self.assertTrue(m.classify([warning("unknown"),level(80)])["missing"])
        self.assertTrue(m.classify([level(0),level(180)])["invalid"])
    def test_deduplicated_values(self):
        self.assertEqual(m.classify([level(80),level(20)])["level"],20)
    def test_categories(self):
        self.assertEqual(m.category("Water detector",{"moisture"},{"sensor"}),"Leak sensors")
        self.assertEqual(m.category("Door lock",set(),{"lock"}),"Locks")
        self.assertEqual(m.category("Temperature probe",{"temperature"},{"sensor"}),"Climate")
        self.assertEqual(m.category("Remote",set(),{"sensor"}),"Remotes / buttons")

if __name__ == "__main__":
    unittest.main()
