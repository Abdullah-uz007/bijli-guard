const test = require('node:test');
const assert = require('node:assert/strict');
const river = require('../data/river.json');
const E = require('../src/engine');

const T0 = Date.UTC(2026, 11, 5, 6, 0);
const MIN = 60000;
const KHWAZA = 'SIM-NIGRAAN-KHWAZAKHELA';
const CHARBAGH = 'SIM-NIGRAAN-CHARBAGH';
const sms = (state, from, text, at = T0) => E.handleSms(state, river, { from, text, at });

function setup() {
  const s = E.createState(river);
  sms(s, '+923000000001', 'join mingora');
  sms(s, '+923000000002', 'imam mingora');
  sms(s, '+923000000003', 'join chakdara');
  sms(s, '+923000000004', 'join kalam');
  return s;
}

test('JOIN registers and replies; unknown place gets the list; STOP removes', () => {
  const s = E.createState(river);
  const out = sms(s, '03001234567', 'join mingora');
  assert.equal(s.subscribers['+923001234567'].place, 'mingora');
  assert.equal(out.length, 1);
  assert.match(out[0].text, /Mingora/);
  assert.match(sms(s, '03001234567', 'join nowhere')[0].text, /JOIN MINGORA/);
  sms(s, '03001234567', 'stop');
  assert.equal(s.subscribers['+923001234567'], undefined);
});

test('untrusted reading is logged but never alerts', () => {
  const s = setup();
  const out = sms(s, '+923009999999', 'pani 5 kalam');
  assert.equal(s.readings.at(-1).trusted, false);
  assert.equal(s.readings.at(-1).place, 'kalam');
  assert.equal(s.event.status, 'none');
  assert.equal(out.length, 1);
  assert.match(out[0].text, /tasdeeq/);
});

test('observer level 3 opens watch, level 4 waits for approval', () => {
  const s = setup();
  sms(s, KHWAZA, 'pani 3');
  assert.equal(s.event.status, 'watch');
  const out = sms(s, KHWAZA, 'pani 4', T0 + MIN);
  assert.equal(s.event.status, 'pending');
  assert.equal(out.filter((o) => o.kind !== 'reply').length, 0);
});

test('approved alert goes downstream, nearest first, imam before residents, once per place', () => {
  const s = setup();
  sms(s, KHWAZA, 'pani 4');
  const out = E.sendAlert(s, river, T0);
  assert.deepEqual(out.map((o) => [o.to, o.kind]), [
    ['+923000000002', 'imam'],
    ['+923000000001', 'alert'],
    ['+923000000003', 'alert'],
  ]);
  assert.match(out[1].text, /1 ghante 30 min/); // 30 km at default 20 km/h
  assert.equal(s.event.status, 'alert');
  assert.equal(E.sendAlert(s, river, T0 + MIN).length, 0);
});

test('level 5 from an observer alerts automatically', () => {
  const s = setup();
  const out = sms(s, KHWAZA, 'pani 5');
  assert.equal(s.event.status, 'alert');
  assert.equal(out.filter((o) => o.kind === 'alert').length, 2);
});

test('two observers at >= 4 measure wave speed and auto-alert with corrected ETA', () => {
  const s = setup();
  sms(s, KHWAZA, 'pani 4', T0);
  assert.deepEqual(E.speedInfo(s, river), { kmh: 20, measured: false });
  const out = sms(s, CHARBAGH, 'pani 4', T0 + 30 * MIN);
  assert.equal(s.event.status, 'alert');
  assert.deepEqual(E.speedInfo(s, river), { kmh: 30, measured: true });
  const etas = E.computeEtas(s, river, T0 + 30 * MIN);
  assert.equal(etas.charbagh, 0);
  assert.equal(etas.khwazakhela, 0);
  assert.equal(etas.mingora, 30);
  assert.equal(etas.kalam, undefined);
  assert.match(out.find((o) => o.to === '+923000000001').text, /30 min/);
});

test('late JOIN during an active alert gets warned immediately', () => {
  const s = setup();
  sms(s, KHWAZA, 'pani 5', T0);
  const out = sms(s, '+923000000009', 'join barikot', T0 + 10 * MIN);
  assert.deepEqual(out.map((o) => o.kind), ['reply', 'alert']);
});

test('SAFE and MADAD update status; MADAD is numbered and resolvable', () => {
  const s = setup();
  sms(s, '+923000000001', 'safe');
  assert.equal(s.subscribers['+923000000001'].status, 'safe');
  const out = sms(s, '+923000000003', 'madad 6 pul ke paas');
  assert.equal(s.subscribers['+923000000003'].status, 'help');
  const req = s.madad[0];
  assert.deepEqual([req.id, req.place, req.people, req.note], [1, 'chakdara', 6, 'pul ke paas']);
  assert.match(out[0].text, /#1/);
  assert.equal(E.resolveMadad(s, 1), true);
  assert.equal(s.madad[0].resolved, true);
});

test('all clear notifies alerted places and resets the event', () => {
  const s = setup();
  sms(s, KHWAZA, 'pani 5', T0);
  const out = E.allClear(s, river, T0 + 60 * MIN);
  assert.deepEqual(out.map((o) => o.to).sort(), ['+923000000001', '+923000000002', '+923000000003']);
  assert.ok(out.every((o) => o.kind === 'clear'));
  assert.equal(s.event.status, 'none');
  assert.deepEqual(E.latestLevels(s), {});
});

test('latestLevels shows the newest trusted reading per place', () => {
  const s = setup();
  sms(s, KHWAZA, 'pani 3', T0);
  sms(s, KHWAZA, 'pani 4', T0 + MIN);
  sms(s, '+923009999999', 'pani 5 kalam', T0 + MIN);
  assert.deepEqual(E.latestLevels(s), { khwazakhela: 4 });
});
