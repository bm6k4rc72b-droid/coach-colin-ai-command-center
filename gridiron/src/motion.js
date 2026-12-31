// How a man gets about. A map of ways to move, with speed ahead up one side and speed sideways along the other: wherever he is on the map he moves like his nearest neighbours, mixed.
import { abs, min, max, clamp } from './core.js';
const F = ['h', 'pitch', 'wide', 'yaw', 'sy', 'bob', 'duty', 'cad', 'lift', 'arm', 'guard', 'turn', 'sway', 'drop'];
//                  ahead side    hips  lean wide  hips  chest bounce ground steps lift arms hands hips  over  hip
//                                high       feet  twist twist        time   a sec          up    round foot  drop
export const WAYS = {
  stand:     [[0, 0],      [.975, .04, .13, 0, 0, 0, .66, 1.20, .07, 0, 0, 0, 0, 0]],
  walk:      [[1.7, 0],    [.962, .04, .105, .08, .14, .020, .62, 1.80, .10, .32, 0, 0, .026, .045]],
  jog:       [[4.6, 0],    [.942, .18, .08, .10, .24, .040, .41, 2.35, .28, .72, 0, 0, .014, .060]],
  sprint:    [[9.6, 0],    [.930, .26, .05, .14, .36, .030, .28, 3.05, .56, 1.05, 0, 0, .006, .045]],
  stepback:  [[-1.6, 0],   [.935, .14, .14, .05, .06, .012, .62, 1.80, .09, .2, .4, 0, .02, .03]],
  backpedal: [[-5.6, 0],   [.83, .50, .15, .05, .10, .016, .46, 3.30, .20, .45, .35, 0, .01, .03]],
  shuffleL:  [[0, 3.2],    [.86, .28, .27, .02, .03, .012, .54, 3.30, .10, .1, 1, 0, .02, .02]],
  shuffleR:  [[0, -3.2],   [.86, .28, .27, .02, .03, .012, .54, 3.30, .10, .1, 1, 0, .02, .02]],
  crossL:    [[1.2, 7],    [.89, .24, .10, .12, .20, .024, .42, 2.85, .30, .7, .2, .62, .01, .04]],
  crossR:    [[1.2, -7],   [.89, .24, .10, .12, .20, .024, .42, 2.85, .30, .7, .2, -.62, .01, .04]],
};
const N = Object.values(WAYS), n = N.length, INV = N.map(([p]) => N.map(([q]) => { const x = q[0] - p[0], y = q[1] - p[1], l = x * x + y * y; return l ? [x / l, y / l] : null; })), W = new Float64Array(n);
export const names = Object.keys(WAYS), weights = () => Object.fromEntries(names.map((k, i) => [k, W[i]]));
export function mix(fw, sd, o = {}) { let s = 0; for (let i = 0; i < n; i++) { const p = N[i][0], x = fw - p[0], y = sd - p[1]; let w = 1; for (let j = 0; j < n && w > 0; j++) { const q = INV[i][j]; if (q) w = min(w, 1 - (x * q[0] + y * q[1])); } W[i] = w = max(0, w); s += w; } for (let k = 0; k < F.length; k++) o[F[k]] = 0; for (let i = 0; i < n; i++) { const w = W[i] /= s || 1; if (w) { const v = N[i][1]; for (let k = 0; k < F.length; k++) o[F[k]] += w * v[k]; } } return o; }
// a joint on a spring: it arrives a touch late, goes a touch past and settles
export function spring(O, k, to, rate, dt) { const V = O.v ||= {}, w = min(rate * 1.2, 24), m = dt > .017 ? 2 : 1, h = dt / m; let v = V[k] || 0; for (let i = 0; i < m; i++) { v += ((to - O[k]) * w * w - 1.3 * w * v) * h; O[k] += v * h; } V[k] = v; }
// feet only push while they are on the grass. The share of push is evened out so a man's top speed and quickness stay what they were
export const push = b => { const d = min(1, 2 * (b.L?.duty ?? 1)); if (d >= 1 || !b.f) return 1; const e = d + (1 - d) * .35; return (b.f[0].st || b.f[1].st ? 1 : .35) / e; };
