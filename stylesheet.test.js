const { test } = require('node:test');
const assert = require('node:assert/strict');
const stylesheet = require('./stylesheet');
const { notFound } = require('./views');

test('pages inline Pico and the knob styles', () => {
  assert.match(stylesheet, /Pico CSS/);
  assert.match(stylesheet, /--pico-primary: #b4451f;/);
  assert.match(stylesheet, /\.knob svg \{ touch-action: none; cursor: grab; \}/);
  const page = notFound();
  assert.ok(page.includes('<main>'));
  assert.ok(page.includes(stylesheet));
});
