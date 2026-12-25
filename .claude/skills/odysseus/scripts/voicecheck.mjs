// The voice-splice check: finds the faults a voice gets when it is cut into pieces, stretched and laid back to fit a picture, which
// loudness, silence and hit checks never hear (Ramayana Part 1, 2026-12-10: 18 speed jumps mid-sentence and 9 joins that played
// 90 ms of speech twice passed every other check; the maker heard them as "voice jitters").
//   node scripts/voicecheck.mjs voice.wav --fit fit.txt [--json out.json]
//     voice.wav: the fitted voice track alone (before music and effects). fit.txt: the ffmpeg filter that built it from pieces
//     (per piece: atrim=a:b ... atempo=s ... adelay=ms, as fitting scripts write it). The plan is exact; the sound is used only to
//     hear whether a join falls in a real pause.
//     OVERLAP: a piece starts inside source audio the piece before it already played (speech said twice).
//     SPEED JUMP: two pieces back to back at speeds more than 0.08x apart, with no pause of 80 ms+ in the track to hide the change.
//     SPEED: a piece slower than 0.9x or faster than 1.12x (reads as slow motion or chipmunk).
//   Exit 2 on any flag. Fix: cut each piece at the quietest point between words, one speed per line (or halves within 0.08x,
//   split only in a real pause), never overlap the cuts. Waveform matching cannot hear a repeat played at a different speed, so
//   without the plan this check refuses to guess (exit 1).
import fs from 'node:fs'; import { spawnSync } from 'node:child_process';
const a = process.argv.slice(2), opt = k => { const i = a.indexOf('--' + k); return i >= 0 ? a[i + 1] : null; };
const file = a[0], fit = opt('fit');
if (!file || !fs.existsSync(file) || !fit || !fs.existsSync(fit)) { console.log('usage: node voicecheck.mjs voice.wav --fit fit.txt [--json out.json] (the fit plan is needed: see the header)'); process.exit(1); }
const SR = 8000, raw = spawnSync('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 30 }).stdout;
const S = new Float32Array(raw.buffer, raw.byteOffset, Math.floor(raw.length / 4));
const rms = (i, n) => { let e = 0; for (let k = 0; k < n; k++) e += (S[i + k] || 0) ** 2; return e / n; };
let peak = 0; for (let i = 0; i + 80 < S.length; i += 80) peak = Math.max(peak, rms(i, 80));
// each piece is one ';'-separated chain; its speed is atempo=, rubberband=tempo= (2026-12-11, Ramayana P1 v4 voice), or 1 when the
// piece plays at its natural speed (no stretch filter at all)
const P = fs.readFileSync(fit, 'utf8').split(';').map(ch => {
  const t = ch.match(/atrim=([\d.]+):([\d.]+)/), d = ch.match(/adelay=(\d+)/); if (!t || !d) return null;
  const s = ch.match(/(?:atempo=|rubberband=tempo=)([\d.]+)/), sp = s ? +s[1] : 1;
  return { a: +t[1], b: +t[2], sp, at: +d[1] / 1000, len: (+t[2] - +t[1]) / sp };
}).filter(Boolean);
if (!P.length) { console.log('no pieces (atrim ... [atempo|rubberband tempo] ... adelay) found in ' + fit); process.exit(1); }
const flags = [];
P.forEach((p, i) => {
  if (p.sp < .9 || p.sp > 1.12) flags.push(['SPEED', p.at, `a piece plays at ${p.sp.toFixed(2)}x`]);
  const q = P[i - 1]; if (!q) return;
  if (p.a < q.b - .005) flags.push(['OVERLAP', p.at, `the piece repeats ${((q.b - p.a) * 1000).toFixed(0)} ms of source the piece before played`]);
  const gap = p.at - (q.at + q.len), j = Math.round(p.at * SR); let run = 0, best = 0;
  for (let k = Math.max(0, j - Math.round(.12 * SR)); k < j + Math.round(.12 * SR); k += 80) { if (rms(k, 80) < peak * 1e-3) { run += 80; best = Math.max(best, run); } else run = 0; }
  if (gap < .12 && best < .08 * SR && Math.abs(p.sp - q.sp) > .08) flags.push(['SPEED JUMP', p.at, `${q.sp.toFixed(2)}x -> ${p.sp.toFixed(2)}x with ${Math.max(0, gap * 1000).toFixed(0)} ms between and no pause to hide it`]);
});
flags.sort((x, y) => x[1] - y[1]);
for (const [k, t, w] of flags) console.log(`${k.padEnd(11)} ${t.toFixed(2)} s: ${w}`);
if (opt('json')) fs.writeFileSync(opt('json'), JSON.stringify({ file, pieces: P.length, flags: flags.map(([k, t, w]) => ({ kind: k, t: +t.toFixed(2), what: w })) }, null, 1));
console.log(flags.length ? `VOICE FAIL: ${flags.length} splice fault(s) in ${file}` : `VOICE PASS: ${P.length} pieces, no overlaps or speed jumps in ${file}`);
process.exit(flags.length ? 2 : 0);
