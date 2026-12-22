# Adding a new platform adapter

Adapters map a platform target id to the files the kit writes for that
platform (or, for the `mcp` adapter, to nothing: content is served by
`fde_get_skill` and `fde_get_steering`). The registry is bootstrapped
from the declarative `adapters/manifest.json`.

Supported targets today: `kiro`, `claude`, `copilot`, `cursor`,
`codex`, `cline`, `mcp`.

Before adding one, check that the platform reads the files you plan to
write, from the folder you plan to write them to. Version 0.6.0 removed
six adapters whose products were retired or whose output the tool never
loaded.

## Touch points

1. **`adapters/manifest.json`**: add an entry with `id`, `style`,
   optional `targetDir`, and `module`.
2. **`adapters/<id>/adapter.ts`**: a new module exporting a
   `PlatformAdapter` value. Add a short `adapters/<id>/README.md`
   saying where it writes.
3. **`core/src/renderer/index.ts`**: add the id to the `PlatformTarget`
   union.
4. **`core/src/renderer/registry.ts`**: import the adapter module and
   bind it in `ADAPTER_BY_MODULE`.
5. **`core/src/mcp/tools.ts`**: add the id to the `targets` enum of
   `fde_render` and the `target` enum of `fde_install_assets`.
6. **`core/src/mcp/handlers.ts`**: add a case to `getAssetPlacement`
   if AI-DLC rules installed by `fde_install_assets` belong somewhere
   other than the default `.aidlc-rules/` and `.aidlc-rule-details/`.
7. **Intention schema and types**: add the id to `$defs.platformTarget`
   in `schemas/intention.schema.json`, to `PlatformTargetId` in
   `core/src/intention/types.ts`, and to `VALID_PLATFORMS` in
   `core/src/intention/migration.ts`.
8. **Docs**: the adapters table in `documentation/USER-GUIDE.md`, the
   target lists in `documentation/MCP-TOOLS.md` and `README.md`, and
   the targets table in
   `programs/fde-orchestration/skills/init-engagement.md`.
9. **Tests**: add the id to the expected list in
   `core/test/retired-adapters.test.ts` ("registers exactly the
   supported targets"); the same file renders every registered target.

## Manifest entry

```json
{
  "id": "my-platform",
  "style": "file",
  "targetDir": ".myplatform",
  "module": "../../../adapters/my-platform/adapter.js"
}
```

- `style: "file"`: writes artifacts under `targetDir`.
- `style: "mcp"`: writes nothing; omit `targetDir`.

## Adapter module

Copy the closest existing adapter (`adapters/cline/adapter.ts` is the
simplest file-based one) and change the paths. The shape is:

```typescript
import type {
  PlatformAdapter,
  RenderContext,
  Skill,
  SteeringFile,
  WrittenFile,
} from "../../core/src/renderer/index.js";

export const myPlatformAdapter: PlatformAdapter = {
  id: "my-platform",
  style: "file",
  targetDir: ".myplatform",
  capabilities: new Set([]),
  supports: () => false,
  renderSteering(steering: SteeringFile, _ctx: RenderContext): WrittenFile[] {
    return [{ path: `.myplatform/${steering.programId}-${steering.id}.md`, content: steering.body }];
  },
  renderSkill(skill: Skill, _ctx: RenderContext): WrittenFile[] {
    return [{ path: `.myplatform/skills/${skill.programId}-${skill.id}.md`, content: skill.body }];
  },
  renderSpec() {
    return [];
  },
};
```

## Contract

- Paths are relative to the engagement folder. Keep them under
  `targetDir`.
- The renderer writes every file with an `FDE_MANAGED` header carrying
  a content hash; adapters do not emit it. Files edited by hand are
  not overwritten on re-render (`hash-mismatch` conflict).
- The renderer refuses any path that leaves the engagement folder,
  directly or through a symlink, and reports it as an `unsafe-path`
  conflict.
- `supports(capability)` must return a boolean for every capability.

## Graceful degradation

When a platform has no native glob-based auto-inclusion, emit a
heading of the form `## When working on <glob>` so the steering stays
discoverable (the `claude` and `cline` adapters do this).

## Check it

```bash
npm run typecheck && npm run build && npx vitest --run
```

Then, through the MCP server:

1. `fde_load_intention` with a test intention
2. `fde_resolve`
3. `fde_render` with `targets: ["my-platform"]`

Files land under the target's folder and each carries an
`FDE_MANAGED` header.
