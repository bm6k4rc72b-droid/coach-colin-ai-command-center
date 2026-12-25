// Sync, measured to the frame: the sound against the picture, and the mouth against the voice.
//   node scripts/sync.mjs film.mp4 --voice voice.wav [--max 1]        where the voice sits in the film's sound: the offset (cross-correlation
//       of the two loudness envelopes, 10 ms steps, within 1 s), measured at the start, middle and end, so a drift shows too
//   node scripts/sync.mjs film.mp4 --mouth 0.42,0.30,0.16,0.10 [--max 1]  the mouth box (x, y, width, height as shares of the frame):
//       how much the mouth area moves, frame by frame, against the film's own sound; the lag where they match best is the lip offset
// --max is in frames (default 1). Exit 2 when an offset or the drift is over --max. Positive = the sound is late.
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

const argv = process.argv.slice(2), film = argv[0];
const opt = k => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : undefined; };
if (!film || !fs.existsSync(film) || (!opt('voice') && !opt('mouth'))) { console.log('Usage: node scripts/sync.mjs film.mp4 --voice voice.wav | --mouth x,y,w,h [--max 1]'); process.exit(1); }
const pr = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=r_frame_rate', '-of', 'csv=p=0', film], { encoding: 'utf8' }).stdout.trim().split('/').map(Number);
const fps = Math.round(pr[0] / (pr[1] || 1)) || 30, maxF = +(opt('max') || 1), STEP = 0.01;
const envOf = (f, sr = 8000) => { const b = spawnSync('ffmpeg', ['-v', 'error', '-i', f, '-vn', '-af', 'aresample=async=1:first_pts=0', '-ac', '1', '-ar', String(sr), '-f', 'f32le', '-'], { maxBuffer: 1 << 30 }).stdout; const S = new Float32Array(b.buffer, b.byteOffset, Math.floor(b.length / 4)); const h = Math.round(sr * STEP), e = []; for (let i = 0; i + h <= S.length; i += h) { let s = 0; for (let k = 0; k < h; k++) s += S[i + k] * S[i + k]; e.push(Math.log10(s / h + 1e-9)); } return e; };
const onset = e => e.map((v, i) => i ? Math.max(0, v - e[i - 1]) : 0);   // rises only: syllables, hits
// best lag of b against a (in steps), within +-maxLag, over [from, to)
function lag(a, b, from, to, maxLag) {
  let best = -Infinity, bl = 0;
  for (let L = -maxLag; L <= maxLag; L++) { let s = 0, na = 0, nb = 0; for (let i = from; i < to; i++) { const j = i - L; if (j < 0 || j >= b.length || i >= a.length) continue; s += a[i] * b[j]; na += a[i] * a[i]; nb += b[j] * b[j]; } const c = s / Math.sqrt(na * nb + 1e-12); if (c > best) { best = c; bl = L; } }
  return { lag: bl, corr: best };
}
const fails = [];
if (opt('voice')) {
  const A = onset(envOf(film)), V = onset(envOf(opt('voice'))), N = Math.min(A.length, V.length + 100), third = Math.floor(N / 3);
  const parts = [[0, third], [third, 2 * third], [2 * third, N]].map(([f, t]) => lag(A, V, f, t, 100));
  console.log(`${film} against ${opt('voice')}:`);
  parts.forEach((p, i) => { const ms = p.lag * STEP * 1000, fr = ms / (1000 / fps); console.log(`  ${['start', 'middle', 'end'][i].padEnd(6)} voice ${ms >= 0 ? 'late' : 'early'} by ${Math.abs(ms).toFixed(0)} ms (${Math.abs(fr).toFixed(1)} frames), match ${p.corr.toFixed(2)}`); if (Math.abs(fr) > maxF) fails.push(`${['start', 'middle', 'end'][i]}: ${Math.abs(fr).toFixed(1)} frames off`); if (p.corr < 0.3) fails.push(`${['start', 'middle', 'end'][i]}: the voice is hard to find in the mix (match ${p.corr.toFixed(2)}): is it the right file?`); });
  const drift = (parts[2].lag - parts[0].lag) * STEP * fps; if (Math.abs(drift) > maxF) fails.push(`drifts ${drift.toFixed(1)} frames from start to end: a frame-rate or sample-rate mismatch`);
}
if (opt('mouth')) {
  const [x, y, w, h] = opt('mouth').split(',').map(Number);
  const W = 48, H = 32;
  const vf = `fps=${fps},crop=iw*${w}:ih*${h}:iw*${x}:ih*${y},scale=${W}:${H}:flags=area`;
  const raw = spawnSync('ffmpeg', ['-v', 'error', '-i', film, '-vf', vf, '-pix_fmt', 'gray', '-f', 'rawvideo', '-'], { maxBuffer: 1 << 30 }).stdout;
  const n = Math.floor(raw.length / (W * H)), mv = [0];
  for (let i = 1; i < n; i++) { let s = 0; for (let k = 0; k < W * H; k++) s += Math.abs(raw[i * W * H + k] - raw[(i - 1) * W * H + k]); mv.push(s / (W * H)); }
  // sound energy per frame, then the lag (in frames) where mouth movement and sound line up best
  const E = envOf(film), per = Math.round(1 / fps / STEP), snd = [];
  for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < per; k++) s += 10 ** (E[i * per + k] ?? -9); snd.push(Math.sqrt(s / per)); }
  const z = a => { const m = a.reduce((p, q) => p + q, 0) / a.length, sd = Math.sqrt(a.reduce((p, q) => p + (q - m) ** 2, 0) / a.length) || 1; return a.map(v => (v - m) / sd); };
  const r = lag(z(snd), z(mv), 0, n, Math.round(fps / 2));
  console.log(`${film}: mouth box ${opt('mouth')}: the sound is ${r.lag >= 0 ? 'late' : 'early'} by ${Math.abs(r.lag)} frame(s) against the mouth (match ${r.corr.toFixed(2)}).`);
  if (Math.abs(r.lag) > maxF) fails.push(`lip sync ${Math.abs(r.lag)} frames off`);
  if (r.corr < 0.2) fails.push(`the mouth barely follows the sound (match ${r.corr.toFixed(2)}): check the box, or the lip sync itself`);
}
if (fails.length) { fails.forEach(f => console.log('  - ' + f)); console.log(`Out of sync (more than ${maxF} frame). Shift the sound by the offset in the mix, or re-time the clip with fit.mjs; re-run until 0 or 1.`); process.exit(2); }
console.log(`In sync: within ${maxF} frame.`);
