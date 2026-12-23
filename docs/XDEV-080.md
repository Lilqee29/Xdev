# XDev 0.8.0 — Wireless-first workspace
Author: ChatGPT (lead agent), with wireless/backend, workspace UI and marketplace collaborators · 22 December 2026.

## Goal
Use the existing Windows/WSL Swift toolchain and real iPhone through the graphical XDev workspace. The owner completed the manual wireless workflow; the new GUI orchestrates it instead of requiring a collection of PowerShell and Ubuntu windows. 0.7.0 is skipped. 0.8.0 is an unsigned development candidate, not the public 1.0 release.

## What changed
- **Settings:** centralized device connections, toolchain, workspace layout, editor/profile, extensions and MCP guide links. Run destination (USB or Wi-Fi) and panel size/visibility are persisted locally. Drag divider or use keyboard arrows; reset from Settings.
- **Wireless:** one-time device-initiated pairing, ephemeral PIN, optional private Wi-Fi/LocalSubnet TCP 49160 firewall rule with explicit consent, paired-device discovery grouped by identity, connect/verify and disconnect. Classic tunnel is the default because the owner proved it. Existing pairing records are reused by the external CLI; no private pairing material is read. The userspace no-admin route is optional/experimental.
- **Run:** Wi-Fi builds, provisions, signs and packages through WSL xtool, confines the resulting IPA to the selected project's xtool directory, installs via the native Windows device CLI over the selected tunnel, and attempts launch using the signed IPA's validated bundle ID. Build-only remains separate. If the ID is unavailable, install can succeed but manual launch is needed. Stage names and progress are visible in a protected local output pane; raw tool streams (including potentially sensitive diagnostics) are not forwarded.
- **USB:** explicit Share for WSL / Remove sharing, attach / return, independent Windows mux / WSL USB / usbmuxd / device count / pairing / iOS version checks, and safe classification of recent stalled USB receive transfers. USB remains a fallback, not a proven stable transport.
- **Tools:** native Windows pymobiledevice3 detected independently of WSL. Existing compatible tools skipped. Optional confirmed isolated per-user installation of external pinned pymobiledevice3 11.82.0 via an existing Python 3.13 or 3.14 interpreter; no global PATH/package changes. Existing incompatible tools are not overwritten. xtool staging and official update detection preserved.
- **Extensions:** reviewed Open VSX downloads with pinned package identity/version/license and registry SHA-256, bounded archive import, explicit confirmation and persistent static snippets. No executable extension host. See [marketplace notes](MARKETPLACE-080.md).
- **MCP/editor:** all 0.6.1 workspace hierarchy, guardrails, SourceKit-LSP, external changes, file operations, scratch, profile and MCP tooling included. MCP 0.2.1 remains a separate approved local client; desktop's new wireless process state is not exposed as MCP tools.

## How to run (after Windows CI succeeds)
1. Finish any old command-line pairing/tunnel session with Ctrl+C. Keep the existing pairing record. Do not remove trusted device pairing, certificates or drivers. Unplug USB.
2. Open XDev. For the tested classic tunnel route, Windows may require **Run as administrator**. Userspace can be tested without elevation later. Do not install dependencies or open untrusted workspaces in an elevated application.
3. Settings → Devices & deployment → choose Wi-Fi. Detect Windows device tools. If already compatible, skip the installation. 
4. If this phone is already paired, choose Discover instead of repeating pairing. Select the phone and Classic TCP tunnel → Connect & verify. If not paired, use the on-screen pairing steps. Only enable the temporary firewall rule when needed, with consent; Windows admin is required.
5. Open the existing trusted xtool project, save changes, and click Run. Watch the protected output for compile, signing, packaging, installation and launch stages. Confirm on the phone.
6. Disconnect using the GUI before closing or switching transports.

## Test checklist (actual Windows install and iPhone)
Mark PASS / FAIL / BLOCKED. Record only redacted result, never the temporary PIN, private network addresses, raw pairing data or Apple credentials.

| ID | Test | Expected | Result |
|---|---|---|---|
| A01 | Install candidate EXE; launch normal user; inspect settings | 0.8.0; no missing UI | ☐ |
| A02 | Existing WSL/Swift/xtool; device tools Detect | Working tools skipped, no updates forced | ☐ |
| A03 | Missing CLI on separate test environment | Approve install, progress, compatible CLI detected; existing Python unchanged | ☐ |
| W01 | Unplug cable; discover existing paired phone | One entry for IPv4/IPv6; no PIN needed | ☐ |
| W02 | Classic connection as admin | Verified developer services status | ☐ |
| W03 | Open known XdevCounter, change title, Run | Signed IPA and install complete visible; app launches or honest manual-launch message | ☐ |
| W04 | Tap counter on phone; change code again; Run | New title and counter behavior, second deployment | ☐ |
| W05 | Disconnect then discover/connect | Previously paired phone reusable | ☐ |
| W06 | Turn off phone Wi-Fi briefly, then restore | Connection failure or stale connection explicitly detected on retry; manual reconnect works | ☐ |
| W07 | On spare/unpaired device, pair without firewall then with narrow rule if needed | PIN only in pairing UI, rule removed after success/cancel | ☐ |
| W08 | Try userspace transport as normal user | Verified service or accurate failure; classic fallback remains | ☐ |
| U01 | USB scan after connecting | USB and mux layers independently reported | ☐ |
| U02 | Share/attach/return/unshare as allowed | Explicit consent; verifies current ownership; no force | ☐ |
| U03 | Simulate disconnect | Optional monitor flags loss, no auto driver repair | ☐ |
| L01 | Resize explorer/phone/output horizontally/vertically and close/reopen | Layout persists after app restart; keyboard resizing also works | ☐ |
| L02 | Build a project with intentional syntax error | Build failure shown; file diagnostics through Problems/Check Code | ☐ |
| L03 | Cancel running build/install | Local child cancellation; no claim of stopping remote app | ☐ |
| E01 | Search permissively licensed snippet extension, review/install | Checksum matched, preview contribution, enable/disable/remove persist | ☐ |
| E02 | Search code-executing extension or unsupported license | Clear unsupported/blocked; no executable code runs | ☐ |
| M01 | Open MCP guide and connect existing server | Existing 21-tool protocol intact; no silent config changes | ☐ |
| R01 | Reopen setup/update/settings/release pages | Prior features accessible and no stale 0.6.1 badge | ☐ |

## Known limits / next decisions
- Manual CLI hardware baseline is proven; graphical operation, automatic launch, network reconnection and clean install are still hardware acceptance tests. No automatic reconnect loop in 0.8.0; discover/connect again. No screen streaming, mirroring or touch control yet.
- Classic tunnel and USBIPD bind/unbind may require elevated app launch. Optional firewall rule removal is attempted on normal pairing completion, cancel and shutdown. Forced termination or OS crash may leave an XDev temporary pairing rule; remove it from Windows Defender Firewall before retrying. Never disable the firewall broadly.
- User-controlled unrestricted terminal is not delivered: the protected Output panel shows allowlisted operation status only, not a complete interactive PTY/PowerShell. Developer authentication, SDK installation and missing Python installation still require approved external setup. A future unrestricted terminal needs a clear trust and secret-handling boundary. No hidden shell execution or credential entry.
- Local cancellation is not a guarantee of terminating WSL descendants or the installed iPhone process. No automatic driver uninstall or USB recovery loops.
- Device tools install is external GPL software, not bundled. Only the top-level version is pinned; transitive wheels are not fully hash-locked. Compatible preexisting versions aren't replaced. A missing Python executable, incompatible existing installation, failure to obtain wheels or lack of network can block automatic setup.
- Arbitrary VS Code extension execution, cloud accounts, settings sync and iOS simulator are not implemented. Existing VS Code settings/static snippet import remains supported.
- Public GitHub Release, professional marketing README/screenshots and fully tested distribution wait until 1.0, per owner.

## Problem → solution log
| Problem | Fix/design |
|---|---|
| Windows sees USB but mux empty | Separate USB presence / mux / pairing / iOS version checks. Never infer readiness from USBIPD Attached. |
| RX transfer stalled | Flag only a known journal pattern; offer Wi-Fi. No driver change. |
| Pairing advertising but no handshake | Optional restricted firewall permission, reported status, cleanup, timeout. |
| Two discovery choices for same phone | Group identifiers in native state; UI uses generic entries. |
| xtool sits silently waiting | Read bounded streams, show approved progress/diagnostic categories and enforce timeouts. |
| Wireless installation separate from WSL | Build signed IPA in WSL, install through Windows RSD route. |
| Marketplace search only | Explicitly review, download, verify and import supported static content. |
| Repeated terminals | Dedicated GUI actions for the proved flow and isolated missing device tools setup. |

See [hardware baseline](WIRELESS-BASELINE.md) for owner logs summarized without private information, and [marketplace implementation](MARKETPLACE-080.md) for registry trust limits.

## Local verification
- Desktop TypeScript compile, Vite production bundle, 35 JS unit tests passed (including new layout, marketplace/import cases).
- Separate runner extension TypeScript compile and 3 tests passed.
- Separate MCP TypeScript compile and 17 tests passed, including 21-tool protocol and approval confinement. Initial offline install needed an uncached dependency; retry with npm registry completed.
- Chromium renderer smoke tests passed: existing browser demo and onboarding; new settings layout/persistence, mock pairing/discovery/connection and Wi-Fi Run routing; new marketplace review, download/inspection and static snippet lifecycle. These use mock native IPC, not physical hardware.
- Reviewed settings screenshots locally and fixed navigation scrolling. Screenshots are not included as marketing assets; owner requested professional release assets for 1.0.
- Rust toolchain is unavailable in this Linux workspace. Native Rust tests, Windows packaging and real-device tests remain separate. GitHub Actions will exercise these native build gates on the development candidate.
