"""Conservative battery replacement estimates from fresh HA reports."""
from datetime import datetime, timedelta
import re

LOW = 25
HIGH = 90
MIN_RISE = 50
CONFIRM_DELAY = timedelta(minutes=1)
CONFIRM_WINDOW = timedelta(days=14)
BASELINE_WINDOW = timedelta(days=30)
COOLDOWN = timedelta(days=1)
CELL = re.compile(r"(?:CR\d+[A-Z]?|BR\d+|ER\d+|LR\d+|SR\d+[A-Z]?|AG\d+|AA|AAA|AAAA|C|D|9V|6LR61|A23|A27|23A|27A)")


def eligible(row):
    """Unknown chemistry and explicitly rechargeable devices are excluded."""
    cell = str(row.get("battery_type") or "").upper().strip().replace(" ", "")
    return (
        row.get("monitored", True)
        and row.get("category") != "Rechargeable electronics"
        and not row.get("charging_capable", False)
        and bool(CELL.fullmatch(cell))
        and len([r for r in row.get("readings", []) if r["kind"] == "level"]) == 1
    )


def observe(previous, sample, latest=None):
    """Return (next observation, optional event); only distinct reports count.

    sample: entity, level, report (aware datetime), observed (aware datetime).
    None means absent/invalid sample and clears the baseline. No historical
    inference on first sample after setup/restart. Events are estimates.
    """
    if sample is None:
        return None, None
    report, observed = sample["report"], sample["observed"]
    level = sample["level"]
    if not 0 <= level <= 100 or report > observed:
        return None, None
    baseline = {"entity": sample["entity"], "level": level, "report": report}
    if not previous or previous["entity"] != sample["entity"]:
        return baseline, None
    if report < previous["report"]:
        return baseline, None
    pending = previous.get("pending")
    if pending and observed - pending["at"] > CONFIRM_WINDOW:
        pending = None
        previous = {k: v for k, v in previous.items() if k != "pending"}
    if report == previous["report"]:
        return previous, None
    if pending:
        if level >= HIGH and report - pending["at"] <= CONFIRM_WINDOW:
            if report - pending["at"] < CONFIRM_DELAY:
                return {**baseline, "pending": pending}, None
            if latest is None or pending["at"] - latest >= COOLDOWN:
                return baseline, {"at": pending["at"].isoformat(),
                                  "before": pending["before"], "after": pending["after"],
                                  "confirmed_at": report.isoformat(), "entity_id": sample["entity"]}
            return baseline, None
        # A lower or late report cancels the candidate.
        return baseline, None
    if (previous["level"] <= LOW and level >= HIGH
            and level - previous["level"] >= MIN_RISE
            and report - previous["report"] <= BASELINE_WINDOW
            and observed - report <= CONFIRM_WINDOW
            and (latest is None or report - latest >= COOLDOWN)):
        baseline["pending"] = {"at": report, "before": previous["level"], "after": level}
    return baseline, None
