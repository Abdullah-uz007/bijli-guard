const test = require('node:test');
const assert = require('node:assert/strict');
const tariff = require('../data/tariff.json');
const E = require('../src/engine');

const NOW = new Date(2026, 11, 5, 10, 0).getTime(); // 5 Dec 2026 10:00 local
const DAY = 86400000;
const HOME = '+923001234567';
const sms = (s, text, at = NOW, from = HOME) => E.handleSms(s, tariff, { from, text, at });

function started() {
  const s = E.createState();
  sms(s, 'join hayatabad');
  sms(s, 'start 4378 12'); // cycle began 12 Nov -> 23 days by 5 Dec
  return s;
}

test('JOIN registers with area and asks for START', () => {
  const s = E.createState();
  const out = sms(s, 'join hayatabad');
  assert.equal(s.households[HOME].area, 'HAYATABAD');
  assert.match(out[0].text, /START 4378 12/);
});

test('METER before START asks for START; START auto-registers', () => {
  const s = E.createState();
  assert.match(sms(s, 'meter 4500')[0].text, /START/);
  sms(s, 'start 4378 12');
  assert.equal(s.households[HOME].area, 'PESHAWAR');
  assert.equal(s.households[HOME].start.at, new Date(2026, 10, 12).getTime());
});

test('safe usage: projection, estimate and daily budget', () => {
  const s = started();
  const out = sms(s, 'meter 4478');
  const i = E.cycleInfo(tariff, s.households[HOME]);
  assert.deepEqual([i.used, i.days, i.projected, i.status, i.budget, i.daysLeft], [100, 23, 130, 'safe', 14.3, 7]);
  assert.match(out[0].text, /130/);
});

test('risk usage warns with KHATRA and the 6-month penalty', () => {
  const s = started();
  const out = sms(s, 'meter 4521');
  assert.equal(E.cycleInfo(tariff, s.households[HOME]).status, 'risk');
  assert.match(out[0].text, /KHATRA/);
  assert.match(out[0].text, /Rs /);
});

test('crossing 200 is reported as crossed', () => {
  const s = started();
  sms(s, 'meter 4600');
  assert.equal(E.cycleInfo(tariff, s.households[HOME]).status, 'crossed');
});

test('reading below the start reading is rejected', () => {
  const s = started();
  assert.match(sms(s, 'meter 4000')[0].text, /kam hai/);
  assert.equal(s.households[HOME].readings.length, 0);
});

test('matching bill closes the month and starts the next cycle', () => {
  const s = started();
  sms(s, 'meter 4478');
  const out = sms(s, 'bill 132', NOW + 7 * DAY);
  const h = s.households[HOME];
  assert.equal(s.flags.length, 0);
  assert.deepEqual(h.history.map((m) => m.units), [132]);
  assert.equal(h.start.reading, 4510);
  assert.equal(h.readings.length, 0);
  assert.match(out[0].text, /milta hai/);
});

test('over-billing is flagged with evidence', () => {
  const s = started();
  sms(s, 'meter 4478');
  const out = sms(s, 'bill 190', NOW + 7 * DAY);
  assert.equal(s.flags.length, 1);
  assert.deepEqual([s.flags[0].billed, s.flags[0].own, s.flags[0].excess, s.flags[0].area], [190, 130, 60, 'HAYATABAD']);
  assert.match(out[0].text, /BG-1/);
});

test('protected status needs every one of the last 6 months <= 200', () => {
  const s = started();
  const h = s.households[HOME];
  h.history = [150, 160, 210, 170, 180, 190].map((units) => ({ units, at: NOW }));
  assert.deepEqual(E.protectedInfo(tariff, h), { isProtected: false, monthsNeeded: 3 });
  h.history.push({ units: 150, at: NOW }, { units: 150, at: NOW }, { units: 150, at: NOW });
  assert.deepEqual(E.protectedInfo(tariff, h), { isProtected: true, monthsNeeded: 0 });
  assert.match(sms(s, 'hisaab')[0].text, /Protected: HAAN/);
});

test('weekly reminder goes to every household with a cycle', () => {
  const s = started();
  sms(s, 'join gulbahar', NOW, '+923009999999');
  const out = E.remindAll(s, tariff, NOW);
  assert.deepEqual(out.map((o) => o.to), [HOME]);
});

test('STOP removes the household', () => {
  const s = started();
  sms(s, 'stop');
  assert.equal(s.households[HOME], undefined);
});
