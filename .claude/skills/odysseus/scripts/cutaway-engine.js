// The cutaway engine, shared by cutaway.mjs (Node: check, stills, self-test) and every film page it writes (inlined:
// the page gets this file's text with the word "export" taken out, so it must import nothing).
// A small painter's-algorithm renderer to SVG: every part is a closed mesh of small facets built once from the spec
// (turned bodies, blade rings, vanes, boxes, rounded slabs, balls, tubes, coils), shaded by facing under one studio light,
// sorted far to near each frame, with ink outlines only where the surface turns (silhouettes heavy, creases light) and
// object-space hatching on cut faces. Pure: the same spec, options and t give the same SVG string.
// Ideas taken from wheresryan22/anatomy (MIT): the orthographic camera and its facing-based tones (kit/iso-kit.mjs),
// painting far to near, outlines that end on something, one accent at a time, explode along the real disassembly
// direction. The code here is new.

export const SHAPES = ['lathe', 'cylinder', 'cone', 'ring', 'box', 'slab', 'sphere', 'tube', 'coil', 'blades', 'vanes'];
export const ACTIONS = ['assemble', 'explode', 'collapse', 'open', 'close', 'label', 'labels', 'unlabel', 'highlight', 'flow', 'unflow', 'spin', 'stop', 'camera', 'caption', 'hide', 'show'];
export const MATERIALS = {
  steel: ['#8e969d', 1], darksteel: ['#5e666d', 1], aluminium: ['#b8bec3', 1], titanium: ['#a29f93', 1], nickel: ['#a99e86', 1],
  brass: ['#c09c4c', 1], copper: ['#b56f40', 1], chrome: ['#c6cace', 1], gold: ['#c8a648', 1],
  glass: ['#9dbdca', 0], rubber: ['#3c3e41', 0], plastic: ['#474b50', 0], white: ['#d9d9d2', 0], ceramic: ['#d3cbb9', 0],
  paint: ['#c3c7c9', 0], pcb: ['#3e6a4b', 0], silicon: ['#3a4150', 0], battery: ['#56616f', 0], fabric: ['#d6d0c1', 0],
  tissue: ['#b2584e', 0], foam: ['#c9c2a8', 0], carbon: ['#33363a', 0],
};
export const FLOWS = { air: '#3b78c4', bypass: '#7aa7d6', fuel: '#6f8a1e', hot: '#cc4a26', exhaust: '#b8642c', current: '#d8960f', blood: '#b0262c', venous: '#3a4f9c', water: '#2a83b5', oil: '#6c5320', heat: '#cc4a26', signal: '#7b4bb3' };
export const THEMES = {
  manual: { paper: '#e5e7e2', ink: '#1b1f23', text: '#1b1f23', muted: '#5b6268', shadow: '#26313c', leader: '#1b1f23', cut: 0.34, grain: 0.07 },
  slate: { paper: '#262c31', ink: '#0d1013', text: '#e3e6e8', muted: '#97a0a7', shadow: '#0b1118', leader: '#d6dadd', cut: 0.3, grain: 0.09 },
  mono: { paper: '#e8e8e6', ink: '#1d1d1f', text: '#1d1d1f', muted: '#66666a', shadow: '#2a2a2e', leader: '#1d1d1f', cut: 0.4, grain: 0.06, mono: true },
};

// ---------- small vector and colour helpers ----------
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = a => Math.hypot(a[0], a[1], a[2]), norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l] };
const lerp = (a, b, t) => Array.isArray(a) ? a.map((x, i) => x + (b[i] - x) * t) : a + (b - a) * t;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const inout = x => x <= 0 ? 0 : x >= 1 ? 1 : x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const outc = x => x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.pow(1 - x, 3);
const D2R = Math.PI / 180;
export function axisOf(a) {
  if (Array.isArray(a)) return norm(a);
  const m = /^(-?)([xyz])$/.exec(a || 'x'), v = [0, 0, 0]; if (!m) return null; v['xyz'.indexOf(m[2])] = m[1] ? -1 : 1; return v;
}
function frameOf(a) { const up = Math.abs(a[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]; const w = norm(sub(up, mul(a, dot(up, a)))); return { a, u: cross(w, a), w } }
function rotAbout(p, o, k, ang) { // Rodrigues: p turned by ang about unit axis k through o
  const v = sub(p, o), c = Math.cos(ang), s = Math.sin(ang);
  return add(o, add(add(mul(v, c), mul(cross(k, v), s)), mul(k, dot(k, v) * (1 - c))));
}
function rotXYZ(p, r) { // degrees about x, then y, then z (local frame)
  let [x, y, z] = p; const [a, b, c] = r.map(d => d * D2R);
  [y, z] = [y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
  [x, z] = [x * Math.cos(b) + z * Math.sin(b), -x * Math.sin(b) + z * Math.cos(b)];
  [x, y] = [x * Math.cos(c) - y * Math.sin(c), x * Math.sin(c) + y * Math.cos(c)];
  return [x, y, z];
}
const hexRgb = h => { const m = /^#?([0-9a-f]{6})$/i.exec(h); const n = parseInt(m[1], 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255] };
const rgbHex = c => '#' + c.map(x => clamp(Math.round(x), 0, 255).toString(16).padStart(2, '0')).join('');
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const f1 = x => (Math.round(x * 10) / 10).toString();
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// Arial widths (1/1000 em) for ASCII 32..126: labels are measured the same way in Node and in the page
const AW = '278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584'.split(',').map(Number);
export function textWidth(s, size, bold) { let w = 0; for (const ch of String(s)) { const c = ch.charCodeAt(0); w += c >= 32 && c <= 126 ? AW[c - 32] : 556 } return w / 1000 * size * (bold ? 1.07 : 1) }
export function wrap(s, size, maxW) { const out = []; let line = ''; for (const word of String(s).split(/\s+/).filter(Boolean)) { const t = line ? line + ' ' + word : word; if (line && textWidth(t, size) > maxW) { out.push(line); line = word } else line = t } if (line) out.push(line); return out }

// ---------- meshes ----------
function Mesh(q) {
  const V = [], F = [], key = new Map();
  const vid = p => { const k = Math.round(p[0] / q) + ',' + Math.round(p[1] / q) + ',' + Math.round(p[2] / q); let i = key.get(k); if (i === undefined) { i = V.length; V.push(p); key.set(k, i) } return i };
  return {
    V, F,
    f(ps, hint, extra) {
      let ids = []; for (const p of ps) { const i = vid(p); if (ids[ids.length - 1] !== i) ids.push(i) }
      if (ids.length > 1 && ids[0] === ids[ids.length - 1]) ids.pop();
      if (ids.length < 3) return;
      let n = [0, 0, 0]; for (let k = 0; k < ids.length; k++) { const a = V[ids[k]], b = V[ids[(k + 1) % ids.length]]; n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1]) }
      if (len(n) < 1e-12) return;
      if (dot(n, hint) < 0) { ids.reverse(); n = mul(n, -1) }
      F.push(Object.assign({ v: ids, n: norm(n) }, extra));
    },
  };
}
function finish(M) {
  const E = new Map();
  M.F.forEach((f, fi) => {
    let c = [0, 0, 0]; for (const i of f.v) c = add(c, M.V[i]); f.c = mul(c, 1 / f.v.length);
    for (let k = 0; k < f.v.length; k++) { const a = f.v[k], b = f.v[(k + 1) % f.v.length], key = a < b ? a + '_' + b : b + '_' + a; let e = E.get(key); if (!e) E.set(key, e = { a, b, f: [] }); e.f.push(fi) }
  });
  const cosT = Math.cos(33 * D2R);
  M.E = [...E.values()].map(e => {
    const f1 = e.f[0], f2 = e.f.length > 1 ? e.f[1] : -1, A = M.F[f1], B = f2 >= 0 ? M.F[f2] : null;
    return { a: e.a, b: e.b, f1, f2, crease: !B || dot(A.n, B.n) < cosT || !!A.cut !== !!B.cut || A.m !== B.m };
  });
  return M;
}
// a profile [[s, rOut, rIn?], ...] split so no step is longer than maxStep
function fineProfile(pr, maxStep) {
  const out = [pr[0].slice()];
  for (let i = 1; i < pr.length; i++) {
    const a = pr[i - 1], b = pr[i], n = Math.max(1, Math.ceil(Math.max(Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(b[0] - a[0], (b[2] || 0) - (a[2] || 0))) / maxStep));
    for (let k = 1; k <= n; k++) out.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n, (a[2] || 0) + ((b[2] || 0) - (a[2] || 0)) * k / n]);
  }
  return out;
}
// hatch segments over a convex polygon given in plane coordinates (x, y): lines x + y = k * h
function hatch2(poly, h) {
  const segs = []; let lo = Infinity, hi = -Infinity; for (const [x, y] of poly) { lo = Math.min(lo, x + y); hi = Math.max(hi, x + y) }
  for (let k = Math.ceil(lo / h); k * h <= hi; k++) {
    const c = k * h, hits = [];
    for (let i = 0; i < poly.length; i++) {
      const [x1, y1] = poly[i], [x2, y2] = poly[(i + 1) % poly.length], d1 = x1 + y1 - c, d2 = x2 + y2 - c;
      if ((d1 <= 0 && d2 > 0) || (d1 > 0 && d2 <= 0)) { const t = d1 / (d1 - d2); hits.push([x1 + (x2 - x1) * t, y1 + (y2 - y1) * t]) }
    }
    if (hits.length >= 2) segs.push([hits[0], hits[1]]);
  }
  return segs;
}

// Each builder calls emit(points, outwardHint, extra) in world space (before any repeat copies)
const BUILD = {
  lathe(p, emit, o) {
    const { a, u, w } = p.frame, at = p.at, pr = fineProfile(p.profile, o.step), solid = pr.every(q => !(q[2] > 0));
    const full = !(o.cut > 0), segs = p.segments || 48;
    let th0 = 0, th1 = Math.PI * 2, n = segs;
    if (!full) { const half = p.cutWidth * o.cut / 2; th0 = p.cutAt + half; th1 = p.cutAt - half + Math.PI * 2; n = Math.max(3, Math.ceil(segs * (th1 - th0) / (Math.PI * 2))) }
    const TH = []; for (let j = 0; j <= n; j++) TH.push(full && j === n ? 0 : th0 + (th1 - th0) * j / n);
    const rad = t => add(mul(u, Math.cos(t)), mul(w, Math.sin(t))), tan = t => add(mul(u, -Math.sin(t)), mul(w, Math.cos(t)));
    const P = (s, r, t) => add(at, add(mul(a, s), mul(rad(t), r)));
    const m = p.mat;
    for (let i = 0; i + 1 < pr.length; i++) {
      const [s0, o0, i0] = pr[i], [s1, o1, i1] = pr[i + 1], ds = s1 - s0, dO = o1 - o0, dI = (i1 || 0) - (i0 || 0);
      for (let j = 0; j < n; j++) {
        const t0 = TH[j], t1 = TH[j + 1], tm = full ? (j + 0.5) / n * Math.PI * 2 : (t0 + t1) / 2, R = rad(tm);
        emit([P(s0, o0, t0), P(s1, o1, t0), P(s1, o1, t1), P(s0, o0, t1)], add(mul(a, -dO), mul(R, ds)), { m });
        if (!solid) emit([P(s0, i0, t0), P(s1, i1, t0), P(s1, i1, t1), P(s0, i0, t1)], add(mul(a, dI), mul(R, -ds)), { m });
      }
    }
    for (const [end, sg] of [[0, -1], [pr.length - 1, 1]]) {
      const [s, ro, ri] = pr[end]; if (ro - (ri || 0) < 1e-6) continue;
      for (let j = 0; j < n; j++) emit([P(s, ri || 0, TH[j]), P(s, ro, TH[j]), P(s, ro, TH[j + 1]), P(s, ri || 0, TH[j + 1])], mul(a, sg), { m });
    }
    if (!full) for (const [t, sg] of [[th0, -1], [th1, 1]]) {
      for (let i = 0; i + 1 < pr.length; i++) {
        const [s0, o0, i0] = pr[i], [s1, o1, i1] = pr[i + 1]; if (o0 - (i0 || 0) < 1e-6 && o1 - (i1 || 0) < 1e-6) continue;
        const poly = [[s0, i0 || 0], [s0, o0], [s1, o1], [s1, i1 || 0]];
        const hatch = hatch2(poly, o.hatch).map(([x, y]) => [P(x[0], x[1], t), P(y[0], y[1], t)]);
        emit(poly.map(([s, r]) => P(s, r, t)), mul(tan(t), sg), { m, cut: 1, hatch });
      }
    }
  },
  blades(p0, emit) { for (const [s, rHub, rTip] of p0.rows || [[p0.s || 0, p0.rHub, p0.rTip]]) BUILD.bladeRow(Object.assign({}, p0, { s, rHub, rTip }), emit) },
  bladeRow(p, emit) {
    const { a, u, w } = p.frame, M = 3, at = add(p.at, mul(a, p.s || 0));
    for (let k = 0; k < p.count; k++) {
      const th = (k / p.count) * Math.PI * 2 + (p.phase || 0) * D2R, R = add(mul(u, Math.cos(th)), mul(w, Math.sin(th))), T = add(mul(u, -Math.sin(th)), mul(w, Math.cos(th)));
      const st = [];
      for (let i = 0; i <= M; i++) {
        const f = i / M, r = p.rHub + (p.rTip - p.rHub) * f, beta = ((p.stagger ?? 40) + (p.twist ?? 0) * (0.5 - f)) * D2R, ch = p.chord + ((p.chordTip ?? p.chord) - p.chord) * f;
        const C = add(at, mul(R, r)), dir = add(mul(a, Math.cos(beta)), mul(T, Math.sin(beta))), nrm = add(mul(a, -Math.sin(beta)), mul(T, Math.cos(beta)));
        const cam = (p.camber ?? 0.06) * ch, tk = (p.thick ?? ch * 0.06) / 2;
        const LE = add(C, mul(dir, -ch / 2)), TE = add(C, mul(dir, ch / 2)), MI = add(C, mul(nrm, cam));
        st.push({ R, dir, nrm, pts: [[LE, add(MI, mul(nrm, tk)), TE], [LE, add(MI, mul(nrm, -tk)), TE]] });
      }
      const m = p.mat;
      for (let i = 0; i < M; i++) {
        const A = st[i], B = st[i + 1];
        for (const [side, sg] of [[0, 1], [1, -1]]) for (let c = 0; c < 2; c++)
          emit([A.pts[side][c], A.pts[side][c + 1], B.pts[side][c + 1], B.pts[side][c]], mul(A.nrm, sg), { m });
      }
      for (const [i, sg] of [[0, -1], [M, 1]]) { const S = st[i]; emit([S.pts[0][0], S.pts[0][1], S.pts[0][2], S.pts[1][1]], mul(S.R, sg), { m }) }
    }
  },
  vanes(p, emit) {
    const { a, u, w } = p.frame, M = 8, base = add(p.at, mul(a, p.s || 0)), h = p.height, tk = (p.thick || 1) / 2, m = p.mat;
    for (let k = 0; k < p.count; k++) {
      const th0 = (k / p.count) * Math.PI * 2, C = [];
      for (let i = 0; i <= M; i++) { const r = p.rIn + (p.rOut - p.rIn) * i / M, th = th0 + (p.sweep || 0) * D2R * i / M; C.push(add(base, add(mul(u, Math.cos(th) * r), mul(w, Math.sin(th) * r)))) }
      const side = C.map((c, i) => { const t = norm(sub(C[Math.min(M, i + 1)], C[Math.max(0, i - 1)])); return norm(cross(a, t)) });
      const pt = (i, sg, up) => add(add(C[i], mul(side[i], sg * tk)), mul(a, up ? h : 0));
      for (let i = 0; i < M; i++) {
        for (const sg of [1, -1]) emit([pt(i, sg, 0), pt(i + 1, sg, 0), pt(i + 1, sg, 1), pt(i, sg, 1)], mul(side[i], sg), { m });
        emit([pt(i, 1, 1), pt(i + 1, 1, 1), pt(i + 1, -1, 1), pt(i, -1, 1)], a, { m });
        emit([pt(i, 1, 0), pt(i + 1, 1, 0), pt(i + 1, -1, 0), pt(i, -1, 0)], mul(a, -1), { m });
      }
      for (const [i, j] of [[0, 1], [M, M - 1]]) emit([pt(i, 1, 0), pt(i, -1, 0), pt(i, -1, 1), pt(i, 1, 1)], sub(C[i], C[j]), { m });
    }
  },
  box(p, emit, o) {
    const [W, D, Hh] = p.size, n = v => Math.max(1, Math.ceil(v / o.step)), N = [n(W), n(D), n(Hh)], half = [W / 2, D / 2, Hh / 2];
    for (let ax = 0; ax < 3; ax++) for (const sg of [-1, 1]) {
      const b = (ax + 1) % 3, c = (ax + 2) % 3;
      for (let i = 0; i < N[b]; i++) for (let j = 0; j < N[c]; j++) {
        const pt = (ii, jj) => { const q = [0, 0, 0]; q[ax] = sg * half[ax]; q[b] = -half[b] + p.size[b] * ii / N[b]; q[c] = -half[c] + p.size[c] * jj / N[c]; return q };
        const h = [0, 0, 0]; h[ax] = sg;
        emit([pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)], h, { m: p.mat });
      }
    }
  },
  slab(p, emit, o) { // a rounded rectangle lying in local x-y, height along local z, centred; wall makes it a frame
    const [W, D, Hh] = p.size, r = Math.min(p.round ?? Math.min(W, D) * 0.12, W / 2 - 1e-3, D / 2 - 1e-3), wall = p.wall || 0;
    const ring = (w, d, rr, ref) => {
      const pts = [], cs = [[w / 2 - rr, d / 2 - rr, 0], [-w / 2 + rr, d / 2 - rr, 90], [-w / 2 + rr, -d / 2 + rr, 180], [w / 2 - rr, -d / 2 + rr, 270]];
      for (let k = 0; k < 4; k++) {
        const [cx, cy, st] = cs[k], [nx, ny] = cs[(k + 1) % 4];
        for (let s = 0; s <= 6; s++) { const an = (st + 90 * s / 6) * D2R; pts.push([cx + rr * Math.cos(an), cy + rr * Math.sin(an)]) }
        const e = pts[pts.length - 1], an2 = (st + 90) * D2R, nxt = [nx + rr * Math.cos(an2), ny + rr * Math.sin(an2)], L = Math.hypot(nxt[0] - e[0], nxt[1] - e[1]);
        const cnt = ref ? ref[k] : Math.max(1, Math.ceil(L / o.step)); (ring.counts = ring.counts || [])[k] = cnt;
        for (let s = 1; s < cnt; s++) pts.push([e[0] + (nxt[0] - e[0]) * s / cnt, e[1] + (nxt[1] - e[1]) * s / cnt]);
      }
      return pts;
    };
    ring.counts = []; const O = ring(W, D, r), counts = ring.counts.slice(); ring.counts = [];
    const z0 = -Hh / 2, z1 = Hh / 2, m = p.mat;
    const nzs = Math.max(1, Math.ceil(Hh / o.step)), Z = k => z0 + Hh * k / nzs;
    const walls = (R, sg) => { for (let i = 0; i < R.length; i++) { const A = R[i], B = R[(i + 1) % R.length], nrm = [(B[1] - A[1]) * sg, -(B[0] - A[0]) * sg, 0]; for (let k = 0; k < nzs; k++) emit([[A[0], A[1], Z(k)], [B[0], B[1], Z(k)], [B[0], B[1], Z(k + 1)], [A[0], A[1], Z(k + 1)]], nrm, { m }) } };
    walls(O, 1);
    if (wall > 0) {
      const I = ring(W - 2 * wall, D - 2 * wall, Math.max(0.01, r - wall), counts); walls(I, -1);
      for (const [z, sg] of [[z1, 1], [z0, -1]]) for (let i = 0; i < O.length; i++) { const j = (i + 1) % O.length; emit([[O[i][0], O[i][1], z], [O[j][0], O[j][1], z], [I[j][0], I[j][1], z], [I[i][0], I[i][1], z]], [0, 0, sg], { m }) }
    } else {
      const rings = Math.max(2, Math.ceil(Math.min(W, D) / 2 / o.step));
      for (const [z, sg] of [[z1, 1], [z0, -1]]) for (let k = 0; k < rings; k++) {
        const fa = 1 - k / rings, fb = 1 - (k + 1) / rings;
        for (let i = 0; i < O.length; i++) { const j = (i + 1) % O.length; emit([[O[i][0] * fa, O[i][1] * fa, z], [O[j][0] * fa, O[j][1] * fa, z], [O[j][0] * fb, O[j][1] * fb, z], [O[i][0] * fb, O[i][1] * fb, z]], [0, 0, sg], { m }) }
      }
    }
  },
  sphere(p, emit) {
    const [rx, ry, rz] = p.radii, la = p.rings || 14, lo = p.segments || 28, m = p.mat;
    const P = (i, j) => { const ph = -Math.PI / 2 + Math.PI * i / la, th = Math.PI * 2 * j / lo; return [rx * Math.cos(ph) * Math.cos(th), ry * Math.cos(ph) * Math.sin(th), rz * Math.sin(ph)] };
    for (let i = 0; i < la; i++) for (let j = 0; j < lo; j++) { const q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]; emit(q, q.reduce((s, x) => add(s, x), [0, 0, 0]), { m }) }
  },
  tube(p, emit, o) {
    const pts = smoothPath(p.path, 6), r = p.radius, sides = p.sides || 14, m = p.mat, rings = [];
    let prevN = null;
    for (let i = 0; i < pts.length; i++) {
      const t = norm(sub(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)]));
      let n = prevN ? norm(sub(prevN, mul(t, dot(prevN, t)))) : norm(cross(t, Math.abs(t[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]));
      prevN = n; const b = cross(t, n);
      rings.push(Array.from({ length: sides }, (_, k) => { const an = Math.PI * 2 * k / sides; return add(pts[i], add(mul(n, Math.cos(an) * r), mul(b, Math.sin(an) * r))) }));
    }
    for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < sides; k++) { const k2 = (k + 1) % sides, q = [rings[i][k], rings[i + 1][k], rings[i + 1][k2], rings[i][k2]]; emit(q, sub(mul(add(q[0], q[2]), 0.5), mul(add(pts[i], pts[i + 1]), 0.5)), { m }) }
    for (const [i, j] of [[0, 1], [rings.length - 1, rings.length - 2]]) for (let k = 0; k < sides; k++) emit([pts[i], rings[i][k], rings[i][(k + 1) % sides]], sub(pts[i], pts[j]), { m });
  },
};
BUILD.coil = (p, emit, o) => {
  const { a, u, w } = p.frame, n = Math.ceil(p.turns * 24), path = [];
  for (let i = 0; i <= n; i++) { const f = i / n, th = f * p.turns * Math.PI * 2; path.push(add(p.at, add(mul(a, f * p.length), add(mul(u, Math.cos(th) * p.radius), mul(w, Math.sin(th) * p.radius))))) }
  BUILD.tube({ path, radius: p.wire, sides: 8, mat: p.mat, raw: true }, emit, o);
};
export function smoothPath(P, sub_ = 6) { // Catmull-Rom through the points (a tube's or a flow's route)
  if (P.length < 3) { const out = []; for (let i = 0; i < P.length - 1; i++) for (let k = 0; k < sub_; k++) out.push(lerp(P[i], P[i + 1], k / sub_)); out.push(P[P.length - 1]); return out }
  const out = [];
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
    for (let k = 0; k < sub_; k++) { const t = k / sub_, t2 = t * t, t3 = t2 * t; out.push([0, 1, 2].map(c => 0.5 * (2 * p1[c] + (-p0[c] + p2[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t3))) }
  }
  out.push(P[P.length - 1]); return out;
}

// ---------- the spec, read and checked: returns a list of plain problems (empty when fine) ----------
export function specProblems(spec) {
  const bad = [], num = v => typeof v === 'number' && Number.isFinite(v), vec = (v, n = 3) => Array.isArray(v) && v.length === n && v.every(num);
  if (!spec || typeof spec !== 'object') return ['the spec is not a JSON object'];
  if (!Array.isArray(spec.parts) || !spec.parts.length) return ['the spec needs "parts": a list with at least one part'];
  const ids = new Set(), layers = new Set();
  spec.parts.forEach((p, i) => {
    const who = `part ${i + 1}${p && p.id ? ' "' + p.id + '"' : ''}`;
    if (!p || typeof p !== 'object') { bad.push(who + ' is not an object'); return }
    if (!p.id || !/^[a-z0-9][a-z0-9-]*$/i.test(p.id)) bad.push(`${who} needs an "id" of letters, digits and dashes`);
    else if (ids.has(p.id)) bad.push(`${who}: the id is used twice`); else ids.add(p.id);
    if (p.layer) layers.add(p.layer);
    if (!SHAPES.includes(p.shape)) { bad.push(`${who}: "shape" must be one of ${SHAPES.join(', ')}`); return }
    if (p.colour && !MATERIALS[p.colour] && !/^#[0-9a-f]{6}$/i.test(p.colour)) bad.push(`${who}: "colour" must be a material (${Object.keys(MATERIALS).join(', ')}) or #rrggbb`);
    if (p.axis !== undefined && !axisOf(p.axis)) bad.push(`${who}: "axis" must be x, y, z, -x, -y, -z or [x, y, z]`);
    if (p.at !== undefined && !vec(p.at)) bad.push(`${who}: "at" must be [x, y, z]`);
    for (const k of ['explode', 'from', 'lift']) if (p[k] !== undefined && !vec(p[k])) bad.push(`${who}: "${k}" must be [x, y, z]`);
    const need = (k, test, what) => { if (!test(p[k])) bad.push(`${who}: "${k}" must be ${what}`) }, pos = v => num(v) && v > 0;
    if (p.shape === 'lathe') need('profile', v => Array.isArray(v) && v.length >= 2 && v.every(q => Array.isArray(q) && q.length >= 2 && q.length <= 3 && q.every(num) && q[1] >= 0 && (q[2] === undefined || (q[2] >= 0 && q[2] <= q[1]))), 'a list of at least two [s, outer radius, inner radius?] with inner <= outer');
    if (['cylinder', 'cone', 'ring'].includes(p.shape)) { need('length', pos, 'a positive number'); need('radius', pos, 'a positive number') }
    if (p.shape === 'cone') need('radius2', v => num(v) && v >= 0, 'a number of 0 or more');
    if (p.shape === 'ring') need('inner', v => num(v) && v > 0 && v < p.radius, 'a number between 0 and radius');
    if (p.shape === 'box' || p.shape === 'slab') need('size', v => vec(v) && v.every(x => x > 0), '[width, depth, height], all positive');
    if (p.shape === 'sphere') need('radius', v => pos(v) || (vec(v) && v.every(x => x > 0)), 'a positive number or [rx, ry, rz]');
    if (p.shape === 'tube') { need('path', v => Array.isArray(v) && v.length >= 2 && v.every(q => vec(q)), 'a list of at least two [x, y, z]'); need('radius', pos, 'a positive number') }
    if (p.shape === 'coil') { for (const k of ['radius', 'length', 'turns', 'wire']) need(k, pos, 'a positive number') }
    if (p.shape === 'blades') { for (const k of ['rHub', 'rTip', 'chord']) need(k, pos, 'a positive number'); need('count', v => Number.isInteger(v) && v >= 1 && v <= 120, 'a whole number from 1 to 120'); if (p.rTip <= p.rHub) bad.push(`${who}: "rTip" must be more than "rHub"`); if (p.rows !== undefined) need('rows', v => Array.isArray(v) && v.length >= 1 && v.length <= 16 && v.every(q => Array.isArray(q) && q.length === 3 && q.every(num) && q[2] > q[1] && q[1] > 0), 'a list of up to 16 [s, rHub, rTip]') }
    if (p.shape === 'vanes') { for (const k of ['rIn', 'rOut', 'height']) need(k, pos, 'a positive number'); need('count', v => Number.isInteger(v) && v >= 1 && v <= 60, 'a whole number from 1 to 60') }
    if (p.cut !== undefined && p.cut !== false && !['lathe', 'cylinder', 'cone', 'ring'].includes(p.shape)) bad.push(`${who}: only turned parts (lathe, cylinder, cone, ring) can be cut open; give it "lift" to open it another way`);
    if (p.repeat !== undefined && !(p.repeat && Number.isInteger(p.repeat.count) && p.repeat.count >= 2 && p.repeat.count <= 72)) bad.push(`${who}: "repeat" needs "count", a whole number from 2 to 72`);
    if (p.label !== undefined && typeof p.label !== 'string') bad.push(`${who}: "label" must be text`);
  });
  const flows = new Set();
  (spec.flows || []).forEach((f, i) => {
    const who = `flow ${i + 1}${f && f.id ? ' "' + f.id + '"' : ''}`;
    if (!f || !f.id) { bad.push(who + ' needs an "id"'); return }
    flows.add(f.id);
    if (f.kind && !FLOWS[f.kind]) bad.push(`${who}: "kind" must be one of ${Object.keys(FLOWS).join(', ')}`);
    if (f.colour && !/^#[0-9a-f]{6}$/i.test(f.colour)) bad.push(`${who}: "colour" must be #rrggbb`);
    if (f.on !== undefined && !ids.has(f.on)) bad.push(`${who}: "on" names no part ("${f.on}")`);
    const pts = f.points; if (!Array.isArray(pts) || pts.length < 2 || !pts.every(q => Array.isArray(q) && q.length === (f.on ? 2 : 3) && q.every(num))) bad.push(`${who}: "points" must be at least two ${f.on ? '[s, r] (along and out from the axis of "on")' : '[x, y, z]'}`);
  });
  // the length, like --seconds: a number from 1 to 600 (0, -5, "ten" and 1e7 are refused, not drawn or hung on)
  if (spec.seconds !== undefined && !(num(spec.seconds) && spec.seconds >= 1 && spec.seconds <= 600)) bad.push(`"seconds" must be a number from 1 to 600, not ${JSON.stringify(spec.seconds)}`);
  if (spec.sequence !== undefined && !Array.isArray(spec.sequence)) bad.push('"sequence" must be a list of steps');
  (spec.sequence || []).forEach((s, i) => {
    const who = `step ${i + 1}${s && s.do ? ' (' + s.do + ')' : ''}`;
    if (!s || !ACTIONS.includes(s.do)) { bad.push(`${who}: "do" must be one of ${ACTIONS.join(', ')}`); return }
    if (!num(s.at) || s.at < 0 || s.at > 600) bad.push(`${who}: "at" must be a time in seconds from 0 to 600`);
    if (s.dur !== undefined && !(num(s.dur) && s.dur >= 0 && s.dur <= 600)) bad.push(`${who}: "dur" must be from 0 to 600 seconds`);
    for (const id of [s.part, ...(s.parts || [])].filter(x => x !== undefined)) if (!ids.has(id)) bad.push(`${who}: names no part ("${id}")`);
    if (s.layer !== undefined && !layers.has(s.layer)) bad.push(`${who}: no part is on layer "${s.layer}"`);
    if ((s.do === 'flow' || s.do === 'unflow') && s.flow !== 'all' && !flows.has(s.flow)) bad.push(`${who}: "flow" names no flow ("${s.flow}")`);
    if ((s.do === 'label' || s.do === 'highlight') && s.part === undefined && !s.parts) bad.push(`${who} needs "part"`);
    if (s.do === 'labels' && !Array.isArray(s.parts)) bad.push(`${who} needs "parts": a list`);
    if (s.do === 'caption' && typeof s.text !== 'string') bad.push(`${who} needs "text"`);
    if (s.do === 'camera' && s.target !== undefined && !ids.has(s.target) && !vec(s.target)) bad.push(`${who}: "target" must be a part id or [x, y, z]`);
  });
  return bad;
}

// ---------- the engine ----------
export function cutawayEngine(spec, opt = {}) {
  const W = opt.width || 1920, H = opt.height || 1080, seed = opt.seed ?? 1;
  const TH = THEMES[opt.theme || spec.theme || 'manual'] || THEMES.manual;
  const showLabels = opt.labels !== false, showFlows = opt.flows !== false, exScale = opt.explode ?? 1;
  const paper = hexRgb(TH.paper), shadowTint = hexRgb(TH.shadow);
  const cam0 = { az: spec.camera?.azimuth ?? 50, el: spec.camera?.elevation ?? 26 };
  const byId = new Map(), hasLabels = spec.parts.some(p => p.label) || (spec.sequence || []).some(s => s.do === 'label' || s.do === 'labels');

  // parts: shapes mapped onto builders
  const parts = spec.parts.map((p, i) => {
    const q = Object.assign({}, p, { i, name: p.name || p.label || p.id });
    const mat = MATERIALS[p.colour || 'steel'], hex = mat ? mat[0] : p.colour; q.rgb = hexRgb(hex); q.metal = mat ? mat[1] : 0;
    if (TH.mono) { const g = q.rgb[0] * 0.3 + q.rgb[1] * 0.55 + q.rgb[2] * 0.15; q.rgb = mixc([g, g, g], q.rgb, 0.12) }
    q.at = p.at || [0, 0, 0]; q.axisV = axisOf(p.axis || (['box', 'slab', 'sphere'].includes(p.shape) ? 'z' : 'x')); q.frame = frameOf(q.axisV);
    if (p.shape === 'cylinder') q.profile = [[0, p.radius, p.inner || 0], [p.length, p.radius, p.inner || 0]];
    if (p.shape === 'ring') q.profile = [[0, p.radius, p.inner], [p.length, p.radius, p.inner]];
    if (p.shape === 'cone') q.profile = [[0, p.radius, 0], [p.length, p.radius2, 0]];
    q.builder = ['cylinder', 'cone', 'ring'].includes(p.shape) ? 'lathe' : p.shape;
    if (p.shape === 'sphere') q.radii = Array.isArray(p.radius) ? p.radius : [p.radius, p.radius, p.radius];
    q.cutWidth = (p.cut && p.cut.width || 110) * D2R; q.canCut = !!p.cut && q.builder === 'lathe';
    q.mat = i; byId.set(p.id, q); return q;
  });

  // camera basis for a given azimuth/elevation (orthographic, z up), as kit/iso-kit.mjs does
  const basis = (az, el) => { const A = az * D2R, E = el * D2R, sA = Math.sin(A), cA = Math.cos(A), sE = Math.sin(E), cE = Math.cos(E); return { R: [sA, -cA, 0], Dn: [cA * sE, sA * sE, -cE], V: [cA * cE, sA * cE, sE] } };
  const B0 = basis(cam0.az, cam0.el);
  for (const q of parts) if (q.canCut) { // the cut faces the viewer, tipped up a little, as a cutaway illustrator opens a casing
    const { a, u, w } = q.frame, vp = sub(B0.V, mul(a, dot(B0.V, a))), up = sub([0, 0, 1], mul(a, a[2])), d = norm(add(vp, mul(up, 0.55)));
    q.cutAt = Math.atan2(dot(d, w), dot(d, u)) + ((q.cut && q.cut.turn) || 0) * D2R;
  }

  // meshes: a cache per part and open amount (cut parts change shape as they open)
  let step = 1, hatchW = 1, R = 1, C = [0, 0, 0];
  const cache = new Map();
  const meshOf = (q, cut) => {
    const key = q.i + ':' + cut; let M = cache.get(key); if (M) return M;
    M = Mesh(Math.max(1e-6, R * 1e-6));
    const local = ['box', 'slab', 'sphere'].includes(q.builder), rot = q.rotate;
    const place = pt => { let v = pt; if (local) { if (rot) v = rotXYZ(v, rot); v = add(v, q.at) } return v };
    const turnH = h => local && rot ? rotXYZ(h, rot) : h;
    const copies = q.repeat ? q.repeat.count : 1, rAx = q.repeat ? axisOf(q.repeat.axis || q.axis || 'z') : null, rAt = q.repeat && q.repeat.at || q.at;
    for (let k = 0; k < copies; k++) {
      const ang = Math.PI * 2 * k / copies;
      const emit = (ps, hint, extra) => {
        let P = ps.map(place), h = turnH(hint), ex = extra;
        if (k) { P = P.map(v => rotAbout(v, rAt, rAx, ang)); h = rotAbout(h, [0, 0, 0], rAx, ang); if (extra.hatch) ex = Object.assign({}, extra, { hatch: extra.hatch.map(s => s.map(v => rotAbout(v, rAt, rAx, ang))) }) }
        M.f(P, h, ex);
      };
      BUILD[q.builder](q, emit, { step, hatch: hatchW, cut });
    }
    finish(M);
    let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (const v of M.V) for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], v[c]); hi[c] = Math.max(hi[c], v[c]) }
    M.lo = lo; M.hi = hi; M.mid = mul(add(lo, hi), 0.5);
    cache.set(key, M); return M;
  };
  // two passes: a coarse one for the scene's size, then the real one at a step of 1/42 of it
  step = 1e9; hatchW = 1e9;
  { let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]; for (const q of parts) { const M = meshOf(q, 0); for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], M.lo[c]); hi[c] = Math.max(hi[c], M.hi[c]) } } C = mul(add(lo, hi), 0.5); R = Math.max(1e-3, len(sub(hi, lo)) / 2) }
  cache.clear(); step = R / 21;

  // ---------- the sequence, as tracks ----------
  const track = v0 => { const T = []; let ready = false; const prep = () => { T.sort((a, b) => a.at - b.at || a.n - b.n); T.forEach((s, i) => { s.from = valAt(s.at, i) }); ready = true };
    const valAt = (t, upto) => { let v = v0; for (let i = 0; i < upto; i++) { const s = T[i]; if (t < s.at) break; v = lerp(s.from, s.v, s.ease(clamp((t - s.at) / s.dur, 0, 1))) } return v };
    return { to(at, dur, v, ease = inout) { T.push({ at, dur: Math.max(dur, 1e-3), v, ease, n: T.length }); ready = false }, at(t) { if (!ready) prep(); return valAt(t, T.length) }, get v0() { return v0 }, set v0(x) { v0 = x }, list: T };
  };
  const seq = (spec.sequence || []).slice().sort((a, b) => a.at - b.at);
  for (const q of parts) { q.asm = track(1); q.ex = track(0); q.op = track(0); q.lf = track(0); q.hl = track(0); q.sp = track(0); q.vis = track(1) }
  const pick = s => s.parts ? s.parts.map(id => byId.get(id)) : s.part ? [byId.get(s.part)] : s.layer ? parts.filter(q => q.layer === s.layer) : parts;
  const labels = [], flowCues = new Map(), captions = [];
  const camT = { az: track(cam0.az), el: track(cam0.el), zoom: track(1), tgt: track(null), centre: track(0) };
  let end = 0;
  for (const s of seq) {
    const d = s.dur ?? ({ assemble: 3, explode: 1.8, collapse: 1.6, open: 1.6, close: 1.4, highlight: 2.4, flow: 1.6, camera: 2, spin: 1.2, stop: 1.2, hide: 0.6, show: 0.6 })[s.do] ?? 0;
    end = Math.max(end, s.at + d);
    if (s.do === 'assemble') { // the real assembly order; big parts settle more slowly than small ones
      const list = pick(s), n = list.length, sizes = list.map(q => { const M = meshOf(q, 0); return len(sub(M.hi, M.lo)) }), big = Math.max(...sizes);
      list.forEach((q, k) => { const L = clamp(d * (0.18 + 0.22 * Math.sqrt(sizes[k] / big)), 0.35, 1.6), st = s.at + (d - L) * (n > 1 ? Math.pow(k / (n - 1), 0.85) : 0); q.asm.v0 = 0; q.asm.to(st, L, 1, outc) });
    }
    if (s.do === 'explode' || s.do === 'collapse') for (const q of pick(s)) q.ex.to(s.at, d, s.do === 'collapse' ? 0 : (s.amount ?? 1));
    if (s.do === 'open' || s.do === 'close') for (const q of pick(s)) (q.canCut ? q.op : q.lf).to(s.at, d, s.do === 'open' ? 1 : 0);
    if (s.do === 'hide' || s.do === 'show') for (const q of pick(s)) q.vis.to(s.at, d, s.do === 'show' ? 1 : 0);
    if (s.do === 'highlight') for (const q of pick(s)) { q.hl.to(s.at, 0.5, 1); q.hl.to(s.at + d, 0.7, 0) }
    if (s.do === 'spin' || s.do === 'stop') for (const q of pick(s)) q.sp.to(s.at, d, s.do === 'stop' ? 0 : (s.speed ?? 0.4));
    if (s.do === 'label' || s.do === 'labels') (s.parts || [s.part]).forEach((id, k) => { const q = byId.get(id); labels.push({ q, text: s.text && !s.parts ? s.text : q.label || q.name, note: s.note && !s.parts ? s.note : q.note || '', at: s.at + k * (s.gap ?? 0.7), end: Infinity, side: s.side || q.side }) });
    if (s.do === 'unlabel') for (const L of labels) if ((s.part === undefined && !s.parts) || L.q.id === s.part || (s.parts || []).includes(L.q.id)) if (L.at <= s.at && L.end === Infinity) L.end = s.at;
    if (s.do === 'flow') flowCues.set(s.flow, { at: s.at, draw: d, end: Infinity });
    if (s.do === 'unflow') for (const [id, c] of flowCues) if ((s.flow === 'all' || id === s.flow) && c.at <= s.at) c.end = Math.min(c.end, s.at);
    if (s.do === 'caption') { for (const c of captions) if (c.end === Infinity) c.end = s.at; captions.push({ text: s.text, at: s.at, end: s.for ? s.at + s.for : Infinity }) }
    if (s.do === 'camera') {
      if (s.azimuth !== undefined) camT.az.to(s.at, d, s.azimuth); if (s.elevation !== undefined) camT.el.to(s.at, d, s.elevation);
      if (s.zoom !== undefined) camT.zoom.to(s.at, d, s.zoom);
      if (s.target !== undefined) { const tg = typeof s.target === 'string' ? meshOf(byId.get(s.target), 0).mid : s.target; camT.tgt.to(s.at, 1e-3, tg); camT.centre.to(s.at, d, 1) }
      if (s.reset) { camT.centre.to(s.at, d, 0); camT.zoom.to(s.at, d, 1); camT.az.to(s.at, d, cam0.az); camT.el.to(s.at, d, cam0.el) }
    }
  }
  for (const L of labels) end = Math.max(end, L.at + 1);
  const seconds = opt.seconds ?? spec.seconds ?? Math.ceil(end + 2.5);
  // where a part sits: rest + explode + lift + the assembly fly-in
  const fromRaw = q => q.from || (q.explode ? mul(q.explode, 1.25) : mul(norm(sub(meshOf(q, 0).mid, C)), R * 0.4));
  const fromOf = q => mul(fromRaw(q), q.fromS ?? 1);
  const liftOf = q => q.lift || [0, 0, R * 0.7];
  const restOff = (q, t) => { const e = q.ex.at(t), l = q.lf.at(t); let o = [0, 0, 0]; if (q.explode) o = add(o, mul(q.explode, e * exScale)); if (l) o = add(o, mul(liftOf(q), l)); return o };
  const offsetAt = (q, t) => { const a = q.asm.at(t), o = restOff(q, t); return a < 1 ? add(o, mul(fromOf(q), exScale * (1 - a))) : o };
  const alphaAt = (q, t) => clamp(q.asm.at(t) * 3, 0, 1) * q.vis.at(t) * (1 - clamp(q.lf.at(t) * 1.3 - 0.3, 0, 1));
  // spin: each run of turning ends on a pose the part already had (a whole number of blade pitches), so a label dot
  // set on a blade at rest sits on a blade again once the part stops
  const SPIN_DT = 1 / 96, spinTab = new Map();
  const periodOf = q => q.builder === 'lathe' || q.builder === 'sphere' || q.builder === 'coil' || q.builder === 'tube' ? 0 : 2 * Math.PI / Math.max(1, q.repeat ? q.repeat.count : (q.count || 1));
  const spinAt = (q, t) => {
    if (!q.sp.list.length) return 0;
    let tab = spinTab.get(q);
    if (!tab) {
      const n = Math.ceil(seconds / SPIN_DT) + 2, raw = new Float64Array(n + 1), sp = new Float64Array(n + 1);
      for (let i = 0; i <= n; i++) sp[i] = q.sp.at(i * SPIN_DT);
      for (let i = 1; i <= n; i++) raw[i] = raw[i - 1] + sp[i - 1] * SPIN_DT * Math.PI * 2;
      const P = periodOf(q); tab = Float64Array.from(raw);
      if (P > 0) {
        let i = 0, base = 0;
        while (i <= n) {
          if (sp[i] <= 1e-6) { tab[i] = base; i++; continue }
          let j = i; while (j <= n && sp[j] > 1e-6) j++;
          const d = raw[Math.min(j, n)] - raw[i], s = j <= n && d > 0 ? Math.max(1, Math.round(d / P)) * P / d : 1;
          for (let k = i; k < Math.min(j, n + 1); k++) tab[k] = base + (raw[k] - raw[i]) * s;
          base += d * s; i = j;
        }
      }
      spinTab.set(q, tab);
    }
    const x = clamp(t / SPIN_DT, 0, tab.length - 1), i = Math.floor(x), j = Math.min(i + 1, tab.length - 1); return tab[i] + (tab[j] - tab[i]) * (x - i);
  };
  const openAt = (q, t) => q.canCut ? Math.round(q.op.at(t) * 48) / 48 : 0;

  // ---------- layout: landscape keeps a label column each side; portrait (9:16) puts the labels in a band below ----------
  const portrait = H > W * 1.15, pad = portrait ? W * 0.05 : H * 0.045, gutter = W * 0.06;
  const TS = Math.round(portrait ? Math.min(H * 0.034, W * 0.052) : H * 0.034), SS = Math.round(portrait ? Math.min(H * 0.018, W * 0.03) : H * 0.018);
  const titleLines = spec.title ? (portrait ? wrap(spec.title, TS * 1.07, W - 2 * pad) : [spec.title]) : [];
  const subLines = spec.subtitle ? (portrait ? wrap(spec.subtitle, SS, W - 2 * pad) : [spec.subtitle]) : [];
  const headBottom = pad + titleLines.length * TS * 1.12 + subLines.length * SS * 1.35;
  const FS = portrait ? { name: Math.round(W * 0.03), note: Math.round(W * 0.022) } : { name: Math.round(H * 0.021), note: Math.round(H * 0.0155) };
  const CS = Math.round(portrait ? Math.min(H * 0.022, W * 0.034) : H * 0.022);
  const labelsOn = hasLabels && showLabels;
  const colW = portrait ? pad : labelsOn ? Math.max(W * 0.19, 230) : W * 0.06;
  const area = portrait ? { x0: pad, x1: W - pad, y0: Math.max(H * 0.12, headBottom + H * 0.025), y1: labelsOn ? H * 0.6 : H * 0.84 }
    : { x0: colW + W * 0.015, x1: W - colW - W * 0.015, y0: Math.max(H * 0.15, headBottom + H * 0.03), y1: H - H * 0.12 };
  const band = { y0: area.y1 + H * 0.035, y1: H * 0.865 }, labW = portrait ? (W - 2 * pad - 2 * gutter - W * 0.04) / 2 : colW - W * 0.03;

  // ---------- framing: the camera follows what is on show (opened, exploded, lifted, hidden), so the machine fills
  // about 88% of the drawing area's tighter side; it zooms out with an explode, a little ahead of it ----------
  const FILL = 0.88, FDT = 0.1, nF = Math.ceil(seconds / FDT) + 1, aw = area.x1 - area.x0, ah = area.y1 - area.y0;
  const extCache = new Map();
  const extents = (az, el) => {
    const key = az.toFixed(2) + ',' + el.toFixed(2); let x = extCache.get(key); if (x) return x;
    const B = basis(az, el), e = parts.map(q => { let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity; for (const v of meshOf(q, 0).V) { const p = sub(v, C), px = dot(p, B.R), py = dot(p, B.Dn); if (px < a) a = px; if (px > b) b = px; if (py < c) c = py; if (py > d) d = py } return [a, b, c, d] });
    extCache.set(key, x = { B, e }); return x;
  };
  const need = new Float64Array(nF), fcx = new Float64Array(nF), fcy = new Float64Array(nF), fh = new Float64Array(nF);
  for (let i = 0; i < nF; i++) {
    const t = i * FDT, { B, e } = extents(camT.az.at(t), camT.el.at(t)); let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    const see = (x, y) => { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y };
    for (const q of parts) { if (q.vis.at(t) < 0.02 || q.lf.at(t) > 0.95) continue; const o = restOff(q, t), ox = dot(o, B.R), oy = dot(o, B.Dn), r = e[q.i]; see(r[0] + ox, r[2] + oy); see(r[1] + ox, r[3] + oy) }
    for (const f of spec.flows || []) if (!f.on) for (const p of f.points) { const v = sub(p, C); see(dot(v, B.R), dot(v, B.Dn)) }
    if (x0 === Infinity) { x0 = y0 = -R; x1 = y1 = R }
    need[i] = Math.min(aw * FILL / Math.max(x1 - x0, 1e-9), ah * FILL / Math.max(y1 - y0, 1e-9)); fcx[i] = (x0 + x1) / 2; fcy[i] = (y0 + y1) / 2; fh[i] = y1 - y0;
  }
  // the zoom at t is the tightest need from 0.6 s before to 0.7 s after, then eased twice over 0.3 s each side: it is
  // never closer than what is on show needs
  const minWin = (a, b0, b1) => Float64Array.from(a, (_, i) => { let m = Infinity; for (let j = Math.max(0, i - b0); j <= Math.min(nF - 1, i + b1); j++) m = Math.min(m, a[j]); return m });
  const boxWin = (a, h) => Float64Array.from(a, (_, i) => { let s = 0, n = 0; for (let j = Math.max(0, i - h); j <= Math.min(nF - 1, i + h); j++) { s += a[j]; n++ } return s / n });
  const h3 = Math.round(0.3 / FDT), kS = boxWin(boxWin(minWin(need, Math.round(0.6 / FDT), Math.round(0.7 / FDT)), h3), h3), cxS = boxWin(boxWin(fcx, h3), h3), cyS = boxWin(boxWin(fcy, h3), h3), fhS = boxWin(boxWin(fh, h3), h3);
  const frameAt = t => { const x = clamp(t / FDT, 0, nF - 1), i = Math.floor(x), j = Math.min(i + 1, nF - 1), f = x - i; return [kS[i] + (kS[j] - kS[i]) * f, cxS[i] + (cxS[j] - cxS[i]) * f, cyS[i] + (cyS[j] - cyS[i]) * f, fhS[i] + (fhS[j] - fhS[i]) * f] };
  const kMed = Float64Array.from(kS).sort()[nF >> 1];

  // a flow on a cut part runs just in front of the cut face the viewer sees, as a section drawing shows it
  const flowAngle = q => {
    if (!q.canCut) return q.cutAt ?? 0;
    const tan = t => add(mul(q.frame.u, -Math.sin(t)), mul(q.frame.w, Math.cos(t))), h = q.cutWidth / 2;
    const A = dot(mul(tan(q.cutAt + h), -1), B0.V), B = dot(tan(q.cutAt - h), B0.V);
    return A >= B ? q.cutAt + h - 12 * D2R : q.cutAt - h + 12 * D2R;
  };
  // flows in world space
  const flows = (spec.flows || []).map(f => {
    let pts = f.points;
    if (f.on) { const q = byId.get(f.on), { a, u, w } = q.frame, th = flowAngle(q) + (f.turn || 0) * D2R, rd = add(mul(u, Math.cos(th)), mul(w, Math.sin(th))); pts = pts.map(([s, r]) => add(q.at, add(mul(a, s), mul(rd, r)))) }
    const P = smoothPath(pts, 8), L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + len(sub(P[i], P[i - 1])));
    return { id: f.id, label: f.label || f.id, rgb: hexRgb(f.colour || FLOWS[f.kind || 'air']), P, L, total: L[L.length - 1], speed: f.speed ?? 0.35, ride: f.on ? byId.get(f.on) : null };
  });

  const camAt = t => {
    const az = camT.az.at(t), el = camT.el.at(t), z = camT.zoom.at(t), c = camT.centre.at(t), tg = camT.tgt.list.length ? camT.tgt.at(t) : null, B = basis(az, el);
    const [k0, fx, fy, fhh] = frameAt(t), k = k0 * z, aimS = [(area.x0 + area.x1) / 2, portrait && labelsOn ? Math.max((area.y0 + area.y1) / 2, area.y1 - fhh * k / 2 - ah * 0.03) : (area.y0 + area.y1) / 2]; // portrait: a wide machine sits low, near its labels
    const base = [aimS[0] - fx * k, aimS[1] - fy * k], T = tg ? lerp(C, tg, c) : C, O = lerp(base, aimS, tg ? c : 0);
    // the framing puts the middle of what is on show at the area's centre; a target slides itself there instead
    return { B, k, T, O, L: norm(add(add(mul(B.V, 0.55), mul(B.R, -0.5)), [0, 0, 0.7])) };
  };
  const proj = (cam, p) => { const q = sub(p, cam.T); return [cam.O[0] + dot(q, cam.B.R) * cam.k, cam.O[1] + dot(q, cam.B.Dn) * cam.k, dot(q, cam.B.V)] };
  // a part flying in on assembly starts inside the frame: its path is shortened to fit at the framing of that moment
  for (const q of parts) if (q.asm.list.length) {
    const ts = q.asm.list[0].at, cam = camAt(ts), off = restOff(q, ts), f0 = fromRaw(q), dx = dot(f0, cam.B.R) * cam.k * exScale, dy = dot(f0, cam.B.Dn) * cam.k * exScale;
    let a = Infinity, b = Infinity, cc = -Infinity, d = -Infinity; for (const v of meshOf(q, 0).V) { const p = proj(cam, add(v, off)); a = Math.min(a, p[0]); b = Math.min(b, p[1]); cc = Math.max(cc, p[0]); d = Math.max(d, p[1]) }
    let s = 1; const lim = [W * 0.012, headBottom, W * 0.988, H * 0.985];
    if (dx > 0) s = Math.min(s, (lim[2] - cc) / dx); if (dx < 0) s = Math.min(s, (lim[0] - a) / dx); if (dy > 0) s = Math.min(s, (lim[3] - d) / dy); if (dy < 0) s = Math.min(s, (lim[1] - b) / dy);
    q.fromS = clamp(s, 0, 1);
  }
  hatchW = 5.5 / kMed; cache.clear();
  // ---------- one frame: the sorted items ----------
  const shadeCache = new Map();
  const shade = (q, f, n, cam, dim, alpha) => {
    let c;
    if (f.cut) c = mixc(q.rgb, [255, 255, 255], TH.cut);
    else {
      const df = Math.max(0, dot(n, cam.L)), lv = Math.round((0.46 + 0.72 * df) * 64) / 64;
      const hv = q.metal ? Math.round(Math.pow(Math.max(0, dot(n, norm(add(cam.L, cam.B.V)))), 28) * 10) / 10 * 0.5 : 0;
      c = mixc(mixc(q.rgb.map(x => x * lv), shadowTint, (1 - df) * 0.16), [255, 255, 255], hv);
    }
    if (dim > 0) c = mixc(c, paper, dim);
    if (alpha < 1) c = mixc(paper, c, alpha);
    const key = c.map(Math.round).join(','); let h = shadeCache.get(key); if (!h) shadeCache.set(key, h = rgbHex(c)); return h;
  };
  // Faces are painted far to near by their middles, which goes wrong for thin layers stacked a hair apart (a cover glass
  // over a display: the display's middles poke through the glass as stripes). Two parts whose boxes lie on either side of a
  // plane, with their drawings overlapping, are painted whole instead: every face of the far one before any face of the
  // near one. Parts that interlock (a frame round a battery) keep the face order. A part may sink into the other by up to
  // 60% of the thinner one's depth (stacked layers touch).
  function stackOrder(items, meshes, cam) {
    const box = new Map();
    for (const mm of meshes) {
      if (!mm || mm.ang) continue;
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const p of mm.S) { if (p[0] < x0) x0 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[0] > x1) x1 = p[0]; if (p[1] > y1) y1 = p[1] }
      box.set(mm.q.i, { lo: add(mm.M.lo, mm.off), hi: add(mm.M.hi, mm.off), s: [x0, y0, x1, y1] });
    }
    const before = new Map(); let any = false; // part -> the parts that must be painted whole before it
    const ids = [...box.keys()];
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
      const A = box.get(ids[i]), B = box.get(ids[j]);
      if (A.s[0] >= B.s[2] || B.s[0] >= A.s[2] || A.s[1] >= B.s[3] || B.s[1] >= A.s[3]) continue;
      for (let k = 0; k < 3; k++) {
        if (Math.abs(cam.B.V[k]) < 0.05) continue;
        const tol = 0.6 * Math.min(A.hi[k] - A.lo[k], B.hi[k] - B.lo[k]), aUp = A.lo[k] >= B.hi[k] - tol, bUp = B.lo[k] >= A.hi[k] - tol;
        if (aUp === bUp) continue;
        // only layers stacked on each other: touching or a hair apart along k (an exploded view sorts well by depth alone),
        // and each lying over at least half of the other's smaller span on both other axes (not parts side by side)
        const lo = aUp ? B : A, up = aUp ? A : B, thin = Math.min(A.hi[k] - A.lo[k], B.hi[k] - B.lo[k]);
        if (up.lo[k] - lo.hi[k] > 0.5 * thin) continue;
        if ([0, 1, 2].some(m => m !== k && Math.min(A.hi[m], B.hi[m]) - Math.max(A.lo[m], B.lo[m]) < 0.5 * Math.min(A.hi[m] - A.lo[m], B.hi[m] - B.lo[m]))) continue;
        const near = (aUp === cam.B.V[k] > 0) ? ids[i] : ids[j], far = near === ids[i] ? ids[j] : ids[i];
        (before.get(near) || before.set(near, []).get(near)).push(far); any = true; break;
      }
    }
    if (!any) return;
    // Faces go out far to near as before. When the first face of a part comes up while a part that must lie under it
    // still has faces to come, those faces are brought forward and painted first (and theirs before them, and so on).
    // Pulling the under part earlier keeps every other part where the depth order put it.
    const rest = new Map(); for (const it of items) if (it.k === 0) (rest.get(it.q.i) || rest.set(it.q.i, Object.assign([], { at: 0 })).get(it.q.i)).push(it);
    const out = [], placed = new Set(), busy = new Set();
    const flush = id => {
      if (busy.has(id)) return; busy.add(id); // a loop of parts each over the next: the depth order settles it
      for (const p of before.get(id) || []) flush(p);
      const r = rest.get(id); if (r) { for (; r.at < r.length; r.at++) { const it = r[r.at]; if (!placed.has(it)) { placed.add(it); out.push(it) } } }
      busy.delete(id);
    };
    for (const it of items) {
      if (placed.has(it)) continue;
      if (it.k === 0) for (const p of before.get(it.q.i) || []) flush(p);
      placed.add(it); out.push(it);
    }
    for (let i = 0; i < out.length; i++) items[i] = out[i];
  }
  function build(t, { flowsOn = showFlows } = {}) {
    const cam = camAt(t), items = [], meshes = [];
    let H_ = 0; for (const q of parts) H_ = Math.max(H_, q.hl.at(t));
    for (const q of parts) {
      const alpha = alphaAt(q, t); if (alpha < 0.01) { meshes.push(null); continue }
      const M = meshOf(q, openAt(q, t)), off = offsetAt(q, t), ang = spinAt(q, t), axis = q.spinAxis ? axisOf(q.spinAxis) : q.axisV, pivot = q.spinAt || q.at;
      const S = M.V.map(v => proj(cam, add(ang ? rotAbout(v, pivot, axis, ang) : v, off)));
      const dim = H_ * (1 - q.hl.at(t)) * 0.5, front = new Int8Array(M.F.length), order = new Int32Array(M.F.length).fill(-1);
      M.F.forEach((f, fi) => {
        const n = ang ? rotAbout(f.n, [0, 0, 0], axis, ang) : f.n;
        if (dot(n, cam.B.V) <= 1e-6) return; front[fi] = 1;
        let z = 0; for (const i of f.v) z += S[i][2];
        items.push({ k: 0, q, M, fi, z: z / f.v.length, fill: shade(q, f, n, cam, dim, alpha), S, alpha, dim });
      });
      meshes.push({ q, M, S, front, order, off, ang, axis, pivot });
    }
    if (flowsOn) for (const f of flows) {
      const cue = flowCues.get(f.id); if (!cue || t < cue.at) continue;
      const a = clamp((t - cue.at) / 0.5, 0, 1) * (1 - clamp((t - cue.end) / 0.6, 0, 1)); if (a <= 0) continue;
      const reach = f.total * inout(clamp((t - cue.at) / cue.draw, 0, 1)), off = f.ride ? offsetAt(f.ride, t) : [0, 0, 0], bias = R * 0.04;
      const S = f.P.map(p => proj(cam, add(p, off))), col = rgbHex(mixc(paper, f.rgb, a)), lw = Math.max(2, H / 330);
      for (let i = 1; i < f.P.length && f.L[i - 1] < reach; i++) {
        const tEnd = Math.min(1, (reach - f.L[i - 1]) / (f.L[i] - f.L[i - 1] || 1)), b = lerp(S[i - 1], S[i], tEnd);
        items.push({ k: 1, z: (S[i - 1][2] + b[2]) / 2 + bias, d: `M${f1(S[i - 1][0])} ${f1(S[i - 1][1])}L${f1(b[0])} ${f1(b[1])}`, col, lw });
      }
      // chevrons ride the stream at their own speed, phased by the seed
      const gap = Math.max(R * 0.16, 70 / kMed), ph = ((seed * 0.6180339) % 1) * gap, sz = lw * 2.6;
      for (let s = ((t - cue.at) * f.speed * R + ph) % gap; s < reach - gap * 0.2; s += gap) {
        let i = 1; while (i < f.L.length - 1 && f.L[i] < s) i++;
        const u = (s - f.L[i - 1]) / (f.L[i] - f.L[i - 1] || 1), p = lerp(S[i - 1], S[i], u), dx = S[i][0] - S[i - 1][0], dy = S[i][1] - S[i - 1][1], l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l;
        const fade = clamp(s / (gap * 0.8), 0, 1) * clamp((reach - s) / (gap * 0.6), 0, 1); if (fade <= 0.05) continue;
        const ccol = rgbHex(mixc(paper, mixc(f.rgb, [0, 0, 0], 0.18), a * fade));
        items.push({ k: 1, z: p[2] + bias * 1.05, d: `M${f1(p[0] - ux * sz - uy * sz * 0.8)} ${f1(p[1] - uy * sz + ux * sz * 0.8)}L${f1(p[0])} ${f1(p[1])}L${f1(p[0] - ux * sz + uy * sz * 0.8)} ${f1(p[1] - uy * sz - ux * sz * 0.8)}`, col: ccol, lw: lw * 0.9 });
      }
    }
    items.forEach((it, n) => it.n = n);
    items.sort((a, b) => a.z - b.z || a.n - b.n);
    if (opt.stack !== false) stackOrder(items, meshes, cam); // stack: false is for the self-test only (the old order)
    items.forEach((it, n) => { it.o = n; if (it.k === 0) { const mm = meshes[it.q.i]; mm.order[it.fi] = n } });
    // outlines: silhouettes heavy, creases light, each drawn right after the nearer face that owns it
    const edges = new Map();
    for (const mm of meshes) if (mm) for (const e of mm.M.E) {
      const fa = mm.front[e.f1], fb = e.f2 >= 0 ? mm.front[e.f2] : 0; if (!fa && !fb) continue;
      if (fa && fb && !e.crease) continue;
      const owner = fa && fb ? Math.max(mm.order[e.f1], mm.order[e.f2]) : fa ? mm.order[e.f1] : mm.order[e.f2];
      const A = mm.S[e.a], Bp = mm.S[e.b]; let l = edges.get(owner); if (!l) edges.set(owner, l = { h: '', c: '' });
      l[fa && fb ? 'c' : 'h'] += `M${f1(A[0])} ${f1(A[1])}L${f1(Bp[0])} ${f1(Bp[1])}`;
    }
    return { cam, items, meshes, edges, t };
  }

  // ---------- labels: anchors on a visible spot, leaders into two columns ----------
  const anchorCache = new Map();
  // the face painted on top at a pixel: a grid of the frame's faces, made once per frame
  const topAt = (fr, x, y) => {
    if (!fr.grid) {
      const cs = Math.max(8, Math.round(H / 60)), gw = Math.ceil(W / cs) + 1, gh = Math.ceil(H / cs) + 1, cells = new Map();
      fr.items.forEach((it, n) => {
        if (it.k !== 0) return; const f = it.M.F[it.fi]; let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
        for (const i of f.v) { const p = it.S[i]; if (p[0] < a) a = p[0]; if (p[1] < b) b = p[1]; if (p[0] > c) c = p[0]; if (p[1] > d) d = p[1] }
        for (let gy = Math.max(0, Math.floor(b / cs)); gy <= Math.min(gh - 1, Math.floor(d / cs)); gy++) for (let gx = Math.max(0, Math.floor(a / cs)); gx <= Math.min(gw - 1, Math.floor(c / cs)); gx++) { const k = gy * gw + gx; let l = cells.get(k); if (!l) cells.set(k, l = []); l.push(n) }
      });
      fr.grid = { cs, gw, gh, cells };
    }
    const g = fr.grid, gx = Math.floor(x / g.cs), gy = Math.floor(y / g.cs); if (gx < 0 || gy < 0 || gx >= g.gw || gy >= g.gh) return null;
    const l = g.cells.get(gy * g.gw + gx); if (!l) return null;
    for (let m = l.length - 1; m >= 0; m--) {
      const it = fr.items[l[m]], f = it.M.F[it.fi]; let inside = false;
      for (let a = 0, b = f.v.length - 1; a < f.v.length; b = a++) { const P = it.S[f.v[a]], Q = it.S[f.v[b]]; if ((P[1] > y) !== (Q[1] > y) && x < (Q[0] - P[0]) * (y - P[1]) / (Q[1] - P[1] || 1e-9) + P[0]) inside = !inside }
      if (inside) return it;
    }
    return null;
  };
  // the ring a spinning part sweeps (its blur): what lies behind it is hidden even between the blades
  const sweepCache = new Map();
  const sweepOf = q => { let s = sweepCache.get(q); if (s) return s; const a = q.spinAxis ? axisOf(q.spinAxis) : q.axisV, pv = q.spinAt || q.at; let s0 = Infinity, s1 = -Infinity, r0 = Infinity, r1 = -Infinity; for (const v of meshOf(q, 0).V) { const d = sub(v, pv), x = dot(d, a), r = len(sub(d, mul(a, x))); s0 = Math.min(s0, x); s1 = Math.max(s1, x); r0 = Math.min(r0, r); r1 = Math.max(r1, r) } sweepCache.set(q, s = { a, pv, s0, s1, r0, r1 }); return s };
  // parts that turn together and come apart together are one body (a rotor and its vanes): one does not hide the other
  const sameBody = (a, b) => a === b || (a.sp.list.length > 0 && JSON.stringify(a.sp.list.map(s => [s.at, s.dur, s.v])) === JSON.stringify(b.sp.list.map(s => [s.at, s.dur, s.v])) && JSON.stringify(a.explode || 0) === JSON.stringify(b.explode || 0));
  const sweptHides = (fr, P, q, also = []) => {
    for (const s of parts) {
      if (sameBody(s, q) || alphaAt(s, fr.t) < 0.3 || (s.sp.at(fr.t) <= 0.01 && !also.includes(s))) continue;
      const b = sweepOf(s), pv = add(b.pv, offsetAt(s, fr.t));
      const m = R * 0.025; for (let u = R * 0.01; u < R * 2.2; u += R * 0.008) { const d = sub(add(P, mul(fr.cam.B.V, u)), pv), x = dot(d, b.a); if (x < b.s0 - m || x > b.s1 + m) continue; const r = len(sub(d, mul(b.a, x))); if (r >= b.r0 - m && r <= b.r1 + m) return s.id } // a margin round the blur: the ring is drawn with ink and twisted blades
    }
    return null;
  };
  // null when a label's dot (world P, screen p) sits on its own part as drawn; else what is there instead
  const onTop = (fr, p, q) => {
    const top = topAt(fr, p[0], p[1]); if (top && sameBody(top.q, q)) return null;
    if (q.sp.at(fr.t) > 0.01 && (!top || top.z < p[2] + R * 0.01)) return null; // inside its own blur, nothing in front
    return top ? top.q.id : 'paper';
  };
  const offPart = (fr, P, p, q) => sweptHides(fr, P, q) || onTop(fr, p, q);
  const anchorOf = L => {
    const key = L.q.id + '@' + L.at; if (anchorCache.has(key)) return anchorCache.get(key);
    let best = null;
    if (L.q.anchor) best = sub(L.q.anchor, [0, 0, 0]);
    else {
      // a spot on the part as drawn, for the label's whole life (four times, a ring of points round it), at the heart of
      // the biggest patch of the part that stays in sight
      const life = Math.min(L.end, seconds) - L.at, ts = [0.6, 0.35, 0.68, 0.97].map(f => f === 0.6 ? L.at + 0.6 : L.at + Math.max(0.6, life * f)).filter((t, i) => i === 0 || t < seconds);
      const frames = ts.map(t => build(t, { flowsOn: false })), fr = frames[0], mine = fr.items.filter(it => it.k === 0 && it.q === L.q && !it.M.F[it.fi].cut);
      if (mine.length) {
        // every part that turns while the label shows counts as its whole blur, whatever pose a frame caught it in
        const turning = parts.filter(s => { for (let t = L.at; t <= Math.min(L.end, seconds); t += 0.25) if (s.sp.at(t) > 0.01) return true; return false });
        const stride = Math.max(1, Math.floor(mine.length / 300)), ring = Math.min(W, H) * 0.006, around = [[0, 0], [ring, 0], [-ring, 0], [0, ring], [0, -ring]];
        const scored = [];
        for (let n = 0; n < mine.length; n += stride) {
          const c = mine[n].M.F[mine[n].fi].c; let ok = 0;
          for (const f of frames) { const P = add(c, offsetAt(L.q, f.t)), p = proj(f.cam, P); if (!sweptHides(f, P, L.q, turning) && around.every(([dx, dy]) => !onTop(f, [p[0] + dx, p[1] + dy, p[2]], L.q))) ok++ }
          scored.push({ c, ok, p: proj(fr.cam, add(c, offsetAt(L.q, fr.t))) });
        }
        const most = Math.max(...scored.map(s => s.ok)), good = scored.filter(s => s.ok === most), reach = Math.min(W, H) * 0.045;
        let top = -1; for (const s of good) { let v = 0; for (const o of good) if (Math.hypot(o.p[0] - s.p[0], o.p[1] - s.p[1]) < reach) v++; if (v > top) { top = v; best = s.c } }
      } else best = meshOf(L.q, 0).mid;
    }
    anchorCache.set(key, best); return best;
  };
  // labels whose lives overlap share the columns (each keeps its slot while the others come and go); the order in a
  // column follows the anchors, then any pair whose leaders cross swaps, measured once with every label of the group in
  // place, so slots never jump during the film
  const groups = []; {
    const sorted = labels.slice().sort((a, b) => a.at - b.at);
    for (const L of sorted) { const g = groups.find(g => g.some(M => L.at < M.end + 0.4 && M.at < L.end + 0.4)); if (g) g.push(L); else groups.push([L]) }
  }
  const sideCache = new Map();
  const place = list => {
    const gap = H * (portrait ? 0.01 : 0.014);
    for (const side of ['left', 'right']) {
      const col = list.filter(a => a.side === side).sort((a, b) => a.rank - b.rank); if (!col.length) continue;
      const left = side === 'left';
      if (portrait) { // a band under the drawing; each leader drops to a rail in the outer gutter, deeper labels further out
        let y = band.y0; for (const a of col) { a.y = y; y += a.h + gap }
        col.forEach((a, i) => {
          const tx = left ? pad + gutter : W - pad - gutter, mid = a.y + FS.name * 0.62, rail = left ? tx - W * 0.014 - i * W * 0.0065 : tx + W * 0.014 + i * W * 0.0065;
          a.tx = tx; a.ta = left ? 'start' : 'end'; a.box = left ? [tx, a.y, tx + a.w, a.y + a.h] : [tx - a.w, a.y, tx, a.y + a.h];
          a.leader = [[a.p[0], a.p[1]], [rail, band.y0 - H * 0.014], [rail, mid], [left ? tx - 6 : tx + 6, mid]];
        });
        continue;
      }
      // each label as near its part's height as the others allow: touching labels settle as a block on their mean
      const yMin = area.y0, yMax = H - H * 0.1, cl = [], want = a => a.p[1] - FS.name * 0.6;
      for (const a of col) {
        let blk = { items: [a], h: a.h, y: want(a) };
        while (cl.length && cl[cl.length - 1].y + cl[cl.length - 1].h + gap > blk.y) {
          const items = cl.pop().items.concat(blk.items); let off = 0, sum = 0; for (const x of items) { sum += want(x) - off; off += x.h + gap }
          blk = { items, h: off - gap, y: sum / items.length };
        }
        cl.push(blk);
      }
      for (const blk of cl) { let y = clamp(blk.y, yMin, yMax - blk.h); for (const a of blk.items) { a.y = y; y += a.h + gap } }
      for (let i = 1; i < col.length; i++) col[i].y = Math.max(col[i].y, col[i - 1].y + col[i - 1].h + gap);
      const last = col[col.length - 1]; if (last.y + last.h > yMax) { last.y = yMax - last.h; for (let i = col.length - 2; i >= 0; i--) col[i].y = Math.min(col[i].y, col[i + 1].y - col[i].h - gap) }
      for (const a of col) {
        const edge = left ? colW - W * 0.008 : W - colW + W * 0.008, mid = a.y + FS.name * 0.62;
        a.tx = edge; a.ta = left ? 'end' : 'start'; a.box = left ? [edge - a.w, a.y, edge, a.y + a.h] : [edge, a.y, edge + a.w, a.y + a.h];
        a.leader = [[a.p[0], a.p[1]], [left ? colW + W * 0.012 : W - colW - W * 0.012, mid], [left ? edge + 8 : edge - 8, mid]];
      }
    }
    return list;
  };
  const entry = (L, t, cam) => {
    const P = add(anchorOf(L), offsetAt(L.q, t)), p = proj(cam, P), lines = L.note ? wrap(L.note, FS.note, labW) : [];
    return { L, P, p, lines, h: FS.name * 1.25 + lines.length * FS.note * 1.32, w: Math.max(textWidth(L.text, FS.name, true), ...lines.map(s => textWidth(s, FS.note))) };
  };
  const crossing = (P, Q) => { const o = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])); for (let i = 0; i + 1 < P.length; i++) for (let j = 0; j + 1 < Q.length; j++) if (o(P[i], P[i + 1], Q[j]) * o(P[i], P[i + 1], Q[j + 1]) < 0 && o(Q[j], Q[j + 1], P[i]) * o(Q[j], Q[j + 1], P[i + 1]) < 0) return true; return false };
  function settle(g) { // side and rank for every label of a group, once
    const tRef = Math.min(seconds, Math.max(...g.map(L => L.at)) + 0.8), cam = camAt(tRef), mid = portrait ? W / 2 : (area.x0 + area.x1) / 2;
    const list = g.map(L => { const e = entry(L, tRef, cam), c0 = camAt(L.at + 0.6), p0 = proj(c0, add(anchorOf(L), offsetAt(L.q, L.at + 0.6))); e.x0 = p0[0]; e.side = L.side || (p0[0] < mid ? 'left' : 'right'); return e });
    // a crowded column hands the label whose part sits nearest the middle to the other column
    for (let guard = 0; guard < list.length; guard++) {
      const l = list.filter(a => a.side === 'left'), r = list.filter(a => a.side === 'right'), lim = portrait ? 1 : 2;
      const big = l.length > r.length + lim ? l : r.length > l.length + lim ? r : null; if (!big) break;
      const free = big.filter(a => !a.L.side).sort((a, b) => big === l ? b.x0 - a.x0 : a.x0 - b.x0); if (!free.length) break;
      free[0].side = big === l ? 'right' : 'left';
    }
    for (const side of ['left', 'right']) {
      const col = list.filter(a => a.side === side).sort(portrait ? (side === 'left' ? (a, b) => b.p[0] - a.p[0] : (a, b) => a.p[0] - b.p[0]) : (a, b) => a.p[1] - b.p[1]); col.forEach((a, i) => a.rank = i);
      for (let pass = 0; pass < col.length * col.length; pass++) {
        place(list); let swapped = false;
        const byRank = col.slice().sort((a, b) => a.rank - b.rank);
        for (let i = 0; i + 1 < byRank.length && !swapped; i++) for (let j = i + 1; j < byRank.length && !swapped; j++) if (crossing(byRank[i].leader, byRank[j].leader)) { const r = byRank[i].rank; byRank[i].rank = byRank[j].rank; byRank[j].rank = r; swapped = true }
        if (!swapped) break;
      }
    }
    for (const a of list) sideCache.set(a.L, { side: a.side, rank: a.rank });
  }  function layoutLabels(t, cam) {
    if (!showLabels || !labels.length) return [];
    const out = [];
    for (const g of groups) {
      if (!g.some(L => t >= L.at && t < L.end + 0.4)) continue;
      if (!sideCache.has(g[0])) settle(g);
      out.push(...place(g.map(L => Object.assign(entry(L, t, cam), sideCache.get(L)))));
    }
    return out;
  }
  const labelState = (L, t) => { if (t < L.at) return 0; const out = clamp((t - L.end) / 0.35, 0, 1); return (1 - out) * (t - L.at) };

  // ---------- drawing: one list of drawing operations, written out as SVG (stills) or painted on a canvas (films) ----------
  // ['path', d, fill, stroke, width, opacity, blur] ['circle', x, y, r, fill, opacity] ['text', x, y, text, size, bold, fill, anchor, opacity]
  const lwH = Math.max(1.1, H / 760), lwC = lwH * 0.55;
  function ops(t) {
    const fr = build(t), out = [];
    out.push(['path', `M0 0H${W}V${H}H0Z`, TH.paper, null, 0, 1, 0]);
    if (spec.ground) { // a soft contact shadow on the floor under everything that stands there
      const pts = [], zf = spec.ground === true ? C[2] - R : spec.ground.z;
      for (const mm of fr.meshes) if (mm) for (const c of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const v = [c[0] ? mm.M.hi[0] : mm.M.lo[0], c[1] ? mm.M.hi[1] : mm.M.lo[1], zf]; pts.push(proj(fr.cam, add(v, [mm.off[0], mm.off[1], 0]))) }
      const h = hull2(pts); if (h.length > 2) out.push(['path', h.map((p, i) => (i ? 'L' : 'M') + f1(p[0]) + ' ' + f1(p[1])).join('') + 'Z', TH.shadow, null, 0, 0.13, H / 90]);
    }
    let run = null, runD = '';
    const flush = () => { if (run) out.push(['path', runD, run, run, 0.7, 1, 0]); run = null; runD = '' };
    for (const it of fr.items) {
      if (it.k === 1) { flush(); out.push(['path', it.d, null, it.col, it.lw, 1, 0]); continue }
      const f = it.M.F[it.fi]; let d = ''; f.v.forEach((i, k) => { d += (k ? 'L' : 'M') + f1(it.S[i][0]) + ' ' + f1(it.S[i][1]) }); d += 'Z';
      const e = fr.edges.get(it.o);
      if (run !== it.fill) flush(); run = it.fill; runD += d;
      if (f.hatch && f.hatch.length || e) flush();
      const ink = it.alpha < 1 || it.dim > 0 ? rgbHex(mixc(paper, hexRgb(TH.ink), it.alpha * (1 - it.dim * 0.75))) : TH.ink;
      if (f.hatch && f.hatch.length) {
        const mm = fr.meshes[it.q.i]; let hd = '';
        for (const [a, b] of f.hatch) { const A = proj(fr.cam, add(mm.ang ? rotAbout(a, mm.pivot, mm.axis, mm.ang) : a, mm.off)), Bp = proj(fr.cam, add(mm.ang ? rotAbout(b, mm.pivot, mm.axis, mm.ang) : b, mm.off)); hd += `M${f1(A[0])} ${f1(A[1])}L${f1(Bp[0])} ${f1(Bp[1])}` }
        out.push(['path', hd, null, ink, lwC * 0.9, 0.42, 0]);
      }
      if (e) { if (e.c) out.push(['path', e.c, null, ink, lwC, 0.8, 0]); if (e.h) out.push(['path', e.h, null, ink, lwH, 1, 0]) }
    }
    flush();
    // labels and leaders
    for (const a of layoutLabels(t, fr.cam)) {
      const s = labelState(a.L, t); if (s <= 0) continue;
      const fade = t >= a.L.end ? 1 - clamp((t - a.L.end) / 0.35, 0, 1) : 1, dotR = H / 300 * outc(clamp(s / 0.18, 0, 1));
      const pts = a.leader, lens = pts.slice(1).map((q, i) => Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1])), tot = lens.reduce((x, y) => x + y, 0);
      let want = tot * inout(clamp((s - 0.12) / 0.38, 0, 1)), d = `M${f1(pts[0][0])} ${f1(pts[0][1])}`;
      for (let i = 1; i < pts.length && want > 0; i++) { const u = Math.min(1, want / (lens[i - 1] || 1)), p = lerp(pts[i - 1], pts[i], u); d += `L${f1(p[0])} ${f1(p[1])}`; want -= lens[i - 1] }
      const txt = clamp((s - 0.38) / 0.3, 0, 1) * fade;
      out.push(['path', d, null, TH.leader, Math.max(1, H / 900), fade, 0], ['circle', a.p[0], a.p[1], dotR + 1.2, TH.paper, fade], ['circle', a.p[0], a.p[1], dotR, TH.leader, fade]);
      if (txt > 0) {
        const anchor = a.ta;
        out.push(['text', a.tx, a.y + FS.name * 0.95, a.L.text, FS.name, 1, TH.text, anchor, txt]);
        a.lines.forEach((ln, i) => out.push(['text', a.tx, a.y + FS.name * 1.25 + FS.note * (1.05 + i * 1.32), ln, FS.note, 0, TH.muted, anchor, txt]));
      }
    }
    // title, caption and the flow key
    titleLines.forEach((ln, i) => out.push(['text', pad, pad + TS * 0.88 + i * TS * 1.12, ln, TS, 1, TH.text, 'start', 1]));
    subLines.forEach((ln, i) => out.push(['text', pad, pad + titleLines.length * TS * 1.12 + SS * 1.05 + i * SS * 1.35, ln, SS, 0, TH.muted, 'start', 1]));
    for (const c of captions) {
      if (t < c.at || t > c.end + 0.5) continue; const a = clamp((t - c.at) / 0.4, 0, 1) * (1 - clamp((t - c.end) / 0.4, 0, 1)); if (a <= 0) continue;
      wrap(c.text, CS, portrait ? W - 2 * pad : W * 0.5).forEach((ln, i, arr) => out.push(['text', pad, H - pad - (arr.length - 1 - i) * CS * 1.36, ln, CS, 0, TH.text, 'start', a]));
    }
    if (showFlows && portrait) { // the key in one row above the caption
      let x = pad; const y = H * 0.895, ks = Math.round(W * 0.024);
      for (const f of flows) { const cue = flowCues.get(f.id); if (!cue || t < cue.at) continue; const a = clamp((t - cue.at) / 0.5, 0, 1) * (1 - clamp((t - cue.end) / 0.6, 0, 1)); if (a <= 0) continue; out.push(['path', `M${f1(x)} ${f1(y - ks * 0.35)}h${f1(W * 0.035)}`, null, rgbHex(f.rgb), Math.max(2, W / 330), a, 0], ['text', x + W * 0.045, y, f.label, ks, 0, TH.text, 'start', a]); x += W * 0.045 + textWidth(f.label, ks) + W * 0.04 }
    } else if (showFlows) { let row = 0; for (const f of flows) { const cue = flowCues.get(f.id); if (!cue || t < cue.at) continue; const a = clamp((t - cue.at) / 0.5, 0, 1) * (1 - clamp((t - cue.end) / 0.6, 0, 1)); if (a <= 0) continue; const y = H - pad - row * H * 0.032, x = W - pad - W * 0.13; out.push(['path', `M${f1(x)} ${f1(y - H * 0.007)}h${f1(W * 0.022)}`, null, rgbHex(f.rgb), Math.max(2, H / 330), a, 0], ['text', x + W * 0.03, y, f.label, Math.round(H * 0.017), 0, TH.text, 'start', a]); row++ } }
    return out;
  }
  const FONT = "Arial, 'Liberation Sans', Helvetica, sans-serif";
  function svg(t, { standalone = false } = {}) {
    const op = o => o < 1 ? ` opacity="${o.toFixed(3)}"` : '';
    const body = ops(t).map(o => {
      if (o[0] === 'path') { const [, d, fill, stroke, lw, a, blur] = o; return `<path d="${d}" fill="${fill || 'none'}"${stroke ? ` stroke="${stroke}" stroke-width="${f1(lw)}" stroke-linecap="round" stroke-linejoin="round"` : ''}${op(a)}${blur ? ' filter="url(#cwBlur)"' : ''}/>` }
      if (o[0] === 'circle') return `<circle cx="${f1(o[1])}" cy="${f1(o[2])}" r="${f1(o[3])}" fill="${o[4]}"${op(o[5])}/>`;
      return `<text x="${f1(o[1])}" y="${f1(o[2])}" font-family="${FONT.replace(/"/g, '')}" font-size="${o[4]}"${o[5] ? ' font-weight="700"' : ''} fill="${o[6]}"${o[7] === 'start' ? '' : ` text-anchor="${o[7]}"`}${op(o[8])}>${esc(o[3])}</text>`;
    }).join('');
    const defs = `<defs><filter id="cwBlur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${f1(H / 90)}"/></filter></defs>`;
    return standalone ? `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${defs}${body}${grainSvg()}</svg>` : defs + body;
  }
  // the film page paints the same operations on a canvas: far faster than an SVG of 20 000 paths
  function paint(ctx, t) {
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const o of ops(t)) {
      if (o[0] === 'path') {
        const [, d, fill, stroke, lw, a, blur] = o, p = new Path2D(d); ctx.globalAlpha = a; if (blur) ctx.filter = `blur(${blur}px)`;
        if (fill) { ctx.fillStyle = fill; ctx.fill(p) } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(p) } if (blur) ctx.filter = 'none';
      } else if (o[0] === 'circle') { ctx.globalAlpha = o[5]; ctx.fillStyle = o[4]; ctx.beginPath(); ctx.arc(o[1], o[2], Math.max(0, o[3]), 0, Math.PI * 2); ctx.fill() }
      else { ctx.globalAlpha = o[8]; ctx.fillStyle = o[6]; ctx.font = `${o[5] ? '700 ' : ''}${o[4]}px ${FONT}`; ctx.textAlign = o[7] === 'end' ? 'right' : 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillText(o[3], o[1], o[2]) }
    }
    ctx.restore();
  }
  // paper grain, seeded: the page keeps it in a still layer of its own
  const grainSvg = () => `<filter id="cwGrain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="${seed}" stitchTiles="stitch"/><feColorMatrix type="matrix" values="0 0 0 0 0.5 0 0 0 0 0.5 0 0 0 0 0.5 0 0 0 -1.6 1.25"/></filter><rect width="${W}" height="${H}" filter="url(#cwGrain)" opacity="${TH.grain}"/>`;

  // ---------- what the check reads ----------
  function inspect(t) {
    const fr = build(t), boxes = [];
    for (const it of fr.items) if (it.k === 0) { const f = it.M.F[it.fi]; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const i of f.v) { const p = it.S[i]; x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]) } boxes.push({ id: it.q.id, b: [x0, y0, x1, y1] }) }
    const lab = layoutLabels(t, fr.cam).filter(a => labelState(a.L, t) > 0.5 && t < a.L.end).map(a => {
      const hit = offPart(fr, a.P, a.p, a.L.q);
      return { id: a.L.q.id, text: a.L.text, box: a.box, leader: a.leader, side: a.side, hiddenBy: hit };
    });
    let bx = [Infinity, Infinity, -Infinity, -Infinity]; for (const it of fr.items) if (it.k === 0 && it.alpha > 0.5) { const f = it.M.F[it.fi]; for (const i of f.v) { const p = it.S[i]; bx = [Math.min(bx[0], p[0]), Math.min(bx[1], p[1]), Math.max(bx[2], p[0]), Math.max(bx[3], p[1])] } }
    const fill = bx[0] === Infinity ? 0 : Math.max((bx[2] - bx[0]) / (area.x1 - area.x0), (bx[3] - bx[1]) / (area.y1 - area.y0));
    const settling = parts.some(q => { const a = q.asm.at(t), v = q.vis.at(t), l = q.lf.at(t); return (a > 0.001 && a < 0.999) || (v > 0.02 && v < 0.98) || (l > 0.02 && l < 0.98) });
    return { boxes, labels: lab, W, H, area, colW, fill, settling, portrait };
  }
  // what is painted over a part at t: every `px` pixels where one of its faces lies, the part painted on top there
  // ({ samples, over: { id: count } }); a cover over inner parts must win every sample but its rim
  function covers(t, id, px = 3) {
    const fr = build(t), mine = fr.items.filter(it => it.k === 0 && it.q.id === id), over = {}; let samples = 0;
    for (const it of mine) {
      const f = it.M.F[it.fi]; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const i of f.v) { const p = it.S[i]; x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]) }
      for (let y = Math.ceil(y0 / px) * px; y <= y1; y += px) for (let x = Math.ceil(x0 / px) * px; x <= x1; x += px) {
        let inside = false; for (let a = 0, b = f.v.length - 1; a < f.v.length; b = a++) { const P = it.S[f.v[a]], Q = it.S[f.v[b]]; if ((P[1] > y) !== (Q[1] > y) && x < (Q[0] - P[0]) * (y - P[1]) / (Q[1] - P[1] || 1e-9) + P[0]) inside = !inside }
        if (!inside) continue; samples++; const top = topAt(fr, x, y); if (top && top.q.id !== id) over[top.q.id] = (over[top.q.id] || 0) + 1;
      }
    }
    return { samples, over };
  }
  return { seconds, width: W, height: H, svg, paint, ops, grainSvg, inspect, covers, parts, labels, flows, captions, cues: seq, area, colW, facets: () => parts.reduce((s, q) => s + meshOf(q, 0).F.length, 0) };
}
function hull2(pts) {
  const p = pts.map(x => [x[0], x[1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (p.length < 3) return p;
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], up = [];
  for (const x of p) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], x) <= 0) lo.pop(); lo.push(x) }
  for (let i = p.length - 1; i >= 0; i--) { const x = p[i]; while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], x) <= 0) up.pop(); up.push(x) }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
