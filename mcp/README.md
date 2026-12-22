# Xdev-mcp

Standalone Model Context Protocol (MCP) server that gives AI agents controlled access to XDev project, Swift, `xtool`, and optional device screenshot workflows—kept and documented separately from the main [Xdev](../Xdev) repository.

## Tools

| Category | Tool | Purpose |
| --- | --- | --- |
| Project | `xdev_open_project` | Open and validate an XDev project (`Package.swift` + `xtool.yml`) |
| Project | `xdev_create_project` | Scaffold a dependency-free SwiftUI + xtool starter (never overwrites) |
| Files | `xdev_list_files` | List safe, editable files confined to the project root |
| Files | `xdev_read_file` | Read a UTF-8 file (max 2 MiB) |
| Files | `xdev_create_file` | Create a new file in an existing project folder (never overwrites) |
| Files | `xdev_write_file` | Save updated UTF-8 content to an existing file |
| Setup | `xdev_check_setup` | Probe WSL, Swift, `darwin` Swift SDK, and `xtool` |
| Swift | `xdev_check_swift` | Run `swiftc -frontend -parse -` for syntax-only diagnostics |
| Swift | `xdev_format_swift` | Format Swift source via `swift format` (optionally write back) |
| Build/Run | `xdev_build` | Run `xtool dev build` (build-only, no device deploy) |
| Build/Run | `xdev_run` | Run `xtool dev` (build, sign, install, and launch on iPhone) |
| Build/Run | `xdev_job_status` | Poll status and sanitized log tail of the active/last `xtool` job |
| Build/Run | `xdev_cancel_job` | Cancel the running `xtool` job |
| Device | `xdev_device_status` | Check if external `pymobiledevice3` is installed |
| Device | `xdev_screenshot` | Capture a device PNG screenshot via external `pymobiledevice3` |

## Build & Test

```powershell
cd Xdev-mcp
npm install
npm run compile
npm test
```

## MCP Client Configuration

Point any stdio MCP client (Antigravity, Claude Desktop, VS Code, etc.) at the built entrypoint:

```json
{
  "mcpServers": {
    "xdev": {
      "command": "node",
      "args": ["C:/Users/qoyum/Desktop/Xdev/Xdev-mcp/dist/index.js"]
    }
  }
}
```

See [docs/DESIGN.md](docs/DESIGN.md) for architecture and safety boundaries, and [docs/PROGRESS.md](docs/PROGRESS.md) for verification status.
