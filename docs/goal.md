# XDev — the goal

## Vision
An iPhone app builder for people without a Mac. Open a project on Windows, write SwiftUI,
press Run, and see and control the app on a real iPhone beside the editor.
It should feel as clean as a modern AI editor and be as simple as Android Studio's Run button.

## Who it is for
Developers on Windows or Linux who own an iPhone and no Mac. The first user is its maker.

## The finished product
1. New Project: creates a working app from a template.
2. Edit: Swift completion, jump to definition, errors in place.
3. Run: one button builds, signs, installs and opens the app.
4. See: iPhone screen beside the code, with touch control and screenshots.
5. Debug: build log, device log, readable errors.
6. Agent: an AI agent can build, run, screenshot, review and fix.
7. Setup check: tells the user exactly what is missing (WSL, Swift, SDK, login, USB).
8. Expo / React Native projects.

## Phases
| Phase | Delivers | Move on when |
|---|---|---|
| 0 Proof | `Hello` runs on the iPhone; mirroring tested | Both results written down |
| 1 Run | VS Code extension: Run, Stop, log, errors, devices | `SPEC.md` tasks 1–8 closed |
| 2 See | Preview panel, screenshots, device log | A full edit–run–see loop without leaving the editor |
| 3 Easy | New Project, setup check, install guide | Someone else gets `Hello` running from the guide |
| 4 Agent | Build–screenshot–review loop with a human stop point | The agent fixes a visible UI bug by itself |
| 5 Product | Own app from a Code - OSS fork, name, icon, installer; Expo support | Phases 1–4 are in real weekly use |

## Out of scope
iOS Simulator, visual drag-and-drop designer, SwiftUI previews, App Store submission.

## Limits to remember
- A real iPhone is required.
- With a free Apple ID, installed apps expire after 7 days.
- Mirroring with control through pymobiledevice3 needs iOS 27+.
