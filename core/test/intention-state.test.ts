import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  buildHandlerContext,
  handleGetEngagementContext,
  handleLoadIntention,
  handlePatchIntention,
  handleRender,
  type HandlerContext,
} from "../src/mcp/handlers.js";
import { loadState, readHistory, updateState, verifyStateIntegrity } from "../src/state/index.js";

const workspaceRoot = resolve(__dirname, "..", "..");

// validateEngagementDir blocks /tmp, so fall back to the home dir where
// the OS temp dir lives under it (Linux CI).
const tmpBase = tmpdir().startsWith("/tmp") ? homedir() : tmpdir();

const baseIntention = {
  schemaVersion: "1",
  customer: "acme-bank",
  industry: "financial-services",
  regulated: false,
  goals: ["build"],
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("intention patches and engagement state", () => {
  let ctx: HandlerContext;
  let dir: string;

  beforeEach(() => {
    ctx = buildHandlerContext(workspaceRoot);
    dir = mkdtempSync(join(tmpBase, "fde-state-"));
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  const render = (intentionId: string) =>
    handleRender(ctx, { intentionId, engagementDir: dir, targets: ["kiro"] });

  it("records a patch made after render in history, current.yaml and intention.json", async () => {
    const { intentionId } = await handleLoadIntention(ctx, { ...baseIntention });
    await render(intentionId);

    const result = await handlePatchIntention(ctx, {
      intentionId,
      patch: { regulated: true },
      reason: "Customer confirmed KYC data is regulated",
    });

    expect(result.recordedIn).toBe(dir);
    const last = readHistory(dir).at(-1)!;
    expect(last.kind).toBe("intention-patched");
    expect(last.detail.fields).toEqual(["regulated"]);
    expect(last.detail.reason).toBe("Customer confirmed KYC data is regulated");
    expect(loadState(dir).intake.regulated).toBe(true);
    const onDisk = JSON.parse(readFileSync(join(dir, "state", "intention.json"), "utf8"));
    expect(onDisk.intention.regulated).toBe(true);
    expect(verifyStateIntegrity(dir).ok).toBe(true);
  });

  it("queues a patch made before the first render and records it in engagement-created", async () => {
    const { intentionId } = await handleLoadIntention(ctx, { ...baseIntention });
    const result = await handlePatchIntention(ctx, {
      intentionId,
      patch: { regulated: true },
      reason: "regulated",
    });
    expect(result.recordedIn).toBeNull();

    await render(intentionId);

    const history = readHistory(dir);
    expect(history).toHaveLength(1);
    expect(history[0]!.kind).toBe("engagement-created");
    expect(history[0]!.detail.regulated).toBe(true);
    expect(history[0]!.detail.patches).toMatchObject([{ fields: ["regulated"], reason: "regulated" }]);
  });

  it("syncs an intention changed outside fde_patch_intention into current.yaml on re-render", async () => {
    const { intentionId } = await handleLoadIntention(ctx, { ...baseIntention });
    await render(intentionId);

    // A fresh session that loads a changed intention and renders the same folder.
    const ctx2 = buildHandlerContext(workspaceRoot);
    ctx = ctx2;
    const { intentionId: id2 } = await handleLoadIntention(ctx2, {
      ...baseIntention,
      regulated: true,
    });
    await render(id2);

    const last = readHistory(dir).at(-1)!;
    expect(last.kind).toBe("intention-synced");
    expect(last.detail.changedFields).toEqual(["regulated"]);
    expect(loadState(dir).intake.regulated).toBe(true);
    expect(verifyStateIntegrity(dir).ok).toBe(true);
  });

  it("does not add history when re-rendering an unchanged intention", async () => {
    const { intentionId } = await handleLoadIntention(ctx, { ...baseIntention });
    await render(intentionId);
    await render(intentionId);

    expect(readHistory(dir)).toHaveLength(1);
  });

  // Skills such as aws-aidlc/sync-to-fde-intake write their own keys under
  // intake.* (primaryUser, dataCeiling, discoveryComplete, ...). The bridge
  // steering declares current.yaml merge-only, so a re-render must keep them.
  const skillIntake = {
    primaryUser: "Compliance analyst who works KYC cases.",
    dataCeiling: "Synthetic data only.",
    parkedFields: [],
    discoveryComplete: true,
    discoverySource: "aidlc",
    appLevel: "PoC",
  };

  const writeSkillIntake = () =>
    updateState(
      dir,
      { intake: { ...loadState(dir).intake, ...skillIntake } },
      { actor: "fde", kind: "discovery-complete", detail: {} },
    );

  it("keeps skill-written intake fields when re-rendering an unchanged intention", async () => {
    const { intentionId } = await handleLoadIntention(ctx, { ...baseIntention });
    await render(intentionId);
    writeSkillIntake();

    await render(intentionId);

    const after = loadState(dir);
    expect(after.intake).toMatchObject(skillIntake);
    expect(after.intake.customer).toBe("acme-bank");
    // Nothing about the intention changed, so no intention-synced row.
    expect(readHistory(dir).map((d) => d.kind)).toEqual(["engagement-created", "discovery-complete"]);
    expect(verifyStateIntegrity(dir).ok).toBe(true);
  });

  it("treats an equivalent updatedAt written in another timestamp format as unchanged", async () => {
    const { intentionId } = await handleLoadIntention(ctx, { ...baseIntention });
    await render(intentionId);
    // A skill (or a human) rewrote the timestamp in YAML 1.1 style.
    updateState(
      dir,
      { intake: { ...loadState(dir).intake, updatedAt: "2026-01-01 00:00:00+00:00" } },
      { actor: "fde", kind: "hand-edit", detail: {} },
    );

    await render(intentionId);

    expect(readHistory(dir).map((d) => d.kind)).toEqual(["engagement-created", "hand-edit"]);
  });

  it("keeps skill-written intake fields when syncing a changed intention", async () => {
    const { intentionId } = await handleLoadIntention(ctx, { ...baseIntention });
    await render(intentionId);
    writeSkillIntake();

    const ctx2 = buildHandlerContext(workspaceRoot);
    ctx = ctx2;
    const { intentionId: id2 } = await handleLoadIntention(ctx2, { ...baseIntention, regulated: true });
    await render(id2);

    const state = loadState(dir);
    expect(state.intake.regulated).toBe(true);
    expect(state.intake).toMatchObject(skillIntake);
    const last = readHistory(dir).at(-1)!;
    expect(last.kind).toBe("intention-synced");
    expect(last.detail.changedFields).toEqual(["regulated"]);
  });

  it("keeps skill-written intake fields when patching the intention", async () => {
    const { intentionId } = await handleLoadIntention(ctx, { ...baseIntention });
    await render(intentionId);
    writeSkillIntake();

    await handlePatchIntention(ctx, { intentionId, patch: { regulated: true }, reason: "KYC" });

    const state = loadState(dir);
    expect(state.intake.regulated).toBe(true);
    expect(state.intake).toMatchObject(skillIntake);
  });

  it("drops intention-owned fields removed by a replace patch but keeps skill fields", async () => {
    const { intentionId } = await handleLoadIntention(ctx, { ...baseIntention, notes: "first draft" });
    await render(intentionId);
    writeSkillIntake();

    await handlePatchIntention(ctx, {
      intentionId,
      patch: { ...baseIntention, regulated: true },
      mode: "replace",
    });

    const state = loadState(dir);
    expect(state.intake.notes).toBeUndefined();
    expect(state.intake.regulated).toBe(true);
    expect(state.intake).toMatchObject(skillIntake);
  });

  it("records into a resumed engagement without re-rendering", async () => {
    const { intentionId } = await handleLoadIntention(ctx, { ...baseIntention });
    await render(intentionId);

    const ctx2 = buildHandlerContext(workspaceRoot);
    const resumed = await handleGetEngagementContext(ctx2, { engagementDir: dir });
    const result = await handlePatchIntention(ctx2, {
      intentionId: resumed.intentionId!,
      patch: { regulated: true },
    });

    expect(result.recordedIn).toBe(dir);
    expect(readHistory(dir).at(-1)!.kind).toBe("intention-patched");
  });
});

describe("fde_load_intention schemaVersion", () => {
  const ctx = buildHandlerContext(workspaceRoot);

  for (const version of [1, "1.0", "1"]) {
    it(`accepts schemaVersion ${JSON.stringify(version)} as "1"`, async () => {
      const { intentionId } = await handleLoadIntention(ctx, { ...baseIntention, schemaVersion: version });
      expect(ctx.intentions.get(intentionId)!.schemaVersion).toBe("1");
    });
  }

  it("still rejects other versions", async () => {
    await expect(handleLoadIntention(ctx, { ...baseIntention, schemaVersion: "2" })).rejects.toThrow(
      /validation failed/,
    );
  });
});
