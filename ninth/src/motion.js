// made by titans/tools/wickedkit.mjs from titans/shared/37-motion.js: change it there
// ---- the fifteen things that make a body look like it means it. Each one is a separate, small idea; together they are the
// difference between a model sliding along the ground and a person running. The names are the ones animators use:
//   run      gait, foot locking, counter-rotation, overlapping action, additive lean
//   sprint   stride warping
//   jump     anticipation, hang time, landing recovery
//   tricks   motion warping, surface normal, hand IK
//   fight    inertialization, kinetic chain, active ragdoll
// Nothing here knows about Three.js or about any one game: it reads and writes plain arrays of three angles, in the same
// Y-X-Z order the rigs use, where a negative x lifts a limb forward.
const Motion = (() => {
  const { sin, cos, abs, min, max, hypot, atan2, acos, sqrt, exp, PI } = Math;
  const cl = (v, a = -1, b = 1) => v < a ? a : v > b ? b : v, lp = (a, b, t) => a + (b - a) * t, sm3 = t => t * t * (3 - 2 * t);
  const wrp = a => { while (a > PI) a -= 2 * PI; while (a < -PI) a += 2 * PI; return a; };

  // every character carries one of these. It is all scratch: nothing in it has to be saved or sent anywhere.
  const ON = { on: 1, legs: 1, lean: 1, overlap: 1, jump: 1, chain: 1, inertia: 1 };   // every part can be switched off on its own, to see what it is doing
  const state = () => ({
    ph: Math.random() * 6.283, duty: .62, L: foot(), R: foot(),          // gait
    ring: new Float32Array(48), rh: 0, rt: 0,                            // overlapping action: a short memory of the hips
    lf: 0, ls: 0, lu: 0,                                                 // additive lean, forward / sideways / up the slope
    air: 0, was: 0, ant: 0, hang: 0, land: 0, fall: 0,                   // the three parts of a jump
    off: null, offT: 0, offD: .001,                                      // inertialization
    limp: 0, rag: null,                                                  // active ragdoll
    warp: null,                                                          // motion warping
  });
  const foot = () => ({ on: 1, x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0, t: 0, px: 0, pz: 0, up: 0 });

  // ---- 1. gait. A real step is not a sine wave: the foot is still on the ground for most of a walk (a duty factor of about
  // .62) and for much less of a sprint (about .35), and the leg swings through far faster than it sweeps back. This returns,
  // for one leg, how far through its stance or its swing it is, which everything below is built on.
  function gait(st, dt, sp, run, scale = 1) {
    const duty = st.duty = lp(.62, .34, run);                            // ground time shrinks as the speed grows
    const stride = strideLen(sp, run, scale), cad = stride > .01 ? sp / stride : 0;   // steps a second
    st.ph += dt * cad; if (st.ph >= 1) st.ph -= (st.ph | 0);
    return { duty, stride, cad };
  }
  // ---- 6. stride warping. The step itself is stretched to the speed, instead of playing a fixed-length step faster and
  // letting the feet skate. Froude's number is why a person breaks into a run at about three metres a second.
  // A person does not take faster steps of the same length as they speed up, nor longer steps at the same rate: the rate goes
  // from about 1.75 footfalls a second at a walk to about 3.5 at a sprint, and the length takes the rest. A bigger body steps
  // more slowly, by the square root of its size, which is why a giant never looks right at a human cadence.
  const strideLen = (sp, run, scale = 1) => max(.12 * scale, sp / max(.6, (1.75 + 1.8 * run) / sqrt(scale)));

  // where one foot wants to be, in the character's own frame: z is forward, x is to its left, y is up from the hips' height.
  // Through the stance it travels backwards at exactly the ground speed, which is what stops any sliding; through the swing
  // it lifts, passes the other leg and reaches forward for the next footfall.
  function step(st, side, sp, run, stride, hipH) {
    const p = (st.ph + (side ? .5 : 0)) % 1, d = st.duty, half = stride * .5, w = side ? -1 : 1;
    if (p < d) { const u = p / d; return { z: half - stride * u, y: 0, x: w * .11, on: 1, u }; }
    const u = (p - d) / (1 - d), e = sm3(u), lift = sin(u * PI);
    return { z: -half + stride * e, y: lift * (.07 + .17 * run) * hipH, x: w * (.11 - lift * .035), on: 0, u };
  }

  // ---- 2. foot locking and ---- 11. surface normal. While a foot is down it keeps the exact world point it landed on, and
  // it keeps the tilt of the ground there, however the body moves over it. ground(x, z) is the game's own floor.
  // Writes the leg into T and gives back how much the hips have to drop for the planted foot to be reachable.
  function leg(st, T, side, want, A, ground, lock = 1) {
    const F = side ? st.R : st.L, n = side ? 'R' : 'L', c = cos(A.ry), s = sin(A.ry);
    const wx = A.x + (want.x * c + want.z * s), wz = A.z + (-want.x * s + want.z * c);       // the wanted point, in the world
    let gy = ground ? ground(wx, wz) : 0;
    if (want.on) {
      if (!F.on) {                                                        // it has just landed: pin it, and read the slope
        F.on = 1; F.x = wx; F.z = wz; F.y = gy; F.t = 0;
        if (ground) { const e = .14, hx = ground(wx + e, wz) - ground(wx - e, wz), hz = ground(wx, wz + e) - ground(wx, wz - e), l = hypot(hx, hz, 2 * e) || 1; F.nx = -hx / l; F.ny = 2 * e / l; F.nz = -hz / l; }
      }
      F.t += 1;
    } else { F.on = 0; F.x = lp(F.x, wx, .5); F.z = lp(F.z, wz, .5); F.y = gy + want.y; }
    // A.ank is how high the ankle bone rides above the sole: the foot, not the ankle, is what meets the floor.
    const px = lock && want.on ? F.x : wx, pz = lock && want.on ? F.z : wz, py = (lock && want.on ? F.y : gy + want.y) - A.y + (A.ank || 0);
    const lx = (px - A.x) * c - (pz - A.z) * s, lz = (px - A.x) * s + (pz - A.z) * c;        // back into the body's own frame
    const drop = ik2(T, n, lx, py - A.hip, lz, A.thigh, A.shin);
    // the foot itself lies along the ground rather than along the shin
    const slope = want.on ? atan2(F.nz * c - F.nx * s, F.ny) : 0, roll = want.on ? atan2(F.nx * c + F.nz * s, F.ny) : 0;
    T['ft' + n][0] += slope * .9; T['ft' + n][2] += roll * .8;
    return drop;
  }

  // two bones to a point: the thigh and the shin, or the upper arm and the forearm. Everything is in the parent's frame,
  // with the limb hanging down its own -y when every angle is zero.
  function ik2(T, n, dx, dy, dz, l1, l2, pre = 'th', mid = 'sh') {
    const r = min(hypot(dx, dy, dz), (l1 + l2) * .995) || 1e-4;
    const bend = PI - acos(cl((l1 * l1 + l2 * l2 - r * r) / (2 * l1 * l2))), al = acos(cl((l1 * l1 + r * r - l2 * l2) / (2 * l1 * r)));
    const roll = atan2(dx, -dy), flat = hypot(dx, dy), pitch = -atan2(dz, flat) - al;
    const a = T[pre + n], b = T[mid + n], f = T['ft' + n] || T['hd' + n];
    a[0] = pitch; a[2] = roll; b[0] = bend; if (f) { f[0] = -pitch - bend; f[2] = -roll; }
    return r < hypot(dx, dy, dz) ? hypot(dx, dy, dz) - r : 0;            // how far out of reach the point was
  }

  // ---- 12. hand IK. Put a hand exactly on something: a ledge, a grip, a wall, another person. at is in the body's frame.
  function hand(T, side, at, A, w = 1) {
    if (w <= .001) return; const n = side ? 'R' : 'L', keep = [T['ua' + n][0], T['ua' + n][2], T['fa' + n][0]];
    ik2(T, n, at.x, at.y, at.z, A.arm, A.fore, 'ua', 'fa');
    T['ua' + n][0] = lp(keep[0], T['ua' + n][0], w); T['ua' + n][2] = lp(keep[1], T['ua' + n][2], w); T['fa' + n][0] = lp(keep[2], T['fa' + n][0], w);
  }

  // ---- 3. counter-rotation. The shoulders turn against the hips, a little behind them, and the arms swing against the legs.
  // Take it away and a person reads as a doll being slid about.
  function counter(T, st, run, w) {
    const k = sin(st.ph * 2 * PI) * w, lead = sin((st.ph - .07) * 2 * PI) * w;
    T.hips[1] += k * (.12 + .16 * run); T.spine[1] -= lead * (.10 + .14 * run); T.chest[1] -= lead * (.13 + .20 * run);
    T.head[1] += lead * (.05 + .07 * run);                                // the head stays pointing where it is going
    T.hips[2] += k * .05 * w; T.chest[2] -= k * .04 * w;
  }

  // ---- 4. overlapping action. The chest follows the hips a moment later, the head later still. A short ring of what the
  // hips have just done is all it takes, and it is what stops every part of the body moving on the same beat.
  function overlap(T, st, dt, w = 1) {
    const R = st.ring, N = 16; st.rt += dt;
    if (st.rt > .016) { st.rt = 0; st.rh = (st.rh + 1) % N; R[st.rh * 3] = T.hips[0]; R[st.rh * 3 + 1] = T.hips[1]; R[st.rh * 3 + 2] = T.hips[2]; }
    const back = i => (st.rh - i + N * 2) % N * 3;
    const c = back(4), h = back(7);                                       // about 60 ms and 110 ms
    T.chest[1] += (R[c + 1] - T.hips[1]) * .35 * w; T.chest[0] += (R[c] - T.hips[0]) * .3 * w;
    T.head[1] += (R[h + 1] - T.hips[1]) * .3 * w; T.head[0] += (R[h] - T.hips[0]) * .25 * w;
  }

  // ---- 5. additive lean. Lean into what the body is actually doing: forward under acceleration, inward through a turn,
  // and along the hill it is on. Added on top of whatever else is playing, so it works during a fight as well as a run.
  function lean(st, T, K, dt, fwdAcc, turn, sp, slope = 0) {
    const k = 1 - exp(-dt * 7);
    st.lf = lp(st.lf, cl(fwdAcc * .035, -.35, .45), k);
    st.ls = lp(st.ls, cl(turn * sp * .035, -.4, .4), k);
    st.lu = lp(st.lu, cl(slope * .55, -.3, .3), k);
    T.hips[0] += st.lf * .35 + st.lu * .5; T.spine[0] += st.lf * .4; T.chest[0] += st.lf * .25;
    T.hips[2] += st.ls * .5; T.spine[2] += st.ls * .3; T.head[2] -= st.ls * .25; T.head[0] -= st.lf * .3;
    K.rx = (K.rx || 0) + st.lf * .22 + st.lu * .35; K.rz = (K.rz || 0) + st.ls * .3;
  }

  // ---- 7, 8, 9. anticipation, hang time and landing recovery. A jump that starts the frame the key is pressed and ends the
  // frame the feet touch reads as a lift, not a jump. So: dip first, stretch and slow at the top, fold up on the way in.
  function jump(st, T, K, dt, air, vy, h = 1) {
    if (st.ant > 0) { st.ant -= dt; const u = cl(st.ant / .12, 0, 1), d = sin(u * PI);          // 7. anticipation
      K.y -= d * .17 * h; T.thL[0] -= d * .5; T.shL[0] += d * 1.0; T.thR[0] -= d * .5; T.shR[0] += d * 1.0; T.spine[0] += d * .25; T.uaL[0] += d * .7; T.uaR[0] += d * .7; }
    if (air) {
      st.hang = lp(st.hang, 1 - cl(abs(vy) / 3.4, 0, 1), 1 - exp(-dt * 9));                      // 8. hang time
      const up = cl(vy * .22, -1, 1), g = st.hang;
      T.spine[0] += -up * .18 - g * .12; T.chest[0] += -up * .1; T.head[0] += up * .12;
      T.uaL[0] -= .5 + g * .55; T.uaR[0] -= .5 + g * .55; T.uaL[2] -= .25; T.uaR[2] += .25;
      T.thL[0] -= .35 + g * .5; T.shL[0] += .6 + g * .5; T.thR[0] -= .1; T.shR[0] += .35;
      K.y += g * .05 * h; st.fall = min(st.fall, vy); st.was = 1;
    } else {
      if (st.was) { st.was = 0; st.land = min(1, abs(st.fall) / 9 + .18); st.fall = 0; }         // 9. landing recovery
      st.hang = lp(st.hang, 0, 1 - exp(-dt * 12));
      if (st.land > .004) {
        const u = st.land; st.land -= dt * (1.1 + u * 1.4);
        const d = sin(cl(u, 0, 1) * PI * .9);
        K.y -= d * .34 * h; T.thL[0] -= d * .75; T.shL[0] += d * 1.5; T.ftL[0] -= d * .7;
        T.thR[0] -= d * .55; T.shR[0] += d * 1.15; T.ftR[0] -= d * .5; T.spine[0] += d * .5; T.chest[0] += d * .25; T.head[0] -= d * .3;
        T.uaL[0] -= d * .9; T.faL[0] -= d * .8; T.uaR[0] -= d * .7; T.faR[0] -= d * .7;          // a hand comes down on a heavy one
        if (st.land < 0) st.land = 0;
      }
    }
  }
  const crouch = st => { st.ant = .12; };                                  // call this one frame before the jump goes off

  // ---- 10. motion warping. A move is recorded going one distance in one direction; the world wants it to finish somewhere
  // exact. Rather than a new recording for every ledge, the root is pushed a little each frame so the move lands on the mark.
  function warpTo(st, from, to, dur, turn = 0) { st.warp = { x0: from.x, z0: from.z, y0: from.y || 0, dx: to.x - from.x, dz: to.z - from.z, dy: (to.y || 0) - (from.y || 0), ry: wrp(turn), t: 0, d: dur }; }
  function warp(st, dt, out) {
    const W = st.warp; if (!W) return 0; W.t += dt; const u = cl(W.t / W.d, 0, 1), e = u * u * (3 - 2 * u), p = W.p || 0;
    const d = e - p; W.p = e;
    out.x = W.dx * d; out.y = W.dy * d; out.z = W.dz * d; out.ry = W.ry * d;
    if (u >= 1) st.warp = null;
    return 1;
  }

  // ---- 13. inertialization. The honest way to change pose. Instead of cross-fading two poses for a quarter of a second and
  // getting a soft, floating blend, the difference between the old pose and the new one is kept as it stood at the moment of
  // the change and then falls away on a curve. Every frame after the first is the new pose, plus a shrinking memory.
  // cut() is called at the moment of the change, with the pose the body is holding. settle() runs after the new pose has been
  // worked out, takes the difference once, and then lets it fall away.
  function cut(st, T, dur = .22) {
    const O = st.off = {}; for (const n in T) { const t = T[n]; O[n] = [t[0], t[1], t[2]]; }
    st.offT = st.offD = max(.02, dur); st.pend = 1;
  }
  function settle(st, T, dt) {
    if (st.offT <= 0 || !st.off) return;
    if (st.pend) { st.pend = 0; for (const n in st.off) { const o = st.off[n], t = T[n]; if (!t) { delete st.off[n]; continue; } o[0] -= t[0]; o[1] -= t[1]; o[2] -= t[2]; } }
    else st.offT = max(0, st.offT - dt);
    const u = st.offT / st.offD, k = u * u * u * (u * (u * 6 - 15) + 10); // smooth at both ends, so no snap and no float
    for (const n in st.off) { const o = st.off[n], t = T[n]; if (!t) continue; t[0] += o[0] * k; t[1] += o[1] * k; t[2] += o[2] * k; }
    if (st.offT <= 0) st.off = null;
  }

  // ---- 14. kinetic chain. Power comes off the back foot, through the hips, up the spine and out of the hand, in that order.
  // Each link starts a little after the one below it, so a punch unwinds instead of every joint firing on the same frame.
  const CHAIN = { hips: 0, spine: .035, chest: .065, uaR: .095, faR: .125, hdR: .150, uaL: .095, faL: .125, hdL: .150, head: .08 };
  // A link starts late but still has to arrive on the beat, so its own stretch of time is shorter: it travels faster than the
  // link below it. That is the whip, and it is why the hand is what lands.
  const chainAt = (u, dur, bone) => { const d = min(.55, (CHAIN[bone] || 0) / max(.12, dur)); return cl((u - d) / (1 - d), 0, 1); };
  const chainGain = bone => 1 / (1 - min(.55, (CHAIN[bone] || 0) / .3));   // how much faster that link ends up moving

  // ---- 15. active ragdoll. Not a switch from animation to a rag: the joints stay springs that still pull toward the pose the
  // character was trying to hold, only weaker, so a body that is knocked down fights it on the way down and gives up slowly.
  function hit(st, dir, power) {
    const R = st.rag ||= {}; st.limp = min(1, st.limp + power * .5);
    for (const n of ['hips', 'spine', 'chest', 'head', 'uaL', 'uaR', 'faL', 'faR', 'thL', 'thR', 'shL', 'shR']) {
      const j = R[n] ||= { a: [0, 0, 0], v: [0, 0, 0] }, up = n === 'head' || n === 'chest' ? 1.5 : 1;
      j.v[0] += dir.z * power * 2.6 * up * (.6 + Math.random() * .8); j.v[2] += dir.x * power * 2.2 * up * (.6 + Math.random() * .8); j.v[1] += (Math.random() - .5) * power * 1.4;
    }
  }
  function ragdoll(st, T, dt, hold = 1) {
    if (st.limp <= .002 || !st.rag) { st.limp = 0; return 0; }
    const d = min(dt, .033), l = st.limp, K = lp(170, 26, l), D = lp(22, 7.5, l);   // a limp body holds itself far more weakly
    for (const n in st.rag) {
      const j = st.rag[n], t = T[n]; if (!t) continue;
      const sag = n === 'head' ? 1.1 : n === 'chest' ? .55 : n === 'spine' ? .4 : .2;  // what gravity does to a body that is not holding itself
      for (let i = 0; i < 3; i++) { const g = i === 0 ? sag * l * .9 : 0; j.v[i] += ((g - j.a[i]) * K * hold - j.v[i] * D) * d; j.a[i] += j.v[i] * d; j.a[i] = cl(j.a[i], -2.2, 2.2); }
      t[0] += j.a[0] * l; t[1] += j.a[1] * l; t[2] += j.a[2] * l;
    }
    st.limp = max(0, st.limp - dt * .55);
    return l;
  }

  return { ON, state, gait, strideLen, step, leg, ik2, hand, counter, overlap, lean, jump, crouch, warpTo, warp, cut, settle, chainAt, chainGain, CHAIN, hit, ragdoll, foot };
})();
export { Motion };
