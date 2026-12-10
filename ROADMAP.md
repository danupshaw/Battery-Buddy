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

## 1.1.0 — Consolidated roadmap release

The owner combined all previously planned 1.0.2 through 1.5.0 features into 1.1.0. The release implements the following initial versions; live acceptance remains pending.

### Release identity (previous 1.0.2)
- Exact semantic release tag, manifest, backend, frontend and README version alignment; release-only validation and a planned exact-version GitHub release. Publication is gated on the populated HA upgrade test required by AGENTS.md.
- Verify Marketplace recognizes the release and upgrade from a commit-based installation without losing stored preferences/history. Keep release verification mandatory.

### Intelligence, analytics, notifications and access
- Expanded verified cell library and optional Battery Notes metadata; device last-seen, report cadence and platform stale overrides.
- Persist valid replacement baselines; require fresh reports after restart and discard pending pre-restart confirmations.
- Local independent historical samples and discharge graphs; conservative time-to-critical estimates, fast-drain indicators and similar-device longevity comparisons.
- Opt-in low/critical/unresponsive alerts, maintenance summaries, priority repeat settings and time/level battery snooze.
- Opt-in entity-permission-filtered non-admin Overview; account/browser display and default grouping/filter preferences.

### Seven optimization priorities
1. Cached inventory with registry invalidation, auto-discovery and periodic reconciliation.
2. Targeted battery report/change listeners; five-minute reconciliation for availability and persistence.
3. Skip unchanged refreshes and patch changed rows when ordering is stable.
4. Batch responsive masonry measurements; preserve existing appearance.
5. Bounded recent history and daily/weekly/monthly consolidation; retain replacement events.
6. Common HA project optimization standards documented in DEVELOPMENT.md; apply to other repos when separately developed.
7. Measured local diagnostics (cache, processing, storage, monitor errors and browser rendering counters).

## 1.1.1 — Mobile and connection hotfix
- Open and close device and catalog editors in place, preserving scroll position; use normal document flow on single-column phones.
- Decode structured Home Assistant WebSocket errors and avoid displaying cached battery readings as current after a failed snapshot.
- Verify numbered prerelease selection and the installed app version; keep stable publication gated on live Marketplace acceptance.

## 1.2.0 — Responsive layout and visual refinement
- Single-row horizontally scrollable navigation; more compact display and action controls.
- Theme-aware section and card surfaces; retain aqua accent and red/amber battery warnings.
- Balanced Maintenance metrics and persistent collapsible device groups, settings, history, longevity and analytics sections.
- Preserve monitoring logic, five-minute reconciliation, stored data and original fox artwork.
- Regular numbered release, matching reader-friendly Settings update summary and populated upgrade validation.

## 1.3.0 — Monitoring, layout and personal appearance

- Set full reconciliation to 24 hours by default; accept 1–8760 whole hours, with immediate rescheduling and no Core restart. Keep targeted event monitoring active. Rebuild discovery on registry changes and persist event history independently of full scans.
- Show the current interval and last successful full check in Diagnostics. Time-based stale checks, scheduled digests and reminders without fresh reports are evaluated on full reconciliation.
- Add spacing between expanded and collapsed mobile groups, compact the battery status tiles, and allow status summaries, selection status/category groups and the maintenance catalog to collapse.
- Keep swipe navigation, with a persistent Views dropdown as an obvious alternative.
- Add Settings appearance engine: four independently selectable light and dark palettes, Sand & Midnight defaults, HA-follow or primary override, live previews and per-account/browser persistence.
- Validate populated upgrade from 1.2.0 and publish regular numbered release; verify Marketplace and live visual acceptance separately.

## 1.3.1 — Dashboard startup hotfix
- Defer host styling until after custom element construction; add real Chromium and WebKit browser startup and theme controls to release validation.

## 1.3.2 — Navigation and layout refinement
- Full-width, shallow status buttons; single labeled Navigate to dropdown; rename Settings to Appearance and remove excess heading spacing.
- Show total, low and critical counts in Device Manager group headers; update counts during selective refreshes.

## 1.3.3 — Final layout refinements before development pause
- Show the version beside the integration title and add breathing room above version footers.
- Extend total/low/critical group summaries to Overview, respecting visibility and filters and updating during selective refresh.

## 1.3.4 — Device Selection layout refinement
- Replace wrapping bulk-action buttons with a labeled dropdown and a dedicated two-column Save/Discard row; preserve filtered, staged selection semantics.

## 1.3.5 — Easier device overrides
- Shared category and battery-type dropdowns with Automatic, existing discovered values, and Add new; match newly typed values case-insensitively with normalized whitespace. Keep existing saved labels unchanged.

## 1.3.6 — Binary battery clarity and persistent navigation
- Green check/OK for current warning-only battery sensors; explicit low and unknown states without invented percentages.
- Pinned title and navigation, floating selection save after the main control scrolls away, and back-to-top arrow when scrolling stops. Dedicated bottom control area avoids covering content.

## 1.3.7 — Scrolling hotfix
- Bound the internal layout to the viewport instead of relying on the custom-element host's flex/percentage-height ancestry. Test real wheel gestures over content and fixed navigation with an auto-height HA-style wrapper.

## Remaining validation and future work
- Future appearance editor: independently customize individual colors of selected light and dark palettes (backgrounds, surfaces, accent, text and borders), with live preview, contrast safeguards and reset to the original palette. Preserve existing built-in palettes; not included in 1.3.2.
- Verify live migration, real reporting, non-admin permissions, notification behavior, backup/restore, forecasting and performance on phones/tablets/desktop.
- More device models and integrations as verified; tune forecasts against observed data rather than assumed precision.
- Optional official Marketplace catalog submission after live acceptance and review. Do not claim catalog inclusion merely because custom-repository installation works.

Explicitly out of scope: replacement shopping list, spare battery inventory, automatic changes to physical devices, modifying existing dashboards without approval.
