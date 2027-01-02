// What every job looks like. Hands are given from the shoulder: [out, up, forward]. h is how high the hips ride: 1 is standing straight.
import { V3, sin, cos, abs, min, max, PI, clamp, lerp, step, ease, G } from './core.js'; import { Body } from './body.js';
import { CL } from './clips.js'; import { sample as keyed, lay } from './keys.js';
const set = (T, h, pitch, wide, stag, L, R, x) => { T.h = h; T.pitch = pitch; T.wide = wide; T.stag = stag; if (L) T.aL = L; if (R) T.aR = R; return x ? Object.assign(T, x) : T; }, W = V3(), W2 = V3(), W3 = V3(), MID = V3(-.01, -.10, .30);
const key = (t, ...K) => { for (let i = 0; i < K.length - 1; i++) if (t < K[i + 1][0]) { const u = ease(clamp((t - K[i][0]) / (K[i + 1][0] - K[i][0]))); return K[i][1].map((v, j) => lerp(v, K[i + 1][1][j], u)); } return K.at(-1)[1]; };
export const ACT = {
  idle(T, b, t) { const w = sin(G.t * 1.3 + b.row * 2.1); set(T, .975 + w * .004, .04, .17, .02, [.10, -.46, .06], [.10, -.46, .06]); T.sy = w * .04; if (b.row % 3 === 0) { T.aL = [.17, -.33, -.02]; T.aR = [.17, -.33, -.02]; T.eL = T.eR = 1.5; } },   // some stand hands on hips
  huddle(T, b) { set(T, .84, .55, .20, 0, [-.02, -.40, .20], [-.02, -.40, .20]); T.hp = -.35; },
  three(T, b) { lay(T, keyed('three', G.t + b.row)); T.aR = [0, -.62, .10]; b.gnd(T, 'R', .34, -.06); },   // hand down, tail up, eyes up
  getoff(T, b, t) { lay(T, keyed('getoff', t)); if (t < .10) b.gnd(T, 'R', .28, -.04); },
  two(T, b) { lay(T, keyed('two', G.t + b.row * .3)); },
  center(T, b) { set(T, .72, 1.12, .27, .04, null, null, { hp: -.9, sp: .1 }); b.gnd(T, 'R', .42, 0); b.gnd(T, 'L', .42, .06); },
  under(T, b) { lay(T, keyed('under', G.t + b.row)); },
  gun(T, b) { set(T, .92, .16, .20, .04, [-.02, -.24, .32], [-.02, -.24, .32]); },
  exchange(T, b, t) { lay(T, keyed('exchange', t)); },
  guncatch(T, b, t) { lay(T, keyed('guncatch', t)); },
  pa(T, b, t) { lay(T, keyed('pa', t)); T.sy *= (b.side || 1); },
  scramble(T, b, t) { lay(T, keyed('scramble', t)); b.tuck(T); },
  mesh(T, b, t) { lay(T, keyed('mesh', t)); },
  carry(T, b, t) { lay(T, keyed('carry', t + b.row * .07)); b.tuck(T); T.aL = [-.16, -.18, .24]; T.eL = 1.3; T.sp += .12; },
  backpedal(T, b, t) { lay(T, keyed('backpedal', t + b.row * .05)); },
  hipturn(T, b, t) { lay(T, keyed('hipturn', t, b.side || 1)); },
  kickslide(T, b, t) { lay(T, keyed('kickslide', t + b.row * .04)); if (b.foe) b.grab(T, b.foe, t); },
  engage(T, b, t) { lay(T, keyed('engage', t)); if (b.foe) b.grab(T, b.foe, t); },
  form(T, b, t) { lay(T, keyed('form', t)); if (b.foe && t > .06) wrapHands(T, b); },
  ankle(T, b, t) { lay(T, keyed('ankle', t)); if (b.foe && t > .08) { W.copy(b.foe.P[9]); W.y = .18; T.wL = W; W2.copy(b.foe.P[15]); W2.y = .18; T.wR = W2; } },
  gang(T, b, t) { lay(T, keyed('gang', t)); if (b.foe && t > .06) wrapHands(T, b); },
  bighit(T, b, t) { lay(T, keyed('bighit', t)); if (b.foe && t > .04) wrapHands(T, b); },
  wrapped(T, b, t) { lay(T, keyed('wrapped', t)); b.tuck(T); },
  ankled(T, b, t) { lay(T, keyed('ankled', t)); b.tuck(T); },
  tuckin(T, b, t) { lay(T, keyed('tuck', t)); },
  split(T, b) { const m = b.side || 1; set(T, .88, .42, .09, .62, [.05, -.36, .20], [.10, -.42, -.10], { hp: -.3 }); T.sy = .12 * m; },   // weight on the front foot, ready to go
  back(T, b) { set(T, .84, .46, .20, .03, [-.02, -.42, .20], [-.02, -.42, .20], { hp: -.36 }); },
  lber(T, b) { const w = sin(G.t * 5 + b.row); set(T, .82 + w * .008, .42, .25, .02, [.06, -.30, .28], [.06, -.30, .28], { hp: -.34, heel: 1 }); T.roll = w * .025; },
  corner(T, b) { lay(T, keyed('backpedal', G.t + b.row * .05)); },
  safety(T, b) { set(T, .92, .22, .17, .08, [.09, -.42, .12], [.09, -.42, .12]); },
  // pass protection: sit in a chair, back straight, hands inside, short kick steps
  set(T, b, t, v) { lay(T, keyed('kickslide', t + b.row * .04)); if (b.foe) b.grab(T, b.foe, t); else { const p = max(0, sin(G.t * 6 + b.row)) * .06; T.aL[2] += p; T.aR[2] += p; } T.roll = (T.roll || 0) + sin(b.ph * 2 * PI) * .03; },
  drive(T, b, t, v) { lay(T, keyed('drive', t + b.row * .03)); if (b.foe) b.grab(T, b.foe, t); T.h += sin(b.ph * 4 * PI) * .012; },   // low, hips under, short choppy steps
  bull(T, b, t) { ACT.drive(T, b, t); T.pitch = .58; T.h = .78; },
  swim(T, b, t) { const u = clamp(t / .55); set(T, .86, .34, .20, .2, [-.05, -.12, .30], null, { fast: 1 }); T.aR = key(u, [0, [.1, -.2, .2]], [.35, [.10, .38, .05]], [.65, [-.10, .15, .42]], [1, [0, -.3, .1]]); T.sr = sin(u * PI) * .35; T.sy = sin(u * PI) * .5; if (b.side < 0) { [T.aL, T.aR] = [T.aR, T.aL]; T.sr *= -1; T.sy *= -1; } },   // one arm over the top
  rip(T, b, t) { const u = clamp(t / .5); set(T, .74, .5, .2, .25, [.02, -.2, .25], null, { fast: 1 }); T.aR = key(u, [0, [.1, -.45, -.1]], [.45, [-.05, -.1, .4]], [1, [.05, .22, .3]]); T.sr = -sin(u * PI) * .4; if (b.side < 0) { [T.aL, T.aR] = [T.aR, T.aL]; T.sr *= -1; } },   // under and up
  shed(T, b, t) { set(T, .84, .3, .24, .1, [.32, -.16, .28], [.32, -.16, .28], { fast: 1 }); },
  jam(T, b, t) { set(T, .84, .35, .18, .1, [-.02, -.12, .46], [-.02, -.12, .46], { fast: 1 }); if (b.foe) b.grab(T, b.foe, t); },
  drop(T, b, t, v) { const n = b.dropN === 3 ? 'drop3' : b.dropN === 7 ? 'drop7' : 'drop5'; lay(T, keyed(n, t)); T.sr = -.03; T.carry2 = 1; },
  pocket(T, b, t, v) { const w = sin(G.t * 7); set(T, .955 + w * .008, .06, .13, .46 + .05 * sin(G.t * 3.3), [-.12, -.12 + w * .012, .23], [-.06, -.08 + w * .012, .21]); T.heelK = .16 + .22 * max(0, w); T.yaw = -.95; T.hy = .95; },   // on his toes, shoulder to the target, ball at the chest
  // set, coil, step with the front foot, hips before shoulders, elbow up, gone high off the fingers, and the arm finishes across the body
  throw(T, b, t, v) { const n = b.style || 'throw', k = CL[n].k, R = b.rel || .36; if (!b.set) { b.set = 1; b.full = v < 1.6 ? 1 : 0; } set(T, .94, .04, .20, .30, null, null, { fast: 1, snap: 22 }); T.clip = { n, id: b.nth, row: k + (t - R) * 30 * (t < R ? 13 / (R * 30) : 1.05), face: b.ry, full: b.full, in: .11 }; { const c = T.clip, g = (a, z) => ease(clamp((t - a * R) / ((z - a) * R))), st = g(.18, .82), dr = g(1.12, 2.0); c.adv = .30 * g(.35, 1.35); c.ft = [[.46 * st, .10 * sin(PI * st), -.25 * sin(PI * st)], [.34 * dr, .05 * sin(PI * dr), .95 * g(.75, 1.15) * (1 - g(1.7, 2.1))]]; c.la = .85 * g(0, .3) * (1 - g(.62, 1.02)); T.aL = [.40, .06, .20]; T.eL = .6; } if (T.clip.row > CL[n].l - 6) b.do('watch'); },
  watch(T, b, t) { set(T, .97, .08, .16, .12, [.08, -.40, .10], [.08, -.40, .10]); },
  pitchout(T, b, t) { const u = clamp(t / .4); set(T, .86, .3, .2, .3, null, null, { fast: 1 }); T.aL = T.aR = key(u, [0, [-.1, -.4, .1]], [.6, [.1, -.25, .5]], [1, [.1, -.4, .2]]); },
  give(T, b, t) { set(T, .88, .25, .18, .2, [-.02, -.3, .42], [-.02, -.3, .42]); T.sy = (b.side || 1) * .5; },
  fold(T, b, t) { lay(T, keyed('mesh', t || 0)); T.aL = [-.16, -.14, .26]; T.aR = [-.16, -.38, .28]; T.eL = 1.4; T.sp += .12; },   // the back's pocket for a handoff
  juke(T, b, t) { const m = b.side || 1; lay(T, keyed('juke', t, m)); T.roll = (T.roll || 0) * m; T.sy = (T.sy || 0) * m; T.sr = m * .4; b.tuck(T); },
  spin(T, b, t) { lay(T, keyed('spin', t, b.side || 1)); b.tuck(T); T.aL = [-.16, -.22, .22]; },
  stiff(T, b, t) { lay(T, keyed('stiff', t)); b.tuck(T); T.aL = [.18, .02, .52]; if (b.foe) { W.copy(b.foe.P[2]); W.y += .12; T.wL = W; } T.fast = 1; },
  truck(T, b, t) { b.tuck(T); T.h = .76; T.pitch = .72; T.sp = .2; T.hp = -.2; T.aL = [-.12, -.30, .20]; T.snap = 18; },
  hurdle(T, b, t) { b.tuck(T); const u = clamp((3.4 - (b.vy || 0)) / 6.8); T.pitch = key(u, [0, [.12]], [.5, [.42]], [1, [.10]])[0]; T.air = 1; T.legs = [key(u, [0, [0, -.52, .30]], [.35, [0, -.32, .50]], [.7, [0, -.50, .52]], [1, [0, -.86, .30]]), key(u, [0, [0, -.90, -.34]], [.35, [0, -.46, -.46]], [.7, [.06, -.34, -.10]], [1, [0, -.52, .06]])]; T.aL = key(u, [0, [.12, .06, .34]], [.5, [.38, .12, .06]], [1, [.34, -.05, .16]]); T.eL = 1; T.hp = -.25; T.snap = 18; },   // drive the knee, tuck and clear, reach for the grass
  slide(T, b, t) { T.h = lerp(.6, .24, clamp(t * 4)); T.pitch = -.75; T.air = 1; T.legs = [[0, .02, .82], [0, -.05, .45]]; T.aL = [.3, .1, -.1]; T.aR = [-.05, -.2, .2]; T.hp = .6; T.snap = 20; },
  dive(T, b, t) { T.h = .8; T.pitch = lerp(.55, 1.30, ease(clamp(t / .2))); T.air = 1; T.legs = [[.02, -.5, -.62], [-.02, -.62, -.5]]; T.hp = -.9; T.aL = [.05, .48, .16]; T.aR = b.ball ? [.0, .52, .22] : [.05, .48, .16]; if (!b.ball && b.spot && b.want && b.left < .3 && b.left > -.06) { const c = cos(b.ry) * .085 * b.s, n = sin(b.ry) * .085 * b.s; W.copy(b.spot); W.x += c; W.z -= n; W2.copy(b.spot); W2.x -= c; W2.z += n; T.wL = W; T.wR = W2; } T.snap = 18; T.fast = 1; },
  // a form tackle: hips sink, head up and across, then shoot the arms and wrap
  gather(T, b, t) { set(T, .80, .44, .26, .06, [.22, -.22, .28], [.22, -.22, .28], { hp: -.34, heel: 1 }); },
  hit(T, b, t) { set(T, .72, .92, .18, .5, [.20, .02, .46], [.20, .02, .46], { hp: -.7, fast: 1, snap: 24 }); T.eL = T.eR = 1; if (b.foe) { for (const [n, k] of [['wL', 1], ['wR', -1]]) { const w = n === 'wL' ? W : W2; w.copy(b.foe.P[1]); w.x += cos(b.ry) * .17 * k + sin(b.ry) * .12; w.z += -sin(b.ry) * .17 * k + cos(b.ry) * .12; if (t > .06) T[n] = w; } } },
  wrap(T, b, t) { lay(T, keyed('wrap', t)); T.h = (T.h || .74) + sin(G.t * 12) * .01; if (b.foe) wrapHands(T, b); },
  // The catch. He picks it by where the ball will be: chest, below the belt, over the shoulder, at the top of a jump, or one hand when it is wide. The hands go to the spot first, thumbs or little fingers together, then give with it
  reach(T, b, t) { T.fast = 1; const q = b.want, k = b.hands || '', left = b.left ?? 0, s = b.s; T.eL = T.eR = .9; if (!q) return; const v = b.bv, near = b.spot && left < .34 && left > -.1 ? b.spot : q, dx = (near.x - b.x) * cos(b.ry) - (near.z - b.z) * sin(b.ry), dz = (near.x - b.x) * sin(b.ry) + (near.z - b.z) * cos(b.ry), low = k === 'low', over = k === 'over', gap = .082 * s;
    if (k === 'chest' || k === 'high') T.clip = { n: k, id: 'c' + b.nc, row: CL[k].k - left * 30, face: b.ry, full: 0, in: .13 };
    const c = cos(b.ry), sn = sin(b.ry); W.copy(near); W2.copy(near); if (v) { const L = v.length() || 1; for (const w of [W, W2]) w.addScaledVector(v, .055 / L); }   // palms behind the ball
    const up = low || over ? -.045 : k === 'high' ? .01 : .0; W.x += c * gap; W.z -= sn * gap; W2.x -= c * gap; W2.z += sn * gap; W.y += up; W2.y += up;
    const go = left < (over ? .30 : .26), r = clamp(1 - abs(dx) * .3); if (near.distanceTo(b.P[2]) < 1.75 && go) { if (b.one !== 1) T.wR = W2; if (b.one !== -1) T.wL = W; } else if (!T.clip) T.aL = T.aR = low ? [.02, -.40, .30] : over ? [.05, .02, .42] : [.02, -.05, .36]; if (b.one) T[b.one === 1 ? 'aR' : 'aL'] = [.44, -.12, -.12];
    const w = ease(clamp(1 - left / .34)); T.roll = (T.roll || 0) - clamp(dx * .34, -.42, .42) * w; T.sy += clamp(dx * .45, -.6, .6) * w; if (low) { T.h = min(T.h, lerp(T.h, clamp(.60 + near.y * .22, .62, .86), w)); T.pitch = lerp(T.pitch, .92, w); T.sp += .22 * w; } if (over) { T.pitch = lerp(T.pitch, -.05, w); T.sp -= .12 * w; T.sy += (b.osd || 1) * .30; } T.snap = 17; },
  leap(T, b, t) { ACT.reach(T, b, t); T.air = 1; const u = clamp((2.9 - (b.vy || 0)) / 5.8); T.pitch = lerp(-.02, .06, u); T.sp = lerp(-.16, .04, u); T.legs = [key(u, [0, [0, -.92, -.10]], [.5, [0, -.66, -.26]], [1, [0, -.88, .02]]), key(u, [0, [0, -.62, .22]], [.5, [0, -.54, .10]], [1, [0, -.84, .14]])]; T.aL = T.aL || [.04, .54, .16]; T.aR = T.aR || [.04, .54, .16]; T.roll *= .5; },
  swat(T, b, t) { T.fast = 1; T.aR = [.05, .54, .22]; T.aL = [.2, .1, .1]; if (b.want && b.want.distanceTo(b.P[2]) < 1.4) T.wR = b.want; },
  tee(T, b, t) { set(T, .97, .05, .14, .1, [.12, -.42, .06], [.12, -.42, .06]); },
  kick(T, b, t) { const u = clamp(t / .7); T.fast = 1; T.snap = 22; T.h = .97; T.pitch = key(u, [0, [.2]], [.35, [.1]], [.5, [-.12]], [.75, [-.22]], [1, [.05]])[0]; T.yaw = key(u, [0, [-.4]], [.45, [0]], [1, [.25]])[0]; T.aL = key(u, [0, [.3, 0, .2]], [.5, [.42, .1, -.1]], [1, [.1, -.2, .4]]); T.aR = key(u, [0, [.2, -.2, .1]], [.5, [.3, -.2, -.3]], [1, [.2, -.3, 0]]); T.kleg = key(u, [0, [-.34, .30]], [.3, [-.52, .30]], [.47, [.22, .02]], [.68, [.66, .74]], [1, [.2, 0]]); },
  punt(T, b, t) { ACT.kick(T, b, t); if (t < .3) T.aR = [-.02, -.3, .42]; if (t > .4) { T.kleg[1] *= 1.25; } },
  hold(T, b, t) { set(T, .42, .62, .2, .5, null, null, { hp: -.2, snap: 9 }); b.gnd(T, 'L', .5, -.1, .24); b.gnd(T, 'R', .42, .1, .12); },
  rise(T, b, t) { const u = clamp(t / 1.05); T.h = lerp(.36, .96, ease(u)); T.pitch = lerp(1.15, .08, ease(clamp(u * 1.15))); T.wide = .24; T.stag = .4 * (1 - u); T.hp = -T.pitch * .7; T.snap = 11; if (u < .55) { b.gnd(T, 'L', .3, .12); b.gnd(T, 'R', .3, -.12); } },
  // off his back: roll up over the hands, get a foot under him, stand
  situp(T, b, t) { const u = clamp(t / 1.05); T.h = key(u, [0, [.22]], [.38, [.34]], [.62, [.58]], [1, [.96]])[0]; T.pitch = key(u, [0, [-1.15]], [.36, [.18]], [.6, [.72]], [1, [.08]])[0]; T.sp = key(u, [0, [.25]], [.4, [.45]], [1, [.05]])[0]; T.wide = .22; T.stag = key(u, [0, [.1]], [.5, [.55]], [1, [0]])[0]; T.hp = -T.pitch * .4; T.snap = 12; if (u < .45) { b.gnd(T, 'L', -.30, .16); if (!b.ball) b.gnd(T, 'R', -.30, -.16); } else T.aL = [.06, -.34, .30]; },
  kneel(T, b, t) { set(T, .46, .2, .14, .55, [-.1, -.3, .25], [-.1, -.3, .25]); },
  spike(T, b, t) { const u = clamp(t / .6); T.fast = 1; T.aR = key(u, [0, [.1, .5, 0]], [.4, [.05, .55, .1]], [.62, [0, -.45, .38]], [1, [.1, -.4, .1]]); T.aL = [.35, .1, .2]; T.sp = key(u, [0, [-.15]], [.4, [-.2]], [.65, [.35]], [1, [0]])[0]; },
  cheer(T, b, t) { lay(T, keyed('cheer', t + b.row * .08)); T.hp = -.25; },
  flex(T, b, t) { const w = sin(t * 9) * .02; set(T, .84, .22, .30, .1, [.26 + w, .16, .16], [.26 + w, .16, .16], { fast: 1 }); T.eL = T.eR = 1.6; },
  down(T, b, t) { set(T, .97, .30, .18, 0, [.12, -.36, .02], [.12, -.36, .02]); T.hp = .5; T.eL = T.eR = 1.4; },   // head down, hands on hips
  point(T, b, t) { ACT.idle(T, b); T.aR = [.02, .02, .56]; },
  td(T, b, t) { set(T, .98, 0, .15, 0, [.02, .56, .02], [.02, .56, .02]); }, nogood(T, b, t) { const s = sin(t * 7) * .22; set(T, .97, .1, .15, 0, [s, -.28, .34], [-s, -.28, .34], { fast: 1 }); }, first(T, b, t) { set(T, .98, 0, .15, 0, null, [.03, .02, .57]); }, whistle(T, b) { set(T, .97, .05, .16, 0, null, [-.14, .12, .16]); T.eR = 1.4; }, flag(T, b, t) { ACT.idle(T, b); if (t < .5) T.aR = [.1, .5, .1]; },
  // one finger to the sky after the touchdown pass
  sky(T, b, t) { set(T, .97, 0, .18, .1, null, [.05, .58, .04]); const r = 4 + t * 30; T.clip = { n: 'sky', id: 'sky', row: r < 30 ? r : r < 90 ? 30 + 4 * sin((r - 30) * .1) : r - 60, face: b.ry, full: 1 }; if (r - 60 > CL.sky.l - 4) b.do('cheer'); },
  carrywalk(T, b) { b.tuck(T); },
};
Object.assign(Body.prototype, {
  // from the fingers to the crook of the arm: give with it, look it in, chest, tuck
  secure(T, dt) { const c = this.sec; c.t += dt; const u = c.t / c.T; if (u >= 1 || !this.ball) { this.sec = null; return; } const g = ease(clamp(u / .5)), p = c.at, s = this.s; p.copy(c.from).lerp(MID, g); p.addScaledVector(c.v, .10 * sin(PI * clamp(u / .5))); W.copy(p).multiplyScalar(s).applyQuaternion(this.Q[2]).add(this.P[2]); W.x += this.vx * dt; W.z += this.vz * dt; W2.copy(W); W3.set(.078 * s, 0, 0).applyQuaternion(this.Q[2]); W.add(W3); W2.sub(W3); T.fast = 1; if (u < .62) T.wR = W2; if (u < .86) T.wL = W; else { T.aL = [-.14, -.20, .24]; T.eL = 1.2; } T.sp += .16 * sin(PI * u); if (!this.look) T.hp = .50 * (1 - step(.45, .8, u)); },
  gnd(T, S, fwd, side, y = .06) { const k = S === 'L' ? 1 : -1, w = S === 'L' ? (this.gL ||= V3()) : (this.gR ||= V3()), s = this.s; w.set(this.x + sin(this.ry) * fwd * s + cos(this.ry) * (.12 * k + side) * s, y * s, this.z + cos(this.ry) * fwd * s - sin(this.ry) * (.12 * k + side) * s); T[S === 'L' ? 'wL' : 'wR'] = w; },
  tuck(T) { T.aR = [.03, -.23, .16]; T.eR = 1.0; },
  grab(T, f, t) { const c = f.P[2]; if (c.distanceTo(this.P[2]) > 1.5) return; const p = sin(G.t * 9 + this.row) * .03; for (const [n, k] of [['wL', 1], ['wR', -1]]) { const w = this['g' + n] ||= V3(); w.set(c.x + cos(this.ry) * .13 * k - sin(this.ry) * (.14 - p * k), c.y - .06 + p, c.z - sin(this.ry) * .13 * k - cos(this.ry) * (.14 - p * k)); T[n] = w; } },
  pose(T, dt, v, fw, sd, af, as, run) {
    const S = cos(this.ph * 2 * PI), Z = sin(this.ph * 2 * PI), t = this.at, a = ACT[this.act]; this.snap = 0;
    if (v > .35) {   // everything here is read off the map in motion.js, then given its rhythm: lowest as the weight comes on, highest as he passes over the foot, or in the air once he is running
      const L = this.L, r = clamp((v - 1.5) / 6), run_ = clamp((.62 - L.duty) / .25), low = lerp(.05, L.duty / 2, run_), mid = sin(2 * PI * (this.ph - L.duty / 2 + .25)), up = fw >= 0 ? 1 : .3;
      T.h = L.h - clamp(abs(as) / 14) * .05; T.pitch = L.pitch + clamp(af * .028, -.22, .34) * up; T.roll = clamp(as * .034, -.38, .38) + L.drop * mid; T.wide = L.wide; T.bob = -cos(4 * PI * (this.ph - low)) * L.bob; T.sway = L.sway * mid;
      T.yaw = S * L.yaw + L.turn; T.sy = -S * L.sy - L.turn * .55; T.sr = -L.drop * mid * 1.15; T.sp = .05 + r * .05 + cos(4 * PI * (this.ph - low - .06)) * .025 * run_; T.hy = -L.turn * .4; T.hp = -T.pitch * (fw < -.4 ? .8 : .6);
      const A = L.arm, g = L.guard, arm = (q, o) => { const f = clamp(q * .5 + .5), a = min(1, A); return [lerp(o + lerp(.05, -.04, f) * r, .06, g), lerp(lerp(-.44, lerp(-.36, -.10, f), a), -.26 - q * .03, g), lerp(lerp(.03 + q * .08, lerp(-.24, .34, f), a) * max(1, A), .27 + q * .05, g)]; }; T.aL = arm(-S, .07); T.aR = arm(S, .07); T.fast = 1;
    }
    if (this.load) { T.h = .80; T.pitch = .34; T.sp = .14; T.aL = [.14, -.34, -.30]; T.aR = [.14, -.34, -.30]; T.snap = 26; T.fast = 1; T.hp = -.3; }
    if (a && !this.load && !(v > 1.2 && STILL.has(this.act))) a(T, this, t, v); if (this.ball && !NOTUCK.has(this.act)) this.tuck(T); if (this.ball && this.cover) { T.aL = [-.17, -.18, .24]; T.eL = 1.3; T.sp += .15; }
    if (this.sec) this.secure(T, dt);
    if (T.kleg) { const f = this.f[1], s = this.s; f.p.set(this.x + sin(this.ry) * T.kleg[0] * s - cos(this.ry) * .07, max(0, T.kleg[1]) * s, this.z + cos(this.ry) * T.kleg[0] * s + sin(this.ry) * .07); f.pt = .9; f.st = 1; f.a.copy(f.p); this.kicking = 1; } else if (this.kicking) { this.kicking = 0; this.f[1].st = 0; this.f[1].t = 0; }
    if (T.snap) this.snap = T.snap;
  },
});
const wrapHands = (T, b) => { for (const [n, k] of [['wL', 1], ['wR', -1]]) { const w = n === 'wL' ? W : W2; w.copy(b.foe.P[1]); w.x += cos(b.ry) * .17 * k + sin(b.ry) * .12; w.z += -sin(b.ry) * .17 * k + cos(b.ry) * .12; T[n] = w; } };
const STILL = new Set(['idle', 'three', 'two', 'center', 'under', 'gun', 'split', 'back', 'lber', 'corner', 'safety', 'huddle', 'pocket', 'tee', 'hold', 'kneel', 'down', 'cheer', 'flex', 'td', 'nogood', 'first', 'whistle', 'point', 'give', 'watch', 'sky', 'getoff', 'exchange', 'guncatch', 'pa', 'backpedal', 'hipturn', 'kickslide', 'engage', 'form', 'wrap', 'ankle', 'gang', 'bighit', 'wrapped', 'ankled', 'mesh', 'tuckin']), NOTUCK = new Set(['drop', 'pocket', 'throw', 'under', 'gun', 'give', 'dive', 'spike', 'punt', 'hold', 'cheer', 'pitchout', 'center', 'exchange', 'guncatch', 'pa']);
