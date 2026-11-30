#!/usr/bin/env node
'use strict';

// Fails when a source file is over 250 lines, has no colocated *.test.js,
// or is under 80% line or function coverage.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { coverageProblems } = require('./coverage');

const ROOT = fs.realpathSync(path.resolve(__dirname, '..'));
const MAX_LINES = 250;
const MIN_LINE_COVERAGE = 80;
const MIN_FUNCTION_COVERAGE = 80;
const SKIP_DIRS = new Set(['node_modules', 'scripts']);

function main() {
  const sources = listSources(ROOT);
  const problems = [];

  for (const file of sources) {
    const rel = path.relative(ROOT, file);
    const lines = lineCount(file);
    if (lines > MAX_LINES) {
      problems.push(`${rel} is ${lines} lines. Split it into smaller files (limit is ${MAX_LINES}).`);
    }
    const testFile = file.replace(/\.js$/, '.test.js');
    if (!fs.existsSync(testFile)) {
      problems.push(`${rel} has no test file. Add ${path.relative(ROOT, testFile)} using node:test.`);
    }
  }

  const ready = sources.length > 0
    && sources.every((file) => fs.existsSync(file.replace(/\.js$/, '.test.js')));
  if (ready) problems.push(...runTests(sources));

  if (problems.length) {
    console.error('\nPrecommit check failed.\n');
    for (const problem of problems) console.error(`- ${problem}`);
    process.exit(1);
  }

  console.log('Precommit check passed.');
}

function listSources(dir, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name.startsWith('.')) continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      if (!SKIP_DIRS.has(ent.name)) listSources(full, out);
    } else if (ent.isFile() && ent.name.endsWith('.js') && !ent.name.endsWith('.test.js')) {
      out.push(full);
    }
  }
  return out;
}

function lineCount(file) {
  const buf = fs.readFileSync(file);
  if (buf.length === 0) return 0;
  let n = 0;
  for (const byte of buf) if (byte === 0x0a) n += 1;
  if (buf[buf.length - 1] !== 0x0a) n += 1;
  return n;
}

function runTests(sources) {
  const covDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pedalboard-cov-'));
  try {
    const result = spawnSync(process.execPath, ['--test', '--experimental-test-coverage'], {
      cwd: ROOT,
      stdio: 'inherit',
      env: { ...process.env, NODE_V8_COVERAGE: covDir },
    });
    if (result.error) return [result.error.message];
    const problems = result.status === 0 ? [] : ['Tests failed.'];
    problems.push(...coverageProblems(
      covDir,
      sources,
      ROOT,
      MIN_LINE_COVERAGE,
      MIN_FUNCTION_COVERAGE,
    ));
    return problems;
  } finally {
    fs.rmSync(covDir, { recursive: true, force: true });
  }
}

if (require.main === module) main();
