# Preview acceptance checklist

Run locally from repository root:

    python -m unittest discover -s tests -v
    python -m compileall -q custom_components/battery_buddy
    node --check custom_components/battery_buddy/frontend/battery-buddy.js

These checks do not exercise Home Assistant APIs. Ongoing acceptance checks for the 1.x release series:

- [ ] Create a backup, add the public custom repository in Marketplace, install and complete the config flow; keep Climate and Batteries unchanged.
- [ ] Confirm the sidebar panel opens without manually registering a resource or pasting YAML.
- [ ] Update through Marketplace and restart when requested; verify new versioned module loads, no duplicate panel appears, and history/preferences persist.
- [ ] Unload and re-enable the integration; verify the panel disappears and returns, without duplicate HTTP route registration.
- [ ] Confirm the integration appears in Settings and connects as an administrator.
- [ ] Compare inventory to HA battery-class entities (numeric and binary); check absent and disabled entities.
- [ ] Confirm a newly paired battery sensor appears within 60 seconds without YAML edits; remove a test device and confirm it disappears.
- [ ] Verify a device with both warning and percentage is one row, and warning ON takes priority.
- [ ] Check a real reported 180% is invalid and 0% is critical (not missing).
- [ ] Change grouping by device, room, floor/zone, physical battery type, and integration without navigation.
- [ ] Test search, lowest/highest/name sort, priority, favorite, hidden and needs-attention filters.
- [ ] Hide a test device and confirm it remains available in the manager and maintenance, including after restart and across browsers.
- [ ] Check thresholds and overrides persist and reject critical > low.
- [ ] Record a replacement on a test device, verify timestamp and undo; verify duplicate protection.
- [ ] Test two real or controlled replacement entries and confirm average elapsed days.
- [ ] Verify the physical battery catalog includes known quantities and clearly marks unknowns.
- [ ] Test offline and stale-report indicators with a noncritical spare sensor; no physical device should be declared failed solely from an old HA timestamp.
- [ ] Verify tablet, iPhone and desktop layouts; check dark/light themes, search and input focus.
- [ ] Verify non-admin users cannot retrieve or mutate the backend inventory.
- [ ] Restart Home Assistant and confirm stored settings and replacement history survive.
- [ ] Remove the integration and Marketplace package if rolling back, without altering other dashboards.

Do not deliberately disable safety-critical devices for testing.

## v0.2.1 visual regression checks

- [ ] Compact Overview: name, filled horizontal battery icon and percentage; warning-only and unknown readings are not shown as a fake percentage.
- [ ] Switch between compact and detailed display without losing filters or grouping.
- [ ] In each view, compare groups of very different heights at phone, tablet and desktop widths. Shorter columns fill without waiting for the tallest card. Check resizing and opening device editors for overlap.
- [ ] Critical devices show a red border and subtle red background in every view and the expanded catalog; normal and invalid readings retain distinct status cues.
- [ ] Maintenance catalog expands by battery type and Expand all includes every discovered device, independent of filters/visibility. Verify quantity, names, area, unknown type, and collapse controls.
- [ ] Verify expanded catalog state remains after automatic refresh and that replacement/edit controls still work.

## v0.3.0 regression checks

- [ ] Original normal Overview is default; compact is a true single-row display, without separate badges. Toggle without changing grouping/filter.
- [ ] Critical counter has the same styling as other counters; device name backgrounds remain transparent on critical cards.
- [ ] All existing and newly discovered devices default to monitored unless explicitly excluded. Exclude a duplicate from Device Selection, save, reload and verify exclusion from Overview, Manager, Maintenance and counts. Re-select and verify history remains. Hidden devices remain monitored and appear in Maintenance.
- [ ] Search by entity ID; select/deselect filtered rows; discard unsaved edits. Excluding priority devices asks for confirmation.
- [ ] Click a device under Unknown battery type and edit its type and quantity; save and verify movement to the correct catalog group. Cancel leaves values unchanged.
- [ ] Per-type replacement counts use low/critical devices only, known cell quantities and explicit unknown-quantity counts; invalid and missing-only readings do not count.
- [ ] Original colorful fox appears in panel header and installed integration brand; alternate icon assets are installed. Verify both HA themes.

## v0.3.1 checks

- [ ] Normal and Compact are visible buttons above Overview summary counters. Only the active display button is highlighted.
- [ ] Click Devices, Critical, Low, Stale / missing and Invalid; exactly the matching counter is selected and the Show filter stays synchronized. Change Show directly and verify counters synchronize (no highlighted counter for an unmatched filter).
- [ ] Device Selection contains separate persisted-status sections for shown, hidden and not monitored. Change states, verify pending counts, save, then verify rows move into the appropriate sections and restart preserves settings.
- [ ] Group each section by device type, room, floor/zone and name; search and bulk actions affect matching rows only. Excluded devices can be restored as shown or hidden.
- [ ] Verify hidden devices remain in Maintenance and excluded devices do not. No history or HA entity settings are lost. Older Boolean selection API requests still work.
- [ ] Recheck maintenance catalog editors and all installed icon assets.

## v0.3.2 checks

- [ ] Device Selection dropdowns use green for shown, amber for hidden and red for excluded; change each option before saving, discard, save, use bulk actions, reload and verify colors stay synchronized.
- [ ] Verify the closed select color on desktop, iOS and Android, in light/dark themes. Native open option-menu styling is browser dependent.
- [ ] Verify the primary PNG has transparent corners and appears in the repository README, panel header and Home Assistant integration branding. The alternate icons and all monitoring behavior remain unchanged.

## v0.3.3 checks

- [ ] Group titles are larger and use the theme accent in Overview, Device Manager, Maintenance lists and Device Selection; check mobile and desktop in light/dark themes.
- [ ] Edit device toggles the same editor open and closed with an accessible expanded state and chevron. Cancel and Save still close it; closing without saving discards changes.
- [ ] Clicking a catalog device name twice opens then closes its editor without closing the battery group.
- [ ] Favorites summary count matches the current view; pressing it filters to favorites and synchronizes with Show. Marking/unmarking favorites and their stars still works.
- [ ] User Guide is the last tab; all six structured sections are readable without a working snapshot API. Check mobile layout and no background refresh timer on the guide.
- [ ] Verify prior compact/normal views, selections, icon assets and maintenance behavior remain intact.

## v0.4.0 checks

- [ ] Maintenance shows summary, expandable catalog, recent replacement history and longevity, with no duplicate device list or manual record button.
- [ ] Catalog edits and monitoring selections persist; hidden devices are included, excluded devices and identified rechargeables do not add to replacement totals.
- [ ] Run `python -m unittest discover -s tests -v` including the replacement detector tests. Verify low-to-high candidate and separate fresh confirmation, no duplicate, invalid/missing values, cooldown, restart, stale baseline, expiry and rechargeable/unknown exclusion.
- [ ] On a safe noncritical test device, confirm the five-minute scan runs without the frontend open. Observe two qualifying high reports after a low baseline; check persisted estimate and history after Core restart. Do not change actual safety-device readings to test.
- [ ] Verify a false estimate can be dismissed by its exact event date; old manual records and other device history remain intact.
- [ ] Verify unload/reload stops/restarts the scan without duplicate timers. Check HA logs for errors.
- [ ] Verify guide, README, versioned assets and all previous Overview/selection features.

## v1.0.0 promotion checks

- [ ] Update from 0.4.0 through Marketplace and restart Core; verify integration, frontend footer and versioned assets show 1.0.0.
- [ ] Verify all settings, catalog assignments, exclusions, favorites and replacement history remain intact.
- [ ] Continue live replacement-detector and cross-device acceptance checks from earlier sections. Promotion to 1.0.0 does not certify unfinished tests.

## v1.0.1 branding hotfix

- [ ] Verify the original fox in the panel header after Marketplace update and Core restart; embedded PNG uses the exact canonical assets/icon.png bytes.
- [ ] Verify integration branding in light and dark themes with a freshly loaded browser. Marketplace and HA brand caches may show stale external images.
- [ ] Verify no changes to monitoring settings or replacement history.

## 1.1.0 acceptance checks

- Run pure Python regression tests, Node syntax/smoke checks and version alignment check before publishing. The release workflow is deliberately triggered only by an explicit release request, not ordinary pushes or schedules.
- [ ] Upgrade from commit-based 1.0.1 via Marketplace to version 1.1.0; verify exact display and original fox assets, saved exclusions, favorites, thresholds and replacement history.
- [ ] Test cache invalidation, new/removed/disabled devices, registry changes, Battery Notes metadata/deduplication, device last_seen and integration stale defaults.
- [ ] Verify event-driven low-to-high replacement detection, unchanged reports, restart baseline persistence, invalid readings and telemetry backup/restore on a noncritical test device.
- [ ] Verify history graph, retention, enough-data forecasts, fast drain and same-model comparison. Compare against actual history after data accumulates.
- [ ] Verify notifications default off; enable one test warning, snooze by time/level, test hidden/excluded, priority repeat, digest and recovery. No physical safety-device manipulation.
- [ ] Verify non-admin default denial, opt-in permitted Overview, no settings/history access and admin-only write commands. Test restricted entity access directly.
- [ ] Verify display preferences, hidden-tab pause, no-change refresh, row updates, grouping layout and diagnostics across desktop/tablet/mobile. Measure rather than assume speedup.
- [ ] Unload/reload/restart without leaked listeners, repeated notifications or duplicate history.

## 1.1.1 mobile and error acceptance

- [ ] On an iPhone, open a device editor near the bottom of Device Manager, close it, open another, and verify scroll position remains near the selected device. Repeat in Maintenance, including saving and canceling.
- [ ] Simulate structured WebSocket errors and verify actionable message/code instead of [object Object]. A failed snapshot must not present cached readings as current.
- [ ] Enable Pre-release for Battery Buddy, refresh repository information, install the exact numbered test release, restart Core, and compare Marketplace, guide and backend versions. Confirm settings and history remain intact.

## 1.2.0 acceptance

- [ ] Upgrade a populated 1.1.1 installation; preserve existing device selections, catalog, thresholds, favorites, replacement events and already collected discharge history.
- [ ] At phone widths, navigation scrolls in one row and all tabs are reachable; Normal/Compact and Reset remain compact; Maintenance metrics form a balanced 2×2 grid.
- [ ] Collapse and reopen groups, settings, history and analytics; verify collapse state persists across refresh and browser reload. Check that editing still opens in place, and collapsed groups do not lose data.
- [ ] Check visual contrast and controls in light and dark themes on phone/tablet/desktop. Verify original fox artwork.
- [ ] Verify actual Marketplace release and Settings → Updates summary; install, restart and compare Marketplace, dashboard and backend version 1.2.0. No prerelease toggle required.
- [ ] Confirm targeted monitoring and five-minute reconciliation remain operational.

## 1.3.0 acceptance

- Verify default 24 hours on a populated upgrade; change to 1, 12, 156 and 168 hours without restart, reject fractional/zero values, and confirm old timer cancellation. Check live event processing, registry discovery and telemetry persistence independently of full reconciliation.
- Confirm targeted notifications never clear unrelated alerts and time-based reminders/digests are evaluated at full reconciliation; verify status and last-check display.
- At phone/tablet/desktop widths, verify consistent spacing when groups are expanded and collapsed, narrower status buttons, all nested selection and catalog sections, and both swipe and Views dropdown navigation (including non-admin restrictions).
- Test all eight palette variants, independent choices, default Sand & Midnight, HA effective light/dark switching, primary override and fallback, persistence and reset. Ensure theme CSS is scoped to Battery Buddy and red/amber/green status semantics remain intact.
- Confirm version 1.3.0 and matching README/Settings update notes; verify actual installed version and visual acceptance separately.

## 1.3.1 startup regression

- Real Chromium and WebKit must construct the panel with document.createElement, render a populated Overview, open Settings, change themes and return to Overview without an uncaught error.
- Upgrade populated 1.3.0 data in place and verify history and settings. Confirm Marketplace and actual iPhone display separately.

## 1.3.2 acceptance

- At mobile width, verify six shallow status buttons fill the entire available width in two rows; check wider screens and long labels.
- Verify dropdown-only navigation, current-page label, Appearance controls, palette retention and non-admin page restrictions.
- Collapse Device Manager groups and verify total/low/critical labels; change a battery status and verify counts update without a full redraw. Counts reflect current filters.
- Run both browser engines and populated migration from 1.3.1. Verify Marketplace and live phone separately.

## 1.3.3 acceptance

- Verify right-aligned version in the global header and footer spacing on mobile, without clipping the title.
- Verify Overview group summaries match visible filtered devices, excluding hidden and unmonitored devices; verify selective refresh updates collapsed groups without reopening them.
- Repeat Device Manager, navigation, theme and populated upgrade regression checks in Chromium and WebKit.

## 1.3.4 acceptance

- Verify bulk dropdown and fixed two-column save/discard row at 320, 390 and 1024 pixel widths in Chromium and WebKit.
- Verify all three bulk actions stage only matching devices; no matches disables the dropdown, and discard restores the prior selection. Preserve existing save confirmation for priority devices.
- Repeat header, footer, group counts, theme and populated upgrade checks.

## 1.3.5 acceptance

- Verify existing category/battery options, saved override selection, Automatic clearing, custom entry, blank rejection and duplicate-name reuse in the real browser editor.
- Verify Maintenance exposes the same shared controls. Repeat populated upgrade and existing responsive, theme, and selection tests in both browser engines.

## 1.3.6 acceptance

- Exercise warning-only off/on/unavailable readings from a real HA snapshot, plus stale/missing/invalid presentation checks and unchanged numeric readings.
- In both browser engines at mobile and desktop widths, confirm pinned navigation, bottom controls outside the scroll pane, scroll-idle arrow, return to top and floating selection save using the existing save handler. Repeat populated upgrade and prior regression tests.

## 1.3.7 acceptance

- Test native wheel scrolling over page content (not only programmatic scroll) in Chromium and WebKit inside an auto-height HA-style wrapper with safe-area padding. Assert fixed header, stationary outer document, and accessible bottom controls at phone and desktop widths on every page.
- Confirm the floating selection Save and previous battery state behavior, and upgrade populated 1.3.6 data. Actual trackpad, touchscreen and the user's live HA shell still require visual acceptance.
