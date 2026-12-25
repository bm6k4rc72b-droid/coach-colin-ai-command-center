// Synthesises the music bed and every sound effect for the launch Short from the word timings, so nothing has an unknown licence.
// node sound/synth.mjs  -> sound/bed.wav, sound/sfx.wav (48 kHz stereo). Then sound/mix.sh mixes them with the voice.
import fs from 'node:fs';
const SR = 48000;
const { W } = JSON.parse(fs.readFileSync('G:/Claude/Claude Skills/remotion/public/launch/keys.json', 'utf8'));
const n = w => w.toLowerCase().replace(/[^a-z0-9']/g, '');
const T = (w, a = 0) => { const x = W.find(v => n(v.w) === w && v.s >= a); if (!x) throw new Error(w); return x.s; };
const END = W.at(-1).e + 0.45, N = Math.ceil(END * SR);
const bed = [new Float32Array(N), new Float32Array(N)], sfx = [new Float32Array(N), new Float32Array(N)];
let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 * 2 - 1;
const add = (buf, t0, len, fn, pan = 0) => { const a = Math.floor(t0 * SR); for (let i = 0; i < len * SR; i++) { const j = a + i; if (j < 0 || j >= N) continue; const v = fn(i / SR); buf[0][j] += v * (1 - pan) ; buf[1][j] += v * (1 + pan); } };

// ---- sound effects
const hit = (t, g = 1, low = 52) => { add(sfx, t, 1.2, x => g * (Math.sin(2 * Math.PI * (low + 90 * Math.exp(-x * 30)) * x) * Math.exp(-x * 4.5) * 0.9 + rnd() * Math.exp(-x * 40) * 0.35)); };
const tick = (t, g = 0.25, f = 3200) => add(sfx, t, 0.03, x => g * Math.sin(2 * Math.PI * f * x) * Math.exp(-x * 220) + g * 0.4 * rnd() * Math.exp(-x * 400));
const key = (t, g = 0.16) => add(sfx, t, 0.05, x => g * rnd() * Math.exp(-x * 120) + g * Math.sin(2 * Math.PI * (1800 + 400 * Math.random()) * x) * Math.exp(-x * 300), (Math.random() - 0.5) * 0.4);
const whoosh = (t, len = 0.45, g = 0.45) => { let lp = 0; add(sfx, t - len, len + 0.1, x => { const k = Math.min(1, x / len); const c = 0.02 + 0.5 * k * k; lp += c * (rnd() - lp); return g * lp * Math.sin(Math.PI * Math.min(1, x / (len + 0.1))); }); };
const thud = (t, g = 1) => add(sfx, t, 1.4, x => g * Math.sin(2 * Math.PI * (38 + 30 * Math.exp(-x * 12)) * x) * Math.exp(-x * 2.6));
const tapestop = (t, g = 0.5) => add(sfx, t, 0.5, x => { const f = 220 * Math.max(0.05, 1 - x * 2); return g * Math.sign(Math.sin(2 * Math.PI * f * x * (1 - x))) * 0.25 * Math.exp(-x * 3); });
const clack = (t, g = 0.5) => add(sfx, t, 0.12, x => g * (rnd() * Math.exp(-x * 90) + Math.sin(2 * Math.PI * 420 * x) * Math.exp(-x * 60)));
const riser = (t0, t1, g = 0.25) => { let lp = 0; add(sfx, t0, t1 - t0, x => { const k = x / (t1 - t0); lp += (0.01 + 0.4 * k * k) * (rnd() - lp); return g * k * k * (lp + 0.3 * Math.sin(2 * Math.PI * (200 + 900 * k * k) * x)); }); };

// 1 context: a tick per flood cut, braking, then the hit on "styles" after 0.3 s of silence
{ const st = T('styles'); let t = 0.05; while (t < st - 0.3) { tick(t); t += t < 0.9 ? 0.1 : 0.1667; } hit(st, 1.1); }
// 2 lean: a mid hit per named style, typing under the prompt, hit on "look"
for (const w of ['cave', 'cyberpunk', 'clay', 'courtroom']) hit(T(w), 0.55, 70);
{ const a = T('prompt') - 0.15, b = T('look'); for (let t = a; t < b; t += 0.055 + Math.random() * 0.03) key(t, 0.09); hit(b, 0.7, 60); }
// 3 snapback: music cut, low thud on "boring", tiles clatter
thud(T('boring'), 1.2); for (let i = 0; i < 12; i++) clack(T('boring') + i * 0.03 + Math.random() * 0.03, 0.18);
// 4-6: typing, enter, whoosh + hit on "film", flashes, riser into "blueprint"
{ const a = T('give') + 0.25, b = T('sentence'); for (let t = a; t < b; t += 0.045 + Math.random() * 0.025) key(t, 0.12); tick(b, 0.5, 900); }
whoosh(T('film')); hit(T('film'), 0.8);
hit(T('watercolor'), 0.6, 64); hit(T('anime'), 0.7, 60); riser(T('anime') + 0.1, T('blueprint') - 0.3, 0.22); hit(T('blueprint'), 1.2, 48);
// 7-8: tape stop on "video", a clack per lane, hit when the timeline is full
tapestop(T('video')); for (const w of ['script', 'camera', 'light', 'sound']) clack(T(w), 0.55); clack(T('thumbnail'), 0.55); hit(T('thumbnail'), 0.7, 66);
// 9: row ticks, typing, riser, silence, biggest hit on "yes"
{ const a = T('21'), b = T('makes', T('21')); for (let i = 0; i < 21; i++) tick(a + i * (b - a) / 21, 0.12, 2400); const c = T('nothing'), y = T('yes'); for (let t = c; t < y - 0.15; t += 0.05) key(t, 0.1); riser(T('stage') + 0.2, y - 0.3, 0.28); hit(y, 1.4, 44); }
// 10-11: hit on "Odysseus", a soft tick on the last word that starts the loop
hit(T('kind'), 0.6, 62); hit(T('odysseus'), 1.1, 50); whoosh(T('pick') + 0.2, 0.6, 0.3); tick(W.at(-1).s, 0.3);

// ---- the bed: 100 bpm pulse in A minor, cut before "boring", back on "give", lifts into each peak, out at the end
const bpm = 100, beat = 60 / bpm, cutA = T('boring') - 0.3, cutB = T('give');
const chord = t => t < T('free') ? [110, 130.81, 164.81] : [110, 138.59, 164.81]; // A minor, then A major for the payoff
let lp = 0;
for (let i = 0; i < N; i++) {
  const t = i / SR; if (t > cutA && t < cutB) continue;
  const ph = (t % beat) / beat, bar = Math.floor(t / beat);
  const kick = Math.sin(2 * Math.PI * (45 + 80 * Math.exp(-ph * beat * 35)) * ph * beat) * Math.exp(-ph * beat * 9) * 0.55;
  const hat = (Math.floor(t / (beat / 2)) % 2 ? 1 : 0) * rnd() * Math.exp(-((t % (beat / 2)) * 60)) * 0.08;
  const lift = (t > T('same') && t < T('blueprint')) || (t > T('21') && t < T('yes')) ? 1.4 : 1;
  const pad = chord(t).reduce((s, f, k) => s + Math.sin(2 * Math.PI * f * t + k) * 0.06 + Math.sin(2 * Math.PI * f * 1.003 * t) * 0.04, 0);
  lp += 0.08 * (pad - lp);
  const bass = Math.sin(2 * Math.PI * 55 * t) * 0.18 * (1 - ph * 0.7);
  const fade = Math.min(1, (END - t) / 0.4, t / 0.05 + 0.2, t > cutB ? (t - cutB) / 0.25 : 1);
  const v = (kick + hat + lp * 2.2 + bass) * lift * fade * 0.6;
  bed[0][i] = v; bed[1][i] = v * 0.97;
}
const wav = (f, b) => { const L = b[0].length, buf = Buffer.alloc(44 + L * 4); buf.write('RIFF', 0); buf.writeUInt32LE(36 + L * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(L * 4, 40);
  let peak = 0; for (const c of b) for (const x of c) peak = Math.max(peak, Math.abs(x)); const g = peak > 0.95 ? 0.95 / peak : 1;
  for (let i = 0; i < L; i++) for (let c = 0; c < 2; c++) buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, b[c][i] * g)) * 32767), 44 + i * 4 + c * 2); fs.writeFileSync(f, buf); };
wav('sound/bed.wav', bed); wav('sound/sfx.wav', sfx);
console.log('bed + sfx', END.toFixed(2), 's');
