# Preview acceptance checklist

Run locally from repository root:

    python -m unittest discover -s tests -v
    python -m compileall -q custom_components/battery_buddy
    node --check custom_components/battery_buddy/frontend/battery-buddy.js

These checks do not exercise Home Assistant APIs. Before calling this v1.0.0:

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
