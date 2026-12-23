# XDev 0.8.5 — Device snapshot and terminal continuity
Author: ChatGPT · 23 December 2026

## What changed
- The existing device panel can capture one screenshot of the currently verified wireless iPhone. The native backend calls the existing pymobiledevice3 DVT screenshot command against exactly the managed target. Each capture requires explicit approval; no capture loop.
- The image is a bounded PNG (16 MiB, maximum 20 million pixels), returned using Tauri's binary IPC, shown as a local in-memory object URL. Clear, disconnect, change connection mode, hide device panel or leave workspace to discard the displayed image. No screenshot is uploaded, recorded in logs or stored in project history.
- The CLI requires a file output, so XDev uses a newly created temporary directory and removes it during normal completion. An OS crash or forced process termination can leave a temporary image; avoid capturing private content.
- Capture reserves the native session; other project/deployment/connection operations are blocked until the bounded operation finishes. No arbitrary destination path or device selection is accepted.
- The workspace remains mounted when navigating between application pages. Existing terminal views, selected terminal and already-rendered scrollback remain in memory. Terminals continue draining bounded native output while hidden; no transcript persistence. The terminal still has a finite 2,000-line scrollback and process-close semantics.
- No visual redesign and no new dependencies. Only the local blob image source was added to the existing CSP.

## Verification
- 0.8.4 Windows CI passed, including Rust tests and installer packaging (run 51197766519).
- PASS: 39/39 frontend unit tests, TypeScript compile, production Vite build, and five mocked-IPC browser tests (device screenshot, terminal continuity, settings, deployment recovery, recent projects). An overlapping phone placeholder found by the test was fixed by allowing device panel scrolling instead of shrinking the controls. Physical-device validation is separate.
- Native PNG header/dimension test added; full decoder validation remains in the WebView.

## Manual acceptance — owner
1. Open a non-private test app (e.g. counter), use Wi-Fi and connect in Settings. Open the device panel and click Capture screen. Approve. Compare the image with the actual phone.
2. Change the counter and capture again; verify the image changes. Clear and ensure the image is removed. Disconnect and verify it is removed again.
3. Test both home Wi-Fi and hotspot. Verify the app does not automatically pair or capture. If the CLI reports a developer image/service issue, record only a redacted error; do not share screenshots of private content.
4. Open an integrated terminal, run a simple echo command, navigate to Settings, return to Workspace and verify earlier scrollback and the same shell are present.
5. Native Windows WebView binary IPC and device capture remain hardware gates. No live stream, touch control, USB screenshot or persistent transcript is claimed.

## References
- https://doronz88.github.io/pymobiledevice3/guides/cli-recipes/ (DVT screenshot syntax)
- https://v2.tauri.app/develop/calling-rust/ (binary IPC response)
