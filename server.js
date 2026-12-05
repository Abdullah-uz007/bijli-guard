// Bijli Guard server: HTTP API + SSE + static dashboard. No dependencies, no internet needed.
const http = require('http');
const fs = require('fs');
const path = require('path');
const tariff = require('./data/tariff.json');
const E = require('./src/engine');
const { createStore } = require('./src/store');
const { createClock } = require('./src/clock');
const { createGateway } = require('./src/gateway');
const { normalizePhone } = require('./src/parser');
const { seedDemo } = require('./src/seed');

const PORT = Number(process.env.PORT) || 3001;
const ROOT = __dirname;

// Config: gateway.local.json (gitignored) for the laptop, environment variables for a hosted deployment.
// mode: "sim" (simulator only) | "android" (phone over USB, no internet) | "cloud" (phone via SMS Gateway cloud relay)
let cfg = { mode: 'sim', url: 'http://127.0.0.1:18080', publicNumber: '' };
try { cfg = { ...cfg, ...JSON.parse(fs.readFileSync(path.join(ROOT, 'gateway.local.json'), 'utf8')) }; } catch {}
const env = process.env;
if (env.GATEWAY) cfg.mode = env.GATEWAY;
if (env.GATEWAY_URL) cfg.url = env.GATEWAY_URL;
if (env.GATEWAY_USER) cfg.user = env.GATEWAY_USER;
if (env.GATEWAY_PASS) cfg.pass = env.GATEWAY_PASS;
if (env.PUBLIC_NUMBER) cfg.publicNumber = env.PUBLIC_NUMBER;
const WEBHOOK_KEY = env.WEBHOOK_KEY || cfg.webhookKey || ''; // required ?key= on the SMS webhook when set
const ADMIN_KEY = env.ADMIN_KEY || ''; // required x-admin-key header on reset/seed/remind/clock when set

// Real numbers never leave the server unmasked; simulator ids stay readable.
function maskPhone(p) {
  if (/^SIM-/.test(p)) return p;
  const d = String(p).replace(/\D/g, '');
  return d.length >= 10 ? `0${d.slice(2, 5)} ***${d.slice(-4)}` : '***';
}

const store = createStore(env.STATE_FILE || path.join(ROOT, 'data', 'state.json'));
const clock = createClock();
const clients = new Set();
let gatewayHealth = { mode: cfg.mode, ok: cfg.mode === 'sim' };

function emit(event, data) {
  const chunk = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of clients) res.write(chunk);
}

function snapshot() {
  const s = store.state;
  const homes = Object.entries(s.households).map(([phone, h]) => {
    const info = E.cycleInfo(tariff, h);
    const p = E.protectedInfo(tariff, h);
    return {
      phone: maskPhone(phone), area: h.area, info, isProtected: p.isProtected, monthsNeeded: p.monthsNeeded,
      history: h.history.slice(-6).map((m) => ({ units: m.units, flagged: !!m.flagged, at: m.at })),
      penalty: info ? E.penaltyFor(tariff, info) : 0,
    };
  });
  const areas = {};
  for (const h of homes) {
    const a = (areas[h.area] ||= { area: h.area, homes: 0, risk: 0, crossed: 0, flags: 0, excessUnits: 0, rs: 0 });
    a.homes++;
    if (h.info && h.info.status === 'risk') a.risk++;
    if (h.info && h.info.status === 'crossed') a.crossed++;
  }
  for (const f of s.flags) {
    const a = (areas[f.area] ||= { area: f.area, homes: 0, risk: 0, crossed: 0, flags: 0, excessUnits: 0, rs: 0 });
    a.flags++;
    a.excessUnits += f.excess;
    a.rs += f.rs;
  }
  return {
    tariff,
    homes,
    areas: Object.values(areas).sort((a, b) => b.flags - a.flags || b.risk - a.risk),
    flags: s.flags.slice(-50).map((f) => ({ ...f, phone: maskPhone(f.phone) })),
    log: store.log.slice(-120).map((l) => ({ ...l, phone: maskPhone(l.phone) })),
    clock: { now: clock.now(), speed: clock.speed, realAt: Date.now() },
    gateway: gatewayHealth,
    publicNumber: cfg.publicNumber || '',
  };
}

let pending = null;
function changed() {
  store.save();
  if (pending) return;
  pending = setTimeout(() => { pending = null; emit('update', snapshot()); }, 50);
}

const gateway = createGateway(cfg, {
  onSim: (to, text) => emit('sim', { to, text, at: clock.now() }),
  onStatus: (entry, status, error) => {
    if (!entry) return;
    entry.status = status;
    if (error) entry.error = error;
    changed();
  },
});

function dispatch(outbound) {
  for (const o of outbound) {
    const entry = store.addLog({ dir: 'out', phone: o.to, text: o.text, kind: o.kind, at: clock.now(), status: 'queued' });
    gateway.send(o.to, o.text, entry);
  }
}

// Loop guard: never answer our own replies (a gateway that texts itself would loop forever, paying per SMS),
// never answer operator/alphanumeric senders, and cap replies per real number.
const OWN_REPLY = /^(Bijli Guard|KHATRA!|SHAK:|Shukriya|Afsos:|Hisaab:|Bill \d+ units|Yeh reading|Number samajh)/i;
const REPLY_CAP = 30; // per number per 10 minutes: room for a tester retrying; a runaway loop still stops quickly
const recentReplies = new Map();
function allowReply(phone, text) {
  if (OWN_REPLY.test(String(text).trim())) return 'own reply';
  if (/^SIM-/.test(phone)) return '';
  if (!/^\+\d{10,15}$/.test(phone)) return 'not a phone number';
  const now = Date.now();
  const recent = (recentReplies.get(phone) || []).filter((t) => now - t < 600000);
  if (recent.length >= REPLY_CAP) return 'reply cap reached';
  recent.push(now);
  recentReplies.set(phone, recent);
  return '';
}

function incoming(from, text, via) {
  const phone = normalizePhone(from);
  const blocked = allowReply(phone, text);
  if (blocked) {
    console.log(`ignored SMS from ${maskPhone(phone)} (${blocked})`);
    return;
  }
  store.addLog({ dir: 'in', phone, text: String(text).slice(0, 480), at: clock.now(), via });
  dispatch(E.handleSms(store.state, tariff, { from: phone, text, at: clock.now() }));
  changed();
}

// ---- HTTP ----
const TYPES = { '.mp4': 'video/mp4', '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2' };

function readJson(req) {
  return new Promise((resolve) => {
    let body = '';
    req.on('data', (c) => { body += c; if (body.length > 1e6) req.destroy(); });
    req.on('end', () => { try { resolve(JSON.parse(body || '{}')); } catch { resolve({}); } });
  });
}

function send(res, code, data) {
  res.writeHead(code, { 'content-type': 'application/json' });
  res.end(JSON.stringify(data));
}

// Wraps a route that changes shared data or sends SMS to real people.
const admin = (handler) => (req, res) =>
  ADMIN_KEY && req.headers['x-admin-key'] !== ADMIN_KEY ? send(res, 401, { error: 'admin key required' }) : handler(req, res);

const routes = {
  'GET /api/state': (req, res) => send(res, 200, snapshot()),
  'GET /api/stream': (req, res) => {
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive' });
    res.write(`event: update\ndata: ${JSON.stringify(snapshot())}\n\n`);
    clients.add(res);
    req.on('close', () => clients.delete(res));
  },
  // Webhook from SMS Gateway for Android: { event: "sms:received", payload: { message, phoneNumber, ... } }
  'POST /api/sms/incoming': async (req, res) => {
    if (WEBHOOK_KEY && new URL(req.url, 'http://x').searchParams.get('key') !== WEBHOOK_KEY) return send(res, 403, { error: 'bad key' });
    const body = await readJson(req);
    const p = body.payload || body;
    const text = p.message ?? p.text ?? p.body;
    const from = p.phoneNumber ?? p.sender ?? p.from;
    if ((body.event && body.event !== 'sms:received') || !text || !from) return send(res, 200, { ignored: true });
    incoming(from, text, 'android');
    send(res, 200, { ok: true });
  },
  'POST /api/sim/send': async (req, res) => {
    const { from, text } = await readJson(req);
    if (!/^SIM-[A-Z0-9-]{1,30}$/i.test(String(from || '')) || !text) return send(res, 400, { error: 'simulator phones only (SIM-...) and text required' });
    incoming(from, String(text).slice(0, 160), 'sim');
    send(res, 200, { ok: true });
  },
  'POST /api/remind': admin((req, res) => {
    dispatch(E.remindAll(store.state, tariff, clock.now()));
    changed();
    send(res, 200, { ok: true });
  }),
  'POST /api/clock': admin(async (req, res) => {
    const { speed, advanceDays } = await readJson(req);
    if (speed) clock.setSpeed(speed);
    if (advanceDays) clock.advance(advanceDays * 86400000);
    changed();
    send(res, 200, { ok: true, speed: clock.speed });
  }),
  'POST /api/demo/seed': admin((req, res) => {
    seedDemo(store.state, tariff, clock.now());
    changed();
    send(res, 200, { ok: true });
  }),
  'POST /api/reset': admin((req, res) => {
    store.reset();
    clock.reset();
    changed();
    send(res, 200, { ok: true });
  }),
};

// Hosted demo: start with the demo homes so a visitor sees a living dashboard.
if (env.SEED_DEMO && !Object.keys(store.state.households).length) seedDemo(store.state, tariff, clock.now());

function serveStatic(req, res) {
  const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = path.normalize(path.join(ROOT, 'public', urlPath === '/' ? 'index.html' : urlPath));
  if (!file.startsWith(path.join(ROOT, 'public'))) return send(res, 403, { error: 'forbidden' });
  fs.readFile(file, (err, buf) => {
    if (err) return send(res, 404, { error: 'not found' });
    const ext = path.extname(file);
    res.writeHead(200, {
      'content-type': TYPES[ext] || 'application/octet-stream',
      // Fonts never change; pages, styles and scripts must always be fresh after a redeploy.
      'cache-control': ext === '.woff2' ? 'public, max-age=31536000, immutable' : 'no-cache',
    });
    res.end(buf);
  });
}

const server = http.createServer((req, res) => {
  const route = routes[`${req.method} ${new URL(req.url, 'http://x').pathname}`];
  if (route) return Promise.resolve(route(req, res)).catch((err) => send(res, 500, { error: err.message }));
  if (req.method === 'GET') return serveStatic(req, res);
  send(res, 404, { error: 'not found' });
});

setInterval(async () => {
  const h = await gateway.health();
  if (JSON.stringify(h) !== JSON.stringify(gatewayHealth)) { gatewayHealth = h; changed(); }
}, 5000);
setInterval(() => { for (const res of clients) res.write(': ping\n\n'); }, 20000);

server.listen(PORT, () => {
  console.log(`Bijli Guard running: http://localhost:${PORT}  (gateway: ${cfg.mode})`);
});
