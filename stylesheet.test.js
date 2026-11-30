const { test } = require('node:test');
const assert = require('node:assert/strict');
const stylesheet = require('./stylesheet');
const { notFound } = require('./views');

test('pages inline the stylesheet', () => {
  assert.match(stylesheet, /\.knob svg \{ touch-action: none; cursor: grab; \}/);
  assert.ok(notFound().includes(stylesheet));
});
