# Battery Buddy roadmap

## 0.1.0 — Test preview
- Automatic discovery from HA battery classes, registry metadata and device grouping.
- Main-view grouping selector: device type, room, floor/zone, battery type, integration, flat list.
- Persistent device exclusions, favorites, per-device priority and thresholds.
- Maintenance filter and tab; physical battery type catalog, manual replacement logging and completed-cycle averages.
- Invalid readings, missing battery values, stale HA reports and unavailable devices flagged.
- Responsive dashboard; read-only device inspection and admin-only local configuration API.

## 0.2.0 — Marketplace packaging preview
- Bundle frontend within integration; auto-register a responsive sidebar panel at setup.
- Native Marketplace install/update; no shell commands or manual dashboard resources.
- Preserve server-side history through updates; versioned frontend URL and panel cleanup on unload.
- Public distribution approval, release tagging and end-to-end install/update testing remain pending.

## 0.3.0 — Monitoring selection and UI refinement
- Normal Overview restored; compact single-row alternative, transparent names, neutral summary counters.
- Persistent, explicit device selection with all newly discovered devices included by default.
- Direct catalog editing and per-type replacement totals using configured thresholds.
- Original fox installed as native integration brand and panel header; both alternatives bundled.
- End-to-end testing of the new selection API and layout remains pending.

## 0.3.1 — Navigation and selection polish
- Explicit Normal/Compact toggle and active summary counters.
- Three-state device selection, saved status sections and grouping by device type, room, floor/zone or name.
- Preserve maintenance catalog and existing history; backwards-compatible selection API.

## 0.3.3 — Usability and in-app help
- Prominent group headings, reversible editors and clear chevrons.
- Favorites summary shortcut and clearer status labels.
- Structured User Guide tab, available without a snapshot.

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
