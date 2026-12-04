// Decision engine: state machine for readings, alerts and replies.
// Pure logic: mutates `state`, returns outbound SMS [{to, text, kind}]. Time is always passed in.

const { normalizePhone, parseSms } = require('./parser');
const { msg } = require('./messages');

const HOUR = 3600000;
const emptyEvent = () => ({ status: 'none', openedAt: null, firstHigh: {}, alerted: {} });

function createState(river) {
  const observers = {};
  for (const o of river.observers || []) observers[normalizePhone(o.phone)] = { place: o.place, name: o.name };
  return { seq: 0, clearedAt: 0, subscribers: {}, observers, readings: [], event: emptyEvent(), madad: [] };
}

const placeById = (river, id) => river.places.find((p) => p.id === id);

function addObserver(state, phone, place, name) {
  state.observers[normalizePhone(phone)] = { place, name: name || 'Nigraan' };
}

// Places that have hit level >= 4 in this event, sorted upstream -> downstream.
function highPlaces(state, river) {
  return Object.entries(state.event.firstHigh)
    .map(([id, at]) => ({ id, at, km: placeById(river, id).km }))
    .sort((a, b) => a.km - b.km);
}

function speedInfo(state, river) {
  const hp = highPlaces(state, river);
  if (hp.length >= 2) {
    const [a, b] = hp.slice(-2);
    const hours = (b.at - a.at) / HOUR;
    if (hours > 0) {
      const kmh = (b.km - a.km) / hours;
      if (kmh >= 2 && kmh <= 80) return { kmh: Math.round(kmh * 10) / 10, measured: true };
    }
  }
  return { kmh: river.defaultWaveSpeedKmh, measured: false };
}

// Minutes until the surge reaches each place in the danger zone (from the first >= 4 place downstream).
function computeEtas(state, river, now) {
  const hp = highPlaces(state, river);
  if (!hp.length) return {};
  const front = hp[hp.length - 1];
  const zoneStart = hp[0].km;
  const { kmh } = speedInfo(state, river);
  const etas = {};
  for (const p of river.places) {
    if (p.km < zoneStart) continue;
    const arrival = front.at + ((p.km - front.km) / kmh) * HOUR;
    etas[p.id] = Math.max(0, Math.round((arrival - now) / 60000));
  }
  return etas;
}

function subscribersOf(state, placeId) {
  return Object.entries(state.subscribers)
    .filter(([, s]) => s.place === placeId)
    .sort(([, a], [, b]) => (a.role === 'imam' ? 0 : 1) - (b.role === 'imam' ? 0 : 1));
}

function warningFor(phone, sub, place, eta) {
  return sub.role === 'imam'
    ? { to: phone, text: msg.imamAnnouncement(place.name, eta), kind: 'imam' }
    : { to: phone, text: msg.alert(place.name, eta), kind: 'alert' };
}

function sendAlert(state, river, now) {
  const etas = computeEtas(state, river, now);
  const out = [];
  const places = river.places
    .filter((p) => etas[p.id] !== undefined && state.event.alerted[p.id] == null)
    .sort((a, b) => a.km - b.km);
  if (Object.keys(etas).length) state.event.status = 'alert';
  for (const p of places) {
    state.event.alerted[p.id] = now;
    for (const [phone, sub] of subscribersOf(state, p.id)) out.push(warningFor(phone, sub, p, etas[p.id]));
  }
  return out;
}

function allClear(state, river, now) {
  const out = [];
  for (const placeId of Object.keys(state.event.alerted)) {
    const place = placeById(river, placeId);
    for (const [phone] of subscribersOf(state, placeId)) out.push({ to: phone, text: msg.allClear(place.name), kind: 'clear' });
  }
  for (const sub of Object.values(state.subscribers)) sub.status = 'none';
  state.event = emptyEvent();
  state.clearedAt = now;
  return out;
}

function onReading(state, river, phone, c, at) {
  const obs = state.observers[phone];
  const place = obs ? obs.place : c.place;
  state.readings.push({ phone, place, level: c.level, at, trusted: !!obs });
  if (!obs) return [{ to: phone, text: msg.readingUnverified(), kind: 'reply' }];

  const out = [{ to: phone, text: msg.readingAck(placeById(river, place).name, c.level), kind: 'reply' }];
  const ev = state.event;
  if (c.level >= 3 && ev.status === 'none') {
    ev.status = 'watch';
    ev.openedAt = at;
  }
  if (c.level >= 4) {
    if (ev.firstHigh[place] == null) ev.firstHigh[place] = at;
    const auto = c.level >= 5 || Object.keys(ev.firstHigh).length >= 2;
    if (auto || ev.status === 'alert') out.push(...sendAlert(state, river, at));
    else ev.status = 'pending';
  }
  return out;
}

function handleSms(state, river, { from, text, at }) {
  const phone = normalizePhone(from);
  const c = parseSms(text, river);
  const reply = (t) => [{ to: phone, text: t, kind: 'reply' }];
  const sub = state.subscribers[phone];

  switch (c.cmd) {
    case 'JOIN':
    case 'IMAM': {
      if (!c.place) return reply(msg.unknownPlace(river));
      const role = c.cmd === 'IMAM' ? 'imam' : 'resident';
      const newSub = { place: c.place, role, status: 'none', at };
      state.subscribers[phone] = newSub;
      const place = placeById(river, c.place);
      const out = reply(role === 'imam' ? msg.imamJoined(place.name) : msg.joined(place.name));
      if (state.event.status === 'alert' && state.event.alerted[c.place] != null) {
        out.push(warningFor(phone, newSub, place, computeEtas(state, river, at)[c.place] || 0));
      }
      return out;
    }
    case 'PANI':
      return onReading(state, river, phone, c, at);
    case 'SAFE':
      if (sub) sub.status = 'safe';
      return reply(msg.safeAck());
    case 'MADAD': {
      const id = ++state.seq;
      state.madad.push({ id, phone, place: c.place || (sub && sub.place) || null, people: c.people, note: c.note, at, resolved: false });
      if (sub) sub.status = 'help';
      return reply(msg.madadAck(id));
    }
    case 'STOP':
      delete state.subscribers[phone];
      return reply(msg.stopped());
    default:
      return reply(msg.help());
  }
}

function resolveMadad(state, id) {
  const req = state.madad.find((m) => m.id === Number(id));
  if (!req) return false;
  req.resolved = true;
  return true;
}

// Newest trusted reading per place since the last all-clear.
function latestLevels(state) {
  const levels = {};
  for (const r of state.readings) if (r.trusted && r.at > state.clearedAt) levels[r.place] = r.level;
  return levels;
}

module.exports = {
  createState, handleSms, sendAlert, allClear, speedInfo, computeEtas,
  resolveMadad, addObserver, latestLevels, placeById,
};
