# Local profile and preferences
Author: ChatGPT — Profile agent
Date: 22 December 2026

## Implemented
- `src/Profile.tsx` provides a local display nickname, editor font size (10–24 px), editor-only light/dark/high-contrast theme, word wrap, minimap, and confirmed reset to defaults.
- `src/preferences.ts` reads and writes a single versioned WebView/browser `localStorage` key (`xdev.preferences.v1`). It validates the exact shape, numeric bounds, booleans, theme, nickname, and allowlisted built-in extension IDs. Invalid/malformed data loads safe defaults, reports a generic error, and is never echoed into logs.
- Extension preferences share this schema; reset restores the default SwiftUI snippet pack. No additional dependencies.
- Storage read/write failure returns a safe message; in-memory settings remain usable for the current session.

## Decisions and limitations
The term account refers here to a **local profile**, not an authentication system. Account passwords, Apple IDs, 2FA codes, signing credentials and tool tokens are never requested, read, logged or stored by the feature. Nicknames are optional and reject email-like strings; users are instructed not to enter secrets. Ordinary WebView storage is not encrypted or synchronized, and is unsuitable for credentials. The app uses the existing independently configured signing environment. Actual account sign-in, cloud synchronization, separate multi-user accounts and security-boundary profile switching are not implemented. Browser storage and desktop WebView storage are separate. Browser storage may be cleared by privacy settings or users. No data migration is needed for this first profile schema.

## Verification
`npm run compile` passed in the shared project. `npm test` passed 13 tests including six profile tests for first-run defaults, save/load roundtrip and reset, malformed storage recovery, unknown fields/extensions and invalid values, blocked storage, and nickname validation. A manual installed Windows-app restart remains necessary to confirm persistence in the real WebView2 data directory.

## Manual installed-app check
1. Open Profile & preferences; choose a non-sensitive nickname, font size, editor theme, word wrap and minimap.
2. Open an existing project and verify the corresponding editor settings are applied, including the theme (editor only).
3. Enable or disable an extension, exit XDev and reopen it. Verify the profile, preferences and enabled extensions remain as selected.
4. Return to Profile & preferences and reset; confirm defaults are restored while project files remain unchanged.
5. Do not enter Apple/account credentials. Complete any necessary signing authentication outside XDev using the documented manual workflow.
