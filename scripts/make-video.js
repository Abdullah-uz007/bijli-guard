// Builds the final demo video from take 1 + the demo reel (dev tool for the submission video).
// Usage: node scripts/make-video.js <take1.mkv> <reel.mkv> <out.mp4>
//   Part A: take 1 from the start to "Each mark is a home…" (picture frozen while the sentence finishes)
//   Part B: the reel's picture (found via its black sync frame) under take 1's narration of the demo lines
//   Part C: take 1 from the jugaad slide to the end
const { execFileSync, spawnSync } = require('child_process');

const [take1, reel, out] = process.argv.slice(2);
if (!take1 || !reel || !out) { console.error('usage: node scripts/make-video.js take1.mkv reel.mkv out.mp4'); process.exit(1); }

const A_VIDEO_END = 197.4; // last frame showing "Each mark is a home…"
const A_AUDIO_END = 202.7; // the sentence ends here
const C_START = 468.65; // jugaad slide
// Narration for the reel's eight scenes: [start, end] in take 1 (0.15 s before / 0.25 s after the speech).
const CHUNKS = [[203.05, 214.55], [215.05, 223.55], [224.05, 229.95], [230.65, 236.15],
  [236.85, 249.05], [258.95, 264.95], [447.75, 457.95], [458.55, 468.65]];
const REEL_LEN = CHUNKS.reduce((s, [a, b]) => s + (b - a), 0);

// t = 0 of the reel is the end of its black sync frame.
const probe = spawnSync('ffmpeg', ['-hide_banner', '-i', reel, '-an', '-vf', 'blackdetect=d=0.3:pix_th=0.05', '-f', 'null', '-'], { encoding: 'utf8' });
const blackEnd = Number((/black_end:([0-9.]+)/.exec(probe.stderr) || [])[1]);
if (Number.isNaN(blackEnd)) throw new Error('sync frame not found in the reel');
console.log(`reel sync at ${blackEnd}s, reel length ${REEL_LEN.toFixed(2)}s`);

const V = 'fps=30,scale=1920:1200,setsar=1,format=yuv420p';
const fade = (d) => `afade=t=in:d=0.04,afade=t=out:st=${(d - 0.04).toFixed(3)}:d=0.04`;
const parts = [];
// Part A video (+ freeze) and audio
parts.push(`[0:v]trim=0:${A_VIDEO_END},setpts=PTS-STARTPTS,${V},tpad=stop_mode=clone:stop_duration=${(A_AUDIO_END - A_VIDEO_END).toFixed(2)}[va]`);
parts.push(`[0:a]atrim=0:${A_AUDIO_END},asetpts=PTS-STARTPTS,aresample=48000,${fade(A_AUDIO_END)}[aa]`);
// Part B video from the reel, audio from take 1 chunks
parts.push(`[1:v]trim=${blackEnd}:${(blackEnd + REEL_LEN).toFixed(3)},setpts=PTS-STARTPTS,${V}[vb]`);
CHUNKS.forEach(([s, e], i) => parts.push(`[0:a]atrim=${s}:${e},asetpts=PTS-STARTPTS,aresample=48000,${fade(e - s)}[ab${i}]`));
parts.push(`${CHUNKS.map((_, i) => `[ab${i}]`).join('')}concat=n=${CHUNKS.length}:v=0:a=1[ab]`);
// Part C
parts.push(`[0:v]trim=start=${C_START},setpts=PTS-STARTPTS,${V}[vc]`);
parts.push(`[0:a]atrim=start=${C_START},asetpts=PTS-STARTPTS,aresample=48000,afade=t=in:d=0.04[ac]`);
// Join, then clean the voice: rumble cut, light noise reduction, broadcast loudness, soft fades
parts.push('[va][aa][vb][ab][vc][ac]concat=n=3:v=1:a=1[v][a0]');
parts.push('[a0]highpass=f=80,afftdn=nf=-25,loudnorm=I=-16:LRA=11:TP=-1.5,afade=t=in:d=0.4[a]');

execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', take1, '-i', reel,
  '-filter_complex', parts.join(';'), '-map', '[v]', '-map', '[a]',
  '-c:v', 'libx264', '-preset', 'medium', '-crf', '21', '-pix_fmt', 'yuv420p',
  '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-movflags', '+faststart', out], { stdio: 'inherit' });
console.log(`written ${out}`);
