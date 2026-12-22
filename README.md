# XDev
Native iOS development on Windows, powered by your existing Swift + xtool environment in WSL.

**Early developer preview — not a finished replacement for an IDE.**

## Start here
- [Release notes and download status](RELEASES.md)
- [Development log](docs/PROGRESS.md)
- [Technical specification](docs/SPEC.md)
- [Verified resources](resources/README.md)
- [Manual hardware tests](docs/TEST.md)

The original goal is to create an editor that can build and install iOS apps on real devices without a Mac. The repo starts with a VS Code extension and an original standalone desktop prototype. The owner has reported that their USB-connected Hello World already builds and launches using xtool. Wireless deployment, touch control, and the standalone build itself must be validated separately.

## Development preview
Install Node.js 24 and open a terminal in the repository. `npm ci` installs development dependencies, `npm run compile` compiles the desktop main process, `npm test` runs desktop tests, and `npm start` starts the desktop application on an appropriate GUI host. On Windows, `npm run dist:win` creates an unsigned x64 NSIS installer in `release/`. An existing Ubuntu WSL environment with xtool and Swift is required for hardware Run; no credentials should ever be entered into XDev.

Built by Qoyum and ChatGPT collaborators. No Apple, VS Code or other product branding is used in the desktop UI.
