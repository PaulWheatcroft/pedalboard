// HTTP layer: node:http + a tiny router. Every request returns a full HTML page
// (GET) or redirects after a form POST (Post/Redirect/Get pattern).
const http = require('node:http');
const db = require('./db');
const views = require('./views');

const routes = [];
const route = (method, pattern, handler) =>
  routes.push({ method, regex: new RegExp(`^${pattern.replace(/:(\w+)/g, '(?<$1>\\d+)')}$`), handler });

// --- Routes ---------------------------------------------------------------
route('GET', '/', (req, res) => html(res, views.pedalList(db.listPedals())));

route('GET', '/board', (req, res) => {
  const cards = db.listBoard().map(pedal => ({
    pedal,
    params: db.getParameters(pedal.id),
    settings: db.getSettings(pedal.id),
  }));
  html(res, views.boardPage(cards));
});

route('POST', '/pedals/:id/board', async (req, res, { id }) => {
  if (!db.getPedal(id)) return html(res, views.notFound(), 404);
  const f = await form(req);
  db.setOnBoard(id, f.get('on') === '1');
  redirect(res, '/');
});

route('GET', '/pedals/new', (req, res) => html(res, views.newPedalForm()));

route('POST', '/pedals', async (req, res) => {
  const f = await form(req);
  const name = f.get('name');
  if (!name?.trim()) return redirect(res, '/pedals/new');
  const names = f.getAll('pname');
  const controls = names.map((n, i) => ({
    name: n,
    kind: f.getAll('pkind')[i],
    positions: f.getAll('ppositions')[i],
    labels: f.getAll('plabels')[i],
  }));
  const id = db.createPedal(name.trim(), f.get('brand')?.trim(), f.get('type')?.trim(), controls);
  redirect(res, `/pedals/${id}`);
});

route('GET', '/pedals/:id', (req, res, { id }) => {
  const pedal = db.getPedal(id);
  if (!pedal) return html(res, views.notFound(), 404);
  html(res, views.pedalDetail(pedal, db.getParameters(id), db.getSettings(id)));
});

route('GET', '/pedals/:id/edit', (req, res, { id }) => {
  const pedal = db.getPedal(id);
  if (!pedal) return html(res, views.notFound(), 404);
  html(res, views.editPedal(pedal));
});

route('POST', '/pedals/:id', async (req, res, { id }) => {
  if (!db.getPedal(id)) return html(res, views.notFound(), 404);
  const f = await form(req);
  const name = f.get('name');
  if (!name?.trim()) return redirect(res, `/pedals/${id}/edit`);
  db.updatePedal(id, name.trim(), f.get('brand')?.trim(), f.get('type')?.trim());
  redirect(res, `/pedals/${id}`);
});

route('POST', '/pedals/:id/parameters', async (req, res, { id }) => {
  const f = await form(req);
  if (db.getPedal(id)) db.addParameter(id, {
    name: f.get('name'),
    kind: f.get('kind'),
    positions: f.get('positions'),
    labels: f.get('labels'),
  });
  redirect(res, `/pedals/${id}`);
});

route('POST', '/pedals/:id/settings', async (req, res, { id }) => {
  const f = await form(req);
  const name = f.get('name');
  if (db.getPedal(id) && name?.trim()) {
    const values = {};
    for (const [k, v] of f) if (k.startsWith('param_')) values[k.slice(6)] = v.trim();
    db.createSetting(id, name.trim(), f.get('notes')?.trim() || '', values);
  }
  redirect(res, `/pedals/${id}`);
});

route('POST', '/pedals/:id/delete', (req, res, { id }) => {
  db.deletePedal(id);
  redirect(res, '/');
});

route('GET', '/settings/:id/edit', (req, res, { id }) => {
  const setting = db.getSetting(id);
  const pedal = setting && db.getPedal(setting.pedal_id);
  if (!pedal) return html(res, views.notFound(), 404);
  html(res, views.editSetting(pedal, setting, db.getParameters(pedal.id)));
});

route('POST', '/settings/:id', async (req, res, { id }) => {
  const existing = db.getSetting(id);
  if (!existing) return html(res, views.notFound(), 404);
  const f = await form(req);
  const name = f.get('name');
  if (!name?.trim()) return redirect(res, `/settings/${id}/edit`);
  const values = {};
  for (const [k, v] of f) if (k.startsWith('param_')) values[k.slice(6)] = v.trim();
  const pedalId = db.updateSetting(id, name.trim(), f.get('notes')?.trim() || '', values);
  redirect(res, `/pedals/${pedalId}`);
});

route('POST', '/settings/:id/delete', (req, res, { id }) => {
  const pedalId = db.deleteSetting(id);
  redirect(res, pedalId ? `/pedals/${pedalId}` : '/');
});

// --- Helpers --------------------------------------------------------------
function html(res, body, status = 200) {
  res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(body);
}

function redirect(res, location) {
  res.writeHead(303, { Location: location });
  res.end();
}

async function form(req) {
  let body = '';
  for await (const chunk of req) body += chunk;
  // URLSearchParams keeps repeated fields (several controls on one form);
  // Object.fromEntries would keep only the last one.
  return new URLSearchParams(body);
}

// --- Server ---------------------------------------------------------------
const server = http.createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost');
  try {
    for (const r of routes) {
      const m = req.method === r.method && pathname.match(r.regex);
      if (m) {
        const params = Object.fromEntries(Object.entries(m.groups || {}).map(([k, v]) => [k, Number(v)]));
        return await r.handler(req, res, params);
      }
    }
    html(res, views.notFound(), 404);
  } catch (err) {
    console.error(err);
    if (!res.headersSent) res.writeHead(500);
    res.end('Something went wrong');
  }
});

const port = process.env.PORT || 3000;
if (require.main === module) {
  server.listen(port, () => console.log(`Pedalboard running at http://localhost:${port}`));
}
module.exports = server;
