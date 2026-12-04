const test = require('node:test');
const assert = require('node:assert/strict');
const river = require('../data/river.json');
const { normalizePhone, matchPlace, parseSms } = require('../src/parser');

test('normalizePhone handles Pakistani formats and simulator ids', () => {
  assert.equal(normalizePhone('0300-1234567'), '+923001234567');
  assert.equal(normalizePhone('923001234567'), '+923001234567');
  assert.equal(normalizePhone('+92 300 1234567'), '+923001234567');
  assert.equal(normalizePhone('3001234567'), '+923001234567');
  assert.equal(normalizePhone('SIM-A'), 'SIM-A');
  assert.equal(normalizePhone('sim-resident-1'), 'SIM-RESIDENT-1');
});

test('matchPlace finds names, aliases and small typos', () => {
  assert.equal(matchPlace(river, 'mingora').id, 'mingora');
  assert.equal(matchPlace(river, 'Fizagat').id, 'mingora');
  assert.equal(matchPlace(river, 'mingra').id, 'mingora');
  assert.equal(matchPlace(river, 'char bagh').id, 'charbagh');
  assert.equal(matchPlace(river, 'KHWAZAKHELA').id, 'khwazakhela');
  assert.equal(matchPlace(river, 'xyz'), null);
  assert.equal(matchPlace(river, ''), null);
});

test('parseSms understands JOIN / IMAM', () => {
  assert.deepEqual(parseSms('join mingora', river), { cmd: 'JOIN', place: 'mingora' });
  assert.deepEqual(parseSms('SHAMIL swat', river), { cmd: 'JOIN', place: 'mingora' });
  assert.deepEqual(parseSms('join', river), { cmd: 'JOIN', place: null });
  assert.deepEqual(parseSms('imam bahrain', river), { cmd: 'IMAM', place: 'bahrain' });
});

test('parseSms understands river readings', () => {
  assert.deepEqual(parseSms('pani 4', river), { cmd: 'PANI', level: 4, place: null });
  assert.deepEqual(parseSms('OBA 5 kalam', river), { cmd: 'PANI', level: 5, place: 'kalam' });
  assert.deepEqual(parseSms('PANI4', river), { cmd: 'PANI', level: 4, place: null });
  assert.deepEqual(parseSms('pani 9', river), { cmd: 'HELP' });
  assert.deepEqual(parseSms('pani', river), { cmd: 'HELP' });
});

test('parseSms understands SAFE / MADAD / STOP / unknown', () => {
  assert.deepEqual(parseSms('safe', river), { cmd: 'SAFE' });
  assert.deepEqual(parseSms('Mehfooz', river), { cmd: 'SAFE' });
  assert.deepEqual(parseSms('madad 5 school ke paas', river),
    { cmd: 'MADAD', people: 5, note: 'school ke paas', place: null });
  assert.deepEqual(parseSms('MADAD mingora bazar', river),
    { cmd: 'MADAD', people: null, note: 'mingora bazar', place: 'mingora' });
  assert.deepEqual(parseSms('help', river), { cmd: 'MADAD', people: null, note: '', place: null });
  assert.deepEqual(parseSms('stop', river), { cmd: 'STOP' });
  assert.deepEqual(parseSms('hello there', river), { cmd: 'HELP' });
  assert.deepEqual(parseSms('   ', river), { cmd: 'HELP' });
});
