## Battery Buddy 1.3.7 — Scrolling hotfix

Restart Home Assistant Core after installing the update, then reopen Battery Buddy.

- Corrects a scrolling regression in the new navigation layout where mouse-wheel or trackpad scrolling could fail and the navigation could scroll out of view.
- Keeps the title, navigation dropdown and bottom controls outside a single, viewport-bounded scrolling content area, including when Home Assistant's custom-panel wrapper has no explicit height.
- Preserves floating Save selection, Back to top, binary battery indicators, themes and battery history.
