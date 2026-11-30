const { test } = require('node:test');
const assert = require('node:assert/strict');
const { POT_MIN, POT_MAX, clockToPot, formatPot, potAngle, normalizeControl } = require('./controls');

test('clockToPot reads a clock face from 7:00 to 5:00', () => {
  assert.equal(POT_MIN, 0);
  assert.equal(POT_MAX, 600);
  assert.equal(clockToPot('7:00'), 0);
  assert.equal(clockToPot('12:00'), 300);
  assert.equal(clockToPot('5:00'), 600);
  assert.equal(clockToPot("7 o'clock"), 0);
  assert.equal(clockToPot('12 o\u2019clock'), 300);
  assert.equal(clockToPot('  4:00 '), 540);
  assert.equal(clockToPot('7:59'), 59);
  assert.equal(clockToPot('6:00'), null);
  assert.equal(clockToPot('5:01'), null);
  assert.equal(clockToPot('0:00'), null);
  assert.equal(clockToPot('13:00'), null);
  assert.equal(clockToPot('7:60'), null);
  assert.equal(clockToPot('noon'), null);
  assert.equal(clockToPot(''), null);
});

test('formatPot renders minutes as a clock', () => {
  assert.equal(formatPot(0), '7:00');
  assert.equal(formatPot(300), '12:00');
  assert.equal(formatPot(600), '5:00');
  assert.equal(formatPot('120'), '9:00');
  assert.equal(formatPot(-1), null);
  assert.equal(formatPot(601), null);
  assert.equal(formatPot(1.5), null);
  assert.equal(formatPot('nope'), null);
});

test('potAngle points the dial from 7:00 to 5:00', () => {
  assert.equal(potAngle(0), -150);
  assert.equal(potAngle(300), 0);
  assert.equal(potAngle(600), 150);
  assert.equal(potAngle(-20), -150);
  assert.equal(potAngle(900), 150);
  assert.equal(potAngle('nope'), 0);
});

test('normalizeControl accepts pots and switches', () => {
  assert.equal(normalizeControl(), null);
  assert.equal(normalizeControl(null), null);
  assert.equal(normalizeControl({ name: '   ' }), null);
  assert.deepEqual(normalizeControl({ name: ' Drive ' }), {
    name: 'Drive', kind: 'pot', positions: null, labels: null,
  });
  assert.deepEqual(normalizeControl({ name: 'Mod', kind: 'switch' }), {
    name: 'Mod', kind: 'switch', positions: 2, labels: ['Off', 'On'],
  });
  assert.deepEqual(normalizeControl({ name: 'Mode', kind: 'switch', positions: 3 }), {
    name: 'Mode', kind: 'switch', positions: 3, labels: ['1', '2', '3'],
  });
  assert.deepEqual(normalizeControl({ name: 'Mode', kind: 'switch', positions: 4, labels: 'A, B' }), {
    name: 'Mode', kind: 'switch', positions: 4, labels: ['A', 'B', '3', '4'],
  });
  assert.deepEqual(normalizeControl({ name: 'Mode', kind: 'switch', positions: 2, labels: ['A', 'B', 'C'] }), {
    name: 'Mode', kind: 'switch', positions: 2, labels: ['A', 'B'],
  });
  assert.deepEqual(normalizeControl({ name: 'Mode', kind: 'switch', positions: 9, labels: ['Only'] }), {
    name: 'Mode', kind: 'switch', positions: 5, labels: ['Only', '2', '3', '4', '5'],
  });
  assert.equal(normalizeControl({ name: 'Mode', kind: 'switch', positions: 0 }).positions, 2);
  assert.equal(normalizeControl({ name: 'Mode', kind: 'switch', positions: 'x' }).positions, 2);
  assert.deepEqual(
    normalizeControl({ name: 'Wave', kind: 'switch', positions: 3, labels: ['', 'Fast', ' '] }).labels,
    ['Fast', '2', '3'],
  );
});
