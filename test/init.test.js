const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { cpSync, existsSync, linkSync, mkdirSync, mkdtempSync, readFileSync,
  readdirSync, rmSync, symlinkSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { test } = require('node:test');

const root = join(__dirname, '..');

function project(t) {
  const dir = mkdtempSync(join(tmpdir(), 'agent-needle-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function run(cwd, ...args) {
  return spawnSync(process.execPath, [join(root, 'bin/agent-needle.js'), ...args], {
    cwd, encoding: 'utf8',
  });
}

test('init copies the templates and adds the Claude import only when requested', t => {
  const dir = project(t);
  const first = run(dir, 'init');
  assert.equal(first.status, 0, first.stderr);
  for (const file of ['AGENTS.md', '.agent/CONFIG.md', '.agent/IDENTITY.md',
    '.memory/ACTIVE.md', '.memory/INDEX.md', '.gitignore']) {
    assert.deepEqual(readFileSync(join(dir, file)), readFileSync(join(root, file)));
  }
  assert.equal(existsSync(join(dir, 'CLAUDE.md')), false);

  for (const file of ['AGENTS.md', '.memory/ACTIVE.md', '.gitignore']) {
    writeFileSync(join(dir, file), 'custom');
  }
  const second = run(dir, 'init', '--claude');
  assert.equal(second.status, 0, second.stderr);
  assert.deepEqual(readFileSync(join(dir, 'CLAUDE.md')), readFileSync(join(root, 'CLAUDE.md')));
  for (const file of ['AGENTS.md', '.memory/ACTIVE.md', '.gitignore']) {
    assert.equal(readFileSync(join(dir, file), 'utf8'), 'custom');
    assert.ok(second.stdout.includes(`Skipped existing ${file}`));
  }
});

test('invalid arguments and help leave the project untouched', t => {
  const dir = project(t);
  assert.equal(run(dir, 'init', '--force').status, 1);
  assert.equal(run(dir, '--help').status, 0);
  assert.deepEqual(readdirSync(dir), []);
});

test('a symlinked memory directory stops setup before any files are written', t => {
  const dir = project(t);
  const outside = project(t);
  symlinkSync(outside, join(dir, '.memory'), 'junction');
  const result = run(dir, 'init');
  assert.equal(result.status, 1);
  assert.match(result.stderr, /\.memory/);
  assert.deepEqual(readdirSync(dir), ['.memory']);
  assert.deepEqual(readdirSync(outside), []);
});

function ok(dir, ...args) {
  const result = run(dir, ...args);
  assert.equal(result.status, 0, result.stderr);
  return result.stdout;
}

function read(dir, name = 'AGENTS.md') {
  return readFileSync(join(dir, name), 'utf8');
}

test('integration preview is read-only and the actual append preserves custom rules and line endings', t => {
  const dir = project(t);
  const rules = '# Team\r\nAlways run the local tests.';
  writeFileSync(join(dir, 'AGENTS.md'), rules);
  writeFileSync(join(dir, 'CLAUDE.md'), 'Keep these rules.');
  writeFileSync(join(dir, 'AGENTS.override.md'), 'Override');
  writeFileSync(join(dir, '.gitignore'), 'cache/');
  const before = readdirSync(dir);
  const args = ['init', '--integrate', '--claude'];
  const preview = ok(dir, ...args, '--dry-run');
  assert.match(preview, /Would append to AGENTS.md/);
  assert.match(preview, /Review AGENTS.override.md/);
  assert.doesNotMatch(preview, /Always run/);
  assert.deepEqual(readdirSync(dir), before);
  assert.equal(read(dir), rules);
  ok(dir, ...args);
  const agents = read(dir);
  const claude = read(dir, 'CLAUDE.md');
  assert.ok(agents.startsWith(rules + '\r\n\r\n'));
  assert.doesNotMatch(agents, /(?<!\r)\n/);
  assert.match(agents, /\.agent\/NEEDLE.md/);
  assert.equal(read(dir, '.agent/NEEDLE.md'), read(root));
  assert.ok(claude.startsWith('Keep these rules.'));
  assert.match(claude, /^@AGENTS.md$/m);
  assert.equal(read(dir, 'AGENTS.override.md'), 'Override');
  assert.equal(read(dir, '.gitignore'), 'cache/');
  ok(dir, ...args);
  ok(dir, 'update');
  assert.equal(read(dir), agents);
  assert.equal(read(dir, 'CLAUDE.md'), claude);
});

test('Ember integration shares identity, knowledge and notes without rewriting history', t => {
  const dir = project(t);
  const ember = '# The Spark (Agent Ember)\n\nProject instructions';
  writeFileSync(join(dir, 'AGENTS.md'), ember);
  assert.equal(run(dir, 'init', '--integrate').status, 1);
  assert.deepEqual(readdirSync(dir), ['AGENTS.md']);
  const files = { 'IDENTITY.md': 'Local identity', 'KNOWLEDGE.md': 'Index', 'CLAUDE.md': '@./AGENTS.md\n' };
  for (const [file, value] of Object.entries(files)) writeFileSync(join(dir, file), value);
  const plan = ok(dir, 'migration-plan');
  assert.match(plan, /KNOWLEDGE.md to .memory\/INDEX.md/);
  assert.doesNotMatch(plan, /Local identity|Project instructions/);
  assert.equal(existsSync(join(dir, '.agent')), false);
  for (let i = 0; i < 2; i++) ok(dir, 'init', '--integrate', '--claude');
  ok(dir, 'update');
  for (const [file, value] of Object.entries(files)) assert.equal(read(dir, file), value);
  assert.ok(read(dir).startsWith(ember));
  assert.equal(read(dir).split('agent-needle:start').length, 2);
  const needle = read(dir, '.agent/NEEDLE.md');
  for (const path of ['IDENTITY.md', 'KNOWLEDGE.md', 'knowledge/', 'notes/YYYY-MM-DD.md', '.memory/ACTIVE.md']) {
    assert.ok(needle.includes(path), path);
  }
  for (const file of ['.agent/IDENTITY.md', '.memory/INDEX.md', '.memory/episodes/']) {
    assert.ok(!needle.includes(file));
    assert.equal(existsSync(join(dir, file)), false);
  }
});

test('partial markers and unrelated sidecar files stop integration before other writes', t => {
  const dir = project(t);
  writeFileSync(join(dir, 'AGENTS.md'), 'Project');
  writeFileSync(join(dir, 'CLAUDE.md'), '<!-- agent-needle:start -->');
  assert.equal(run(dir, 'init', '--integrate', '--claude').status, 1);
  assert.equal(read(dir), 'Project');
  assert.equal(existsSync(join(dir, '.memory')), false);
  mkdirSync(join(dir, '.agent'));
  writeFileSync(join(dir, '.agent/NEEDLE.md'), 'Private');
  assert.equal(run(dir, 'init', '--integrate').status, 1);
  assert.equal(read(dir), 'Project');
  assert.equal(read(dir, '.agent/NEEDLE.md'), 'Private');
  assert.equal(existsSync(join(dir, '.memory')), false);
});

test('update and integration refuse linked instructions', t => {
  const outside = project(t);
  writeFileSync(join(outside, 'original'), read(root));
  for (const link of [symlinkSync, linkSync]) {
    const dir = project(t);
    link(join(outside, 'original'), join(dir, 'AGENTS.md'));
    for (const args of [['init', '--integrate'], ['update']]) {
      assert.equal(run(dir, ...args).status, 1);
      assert.deepEqual(readdirSync(dir), ['AGENTS.md']);
      assert.equal(read(outside, 'original'), read(root));
    }
  }
});

test('updates preserve customized instructions, configuration and active work', t => {
  const dir = project(t);
  assert.equal(run(dir, 'update').status, 1);
  assert.deepEqual(readdirSync(dir), []);
  ok(dir, 'init', '--claude');
  const files = ['.agent/CONFIG.md', '.agent/IDENTITY.md', '.memory/ACTIVE.md', '.memory/INDEX.md', 'CLAUDE.md'];
  for (const file of files) writeFileSync(join(dir, file), 'custom');
  assert.match(ok(dir, 'update'), /already matches/);
  const custom = read(root) + '\nMy own rules.';
  writeFileSync(join(dir, 'AGENTS.md'), custom);
  assert.equal(run(dir, 'update').status, 1);
  assert.equal(read(dir), custom);
  for (const file of files) assert.equal(read(dir, file), 'custom');
});

test('a newer CLI only replaces a recognized template and preserves CRLF', t => {
  const dir = project(t);
  const future = project(t);
  cpSync(join(root, 'bin'), join(future, 'bin'), { recursive: true });
  cpSync(join(root, 'package.json'), join(future, 'package.json'));
  const updated = read(root) + '\nAdditional guidance.\n';
  writeFileSync(join(future, 'AGENTS.md'), updated);
  const old = read(root).replaceAll('\n', '\r\n');
  writeFileSync(join(dir, 'AGENTS.md'), old);
  const update = (...args) => spawnSync(process.execPath, [join(future, 'bin/agent-needle.js'), 'update', ...args],
    { cwd: dir, encoding: 'utf8' });
  assert.match(update('--dry-run').stdout, /Would update AGENTS.md/);
  assert.equal(read(dir), old);
  assert.equal(update().status, 0);
  assert.equal(read(dir), updated.replaceAll('\n', '\r\n'));
  assert.match(update().stdout, /already matches/);
  assert.deepEqual(readdirSync(dir), ['AGENTS.md']);
});
