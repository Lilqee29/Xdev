# Xdev-mcp (v0.2.1)

Standalone Model Context Protocol (MCP) server that gives AI agents controlled access to XDev project, Swift, SourceKit-LSP, `xtool`, and optional device screenshot workflows—kept and documented separately inside `mcp/`.

## Tools (18)

| Category | Tool | Purpose | Approval |
| --- | --- | --- | --- |
| Project | `xdev_open_project` | Open, validate, and approve an XDev project (`Package.swift` + `xtool.yml`) | Approves root |
| Project | `xdev_create_project` | Scaffold and approve a SwiftUI + xtool starter (never overwrites) | Approves root |
| Files | `xdev_list_files` | List safe, editable files in an approved project | Read-only |
| Files | `xdev_read_file` | Read a UTF-8 file (max 2 MiB) in an approved project | Read-only |
| Files | `xdev_create_file` | Create a new file in an approved project (never overwrites) | Required |
| Files | `xdev_write_file` | Save updated UTF-8 content to an existing file | Required |
| Setup | `xdev_check_setup` | Probe WSL, Swift, `darwin` Swift SDK, and `xtool` | Read-only |
| Swift | `xdev_check_swift` | Run `swiftc -frontend -parse -` for syntax-only diagnostics | Read-only |
| Swift | `xdev_format_swift` | Format Swift source via `swift format` | Required if `apply: true` |
| Build/Run | `xdev_build` | Run `xtool dev build` (build-only, no device deploy) | Required |
| Build/Run | `xdev_run` | Run `xtool dev` (build, sign, install, and launch on iPhone) | Required |
| Build/Run | `xdev_job_status` | Poll status, actionable diagnostics, and redacted log tail | Read-only |
| Build/Run | `xdev_cancel_job` | Cancel the running `xtool` job and clean up its process tree | Destructive |
| Device | `xdev_device_status` | Check `pymobiledevice3` and detect connected iPhones (redacted) | Read-only |
| Device | `xdev_usb_list` | List Windows USBIPD devices and highlight Apple iPhones | Read-only |
| Device | `xdev_usb_attach` | Attach an already-shared iPhone and verify ownership, `lsusb` + `usbmuxd` | Required |
| Device | `xdev_usb_detach` | Revert/detach a USBIPD device from WSL back to Windows | Required |
| Device | `xdev_screenshot` | Capture a PNG into the approved screenshot dir and return native MCP image content | Required |
| LSP | `xdev_lsp_definition` | Project-scoped SourceKit-LSP `textDocument/definition` | Read-only |
| LSP | `xdev_lsp_hover` | Project-scoped SourceKit-LSP `textDocument/hover` | Read-only |
| LSP | `xdev_lsp_completion` | Project-scoped SourceKit-LSP `textDocument/completion` | Read-only |

## Installation & Build

Requires Node.js 24+ (and WSL + Swift + `xtool` for live iOS/Swift commands). From the repository root:

```powershell
npm --prefix mcp install
npm --prefix mcp run compile
npm --prefix mcp test
```

## Quick Client Configuration

Preview or write the MCP client config for Antigravity, Claude Desktop, Cursor, or VS Code:

```powershell
# Preview config
npm --prefix mcp run configure -- --client antigravity

# Write directly into the client config
npm --prefix mcp run configure -- --client vscode --write
```

Or add manually to your MCP client config:

```json
{
  "mcpServers": {
    "xdev": {
      "command": "node",
      "args": ["C:/Users/qoyum/Desktop/Xdev/Xdev/mcp/dist/index.js"],
      "env": {
        "XDEV_MCP_POLICY": "require-approval"
      }
    }
  }
}
```

### Environment Variables
- `XDEV_MCP_POLICY`: `require-approval` (default; uses MCP elicitation or `approved: true`) or `allow`.
- `XDEV_MCP_APPROVED_ROOTS`: Optional path-delimiter-separated list of pre-approved project roots.
- `XDEV_MCP_SCREENSHOT_DIR`: Optional approved base directory for `xdev_screenshot` (defaults to `<activeProject>/.xdev-screenshots` or OS temp `xdev-mcp-screenshots`).

See [docs/DESIGN.md](docs/DESIGN.md) and [docs/PROGRESS.md](docs/PROGRESS.md).

### 0.2.1 device reliability
USB attach no longer binds devices automatically. Device checks query host and WSL separately. A failed or empty mux probe is not a successful connection. Screenshot transport still needs hands-on validation.
