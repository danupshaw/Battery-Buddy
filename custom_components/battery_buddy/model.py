"""Pure battery classification helpers; no Home Assistant dependencies."""
from math import isfinite

def percentage(value):
    try:
        result = float(value)
    except (ValueError, TypeError):
        return None
    return result if isfinite(result) and 0 <= result <= 100 else None

def classify(readings, low=25, critical=10):
    """Never hide a binary warning behind a numeric percentage."""
    numeric = [r for r in readings if r["kind"] == "level"]
    valid = [percentage(r["state"]) for r in numeric]
    valid = [v for v in valid if v is not None]
    invalid = any(r["state"] not in ("unknown", "unavailable") and percentage(r["state"]) is None for r in numeric)
    missing = any(r["state"] in ("unknown", "unavailable") for r in readings)
    warning = any(r["kind"] == "warning" and r["state"] == "on" for r in readings)
    level = min(valid) if valid else None
    if warning or (level is not None and level <= critical):
        status = "critical"
    elif level is not None and level <= low:
        status = "low"
    elif invalid:
        status = "invalid"
    elif missing:
        status = "unavailable"
    elif level is not None:
        status = "normal"
    else:
        status = "no warning" if any(r["kind"] == "warning" and r["state"] == "off" for r in readings) else "unknown"
    return {"level": level, "status": status, "invalid": invalid, "missing": missing, "warning": warning}

def category(name, classes, domains):
    name = name.lower()
    if "moisture" in classes or "leak" in name:
        return "Leak sensors"
    if "smoke" in classes or "carbon_monoxide" in classes or any(x in name for x in ("smoke", "carbon mono", "fire detector")):
        return "Smoke / CO"
    if "lock" in domains or "door lock" in name:
        return "Locks"
    if "alarm_control_panel" in domains or "security system" in name:
        return "Security"
    if classes.intersection({"motion", "occupancy", "presence"}) or "motion" in name:
        return "Motion"
    if classes.intersection({"door", "window", "opening"}):
        return "Contact sensors"
    if any(x in name for x in ("remote", "button", "dimmer", "switch", "dial")):
        return "Remotes / buttons"
    if any(x in name for x in ("tablet", "iphone", "macbook", "laptop", "squire")):
        return "Rechargeable electronics"
    if classes.intersection({"temperature", "humidity"}) or "climate sensor" in name:
        return "Climate"
    return "Other"

# Model-specific reference facts; unknown models remain unclassified.
# See BATTERY_TYPES.md for sources and caveats.
BATTERY_LIBRARY = {
    "SNZB-02P": ("CR2477", 1),
    "SNZB-02WD": ("CR2477", 1),
    "SNZB-01": ("CR2450", 1),
    "SNZB-01M": ("CR2477", 1),
    "WSDCGQ11LM": ("CR2032", 1),
    "MCCGQ11LM": ("CR1632", 1),
    "SJCGQ12LM": ("CR2032", 1),
    "SJCGQ13LM": ("CR2032", 1),
    "GZCGQ11LM": ("CR2450", 1),
    "DJT11LM": ("CR2032", 1),
    "929002398602": ("CR2032", 1),
    "SNZB-02D": ("CR2450", 1),
    "SNZB-03": ("CR2450", 1),
    "SNZB-04": ("CR2032", 1),
    "SNZB-01P": ("CR2477", 1),
    "SNZB-02LD": ("CR2477", 1),
    "SJCGQ11LM": ("CR2032", 1),
    "E1524/E1810": ("CR2032", 1),
    "E1524": ("CR2032", 1),
    "E1810": ("CR2032", 1),
    "E1812": ("CR2032", 1),
    "E1743": ("CR2032", 1),
    "324131092621": ("CR2450", 1),
    "RWL020": ("CR2450", 1),
    "IM6001-BTP01": ("CR2450", 1),
    "IM6001-MTP01": ("CR2", 1),
    "IM6001-WLP01": ("CR2", 1),
    "EBRSE4": ("CR2032", 1),
}
SAFETY = {"Leak sensors", "Smoke / CO", "Locks", "Security"}
