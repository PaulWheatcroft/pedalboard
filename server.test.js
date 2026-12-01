const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pedalboard-'));
process.env.DB_FILE = path.join(dir, 'test.db');
const server = require('./server');

function send(method, urlPath, body) {
  const payload = body == null ? null : String(body);
  return new Promise((resolve, reject) => {
    const req = http.request(new URL(urlPath, base), {
      method,
      agent: false,
      headers: payload == null ? {} : {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Content-Length': Buffer.byteLength(payload),
      },
    }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => resolve({
        status: res.statusCode,
        location: res.headers.location,
        body: Buffer.concat(chunks).toString('utf8'),
      }));
    });
    req.on('error', reject);
    if (payload != null) req.write(payload);
    req.end();
  });
}

function paramIds(html) {
  const ids = [];
  for (const match of html.matchAll(/name="param_(\d+)"/g)) {
    if (!ids.includes(match[1])) ids.push(match[1]);
  }
  return ids;
}

let base;

test('serves the catalogue over HTTP', async () => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
  try {
    const home = await send('GET', '/');
    assert.equal(home.status, 200);
    assert.match(home.body, /Tube Screamer/);
    assert.match(home.body, /🎸 Pedalboard/);
    assert.match(home.body, /action="\/pedals\/\d+\/board"/);

    const emptyBoard = await send('GET', '/board');
    assert.equal(emptyBoard.status, 200);
    assert.match(emptyBoard.body, /Nothing on the board yet/);

    const form = await send('GET', '/pedals/new');
    assert.equal(form.status, 200);
    assert.match(form.body, /Add a pedal/);

    const blank = await send('POST', '/pedals', new URLSearchParams({ name: '   ' }));
    assert.equal(blank.status, 303);
    assert.equal(blank.location, '/pedals/new');

    const created = await send('POST', '/pedals', new URLSearchParams([
      ['name', '  BD-2  '],
      ['brand', ' Boss '],
      ['type', ' Overdrive '],
      ['pname', 'Gain'],
      ['pkind', 'pot'],
      ['ppositions', ''],
      ['plabels', ''],
      ['pname', 'Mode'],
      ['pkind', 'switch'],
      ['ppositions', '3'],
      ['plabels', 'Low, High'],
      ['pname', ''],
      ['pkind', 'pot'],
      ['ppositions', ''],
      ['plabels', ''],
    ]));
    assert.equal(created.status, 303);
    const id = Number(created.location.split('/').pop());
    assert.equal(created.location, `/pedals/${id}`);

    const missing = await send('GET', '/pedals/999999');
    assert.equal(missing.status, 404);
    assert.match(missing.body, /Not found/);

    let page = await send('GET', `/pedals/${id}`);
    assert.equal(page.status, 200);
    assert.match(page.body, /BD-2/);
    assert.match(page.body, new RegExp(`href="/pedals/${id}/edit"`));
    const pedalEditor = await send('GET', `/pedals/${id}/edit`);
    assert.equal(pedalEditor.status, 200);
    assert.match(pedalEditor.body, /value="BD-2"/);
    const blankPedal = await send('POST', `/pedals/${id}`, new URLSearchParams({ name: '  ' }));
    assert.equal(blankPedal.status, 303);
    assert.equal(blankPedal.location, `/pedals/${id}/edit`);
    const renamed = await send('POST', `/pedals/${id}`, new URLSearchParams({
      name: ' Blues Driver ', brand: ' Boss ', type: ' Drive ',
    }));
    assert.equal(renamed.status, 303);
    assert.equal(renamed.location, `/pedals/${id}`);
    page = await send('GET', `/pedals/${id}`);
    assert.match(page.body, /Blues Driver/);
    assert.match(page.body, /Boss/);
    const missingEdit = await send('GET', '/pedals/999999/edit');
    assert.equal(missingEdit.status, 404);
    const missingUpdate = await send('POST', '/pedals/999999', new URLSearchParams({ name: 'Nope' }));
    assert.equal(missingUpdate.status, 404);
    assert.match(page.body, /No settings saved yet/);
    assert.equal(paramIds(page.body).length, 2);

    const added = await send('POST', `/pedals/${id}/parameters`, new URLSearchParams({
      name: 'Presence', kind: 'pot', positions: '2', labels: '',
    }));
    assert.equal(added.status, 303);
    assert.equal(added.location, `/pedals/${id}`);
    const ignored = await send('POST', '/pedals/999999/parameters', new URLSearchParams({ name: 'Ghost' }));
    assert.equal(ignored.status, 303);
    assert.equal(ignored.location, '/pedals/999999');

    const unnamed = await send('POST', `/pedals/${id}/settings`, new URLSearchParams({ name: '   ' }));
    assert.equal(unnamed.status, 303);
    assert.equal(unnamed.location, `/pedals/${id}`);
    const nowhere = await send('POST', '/pedals/999999/settings', new URLSearchParams({ name: 'X' }));
    assert.equal(nowhere.status, 303);
    assert.equal(nowhere.location, '/pedals/999999');

    page = await send('GET', `/pedals/${id}`);
    assert.match(page.body, /No settings saved yet/);
    const [gainId, modeId, presenceId] = paramIds(page.body);
    const saved = await send('POST', `/pedals/${id}/settings`, new URLSearchParams({
      name: '  Crunch  ',
      notes: ' bridge ',
      [`param_${gainId}`]: ' 450 ',
      [`param_${modeId}`]: ' 1 ',
      [`param_${presenceId}`]: '',
    }));
    assert.equal(saved.status, 303);
    assert.equal(saved.location, `/pedals/${id}`);

    page = await send('GET', `/pedals/${id}`);
    assert.match(page.body, /Crunch/);
    assert.doesNotMatch(page.body, /2:30/);
    assert.match(page.body, /bridge/);
    const editPath = page.body.match(/href="(\/settings\/\d+\/edit)"/)[1];
    const settingId = editPath.match(/\/settings\/(\d+)/)[1];

    const editor = await send('GET', editPath);
    assert.equal(editor.status, 200);
    assert.match(editor.body, /value="450"/);
    assert.match(editor.body, /value="1" checked/);

    const keep = await send('POST', `/settings/${settingId}`, new URLSearchParams({ name: '  ' }));
    assert.equal(keep.status, 303);
    assert.equal(keep.location, `/settings/${settingId}/edit`);

    const updated = await send('POST', `/settings/${settingId}`, new URLSearchParams({
      name: 'Crunch 2',
      notes: '   ',
      [`param_${gainId}`]: '100',
    }));
    assert.equal(updated.status, 303);
    assert.equal(updated.location, `/pedals/${id}`);
    page = await send('GET', `/pedals/${id}`);
    assert.match(page.body, /Crunch 2/);
    assert.doesNotMatch(page.body, /bridge/);

    const lostEditor = await send('GET', '/settings/999999/edit');
    assert.equal(lostEditor.status, 404);
    const lostUpdate = await send('POST', '/settings/999999', new URLSearchParams({ name: 'Nope' }));
    assert.equal(lostUpdate.status, 404);

    const missingBoard = await send('POST', '/pedals/999999/board', new URLSearchParams({ on: '1' }));
    assert.equal(missingBoard.status, 404);
    const onBoard = await send('POST', `/pedals/${id}/board`, new URLSearchParams({ on: '1' }));
    assert.equal(onBoard.status, 303);
    assert.equal(onBoard.location, '/');
    const board = await send('GET', '/board');
    assert.equal(board.status, 200);
    assert.match(board.body, /Blues Driver/);
    assert.match(board.body, /Crunch 2/);
    assert.match(board.body, /Gain/);
    assert.doesNotMatch(board.body, /8:40/);
    const offBoard = await send('POST', `/pedals/${id}/board`, new URLSearchParams({ on: '0' }));
    assert.equal(offBoard.status, 303);
    const cleared = await send('GET', '/board');
    assert.doesNotMatch(cleared.body, /Blues Driver/);

    const removedSetting = await send('POST', `/settings/${settingId}/delete`);
    assert.equal(removedSetting.status, 303);
    assert.equal(removedSetting.location, `/pedals/${id}`);
    const removedMissing = await send('POST', '/settings/999999/delete');
    assert.equal(removedMissing.status, 303);
    assert.equal(removedMissing.location, '/');

    const removedPedal = await send('POST', `/pedals/${id}/delete`);
    assert.equal(removedPedal.status, 303);
    assert.equal(removedPedal.location, '/');
    const after = await send('GET', '/');
    assert.doesNotMatch(after.body, /BD-2/);
    assert.match(after.body, /Tube Screamer/);

    const unknown = await send('GET', '/no-such');
    assert.equal(unknown.status, 404);
    assert.match(unknown.body, /Not found/);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
