// Residential bill estimate from NEPRA slabs (energy charge only).

const round2 = (n) => Math.round(n * 100) / 100;

function billFor(tariff, units, isProtected) {
  const useProtected = isProtected && units <= tariff.protectedLimit;
  const slabs = useProtected ? tariff.protected : tariff.unprotected;
  let total = 0;
  let prev = 0;
  for (const [upTo, rate] of slabs) {
    const top = upTo == null ? Infinity : upTo;
    if (units <= prev) break;
    total += (Math.min(units, top) - prev) * rate;
    prev = top;
  }
  return round2(total);
}

// Extra cost of losing protected status for penaltyMonths at a typical monthly usage.
function penaltyCost(tariff, typicalUnits) {
  const u = Math.min(typicalUnits, tariff.protectedLimit);
  return round2(tariff.penaltyMonths * (billFor(tariff, u, false) - billFor(tariff, u, true)));
}

const fmtRs = (n) => 'Rs ' + Math.round(n).toLocaleString('en-US');

module.exports = { billFor, penaltyCost, fmtRs };
