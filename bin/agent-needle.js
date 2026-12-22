#!/usr/bin/env node

const { existsSync, lstatSync, mkdirSync, readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');

const root = join(__dirname, '..');
const usage = 'Usage: agent-needle init [--claude]';

function init(claude) {
  const files = [
    'AGENTS.md',
    '.agent/CONFIG.md',
    '.agent/IDENTITY.md',
    '.memory/ACTIVE.md',
    '.memory/INDEX.md',
    '.gitignore',
  ];
  if (claude) files.push('CLAUDE.md');

  for (const dir of ['.agent', '.memory']) {
    const existing = lstatSync(dir, { throwIfNoEntry: false });
    if (existing && !existing.isDirectory()) {
      throw new Error(`${dir} must be a directory, not a file or symlink.`);
    }
  }

  // npm can rename .gitignore to .npmignore when extracting the package.
  const templates = files.map(file => {
    const source = file === '.gitignore' && !existsSync(join(root, file)) ? '.npmignore' : file;
    return [file, readFileSync(join(root, source))];
  });

  mkdirSync('.agent', { recursive: true });
  mkdirSync('.memory', { recursive: true });
  for (const [file, contents] of templates) {
    try {
      writeFileSync(file, contents, { flag: 'wx' });
      console.log(`Created ${file}`);
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      console.log(`Skipped existing ${file}`);
    }
  }
}

const args = process.argv.slice(2);
if (args.length === 1 && ['--help', '-h'].includes(args[0])) {
  console.log(usage);
} else if (args[0] === 'init' && (args.length === 1 || (args.length === 2 && args[1] === '--claude'))) {
  try {
    init(args[1] === '--claude');
  } catch (error) {
    console.error(`agent-needle: ${error.message}`);
    process.exitCode = 1;
  }
} else {
  console.error(usage);
  process.exitCode = 1;
}
