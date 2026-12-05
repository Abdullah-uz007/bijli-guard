// Screen + microphone recorder for the demo video (dev tool, not part of the product).
// Usage: node scripts/record.js   then open http://localhost:3001/?present and press Enter.
// Present mode calls /start and /stop here; ffmpeg writes recordings/take-<time>.mkv (MKV survives a crash).
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const OUT_DIR = path.join(__dirname, '..', 'recordings');
const MIC = process.env.MIC || 'Microphone (Realtek(R) Audio)';
const PORT = Number(process.env.REC_PORT) || 3005;
fs.mkdirSync(OUT_DIR, { recursive: true });

let ff = null;
let file = null;

function start() {
  if (ff) return file;
  file = path.join(OUT_DIR, `take-${new Date().toISOString().replace(/[:.]/g, '-')}.mkv`);
  ff = spawn('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-f', 'gdigrab', '-framerate', '30', '-draw_mouse', '0', '-i', 'desktop',
    '-f', 'dshow', '-i', `audio=${MIC}`,
    '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '18', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '192k', file,
  ], { stdio: ['pipe', 'inherit', 'inherit'] });
  ff.on('exit', (code) => { console.log(`recording stopped (${code}): ${file}`); ff = null; });
  console.log(`recording: ${file}`);
  return file;
}

function stop() {
  if (ff) ff.stdin.write('q'); // graceful stop so the file is finalised
}

http.createServer((req, res) => {
  res.setHeader('access-control-allow-origin', '*');
  res.setHeader('content-type', 'application/json');
  if (req.url === '/start') return res.end(JSON.stringify({ ok: true, file: start() }));
  if (req.url === '/stop') { stop(); return res.end(JSON.stringify({ ok: true, file })); }
  if (req.url === '/status') return res.end(JSON.stringify({ recording: !!ff, file, mic: MIC }));
  res.statusCode = 404;
  res.end('{}');
}).listen(PORT, () => console.log(`recorder ready on http://localhost:${PORT} (mic: ${MIC})`));
