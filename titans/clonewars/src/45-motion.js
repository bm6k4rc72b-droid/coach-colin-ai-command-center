// Motion matching from Ombra's packed recordings (titans/ombra/assets/motion.bin). Same bone names, read-only reuse.
let MO = null; const MBN = ['hips', 'spine', 'chest', 'thL', 'shL', 'ftL', 'thR', 'shR', 'ftR', 'uaL', 'faL', 'uaR', 'faR'];
function rawOf(el) { const b = atob(el.textContent.trim()); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
function motionLoad() {
  const el = document.querySelector('.mot'); if (!el) return;
  try {
    const u = rawOf(el); el.remove();
    const hl = new DataView(u.buffer).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(u.subarray(4, 4 + hl)));
    const I = new Int16Array(u.buffer, 4 + hl), n = h.n, W = h.w, D = new Float32Array(n * W);
    for (let i = 0; i < n * W; i++) D[i] = I[i] * h.sc;
    const end = new Int32Array(n), beg = new Int32Array(n), kind = new Uint8Array(n);
    for (const [s, l, k] of h.clips) for (let i = s; i < s + l; i++) { beg[i] = s; end[i] = s + l; kind[i] = k; }
    MO = { D, W, n, beg, end, kind };
  } catch (e) { console.warn('motion pack skipped', e); MO = null; }
}
function motionApply(body, dt, sp) {
  if (!MO || !body.bones) return false;
  const M = body.mo ||= { i: 0, f: 0, t: 0 };
  M.t -= dt;
  if (M.t <= 0) {
    let best = 0, bd = 1e9;
    const want = sp > 3.2 ? 1 : 0;
    for (let i = 0; i < MO.n; i += 7) {
      if (MO.kind[i] !== (body.sneak ? 1 : 0)) continue;
      const r = i * MO.W, spd = hypot(MO.D[r + 46] || 0, MO.D[r + 47] || 0);
      const d = abs(spd - Math.min(sp, 4.2)) + (want && spd < 1 ? 2 : 0);
      if (d < bd) { bd = d; best = i; }
    }
    M.i = best; M.f = best; M.t = .18;
  }
  const rate = clamp(sp / 1.6, .4, 1.7);
  M.f = clamp(M.f + dt * 30 * rate, MO.beg[M.i], MO.end[M.i] - 1);
  const r = floor(M.f) * MO.W, g = M.f - floor(M.f), r2 = min(MO.end[M.i] - 1, floor(M.f) + 1) * MO.W;
  for (let k = 0; k < 13; k++) {
    const bone = body.bones[MBN[k]]; if (!bone) continue;
    const s = k * 3;
    bone.rotation.set(lerp(MO.D[r + s], MO.D[r2 + s], g), lerp(MO.D[r + s + 1], MO.D[r2 + s + 1], g), lerp(MO.D[r + s + 2], MO.D[r2 + s + 2], g));
  }
  return true;
}
