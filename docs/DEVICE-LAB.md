# XDev 0.6.0 — Device Connection & Reliability
Author: ChatGPT — 22 December 2026

## Problems encountered and changes
- Windows driver recognition and File Explorer storage visibility did not guarantee Apple usbmux access. Device Lab now reports host mux, USBIPD ownership, WSL USB visibility, WSL mux process and optional idevice_id count separately. Only counts, BUSID and vendor/product ID are displayed; no pairing records or UDIDs are read.
- USBIPD ownership can prevent Windows access while WSL owns USB. Explicitly confirm an attach/return action. The app verifies the current bus entry and does not automatically bind, unbind, change drivers or restart services. Desktop attach/detach refuses active desktop jobs. External MCP/terminal jobs are not coordinated; stop those yourself.
- Intermittent device loss: optional 15-second refresh flags a transition from detection to loss. Probes may take longer; overlapping UI scans are skipped. No background reconnect.
- Swift worked via manually installed symlinks but noninteractive WSL PATH could miss Swiftly. Commands now prefer existing PATH; otherwise recognize exactly one numeric system installation under /opt/swiftly/toolchains and verify Swift. This does not edit PATH, symlinks, packages or Swiftly defaults. xtool child processes still need a working PATH; user-local or multiple toolchains require local configuration.
- Native Swift scratch formatting incorrectly shared browser-demo rejection. Scratch now uses default WSL and does not require the last project.
- MCP attach returned success despite missing lsusb/usbmuxd; corrected and rechecks USBIPD state. Both host and WSL device probes run if installed. Normal bracketed provisioning percentage lines are no longer signing errors. Generated xtool directories are omitted from workspace listings.
- Known limitation: device checks use the default WSL distribution in Desktop Device Lab; MCP can explicitly select a distribution for attach. Multiple matching iPhones with identical vendor/product IDs cannot be uniquely distinguished by lsusb; check one at a time.
- Not implemented: screenshot transport correction, AirPlay/mirror, automatic driver repair, wireless install, authenticated device deployment verification. No physical Windows host or phone was used for this source update.

## Retest (one iPhone, unlocked, known-good cable)
Record PASS / FAIL / BLOCKED for each row, plus the redacted summary on failure.
| ID | Action | Expected | Result |
|---|---|---|---|
| D1 | Install verified 0.6.0 CI artifact, open Setup → Connect | Version 0.6.0 and USB Connection Lab | ☐ |
| D2 | Scan while USB cable disconnected | No phone; no fake success | ☐ |
| D3 | Connect unlocked iPhone, accept Trust if asked, scan with WSL detached | USBIPD and Windows mux shown separately | ☐ |
| D4 | If host mux is empty, compare with Apple Devices/iTunes and local PowerShell verbose mux command | Record host results; do not remove drivers | ☐ |
| D5 | After manual sharing if needed, attach to WSL with consent | Attached state, WSL USB detected; verify mux and optional device count | ☐ |
| D6 | Enable monitor, unplug and reconnect | Loss reported, no auto-attach | ☐ |
| D7 | Reattach and open known Hello project, Build only, then Run | Successful build and launch on iPhone | ☐ |
| D8 | Stop all device operations, return to Windows | Ownership no longer Attached; independently check Windows mux | ☐ |
| S1 | Setup Swift scan, SDK check, Check Code and SourceKit-LSP | Real toolchain detected or precise failure | ☐ |
| S2 | Create Swift scratch containing `let x=1;print(x)`, Format then Run script | Swift formatter changes spacing; output 1 | ☐ |
| M1 | Restart MCP 0.2.1, list devices before/after ownership switch | No false successful attach; no automatic bind | ☐ |
| M2 | Run a known build, compare diagnostics | Provisioning percent is not a failure; genuine errors remain | ☐ |
| M3 | Try screenshot only after host mux and pairing pass | If unsuccessful, record blocked; not fixed by this release | ☐ |

Useful local commands: `usbipd list`, `pymobiledevice3 -v usbmux list`, `wsl --exec lsusb`, `wsl --exec pgrep -x usbmuxd`, `wsl --exec idevice_id -l` (optional package). Do not share raw device identifiers or pairing material. Do not remove drivers based on a single failed probe.

References: [Microsoft USBIPD/WSL](https://learn.microsoft.com/windows/wsl/connect-usb), [Swift installation](https://swift.org/install/linux/), [pymobiledevice3](https://github.com/doronz88/pymobiledevice3).

## Local verification
Desktop TypeScript compile, production Vite build, and all 28 desktop tests passed. Focused MCP parser, workspace and xtool TypeScript compilation and 12 tests passed using existing Node types. Full MCP SDK protocol tests, Rust tests, Windows packaging, native IPC, and physical-device tests require CI or the owner’s PC. The Vite build still warns about large Monaco chunks.
