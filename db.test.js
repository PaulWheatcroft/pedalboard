const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

function tempFile() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pedalboard-'));
  return path.join(dir, 'test.db');
}

// db.js opens SQLite while it loads, so each fixture must be ready beforehand.
function loadDb(file) {
  process.env.DB_FILE = file;
  const resolved = require.resolve('./db');
  delete require.cache[resolved];
  return require('./db');
}

function legacyFile() {
  const file = tempFile();
  const raw = new DatabaseSync(file);
  raw.exec(`
    CREATE TABLE pedals (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      brand TEXT,
      type TEXT
    );
    CREATE TABLE parameters (
      id INTEGER PRIMARY KEY,
      pedal_id INTEGER NOT NULL REFERENCES pedals(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      position INTEGER NOT NULL DEFAULT 0,
      UNIQUE (pedal_id, name)
    );
    CREATE TABLE settings (
      id INTEGER PRIMARY KEY,
      pedal_id INTEGER NOT NULL REFERENCES pedals(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      notes TEXT
    );
    CREATE TABLE setting_values (
      setting_id INTEGER NOT NULL REFERENCES settings(id) ON DELETE CASCADE,
      parameter_id INTEGER NOT NULL REFERENCES parameters(id) ON DELETE CASCADE,
      value TEXT NOT NULL,
      PRIMARY KEY (setting_id, parameter_id)
    );
  `);
  const pedal = raw.prepare('INSERT INTO pedals (name, brand, type) VALUES (?, ?, ?)');
  const param = raw.prepare('INSERT INTO parameters (pedal_id, name, position) VALUES (?, ?, ?)');
  const setting = raw.prepare('INSERT INTO settings (pedal_id, name, notes) VALUES (?, ?, ?)');
  const value = raw.prepare('INSERT INTO setting_values (setting_id, parameter_id, value) VALUES (?, ?, ?)');
  const pedalId = Number(pedal.run('Memory Man', 'EHX', 'Delay').lastInsertRowid);
  const mixId = Number(param.run(pedalId, 'Mix', 0).lastInsertRowid);
  const bypassId = Number(param.run(pedalId, 'Bypass', 1).lastInsertRowid);
  const oldId = Number(setting.run(pedalId, 'Old', '').lastInsertRowid);
  const olderId = Number(setting.run(pedalId, 'Older', '').lastInsertRowid);
  value.run(oldId, mixId, "2 o'clock");
  value.run(oldId, bypassId, 'ON');
  value.run(olderId, mixId, 'nope');
  value.run(olderId, bypassId, 'off');
  raw.close();
  return file;
}

const legacy = loadDb(legacyFile());
const db = loadDb(tempFile());

test('migrates controls stored before they had a type', () => {
  const [pedal] = legacy.listPedals();
  assert.equal(pedal.name, 'Memory Man');
  assert.equal(pedal.on_board, 0);
  const params = legacy.getParameters(pedal.id);
  const mix = params.find(p => p.name === 'Mix');
  const bypass = params.find(p => p.name === 'Bypass');
  assert.equal(mix.kind, 'pot');
  assert.equal(mix.labels, null);
  assert.equal(bypass.kind, 'switch');
  assert.equal(bypass.positions, 2);
  assert.deepEqual(bypass.labels, ['Off', 'On']);
  const settings = legacy.getSettings(pedal.id);
  const old = settings.find(s => s.name === 'Old');
  const older = settings.find(s => s.name === 'Older');
  assert.equal(old.values[mix.id], '420');
  assert.equal(old.values[bypass.id], '1');
  assert.equal(older.values[mix.id], 'nope');
  assert.equal(older.values[bypass.id], '0');
});

test('seeds an empty database and edits pedals', () => {
  const pedals = db.listPedals();
  assert.equal(pedals.length, 2);
  const screamer = pedals.find(p => p.name === 'Tube Screamer');
  assert.equal(screamer.brand, 'Ibanez');
  assert.equal(Number(screamer.setting_count), 2);
  const knobs = db.getParameters(screamer.id);
  assert.deepEqual(knobs.map(p => p.name), ['Drive', 'Tone', 'Level']);
  assert.equal(knobs[0].labels, null);
  const rhythm = db.getSettings(screamer.id).find(s => s.name === 'Rhythm boost');
  assert.equal(rhythm.notes, '');
  assert.equal(rhythm.values[knobs[0].id], '120');
  assert.equal(rhythm.values[knobs[1].id], '300');
  assert.equal(rhythm.values[knobs[2].id], '420');

  const carbon = pedals.find(p => p.name === 'Carbon Copy');
  const mod = db.getParameters(carbon.id).find(p => p.name === 'Mod');
  assert.equal(mod.kind, 'switch');
  assert.deepEqual(mod.labels, ['Off', 'On']);
  const slap = db.getSettings(carbon.id).find(s => s.name === 'Slapback');
  assert.equal(slap.values[mod.id], '0');

  const bareId = db.createPedal('Bare', null, null);
  assert.equal(db.getPedal(bareId).type, null);
  assert.deepEqual(db.getParameters(bareId), []);
  assert.deepEqual(db.getSettings(bareId), []);

  const id = db.createPedal('Blues Driver', 'Boss', 'Overdrive', [
    'Gain',
    { name: '   ' },
    { name: 'Voice', kind: 'switch', positions: 3, labels: 'Fat, Mid' },
  ]);
  assert.equal(db.getPedal(id).brand, 'Boss');
  let params = db.getParameters(id);
  assert.deepEqual(params.map(p => [p.name, p.kind]), [['Gain', 'pot'], ['Voice', 'switch']]);
  assert.deepEqual(params[1].labels, ['Fat', 'Mid', '3']);
  assert.equal(Number(db.listPedals().find(p => p.id === id).setting_count), 0);

  assert.equal(db.addParameter(id, '   '), undefined);
  db.addParameter(id, 'Presence');
  db.addParameter(id, { name: 'Presence' });
  db.addParameter(id, { name: 'Clipping', kind: 'switch', positions: 2, labels: ['Soft', 'Hard'] });
  params = db.getParameters(id);
  assert.deepEqual(params.map(p => p.name), ['Gain', 'Voice', 'Presence', 'Clipping']);

  const gain = params[0];
  const voice = params[1];
  const presence = params[2];
  const settingId = db.createSetting(id, 'Solo', 'loud', {
    [gain.id]: '300',
    [voice.id]: '1',
    999999: 'nope',
    [presence.id]: '',
  });
  assert.deepEqual(db.getSettings(id).map(s => s.name), ['Solo']);
  let setting = db.getSetting(settingId);
  assert.equal(setting.notes, 'loud');
  assert.equal(setting.values[gain.id], '300');
  assert.equal(setting.values[voice.id], '1');
  assert.equal(setting.values[presence.id], undefined);
  assert.equal(setting.values[999999], undefined);

  assert.equal(db.updatePedal(id, 'BD-2', 'Boss', 'Drive'), id);
  assert.equal(db.getPedal(id).name, 'BD-2');
  assert.equal(db.getPedal(id).brand, 'Boss');
  assert.equal(db.getPedal(id).type, 'Drive');
  assert.equal(db.updatePedal(999999, 'Missing', '', ''), null);
  assert.equal(db.updateSetting(settingId, 'Solo 2', 'quieter', { [gain.id]: '100' }), id);
  setting = db.getSetting(settingId);
  assert.equal(setting.name, 'Solo 2');
  assert.equal(setting.notes, 'quieter');
  assert.deepEqual(setting.values, { [gain.id]: '100' });
  assert.equal(db.updateSetting(999999, 'Missing', '', {}), null);
  assert.equal(db.getSetting(999999), null);
  assert.equal(db.getPedal(999999), undefined);
  assert.throws(() => db.createSetting(999999, 'Ghost', '', {}));
  assert.equal(db.getSetting(settingId).name, 'Solo 2');

  assert.equal(db.deleteSetting(settingId), id);
  assert.equal(db.getSetting(settingId), null);

  assert.equal(db.setOnBoard(999999, true), null);
  assert.deepEqual(db.listBoard(), []);
  assert.equal(Number(screamer.on_board), 0);
  assert.equal(db.setOnBoard(id, true), id);
  assert.equal(db.getPedal(id).on_board, 1);
  assert.equal(db.setOnBoard(screamer.id, true), screamer.id);
  assert.deepEqual(db.listBoard().map(p => p.id), [id, screamer.id]);
  assert.equal(db.setOnBoard(id, false), id);
  assert.equal(db.getPedal(id).on_board, 0);
  assert.deepEqual(db.listBoard().map(p => p.id), [screamer.id]);
  assert.equal(db.deleteSetting(settingId), undefined);
  db.deletePedal(id);
  assert.equal(db.getPedal(id), undefined);
  assert.equal(db.listPedals().some(p => p.name === 'Blues Driver'), false);
});
