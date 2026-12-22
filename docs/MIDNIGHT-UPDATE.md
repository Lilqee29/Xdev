# XDev 0.1.2 — Midnight workspace and upstream monitoring
Author: ChatGPT (lead agent), UI and upstream agents — 2026-12-22

## Design brief
The owner asked for a modern AI-editor-like workspace, deep black-blue surfaces, pale blue accents and generous spacing inspired by high-end desktop products. This is XDev's own design, not a copy of Antigravity or Apple software: no third-party interface artwork, names, branding or proprietary assets are used. The existing editor, extension manager, local profile, file navigation and setup remain usable.

## Upstream release checks
The Updates screen will check xtool's public GitHub release information and, where available, compare it with a sanitized locally installed version. Release checks are read-only and use fixed URLs; no API keys, GitHub sign-in or Apple signing data are needed. Updates never install software automatically or execute arbitrary downloaded code. Stable and prerelease tracks are distinguished. The native app is required for actual network/version checks; a browser demo cannot pretend to inspect the installed toolchain.

## Test on Windows
1. Open the redesigned workspace; select a file and try Quick Open, Save, and the extension settings.
2. Open Updates; click Check for updates. Confirm the displayed release(s) match the official xtool GitHub release page. Check offline error behavior.
3. Confirm version detection recognizes the installed xtool, or shows an unknown version rather than guessing. If using a WSL UNC workspace, verify the version is read in its selected distribution.
4. Opt into periodic checks, then leave the page; verify automatic checking stops. Review the upstream release notes and installation instructions before manually changing your existing signing/build setup.
5. Continue the phone test checklist separately. This design/update iteration does not implement wireless deployment or screen control.

## First-run onboarding and verified download staging
The owner also requested smart setup with a chosen installation location. XDev opens the Setup wizard on first native launch, automatically probes the current/default WSL distribution, marks detected tools as skipped, and lets the user choose a destination folder for a missing xtool AppImage. The wizard fetches current stable public GitHub metadata, verifies the published SHA-256, preserves existing files, and reports a staged file. It does not execute the download, change PATH or install system packages. The user controls activation in WSL using the official instructions. SDK setup, Apple login, additional system packages and USB trust remain separately guided, not automated. Browser demo never fetches or inspects local tools.

## Preview screenshots (actual rendered browser tests)
The editor and updates views are from the real production browser bundle; the onboarding tools screen uses a mocked native tool detection result for UI verification only, not a physical WSL download.

![Midnight workspace](screenshots/midnight-editor.jpg)

![Onboarding tools step, simulated detection](screenshots/midnight-setup.jpg)

![Upstream release checker browser demo](screenshots/midnight-updates.jpg)

## Verification
The final TypeScript compile, 15 root JavaScript tests, three separate VS Code extension tests, and Vite production build passed. Three production Chromium smoke scripts passed: editor/profile/extensions, focused snippet insertion, and native-mocked onboarding/update flow. No page errors or external browser requests. The mocked onboarding test confirms first-run scan, existing-tool skip, missing-tool stage command wiring, completion flag persistence and release comparison UI; actual native IPC, HTTPS release download, WSL detection and installed app restart are not independently tested here. Native Rust unit checks and the new Windows installer depend on CI. The official live GitHub release endpoint was inspected separately; it returned a published stable x86_64 AppImage with SHA-256 metadata at verification time. No downloaded CLI was run.
