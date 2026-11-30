const { test } = require('node:test');
const assert = require('node:assert/strict');
const { menu, pedalList, newPedalForm, pedalDetail, editPedal, editSetting, notFound } = require('./views');

const nasty = `A & B <C> "D" 'E'`;
const escaped = 'A &amp; B &lt;C&gt; &quot;D&quot; &#39;E&#39;';

test('renders the catalogue pages', () => {
  const list = pedalList([
    { id: 4, name: nasty, brand: null, type: 'Delay', setting_count: 2 },
  ]);
  assert.deepEqual(menu.map(item => item.href), ['/', '/pedals/new']);
  assert.ok(list.includes('<nav class="menu" aria-label="Pages"><a href="/" aria-current="page">Pedals</a><a href="/pedals/new">Add a pedal</a></nav>'));
  assert.ok(list.includes('🎸 Pedalboard'));
  assert.ok(list.includes(escaped));
  assert.equal(list.includes(nasty), false);
  assert.ok(list.includes('href="/pedals/4"'));
  assert.ok(list.includes('<td>2</td>'));
  assert.ok(list.includes('function formatPot(v)'));
  assert.ok(list.includes('touch-action: none'));
  assert.ok(pedalList([]).includes('No pedals yet.'));

  const form = newPedalForm();
  assert.equal(form.match(/name="pname"/g).length, 4);
  assert.ok(form.includes('action="/pedals"'));
  assert.ok(form.includes('<nav class="menu" aria-label="Pages"><a href="/">Pedals</a><a href="/pedals/new" aria-current="page">Add a pedal</a></nav>'));
  assert.ok(form.includes('Add a pedal'));

  const missing = notFound();
  assert.ok(missing.includes('<nav class="menu" aria-label="Pages"><a href="/">Pedals</a><a href="/pedals/new">Add a pedal</a></nav>'));
  assert.ok(missing.includes('Not found.'));
  assert.ok(missing.includes('href="/"'));
  assert.ok(missing.includes('<title>Not found · Pedalboard</title>'));
});

test('renders a pedal, its settings, and the edit form', () => {
  const pedal = { id: 4, name: nasty, brand: 'Boss', type: 'Delay' };
  const params = [
    { id: 1, name: 'Drive', kind: 'pot', labels: null },
    { id: 2, name: 'Mod', kind: 'switch', labels: ['Off', 'On'] },
    { id: 3, name: 'Tone', kind: 'pot', labels: null },
  ];
  const settings = [
    { id: 8, name: 'Lead', notes: nasty, values: { 1: 0, 2: 1, 3: 'nope' } },
    { id: 9, name: 'Clean', notes: '', values: { 1: '', 2: 4 } },
  ];
  const detail = pedalDetail(pedal, params, settings);
  assert.ok(detail.includes('<nav class="menu" aria-label="Pages"><a href="/">Pedals</a><a href="/pedals/new">Add a pedal</a></nav>'));
  assert.ok(detail.includes(escaped));
  assert.equal(detail.includes(nasty), false);
  assert.ok(detail.includes('width="36"'));
  assert.ok(detail.includes('width="104"'));
  assert.ok(detail.includes('rotate(-150.00 50 50)'));
  assert.ok(detail.includes('rotate(0.00 50 50)'));
  assert.ok(detail.includes('>7:00</span>'));
  assert.ok(detail.includes('>12:00</'));
  assert.ok(detail.includes('>nope</td>'));
  assert.ok(detail.includes('>4</td>'));
  assert.ok(detail.includes('class="muted">—</span>'));
  assert.ok(detail.includes('value="0" checked'));
  assert.ok(detail.includes('href="/pedals/4/edit"'));
  assert.ok(detail.includes('href="/settings/8/edit"'));
  assert.ok(detail.includes('action="/settings/8/delete"'));
  assert.ok(detail.includes('>delete</button>'));
  assert.ok(detail.includes('Delete this pedal'));
  assert.ok(detail.includes('stroke="#444"'));
  assert.ok(detail.includes('stroke="#aaa"'));

  const empty = pedalDetail({ id: 1, name: 'Empty', brand: '', type: '' }, [], []);
  assert.ok(empty.includes('No settings saved yet.'));
  assert.ok(empty.includes('Add a control first.'));

  const editedPedal = editPedal(pedal);
  assert.ok(editedPedal.includes('action="/pedals/4"'));
  assert.ok(editedPedal.includes(`value="${escaped}"`));
  assert.ok(editedPedal.includes('value="Boss"'));
  assert.ok(editedPedal.includes('value="Delay"'));
  assert.ok(editedPedal.includes('href="/pedals/4"'));

  const edited = editSetting(
    pedal,
    { id: 8, name: nasty, notes: 'bridge', values: { 1: 600, 2: 1, 3: 300 } },
    params,
  );
  assert.ok(edited.includes('<nav class="menu" aria-label="Pages"><a href="/">Pedals</a><a href="/pedals/new">Add a pedal</a></nav>'));
  assert.ok(edited.includes('href="/pedals/4"'));
  assert.ok(edited.includes('action="/settings/8"'));
  assert.ok(edited.includes(`value="${escaped}"`));
  assert.ok(edited.includes('value="600"'));
  assert.ok(edited.includes('value="1" checked'));
  assert.ok(edited.includes('rotate(150.00 50 50)'));
  assert.ok(edited.includes('>5:00</'));
  assert.ok(edited.includes('Save changes'));
});
