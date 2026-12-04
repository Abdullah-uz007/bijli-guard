const test = require('node:test');
const assert = require('node:assert/strict');
const { msg, isGsmSafe } = require('../src/messages');

const info = { used: 1999, days: 30, projected: 99999, budget: 99.9, daysLeft: 30, estimate: 99999 };
const all = () => [
  msg.joined('UNIVERSITY TOWN EXT'), msg.needStart(), msg.badNumber('METER 4521'),
  msg.startAck(999999, '12 Nov'), msg.lowReading(999999),
  msg.usageSafe(info), msg.usageRisk(info, 99999), msg.usageCrossed(info),
  msg.billOk(999, 999, true), msg.billOk(999, null, false),
  msg.billOver(999, 999, 999, 99999, 999),
  msg.history(['Jan 210', 'Feb 199', 'Mar 188', 'Apr 177', 'May 166', 'Jun 155'], false, 6),
  msg.reminder(1999), msg.reminder(null), msg.stopped(), msg.help(),
];

test('every SMS is GSM-safe and fits one message', () => {
  for (const s of all()) {
    assert.ok(isGsmSafe(s), `not GSM-safe: ${s}`);
    assert.ok(s.length <= 160, `${s.length} chars: ${s}`);
  }
});

test('risk message names the danger, the penalty and the daily budget', () => {
  const s = msg.usageRisk({ used: 143, days: 23, projected: 238, budget: 4.7, daysLeft: 7 }, 11910);
  assert.match(s, /KHATRA/);
  assert.match(s, /Rs 11,910/);
  assert.match(s, /4\.7/);
  assert.match(s, /200 paar/);
});

test('over-billing message gives evidence and complaint route', () => {
  const s = msg.billOver(212, 188, 24, 790, 17);
  assert.match(s, /212/);
  assert.match(s, /188/);
  assert.match(s, /PESCO 118/);
  assert.match(s, /BG-17/);
});
