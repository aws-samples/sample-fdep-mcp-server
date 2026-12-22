# Claude Code adapter

Target `claude`. Writes into `.claude/`:

- `.claude/CLAUDE.md`: all steering in one file; glob-scoped rules become "When working on `<glob>`" sections
- `.claude/commands/`: skills as slash commands
- `.claude/references/`: reference files
- `.claude/specs/`: the engagement spec
