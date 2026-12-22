/**
 * Intention patch semantics.
 *
 * Skills (notably the AIM bootstrap skill) and the MCP
 * `fde_patch_intention` tool update a loaded intention incrementally.
 * This module exposes the two documented modes:
 *
 *   - `"replace"`: the patch becomes the new intention wholesale; the
 *     caller still gets schema validation on the way out.
 *   - `"merge"`: deep-merge of subtree objects (`aim`, `cloud`,
 *     `production`, `team`, `workload`), concat-dedupe of arrays (`goals`,
 *     `team.primaryAgenticPlatforms`), and shallow replace of scalar
 *     fields. The `updatedAt` field is overwritten from the patch if
 *     present, otherwise left as the base value.
 *
 * Both modes are idempotent: applying the same patch twice yields the
 * same result (correctness property P7). The returned intention is
 * re-validated against the schema before it is handed back to the
 * caller.
 */

import { validateIntention } from "./loader.js";
import type { Intention } from "./types.js";
import { RETIRED_PLATFORM_TARGETS } from "../renderer/retired.js";

export type PatchMode = "replace" | "merge";

/**
 * Fields that belong under `workload` in the intention. Agents often send
 * them at the top level (the docs used to say `state.appLevel`).
 */
const WORKLOAD_FIELDS = ["appLevel", "appType", "primaryDescription"] as const;

/**
 * Remove platform ids retired in 0.6.0 from `team.primaryAgenticPlatforms`,
 * in place, so intentions saved by older versions still validate.
 *
 * @returns one warning per removed id (empty when nothing was removed)
 */
export function dropRetiredPlatforms(raw: unknown): string[] {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return [];
  const team = (raw as Record<string, unknown>).team;
  if (!team || typeof team !== "object" || Array.isArray(team)) return [];
  const t = team as Record<string, unknown>;
  if (!Array.isArray(t.primaryAgenticPlatforms)) return [];
  const removed = t.primaryAgenticPlatforms.filter(
    (p): p is string => typeof p === "string" && RETIRED_PLATFORM_TARGETS.includes(p),
  );
  if (removed.length === 0) return [];
  t.primaryAgenticPlatforms = t.primaryAgenticPlatforms.filter(
    (p) => !(typeof p === "string" && RETIRED_PLATFORM_TARGETS.includes(p)),
  );
  return removed.map(
    (p) => `platform '${p}' was removed in 0.6.0; dropped it from team.primaryAgenticPlatforms`,
  );
}

/**
 * Move top-level `appLevel` / `appType` / `primaryDescription` into
 * `workload`, in place, so `workload.<field>` stays the single location.
 * A value already set under `workload` wins over the top-level one.
 *
 * @returns one warning per field that was moved (empty when nothing moved)
 */
export function liftWorkloadFields(raw: unknown): string[] {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return [];
  const obj = raw as Record<string, unknown>;
  const warnings: string[] = [];
  for (const field of WORKLOAD_FIELDS) {
    if (!(field in obj)) continue;
    const value = obj[field];
    delete obj[field];
    const existing = obj.workload;
    const workload =
      existing && typeof existing === "object" && !Array.isArray(existing)
        ? (existing as Record<string, unknown>)
        : {};
    if (workload[field] === undefined) {
      workload[field] = value;
      warnings.push(`'${field}' belongs under 'workload'; moved it to workload.${field}`);
    } else {
      warnings.push(
        `'${field}' belongs under 'workload'; ignored the top-level value because workload.${field} is already set`,
      );
    }
    obj.workload = workload;
  }
  return warnings;
}

export type IntentionPatch = Partial<Intention>;

/**
 * Apply a patch to a loaded intention.
 *
 * @param base - The currently loaded intention.
 * @param patch - Partial intention. In `"replace"` mode the patch must
 *                itself be a schema-valid Intention.
 * @param mode - `"merge"` (default) or `"replace"`.
 * @param schemasDir - Path to the schemas directory for re-validation.
 * @returns A schema-valid, re-validated Intention.
 */
export function applyIntentionPatch(
  base: Intention,
  patch: IntentionPatch,
  mode: PatchMode,
  schemasDir: string,
): Intention {
  const next = mode === "replace" ? ({ ...patch } as unknown) : deepMerge(base, patch);
  return validateIntention(next, schemasDir);
}

function deepMerge(base: Intention, patch: IntentionPatch): Intention {
  const out: Record<string, unknown> = { ...(base as unknown as Record<string, unknown>) };

  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) continue;

    if (
      key === "aim" ||
      key === "cloud" ||
      key === "production" ||
      key === "team" ||
      key === "workload"
    ) {
      const baseSub = (base as unknown as Record<string, unknown>)[key];
      out[key] = mergeSubtree(baseSub, value, key);
      continue;
    }

    if (key === "goals" && Array.isArray(value)) {
      const baseGoals = Array.isArray(base.goals) ? base.goals : [];
      out[key] = [...new Set([...baseGoals, ...(value as string[])])];
      continue;
    }

    out[key] = value;
  }

  return out as unknown as Intention;
}

function mergeSubtree(baseValue: unknown, patchValue: unknown, key: string): unknown {
  if (
    baseValue == null ||
    typeof baseValue !== "object" ||
    patchValue == null ||
    typeof patchValue !== "object"
  ) {
    return patchValue;
  }

  const merged: Record<string, unknown> = {
    ...(baseValue as Record<string, unknown>),
  };

  for (const [k, v] of Object.entries(patchValue as Record<string, unknown>)) {
    if (v === undefined) continue;
    // Special-case for team.primaryAgenticPlatforms: concat-dedupe.
    if (key === "team" && k === "primaryAgenticPlatforms" && Array.isArray(v)) {
      const baseArr = Array.isArray((baseValue as Record<string, unknown>)[k])
        ? ((baseValue as Record<string, unknown>)[k] as string[])
        : [];
      merged[k] = [...new Set([...baseArr, ...(v as string[])])];
      continue;
    }
    merged[k] = v;
  }

  return merged;
}
