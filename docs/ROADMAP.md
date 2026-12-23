# XDev roadmap — 1.0 early access

**Current:** 1.0.0-rc.1. The project is staying in the 1.0 line while users test it. Future work is prioritized, not a promise of dates or version numbers.

## Now: reliability and community testing
- [x] Windows installer, native physical iPhone Wi-Fi install/launch and screenshot confirmed by maintainer.
- [x] MIT license selected and public documentation.
- [ ] Safe compiler diagnostics: exact file, line, column, severity; Problems panel and editor navigation; distinguish source, signing, connection and install failures.
- [ ] In-app recovery guidance without external terminals for common failures; no automatic destructive credential/driver changes.
- [ ] Clean-machine setup testing, USB stability, sleep/reconnect and failure cancellation.
- [ ] WidgetKit packaging, signing and actual Home Screen gallery investigation.

## Next: development workflows
- [ ] External Swift packages and SourceKit integration on real projects.
- [ ] Native Node.js/full-stack project creation, API testing, backend terminals and device-to-server networking.
- [ ] Live MCP regression, external editor synchronization and scoped Git remote operations.
- [ ] Expand safe extension compatibility, themes and import behavior.

## Later: explore
- [ ] Live device preview and touch control with explicit consent and technical validation.
- [ ] TestFlight/App Store Connect distribution using official paid Apple membership and distribution signing; investigate upstream xtool support.
- [ ] More languages, project templates and Linux desktop validation.

No promise of Simulator, full Xcode parity or full VS Code extension compatibility. Community suggestions welcome via [GitHub Issues](https://github.com/Lilqee29/Xdev/issues). See [actual acceptance evidence](RC1-HARDWARE.md).
