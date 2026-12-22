/**
 * Platform targets retired in 0.6.0: clear errors, and older intentions
 * that still list them keep working.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  buildHandlerContext,
  handleGetEngagementContext,
  handleLoadIntention,
  handlePatchIntention,
  handleRender,
  handleResolve,
} from "../src/mcp/handlers.js";
import { getAdapter, listAdapters } from "../src/renderer/registry.js";
import { RETIRED_PLATFORM_TARGETS } from "../src/renderer/retired.js";

const workspaceRoot = resolve(__dirname, "..", "..");
const tmpBase = tmpdir().startsWith("/tmp") ? homedir() : tmpdir();
const base = {
  schemaVersion: "1",
  customer: "acme-bank",
  industry: "financial-services",
  goals: ["build"],
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("retired platform targets", () => {
  let dir: string;
  beforeEach(() => {
    dir = mkdtempSync(join(tmpBase, "fde-retired-"));
  });
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it("registers exactly the supported targets", () => {
    expect(listAdapters().sort()).toEqual(
      ["claude", "cline", "codex", "copilot", "cursor", "kiro", "mcp"].sort(),
    );
  });

  it("explains that a retired target was removed", () => {
    for (const t of RETIRED_PLATFORM_TARGETS) {
      expect(() => getAdapter(t)).toThrow(/removed in 0\.6\.0/);
    }
  });

  it("every supported target renders", async () => {
    const ctx = buildHandlerContext(workspaceRoot);
    const { intentionId } = await handleLoadIntention(ctx, base);
    await handleResolve(ctx, { intentionId });
    for (const t of listAdapters()) {
      const out = join(dir, t);
      const r = await handleRender(ctx, { intentionId, engagementDir: out, targets: [t] as never });
      expect(r.report.conflicts).toEqual([]);
      if (t !== "mcp") expect(r.report.written.length).toBeGreaterThan(0);
    }
  });

  it("drops a retired platform from an intention on load, with a warning", async () => {
    const ctx = buildHandlerContext(workspaceRoot);
    const r = await handleLoadIntention(ctx, {
      ...base,
      team: { primaryAgenticPlatforms: ["kiro", "windsurf", "aider"] },
    });
    expect(ctx.intentions.get(r.intentionId)!.team?.primaryAgenticPlatforms).toEqual(["kiro"]);
    expect(r.warnings).toHaveLength(2);
  });

  it("resumes and patches an engagement saved with a retired platform", async () => {
    const ctx = buildHandlerContext(workspaceRoot);
    mkdirSync(join(dir, "state"), { recursive: true });
    writeFileSync(
      join(dir, "state", "intention.json"),
      JSON.stringify({
        intentionId: "old-id",
        intention: { ...base, team: { primaryAgenticPlatforms: ["zed", "claude"] } },
      }),
    );
    const resumed = await handleGetEngagementContext(ctx, { engagementDir: dir });
    expect(resumed.intention?.team?.primaryAgenticPlatforms).toEqual(["claude"]);
    const p = await handlePatchIntention(ctx, { intentionId: "old-id", patch: { regulated: true } });
    expect(p.intention.regulated).toBe(true);
    expect(p.intention.team?.primaryAgenticPlatforms).toEqual(["claude"]);
  });
});
