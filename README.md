# Agent Needle 🪡

Agent Needle helps coding agents pick up where the last session left off.
It adds an `AGENTS.md` and a few Markdown files to your repository so you can
review instructions, project decisions, and unfinished work in Git.

## Quick start

With Node.js 18 or later and Git, run this from your project root to use
the CLI directly from GitHub.

```sh
npx github:iMythms/agent-needle init
```

For Claude Code, include `--claude` to add a `CLAUDE.md` that imports `AGENTS.md`.

```sh
npx github:iMythms/agent-needle init --claude
```

To keep the CLI installed in your project, use npm. The install step adds the
package. The `init` step creates the files.

```sh
npm install github:iMythms/agent-needle
npx agent-needle init
```

**Existing files are skipped.** You can run `init` again to add missing files.
If you already have [AGENTS.md](https://github.com/iMythms/agent-needle/blob/main/AGENTS.md)
or a [.gitignore](https://github.com/iMythms/agent-needle/blob/main/.gitignore),
merge the instructions and ignore rules you want to keep. If you already have
`CLAUDE.md`, add `@AGENTS.md` to it for Claude Code.

Review `.agent/CONFIG.md`, fill in the relevant placeholders in
`.agent/IDENTITY.md`, and start your coding agent in the project. Keep secrets
out of tracked files. The agent can now record unfinished work in
`.memory/ACTIVE.md` for the next session.

## Manual setup

You can also copy `AGENTS.md`, `.agent/`, and `.memory/` from this repository.
Merge the rules from `.gitignore` and copy `CLAUDE.md` if you use Claude Code.
The Markdown files work independently of the CLI.

## Structure

```text
AGENTS.md          Core agent and memory instructions
CLAUDE.md          Optional Claude Code compatibility
.agent/
├── IDENTITY.md    Agent identity, operator, timezone, and scope
└── CONFIG.md      Behavior and persistence settings
.memory/
├── INDEX.md       Durable-memory index
└── ACTIVE.md      Current work and resumption point
```

The agent creates additional memory files as needed.

```text
.memory/
├── state/         Verified project facts
├── decisions/     Important decisions and rationale
└── episodes/      Dated records of meaningful work
```

Memory is retrieved by relevance, verified against the project, and stored as
transparent, human-readable Markdown.

## Influences

Agent Needle was inspired by [Agent Ember](https://github.com/almahdi/agent-ember) by [Ali Almahdi](https://github.com/almahdi), a minimal pattern for repository-backed agent memory.

## License

Agent Needle is available under the [MIT License](https://github.com/iMythms/agent-needle/blob/main/LICENSE).
