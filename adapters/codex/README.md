# Codex adapter

Target `codex`. Writes into `.codex/`:

- `.codex/AGENTS.md`: all steering in one file
- `.codex/skills/`: skills
- `.codex/specs/`: the engagement spec

Codex and Zed read `AGENTS.md` from the repository root, so point them at `.codex/AGENTS.md` (or copy it to the root) until the adapter writes there directly.
