# USB, Wi-Fi and screen mirroring
**Author: ChatGPT (Research agent) — 2026-12-22**

## What each transport actually does

| Transport | App install/launch | View/control | Status for XDev |
| --- | --- | --- | --- |
| USB passthrough + usbmuxd + xtool | Intended baseline | Separate viewer needed | Hello World success reported by owner |
| Wi-Fi lockdown (mobdev2) | Some device services; xtool install interoperability unproven | Separate developer tunnel/viewer needed | Experimental |
| netmuxd | Candidate USB/network mux for xtool integration | Does not itself render screen | Investigate only |
| pymobiledevice3 local browser viewer | Not an xtool replacement | Screen/keyboard/touch, iOS 27+ | Manual USB proof required |
| AirPlay / UxPlay | No | Screen/audio only, not remote device control | Optional fallback, untested |

## A. USB: known baseline

The [xtool installation guide](https://github.com/xtool-org/xtool/blob/main/Documentation/xtool.docc/Installation-Linux.md) uses WSL and usbmuxd. Start with the user's already functioning USB path. USBIPD shares the USB endpoint with WSL, which means Windows applications cannot use that endpoint simultaneously while it is attached. Keep pairing records with the originating device library; never import credentials into XDev.

See [Windows setup](windows-setup.md) for user-managed steps.

## B. Wireless: two separate tests

The [pymobiledevice3 protocol documentation](https://doronz88.github.io/pymobiledevice3/internals/idevice-protocol-layers/) describes enabling Wi-Fi lockdown after pairing over a cable. If the owner consents, on the host that owns the USB connection:

```bash
pymobiledevice3 lockdown wifi-connections on
```

With the previously trusted device and PC on the same local network, disconnect the cable, then test discovery:

```bash
pymobiledevice3 bonjour mobdev2
```

A successful discovery only means a service announcement was found. To validate a trusted connection, use the read-only lockdown service (check the exact installed version's CLI help first):

```bash
pymobiledevice3 lockdown info --mobdev2
```

This output includes private device identifiers, so run locally only and do not paste it into a public issue or commit. Where discovery cannot cross the WSL network, the documented `--mobdev2-host HOSTNAME` option for lockdown can test a known private address. Enter it locally; never log the address.

The [network-stack guide](https://doronz88.github.io/pymobiledevice3/latest/guides/network-stacks/) notes that recent iOS 27.2 devices require a continued heartbeat on Wi-Fi; multiple service-holding clients on the same host may interfere. XDev should serialize or share long-lived device sessions and avoid assuming discovery establishes an install or preview capability. Show USB as the reliable fallback, and mark wireless ready only for the capability actually tested.

[Microsoft WSL networking](https://learn.microsoft.com/en-us/windows/wsl/networking) documents multicast support in mirrored mode on supported Windows 11 installations. NAT/multicast isolation can prevent Bonjour discovery. Changing network mode is the owner's explicit decision, not an automatic setup action. Never disable a firewall or widen inbound policies to make discovery work.

## C. Native screen viewer

Official [screen-mirroring guide](https://doronz88.github.io/pymobiledevice3/latest/guides/screen-mirroring/) requires a physical device running iOS 27+, Developer Mode enabled and a mounted developer disk image; quit any foreground camera/microphone app first. Start over the known working USB path:

```bash
pymobiledevice3 mounter auto-mount
pymobiledevice3 developer core-device display serve-web
```

Open `http://127.0.0.1:8080/` on the same computer. Stop the viewer with Ctrl+C. The browser decodes the video and sends touch, keyboard and supported button input. Verify the viewer independently before embedding it; WebView2 HEVC/WebCodecs support must also be tested.

Keep the viewer loopback-only. Do not expose it on the LAN by binding to all interfaces: access to this endpoint can include control of a real phone. XDev should never accept arbitrary remote viewer URLs or bypass certificate checks. If selecting a different local port is necessary, the [CLI reference](https://doronz88.github.io/pymobiledevice3/latest/cli/developer/#core-device-display-serve-web) documents `--http-port`, `--bind` and the default port. Other CLI versions may differ.

**Important:** the current `serve-web` reference lists RSD/tunnel/userspace selectors but not the Wi-Fi lockdown selector `--mobdev2`. Do not invent a wireless viewer command by appending that flag. A wireless developer tunnel or compatible mux needs its own proof. See [iOS tunnel docs](https://doronz88.github.io/pymobiledevice3/latest/guides/ios17-tunnels/).

## D. netmuxd and AirPlay

[netmuxd](https://github.com/jkcoxson/netmuxd) is an alternative usbmuxd implementation with USB and network support. It is not necessarily a drop-in for this exact xtool/WSL setup. Its Windows driver/service options can disrupt Apple Mobile Device Service or change drivers; do not install/replace those services, elevate, or modify drivers automatically. Test separately with owner approval. Review its LGPL-2.1 licensing before any future distribution.

[UxPlay](https://github.com/FDH2/UxPlay) is a GPL-3.0-or-later receiver for Apple's mirroring/audio protocol, with Windows support described in its README. If a separate user-installed receiver works, the user can choose it from iPhone Screen Mirroring. This is display/audio only for XDev — no app installation or touch automation. A separate display window is sufficient for the first fallback test. Do not bundle this tool or assume iOS 27 compatibility before a real test.

## Next transport decision

1. Confirm local pymobiledevice3 viewer through USB.
2. Discover and read a trusted phone over Wi-Fi while unplugged.
3. Prove an independent signed deployment route over that wireless transport.
4. Prove controlled wireless screen preview; reconnect after Wi-Fi loss.
5. Keep each unavailable capability clearly labeled until manual tests pass.
