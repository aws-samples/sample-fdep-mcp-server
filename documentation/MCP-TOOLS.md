# MCP Tool Reference

The FDE MCP server exposes 12 tools over stdio transport. This document provides detailed usage for each tool.

---

## Workflow Overview

The typical engagement flow:

```
fde_init_workspace → fde_load_intention → fde_resolve → fde_render
```

For resuming an existing engagement:

```
fde_get_engagement_context → fde_resolve → fde_render
```

---

## Tool Reference

### fde_list_programs

List every program in the loaded catalog.

**Parameters:** None

**Returns:** Array of `{ id, name, version, tags }` for each program.

**Example:**
```json
// Request
{ "name": "fde_list_programs", "arguments": {} }

// Response
{
  "programs": [
    { "id": "aim", "name": "AI Maturity Model", "version": "1.0.0", "tags": ["assessment"] },
    { "id": "ai-native-app-builder", "name": "AI Native App Builder", "version": "1.0.0", "tags": ["build"] }
  ]
}
```

---

### fde_list_lenses

List every industry lens in the catalog.

**Parameters:** None

**Returns:** Array of `{ id, industry, tags }` for each lens.

---

### fde_load_intention

Validate and load a customer intention. Returns an `intentionId` handle for subsequent calls.

**Required Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| `schemaVersion` | string | Must be `"1"` |
| `customer` | string | Kebab-case identifier (e.g. `"acme-corp"`) |
| `goals` | string[] | Engagement goals (see below) |
| `updatedAt` | string | ISO-8601 timestamp |

**Optional Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| `industry` | string | `financial-services`, `healthcare`, `retail`, `manufacturing`, `entertainment`, `public-sector`, `other` |
| `regulated` | boolean | Drives responsible-ai and ai-operations activation |
| `aim` | object | AIM maturity scores, each 1-5: `{ business, people, governance, platform, security, operations, overall }` |
| `cloud` | object | `{ primary: "aws"\|"azure"\|"gcp", multicloud: boolean }` |
| `team` | object | `{ primaryAgenticPlatforms: [...] }` from `kiro`, `claude`, `copilot`, `cursor`, `codex`, `cline`, `mcp` |
| `workload` | object | `{ appType, appLevel, primaryDescription }`. `appLevel` is `PoC`, `MVP` or `Production`. These three fields go under `workload`, not at the top level |
| `production` | object | `{ aiSystems: number, developerCount: number }` |
| `notes` | string | Free-text engagement notes |

**Available Goals:**

| Goal | What it activates |
|------|-------------------|
| `build` | ai-native-app-builder (AI-native app building on AWS) |
| `aidlc` | aws-aidlc (AI Development Lifecycle) + ai-native-app-builder |
| `responsible-ai` | responsible-ai program |
| `gen-ai-rollout` | aim, agentpath, ai-operations |
| `resilience` | resilience program |
| `prototyping` | ai-native-app-builder at PoC level |
| `other` | Manual program selection |

**Example:**
```json
{
  "name": "fde_load_intention",
  "arguments": {
    "schemaVersion": "1",
    "customer": "any-bank",
    "industry": "financial-services",
    "regulated": true,
    "goals": ["build", "aidlc"],
    "aim": { "business": 2, "governance": 2, "security": 3, "overall": 2 },
    "updatedAt": "2026-07-16T10:00:00Z"
  }
}
```

**Returns:** `{ intentionId: "<uuid>", diagnostics: [], warnings?: string[] }`

`warnings` appears when the input was corrected instead of rejected:
- `appLevel`, `appType` or `primaryDescription` sent at the top level is moved under `workload`.
- A platform removed in 0.6.0 (for example `windsurf`) in `team.primaryAgenticPlatforms` is dropped.

---

### fde_resolve

Resolve a loaded intention against the program catalog. Evaluates activation predicates and applies industry lens overlays.

**Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| `intentionId` | string | Handle from `fde_load_intention` |

**Returns:** A `ResolvedGraph` containing:
- `activePrograms` — array of `{ id, name, score, traces }` (sorted by score descending)
- `lensOverlays` — array of lens IDs that matched the intention's industry

**Example:**
```json
{
  "name": "fde_resolve",
  "arguments": { "intentionId": "abc-123-def" }
}
```

---

### fde_render

Render the resolved program graph into platform-native artifacts in a workspace directory.

**Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| `intentionId` | string | Handle from `fde_load_intention` |
| `engagementDir` | string | Absolute path to the workspace root |
| `targets` | string[] | One or more of `kiro`, `claude`, `copilot`, `cursor`, `codex`, `cline`, `mcp`. See the [adapters table](USER-GUIDE.md#adapters) for where each writes |


**What gets written:**
- `.kiro/steering/` — program steering files (for Kiro target)
- `.kiro/skills/` — program skills with frontmatter
- `state/intention.json` — persisted intention for session resume
- `state/resolution.json` — resolved graph
- `state/current.yaml` — engagement state tracker
- `state/history.jsonl` — append-only decision log
- `README.md` — engagement overview
- `.fde-manifest.json` — reference index for agents

**Returns:** `{ report: { written, skipped, conflicts }, graph }`. A conflict has a `targetPath` and a `reason`:
- `hash-mismatch` — the file was edited by hand since the last render, so it was left alone.
- `non-managed-exists` — a file the kit did not create is in the way; the new version is written to a `.fde-conflict/` folder next to it.
- `unsafe-path` — the target is a symlink, or resolves outside the engagement folder (see [Security notes](#security-notes)); nothing was written.

**Example:**
```json
{
  "name": "fde_render",
  "arguments": {
    "intentionId": "abc-123-def",
    "engagementDir": "/home/user/projects/my-app",
    "targets": ["kiro"]
  }
}
```

---

### fde_patch_intention

Modify a loaded intention without reloading. Useful for adding AIM scores after an assessment or changing goals mid-engagement.

**Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| `intentionId` | string | Handle from `fde_load_intention` |
| `patch` | object | Fields to merge or replace |
| `mode` | string | `"merge"` (default) or `"replace"`. Merge deep-merges `aim`, `cloud`, `production`, `team` and `workload` and adds to `goals` |
| `reason` | string | Optional. Why the intention changed; recorded in `state/history.jsonl` |
| `engagementDir` | string | Optional. Engagement folder to record the change in, when it was not rendered or resumed in this session |

**Example:**
```json
{
  "name": "fde_patch_intention",
  "arguments": {
    "intentionId": "abc-123-def",
    "patch": {
      "aim": { "business": 3, "people": 2, "governance": 2, "platform": 3, "security": 4, "operations": 2, "overall": 2 },
      "workload": { "appLevel": "MVP" }
    },
    "reason": "AIM workshop 2026-12-22"
  }
}
```

**Returns:** `{ intention, recordedIn, warnings? }`. `recordedIn` is the engagement folder the change was written to (`state/intention.json`, `state/current.yaml`, and an `intention-patched` line in `state/history.jsonl`), or `null` if the engagement has not been rendered or resumed yet; the change is then recorded on the next `fde_render`. `warnings` works as for `fde_load_intention`.

---

### fde_aim_assess

Run an AI Maturity (AIM) assessment. Returns scores per perspective and recommendations.

**Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| `intentionId` | string | Handle from `fde_load_intention` |
| `mode` | string | `"runtime"` (agent-driven) or `"pre-generated"` (batch responses) |
| `responses` | object | Required for `pre-generated` mode — answers keyed by perspective |

**Returns:** `{ scores, recommendations, activatedPrograms }`

---

### fde_get_skill

Read a skill definition or a reference file from a program. Reference files contain tested AWS patterns that agents should consult before generating code.

**Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| `skillId` | string | The skill identifier (e.g. `"build-aws-app"`) |
| `file` | string | Optional path to a reference file (e.g. `"references/layer-6-ai-app-creation.md"`) |

**Usage pattern:** Check `.fde-manifest.json` in the workspace for the list of available references and when to read them.

**Example:**
```json
{
  "name": "fde_get_skill",
  "arguments": {
    "skillId": "build-aws-app",
    "file": "references/layer-6-ai-app-creation.md"
  }
}
```

---

### fde_get_steering

Read a steering file by ID. Returns the full content including frontmatter (inclusion mode, match pattern, priority).

**Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| `steeringId` | string | The steering file identifier |

---

### fde_get_engagement_context

Resume a previously rendered engagement. Reads state files from disk and rehydrates the intention into the current session.

**Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| `engagementDir` | string | Absolute path to the workspace with existing `state/` directory |

**Returns:** `{ intentionId, intention, resolution, aidlcState, currentStage, activePrograms, engagementDir }`. Files that are symlinks, or resolve outside the engagement folder, are treated as missing.

`aidlcState` is `{ content, path }` or `null`. `path` is where AI-DLC's `aidlc-state.md` was found, relative to the engagement folder. The per-intent record that AI-DLC 2.1 and later (every AI-DLC CLI release) keeps is read first: `aidlc/spaces/<space>/intents/<record>/aidlc-state.md`. The space is the one named in `aidlc/active-space`, then the only space, then `default`. The record is the one named in `intents/active-intent`, then the only record that `intents/intents.json` does not mark `archived`, then the one row marked `in-flight`. The pointer files and the archived rule are AI-DLC's own; the only-space and `in-flight` steps are this kit's, for a clone that has no pointer files. `aidlc-docs/aidlc-state.md` is read when no such record exists. `null` means either that no state file was found or that several records exist and nothing marks the current one; in the second case ask the FDE which record applies instead of treating AI-DLC as not started.

---

### fde_init_workspace

Bootstrap the FDE orchestration layer into a new workspace. Copies the fde-orchestration steering and skill files so the agent knows how to create engagements.

**Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| `workspaceDir` | string | Absolute path to the workspace root |

**What gets written:**
- `.kiro/steering/fde-orchestration-*.md` — orchestration guidance
- `.kiro/skills/fde-orchestration-*/SKILL.md` — engagement skills

Run this first on any new project before starting an engagement. These files always go under `.kiro/`, whichever render target you use later.

---

### fde_install_assets

Bulk-install bundled program assets (e.g. AI-DLC rules) directly into a workspace. Files are copied from the catalog without passing through the model context.

**Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| `programId` | string | Program whose assets to install (e.g. `"aws-aidlc"`) |
| `engagementDir` | string | Absolute path to the workspace |
| `target` | string | One of `kiro`, `claude`, `copilot`, `cursor`, `codex`, `cline`, `mcp`; determines file placement (below) |

**Example:**
```json
{
  "name": "fde_install_assets",
  "arguments": {
    "programId": "aws-aidlc",
    "engagementDir": "/home/user/projects/my-app",
    "target": "kiro"
  }
}
```

**What gets written:**

| Target | Workflow rules | Rule details |
|--------|----------------|--------------|
| `kiro` | `.kiro/steering/aws-aidlc-rules/` | `.kiro/aws-aidlc-rule-details/` |
| `cursor` | `.cursor/rules/ai-dlc-workflow.mdc` | `.aidlc-rule-details/` |
| `cline` | `.clinerules/core-workflow.md` | `.aidlc-rule-details/` |
| `claude` | `CLAUDE.md` | `.aidlc-rule-details/` |
| `copilot` | `.github/copilot-instructions.md` | `.aidlc-rule-details/` |
| `codex` | `AGENTS.md` | `.aidlc-rule-details/` |
| `mcp` | `.aidlc-rules/` | `.aidlc-rule-details/` |

The tool stops with a `PathValidationError` before writing if any of these paths is a symlink or resolves outside the engagement folder.

---

## Error Handling

All tools return structured errors:

```json
{
  "error": "Description of what went wrong",
  "errorType": "PathValidationError",
  "hint": "Optional guidance on how to fix"
}
```

Common error types:
- `IntentionValidationError` — schema validation failed (includes `diagnostics` array)
- `PathValidationError` — the engagement folder is invalid (relative path, traversal, system folder), or a path inside it is a symlink or resolves outside it
- `Error` "Platform target '<id>' was removed in 0.6.0" — `fde_render` was asked for a retired target; the message lists the supported targets
- `SessionLimitError` — too many intentions loaded (max 50 per session)

---

## Security Notes

- `engagementDir` must be an absolute path. Traversal sequences, the filesystem root and system folders (`/etc`, `/usr`, `/tmp`, `/root`, `C:\Windows`, ...) are refused
- Every file the kit reads or writes inside the engagement folder is checked first: a path that is itself a symlink, or whose real location (after following symlinks in its parent folders) is outside the engagement folder, is refused. Symlinks that stay inside the folder still work. This protects against symlinks committed in a cloned or shared repo
- Intention payloads are capped at 64KB; MCP request payloads at 512KB
- Maximum 50 intentions per session to prevent memory exhaustion
- All tool invocations are audit-logged to stderr (JSON format)
- The server makes zero network calls — all operations are local filesystem I/O
