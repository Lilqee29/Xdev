# Windows development and setup
**Author: ChatGPT (Research agent) — 2026-12-22**

## Run the XDev application

The standalone target uses Tauri 2 and a React/Monaco frontend. A successfully built Windows installer should run with the Windows WebView2 runtime. Installing XDev does **not** install the iOS SDK, authorize an Apple account, pair a device or provision WSL. These are separate prerequisites.

For building XDev from source, follow [Tauri Windows prerequisites](https://v2.tauri.app/start/prerequisites/), including the Rust/MSVC build chain, Microsoft C++ build tools, WebView2, and Node.js for the frontend. The official [Windows installer guide](https://v2.tauri.app/distribute/windows-installer/) covers NSIS setup executables and MSI. A generated installer is not necessarily signed; test installation, uninstallation and real device use before marking the release verified.

## Check the iOS backend

On Windows PowerShell, check WSL and attached devices:

```powershell
wsl -l -v
usbipd list
```

In the specific WSL distro used by the owner:

```bash
swift --version
swift sdk list
xtool --help
```

Do not reconfigure a working environment unnecessarily. If new setup is needed, follow the current [xtool Linux/Windows guide](https://github.com/xtool-org/xtool/blob/main/Documentation/xtool.docc/Installation-Linux.md), the [Swift toolchain installation](https://swift.org/install/linux/) and [Microsoft WSL setup](https://learn.microsoft.com/windows/wsl/install). The owner has reported Xcode archive 27.1 and iOS 27.2.1; this is not a blanket SDK compatibility promise.

If signing is requested, only the human should complete the official tool's setup in their local terminal. XDev must never collect Apple account credentials, one-time codes, pairing secrets or signing keys. No SDK or proprietary archive is distributed in this repository.

## Connect a physical iPhone over USB

If the user already has a working USB path, reuse it. Otherwise follow Microsoft's [Connect USB devices](https://learn.microsoft.com/en-us/windows/wsl/connect-usb) guide to install USBIPD, identify the individual device, share it and attach it to the desired WSL distro. The initial bind may require administrator approval, and the device must be unlocked/trusted. Once attached, Windows cannot use the same endpoint until detached. Do not bind arbitrary USB devices or perform elevated actions automatically.

Inside the project directory, `xtool dev` is the documented first-app build/deploy operation. Verify on the physical phone. See [xtool first app tutorial](https://github.com/xtool-org/xtool/blob/main/Documentation/xtool.docc/First-app.tutorial).

## Optional mirror dependency

Install or update pymobiledevice3 separately on the host that owns the USB connection, using its current [installation guide](https://doronz88.github.io/pymobiledevice3/latest/installation/). If already using pipx, the official docs give:

```bash
pipx install pymobiledevice3
pymobiledevice3 version
```

The official guide also describes uv for isolated CLI installation. Do not override system Python restrictions, download binaries into the XDev installer, or change device services automatically.

For a USBIPD-attached phone, use the WSL installation, not an independent Windows process attempting to access the already-passed-through endpoint. Native Windows pymobiledevice3 instead relies on its host USB mux service and requires an appropriate separately installed device service as documented upstream.

See [Device transports](device-transports.md) for mirroring and the optional wireless pairing investigation.

## Common blockers and next action

- USB attached but xtool cannot see it: confirm correct distro, device trust and USB mux; follow the official xtool troubleshooting references.
- Missing tools: direct the user to the exact official installer, not an embedded credential or elevation prompt.
- Mirror cannot start: check iOS version, Developer Mode, DDI mount, installed pymobiledevice3 command help and local port availability.
- Wireless discovery absent: verify initial paired USB connection, opt-in Wi-Fi setting, local network and WSL multicast support. Do not report wireless deploy success based on discovery alone.
