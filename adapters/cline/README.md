# Cline adapter

Target `cline`. Writes into `.clinerules/`, which Cline reads at the workspace root:

- `.clinerules/<program>-<id>.md`: one file per steering rule; glob-scoped rules get a "When working on `<glob>`" heading
- `.clinerules/skills/`: skills
- `.clinerules/engagement.md`: the engagement spec
