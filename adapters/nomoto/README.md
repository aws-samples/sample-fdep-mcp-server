# NoMoTo

[NoMoTo](https://github.com/halfmoon82/multiagent-autoloop) coordinates coding agents in project workspaces. Configure the FDE MCP server in a client that can invoke its tools and call `fde_render` with `targets: ["nomoto"]` and an absolute `engagementDir`.

The shared renderer also writes `README.md`, `.fde-manifest.json`, and `state/` at the engagement root. For an existing NoMoTo project, render into a separate engagement directory and copy `.nomoto/` into the project. Keep the engagement directory for FDE MCP calls that use its state, including resume and re-render.

Add this line to the project's root `AGENTS.md`:

> For FDE delivery tasks, read `.nomoto/AGENTS.md` and follow the relevant project guidance.

The generated entry contains steering and links to skills and the engagement summary. References are under `.nomoto/references/`. The coding agent follows these links in its project workspace. Tool availability depends on the session's MCP configuration.

For an engagement using the bundled AI-DLC rules, call `fde_install_assets` with `programId: "aws-aidlc"` and `target: "nomoto"`. Tell the coding agent to read `.aidlc-rules/core-workflow.md` when starting AI-DLC work. The details are under `.aidlc-rule-details/`.
