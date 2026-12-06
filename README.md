# Battery Buddy

<img src="assets/icon.png" alt="Battery Buddy fox mascot" width="128" />

[Outline icon](assets/icon-outline.webp) · [Retro icon](assets/icon-retro.webp)

A local Home Assistant battery control center. **0.3.3 Marketplace preview — clearer headings, collapsible editors, Favorites shortcut and User Guide.**

## Five views

- **Overview:** Switch between device/sensor type, room/area, floor/zone, physical battery type, integration or a flat list right on the main view. Original normal view by default; prominent Normal view and Compact view buttons above the summary counters. Active counters have the same selected accent as the main tabs. Search, sort, filter, prioritize safety devices and enter maintenance mode with Needs attention.
- **Device Manager:** All monitored devices, including those hidden on Overview. Persist visibility, favorites, priority, category/zone overrides, physical battery type/quantity, thresholds and report-age overrides. Global defaults: critical ≤10%, low ≤25%, stale report ≥168 hours (configurable; 0 disables age checks).
- **Maintenance:** Expandable catalog of monitored devices by physical battery type (including hidden/healthy devices and unknown types), per-type replacement counts and direct editing; replacement recording, undo, elapsed time since replacement and average completed replacement intervals. No purchase list or stock tracking.

- **Device Selection:** All discovered devices selected by default. Choose shown on Overview, hidden but monitored, or not monitored for every discovered device. Search and group by device type, room, floor/zone or name; use bulk actions or individual controls. Saved changes move devices into their corresponding sections. The dropdowns use green for shown, amber for hidden and red for excluded; colors follow the current selection before saving. Excluded devices are omitted from all active views and replacement counts; history is retained and new devices default to selected. This never disables a Home Assistant entity or its automations. Priority-device exclusions require confirmation.

Replacement totals include monitored devices at or below the configured low/critical thresholds or with a binary low-battery warning, counting known cells and separately identifying unknown quantities. Invalid or missing readings alone do not imply replacement. Hidden-from-Overview devices remain monitored unless explicitly deselected.

- **User Guide:** Built-in, structured reference covering each view, favorites, status labels, replacement totals, settings and updates.

Favorites stay in their groups; use the Favorites summary button or Show filter to isolate them. Device and catalog editors toggle open and closed with a chevron. Group titles use the Home Assistant theme accent for readability.

## How it works

The local custom integration discovers sensor and binary_sensor entities whose device class is battery, and enabled registry battery entities that lack a state. It groups by HA device ID (or entity ID if unregistered), keeps binary low-battery warnings, and flags missing/invalid readings. It uses HA areas and floors for geographic grouping; a device zone override can represent a custom household zone. It never edits the device registry, disables entities, or operates physical devices. Category assignments are heuristic, with manual overrides.

Settings and replacement history are saved by HA's Store API on the server. The dashboard refreshes automatically every 60 seconds when idle. New devices appear without updating YAML. Removed devices disappear; historical settings are retained in case the same registry ID returns. Re-pairing can generate a new ID and require remapping. Duplicate registry devices representing the same physical device are not automatically merged.

The battery library contains model-specific reference facts; see [BATTERY_TYPES.md](BATTERY_TYPES.md). Unknown models need manual confirmation. A reading of 180% is invalid, not healthy; a binary warning OFF is not a measured 100%. Low-battery warning ON is critical. Staleness uses available operational HA entity report timestamps where possible; it is advisory, not proof of radio communication or battery failure. Startup/restored states and sleepy devices can mask or mimic a stale report. No notifications are sent by this preview. Replacement longevity is calculated from manually recorded replacement intervals, not a discharge prediction.

## Install and update through Marketplace

The integration and its entire frontend are packaged together. After installation and one-time integration setup, Battery Buddy automatically registers its own sidebar panel at /battery-buddy. No terminal, resource registration, or dashboard YAML is needed.

<!-- ha-marketplace:exclude-start -->
[Open Battery Buddy in Home Assistant Marketplace](https://my.home-assistant.io/redirect/marketplace_repository/?owner=danupshaw&repository=Battery-Buddy&category=integration)

The native Marketplace requires a public GitHub repository. This repository is public and v0.2.0 has been installed successfully; the v0.3.3 changes await live validation. No public catalog submission is needed to add a public custom repository by link.
<!-- ha-marketplace:exclude-end -->

1. Open Settings > Marketplace, add Battery Buddy as a custom Integration repository if prompted, and select Install.
2. Select Set up (or Settings > Devices & services > Add integration > Battery Buddy) once.
3. Open Battery Buddy in the sidebar.

For updates, use the Marketplace Update button and complete the Home Assistant restart if requested. The integration serves a versioned bundled JavaScript module and registers the panel on startup; both are installed by the same package. The three fox icons are bundled in the integration. The original full-color fox is the official local HA brand icon and panel header; the two alternate icons are retained as assets. The native sidebar glyph remains the standard battery icon. Stored preferences and replacement history are outside the integration directory and survive updates.

Existing Climate and Batteries dashboards are not edited. This is a custom sidebar panel, not a Lovelace dashboard editable through the dashboard editor. The interface requires a Home Assistant administrator; non-admin viewers are not supported yet. No external API or other custom card is needed.

## Legacy installation and rollback

The old shell installer, dashboard.yaml and www card are retained for historical 0.1.0 development only; they are not part of the Marketplace installation. Do not run the old installer on 0.2.0. Existing manually installed previews should be backed up and reviewed before migrating; any old test dashboard and resource may need manual removal. The new panel uses its own path and element names and does not modify them.

To remove the Marketplace installation, remove the Battery Buddy integration in Devices & services, then uninstall the package in Marketplace. Follow its restart prompt. The integration removes its sidebar panel on unload and deliberately retains its stored battery history.

## Validation

Run the synthetic classification tests and syntax checks listed in TESTING.md. Full HA and responsive-device acceptance testing is required before 1.0.0. See [ROADMAP.md](ROADMAP.md).
