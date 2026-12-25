// The sound of a finished film, measured, not judged by ear: is it mastered, does the bed sit right, is there air under every shot,
// do effects land often enough, and does anything clip.
//   node scripts/soundcheck.mjs film.mp4 [--voice | --no-voice] [--words film.mp4.transcript.json] [--for youtube|reels|tiktok|podcast]
//                                       [--json out.json] [--silent-ok]
//   With a voice (default when a transcript with words is found): the music and effects are BLENDED under it. Measured in the gaps
//     between words (where only the bed plays) against the words themselves: the bed sits 16 to 26 dB under the voice. Closer and it
//     fights the words; further and it has dropped out.
//   Without a voice (--no-voice): the music and effects LEAD. The bed must carry the master loudness itself, and never sag more
//     than 10 LU below it for over 2 s.
//   Always: integrated loudness within 1 LU of the platform target, true peak at or under its limit, no sample at full scale,
//     no digital silence (under -60 dBFS for over 0.25 s: add room tone or air), sound hits (effects, accents) at least 4 per 10 s.
//   node scripts/soundcheck.mjs --effects effects.wav --against voice.wav      each effect's peak against this voice, before the mix:
//     refused at over 1.5 dB above the voice (it shouts) or over 22 dB below it (nobody hears it). Aim: clicks and foley 14 under,
//     whooshes 12 under, impacts 8 under, one joke hit 3 under. Levels from kurbaitaev/ghost-editor (MIT).
//   node scripts/soundcheck.mjs film.mp4 --like reference.wav [--tilt 6]       tonal balance against a track the maker likes the sound of:
//     how the energy is shared between sub, bass, low mids, mids, presence and air, with the level taken out. A band more than --tilt dB
//     from the reference is refused with which way to move it. The reference is only measured, never copied. Idea: fadelabs/phantom.
//   node scripts/soundcheck.mjs test                                           self-test of --like on sounds made in code
// Exit 2 on any failure, a file with no sound track included (--silent-ok: silent on purpose, exit 0). Exit 1: no file. Needs ffmpeg.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const argv = process.argv.slice(2);
const file = argv.find(a => !a.startsWith('--') && !['--words', '--for', '--json', '--like', '--tilt'].includes(argv[argv.indexOf(a) - 1]));
const opt = k => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : undefined; };
if (argv[0] === 'test') {
  // self-test of --like on sounds made here: noise with a known tilt, written as WAV
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'soundcheck test ')), W = n => path.join(tmp, n), fails = [], ok = (name, c) => { if (!c) fails.push(name); console.log((c ? 'ok   ' : 'FAIL ') + name); };
  const wav = (name, fn, sr = 32000, sec = 4) => { const n = sr * sec, b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, fn(i, sr))) * 32767), 44 + i * 2); fs.writeFileSync(W(name), b); return W(name); };
  let seed = 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 - 0.5; };
  const noise = Array.from({ length: 32000 * 4 }, () => rnd()); let y = 0; const soft = noise.map(v => (y += 0.25 * (v - y)) * 0.8);
  const base = wav('base.wav', i => soft[i]), quiet = wav('quiet.wav', i => soft[i] * 0.3), boomy = wav('boomy.wav', (i, sr) => soft[i] * 0.5 + 0.45 * Math.sin(2 * Math.PI * 110 * i / sr)), dull = wav('dull.wav', (() => { let z = 0; return i => (z += 0.03 * (soft[i] - z)) * 2; })());
  const me = fileURLToPath(import.meta.url), run = (...a) => { const r = spawnSync(process.execPath, [me, ...a], { encoding: 'utf8' }); return { status: r.status, out: (r.stdout + r.stderr).trim() }; };
  let r = run(base, '--like', base); ok('--like: a track against itself passes with every band at 0 dB', r.status === 0 && /TONE OK/.test(r.out) && !/[1-9]\.\d dB/.test(r.out.replace(/limit \d+(\.\d+)? dB/, '')));
  r = run(quiet, '--like', base); ok('--like: the same track turned down 10 dB still passes (balance, not level)', r.status === 0 && /TONE OK/.test(r.out));
  r = run(boomy, '--like', base); ok('--like: planted fault, a 110 Hz boom is refused and named as too much bass', r.status === 2 && /REFUSED\s+bass.*more/.test(r.out) && /60-250 Hz/.test(r.out));
  r = run(dull, '--like', base); ok('--like: a dull copy is refused for too little presence or air', r.status === 2 && /REFUSED\s+(presence|air).*less/.test(r.out));
  r = run(boomy, '--like', base, '--tilt', '40'); ok('--like: a wider --tilt lets the boom through, and says the limit', r.status === 0 && /limit 40 dB/.test(r.out));
  r = run(base, '--like', W('nothere.wav')); ok('--like: a reference that is not there is refused in one line', r.status === 1 && /not found/i.test(r.out) && r.out.split('\n').length === 1);
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(fails.length ? `soundcheck self-test: ${fails.length} failed` : 'soundcheck self-test: ok'); process.exit(fails.length ? 1 : 0);
}
if (opt('like')) {
  // tonal balance against a reference track: how the energy is shared between six bands, level taken out
  const ref = opt('like'), tilt = opt('tilt') === undefined ? 6 : +opt('tilt');
  if (!file || !fs.existsSync(file)) { console.error('node scripts/soundcheck.mjs film.mp4 --like reference.wav [--tilt 6]: the film was not found' + (file ? ': ' + file : '')); process.exit(1); }
  if (!fs.existsSync(ref)) { console.error('Reference not found: ' + ref); process.exit(1); }
  if (!(tilt > 0)) { console.error('--tilt must be a number of dB above 0, not "' + opt('tilt') + '".'); process.exit(1); }
  const BANDS = [['sub', 20, 60], ['bass', 60, 250], ['low mids', 250, 500], ['mids', 500, 2000], ['presence', 2000, 6000], ['air', 6000, 16000]], SR = 32000, N = 4096;
  const fft = (re, im) => { const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
    for (let len = 2; len <= n; len <<= 1) { const a = -2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a); for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let k = 0; k < len / 2; k++) { const p = i + k, q = p + len / 2, xr = re[q] * cr - im[q] * ci, xi = re[q] * ci + im[q] * cr; re[q] = re[p] - xr; im[q] = im[p] - xi; re[p] += xr; im[p] += xi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } } } };
  const share = f => {
    const r = spawnSync('ffmpeg', ['-v', 'error', '-i', f, '-vn', '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 30 }), n = r.stdout.length >> 2;
    if (n < N) { console.error(`No sound to measure in ${f} (it needs at least ${(N / SR).toFixed(2)} s).`); process.exit(1); }
    const e = BANDS.map(() => 0), re = new Float64Array(N), im = new Float64Array(N);
    for (let o = 0; o + N <= n; o += N / 2) { for (let i = 0; i < N; i++) { re[i] = r.stdout.readFloatLE((o + i) * 4) * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N)); im[i] = 0; } fft(re, im);
      for (let k = 1; k < N / 2; k++) { const hz = k * SR / N, b = BANDS.findIndex(B => hz >= B[1] && hz < B[2]); if (b >= 0) e[b] += re[k] * re[k] + im[k] * im[k]; } }
    const total = e.reduce((a, v) => a + v, 0) || 1e-30; return { abs: e.map(v => 10 * Math.log10(v + 1e-30)), rel: e.map(v => 10 * Math.log10(v / total + 1e-12)) };
  };
  const A = share(file), B = share(ref); let bad = 0;
  // the level is taken out with the middle band difference, so one boosted band reads as that band up, not as every other band down
  const there = BANDS.map((_, i) => A.rel[i] >= -50 || B.rel[i] >= -50), ds = BANDS.map((_, i) => A.abs[i] - B.abs[i]).filter((_, i) => there[i]).sort((x, y) => x - y), mid = ds.length ? (ds[(ds.length - 1) >> 1] + ds[ds.length >> 1]) / 2 : 0;
  console.log(`${file} against ${ref}: each band against the reference (overall level taken out; limit ${tilt} dB)`);
  BANDS.forEach(([name, lo, hi], i) => {
    if (!there[i]) { console.log(`  -        ${name.padEnd(9)} nothing there in either`); return; }
    const d = A.abs[i] - B.abs[i] - mid, off = Math.abs(d) > tilt; if (off) bad++;
    console.log(`  ${off ? 'REFUSED' : 'ok     '}  ${name.padEnd(9)} ${(d >= 0 ? '+' : '') + d.toFixed(1)} dB${off ? `: ${d > 0 ? 'more' : 'less'} ${name} than the reference; ${d > 0 ? 'cut' : 'lift'} around ${lo}-${hi} Hz, or pass a wider --tilt if it is meant` : ''}`);
  });
  console.log(bad ? `TONE: ${bad} band${bad > 1 ? 's' : ''} away from the reference.` : 'TONE OK: the balance matches the reference.'); process.exit(bad ? 2 : 0);
}
if (opt('effects')) {
  const fx = opt('effects'), vo = opt('against'); if (!vo || !fs.existsSync(fx) || !fs.existsSync(vo)) { console.error('node scripts/soundcheck.mjs --effects effects.wav --against voice.wav (the effects track alone, and the voice alone)'); process.exit(1); }
  const peaks = f => { const r = spawnSync('ffmpeg', ['-v', 'error', '-i', f, '-vn', '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], { maxBuffer: 1 << 30 }); const n = r.stdout.length >> 2, out = []; for (let i = 0; i + 800 <= n; i += 800) { let m = 0; for (let k = 0; k < 800; k++) m = Math.max(m, Math.abs(r.stdout.readFloatLE((i + k) * 4))); out.push(20 * Math.log10(m + 1e-6)); } return out; }; // 50 ms steps
  const v = peaks(vo).filter(x => x > -45).sort((a, b) => a - b), e = peaks(fx); if (v.length < 10) { console.error(`No voice heard in ${vo}`); process.exit(1); }
  const voice = v[Math.floor(v.length * 0.95)], hits = []; let on = null;
  e.forEach((x, i) => { if (x > -60) { if (!on || x > on.last + 12) hits.push(on = { t: i * 0.05, peak: x }); on.peak = Math.max(on.peak, x); on.last = x; } else on = null; }); // a new effect: sound after silence, or a jump of 12 dB
  const rows = hits.map(h => ({ t: h.t, d: h.peak - voice })), bad = rows.filter(h => h.d > 1.5 || h.d < -22);
  bad.forEach(h => console.log(`REFUSED ${h.t.toFixed(2)} s: ${h.d > 0 ? h.d.toFixed(1) + ' dB over the voice: turn it down' : (-h.d).toFixed(1) + ' dB under the voice: nobody will hear it'}`));
  const s = rows.map(h => h.d).sort((a, b) => a - b); console.log(`${rows.length} effects against a voice peaking at ${voice.toFixed(1)} dB${rows.length ? `: from ${s[0].toFixed(0)} to ${s.at(-1).toFixed(0)} dB of it, middle ${s[s.length >> 1].toFixed(0)}` : ''}. ${bad.length} to fix.`); process.exit(bad.length || !rows.length ? 2 : 0);
}
if (!file || !fs.existsSync(file)) { console.error('Usage: node scripts/soundcheck.mjs film.mp4 [--voice|--no-voice] [--words transcript.json] [--for youtube]'); process.exit(1); }
const TARGET = { youtube: [-14, -1], reels: [-14, -1], tiktok: [-14, -1], shorts: [-14, -1], podcast: [-16, -1], broadcast: [-23, -1] }[opt('for') || 'youtube'] || [-14, -1];

// 1. loudness: integrated, range, true peak, and momentary loudness every 100 ms
const eb = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-vn', '-af', 'ebur128=peak=true:framelog=verbose', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 1 << 28 });
const log = eb.stderr || '';
if (!/Stream.*Audio/.test(log)) { if (argv.includes('--silent-ok')) { console.log(`${file}: no sound track, silent on purpose (--silent-ok).`); process.exit(0); } console.log(`${file}: no sound track. FAIL: a film with no sound is not passed; pass --silent-ok only when it is silent on purpose.`); process.exit(2); }
const sum = log.slice(log.lastIndexOf('Summary:'));
const num = re => { const m = sum.match(re); return m ? +m[1] : NaN; };
const I = num(/I:\s+(-?[\d.]+) LUFS/), LRA = num(/LRA:\s+(-?[\d.]+) LU/), TP = num(/Peak:\s+(-?[\d.]+) dBFS/);
const mom = [];
for (const m of log.matchAll(/t:\s*([\d.]+)\s+TARGET:[^M]*M:\s*(-?[\d.]+|-inf)/g)) mom.push([+m[1], m[2] === '-inf' ? -120 : +m[2]]);

// 2. raw samples (mono, 8 kHz is enough for level, silence and hits) for silence, clipping and onsets
const raw = spawnSync('ffmpeg', ['-v', 'error', '-i', file, '-vn', '-af', 'aresample=async=1:first_pts=0', '-ac', '1', '-ar', '8000', '-f', 'f32le', '-'], { maxBuffer: 1 << 30 }).stdout;
const S = new Float32Array(raw.buffer, raw.byteOffset, Math.floor(raw.length / 4)), SR = 8000, dur = S.length / SR;
const full = spawnSync('ffmpeg', ['-v', 'error', '-i', file, '-vn', '-af', 'aresample=async=1:first_pts=0', '-f', 's16le', '-'], { maxBuffer: 1 << 30 }).stdout;
let clipped = 0; for (let i = 0; i + 1 < full.length; i += 2) { const v = full.readInt16LE(i); if (v >= 32766 || v <= -32767) clipped++; }
const hop = 400;   // 50 ms
const env = []; for (let i = 0; i + hop <= S.length; i += hop) { let s = 0; for (let k = 0; k < hop; k++) s += S[i + k] * S[i + k]; env.push(10 * Math.log10(s / hop + 1e-12)); }
let run = 0, worstSilence = 0, silenceAt = 0;
env.forEach((v, i) => { if (v < -60) { run++; if (run > worstSilence) { worstSilence = run; silenceAt = (i - run + 1) * hop / SR; } } else run = 0; });
worstSilence *= hop / SR;
// hits: a rise of 8 dB over the last 150 ms, at least 250 ms apart, loud enough to hear
const hits = []; for (let i = 3; i < env.length; i++) { const before = Math.max(env[i - 3], env[i - 2], env[i - 1]); if (env[i] > -45 && env[i] - before >= 8 && (!hits.length || i * hop / SR - hits.at(-1) >= 0.25)) hits.push(i * hop / SR); }
const hitsPer10 = hits.length / dur * 10;

// 3. the bed against the voice: momentary loudness inside words versus inside the gaps between words
let words = null; const wf = opt('words') || (fs.existsSync(file + '.transcript.json') ? file + '.transcript.json' : null);
// word times: transcript.mjs JSON ({words:[{start,end}]}), whisper-style [{start,end}], or a words.js (window.WORDS=[{w,s,e}])
if (wf) { try { const t = fs.readFileSync(wf, 'utf8'); const j = JSON.parse(t.slice(t.search(/[[{]/)).replace(/;s*$/, '')); words = (j.words || j.WORDS || j).map(w => [+(w.start ?? w.s), +(w.end ?? w.e)]).filter(([a, b]) => isFinite(a) && isFinite(b)); } catch { words = null; } }
const voiced = argv.includes('--no-voice') ? false : argv.includes('--voice') || !!(words && words.length);
const res = [];
const add = (name, ok, val, want) => res.push({ name, ok, val, want });
add('integrated loudness LUFS', Math.abs(I - TARGET[0]) <= 1, I, `${TARGET[0]} ± 1`);
add('true peak dBTP', TP <= TARGET[1], TP, `<= ${TARGET[1]}`);
add('samples at full scale', clipped === 0, clipped, '0');
add('longest digital silence s', worstSilence <= 0.25, +worstSilence.toFixed(2), `<= 0.25 (room tone or air under every shot)${worstSilence > 0.25 ? `, at ${silenceAt.toFixed(1)} s` : ''}`);
add('sound hits per 10 s', hitsPer10 >= 4, +hitsPer10.toFixed(1), '>= 4 (about 8 in a busy cartoon)');
const at = t => { let lo = 0, hi = mom.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (mom[m][0] < t) lo = m + 1; else hi = m; } return mom[lo]?.[1] ?? -120; };
if (voiced) {
  if (!words || words.length < 5) add('bed under the voice dB', false, null, 'needs word times: run transcript.mjs film.mp4 script.txt first, or pass --words');
  else {
    // level in 25 ms steps straight from the samples: a word's loudest part against the quietest middle of each gap
    const lv = (t0, t1) => { const out = []; for (let t = t0; t + 0.025 <= t1; t += 0.025) { const i0 = Math.floor(t * SR), n = Math.floor(0.025 * SR); let e = 0; for (let k = 0; k < n; k++) e += (S[i0 + k] || 0) ** 2; out.push(10 * Math.log10(e / n + 1e-12)); } return out; };
    const inWord = [], inGap = [];
    words.forEach(([a, b]) => { const l = lv(a, b); if (l.length) inWord.push(Math.max(...l)); });
    for (let i = 1; i < words.length; i++) { const g0 = words[i - 1][1] + 0.06, g1 = words[i][0] - 0.06; if (g1 - g0 >= 0.1) { const l = lv(g0, g1); if (l.length) inGap.push(Math.min(...l)); } }
    const med = a => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
    if (inGap.length < 3) add('bed under the voice dB', true, null, 'too few gaps between words to measure (the bed is never alone)');
    else { const d = med(inWord) - med(inGap); add('bed under the voice dB', d >= 16 && d <= 26, +d.toFixed(1), '16 to 26 (blended: heard, never fighting the words)'); }
  }
} else {
  let sag = 0, worst = 0; for (const [, v] of mom) { if (v < I - 10) { sag += 0.1; worst = Math.max(worst, sag); } else sag = 0; }
  add('longest sag below the master s', worst <= 2, +worst.toFixed(1), '<= 2 (no voice: the music and effects lead)');
}
console.log(`${file}: ${dur.toFixed(1)} s, ${voiced ? 'with a voice: the bed is blended under it' : 'no voice: the bed leads'}. Loudness range ${LRA} LU.`);
let fails = 0;
for (const r of res) { if (!r.ok) fails++; console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name.padEnd(30)} ${String(r.val ?? '-').padStart(7)}   (target ${r.want})`); }
if (fails) console.log('\nFix: master with mix.mjs (loudness and peaks), lay room tone or air under every shot, add the small sounds the picture shows (footsteps, cloth, doors, set-downs) and an accent on each move; with a voice, keep the bed 16 to 26 dB down.');
if (opt('json')) fs.writeFileSync(opt('json'), JSON.stringify({ file, voiced, I, TP, LRA, hits: hits.map(h => +h.toFixed(2)), results: res }, null, 1));
process.exit(fails ? 2 : 0);
