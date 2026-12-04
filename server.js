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

// gateway.local.json (gitignored): { "mode": "android", "url": "http://127.0.0.1:8080", "user": "...", "pass": "...", "publicNumber": "0300 1234567" }
let cfg = { mode: 'sim', url: 'http://127.0.0.1:8080', publicNumber: '' };
try { cfg = { ...cfg, ...JSON.parse(fs.readFileSync(path.join(ROOT, 'gateway.local.json'), 'utf8')) }; } catch {}
if (process.env.GATEWAY) cfg.mode = process.env.GATEWAY;

const store = createStore(path.join(ROOT, 'data', 'state.json'));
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
      phone, area: h.area, info, isProtected: p.isProtected, monthsNeeded: p.monthsNeeded,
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
    flags: s.flags.slice(-50),
    log: store.log.slice(-120),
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

function incoming(from, text, via) {
  const phone = normalizePhone(from);
  store.addLog({ dir: 'in', phone, text: String(text).slice(0, 480), at: clock.now(), via });
  dispatch(E.handleSms(store.state, tariff, { from: phone, text, at: clock.now() }));
  changed();
}

// ---- HTTP ----
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2' };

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
    if (!from || !text) return send(res, 400, { error: 'from and text required' });
    incoming(from, text, 'sim');
    send(res, 200, { ok: true });
  },
  'POST /api/remind': (req, res) => {
    dispatch(E.remindAll(store.state, tariff, clock.now()));
    changed();
    send(res, 200, { ok: true });
  },
  'POST /api/clock': async (req, res) => {
    const { speed, advanceDays } = await readJson(req);
    if (speed) clock.setSpeed(speed);
    if (advanceDays) clock.advance(advanceDays * 86400000);
    changed();
    send(res, 200, { ok: true, speed: clock.speed });
  },
  'POST /api/demo/seed': (req, res) => {
    seedDemo(store.state, tariff, clock.now());
    changed();
    send(res, 200, { ok: true });
  },
  'POST /api/reset': (req, res) => {
    store.reset();
    clock.reset();
    changed();
    send(res, 200, { ok: true });
  },
};

function serveStatic(req, res) {
  const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = path.normalize(path.join(ROOT, 'public', urlPath === '/' ? 'index.html' : urlPath));
  if (!file.startsWith(path.join(ROOT, 'public'))) return send(res, 403, { error: 'forbidden' });
  fs.readFile(file, (err, buf) => {
    if (err) return send(res, 404, { error: 'not found' });
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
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
