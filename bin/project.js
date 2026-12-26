const { createHash, randomUUID } = require('node:crypto');
const { constants, closeSync, fstatSync, existsSync, lstatSync, openSync,
  readFileSync, renameSync, unlinkSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');

const root = join(__dirname, '..');
const start = '<!-- agent-needle:start -->';
const end = '<!-- agent-needle:end -->';
const sidecar = '.agent/NEEDLE.md';

// SHA-256 of stock AGENTS.md and Ember-specific NEEDLE.md, with LF line endings.
// Add a fingerprint before changing a released template. Never infer ownership from a heading.
const releases = new Map([
  ['0d6b98cc59a0c81a5f308855beade557ce45f1e5ff2038b9c8aba4268c8fab2b', '1.0.0'],
  ['480ac98ebb286b77c2d6e5c1e28bf61bd805b73810666c72ddd4527fc944c327', '1.1.0'],
  ['c65ae94b734744399180f5d1f22c745b58a0fbbc3c73cb6f1d1bd8e4ed214ab0', '1.2.0 (Ember)'],
]);

function template(file, ember = false) {
  let source = file === sidecar ? 'AGENTS.md' : file;
  // npm can rename .gitignore to .npmignore when extracting the package.
  if (file === '.gitignore' && !existsSync(join(root, file))) source = '.npmignore';
  const text = readFileSync(join(root, source), 'utf8');
  return ember && [sidecar, '.agent/CONFIG.md'].includes(file)
    ? text.replaceAll('.agent/IDENTITY.md', 'IDENTITY.md')
      .replaceAll('.memory/INDEX.md', 'KNOWLEDGE.md')
      .replaceAll('.memory/state/', 'knowledge/')
      .replaceAll('.memory/episodes/', 'notes/')
    : text;
}

function stat(file) {
  return lstatSync(file, { throwIfNoEntry: false });
}

function instructions(file) {
  const info = stat(file);
  if (!info) return;
  if (!info.isFile() || info.nlink !== 1) {
    throw new Error(`${file} must be a regular file without links.`);
  }
  const text = readFileSync(file, 'utf8');
  if (text.includes('\0')) throw new Error(`Expected Markdown in ${file}.`);
  return text;
}

function isEmber(text) {
  return /^# (?:The Spark \(Agent Ember\)|Agent Ember)\s*$/m.test(text);
}

function bridge(ember) {
  const lines = [
    '## Agent Needle',
    '',
    'Read `.agent/NEEDLE.md` before substantive work. Existing project instructions take precedence where they differ.',
    'Check `.memory/ACTIVE.md` before editing and update it at checkpoints.',
  ];
  if (ember) lines.push('Use the existing Ember identity, knowledge index and daily notes. Record each outcome only once.');
  return lines.join('\n');
}

function addition(file, text, body) {
  const block = [start, body, end].join('\n');
  if (text.includes(start) || text.includes(end)) {
    const normalized = text.replaceAll('\r\n', '\n');
    if (normalized.includes(block) && normalized.split(start).length === 2 && normalized.split(end).length === 2) return;
    throw new Error(`Review the existing Agent Needle block in ${file}. No changes made.`);
  }
  const newline = text.includes('\r\n') ? '\r\n' : '\n';
  const gap = text === '' ? '' : text.endsWith('\n') ? '\n' : '\n\n';
  return (gap + block + '\n').replaceAll('\n', newline);
}

function append(file, original, content) {
  // Recheck the open file before appending. Never truncate project instructions.
  const fd = openSync(file, constants.O_RDWR | constants.O_APPEND | constants.O_NOFOLLOW);
  try {
    const info = fstatSync(fd);
    if (!info.isFile() || info.nlink !== 1 || readFileSync(fd, 'utf8') !== original) {
      throw new Error(`${file} changed during setup. Review it and retry.`);
    }
    writeFileSync(fd, content);
  } finally {
    closeSync(fd);
  }
}

function update(dryRun) {
  const agents = instructions('AGENTS.md');
  if (agents === undefined) throw new Error('No AGENTS.md found. Run agent-needle init first.');
  const ember = isEmber(agents);
  const integrated = agents.includes(start) || agents.includes(end);
  if (integrated) addition('AGENTS.md', agents, bridge(ember));
  const file = integrated ? sidecar : 'AGENTS.md';
  const original = integrated ? instructions(file) : agents;
  if (original === undefined) throw new Error('Missing .agent/NEEDLE.md. Run init --integrate to restore it.');

  const normalized = original.replaceAll('\r\n', '\n');
  const current = template(file, ember).replaceAll('\r\n', '\n');
  if (normalized === current) {
    console.log(`${file} already matches the bundled instructions.`);
    return;
  }
  const previous = releases.get(createHash('sha256').update(normalized).digest('hex'));
  if (!previous || (previous.endsWith('(Ember)') && !(integrated && ember))) {
    throw new Error(`Preserved custom or unrecognized ${file}. Run agent-needle migration-plan for a reviewed merge.`);
  }
  if (!dryRun) {
    const next = original.includes('\r\n') ? current.replaceAll('\n', '\r\n') : current;
    const tmp = file + '.' + randomUUID() + '.tmp';
    const fd = openSync(tmp, 'wx', stat(file).mode & 0o777);
    try {
      writeFileSync(fd, next);
      if (instructions(file) !== original) throw new Error(`${file} changed during update. Retry after review.`);
      renameSync(tmp, file);
    } finally {
      closeSync(fd);
      if (stat(tmp)) unlinkSync(tmp);
    }
  }
  console.log(`${dryRun ? 'Would update' : 'Updated'} ${file} from ${previous} using agent-needle ${require('../package.json').version}`);
}

module.exports = { addition, append, bridge, instructions, isEmber, sidecar, stat, template, update };
