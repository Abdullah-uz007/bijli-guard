const test = require('node:test');
const assert = require('node:assert/strict');
const river = require('../data/river.json');
const { msg, isGsmSafe, fmtEta } = require('../src/messages');

const LONG = 'Khwazakhela';
const singles = () => [
  msg.joined(LONG), msg.imamJoined(LONG), msg.unknownPlace(river), msg.readingAck(LONG, 5),
  msg.readingUnverified(), msg.safeAck(), msg.madadAck(999), msg.stopped(), msg.help(),
  msg.alert(LONG, 0), msg.alert(LONG, 35), msg.alert(LONG, 999), msg.allClear(LONG),
];

test('every single-part SMS is GSM-safe ASCII and <= 160 chars', () => {
  for (const s of singles()) {
    assert.ok(isGsmSafe(s), `not GSM-safe: ${s}`);
    assert.ok(s.length <= 160, `${s.length} chars: ${s}`);
  }
});

test('alert says ABHI when the flood is already arriving, minutes otherwise', () => {
  assert.match(msg.alert('Mingora', 0), /ABHI/);
  assert.match(msg.alert('Mingora', 35), /35 min/);
  assert.match(msg.alert('Mingora', 35), /SAFE/);
  assert.match(msg.alert('Mingora', 35), /MADAD/);
});

test('imam announcement fits 2 SMS and has Urdu + Pashto', () => {
  for (const eta of [0, 35, 999]) {
    const s = msg.imamAnnouncement(LONG, eta);
    assert.ok(isGsmSafe(s));
    assert.ok(s.length <= 306, `${s.length} chars`);
    assert.match(s, /PASHTO/);
  }
});

test('fmtEta formats minutes and hours', () => {
  assert.equal(fmtEta(35), '35 min');
  assert.equal(fmtEta(130), '2 ghante 10 min');
  assert.equal(fmtEta(120), '2 ghante');
});
