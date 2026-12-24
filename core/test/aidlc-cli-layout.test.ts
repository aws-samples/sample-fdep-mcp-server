/**
 * fde_get_engagement_context finds AI-DLC's state file in both layouts:
 * the flat `aidlc-docs/` record (the rules files, and AI-DLC before 2.1), and
 * the per-intent record AI-DLC 2.1 and later, so every AI-DLC CLI release,
 * keeps under `aidlc/spaces/<space>/intents/<record>/`.
 */
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  buildHandlerContext,
  handleGetEngagementContext,
  type HandlerContext,
} from "../src/mcp/handlers.js";

const workspaceRoot = resolve(__dirname, "..", "..");
// validateEngagementDir refuses folders under /tmp, which is tmpdir() on Linux.
const tmpBase = tmpdir().startsWith("/tmp") ? homedir() : tmpdir();
const posix = process.platform !== "win32";

describe("AI-DLC state file lookup", () => {
  let ctx: HandlerContext;
  let base: string;
  let eng: string;

  /** Write `<eng>/<path>`, creating parent folders. */
  function put(path: string, content: string): void {
    const file = join(eng, ...path.split("/"));
    mkdirSync(join(file, ".."), { recursive: true });
    writeFileSync(file, content);
  }
  /** Create one CLI record with a state file whose content names the record. */
  function record(name: string, space = "default"): string {
    const path = `aidlc/spaces/${space}/intents/${name}/aidlc-state.md`;
    put(path, `STATE ${space}/${name}`);
    return path;
  }
  /** Write a space's `intents.json` from `[folder name, status]` pairs. */
  function registry(rows: Array<[string, string]>, space = "default"): void {
    put(
      `aidlc/spaces/${space}/intents/intents.json`,
      JSON.stringify(rows.map(([dirName, status]) => ({ dirName, status }))),
    );
  }
  async function state() {
    return (await handleGetEngagementContext(ctx, { engagementDir: eng })).aidlcState;
  }

  beforeEach(() => {
    ctx = buildHandlerContext(workspaceRoot);
    base = mkdtempSync(join(tmpBase, "fde-aidlc-layout-"));
    eng = join(base, "eng");
    mkdirSync(eng);
  });
  afterEach(() => {
    rmSync(base, { recursive: true, force: true });
  });

  it("returns null when the engagement has no AI-DLC record", async () => {
    expect(await state()).toBeNull();
  });

  it("still reads the flat aidlc-docs/ layout", async () => {
    put("aidlc-docs/aidlc-state.md", "FLAT");
    expect(await state()).toEqual({ content: "FLAT", path: "aidlc-docs/aidlc-state.md" });
  });

  it("reads the only record in the CLI layout when no pointer file exists", async () => {
    const path = record("260624-export-bug");
    expect(await state()).toEqual({ content: "STATE default/260624-export-bug", path });
  });

  it("follows the active-space and active-intent pointer files", async () => {
    record("260620-inventory-api");
    record("260624-export-bug");
    record("260701-other-team-work", "payments-team");
    const path = record("260702-refunds", "payments-team");
    put("aidlc/active-space", "payments-team\n");
    put("aidlc/spaces/payments-team/intents/active-intent", "260702-refunds\n");
    expect(await state()).toEqual({ content: "STATE payments-team/260702-refunds", path });
  });

  it("uses the registry when several records exist and one is in flight", async () => {
    record("260620-inventory-api");
    const path = record("260624-export-bug");
    put(
      "aidlc/spaces/default/intents/intents.json",
      "\uFEFF" +
        JSON.stringify([
          { uuid: "a", dirName: "260620-inventory-api", status: "complete" },
          { uuid: "b", dirName: "260624-export-bug", status: "in-flight" },
        ]),
    );
    expect(await state()).toEqual({ content: "STATE default/260624-export-bug", path });
  });

  it("returns null instead of guessing when two records are in flight", async () => {
    record("260620-inventory-api");
    record("260624-export-bug");
    put("aidlc-docs/aidlc-state.md", "FLAT");
    put(
      "aidlc/spaces/default/intents/intents.json",
      JSON.stringify([
        { dirName: "260620-inventory-api", status: "in-flight" },
        { dirName: "260624-export-bug", status: "in-flight" },
      ]),
    );
    expect(await state()).toBeNull();
  });

  it("returns null when several records exist and the registry cannot be parsed", async () => {
    record("260620-inventory-api");
    record("260624-export-bug");
    put("aidlc/spaces/default/intents/intents.json", "[{ not json");
    expect(await state()).toBeNull();
  });

  it("skips a record the registry marks as archived", async () => {
    record("260620-inventory-api");
    const path = record("260624-export-bug");
    registry([
      ["260620-inventory-api", " Archived "],
      ["260624-export-bug", "complete"],
    ]);
    expect(await state()).toEqual({ content: "STATE default/260624-export-bug", path });
  });

  it("reads aidlc-docs/ when the only CLI record is archived", async () => {
    record("260620-inventory-api");
    registry([["260620-inventory-api", "archived"]]);
    expect(await state()).toBeNull();
    put("aidlc-docs/aidlc-state.md", "FLAT");
    expect(await state()).toEqual({ content: "FLAT", path: "aidlc-docs/aidlc-state.md" });
  });

  it("still follows active-intent to an archived record", async () => {
    const path = record("260620-inventory-api");
    record("260624-export-bug");
    registry([["260620-inventory-api", "archived"]]);
    put("aidlc/spaces/default/intents/active-intent", "260620-inventory-api\n");
    expect(await state()).toEqual({ content: "STATE default/260620-inventory-api", path });
  });

  it("uses the default space when active-space names a space that does not exist", async () => {
    const path = record("260624-export-bug");
    record("260702-refunds", "payments-team");
    put("aidlc/active-space", "gone-team\n");
    expect(await state()).toEqual({ content: "STATE default/260624-export-bug", path });
  });

  it("returns null when several spaces hold records and none is marked current", async () => {
    record("260624-export-bug", "orders-team");
    record("260702-refunds", "payments-team");
    put("aidlc-docs/aidlc-state.md", "FLAT");
    expect(await state()).toBeNull();
  });

  it("reads aidlc-docs/ when several spaces exist and none holds a record", async () => {
    mkdirSync(join(eng, "aidlc", "spaces", "orders-team", "intents"), { recursive: true });
    mkdirSync(join(eng, "aidlc", "spaces", "payments-team", "intents"), { recursive: true });
    put("aidlc-docs/aidlc-state.md", "FLAT");
    expect(await state()).toEqual({ content: "FLAT", path: "aidlc-docs/aidlc-state.md" });
  });

  it("prefers the CLI record when both layouts exist", async () => {
    put("aidlc-docs/aidlc-state.md", "FLAT");
    const path = record("260624-export-bug");
    expect(await state()).toEqual({ content: "STATE default/260624-export-bug", path });
  });

  it("falls back to aidlc-docs/ when the CLI layout holds no record yet", async () => {
    mkdirSync(join(eng, "aidlc", "spaces", "default", "intents"), { recursive: true });
    put("aidlc-docs/aidlc-state.md", "FLAT");
    expect(await state()).toEqual({ content: "FLAT", path: "aidlc-docs/aidlc-state.md" });
  });

  it("ignores a pointer file that is not a plain folder name", async () => {
    writeFileSync(join(base, "aidlc-state.md"), "SECRET-OUTSIDE");
    const path = record("260624-export-bug");
    put("aidlc/spaces/default/intents/active-intent", "../../../../..\n");
    const result = await handleGetEngagementContext(ctx, { engagementDir: eng });
    expect(result.aidlcState).toEqual({ content: "STATE default/260624-export-bug", path });
    expect(JSON.stringify(result)).not.toContain("SECRET-OUTSIDE");
  });

  it("ignores a pointer file that names a path inside the engagement folder", async () => {
    record("260620-inventory-api");
    record("260624-export-bug");
    put("aidlc/spaces/default/intents/260620-inventory-api/nested/aidlc-state.md", "NESTED");
    put("aidlc/spaces/default/intents/active-intent", "260620-inventory-api/nested\n");
    expect(await state()).toBeNull();
  });

  it("ignores a pointer that is a folder, not a file", async () => {
    const path = record("260624-export-bug");
    mkdirSync(join(eng, "aidlc", "spaces", "default", "intents", "active-intent"));
    expect(await state()).toEqual({ content: "STATE default/260624-export-bug", path });
  });

  it("ignores a pointer file that names a record without a state file", async () => {
    const path = record("260624-export-bug");
    put("aidlc/spaces/default/intents/active-intent", "260101-gone\n");
    expect(await state()).toEqual({ content: "STATE default/260624-export-bug", path });
  });

  describe.runIf(posix)("symlinks", () => {
    it("does not read a CLI record through a symlinked aidlc folder", async () => {
      const outside = join(base, "outside");
      mkdirSync(join(outside, "spaces", "default", "intents", "260624-export-bug"), {
        recursive: true,
      });
      writeFileSync(
        join(outside, "spaces", "default", "intents", "260624-export-bug", "aidlc-state.md"),
        "SECRET-OUTSIDE",
      );
      symlinkSync(outside, join(eng, "aidlc"));
      const result = await handleGetEngagementContext(ctx, { engagementDir: eng });
      expect(result.aidlcState).toBeNull();
      expect(JSON.stringify(result)).not.toContain("SECRET-OUTSIDE");
    });

    it("skips a record folder that is a symlink to a folder inside the engagement", async () => {
      put("elsewhere/aidlc-state.md", "ELSEWHERE");
      const path = record("260624-export-bug");
      symlinkSync(
        join(eng, "elsewhere"),
        join(eng, "aidlc", "spaces", "default", "intents", "260101-linked"),
      );
      expect(await state()).toEqual({ content: "STATE default/260624-export-bug", path });
    });

    it("skips a record folder that is a symlink", async () => {
      const outside = join(base, "outside-record");
      mkdirSync(outside);
      writeFileSync(join(outside, "aidlc-state.md"), "SECRET-OUTSIDE");
      const path = record("260624-export-bug");
      symlinkSync(outside, join(eng, "aidlc", "spaces", "default", "intents", "260101-linked"));
      const result = await handleGetEngagementContext(ctx, { engagementDir: eng });
      expect(result.aidlcState).toEqual({ content: "STATE default/260624-export-bug", path });
      expect(JSON.stringify(result)).not.toContain("SECRET-OUTSIDE");
    });
  });
});
