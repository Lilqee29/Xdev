# XDev 0.9.0 — Refined workspace
Author: ChatGPT · 23 December 2026

## Design direction
The owner's eight-page design reference calls for minimal desktop split views, file/change review, searchable settings and device preview. XDev uses those general interaction principles and an original graphite/ice-blue identity. No branded assets or pixel-for-pixel reproduction are used. The draft identifies XdevP, but the owner requested this work on XDev.

## Implementation
- Home dashboard with current workspace, local recents, environment state and recent managed session events. No invented statistics or cloud account.
- Command center (Ctrl+Shift+P) for routes, real actions and indexed project filenames; existing quick open and scoped project content search remain separate.
- Files/Changes navigator: lists unsaved and external modifications, opens local read-only diff with unified/side-by-side view or the existing explicit external conflict workflow. Not Git history.
- Dedicated titlebar panel toggles; preserved keyboard/pointer resizing, terminal continuity, Run/Build/IPA and device connections.
- Searchable Settings sections; persisted density, accent and navigation label preferences, safe reset; About page links to existing documentation and setup. Existing profile is local, not an external account.
- Device inspector with capture timestamp, fit/full size and clear actions, honest status. Existing capture consent, local blob disposal and native wireless pipeline unchanged.
- Original interface stylesheet, calmer contrast, fewer borders and labels, more visible focused controls; existing Monaco Swift theme adjusted. No extra dependencies or native executable commands.

## Verification
- Previous baseline: owner verified screenshot capture over wireless on real iPhone (23 December). Owner also verified Wi-Fi/hotspot deployment.
- 0.9 requires its own Windows installer and physical regression; simulated browser coverage is not physical validation.
- Test plan: home, recents and reopen; search via Ctrl+Shift+P; persisted appearance; Files/Changes; unified and split diff; panel controls; terminal continuity; connection and screenshot recheck; compact window; existing build/cancel/IPA.
- Current limitations: no live streaming, remote touch, cloud account, executable extension host, actual Git history, full application light theme or automatic prerequisite installation guarantee. These are separate milestones, not fake controls.

## Screenshots
Actual local production browser demo captures. No native device or network service is accessed.

| | |
| --- | --- |
| ![Home dashboard](screenshots/090-home.jpg) | ![Workspace](screenshots/090-editor.jpg) |
| ![Settings](screenshots/090-settings.jpg) | ![Appearance](screenshots/090-appearance.jpg) |
| ![Changes navigator](screenshots/090-changes.jpg) | ![Read-only diff](screenshots/090-diff.jpg) |
| ![Command center](screenshots/090-command-center.jpg) | ![Welcome](screenshots/090-welcome.jpg) |

## Problem encountered and correction
The local diff browser test exposed a Monaco error when closing the comparison: the React wrapper disposed the text models before detaching them. Both local and external change views now own their comparison models through SafeDiff, detach the models, dispose the widget, then dispose the models. This keeps comparison content in memory only.

## Local test results
- PASS: TypeScript compile, 41/41 unit tests, production Vite build.
- PASS: browser Home, command center, settings search and filters, appearance persistence/reset, Files/Changes, unified/split diff, panel controls and 900 × 650 viewport.
- PASS: mocked native screenshot consent, response, clear, failure and disconnect; terminal creation, keyboard input, switching and retention; deployment/IPA stage routing and cancellation; connection/panel settings; external change discovery, conflict review and stale-save rejection.
- No new third-party dependencies. Vite retains its existing large editor bundle warning. No physical Windows/iPhone test or installer claimed for 0.9.0 until CI and owner verification.

### Additional interface captures
| | |
| --- | --- |
| ![Setup](screenshots/090-setup.jpg) | ![Extensions](screenshots/090-extensions.jpg) |
| ![MCP](screenshots/090-mcp.jpg) | [Return to project README](../README.md) |

## Studio refinement — second design review
Author: ChatGPT · 23 December 2026

Following the owner's feedback that the first preview did not yet feel premium, this pass prioritizes a calmer, more deliberate original XDev interface: inset work surfaces, icon-first navigation with optional labels, grouped editor controls, quieter graphite surfaces, larger code line spacing and a redesigned project launcher. Existing files, terminal, device capture and settings controls are retained. The default navigation label choice is now off; saved preferences are respected.

| New Studio preview | First design iteration |
| --- | --- |
| ![Studio workspace](screenshots/090-studio-editor.jpg) | ![Initial workspace](screenshots/090-editor.jpg) |
| ![Studio home](screenshots/090-studio-home.jpg) | ![Initial home](screenshots/090-home.jpg) |
| ![Studio settings](screenshots/090-studio-settings.jpg) | ![Initial settings](screenshots/090-settings.jpg) |
| ![Studio welcome](screenshots/090-studio-welcome.jpg) | ![Initial welcome](screenshots/090-welcome.jpg) |

These are local browser demo captures, not simulated native-device success. Native commands were not changed. The 0.8.5 release remains separate; Windows installer and physical regression still require verification.
