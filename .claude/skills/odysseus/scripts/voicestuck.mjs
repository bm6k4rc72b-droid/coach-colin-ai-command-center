// stuck.mjs voice.wav [from] [to] : finds "frozen" voice (the same spectrum held while loud, a stuck or buzzing syllable)
// and stutters (a 60-300 ms slice that repeats right after itself)
import { spawnSync } from 'child_process';
const [f, a = 0, b = 1e9] = process.argv.slice(2), SR = 16000;
const r = spawnSync('ffmpeg', ['-v', 'error', '-i', f, '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 30 });
const x = new Float32Array(r.stdout.buffer, r.stdout.byteOffset, r.stdout.length / 4);
const H = 160, N = 512, NB = 48; // 10 ms hop, 32 ms window, 48 log bands
const fr = []; const cs = [], sn = [];
for (let k = 0; k < N / 2; k++) { cs.push([]); sn.push([]); }
const bands = Array.from({ length: NB }, (_, i) => [Math.floor(2 * Math.pow(128, i / NB)), Math.floor(2 * Math.pow(128, (i + 1) / NB)) + 1]);
for (let s = 0; s + N < x.length; s += H) {
  const t = s / SR; if (t < +a - 1 || t > +b + 1) { fr.push(null); continue; }
  let e = 0; for (let i = 0; i < N; i++) e += x[s + i] * x[s + i]; e = Math.sqrt(e / N);
  const v = new Float32Array(NB);
  for (let bi = 0; bi < NB; bi++) { const [lo, hi] = bands[bi]; let m = 0;
    for (let k = lo; k < Math.min(hi, N / 2); k++) { let re = 0, im = 0; for (let i = 0; i < N; i += 2) { const w = x[s + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N)); re += w * Math.cos(2 * Math.PI * k * i / N); im -= w * Math.sin(2 * Math.PI * k * i / N); } m += Math.hypot(re, im); }
    v[bi] = Math.log(1e-6 + m); }
  fr.push({ t, e, v });
}
const cor = (p, q) => { let mp = 0, mq = 0; for (let i = 0; i < NB; i++) { mp += p[i]; mq += q[i]; } mp /= NB; mq /= NB; let sxy = 0, sxx = 0, syy = 0; for (let i = 0; i < NB; i++) { const u = p[i] - mp, w = q[i] - mq; sxy += u * w; sxx += u * u; syy += w * w; } return sxy / Math.sqrt(sxx * syy + 1e-12); };
const peak = Math.max(...fr.filter(Boolean).map(z => z.e));
// frozen: >= 15 frames (150 ms) in a row, loud, each frame almost the same as the one before
const out = []; let run = 0, st = 0;
for (let i = 1; i < fr.length; i++) { const p = fr[i - 1], q = fr[i];
  const same = p && q && q.e > peak * 0.12 && cor(p.v, q.v) > 0.985 && Math.abs(q.e - p.e) < 0.15 * p.e;
  if (same) { if (!run) st = p.t; run++; } else { if (run >= 15 && st >= +a && st <= +b) out.push(`FROZEN  ${st.toFixed(2)} s for ${(run * 10)} ms`); run = 0; } }
// stutter: a slice of L frames that matches the next L frames closely (a syllable said twice back to back)
for (const L of [8, 12, 18, 25]) for (let i = 0; i + 2 * L < fr.length; i += 2) {
  const A = fr.slice(i, i + L), B = fr.slice(i + L, i + 2 * L); if (A.some(z => !z) || B.some(z => !z)) continue;
  if (A[0].t < +a || A[0].t > +b) continue; if (A.some(z => z.e < peak * .1) || B.some(z => z.e < peak * .1)) continue;
  let c = 0; for (let k = 0; k < L; k++) c += cor(A[k].v, B[k].v); c /= L;
  if (c > 0.93) { out.push(`STUTTER ${A[0].t.toFixed(2)} s: ${L * 10} ms repeats right after itself (match ${c.toFixed(3)})`); i += 2 * L; }
}
out.sort((p, q) => parseFloat(p.slice(8)) - parseFloat(q.slice(8)));
console.log(out.join('\n') || 'none'); console.log(out.length ? `STUCK FAIL ${out.length}` : 'STUCK PASS');
