// SMS text -> command. Pure functions, no I/O.

const KEYWORDS = {
  JOIN: ['JOIN', 'SHAMIL', 'REG', 'REGISTER'],
  START: ['START', 'SHURU', 'AAGHAZ'],
  METER: ['METER', 'MEETER', 'M', 'READING'],
  BILL: ['BILL', 'BIL'],
  HISAAB: ['HISAAB', 'HISAB', 'HISTORY', 'RECORD'],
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

const intAt = (words, i) => (words[i] !== undefined && /^\d{1,7}$/.test(words[i]) ? Number(words[i]) : null);

function parseSms(text) {
  // split "M4521" -> "M 4521"
  const clean = String(text || '').trim().replace(/([a-zA-Z])(\d)/g, '$1 $2').replace(/(\d)([a-zA-Z])/g, '$1 $2');
  if (!clean) return { cmd: 'HELP' };
  const words = clean.split(/[\s,.:;-]+/).filter(Boolean);
  if (!words.length) return { cmd: 'HELP' }; // e.g. "::" or an emoji-only SMS
  const cmd = KEYWORD_OF[words[0].toUpperCase()];
  const rest = words.slice(1);

  switch (cmd) {
    case 'JOIN': {
      const area = rest.join(' ').toUpperCase().replace(/[^A-Z0-9 ]/g, '').trim().slice(0, 20);
      return { cmd, area: area || null };
    }
    case 'START': {
      const reading = intAt(rest, 0);
      if (reading == null) return { cmd: 'BAD', expect: 'START' };
      const day = intAt(rest, 1);
      return { cmd, reading, day: day >= 1 && day <= 31 ? day : null };
    }
    case 'METER': {
      const reading = intAt(rest, 0);
      return reading == null ? { cmd: 'BAD', expect: 'METER' } : { cmd, reading };
    }
    case 'BILL': {
      const units = intAt(rest, 0);
      return units == null ? { cmd: 'BAD', expect: 'BILL' } : { cmd, units };
    }
    case 'HISAAB':
    case 'STOP':
      return { cmd };
    default:
      return { cmd: 'HELP' };
  }
}

module.exports = { normalizePhone, parseSms };
