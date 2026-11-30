// Pot and switch controls.
//
// A pot is stored as whole minutes of travel on a clock face, from 7:00
// (0, fully counter-clockwise) to 5:00 (600, fully clockwise). 12:00 is 300.
// A switch is stored as a position index ("0".."4") plus a list of labels.

const POT_MIN = 0;
const POT_MAX = 600;

function clockToPot(str) {
  const s = String(str).trim().toLowerCase();
  let hour, minute, match;
  if ((match = s.match(/^(\d{1,2})\s*o['’]?clock$/))) {
    hour = Number(match[1]);
    minute = 0;
  } else if ((match = s.match(/^(\d{1,2}):(\d{2})$/))) {
    hour = Number(match[1]);
    minute = Number(match[2]);
  } else {
    return null;
  }
  if (hour < 1 || hour > 12 || minute > 59) return null;
  const from12 = (hour % 12) * 60 + minute;
  let from7 = from12 - 7 * 60;
  if (from7 < 0) from7 += 12 * 60;
  return from7 <= POT_MAX ? from7 : null;
}

function formatPot(value) {
  const v = Number(value);
  if (!Number.isInteger(v) || v < POT_MIN || v > POT_MAX) return null;
  const from12 = (v + 7 * 60) % (12 * 60);
  const hour = Math.floor(from12 / 60) || 12;
  const minute = String(from12 % 60).padStart(2, '0');
  return `${hour}:${minute}`;
}

// Degrees for an SVG pointer drawn pointing at 12:00. -150 is 7:00, 150 is 5:00.
function potAngle(value) {
  const v = Number(value);
  const clamped = Number.isFinite(v) ? Math.min(POT_MAX, Math.max(POT_MIN, v)) : 300;
  return -150 + (clamped / POT_MAX) * 300;
}

function normalizeControl(input) {
  const name = String(input?.name ?? '').trim();
  if (!name) return null;
  if (input?.kind === 'switch') {
    let positions = Number(input.positions);
    if (!Number.isInteger(positions)) positions = 2;
    positions = Math.min(5, Math.max(2, positions));
    const given = Array.isArray(input.labels)
      ? input.labels
      : String(input.labels ?? '').split(',');
    let labels = given.map(s => String(s).trim()).filter(Boolean).slice(0, positions);
    if (labels.length === 0) {
      labels = positions === 2 ? ['Off', 'On'] : Array.from({ length: positions }, (_, i) => String(i + 1));
    }
    while (labels.length < positions) labels.push(String(labels.length + 1));
    return { name, kind: 'switch', positions, labels };
  }
  return { name, kind: 'pot', positions: null, labels: null };
}

module.exports = { POT_MIN, POT_MAX, clockToPot, formatPot, potAngle, normalizeControl };
