const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } = require('node:fs');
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
