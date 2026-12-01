const { test } = require('node:test');
const assert = require('node:assert/strict');
const browserScript = require('./browser');
const { notFound } = require('./views');

test('pages inline the knob script', () => {
  assert.match(browserScript, /aria-valuenow/);
  assert.match(browserScript, /e\.key === 'ArrowRight'/);
  assert.ok(notFound().includes(browserScript));
});
