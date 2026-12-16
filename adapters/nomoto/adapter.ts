/**
 * NoMoTo platform adapter.
 *
 * NoMoTo coordinates coding-agent sessions in a target project and loads the
 * project's root AGENTS.md. The FDE entry lives under .nomoto/ so projects can
 * reference it from their own instructions.
 */

import type {
  EngagementSpec,
  PlatformAdapter,
  PlatformCapability,
  ReferenceFile,
  RenderContext,
  Skill,
  SteeringFile,
  WrittenFile,
} from "../../core/src/renderer/index.js";
import { capabilitySet } from "../_shared/helpers.js";

const capabilities = capabilitySet({});

export const nomotoAdapter: PlatformAdapter = {
  id: "nomoto",
  targetDir: ".nomoto",
  style: "file",
  capabilities,

  renderSteering(steering: SteeringFile, _ctx: RenderContext): WrittenFile[] {
    const heading = steering.inclusion === "auto" && steering.match
      ? `When working on \`${steering.match}\``
      : `${steering.programId}/${steering.id}`;
    return [{ path: ".nomoto/AGENTS.md", content: `## ${heading}\n\n${steering.body}` }];
  },

  renderSkill(skill: Skill, _ctx: RenderContext): WrittenFile[] {
    const skillPath = `skills/${skill.programId}-${skill.id}.md`;
    const indexLines = [
      `## Skill: ${skill.name}`,
      "",
      `${skill.description} [Read skill](${skillPath}).`,
    ];
    const skillLines = [`# ${skill.name}`, ""];

    if (skill.trigger.kind === "command") {
      indexLines.push(`Invocation: say \`\"${skill.trigger.phrase}\"\`.`);
      skillLines.push(`> **Invocation:** Say \"${skill.trigger.phrase}\" to run this skill.`, "");
    }
    skillLines.push(skill.body);

    return [
      { path: ".nomoto/AGENTS.md", content: indexLines.join("\n") },
      { path: `.nomoto/${skillPath}`, content: skillLines.join("\n") },
    ];
  },

  renderReference(reference: ReferenceFile, _ctx: RenderContext): WrittenFile[] {
    return [{
      path: `.nomoto/references/${reference.programId}/${reference.filename}`,
      content: reference.body,
    }];
  },

  renderSpec(spec: EngagementSpec, _ctx: RenderContext): WrittenFile[] {
    const content = [
      `# Engagement: ${spec.engagementId}`,
      "",
      `Current stage: ${spec.currentStage}`,
      "",
      "Activated programs:",
      ...spec.activatedPrograms.map((program) => `- ${program}`),
      "",
      spec.summary,
    ].join("\n");
    return [
      { path: ".nomoto/engagement.md", content },
      { path: ".nomoto/AGENTS.md", content: "Read the [engagement summary](engagement.md) for the active programs." },
    ];
  },

  supports(capability: PlatformCapability): boolean {
    return capabilities.has(capability);
  },
};
