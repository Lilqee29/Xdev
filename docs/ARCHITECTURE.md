# Architecture and trust boundaries

XDev is a Windows-first Tauri desktop workspace, not a simulator or a bundled Xcode distribution.

```mermaid
flowchart TB
    subgraph Desktop["XDev desktop"]
        React["React / TypeScript UI"]
        Editor["Monaco, xterm"]
        Native["Rust / Tauri IPC"]
        React --> Editor
        React --> Native
    end
    Native --> Files["Confined project files"]
    Native --> Git["Installed Git + local credential helper"]
    Native --> WSL["Project-selected WSL distribution"]
    WSL --> Swift["Swift / SourceKit-LSP"]
    WSL --> Xtool["xtool"]
    Xtool --> IPA["Signed IPA"]
    Xtool -->|USB| iPhone["Physical iPhone"]
    Native --> Wireless["Windows pymobiledevice3"]
    IPA --> Wireless
    Wireless -->|Verified developer tunnel| iPhone
    Native --> USB["USBIPD ownership checks"]
    USB --> WSL
    MCP["External MCP client and server"] -->|Explicit approval| Files
```

## Source map

| Path | Responsibility |
| --- | --- |
| `src/` | UI, Monaco, preferences, workspace and deployment views |
| `src-tauri/src/` | Native commands, managed deployment, path confinement, device checks |
| `extension/` | Separate VS Code integration |
| `mcp/` | Separate server for approved AI-assisted workspace operations |
| `tests/` | JS tests and browser mock regression scripts |
| `.github/workflows/` | Windows CI, PR policy, verified preview publication |
| `resources/` | Setup and third-party notices |

## Build versus deployment

```mermaid
flowchart TD
    Start["Trusted project"] --> Compile["Compile Swift in WSL"]
    Compile -->|Build only| Done["Build complete"]
    Compile -->|Package / Run| Sign["Provision and sign with xtool"]
    Sign --> Archive["Package IPA"]
    Archive -->|IPA only| Saved["Artifact on disk"]
    Archive -->|Wi-Fi Run| Verify["Verify active wireless tunnel"]
    Verify --> Install["Install through pymobiledevice3"]
    Install --> Confirm["Check app opens on iPhone"]
    Sign -->|409 or signing failure| Help["Safe category + registration FAQ"]
```

USB Run uses the separate device-targeted xtool path. Pairing, registration, signing and installation are independent. Screen capture does not establish app launch. Local managed commands are protected from arbitrary input; the separate interactive terminal is not a sandbox.

Credentials remain with existing signing and Git tools; raw signing/pairing data must not be copied into support reports. See [security](../SECURITY.md).
