/**
 * appLevel / appType / primaryDescription have one location: `workload.*`
 * in the intention (and `intake.workload.*` in state/current.yaml).
 */
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildHandlerContext,
  handleLoadIntention,
  handlePatchIntention,
} from "../src/mcp/handlers.js";
import { liftWorkloadFields } from "../src/intention/patch.js";

const workspaceRoot = resolve(__dirname, "..", "..");
const base = {
  schemaVersion: "1",
  customer: "acme-bank",
  industry: "financial-services",
  goals: ["build"],
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("workload fields", () => {
  it("moves a top-level appLevel under workload on load, with a warning", async () => {
    const ctx = buildHandlerContext(workspaceRoot);
    const r = await handleLoadIntention(ctx, { ...base, appLevel: "PoC", appType: "rag-assistant" });
    const intention = ctx.intentions.get(r.intentionId)!;
    expect(intention.workload).toEqual({ appLevel: "PoC", appType: "rag-assistant" });
    expect((intention as unknown as Record<string, unknown>).appLevel).toBeUndefined();
    expect(r.warnings).toHaveLength(2);
  });

  it("loads workload.appLevel as-is with no warnings", async () => {
    const ctx = buildHandlerContext(workspaceRoot);
    const r = await handleLoadIntention(ctx, { ...base, workload: { appLevel: "MVP" } });
    expect(ctx.intentions.get(r.intentionId)!.workload).toEqual({ appLevel: "MVP" });
    expect(r.warnings).toBeUndefined();
  });

  it("keeps workload.appLevel when a conflicting top-level value is also sent", () => {
    const raw: Record<string, unknown> = { appLevel: "PoC", workload: { appLevel: "MVP" } };
    const warnings = liftWorkloadFields(raw);
    expect(raw).toEqual({ workload: { appLevel: "MVP" } });
    expect(warnings[0]).toMatch(/ignored the top-level value/);
  });

  it("a merge patch of workload.appLevel keeps the other workload fields", async () => {
    const ctx = buildHandlerContext(workspaceRoot);
    const { intentionId } = await handleLoadIntention(ctx, {
      ...base,
      workload: { appType: "rag-assistant", appLevel: "PoC" },
    });
    const r = await handlePatchIntention(ctx, { intentionId, patch: { workload: { appLevel: "MVP" } } });
    expect(r.intention.workload).toEqual({ appType: "rag-assistant", appLevel: "MVP" });
  });

  it("a patch with top-level appLevel lands under workload", async () => {
    const ctx = buildHandlerContext(workspaceRoot);
    const { intentionId } = await handleLoadIntention(ctx, { ...base, workload: { appType: "rag-assistant" } });
    const r = await handlePatchIntention(ctx, {
      intentionId,
      patch: { appLevel: "Production" } as Record<string, unknown>,
    });
    expect(r.intention.workload).toEqual({ appType: "rag-assistant", appLevel: "Production" });
    expect(r.warnings).toHaveLength(1);
  });

  it("program docs never point at a top-level appLevel or the removed ace CLI", () => {
    const offenders: string[] = [];
    const programs = join(workspaceRoot, "programs");
    for (const rel of readdirSync(programs, { recursive: true }) as string[]) {
      if (!rel.endsWith(".md")) continue;
      const text = readFileSync(join(programs, rel), "utf-8");
      if (/state\.appLevel|--app-level=|`ace [a-z]/.test(text)) offenders.push(rel);
    }
    expect(offenders).toEqual([]);
  });
});
