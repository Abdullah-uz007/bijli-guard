// Demo households so the dashboard is alive before the judges text in. Deterministic.
const DAY = 86400000;
const AREAS = ['HAYATABAD', 'GULBAHAR', 'UNIVERSITY TOWN', 'BOARD BAZAAR', 'TOPI', 'SWABI'];

function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seedDemo(state, tariff, now, count = 24) {
  const rand = rng(1318);
  const between = (a, b) => Math.round(a + rand() * (b - a));
  for (let i = 1; i <= count; i++) {
    const phone = `SIM-HOME-${String(i).padStart(2, '0')}`;
    const area = AREAS[i % AREAS.length];
    // 5 past months; ~1 in 5 homes had one month over 200 (lost protected status).
    const lostOne = rand() < 0.2;
    const history = [];
    for (let m = 5; m >= 1; m--) {
      const units = lostOne && m === 3 ? between(203, 218) : between(110, 196);
      history.push({ units, own: units, flagged: false, at: now - m * 30 * DAY });
    }
    // Over-billing concentrated in one area so the evidence pattern is visible.
    const overBilled = area === 'GULBAHAR' ? rand() < 0.8 : rand() < 0.12;
    if (overBilled) {
      const m = history[history.length - 1];
      const own = m.units;
      const billed = own + between(22, 48);
      const id = ++state.seq;
      const rs = Math.round((billed - own) * 13.01);
      Object.assign(m, { units: billed, own, flagged: true });
      state.flags.push({ id, phone, area, billed, own, excess: billed - own, rs, at: m.at });
    }
    // Current cycle: 8-26 days in; 60% safe, 25% at risk, 15% already crossed.
    const roll = rand();
    const crossed = roll >= 0.85;
    const days = crossed ? between(24, 29) : between(8, 26);
    const startReading = between(1200, 9800);
    const projected = roll < 0.6 ? between(95, 175) : !crossed ? between(184, 245) : between(232, 262);
    let used = Math.round((projected * days) / tariff.cycleDays);
    if (crossed) used = Math.max(used, between(201, 215));
    const startAt = now - days * DAY;
    state.households[phone] = {
      area, joinedAt: startAt - 150 * DAY, history,
      start: { reading: startReading, at: startAt },
      readings: [{ reading: startReading + used, at: now - between(0, 2) * 3600000 }],
    };
  }
}

module.exports = { seedDemo, AREAS };
