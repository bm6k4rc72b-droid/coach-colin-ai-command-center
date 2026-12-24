// Whole recorded moves: a real person diving, rolling, getting up, crawling, kneeling and talking with their hands. Laid over the body after everything else has had its say.
let AXD = null; const AXN = {}, axA = new THREE.Quaternion(), axB = new THREE.Quaternion(), AX_UP = new Set(['spine', 'chest', 'uaL', 'faL', 'uaR', 'faR']);
function actsLoad() { const el = document.querySelector('.acts'); if (!el) return; const u = Uint8Array.from(atob(el.textContent), c => c.charCodeAt(0)); el.remove(); const hl = new DataView(u.buffer).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(u.subarray(4, 4 + hl))); AXD = { I: new Int16Array(u.buffer, 4 + hl), w: h.w }; for (const [n, s, l, lp, up] of h.acts) AXN[n] = { s, l, lp, up }; }
// b.ax = { n, t seconds in, rate, w how much, on wanted, stay hold the last frame, back play it backwards, left only the left arm }
function axPlay(b, n, o = {}) { const c = AXN[n]; if (!c) return null; if (b.ax && b.ax.n === n && b.ax.on && !o.again) { Object.assign(b.ax, o); return b.ax; } return b.ax = { n, c, t: o.from || 0, rate: 1, w: b.ax ? min(b.ax.w, .4) : 0, in: 10, out: 6, on: 1, ...o }; }
const axStop = (b, n) => { if (b.ax && (!n || b.ax.n === n || n === true)) b.ax.on = 0; };
function axTick(b, dt) {
  const q = b.ax; if (!q) return; const A = b.a, c = q.c, T = c.l / 30; q.t += dt * q.rate; if (!c.lp && !q.stay && q.t >= T - .12) q.on = 0; q.w = clamp(q.w + (q.on ? q.in : -q.out) * dt); if (q.w <= 0 && !q.on) { b.ax = null; return; } if (A.far > 1) return;
  let u = q.t * 30, L = c.l - 1; if (c.lp === 1) u %= L; else if (c.lp === 2) { u %= 2 * L; if (u > L) u = 2 * L - u; } else u = clamp(u, 0, L); if (q.back) u = L - u; const f = min(L - 1, floor(u)), g = u - f, W = AXD.w, I = AXD.I, a = (c.s + f) * W, e = a + W, w = q.w * q.w * (3 - 2 * q.w) * (q.k ?? 1);
  for (let i = 0; i < 13; i++) { const n = MBN[i]; if (c.up && (!AX_UP.has(n) || q.left && (n === 'uaR' || n === 'faR'))) continue; if (q.low && AX_UP.has(n)) continue; const o = i * 4; axA.set(I[a + o], I[a + o + 1], I[a + o + 2], I[a + o + 3]).normalize(); axB.set(I[e + o], I[e + o + 1], I[e + o + 2], I[e + o + 3]).normalize(); A.b[n].quaternion.slerp(axA.slerp(axB, g), w); }
  if (c.up) return; const h = lerp(I[a + 52], I[e + 52], g) / 32767; A.b.hips.position.y = lerp(A.b.hips.position.y, A.hipY * h / .90 + .02, w); axA.identity(); A.inner.quaternion.slerp(axA, w); A.inner.position.multiplyScalar(1 - w); if (q.tuck) { const z = w * sm(0, .15, q.t / T) * (1 - sm(.6, 1, q.t / T)); axA.setFromEuler(EUL.set(.55, 0, 0)); A.b.neck.quaternion.slerp(axA, z); A.b.head.quaternion.slerp(axA, z); } A.g.updateMatrixWorld(true);
}
const axFull = b => !!(b.ax && !b.ax.c.up && b.ax.w > .35), ROLLS = ['roll1', 'roll2', 'roll3'];
// the gun stays in the right hand while the body is busy
const axG = new THREE.Quaternion().setFromEuler(new THREE.Euler(1.35, 0, 0)); function inHand(b, g) { const h = b.a.b.hdR; h.updateWorldMatrix(true, false); g.position.set(0, -.07, .02).applyMatrix4(h.matrixWorld); h.getWorldQuaternion(Q1); g.quaternion.copy(Q1).multiply(axG); }
// what each body should be doing with the recordings, from what it is already doing
function axWant(b, o) {
  if (!AXD) return; const pr = (o.prone || 0) > .5, P = b.prWas; if (P !== undefined && P !== pr && b.a.far < 2 && !(b.ax && b.ax.n === 'dive' && b.ax.on)) { if (!pr) axPlay(b, random() < .5 ? 'up1' : 'up2', { again: 1, rate: o.quick || 2.9 }); else if (!axFull(b)) axPlay(b, 'up2', { again: 1, back: 1, rate: 3.4 }); } b.prWas = pr;
  const mv = pr && o.sp > .12; if (mv && !(b.ax && b.ax.on && b.ax.n !== 'crawl')) axPlay(b, 'crawl', { rate: clamp(o.sp / .52, .6, 2.4), in: 5, out: 4 }); else axStop(b, 'crawl');
  if (b.knl) { axPlay(b, 'kneel', { from: random() * 2, in: 5, out: 5, rate: .8 }); if (b.ax.n === 'kneel') b.ax.low = b.P.type > .2 ? 1 : 0; } else axStop(b, 'kneel'); b.knl = 0; if (o.crouch && o.sp < .2 && !(o.aim > .2) && o.sup > .55 && !pr) axPlay(b, 'low', { in: 6, out: 5 }); else axStop(b, 'low');
  const g = b.gest > 0; b.gest = 0; if (g && o.sp < .5 && (o.aim || 0) < .4 && !pr && !(b.ax && !b.ax.c.up)) { if (!(b.ax && b.ax.on)) axPlay(b, 'talk' + (1 + floor(random() * 4)), { from: random() * 8, in: 3, out: 2.5, left: b.gun && !o.nogun && b.gun.visible ? 1 : 0, k: .92 }); } else if (b.ax && b.ax.c.up) b.ax.on = 0;
}
// the ground under one foot: what you are standing on, not the sand below it
const footOn = b => (x, z) => { const y = b.pos.y, h = cast({ x, y: y + .42, z }, { x: 0, y: -1, z: 0 }, .8); return h ? max(H(x, z), y + .42 - (h.timeOfImpact ?? h.toi)) : H(x, z); };
