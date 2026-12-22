# XDev 0.6.1 — Workspace, Marketplace & MCP Guide
Author: ChatGPT — 22 December 2026

## Owner feedback and fixes
- Flat file list → nested, expandable folder tree with empty folders represented. Click a folder (or project root) before using New folder or New file. New names default to that location. Refresh includes the folder inventory.
- Missing delete action → per-file deletion with an explicit permanent-delete prompt. Unsaved tabs block deletion, and the native operation compares the expected text against disk first. Only confined, supported project text files are affected. Folder deletion, rename, undo/trash and bulk deletion are intentionally not implemented.
- Hard-to-distinguish languages → original compact color-coded language icons in the tree and editor tabs, using the existing Lucide library.
- Extensions → live read-only Open VSX search using a fixed registry endpoint, an explicit search term, a bounded response, no credentials or arbitrary URLs. Review a listing using its copyable link; download a VSIX manually and use the existing safe static snippet import. No extension runtime or auto-install; results do not guarantee compatibility. Source reference: https://open-vsx.org/swagger-ui/index.html. Registry search has not been exercised on the owner's installed desktop.
- MCP → new navigation page with client selector, copyable setup commands, copyable assistant prompt, and a 21-tool reference. MCP remains a separate source build with approval policy enabled. No automatic changes to client configuration. Documentation link points to main for the latest merged guide.
- 0.6.0 installer CI initially failed due to a strict protocol test expecting version 0.2.0 after MCP was bumped to 0.2.1. The test now compares the server version to package metadata; it still verifies the actual protocol and tool names. On the retry, the full MCP tests and native Rust tests passed before Windows packaging started.

## Retest checklist
| ID | Test | Expected | Result |
|---|---|---|---|
| W1 | Open existing project | Nested folders, files and distinct icons | ☐ |
| W2 | Select Sources/App and create Views | Empty folder appears under App | ☐ |
| W3 | Select Views and create Example.swift | Path prefilled; new file appears inside Views | ☐ |
| W4 | Refresh/reopen project | Empty directories persist | ☐ |
| W5 | Edit Example.swift without saving and attempt delete | Deletion blocked | ☐ |
| W6 | Save then delete, first cancel, then confirm | Cancel preserves; confirm removes one file, not folder | ☐ |
| W7 | External edit before delete | Native command refuses stale expected text | ☐ |
| E1 | Search Open VSX for swift snippets | Listing metadata or actionable network failure | ☐ |
| E2 | Copy listing, review, manually download and import compatible VSIX | Only static snippet contributions imported | ☐ |
| M1 | Open MCP guide, select client, copy commands and prompt | Correct preview-only command and explicit approvals | ☐ |
| M2 | Build standalone MCP and run test tools | 21 tools available; setup/device status read-only | ☐ |
| D1 | Follow Device Lab checklist | Verify ownership and real-device transport independently | ☐ |

## Verification
Desktop TypeScript compile, production Vite build and 30 local JS tests passed (including nested tree regression tests). Headless browser demo passed new folder, prefilled file path, confirmed deletion leaving an empty folder, Marketplace demo boundary and MCP guide navigation. Native Rust additions and packaging require separate Windows CI. Physical USB, Wi-Fi, screenshot and Open VSX live registry checks remain unverified. The previous Windows CI reported dependency audit notices; this update does not claim to resolve those. 
