# Agent Needle 🪡

Give your coding agent a place to save decisions, test results and unfinished work between sessions. Everything lives in Markdown files you can review in Git.

[Documentation](https://needle.myth.am/docs/getting-started) · [npm package](https://www.npmjs.com/package/agent-needle) · [Examples](https://needle.myth.am/docs/examples)

Use Node.js 18 or newer. Run these commands from your project root.

| Your project | Start here |
| --- | --- |
| New to Needle | [Install Needle](#install-needle) |
| Already has project rules or Agent Ember | [Keep your workflow](#keep-your-workflow) |
| Ready to move to Needle’s layout | [Plan a migration](#plan-a-migration) |
| Already uses Needle | [Update your instructions](#update-your-instructions) |

## Install Needle

```sh
npx agent-needle@latest init
```

For Claude Code, include `--claude` to create a `CLAUDE.md` that imports `AGENTS.md`.

```sh
npx agent-needle@latest init --claude
```

**Existing files are skipped.** If setup skipped your project instructions, your agent may still be following only your old rules. See [Keep your workflow](#keep-your-workflow).

Review `.agent/CONFIG.md` and fill in the identity details you want your agent to use. Keep secrets out of tracked files. If you already have a `.gitignore`, check the [recommended ignore rules](https://github.com/iMythms/agent-needle/blob/main/.gitignore) before creating local overrides.

## Keep your workflow

> **Integration, migration planning and updates require CLI 1.2.0 or newer.** Check the [published version on npm](https://www.npmjs.com/package/agent-needle). On 1.1.0, you can manually merge the [memory section](https://github.com/iMythms/agent-needle/blob/main/AGENTS.md#memory).

Preview the changes first. This command writes nothing.

```sh
npx agent-needle@latest init --integrate --dry-run
```

If the preview looks right, apply it. For Claude Code, add `--claude` to both commands.

```sh
npx agent-needle@latest init --integrate
```

- **Your rules stay in place.** Needle appends a short section to a custom `AGENTS.md`. It points to the full instructions in `.agent/NEEDLE.md`. Your rules take precedence when they differ.
- **Claude Code** gets an `@AGENTS.md` import if needed. Repeating setup keeps a single copy.
- **Codex** can load `AGENTS.override.md` instead of `AGENTS.md`. Review overrides separately. Needle leaves them and nested rules alone.

### Using Agent Ember

With Ember’s standard heading, `IDENTITY.md` and `KNOWLEDGE.md`, integration reuses your existing identity, index, `knowledge/` and `notes/`. Needle adds `.memory/ACTIVE.md` for unfinished work. You keep one history.

Review any rules that automatically commit or push. Integration preserves them. If you want to change those rules or have a custom layout, plan a migration first.

## Plan a migration

Use this when you want Needle to become the primary workflow. Requires CLI 1.2.0 or newer.

```sh
npx agent-needle@latest migration-plan
```

The command lists recognized paths and prints a prompt for your coding agent. It writes nothing and prints no file contents.

1. Give the prompt to your agent. Ask it to map your rules, identity, knowledge and unfinished work.
2. Resolve conflicting permissions and choose where future notes belong.
3. Review the proposed diff before applying it. Check that old links and notes still work.

## Update your instructions

Even if your project started on 1.0.0 or 1.1.0, use CLI 1.2.0 or newer to preview the update.

```sh
npx agent-needle@latest update --dry-run
```

If the preview identifies an unchanged template, apply the update.

```sh
npx agent-needle@latest update
```

| Setup | What changes |
| --- | --- |
| Standard | Only the stock `AGENTS.md` |
| Integrated | Only the stock `.agent/NEEDLE.md` |
| Edited or unfamiliar instructions | Nothing. [Plan a migration](#plan-a-migration) to review the differences. |

Identity, configuration, Claude instructions and memory stay untouched.

**Installed as a dependency?** Run `npm install agent-needle@latest` to update the package too. Installing a package alone leaves copied project files unchanged.

## Memory checkpoints

For each substantive task, the agent records the next step in `.memory/ACTIVE.md` before editing the project or starting a long check. Verified milestones go in dated episodes linked from `.memory/INDEX.md`. Before handoff or an authorized commit, the agent checks the record and removes finished tasks from active work.

The CLI installs instructions. Your coding agent performs the memory writes.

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
