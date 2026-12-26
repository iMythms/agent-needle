#!/usr/bin/env node

const { mkdirSync, writeFileSync } = require('node:fs');
const { addition, append, bridge, instructions, isEmber, sidecar, stat, template, update } = require('./project');

const usage = `Usage: agent-needle init [--integrate] [--claude] [--dry-run]
       agent-needle update [--dry-run]
       agent-needle migration-plan

init             Create missing files. Existing files are skipped.
--integrate      Append a marked reference to existing instructions. Reuse Agent Ember memory when detected.
--claude         Include CLAUDE.md and its AGENTS.md import.
--dry-run        Preview changes without writing.
update           Refresh recognized, unmodified instructions from this CLI.
migration-plan   Print a read-only handoff for a reviewed migration.`;

function init({ claude, integrate, dryRun }) {
  const existing = stat('AGENTS.md');
  const existingClaude = stat('CLAUDE.md');
  const agents = integrate || (existing?.isFile() && existing.nlink === 1)
    ? instructions('AGENTS.md') : undefined;
  const ember = isEmber(agents);
  const needle = /^# Agent Needle\s*$/m.test(agents) && agents.includes('.memory/ACTIVE.md');
  const files = ['.agent/CONFIG.md', '.memory/ACTIVE.md', '.gitignore'];
  const additions = [];

  if (ember) {
    console.log('Ember rules stay active, including any automatic Git operations. Use migration-plan to review conflicts.');
    for (const file of ['IDENTITY.md', 'KNOWLEDGE.md']) {
      if (!stat(file)?.isFile()) throw new Error(`Agent Ember requires an existing ${file}. No changes made.`);
    }
    console.log('Agent Ember detected. Reusing IDENTITY.md, KNOWLEDGE.md, knowledge/ and notes/.');
  } else {
    files.push('.agent/IDENTITY.md', '.memory/INDEX.md');
  }

  if (!integrate || agents === undefined || needle) {
    files.push('AGENTS.md');
    if (needle) console.log('To check for template updates, run agent-needle update --dry-run');
  } else {
    const content = addition('AGENTS.md', agents, bridge(ember));
    if (content && stat(sidecar) && instructions(sidecar) !== template(sidecar, ember)) {
      throw new Error(`Review existing ${sidecar} before integrating. No changes made.`);
    }
    if (content) additions.push(['AGENTS.md', agents, content]);
    files.push(sidecar);
  }

  if (claude) {
    const text = integrate ? instructions('CLAUDE.md') : undefined;
    if (text === undefined) files.push('CLAUDE.md');
    else if (!/^\s*@(?:\.\/)?AGENTS\.md\s*$/m.test(text)) {
      const content = addition('CLAUDE.md', text, '@AGENTS.md');
      if (content) additions.push(['CLAUDE.md', text, content]);
    }
  }

  // Validate every destination before creating files or extending instructions.
  const templates = files.map(file => {
    const info = stat(file);
    if (integrate && info && !info.isFile()) throw new Error(`Expected a regular file at ${file}.`);
    return [file, info, template(file, ember)];
  });
  if (!dryRun) {
    mkdirSync('.agent', { recursive: true });
    mkdirSync('.memory', { recursive: true });
  }
  for (const [file, info, contents] of templates) {
    if (info) {
      console.log(`Skipped existing ${file}`);
      continue;
    }
    if (!dryRun) writeFileSync(file, contents, { flag: 'wx' });
    console.log(`${dryRun ? 'Would create' : 'Created'} ${file}`);
  }
  for (const [file, original, content] of additions) {
    if (dryRun) console.log(`Would append to ${file}:\n${content.trim()}`);
    else {
      append(file, original, content);
      console.log(`Appended Agent Needle integration to ${file}`);
    }
  }
  if (!integrate && !needle && (existing || existingClaude)) {
    console.log('Existing instructions preserved. Preview integration with agent-needle init --integrate' +
      (claude || existingClaude ? ' --claude' : '') + ' --dry-run');
  }
}

function migrationPlan() {
  const paths = ['AGENTS.md', 'AGENTS.override.md', 'CLAUDE.md', '.claude', '.agent', '.memory',
    'IDENTITY.md', 'KNOWLEDGE.md', 'knowledge', 'notes'].filter(file => stat(file));
  console.log('Read-only migration plan. No files changed.');
  console.log('Found at project root: ' + (paths.join(', ') || 'no recognized files'));
  console.log(`Give this task to your coding agent:

1. Compare the existing instructions, including nested and tool-specific rules, with the AGENTS.md bundled in agent-needle@${require('../package.json').version}. Treat historical notes as context only.
2. Preserve existing rules and their scope. List conflicts, especially permissions, automatic Git operations and memory locations. Ask me to resolve conflicts before making changes.
3. Propose a file-by-file diff. Keep one active instruction source and one history. Keep identity, decisions, links and open work intact. Never copy credentials or private local overrides into tracked files.`);
  if (paths.includes('KNOWLEDGE.md') || paths.includes('IDENTITY.md')) {
    console.log('For Ember, map IDENTITY.md to .agent/IDENTITY.md, KNOWLEDGE.md to .memory/INDEX.md, knowledge/ to .memory/state/ and notes/ to .memory/episodes/. Preserve originals and dates. Flag filename collisions.');
  }
  console.log('4. Wait for my approval. After migration, check the diff, instruction discovery, memory links and resumption point. Do not delete originals, change remotes, commit or push as part of setup.');
}

function main([command, ...args]) {
  if (args.length === 0 && ['--help', '-h'].includes(command)) return console.log(usage);
  if (args.length === 0 && ['--version', '-v'].includes(command)) return console.log(require('../package.json').version);
  if (command === 'migration-plan' && args.length === 0) return migrationPlan();
  const allowed = { init: ['--claude', '--integrate', '--dry-run'], update: ['--dry-run'] };
  if (!Object.hasOwn(allowed, command) || args.some(arg => !allowed[command].includes(arg))) throw new Error(usage);

  for (const dir of ['.agent', '.memory']) {
    const existing = stat(dir);
    if (existing && !existing.isDirectory()) {
      throw new Error(`${dir} must be a directory, not a file or symlink.`);
    }
  }
  if (stat('AGENTS.override.md')) {
    console.log('Review AGENTS.override.md. Codex may load it instead of AGENTS.md. It will be left untouched.');
  }
  const dryRun = args.includes('--dry-run');
  if (command === 'update') return update(dryRun);
  init({ claude: args.includes('--claude'), integrate: args.includes('--integrate'), dryRun });
}

try {
  main(process.argv.slice(2));
} catch (error) {
  console.error(`agent-needle: ${error.message}`);
  process.exitCode = 1;
}
