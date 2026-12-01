// Data layer: a single SQLite file, using Node's built-in driver (no npm installs).
const { DatabaseSync } = require('node:sqlite');
const { clockToPot, normalizeControl } = require('./controls');

const db = new DatabaseSync(process.env.DB_FILE || 'pedals.db');

db.exec(`
  PRAGMA foreign_keys = ON;

  -- A physical pedal you own.
  CREATE TABLE IF NOT EXISTS pedals (
    id           INTEGER PRIMARY KEY,
    name         TEXT NOT NULL,
    brand        TEXT,
    type         TEXT,             -- e.g. overdrive, delay, reverb
    on_board     INTEGER NOT NULL DEFAULT 0,
    board_order  INTEGER NOT NULL DEFAULT 0
  );

  -- The knobs and switches on a pedal. Each pedal defines its own list.
  -- kind is 'pot' or 'switch'. Switches carry a position count (2-5) and
  -- a JSON array of labels. Pots leave both of those null.
  CREATE TABLE IF NOT EXISTS parameters (
    id         INTEGER PRIMARY KEY,
    pedal_id   INTEGER NOT NULL REFERENCES pedals(id) ON DELETE CASCADE,
    name       TEXT NOT NULL,
    position   INTEGER NOT NULL DEFAULT 0,
    kind       TEXT NOT NULL DEFAULT 'pot',
    positions  INTEGER,
    labels     TEXT,
    UNIQUE (pedal_id, name)
  );

  -- A named live setting for a pedal, e.g. "Verse – Song 2".
  CREATE TABLE IF NOT EXISTS settings (
    id        INTEGER PRIMARY KEY,
    pedal_id  INTEGER NOT NULL REFERENCES pedals(id) ON DELETE CASCADE,
    name      TEXT NOT NULL,
    notes     TEXT
  );

  -- The value of one control within one setting.
  -- Pots: minutes from 7:00 ("0".."600"). Switches: position index ("0".."4").
  CREATE TABLE IF NOT EXISTS setting_values (
    setting_id    INTEGER NOT NULL REFERENCES settings(id) ON DELETE CASCADE,
    parameter_id  INTEGER NOT NULL REFERENCES parameters(id) ON DELETE CASCADE,
    value         TEXT NOT NULL,
    PRIMARY KEY (setting_id, parameter_id)
  );
`);

// Databases created before controls had a type are missing these columns.
function ensureColumns() {
  const cols = new Set(db.prepare('PRAGMA table_info(parameters)').all().map(c => c.name));
  if (!cols.has('kind')) db.exec("ALTER TABLE parameters ADD COLUMN kind TEXT NOT NULL DEFAULT 'pot'");
  if (!cols.has('positions')) db.exec('ALTER TABLE parameters ADD COLUMN positions INTEGER');
  if (!cols.has('labels')) db.exec('ALTER TABLE parameters ADD COLUMN labels TEXT');
  const pedalCols = new Set(db.prepare('PRAGMA table_info(pedals)').all().map(c => c.name));
  if (!pedalCols.has('on_board')) db.exec('ALTER TABLE pedals ADD COLUMN on_board INTEGER NOT NULL DEFAULT 0');
  if (!pedalCols.has('board_order')) db.exec('ALTER TABLE pedals ADD COLUMN board_order INTEGER NOT NULL DEFAULT 0');
}
ensureColumns();

// Seed some example data on first run so the app isn't empty.
if (db.prepare('SELECT COUNT(*) AS n FROM pedals').get().n === 0) {
  const seed = [
    { name: 'Tube Screamer', brand: 'Ibanez', type: 'Overdrive',
      params: ['Drive', 'Tone', 'Level'],
      settings: [['Rhythm boost', ['9 o\'clock', '12 o\'clock', '2 o\'clock']],
                 ['Lead', ['1 o\'clock', '1 o\'clock', '12 o\'clock']]] },
    { name: 'Carbon Copy', brand: 'MXR', type: 'Delay',
      params: ['Regen', 'Mix', 'Delay',
               { name: 'Mod', kind: 'switch', positions: 2, labels: ['Off', 'On'] }],
      settings: [['Slapback', ['8 o\'clock', '10 o\'clock', '8 o\'clock', '0']],
                 ['Ambient solo', ['2 o\'clock', '1 o\'clock', '3 o\'clock', '1']]] },
  ];
  for (const p of seed) {
    const pedalId = createPedal(p.name, p.brand, p.type, p.params);
    const params = getParameters(pedalId);
    for (const [name, vals] of p.settings) {
      createSetting(pedalId, name, '', Object.fromEntries(params.map((pr, i) => [pr.id, vals[i]])));
    }
  }
}

// Turn earlier free-text attempts ("2 o'clock", "02:30", "on") into pot
// minutes and switch indexes. Safe to run on every startup.
function migrateControlValues() {
  const params = db.prepare('SELECT * FROM parameters').all();
  const valuesFor = db.prepare('SELECT setting_id, value FROM setting_values WHERE parameter_id = ?');
  const setParam = db.prepare('UPDATE parameters SET kind = ?, positions = ?, labels = ? WHERE id = ?');
  const setValue = db.prepare('UPDATE setting_values SET value = ? WHERE setting_id = ? AND parameter_id = ?');

  for (const p of params) {
    const vals = valuesFor.all(p.id);
    const onOff = vals.length > 0 && vals.every(v => /^(on|off)$/i.test(String(v.value).trim()));
    if (p.kind !== 'switch' && onOff) {
      setParam.run('switch', 2, JSON.stringify(['Off', 'On']), p.id);
      for (const v of vals) setValue.run(/^on$/i.test(String(v.value).trim()) ? '1' : '0', v.setting_id, p.id);
      continue;
    }
    if (p.kind !== 'switch') {
      for (const v of vals) {
        const minutes = clockToPot(v.value);
        if (minutes != null) setValue.run(String(minutes), v.setting_id, p.id);
      }
    }
  }
}
migrateControlValues();

function transaction(fn) {
  db.exec('BEGIN');
  try { const r = fn(); db.exec('COMMIT'); return r; }
  catch (e) { db.exec('ROLLBACK'); throw e; }
}

function listPedals() {
  return db.prepare(`
    SELECT p.*, COUNT(s.id) AS setting_count
    FROM pedals p LEFT JOIN settings s ON s.pedal_id = p.id
    GROUP BY p.id ORDER BY p.type, p.name`).all();
}

function getPedal(id) {
  return db.prepare('SELECT * FROM pedals WHERE id = ?').get(id);
}

function getParameters(pedalId) {
  return db.prepare('SELECT * FROM parameters WHERE pedal_id = ? ORDER BY position, id').all(pedalId)
    .map(p => ({ ...p, labels: p.labels ? JSON.parse(p.labels) : null }));
}

function createPedal(name, brand, type, controls) {
  const list = (controls || [])
    .map(c => normalizeControl(typeof c === 'string' ? { name: c } : c))
    .filter(Boolean);
  return transaction(() => {
    const { lastInsertRowid } = db.prepare('INSERT INTO pedals (name, brand, type) VALUES (?, ?, ?)').run(name, brand, type);
    const insert = db.prepare(`INSERT OR IGNORE INTO parameters
      (pedal_id, name, position, kind, positions, labels) VALUES (?, ?, ?, ?, ?, ?)`);
    list.forEach((c, i) => insert.run(
      lastInsertRowid, c.name, i, c.kind, c.positions,
      c.labels ? JSON.stringify(c.labels) : null));
    return Number(lastInsertRowid);
  });
}

function addParameter(pedalId, input) {
  const c = normalizeControl(typeof input === 'string' ? { name: input } : input);
  if (!c) return;
  const { n } = db.prepare('SELECT COALESCE(MAX(position), -1) + 1 AS n FROM parameters WHERE pedal_id = ?').get(pedalId);
  db.prepare(`INSERT OR IGNORE INTO parameters
    (pedal_id, name, position, kind, positions, labels) VALUES (?, ?, ?, ?, ?, ?)`)
    .run(pedalId, c.name, n, c.kind, c.positions, c.labels ? JSON.stringify(c.labels) : null);
}

function updatePedal(id, name, brand, type) {
  const row = db.prepare('SELECT id FROM pedals WHERE id = ?').get(id);
  if (!row) return null;
  db.prepare('UPDATE pedals SET name = ?, brand = ?, type = ? WHERE id = ?').run(name, brand, type, id);
  return Number(id);
}

function deletePedal(id) {
  db.prepare('DELETE FROM pedals WHERE id = ?').run(id);
}

function setOnBoard(id, on) {
  if (!getPedal(id)) return null;
  if (!on) {
    db.prepare('UPDATE pedals SET on_board = 0 WHERE id = ?').run(id);
    return Number(id);
  }
  const { n } = db.prepare('SELECT COALESCE(MAX(board_order), 0) + 1 AS n FROM pedals').get();
  db.prepare('UPDATE pedals SET on_board = 1, board_order = ? WHERE id = ?').run(n, id);
  return Number(id);
}

function listBoard() {
  return db.prepare('SELECT * FROM pedals WHERE on_board = 1 ORDER BY board_order, id').all();
}

// Returns settings with their values keyed by parameter id: { id, name, notes, values: { [paramId]: value } }
function getSettings(pedalId) {
  const settings = db.prepare('SELECT * FROM settings WHERE pedal_id = ? ORDER BY name').all(pedalId);
  const rows = db.prepare(`
    SELECT sv.* FROM setting_values sv JOIN settings s ON s.id = sv.setting_id
    WHERE s.pedal_id = ?`).all(pedalId);
  for (const s of settings) s.values = {};
  const byId = Object.fromEntries(settings.map(s => [s.id, s]));
  for (const r of rows) byId[r.setting_id].values[r.parameter_id] = r.value;
  return settings;
}

function writeSettingValues(settingId, pedalId, values) {
  const valid = new Set(getParameters(pedalId).map(p => p.id));
  const insert = db.prepare('INSERT INTO setting_values (setting_id, parameter_id, value) VALUES (?, ?, ?)');
  for (const [paramId, value] of Object.entries(values)) {
    if (valid.has(Number(paramId)) && value !== '') insert.run(settingId, Number(paramId), value);
  }
}

function createSetting(pedalId, name, notes, values) {
  return transaction(() => {
    const { lastInsertRowid } = db.prepare('INSERT INTO settings (pedal_id, name, notes) VALUES (?, ?, ?)').run(pedalId, name, notes);
    writeSettingValues(lastInsertRowid, pedalId, values);
    return Number(lastInsertRowid);
  });
}

function getSetting(id) {
  const setting = db.prepare('SELECT * FROM settings WHERE id = ?').get(id);
  if (!setting) return null;
  setting.values = {};
  for (const row of db.prepare('SELECT * FROM setting_values WHERE setting_id = ?').all(id)) {
    setting.values[row.parameter_id] = row.value;
  }
  return setting;
}

function updateSetting(id, name, notes, values) {
  return transaction(() => {
    const setting = db.prepare('SELECT pedal_id FROM settings WHERE id = ?').get(id);
    if (!setting) return null;
    db.prepare('UPDATE settings SET name = ?, notes = ? WHERE id = ?').run(name, notes, id);
    db.prepare('DELETE FROM setting_values WHERE setting_id = ?').run(id);
    writeSettingValues(id, setting.pedal_id, values);
    return setting.pedal_id;
  });
}

function deleteSetting(id) {
  const row = db.prepare('SELECT pedal_id FROM settings WHERE id = ?').get(id);
  db.prepare('DELETE FROM settings WHERE id = ?').run(id);
  return row?.pedal_id;
}

module.exports = {
  listPedals, getPedal, getParameters, createPedal, addParameter, updatePedal, deletePedal,
  setOnBoard, listBoard,
  getSettings, getSetting, createSetting, updateSetting, deleteSetting,
};
