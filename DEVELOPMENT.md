# Development and release checks

- No scheduled or ordinary push-triggered validation during unfinished development. Documentation-only changes do not trigger functional checks.
- Run focused tests locally as needed. Run the complete GitHub Actions validation deliberately at each completed version or before publishing a release, if a workflow exists. Do not publish stable releases with known failed checks; record results and pending live tests honestly.
- Cancel superseded validation runs for the same ref; consolidate commits and validation where practical.
- Do not create recurring testing/notification automations without owner approval. Warn Dan Upshaw before initiating batches of remote checks that may send multiple GitHub emails. Do not suppress failure results or modify personal notification settings.
- Preserve existing installation and release mechanisms. Manual testing may still be required; unfinished work may remain untested without generating recurring emails.
- Do not add routine push or scheduled validation. The release workflow runs only when an explicit release request is pushed to a release branch; validate once, then publish only after the populated HA upgrade test in AGENTS.md. No recurring checks.

## Release procedure

1. Create a release branch based on main. Update manifest/backend/frontend/README versions and release notes. Set .github/release-request.json to the exact version (no v prefix).
2. Run tests locally where possible. Push the completed release request, which runs one deliberate validation workflow. It must pass Python tests, JS checks and release consistency. The release workflow runs a disposable real HA Core populated-upgrade test before publishing a regular release. Use prerelease distribution only with the owner's explicit agreement. Record live Marketplace acceptance separately. If main changed concurrently, stop for reconciliation.
3. After the populated upgrade test passes, publish the exact tested commit as a regular numbered release and advance main. Verify Marketplace recognition and actual upgrade; record any pending live checks honestly. Do not claim live acceptance until actually tested. Keep old releases available for rollback.
4. The workflow is intentionally not triggered by routine commits or scheduled jobs; it may generate one normal GitHub workflow notification per requested release.

## Common Home Assistant performance standards

- Index relevant devices instead of repeatedly traversing unrelated entities; invalidate on registry events and reconcile periodically.
- Prefer filtered event listeners to high-frequency global polling, and remove listeners on unload.
- Pause browser work when hidden, preserve UI state, skip identical renders, and batch layout measurements.
- Store meaningful changes and bounded summaries, retain durable events, and avoid unnecessary writes.
- Measure cache behavior, processing time, memory/storage growth and errors before declaring speed improvements. Protect existing UI and data. Apply these standards to other HA projects at their next authorized update.
