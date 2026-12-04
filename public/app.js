// Bijli Guard front end. Live state arrives over SSE from the local server; nothing loads from the internet.
const $ = (id) => document.getElementById(id);
const INK = '#0B0B0B';
const PAPER = '#F3F2EE';
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
let S = null;
let simPhone = 'SIM-JUDGE';
let tickerKey = null; // null so the "waiting" line renders even when there are no messages yet
let firstLoad = true; // messages that existed before the page opened get no toast or flash
let awaiting = null; // { phone, afterId, until } while the simulator phone shows "typing…"
const seenLog = new Set();
const seenSim = new Set();
const seenMarks = new Set();
const visible = { problem: false, board: false };

// ---------- helpers ----------
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const n = (x) => Math.round(x).toLocaleString('en-US');
const pad2 = (x) => String(x).padStart(2, '0');
const isDemo = (p) => /^SIM-HOME-/.test(p);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const simNow = () => (S ? S.clock.now + (Date.now() - S.clock.realAt) * S.clock.speed : Date.now());
const hhmm = (t) => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const lastLogId = () => (S && S.log.length ? S.log[S.log.length - 1].id : 0);
const buzz = (ms) => { if (navigator.vibrate) navigator.vibrate(ms); };

// Server already masks real numbers ("0300 ***4567"); simulator ids get a readable name.
function who(phone) {
  return phone.startsWith('SIM-') ? phone.slice(4).replace(/-/g, ' ') : phone;
}

// On a hosted deployment, actions that change shared data need the admin key (asked once, kept in this browser).
async function api(path, body) {
  const headers = { 'content-type': 'application/json' };
  const key = localStorage.getItem('bg_admin_key');
  if (key) headers['x-admin-key'] = key;
  const r = await fetch(path, { method: 'POST', headers, body: JSON.stringify(body || {}) });
  if (r.status === 401) {
    const k = prompt('This action needs the admin key for this deployment:');
    if (!k) return {};
    localStorage.setItem('bg_admin_key', k);
    return api(path, body);
  }
  return r.json();
}

function billFor(units, isProtected) {
  const t = S.tariff;
  const slabs = isProtected && units <= t.protectedLimit ? t.protected : t.unprotected;
  let total = 0;
  let prev = 0;
  for (const [upTo, rate] of slabs) {
    const top = upTo == null ? Infinity : upTo;
    if (units <= prev) break;
    total += (Math.min(units, top) - prev) * rate;
    prev = top;
  }
  return total;
}

// Numbers glide to their new value instead of jumping.
function countTo(el, to, fmt = String) {
  const from = Number(el.dataset.v || 0);
  el.dataset.v = to;
  cancelAnimationFrame(el._raf);
  if (from === to) { el.textContent = fmt(to); return; }
  const t0 = performance.now();
  const step = (t) => {
    const p = Math.min(1, (t - t0) / 950);
    el.textContent = fmt(Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3))));
    if (p < 1) el._raf = requestAnimationFrame(step);
  };
  el._raf = requestAnimationFrame(step);
}

function toast(title, text) {
  const box = $('toasts');
  while (box.children.length >= 3) box.firstElementChild.remove();
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = `<b>${esc(title)}</b>${esc(text.length > 110 ? text.slice(0, 107) + '…' : text)}`;
  box.append(el);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 380); }, 3800);
}

// One mark per status: hollow = safe, half = at risk, solid = crossed, square = a live (real or judge) phone.
function mark(status, x, y, r = 7) {
  if (status === 'crossed') return `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}"/>`;
  const ring = `<circle cx="${x}" cy="${y}" r="${r}" fill="${PAPER}" stroke="${INK}" stroke-width="2"/>`;
  if (status === 'risk') return ring + `<path d="M${x} ${y - r} A${r} ${r} 0 0 0 ${x} ${y + r} Z" fill="${INK}"/>`;
  return ring;
}
const icon = (status) => `<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">${mark(status, 7, 7, 5.5)}</svg>`;

// ---------- header ----------
function renderStatus() {
  const g = S.gateway || {};
  const gw = $('stGateway');
  if (g.mode === 'android' || g.mode === 'cloud') {
    gw.textContent = g.ok ? `Gateway: phone · ${g.mode === 'cloud' ? 'cloud relay' : 'USB'}` : 'Gateway: phone not reachable';
    gw.className = g.ok ? 'on' : 'off';
  } else {
    gw.textContent = 'Gateway: simulator';
    gw.className = 'off';
  }
  renderNet();
  $('ctaNumber').textContent = S.publicNumber || 'THE BIJLI GUARD NUMBER';
}
function renderNet() {
  const el = $('stNet');
  el.textContent = navigator.onLine ? 'Internet: on · not needed' : 'Internet: off · still working';
  el.className = navigator.onLine ? 'off' : 'on';
}
function renderClock() {
  $('clock').textContent = new Date(simNow())
    .toLocaleString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
    .replace(',', '');
}

// ---------- ticker ----------
function renderTicker() {
  const items = S.log.slice(-12).reverse();
  const key = items.map((l) => l.id).join(',');
  if (key === tickerKey) return;
  tickerKey = key;
  const html = items.length
    ? items.map((l) => `<span><b>${l.dir === 'in' ? 'IN' : 'OUT'} ${esc(who(l.phone))}</b>${esc(l.text)}</span>`).join('')
    : '<span><b>WAITING</b>No SMS yet. Text JOIN TOPI to begin.</span>';
  $('ticker').innerHTML = html + html; // doubled for a seamless loop
}

// ---------- 01 the cliff ----------
function renderProblem() {
  if (!visible.problem) return;
  const p = billFor(150, true);
  const u = billFor(150, false);
  countTo($('pProt'), Math.round(p), n);
  countTo($('pUnprot'), Math.round(u), n);
  countTo($('pExtra'), Math.round(6 * (u - p)), n);
}

const range = $('calcRange');
let wasOver = false;
function renderCalc(byHand) {
  if (!S) return;
  const t = S.tariff;
  const u = Number(range.value);
  const over = u > t.protectedLimit;
  const room = t.protectedLimit - u;
  range.style.setProperty('--p', `${((u - range.min) / (range.max - range.min)) * 100}%`);
  $('calcUnits').textContent = `${u} units`;
  $('calcBill').textContent = `Rs ${n(billFor(u, true))}`;
  $('calcNext').textContent = over ? `Rs ${n(t.penaltyMonths * (billFor(150, false) - billFor(150, true)))}` : 'Rs 0';
  $('calcTag').textContent = over ? 'Crossed the limit' : room <= 20 ? 'Careful' : 'Safe';
  $('calcText').textContent = over ? `Protected status lost for ${t.penaltyMonths} months` : room <= 20 ? `Only ${room} units left` : `${room} units of room`;
  const calc = $('calc');
  calc.classList.toggle('over', over);
  if (byHand && over && !wasOver && !REDUCED) {
    calc.classList.remove('jolt');
    void calc.offsetWidth; // restart the animation
    calc.classList.add('jolt');
    buzz(25);
  }
  wasOver = over;
}
range.addEventListener('input', () => renderCalc(true));

// ---------- 03 live board ----------
function renderKpis() {
  if (!visible.board) return;
  const homes = S.homes;
  const tracked = homes.filter((h) => h.info);
  const risk = tracked.filter((h) => h.info.status === 'risk');
  const flagRs = S.areas.reduce((a, x) => a + x.rs, 0);
  countTo($('kProtected'), homes.filter((h) => h.isProtected).length, pad2);
  $('kProtLabel').textContent = `of ${homes.length} homes still protected`;
  countTo($('kRisk'), risk.length, pad2);
  $('kRiskRs').textContent = risk.length ? `Rs ${n(risk.reduce((a, h) => a + h.penalty, 0))} at stake` : '';
  countTo($('kCrossed'), tracked.filter((h) => h.info.status === 'crossed').length, pad2);
  countTo($('kFlags'), S.areas.reduce((a, x) => a + x.flags, 0), pad2);
  $('kFlagsRs').textContent = flagRs ? `Rs ${n(flagRs)} overcharged` : '';
}

function renderCliff() {
  const L = 168, R = 1184, T = 46, B = 272;
  const X = (u) => L + (Math.min(u, 300) / 300) * (R - L);
  const lanes = [...new Set(S.homes.map((h) => h.area))].sort();
  const laneH = (B - T) / Math.max(1, lanes.length);
  let svg = `<rect x="${X(200)}" y="4" width="${R - X(200)}" height="${B - 4}" fill="url(#hatch)"/>`;
  lanes.forEach((a, i) => {
    const y = T + i * laneH;
    if (i) svg += `<line x1="${L}" x2="${R}" y1="${y}" y2="${y}" stroke="${INK}" stroke-dasharray="1 5"/>`;
    svg += `<text x="${L - 14}" y="${y + laneH / 2 + 4}" text-anchor="end">${esc(a)}</text>`;
  });
  for (let u = 0; u <= 300; u += 50) {
    svg += `<line x1="${X(u)}" x2="${X(u)}" y1="${B}" y2="${B + 7}" stroke="${INK}" stroke-width="2"/>`;
    svg += `<text x="${X(u)}" y="${B + 26}" text-anchor="middle">${u}${u === 300 ? '+' : ''}</text>`;
  }
  svg += `<line x1="${L}" x2="${R}" y1="${B}" y2="${B}" stroke="${INK}" stroke-width="2"/>`;
  svg += `<text x="${R}" y="${B + 50}" text-anchor="end">Units projected this month</text>`;
  svg += `<line x1="${X(200)}" x2="${X(200)}" y1="4" y2="${B}" stroke="${INK}" stroke-width="4"/>`;
  // The tag sits above the lanes so no home can be drawn over it.
  svg += `<rect id="limitBox" x="${X(200) + 8}" y="10" width="240" height="26" fill="${INK}"/>`;
  svg += `<text id="limitText" class="big" x="${X(200) + 18}" y="28" style="fill:${PAPER}">200 · protected limit</text>`;
  if (!S.homes.length) svg += `<text x="${(L + R) / 2}" y="${(T + B) / 2}" text-anchor="middle">No homes yet. Text JOIN TOPI, or load demo homes.</text>`;

  const live = [];
  let fresh = 0;
  const popClass = (key) => {
    // Hold the entrance until the board is on screen, then pop each home in, one after another.
    if (seenMarks.has(key) || !visible.board) return '';
    seenMarks.add(key);
    return ` class="pop" style="--d:${Math.min(fresh++ * 35, 900)}ms"`;
  };
  for (const h of S.homes) {
    if (!h.info) continue;
    const lane = lanes.indexOf(h.area);
    const jitter = ((hash(h.phone) % 100) / 100 - 0.5) * laneH * 0.55;
    const x = X(h.info.projected);
    const y = T + lane * laneH + laneH / 2 + jitter;
    const title = `<title>${esc(who(h.phone))}: ${h.info.used} units in ${h.info.days} days, ${h.info.projected} projected</title>`;
    if (isDemo(h.phone)) svg += `<g${popClass(h.phone)}>${title}${mark(h.info.status, x, y)}</g>`;
    else live.push({ x, y, h, title });
  }
  for (const { x, y, h, title } of live) {
    svg += `<circle class="pulse" cx="${x}" cy="${y}" r="12" fill="none" stroke="${INK}" stroke-width="2"/>`;
    svg += `<g class="live"><g${popClass(h.phone)}>${title}<rect x="${x - 8}" y="${y - 8}" width="16" height="16" fill="${INK}"/>`;
    svg += `<rect class="lbl" x="${x - 40}" y="${y - 40}" width="80" height="22" fill="${INK}"/>`;
    svg += `<text x="${x}" y="${y - 24}" text-anchor="middle" style="fill:${PAPER}">${esc(who(h.phone))}</text></g></g>`;
  }
  const el = $('cliff');
  el.innerHTML = svg;
  // Size the black tags to their text, whatever font actually loaded.
  el.querySelector('#limitBox').setAttribute('width', el.querySelector('#limitText').getComputedTextLength() + 20);
  for (const g of el.querySelectorAll('g.live')) {
    const t = g.querySelector('text');
    const w = t.getComputedTextLength() + 16;
    const box = g.querySelector('rect.lbl');
    box.setAttribute('width', w);
    box.setAttribute('x', Number(t.getAttribute('x')) - w / 2);
  }
}

const STATUS = { safe: 'Safe', risk: 'At risk', crossed: 'Crossed', none: 'No reading' };
const ORDER = { crossed: 0, risk: 1, safe: 2, none: 3 };
function spark(history) {
  const H = 22, max = 260, lim = H - (200 / max) * H;
  return `<svg class="spark" width="80" height="${H}" viewBox="0 0 80 ${H}" aria-hidden="true">${history.map((m, i) => {
    const h = Math.max(2, (Math.min(m.units, max) / max) * H);
    const fill = m.flagged ? 'url(#hatch)' : m.units > 200 ? 'currentColor' : 'none';
    return `<rect x="${i * 13 + 1}" y="${H - h}" width="9" height="${h}" fill="${fill}" stroke="currentColor" stroke-width="1"><title>${m.units} units${m.flagged ? ', over-billed' : ''}</title></rect>`;
  }).join('')}<line x1="0" x2="80" y1="${lim}" y2="${lim}" stroke="currentColor" stroke-dasharray="2 2"/></svg>`;
}
function renderHomes() {
  const homes = [...S.homes].sort((a, b) =>
    (isDemo(a.phone) - isDemo(b.phone)) || (ORDER[a.info ? a.info.status : 'none'] - ORDER[b.info ? b.info.status : 'none']));
  $('homesCount').textContent = `${S.homes.length} registered`;
  $('homes').innerHTML = homes.map((h) => {
    const i = h.info;
    const st = i ? i.status : 'none';
    return `<tr class="${isDemo(h.phone) ? '' : 'live'}">
      <td>${esc(who(h.phone))}</td><td>${esc(h.area)}</td>
      <td class="r">${i ? i.used : '–'}</td><td class="r">${i ? i.projected : '–'}</td>
      <td><span class="state ${st}">${st === 'none' ? '' : icon(st)}${STATUS[st]}</span></td>
      <td>${h.isProtected ? 'Yes' : `No · ${h.monthsNeeded} mo`}</td>
      <td>${spark(h.history)}</td></tr>`;
  }).join('');
}

function renderAreas() {
  const rows = S.areas.filter((a) => a.flags);
  if (!rows.length) {
    $('areas').innerHTML = '<li class="empty">Nothing yet. When a bill arrives, families text BILL and the units; we compare it with their own readings.</li>';
    return;
  }
  const max = Math.max(...rows.map((a) => a.rs));
  $('areas').innerHTML = rows.map((a) => `
    <li class="area"><b>${esc(a.area)}</b><span class="rs">Rs ${n(a.rs)}</span>
      <span class="meta">${a.flags} bill${a.flags > 1 ? 's' : ''} flagged · ${a.excessUnits} extra units · ${a.risk} at risk now</span>
      <span class="ebar"><i style="width:${Math.round((a.rs / max) * 100)}%"></i></span></li>`).join('');
}

function renderFeed() {
  const items = S.log.slice(-60).reverse();
  $('feedCount').textContent = `${S.log.length} messages`;
  $('feed').innerHTML = items.length ? items.map((l) => {
    const fresh = !firstLoad && !seenLog.has(l.id);
    return `<li class="${l.dir}${fresh ? ' fresh' : ''}"><div class="hd">
      <span>${l.dir === 'in' ? 'In from' : 'Out to'} ${esc(who(l.phone))}</span>
      <span>${hhmm(l.at)}${l.dir === 'out' && l.status ? ` · ${esc(l.status)}` : ''}</span></div>${esc(l.text)}</li>`;
  }).join('') : '<li class="empty">No messages yet.</li>';
  // A small notice for each new message from a phone, and for each warning sent.
  if (!firstLoad) {
    for (const l of [...items].reverse()) {
      if (seenLog.has(l.id)) continue;
      if (l.dir === 'in') toast(`SMS in · ${who(l.phone)}`, l.text);
      else if (/^(KHATRA|SHAK)/.test(l.text)) toast(`Warning sent · ${who(l.phone)}`, l.text);
    }
  }
  for (const l of items) seenLog.add(l.id);
}

// ---------- 04 try it: the simulator phone ----------
const PERSONAS = [['SIM-JUDGE', "Judge's phone"], ['SIM-HOME-01', 'Home 01'], ['SIM-HOME-02', 'Home 02'], ['SIM-HOME-03', 'Home 03']];
const KEYS = ['JOIN TOPI', 'START 4378 12', 'METER 4478', 'METER 4560', 'METER 4600', 'BILL 230', 'HISAAB', 'STOP', 'HELP'];

function renderSim() {
  $('simPhones').innerHTML = PERSONAS.map(([p, label]) => `<button type="button" data-phone="${p}" class="${p === simPhone ? 'sel' : ''}">${label}</button>`).join('');
  $('simTitle').textContent = PERSONAS.find(([p]) => p === simPhone)[1];
  let msgs = S ? S.log.filter((l) => l.phone === simPhone).slice(-30) : [];
  // While "typing…", hold back Bijli Guard's reply so it lands after a beat, like a real SMS.
  const typing = awaiting && awaiting.phone === simPhone && Date.now() < awaiting.until;
  if (typing) msgs = msgs.filter((l) => l.dir === 'in' || l.id <= awaiting.afterId);
  const inbox = $('simInbox');
  inbox.innerHTML = msgs.length || typing
    ? msgs.map((l) => `<li class="${l.dir === 'in' ? 'me' : ''}${!seenSim.has(l.id) && !firstLoad ? ' new' : ''}">${esc(l.text)}</li>`).join('') +
      (typing ? '<li class="typing" aria-label="Bijli Guard is typing"><i></i><i></i><i></i></li>' : '')
    : '<li class="hint">Press a key below, or type an SMS. Start with 1: JOIN TOPI.</li>';
  for (const l of msgs) seenSim.add(l.id);
  inbox.scrollTop = 1e6;
  $('simChips').innerHTML = KEYS.map((k, i) => `<button type="button" data-sms="${k}"><b>${i + 1}</b>${k}</button>`).join('');
}

async function simSend(text) {
  awaiting = { phone: simPhone, afterId: lastLogId(), until: Date.now() + 850 };
  setTimeout(() => S && renderSim(), 900);
  renderSim();
  return api('/api/sim/send', { from: simPhone, text });
}

$('simPhones').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { simPhone = b.dataset.phone; renderSim(); } });
$('simChips').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  buzz(8);
  simSend(b.dataset.sms);
});
$('simForm').addEventListener('submit', (e) => { e.preventDefault(); const t = $('simText').value.trim(); if (t) { simSend(t); $('simText').value = ''; } });
$('btnSeed').addEventListener('click', () => api('/api/demo/seed'));
$('btnRemind').addEventListener('click', () => api('/api/remind'));
$('dayBtn').addEventListener('click', () => api('/api/clock', { advanceDays: 1 }));
$('btnReset').addEventListener('click', () => { if (confirm('Clear all homes and messages?')) api('/api/reset'); });

// The 60-second story: safe reading -> four days pass -> KHATRA -> over-billed bill caught.
$('btnPlay').addEventListener('click', async () => {
  const btn = $('btnPlay');
  btn.disabled = true;
  simPhone = 'SIM-JUDGE';
  renderSim();
  const steps = [['JOIN TOPI', 2000], ['START 4378 12', 2800], ['METER 4478', 4200], ['+4 DAYS', 1800], ['METER 4560', 5000], ['BILL 230', 3800], ['HISAAB', 0]];
  for (let i = 0; i < steps.length; i++) {
    const [step, wait] = steps[i];
    btn.textContent = `${i + 1}/${steps.length} · ${step}`;
    if (step === '+4 DAYS') await api('/api/clock', { advanceDays: 4 });
    else await simSend(step);
    await sleep(wait);
  }
  btn.textContent = 'Play the 60-second story';
  btn.disabled = false;
});

// ---------- scroll: reveals, count-ups, active section ----------
function setupScroll() {
  const groups = ['.sec-head', '.cliff3 > div', '.calc', '.steps li', '.kpis > div', '.chart', '.board-grid', '.try-side', '.phone'];
  const els = [];
  for (const sel of groups) {
    document.querySelectorAll(sel).forEach((el, i) => {
      el.classList.add('reveal');
      el.style.setProperty('--d', `${(i % 4) * 90}ms`);
      els.push(el);
    });
  }
  if (!('IntersectionObserver' in window)) {
    els.forEach((el) => el.classList.add('in'));
    visible.problem = visible.board = true;
    return;
  }
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
  els.forEach((el) => io.observe(el));

  const once = (el, key, cb) => {
    const o = new IntersectionObserver((es) => {
      if (es.some((e) => e.isIntersecting)) { visible[key] = true; o.disconnect(); if (S) cb(); }
    }, { threshold: 0.35 });
    o.observe(el);
  };
  once(document.querySelector('.cliff3'), 'problem', renderProblem);
  once(document.querySelector('.kpis'), 'board', () => { renderKpis(); renderCliff(); });

  const links = [...document.querySelectorAll('nav a[href^="#"]')];
  const nav = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) links.forEach((a) => a.classList.toggle('active', a.getAttribute('href') === `#${e.target.id}`));
  }, { rootMargin: '-45% 0px -50% 0px' });
  ['problem', 'how', 'board', 'try'].forEach((id) => nav.observe($(id)));
}

// ---------- legend + live updates ----------
$('legend').innerHTML = ['safe', 'risk', 'crossed'].map((s) => `<span>${icon(s)}${STATUS[s]}</span>`).join('') +
  `<span><svg width="14" height="14" aria-hidden="true"><rect x="2" y="2" width="10" height="10" fill="${INK}"/></svg>Live phone</span>` +
  `<span><svg width="22" height="14" aria-hidden="true"><rect x="1" y="1" width="20" height="12" fill="url(#hatch)" stroke="${INK}"/></svg>The cliff</span>`;

function render() {
  renderStatus(); renderClock(); renderTicker(); renderProblem(); renderCalc(false); renderKpis();
  renderCliff(); renderHomes(); renderAreas(); renderFeed(); renderSim();
  firstLoad = false;
}
const es = new EventSource('/api/stream');
es.addEventListener('update', (e) => { S = JSON.parse(e.data); render(); });
es.onerror = () => { const el = $('stGateway'); el.textContent = 'Server not running'; el.className = 'off'; };
window.addEventListener('online', renderNet);
window.addEventListener('offline', renderNet);
setInterval(() => S && renderClock(), 1000);
setupScroll();
renderSim();
