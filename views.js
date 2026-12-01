// Server-side HTML templates. Plain template literals + an escape helper.
// The stylesheet and the in-browser knob script live in their own modules.
const { formatPot, potAngle } = require('./controls');
const stylesheet = require('./stylesheet');
const browserScript = require('./browser');

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Top-level pages. Push another { href, label } for a new section, and pass
// that href as the active path when the page renders.
const menu = [
  { href: '/', label: 'Pedals' },
  { href: '/board', label: 'Board' },
  { href: '/pedals/new', label: 'Add a pedal' },
];

function menuNav(active) {
  const links = menu.map(item =>
    `<a href="${esc(item.href)}"${item.href === active ? ' aria-current="page"' : ''}>${esc(item.label)}</a>`).join('');
  return `<nav class="menu" aria-label="Pages">${links}</nav>`;
}

const layout = (title, body, active) => `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} · Pedalboard</title>
<style>
${stylesheet}</style></head>
<body><header class="top"><h1><a href="/">🎸 Pedalboard</a></h1>${menuNav(active)}</header><main>${body}</main>
<script>
${browserScript}</script>
</body></html>`;

const deleteButton = (action, label = 'delete') =>
  `<form class="inline" method="post" action="${action}" onsubmit="return confirm('Sure?')">
     <button class="danger">${label}</button></form>`;

function dial(value, mini = false) {
  const deg = potAngle(value).toFixed(2);
  const size = mini ? 36 : 104;
  const hours = [7, 8, 9, 10, 11, 12, 1, 2, 3, 4, 5];
  const ticks = hours.map(h => {
    const d = (h % 12) * 30;
    const major = h === 7 || h === 12 || h === 5;
    return `<line x1="50" y1="8" x2="50" y2="${major ? 16 : 13}" stroke="${major ? '#444' : '#aaa'}" stroke-width="${major ? 2.5 : 1.5}" transform="rotate(${d} 50 50)"/>`;
  }).join('');
  return `<svg class="dial" width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true">
    <circle cx="50" cy="50" r="46" fill="#fff" stroke="#ddd"/>
    ${ticks}
    <g class="pointer" transform="rotate(${deg} 50 50)">
      <line x1="50" y1="52" x2="50" y2="18" stroke="#b4451f" stroke-width="4" stroke-linecap="round"/>
      <circle cx="50" cy="50" r="5" fill="#222"/>
    </g>
  </svg>`;
}

function knobControl(param, raw) {
  const value = formatPot(raw) == null ? 300 : Number(raw);
  return `<div class="control"><span class="control-name">${esc(param.name)}</span>
    <span class="knob">
      ${dial(value)}
      <input type="range" name="param_${param.id}" min="0" max="600" step="1" value="${value}" aria-label="${esc(param.name)}">
    </span></div>`;
}

function switchControl(param, raw) {
  const labels = param.labels || [];
  const selected = Number(raw);
  const checked = Number.isInteger(selected) && labels[selected] != null ? selected : 0;
  const choices = labels.map((label, i) =>
    `<label><input type="radio" name="param_${param.id}" value="${i}"${i === checked ? ' checked' : ''}> ${esc(label)}</label>`).join('');
  return `<fieldset class="switch"><legend>${esc(param.name)}</legend>${choices}</fieldset>`;
}

function controlInput(param, raw) {
  return param.kind === 'switch' ? switchControl(param, raw) : knobControl(param, raw);
}

function settingForm(action, params, setting, button) {
  const values = setting?.values || {};
  return `<form method="post" action="${action}">
    <label>Name <input name="name" required value="${esc(setting?.name ?? '')}" placeholder="e.g. Song 3 – solo"></label>
    <p class="hint">Drag a knob from minimum round to maximum. Arrow keys nudge it once the knob is focused.</p>
    ${params.map(p => controlInput(p, values[p.id])).join('')}
    <label>Notes <input name="notes" size="40" value="${esc(setting?.notes ?? '')}"></label>
    <button>${esc(button)}</button>
  </form>`;
}

function controlReadout(param, raw) {
  if (raw == null || raw === '') return '<span class="muted">—</span>';
  if (param.kind === 'switch') {
    const label = (param.labels || [])[Number(raw)];
    return esc(label ?? raw);
  }
  if (formatPot(raw) == null) return esc(raw);
  return `<span class="readout">${dial(Number(raw), true)}</span>`;
}

function controlRow() {
  return `<div class="control-row">
    <input name="pname" placeholder="Name">
    <select name="pkind" aria-label="Control type">
      <option value="pot">Pot</option>
      <option value="switch">Switch</option>
    </select>
    <select name="ppositions" aria-label="Switch positions">
      <option value="">Positions</option>
      <option>2</option><option>3</option><option>4</option><option>5</option>
    </select>
    <input name="plabels" placeholder="Switch labels, e.g. Off, On" size="26">
  </div>`;
}

function boardToggle(pedal) {
  const on = Boolean(pedal.on_board);
  return `<form class="inline" method="post" action="/pedals/${pedal.id}/board">
    <input type="hidden" name="on" value="${on ? '0' : '1'}">
    <button class="board-toggle" aria-pressed="${on ? 'true' : 'false'}">${on ? 'On board' : 'Add'}</button></form>`;
}

function pedalList(pedals) {
  const rows = pedals.map(p => `<tr>
      <td><a href="/pedals/${p.id}">${esc(p.name)}</a></td>
      <td>${esc(p.brand)}</td><td>${esc(p.type)}</td>
      <td>${p.setting_count}</td>
      <td>${boardToggle(p)}</td></tr>`).join('');
  return layout('My pedals', `
    ${pedals.length ? `<div class="scroll"><table><thead><tr><th>Pedal</th><th>Brand</th><th>Type</th><th>Live settings</th><th>Board</th></tr></thead><tbody>${rows}</tbody></table></div>`
                    : '<p class="muted">No pedals yet.</p>'}`, '/');
}

function boardRows(params, setting) {
  return params.map(p => `<div class="board-row"><span class="board-name">${esc(p.name)}</span>${controlReadout(p, setting.values[p.id])}</div>`).join('');
}

function boardCard(pedal, params, settings) {
  const meta = [pedal.brand, pedal.type].filter(Boolean).join(' · ');
  const body = !params.length ? '<p class="muted">No controls yet.</p>'
    : settings.length ? settings.map(s => `<section class="board-setting"><h3>${esc(s.name)}</h3>${boardRows(params, s)}</section>`).join('')
    : '<p class="muted">No settings saved yet.</p>';
  return `<article class="board-card"><header>
      <h2><a href="/pedals/${pedal.id}">${esc(pedal.name)}</a></h2>
      ${meta ? `<p class="muted">${esc(meta)}</p>` : ''}
    </header>${body}</article>`;
}

function boardPage(cards) {
  const body = cards.length
    ? `<div class="board">${cards.map(c => boardCard(c.pedal, c.params, c.settings)).join('')}</div>`
    : '<p class="muted">Nothing on the board yet. Mark a pedal from the list.</p>';
  return layout('Board', `<h2>Board</h2>${body}`, '/board');
}

function newPedalForm() {
  const rows = Array.from({ length: 4 }, controlRow).join('');
  return layout('Add pedal', `
    <h2>Add a pedal</h2>
    <form method="post" action="/pedals">
      <label>Name <input name="name" required></label>
      <label>Brand <input name="brand"></label>
      <label>Type <input name="type" placeholder="Overdrive, Delay…"></label>
      <fieldset><legend>Controls</legend>
        <p class="hint">One row per knob or switch. For a switch, set how many positions it has (2–5) and name them, separated by commas. Leave a row blank to skip it. You can add more later.</p>
        ${rows}
      </fieldset>
      <button>Save</button>
    </form>`, '/pedals/new');
}

function pedalDetail(pedal, params, settings) {
  const head = params.map(p => `<th>${esc(p.name)}</th>`).join('');
  const rows = settings.map(s => `<tr>
      <td><strong>${esc(s.name)}</strong>${s.notes ? `<br><span class="muted">${esc(s.notes)}</span>` : ''}</td>
      ${params.map(p => `<td>${controlReadout(p, s.values[p.id])}</td>`).join('')}
      <td class="actions"><a href="/settings/${s.id}/edit">edit</a>${deleteButton(`/settings/${s.id}/delete`)}</td></tr>`).join('');

  return layout(pedal.name, `
    <h2>${esc(pedal.name)} <span class="muted">${esc(pedal.brand)} · ${esc(pedal.type)}</span></h2>
    <p class="actions"><a href="/pedals/${pedal.id}/edit">edit</a></p>

    <h3>Live settings</h3>
    ${settings.length ? `<div class="scroll"><table><thead><tr><th>Setting</th>${head}<th></th></tr></thead><tbody>${rows}</tbody></table></div>`
                      : '<p class="muted">No settings saved yet.</p>'}

    <fieldset><legend>New setting</legend>
      ${params.length ? settingForm(`/pedals/${pedal.id}/settings`, params, null, 'Save setting')
        : '<p class="muted">Add a control first.</p>'}
    </fieldset>

    <fieldset><legend>Add a control</legend>
      <form method="post" action="/pedals/${pedal.id}/parameters">
        <div class="control-row">
          <input name="name" required placeholder="e.g. Presence">
          <select name="kind" aria-label="Control type">
            <option value="pot">Pot</option>
            <option value="switch">Switch</option>
          </select>
          <input name="positions" type="number" min="2" max="5" value="2" aria-label="Switch positions" style="width:4.5rem">
          <input name="labels" placeholder="Switch labels, e.g. Off, On" size="26">
          <button>Add</button>
        </div>
        <p class="hint">Positions and labels are only used for switches.</p>
      </form>
    </fieldset>

    <p>${deleteButton(`/pedals/${pedal.id}/delete`, 'Delete this pedal')}</p>`);
}

function editPedal(pedal) {
  return layout(pedal.name, `
    <p><a href="/pedals/${pedal.id}">${esc(pedal.name)}</a></p>
    <h2>Edit pedal</h2>
    <form method="post" action="/pedals/${pedal.id}">
      <label>Name <input name="name" required value="${esc(pedal.name)}"></label>
      <label>Brand <input name="brand" value="${esc(pedal.brand)}"></label>
      <label>Type <input name="type" value="${esc(pedal.type)}"></label>
      <button>Save changes</button>
    </form>`);
}

function editSetting(pedal, setting, params) {
  return layout(setting.name, `
    <p><a href="/pedals/${pedal.id}">${esc(pedal.name)}</a></p>
    <h2>Edit ${esc(setting.name)}</h2>
    <fieldset><legend>Live setting</legend>
      ${settingForm(`/settings/${setting.id}`, params, setting, 'Save changes')}
    </fieldset>`);
}

const notFound = () => layout('Not found', '<p>Not found. <a href="/">Back</a></p>');

module.exports = { menu, pedalList, boardPage, newPedalForm, pedalDetail, editPedal, editSetting, notFound };
