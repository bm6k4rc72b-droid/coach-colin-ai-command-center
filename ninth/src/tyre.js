// How a car holds the road: an engine with gears, four springs, and four tyres that can each let go on their own.
// The approach is studied from Godot Easy Vehicle Physics by DAShoe1 (MIT): slip decides grip, weight decides how much of it there is, and assists catch the car before the driver has to. Written afresh for this game.
import { PI, sin, cos, abs, min, max, sqrt, atan2, exp, hypot, sign, clamp, lerp, sm, damp, SET } from './core.js'; import * as M from './map.js';
const PEAK = .135, GEAR = [0, 9, 17, 27, 39, 90];   // the slip angle where a tyre holds best, and the speeds where the box changes up
// where the power goes, how far the weight sits forward, how soft it rides, how strongly the back steps out
const SET_ = { sedan: { fwd: 1, bal: .58, ride: 8.6 }, taxi: { bal: .54, ride: 7.4 }, hatch: { fwd: 1, bal: .61, ride: 9.4 }, suv: { all: 1, bal: .55, ride: 7.6, high: .74 }, minivan: { fwd: 1, bal: .57, ride: 7.4, high: .72 }, police: { bal: .53, ride: 9.6 }, pickup: { bal: .56, ride: 8, high: .74 }, van: { bal: .5, ride: 7.4, high: .85 }, box: { bal: .46, ride: 7, high: 1 }, bus: { bal: .42, ride: 6, high: .95 }, sport: { bal: .48, ride: 11.5, high: .42 }, moto: { bal: .5, ride: 9.5 }, formula: { bal: .51, ride: 12, high: .38 }, apex: { bal: .46, ride: 12, high: .38 }, works: { bal: .53, ride: 11, high: .46 }, pocket: { fwd: 1, bal: .59, ride: 11.5, high: .46 }, estate: { all: 1, bal: .54, ride: 10.5, high: .48 }, drift: { bal: .53, ride: 11, high: .44 }, supercar: { bal: .43, ride: 12.5, high: .38 }, rally: { all: 1, bal: .56, ride: 9, high: .52 }, trail: { all: 1, bal: .52, ride: 6.8, high: .80 }, limo: { bal: .52, ride: 6.4 }, volt: { all: 1, bal: .50, ride: 9.4, high: .40 }, cruiser: { bal: .55, ride: 5.2, high: .62 }, micro: { bal: .45, ride: 8.6, high: .56 }, roadster: { bal: .51, ride: 9.6, high: .42 } };
export const curve = x => x < 1 ? x * (1.5 - .5 * x * x) : max(.86, 1 - (x - 1) * .06);   // grip against slip: climbs, peaks, then slides
export const grass = (x, z) => x > -95 && x < 95 && z > -385 && z < -191 ? 1 : 0;
export function rig(c) { const h = c.h, S = c.S = { all: 0, fwd: 0, high: .56, ...SET_[c.kind] || SET_.sedan }; c.q = new Float32Array(4); c.qv = new Float32Array(4); c.bump = new Float32Array(4); c.load = new Float32Array(4).fill(2.4); c.sat = new Float32Array(4); c.gear = 1; c.rpm = .15; c.shift = 0; c.over = 0; c.spinF = 0; const T = h.T || .12; c.WH = [[h.F, T, 0], [h.F, -T, 0], [h.R, T, 1], [h.R, -T, 1]]; c.J = (c.L * c.L * 4 + c.W * c.W * 4) / 12 * 1.1; }
function engine(c, f, gas, dt) {   // how hard the engine pushes, per kilo
  const T = c.T, v = abs(f); if (c.shift > 0) c.shift -= dt; else if (v > GEAR[c.gear] * T.top / 44 && c.gear < 5) { c.gear++; c.shift = /sport|moto|formula|apex|works|pocket|supercar|drift|rally/.test(c.kind) ? .07 : .16; } else if (c.gear > 1 && v < GEAR[c.gear - 1] * T.top / 44 * .78) c.gear--;
  const lo = GEAR[c.gear - 1] * T.top / 44 * .62, hi = min(GEAR[c.gear], 50) * T.top / 44, r = clamp((v - lo) / (hi - lo)); c.rpm = damp(c.rpm, clamp(.16 + r * .84 + (c.over > .1 ? .25 : 0), .15, 1.05), 14, dt); const pull = .86 + .30 * sin(PI * clamp(.2 + r * .75));   // strongest in the middle of each gear
  return gas * T.p * (1 - (v / T.top) ** 2) * (v < 9 ? 1.28 : 1.04) * pull * (c.shift > 0 ? .25 : 1);
}
// one short step. f is speed along the car, r is speed sideways (left is positive); both change here, and so does c.w, the turning
export function grip(c, f, r, dt, wet, dmg, on, me) {
  const T = c.T, I = c.in, S = c.S, moto = c.kind === 'moto', v = abs(f), gas = on ? I.gas : 0, F = c.h.F, R = c.h.R, base = F - R, soft = grass(c.x, c.z), mu = T.g * (moto ? 1.32 : 1.2) * wet * (soft ? .74 : 1) * (me ? SET.assist ? 1.1 : 1 : 1.14), hb = I.hb, BK = min(1.42, 1.42 * (wet + .2));
  // the wheel only turns as far as the front tyres can use, so full lock at speed does not plough straight on
  const beta = atan2(r, max(v, 2)), loose = sign(beta) * max(0, abs(beta) - PEAK), most = min(moto ? .5 : .62, atan2(base * mu * .92, max(1, f * f)) + (me ? PEAK * 1.05 : PEAK * .8)), aim = clamp(I.st, -1, 1) * most, save = v > 5 && f > 0 ? clamp(loose * (me ? SET.assist ? .85 : .55 : .9), -.5, .5) : 0; c.steer = damp(c.steer, clamp(aim + save, -.68, .68), abs(aim) > abs(c.steer) ? 9 : 13, dt);
  let push = 0, stop = 0; const back = gas > 0 && f < -.6, brk = gas < 0 && f > .6; if (back || brk) stop = abs(gas) * 13.5; else if (gas > 0) push = engine(c, f, gas, dt) * dmg; else if (gas < 0) push = gas * 5 * max(0, 1 + f / 9); c.brake = back || brk || (on && !gas && f < .4) ? 1 : 0; if (!gas) c.rpm = damp(c.rpm, .15 + .5 * clamp(v / 50), 5, dt);
  const roll = (on ? .10 : .8) * v + (on ? .25 : 1.6) * min(1, v) + soft * min(1, v) * (1.2 + v * .06); let ax = -sign(f) * roll, ay = 0, tw = 0, sat = 0, sumN = 0; for (let i = 0; i < 4; i++) sumN += c.load[i]; const nk = sumN > .01 ? 9.8 / sumN : 0; c.over = 0;
  const cs = cos(c.steer), sn = sin(c.steer);
  for (let i = 0; i < 4; i++) {
    const [l, a, rear] = c.WH[i], N = c.load[i] * nk / 9.8, n = N * (1 - .10 * clamp(N * 4 - 1, -.8, 1.4)), top = mu * n; if (n <= 0) continue; let vl = f - c.w * a, va = r + c.w * l; if (!rear) { const p = vl * cs + va * sn; va = va * cs - vl * sn; vl = p; }
    const share = S.all ? .25 : (S.fwd ? !rear : rear) ? .5 : 0; let fx = push * share, fy = 0, x = 0; const slow = abs(va) / dt * N * .9;
    if (hb && rear) { const m = hypot(vl, va), k = min(top * .8, m / dt * N); fx = -vl / (m || 1) * k; fy = -va / (m || 1) * k * .8; x = 1.6 * min(1, m / 4); }
    else {
      if (stop) fx = -sign(f) * min(stop * (rear ? .19 : .31), top * (soft ? 1 : BK), v / dt * .25);   // the brakes know not to lock
      const can = stop ? top * BK : top; if (abs(fx) > can * .97) { c.over = max(c.over, abs(fx) / can - .97); x = 1 + (abs(fx) / can - .97) * 2; fx = sign(fx) * can * .97; }
      const al = atan2(abs(va), max(abs(vl), 2.2)) / PEAK, left = sqrt(max(.05, 1 - (fx / can) ** 2 * (stop ? .72 : .9))); fy = -sign(va) * min(top * curve(al) * left, slow); x = max(x, al * .82);
    }
    c.sat[i] = x; sat = max(sat, x * min(1, v / 5)); if (!rear) { const p = fx * cs - fy * sn; fy = fx * sn + fy * cs; fx = p; } ax += fx; ay += fy; tw += (l * fy - a * fx) / c.J;
  }
  const f0 = f; f += ax * dt; r += ay * dt;   // the turn itself is added when the body's direction moves on
  if (f0 * f < 0 && !gas) f = 0; c.w += tw * dt;
  // catching a slide: free to hang the tail out on purpose, steadied when it happens by accident
  const lim = me ? hb || c.drift > 0 ? moto ? .34 : .66 : SET.assist ? .20 : .34 : .17; c.drift = hb && v > 6 ? 1.1 : max(0, (c.drift || 0) - dt * (gas > .3 && abs(beta) > .16 && abs(I.st) > .2 ? .35 : 2.2)); if (me && hb && hypot(f, r) > 6 && abs(beta) < lim) c.w += I.st * (moto ? 1 : 2.2) * dt; const go = hypot(f, r), past = go > 4 ? abs(atan2(r, f)) - lim : 0; if (past > 0) { const q = min(1, (me ? 9 : 14) * dt), t = sign(r) * (past * 5 + max(0, mu / go * .6)); if (t * sign(r) > c.w * sign(r)) c.w = lerp(c.w, t, q); } if (f > 3 && !hb && c.drift <= 0) c.w -= (c.w - clamp(f * Math.tan(clamp(c.steer + beta, -.6, .6)) / base, -mu / v * 1.1, mu / v * 1.1)) * min(1, (me ? 2.6 : 6) * dt);
  // creeping along, a car simply goes where its wheels point
  const k = sm(4.5, 1.2, v); if (k > 0) { const want = f * Math.tan(c.steer) / base; c.w = lerp(c.w, want, k * min(1, 16 * dt)); r *= exp(-k * 14 * dt); } c.w = clamp(c.w, -2.7, 2.7);
  if (!on && abs(f) < .06) f = 0; const s = stop && !soft && v > 9 && abs(gas) > .6 ? .28 : 0; c.slip = v > 2.5 ? clamp(max((sat - 1.25) * .34, s, c.over * .8 * min(1, v / 4), hb && v > 5 ? .5 : 0)) : c.over > .15 && gas > .5 ? min(.6, c.over) : 0; return [f, r];
}
// four springs hold the body up. It dives, squats, leans, and each wheel follows its own bit of road
export function ride(c, af, lat, y, near, dt) {
  const S = c.S, q = c.sus, v = c.susv, moto = c.kind === 'moto', s = sin(c.ry), k = cos(c.ry), tp = Math.tan(c.pitch), w2 = S.ride * S.ride, d = 2 * .34 * S.ride; let up = 0, px = 0, pz = 0; const kx = c.L * c.L * .36, kz = max(.3, c.W * c.W * .62);
  for (let i = 0; i < 4; i++) { const [l, a] = c.WH[i]; let b = 0; if (near) b = clamp(M.floorAt(c.x + s * l + k * a, c.z + k * l - s * a, y + .3) - y + tp * l, -.17, .2); const bv = clamp((b - c.bump[i]) / dt, -2.4, 2.4), e = c.WH[i ^ 1]; c.bump[i] += bv * dt; const yi = q.y - q.x * l + q.z * a, yv = v.y - v.x * l + v.z * a, yo = q.y - q.x * l + q.z * e[1], F = (c.bump[i] - yi) * w2 / 4 + (bv * .55 - yv) * d / 4 - (yi - yo) * w2 * .22; c.load[i] = max(0, 9.8 * (i < 2 ? S.bal : 1 - S.bal) / 2 + F); up += F; px -= F * l; pz += F * a; }
  v.y += up * dt; v.x += (px / kx - af * S.high * .30 / kx * 1.7) * dt; if (!moto) v.z += (pz / kz + lat * S.high * .62 / kz * .8) * dt; else { v.z += (-clamp(atan2(lat, 9.8) * 1.05, -.85, .85) - q.z) * 95 * dt - v.z * 14 * dt; } q.y = clamp(q.y + v.y * dt, -.15, .13); q.x = clamp(q.x + v.x * dt, -.10, .10); q.z = clamp(q.z + v.z * dt, moto ? -.85 : -.115, moto ? .85 : .115);
}
