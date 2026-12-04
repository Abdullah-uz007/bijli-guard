const test = require('node:test');
const assert = require('node:assert/strict');
const tariff = require('../data/tariff.json');
const { billFor, penaltyCost, fmtRs } = require('../src/tariff');

test('protected bill uses protected slabs', () => {
  assert.equal(billFor(tariff, 200, true), 2355);
  assert.equal(billFor(tariff, 150, true), 1704.5);
  assert.equal(billFor(tariff, 0, true), 0);
});

test('above the limit is always charged non-protected, slab by slab', () => {
  assert.equal(billFor(tariff, 201, true), 5168.1);
  assert.equal(billFor(tariff, 150, false), 3689.5);
  assert.equal(billFor(tariff, 750, false), 2244 + 2891 + 3310 + 3799 + 4020 + 4162 + 4276 + 50 * 47.69);
});

test('penalty = 6 months of the protected/unprotected difference', () => {
  assert.equal(penaltyCost(tariff, 150), 11910);
});

test('fmtRs formats rupees', () => {
  assert.equal(fmtRs(11910), 'Rs 11,910');
  assert.equal(fmtRs(2354.6), 'Rs 2,355');
});
