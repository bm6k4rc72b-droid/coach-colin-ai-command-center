// Whole-body moves: every cut, parry, roll and fall is a real performance made from a written description by a motion model (tools/motion/README.md), kept as one turn per bone, thirty times a second.
let MVD = null; const MVN = {}, mvA = new THREE.Quaternion(), mvB = new THREE.Quaternion(), mvC = new THREE.Quaternion(), MV_ID = new THREE.Quaternion(), MV_UP = new Set(['chest', 'neck', 'head', 'uaL', 'faL', 'hdL', 'uaR', 'faR', 'hdR']), MV_NIL = V3();
function movesLoad() { const el = document.querySelector('.moves'); if (!el) return; const u = Uint8Array.from(atob(el.textContent.trim()), c => c.charCodeAt(0)); el.remove(); const hl = new DataView(u.buffer).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(u.subarray(4, 4 + hl))); MVD = { I: new Int16Array(u.buffer, 4 + hl), w: h.w, b: h.bones, at: h.bones.length * 4 }; for (const c of h.clips) MVN[c.n] = c; }
// remember how the body is held now, so the next pose is reached from it and not jumped to
function mvSnap(A, T = .1) { const s = A.bl ||= { q: MVD.b.map(() => new THREE.Quaternion()), i: new THREE.Quaternion(), p: V3() }; MVD.b.forEach((n, i) => A.b[n] && s.q[i].copy(A.b[n].quaternion)); s.y = A.b.hips.position.y; s.i.copy(A.inner.quaternion); s.p.copy(A.inner.position); s.t = 0; s.T = T; }
// o: from, to (rows), rate, in (seconds of blend), stay on the last row, up (arms and head only)
function mvPlay(A, n, o = {}) { const c = MVN[n]; if (!c || !A || A.far) return null; mvSnap(A, o.in ?? .09); A.act = null; const f = clamp(o.from ?? 0, 0, c.l - 2); return A.clip = { n, c, f, f0: f, to: min(c.l - 1, o.to ?? c.l - 1), rate: (o.rate || 1) * (c.r || 1), stay: o.stay, up: o.up, dx: 0, dz: 0 }; }
function mvEnd(A, T = .16) { if (!A.clip) return; mvSnap(A, T); A.clip = null; }
function mvRow(c, f) { if (c.loop === 1) f = ((f % c.l) + c.l) % c.l; else if (c.loop === 2) { const L = 2 * (c.l - 1); f = ((f % L) + L) % L; if (f > c.l - 1) f = L - f; } else f = clamp(f, 0, c.l - 1); const i = floor(f), j = c.loop === 1 ? (i + 1) % c.l : min(c.l - 1, i + 1); return [(c.s + i) * MVD.w, (c.s + j) * MVD.w, f - i]; }
function mvBone(r, i, q) { const I = MVD.I, o = i * 4; q.set(I[r[0] + o], I[r[0] + o + 1], I[r[0] + o + 2], I[r[0] + o + 3]).normalize(); mvB.set(I[r[1] + o], I[r[1] + o + 1], I[r[1] + o + 2], I[r[1] + o + 3]).normalize(); return q.slerp(mvB, r[2]); }
const mvNum = (r, k) => { const I = MVD.I, o = MVD.at + k; return lerp(I[r[0] + o], I[r[1] + o], r[2]) / 8191.75; };
const LEGS = new Set(['hips', 'thL', 'shL', 'ftL', 'thR', 'shR', 'ftR', 'spine']);
function mvOver(A, dt) {
  const L = A.lo, c0 = A.clip; if (!MVD) return; const B = MVD.b;
  if (L && MVN.jog) {   // standing ready, running and sprinting, one flowing into the other
    const sp = A.mv / A.s, on = A.air > 0 || A.fly || A.down || A.far || A.act ? 0 : 1, fw = 1 - sm(.7, 1.3, abs(wrap(A.dir))), wt = on * (sp > .4 ? fw * sm(.4, 1.6, sp) : L.idle ? 1 : 0); L.w = lerp(L.w || 0, wt, 1 - exp(-dt * (on ? 10 : 22))); if (L.w > .01) {
      const r = sm(.4, 2, sp), z = sm(5, 7, sp), J = MVN.jog, S = MVN.spr || J, len = lerp(J.go, S.go, z); L.ph = ((L.ph || random()) + dt * sp / len) % 1; L.t = (L.t || random() * 40) + dt * 30 * .8; const rs = mvRow(MVN.st, L.t), rj = mvRow(J, L.ph * J.l), rz = mvRow(S, L.ph * S.l);
      B.forEach((n, i) => { const b = A.b[n]; if (!b) return; let w = L.w; if (!LEGS.has(n)) w *= L.up ?? 1; if (w < .01) return; if (r < .99) mvBone(rs, i, mvA); if (r > .01) { mvBone(rj, i, mvC); if (z > .01) mvC.slerp(mvBone(rz, i, new THREE.Quaternion()), z); r < .99 ? mvA.slerp(mvC, r) : mvA.copy(mvC); } b.quaternion.slerp(mvA, w); });
      A.b.hips.position.y = lerp(A.b.hips.position.y, A.hipY + lerp(mvNum(rs, 0), lerp(mvNum(rj, 0), mvNum(rz, 0), z), r), L.w);
    } }
  const c = A.clip; if (c) { const was = mvRow(c.c, c.f); c.f += dt * 30 * c.rate; const r = mvRow(c.c, c.f), dx = mvNum(r, 1) - mvNum(was, 1), dz = mvNum(r, 2) - mvNum(was, 2); c.dx = c.f <= c.to ? dx : 0; c.dz = c.f <= c.to ? dz : 0;
    if (c.f >= c.to && !c.stay) { mvSnap(A, .2); A.clip = null; } else { if (c.f > c.to) c.f = c.to; const q = mvRow(c.c, c.f); B.forEach((n, i) => { if (A.b[n] && !(c.up && !MV_UP.has(n))) mvBone(q, i, A.b[n].quaternion); }); if (!c.up) { A.b.hips.position.y = A.hipY + mvNum(q, 0) * A.hipY / .95; A.inner.quaternion.identity(); A.inner.position.set(0, 0, 0); } } }
  const s = A.bl; if (s && s.t < s.T) { s.t += dt; const u = min(1, s.t / s.T), e = 1 - u * u * (3 - 2 * u); B.forEach((n, i) => A.b[n] && A.b[n].quaternion.slerp(s.q[i], e)); A.b.hips.position.y = lerp(A.b.hips.position.y, s.y, e); A.inner.quaternion.slerp(s.i, e); A.inner.position.lerp(s.p, e); }
}
Actor.prototype.over = function (dt) { mvOver(this, dt); }; { const p0 = Actor.prototype.play; Actor.prototype.play = function (...a) { if (this.clip) mvEnd(this, .08); return p0.apply(this, a); }; }
