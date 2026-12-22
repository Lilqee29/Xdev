# Xdev-mcp Progress Log

## 2026-12-22 — Initial standalone MCP server (`0.1.0`)

### Implemented
- Created standalone TypeScript MCP package in `Xdev-mcp/` separate from `Xdev/`.
- Implemented 15 MCP tools covering project creation/opening, confined file operations, setup checks, Swift syntax checking & formatting, `xtool dev build` / `xtool dev` job management, and optional `pymobiledevice3` device screenshot capture.
- Added 10 unit tests covering pure parsers, path confinement, starter project creation, and WSL/xtool argument-array builders.

### Verified locally
- `npm --prefix Xdev-mcp run compile` (`tsc --noEmit`): **passed**.
- `npm --prefix Xdev-mcp test` (`tsc` + `node --test tests/*.test.mjs`): **10/10 passed**.
- Stdio MCP smoke test (`initialize` + `notifications/initialized` + `tools/list` piped to `node Xdev-mcp/dist/index.js`): **passed**, returning all 15 tool definitions.

### Not yet tested
- Live WSL `swiftc`, `swift format`, `xtool dev build`, and `xtool dev` execution against a real SwiftUI project and USB-connected iPhone.
- Live `pymobiledevice3` screenshot capture against a paired iOS device.
