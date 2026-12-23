# XDev — 0.9 UI/UX handoff
Author: ChatGPT · 23 December 2026

The owner will provide reference pages. 0.8.x builds functional capabilities; 0.9 is reserved for an original visual/interaction redesign. The 1.0 public release is separate.

## Existing page inventory
| Surface | Functional baseline | UI/UX acceptance |
|---|---|---|
| Workspace | project history, file tree, tabs, check/format, diagnostics, Run / Build / IPA, scratch, resize controls | visible active workspace, clear primary action, useful empty states, distinguish scripts from iOS app workflows |
| Output | protected managed output, stage/elapsed status, user terminals and sessions with memory-only scrollback across navigation, problems/references | draggable height, clear stage and cancellation, terminal sidebar, keyboard navigation |
| Settings | connection, workspace layout, editor, profiles, integrations | grouped sections, predictable navigation, explain missing/verified states |
| Onboarding | environment detection, tools and locations, prompt setup, USB/Wi-Fi | preserve existing working installation, meaningful progress, skip only verified prerequisites |
| Devices | USB ownership, wireless pairing, discovery, reconnect, service verification, approved single-frame wireless screenshot | separate paired/connected/installed/launched states, no repeated pairing loops |
| Extensions | Open VSX search and reviewed compatible snippets, import settings | clearly distinguish installable packages from unsupported executable extensions |
| MCP | configuration guide and copyable prompts | simple client setup, version support, troubleshooting without credentials |
| Updates | xtool check, staged activation | show current vs candidate version, review/download/activate distinctions |
| Profile | local preferences | clear local-only versus external-account/signing boundaries |
| Releases / progress | candidate notes | remain truthful; 1.0 public-facing release page is a later milestone |

## Missing functional acceptance gates before 1.0
1. Windows clean install with no prerequisite tools, including interrupted installation and reboot.
2. Wireless reconnection after sleep/reboot, network switching and multi-device selection; USB mux recovery.
3. Build/installation/launch failure handling, native process cancellation and WSL descendant cleanup.
4. Save/reopen project and restore editor metadata; crash recovery design before persisting any private unsaved source.
5. Native interactive terminal and scrollback across navigation, trusted extension support, MCP regression.
6. Validate the new single-frame wireless screenshot; live app preview / touch control remain separate hardware feasibility and supported transport.
7. Public documentation, screenshots, release artifacts and security/privacy review at v1.0.

## Design constraints
Deep black/blue with light blue accents, comfortable spacing, legible code, original XDev branding. Do not copy a proprietary interface or assets. Keep Tauri; no Electron migration. Preserve all proven actions and explicit permissions. Reference pages can guide hierarchy and interaction without exact duplication.
