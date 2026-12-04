// Outbound SMS: simulator phones (SIM-*) get messages instantly; real numbers go to the
// Android "SMS Gateway" app (local server mode) one at a time, spaced out, with retries.

const isSim = (to) => /^SIM-/.test(to);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function createGateway(cfg, { onSim, onStatus }) {
  const queue = [];
  let busy = false;
  let lastOk = null;
  const auth = 'Basic ' + Buffer.from(`${cfg.user || ''}:${cfg.pass || ''}`).toString('base64');

  async function postAndroid(to, text) {
    const res = await fetch(`${cfg.url}/message`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: auth },
      body: JSON.stringify({ textMessage: { text }, phoneNumbers: [to] }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} ${(await res.text()).slice(0, 120)}`);
  }

  async function drain() {
    if (busy) return;
    busy = true;
    while (queue.length) {
      const job = queue.shift();
      let error = null;
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          await postAndroid(job.to, job.text);
          error = null;
          break;
        } catch (err) {
          error = err;
          await sleep(1000);
        }
      }
      lastOk = !error;
      onStatus(job.ref, error ? 'failed' : 'sent', error && error.message);
      await sleep(cfg.spacingMs || 1200);
    }
    busy = false;
  }

  return {
    mode: cfg.mode,
    send(to, text, ref) {
      if (isSim(to)) {
        onSim(to, text);
        onStatus(ref, 'sent');
      } else if (cfg.mode !== 'android') {
        onStatus(ref, 'skipped', 'simulator mode: real number not texted');
      } else {
        queue.push({ to, text, ref });
        drain();
      }
    },
    async health() {
      if (cfg.mode !== 'android') return { mode: 'sim', ok: true };
      try {
        const res = await fetch(`${cfg.url}/health`, { headers: { authorization: auth }, signal: AbortSignal.timeout(3000) });
        return { mode: 'android', ok: res.ok, queue: queue.length, lastOk };
      } catch (err) {
        return { mode: 'android', ok: false, queue: queue.length, lastOk, error: err.message };
      }
    },
  };
}

module.exports = { createGateway, isSim };
