// Present mode (open /?present): plays the pitch by itself with the script as subtitles, waits for real SMS
// during the demo, and starts/stops the screen recorder (scripts/record.js on :3005). Reads app.js globals.
(() => {
  if (!new URLSearchParams(location.search).has('present')) return;
  const REC = 'http://localhost:3005';
  const RECORD = !new URLSearchParams(location.search).has('norec'); // /?present&norec = rehearse without recording
  const byId = (id) => document.getElementById(id);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  // ---- the script: one subtitle per line; go = where to scroll; act = what to do; sms = wait for a real reply ----
  const STEPS = [
    { go: 'top', say: "Assalam-o-alaikum. I'm Abdullah from UET Peshawar, and this is Bijli Guard, built for SOFTCOM ’27, Theme 1: Jugaad 2.0." },
    { say: 'There is one number that can cost a poor family in Pakistan almost twelve thousand rupees: two hundred.' },
    { say: 'Bijli Guard warns them before they cross it, with nothing more than a plain SMS.' },

    { go: '#problem', say: 'Homes that use two hundred units or less every month are “protected”, and pay the lowest rates: about ten to thirteen rupees a unit.' },
    { say: 'But go over two hundred even once, and the home loses that status for the next six months.' },
    { say: 'A family that normally uses 150 units pays about seventeen hundred rupees a month…' },
    { say: '…but after one bad month, a wedding, a heatwave, a wrong meter reading, the same 150 units cost thirty-seven hundred.' },
    { say: 'That is eleven thousand nine hundred rupees extra, before taxes.' },
    { go: '#calc', act: () => meter(190), say: 'Watch what one unit does. At 190 units, the bill is about twenty-two hundred rupees.' },
    { act: () => meter(201), say: 'At 201, it jumps to over five thousand, and the next six months are gone with it.' },
    { say: 'And families only find out when the bill arrives, when nothing can be changed.' },

    { go: '#how', say: 'We built this for one specific person: a family close to the line, with a keypad phone, no internet package and no smart meter.' },
    { say: 'So: no app. Only SMS. They register once with JOIN, and send their last bill’s reading with START.' },
    { say: 'Every week they read the meter on the wall and text METER. Bijli Guard works out their pace and projects the month.' },
    { say: 'Heading over two hundred? The reply says KHATRA: what crossing would cost, and a daily budget to stay safe.' },
    { say: 'When the bill arrives they text BILL. If it is higher than their own dated readings, they get SHAK, with a complaint reference.' },

    { go: '#calc', act: () => meter(160), say: 'A natural idea is to predict usage from the weather: June and July are hot, so bills go up. We deliberately didn’t.' },
    { say: 'A forecast predicts the average home, not this home. If it is a hot week, the family’s own reading already shows it.' },
    { say: 'What pushes a home over two hundred is often not the weather: a wedding, guests for Eid, a heater when the gas runs low, a wrong meter reading.' },
    { say: 'A forecast also needs internet, and our users don’t have it. And a guess gives false comfort while this home is already at 187.' },
    { say: 'So we don’t guess. We measure.' },

    { go: '#board', say: 'Now the real thing. This is the live board an NGO, a union council or a PESCO office would use.' },
    { go: '.chart', say: 'Each mark is a home, placed by the units it is heading for this month. The hatched area past two hundred is the cliff.' },
    { sms: 'JOIN', go: '.board-grid', say: 'First, a real SMS. I’m texting JOIN to Bijli Guard from an ordinary phone…' },
    { say: '…and the reply arrives as a normal SMS. The new home appears in the households list, its number masked.' },
    { go: '#try', act: () => sim('JOIN TOPI'), say: 'To keep the demo quick, the rest runs on this on-screen phone, through exactly the same pipeline as a real SMS.' },
    { act: () => sim('START 4378 12'), say: 'It sends last bill’s reading: START 4378 12.' },
    { act: () => sim('METER 4478'), say: 'Then today’s meter reading: METER 4478. A hundred units in twenty-three days. Safe, with a daily budget.' },
    { act: () => sim('METER 4521'), say: 'A few days and a lot of AC later: METER 4521. KHATRA: the six-month cost, and a daily limit to stay protected.' },
    { go: '.chart', say: 'On the board, this home is the black square, now right at the edge of the cliff.' },
    { go: '#try', act: () => sim('BILL 230'), say: 'Then the bill arrives saying 230 units: BILL 230.' },
    { go: '.board-grid', say: 'Its own readings say 187. Bijli Guard flags it: forty-three units extra, with a complaint reference.' },
    { say: 'Over-billing is counted by area. One complaint is a dispute; dozens of dated readings from the same area is evidence.' },

    { slide: true, say: 'Here’s the jugaad. No cloud, no server bill. The SMS server is a spare Android phone, plugged into a laptop with a USB cable.' },
    { slide: true, say: 'Our server uses zero external libraries, and there is no smart meter: the family reads the meter they already have.' },
    { slide: true, say: 'The government may move the limit to 250 units. If it does, we change one number in one file.' },
    { slide: true, say: 'Twenty-two automated tests check the maths and that every SMS fits in 160 characters. A loop guard stops the gateway texting itself.' },

    { go: '.foot', say: 'Why it matters: the protected tariff exists for exactly the families least able to keep track of it.' },
    { say: 'For one family, one warning saves more than eleven thousand rupees: roughly a month’s income for a daily-wage household.' },
    { say: 'It’s free for families. An NGO can start tomorrow with one spare phone, and PESCO could reach every protected home with a short code.' },
    { say: 'What it doesn’t do yet: bills are energy charge only, readings are self-reported, and families who can’t read will need a voice call.' },
    { say: 'The theme asked: does your solution still work when conditions get tough?' },
    { say: 'For these families, conditions are always tough. Bijli Guard was built for exactly that. Thank you.' },
  ];

  // ---- overlay elements ----
  document.documentElement.classList.add('presenting');
  const cap = Object.assign(document.createElement('div'), { className: 'caption' });
  const tag = Object.assign(document.createElement('div'), { className: 'present-tag mono' });
  const slide = Object.assign(document.createElement('div'), { className: 'present-slide' });
  slide.innerHTML = `
    <p class="label mono">The whole system</p>
    <h2>One spare phone. One laptop.</h2>
    <div class="arch mono">
      <div><b>Any phone</b><span>keypad is fine</span></div><i>SMS →</i>
      <div><b>Spare Android</b><span>open-source SMS gateway</span></div><i>USB →</i>
      <div><b>Laptop</b><span>Node.js, zero libraries</span></div><i>live →</i>
      <div class="inv"><b>Live board</b><span>NGO · union council · PESCO</span></div>
    </div>
    <div class="facts mono"><span>Internet: not needed</span><span>Cloud bill: Rs 0</span><span>Smart meter: none</span><span>Rule change: one number</span></div>`;
  const ready = Object.assign(document.createElement('div'), { className: 'present-ready' });
  ready.innerHTML = `
    <p class="mark">BIJLI GUARD · PRESENT MODE</p>
    <p class="mono">Enter: reset the board, start recording, play · Space: pause / resume · → next line · ← previous · Esc: stop</p>
    <p class="mono" id="recState">Recorder: checking…</p>`;
  document.body.append(slide, cap, tag, ready);

  fetch(`${REC}/status`).then((r) => r.json())
    .then((s) => { byId('recState').textContent = `Recorder: ready (mic: ${s.mic})`; })
    .catch(() => { byId('recState').textContent = 'Recorder: NOT running (run: node scripts/record.js). It will play without recording.'; });

  // ---- actions ----
  function scrollToTarget(go) {
    if (go === 'top') return window.scrollTo({ top: 0, behavior: 'smooth' });
    const el = document.querySelector(go);
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - 74, behavior: 'smooth' });
  }
  // Send from the on-screen keypad phone (app.js globals), as the judge's phone.
  function sim(text) {
    simPhone = 'SIM-JUDGE';
    simSend(text);
  }
  async function meter(to) {
    const range = byId('calcRange');
    const from = Number(range.value);
    const steps = Math.max(1, Math.abs(to - from));
    for (let i = 1; i <= steps; i++) {
      range.value = Math.round(from + ((to - from) * i) / steps);
      range.dispatchEvent(new Event('input'));
      await wait(to > 195 ? 70 : 22);
    }
  }
  // Wait until a real phone sends exactly the expected text AND Bijli Guard's reply to it has gone out.
  // Any other text ("Hey", a typo) is ignored, so the tour never moves on with the wrong story.
  // The expected text only has to START the SMS ("JOIN", "Join topi"), so a short message still counts.
  const norm = (t) => String(t).toUpperCase().replace(/\s+/g, ' ').trim();
  function replied(expected, afterId) {
    if (!S) return false;
    const asked = S.log.filter((l) => l.id > afterId && l.dir === 'in' && !l.phone.startsWith('SIM-') && norm(l.text).startsWith(norm(expected)));
    return asked.some((q) => S.log.some((a) => a.id > q.id && a.dir === 'out' && a.phone === q.phone && a.status && a.status !== 'queued'));
  }

  // ---- player ----
  let i = 0;
  let paused = false;
  let token = 0;
  const readMs = (text) => Math.max(2800, (text.split(/\s+/).length / 2.3) * 1000 + 700);

  async function show(n) {
    const my = ++token;
    i = Math.max(0, Math.min(n, STEPS.length - 1));
    const step = STEPS[i];
    slide.classList.toggle('on', !!step.slide);
    if (step.go) scrollToTarget(step.go);
    cap.classList.remove('in');
    await wait(180);
    if (my !== token) return;
    cap.textContent = step.say;
    cap.classList.add('in');
    if (step.act) step.act();
    tag.textContent = step.sms ? `Real SMS from a second phone · send: ${step.sms}` : '';
    tag.classList.toggle('on', !!step.sms);
    if (step.sms) {
      const afterId = lastLogId();
      while (my === token && !replied(step.sms, afterId)) await wait(400);
      if (my !== token) return;
      tag.textContent = 'REAL SMS · reply delivered';
      await wait(2600);
    } else {
      let left = readMs(step.say);
      while (left > 0) { await wait(100); if (my !== token) return; if (!paused) left -= 100; }
    }
    if (my !== token) return;
    if (i < STEPS.length - 1) show(i + 1);
    else finish();
  }

  async function finish() {
    await wait(2500);
    cap.classList.remove('in');
    tag.classList.remove('on');
    if (RECORD) await fetch(`${REC}/stop`).catch(() => {});
  }

  async function begin() {
    ready.remove();
    await api('/api/reset');
    await api('/api/demo/seed');
    window.scrollTo({ top: 0 });
    const r = byId('calcRange');
    r.value = 150;
    r.dispatchEvent(new Event('input'));
    if (RECORD) await fetch(`${REC}/start`).catch(() => {});
    await wait(1800);
    show(0);
  }

  addEventListener('keydown', (e) => {
    if (ready.isConnected) { if (e.key === 'Enter') begin(); return; }
    if (e.key === ' ') { e.preventDefault(); paused = !paused; cap.classList.toggle('paused', paused); }
    if (e.key === 'ArrowRight') show(i + 1);
    if (e.key === 'ArrowLeft') show(i - 1);
    if (e.key === 'Escape') { token++; finish(); }
  });
})();
