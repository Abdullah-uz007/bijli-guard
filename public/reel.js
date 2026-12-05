// Demo reel for the video edit (dev tool, open /?reel): plays the demo section with exact scene timings so the
// narration from take 1 can be laid over it. Shows a black "clapper" frame right before scene 1 for syncing.
(() => {
  if (!new URLSearchParams(location.search).has('reel')) return;
  const REC = 'http://localhost:3005';
  const RECORD = !new URLSearchParams(location.search).has('norec');
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const $$ = (s) => document.querySelector(s);

  // Each scene's length = the matching narration clip from take 1 (+0.4 s padding).
  const SCENES = [
    { ms: 11500, real: true, lines: [[0, 'I’m texting JOIN TOPI to Bijli Guard from an ordinary phone…'], [5600, '…and the reply arrives as a normal SMS. My number appears on the board, masked.']] },
    { ms: 8500, go: '#try', at: [[200, 'START 4378 12'], [4300, 'METER 4478']], lines: [[0, 'Now my last bill’s reading: START 4378 12.'], [4300, 'And today’s meter reading: METER 4478.']] },
    { ms: 5900, go: '.chart', lines: [[0, 'A hundred units in twenty-three days. Safe, with a daily budget. My home is the black square on the chart.']] },
    { ms: 5500, go: '#try', at: [[150, 'METER 4521']], lines: [[0, 'A few days and a lot of AC later: METER 4521.']] },
    { ms: 12200, later: [[5200, '.chart']], lines: [[0, 'KHATRA. It tells me the six-month cost, and how many units a day keep me protected. My home is right at the cliff.']] },
    { ms: 6000, go: '#try', at: [[150, 'BILL 230']], lines: [[0, 'Then the bill arrives saying 230 units: BILL 230.']] },
    { ms: 10200, go: '.board-grid', lines: [[0, 'My own readings say 187. Bijli Guard flags it: forty-three units extra, with a complaint reference.']] },
    { ms: 10100, lines: [[0, 'Over-billing is counted by area. One complaint is a dispute; dozens of dated readings from the same area is evidence.']] },
  ];

  document.documentElement.classList.add('presenting');
  const cap = Object.assign(document.createElement('div'), { className: 'caption' });
  const tag = Object.assign(document.createElement('div'), { className: 'present-tag mono' });
  const clap = Object.assign(document.createElement('div'), { className: 'reel-clap' });
  const real = Object.assign(document.createElement('div'), { className: 'reel-real' });
  real.innerHTML = `
    <figure><video id="vPhone" src="_media/phone.mp4" muted playsinline preload="auto"></video><figcaption class="mono">An ordinary phone</figcaption></figure>
    <figure class="wide"><div class="clip"><video id="vLaptop" src="_media/laptop.mp4" muted playsinline preload="auto"></video></div><figcaption class="mono">The Bijli Guard board, same moment</figcaption></figure>`;
  document.body.append(real, cap, tag, clap);

  const goTo = (go) => {
    const el = $$(go);
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - 74, behavior: 'smooth' });
  };
  const say = (text) => { cap.textContent = text; cap.classList.add('in'); };
  const sim = (text) => { simPhone = 'SIM-JUDGE'; simSend(text); };

  async function play() {
    for (const s of SCENES) {
      const t0 = performance.now();
      real.classList.toggle('on', !!s.real);
      tag.textContent = s.real ? 'Real SMS · ordinary phone → Bijli Guard' : '';
      tag.classList.toggle('on', !!s.real);
      if (s.real) {
        const p = document.getElementById('vPhone');
        const l = document.getElementById('vLaptop');
        p.currentTime = 4; l.currentTime = 0;
        p.play(); l.play();
      }
      if (s.go) goTo(s.go);
      for (const [ms, text] of s.lines) setTimeout(() => say(text), ms);
      for (const [ms, sms] of s.at || []) setTimeout(() => sim(sms), ms);
      for (const [ms, go] of s.later || []) setTimeout(() => goTo(go), ms);
      await wait(s.ms - (performance.now() - t0));
    }
    await wait(1500);
    if (RECORD) await fetch(`${REC}/stop`).catch(() => {});
    document.title = 'REEL DONE';
  }

  async function start() {
    await api('/api/reset');
    await api('/api/demo/seed');
    sim('JOIN TOPI'); // registered before the reel starts, off camera
    goTo('#try');
    await wait(2500);
    if (RECORD) await fetch(`${REC}/start`).catch(() => {});
    await wait(2500);
    clap.classList.add('on'); // black frame marks t = 0 for the edit
    await wait(600);
    clap.classList.remove('on');
    play();
  }
  setTimeout(start, 2500);
})();
