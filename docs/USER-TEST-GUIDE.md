# XDev 0.5.0 + MCP 0.2.0 — Manual Test Guide

Everything that can be tested headlessly (automated unit/security/protocol tests + live `xdev-mcp 0.2.0` + WSL `Swift 6.4.3` + `xtool 1.26.0` build) has already been verified. Use this short guide for the remaining **desktop UI**, **workspace sync**, and **physical iPhone** tests in your Real Testing Lab HTML.

## Already Verified (mark Pass in HTML)
- `I01`, `I02`: `0.5.0` Windows installer (`51047829101`) downloaded, hashed, and installed (`AppData\Local\XDev\xdev.exe`).
- `M01`–`M13`: All 13 MCP tests passed live against `xdev-mcp 0.2.0`.
- `V01`: `pymobiledevice3` check verified (`available: false`, `connectedCount: 0` — mark Blocked for hardware discovery until `pymobiledevice3` is installed).

---

## Step 1: Finish Onboarding & Editor Checks (`I03`–`I07`, `E01`–`E12`)
1. Open **XDev** (`xdev.exe`).
2. Go to **Setup** → click **Check setup** (`I03`–`I04`). Confirm **WSL**, **Swift**, **iOS SDK**, **xtool**, and **USB passthrough** are green.
3. Open **Profile** (`I06`): set alias `XDev Tester`, change font size/minimap, restart XDev, confirm settings persist.
4. Open **Updates** (`I07`): click refresh and confirm release info loads without auto-installing.
5. Open `C:\Users\YourName\Documents\XDevQATest` (`E02`–`E12`):
   - Test `Ctrl+P` (`E04`), **Format** on `ContentView.swift` then Undo (`E06`), bundled snippets (`E07`), multi-tab dirty switch (`E10`), `Ctrl+Shift+F` search + split (`E11`), and creating `../Outside.swift` (`E12` — must be rejected).

## Step 2: Diagnostics, SourceKit & Scratch Runner (`S01`–`S10`)
1. Open `Sources/XDevQATest/ContentView.swift` → click **Check code** (`S01`), introduce `let answer =` → **Check code** (`S02`), fix and re-check.
2. Click **Connect SourceKit** in the bottom-left (`S05`–`S07`, `S10`): test completion, hover, definition, and a semantic error (`let count: Int = "wrong"`).
3. Click **`</> Scratch file`** (`S08`–`S09`): paste `let result = 6 * 7; print("QA RESULT: \(result)")`, click **Run script**, and verify `QA RESULT: 42` appears in **OUTPUT**.

## Step 3: XDev ↔ MCP Sync (`C01`–`C07`)
1. Keep `Sources/XDevQATest/ContentView.swift` open in XDev.
2. Ask your MCP client (with `xdev` loaded) to change `"XDev QA"` to `"XDev QA Sync"` in `ContentView.swift`.
3. In XDev, verify the **external change banner** appears (`C01`), click **Review changes** → **Use disk version** (`C02`).
4. Type an unsaved edit in XDev, have MCP edit the file again, click **Review changes** → **Keep editor version** → **Save** (`C03`), and test **Build** while an external change is unresolved (`C07` — build must be blocked until resolved).

## Step 4: Physical iPhone via USB (`D01`–`D08`)
1. Connect your iPhone via USB, unlock it, enable **Developer Mode**, and tap **Trust** (ensure USBIPD attaches it to WSL if needed).
2. In XDev with `XDevQATest` open:
   - Click **Build** (`D02`) → confirm `Build complete!`.
   - Click **Run project** (`D03`) → confirm the **XDev QA** app launches on your iPhone.
   - Tap **Tap test** 3 times (`D04`) → confirm `Count: 3`.
   - Unplug USB, click **Run project**, reconnect USB, and retry (`D07`).
3. Ask MCP to run `xdev_run` with your approval (`D08`) and confirm the app launches on your iPhone.

## Step 5: Optional Device Preview (`V02`–`V09`) & Sign-off (`R01`–`R04`)
1. Only if you want `V01`–`V05` screenshots/mirroring: install `pymobiledevice3` on the USB host (`pip install pymobiledevice3`), then test `xdev_device_status` (`V01`) and `xdev_screenshot` (`V02`–`V03`).
2. Restart XDev (`R01`), repeat one full edit → check → build → run loop (`R02`), and click **Export report (.md)** in your Real Testing Lab HTML (`R03`).
