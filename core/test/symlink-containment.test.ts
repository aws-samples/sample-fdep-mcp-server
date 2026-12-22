/**
 * Regression tests: symlinks inside an engagement folder must not let the
 * kit read or write outside it (e.g. a cloned repo that commits
 * `.kiro -> ../outside`).
 */
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  buildHandlerContext,
  handleGetEngagementContext,
  handleInitWorkspace,
  handleInstallAssets,
} from "../src/mcp/handlers.js";
import { writeManaged, type RenderReport } from "../src/renderer/managed.js";
import { assertInsideEngagement, PathValidationError } from "../src/security/path-validation.js";
import { initState } from "../src/state/index.js";

const workspaceRoot = resolve(__dirname, "..", "..");
// Creating symlinks on Windows needs extra privileges; the guard is still
// compiled and exercised there, but these fixtures are POSIX-only.
const posix = process.platform !== "win32";

function filesUnder(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => e.name);
}

describe.runIf(posix)("symlink containment", () => {
  let base: string;
  let eng: string;
  let outside: string;

  beforeEach(() => {
    base = mkdtempSync(join(tmpdir(), "fde-symlink-"));
    eng = join(base, "eng");
    outside = join(base, "outside");
    mkdirSync(eng);
    mkdirSync(outside);
  });
  afterEach(() => {
    rmSync(base, { recursive: true, force: true });
  });

  describe("assertInsideEngagement", () => {
    it("allows existing and not-yet-created paths inside the folder", () => {
      writeFileSync(join(eng, "a.md"), "x");
      expect(assertInsideEngagement(join(eng, "a.md"), eng)).toBe(join(eng, "a.md"));
      expect(() => assertInsideEngagement(join(eng, "new", "deep", "b.md"), eng)).not.toThrow();
    });

    it("rejects a path under a symlinked folder that points outside", () => {
      symlinkSync(outside, join(eng, ".kiro"));
      expect(() => assertInsideEngagement(join(eng, ".kiro", "skills", "x.md"), eng)).toThrow(
        PathValidationError,
      );
    });

    it("rejects a file symlink, even one pointing inside the folder", () => {
      writeFileSync(join(eng, "real.md"), "x");
      symlinkSync(join(eng, "real.md"), join(eng, "link.md"));
      expect(() => assertInsideEngagement(join(eng, "link.md"), eng)).toThrow(PathValidationError);
    });

    it("rejects a dangling file symlink (writeFileSync would create its target)", () => {
      symlinkSync(join(outside, "created-by-kit.md"), join(eng, "README.md"));
      expect(() => assertInsideEngagement(join(eng, "README.md"), eng)).toThrow(
        /through symlink/,
      );
    });

    it("rejects a path under a dangling symlinked folder", () => {
      symlinkSync(join(outside, "missing"), join(eng, ".kiro"));
      expect(() => assertInsideEngagement(join(eng, ".kiro", "x.md"), eng)).toThrow(
        /broken symlink/,
      );
    });

    it("allows a symlinked folder that resolves inside the engagement folder", () => {
      mkdirSync(join(eng, "docs"));
      symlinkSync(join(eng, "docs"), join(eng, "docs-link"));
      expect(() => assertInsideEngagement(join(eng, "docs-link", "x.md"), eng)).not.toThrow();
    });

    it("allows the engagement folder itself to be a symlink", () => {
      const linkedEng = join(base, "eng-link");
      symlinkSync(eng, linkedEng);
      expect(() => assertInsideEngagement(linkedEng, linkedEng)).not.toThrow();
      expect(() => assertInsideEngagement(join(linkedEng, "state", "x"), linkedEng)).not.toThrow();
    });

    it("rejects a sibling folder that shares the root's name as a prefix", () => {
      const sibling = join(base, "eng-evil");
      mkdirSync(sibling);
      symlinkSync(sibling, join(eng, "s"));
      expect(() => assertInsideEngagement(join(eng, "s", "x.md"), eng)).toThrow(PathValidationError);
    });
  });

  describe("renderer (writeManaged)", () => {
    it("reports an unsafe-path conflict and writes nothing outside", () => {
      symlinkSync(outside, join(eng, ".kiro"));
      const report: RenderReport = { written: [], skipped: [], conflicts: [] };
      writeManaged({ path: ".kiro/steering/rule.md", content: "# rule\n" }, eng, report);
      expect(report.written).toEqual([]);
      expect(report.conflicts).toHaveLength(1);
      expect(report.conflicts[0]).toMatchObject({
        targetPath: ".kiro/steering/rule.md",
        reason: "unsafe-path",
      });
      expect(filesUnder(outside)).toEqual([]);
    });
  });

  describe("MCP handlers", () => {
    const ctx = buildHandlerContext(workspaceRoot);

    it("fde_init_workspace still works in a brand-new folder", async () => {
      const fresh = join(base, "fresh");
      const result = await handleInitWorkspace(ctx, { workspaceDir: fresh });
      expect(result.installed.length).toBeGreaterThan(0);
      expect(filesUnder(outside)).toEqual([]);
    });

    it("fde_init_workspace refuses a .kiro symlink that points outside", async () => {
      symlinkSync(outside, join(eng, ".kiro"));
      await expect(handleInitWorkspace(ctx, { workspaceDir: eng })).rejects.toThrow(
        PathValidationError,
      );
      expect(filesUnder(outside)).toEqual([]);
    });

    it("fde_init_workspace refuses a symlinked skill folder inside .kiro/skills", async () => {
      mkdirSync(join(eng, ".kiro", "skills"), { recursive: true });
      symlinkSync(outside, join(eng, ".kiro", "skills", "fde-orchestration-init-engagement"));
      await expect(handleInitWorkspace(ctx, { workspaceDir: eng })).rejects.toThrow(
        PathValidationError,
      );
      expect(filesUnder(outside)).toEqual([]);
    });

    it("fde_install_assets refuses a symlinked rules folder", async () => {
      symlinkSync(outside, join(eng, ".kiro"));
      await expect(
        handleInstallAssets(ctx, { programId: "aws-aidlc", engagementDir: eng, target: "kiro" }),
      ).rejects.toThrow(PathValidationError);
      expect(filesUnder(outside)).toEqual([]);
    });

    it("fde_get_engagement_context does not read through a symlinked folder", async () => {
      mkdirSync(join(outside, "aidlc"));
      writeFileSync(join(outside, "aidlc", "aidlc-state.md"), "SECRET-OUTSIDE");
      symlinkSync(join(outside, "aidlc"), join(eng, "aidlc-docs"));
      const result = await handleGetEngagementContext(ctx, { engagementDir: eng });
      expect(result.aidlcState).toBeNull();
      expect(JSON.stringify(result)).not.toContain("SECRET-OUTSIDE");
    });

    it("state writes refuse a symlinked state folder", () => {
      symlinkSync(outside, join(eng, "state"));
      const now = new Date().toISOString();
      expect(() =>
        initState(eng, {
          customer: "c",
          intent: [],
          intake: {},
          currentStage: "intent",
          decisions: [],
          startedAt: now,
          updatedAt: now,
        }),
      ).toThrow(PathValidationError);
      expect(filesUnder(outside)).toEqual([]);
    });
  });
});
