// Simulation clock. speed 1 = real time; speed 60 = one real second is one minute (stage demo).
function createClock() {
  let speed = 1;
  let realBase = Date.now();
  let simBase = realBase;
  const now = () => Math.round(simBase + (Date.now() - realBase) * speed);
  return {
    now,
    get speed() { return speed; },
    setSpeed(f) {
      simBase = now();
      realBase = Date.now();
      speed = Number(f) > 0 ? Number(f) : 1;
    },
  };
}

module.exports = { createClock };
