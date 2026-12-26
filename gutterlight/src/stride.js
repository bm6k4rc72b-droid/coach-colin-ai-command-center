// made by titans/tools/wickedkit.mjs from titans/shared/33-stride.js: change it there
// Motion matching: ten times a second, compare how the body is moving now and where it is heading with every frame of the recordings, and carry on from the best one.
// The idea and the choice of what to compare are studied from Godot Motion Matching by Guilherme Sousa (MIT). The recordings are Carnegie Mellon's, cut by tools/stride.py.
const Stride = (() => {
  let D = null, R, F, NEXT, END; const { sin, cos, abs, min, max, hypot, floor, exp, sqrt } = Math, K = new Float32Array(27), A = new Float32Array(56), ON = { on: 1 };
  function load(buf) {
    const hl = new DataView(buf).getUint32(0, true); D = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))); const o = 4 + hl; R = new Int16Array(buf.slice(o, o + D.n * D.w * 2)); F = new Int8Array(buf.slice(o + D.n * D.w * 2)); END = new Uint8Array(D.n); NEXT = new Int32Array(D.n);
    for (const [, s, l, loop] of D.acts) for (let i = 0; i < l; i++) { NEXT[s + i] = i < l - 1 ? s + i + 1 : loop ? s : s + i; END[s + i] = loop ? 0 : i > l - 7 ? 2 : i > l - 12 ? 1 : 0; }
  }
  const make = () => ({ f: -1, u: 0, t: 0, off: new Float32Array(52), oy: 0, ot: 1, oT: .28, v: 0, d: 0, ry: null, vx: 0, vz: 0, ax: 0, az: 0, w: 0, P: new Float32Array(53), live: 0, n: 0, on: [0, 0] });
  function row(f, u, out) { const a = f * D.w, b = NEXT[f] * D.w; for (let i = 0; i < 13; i++) { const o = i * 4; let d = 0, n = 0; for (let k = 0; k < 4; k++) d += R[a + o + k] * R[b + o + k]; const s = d < 0 ? -u : u; for (let k = 0; k < 4; k++) { const q = R[a + o + k] * (1 - u) + R[b + o + k] * s; out[o + k] = q; n += q * q; } n = 1 / sqrt(n || 1); for (let k = 0; k < 4; k++) out[o + k] *= n; } for (let k = 52; k < 56; k++) out[k] = (R[a + k] * (1 - u) + R[b + k] * u) / 32767; return out; }
  // the path ahead, if the body keeps speeding up, slowing down and turning the way it is now
  function ask(m, sp, dir) {
    const c = D.mean, k = D.scale, vx = sin(dir) * sp, vz = cos(dir) * sp, r = m.f >= 0 ? m.f * 27 : -1; for (let i = 0; i < 15; i++) K[i] = r < 0 ? 0 : F[r + i];
    if (r < 0) { K[12] = (vx - c[12]) * k[12]; K[14] = (vz - c[14]) * k[14]; } let x = 0, z = 0, y = 0, t = 0, j = 0; for (const T of D.at) { while (t < T - .001) { const g = min(t, .22), a = vx + m.ax * g, b = vz + m.az * g, C = cos(y), S = sin(y); x += (a * C + b * S) / 30; z += (-a * S + b * C) / 30; y += m.w * exp(-t * 1.6) / 30; t += 1 / 30; } const q = 15 + j * 4; j++; K[q] = (x - c[q]) * k[q]; K[q + 1] = (z - c[q + 1]) * k[q + 1]; K[q + 2] = (sin(y) - c[q + 2]) * k[q + 2]; K[q + 3] = (cos(y) - c[q + 3]) * k[q + 3]; }
    for (let i = 0; i < 27; i++) K[i] = max(-127, min(127, K[i]));
  }
  const cost = (f, best) => { let s = 0; const o = f * 27; for (let i = 15; i < 27; i++) { const d = F[o + i] - K[i]; s += d * d; } if (s >= best) return s; for (let i = 0; i < 15; i++) { const d = F[o + i] - K[i]; s += d * d; } return s; };
  function find(m) { let b = -1, s = 1e12; if (m.f >= 0 && !END[m.f]) { b = NEXT[m.f]; s = cost(b, 1e12) * .82 - 60; } for (let f = 0; f < D.n; f++) { if (END[f]) continue; const c = cost(f, s); if (c < s) { s = c; b = f; } } return b; }
  function jump(m, P, y, f, T = .28) {   // remember how far the old pose is from the new one, and let that fade
    row(f, 0, A); for (let i = 0; i < 13; i++) { const o = i * 4, ax = A[o], ay = A[o + 1], az = A[o + 2], aw = A[o + 3], bx = P[o], by = P[o + 1], bz = P[o + 2], bw = P[o + 3]; let x = -aw * bx + ax * bw - ay * bz + az * by, w = aw * bw + ax * bx + ay * by + az * bz, yy = -aw * by + ay * bw - az * bx + ax * bz, z = -aw * bz + az * bw - ax * by + ay * bx; x = -x; yy = -yy; z = -z; const s = w < 0 ? -1 : 1; m.off[o] = x * s; m.off[o + 1] = yy * s; m.off[o + 2] = z * s; m.off[o + 3] = w * s; } m.oy = y - A[52] * 4; m.ot = 0; m.oT = T; m.f = f; m.u = 0; m.n++;
  }
  // moves the body on by dt. sp and dir: how fast and which way (0 is straight ahead); ry: where it faces. Fills P with 13 turns and P[53] with the hips' height
  function tick(m, dt, sp, dir, ry, P, y0) {
    if (!D || !ON.on) return false; const vx = sin(dir) * sp, vz = cos(dir) * sp; if (m.ry === null) { m.ry = ry; m.vx = vx; m.vz = vz; } let w = ry - m.ry; w = (w + Math.PI) % (Math.PI * 2); if (w < 0) w += Math.PI * 2; w = (w - Math.PI) / max(dt, .001); m.ry = ry; const e = 1 - exp(-dt * 12); m.w += (max(-5, min(5, w)) - m.w) * e; m.ax += (max(-14, min(14, (vx - m.vx) / max(dt, .001))) - m.ax) * e; m.az += (max(-14, min(14, (vz - m.vz) / max(dt, .001))) - m.az) * e; m.vx = vx; m.vz = vz;
    m.t -= dt; if (!m.live) { m.live = 1; m.f = -1; m.t = 0; } if (m.t <= 0 || m.f < 0 || END[m.f] > 1) { m.t = .1; ask(m, sp, dir); const f = find(m); if (m.f < 0) jump(m, P, y0, f, .42); else { const g = NEXT[m.f]; if (f !== g && f !== m.f && !(f > g && f - g < 3)) { jump(m, m.P, m.y, f); } } }
    const at = m.f * D.w, cs = hypot(R[at + 53], R[at + 54]) / 32767 * 8, rate = cs > .35 ? max(.6, min(1.5, sp / cs)) : 1; m.u += dt * 30 * rate; while (m.u >= 1) { m.u--; m.f = NEXT[m.f]; } row(m.f, m.u, A); m.ot = min(1, m.ot + dt / m.oT); const q = 1 - m.ot, k = q * q * (3 - 2 * q); let y = A[52] * 4 + m.oy * k;
    for (let i = 0; i < 13; i++) { const o = i * 4, ax = A[o], ay = A[o + 1], az = A[o + 2], aw = A[o + 3]; let bx = m.off[o] * k, by = m.off[o + 1] * k, bz = m.off[o + 2] * k, bw = 1 - k + m.off[o + 3] * k; const n = 1 / sqrt(bx * bx + by * by + bz * bz + bw * bw || 1); bx *= n; by *= n; bz *= n; bw *= n; m.P[o] = bw * ax + bx * aw + by * az - bz * ay; m.P[o + 1] = bw * ay - bx * az + by * aw + bz * ax; m.P[o + 2] = bw * az + bx * ay - by * ax + bz * aw; m.P[o + 3] = aw * bw - ax * bx - ay * by - az * bz; }
    const o = m.f * 27, c = D.mean, k2 = D.scale, vx0 = R[at + 53] / 32767 * 8, vz0 = R[at + 54] / 32767 * 8; for (let j = 0; j < 2; j++) m.on[j] = hypot(F[o + 6 + j * 3] / k2[6 + j * 3] + c[6 + j * 3] + vx0, F[o + 8 + j * 3] / k2[8 + j * 3] + c[8 + j * 3] + vz0) < .55 + cs * .16 ? 1 : 0;   // is that foot on the floor in the recording?
    m.y = y; for (let i = 0; i < 52; i++) P[i] = m.P[i]; P[53] = y; return true;
  }
  const name = m => { if (m.f < 0 || !D) return ''; for (const [n, s, l] of D.acts) if (m.f >= s && m.f < s + l) return n; return ''; };
  return { load, make, tick, name, ON, get ready() { return !!D; }, get D() { return D; } };
})();
export { Stride };
