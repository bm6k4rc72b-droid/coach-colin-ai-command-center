// What the eye can see: the city only shades what is in front of you and not hidden behind a wall.
import { open } from './lib.mjs'; const o = await open('test&tier=0&nosave'); await o.ready();
let bad = 0; const ok = (n, c, d = '') => { console.log(c ? 'ok  ' : 'FAIL', n, d); if (!c) bad++; };
const r = await o.p.evaluate(() => {
  const T = window.T, G = T.G, out = {};
  T.start(1); G.mode = 'play'; T.Pl.place(0, 40, 0);
  for (let i = 0; i < 30; i++) { G.dt = 1 / 30; G.t += 1 / 30; G.time += 1 / 30; T.turn(1 / 30); }
  const E = G.view, V = E.test, f = [E.fx, E.fz];
  const at = (d, side) => [E.x + f[0] * d + f[1] * side, E.z + f[1] * d - f[0] * side];
  const A = at(60, 0), B = at(-60, 0), C = at(6, 2), D = at(-60, 120);
  out.eye = { near: E.near, on: E.on, cos: +E.cos.toFixed(3) };
  out.ahead = V.inView(A[0], A[1], 1);
  out.behind = V.inView(B[0], B[1], 1);
  out.close = V.sees(C[0], C[1], 1, 3);
  out.wide = V.inView(D[0], D[1], 1);
  // every piece of the world the city put down should be reachable when you stand on it
  let hit = 0, miss = 0;
  for (let k = 0; k < 40; k++) { const p = at(10 + k, 0); (V.sees(p[0], p[1], 1.5, 3) ? hit++ : miss++); }
  out.hit = hit; out.miss = miss;
  return out;
});
console.log(JSON.stringify(r));
ok('the eye knows where it looks', r.eye.on === 1 && r.eye.near >= 20 && r.eye.cos > -1 && r.eye.cos < 1, JSON.stringify(r.eye));
ok('what is in front of you is drawn', r.ahead === true);
ok('what is behind you is not', r.behind === false);
ok('anything at your feet is always drawn', r.close === true);
ok('what is off to one side and behind is left out', r.wide === false);
ok('the street you face stays whole', r.hit >= 30, r.hit + ' of 40 spots down the street');
ok('no errors', o.errs.length === 0, o.errs.join(' ').slice(0, 200));
await o.close(); process.exit(bad ? 1 : 0);
