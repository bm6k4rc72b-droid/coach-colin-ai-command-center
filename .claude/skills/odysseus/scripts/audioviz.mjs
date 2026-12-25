#!/usr/bin/env node
// A music-reactive 3D visualiser, filmed exactly. Live visualisers read a Web Audio AnalyserNode in real time, so a screen
// recording drifts and differs on every run. Here the song is analysed once, offline, into per-frame features, and the
// visualiser draws frame t from frame t's features: the same song gives the same film, and any frame can be drawn alone.
//   node scripts/audioviz.mjs analyse song.wav|mp3 [--fps 30] [--out song.features.json]
//        decodes to mono 44.1 kHz float (WAV is read directly; mp3, flac, ogg and the rest need ffmpeg) and writes per frame:
//        rms; the six bands sub, bass, low-mid, mid, high, air (an FFT of a 2048-sample Blackman window centred on the frame,
//        bytes like AnalyserNode.getByteFrequencyData: -100 to -30 dB mapped to 0..1), cut on phase-viz's own band edges
//        (5% and 35% of the bins) with one split inside each of its three bands; the three phase-viz bands themselves;
//        spectral flux; onsets; tempo and beat times. Each comes raw and smoothed with phase-viz's smoothing
//        (smoothingTimeConstant 0.75 per 60 Hz frame = attack and release of 57.9 ms, the same at any --fps).
//   node scripts/audioviz.mjs make song.features.json --out <folder> [--look neon|minimal|glitch|organic] [--seconds auto]
//        [--size 1080x1920] [--seed 1] [--palette "#particle,#accent[,#background]"] [--intensity 1.35] [--camera 1]
//        [--faithful yes] [--interactive yes]
//        writes <folder>/film.html: phase-viz's 3D scene (its particle and post shaders read from vendor/phase-viz, its scene
//        code ported) with the AnalyserNode replaced by a feature reader. By default a film grade sits on top, so it reads on
//        a phone: a key and a fill light with about 0.3 ambient (solid shapes between hits), the key and the vignette flashing on
//        each detected beat, half the particle speckle at 1.35x the size, scanlines off, the RGB split only on transients,
//        and a palette-tinted vignette instead of flat black.
//        --faithful yes keeps phase-viz's own look exactly. window.film = { seconds, ready, draw(t) } is
//        deterministic and seekable; film.params lists look, palette, intensity, camera motion, seed and grade (all live) and
//        film.set({ name: value }) changes them. --interactive yes also embeds the song and a Play button that drives the
//        same scene from a live AnalyserNode, as the original does (move the mouse over the page for the settings panel).
//        Prints the render.mjs command, the ffmpeg line that puts the song back under the picture, and a CRF 20 re-encode.
//   node scripts/audioviz.mjs test        self-check on synthetic audio (no network, no ffmpeg; the browser part skips if
//                                          no browser starts)
// Built from: 7g3n/phase-viz (MIT), bundled at vendor/phase-viz; features analysed offline so films are exact
// (its live analyser settings, band edges, smoothing, transient rule, presets, particle shader, post shader and scene motion).
// Hit detection: the rise rule of cues.mjs (a jump in dB over the last few ms of level) refines each onset to the
// millisecond; cues.mjs and sounddesign.mjs keep it inline in their command code, so it is restated here, not imported.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { threePath, findThree, THREE_MISSING } from './three-path.mjs';

class Refuse extends Error { constructor(m, exit = 1) { super(m); this.exit = exit } }
const fail = m => { throw new Refuse(m) };
const here = path.dirname(fileURLToPath(import.meta.url));
export const VENDOR = path.join(here, '..', 'vendor', 'phase-viz');
export const THREE_FILE = threePath();

// ---------- phase-viz's analyser, as its live 3D view sets it (src/ui/VisualizerCanvas.tsx) ----------
export const SR = 44100, N = 2048, BINS = N / 2, MIN_DB = -100, MAX_DB = -30; // AnalyserNode defaults for the dB range
export const LIVE_SMOOTHING = 0.75;                                              // analyser.smoothingTimeConstant, per call
export const TAU = -1 / (60 * Math.log(LIVE_SMOOTHING));                         // per 60 Hz frame -> 0.0579 s, attack = release
// phase-viz's three bands: bass = bins [0, 5%), mid = [5%, 35%), high = [35%, 100%) of the 1024 bins (0-1.1 kHz, 1.1-7.7 kHz,
// 7.7-22 kHz at 44.1 kHz). The six bands split each of them once, so sub+bass, low-mid+mid and high+air are phase-viz's three.
const E_BASS = Math.max(1, Math.floor(BINS * 0.05)), E_MID = Math.max(E_BASS + 1, Math.floor(BINS * 0.35));
const hz = b => Math.round(b * SR / N);
export const BANDS = { sub: [0, 4], bass: [4, E_BASS], lowmid: [E_BASS, 116], mid: [116, E_MID], high: [E_MID, 698], air: [698, BINS] };
export const PV_BANDS = { bass: [0, E_BASS], mid: [E_BASS, E_MID], high: [E_MID, BINS] };

// phase-viz's presets (src/visual/presets.ts), as data; the self-test checks them against the bundled file
export const PRESETS = {
  minimal: { label: 'Minimal Geometry', particleCount: 9000, background: '#050505', particle: '#ffffff', accent: '#cccccc', rgbSplit: false, glitch: false, scanlines: false, particleSize: 0.36, geometryMode: 'sphere' },
  neon: { label: 'Neon Particle Storm', particleCount: 22000, background: '#000510', particle: '#00ffff', accent: '#ff00ff', rgbSplit: true, glitch: false, scanlines: false, particleSize: 0.34, geometryMode: 'particles' },
  glitch: { label: 'Glitch Industrial', particleCount: 24000, background: '#000000', particle: '#ff3300', accent: '#00ff44', rgbSplit: true, glitch: true, scanlines: true, particleSize: 0.38, geometryMode: 'wave' },
  organic: { label: 'Ambient Organic', particleCount: 22000, background: '#020810', particle: '#44aaff', accent: '#88ffcc', rgbSplit: false, glitch: false, scanlines: false, particleSize: 0.32, geometryMode: 'torus' },
};

// ---------- small maths ----------
const twiddles = {};
function fft(re, im) { // in place, radix 2
  const n = re.length; let tw = twiddles[n];
  if (!tw) { tw = twiddles[n] = { c: new Float64Array(n / 2), s: new Float64Array(n / 2) }; for (let i = 0; i < n / 2; i++) { tw.c[i] = Math.cos(2 * Math.PI * i / n); tw.s[i] = -Math.sin(2 * Math.PI * i / n) } }
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t } }
  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1, step = n / len;
    for (let i = 0; i < n; i += len) for (let k = 0; k < half; k++) {
      const wr = tw.c[k * step], wi = tw.s[k * step], a = i + k, b = a + half;
      const vr = re[b] * wr - im[b] * wi, vi = re[b] * wi + im[b] * wr;
      re[b] = re[a] - vr; im[b] = im[a] - vi; re[a] += vr; im[a] += vi;
    }
  }
}
// the Web Audio spec's Blackman window (alpha 0.16), as AnalyserNode uses
const blackman = n => Float64Array.from({ length: n }, (_, i) => 0.42 - 0.5 * Math.cos(2 * Math.PI * i / n) + 0.08 * Math.cos(4 * Math.PI * i / n));
const hann = n => Float64Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n));
const r4 = v => Math.round(v * 1e4) / 1e4;
// one-pole smoothing with its own attack (rising) and release (falling) time constants in seconds:
// y += (1 - exp(-1 / (fps * tau))) * (x - y). With tau = TAU at 60 fps the factor kept is exactly 0.75, phase-viz's.
export function smooth(x, fps, attack = TAU, release = TAU) {
  const ka = Math.exp(-1 / (fps * attack)), kr = Math.exp(-1 / (fps * release)), y = new Float64Array(x.length); let p = 0;
  for (let i = 0; i < x.length; i++) { const k = x[i] > p ? ka : kr; p = k * p + (1 - k) * x[i]; y[i] = p }
  return y;
}
// AnalyserNode.getByteFrequencyData for one magnitude: dB, mapped from [-100, -30] to 0..255, floored; returned as 0..1
const byte = m => { if (!(m > 0)) return 0; const d = 20 * Math.log10(m), b = Math.floor(255 * (d - MIN_DB) / (MAX_DB - MIN_DB)); return Math.max(0, Math.min(255, b)) / 255 };

// ---------- reading the song ----------
// WAV is read here (PCM 8/16/24/32 or float 32/64, any channels); anything else goes through ffmpeg
export function readWav(buf) {
  if (buf.length < 44 || buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') return null;
  let fmt = null, data = null;
  for (let o = 12; o + 8 <= buf.length;) { const id = buf.toString('ascii', o, o + 4), len = buf.readUInt32LE(o + 4); if (id === 'fmt ') fmt = o + 8; if (id === 'data') data = [o + 8, Math.min(len, buf.length - o - 8)]; o += 8 + len + (len & 1) }
  if (fmt === null || !data) return null;
  let format = buf.readUInt16LE(fmt); const ch = buf.readUInt16LE(fmt + 2), rate = buf.readUInt32LE(fmt + 4), bits = buf.readUInt16LE(fmt + 14);
  if (format === 0xfffe) format = buf.readUInt16LE(fmt + 24);
  const bps = bits / 8, frames = Math.floor(data[1] / (bps * ch)); if (!ch || !rate || !frames) return null;
  const rd = format === 3 ? (bits === 32 ? o => buf.readFloatLE(o) : bits === 64 ? o => buf.readDoubleLE(o) : null)
    : format === 1 ? (bits === 16 ? o => buf.readInt16LE(o) / 32768 : bits === 24 ? o => buf.readIntLE(o, 3) / 8388608 : bits === 32 ? o => buf.readInt32LE(o) / 2147483648 : bits === 8 ? o => (buf[o] - 128) / 128 : null) : null;
  if (!rd) return null;
  const out = new Float32Array(frames);
  for (let i = 0; i < frames; i++) { let s = 0; for (let c = 0; c < ch; c++) s += rd(data[0] + (i * ch + c) * bps); out[i] = s / ch }
  return { rate, pcm: out };
}
export function writeWav(file, pcm, rate = SR) { // mono 16-bit, for tests and the look song
  const b = Buffer.alloc(44 + pcm.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + pcm.length * 2, 4); b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(pcm.length * 2, 40);
  for (let i = 0; i < pcm.length; i++) b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(pcm[i] * 32767))), 44 + i * 2);
  fs.writeFileSync(file, b);
}
const resample = (x, from) => { if (from === SR) return x; const n = Math.floor(x.length * SR / from), y = new Float32Array(n); for (let i = 0; i < n; i++) { const p = i * from / SR, a = Math.floor(p), k = p - a; y[i] = (x[a] || 0) * (1 - k) + (x[a + 1] || 0) * k } return y };
export function decode(file) {
  if (!fs.existsSync(file)) fail(`no such song: ${file}`);
  const w = readWav(fs.readFileSync(file)); if (w) return resample(w.pcm, w.rate);
  const q = spawnSync('ffmpeg', ['-v', 'error', '-i', file, '-vn', '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 2 ** 31 });
  if (q.error && q.error.code === 'ENOENT') fail(`ffmpeg is needed to read ${path.basename(file)} (only WAV is read without it): install ffmpeg, or convert the song to WAV`);
  if (q.status || !q.stdout || q.stdout.length < 4) fail(`${path.basename(file)} is not audio ffmpeg can read`);
  return new Float32Array(q.stdout.buffer.slice(q.stdout.byteOffset, q.stdout.byteOffset + Math.floor(q.stdout.length / 4) * 4));
}

// ---------- the analysis ----------
const HOP = 220; // the onset envelope: about 200 per second (4.99 ms)
function onsetEnvelope(x) { // spectral flux of log-compressed magnitudes, 1024-sample Hann window centred on each hop
  const W = 1024, win = hann(W), n = Math.floor(x.length / HOP) + 1, env = new Float64Array(n), re = new Float64Array(W), im = new Float64Array(W);
  let prev = new Float64Array(W / 2), cur = new Float64Array(W / 2);
  for (let m = 0; m < n; m++) {
    const c = m * HOP - W / 2;
    for (let i = 0; i < W; i++) { re[i] = (x[c + i] || 0) * win[i]; im[i] = 0 }
    fft(re, im); let s = 0;
    for (let k = 0; k < W / 2; k++) { cur[k] = Math.log1p(1000 * Math.hypot(re[k], im[k]) / W); if (m && cur[k] > prev[k]) s += cur[k] - prev[k] }
    env[m] = s; [prev, cur] = [cur, prev];
  }
  return env;
}
// the cues.mjs rise rule at 1 ms: where, near a flux peak, the level jumps most over the last 5 ms. Sharp to the millisecond.
function refine(x, t, e1) {
  const c = Math.round(t * 1000), lo = Math.max(5, c - 30), hi = Math.min(e1.length - 1, c + 20); let best = -1, at = c;
  for (let i = lo; i <= hi; i++) { let p = -120; for (let k = 1; k <= 5; k++) p = Math.max(p, e1[i - k]); const r = e1[i] - p; if (r > best) { best = r; at = i } }
  return best >= 6 ? at / 1000 : t;
}
function pickOnsets(env) {
  const max = env.reduce((a, b) => Math.max(a, b), 0); if (!(max > 1e-9)) return [];
  const out = [];
  for (let m = 1; m < env.length - 1; m++) {
    let isMax = true, sum = 0, cnt = 0;
    for (let k = -6; k <= 6; k++) if (env[m + k] > env[m]) { isMax = false; break }
    if (!isMax) continue;
    for (let k = -30; k <= 30; k++) if (m + k >= 0 && m + k < env.length) { sum += env[m + k]; cnt++ }
    if (env[m] >= sum / cnt + 0.07 * max && env[m] >= 0.1 * max && (!out.length || m - out[out.length - 1] > 10)) out.push(m);
  }
  return out;
}
// tempo: autocorrelation of the onset envelope, weighted towards 120 BPM (one octave either way), 60 to 200 BPM
function tempoOf(env) {
  const n = env.length, mean = env.reduce((a, b) => a + b, 0) / n, e = env.map(v => v - mean), hopS = HOP / SR;
  const lo = Math.floor(60 / 200 / hopS), hi = Math.ceil(60 / 60 / hopS); if (hi >= n) return 0;
  const ac = new Float64Array(hi + 2); for (let L = lo - 1; L <= hi + 1; L++) { let s = 0; for (let i = L; i < n; i++) s += e[i] * e[i - L]; ac[L] = s / (n - L) }
  let best = -Infinity, bl = 0;
  for (let L = lo; L <= hi; L++) { const bpm = 60 / (L * hopS), w = Math.exp(-0.5 * Math.log2(bpm / 120) ** 2), s = ac[L] * w; if (ac[L] > ac[L - 1] && ac[L] >= ac[L + 1] && s > best) { best = s; bl = L } }
  if (!bl || !(ac[bl] > 0)) return 0;
  const a = ac[bl - 1], b = ac[bl], c = ac[bl + 1], d = a - 2 * b + c, off = d ? 0.5 * (a - c) / d : 0;
  return (bl + Math.max(-0.5, Math.min(0.5, off))) * hopS; // the beat period in seconds
}
// beats: dynamic programming over the onset envelope (Ellis 2007): each beat as strong as it can be, one period apart
function trackBeats(env, period) {
  const n = env.length, P = period * SR / HOP; if (!(P > 2)) return [];
  const sd = Math.sqrt(env.reduce((a, v) => a + v * v, 0) / n) || 1, o = env.map(v => v / sd), score = new Float64Array(n), back = new Int32Array(n).fill(-1);
  for (let m = 0; m < n; m++) {
    let best = 0, from = -1;
    for (let p = m - Math.round(2 * P); p <= m - Math.round(P / 2); p++) { if (p < 0) continue; const s = score[p] - 100 * Math.log((m - p) / P) ** 2; if (from < 0 || s > best) { best = s; from = p } }
    score[m] = o[m] + (from >= 0 ? Math.max(0, best) : 0); back[m] = from >= 0 && best > 0 ? from : -1;
  }
  let end = n - 1; for (let m = Math.max(0, n - Math.ceil(P)); m < n; m++) if (score[m] > score[end]) end = m;
  const beats = []; for (let m = end; m >= 0; m = back[m]) { beats.unshift(m); if (back[m] < 0) break }
  // trim beats placed in near silence at the ends
  const med = [...beats.map(m => o[m])].sort((a, b) => a - b)[beats.length >> 1] || 0;
  while (beats.length && o[beats[0]] < 0.25 * med) beats.shift();
  while (beats.length && o[beats[beats.length - 1]] < 0.25 * med) beats.pop();
  return beats;
}
function peakWaveform(x, points = 512) { // phase-viz's computeWaveform: the peak of each of 512 slices
  const w = new Float64Array(points); if (!x.length) return w;
  for (let i = 0; i < points; i++) { let p = 0; const s = Math.floor(i * x.length / points), e = Math.max(s + 1, Math.floor((i + 1) * x.length / points)); for (let j = s; j < e && j < x.length; j++) p = Math.max(p, Math.abs(x[j])); w[i] = p }
  return w;
}

export function analyse(x, { fps = 30, file = '' } = {}) {
  if (!(fps > 0 && fps <= 240)) fail('--fps must be a number from 1 to 240');
  if (!x || x.length < N / 2) fail('the song is too short to analyse (under 25 ms)');
  const seconds = x.length / SR, frames = Math.max(1, Math.round(seconds * fps)), win = blackman(N), re = new Float64Array(N), im = new Float64Array(N);
  const keep = Math.exp(-1 / (fps * TAU)); // the analyser's smoothing, per frame at this fps
  const mag = new Float64Array(BINS), sm = new Float64Array(BINS), vRaw = new Float64Array(BINS), vSm = new Float64Array(BINS);
  const names = Object.keys(BANDS), raw = Object.fromEntries(['rms', ...names].map(k => [k, new Float64Array(frames)])), sb = Object.fromEntries(names.map(k => [k, new Float64Array(frames)]));
  const pvRaw = Object.fromEntries(Object.keys(PV_BANDS).map(k => [k, new Float64Array(frames)])), pvSm = Object.fromEntries(Object.keys(PV_BANDS).map(k => [k, new Float64Array(frames)]));
  const avg = (v, [a, b]) => { let s = 0; for (let i = a; i < b; i++) s += v[i]; return s / (b - a) };
  const rmsHalf = Math.round(SR / fps / 2);
  for (let f = 0; f < frames; f++) {
    const c = Math.round(f / fps * SR), s0 = c - N / 2;
    for (let i = 0; i < N; i++) { re[i] = (x[s0 + i] || 0) * win[i]; im[i] = 0 }
    fft(re, im);
    for (let k = 0; k < BINS; k++) { mag[k] = Math.hypot(re[k], im[k]) / N; sm[k] = keep * sm[k] + (1 - keep) * mag[k]; vRaw[k] = byte(mag[k]); vSm[k] = byte(sm[k]) }
    for (const k of names) { raw[k][f] = avg(vRaw, BANDS[k]); sb[k][f] = avg(vSm, BANDS[k]) }
    for (const k of Object.keys(PV_BANDS)) { pvRaw[k][f] = avg(vRaw, PV_BANDS[k]); pvSm[k][f] = avg(vSm, PV_BANDS[k]) }
    let e = 0, cnt = 0; for (let i = c - rmsHalf; i < c + rmsHalf; i++) { const v = x[i] || 0; e += v * v; cnt++ } raw.rms[f] = Math.sqrt(e / cnt);
  }
  // flux, onsets, tempo, beats
  const env = onsetEnvelope(x), emax = env.reduce((a, b) => Math.max(a, b), 0), flux = new Float64Array(frames);
  if (emax > 1e-9) for (let m = 0; m < env.length; m++) { const f = Math.round(m * HOP / SR * fps); if (f < frames) flux[f] = Math.max(flux[f], env[m] / emax) }
  const e1 = new Float64Array(Math.floor(x.length / 44.1)); for (let i = 0; i < e1.length; i++) { const a = Math.round(i * 44.1), b = Math.round((i + 1) * 44.1); let s = 0; for (let j = a; j < b; j++) s += x[j] * x[j]; e1[i] = 10 * Math.log10(s / (b - a) + 1e-12) }
  const onsetT = pickOnsets(env).map(m => refine(x, m * HOP / SR, e1));
  const period0 = emax > 1e-9 ? tempoOf(env) : 0;
  let beatT = period0 ? trackBeats(env, period0).map(m => m * HOP / SR) : [], tempo = period0 ? 60 / period0 : 0;
  if (beatT.length) { // snap each beat to an onset within an eighth of a beat, then fit the tempo to the snapped beats
    beatT = beatT.map(t => { let best = null; for (const o of onsetT) if (Math.abs(o - t) <= period0 / 8 && (best === null || Math.abs(o - t) < Math.abs(best - t))) best = o; return best ?? t });
    if (beatT.length >= 4) { const k = beatT.map(t => Math.round((t - beatT[0]) / period0)), mk = k.reduce((a, b) => a + b, 0) / k.length, mt = beatT.reduce((a, b) => a + b, 0) / k.length;
      let num = 0, den = 0; k.forEach((v, i) => { num += (v - mk) * (beatT[i] - mt); den += (v - mk) ** 2 }); if (den > 0 && num > 0) tempo = 60 / (num / den) }
  }
  const smoothOut = { rms: smooth(raw.rms, fps), flux: smooth(flux, fps), ...sb };
  const arr = a => Array.from(a, r4);
  return {
    kind: 'odysseus.audioviz.features', version: 1, file: file ? path.resolve(file) : '', sampleRate: SR, fps, frames, seconds: +seconds.toFixed(4),
    analyser: { fftSize: N, window: 'blackman, centred on each frame', minDecibels: MIN_DB, maxDecibels: MAX_DB, smoothingTimeConstant: LIVE_SMOOTHING, per: '60 Hz frame', attack: +TAU.toFixed(5), release: +TAU.toFixed(5) },
    bands: Object.fromEntries(Object.entries(BANDS).map(([k, [a, b]]) => [k, [hz(a), hz(b)]])), phaseVizBands: Object.fromEntries(Object.entries(PV_BANDS).map(([k, [a, b]]) => [k, [hz(a), hz(b)]])),
    tempo: +tempo.toFixed(2), beats: beatT.map(t => +t.toFixed(4)), onsets: onsetT.map(t => +t.toFixed(4)), waveform: arr(peakWaveform(x)),
    raw: { ...Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, arr(v)])), flux: arr(flux) },
    smooth: Object.fromEntries(Object.entries(smoothOut).map(([k, v]) => [k, arr(v)])),
    phaseViz: { raw: Object.fromEntries(Object.entries(pvRaw).map(([k, v]) => [k, arr(v)])), smooth: Object.fromEntries(Object.entries(pvSm).map(([k, v]) => [k, arr(v)])) },
  };
}

// ---------- the page ----------
// the shaders, read from the bundled phase-viz (non-ASCII comment characters dropped, as GLSL wants)
export function shaders() {
  const rd = f => { const p = path.join(VENDOR, 'src', 'visual', f); if (!fs.existsSync(p)) fail(`vendor/phase-viz is incomplete: ${f} is missing`); return fs.readFileSync(p, 'utf8') };
  const part = rd('particles.ts'), scene = rd('scene.ts'), ascii = s => s.replace(/[^\x09\x0a\x0d\x20-\x7e]/g, '');
  const grab = (src, from, key) => { const i = src.indexOf(from); const m = i < 0 ? null : new RegExp(key + ':\\s*`([\\s\\S]*?)`').exec(src.slice(i)); if (!m) fail(`vendor/phase-viz changed: the ${key} after "${from}" was not found`); return ascii(m[1]) };
  return { pVert: grab(part, 'new THREE.ShaderMaterial', 'vertexShader'), pFrag: grab(part, 'new THREE.ShaderMaterial', 'fragmentShader'),
    postVert: grab(scene, 'this.postMaterial = new THREE.ShaderMaterial', 'vertexShader'), postFrag: grab(scene, 'this.postMaterial = new THREE.ShaderMaterial', 'fragmentShader') };
}
const hex = s => /^#[0-9a-f]{6}$/i.test(String(s).trim()) ? String(s).trim().toLowerCase() : null;
// live settings; the page runs these same functions, so a setting means the same thing in Node and in the browser
export function applyParams(state, o) {
  const s = { ...state };
  for (const [k, v] of Object.entries(o || {})) {
    if (k === 'look') { if (!PRESETS[v]) throw Error(`unknown look "${v}"; the looks are ${Object.keys(PRESETS).join(', ')}`); s.look = v }
    else if (k === 'palette') { if (v === null || v === '' || v === 'default') { s.palette = null; continue } const l = (Array.isArray(v) ? v : String(v).split(',')).map(hex); if (l.length < 2 || l.length > 3 || l.includes(null)) throw Error('palette: give 2 or 3 colours like "#00ffff,#ff00ff,#000510" (particles, accent, background)'); s.palette = l }
    else if (k === 'intensity') { const n = +v; if (!(n >= 0.1 && n <= 4)) throw Error('intensity must be from 0.1 to 4 (phase-viz morph intensity; 1.35 is its default)'); s.intensity = n }
    else if (k === 'camera') { const n = +v; if (!(n >= 0 && n <= 3)) throw Error('camera must be from 0 (still) to 3 (three times the orbit speed)'); s.camera = n }
    else if (k === 'seed') { const n = +v; if (!Number.isInteger(n)) throw Error('seed must be a whole number'); s.seed = n }
    else if (k === 'grade') { if (v !== 'film' && v !== 'faithful') throw Error('grade must be film (lit, cleaner, the default) or faithful (phase-viz exactly)'); s.grade = v }
    else throw Error(`unknown setting "${k}"; the settings are look, palette, intensity, camera, seed, grade`);
  }
  return s;
}
export function params(state) {
  const P = PRESETS[state.look], pal = state.palette || [P.particle, P.accent, P.background];
  return [
    { name: 'look', label: 'Look (phase-viz preset)', type: 'choice', options: Object.keys(PRESETS), value: state.look, live: true },
    { name: 'palette', label: 'Colours: particles, accent, background', type: 'text', value: pal.join(','), live: true },
    { name: 'intensity', label: 'Intensity (how far the music moves it)', type: 'number', min: 0.1, max: 4, step: 0.05, value: state.intensity, live: true },
    { name: 'camera', label: 'Camera motion (orbit speed, 0 = still)', type: 'number', min: 0, max: 3, step: 0.1, value: state.camera, live: true },
    { name: 'seed', label: 'Seed (where the particles and shapes sit)', type: 'number', min: 1, max: 9999, step: 1, value: state.seed, live: true },
    { name: 'grade', label: 'Grade: film (lit, cleaner) or faithful (phase-viz exactly)', type: 'choice', options: ['film', 'faithful'], value: state.grade || 'film', live: true },
  ];
}
export function mulberry(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }

export function page(F, { seconds, w = 1080, h = 1920, seed = 1, look = 'neon', palette = null, intensity = 1.35, camera = 1, faithful = false, interactive = false, song = null, three = THREE_FILE } = {}) {
  const sh = shaders();
  const state = applyParams({ look: 'neon', palette: null, intensity: 1.35, camera: 1, seed: 1, grade: 'film' }, { look, intensity, camera, seed, grade: faithful ? 'faithful' : 'film', ...(palette ? { palette } : {}) });
  const f = { fps: F.fps, frames: F.frames, tempo: F.tempo, beats: F.beats, waveform: F.waveform, bass: F.phaseViz.smooth.bass, mid: F.phaseViz.smooth.mid, high: F.phaseViz.smooth.high };
  const cfg = { seconds, w, h, f, live: !!interactive, song: interactive && song ? song : null, state };
  const src = pathToFileURL(three).href;
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>audioviz ${state.look}</title>
<style>html,body{margin:0;background:#000;overflow:hidden;font:13px system-ui,sans-serif}canvas{display:block}
#ui{position:fixed;top:12px;left:12px;background:rgba(0,0,0,.6);color:#ddd;padding:10px 12px;border-radius:6px;display:none}
#ui label{display:block;margin:6px 0 2px}#ui input,#ui select,#ui button{font:inherit}</style></head><body>
<canvas id="c" width="${w}" height="${h}" style="width:${w}px;height:${h}px"></canvas>
<!-- phase-viz (7g3n/phase-viz, MIT), bundled in Odysseus at vendor/phase-viz: its 3D scene, drawn from features analysed offline
     by scripts/audioviz.mjs (frame t = the features of frame t), so the film is the same every time and any frame can be drawn. -->
<script id="p-vert" type="x-shader/x-vertex">${sh.pVert}</script>
<script id="p-frag" type="x-shader/x-fragment">${sh.pFrag}</script>
<script id="post-vert" type="x-shader/x-vertex">${sh.postVert}</script>
<script id="post-frag" type="x-shader/x-fragment">${sh.postFrag}</script>
<script type="module">
import * as THREE from '${src}';
const CFG = ${JSON.stringify(cfg)};
const PRESETS = ${JSON.stringify(PRESETS)};
const mulberry = ${mulberry.toString()};
const hex = ${hex.toString()};
const applyParams = ${applyParams.toString()};
const params = ${params.toString()};
const $ = id => document.getElementById(id).textContent, F = CFG.f, clamp01 = v => Math.min(1, Math.max(0, v));
const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), antialias: false, alpha: false, preserveDrawingBuffer: true, stencil: false });
renderer.setPixelRatio(1); renderer.setSize(CFG.w, CFG.h, false);
renderer.debug.onShaderError = (gl, prog, vs, fs) => { throw Error('shader: ' + (gl.getShaderInfoLog(fs) || gl.getShaderInfoLog(vs) || gl.getProgramInfoLog(prog) || 'did not compile').slice(0, 400)) };
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(75, CFG.w / CFG.h, 0.1, 1000);
scene.add(camera); const ambient = new THREE.AmbientLight(0xffffff, 0.1); scene.add(ambient);
// the film grade (off with grade faithful, where these stay hidden and phase-viz's lone 0.1 ambient lights the scene):
// a key light from the upper left of the view, a fill from the lower right in the accent colour, and a vignette behind
const key = new THREE.DirectionalLight(0xffffff, 2.4), fill = new THREE.DirectionalLight(0xffffff, 0.9);
key.position.set(-3, 4, 2); fill.position.set(3, -1.5, 1); camera.add(key); camera.add(fill);
const bgMat = new THREE.ShaderMaterial({ uniforms: { uBg: { value: new THREE.Vector3() }, uTint: { value: new THREE.Vector3() }, uAspect: { value: CFG.w / CFG.h } }, depthTest: false, depthWrite: false,
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.999, 1.0); }',
  fragmentShader: 'uniform vec3 uBg, uTint; uniform float uAspect; varying vec2 vUv; void main() { vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0); float r = smoothstep(0.0, 0.85, length(p) * 1.25); gl_FragColor = vec4(mix(uBg + uTint, uBg * 0.55, r), 1.0); }' });
const tint = new THREE.Vector3(), bgQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bgMat); bgQuad.frustumCulled = false; bgQuad.renderOrder = -100; scene.add(bgQuad);
// phase-viz's portrait framing: the orbiting camera backs off until the scene fills 80% of the landscape width
const framing = camera.aspect < 1 ? Math.max(1, 0.8 / camera.aspect) : 1;
const rtA = new THREE.WebGLRenderTarget(CFG.w, CFG.h, { stencilBuffer: false }), postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), postScene = new THREE.Scene();
const post = new THREE.ShaderMaterial({ uniforms: { tDiffuse: { value: null }, tPrev: { value: null }, uTime: { value: 0 }, uRgbSplit: { value: 0 }, uChromaticAberration: { value: 0 }, uGlitchNoise: { value: 0 }, uDatamosh: { value: 0 }, uScanlines: { value: 0 }, uTransient: { value: 0 } },
  vertexShader: $('post-vert'), fragmentShader: $('post-frag') });
postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post));
// the feature reader: frame values between frames are blended; the integrals turn phase-viz's per-frame rotation steps
// (rotation += dt * level) into sums of the features, so frame t never depends on which frames were drawn before it
const cum = a => { const c = new Float64Array(a.length + 1); for (let i = 0; i < a.length; i++) c[i + 1] = c[i] + a[i] / F.fps; return c };
const Hc = cum(F.high), Mc = cum(F.mid);
const at = (a, t) => { const p = Math.max(0, Math.min(a.length - 1, t * F.fps)), i = Math.floor(p), k = p - i; return i + 1 < a.length ? a[i] * (1 - k) + a[i + 1] * k : a[i] };
const integ = (c, a, t) => { const p = Math.max(0, t * F.fps), i = Math.min(a.length, Math.floor(p)); return c[i] + (i < a.length ? a[i] * (p - i) / F.fps : (p - a.length) / F.fps * a[a.length - 1]) };
const wfL = new Float32Array(256), wfR = new Float32Array(256);
function fromFeatures(t) { // phase-viz's sampleAnalysisFrameInto for the waveform rings: the song's peak outline scrolling with time
  const wf = F.waveform, n = wf.length, base = Math.floor(Math.min(t / CFG.seconds, 0.999999) * n), off = Math.floor(n * 0.1);
  for (let i = 0; i < 256; i++) { const j = (base + i) % n; wfL[i] = wf[j]; wfR[i] = wf[(j + off) % n] }
  return { bass: at(F.bass, t), mid: at(F.mid, t), high: at(F.high, t), H: integ(Hc, F.high, t), M: integ(Mc, F.mid, t), wfL, wfR, pulse: pulseAt(t) };
}
// the film grade's light pump: a flash on each detected beat that dies away in 0.15 s (the beats are in the features, so a
// bass line that never stops cannot hold the light up); phase-viz's own grade does not use it
const pulseAt = t => { let b = -1; for (const x of F.beats) { if (x > t + 1e-9) break; b = x } return b < 0 || t - b > 0.6 ? 0 : Math.exp(-(t - b) / 0.15) };
// ---------- the scene (phase-viz src/visual/scene.ts applyPreset, particles.ts), every Math.random replaced by the seed ----------
let state = CFG.state, P, parts, group, lines = [];
const colours = () => { const p = PRESETS[state.look], l = state.palette || [p.particle, p.accent, p.background]; return [new THREE.Color(l[0]), new THREE.Color(l[1]), new THREE.Color(l[2] || p.background)] };
function particleSystem(count, rnd) {
  const g = new THREE.BufferGeometry(), pos = new Float32Array(count * 3), ph = new Float32Array(count), sz = new Float32Array(count);
  for (let i = 0; i < count; i++) { const phi = Math.acos(2 * rnd() - 1), th = 2 * Math.PI * rnd(), r = 1 + rnd() * 2; pos[i * 3] = r * Math.sin(phi) * Math.cos(th); pos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(th); pos[i * 3 + 2] = r * Math.cos(phi) }
  for (let i = 0; i < count; i++) { ph[i] = rnd() * Math.PI * 2; sz[i] = 0.22 + rnd() * 0.38 }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aPhase', new THREE.BufferAttribute(ph, 1)); g.setAttribute('aSize', new THREE.BufferAttribute(sz, 1));
  const m = new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 }, uBass: { value: 0 }, uMid: { value: 0 }, uHigh: { value: 0 }, uTransient: { value: 0 }, uColorA: { value: new THREE.Color(0x00ffff) }, uColorB: { value: new THREE.Color(0xff00ff) }, uParticleSize: { value: 2 }, uShape: { value: 0 } },
    vertexShader: $('p-vert'), fragmentShader: $('p-frag'), transparent: true, blending: THREE.NormalBlending, depthWrite: false });
  return new THREE.Points(g, m);
}
function shapeGeometry(width, height, rnd) {
  const radius = Math.max(width, height) * 0.55, s = Math.floor(rnd() * 8);
  switch (s) {
    case 0: return new THREE.BoxGeometry(width, height * (0.65 + rnd() * 0.8), height);
    case 1: return new THREE.TetrahedronGeometry(radius * (0.9 + rnd() * 0.45), 0);
    case 2: return new THREE.OctahedronGeometry(radius * (0.85 + rnd() * 0.5), 0);
    case 3: return new THREE.IcosahedronGeometry(radius * (0.75 + rnd() * 0.45), 0);
    case 4: return new THREE.DodecahedronGeometry(radius * (0.75 + rnd() * 0.45), 0);
    case 5: return new THREE.ConeGeometry(radius, height * (1.3 + rnd() * 1.5), 4 + Math.floor(rnd() * 5));
    case 6: return new THREE.CylinderGeometry(radius * (0.5 + rnd() * 0.35), radius * (0.5 + rnd() * 0.35), height * (1.1 + rnd() * 1.4), 5 + Math.floor(rnd() * 5));
    default: return new THREE.TorusGeometry(radius * 0.78, radius * 0.18, 6, 10 + Math.floor(rnd() * 8));
  }
}
function shapeCloud(count, rnd) {
  const g = new THREE.Group();
  for (let i = 0; i < count; i++) {
    const size = 0.07 + rnd() * 0.26, depth = 0.035 + rnd() * 0.17, geo = shapeGeometry(size, depth, rnd), mix = rnd();
    const film = state.grade !== 'faithful'; // the film grade: less metal (no environment to reflect), a little more solid
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x000000, emissiveIntensity: 0, metalness: film ? 0.25 : 0.6, roughness: film ? 0.45 : 0.3, side: THREE.DoubleSide, transparent: true, opacity: film ? 0.92 : 0.8, depthWrite: false });
    const mesh = new THREE.Mesh(geo, mat), phi = Math.acos(2 * rnd() - 1), th = 2 * Math.PI * rnd(), r = 1.5 + rnd() * 2;
    mesh.position.set(r * Math.sin(phi) * Math.cos(th), r * Math.sin(phi) * Math.sin(th), r * Math.cos(phi));
    mesh.userData = { base: mesh.position.clone(), morphSeed: rnd() * Math.PI * 2, mix };
    mesh.rotation.set(rnd() * Math.PI, rnd() * Math.PI, rnd() * Math.PI); mesh.lookAt(0, 0, 0);
    mesh.userData.rx = mesh.rotation.x; mesh.userData.ry = mesh.rotation.y; mesh.renderOrder = 20; g.add(mesh);
  }
  return g;
}
function line(n) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); const l = new THREE.Line(g, new THREE.LineBasicMaterial({ transparent: true, opacity: 0.7, depthWrite: false })); l.renderOrder = 30; return l }
function build() { // applyPreset: made again only when the look or the seed changes
  for (const o of [parts, group, ...lines]) if (o) { scene.remove(o); o.traverse(x => { x.geometry?.dispose(); x.material?.dispose() }) }
  P = PRESETS[state.look]; const rnd = mulberry(state.seed * 9973 + 17), isP = P.geometryMode === 'particles', film = state.grade !== 'faithful';
  // the film grade halves the speckle and makes each particle a little bigger
  const count = isP ? P.particleCount : Math.floor(P.particleCount * 0.3);
  parts = particleSystem(film ? Math.round(count * 0.5) : count, rnd); parts.renderOrder = 10; scene.add(parts);
  parts.material.uniforms.uParticleSize.value = Math.max(0.04, P.particleSize * (isP ? 1 : 0.7)) * (film ? 1.35 : 1);
  group = shapeCloud(isP ? Math.max(80, Math.floor(P.particleCount * 0.018)) : P.geometryMode === 'sphere' ? 200 : P.geometryMode === 'torus' ? 100 : 80, rnd); scene.add(group);
  lines = isP ? [] : [line(512), line(512)]; if (lines.length) { lines[0].position.set(-1.5, 0, 0); lines[1].position.set(1.5, 0, 0); lines.forEach(l => scene.add(l)) }
  built = state.look + '/' + state.seed + '/' + state.grade;
}
function recolour() {
  const [a, b, bg] = colours(); renderer.setClearColor(bg, 1);
  const film = state.grade !== 'faithful'; ambient.intensity = film ? 0.35 : 0.1; key.visible = fill.visible = bgQuad.visible = film;
  fill.color.copy(b);
  const srgb = c => { const o = { r: 0, g: 0, b: 0 }; c.getRGB(o, THREE.SRGBColorSpace); return new THREE.Vector3(o.r, o.g, o.b) };
  bgMat.uniforms.uBg.value.copy(srgb(bg)); tint.copy(srgb(b).multiplyScalar(0.07).add(srgb(a).multiplyScalar(0.035))); bgMat.uniforms.uTint.value.copy(tint);
  parts.material.uniforms.uColorA.value = a; parts.material.uniforms.uColorB.value = b;
  group.children.forEach(m => m.material.color.lerpColors(a, b, m.userData.mix));
  if (lines.length) { lines[0].material.color.copy(a); lines[1].material.color.copy(b) }
}
let built = ''; const apply = () => { if (built !== state.look + '/' + state.seed + '/' + state.grade) build(); recolour() };
apply();
// ---------- one frame: phase-viz VisualizerScene.update + render, written as a function of t ----------
function paint(t, v) {
  const morph = state.intensity, bpmF = (F.tempo || 120) / 120, tr = Math.max(0, v.bass - 0.3) * 2; // its live transient rule
  const u = parts.material.uniforms; u.uTime.value = t; u.uBass.value = clamp01(v.bass * morph); u.uMid.value = clamp01(v.mid * morph); u.uHigh.value = clamp01(v.high * morph); u.uTransient.value = clamp01(tr * morph);
  group.rotation.y = t * bpmF * 0.3 * (1 + morph * 0.18); group.rotation.x = t * bpmF * (0.15 + morph * 0.035);
  group.children.forEach((mesh, index) => {
    const d = mesh.userData, offset = index * 0.1, mat = mesh.material;
    mesh.rotation.z = t * (0.45 + morph * 0.2) + offset; mesh.rotation.x = d.rx + 0.18 * t + v.H * morph * 0.9; mesh.rotation.y = d.ry + 0.14 * t + v.M * morph * 0.65;
    const wave = Math.sin(t * 2.2 + d.morphSeed) * v.mid * morph * 0.22, radial = 1 + v.bass * morph * 0.22 + tr * morph * 0.4 + wave;
    mesh.position.copy(d.base).multiplyScalar(radial); mesh.position.y += Math.sin(t * 4.1 + d.morphSeed) * v.high * morph * 0.36;
    mesh.scale.set(1 + tr * morph * 0.7 + v.bass * morph * 0.28, 1 + v.high * morph * 0.52 + Math.sin(t * 3.3 + offset) * v.mid * morph * 0.16, 1 + v.mid * morph * 0.42 + tr * morph * 0.22);
    mat.emissive.copy(mat.color); mat.emissiveIntensity = Math.min(0.5, (tr * 0.42 + v.high * 0.22 + v.bass * 0.14) * morph);
  });
  const ang = t * bpmF * 0.1 * state.camera, dist = 5 * framing;
  camera.position.set(Math.sin(ang) * dist, Math.sin(ang * 0.5) * dist * 0.3, Math.cos(ang) * dist); camera.lookAt(0, 0, 0);
  for (const [l, data] of [[lines[0], v.wfL], [lines[1], v.wfR]]) if (l) { const a = l.geometry.attributes.position, p = a.array, n = Math.min(a.count, data.length);
    for (let i = 0; i < n; i++) { const pr = i / n, y = (data[Math.floor(pr * data.length)] ?? 0) * 2; p[i * 3] = (pr - 0.5) * 4; p[i * 3 + 1] = y; p[i * 3 + 2] = Math.sin(pr * Math.PI * 4) * 0.45 + y * 0.18 } a.needsUpdate = true }
  // the film grade: the key light and the vignette pump on each beat (live, with no beat list, on the transient),
  // scanlines off, and the RGB split (on looks that have it) only as wide as the transient
  const film = state.grade !== 'faithful';
  if (film) { const k = v.pulse ?? clamp01(tr * morph); key.intensity = 1.2 + 2.8 * k; ambient.intensity = 0.3 + 0.15 * k; fill.intensity = 0.7;
    bgMat.uniforms.uTint.value.copy(tint).multiplyScalar(1 + 1.5 * k) }
  const pu = post.uniforms; pu.uTime.value = t; pu.uRgbSplit.value = P.rgbSplit ? (film ? clamp01(tr * morph) : 1) : 0; pu.uGlitchNoise.value = P.glitch ? 1 : 0; pu.uScanlines.value = P.scanlines && !film ? 1 : 0; pu.uTransient.value = tr;
  if (P.rgbSplit || P.glitch || P.scanlines) { renderer.setRenderTarget(rtA); renderer.render(scene, camera); pu.tDiffuse.value = rtA.texture; renderer.setRenderTarget(null); renderer.render(postScene, postCam) }
  else { renderer.setRenderTarget(null); renderer.render(scene, camera) }
}
window.film = { seconds: ${seconds}, ready: Promise.resolve(), t: 0,
  draw(t) { this.t = t; paint(t, fromFeatures(t)) },
  features: { fps: F.fps, tempo: F.tempo, beats: F.beats },
  // the settings a viewer may change (kit.mjs's player reads these); set() changes them and draws the same t again
  params: params(state),
  set(o) { state = applyParams(state, o); apply(); this.params = params(state); if (ui) ui.sync(); return this.draw(this.t) } };
let ui = null;
window.film.draw(0);
${interactive ? `// ---------- --interactive yes: the song plays live through an AnalyserNode, as phase-viz does ----------
(() => {
  const box = document.getElementById('ui'), add = (tag, html) => { const e = document.createElement(tag); if (html) e.innerHTML = html; box.appendChild(e); return e };
  const play = add('button', 'Play the song live'); let ctx = null, src = null, an = null, t0 = 0, liveH = 0, liveM = 0, lastT = 0, raf = 0;
  const inputs = {};
  ui = { sync() { for (const p of window.film.params) if (inputs[p.name] && document.activeElement !== inputs[p.name]) inputs[p.name].value = p.value } };
  for (const p of window.film.params) { add('label', p.label); let e;
    if (p.type === 'choice') { e = add('select'); for (const o of p.options) { const op = document.createElement('option'); op.value = op.textContent = o; e.appendChild(op) } }
    else { e = add('input'); if (p.type === 'number') { e.type = 'range'; e.min = p.min; e.max = p.max; e.step = p.step } }
    e.value = p.value; e.onchange = () => { try { window.film.set({ [p.name]: p.type === 'number' ? +e.value : e.value }) } catch (err) { alert(err.message) } }; inputs[p.name] = e }
  addEventListener('mousemove', () => { box.style.display = 'block' }, { once: true });
  const bytes = Uint8Array.from(atob(CFG.song.data), c => c.charCodeAt(0)).buffer;
  const stop = () => { cancelAnimationFrame(raf); if (src) { src.onended = null; try { src.stop() } catch { } } src = null; play.textContent = 'Play the song live'; window.film.draw(window.film.t) };
  play.onclick = async () => {
    if (src) return stop();
    ctx = ctx || new AudioContext(); an = ctx.createAnalyser(); an.fftSize = 2048; an.smoothingTimeConstant = 0.75; an.connect(ctx.destination);
    src = ctx.createBufferSource(); src.buffer = await ctx.decodeAudioData(bytes.slice(0)); src.connect(an); src.start(); src.onended = stop;
    t0 = ctx.currentTime; liveH = liveM = 0; lastT = 0; play.textContent = 'Stop';
    const freq = new Uint8Array(an.frequencyBinCount), td = new Uint8Array(256), L = new Float32Array(256), R = new Float32Array(256);
    const loop = () => {
      const t = ctx.currentTime - t0, n = freq.length, be = Math.max(1, Math.floor(n * 0.05)), me = Math.max(be + 1, Math.floor(n * 0.35)); an.getByteFrequencyData(freq);
      let b = 0, m = 0, h = 0; for (let i = 0; i < be; i++) b += freq[i]; for (let i = be; i < me; i++) m += freq[i]; for (let i = me; i < n; i++) h += freq[i];
      b = b / be / 255; m = m / (me - be) / 255; h = h / (n - me) / 255; liveH += h * (t - lastT); liveM += m * (t - lastT); lastT = t;
      an.getByteTimeDomainData(td); for (let i = 0; i < 256; i++) { L[i] = td[i] / 128 - 1; R[i] = L[i] * 0.9 }
      window.film.t = t; paint(t, { bass: b, mid: m, high: h, H: liveH, M: liveM, wfL: L, wfR: R }); raf = requestAnimationFrame(loop) };
    loop();
  };
})();` : ''}
</script>${interactive ? '<div id="ui"></div>' : ''}</body></html>`;
  return { html, state, cfg };
}

// ---------- commands ----------
const size = s => { const m = /^(\d+)x(\d+)$/.exec(s || '1080x1920'); if (!m || +m[1] < 16 || +m[2] < 16) fail('--size must look like 1080x1920'); return [+m[1], +m[2]] };
function parse(argv) {
  const flags = {}, pos = [];
  for (let i = 0; i < argv.length; i++) { const a = argv[i]; if (a.startsWith('--')) { const v = argv[i + 1]; if (v === undefined || v.startsWith('--')) fail(`${a} needs a value`); flags[a.slice(2)] = v; i++ } else pos.push(a) }
  return { flags, pos };
}
const posix = p => p.replace(/\\/g, '/');

function cmdAnalyse(song, f) {
  if (!song) fail('which song? node scripts/audioviz.mjs analyse song.wav [--fps 30] [--out song.features.json]');
  const fps = +(f.fps || 30); if (!(fps > 0 && fps <= 240)) fail('--fps must be a number from 1 to 240');
  const x = decode(song), F = analyse(x, { fps, file: song }), out = f.out || song.replace(/\.[^.\\/]+$/, '') + '.features.json';
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true }); fs.writeFileSync(out, JSON.stringify(F));
  const peak = k => Math.max(...F.smooth[k]).toFixed(2);
  return [`wrote ${out}: ${F.frames} frames at ${fps} fps (${F.seconds} s)`,
    `tempo ${F.tempo ? F.tempo + ' BPM' : 'none found'}, ${F.beats.length} beats, ${F.onsets.length} onsets; loudest smoothed bands: ${Object.keys(BANDS).map(k => `${k} ${peak(k)}`).join(', ')}`,
    `next: node ${posix(path.relative(process.cwd(), here) || '.')}/audioviz.mjs make "${posix(out)}" --out <folder>`].join('\n');
}
export function loadFeatures(file) {
  if (!file || !fs.existsSync(file)) fail(`no such features file: ${file || '(none given)'}; make one with: node scripts/audioviz.mjs analyse song.wav`);
  let F; try { F = JSON.parse(fs.readFileSync(file, 'utf8')) } catch { fail(`${path.basename(file)} is not JSON; make it with: node scripts/audioviz.mjs analyse song.wav`) }
  if (F?.kind !== 'odysseus.audioviz.features' || !(F.fps > 0) || !Array.isArray(F.phaseViz?.smooth?.bass) || F.phaseViz.smooth.bass.length !== F.frames) fail(`${path.basename(file)} is not an audioviz features file; make it with: node scripts/audioviz.mjs analyse song.wav`);
  return F;
}
function cmdMake(file, f) {
  const F = loadFeatures(file); if (!f.out) fail('--out <folder> is needed');
  const look = f.look || 'neon'; if (!PRESETS[look]) fail(`unknown look "${look}"; the looks are ${Object.keys(PRESETS).join(', ')}`);
  const full = F.frames / F.fps, seconds = !f.seconds || f.seconds === 'auto' ? +full.toFixed(4) : +f.seconds;
  if (!(seconds > 0) || seconds > full + 1e-6) fail(`--seconds must be auto or a number above 0 and at most the song's ${full.toFixed(2)} s`);
  const [w, h] = size(f.size), seed = +(f.seed || 1);
  const interactive = f.interactive === undefined ? false : /^(yes|true|1)$/i.test(f.interactive) ? true : /^(no|false|0)$/i.test(f.interactive) ? false : fail('--interactive must be yes or no');
  if (!findThree()) fail(THREE_MISSING);
  let song = null;
  if (interactive) { if (!F.file || !fs.existsSync(F.file)) fail(`--interactive yes embeds the song, but ${F.file || 'the song'} is not there any more; analyse it again`);
    const ext = path.extname(F.file).slice(1).toLowerCase(); song = { data: fs.readFileSync(F.file).toString('base64'), type: { mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', flac: 'audio/flac', m4a: 'audio/mp4', aac: 'audio/aac' }[ext] || 'audio/' + ext } }
  const faithful = f.faithful === undefined ? false : /^(yes|true|1)$/i.test(f.faithful) ? true : /^(no|false|0)$/i.test(f.faithful) ? false : fail('--faithful must be yes or no');
  let made; try { made = page(F, { seconds, w, h, seed, look, palette: f.palette, intensity: f.intensity === undefined ? 1.35 : +f.intensity, camera: f.camera === undefined ? 1 : +f.camera, faithful, interactive, song }) } catch (e) { if (e instanceof Refuse) throw e; fail(e.message) }
  fs.mkdirSync(f.out, { recursive: true }); const html = path.join(f.out, 'film.html'); fs.writeFileSync(html, made.html);
  const scripts = posix(path.relative(process.cwd(), here) || '.'), pic = posix(path.join(f.out, 'visualiser.mp4')), fin = posix(path.join(f.out, 'visualiser-with-song.mp4'));
  return [`wrote ${html} (${look}, ${faithful ? 'faithful phase-viz grade' : 'film grade'}, ${w}x${h}, ${seconds} s at ${F.fps} fps, seed ${seed}, tempo ${F.tempo || 'none'}${interactive ? ', interactive' : ''})`,
    `make the picture: node ${scripts}/render.mjs "${posix(html)}" "${pic}" --shape ${w}x${h} --fps ${F.fps}`,
    `put the song back: ffmpeg -y -i "${pic}" -i "${posix(F.file || 'song.wav')}" -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -shortest "${fin}"`,
    `make it small enough to post (render.mjs keeps CRF 15, and particles compress badly): ffmpeg -y -i "${fin}" -c:v libx264 -crf 20 -preset slow -pix_fmt yuv420p -movflags +faststart -c:a copy "${fin.replace(/\.mp4$/, '-small.mp4')}"`,
    `render at --fps ${F.fps} (the features' own rate) so every frame lands on its own analysis; FILM_GPU=1 renders much faster on a GPU`].join('\n');
}

async function selfTest() {
  let pass = 0, failed = 0; const ok = (name, c) => { if (c) pass++; else failed++; console.log((c ? 'ok   ' : 'FAIL ') + name) };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'audioviz-')), fps = 30;
  const tone = (hzv, s, amp = 0.5) => Float32Array.from({ length: Math.round(s * SR) }, (_, i) => amp * Math.sin(2 * Math.PI * hzv * i / SR));
  const mean = (a, from, to) => { let s = 0; for (let i = from; i < to; i++) s += a[i]; return s / (to - from) };
  try {
    // (a) a click track at 120 BPM: tempo within 1 BPM, every click has a beat within one frame
    const clicks = new Float32Array(10 * SR), truth = []; for (let t = 0.5; t < 9.8; t += 0.5) { truth.push(t); const s = Math.round(t * SR); for (let i = 0; i < 400; i++) clicks[s + i] = 0.8 * Math.exp(-i / 60) * Math.sin(2 * Math.PI * 1800 * i / SR) }
    const C = analyse(clicks, { fps });
    ok(`click track at 120 BPM: tempo ${C.tempo} within 1 BPM`, Math.abs(C.tempo - 120) <= 1);
    const hit = truth.filter(t => C.beats.some(b => Math.abs(b - t) <= 1 / fps)).length, stray = C.beats.filter(b => !truth.some(t => Math.abs(b - t) <= 1 / fps)).length;
    const worst = Math.max(...truth.map(t => Math.min(...C.beats.map(b => Math.abs(b - t)))));
    ok(`click track: ${hit} of ${truth.length} clicks have a beat within one frame, ${stray} stray beats (worst ${(worst * 1000).toFixed(1)} ms)`, hit === truth.length && stray === 0);
    // (b) a 60 Hz sine lights sub and bass only, an 8 kHz sine high (and air) only
    const lo = analyse(tone(60, 2), { fps }), hi = analyse(tone(8000, 2), { fps }), m = (F, k) => mean(F.raw[k], 10, F.frames - 10);
    // a pure tone fills a few bins, so its band's average is small in a wide band (high spans 340 bins): lit = above 0.01,
    // dark = under 0.001 (no bin of that band above -100 dB on average)
    ok(`60 Hz: sub ${m(lo, 'sub').toFixed(3)} and bass ${m(lo, 'bass').toFixed(3)} lit, low-mid..air dark (${['lowmid', 'mid', 'high', 'air'].map(k => m(lo, k).toFixed(4)).join('/')})`, m(lo, 'sub') > 0.5 && m(lo, 'bass') > 0.01 && ['lowmid', 'mid', 'high', 'air'].every(k => m(lo, k) < 0.001));
    ok(`8 kHz: high ${m(hi, 'high').toFixed(3)} lit, sub..mid and air dark (${['sub', 'bass', 'lowmid', 'mid', 'air'].map(k => m(hi, k).toFixed(4)).join('/')})`, m(hi, 'high') > 0.01 && ['sub', 'bass', 'lowmid', 'mid', 'air'].every(k => m(hi, k) < 0.001));
    ok('the six bands sit on phase-viz\'s band edges (5% and 35% of the bins: 1102 Hz and 7708 Hz)', BANDS.bass[1] === 51 && BANDS.lowmid[0] === 51 && BANDS.mid[1] === 358 && BANDS.high[0] === 358 && BANDS.sub[0] === 0 && BANDS.air[1] === 1024);
    // (c) silence gives zeros
    const S = analyse(new Float32Array(3 * SR), { fps }), allZero = o => Object.values(o).every(a => a.every(v => v === 0));
    ok('silence: every feature is zero, no onsets, no beats, no tempo', allZero(S.raw) && allZero(S.smooth) && allZero(S.phaseViz.raw) && allZero(S.phaseViz.smooth) && !S.onsets.length && !S.beats.length && S.tempo === 0);
    // (d) the smoothing: phase-viz's 0.75 per 60 Hz frame, i.e. a time constant of 57.9 ms up and down, at any fps
    ok(`smoothing: kept per 60 Hz frame = ${Math.exp(-1 / (60 * TAU)).toFixed(6)} (phase-viz 0.75), tau = ${(TAU * 1000).toFixed(1)} ms`, Math.abs(Math.exp(-1 / (60 * TAU)) - 0.75) < 1e-12);
    for (const f of [30, 60, 24]) { const step = Float64Array.from({ length: 40 }, (_, i) => i >= 10 && i < 25 ? 1 : 0), y = smooth(step, f);
      const up = [11, 14, 18].every(i => Math.abs(y[i] - (1 - Math.exp(-(i - 9) / (f * TAU)))) < 1e-9), top = y[24], down = [26, 30].every(i => Math.abs(y[i] - top * Math.exp(-(i - 24) / (f * TAU))) < 1e-9);
      ok(`smoothing at ${f} fps: rises as 1 - e^(-t/${(TAU * 1000).toFixed(1)} ms) and falls as e^(-t/${(TAU * 1000).toFixed(1)} ms)`, up && down) }
    { const step = Float64Array.from({ length: 30 }, (_, i) => i >= 5 && i < 15 ? 1 : 0), y = smooth(step, 30, 0.02, 0.2);
      ok('smoothing with its own attack (20 ms) and release (200 ms)', Math.abs(y[5] - (1 - Math.exp(-1 / (30 * 0.02)))) < 1e-9 && Math.abs(y[16] - y[14] * Math.exp(-2 / (30 * 0.2))) < 1e-9) }
    { // the analysed tone burst: smoothed rms climbs and decays with tau once the window has cleared the edge
      const burst = new Float32Array(2 * SR); burst.set(tone(440, 1), Math.round(0.5 * SR)); const B = analyse(burst, { fps }), r = B.raw.rms, s = B.smooth.rms, f1 = Math.round(1.5 * fps) + 2;
      ok('analysed burst: the smoothed rms releases with the same time constant', Math.abs(s[f1 + 3] - s[f1] * Math.exp(-3 / (fps * TAU))) < 1e-3 && r[f1] === 0 && s[Math.round(fps)] > 0.3) }
    // (e) the same input gives the same features, to the byte
    ok('the same input gives the same features', JSON.stringify(analyse(clicks, { fps })) === JSON.stringify(C));
    // (f) phase-viz's presets match the bundled file
    { const src = fs.readFileSync(path.join(VENDOR, 'src', 'visual', 'presets.ts'), 'utf8');
      ok('presets match vendor/phase-viz/src/visual/presets.ts (counts, colours, effects, sizes, modes)', Object.entries(PRESETS).every(([k, p]) => { const blk = new RegExp(k + ':\\s*\\{([\\s\\S]*?)\\n  \\}').exec(src)?.[1] || ''; const num = n => +(new RegExp(n + ':\\s*([\\d.]+)').exec(blk)?.[1]); const col = n => '#' + (new RegExp(n + ':\\s*new THREE\\.Color\\(0x([0-9a-f]{6})').exec(blk)?.[1] || ''); const bool = n => new RegExp(n + ':\\s*true').test(blk);
        return num('particleCount') === p.particleCount && num('particleSize') === p.particleSize && col('backgroundColor') === p.background && col('particleColor') === p.particle && col('accentColor') === p.accent && bool('useRgbSplit') === p.rgbSplit && bool('useGlitch') === p.glitch && bool('useScanlines') === p.scanlines && new RegExp(`geometryMode: '${p.geometryMode}'`).test(blk) })) }
    // (g) the page: contract, params, set, the bundled three.js and shaders, nothing from the network
    const song = path.join(dir, 'clicks.wav'); writeWav(song, clicks); const fj = path.join(dir, 'clicks.features.json');
    cmdAnalyse(song, { fps: String(fps), out: fj }); const o = path.join(dir, 'film'), msg = cmdMake(fj, { out: o, size: '160x284', seed: '3' }), h = fs.readFileSync(path.join(o, 'film.html'), 'utf8');
    ok('make prints the render command, the ffmpeg line that puts the song back and a CRF 20 re-encode', /render\.mjs[\s\S]*--fps 30[\s\S]*ffmpeg -y -i[\s\S]*-map 1:a[\s\S]*-crf 20 -preset slow/.test(msg));
    ok('film.html keeps window.film = { seconds, ready, draw(t) } with phase-viz\'s shaders and the bundled three.js', /window\.film = \{ seconds: \d/.test(h) && /ready: Promise\.resolve\(\)/.test(h) && /draw\(t\)/.test(h) && /Bass causes radial expansion/.test(h) && /uRgbSplit/.test(h) && fs.existsSync(fileURLToPath(/from '(file:[^']+three\.module\.js)'/.exec(h)[1])) && !/https?:\/\//.test(h.replace(/<!--[\s\S]*?-->/g, '')));
    const st0 = applyParams({ look: 'neon', palette: null, intensity: 1.35, camera: 1, seed: 1 }, {}), ps = params(st0), TYPES = ['number', 'choice', 'color', 'bool', 'text'];
    ok('film.params: look, palette, intensity, camera, seed and grade, each valid and live', ['look', 'palette', 'intensity', 'camera', 'seed', 'grade'].every(n => ps.some(p => p.name === n && p.live)) && ps.every(p => p.label && TYPES.includes(p.type) && (p.type !== 'number' || (p.min < p.max && p.step > 0 && p.value >= p.min && p.value <= p.max)) && (p.type !== 'choice' || p.options.includes(p.value))));
    const changed = { look: 'glitch', palette: '#ffffff,#ff0000,#101010', intensity: 2, camera: 0, seed: 9, grade: 'faithful' };
    ok('the page is made in the film grade by default, and in phase-viz\'s own with --faithful yes', /"grade":"film"/.test(h) && (cmdMake(fj, { out: o + 'f', size: '160x284', seed: '3', faithful: 'yes' }), /"grade":"faithful"/.test(fs.readFileSync(path.join(o + 'f', 'film.html'), 'utf8'))));
    ok('film.set: every setting changes the state; bad values are refused', ps.every(p => JSON.stringify(applyParams(st0, { [p.name]: changed[p.name] })) !== JSON.stringify(st0)) && ['look:plasma', 'intensity:9', 'camera:-1', 'palette:red', 'seed:1.5', 'grade:sepia', 'fog:1'].every(kv => { const [k, v] = kv.split(':'); try { applyParams(st0, { [k]: v }); return false } catch { return true } }));
    ok('the same make twice gives the same page', cmdMake(fj, { out: o + '2', size: '160x284', seed: '3' }) && fs.readFileSync(path.join(o + '2', 'film.html'), 'utf8') === h);
    const oi = path.join(dir, 'live'); cmdMake(fj, { out: oi, size: '160x284', interactive: 'yes' }); const hi2 = fs.readFileSync(path.join(oi, 'film.html'), 'utf8');
    ok('--interactive yes embeds the song and plays it through an AnalyserNode (fftSize 2048, smoothing 0.75)', /createAnalyser\(\)/.test(hi2) && /smoothingTimeConstant = 0\.75/.test(hi2) && hi2.includes(fs.readFileSync(song).toString('base64').slice(0, 200)) && !/createAnalyser/.test(h));
    // (h) bad input is refused in one line
    const me = fileURLToPath(import.meta.url), one = (re, ...a) => { const q = spawnSync(process.execPath, [me, ...a], { encoding: 'utf8' }), t = (q.stdout + q.stderr).trim(); return q.status !== 0 && re.test(t) && !t.includes('\n') };
    const junk = path.join(dir, 'junk.json'); fs.writeFileSync(junk, '{"hello":1}');
    ok('a missing song is refused in one line', one(/no such song/, 'analyse', path.join(dir, 'nope.wav')));
    ok('a bad --fps is refused in one line', one(/--fps/, 'analyse', song, '--fps', '0'));
    ok('a file that is not features is refused in one line', one(/not an audioviz features file/, 'make', junk, '--out', path.join(dir, 'x')));
    ok('an unknown look is refused in one line', one(/unknown look/, 'make', fj, '--out', path.join(dir, 'x'), '--look', 'plasma'));
    ok('a bad palette is refused in one line', one(/palette/, 'make', fj, '--out', path.join(dir, 'x'), '--palette', 'red'));
    ok('--seconds past the song is refused in one line', one(/--seconds/, 'make', fj, '--out', path.join(dir, 'x'), '--seconds', '99'));
    ok('a bad --size is refused in one line', one(/--size/, 'make', fj, '--out', path.join(dir, 'x'), '--size', 'big'));
    // (i) in a real browser if one starts: seekable and deterministic, and every setting redraws
    const { findBrowser, open, fileUrl } = await import('./browser.mjs');
    let b = null; if (findBrowser()) try { b = await open(fileUrl(path.join(o, 'film.html')), 160, 284) } catch (e) { if (/shader/.test(e.message)) ok(`the shaders compile (${e.message.slice(0, 200)})`, false); else console.log(`skip  browser check (${e.message.split('\n')[0].slice(0, 120)})`) }
    else console.log('skip  browser check (no browser found)');
    if (b) try {
      const shot = async t => { await b.run(`Promise.resolve(film.draw(${t})).then(paint)`); return b.shot() };
      const a1 = await shot(5), z = await shot(1), a2 = await shot(5), z2 = await shot(1);
      ok('browser: frame 5 s drawn after frame 1 s and before it is the same picture (seekable, exact)', a1.equals(a2) && z.equals(z2) && !a1.equals(z) && !b.errors.length);
      let before = await shot(2.5); const moved = [];
      for (const p of await b.run('film.params')) { await b.run(`Promise.resolve(film.set(${JSON.stringify({ [p.name]: changed[p.name] })})).then(paint)`); const now = await b.shot(); if (!now.equals(before)) moved.push(p.name); before = now }
      ok(`browser: film.set redraws for every setting (${moved.join(', ')})`, moved.length === 6 && !b.errors.length);
    } finally { await b.close() }
    // (j) the film grade against phase-viz's own: brighter between hits, hits still pump, nothing clips; faithful unchanged
    if (b) {
      const kicks = new Float32Array(8 * SR), kt = []; for (let t = 0.5; t < 7.6; t += 1) { kt.push(t); const s = Math.round(t * SR); for (let i = 0; i < 0.3 * SR; i++) kicks[s + i] += 0.9 * Math.exp(-i / SR / 0.1) * Math.sin(2 * Math.PI * (50 * i / SR + 4 * (1 - Math.exp(-18 * i / SR)))) }
      const ks = path.join(dir, 'kicks.wav'), kj = path.join(dir, 'kicks.features.json'); writeWav(ks, kicks); cmdAnalyse(ks, { fps: String(fps), out: kj });
      const measure = async grade => {
        const og = path.join(dir, 'grade-' + grade); cmdMake(kj, { out: og, size: '270x480', seed: '4', ...(grade === 'faithful' ? { faithful: 'yes' } : {}) });
        const p = await open(fileUrl(path.join(og, 'film.html')), 270, 480);
        try {
          const lum = t => p.run(`(()=>{film.draw(${t});const c=document.getElementById('c'),k=document.createElement('canvas');k.width=c.width;k.height=c.height;const g=k.getContext('2d');g.drawImage(c,0,0);const d=g.getImageData(0,0,k.width,k.height).data;let s=0,hot=0;for(let i=0;i<d.length;i+=4){s+=0.2126*d[i]+0.7152*d[i+1]+0.0722*d[i+2];if(d[i]>=254&&d[i+1]>=254&&d[i+2]>=254)hot++}return [s/(d.length/4),hot/(d.length/4)]})()`);
          const hit = [], between = [], hot = [];
          for (const t of kt.slice(1, -1)) { let best = 0; for (let f = 0; f <= 2; f++) { const [v, h] = await lum(t + f / fps); best = Math.max(best, v); hot.push(h) } hit.push(best); between.push((await lum(t + 0.6))[0]) }
          const avg = a => a.reduce((x, y) => x + y, 0) / a.length;
          return { hit: avg(hit), between: avg(between), hot: Math.max(...hot), errors: p.errors.length, png: await p.shot() };
        } finally { await p.close() }
      };
      try {
        const film = await measure('film'), faith = await measure('faithful'), r = v => v.toFixed(1);
        ok(`film grade: brightness between hits ${r(film.between)} is above faithful ${r(faith.between)} (x${(film.between / faith.between).toFixed(2)})`, film.between > faith.between * 1.2 && !film.errors);
        ok(`film grade: hits still pump, hit/between ${r(film.hit)}/${r(film.between)} = x${(film.hit / film.between).toFixed(2)} (at least x1.5; faithful x${(faith.hit / faith.between).toFixed(2)})`, film.hit / film.between >= 1.5);
        ok(`film grade: nothing clips on hits (at most ${(film.hot * 100).toFixed(2)}% of pixels pure white, under 1%)`, film.hot < 0.01);
        // faithful is the page phase-viz's grade made before the film grade existed: lights, vignette and post all off,
        // the same particle count; and switching a film page to faithful live draws that same picture
        const og = path.join(dir, 'grade-film'), p = await open(fileUrl(path.join(og, 'film.html')), 270, 480); let same = false;
        try { await p.run(`Promise.resolve(film.set({grade:'faithful'})).then(()=>film.draw(${kt[3]})).then(paint)`); const a = await p.shot();
          const q = await open(fileUrl(path.join(dir, 'grade-faithful', 'film.html')), 270, 480); try { await q.run(`Promise.resolve(film.draw(${kt[3]})).then(paint)`); same = a.equals(await q.shot()) } finally { await q.close() } } finally { await p.close() }
        ok('--faithful yes draws the same picture as a film page switched to grade faithful', same);
      } catch (e) { console.log(`skip  grade check (${e.message.split('\n')[0].slice(0, 120)})`) }
    }
  } finally { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }) }
  if (failed) throw new Refuse(`audioviz self-test: ${failed} failed, ${pass} passed`);
  return `audioviz self-test: ${pass} passed`;
}

async function main(argv) {
  const cmd = argv[0], { flags: f, pos } = parse(argv.slice(1));
  if (cmd === 'analyse' || cmd === 'analyze') return cmdAnalyse(pos[0], f);
  if (cmd === 'make') return cmdMake(pos[0], f);
  if (cmd === 'test') return selfTest();
  fail('node scripts/audioviz.mjs analyse song.wav [--fps 30] [--out song.features.json] | make song.features.json --out <folder> [--look neon] | test');
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  try { console.log(await main(process.argv.slice(2))) }
  catch (e) { if (e instanceof Refuse) { console.error(String(e.message).replace(/\.$/, '')); process.exit(e.exit) } throw e }
}
