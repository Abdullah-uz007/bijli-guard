// All SMS text lives here. Roman Urdu / Pashto, GSM-7 safe, one SMS (<=160) unless noted.

function fmtEta(min) {
  const m = Math.max(0, Math.round(min));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h} ghante ${r} min` : `${h} ghante`;
}

const msg = {
  joined: (p) =>
    `Khabardar: Aap ${p} ke sailab alerts ke liye register ho gaye. Khatra hua to foran SMS aayega. Band karne ke liye STOP likhen.`,
  imamJoined: (p) =>
    `Khabardar: Imam sahib, ${p} ki masjid register ho gayi. Sailab ke waqt aap ko loudspeaker ka aelan SMS hoga. JazakAllah.`,
  unknownPlace: (river) =>
    `Khabardar: Jagah samajh nahi aayi. Aise likhen: JOIN MINGORA. Jagahen: ${river.places.map((p) => p.name.toUpperCase()).join(' ')}`,
  readingAck: (p, level) =>
    `Shukriya! ${p}: pani level ${level}/5 darj ho gaya. Control room ko ittila de di gayi. Har 15 min baad dobara bhejein.`,
  readingUnverified: () =>
    `Shukriya. Report darj hai, lekin aap registered nigraan nahi hain. Control room tasdeeq karega.`,
  safeAck: () => `Shukriya, aap mehfooz darj ho gaye. Darya se door rahen. Allah hifazat kare.`,
  madadAck: (id) =>
    `Madad ki darkhwast #${id} darj. Rescue team ko ittila de di gayi. Afraad aur jagah likhen: MADAD 5 school ke paas. Unchi jagah par rahen.`,
  stopped: () => `Khabardar: Aap ke alerts band kar diye gaye. Dobara shuru karne ke liye JOIN aur jagah ka naam likhen.`,
  help: () =>
    `Khabardar: JOIN <jagah> = alerts. SAFE = mehfooz. MADAD <afraad> = rescue. STOP = band. Nigraan: PANI 1-5`,
  alert: (p, eta) =>
    eta <= 0
      ? `KHABARDAR! Darya Swat ka sailab ABHI ${p} pohanch raha hai. Foran unchi jagah jayen. Mehfooz: SAFE likhen. Madad: MADAD`
      : `KHABARDAR! Darya Swat mein sailab. Takreeban ${fmtEta(eta)} mein ${p} pohanch sakta hai. Foran unchi jagah jayen. Mehfooz: SAFE. Madad: MADAD`,
  // Up to 2 SMS parts (<=306 chars).
  imamAnnouncement: (p, eta) => {
    const ur = eta <= 0 ? 'pohanch raha hai' : `takreeban ${fmtEta(eta)} mein pohanchega`;
    const ps = eta <= 0 ? 'raghalay dey' : `${fmtEta(eta).replace('ghante', 'gantay')} ke rasi`;
    return `AELAN (${p}): Hazraat, darya Swat ka sailab ${ur}. Darya kinare se foran unchi jagah jayen, bachon aur buzurgon ko sath le jayen. PASHTO: Khalko, sailab ${ps}. Zhar lwar zai ta lar shai, mashuman aw speen ziri dar sara bozai.`;
  },
  allClear: (p) => `Khabardar: ${p} mein sailab ka khatra tal gaya hai. Phir bhi darya se door rahen. Ehtiyat ka shukriya.`,
};

// GSM-7 basic charset without the 2-byte escape characters.
const isGsmSafe = (s) => /^[A-Za-z0-9 \n.,:;!?'"()#%&*+\-/<=>@$_]*$/.test(s);

module.exports = { msg, isGsmSafe, fmtEta };
