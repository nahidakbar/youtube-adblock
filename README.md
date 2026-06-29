# YouTube Ad Shield

A Chrome Manifest V3 extension for Chrome 149+ that blocks common YouTube ad requests, removes promoted/ad UI, and aggressively skips in-player ads when YouTube still renders them.

## Install unpacked

1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Click **Load unpacked**.
4. Select this folder: `/Users/nahid/Nahid/adblock`.

## What it uses

- `declarativeNetRequest` static rules for network-level blocking.
- A YouTube content script for skip buttons, overlays, and promoted components.
- A main-world guard that strips common ad fields from YouTube player JSON responses.
- A popup toggle that enables or pauses both the ruleset and page cleanup.
- A per-tab extension badge counter for skipped/hidden ads. When loaded unpacked, Chrome's DNR debug event can also count matched network-block rules.

YouTube changes its ad delivery often, so no small extension can promise permanent full blocking. This is intentionally built in the supported MV3 style for Chrome 149+ so the moving parts are easy to update.
