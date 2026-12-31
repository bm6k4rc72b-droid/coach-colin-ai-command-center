// Throwing and catching, played back from recorded rows (assets/moves.bin, made by tools/motion/clips.py) and laid over the feet and the steering the game already does.
import { V3, Qt, unzip, file, clamp, floor } from './core.js';
export const CL = {}; const W = 67; let D;
export async function loadClips() { const buf = await unzip(await file('moves.bin')), n = new DataView(buf).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))); D = new Int16Array(buf, 4 + n); Object.assign(CL, H.clips); }
export const sample = { q: Array.from({ length: 16 }, () => Qt()), r: V3() };
// every bone at a row (30 a second), the ball leaves or lands at row k
export function read(name, row, o = sample) { const c = CL[name], x = clamp(row, 0, c.l - 1.001), i = floor(x), f = x - i, a = (c.s + i) * W, b = a + W, K = 1 / 32767;
  for (let j = 0; j < 16; j++) { const p = a + j * 4, q = b + j * 4, s = D[p] * D[q] + D[p + 1] * D[q + 1] + D[p + 2] * D[q + 2] + D[p + 3] * D[q + 3] < 0 ? -1 : 1, g = 1 - f, h = f * s; o.q[j].set(D[p] * g + D[q] * h, D[p + 1] * g + D[q + 1] * h, D[p + 2] * g + D[q + 2] * h, D[p + 3] * g + D[q + 3] * h).normalize(); }
  return o.r.set((D[a + 64] * (1 - f) + D[b + 64] * f) * 4 * K, (D[a + 65] * (1 - f) + D[b + 65] * f) * 4 * K, (D[a + 66] * (1 - f) + D[b + 66] * f) * 4 * K), o; }
