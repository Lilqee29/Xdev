# XDev 0.1.1 — Personal workspace
Author: ChatGPT (lead agent), with extension and profile agents — 2026-12-22

## Changes
- Extensions page: six bundled features with search, enabled-only filter and activation controls. These are native Monaco contributions and original Swift snippets, not arbitrary plugins or VSIX packages.
- Profile page: optional local display name, font size, editor theme, word wrap and minimap. Preferences and enabled extensions persist in very small, validated WebView localStorage. Reset returns the profile, preferences and extension choices to defaults. No account login, cloud database or secret storage was added.
- Quick Open: Ctrl+P or Find file, filter existing project paths, choose with arrow keys/Enter or click, close with Escape. Unsaved changes retain the existing discard confirmation.
- Explorer refresh enumerates the currently selected root through the existing restricted workspace scanner; it does not open a new root, spawn commands or access arbitrary file paths.
- Bumped desktop and NSIS package version to 0.1.1; kept the application identifier stable for existing installations.

## Security and architecture decisions
No Electron, third-party plugin execution, remote marketplace requests, Apple credentials, GitHub tokens, user paths, or project contents are stored by the local profile system. Apple signing continues to use the user's already-configured xtool tooling; this app does not read or authenticate an Apple account. A future real account sync or external extension host would need an explicit security and licensing design. This iteration intentionally keeps its existing CSP and narrow native bridge.

## Owner verification after installing
1. Open Profile, enter a non-sensitive display alias, choose a font size and theme, and enable word wrap or minimap.
2. Open Extensions, enable SwiftUI snippets and Column ruler, filter Enabled. Reopen the app and confirm your preferences are retained.
3. Open an existing Swift project (USB baseline), type `sui` and use Ctrl+Space to inspect insertable snippets; undo any test insertion.
4. Open Ctrl+P, search for a Swift file and select it. Add a supported file externally and use Refresh files; the new file should appear.
5. Reset local preferences if desired. Verify project files were not affected.
6. Continue the separate real iPhone test in TEST.md. Wireless, screen preview/touch and Apple authentication are still not implemented/tested by the desktop shell.
