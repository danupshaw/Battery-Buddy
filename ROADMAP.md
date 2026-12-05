# Battery Buddy roadmap

## 0.1.0 — Test preview
- Automatic discovery from HA battery classes, registry metadata and device grouping.
- Main-view grouping selector: device type, room, floor/zone, battery type, integration, flat list.
- Persistent device exclusions, favorites, per-device priority and thresholds.
- Maintenance filter and tab; physical battery type catalog, manual replacement logging and completed-cycle averages.
- Invalid readings, missing battery values, stale HA reports and unavailable devices flagged.
- Responsive dashboard; read-only device inspection and admin-only local configuration API.

## 1.0.0 — Validated production baseline
- Complete TESTING.md on the target installation; correct edge cases and model classification.
- Expand verified battery-type library for installed device models and optionally integrate Battery Notes.
- Test startup/restart behavior, reporting cadence by device type, and safe storage migration.
- Finalize installation and upgrade instructions.

## Later enhancements
- Device-specific heartbeat/availability evidence and integration-specific stale thresholds.
- Historical battery discharge trends and conservative remaining-life estimates where sufficient data exist.
- Optional actionable low battery / unresponsive device notifications that remain independent of dashboard visibility.
- HACS/Marketplace packaging and read-only viewer permission model.

Explicitly out of scope: replacement shopping list, spare battery inventory, automatic changes to physical devices, modifying existing dashboards without approval.
