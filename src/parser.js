// SMS text -> command. Pure functions, no I/O.

const KEYWORDS = {
  JOIN: ['JOIN', 'SHAMIL', 'REG', 'REGISTER'],
  IMAM: ['IMAM', 'MASJID', 'MOSQUE'],
  PANI: ['PANI', 'OBA', 'WATER', 'LEVEL'],
  SAFE: ['SAFE', 'MEHFOOZ', 'MAHFOOZ', 'KHAIR', 'THEEK', 'OK'],
  MADAD: ['MADAD', 'HELP', 'MARASTA', 'BACHAO', 'SOS'],
  STOP: ['STOP', 'BAND'],
};
const KEYWORD_OF = {};
for (const [cmd, words] of Object.entries(KEYWORDS)) for (const w of words) KEYWORD_OF[w] = cmd;

function normalizePhone(raw) {
  const s = String(raw || '').trim();
  if (/^sim-/i.test(s)) return s.toUpperCase();
  const digits = s.replace(/\D/g, '');
  if (/^03\d{9}$/.test(digits)) return '+92' + digits.slice(1);
  if (/^923\d{9}$/.test(digits)) return '+' + digits;
  if (/^3\d{9}$/.test(digits)) return '+92' + digits;
  return digits ? '+' + digits : s;
}

const compact = (s) => String(s || '').toLowerCase().replace(/[^a-z]/g, '');

function levenshtein(a, b) {
  const row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return row[b.length];
}

// Returns the place object from river.places, or null.
function matchPlace(river, text) {
  const whole = compact(text);
  if (!whole) return null;
  // 1) exact alias contained in the text (longest alias wins)
  let best = null;
  for (const place of river.places) {
    for (const alias of [place.name, ...place.aliases]) {
      const a = compact(alias);
      if (a && whole.includes(a) && (!best || a.length > best.len)) best = { place, len: a.length };
    }
  }
  if (best) return best.place;
  // 2) fuzzy: single words and adjacent word pairs, small edit distance
  const words = String(text).toLowerCase().split(/[^a-z]+/).filter(Boolean);
  const candidates = [...words];
  for (let i = 0; i + 1 < words.length; i++) candidates.push(words[i] + words[i + 1]);
  let fuzzy = null;
  for (const cand of candidates) {
    if (cand.length < 4) continue;
    for (const place of river.places) {
      for (const alias of [place.name, ...place.aliases]) {
        const a = compact(alias);
        const limit = a.length > 6 ? 2 : 1;
        const d = levenshtein(cand, a);
        if (d <= limit && (!fuzzy || d < fuzzy.d)) fuzzy = { place, d };
      }
    }
  }
  return fuzzy ? fuzzy.place : null;
}

function parseSms(text, river) {
  // split "PANI4" -> "PANI 4"
  const clean = String(text || '').trim().replace(/([a-zA-Z])(\d)/g, '$1 $2').replace(/(\d)([a-zA-Z])/g, '$1 $2');
  if (!clean) return { cmd: 'HELP' };
  const words = clean.split(/\s+/);
  const cmd = KEYWORD_OF[words[0].toUpperCase().replace(/[^A-Z]/g, '')];
  const rest = words.slice(1);
  const restText = rest.join(' ');
  const placeId = (t) => (matchPlace(river, t) || {}).id || null;

  switch (cmd) {
    case 'JOIN':
    case 'IMAM':
      return { cmd, place: placeId(restText) };
    case 'PANI': {
      const idx = rest.findIndex((w) => /^\d+$/.test(w));
      const level = idx >= 0 ? Number(rest[idx]) : NaN;
      if (!(level >= 1 && level <= 5)) return { cmd: 'HELP' };
      const others = rest.filter((_, i) => i !== idx).join(' ');
      return { cmd, level, place: placeId(others) };
    }
    case 'MADAD': {
      const idx = rest.findIndex((w) => /^\d{1,3}$/.test(w));
      const people = idx >= 0 ? Number(rest[idx]) : null;
      const note = rest.filter((_, i) => i !== idx).join(' ');
      return { cmd, people, note, place: placeId(note) };
    }
    case 'SAFE':
    case 'STOP':
      return { cmd };
    default:
      return { cmd: 'HELP' };
  }
}

module.exports = { normalizePhone, matchPlace, parseSms, levenshtein };
