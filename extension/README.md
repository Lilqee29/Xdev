# XDev Runner (VS Code preview)

XDev Runner is a separate, optional extension for a trusted xtool project. On Windows, open your project in a **WSL remote** VS Code window. Install xtool in WSL and configure it privately before using this extension. No login prompts are handled here.

## Develop the extension

1. Open `extension/` in VS Code, preferably in WSL.
2. Run `npm ci` and then `npm run compile` and `npm test`.
3. Press **F5** to launch an Extension Development Host.
4. Open an already configured xtool project in that host, with `Package.swift` and `xtool.yml` at the root.
5. Save your changes; invoke **XDev: Run on iPhone** from the Command Palette, or use the status bar.
6. Use **XDev: Show Build Activity** to review coarse activity and **XDev: Cancel Local Run** to request cancellation of the local xtool process.

The extension runs only the documented `xtool dev` command. It does not collect credentials, display raw xtool output, detect devices or guarantee the app is running. Cancellation signals the local process; it cannot yet stop the app on the phone and might not terminate descendants of the local process. Verify the app directly on your iPhone. The Swift extension provides language features independently.

Official references: [xtool tutorial](https://github.com/xtool-org/xtool/blob/main/Documentation/xtool.docc/First-app.tutorial), [VS Code remote extensions](https://code.visualstudio.com/api/advanced-topics/remote-extensions), [VS Code Workspace Trust](https://code.visualstudio.com/api/extension-guides/workspace-trust), [Node child process API](https://nodejs.org/api/child_process.html).
