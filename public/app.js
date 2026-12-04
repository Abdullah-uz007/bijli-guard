// Bijli Guard dashboard. Live state arrives over SSE from the local server; no internet used.
const $ = (id) => document.getElementById(id);
let S = null;
let simPhone = 'SIM-JUDGE';
const seenLog = new Set();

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
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rs = (n) => 'Rs ' + Math.round(n).toLocaleString('en-US');
const isDemo = (p) => /^SIM-HOME-/.test(p);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

function mask(phone) {
  if (phone.startsWith('SIM-')) return phone.slice(4).toLowerCase().replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  const d = phone.replace(/\D/g, '');
  return d.length >= 10 ? `0${d.slice(2, 5)} ***${d.slice(-4)}` : phone;
}
const simNow = () => (S ? S.clock.now + (Date.now() - S.clock.realAt) * S.clock.speed : Date.now());
const hhmm = (t) => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

function billFor(units, isProtected) {
  const t = S.tariff;
  const slabs = isProtected && units <= t.protectedLimit ? t.protected : t.unprotected;
  let total = 0, prev = 0;
  for (const [upTo, rate] of slabs) {
    const top = upTo == null ? Infinity : upTo;
    if (units <= prev) break;
    total += (Math.min(units, top) - prev) * rate;
    prev = top;
  }
  return total;
}

// ---------- header ----------
function renderClock() {
  $('clock').textContent = new Date(simNow()).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}
function renderPills() {
  const g = S.gateway || {};
  const pg = $('pillGateway');
  if (g.mode === 'android' || g.mode === 'cloud') {
    const via = g.mode === 'cloud' ? 'phone via cloud relay' : 'Android phone (USB)';
    pg.textContent = g.ok ? `SMS: ${via}` : 'SMS phone NOT reachable';
    pg.className = 'pill ' + (g.ok ? 'ok' : 'bad');
  } else {
    pg.textContent = 'SMS: simulator mode';
    pg.className = 'pill';
  }
  renderNet();
  $('bannerNumber').textContent = S.publicNumber || 'the Bijli Guard number';
}
function renderNet() {
  const p = $('pillNet');
  p.textContent = navigator.onLine ? 'Internet: on (not needed)' : 'Internet: OFF — still working';
  p.className = 'pill' + (navigator.onLine ? '' : ' ok');
}

// ---------- KPIs ----------
function renderKpis() {
  const homes = S.homes;
  const tracked = homes.filter((h) => h.info);
  const risk = tracked.filter((h) => h.info.status === 'risk');
  $('kProtected').textContent = `${homes.filter((h) => h.isProtected).length}/${homes.length}`;
  $('kRisk').textContent = risk.length;
  $('kRiskRs').textContent = risk.length ? `${rs(risk.reduce((a, h) => a + h.penalty, 0))} at stake` : '';
  $('kCrossed').textContent = tracked.filter((h) => h.info.status === 'crossed').length;
  const flagRs = S.areas.reduce((a, x) => a + x.rs, 0);
  $('kFlags').textContent = S.areas.reduce((a, x) => a + x.flags, 0);
  $('kFlagsRs').textContent = flagRs ? `${rs(flagRs)} overcharged` : '';
}

// ---------- cliff chart ----------
function renderCliff() {
  const L = 128, R = 806, T = 12, B = 186;
  const X = (u) => L + (Math.min(u, 300) / 300) * (R - L);
  const lanes = [...new Set(S.homes.map((h) => h.area))].sort();
  const laneH = (B - T) / Math.max(1, lanes.length);
  let svg = `<rect class="redzone" x="${X(200)}" y="${T}" width="${R - X(200)}" height="${B - T}"/>`;
  lanes.forEach((a, i) => {
    const y = T + i * laneH;
    if (i % 2 === 0) svg += `<rect class="lane" x="${L}" y="${y}" width="${R - L}" height="${laneH}"/>`;
    svg += `<text class="lanelabel" x="${L - 8}" y="${y + laneH / 2 + 4}" text-anchor="end">${esc(a)}</text>`;
  });
  for (let u = 0; u <= 300; u += 50) {
    svg += `<line class="axis" x1="${X(u)}" x2="${X(u)}" y1="${B}" y2="${B + 5}"/>`;
    svg += `<text class="tick" x="${X(u)}" y="${B + 18}" text-anchor="middle">${u}${u === 300 ? '+' : ''}</text>`;
  }
  svg += `<line class="axis" x1="${L}" x2="${R}" y1="${B}" y2="${B}"/>`;
  svg += `<text class="tick" x="${(L + R) / 2}" y="${B + 34}" text-anchor="middle">units projected for this month</text>`;
  svg += `<line class="cliffline" x1="${X(200)}" x2="${X(200)}" y1="${T - 4}" y2="${B}"/>`;
  svg += `<text class="clifflabel" x="${X(200) + 8}" y="${T + 12}">200 = protected limit</text>`;
  svg += `<text class="clifflabel" x="${(X(200) + R) / 2}" y="${B - 8}" text-anchor="middle" opacity=".75">6 months of higher rates</text>`;
  if (!S.homes.length) svg += `<text class="tick" x="${(L + R) / 2}" y="${(T + B) / 2}" text-anchor="middle">No homes yet: text JOIN, or load demo homes from the simulator</text>`;

  const real = [];
  for (const h of S.homes) {
    if (!h.info) continue;
    const lane = lanes.indexOf(h.area);
    const jitter = ((hash(h.phone) % 100) / 100 - 0.5) * laneH * 0.6;
    const x = X(h.info.projected);
    const y = T + lane * laneH + laneH / 2 + jitter;
    const title = `${mask(h.phone)} · ${h.info.used} used in ${h.info.days} days · ${h.info.projected} projected`;
    svg += `<circle class="dot ${h.info.status}" cx="${x}" cy="${y}" r="${isDemo(h.phone) ? 6 : 9}"><title>${esc(title)}</title></circle>`;
    if (!isDemo(h.phone)) real.push({ x, y, h });
  }
  for (const { x, y, h } of real) {
    svg += `<circle class="me" cx="${x}" cy="${y}" r="15"/><text class="melabel" x="${x}" y="${y - 19}" text-anchor="middle">${esc(mask(h.phone))}</text>`;
  }
  $('cliff').innerHTML = svg;

  const p = billFor(150, true), u = billFor(150, false);
  $('explain').innerHTML = `At 150 units a month a protected home pays <b>${rs(p)}</b>; after crossing 200 once it pays <b>${rs(u)}</b> for the same 150 units, for 6 months: <b>${rs(6 * (u - p))} extra</b> (energy charge only, before taxes).`;
}

// ---------- evidence by area ----------
function renderAreas() {
  const withFlags = S.areas.filter((a) => a.flags);
  if (!withFlags.length) {
    $('areas').innerHTML = `<li class="area"><span class="meta">No over-billing caught yet. When the bill arrives, families text BILL &lt;units&gt; and we compare it with their own readings.</span></li>`;
    return;
  }
  const max = Math.max(...withFlags.map((a) => a.rs));
  $('areas').innerHTML = withFlags.map((a) => `
    <li class="area"><b>${esc(a.area)}</b><span class="rs">${rs(a.rs)}</span>
      <span class="meta">${a.flags} bill${a.flags > 1 ? 's' : ''} flagged · ${a.excessUnits} extra units · ${a.risk} home${a.risk === 1 ? '' : 's'} at risk now</span>
      <div class="bar"><i style="width:${Math.round((a.rs / max) * 100)}%"></i></div></li>`).join('');
}

// ---------- households ----------
const STATUS = { safe: 'SAFE', risk: 'AT RISK', crossed: 'CROSSED 200', none: 'NO READING' };
const ORDER = { crossed: 0, risk: 1, safe: 2, none: 3 };
function spark(history) {
  return `<svg width="76" height="22" viewBox="0 0 76 22">${history.map((m, i) => {
    const hgt = (Math.min(m.units, 260) / 260) * 20;
    const color = m.flagged ? 'var(--violet)' : m.units > 200 ? 'var(--red)' : '#64748b';
    return `<rect x="${i * 12 + 2}" y="${22 - hgt}" width="9" height="${hgt}" fill="${color}"><title>${m.units} units</title></rect>`;
  }).join('')}<line x1="0" x2="76" y1="${22 - (200 / 260) * 20}" y2="${22 - (200 / 260) * 20}" stroke="var(--red)" stroke-dasharray="2 2" stroke-width=".8"/></svg>`;
}
function renderHomes() {
  const homes = [...S.homes].sort((a, b) =>
    (isDemo(a.phone) - isDemo(b.phone)) || (ORDER[a.info ? a.info.status : 'none'] - ORDER[b.info ? b.info.status : 'none']));
  $('homesCount').textContent = `${S.homes.length} registered`;
  $('homes').innerHTML = homes.map((h) => {
    const i = h.info;
    const st = i ? i.status : 'none';
    return `<tr class="${isDemo(h.phone) ? '' : 'real'}">
      <td>${esc(mask(h.phone))}</td><td>${esc(h.area)}</td>
      <td>${i ? i.used : '–'}</td><td>${i ? i.projected : '–'}</td><td>${i && st !== 'crossed' ? `${i.budget}/day` : '–'}</td>
      <td><span class="chip ${st}">${STATUS[st]}</span></td>
      <td>${h.isProtected ? '<span class="yes">✓ yes</span>' : `<span class="no">✗ ${h.monthsNeeded} mo to regain</span>`}</td>
      <td>${spark(h.history)}</td></tr>`;
  }).join('');
}

// ---------- SMS feed ----------
function renderFeed() {
  const items = S.log.slice(-70).reverse();
  $('feedCount').textContent = `${S.log.length} messages`;
  $('feed').innerHTML = items.map((l) => {
    const fresh = !seenLog.has(l.id);
    return `<li class="${l.dir}${fresh && seenLog.size ? ' flash' : ''}"><div class="hd">
      <span class="who">${l.dir === 'in' ? '⬇ from' : '⬆ to'} ${esc(mask(l.phone))}</span><span>${hhmm(l.at)}</span>
      <span class="st ${l.status || ''}">${l.dir === 'out' ? esc(l.status || '') : ''}</span></div><div>${esc(l.text)}</div></li>`;
  }).join('');
  for (const l of items) seenLog.add(l.id);
}

// ---------- simulator ----------
const PERSONAS = [['SIM-JUDGE', "Judge's phone"], ['SIM-HOME-01', 'Home 01'], ['SIM-HOME-02', 'Home 02'], ['SIM-HOME-03', 'Home 03']];
const CHIPS = ['JOIN TOPI', 'START 4378 12', 'METER 4478', 'METER 4560', 'METER 4600', 'BILL 230', 'HISAAB', 'STOP'];
function renderSim() {
  $('simPhones').innerHTML = PERSONAS.map(([p, label]) => `<button data-phone="${p}" class="${p === simPhone ? 'sel' : ''}">📱 ${label}</button>`).join('');
  $('simTitle').textContent = `Messages on ${PERSONAS.find(([p]) => p === simPhone)[1]}`;
  const msgs = S ? S.log.filter((l) => l.phone === simPhone).slice(-30) : [];
  $('simInbox').innerHTML = msgs.map((l) => `<li class="${l.dir === 'in' ? 'me' : ''}">${esc(l.text)}</li>`).join('');
  $('simInbox').scrollTop = 1e6;
  $('simChips').innerHTML = CHIPS.map((c) => `<button type="button" data-sms="${c}">${c}</button>`).join('');
}
const simSend = (text) => api('/api/sim/send', { from: simPhone, text });

$('simPhones').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { simPhone = b.dataset.phone; renderSim(); } });
$('simChips').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) simSend(b.dataset.sms); });
$('simForm').addEventListener('submit', (e) => { e.preventDefault(); const t = $('simText').value.trim(); if (t) { simSend(t); $('simText').value = ''; } });
$('simToggle').addEventListener('click', () => $('sim').classList.toggle('open'));
$('btnSeed').addEventListener('click', () => api('/api/demo/seed'));
$('btnRemind').addEventListener('click', () => api('/api/remind'));
$('dayBtn').addEventListener('click', () => api('/api/clock', { advanceDays: 1 }));
$('btnReset').addEventListener('click', () => { if (confirm('Clear all homes and messages?')) api('/api/reset'); });

// The 60-second story: safe -> days pass -> KHATRA warning -> over-billed bill caught.
$('btnPlay').addEventListener('click', async () => {
  const btn = $('btnPlay');
  btn.disabled = true;
  simPhone = 'SIM-JUDGE';
  renderSim();
  const steps = [['JOIN TOPI', 1800], ['START 4378 12', 2600], ['METER 4478', 4200], ['+4 days', 1800], ['METER 4560', 5000], ['BILL 230', 3500], ['HISAAB', 0]];
  for (let i = 0; i < steps.length; i++) {
    const [step, wait] = steps[i];
    btn.textContent = `▶ ${i + 1}/${steps.length}: ${step}`;
    if (step === '+4 days') await api('/api/clock', { advanceDays: 4 });
    else await simSend(step);
    await sleep(wait);
  }
  btn.textContent = '▶ Play demo story';
  btn.disabled = false;
});

// ---------- live updates ----------
function render() {
  renderPills(); renderClock(); renderKpis(); renderCliff(); renderAreas(); renderHomes(); renderFeed(); renderSim();
}
const es = new EventSource('/api/stream');
es.addEventListener('update', (e) => { S = JSON.parse(e.data); render(); });
es.onerror = () => { const p = $('pillGateway'); p.textContent = 'Server not running'; p.className = 'pill bad'; };
window.addEventListener('online', renderNet);
window.addEventListener('offline', renderNet);
setInterval(() => S && renderClock(), 1000);
renderSim();
