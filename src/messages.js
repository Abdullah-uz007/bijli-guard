// All SMS text lives here. Roman Urdu, GSM-7 safe, one SMS (<= 160 chars) each.
const { fmtRs } = require('./tariff');

const EXAMPLES = { START: 'START 4378 12', METER: 'METER 4521', BILL: 'BILL 186' };

const msg = {
  joined: (area) =>
    `Bijli Guard: Aap register ho gaye (${area}). Pichle bill ki Present Reading aur reading ki tareekh bhejein, misaal: START 4378 12`,
  needStart: () => `Bijli Guard: Pehle pichle bill ki Present Reading aur tareekh bhejein, misaal: START 4378 12`,
  badNumber: (expect) => `Number samajh nahi aaya. Misaal: ${EXAMPLES[expect] || expect}`,
  startAck: (reading, dateStr) =>
    `Shukriya! Mahina shuru: reading ${reading} (${dateStr}). Har hafte meter dekh kar bhejein: METER 4521. 200 se pehle hum khabardar karenge.`,
  lowReading: (start) => `Yeh reading start (${start}) se kam hai. Meter dobara dekh kar bhejein: METER <reading>`,
  usageSafe: (i) =>
    `Bijli Guard: ${i.used} units ${i.days} din mein. Andaza: ${i.projected} units, bill ${fmtRs(i.estimate)}. Theek ja rahe hain: rozana ${i.budget} units tak.`,
  usageRisk: (i, penalty) =>
    `KHATRA! ${i.used} units ${i.days} din mein. Is raftar se ${i.projected} units${i.projected > 200 ? ' -> 200 paar' : ''}. Protected gaya to 6 mahine ${fmtRs(penalty)} zyada. Rozana ${i.budget} se kam.`,
  usageCrossed: (i) =>
    `Afsos: ${i.used} units, 200 paar ho gaye. Agle 6 mahine protected rate nahi milega. Andaza bill ${fmtRs(i.estimate)}. Kam use ab bhi bachat hai.`,
  billOk: (units, own, isProtected) =>
    own == null
      ? `Bill ${units} units darj. Protected: ${isProtected ? 'HAAN' : 'NAHI'}. Naya mahina shuru, METER bhejte rahen.`
      : `Bill ${units} units aap ki readings (${own}) se milta hai. Protected: ${isProtected ? 'HAAN' : 'NAHI'}. Naya mahina shuru.`,
  billOver: (units, own, excess, rs, ref) =>
    `SHAK: Bill ${units} units, aap ki readings ${own}. ${excess} units zyada (${fmtRs(rs)}). Complaint: PESCO 118, ref BG-${ref}. Record hamare paas hai.`,
  history: (months, isProtected, needed) =>
    `Hisaab: ${months.length ? months.join(', ') : 'abhi koi bill nahi'}. Protected: ${isProtected ? 'HAAN' : `NAHI (${needed} mahine aur 200 se kam)`}`,
  reminder: (used) =>
    `Bijli Guard: Hafta ho gaya. Meter dekh kar bhejein: METER <reading>.${used == null ? '' : ` Abhi tak ${used} units.`}`,
  stopped: () => `Bijli Guard band. Dobara shuru karne ke liye JOIN likhen.`,
  help: () => `Bijli Guard: START <reading> <tareekh> / METER <reading> / BILL <units> / HISAAB / STOP`,
};

// GSM-7 basic charset without the 2-byte escape characters.
const isGsmSafe = (s) => /^[A-Za-z0-9 \n.,:;!?'"()#%&*+\-/<=>@$_]*$/.test(s);

module.exports = { msg, isGsmSafe };
