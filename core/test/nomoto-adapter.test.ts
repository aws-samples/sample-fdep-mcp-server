import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildHandlerContext, type HandlerContext } from "../src/mcp/handlers.js";
import { dispatchTool } from "../src/mcp/server.js";

const workspaceRoot = resolve(__dirname, "../..");
const tmpBase = tmpdir().startsWith("/tmp") ? homedir() : tmpdir();
const projectInstructions = "# Project rules\n\nKeep existing instructions.\n";

describe("NoMoTo workspace target", () => {
  let ctx: HandlerContext;
  let dir: string;

  beforeEach(() => {
    ctx = buildHandlerContext(workspaceRoot);
    dir = mkdtempSync(join(tmpBase, "fde-nomoto-"));
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it("renders project instructions, skills and references for a NoMoTo engagement", async () => {
    const { intentionId } = await dispatchTool(ctx, "fde_load_intention", {
      schemaVersion: "1",
      customer: "sample-project",
      goals: ["build", "aidlc"],
      team: { primaryAgenticPlatforms: ["nomoto"] },
      updatedAt: "2026-01-01T00:00:00.000Z",
    }) as { intentionId: string };

    writeFileSync(join(dir, "AGENTS.md"), projectInstructions);
    const render = () => dispatchTool(ctx, "fde_render", {
      intentionId,
      engagementDir: dir,
      targets: ["nomoto", "kiro"],
    });
    await render();

    const entry = readFileSync(join(dir, ".nomoto/AGENTS.md"), "utf8");
    expect(entry).toContain("Consult References");
    expect(entry).toContain("skills/ai-native-app-builder-build-aws-app.md");
    expect(entry).toContain("engagement.md");
    expect(readFileSync(join(dir, ".nomoto/skills/ai-native-app-builder-build-aws-app.md"), "utf8"))
      .toContain("FDE_MANAGED");
    expect(readFileSync(join(dir, ".nomoto/references/ai-native-app-builder/layer-0-infrastructure.md"), "utf8"))
      .toContain("Infrastructure");
    expect(readFileSync(join(dir, ".nomoto/engagement.md"), "utf8")).toContain("ai-native-app-builder");

    await render();
    expect(readFileSync(join(dir, ".nomoto/AGENTS.md"), "utf8")).toBe(entry);
    expect(readFileSync(join(dir, "AGENTS.md"), "utf8")).toBe(projectInstructions);
  });

  it("installs the bundled AI-DLC rules without overwriting project instructions", async () => {
    writeFileSync(join(dir, "AGENTS.md"), projectInstructions);
    await dispatchTool(ctx, "fde_install_assets", {
      programId: "aws-aidlc",
      engagementDir: dir,
      target: "nomoto",
    });

    expect(readFileSync(join(dir, "AGENTS.md"), "utf8")).toBe(projectInstructions);
    expect(readFileSync(join(dir, ".aidlc-rules/core-workflow.md"), "utf8")).toContain(".aidlc-rule-details/");
    expect(readFileSync(join(dir, ".aidlc-rule-details/common/process-overview.md"), "utf8"))
      .toContain("AI-DLC Adaptive Workflow Overview");
  });
});
