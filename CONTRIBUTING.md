# Contributing to XDev

Thank you for helping make native iOS development more approachable on Windows.

1. Check [the roadmap](docs/SPEC.md) and open an issue for significant functionality.
2. Create a focused branch, e.g. `fix/terminal-reconnect`. Do not push directly to main.
3. Read [AGENTS.md](AGENTS.md) and [repository rules](docs/rules.md). Keep changes narrowly scoped; no private data, proprietary assets, bundled GPL tooling or guessed command flags.
4. Run `npm ci`, `npm run compile`, `npm test`, and `npm run build`. When touching Rust, run `cargo test --manifest-path src-tauri/Cargo.toml` in a supported environment. Review the separate extension and MCP tests if affected.
5. Open a PR using the template. Include what changed, test evidence, untested hardware behavior and screenshots for UI changes.
6. Maintainers review; merge only after required checks pass and conversations are resolved. No test weakening to obtain a pass.

Hardware tests are distinct from mocked UI tests. Never claim a device passed unless it was actually tested. See [pull request rules](docs/PULL-REQUEST-RULES.md).

See the [documentation index](docs/README.md), [architecture](docs/ARCHITECTURE.md) and [release readiness](docs/RELEASE-READINESS.md). ChatGPT contributed to the project; AI-assisted changes still require maintainer review, test evidence and appropriate attribution. Contributions to original XDev code are made under the [MIT License](LICENSE); preserve upstream notices and review [credits](docs/CREDITS.md).
