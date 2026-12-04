// Registers a deployed Bijli Guard server as the incoming-SMS webhook of the SMS Gateway CLOUD relay.
// Usage: node scripts/webhook.js https://your-app.onrender.com
// Credentials: env GATEWAY_USER / GATEWAY_PASS / WEBHOOK_KEY, or gateway.local.json (user, pass, webhookKey).
const fs = require('fs');
const path = require('path');

const publicUrl = (process.argv[2] || '').replace(/\/$/, '');
if (!/^https:\/\//.test(publicUrl)) {
  console.error('Give the deployed https URL, e.g. node scripts/webhook.js https://bijli-guard.onrender.com');
  process.exit(1);
}
let cfg = {};
try { cfg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'gateway.local.json'), 'utf8')); } catch {}
const user = process.env.GATEWAY_USER || cfg.cloudUser || cfg.user;
const pass = process.env.GATEWAY_PASS || cfg.cloudPass || cfg.pass;
const key = process.env.WEBHOOK_KEY || cfg.webhookKey || '';
const api = process.env.GATEWAY_URL || 'https://api.sms-gate.app/3rdparty/v1';
const auth = 'Basic ' + Buffer.from(`${user}:${pass}`).toString('base64');
const hookUrl = `${publicUrl}/api/sms/incoming${key ? `?key=${encodeURIComponent(key)}` : ''}`;

async function main() {
  const list = await fetch(`${api}/webhooks`, { headers: { authorization: auth } });
  if (list.status === 401) throw new Error('Wrong cloud username/password');
  const hooks = list.ok ? await list.json() : [];
  if (Array.isArray(hooks) && hooks.some((h) => h.url === hookUrl && h.event === 'sms:received')) {
    console.log('Webhook already registered.');
    return;
  }
  const res = await fetch(`${api}/webhooks`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: auth },
    body: JSON.stringify({ url: hookUrl, event: 'sms:received' }),
  });
  console.log('Webhook registration:', res.status, res.ok ? 'OK' : (await res.text()).slice(0, 200));
}

main().catch((err) => { console.error('FAILED:', err.message); process.exit(1); });
