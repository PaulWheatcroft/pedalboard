'use strict';

// Turns Node's V8 coverage JSON into per-file line and function gaps.
// Coverage offsets are UTF-16 code units, so files are read as strings.

const fs = require('node:fs');
const path = require('node:path');
const { fileURLToPath } = require('node:url');

function coverageProblems(covDir, sources, root, minLine, minFunction) {
  const byFile = loadCoverage(covDir, root);
  const problems = [];
  for (const file of sources) {
    const rel = path.relative(root, file);
    const stats = byFile.get(fs.realpathSync(file));
    if (!stats) {
      problems.push(`${rel} was not loaded by the tests, so its coverage is 0%.`);
      continue;
    }
    const lines = lineStats(stats);
    const fns = functionStats(stats);
    const linePct = percent(lines.hit, lines.total);
    const fnPct = percent(fns.hit, fns.total);
    if (linePct < minLine) {
      const where = lines.uncovered.length ? ` Uncovered lines: ${formatRanges(lines.uncovered)}.` : '';
      problems.push(`${rel} line coverage is ${linePct.toFixed(1)}% (${minLine}% required).${where}`);
    }
    if (fnPct < minFunction) {
      problems.push(`${rel} function coverage is ${fnPct.toFixed(1)}% (${minFunction}% required).`);
    }
  }
  return problems;
}

function loadCoverage(covDir, root) {
  const byFile = new Map();
  let names = [];
  try {
    names = fs.readdirSync(covDir);
  } catch {
    return byFile;
  }
  for (const name of names) {
    if (!name.endsWith('.json')) continue;
    let data;
    try {
      data = JSON.parse(fs.readFileSync(path.join(covDir, name), 'utf8'));
    } catch {
      continue;
    }
    for (const script of data.result || []) {
      const file = sourceFile(script.url, root);
      if (!file) continue;
      let stats = byFile.get(file);
      if (!stats) {
        const text = fs.readFileSync(file, 'utf8');
        stats = {
          text,
          executable: new Uint8Array(text.length),
          covered: new Uint8Array(text.length),
          functions: new Map(),
        };
        byFile.set(file, stats);
      }
      paint(stats, script);
    }
  }
  return byFile;
}

function sourceFile(url, root) {
  if (!url?.startsWith('file://')) return null;
  let file;
  try {
    file = fs.realpathSync(fileURLToPath(url));
  } catch {
    return null;
  }
  const rel = path.relative(root, file);
  if (rel.startsWith('..') || path.isAbsolute(rel)) return null;
  const parts = rel.split(path.sep);
  if (parts.includes('node_modules') || parts.includes('scripts')) return null;
  if (!rel.endsWith('.js') || rel.endsWith('.test.js')) return null;
  return file;
}

function paint(stats, script) {
  const ranges = [];
  for (const fn of script.functions || []) {
    const first = fn.ranges && fn.ranges[0];
    if (first && first.endOffset > first.startOffset) {
      const key = `${first.startOffset}:${first.endOffset}:${fn.functionName}`;
      stats.functions.set(key, Boolean(stats.functions.get(key)) || first.count > 0);
    }
    for (const range of fn.ranges || []) ranges.push(range);
  }
  ranges.sort((a, b) => a.startOffset - b.startOffset || b.endOffset - a.endOffset);

  const paintedExec = new Uint8Array(stats.text.length);
  const paintedHit = new Uint8Array(stats.text.length);
  for (const range of ranges) {
    const start = Math.max(0, range.startOffset);
    const end = Math.min(stats.text.length, range.endOffset);
    const hit = range.count > 0 ? 1 : 0;
    for (let i = start; i < end; i += 1) {
      paintedExec[i] = 1;
      paintedHit[i] = hit;
    }
  }
  for (let i = 0; i < stats.text.length; i += 1) {
    if (paintedExec[i]) stats.executable[i] = 1;
    if (paintedHit[i]) stats.covered[i] = 1;
  }
}

function lineStats(stats) {
  let total = 0;
  let hit = 0;
  const uncovered = [];
  let line = 1;
  let start = 0;
  const finish = (end) => {
    let exec = false;
    let wasHit = false;
    for (let i = start; i < end; i += 1) {
      if (stats.executable[i]) {
        exec = true;
        if (stats.covered[i]) wasHit = true;
      }
    }
    if (exec) {
      total += 1;
      if (wasHit) hit += 1;
      else uncovered.push(line);
    }
    line += 1;
    start = end + 1;
  };
  for (let i = 0; i < stats.text.length; i += 1) {
    if (stats.text.charCodeAt(i) === 0x0a) finish(i);
  }
  if (start < stats.text.length) finish(stats.text.length);
  return { total, hit, uncovered };
}

function functionStats(stats) {
  let total = 0;
  let hit = 0;
  for (const covered of stats.functions.values()) {
    total += 1;
    if (covered) hit += 1;
  }
  return { total, hit };
}

function percent(hit, total) {
  if (total === 0) return 100;
  return (hit / total) * 100;
}

function formatRanges(lines) {
  if (lines.length === 0) return '';
  const ranges = [];
  let start = lines[0];
  let prev = lines[0];
  for (let i = 1; i <= lines.length; i += 1) {
    const n = lines[i];
    if (n === prev + 1) {
      prev = n;
      continue;
    }
    ranges.push(start === prev ? String(start) : `${start}-${prev}`);
    start = n;
    prev = n;
  }
  const shown = ranges.slice(0, 8);
  if (ranges.length > 8) shown.push('…');
  return shown.join(', ');
}

module.exports = { coverageProblems };
