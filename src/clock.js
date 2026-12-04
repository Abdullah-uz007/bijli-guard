// Simulation clock. speed 1 = real time; advance() jumps ahead (e.g. "+1 day" on stage).
function createClock() {
  let speed = 1;
  let realBase = Date.now();
  let simBase = realBase;
  const now = () => Math.round(simBase + (Date.now() - realBase) * speed);
  const rebase = () => { simBase = now(); realBase = Date.now(); };
  return {
    now,
    get speed() { return speed; },
    setSpeed(f) { rebase(); speed = Number(f) > 0 ? Number(f) : 1; },
    advance(ms) { rebase(); simBase += ms; },
    reset() { speed = 1; realBase = Date.now(); simBase = realBase; },
  };
}

module.exports = { createClock };
