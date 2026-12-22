# XDev 0.8.2 — ChatGPT (GPT-6.2) · December 22, 2026

## Owner baseline
The owner confirmed 0.8.1 Run/setup worked on real hardware. Keep 0.8.x for reliability; reserve 0.9.x for full UI/UX refinement and public releases for 1.0.

## Changes
- Missing xtool can be fetched with SHA-256 verification, then separately activated into the selected WSL user's ~/.local/bin. The fixed Python helper verifies the copied bytes and mode, does not overwrite existing destinations, refuses root/linked directories, and does not change PATH. It requires WSL Python 3; XDev resolves a verified user-local installation even if WSL PATH has not refreshed; ordinary external shells may still need PATH configuration. If AppImage support is absent, the UI gives a recovery message. Download selection is preserved in native memory only until activation or restart.
- Setup prompts: open fixed official WSL, Swift, xtool and Apple download URLs, select the existing .xip and translate its WSL path, and explicitly launch the official interactive xtool setup in a separate console. No account data is captured, no automatic authentication, no Xcode redistribution. The current upstream guide lists Xcode 27.1; check the guide for the installed xtool's required version. No automatic Swift/WSL installation yet (system reboot/admin and distro-specific requirements).
- WSL environment check executes a command in the selected distribution; a mere WSL status is not sufficient. During Run, after IPA build, check that the original managed wireless target is still active before attempting installation. If installation fails, report that the IPA remains and do not silently repeat a device mutation.
- General workspaces accept more plain text languages (C/C++, C#, Java, Go, Ruby, PHP, SQL, XML, PowerShell, Kotlin, Vue/SCSS) and common build files. Managed iOS Run requires Package.swift + xtool.yml; use the interactive terminal for other build systems. The desktop and MCP file allowlists remain bounded. This is not a multi-root or arbitrary-extension runtime.
- Original monochrome geometric XDev application icon, no Apple or X/Twitter asset or copied logo. Includes desktop tile, installer and in-app icon.

## Comparison and gaps
- [xtool upstream installation](https://xtool.sh/documentation/xtool/installation-linux/): Swift, Linux prerequisites, verified AppImage, interactive xtool setup, Apple-authenticated Xcode archive. XDev wraps the flow and preserves that trust boundary.
- [VS Code WSL](https://code.visualstudio.com/docs/remote/wsl): separates Windows UI from WSL tool execution. XDev uses this principle; future work includes explicit distro selection, path compatibility and preflight checks per workspace.
- [Zed windows/projects](https://github.com/zed-industries/zed/blob/main/docs/src/windows-and-projects.md): multiple independent roots/projects and context. XDev currently has a single active native root; future work must provide per-workspace native state and terminal ownership before adding multi-root.
- [Tauri WebView](https://v2.tauri.app/reference/webview-versions/): uses the OS webview. A small compressed installer is expected; WSL, Swift, Xcode archive, extracted SDK and caches are external, often many GB. Do not inflate installer just for size.

## Reliability priorities before 0.9
1. Clean Windows VM: WSL missing, distribution uninitialized, Swift missing, missing xtool, blocked GitHub, interrupted download, alternate install location/paths with spaces, missing Python, and insufficient disk space. Verify existing installations are skipped.
2. Confirm SDK path selection, external console prompts and recheck. Verify free/paid signing with owner consent; never record secrets. Check Xcode version/SDK compatibility and provisioning expiry with real device.
3. Wi-Fi: unplug USB, connect and install, sleep/wake PC and phone, hotspot (unverified), switch networks, disconnect during build/install, cancel. No silent retries or duplicate installs. USB stability remains unresolved.
4. App lifecycle and build timeouts: currently stopping local WSL wrapper may not terminate all Swift children. Add tested process-tree cleanup for future reliability.
5. Native filesystem: verify external edits, read-only folders, path limits, symlink/junction refusal; atomic cross-process save and multi-root workspace isolation remain open.
6. Real Open VSX installation, snippets, MCP parity; full executable extension host remains deferred.
7. Actual clean install and signed-device smoke must pass before any public 1.0 release.

## Retest with 0.8.2
Keep the existing configured PC untouched: open setup, scan, verify xtool shows Skipped, open Setup prompts, confirm Apple link and choose an existing archive (no need to re-run signing). Then build and run wireless. Open a different ordinary folder and check syntax highlighting, file creation and terminal cwd; managed iOS Run must be disabled.
For missing xtool use a disposable fresh WSL distribution. Fetch to a Windows directory, activate, recheck CLI (or follow the PATH guide), download from Apple, choose the archive and complete xtool setup in separate console. Do not reset the working pairing or credentials to test.

## Local checks
Desktop TypeScript compile, production build and 36 unit tests passed; MCP compile and 17 tests passed. Python activation helper passed two isolated Linux unit tests. Onboarding browser smoke passed with mocked IPC including activation and prompt actions. Native Windows installer and actual clean WSL activation are separate gates.
