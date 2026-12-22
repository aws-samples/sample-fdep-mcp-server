/**
 * Platform targets removed in 0.6.0. The products were retired or are no
 * longer maintained, or the adapter wrote files the tool does not read:
 *   - chatgpt-custom-gpt: OpenAI retired custom GPTs (Dec 2026)
 *   - gemini-code-assist: Google ended Gemini Code Assist (2026)
 *   - continue: archived after its acquisition (Jun 2026)
 *   - windsurf: renamed Devin Desktop; Cascade agent retired (2026)
 *   - aider: no longer developed; does not read an .aider/ folder
 *   - zed: reads AGENTS.md (use the codex target), not .zed/
 */
export const RETIRED_PLATFORM_TARGETS: readonly string[] = [
  "chatgpt-custom-gpt",
  "gemini-code-assist",
  "continue",
  "windsurf",
  "aider",
  "zed",
];
