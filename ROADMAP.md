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

## 0.4.0 — Automatic maintenance
- Remove repeated Maintenance device list; retain editable battery catalog and add summary, recent replacement estimates and longevity by current battery type.
- Background HA sampling and conservative low-to-high detection with separate confirmation, eligibility checks, cooldown and persistent estimated events.
- Remove manual logging buttons; retain legacy history and support dismissing a mistaken estimate.
- Unit-tested detector; live integration and device reporting validation pending.

## 1.0.0 — First major release
- Promote the polished 0.4.0 feature set as the major-release baseline, without changing application behavior or stored data.
- Continue real-world validation of automatic replacement estimates, restart behavior, reporting cadence and device classifications using TESTING.md.
- Marketplace custom-repository installation and updates are supported; official catalog submission is optional and remains future work.

## 1.0.1 — Branding hotfix
- Restore the original fox in the panel and supply explicit light/dark branding assets.

## 1.0.2 — Marketplace version display (next iteration, highest priority)
- Publish versioned GitHub releases and matching semantic-version tags (for example, `v1.0.2`) rather than distributing only untagged main-branch commits.
- Verify Marketplace selects the release-based download source and displays the actual application version instead of a short commit hash (such as `0733ad9`).
- Keep the release tag, integration manifest, backend version, frontend version and documentation synchronized.
- Test migration from the current commit-based installation, confirm update detection and preservation of settings/history, and document any one-time download-source change.
- Make this release verification a requirement for every subsequent Battery Buddy update.

## 1.1.0 — Improved battery intelligence
- Expand verified automatic battery-type identification.
- Improve unresponsive device detection using device-specific heartbeat/availability evidence and integration-specific reporting intervals.
- Investigate optional Battery Notes integration.
- Persist replacement detection baselines across restarts, with safeguards against restored-state false positives.

## 1.2.0 — Battery analytics
- Persistent battery discharge histories and graphs, independent of Home Assistant recorder retention.
- Conservative remaining-life estimates where sufficient data exist.
- Abnormally fast battery drain detection.
- Compare observed longevity across similar devices.

## 1.3.0 — Intelligent notifications
- Optional critical battery and unresponsive-device notifications, independent of Overview visibility.
- Periodic maintenance summaries.
- Configurable notification frequency, with different rules for priority devices.

## 1.4.0 — Accessibility and customization
- Non-administrator viewing permissions, respecting Home Assistant access controls.
- Persistent dashboard display preferences.
- Optional default filters and grouping preferences.

## Ongoing quality and distribution
- Complete remaining live acceptance checks, improve performance, and maintain documentation and the in-app guide.
- Consider official Marketplace catalog submission when desired; custom repository distribution remains supported.

Future milestones are planned, not implemented, and their version assignments may change.

Explicitly out of scope: replacement shopping list, spare battery inventory, automatic changes to physical devices, modifying existing dashboards without approval.
