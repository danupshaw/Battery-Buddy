# Battery Buddy

<img src="assets/icon.png" alt="Battery Buddy fox mascot" width="128" />

**Your battery monitoring and maintenance center for Home Assistant.**

Battery Buddy brings your battery-powered devices together in one place. See which batteries need attention, find the right replacement cells, and keep track of the devices that matter to you — without maintaining lists of entities or editing dashboard YAML.

**Current version: 1.0.1 · Branding hotfix**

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

Designed for desktop, tablet and mobile, with support for Home Assistant's light and dark themes.

## Explore the five views

| View | What it is for |
| --- | --- |
| **Overview** | Your everyday battery dashboard. Switch between Normal and Compact views, group devices and use summary buttons to filter. |
| **Device Manager** | Configure battery types, quantities, favorites, priority, thresholds, categories and zones. |
| **Maintenance** | Expand battery-type groups, see replacement quantities, edit catalog entries, review automatic replacement estimates and battery longevity. |
| **Device Selection** | Decide which discovered devices are shown, hidden or excluded. Search and group the list, then save your selections. |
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

Thresholds can be changed globally or per device. Stale-report detection defaults to 168 hours; set it to zero to disable that age check.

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

Settings and replacement history are stored locally using Home Assistant's Store API. The panel refreshes about every minute while idle. Re-pairing a device may give it a new registry ID and require remapping.

The battery-type library uses model-specific references documented in [BATTERY_TYPES.md](BATTERY_TYPES.md). Stale readings use HA state/report timestamps as a diagnostic clue, not proof of radio communication or battery failure. Battery longevity uses intervals between estimated replacements and any older manual records. See the automatic detection rules below. No automated notifications or device-control commands are sent.

The current release requires an administrator account. It is a custom sidebar panel rather than a Lovelace dashboard.

## Automatic replacement detection

No manual replacement logging is needed. Home Assistant checks battery reports every five minutes, even when the panel is closed.

- A valid previous reading at or below 25%, followed by at least 90% and a rise of at least 50 percentage points, creates a candidate.
- A separate report at or above 90%, at least one minute later and within 14 days, confirms the estimate. Repeated polling of the same report does not count.
- The previous report must be no more than 30 days before the increase; a 24-hour cooldown limits duplicate estimates.
- Only monitored devices with a recognized replaceable cell type and exactly one numeric battery sensor qualify. Hidden devices remain eligible. Identified rechargeable devices, unknown types, excluded devices and binary-only or ambiguous numeric sensors are skipped.
- Invalid or unavailable numeric samples clear the baseline. Startup or restored readings alone do not establish a replacement. The detector begins a new baseline after each Core restart; brief transitions, replacements during downtime, or devices that do not report again may be missed.

The detected date is an estimate, not proof of a physical replacement. If an estimate is wrong, dismiss it from Maintenance. Existing history is retained; two events for a device establish the first observed lifespan interval. Maintenance shows the most recent 20 events, with older events retained for calculations. Battery-type averages are grouped by current cell type, not historical chemistry.

## Project resources

- [User acceptance and testing checklist](TESTING.md)
- [Development roadmap](ROADMAP.md)
- [Battery model references](BATTERY_TYPES.md)
- [Report a problem or suggest a feature](https://github.com/danupshaw/Battery-Buddy/issues)
- Alternate artwork: [Outline fox](assets/icon-outline.webp) · [Retro fox](assets/icon-retro.webp)

## Uninstall

Remove the Battery Buddy integration from Devices & services, then uninstall the package in Marketplace and follow any restart prompt. The sidebar panel is removed and stored battery history is deliberately retained. The old terminal installer and dashboard YAML are historical development files, not part of the current installation workflow.

Version 1.0.1 preserves the polished 0.4.0 feature set without changing its behavior. Long-term real-world validation of automatic replacement detection and the remaining acceptance checks are ongoing. See [TESTING.md](TESTING.md) for the checklist and [ROADMAP.md](ROADMAP.md) for planned improvements.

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
