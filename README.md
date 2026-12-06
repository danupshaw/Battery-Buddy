# Battery Buddy

A local Home Assistant battery control center. **0.1.0 preview — not yet validated on a running Home Assistant instance.**

## Three views

- **Overview:** Switch between device/sensor type, room/area, floor/zone, physical battery type, integration or a flat list right on the main view. Search, sort, filter, prioritize safety devices and enter maintenance mode with Needs attention.
- **Device Manager:** All discovered devices, including hidden ones. Persist visibility, favorites, priority, category/zone overrides, physical battery type/quantity, thresholds and report-age overrides. Global defaults: critical ≤10%, low ≤25%, stale report ≥168 hours (configurable; 0 disables age checks).
- **Maintenance:** Catalog of battery types in use; replacement recording, undo, elapsed time since replacement and average completed replacement intervals. No purchase list or stock tracking.

## How it works

The local custom integration discovers sensor and binary_sensor entities whose device class is battery, and enabled registry battery entities that lack a state. It groups by HA device ID (or entity ID if unregistered), keeps binary low-battery warnings, and flags missing/invalid readings. It uses HA areas and floors for geographic grouping; a device zone override can represent a custom household zone. It never edits the device registry, disables entities, or operates physical devices. Category assignments are heuristic, with manual overrides.

Settings and replacement history are saved by HA's Store API on the server. The dashboard refreshes automatically every 60 seconds when idle. New devices appear without updating YAML. Removed devices disappear; historical settings are retained in case the same registry ID returns. Re-pairing can generate a new ID and require remapping. Duplicate registry devices representing the same physical device are not automatically merged.

The battery library contains model-specific reference facts; see [BATTERY_TYPES.md](BATTERY_TYPES.md). Unknown models need manual confirmation. A reading of 180% is invalid, not healthy; a binary warning OFF is not a measured 100%. Low-battery warning ON is critical. Staleness uses available operational HA entity report timestamps where possible; it is advisory, not proof of radio communication or battery failure. Startup/restored states and sleepy devices can mask or mimic a stale report. No notifications are sent by this preview. Replacement longevity is calculated from manually recorded replacement intervals, not a discharge prediction.

## Guided installation and updates (recommended)

Use the [single-command installer](INSTALL.md) in the Home Assistant Advanced SSH & Web Terminal app. It downloads or updates the private Git repository, installs both code components, validates HA configuration, restarts Core when needed, and provisions the integration, versioned dashboard resource and separate test dashboard through the local HA API. One-time GitHub read-only authentication is required. This is a user-triggered preview installer, not a scheduled automatic updater.

## Manual test installation (fallback)

1. Create a Home Assistant backup. Download this repository as a ZIP (private repo requires GitHub login), then extract it.
2. Copy the entire custom_components/battery_buddy folder into /config/custom_components/battery_buddy/ on Home Assistant. Preserve the translations subfolder and all Python/JSON files.
3. Copy www/battery-buddy.js to /config/www/battery-buddy.js (create www if needed).
4. Restart Home Assistant. Open Settings → Devices & services → Add integration → Battery Buddy. Complete the setup. If it is not listed, check Settings → System → Logs, the folder path and restart.
5. Open Settings → Dashboards → menu → Resources (enable Advanced mode in your profile if needed). Add /local/battery-buddy.js?v=0.1.0 as JavaScript module. Register once only.
6. In Settings → Dashboards, create a **new** dashboard called Battery Buddy Test (URL path battery-buddy-test). Open it, edit dashboard, then open Raw configuration editor from its menu. Replace the new dashboard's configuration with the contents of dashboard.yaml. Save. Existing Climate and Batteries dashboards are untouched.
7. Test as an administrator on phone, tablet and desktop. See [TESTING.md](TESTING.md).

The API requires a Home Assistant administrator for reading and writing. Non-admin tablet accounts cannot use this preview. It is local-only and needs no cloud account, Battery Notes integration, or other custom card. HA itself is required; no outside Python libraries besides HA's own dependencies.

## Updating / rollback

Back up before replacing files. Update the integration and JS together; restart HA and bump the module URL query version to avoid stale frontend cache. Do not edit HA's .storage files. To roll back, remove the test dashboard, delete only its resource, remove the integration via Settings → Devices & services, remove its custom_components folder and JS file, then restart. Keep the backup if replacement history is needed. The guided installer is committed but has not yet been run on the target Home Assistant instance.

## Validation

Run the synthetic classification tests and syntax checks listed in TESTING.md. Full HA and responsive-device acceptance testing is required before 1.0.0. See [ROADMAP.md](ROADMAP.md).
