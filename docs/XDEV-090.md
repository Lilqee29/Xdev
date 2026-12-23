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

## Quiet palette and Settings Studio — third review
Author: ChatGPT · 23 December 2026

The owner requested better color theory, fewer icons and a complete settings experience. This iteration applies neutral graphite surfaces (#101113, #151619, #191b1e, #202226), mineral blue (#8eb9fa) for interaction, and distinct semantic status colors. Optional graphite, sea glass, blue and violet accents are persisted. The main navigation is reduced to Home, Workspace, Extensions and Settings; remaining destinations are reachable through More and the command center. Editor commands move to a labeled overflow menu, with an expanded-toolbar option. Stop is shown only while running; a hidden status bar still appears during an active build.

Settings now cover General/startup, Appearance/visibility, Editor (font, line height, ligatures, minimap, wrapping, whitespace, cursor, scroll, indentation, line numbers, bracket behavior and format on save), Keyboard shortcuts, device deployment, USB, workspace/terminal, integrations and about. Existing imported editor options are edited in place, not duplicated. Shortcut bindings are limited to a validated set of alternate combinations or unassigned; duplicates are rejected, and terminal and modal input are excluded. This is a local native workspace, not a full VS Code settings or extension-host implementation.

### References consulted
- [Apple Human Interface Guidelines — Color](https://developer.apple.com/design/human-interface-guidelines/color/)
- [Apple Human Interface Guidelines — Dark Mode](https://developer.apple.com/design/human-interface-guidelines/dark-mode/)
- [VS Code Settings](https://code.visualstudio.com/docs/configure/settings)
- [VS Code source — settings editor](https://github.com/microsoft/vscode/blob/main/src/vs/workbench/contrib/preferences/browser/settingsEditor2.ts) and [keybindings editor](https://github.com/microsoft/vscode/blob/main/src/vs/workbench/contrib/preferences/browser/keybindingsEditor.ts). Reviewed architecture; no copied code or branding.
- The exact Aya reference was not identified; use neutral-first color principles rather than claiming an Aya-specific reproduction.

### Preview gallery
| | |
| --- | --- |
| ![Quiet workspace](screenshots/090-quiet-editor.jpg) | ![Quiet home](screenshots/090-quiet-home.jpg) |
| ![Editor settings](screenshots/090-quiet-settings.jpg) | ![Keyboard shortcuts](screenshots/090-quiet-shortcuts.jpg) |
| ![Appearance and controls](screenshots/090-quiet-appearance.jpg) | ![Advanced actions](screenshots/090-quiet-menu.jpg) |

Tests: 43 unit tests, compile, production build, quiet workspace/shortcut persistence browser smoke, refined workspace, mocked device capture and terminal. Windows packaging and physical device validation remain separate. Existing editor bundle size warning persists. No dependencies added.

Regression note: mocked signed IPA/reconnect/cancel, file creation and diagnostics, and SourceKit workflow also passed. The older Swift test needed a close_project mock for the existing scratch-workspace transition, and now asserts history preservation. Native Windows and real iPhone are still untested in this version.

## Collaboration and source control
Author: ChatGPT · 23 December 2026

The owner requested teams, Git and GitHub integration. Settings now includes a local team manager (create/delete records, associate GitHub repositories, add/remove member handles and role labels). These are organizational metadata only, not a shared account, invitation or access-control system. No team data is sent to GitHub. Source Control is available from the settings link, More navigation and command center.

The native Git panel uses the installed Git executable for a selected repository root on a Windows drive: explicit trust/inspection, initialization, bounded porcelain status, read-only tracked diffs, stage/unstage individual supported source files, local commit, add an HTTPS GitHub origin when absent, and explicit non-force publish of the current branch to the reviewed origin. No automatic push, fetch, pull, destructive reset or arbitrary shell commands. Existing Git credential helpers and identity/signing configuration are respected. Authenticate in the user's regular terminal (Git Credential Manager or GitHub CLI); XDev never stores or returns tokens. Unsupported or restricted staged files block commit; file paths are confined, and branch changes require a fresh inspection. This is not a secret scanner: users must inspect repository history and verify remote visibility before publishing. Repository hooks/filters may run, so only trust repositories you know. Linked worktrees and WSL-only paths use the terminal for now. GitHub organization membership, invitations, pull requests, clone, fetch/pull, branch management, merge conflicts and shared team synchronization are future milestones.

- [GitHub credential guidance](https://docs.github.com/en/get-started/git-basics/caching-your-github-credentials-in-git?platform=windows)
- [Git remote documentation](https://git-scm.com/docs/git-remote)

### Verification
- TypeScript, 44 unit tests and production build passed.
- Browser mock test passed local team persistence and Git trust, diff, stage, commit, remote, declined/confirmed publication. Quiet workspace regression passed.
- Real Git CLI verified local init, status, stage and commit in a disposable local repository. No network Git operation executed.
- Native Rust source and tests added; this environment lacks Rust, so Windows CI compilation, real Git for Windows, credential helper and publishing acceptance remain pending. No new dependencies.

| Teams settings (mock project) | Source control (mock project) |
| --- | --- |
| ![Teams settings](screenshots/090-teams.jpg) | ![Source control](screenshots/090-git.jpg) |

## Deployment reliability — ChatGPT, 23 December 2026

Settings → Devices & deployment now contains an explicit registration check independent of wireless connectivity. Settings → Help & FAQ explains the owner-confirmed provisioning 409 incident, USB recovery, hotspot and signing questions; the Output Troubleshoot action opens relevant guidance. 47 JS tests, frontend build and mocked browser checks passed. Native Windows and physical-device regression remain pending. See [incident and FAQ](DEPLOYMENT-FAQ.md) and [test log](TEST.md).
