# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed

- `/aidlc-install` recognises a workspace where the AI-DLC CLI (2.x) is already set up. It records that install (`aidlcSource: cli`) and no longer places the bundled 1.0.0 rules files beside the CLI's own. The `aws-aidlc` bridge steering lists the CLI's markers under "Detection", and on a CLI install `/aidlc-inception` suggests `/aidlc ...` and `/aidlc-construction` suggests `/aidlc --resume` as the kickoff.

### Fixed

- The AI-DLC installation guide no longer points at `releases/latest` for a rules zip. That is now a 2.x CLI release with no zip; the guide names the bundled version (1.0.0) and the last release that ships a rules zip (`v1.0.1`).

## [0.6.1] - 2026-12-22

### Security

- Update `vite` from 8.2.4 to 8.2.6 to fix GHSA-p4f5-76q4-ffq7 (a Vite development server reachable over the network could allow remote code execution; affects 8.2.0 to 8.2.4). `vite` is only a development dependency, used by `vitest` to run the tests; the MCP server does not use it and the kit never starts a Vite server. `npm audit` now reports no vulnerabilities.

## [0.6.0] - 2026-12-22

### Removed

- Platform targets `chatgpt-custom-gpt`, `gemini-code-assist`, `continue`, `windsurf`, `aider` and `zed`, with their adapters. OpenAI retired custom GPTs, Google ended Gemini Code Assist, Continue was archived, Windsurf became Devin Desktop and retired its Cascade agent, and Aider is no longer developed; the Aider and Zed adapters also wrote folders those tools do not read. Zed reads `AGENTS.md`, which the `codex` target produces. Supported targets are now `kiro`, `claude`, `copilot`, `cursor`, `codex`, `cline` and `mcp`.

### Changed

- `fde_render` with a removed target fails with "was removed in 0.6.0" and lists the supported targets.
- Docs match the code: the user guide's adapters table (paths per target, Cline added), the MCP tool reference (`workload`, all seven AIM perspectives, `warnings`, `recordedIn`, `reason`, conflict reasons including `unsafe-path`, install paths per target, the symlink rule in the security notes), the adapter guide (all touch points, the real tests) and every adapter README.
- Intentions saved by older versions that list a removed platform in `team.primaryAgenticPlatforms` still load, patch and resume: the removed ids are dropped and `fde_load_intention` / `fde_patch_intention` return a warning.

## [0.5.2] - 2026-12-22

### Removed

- Unused `eslint-disable` comments; `npm run lint` now reports no warnings.
- `scripts/sync-to-github.ps1`. Changes now reach the public repo through a branch and pull request, not a script that copies files and pushes to `main`.

### Fixed

- A symlink with a missing target inside the engagement folder (for example `README.md -> elsewhere`) is now reported as "Refusing to read or write through symlink" instead of the misleading "a folder on its path is a broken symlink".
- `appLevel` now has one location: `workload.appLevel` in the intention (`intake.workload.appLevel` in `state/current.yaml`). The skills and steering pointed at a non-existent `state.appLevel` and an old `ace state update --app-level` command, and the `fde_load_intention` tool schema did not list `workload`, so agents sent `appLevel` at the top level and got "unknown property 'appLevel'". The tool schemas now advertise `workload`, the docs name the one location, and `fde_load_intention` / `fde_patch_intention` move a top-level `appLevel`, `appType` or `primaryDescription` under `workload` and return a warning instead of failing.
- A merge patch of `workload` (e.g. `{ "workload": { "appLevel": "MVP" } }`) no longer drops the other `workload` fields; `workload` is deep-merged like `aim`, `cloud`, `production` and `team`.

### Security

- MCP tools no longer follow symlinks out of the engagement folder. Before, a symlink inside the folder (for example one committed in a cloned repo, such as `.kiro -> ../elsewhere`) let `fde_render`, `fde_init_workspace` and `fde_install_assets` write kit files outside it, and let `fde_get_engagement_context` read files outside it. Every read, write and folder creation under the engagement folder now goes through `assertInsideEngagement`, which refuses a path that is itself a symlink or whose real location is outside the folder. The renderer reports such files as `unsafe-path` conflicts and skips them; the other tools stop with an error before writing. Symlinks that stay inside the folder still work.

### Fixed

- `fde_render` and `fde_patch_intention` no longer replace `state.intake` wholesale when syncing the intention into `state/current.yaml`. Keys written by skills (`/aidlc-sync`'s `primaryUser`, `dataCeiling`, `discoveryComplete`, `discoverySource`, `parkedFields`, `appLevel`, ...) were dropped on every re-render, which violated the merge-only rule (#5) in `aidlc-fde-bridge.md` and silently reset `discoveryComplete`. Only intention-owned keys are now overwritten; a replace patch removes exactly the keys it dropped.
- Re-rendering an unchanged intention no longer appends a spurious `intention-synced` decision when `intake.updatedAt` holds the same instant in a different timestamp format (e.g. `2026-12-06 04:57:35+00:00` vs `2026-12-06T04:57:35Z`).

## [0.5.1] - 2026-08-10

### Fixed
- Workspace Detection no longer misclassifies FDE Delivery Kit infrastructure (.kiro/, state/, .fde-manifest.json) as existing customer code — prevents false brownfield classification
- AI-DLC install step (`/aidlc-install`) uses explicit merge semantics to prevent state/current.yaml data loss during installation
- `updatedAt` field is now explicitly refreshed during AI-DLC install state update for consistent behavior

### Added
- Worked engagement examples in USER-GUIDE.md: healthcare AI app (build + aidlc + regulated) and maturity assessment (gen-ai-rollout)
- Merge-only state management rule (#5) in aidlc-fde-bridge.md — codifies that state/current.yaml must never be rewritten from scratch
- FDE infrastructure exclusion list in core-workflow.md Workspace Detection step

## [0.5.0] - 2026-07-30

### Added
- Initial public release of FDE Delivery Kit
- MCP server with 12 tools (load_intention, resolve, render, install_assets, etc.)
- Program catalog: fde-orchestration, ai-native-app-builder, aws-aidlc, aim, responsible-ai, resilience, ai-operations, agentpath
- Multi-platform adapter support (Kiro, Claude, Cursor, Copilot, Codex, Cline, Continue, Aider, Windsurf, Zed, Gemini Code Assist, ChatGPT Custom GPT)
- AIM assessment with per-perspective scoring
- State management with checksum integrity verification and replay-from-history
- Lens overlays for industry-specific augmentation
- Reference system with .fde-manifest.json index
