# Battery Buddy

<img src="assets/icon.png" alt="Battery Buddy fox mascot" width="128" />

**Your battery monitoring and maintenance center for Home Assistant.**

Battery Buddy brings your battery-powered devices together in one place. See which batteries need attention, find the right replacement cells, and keep track of the devices that matter to you — without maintaining lists of entities or editing dashboard YAML.

**Current version: 1.3.7 · Scrolling hotfix**

## Battery Buddy 1.3.7 — Scrolling hotfix

Restart Home Assistant Core after installing the update, then reopen Battery Buddy.

- Corrects a scrolling regression in the new navigation layout where mouse-wheel or trackpad scrolling could fail and the navigation could scroll out of view.
- Keeps the title, navigation dropdown and bottom controls outside a single, viewport-bounded scrolling content area, including when Home Assistant's custom-panel wrapper has no explicit height.
- Preserves floating Save selection, Back to top, binary battery indicators, themes and battery history.


## Battery Buddy 1.3.6 — Clear battery status and easier navigation

Restart Home Assistant Core after installing the update.

- Devices reporting only a low-battery flag now show a green check and OK when no warning is reported, rather than a gray question mark. Low warnings remain critical, and unavailable or stale readings are not shown as OK.
- The title and navigation dropdown stay at the top while scrolling through every page.
- A small Back to top arrow appears at the bottom after scrolling stops.
- Device Selection provides a floating Save selection button when the original save control scrolls out of view. Pending changes use the same save and priority-device confirmation workflow.
- Bottom controls have their own space and do not cover device rows. Existing settings, themes and battery history are retained.


## Battery Buddy 1.3.5 — Easier device overrides

Restart Home Assistant Core after installing the update.

- Device category and battery type overrides now offer existing values in dropdowns instead of requiring manual typing.
- Choose Automatic to remove an override, or Add new… to enter a new category or confirmed battery type.
- Newly entered names reuse an existing matching value regardless of capitalization or extra whitespace, helping prevent duplicate groups.
- The same controls are available when editing a device from Maintenance. Existing saved overrides, settings and battery history are retained.


## Battery Buddy 1.3.4 — Device Selection layout refinement

Restart Home Assistant Core after installing the update.

- Replaces the three bulk device-selection buttons with a single labeled dropdown.
- Keeps Discard changes and Save selection in a separate, balanced two-button row, with no awkward wrapping.
- Bulk actions still prepare changes only for devices matching the current search and filters. Nothing is saved until Save selection is selected.
- Includes the 1.3.3 header version, footer spacing and Overview group summaries.
- Existing themes, monitoring settings and battery history are retained.


## Battery Buddy 1.3.3 — Final layout refinements

Restart Home Assistant Core after installing the update.

- The current version appears at the right of the Battery Buddy title on every page.
- Added spacing above the version footer so it no longer sits against the last device group.
- Overview group headings now display total devices, low batteries and critical batteries, just like Device Manager, including when collapsed.
- Existing appearance preferences, monitoring settings and battery history are retained.


## Battery Buddy 1.3.2 — Navigation and layout refinement

Restart Home Assistant Core after installing the update.

- Battery status buttons fill the available width while using less vertical space.
- A single labeled Navigate to dropdown replaces the scrolling navigation bar.
- Settings is now called Appearance, with improved heading spacing. All existing themes and preferences remain available.
- Device Manager group headings show total devices, low batteries and critical batteries, even when collapsed.
- Existing device settings, monitoring schedules and battery history are retained.


## Battery Buddy 1.3.1 — Dashboard startup fix

Restart Home Assistant Core after installing this update, then reopen Battery Buddy.

- Fixes a blank dashboard after updating to 1.3.0.
- All four light and dark themes, appearance settings, and configurable monitoring intervals remain available.
- Existing battery settings and history remain intact; no reinstallation or reset is needed.


## Battery Buddy 1.3.0 — Personal appearance and smarter scheduling

Back up Home Assistant before updating and restart Core after installation.

- New Settings view with four independently selectable light and dark palettes: Coastal Slate, Forest Teal, Sand & Midnight, and Indigo Mist.
- Sand & Midnight is the default. Follow Home Assistant's light/dark mode or always use your chosen primary theme. Live previews and browser-specific preferences make customization easy.
- Full background battery reconciliation now defaults to every 24 hours, adjustable in whole hours under Device Manager → Global thresholds. Battery-report events still trigger targeted monitoring, and history is saved independently.
- Added a visible Views dropdown alongside swipe navigation, narrower status tiles, spacing between groups, and additional collapsible summaries and selection/catalog sections.
- Existing device selections, thresholds, replacement history, analytics and original fox branding are preserved. No prerelease setting is required.

<!-- ha-marketplace:exclude-start -->
[Open Battery Buddy in Marketplace](https://my.home-assistant.io/redirect/marketplace_repository/?owner=danupshaw&repository=Battery-Buddy&category=integration)
<!-- ha-marketplace:exclude-end -->

> ⚠️ **Important:** This is an independently maintained community project provided without warranty or guaranteed support. Install and use it at your own risk. Please review the Disclaimer, Warranty, and Support section before proceeding.

## What can Battery Buddy do?

- **Discover batteries automatically.** Newly discovered battery-powered devices are included by default.
- **See what needs attention.** Identify low, critical, missing, stale or invalid battery readings.
- **Make the dashboard your own.** Choose Normal or Compact view, group by room or device type, search, sort and filter.
- **Know which batteries you need.** Browse a catalog of physical battery types, cell quantities and devices due for replacement.
- **Keep important devices visible.** Mark favorites and prioritize important devices such as locks and leak detectors.
- **Reduce clutter.** Hide devices from Overview or exclude them from monitoring without changing Home Assistant itself.
- **Track battery life.** Automatically estimate replacements from battery reports and review completed replacement intervals.
- **Find help in the app.** The built-in User Guide explains each view, setting and status label.

Designed for desktop, tablet and mobile, with eight built-in palette variants and independent appearance settings.

## Explore the eight views

Use **Navigate to** to switch pages. In Overview and Device Manager, group headings show counts for the currently listed devices, with low and critical counts shown separately. Search and filters affect those counts.

| View | What it is for |
| --- | --- |
| **Overview** | Your everyday battery dashboard. Switch between Normal and Compact views, group devices and use summary buttons to filter. |
| **Device Manager** | Configure battery types, quantities, favorites, priority, thresholds, categories and zones. |
| **Maintenance** | Expand battery-type groups, see replacement quantities, edit catalog entries, review automatic replacement estimates and battery longevity. |
| **Device Selection** | Decide which discovered devices are shown, hidden or excluded. Search and group the list, then save your selections. |
| **Analytics** | Discharge graphs, estimated time to critical, unusual drain and similar-device comparisons. |
| **Diagnostics** | Actual inventory, monitoring, storage and frontend performance metrics. |
| **Appearance** | Choose light and dark palettes independently, select the primary theme, follow or override HA appearance, and preview both modes. |
| **User Guide** | A quick, structured reference for all of Battery Buddy's features. |

## Getting started

### Install

1. Open **Marketplace** in Home Assistant.
2. Add the Battery Buddy repository as an integration using its repository URL or the Marketplace link above.
3. Select **Install** and restart Home Assistant Core if prompted.
4. Open **Settings → Devices & services → Add integration**, select **Battery Buddy** and finish setup.
5. Open **Battery Buddy** in the Home Assistant sidebar.

Repository: `https://github.com/danupshaw/Battery-Buddy`

No terminal commands, additional custom cards, external account, resource registration or manual dashboard configuration are required. Your existing dashboards are not modified.

### Update

Open Battery Buddy in Marketplace and select **Update**. Refresh repository information if the new version is not listed, and restart Home Assistant Core if requested.

Your saved preferences and replacement history are stored separately from the installed integration files and are retained during updates.

## Make Battery Buddy work for your home

### Customize appearance

In Appearance, choose a light palette and a dark palette separately. Choose Light or Dark as your primary theme. Follow Home Assistant to switch automatically with its effective appearance mode, or always use the primary theme. Sand & Midnight defaults to both modes; primary is Light by default and serves as fallback when HA has not provided its mode. Appearance changes apply immediately to Battery Buddy only, and are stored per HA account in the current browser. Use Restore default appearance to reset them. Other browsers and devices may have different preferences.

### Understand your battery readings

| Label | Meaning |
| --- | --- |
| Critical | At or below 10% by default, or an active binary low-battery warning. |
| Low | Above critical but at or below 25% by default. |
| Normal | Valid reading above the low threshold, without an overriding battery status. |
| Priority | An important device; independent of battery health. |
| No warning | Binary low-battery warning is off; this does not mean 100%. |
| Invalid | Malformed or out-of-range battery value. |
| Stale / missing | A reporting or availability issue that may need investigation. |

Thresholds can be changed globally or per device. Set the full reconciliation interval in Device Manager → Global thresholds (1–8760 whole hours; 168 hours is one week). Changing the interval reschedules the check without restarting. Live battery-report events continue independently. Time-based stale checks and scheduled summaries are evaluated during full reconciliation. Stale-report detection defaults to 168 hours; set it to zero to disable that age check.

### Choose what to monitor

| Selection | Overview | Device Manager and Maintenance |
| --- | --- | --- |
| 🟢 Monitored — shown | Included | Included |
| 🟠 Monitored — hidden | Hidden | Included |
| 🔴 Not monitored | Excluded | Excluded |

Open Device Selection, choose a status, then save. Devices move into their saved sections. Exclusion does not disable devices or delete their history. Newly discovered devices are included by default.

### Find replacement batteries

Open Maintenance and expand a battery type to see its devices, cell quantities and replacement counts. Select a device name to edit its catalog details. Unknown battery types stay unknown until confirmed.

Replacement totals include monitored low and critical devices, including those hidden from Overview, but exclude identified rechargeable devices. Unknown quantities are identified separately; an invalid or missing reading alone does not imply replacement. Recharge rechargeable electronics as appropriate.

## How it works

Battery Buddy is a local custom integration and sidebar panel. It discovers Home Assistant battery-class sensors and binary sensors, including enabled registered battery entities that lack a state, groups them by device registry ID where available, and uses Home Assistant areas and floors for grouping. Device categories are inferred and can be overridden. Duplicate physical devices with separate registry IDs are not automatically merged.

Settings and replacement history are stored locally using Home Assistant's Store API. The panel refreshes about every minute while visible and idle; unchanged snapshots do not rebuild the interface. Re-pairing a device may give it a new registry ID and require remapping.

The battery-type library uses model-specific references documented in [BATTERY_TYPES.md](BATTERY_TYPES.md). Stale readings use HA state/report timestamps as a diagnostic clue, not proof of radio communication or battery failure. Battery longevity uses intervals between estimated replacements and any older manual records. See the automatic detection rules below. Optional notifications and maintenance summaries are disabled by default. No device-control commands are sent.

Administrators can enable read-only Overview access for non-admins. The server checks entity read permissions, excludes hidden and unmonitored devices, and does not return private history or settings. Management APIs remain admin-only. The sidebar entry may be visible even when data access is disabled. It is a custom sidebar panel rather than a Lovelace dashboard.

## Automatic replacement detection

No manual replacement logging is needed. Home Assistant responds to relevant battery state changes and unchanged reports, with configurable full reconciliation (24 hours by default), even when the panel is closed.

- A valid previous reading at or below 25%, followed by at least 90% and a rise of at least 50 percentage points, creates a candidate.
- A separate report at or above 90%, at least one minute later and within 14 days, confirms the estimate. Repeated polling of the same report does not count.
- The previous report must be no more than 30 days before the increase; a 24-hour cooldown limits duplicate estimates.
- Only monitored devices with a recognized replaceable cell type and exactly one numeric battery sensor qualify. Hidden devices remain eligible. Identified rechargeable devices, unknown types, excluded devices and binary-only or ambiguous numeric sensors are skipped.
- Invalid or unavailable numeric samples clear the baseline. Startup or restored readings alone do not establish a replacement. Valid low baselines persist across restarts in a separate telemetry store. Pending confirmations are not trusted across restarts; fresh reports after a one-minute startup grace period are required. Brief transitions or replacements during downtime may still be missed.

The detected date is an estimate, not proof of a physical replacement. If an estimate is wrong, dismiss it from Maintenance. Existing history is retained; two events for a device establish the first observed lifespan interval. Maintenance shows the most recent 20 events, with older events retained for calculations. Battery-type averages are grouped by current cell type, not historical chemistry.

## New in 1.1.0

- **Analytics:** history starts with this version. Store meaningful valid readings and one daily anchor (up to 24 points/day), consolidate older samples into daily (7–90 days), weekly (90–365 days) and monthly summaries, retaining replacement events separately. Graphs are loaded only for the selected device. Forecasts need at least five observed dates, 14 days of data and a 10-point discharge. Predictions and fast-drain flags are advisory.
- **Battery intelligence:** use verified model data or optional local Battery Notes metadata, with manual assignments taking precedence. Device last-seen timestamps are preferred when available; observed battery-report cadence is advisory. Configure integration-specific stale intervals in Device Manager. Per-device overrides take precedence.
- **Notifications:** opt in to low, critical, unresponsive warnings and periodic maintenance summaries. Priority devices may use a shorter repeat interval. Device Manager offers snooze by time or battery percentage; battery snoozes do not suppress unresponsive warnings. Home Assistant persistent notifications and the local `battery_buddy_alert` event are provided. No external notification service is assumed.
- **Display and performance:** grouping, sort, filter and Normal/Compact preferences are stored per HA account in each browser. Reset in Overview. Cached inventory, targeted report events, periodic reconciliation, visibility-aware refresh and selective rendering reduce unnecessary processing. Diagnostics shows measured local processing times and cache/storage counters.
- **Release versions:** Marketplace uses the published GitHub release tag; the tag, manifest, API and frontend must match. See [DEVELOPMENT.md](DEVELOPMENT.md) for the release procedure. If upgrading from a commit-based install, refresh Marketplace information and check the offered release. Regular releases require no Pre-release switch. Refresh repository information if necessary. Back up before updating; no manual deletion of data is needed.

## Project resources

- [User acceptance and testing checklist](TESTING.md)
- [Development roadmap](ROADMAP.md)
- [Battery model references](BATTERY_TYPES.md)
- [Report a problem or suggest a feature](https://github.com/danupshaw/Battery-Buddy/issues)
- Alternate artwork: [Outline fox](assets/icon-outline.webp) · [Retro fox](assets/icon-retro.webp)

## Uninstall

Remove the Battery Buddy integration from Devices & services, then uninstall the package in Marketplace and follow any restart prompt. The sidebar panel is removed and stored battery history is deliberately retained. The old terminal installer and dashboard YAML are historical development files, not part of the current installation workflow.

Version 1.1.0 consolidates the approved post-1.0 roadmap. Long-term real-world validation of automatic replacement detection and the remaining acceptance checks are ongoing. See [TESTING.md](TESTING.md) for the checklist and [ROADMAP.md](ROADMAP.md) for planned improvements.

## Marketplace update notes

For a Marketplace update, open **Settings → Updates** in Home Assistant and select the pending update. The release summary gives the new version, what changed, and any steps you need to take. Each future Marketplace release will include the same versioned summary in this README.

## ⚠️ Disclaimer, Warranty, and Support

This project is independently developed and maintained on a voluntary basis. It is made available to the community in the hope that others will find it useful.

### No Warranty

This software is provided **"as is" and "as available," without warranty of any kind, either express or implied.** No guarantees are made regarding its functionality, reliability, stability, security, compatibility, performance, or continued development.

Installation and use of this software are entirely at your own risk.

### User Responsibility

By choosing to install or use this software, you assume responsibility for maintaining, troubleshooting, and recovering your own Home Assistant installation.

Users are strongly encouraged to maintain current backups before installing, updating, or modifying this software.

To the fullest extent permitted by applicable law, the developer assumes no responsibility or liability for data loss, system instability, configuration changes, service interruptions, incompatibilities, or other damages resulting from the installation, use, update, or removal of this software.

### Support and Bug Reporting

Bug reports, feature requests, constructive feedback, and community contributions are welcomed and encouraged. Please submit these through the repository's GitHub Issues section.

While I genuinely want to help users resolve problems and improve the software, my availability to provide support is limited by my professional and personal commitments.

Support is provided on a voluntary, best-effort basis. No guarantee is made regarding:

- Responses to reported issues or support requests.
- Timelines for investigating or resolving problems.
- Availability of bug fixes or software updates.
- Compatibility with future Home Assistant releases.
- Continued maintenance or development.
- The ability to repair or restore affected Home Assistant installations.

Users should be prepared to independently troubleshoot and resolve problems that may arise.

I appreciate your understanding, patience, and willingness to contribute to making this project better for everyone.

— Dan Upshaw
