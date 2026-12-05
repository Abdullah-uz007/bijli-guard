const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizePhone, parseSms } = require('../src/parser');

test('normalizePhone handles Pakistani formats and simulator ids', () => {
  assert.equal(normalizePhone('0300-1234567'), '+923001234567');
  assert.equal(normalizePhone('923001234567'), '+923001234567');
  assert.equal(normalizePhone('+92 300 1234567'), '+923001234567');
  assert.equal(normalizePhone('3001234567'), '+923001234567');
  assert.equal(normalizePhone('sim-home-01'), 'SIM-HOME-01');
});

test('JOIN with and without area', () => {
  assert.deepEqual(parseSms('join hayatabad'), { cmd: 'JOIN', area: 'HAYATABAD' });
  assert.deepEqual(parseSms('JOIN university town'), { cmd: 'JOIN', area: 'UNIVERSITY TOWN' });
  assert.deepEqual(parseSms('join'), { cmd: 'JOIN', area: null });
});

test('START reading and day', () => {
  assert.deepEqual(parseSms('start 4378 12'), { cmd: 'START', reading: 4378, day: 12 });
  assert.deepEqual(parseSms('START 4378'), { cmd: 'START', reading: 4378, day: null });
  assert.deepEqual(parseSms('start 4378 45'), { cmd: 'START', reading: 4378, day: null });
  assert.deepEqual(parseSms('start'), { cmd: 'BAD', expect: 'START' });
});

test('METER, BILL, HISAAB, STOP, help', () => {
  assert.deepEqual(parseSms('meter 4521'), { cmd: 'METER', reading: 4521 });
  assert.deepEqual(parseSms('M4521'), { cmd: 'METER', reading: 4521 });
  assert.deepEqual(parseSms('reading 04521'), { cmd: 'METER', reading: 4521 });
  assert.deepEqual(parseSms('meter abc'), { cmd: 'BAD', expect: 'METER' });
  assert.deepEqual(parseSms('bill 212'), { cmd: 'BILL', units: 212 });
  assert.deepEqual(parseSms('bill'), { cmd: 'BAD', expect: 'BILL' });
  assert.deepEqual(parseSms('hisab'), { cmd: 'HISAAB' });
  assert.deepEqual(parseSms('Stop'), { cmd: 'STOP' });
  assert.deepEqual(parseSms('salam'), { cmd: 'HELP' });
  assert.deepEqual(parseSms(''), { cmd: 'HELP' });
  assert.deepEqual(parseSms('::'), { cmd: 'HELP' }); // punctuation-only SMS seen from a real phone
  assert.deepEqual(parseSms(' , . - '), { cmd: 'HELP' });
});
