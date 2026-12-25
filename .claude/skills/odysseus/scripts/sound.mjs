// node sound.mjs film.html sound.wav : makes the effects and a quiet bed from film.sounds = [{t, type, gain, pitch}] and film.music
import './oops.js'; // plain-English errors
import fs from 'fs'; import { open, args, fileUrl } from './browser.mjs';
const a = args(process.argv.slice(2)), [page, out] = a._; if (!page || !out) { console.error('node sound.mjs film.html sound.wav'); process.exit(1) }
const b = await open(fileUrl(page), 640, 360); const film = await b.run('({seconds:film.seconds,sounds:film.sounds||[],music:film.music||null})'); await b.close();
const R = 48000, N = Math.ceil(film.seconds * R), L = new Float32Array(N), Q = new Float32Array(N);
let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 1073741823.5 - 1, TAU = Math.PI * 2;
const add = (t, dur, f, g = 1, pan = 0) => { const i0 = Math.round(t * R), n = Math.round(dur * R); for (let i = 0; i < n; i++) { const j = i0 + i; if (j < 0 || j >= N) continue; const x = f(i / R, i / n) * g; L[j] += x * (1 - Math.max(0, pan)); Q[j] += x * (1 + Math.min(0, pan)) } };
const lp = c => { let y = 0; return x => y += (x - y) * c }, sin = (f, t) => Math.sin(TAU * f * t);
const FX = {
  pop: (e, p) => add(e.t, .12, (t, u) => sin(380 * p * (1 + 1.2 * u), t) * Math.exp(-t * 38), .5 * e.gain, e.pan),
  click: (e, p) => add(e.t, .04, t => rnd() * Math.exp(-t * 200) + sin(1900 * p, t) * Math.exp(-t * 160) * .5, .35 * e.gain, e.pan),
  tick: (e, p) => add(e.t, .05, t => sin(2600 * p, t) * Math.exp(-t * 130), .22 * e.gain, e.pan),
  scratch: (e, p) => { const f = lp(.5), d = e.dur || .5; add(e.t, d, (t, u) => f(rnd()) * (.45 + .55 * Math.abs(sin(9 * p, t))) * Math.sin(Math.PI * u), .12 * e.gain, e.pan) },
  whoosh: (e, p) => { const d = e.dur || .45; let y = 0; add(e.t, d, (t, u) => { y += (rnd() - y) * (.02 + .25 * Math.sin(Math.PI * u) * p); return y * Math.sin(Math.PI * u) }, .9 * e.gain, e.pan) },
  thud: (e, p) => add(e.t, .35, t => sin(90 * p * Math.exp(-t * 5), t) * Math.exp(-t * 12) + rnd() * Math.exp(-t * 90) * .3, .8 * e.gain, e.pan),
  hit: (e, p) => { add(e.t, .9, t => sin(58 * p, t) * Math.exp(-t * 4), .8 * e.gain); add(e.t, .18, t => rnd() * Math.exp(-t * 30), .35 * e.gain) },
  ding: (e, p) => add(e.t, 1.2, t => (sin(1046 * p, t) + .4 * sin(2093 * p, t) + .2 * sin(3140 * p, t)) * Math.exp(-t * 4), .22 * e.gain, e.pan),
  pluck: (e, p) => add(e.t, .9, t => (sin(220 * p, t) + .5 * sin(440 * p, t) + .25 * sin(660 * p, t)) * Math.exp(-t * 5), .25 * e.gain, e.pan),
  step: (e, p) => { const f = lp(.12); add(e.t, .09, t => f(rnd()) * Math.exp(-t * 55), 1.2 * e.gain, e.pan) },
  boing: (e, p) => add(e.t, .5, t => Math.sin(TAU * 170 * p * t + 5 * Math.sin(TAU * 13 * t)) * Math.exp(-t * 7), .35 * e.gain, e.pan),
  blip: (e, p) => add(e.t, .09, t => Math.sign(sin(660 * p, t)) * (1 - t / .09), .14 * e.gain, e.pan),
  wind: e => { const f = lp(.015), g = lp(.0002), d = e.dur || film.seconds; add(e.t, d, (t, u) => f(rnd()) * (1 + 6 * Math.abs(g(rnd()))) * Math.min(1, t, d - t), 1.6 * e.gain) },
  hum: (e, p) => { const d = e.dur || film.seconds; add(e.t, d, t => (sin(55 * p, t) + .5 * sin(110 * p, t) + .2 * sin(165 * p, t)) * Math.min(1, t, d - t), .12 * e.gain) },
};
for (const e of film.sounds) { if (!FX[e.type]) throw Error('no sound called ' + e.type + '. Use: ' + Object.keys(FX).join(' ')); FX[e.type]({ gain: 1, pan: 0, ...e }, e.pitch || 1) }
if (film.music) { // {bpm, notes:'A3 C4 E4 ...', voice:'pluck'|'blip', gain, from, to}
  const m = { bpm: 96, voice: 'pluck', gain: .5, from: 0, to: film.seconds - 1, ...film.music }, K = { C: 0, 'C#': 1, D: 2, Eb: 3, E: 4, F: 5, 'F#': 6, G: 7, Ab: 8, A: 9, Bb: 10, B: 11 }, notes = m.notes.trim().split(/\s+/), step = 30 / m.bpm;
  for (let i = 0, t = m.from; t < m.to; i++, t += step) { const k = notes[i % notes.length].match(/^([A-G][#b]?)(\d)$/); if (!k) continue; const hz = 440 * 2 ** ((K[k[1]] + (k[2] - 4) * 12 - 9) / 12); FX[m.voice]({ t, gain: m.gain, pan: i % 2 ? .25 : -.25 }, hz / (m.voice === 'blip' ? 660 : 220)) }
}
let pk = 0; for (let i = 0; i < N; i++) pk = Math.max(pk, Math.abs(L[i]), Math.abs(Q[i])); const g = pk ? Math.min(1, .85 / pk) : 1;
const w = Buffer.alloc(44 + N * 4); w.write('RIFF', 0); w.writeUInt32LE(36 + N * 4, 4); w.write('WAVEfmt ', 8); w.writeUInt32LE(16, 16); w.writeUInt16LE(1, 20); w.writeUInt16LE(2, 22); w.writeUInt32LE(R, 24); w.writeUInt32LE(R * 4, 28); w.writeUInt16LE(4, 32); w.writeUInt16LE(16, 34); w.write('data', 36); w.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) { w.writeInt16LE(Math.round(L[i] * g * 32767), 44 + i * 4); w.writeInt16LE(Math.round(Q[i] * g * 32767), 46 + i * 4) }
fs.writeFileSync(out, w); console.log('wrote', out, film.sounds.length, 'sounds');
