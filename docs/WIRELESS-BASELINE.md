# XDev — owner-confirmed hardware baseline
Author: ChatGPT · 22 December 2026

This is evidence from the owner's actual Windows 11 / Ubuntu WSL / iPhone 13 testing. It is not a claim that the 0.8.0 GUI has been tested. Private device addresses, identifiers, pairing codes and record locations are deliberately omitted.

## What went wrong
- Apple's Windows mobile-device service could run while its usbmux list was empty. MTP storage visibility did not prove a usable development connection.
- An incompatible libusb-win32 driver was removed by the owner; the Apple USB driver recovered but mux access was intermittent.
- USBIPD bind/share and WSL attach initially worked. Linux `lsusb` found the phone; `idevicepair validate` and `ideviceinfo` initially passed.
- A later xtool run waited without meaningful output. USBIPD still reported Attached and lsusb still listed Apple USB, but idevice_id showed zero devices. Restarting usbmuxd and reattaching did not restore it; journal evidence included RX transfer stalled and lockdown error -8.
- Wireless discovery worked, but the phone's initial pairing attempt never reached the Windows host. A temporary inbound TCP rule on the selected private Wi-Fi interface restricted to LocalSubnet fixed the pairing handshake.
- After successful one-time pairing, the owner removed that temporary rule. A classic wireless TCP tunnel then started successfully without it. IPv4 and IPv6 discovery entries were the same phone.

## What worked, in order
| Layer | Evidence | Result |
|---|---|---|
| WSL Swift build | Existing XdevCounter built successfully | PASS |
| USB transport | Paired initially; later mux dropped while USB was still visible | INTERMITTENT |
| Device-initiated wireless pairing | Pair-host completed, local record saved by pymobiledevice3 | PASS |
| Wireless tunnel | Classic tunnel reported TCP and RSD endpoint | PASS |
| Developer services | Read-only DVT device information returned hardware/network JSON | PASS |
| Signed application | xtool dev build --sign --ipa; build 1.87s; provisioning/signing 100% | PASS |
| Wireless install | 198 KiB IPA uploaded; Verify/InstallComplete; installation succeeded in about 5 seconds | PASS |
| App launch and counter behavior | Owner still needs to confirm on-device | PENDING |
| Reconnect after network sleep/reboot | No evidence yet | PENDING |
| XDev 0.8.0 GUI | New source integration separate from proven CLI baseline | PENDING |

## Reproducible command reference (developer documentation, not the normal GUI workflow)
Only if reproducing outside XDev. Use an existing supported Windows pymobiledevice3 (the owner had 11.82.0) and working WSL xtool signing account. No PIN, Apple credentials or pairing material may be shared or committed.

1. With iOS 27+ Developer Mode enabled and the PC/phone on the same trusted private network, advertise `pymobiledevice3 remote pair-host --name XDev --port 49160 --timeout 300`. If needed, allow only inbound TCP 49160 on the actual private Wi-Fi interface with RemoteAddress LocalSubnet, with explicit administrator approval. Pair on phone under Settings > Developer > Paired Macs, confirm the phone passcode locally, then enter the host's one-time code. Remove the temporary firewall rule.
2. Keep the cable disconnected. Open a classic tunnel via `pymobiledevice3 remote start-tunnel -t wifi`, selecting the phone's IPv4 endpoint if prompted. Preserve the running tunnel; current RSD address and port are dynamic.
3. Read-only validation: `pymobiledevice3 developer dvt device-information --rsd ADDRESS PORT`.
4. In the actual project directory in WSL: `xtool dev build --sign --ipa`. It emits the signed IPA path. Existing Apple authentication must be valid; no attempt to access the credentials.
5. On Windows: `pymobiledevice3 apps install PATH_TO_IPA --rsd ADDRESS PORT`. Verify installation completion and manually confirm launch.

## Product implications
Normal GUI operation must own the process lifecycle, distinguish pairing/discovery/connection/installation/launch, never infer success from a USB node or a running process, preserve existing tools, avoid repeating pairing, and report recoverable failures without exposing identifiers or secrets. Wireless is not guaranteed stable just because it avoids a cable; sleep, network changes, VPNs and firewall can interrupt it.

References:
- https://github.com/doronz88/pymobiledevice3/blob/master/docs/guides/ios17-tunnels.md
- https://github.com/doronz88/pymobiledevice3/blob/master/docs/guides/cli-recipes.md
- https://github.com/xtool-org/xtool/blob/main/Sources/XToolSupport/DevCommand.swift
- https://learn.microsoft.com/windows/wsl/connect-usb

External utility distribution: [pymobiledevice3 11.82.0 on PyPI](https://pypi.org/project/pymobiledevice3/11.82.0/) (GPL-3.0-or-later). XDev does not include that package in its installer; the user may approve a separate installation. The app preserves any detected working CLI and can create an isolated per-user Python environment for the missing tool. Python 3.13/3.14 is a deliberately conservative installation requirement; existing compatible CLI installations are accepted regardless of their Python version. The pinned top-level package is fetched from PyPI, not a fully locked or independently hash-pinned dependency set.

## December 23, 2026 — owner follow-up
- The owner reported that the 0.8.1 GUI connection/run workflow succeeded on their phone.
- The owner also confirmed deployment workflow worked using an iPhone hotspot. This is separate from the home-network result; a conventional router is not a requirement for every successful session.
- Hotspot reconnection after sleep, network changes, sustained transfer, different phones and first-time pairing over hotspot are not yet independently tested.
