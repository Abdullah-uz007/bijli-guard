// Connects the Android "SMS Gateway" phone over USB and registers the incoming-SMS webhook.
// Usage: npm run phone   (needs gateway.local.json — copy gateway.local.example.json and fill it in)
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SERVER_PORT = Number(process.env.PORT) || 3001;
const cfgFile = path.join(ROOT, 'gateway.local.json');
if (!fs.existsSync(cfgFile)) {
  console.error('Missing gateway.local.json. Copy gateway.local.example.json to gateway.local.json and fill in the password from the app.');
  process.exit(1);
}
const cfg = JSON.parse(fs.readFileSync(cfgFile, 'utf8'));
// Laptop side of the tunnel (cfg.url's port, default 18080: 8080 is often reserved on Windows) → the app's port 8080.
const url = cfg.url || 'http://127.0.0.1:18080';
const localPort = new URL(url).port || '18080';
const devicePort = String(cfg.devicePort || 8080);
const auth = 'Basic ' + Buffer.from(`${cfg.user}:${cfg.pass}`).toString('base64');

const adb = (...args) => execFileSync('adb', args, { encoding: 'utf8' }).trim();

async function main() {
  const devices = adb('devices').split('\n').slice(1).filter((l) => /\tdevice$/.test(l));
  if (!devices.length) throw new Error('No phone found. Plug in the USB cable, enable USB debugging and tap "Allow" on the phone.');
  console.log('Phone:', devices[0].split('\t')[0]);

  adb('forward', `tcp:${localPort}`, `tcp:${devicePort}`); // laptop -> phone API
  adb('reverse', `tcp:${SERVER_PORT}`, `tcp:${SERVER_PORT}`); // phone -> laptop webhook
  console.log(`USB tunnels: laptop:${localPort} -> phone:${devicePort} (gateway API), phone:${SERVER_PORT} -> laptop (Bijli Guard)`);

  const health = await fetch(`${url}/health`, { headers: { authorization: auth } });
  console.log('Gateway health:', health.status, (await health.text()).slice(0, 200));
  if (health.status === 401) throw new Error('Wrong username/password in gateway.local.json');

  const hookUrl = `http://127.0.0.1:${SERVER_PORT}/api/sms/incoming`;
  const list = await fetch(`${url}/webhooks`, { headers: { authorization: auth } });
  const hooks = list.ok ? await list.json() : [];
  if (Array.isArray(hooks) && hooks.some((h) => h.url === hookUrl && h.event === 'sms:received')) {
    console.log('Webhook already registered:', hookUrl);
  } else {
    const res = await fetch(`${url}/webhooks`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: auth },
      body: JSON.stringify({ url: hookUrl, event: 'sms:received' }),
    });
    console.log('Webhook registration:', res.status, (await res.text()).slice(0, 200));
  }
  console.log('\nDone. Make sure gateway.local.json has "mode": "android", then restart the server.');
}

main().catch((err) => { console.error('FAILED:', err.message); process.exit(1); });
