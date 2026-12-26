// The people on the pavement. They walk, wait for the light, jump out of the way, and always get up again.
import { THREE, V3, PI, TAU, sin, cos, abs, min, max, floor, atan2, exp, hypot, random, sign, clamp, lerp, rnd, pick, damp, wrap, turnTo, G, TIER, AIR } from './core.js';
import { scene, camera, GEO, HEAD, PAL, PI0, kitMat, Herd } from './kit.js'; import * as M from './map.js'; import { cars, bus } from './cars.js'; import * as F from './fx.js'; import { CLIP, sample } from './body.js'; import { first, inturn, when, once, rest, odds, during, act, think, NO, YES, BUSY } from './tree.js'; import { snd } from './audio.js';
export const peds = []; const H = []; export const Crowd = { want: [34, 64, 104][TIER], on: 1 }; const X = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), P = V3(), S = V3(), Y = V3(0, 1, 0);
const KINDS = 16, LODS = ['a', 'b', 'c'], FAR = [[13, 38], [17, 50], [24, 70]][TIER]; export const MOVE = {}; const LEG = {}; let phones, brolly = [];
// every move the crowd knows, worked out once for each person's own bones. The recordings are the ones the heroes use; what the arms do with a phone, an umbrella or a fright is added on top
const JN = ['hips', 'spine', 'chest', 'thL', 'shL', 'ftL', 'thR', 'shR', 'ftR', 'uaL', 'faL', 'uaR', 'faR'], ARMS = { call: { R: [[-.42, -.78, .34], [.42, .88, .02]] }, text: { R: [[-.12, -.96, .22], [.26, .42, .86]] }, film: { R: [[-.18, -.42, .88], [.20, .66, .70]] }, umb: { R: [[-.20, -.95, .16], [.16, .74, .62]] }, up: { L: [[.86, .22, .22], [-.10, .98, .12]], R: [[-.86, .22, .22], [.10, .98, .12]] }, head: { L: [[.62, .30, .70], [-.62, .66, -.30]], R: [[-.62, .30, .70], [.62, .66, -.30]] }, fold: { L: [[.24, -.90, .34], [-.90, .10, .40]], R: [[-.24, -.92, .30], [.90, .02, .44]] } };
const LIST = [['idle', 'idle'], ['walk', 'walk'], ['jog', 'jog'], ['talk', 'talk'], ['sit', 'sit'], ['call', 'idle', 'call'], ['text', 'idle', 'text'], ['film', 'idle', 'film'], ['fold', 'idle', 'fold'], ['umb', 'idle', 'umb'], ['handsup', 'idle', 'up'], ['cower', 'crouch', 'head'], ['walkcall', 'walk', 'call'], ['walktext', 'walk', 'text'], ['walkumb', 'walk', 'umb']];
function table(e) {
  const R = {}; for (const b of JN) R[b] = V3(e.rig[b][0], e.rig[b][1], e.rig[b][2]); const W = {}, Qw = {}, q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), O = new Float32Array(55), v = V3(), m = new THREE.Matrix4(), rows = [], th = R.thL.y, hand = {}; for (const S of ['L', 'R']) hand[S] = R['fa' + S].clone().sub(R['ua' + S]).setLength(.25).add(R['fa' + S]);
  for (const [name, clip, arm] of LIST) {
    const c = CLIP[clip], two = c.lp === 2, n = c.l - 1, r0 = rows.length, H = []; for (let f = 0; f <= n; f++) {
      sample(c, (f % n) * (two ? 2 : 1) / 30, O); const row = new Float32Array(13 * 12), h = V3(0, O[53] * th / .955 + R.hips.y - th, 0); for (let i = 0; i < 13; i++) { const b = JN[i], pb = e.rig[b][3]; q.set(O[i * 4], O[i * 4 + 1], O[i * 4 + 2], O[i * 4 + 3]).normalize(); const S = b.slice(-1), A = arm && i > 8 && ARMS[arm][S]; Qw[b] ||= new THREE.Quaternion(); W[b] ||= V3();
        if (A) { const up = b[0] === 'u', r = (up ? v.copy(R['fa' + S]).sub(R[b]) : v.copy(hand[S]).sub(R[b])).normalize(); q2.setFromUnitVectors(r, P.set(...A[up ? 0 : 1]).normalize()); Qw[b].copy(Qw.chest).multiply(q2); } else if (pb) Qw[b].copy(Qw[pb]).multiply(q); else Qw[b].copy(q);
        if (pb) W[b].copy(R[b]).sub(R[pb]).applyQuaternion(Qw[pb]).add(W[pb]); else W[b].copy(h); }
      const lift = min(W.ftL.y, W.ftR.y) - R.ftL.y; H.push(lift); for (let i = 0; i < 13; i++) { const b = JN[i]; m.makeRotationFromQuaternion(Qw[b]); const E = m.elements; v.copy(R[b]).applyQuaternion(Qw[b]); for (let k = 0; k < 3; k++) { row[i * 12 + k * 4] = E[k]; row[i * 12 + k * 4 + 1] = E[4 + k]; row[i * 12 + k * 4 + 2] = E[8 + k]; row[i * 12 + k * 4 + 3] = W[b].getComponent(k) - v.getComponent(k); } } rows.push(row);
    }
    const low = min(...H); for (let f = 0; f <= n; f++) for (let i = 0; i < 13; i++) rows[r0 + f][i * 12 + 7] -= clip === 'sit' ? 0 : clip === 'jog' ? low : H[f]; MOVE[name] = { r: r0, n, fps: two ? 15 : 30 };
  }
  const D = new Float32Array(rows.length * 156); rows.forEach((r, i) => D.set(r, i * 156)); const t = new THREE.DataTexture(D, 39, rows.length, THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return { tex: t, D, hand: hand.R };
}
export function setup() {
  for (let j = 0; j < KINDS; j++) { const e = HEAD['ped' + j + 'a'], T = table(e); LEG[j] = T; H.push(LODS.map((l, i) => { const k = 'ped' + j + l, m = kitMat('ped', T.tex); m.customProgramCacheKey = () => 'kitped'; return new Herd(GEO[k], m, 40, { ped: 1, tex: T.tex, shadow: i < 2 ? 1 : 0 }); })); }
  const flatGeo = (g, c, f, r = .6) => { const n = g.attributes.position.count; g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => c[i % 3] ** (1 / 2.2)), 3)); g.setAttribute('aM', new THREE.BufferAttribute(new Float32Array(n * 4).map((_, i) => [r, 0, .5, f * 8 / 255][i % 4]), 4)); return g; };
  phones = new Herd(flatGeo(new THREE.BoxGeometry(.072, .145, .010), [.35, .5, .75], 9, .2), kitMat(''), 60, { shadow: 0 }); const G0 = new THREE.LatheGeometry([[.002, .74], [.20, .71], [.38, .62], [.50, .49], [.49, .488], [.37, .605], [.20, .69], [.002, .72]].map(p => new THREE.Vector2(...p)), 8), rod = new THREE.CylinderGeometry(.007, .007, .82, 5); rod.translate(0, .33, 0);
  for (const c of [[.012, .013, .016], [.30, .02, .025], [.03, .07, .16], [.45, .42, .34]]) { const a = flatGeo(G0.clone(), c, 0, .5), b = flatGeo(rod.clone(), [.1, .1, .1], 0, .3), g = new THREE.BufferGeometry(); for (const [k, w] of [['position', 3], ['normal', 3], ['color', 3], ['aM', 4]]) { const x = a.attributes[k].array, y = b.attributes[k].array, z = new Float32Array(x.length + y.length); z.set(x); z.set(y, x.length); g.setAttribute(k, new THREE.BufferAttribute(z, w)); } const n = a.attributes.position.count; g.setIndex([...a.index.array, ...[...b.index.array].map(i => i + n)]); brolly.push(new Herd(g, kitMat(''), 40)); }
}
export class Ped {
  constructor(x, z, o = {}) { this.j = o.j ?? floor(random() * KINDS); const e = HEAD['ped' + this.j + 'a']; this.bt = {}; this.age = rnd(60); this.mv = 'idle'; this.mt = rnd(4); this.fr = 0; this.fk = 1; this.umb = random() < .62 ? floor(random() * 4) : -1; this.x = x; this.z = z; this.y = M.ground(x, z); this.ry = rnd(TAU); this.fem = e.fem; this.k = e.tall * rnd(.98, 1.025); this.ph = rnd(10); this.v = this.v0 = rnd(1.15, 1.6); this.sp = 0; const s = pick(e.tone); this.t = [PI0.skin + s, PI0.hair + (e.grey ? 4 : s > 3 ? floor(random() * 2) : pick([0, 1, 2, 3, 1, 2, 5])), PI0.out + floor(random() * 12), PI0.bot + floor(random() * 6)]; this.st = 'walk'; this.ox = rnd(-1.1, 1.1); this.oz = rnd(-.9, .9); this.tm = 0; this.hp = 50; this.ang = 0; this.lie = 0; Object.assign(this, o); peds.push(this); }
  scare(x, z, T = 7) { if (this.st === 'down' || this.st === 'fly') return; if (this.stay && !this.brave) this.stay = 0; if (this.st !== 'flee' && random() < .35) snd(this.fem ? 'gaspf' : 'gaspm', { at: P.set(this.x, 1.5, this.z), v: .5 }); this.st = 'flee'; this.tm = T * rnd(.7, 1.3); this.fx = x; this.fz = z; this.path = null; }
  hit(vx, vz, up, d = 30) { if (this.st === 'fly') return; if (this.safe) { this.scare(this.x - vx, this.z - vz, 3); return; } this.hp -= d; sight(this.x, this.z, 16); this.st = 'fly'; this.vx = vx; this.vz = vz; this.vy = up; this.y += .1; this.ax = V3(vz, 0, -vx).normalize(); this.sw = rnd(3, 7) * min(1, hypot(vx, vz) / 8 + .3); this.ang = 0; this.q0 = this.ry; snd('body', { at: P.set(this.x, 1, this.z), v: .7 }); snd(this.fem ? 'hurtf' : 'hurtm', { at: P, v: .6 }); }
}
const nearN = (x, z) => { let b = null, m = 1e9; for (const n of M.WALK) { const d = abs(n.x - x) + abs(n.z - z); if (d < m) { m = d; b = n; } } return b; };
let spT = 0; export function spawn(at, first) {
  if (!Crowd.on) return; const base = Crowd.want * lerp(1, .5, clamp(AIR.uRain.value)) * (G.hour > 23 || G.hour < 6 ? .45 : 1) * (abs(at.x) < 170 && abs(at.z) < 170 ? 1.3 : .85); let n = peds.filter(p => !p.keep).length;
  for (let q = 0; q < (first ? 1600 : 8) && n < base; q++) { const a = pick(M.WALK), l = pick(a.to), b = M.WALK[l.n]; if (l.cross) continue; const u = random(), x = lerp(a.x, b.x, u) + rnd(-1, 1), z = lerp(a.z, b.z, u) + rnd(-.8, .8), d = hypot(x - at.x, z - at.z); if (d > 105 || d < (first ? 4 : 24)) continue; if (!first && d < 90) { P.set(x, 1, z).project(camera); if (P.z < 1 && abs(P.x) < 1.1 && abs(P.y) < 1.2 && d < 70) continue; } if (M.nearSolids(x, z, .4).length || M.nearProps(x, z, .4).length) continue; const p = new Ped(x, z); p.to = b; n++; if (random() < .12) { p.stay = 1; p.st = 'idle'; p.way = pick(['idle', 'text', 'call', 'fold']); } }
}
export function tick(dt, at) {
  if ((spT -= dt) < 0) { spT = .4; spawn(at); } const fast = cars.filter(c => c.speed > 3.2 && hypot(c.x - at.x, c.z - at.z) < 110);
  for (let i = peds.length - 1; i >= 0; i--) {
    const p = peds[i], d = hypot(p.x - at.x, p.z - at.z); if (d > 135 && !p.keep || p.gone) { peds.splice(i, 1); continue; } p.tm -= dt;
    if (p.st === 'fly') { p.vy -= 13 * dt; p.x += p.vx * dt; p.z += p.vz * dt; p.y += p.vy * dt; p.ang += p.sw * dt; for (const b of M.nearSolids(p.x, p.z, .3, T1, p.y)) { const e = [p.x - b.x0, b.x1 - p.x, p.z - b.z0, b.z1 - p.z], k = e.indexOf(min(...e)); if (k < 2) { p.x += (k ? 1 : -1) * (e[k] + .3); p.vx *= -.2; } else { p.z += (k === 3 ? 1 : -1) * (e[k] + .3); p.vz *= -.2; } } const g = M.water(p.x, p.z) ? -1.6 : M.ground(p.x, p.z); if (p.y < g) { p.y = g; if (p.vy < -3) { p.vy *= -.25; p.vx *= .5; p.vz *= .5; p.sw *= .5; } else { p.st = 'down'; p.tm = rnd(2.5, 5); p.a0 = p.ang; } } }
    else if (p.st === 'down') { const e = exp(-4 * dt); p.vx *= e; p.vz *= e; p.x += p.vx * dt; p.z += p.vz * dt; p.ang = damp(p.ang, PI / 2, 9, dt); if (p.tm < 0 && !p.out) { p.st = 'rise'; p.tm = 1.1; p.hp = 50; } }
    else if (p.st === 'rise') { p.ang = PI / 2 * clamp(p.tm / 1.1); if (p.tm <= 0) { p.ang = 0; p.ry = atan2(p.ax.x, p.ax.z) + PI / 2; p.st = 'flee'; p.fx = p.x - p.vx; p.fz = p.z - p.vz; p.tm = 5; } }
    else {
      p.age += dt; p.tx = undefined; p.v = p.v0; p.want = null; think(MIND, p, dt); const tx = p.tx, tz = p.tz; let v = p.v;
      for (const c of fast) { const dx = p.x - c.x, dz = p.z - c.z; if (abs(dx) + abs(dz) > 26) continue; const s = sin(c.ry), k = cos(c.ry), f = c.sp, l = (dx * s + dz * k) * sign(f), a = dx * k - dz * s; if (l > -c.L && l - c.L < abs(f) * .85 && abs(a) < c.W + .75 && !p.leap) { p.leap = .5; const q = sign(a) || 1; p.lx = k * q * 5.4; p.lz = -s * q * 5.4; if (c.driver === 'me') { p.scare(c.x, c.z, 4); bus.near?.(p, c); } } if (abs(l) < c.L + .25 && abs(a) < c.W + .25 && abs(c.y - p.y) < 1.4 && abs(f) > 3.4) { const m = .85; p.hit(c.vx * m + k * sign(a) * 1.6, c.vz * m - s * sign(a) * 1.6, 2 + abs(f) * .22, abs(f) * 3); if (c.T.m < 400) { c.vx *= .7; c.vz *= .7; } else { c.vx *= .97; c.vz *= .97; } bus.ranOver?.(p, c); } }
      if (p.st === 'fly') continue; if (p.leap > 0) { p.leap -= dt; p.x += p.lx * dt; p.z += p.lz * dt; p.sp = 5; p.want = null; p.ry = turnTo(p.ry, atan2(p.lx, p.lz), 14 * dt); if (p.leap <= 0) p.leap = 0; }
      else { if (tx !== undefined && v) { const w = atan2(tx - p.x, tz - p.z); p.ry = turnTo(p.ry, w, (p.st === 'flee' ? 9 : 4.5) * dt); } p.sp = damp(p.sp, v, 7, dt); if (p.sp > .02) { p.x += sin(p.ry) * p.sp * dt; p.z += cos(p.ry) * p.sp * dt; } }
      const me = G.me; if (me && !me.car) { const dx = p.x - me.x, dz = p.z - me.z, e = hypot(dx, dz); if (e < .62 && e > .01) { p.x += dx / e * (.62 - e); p.z += dz / e * (.62 - e); } }
      if ((i + G.frame) % 3 === 0 && p.sp > .1) { for (const b of M.nearSolids(p.x, p.z, .35, T1, p.y)) { if (p.x < b.x0 - .35 || p.x > b.x1 + .35 || p.z < b.z0 - .35 || p.z > b.z1 + .35) continue; const e = [p.x - b.x0 + .35, b.x1 - p.x + .35, p.z - b.z0 + .35, b.z1 - p.z + .35], k = e.indexOf(min(...e)); k < 2 ? p.x += (k ? 1 : -1) * e[k] : p.z += (k === 3 ? 1 : -1) * e[k]; } for (const q of M.nearProps(p.x, p.z, .35, T2)) { const dx = p.x - q.x, dz = p.z - q.z, e = hypot(dx, dz) || .01, r = q.r + .35; if (e < r) { p.x += dx / e * (r - e) + dz / e * .05; p.z += dz / e * (r - e) - dx / e * .05; } } for (const c of cars) if (c.speed < 1 && abs(c.x - p.x) + abs(c.z - p.z) < 9) { const s = sin(c.ry), k = cos(c.ry), dx = p.x - c.x, dz = p.z - c.z, l = dx * s + dz * k, a = dx * k - dz * s; if (abs(l) < c.L + .3 && abs(a) < c.W + .3) { const e = (c.W + .3 - abs(a)) * sign(a); p.x += k * e; p.z -= s * e; } } }
      p.y = M.ground(p.x, p.z); if (p.y < -1) { p.hit(0, 0, 0); p.gone = 1; F.splash(p.x, p.z, 1); }
    }
  }
}
// --- what they decide
const SEEN = []; export const sight = (x, z, T = 12) => { SEEN.push({ x, z, till: G.t + T }); if (SEEN.length > 12) SEEN.shift(); };   // something worth stopping for
const go = (p, x, z, v) => { p.tx = x; p.tz = z; p.v = v; }, still = (p, mv) => { p.v = 0; p.want = mv; }, face = (p, x, z, dt, k = 4) => { p.ry = turnTo(p.ry, atan2(x - p.x, z - p.z), k * dt); }, near = (p, o, r) => hypot(p.x - o.x, p.z - o.z) < r, wet = () => AIR.uRain.value > .3, free = p => !p.keep && !p.stay && !p.link?.cross && p.st === 'walk' && !p.pal;
const cornered = p => { if (p.nerve === undefined) p.nerve = random(); return p.nerve < .16 && near(p, { x: p.fx, z: p.fz }, 9); };
const flee = act((p, dt) => { p.nerve ??= random(); if (!p.path || hypot(p.path.x - p.x, p.path.z - p.z) < 1.4) { const n = p.path || nearN(p.x, p.z); p.path = (n.to.map(l => M.WALK[l.n]).concat(p.path ? [] : [n]).sort((a, b) => hypot(b.x - p.fx, b.z - p.fz) - hypot(a.x - p.fx, a.z - p.fz)))[0]; } go(p, p.path.x + p.ox, p.path.z + p.oz, 5.2); if (p.tm < 0) { p.st = 'walk'; p.to = p.path; p.nerve = undefined; } return BUSY; });
const cower = act((p, dt) => { still(p, 'cower'); if (p.tm < 0) { p.st = 'walk'; p.to = nearN(p.x, p.z); p.nerve = undefined; return YES; } return BUSY; });
const aimed = p => { const m = G.me; if (!m?.aim || m.car || p.keep || !near(p, m, 11)) return 0; const a = atan2(p.x - m.x, p.z - m.z); return abs(wrap(a - (m.face ?? m.ry))) < .16 || abs(wrap(a - m.ry)) < .16; };
const handsUp = during(1.4, 2.6, act((p, dt) => { still(p, 'handsup'); face(p, G.me.x, G.me.z, dt, 7); return BUSY; }));
const errand = act((p, dt) => { go(p, p.gx, p.gz, p.gv || 1.5); if (hypot(p.gx - p.x, p.gz - p.z) < .5) { p.st = 'idle'; p.stay = 1; p.v = 0; } return BUSY; });
const stand = act((p, dt) => { still(p, wet() && p.umb >= 0 && !p.keep ? 'umb' : p.way || 'idle'); if (p.face) face(p, p.face.x, p.face.z, dt, 3); if (!p.stay) { p.st = 'walk'; p.to = nearN(p.x, p.z); } return BUSY; });
const look = (p) => { p.eyes = null; for (const s of SEEN) if (s.till > G.t && near(p, s, 20) && !near(p, s, 5)) p.eyes = s; if (!p.eyes) for (const c of cars) if (c.dead && near(p, c, 18) && !near(p, c, 6)) { p.eyes = c; break; } return !!p.eyes; };
const gawk = during(5, 12, act((p, dt) => { if (!p.eyes) return NO; p.rec ??= random() < .5 ? 'film' : 'idle'; still(p, p.rec); face(p, p.eyes.x, p.eyes.z, dt); return BUSY; }, p => { p.eyes = null; }));
const meet = p => { if (wet()) return 0; for (const o of peds) if (o !== p && free(o) && near(p, o, 3) && o.age > (o.quiet || 0)) { p.pal = o; o.pal = p; const T = rnd(6, 15); p.chat = o.chat = T; p.lead = 1; o.lead = 0; return 1; } return 0; };
const chat = act((p, dt) => { const o = p.pal; if (!o || o.gone || o.pal !== p || o.st !== 'walk' || (p.chat -= dt) < 0) return YES; const d = hypot(o.x - p.x, o.z - p.z), turn = (floor(p.chat / 2.6) % 2 === 0) === !!p.lead; if (d > 1.15) { go(p, o.x, o.z, 1.1); return BUSY; } still(p, turn ? 'talk' : 'fold'); face(p, o.x, o.z, dt); return BUSY; }, p => { if (p.pal?.pal === p) p.pal.chat = 0; p.pal = null; p.quiet = p.age + 40; });
const hang = mv => during(5, 14, act(p => { still(p, mv); return BUSY; }));
const kerb = act((p, dt) => { still(p, wet() && p.umb >= 0 ? 'umb' : p.phone || (p.k * 97 % 1 < .3 ? 'text' : 'idle')); face(p, M.WALK[p.w8.n].x, M.WALK[p.w8.n].z, dt); if (M.light(M.NODES[p.from.n], G.time, !p.w8.ave) === 2) { p.link = p.w8; p.to = M.WALK[p.w8.n]; p.st = 'walk'; } return BUSY; });
const stroll = act((p, dt) => {
  const n = p.to ||= nearN(p.x, p.z); let tx = n.x + p.ox, tz = n.z + p.oz, v = p.v0 * (wet() ? p.umb >= 0 ? 1.1 : 1.45 : 1); if (p.link?.cross) { tx = n.x; tz = n.z + p.oz * .4; v *= 1.15; } if (wet() && p.umb >= 0) p.want = 'walkumb'; else if (p.phone) p.want = 'walk' + p.phone; go(p, tx, tz, v);
  if (hypot(tx - p.x, tz - p.z) < .7) { const L = n.to.filter(l => M.WALK[l.n] !== p.from || n.to.length < 2), l = pick(L); p.phone = random() < .16 ? pick(['call', 'text']) : null; p.from = n; if (l.cross && M.light(M.NODES[n.n], G.time, !l.ave) !== 2) { p.w8 = l; p.st = 'wait'; } else { p.link = l; p.to = M.WALK[l.n]; } }
  // step round whoever is coming the other way
  if ((p.side_ = (p.side_ || 0) - dt) < 0) { p.side_ = .3; p.dodge = 0; const s = sin(p.ry), k = cos(p.ry); for (const o of peds) { const dx = o.x - p.x, dz = o.z - p.z; if (o === p || abs(dx) + abs(dz) > 3.2) continue; const f = dx * s + dz * k, a = dx * k - dz * s; if (f > .2 && f < 2.4 && abs(a) < .6) p.dodge = a > 0 ? -1 : 1; } } if (p.dodge) { p.tx += cos(p.ry) * p.dodge * 1.6 * min(1, hypot(tx - p.x, tz - p.z) / 3); p.tz -= sin(p.ry) * p.dodge * 1.6 * min(1, hypot(tx - p.x, tz - p.z) / 3); }
  return BUSY;
});
export const MIND = first(
  when(p => p.st === 'flee', first(when(cornered, cower), flee)),
  when(p => p.st === 'go', errand),
  rest(3, 5, once(aimed, inturn(handsUp, act(p => { p.scare(G.me.x, G.me.z, 6); return YES; })))),
  when(p => p.st === 'idle', stand),
  when(p => p.st === 'wait', kerb),
  when(p => !!p.pal, chat),
  rest(18, 40, once(p => free(p) && p.age > (p.lk || 0) && (p.lk = p.age + .5) && look(p), gawk)),
  rest(20, 60, odds(.35, act(p => free(p) && p.age > (p.quiet || 0) && meet(p) ? YES : NO))),
  rest(40, 90, odds(.012, once(p => free(p) && !wet(), first(odds(30, hang('text')), hang('call'))))),
  stroll);
const T1 = [], T2 = [];
const FROM = []; const HP = V3(), BM = new THREE.Matrix4(), UP = new THREE.Matrix4();
const GAIT = { walk: [1.45, 1], walkcall: [1.45, 1], walktext: [1.45, 1], walkumb: [1.45, 1], jog: [4.6, 1] };
export function draw(eye) {
  for (const L of H) for (const h of L) h.start(); phones.start(); for (const b of brolly) b.start();
  for (const p of peds) {
    const d = hypot(p.x - eye.x, p.z - eye.z), dt = G.dt; const mv = p.st === 'fly' || p.st === 'down' || p.st === 'rise' ? 'idle' : p.sp > 2.5 ? 'jog' : p.sp > .16 ? (p.want?.startsWith('walk') ? p.want : 'walk') : p.want && !p.want.startsWith('walk') ? p.want : 'idle';
    if (mv !== p.mv) { p.fr = MOVE[p.mv].r + p.mt; const a = GAIT[p.mv], b = GAIT[mv]; p.mt = a && b ? p.mt / MOVE[p.mv].n * MOVE[mv].n : b ? 0 : (p.k * 977) % MOVE[mv].n; p.fk = 0; p.mv = mv; }
    const C = MOVE[mv], g = GAIT[mv]; p.mt = (p.mt + dt * C.fps * (g ? p.sp / p.k / g[0] : 1)) % C.n; p.fk = min(1, p.fk + dt / .28); if (d > 125) continue;
    S.setScalar(p.k); Q.setFromAxisAngle(Y, p.ry); P.set(p.x, p.y, p.z); if (p.ang) { Q.setFromAxisAngle(Y, p.q0 ?? p.ry); Q2.setFromAxisAngle(p.ax, p.ang); Q.premultiply(Q2); const u = abs(sin(p.ang)); P.y += u * .16; if (p.st === 'fly') P.y += .5 * (1 - cos(p.ang)) * .5; }
    X.compose(P, Q, S); p.lod = p.lod === undefined ? d < FAR[0] ? 0 : d < FAR[1] ? 1 : 2 : d < FAR[p.lod - 1] - 1.5 ? p.lod - 1 : d > FAR[p.lod] + 1.5 ? p.lod + 1 : p.lod; let i = -1, l = p.lod; for (; l < 3 && i < 0; l++) { const h = H[p.j][l]; i = h.add(X, C.r + p.mt, p.fr, p.fk, 0); if (i >= 0) h.T.array.set(p.t, i * 4); }
    if (d < 60 && mv !== 'jog' && mv !== 'idle' && p.fk > .5) { const ph = mv.endsWith('call') || mv.endsWith('text') || mv === 'film', um = mv.endsWith('umb'); if (ph || um) { const T = LEG[p.j], o = (C.r + floor(p.mt)) * 156 + 144, D = T.D, h = T.hand; HP.set(D[o] * h.x + D[o + 1] * h.y + D[o + 2] * h.z + D[o + 3], D[o + 4] * h.x + D[o + 5] * h.y + D[o + 6] * h.z + D[o + 7], D[o + 8] * h.x + D[o + 9] * h.y + D[o + 10] * h.z + D[o + 11]).applyMatrix4(X); if (ph) { BM.makeRotationY(p.ry); UP.makeRotationX(mv === 'film' ? -.1 : mv.endsWith('text') ? -.8 : 0); BM.multiply(UP); if (mv.endsWith('call')) { UP.makeRotationY(PI / 2); BM.multiply(UP); } BM.setPosition(HP); phones.add(BM); } else { BM.makeRotationY(p.ry); UP.makeRotationX(.10); BM.multiply(UP); BM.setPosition(HP); brolly[p.umb < 0 ? 0 : p.umb].add(BM); } } }
  }
  for (const L of H) for (const h of L) h.end(); phones.end(); for (const b of brolly) b.end();
}
export const scareAll = (x, z, r, T) => { for (const p of peds) if (hypot(p.x - x, p.z - z) < r) p.scare(x, z, T); };
