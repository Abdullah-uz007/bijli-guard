// Household meter logic. Pure: mutates `state`, returns outbound SMS [{to, text, kind}]. Time is passed in.
const { normalizePhone, parseSms } = require('./parser');
const { msg } = require('./messages');
const { billFor, penaltyCost } = require('./tariff');

const DAY = 86400000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const round1 = (n) => Math.round(n * 10) / 10;

const createState = () => ({ seq: 0, households: {}, flags: [] });

function newHousehold(area, at) {
  return { area: area || 'PESHAWAR', joinedAt: at, start: null, readings: [], history: [] };
}

// Start of the billing cycle: the given day-of-month on or before `at` (local time).
function cycleStart(day, at) {
  if (!day) return at;
  const d = new Date(at);
  let start = new Date(d.getFullYear(), d.getMonth(), day);
  if (start.getTime() > at) start = new Date(d.getFullYear(), d.getMonth() - 1, day);
  return start.getTime();
}

function protectedInfo(tariff, h) {
  const last = h.history.slice(-tariff.penaltyMonths);
  let streak = 0;
  for (let i = h.history.length - 1; i >= 0 && h.history[i].units <= tariff.protectedLimit; i--) streak++;
  const isProtected = last.every((m) => m.units <= tariff.protectedLimit);
  return { isProtected, monthsNeeded: isProtected ? 0 : Math.max(0, tariff.penaltyMonths - streak) };
}

// Current cycle numbers from the latest reading, or null if no reading yet.
function cycleInfo(tariff, h) {
  if (!h.start || !h.readings.length) return null;
  const latest = h.readings[h.readings.length - 1];
  const used = latest.reading - h.start.reading;
  const days = Math.max(1, Math.round((latest.at - h.start.at) / DAY));
  const projected = Math.round((used / days) * tariff.cycleDays);
  const daysLeft = Math.max(1, tariff.cycleDays - days);
  const budget = Math.max(0, round1((tariff.protectedLimit - used) / daysLeft));
  const status = used > tariff.protectedLimit ? 'crossed' : projected > tariff.riskThreshold ? 'risk' : 'safe';
  const { isProtected } = protectedInfo(tariff, h);
  const estimate = billFor(tariff, projected, isProtected);
  return { used, days, projected, daysLeft, budget, status, estimate, isProtected, lastAt: latest.at };
}

// Typical monthly use for the penalty calculation: projection, capped at the protected limit.
const penaltyFor = (tariff, info) => penaltyCost(tariff, Math.min(info.projected, tariff.protectedLimit));

function onMeter(state, tariff, phone, h, reading, at) {
  if (!h.start) return msg.needStart();
  if (reading < h.start.reading) return msg.lowReading(h.start.reading);
  h.readings.push({ reading, at });
  const info = cycleInfo(tariff, h);
  if (info.status === 'crossed') return msg.usageCrossed(info);
  if (info.status === 'risk') return msg.usageRisk(info, penaltyFor(tariff, info));
  return msg.usageSafe(info);
}

function onBill(state, tariff, phone, h, units, at) {
  const info = cycleInfo(tariff, h);
  const own = info ? info.projected : null;
  const before = protectedInfo(tariff, h).isProtected;
  let text;
  let flagged = false;
  if (own != null && units > own + Math.max(10, own * 0.08)) {
    flagged = true;
    const id = ++state.seq;
    const rs = billFor(tariff, units, before) - billFor(tariff, own, before);
    state.flags.push({ id, phone, area: h.area, billed: units, own, excess: units - own, rs, at });
    text = msg.billOver(units, own, units - own, rs, id);
  }
  h.history.push({ units, own, flagged, at });
  if (!flagged) text = msg.billOk(units, own, protectedInfo(tariff, h).isProtected);
  if (h.start) h.start = { reading: h.start.reading + units, at };
  h.readings = [];
  return text;
}

function handleSms(state, tariff, { from, text, at }) {
  const phone = normalizePhone(from);
  const c = parseSms(text);
  let h = state.households[phone];
  const needsHome = ['JOIN', 'START', 'METER', 'BILL'].includes(c.cmd);
  if (!h && needsHome) h = state.households[phone] = newHousehold(c.area, at);

  let reply;
  switch (c.cmd) {
    case 'JOIN':
      h.area = c.area || h.area;
      reply = msg.joined(h.area);
      break;
    case 'START': {
      const startAt = cycleStart(c.day, at);
      h.start = { reading: c.reading, at: startAt };
      h.readings = [];
      const d = new Date(startAt);
      reply = msg.startAck(c.reading, `${d.getDate()} ${MONTHS[d.getMonth()]}`);
      break;
    }
    case 'METER':
      reply = onMeter(state, tariff, phone, h, c.reading, at);
      break;
    case 'BILL':
      reply = onBill(state, tariff, phone, h, c.units, at);
      break;
    case 'HISAAB': {
      if (!h) { reply = msg.needStart(); break; }
      const months = h.history.slice(-6).map((m) => `${MONTHS[new Date(m.at).getMonth()]} ${m.units}`);
      const p = protectedInfo(tariff, h);
      reply = msg.history(months, p.isProtected, p.monthsNeeded);
      break;
    }
    case 'STOP':
      delete state.households[phone];
      reply = msg.stopped();
      break;
    case 'BAD':
      reply = msg.badNumber(c.expect);
      break;
    default:
      reply = msg.help();
  }
  return [{ to: phone, text: reply, kind: 'reply' }];
}

function remindAll(state, tariff, now) {
  return Object.entries(state.households)
    .filter(([, h]) => h.start)
    .map(([phone, h]) => {
      const info = cycleInfo(tariff, h);
      return { to: phone, text: msg.reminder(info ? info.used : null), kind: 'reminder' };
    });
}

module.exports = { createState, handleSms, cycleInfo, protectedInfo, remindAll, cycleStart, penaltyFor, MONTHS };
