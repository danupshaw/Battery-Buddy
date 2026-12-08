# Battery Buddy 1.1.0

A consolidated feature release: battery intelligence, analytics, opt-in notifications, accessibility and performance.

- Cached device discovery and targeted battery-report listeners, plus five-minute reconciliation.
- Expanded verified model library, optional Battery Notes metadata, explicit last-seen evidence and configurable per-integration stale limits.
- Persistent replacement baselines and historical discharge samples with older data consolidated.
- Analytics graphs, conservative time-to-critical estimates, unusual-drain indicators and same-model longevity comparisons.
- Optional persistent notifications, priority reminder intervals, maintenance summaries and battery-warning snoozes by time or percentage.
- Opt-in permission-filtered read-only Overview; browser/account-specific display, grouping, sorting and filter preferences.
- Visibility-aware refresh, skip unchanged renders, selectively update rows and batch layout measurements. Diagnostics reports actual local metrics.
- Release version metadata is synchronized; published release tags are the Marketplace version source.

**Before updating:** make a Home Assistant backup. Restart Core after installation. Notifications and non-admin data access are off by default; enable them in Device Manager if desired. Existing settings and replacement history remain in the original Store; new telemetry is separate. Predictions require newly collected history; estimates are not guarantees. Native browser dropdowns and real-world report timing may differ. Live integration, migration and cross-device checks are required.

## Test release status

This is a prerelease for Marketplace acceptance, published only after the disposable HA Core populated-upgrade test passes. Enable prereleases for Battery Buddy in Marketplace, refresh repository information, install 1.1.0 and restart Core. Verify the actual Marketplace commit-to-release transition and live settings/history before stable promotion. The regular main branch is intentionally unchanged during acceptance.
