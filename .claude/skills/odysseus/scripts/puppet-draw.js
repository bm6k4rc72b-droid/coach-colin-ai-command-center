import './oops.js'; // plain-English errors
// The drawing of puppet.mjs: a small vector painter with five looks (ink, flat, paper, grain, soft), the parts every
// character shares (eyes, brows, a mouth that is one living shape and not a set of pictures, hands with real fingers,
// arms) and the ready cast. puppetDraw() is one self-contained function whose source text goes into the film page.
// All art is our own, drawn as points in code. A character is authored in its own units: the middle of the face is 0,0
// and y goes down. Every point passes through the rig before it is drawn: jaw, then a turn in depth on the head's
// own volume (nose and hat slide more than ears), then neck, spine and breath; so a head turn is a warp, not a slide.
export function puppetDraw(M) {
  const { clamp, lerp } = M, cache = new Map(), PI = Math.PI;
  const rgb = c => { if (Array.isArray(c)) return c; const n = parseInt(c.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255] };
  const mix = (a, b, k) => { a = rgb(a); b = rgb(b); return '#' + a.map((v, i) => Math.round(lerp(v, b[i], k)).toString(16).padStart(2, '0')).join('') };
  const rgba = (c, a) => { const [r, g, b] = rgb(c); return `rgba(${r},${g},${b},${a})` };
  // "x,y x,y! x,y": a smooth line through the points; ! marks a sharp corner. Returns dense points, kept
  function S(str, closed = true) {
    const id = (closed ? 'c' : 'o') + str, hit = cache.get(id); if (hit) return hit;
    const P = str.trim().split(/\s+/).map(w => { const c = w.endsWith('!'), [x, y] = (c ? w.slice(0, -1) : w).split(',').map(Number); return { x, y, c } });
    const out = spline(P, closed); cache.set(id, out); return out;
  }
  function spline(P, closed) {
    const n = P.length, at = i => closed ? P[(i + n) % n] : P[clamp(i, 0, n - 1)], D = (a, b) => Math.hypot(b.x - a.x, b.y - a.y) || 1e-6, out = [];
    const tan = (i, dir) => { const a = at(i - 1), p = at(i), b = at(i + 1); if (p.c || a === p || b === p) { const q = dir > 0 ? b : a, o = dir > 0 ? p : a, e = dir > 0 ? b : p, d = D(o, e); return q === p ? [0, 0] : [(e.x - o.x) / d, (e.y - o.y) / d] } const d = D(a, p) + D(p, b); return [(b.x - a.x) / d, (b.y - a.y) / d] };
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const a = at(i), b = at(i + 1), d = D(a, b), ta = tan(i, 1), tb = tan(i + 1, -1), k = Math.max(4, Math.min(22, Math.ceil(d / 8)));
      for (let j = 0; j < k; j++) { const u = j / k, u2 = u * u, u3 = u2 * u, h1 = 2 * u3 - 3 * u2 + 1, h2 = u3 - 2 * u2 + u, h3 = -2 * u3 + 3 * u2, h4 = u3 - u2; out.push([h1 * a.x + h2 * ta[0] * d + h3 * b.x + h4 * tb[0] * d, h1 * a.y + h2 * ta[1] * d + h3 * b.y + h4 * tb[1] * d]) }
    }
    if (!closed) out.push([P[n - 1].x, P[n - 1].y]);
    return out;
  }
  const flip = pts => pts.map(([x, y]) => [-x, y]).reverse();
  const oval = (cx, cy, rx, ry = rx, rot = 0, n = 36) => Array.from({ length: n }, (_, i) => { const a = i / n * 2 * PI, x = Math.cos(a) * rx, y = Math.sin(a) * ry, c = Math.cos(rot), s = Math.sin(rot); return [cx + x * c - y * s, cy + x * s + y * c] });
  // a cloud or curl edge: n round bumps on an oval, uneven but fixed
  const scallop = (cx, cy, rx, ry, n, amp, seed = 1, a0 = 0, a1 = 2 * PI) => { const R = M.rng(seed), out = [], cuts = [0]; for (let i = 0; i < n; i++) cuts.push(cuts[i] + 0.7 + R() * 0.6); const tot = cuts[n]; for (let i = 0; i < n; i++) { const h = amp * (0.75 + R() * 0.5); for (let j = 0; j < 9; j++) { const u = j / 9, a = a0 + (a1 - a0) * (lerp(cuts[i], cuts[i + 1], u) / tot), b = 1 + h * Math.pow(Math.sin(PI * u), 0.62); out.push([cx + Math.cos(a) * rx * b, cy + Math.sin(a) * ry * b]) } } return out };

  // ---------- the painter ----------
  const LOOKS = ['ink', 'flat', 'paper', 'grain', 'soft'];
  const tiles = new Map();
  const tile = (mk, col, dens) => { const id = col + dens; if (tiles.has(id)) return tiles.get(id); const c = mk(220, 220), g = c.getContext('2d'), R = M.rng(dens * 1000 | 0), n = 220 * 220 * dens / 1.6; g.fillStyle = col; for (let i = 0; i < n; i++) { const r = R() < 0.82 ? 1 : 1.7; g.fillRect(R() * 220, R() * 220, r, r) } tiles.set(id, c); return c };
  const fibre = mk => { if (tiles.has('fibre')) return tiles.get('fibre'); const c = mk(360, 360), g = c.getContext('2d'), R = M.rng(77); for (let i = 0; i < 2600; i++) { const x = R() * 360, y = R() * 360, a = R() * PI, l = 2 + R() * 9; g.strokeStyle = R() < 0.5 ? `rgba(255,255,255,${0.05 + R() * 0.09})` : `rgba(40,25,10,${0.03 + R() * 0.06})`; g.lineWidth = 0.5 + R() * 0.9; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke() } tiles.set('fibre', c); return c };

  function painter(ctx, look, scale, mk, pal) {
    const p = { ctx, look, scale, anchor: [0, 0], lw: pal.lw || 6, line: pal.line };
    const path = p.path = pts => { ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath() };
    const ring = (pts, dx, dy) => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of pts) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y } ctx.beginPath(); ctx.rect(x0 - 90, y0 - 90, x1 - x0 + 180, y1 - y0 + 180); pts.forEach(([x, y], i) => i ? ctx.lineTo(x + dx, y + dy) : ctx.moveTo(x + dx, y + dy)); ctx.closePath() };
    const pat = t => { const q = ctx.createPattern(t, 'repeat'); if (q.setTransform && typeof DOMMatrix !== 'undefined') q.setTransform(new DOMMatrix([1 / scale, 0, 0, 1 / scale, p.anchor[0], p.anchor[1]])); return q };
    p.clip = (pts, fn) => { if (p.mute) return; ctx.save(); path(pts); ctx.clip(); fn(); ctx.restore() };
    p.raw = (pts, col) => { if (p.mute) return; if (p.probe) { p.probe.push(pts); return } path(pts); ctx.fillStyle = col; ctx.fill() };
    p.grain = (pts, col, dens = 0.3) => { if (p.mute) return; path(pts); ctx.fillStyle = pat(tile(mk, col, dens)); ctx.fill() };
    // o.sh: shade colour (false: none); o.d: shade size, o.flat: no outline, shadow or texture (small parts); o.lw: line weight
    p.fill = (pts, col, o = {}) => {
      if (p.mute) return;
      if (p.probe) { p.probe.push(pts); return } // only measuring
      const d = o.d === undefined ? 16 : o.d, [vx, vy] = o.dir || [1, 1.1], sh = o.sh === undefined ? mix(col, pal.shade || '#2a1840', 0.24) : o.sh;
      if (look === 'paper' && !o.flat) { ctx.save(); ctx.shadowColor = 'rgba(30,14,6,.42)'; ctx.shadowBlur = (o.lift || 9) * scale; ctx.shadowOffsetX = 3 * scale; ctx.shadowOffsetY = (o.lift || 9) * 0.6 * scale; p.raw(pts, col); ctx.restore() } else p.raw(pts, col);
      if (o.flat) { if (look === 'ink' && o.lw) p.edge(pts, o.lw, o.line); return }
      ctx.save(); path(pts); ctx.clip();
      if (look === 'paper') { ctx.fillStyle = pat(fibre(mk)); ctx.fillRect(-900, -900, 1800, 2600); ring(pts, 2, 2.4); ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.fill('evenodd'); ring(pts, -1.6, -1.8); ctx.fillStyle = 'rgba(40,16,4,.16)'; ctx.fill('evenodd') }
      else if (look === 'soft') { for (let i = 1; i <= 20; i++) { ring(pts, -d * i * 0.115 * vx, -d * i * 0.125 * vy); ctx.fillStyle = rgba(sh || col, 0.062); ctx.fill('evenodd') } ring(pts, 5, 6); ctx.fillStyle = rgba(mix(col, '#ffffff', 0.6), 0.35); ctx.fill('evenodd') }
      else if (look === 'grain') { if (sh) { for (let i = 1; i <= 5; i++) { ring(pts, -d * i * 0.42 * vx, -d * i * 0.42 * vy); ctx.fillStyle = pat(tile(mk, sh, 0.34)); ctx.fill('evenodd') } } }
      else if (sh) { ring(pts, -d * 0.8 * vx, -d * 0.82 * vy); ctx.fillStyle = sh; ctx.fill('evenodd') }
      ctx.restore();
      if (look === 'ink' && o.line !== false) p.edge(pts, o.lw || p.lw, o.line);
    };
    // an inked edge: heavier on the side away from the light, like a brush
    p.edge = (pts, w, col) => {
      const n = pts.length, A = [], B = []; let area = 0; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1] } const sg = area > 0 ? 1 : -1;
      for (let i = 0; i < n; i++) { const a = pts[(i + n - 1) % n], q = pts[i], b = pts[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = dy / l * sg, ny = -dx / l * sg, k = w * (0.5 + 0.62 * Math.max(0, nx * 0.55 + ny * 0.83) + 0.1 * Math.sin(i * 0.37 + n)); A.push([q[0] + nx * k * 0.62, q[1] + ny * k * 0.62]); B.push([q[0] - nx * k * 0.38, q[1] - ny * k * 0.38]) }
      ctx.beginPath(); A.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); B.reverse().forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.fillStyle = col || p.line; ctx.fill();
    };
    // a brush line through open points; ends: 'both' thin at both ends, 'in' thin start, 'out' thin end, 'none'
    p.ink = (pts, w, col, ends = 'both') => {
      if (p.probe || p.mute) return;
      if (pts.length > 2 && pts.length < 9) pts = spline(pts.map(q => ({ x: q[0], y: q[1] })), false); const n = pts.length; if (n < 2) return; const A = [], B = []; let len = 0; const ls = pts.map((q, i) => i ? (len += Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1])) : 0); if (len < 0.5) return;
      for (let i = 0; i < n; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, u = ls[i] / len, k = ends === 'none' ? 1 : ends === 'both' ? 0.16 + 0.84 * Math.pow(Math.sin(PI * clamp(u)), 0.6) : ends === 'in' ? 0.12 + 0.88 * Math.pow(u, 0.6) : 0.12 + 0.88 * Math.pow(1 - u, 0.6), h = w * k / 2; A.push([pts[i][0] + dy / l * h, pts[i][1] - dx / l * h]); B.push([pts[i][0] - dy / l * h, pts[i][1] + dx / l * h]) }
      path(A.concat(B.reverse())); ctx.fillStyle = col || p.line; ctx.fill();
      if (ends !== 'both') { ctx.beginPath(); if (ends !== 'in') ctx.arc(pts[0][0], pts[0][1], w / 2, 0, 7); if (ends !== 'out') { ctx.moveTo(pts[n - 1][0], pts[n - 1][1]); ctx.arc(pts[n - 1][0], pts[n - 1][1], w / 2, 0, 7) } ctx.fill() }
    };
    return p;
  }

  // ---------- the rig of one character at one moment ----------
  function kit(ctx, C, s, look, scale, mk, o) {
    const p = painter(ctx, look, scale, mk, C.pal), H = C.head, ny = H.neck;
    const bump = (x, c, w) => Math.exp(-(((x - c) / w) ** 2));
    const b = (x, y) => { // body: spine bend, breath, shoulders
      const up = clamp(1 - y / 1050, 0, 1.2), br = s.breath, sx = C.shoulder[0];
      let X = x * (1 + 0.014 * br * bump(y, C.shoulder[1] + 170, 190)), Y = y - 5.5 * br * clamp(1 - (y - 300) / 700, 0, 1) + s.ty * up + s.slump * 14 * up;
      Y -= (s.shL * bump(x, -sx, 130) + s.shR * bump(x, sx, 130)) * bump(y, C.shoulder[1], 220);
      const a = s.trot * up, c = Math.cos(a), q = Math.sin(a), dy = Y - 1050; return [X * c - dy * q + s.tx * up, 1050 + X * q + dy * c];
    };
    const neckAt = b(0, ny + (H.down || 0)), rollA = s.roll + s.trot * 0.6, cr = Math.cos(rollA), sr = Math.sin(rollA), yaw = clamp(s.yaw, -0.6, 0.6), cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(s.pitch), sp = Math.sin(s.pitch);
    const depth = (x, y) => H.rz * Math.sqrt(Math.max(0, 1 - (x / H.rx) ** 2 - 0.8 * (y / H.ry) ** 2));
    const h = (x, y, z) => { // head: turn in depth about its middle, then tilt about the neck
      z = z === undefined ? depth(x, y) : z * H.rz; const X = x * cy + z * sy, z2 = z * cy - x * sy, Y = y * cp + z2 * sp, per = 1 + z2 * 0.00022, px = X * per, py = Y * per - ny;
      return [neckAt[0] + px * cr - py * sr, neckAt[1] + px * sr + py * cr];
    };
    const jawK = y => { const u = clamp((y - H.mouth) / (H.chin - H.mouth)); return u * u * (3 - 2 * u) };
    const f = (x, y, z) => { // face: the jaw drops and narrows, smiling lifts the cheeks, M, B and P puff them a little
      const j = jawK(y), ck = bump(y, H.mouth - 30, 46) * clamp((Math.abs(x) - 40) / 50), side = x < 0 ? -1 : 1;
      return h(x * (1 - 0.05 * s.jaw * j - 0.04 * s.r * j) + side * ck * (s.cheek * 4 + s.puff * 14), y + s.jaw * H.drop * j - ck * s.cheek * 7, z);
    };
    const sil = (x, y) => f(x, y, (H.sil || 0.28) * clamp((y + 40) / 160, 0, 1)); // the outline: the chin leads the turn
    const K = { ctx, p, C, s, look, o, h, f, b, sil, depth, S, oval, flip, mix, rgba, scallop, bump, clamp, lerp, pal: C.pal, jawK };
    K.m = (shape, fn, z) => (typeof shape === 'string' ? S(shape) : shape).map(([x, y]) => fn(x, y, z));
    K.l = (shape, fn, z) => (typeof shape === 'string' ? S(shape, false) : shape).map(([x, y]) => fn(x, y, z));
    // loose ends: a map whose points trail the head more the further they are from the root
    K.loose = (fn, n, y0, len, k = 1, pw = 1.5) => (x, y, z) => { const u = clamp((y - y0) / len, 0, 1.4), q = fn(x, y, z), e = Math.pow(u, pw) * k; return [q[0] + s[n + 'x'] * e, q[1] + s[n + 'y'] * e * 0.6] };
    K.onHead = () => { p.anchor = h(0, 0, 0.5); p.mute = false }; K.onBody = () => { p.anchor = b(0, 400); p.mute = !!o.heads }; // o.heads: only the head is drawn

    // ---------- eyes ----------
    K.eye = (side, E) => {
      const L = side < 0 ? 'L' : 'R', W = E.w, Hh = E.h, cx = E.x * side, up0 = s.lid * (E.lid === undefined ? 1 : E.lid), up = clamp(up0, 0, 1.4) * (1 - s.blink), low = s.low, n = 18, T = [], B = [], Cr = [], sad = -s.inner * 0.16;
      const env = u => Math.pow(Math.max(0, 1 - Math.abs(u) ** (E.pow || 2.2)), E.round || 0.72);
      for (let i = 0; i <= n; i++) { const u = -1 + 2 * i / n, e = env(u), skew = 1 + (E.skew || 0) * u, x = cx + side * u * W, tilt = -(E.tilt || 0) * (1 - clamp(s.inner)) * u * Hh + sad * -u * Hh * 0.5; const lo = lerp(Hh * 0.34 * e, Hh * (E.under || 0.7) * e * (1 - 0.6 * low), clamp(up * 1.5)), hi = -Hh * e * skew * Math.max(1, up); const top = lerp(lo, hi, clamp(up)); T.push(f(x, E.y + tilt + top)); B.push(f(x, E.y + tilt + lo)); Cr.push(f(x * 1 + side * 1, E.y + tilt + Math.min(top, hi * 0.72) - Hh * (E.crease || 0.34) * (0.5 + 0.5 * e) + (1 - clamp(up)) * Hh * 0.2)) }
      const shape = T.concat(B.slice().reverse()), open = up > 0.04, gx = s.gx * W * 0.4, gy = s.gy * Hh * 0.42, ic = f(cx + gx + (E.in || 0) * -side, E.y + gy - Hh * 0.02), fx = 1 - Math.abs(s.yaw) * 0.25;
      if (E.lidCol) { const lidUp = []; for (let i = 0; i <= n; i++) { const u = -1 + 2 * i / n; lidUp.push(f(cx + side * u * W * 1.1, E.y - Hh * 1.12 * Math.pow(Math.max(0, 1 - u * u), 0.55))) } const lidLo = []; for (let i = n; i >= 0; i--) { const u = -1 + 2 * i / n; lidLo.push(f(cx + side * u * W * 1.1, E.y + Hh * 0.92 * Math.pow(Math.max(0, 1 - u * u), 0.55))) } p.fill(lidUp.concat(lidLo), E.lidCol, { d: 5, lift: 4, lw: p.lw * 0.7 }) }
      if (open) {
        if (E.liner) p.raw(T.map((q, i) => { const c = f(cx, E.y); return [c[0] + (q[0] - c[0]) * 1.22, c[1] + (q[1] - c[1]) * 1.4] }).concat(B.slice().reverse().map(q => { const c = f(cx, E.y); return [c[0] + (q[0] - c[0]) * 1.22, c[1] + (q[1] - c[1]) * 1.35] })), E.liner);
        p.raw(shape, E.white || '#fbf6ea');
        p.clip(shape, () => {
          const ir = E.iris * (look === 'flat' ? 1 : 1), e1 = oval(ic[0], ic[1], ir * fx, ir);
          if (E.irisCol) { p.raw(e1, E.irisCol); p.raw(oval(ic[0], ic[1] + ir * 0.35, ir * 0.8 * fx, ir * 0.6), mix(E.irisCol, '#ffffff', 0.28)); if (look !== 'flat') { ctx.lineWidth = ir * 0.16; ctx.strokeStyle = mix(E.irisCol, '#1a1020', 0.6); p.path(e1); ctx.stroke() } }
          const pr = (E.pupil || ir * 0.52) * s.pupil; p.raw(E.slit ? oval(ic[0], ic[1], pr * 0.62 * fx, pr * 1.25) : oval(ic[0], ic[1], pr * fx, pr), E.pupilCol || '#1c1424');
          p.raw(T.concat(T.slice().reverse().map(q => [q[0] + 1, q[1] + Hh * 0.3])), rgba(E.shadeCol || '#3a2a50', 0.22)); // the lid's shadow on the eye
          const hl = ir * 0.3; p.raw(oval(ic[0] - ir * 0.34, ic[1] - ir * 0.4, hl, hl * 1.1), '#ffffff'); p.raw(oval(ic[0] + ir * 0.36, ic[1] + ir * 0.34, hl * 0.45), 'rgba(255,255,255,.75)');
        });
      }
      const lw = E.lash || 6, lc = E.lashCol || C.pal.line; p.ink(E.rev ? T : T, lw * (open ? 1 : 0.85), lc, 'both');
      if (E.lashes && E.lashes.length) for (const [u, l, a] of E.lashes) { const i = Math.round((u + 1) / 2 * n), q = T[i], drop = open ? 1 : -0.55, ex = side * Math.cos(a) * l, ey = -Math.sin(a) * l * drop; p.ink([[q[0], q[1]], [q[0] + ex * 0.6, q[1] + ey * 0.45], [q[0] + ex, q[1] + ey]], lw * 0.62, lc, 'out') }
      if (E.creaseCol) p.ink(Cr.slice(2, -1), (E.creaseW || 2.6), E.creaseCol, 'both');
      if (E.underCol) p.ink(B.slice(3, -2), E.underW || 2, E.underCol, 'both');
      if (low > 0.3 && E.bagCol) p.ink(B.slice(2, -2).map(q => [q[0], q[1] + Hh * 0.36]), 2.4 * low, E.bagCol, 'both');
    };
    K.brow = (side, E) => { const L = side < 0 ? 'L' : 'R', r = s['raise' + L], n = 10, A = [], ar = E.arch || 8; for (let i = 0; i <= n; i++) { const u = i / n, inn = 1 - u; A.push(f(side * lerp(E.x0 + (s.inner < 0 ? s.inner * 5 : 0), E.x1, u), E.y - (E.rise || 0) * u - ar * Math.sin(PI * Math.pow(u, E.peak || 1)) * (1 + 0.35 * Math.max(0, r)) - r * (E.lift || 17) - (E.inn === undefined ? 9 : E.inn) * (1 - u) * clamp(1 + Math.min(0, s.inner) * 1.2) - s.inner * (E.turn || 13) * 1.45 * (inn * inn * 1.25 - 0.28) + s.blink * 2)) }
      if (E.block) { const w = E.w, top = A.map((q, i) => [q[0], q[1] - w * (0.5 + 0.2 * Math.sin(i / n * PI))]), bot = A.map((q, i) => [q[0], q[1] + w * (0.5 - 0.22 * i / n)]); p.fill(spline(top.filter((_, i) => i % 2 === 0).concat(bot.reverse().filter((_, i) => i % 2 === 0)).map(q => ({ x: q[0], y: q[1] })), true), E.col, { d: 4, lift: 4, lw: p.lw * 0.7 }) } else p.ink(A, E.w, E.col, E.ends || 'out') };

    // ---------- the mouth: one living shape made from measures, never a swap of pictures ----------
    K.mouth = (Q, over) => {
      const n = 22, sm = s.smile + (Q.sm || 0), feel = Math.max(0, s.gape) * (1 - s.pr) * (1 - 0.7 * clamp(s.say)), tu = Math.max(s.tu, sm > 0.5 ? feel * 3 : 0), gape = clamp(Math.max(s.o, 0)) + feel, o1 = clamp(s.jaw * 0.35 + gape * 0.65 * (s.pr > 0.6 ? 0.2 : 1) + feel * 0.2, 0, 1.15) * (1 - s.pr * 0.96), W = Q.w * (1 + s.w * 0.95 + Math.max(0, sm) * 0.2 - Math.max(0, -sm) * 0.06 + o1 * 0.03) * (1 - s.pr * 0.07), Hh = Q.h * o1, r = clamp(s.r), y0 = Q.y + o1 * Q.h * 0.1;
      const Hu = Hh * (0.3 + r * 0.14) + r * 2, Hl = Hh * (0.7 - r * 0.06) + r * 2, pw = lerp(0.8, 0.5, r), T = [], B = [], zz = Q.z;
      const curve = u => -sm * Q.w * 0.42 * (u * u - 0.36) - s.sside * Q.w * 0.16 * u + (Q.bend || 0) * (1 - u * u);
      for (let i = 0; i <= n; i++) {
        const a = PI * (1 - i / n), u = Math.cos(a), e = Math.pow(Math.max(0, Math.sin(a)), pw), bow = (Q.bow === undefined ? 3 : Q.bow) * Math.exp(-((u / 0.2) ** 2)) * (1 - r * 0.7), x = Q.x + u * W, c = curve(u);
        T.push([x, y0 + c - Hu * e + bow * e]); B.push([x, y0 + c + Hl * e - s.bi * 0 + (Q.heavy || 0) * e * (1 - s.pr)]);
      }
      const on = ([x, y]) => h(x, y, zz === undefined ? undefined : zz), loc = ([x, y]) => { const a = x - neckAt[0], c = y - neckAt[1]; return [a * cr + c * sr, c * cr - a * sr] }; let stay = q => q;
      if (K.outline) { // in a turn the mouth slides less than its depth asks and its far half narrows, so it never leaves the face
        const F = K.outline.map(loc), N = F.length, lipW = Q.lips ? Q.lips.w * 1.5 : 0, gap = Q.gapEdge || 10, P = T.concat(B).flatMap(([x, y]) => [-lipW, lipW].map(d => loc(on([Q.x + (x - Q.x) * 1.06, y + d])))), edge = y => { let a = 1e9, c = -1e9; for (let i = 0; i < N; i++) { const p0 = F[i], p1 = F[(i + 1) % N]; if ((p0[1] <= y) !== (p1[1] <= y)) { const x = p0[0] + (p1[0] - p0[0]) * (y - p0[1]) / (p1[1] - p0[1]); if (x < a) a = x; if (x > c) c = x } } return c < a ? null : [a + gap, c - gap] };
        const m0 = loc(on([Q.x, y0])), e0 = edge(m0[1]); if (e0) { const L = m0[0] - Math.min(...P.map(q => q[0])), R = Math.max(...P.map(q => q[0])) - m0[0], x0 = clamp(m0[0], Math.min(e0[0] + L * 0.74, m0[0] > e0[1] ? e0[1] : 1e9), Math.max(e0[1] - R * 0.74, e0[0])); let fl = 1, fr = 1;
          for (const [x, y] of P) { const d = x - m0[0], e = Math.abs(d) > 4 && edge(y); if (!e) continue; if (d < 0) fl = Math.min(fl, Math.max(0.3, (x0 - e[0]) / -d)); else fr = Math.min(fr, Math.max(0.3, (e[1] - x0) / d)) }
          stay = q => { const [x, y] = loc(q), d = x - m0[0], X = x0 + d * (d < 0 ? fl : fr); return [neckAt[0] + X * cr - y * sr, neckAt[1] + X * sr + y * cr] } }
      }
      const map = a => a.map(q => stay(on(q))), t = map(T), bt = map(B), hole = t.concat(bt.slice().reverse()), c0 = map([[Q.x, y0]])[0];
      const lips = Q.lips, th = (lips ? lips.w : 0) * (1 - s.pr * 0.45) * (1 + r * 0.35), open = Hh > 1.2;
      if (lips) { // full lips: one shape under, the hole over it
        const up = T.map(([x, y], i) => { const a = PI * i / n, e = Math.pow(Math.sin(a), 0.75); return [Q.x + (x - Q.x) * 1.05, y - th * (0.8 * e) + (Q.cupid || 4) * Math.exp(-(((x - Q.x) / W / 0.16) ** 2)) * (1 - r * 0.5)] }), lo = B.map(([x, y], i) => { const a = PI * i / n, e = Math.pow(Math.sin(a), 0.7); return [Q.x + (x - Q.x) * 1.04, y + th * (lips.low || 1.15) * e * (1 - s.bi * 0.4)] });
        if (o.probe) o.probe('mouth', [map(lo), map(up)], K.shell || K.outline);
        p.raw(map(lo).concat(map(B).reverse()), lips.lower); p.raw(map(up).concat(map(T).reverse()), lips.upper);
        const g = lo.map(([x, y], i) => [x, lerp(y, B[i][1], 0.55)]).slice(7, 16); if (lips.shine) p.ink(map(g), th * 0.26, lips.shine, 'both');
        if (look === 'ink') { p.edge(map(up).concat(map(lo).reverse()), p.lw * 0.5) }
      }
      if (o.probe) o.probe('mouth', [t, bt], K.shell || K.outline);
      if (open) {
        p.raw(hole, Q.inside || '#5a1626');
        p.clip(hole, () => {
          const deep = t.map((q, i) => [q[0], q[1]]).concat(t.map(q => [q[0], q[1] + Hh * 0.42]).reverse()); p.raw(deep, rgba('#1d0510', 0.55));
          const tg = s.tg, ty = y0 + Hl * lerp(1.02, 0.42, tg) + curve(0), tw = W * lerp(0.66, 0.46, tg); p.raw(map(oval(Q.x, ty + Hh * 0.18, tw, Hh * lerp(0.36, 0.5, tg) + 2, 0, 30)), Q.tongue || '#e0647a'); p.raw(map(oval(Q.x, ty + Hh * 0.1, tw * 0.5, Hh * 0.12, 0, 20)), rgba('#ffffff', 0.18));
          const th0 = Math.min(Q.teeth || 15, Hh * 0.62) * clamp(tu * 1.2) * clamp((Hh - 2.5) / 5), line = t.map((q, i) => { const a = PI * i / n, e = Math.pow(Math.sin(a), 0.35); return [q[0], q[1] + th0 * e] });
          if (th0 > 1.5) { p.raw(t.map(q => [q[0], q[1] - 4]).concat(line.slice().reverse()), Q.white || '#fffaf0'); if (Q.gap) p.ink([[c0[0] + (Q.gapx || 0), t[n / 2][1] - 2], [c0[0] + (Q.gapx || 0), line[n / 2][1]]], Q.gap, '#3a0d1a', 'none') }
          const tl0 = Math.min((Q.teeth || 15) * 0.7, Hh * 0.4) * clamp(s.tl); if (tl0 > 1.5 && !Q.snag) p.raw(bt.map(q => [q[0], q[1] + 4]).concat(bt.map((q, i) => [q[0], q[1] - tl0 * Math.pow(Math.sin(PI * i / n), 0.4)]).reverse()), mix(Q.white || '#fffaf0', '#b59a9a', 0.22));
        });
      }
      if (s.bi > 0.25 && open) { const A = t.slice(5, 18), w = 8 * s.bi; p.raw(A.concat(A.map(q => [q[0], q[1] + w + 5]).reverse()), Q.white || '#fffaf0') } // F and V: teeth on the lip
      if (Q.snag) for (const [u, w, l0] of Q.snag) { const i = Math.round((u + 1) / 2 * n), q = bt[i], room = q[1] - t[i][1], l = lerp(l0, Math.min(l0, room * 0.8), clamp((Hh - 4) / 30)), d = bt[Math.min(n, i + 1)], a = Math.atan2(d[1] - q[1], d[0] - q[0]), top = [q[0] + Math.sin(a) * l, q[1] - Math.cos(a) * l * (s.pr > 0.5 ? 0.85 : 1)]; ctx.save(); p.path(bt.concat([[bt[n][0] + 30, bt[n][1] - 90], [bt[0][0] - 30, bt[0][1] - 90]])); ctx.clip(); p.fill(spline([{ x: q[0] - w, y: q[1] + 3, c: 1 }, { x: lerp(q[0] - w, top[0], 0.6), y: lerp(q[1], top[1], 0.6) }, { x: top[0], y: top[1] }, { x: lerp(q[0] + w, top[0], 0.6), y: lerp(q[1], top[1], 0.6) }, { x: q[0] + w, y: q[1] + 3, c: 1 }], true), '#fff6df', { d: 3, lift: 3, lw: p.lw * 0.6 }); ctx.restore() }
      if (Q.line) { // the line of the mouth: heavier at the corners when shut, thin round an open one
        const lw = Q.lw || 5; if (!open) p.ink(t, lw * (1 + s.pr * 0.12), Q.line, 'both'); else { p.ink(t, lw * 0.82, Q.line, 'both'); p.ink(bt, lw * 0.62, Q.line, 'both') }
        for (const [q, sd] of [[t[0], -1], [t[n], 1]]) if (sm > 0.25) p.ink([[q[0] - sd * 1, q[1] - 5 * sm], [q[0] + sd * 4 * sm, q[1]], [q[0] + sd * 1, q[1] + 5]], lw * 0.6, Q.line, 'both');
      } else if (!open && lips) p.ink(t, 3.4, lips.seam || '#3a1218', 'both');
      if (Q.chinline) { const y = y0 + Hl + th * 1.3 + 15; p.ink(map([[Q.x - W * 0.34, y], [Q.x, y + 5], [Q.x + W * 0.34, y]]), 3, Q.chinline, 'both') }
      return { t, b: bt, W, Hh, y0 };
    };

    // ---------- hands: a palm and real fingers, each with its own reach; below 0 a finger is folded on the palm ----------
    K.hand = (at, rot, side, G) => {
      const z = G.size, T = side < 0 ? 'L' : 'R', c = Math.cos(rot), q = Math.sin(rot), m = (x, y) => { x *= side; const X = x * c - y * q, Y = x * q + y * c; return [at[0] + X, at[1] + Y] }, v = i => s['f' + i + T];
      p.anchor = at; const spr = s['sp' + T], ta = s['ta' + T], nF = G.fingers || 4, idx = nF === 4 ? [1, 2, 3, 4] : nF === 3 ? [1, 2, 3] : [1, 4], wid = G.width || 0.2, opt = { d: 5, lift: 5, lw: p.lw * 0.72, sh: G.shade };
      const finger = (bx, by, a, len, w, col, curl) => { const f0 = len < 0, l = Math.abs(len) * z, dir = f0 ? a + PI : a, L = [], R = [], n = 20, tip = clamp(w * z / (l || 1), 0.16, 0.48); let x = bx * z, y = by * z; for (let i = 0; i <= n; i++) { const u = i / n, aa = dir + curl * u * u, r = w * z * (1 - 0.2 * u) * (u > 1 - tip ? Math.sqrt(Math.max(0, 1 - ((u - 1 + tip) / tip) ** 2)) : 1) * (1 + 0.06 * Math.cos(u * 9)) * (f0 && u < tip ? Math.sqrt(Math.max(0, 1 - ((tip - u) / tip) ** 2)) : 1); L.push([x + Math.cos(aa) * r, y + Math.sin(aa) * r]); R.push([x - Math.cos(aa) * r, y - Math.sin(aa) * r]); x += Math.sin(aa) * l / n; y -= Math.cos(aa) * l / n } p.fill(L.concat(R.reverse()).map(([X, Y]) => m(X, Y)), col, opt) };
      const palm = S(nF === 4 ? '-0.27,0.12 -0.36,-0.3 -0.4,-0.72 -0.22,-0.92 0.08,-0.95 0.34,-0.84 0.39,-0.5 0.3,-0.12 0.24,0.12' : '-0.3,0.12 -0.42,-0.3 -0.44,-0.66 -0.2,-0.86 0.2,-0.86 0.44,-0.66 0.4,-0.3 0.28,0.12').map(([x, y]) => m(x * z, y * z));
      const base = idx.map((k, j) => { const u = idx.length > 1 ? j / (idx.length - 1) : 0.5; return { k, x: lerp(-0.29, 0.29, u), y: -0.76 - 0.13 * Math.sin(PI * (0.15 + 0.7 * u)), a: lerp(-1, 1, u) * (0.07 + spr * 0.2), L: [0, 0.82, 0.94, 0.87, 0.68][k] * (G.long || 1) } });
      const ext = base.filter(b => v(b.k) > 0), fold = base.filter(b => v(b.k) <= 0);
      const thumb = () => { const a = -0.35 - ta * 0.62, l = clamp(v(0), 0.12, 1.15) * 0.72 * (G.thumb || 1); finger(-0.3, -0.26, a, l, wid * 1.16 / 2 * 1.1, G.col, 0.45 * (1 - ta * 0.6)) };
      for (const b of ext) finger(b.x, b.y, b.a, v(b.k) * b.L, wid / 2, G.col, (1 - spr) * 0.16 * (b.x > 0 ? 1 : 0.6));
      const tucked = ta < 0.35 && v(0) < 0.4; if (!tucked) thumb();
      p.fill(palm, G.col, opt);
      for (const b of ext) p.raw(oval(...m(b.x * z, (b.y - 0.03) * z), wid * z * 0.46, wid * z * 0.4, rot), G.col); // no line across the root of a finger
      if (!tucked) p.raw(oval(...m(-0.27 * z, -0.3 * z), wid * z * 0.5, wid * z * 0.56, rot), G.col);
      for (const b of fold) finger(b.x, b.y - 0.13, b.a * 0.3, v(b.k) * b.L * 0.95, wid / 2 * 1.1, G.col, 0);
      if (tucked) finger(-0.3, -0.36, 1.05, 0.56, wid / 2 * 1.16, G.col, 0.3);
      if (G.crease && !fold.length && s['on' + T] > 0.5) { p.ink([m(-0.2 * z, -0.16 * z), m(-0.1 * z, -0.42 * z), m(-0.24 * z, -0.62 * z)], 2.6, G.crease, 'both'); p.ink([m(0.28 * z, -0.5 * z), m(0.05 * z, -0.56 * z), m(-0.1 * z, -0.7 * z)], 2.2, G.crease, 'both') }
    };

    // a limb over cloth of its own colour: a dark rim and a shadow on what lies under it, so the forearm reads without an outline
    K.under = (polys, col, clip, w = 15) => {
      if (!clip || look === 'ink' || look === 'paper' || !polys.length) return; const c = mix(col, '#1a1020', 0.3);
      p.clip(clip, () => { ctx.beginPath(); for (const q of polys) { q.forEach(([x, y], i) => i ? ctx.lineTo(x + 3, y + 5) : ctx.moveTo(x + 3, y + 5)); ctx.closePath() } ctx.lineJoin = 'round'; for (const [k, a] of look === 'flat' ? [[1, 0.62]] : look === 'grain' ? [[1.9, 0.2], [1, 0.45]] : [[2.8, 0.13], [1.9, 0.18], [1, 0.32]]) { ctx.lineWidth = w * k; ctx.strokeStyle = rgba(c, a); ctx.stroke() } });
    };
    // ---------- arms ----------
    K.arm = (side, A) => {
      if (o.heads) return;
      const T = side < 0 ? 'L' : 'R', sh0 = b(side * C.shoulder[0], C.shoulder[1]), L = A.up + A.fore, on = clamp(s['on' + T], 0, 1.1), reach = A.reach || 1;
      const rest = A.rest || {}, R0 = b(side * (C.shoulder[0] + (rest.x === undefined ? 60 : rest.x)), C.shoulder[1] + (rest.y === undefined ? L * 0.96 : rest.y));
      let num = [sh0[0] + side * s['ax' + T] * L * reach, sh0[1] - s['ay' + T] * L * reach]; 
      const pl = s['place' + T], k = s['placek' + T]; if (pl && k > 0) { const P = C.places[pl], q = pl === 'chest' ? b(P[0] * side, P[1]) : h(P[0] * side, P[1], 0.6); num = [lerp(num[0], q[0], k), lerp(num[1], q[1], k)] }
      let W = [lerp(R0[0], num[0], on), lerp(R0[1], num[1], on)]; const tx = side * (W[0] - sh0[0]) / L, u = -(W[1] - sh0[1]) / L, ex = 0.24 + 0.42 * Math.max(0, tx) + 0.55 * Math.max(0, u + 0.1) + (rest.elbow || 0) * (1 - on), ey = Math.max(-0.3, 1 - 1.25 * Math.max(0, u)), el = Math.hypot(ex, ey);
      const E = [sh0[0] + side * ex / el * A.up, sh0[1] + ey / el * A.up], mx = A.fore * 1.16, kn = clamp((on - 0.72) / 0.28) * (s['calm' + T] === undefined ? 1 : s['calm' + T]), mn = A.fore * 0.74 * kn * kn * (3 - 2 * kn), fold = (a, c) => { const d = Math.hypot(a[0] - c[0], a[1] - c[1]), g = d > mx ? mx / d : d < mn ? mn / (d || 1) : 1; return [c[0] + (a[0] - c[0]) * g, c[1] + (a[1] - c[1]) * g] }; W = fold(W, E); // a forearm does not stretch far, and a raised one does not fold away; on its way up it comes at the eye, so the hand never leaps past the elbow
      let rot = side * (lerp(rest.rot === undefined ? PI * 0.96 : rest.rot, s['ar' + T], clamp(on)) + s.wave * (s['on' + T] > 0.5 ? 1 : 0)), R1 = 0, dir = [0, 1];
      const aim = () => { const l = Math.hypot(W[0] - E[0], W[1] - E[1]) || 1; dir = [(W[0] - E[0]) / l, (W[1] - E[1]) / l]; const fa = Math.atan2(dir[0], -dir[1]); let dr = rot - fa; while (dr > PI) dr -= 2 * PI; while (dr < -PI) dr += 2 * PI; const far = lerp(PI, 1.15, clamp(l / A.fore * 1.6 - 0.1)); R1 = fa + clamp(dr, -far, far) }; aim(); // a wrist only bends so far
      const shape = () => { const keep = p.probe, an = p.anchor; p.probe = []; K.hand([W[0] + dir[0] * 4, W[1] + dir[1] * 4], R1, side, A.hand); const q = p.probe; p.probe = keep; p.anchor = an; return q };
      if (o.lim) { // the whole hand stays in the picture: it turns upright, the hand comes in and the elbow folds to follow
        const [l0, t0, l1, b1] = o.lim, low = clamp((on - 0.4) / 0.45), out = () => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const q of shape()) for (const [x, y] of q) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y } return [Math.max(0, l0 + 7 - x0) - Math.max(0, x1 + 7 - l1), Math.max(0, t0 + 7 - y0) - Math.max(0, y1 + 7 - b1) * low] };
        let v = out(); if (v[0] || v[1]) {
          if (s['ta' + T] < 1.2) { rot -= (s['f1' + T] > 0.5 && s['f3' + T] < 0 ? 0.25 : 0.7) * clamp(Math.abs(v[0]) / (A.hand.size * 0.9)) * Math.sin(2 * rot); aim(); v = out() }
          const hang = v[1] < 0 ? clamp((W[1] - E[1]) / 40) * clamp(-v[1] / 20) : 0; // a hanging arm goes up as a whole, its elbow half way
          for (let k = 0; k < 4; k++) { W[0] += v[0]; W[1] += v[1]; const e = fold(E, W), r = A.w[1] / 2; E[0] = clamp(e[0], Math.min(l0 + r, sh0[0]), Math.max(l1 - r, sh0[0])); E[1] = e[1]; if (hang) { E[0] = lerp(E[0], lerp(sh0[0], W[0], 0.5) + side * A.up * 0.16, hang); E[1] = lerp(E[1], lerp(sh0[1], W[1], 0.5), hang) } if (k < 3) aim(); v = out() }
          W[0] += v[0]; W[1] += v[1];
        }
      }
      if (o.probe) o.probe('hand', shape(), { side, on });
      const pts = [], n = 44, q0 = [lerp(sh0[0], E[0], 0.62), lerp(sh0[1], E[1], 0.62)], q1 = [lerp(E[0], W[0], 0.34), lerp(E[1], W[1], 0.34)];
      for (let i = 0; i <= n; i++) { const v = i / n; if (v < 0.38) pts.push([lerp(sh0[0], q0[0], v / 0.38), lerp(sh0[1], q0[1], v / 0.38)]); else if (v < 0.62) { const w = (v - 0.38) / 0.24; pts.push([(1 - w) ** 2 * q0[0] + 2 * w * (1 - w) * E[0] + w * w * q1[0], (1 - w) ** 2 * q0[1] + 2 * w * (1 - w) * E[1] + w * w * q1[1]]) } else { const w = (v - 0.62) / 0.38; pts.push([lerp(q1[0], W[0], w), lerp(q1[1], W[1], w)]) } }
      const X = [], Y = [], wAt = v => v < 0.5 ? lerp(A.w[0], A.w[1], v * 2) : lerp(A.w[1], A.w[2], v * 2 - 1), N = [];
      pts.forEach((q, i) => { const a = pts[Math.max(0, i - 1)], c = pts[Math.min(n, i + 1)], dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy) || 1, w = wAt(i / n) / 2; N.push([dy / l, -dx / l]); X.push([q[0] + dy / l * w, q[1] - dx / l * w]); Y.push([q[0] - dy / l * w, q[1] + dx / l * w]) });
      const cap = [], s0 = pts[0], a0 = Math.atan2(Y[0][1] - s0[1], Y[0][0] - s0[0]); for (let i = 1; i < 18; i++) { const a = a0 + PI * i / 18; cap.push([s0[0] + Math.cos(a) * A.w[0] / 2, s0[1] + Math.sin(a) * A.w[0] / 2]) }
      const wrist = [W[0] + dir[0] * 4, W[1] + dir[1] * 4], dark = A.shade || mix(A.col, C.pal.shade || '#2a1840', 0.4);
      const k0 = Math.round(n * 0.42), fore = X.slice(k0).concat(Y.slice(k0).reverse()); K.under(shape(), dark, K.torso, 11); K.under([fore], dark, K.torso);
      const bend = ((E[0] - sh0[0]) * (W[0] - E[0]) + (E[1] - sh0[1]) * (W[1] - E[1])) / ((Math.hypot(E[0] - sh0[0], E[1] - sh0[1]) * Math.hypot(W[0] - E[0], W[1] - E[1])) || 1), io = { d: A.d || 13, sh: A.shade }; p.anchor = sh0;
      const near = Math.hypot(W[0] - E[0], W[1] - E[1]) < A.fore * 0.5, hand = () => { if (!A.over && !near) { K.hand(wrist, R1, side, A.hand); p.anchor = sh0 } }; if (bend > -0.1) hand(), p.fill(X.concat(Y.slice().reverse(), cap), A.col, io); else { // folded tight: two pieces with a round elbow, the forearm over the upper arm
        const e = n / 2, r = wAt(0.5) / 2, half = (from, way) => { const a = Math.atan2(from[1] - pts[e][1], from[0] - pts[e][0]), q = []; for (let i = 1; i < 18; i++) { const t = a + way * PI * i / 18; q.push([pts[e][0] + Math.cos(t) * r, pts[e][1] + Math.sin(t) * r]) } return q };
        const up = X.slice(0, e + 1).concat(half(X[e], 1), Y.slice(0, e + 1).reverse(), cap), low = X.slice(e).concat(Y.slice(e).reverse(), half(Y[e], 1)); p.fill(up, A.col, io); K.under([low], dark, up); hand(); p.fill(low, A.col, io) }
      if (A.detail && bend > -0.1) A.detail({ X, Y, pts, N, n, W, E, side, dir });
      if (A.cuff) { const w = A.cuff.w / 2, l = A.cuff.l, nn = [dir[1], -dir[0]], o0 = [W[0] - dir[0] * l, W[1] - dir[1] * l], o1 = [W[0] + dir[0] * 7, W[1] + dir[1] * 7], g = (o, k, w1) => ({ x: o[0] + nn[0] * k * w1, y: o[1] + nn[1] * k * w1 }); p.fill(spline([{ ...g(o0, -1, w), c: 1 }, { ...g(o1, -1, w * 1.02), c: 1 }, { x: o1[0] + dir[0] * 5, y: o1[1] + dir[1] * 5 }, { ...g(o1, 1, w * 1.02), c: 1 }, { ...g(o0, 1, w), c: 1 }, { x: o0[0] + dir[0] * 4, y: o0[1] + dir[1] * 4 }], true), A.cuff.col, { d: 6, lift: 5 }); if (A.cuff.rib) for (let i = -2; i <= 2; i++) { const a = g(o0, i / 2.6, w), c = g(o1, i / 2.6, w); p.ink([[a.x + dir[0] * 5, a.y + dir[1] * 5], [c.x, c.y]], 2.6, A.cuff.rib, 'both') } }
      if (!A.over && near) K.hand(wrist, R1, side, A.hand); // pointing at the eye: the hand is in front of its sleeve
      if (A.over) { p.raw(oval(W[0] - dir[0] * 6, W[1] - dir[1] * 6, A.w[2] * 0.47, A.w[2] * 0.5), A.hand.col); K.hand(wrist, R1, side, A.hand); p.raw(oval(W[0] + dir[0] * 3, W[1] + dir[1] * 3, A.w[2] * 0.36, A.w[2] * 0.36), A.hand.col) }
    };
    if (o.probe) p.probe = []; // a test asks for the shapes only
    return K;
  }

  // ---------- the cast ----------
  const CAST = {};

  // Odile: a retired star-map librarian. Tall, narrow, inked with a brush
  CAST.odile = {
    name: 'Odile', line: 'a tall old star-map librarian: a tower of white hair with two pencils in it, round amber glasses, long neck, red shawl', look: 'ink',
    pal: { line: '#231a2b', shade: '#3b2352', lw: 7, back: ['#efe3c8', '#d9482f'] },
    head: { rx: 132, ry: 190, rz: 120, neck: 190, mouth: 92, chin: 166, drop: 26 }, shoulder: [168, 372], places: { chin: [34, 176], brow: [40, -70], chest: [20, 470] },
    draw(K) {
      const { p, s, h, f, b, m, l, sil } = K, skin = '#f3cfae', skD = '#d99f84', hair = '#f1edf2', hrD = '#b7aecb', coat = '#2b3557', red = '#d9482f', L = this.pal.line;
      K.onHead(); const up = (x, y, z) => { const q = h(x, y, z), k = clamp((-y - 150) / 170, 0, 1.2); return [q[0] + s.h2x * 0.4 * k, q[1] + s.h2y * 0.3 * k] };
      // the tower of hair, from the back
      const pen = (x0, y0, x1, y1, c) => { const a = up(x0, y0, -0.4), d = up(x1, y1, -0.4), dx = d[0] - a[0], dy = d[1] - a[1], n = Math.hypot(dx, dy), X = -dy / n * 7, Y = dx / n * 7, t = [a[0] + dx * 0.09, a[1] + dy * 0.09]; p.fill([[t[0] + X, t[1] + Y], [d[0] + X, d[1] + Y], [d[0] - X, d[1] - Y], [t[0] - X, t[1] - Y]], c, { d: 4 }); p.fill([a, [t[0] + X, t[1] + Y], [t[0] - X, t[1] - Y]], '#f0d6a8', { d: 2, lw: 4 }) };
      pen(-150, -322, 84, -196, '#e7a530'); pen(150, -336, -60, -200, '#3f7f86');
      const bun = m('-98,-196 -120,-256 -92,-318 -34,-352 40,-350 98,-314 118,-252 92,-190 0,-168', up, -0.35); p.fill(bun, hair, { sh: hrD, d: 24 });
      p.clip(bun, () => { for (const q of ['-92,-206 -96,-280 -30,-330 50,-318 84,-262 54,-214 0,-214 -30,-250 -2,-284 34,-270', '-60,-190 -74,-236', '30,-180 88,-196 110,-244', '-104,-262 -80,-316 -30,-342']) p.ink(l(q, up, -0.3), 4.6, hrD === '' ? L : '#6d6388', 'both') });
      // neck and shoulders
      K.onBody(); const body = m('-74,262 -120,300 -196,342 -238,420 -246,600 -262,1250 262,1250 246,600 238,420 196,342 120,300 74,262 0,250', b); K.torso = body; p.fill(body, coat, { d: 26 });
      const neck = [...m([[-46, 120], [-50, 190]], (x, y) => h(x, y, -0.1)), ...m([[-62, 268], [-96, 372], [96, 372], [62, 268]], b), ...m([[50, 190], [46, 120]], (x, y) => h(x, y, -0.1))]; p.fill(neck, '#1f2744', { d: 18 });
      p.ink([...l([[-40, 214]], (x, y) => h(x, y, 0.2)), ...l('-30,262 0,272 34,262', b)], 3.4, '#4d5a8a', 'both'); p.ink([...l([[-42, 196]], (x, y) => h(x, y, 0.2)), ...l('-20,236 20,238 44,226', b)], 3.4, '#4d5a8a', 'both');
      // shawl: a big red triangle with a stitched edge
      const sw = K.loose(b, 'b1', 420, 420, 0.8), shawl = m('-86,276! -190,326 -262,420 -276,520! -150,600 -40,690 10,742! 70,676 170,590 276,520! 262,420 190,326 86,276! 44,330 0,352 -44,330', sw); p.fill(shawl, red, { d: 22, lift: 12 });
      p.clip(shawl, () => { const st = l('-262,500 -140,574 -40,654 8,704 62,646 160,566 262,500', sw); p.ink(st, 4, '#f6d9a0', 'none'); for (let i = 0; i < 9; i++) { const u = (i - 4) / 4, x = u * 186, y = 470 + (1 - Math.abs(u)) * 130, q = sw(x, y); for (let a = 0; a < 4; a++) { const an = a * Math.PI / 4; p.ink([[q[0] - Math.cos(an) * 13, q[1] - Math.sin(an) * 13], q, [q[0] + Math.cos(an) * 13, q[1] + Math.sin(an) * 13]], 4, '#f6d9a0', 'both') } } p.ink(l('-150,330 -176,430 -160,520', sw), 4, '#8e2620', 'both'); p.ink(l('150,330 172,420 162,500', sw), 4, '#8e2620', 'both') });
      const br = sw(0, 352); p.fill(K.oval(br[0], br[1] + 6, 23, 27), '#e7a530', { d: 7 }); p.raw(K.oval(br[0] - 6, br[1] - 2, 6, 8), '#fff1c9');
      // head
      K.onHead(); for (const sd of [-1, 1]) { const ear = m(sd < 0 ? K.flip(K.S('104,-20 124,-34 134,-10 124,24 106,34')) : '104,-20 124,-34 134,-10 124,24 106,34', h, -0.1); p.fill(ear, skin, { sh: skD, d: 6 }); const e = K.loose(h, 'h2', 34, 40, 0.5)(sd * 120, 62, -0.1); p.ink([h(sd * 119, 28, -0.1), e], 2.6, L, 'none'); p.fill(K.oval(e[0], e[1] + 6, 8.5, 11), '#3f7f86', { d: 3, lw: 4 }) }
      const face = m('0,-156 62,-142 100,-92 110,-20 105,36 90,86 60,136 26,166 0,171 -26,166 -60,136 -90,86 -105,36 -110,-20 -100,-92 -62,-142', sil); K.outline = face; p.fill(face, skin, { sh: skD, d: 20 });
      p.clip(face, () => { for (const sd of [-1, 1]) { p.raw(m(K.oval(sd * 66, 42, 30, 20), f), K.rgba('#e2735a', 0.3)); p.ink(m([[sd * 92, 46], [sd * 80, 74], [sd * 64, 92]], f), 3.2, '#b9745f', 'both'); for (const [a, c] of [[-12, 16], [-2, 18], [8, 16]]) p.ink(m([[sd * 90, a - 8], [sd * (90 + c * 0.7), a - 12]], f), 2.4, '#b9745f', 'both') } p.ink(l('-34,-98 0,-104 36,-97', f), 2.8, '#c98d74', 'both'); p.ink(l('-22,-82 2,-87 28,-81', f), 2.4, '#c98d74', 'both') });
      // hairline, swept up
      const cap = m('-116,4! -126,-70 -100,-146 -40,-190 40,-190 100,-146 126,-70 116,4! 106,-40 88,-96 46,-124 10,-112! -20,-128 -84,-100 -106,-40', h, 0.18); p.fill(cap, hair, { sh: hrD, d: 14 });
      p.clip(cap, () => { for (const q of ['-112,-30 -108,-96 -60,-160', '-92,-84 -70,-138 -24,-184', '-30,-122 -16,-160 0,-188', '12,-114 24,-150 24,-188', '60,-112 62,-150 44,-184', '98,-74 92,-130 66,-166', '113,-30 112,-84 100,-126']) p.ink(l(q, h, 0.2), 4, '#6d6388', 'both') });
      p.ink(l([[-114, 4], [-121, 30], [-113, 54]], K.loose(h, 'h1', 0, 60, 0.5), 0.1), 2.4, '#6d6388', 'both');
      for (const sd of [-1, 1]) K.eye(sd, { x: 45, y: -10, w: 25, h: 16, iris: 12.5, irisCol: '#4e7f8c', tilt: 0.1, under: 0.72, lash: 7, lashes: [[0.72, 12, 0.5], [0.95, 11, 0.2]], creaseCol: '#b9745f', creaseW: 3.4, crease: 0.5, underCol: '#b9745f', bagCol: '#b9745f' });
      for (const sd of [-1, 1]) K.brow(sd, { x0: 20, x1: 84, y: -52, arch: 13, peak: 1.35, w: 7.5, col: '#8d82a8', lift: 15, turn: 13, ends: 'out' });
      // a long proud nose
      const no = (x, y, z) => f(x, y, z); p.ink([no(-10, -26, 1.02), no(-13, 8, 1.2), no(-19, 34, 1.36), no(-24, 48, 1.42), no(-12, 58, 1.36), no(2, 60, 1.28)], 5, L, 'both'); p.ink([no(10, 54, 1.24), no(19, 45, 1.14), no(15, 34, 1.1)], 4, L, 'both'); p.raw([no(-12, 8, 1.2), no(-2, 10, 1.2), no(4, 44, 1.28), no(-14, 46, 1.36)], K.rgba('#ffffff', 0.35));
      K.mouth({ x: 2, y: 95, w: 40, h: 58, z: 1.04, lips: { w: 7, low: 1.1, upper: '#b23a3c', lower: '#cf5a52', seam: L }, bow: 3, cupid: 4, teeth: 11, inside: '#4a1020', chinline: '#b9745f' });
      // glasses: they sit forward of the face, so they slide more in a turn
      const g = (x, y) => f(x, y, 1.16 - Math.abs(x) / 150 * 0.75); for (const sd of [-1, 1]) { const r = m(K.oval(sd * 47, -6, 41, 40), g); p.clip(r, () => { p.raw(r, K.rgba('#f2b84b', 0.16)); const a = g(sd * 47 - 26, -40), c = g(sd * 47 + 2, 30); p.ink([a, c], 12, 'rgba(255,255,255,.2)', 'none'); p.ink([[a[0] + 18, a[1]], [c[0] + 18, c[1]]], 4, 'rgba(255,255,255,.2)', 'none') }); const ro = m(K.oval(sd * 47, -6, 45, 44), g); p.ctx.beginPath(); for (const pp of [ro, r.slice().reverse()]) { pp.forEach(([x, y], i) => i ? p.ctx.lineTo(x, y) : p.ctx.moveTo(x, y)); p.ctx.closePath() } p.ctx.fillStyle = '#b4641c'; p.ctx.fill(); if (K.look === 'ink') { p.edge(ro, 4); p.edge(r, 2.6) } p.ink([g(sd * 90, -12), h(sd * 112, -16, 0.05)], 6, '#b4641c', 'none') } p.ink([g(-6, -10), g(0, -16), g(6, -10)], 7, '#b4641c', 'none');
      // arms
      const arm = { up: 214, fore: 226, w: [104, 84, 58], col: coat, hand: { size: 104, col: skin, shade: skD, width: 0.185, long: 1.06, crease: '#c98d74' }, cuff: { w: 70, l: 34, col: '#f6ead2' }, rest: { x: -92, y: 352, rot: -1.35, elbow: 0.5 }, detail: a => { p.ink([a.X[21], a.pts[23], a.pts[26]], 4, '#141a31', 'both'); p.ink([a.Y[19], a.pts[21]], 4, '#141a31', 'both') } };
      K.arm(-1, arm); K.arm(1, arm);
      // the shawl lies over the tops of the arms
      K.onBody(); for (const sd of [-1, 1]) { const c = K.S('84,282! 190,322 272,400 292,520 270,566! 214,520 150,440 104,372'), q = (x, y) => { const u = sw(x, y), o = s['on' + (sd < 0 ? 'L' : 'R')] * clamp((y - 400) / 160); return [u[0] + sd * 10 * o, u[1] - 8 * o] }, cp = m(sd < 0 ? K.flip(c) : c, q); p.fill(cp, red, { d: 14, line: false }); const e = sd < 0 ? K.flip(c) : c, ed = l('84,282 190,322 272,400 292,520 270,566! 214,520 150,440 112,384'.split(' ').map(w => w.endsWith('!') ? (+w.slice(0, -1).split(',')[0] * sd) + ',' + w.split(',')[1] : (+w.split(',')[0] * sd) + ',' + w.split(',')[1]).join(' '), q); if (K.look === 'ink') p.ink(ed, 7.5, L, 'in'); p.clip(cp, () => p.ink(l([[sd * 280, 496], [sd * 232, 490], [sd * 168, 420]], q), 4, '#f6d9a0', 'none')) }
    },
  };

  // Bram: a lighthouse baker the size of a door. Flat shapes, no outline
  CAST.bram = {
    name: 'Bram', fit: 0.83, line: 'a giant gentle lighthouse baker: teal knitted hat, rust beard down to his chest, pink nose, yellow oilskin coat', look: 'flat',
    pal: { line: '#3a1d1c', shade: '#4a1d3a', lw: 7, back: ['#9fd0c7', '#f4e3c1'] },
    head: { rx: 160, ry: 190, rz: 120, neck: 176, mouth: 88, chin: 170, drop: 36 }, shoulder: [262, 366], places: { chin: [62, 196], brow: [50, -60], chest: [30, 480] },
    draw(K) {
      const { p, s, h, f, b, m, l, sil, loose } = K, skin = '#f0a98a', skD = '#d67f6c', coat = '#f2b632', ctD = '#cf8420', beard = '#c24f28', bdD = '#983318', hat = '#1f6d74', htD = '#134a56', L = this.pal.line;
      K.onBody(); const body = m('-120,236 -210,270 -318,322 -372,430 -392,640 -410,1250 410,1250 392,640 372,430 318,322 210,270 120,236', b); K.torso = body; p.fill(body, coat, { sh: ctD, d: 34 });
      p.fill(m('-100,240 0,300 100,240 84,420 0,470 -84,420', b), '#23355c', { sh: '#16223f', d: 12 }); for (const y of [330, 366, 402]) p.ink(l([[-84, y], [0, y + 34], [84, y]], b), 12, '#e9e0cc', 'none');
      const coll = '-112,232! -172,256 -214,330 -196,430! -120,410 -54,372 -30,470! -20,400 -70,300'; p.fill(m(coll, b), '#f8c649', { sh: ctD, d: 14, lift: 12 }); p.fill(m(K.flip(K.S(coll)), b), '#f8c649', { sh: ctD, d: 14, lift: 12 });
      p.ink(l('16,470 22,700 26,1250', b), 6, ctD, 'none'); for (const y of [560, 690, 820, 950]) { const q = b(6, y), r = b(66, y + 3); p.ink([b(-40, y - 2), b(66, y + 3)], 7, '#8c4a20', 'none'); p.fill(K.oval(r[0], r[1], 13, 30, 1.5), '#f2e3c5', { d: 6, lift: 5 }); p.raw(K.oval(q[0] - 50, q[1], 8), '#8c4a20') }
      const pk = m('128,700! 268,708! 264,850 200,872 132,846', b); p.fill(pk, '#f8c649', { sh: ctD, d: 10 }); p.ink(l('130,730 200,738 267,735', b), 6, ctD, 'none');
      // head: ears, face
      K.onHead(); for (const sd of [-1, 1]) { const e = m(K.oval(sd * 139, 6, 26, 36, sd * 0.12), h, -0.25); p.fill(e, skin, { sh: skD, d: 8 }); p.ink(l([[sd * 134, -10], [sd * 148, 0], [sd * 138, 20]], h, -0.2), 5, skD, 'both') }
      const face = m('0,-130 92,-118 130,-60 136,14 128,80 80,140 0,160 -80,140 -128,80 -136,14 -130,-60 -92,-118', sil); K.outline = face; p.fill(face, skin, { sh: skD, d: 16 });
      for (const sd of [-1, 1]) { const ck = m(K.oval(sd * 88, 26, 36, 27), f); p.raw(ck, K.rgba('#e2604f', 0.55)); }
      for (const sd of [-1, 1]) K.eye(sd, { x: 47, y: -22, w: 22, h: 19, iris: 11.5, pupil: 11.5, under: 0.8, round: 0.6, lash: 6, lashCol: L, creaseCol: skD, creaseW: 5, crease: 0.55, underCol: skD, underW: 4, bagCol: skD });
      // the beard: the chin part hangs on the jaw and swings a little behind it
      const bf = loose((x, y, z) => f(x, y, z), 'h2', 110, 220, 0.55, 1.3), bz = 0.5;
      const bd = m('-138,-18! -158,60 -168,130 -154,186 -164,220 -128,250 -122,288 -82,296 -58,334 -20,326 4,352 30,324 66,330 86,294 124,284 130,246 164,216 154,180 168,126 158,58 138,-18! 116,34 92,62 40,66 0,62 -40,66 -92,62 -116,34', bf, bz); K.shell = bd; p.fill(bd, beard, { sh: bdD, d: 22, lift: 13 });
      p.clip(bd, () => { for (const q of ['-128,70 -132,140 -110,190', '-92,120 -96,190 -70,246', '-46,170 -50,230 -24,286', '40,172 46,226 26,278', '92,118 98,186 74,240', '130,66 134,132 114,186', '0,190 4,240 2,300']) p.ink(l(q, bf, bz), 9, bdD, 'both') });
      K.mouth({ x: 0, y: 104, w: 52, h: 92, z: 0.95, inside: '#5b1420', tongue: '#e8707a', teeth: 16, gap: 6, gapx: 3, line: '#6d2010', lw: 8, bow: 2 });
      const up = -s.jaw * 5 - s.smile * 5 * (s.smile > 0 ? 1 : 0.5), mo = '0,54! 34,50 84,56 128,84 146,116! 104,116 66,106 34,108 0,86!', mf = (x, y, z) => f(x + s.w * x * 0.12, y + up - Math.abs(x) * 0.0016 * Math.abs(x) * s.smile * 0.35 + (s.pr > 0.4 ? 3 : 0), z); for (const sh of [K.S(mo), K.flip(K.S(mo))]) { const q = m(sh, mf, 1.02); p.fill(q, '#d4612f', { sh: beard, d: 9, lift: 8 }); }
      for (const sd of [-1, 1]) p.ink(l([[sd * 18, 66], [sd * 64, 74], [sd * 110, 100]], mf, 1.04), 6, beard, 'both');
      const nz = m('0,-12 24,-6 42,18 34,44 0,50 -34,44 -42,18 -24,-6', f, 1.3); p.fill(nz, '#ea7f70', { sh: '#cc5a58', d: 12, lift: 8 }); const ng = f(-13, 8, 1.4); p.raw(K.oval(ng[0], ng[1], 9, 6, -0.6), 'rgba(255,255,255,.6)');
      for (const sd of [-1, 1]) K.brow(sd, { x0: 20, x1: 88, y: -58, arch: 7, w: 21, col: beard, lift: 13, turn: 13, block: 1 });
      // knitted hat with a rolled edge
      const ht = (x, y, z) => { const q = h(x, y - 15, z), k = clamp((-y - 120) / 130); return [q[0] + s.h2x * 0.3 * k, q[1] + s.h2y * 0.2 * k] }, dome = m('-138,-78 -144,-150 -112,-222 -42,-262 26,-264 100,-230 142,-154 138,-78', ht, 0.05); p.fill(dome, hat, { sh: htD, d: 24 });
      p.clip(dome, () => { for (let i = -4; i <= 4; i++) p.ink(l([[i * 34, -84], [i * 33, -170], [i * 15, -262]], ht, 0.5 - Math.abs(i) * 0.1), 5, htD, 'both') });
      const top = ht(-8, -268, 0); p.fill(K.scallop(top[0], top[1] - 8, 30, 26, 9, 0.22, 4), '#e8654a', { sh: '#b8402f', d: 9 });
      const band = m('-150,-68! -154,-100 -140,-128 -70,-118 0,-114 70,-118 140,-128 154,-100 150,-68! 72,-62 0,-58 -72,-62', ht, 0.3); p.fill(band, '#2b8a8c', { sh: htD, d: 10, lift: 7 }); p.clip(band, () => { for (let i = -7; i <= 7; i++) p.ink(l([[i * 20, -122], [i * 20.5, -62]], ht, 0.55 - Math.abs(i) * 0.045), 4.5, htD, 'both') });
      const arm = { up: 220, fore: 218, w: [168, 150, 116], col: coat, shade: ctD, d: 20, hand: { size: 132, col: skin, shade: skD, width: 0.25, long: 0.92 }, cuff: { w: 128, l: 40, col: '#f8c649' }, rest: { x: 50, y: 404 }, detail: a => { p.ink([a.X[20], a.pts[22], a.pts[25]], 7, ctD, 'both') } };
      K.arm(-1, arm); K.arm(1, arm);
    },
  };

  // Fennel: a fox who carries the post. Cut from coloured paper
  CAST.fennel = {
    name: 'Fennel', line: 'a fox who carries the post, cut from coloured paper: tall ears, a tilted postal cap, striped scarf, moss green jacket with a letter', look: 'paper',
    pal: { line: '#2a1a1e', shade: '#4a1b22', lw: 6, back: ['#f1d9b5', '#7fb3a6'] },
    head: { rx: 170, ry: 170, rz: 112, neck: 150, down: 52, mouth: 80, chin: 134, drop: 26, sil: 0.4 }, shoulder: [170, 318], places: { chin: [40, 150], brow: [52, -50], chest: [24, 430] },
    draw(K) {
      const { p, s, h, f, b, m, l, sil, loose } = K, fur = '#e0642a', dk = '#b8431c', cream = '#fbead0', navy = '#27365c', green = '#4f7a4b', L = this.pal.line;
      // tail behind
      K.onBody(); const tl = loose(b, 'b1', 0, 1, 1.1, 0.01); p.fill(m('190,900 300,860 372,740 366,600 320,500! 420,560 470,690 452,850 360,980 210,1040', tl), fur, { lift: 12 }); p.fill(m('320,500! 420,560 452,632! 420,622 404,650 378,620 350,640 356,574', tl), cream, { lift: 5 });
      const body = m('-70,214 -150,256 -212,320 -236,440 -236,640 -250,1250 250,1250 236,640 236,440 212,320 150,256 70,214', b); K.torso = body; p.fill(body, green, { lift: 12 });
      p.fill(m('-10,300! 22,300! 28,1250! -16,1250!', b), '#3d6340', { lift: 4 }); for (const y of [470, 590, 710, 830]) { const q = b(6, y); p.fill(K.oval(q[0], q[1], 13), '#e9b949', { lift: 4 }) }
      const strap = m('-176,270! -138,262! 226,820! 220,890!', b); p.fill(strap, '#7a4527', { lift: 7 }); p.ink(l('-150,276 60,580 214,842', b), 2.6, '#d9a06b', 'none');
      p.fill(m('158,792! 330,764! 352,960 338,984 190,1008 170,990', b), '#8a5030', { lift: 11 }); p.fill(m('152,788! 334,758! 344,856 250,906 166,880', b), '#7a4527', { lift: 6 }); const bk = b(250, 888); p.fill(K.oval(bk[0], bk[1], 12, 15), '#e9b949', { lift: 3 });
      p.fill(m('84,474! 190,462! 196,560! 92,574!', K.b), '#fff5e0', { lift: 5 }); p.ink(l('86,476 142,524 190,464', b), 3, '#c9a77a', 'none'); const wx = b(140, 530); p.fill(K.oval(wx[0], wx[1], 11), '#c93a35', { lift: 2 }); p.fill(m('72,520! 206,506! 212,640 142,660 78,640', b), '#5d8c57', { lift: 6 });
      const rf = (x, y) => { const q = b(x, y), n = h(x, y - 52, 0), k = clamp((262 - y) / 90); return [K.lerp(q[0], n[0], k), K.lerp(q[1], n[1], k)] }; p.fill(m('-96,150 -120,214! -98,222 -110,280! -60,270 0,280 60,270 110,280! 98,222 120,214! 96,150', rf), fur, { lift: 7 }); p.fill(m('-50,160 -62,236! -30,240 0,262! 30,240 62,236! 50,160', rf), cream, { lift: 5 });
      // ears: they trail the head
      K.onHead(); for (const sd of [-1, 1]) { const er = loose((x, y, z) => { const q = h(x, y, z); return [q[0], q[1]] }, 'h2', 0, 1, 0, 1), ear = (x, y, z) => { const k = Math.pow(clamp((-y - 80) / 210, 0, 1.2), 1.5), dr = (s.inner > 0 ? s.inner : 0) * 46 * k + Math.max(0, -s.raiseL) * 20 * k - Math.max(0, s.raiseL) * 8 * k, q = er(x * (1 + dr * 0.004), y + dr * 0.9, z); return [q[0] + s.h2x * 1.1 * k + sd * s.h2y * 0.5 * k, q[1] + s.h2y * 0.5 * k] };
        const sh = K.S('36,-96 66,-186 118,-292! 152,-196 158,-60 110,-40'), inn = K.S('70,-104 84,-180 116,-256! 136,-180 138,-84 108,-70'), tip = K.S('94,-244 118,-292! 138,-236 124,-244 116,-228 106,-244'); p.fill(m(sd < 0 ? K.flip(sh) : sh, ear, -0.3), fur, { lift: 9 }); p.fill(m(sd < 0 ? K.flip(inn) : inn, ear, -0.2), '#5b2530', { lift: 5 }); p.fill(m(sd < 0 ? K.flip(tip) : tip, ear, -0.16), '#3a2230', { lift: 3 }) }
      const head = m('0,-128 76,-118 128,-64 150,-4 196,42! 160,50 172,86! 130,84 84,118 40,138 0,142 -40,138 -84,118 -130,84 -172,86! -160,50 -196,42! -150,-4 -128,-64 -76,-118', sil); p.fill(head, fur, { lift: 14 });
      // cream cheeks and brow marks
      for (const sd of [-1, 1]) { const ck = K.S('18,30 46,-2 92,6 130,20 170,52! 140,56 150,84! 112,78 78,106 36,128 8,128'); p.fill(m(sd < 0 ? K.flip(ck) : ck, f, 0.62), cream, { lift: 6 }) }
      p.fill(m('0,-112 20,-60 16,10 0,26 -16,10 -20,-60', f, 0.95), dk, { lift: 3 });
      for (const sd of [-1, 1]) K.eye(sd, { x: 62, y: -18, w: 31, h: 25, iris: 17, irisCol: '#d99a1f', tilt: 0.42, under: 0.62, round: 0.8, lash: 7, lashCol: L, liner: '#3a2230', skew: 0.1 });
      for (const sd of [-1, 1]) K.brow(sd, { x0: 34, x1: 86, y: -70, arch: 10, rise: 4, inn: 12, w: 15, col: '#8f2f14', lift: 17, turn: 15, block: 1 });
      // muzzle
      const mz = m('0,14 34,26 58,60 60,92 34,118 0,124 -34,118 -60,92 -58,60 -34,26', f, 1.28); p.fill(mz, '#fff6e4', { lift: 9 });
      const mq = K.mouth({ x: 0, y: 84, w: 46, h: 72, z: 1.34, inside: '#6a1c28', tongue: '#ea7d80', teeth: 10, line: L, lw: 5, bow: 5, sm: 0.35 });
      p.ink([h(0, 62, 1.5), [mq.t[11][0], mq.t[11][1]]], 4.4, L, 'none');
      p.fill(m('0,30 22,32 27,46 12,62 0,66 -12,62 -27,46 -22,32', f, 1.62), '#33202c', { lift: 5 }); const ng = f(-8, 40, 1.66); p.raw(K.oval(ng[0], ng[1], 7, 4, -0.3), 'rgba(255,255,255,.6)');
      for (const sd of [-1, 1]) for (const [dx, dy] of [[34, 58], [44, 66], [33, 70]]) { const q = f(sd * dx, dy, 1.3); p.raw(K.oval(q[0], q[1], 2.6), '#8a5a44') }
      // the cap sits between the ears, a little to one side
      const cp = (x, y, z) => { const c = 0.14, X = x * Math.cos(c) - y * Math.sin(c), Y = x * Math.sin(c) + y * Math.cos(c); return h(X * 0.96 - 16, Y * 0.96 - s.h2y * 0.25 - 24, z) }; p.fill(m('-74,-112 -92,-158 -70,-186 0,-196 72,-184 92,-156 74,-112 0,-100', cp, 0.5), navy, { lift: 9 }); p.fill(m('-78,-128 0,-116 78,-128 74,-104 0,-92 -74,-104', cp, 0.72), '#c93a35', { lift: 4 }); p.fill(m('-70,-106 0,-94 70,-106 54,-74 0,-62 -54,-74', cp, 1.15), '#17223f', { lift: 7 }); const bd = cp(0, -146, 0.9); p.fill(K.oval(bd[0], bd[1], 15), '#e9b949', { lift: 4 }); p.ink([[bd[0] - 7, bd[1] - 4], [bd[0], bd[1] + 3], [bd[0] + 7, bd[1] - 4]], 3, '#7a4527', 'none');
      // scarf
      K.onBody(); const sc = loose(b, 'b1', 300, 320, 1.5), tail = m('-96,264 -40,276 -48,420 -66,560! -82,548! -100,566! -116,550! -136,562! -124,420', sc); p.fill(tail, '#e9b949', { lift: 9 }); p.clip(tail, () => { for (const y of [330, 400, 470, 528]) p.ink(l([[-150, y - 6], [-84, y + 4], [-30, y]], sc), 22, '#c93a35', 'none') });
      const wrap = m('-118,196 -60,222 0,230 60,222 118,196 134,236 108,276 40,300 -40,300 -108,276 -134,236', (x, y) => { const q = b(x, y), n = h(x, y, 0.2), k = clamp((250 - y) / 80) * 0.5; return [K.lerp(q[0], n[0], k), K.lerp(q[1], n[1], k)] }); p.fill(wrap, '#e9b949', { lift: 10 }); p.clip(wrap, () => { for (const x of [-100, -50, 0, 50, 100]) p.ink(l([[x + 14, 190], [x, 250], [x - 12, 310]], b), 20, '#c93a35', 'none') });
      const arm = { up: 186, fore: 180, w: [96, 84, 70], col: '#5d8c57', hand: { size: 92, col: '#3a2230', shade: '#22131c', width: 0.28, long: 0.82, fingers: 3 }, cuff: { w: 82, l: 26, col: '#e9b949' }, rest: { x: 36, y: 344 } };
      K.arm(-1, arm); K.arm(1, arm);
    },
  };

  // Wren: a radio host. Big shapes with printed grain in the shadows
  CAST.wren = {
    name: 'Wren', line: 'a young radio host in printed grain: a great cloud of curls, gold hoops, mustard roll-neck, cobalt blazer', look: 'grain',
    pal: { line: '#2a1426', shade: '#2a0f3a', lw: 6, back: ['#f3b7a2', '#f7e2c6'] },
    head: { rx: 134, ry: 184, rz: 116, neck: 178, mouth: 88, chin: 158, drop: 28 }, shoulder: [188, 338], places: { chin: [36, 168], brow: [46, -64], chest: [20, 450] },
    draw(K) {
      const { p, s, h, f, b, m, l, sil, loose } = K, skin = '#9a5a3c', skD = '#6b3230', skL = '#c07a52', hair = '#33204a', hL = '#6b4790', must = '#e6a92c', cob = '#2f55c8', L = this.pal.line;
      K.onHead(); const hb = (x, y, z) => { const q = h(x, y, z), k = Math.pow(clamp(Math.hypot(x, y + 60) / 250, 0, 1.2), 1.6); return [q[0] + s.h1x * 0.42 * k, q[1] + s.h1y * 0.35 * k] };
      const cloud = m(K.scallop(0, -62, 222, 206, 19, 0.11, 12), hb, -0.35); p.fill(cloud, hair, { sh: '#1a0e2c', d: 34 });
      p.clip(cloud, () => { const R = M.rng(5); for (let i = 0; i < 30; i++) { const a = R() * 6.28, r = 122 + R() * 92, x = Math.cos(a) * r, y = -62 + Math.sin(a) * r * 0.94, q = 14 + R() * 13, t = R() * 6.28; p.ink(l(Array.from({ length: 12 }, (_, j) => [x + Math.cos(t + j * 0.42) * q * (1 - j * 0.045), y + Math.sin(t + j * 0.42) * q * (1 - j * 0.045)]), hb, -0.2), 4.4, x - y > 60 ? '#4d3169' : hL, 'both') } });
      // blazer and roll-neck
      K.onBody(); p.fill(m('-84,252 -160,276 -224,322 -258,420 -264,620 -282,1250 282,1250 264,620 258,420 224,322 160,276 84,252', b), cob, { sh: '#1c2f86', d: 26 });
      p.fill(m('-78,250! 78,250! 60,420 14,640! -14,640! -60,420', b), must, { sh: '#b06a1c', d: 14 });
      const neck = [...m([[-50, 112], [-54, 172]], (x, y) => h(x, y, -0.15)), ...m([[-60, 250], [60, 250]], b), ...m([[54, 172], [50, 112]], (x, y) => h(x, y, -0.15))]; p.fill(neck, '#83483a', { sh: skD, d: 14, dir: [1, 0.2] });
      const roll = m('-66,196 0,212 66,196 76,232 72,272 0,290 -72,272 -76,232', (x, y) => { const q = b(x, y), n = h(x, y, 0.15), k = clamp((262 - y) / 70) * 0.6; return [K.lerp(q[0], n[0], k), K.lerp(q[1], n[1], k)] }); p.fill(roll, '#f0bb45', { sh: '#b06a1c', d: 12 }); p.clip(roll, () => { for (let i = -4; i <= 4; i++) p.ink(l([[i * 16, 200], [i * 16.6, 286]], b), 3.4, '#c98522', 'both') });
      const lap = '-80,246! -134,272 -170,344! -128,352! -150,392! -90,520 -12,650! -34,470 -62,350'; for (const sh of [K.S(lap), K.flip(K.S(lap))]) p.fill(m(sh, b), '#3f69e0', { sh: '#2443a8', d: 12 });
      const bt = b(4, 690); p.fill(K.oval(bt[0], bt[1], 12), '#f3d9a4', { d: 4 }); p.ink(l('0,652 6,820 8,1250', b), 4, '#1c2f86', 'both'); const pin = b(-128, 452); p.fill(K.oval(pin[0], pin[1], 15), '#f26b4e', { d: 5 }); p.ink([[pin[0] - 6, pin[1]], [pin[0], pin[1] - 6], [pin[0] + 6, pin[1]]], 3, '#fff0d8', 'none');
      // hoops hang from the ears on their own spring
      K.onHead(); for (const sd of [-1, 1]) { p.fill(m(K.oval(sd * 116, 8, 15, 25), h, -0.2), skin, { sh: skD, d: 6 }); const a = h(sd * 119, 32, -0.15), sw = s.h1x * 0.011, cx = a[0] + Math.sin(-sw) * -30, cy = a[1] + 33; const o = K.oval(cx, cy, 25 * Math.max(0.45, 1 - Math.abs(s.yaw + sd * 0.3) * 0.7), 33, -sw), i = K.oval(cx, cy, 25 * Math.max(0.45, 1 - Math.abs(s.yaw + sd * 0.3) * 0.7) - 6, 27, -sw).reverse(); p.ctx.beginPath(); for (const q of [o, i]) { q.forEach(([x, y], j) => j ? p.ctx.lineTo(x, y) : p.ctx.moveTo(x, y)); p.ctx.closePath() } p.ctx.fillStyle = '#e9b13a'; p.ctx.fill(); p.ink(o.slice(18, 30), 3, '#fff0b8', 'both') }
      const face = m('0,-150 64,-138 106,-88 117,-16 112,44 92,96 54,142 0,160 -54,142 -92,96 -112,44 -117,-16 -106,-88 -64,-138', sil); K.outline = face; p.fill(face, skin, { sh: '#7c4133', d: 15, dir: [1, 0.22] });
      p.clip(face, () => { for (const sd of [-1, 1]) p.grain(m(K.oval(sd * 68, 44, 34, 24), f), '#e0604a', 0.3); p.raw(m('-30,-118 10,-128 40,-112 22,-70 -8,-64 -34,-84', f), K.rgba(skL, 0.35)); p.raw(m(K.oval(0, 138, 22, 9), f), K.rgba(skL, 0.45)); p.grain(m('-150,-190 150,-190 150,-70 100,-60 60,-96 0,-106 -60,-96 -100,-60 -150,-70', h, 0.8), '#3d1630', 0.3) });
      for (const sd of [-1, 1]) K.eye(sd, { x: 47, y: -8, w: 30, h: 21, iris: 15, irisCol: '#5a2c18', pupil: 8.5, tilt: 0.24, under: 0.6, round: 0.78, lash: 8.5, lashes: [[0.55, 15, 0.95], [0.78, 18, 0.62], [0.97, 17, 0.32]], creaseCol: skD, creaseW: 3.6, crease: 0.4, underCol: skD, underW: 2.6, bagCol: skD, skew: 0.12 });
      for (const sd of [-1, 1]) K.brow(sd, { x0: 19, x1: 88, y: -50, arch: 12, peak: 1.25, rise: 0, inn: 13, w: 12, col: '#24122c', lift: 17, turn: 13, ends: 'out' });
      p.raw(m('-9,-20 5,-22 8,26 -6,30', f, 1.16), K.rgba(skL, 0.5)); p.ink([f(-26, 44, 1.02), f(-25, 32, 1.1), f(-16, 30, 1.2)], 4, skD, 'both'); p.ink([f(26, 44, 1.02), f(25, 32, 1.1), f(16, 30, 1.2)], 4, skD, 'both'); p.ink([f(-17, 47, 1.14), f(-8, 45, 1.22), f(0, 51, 1.26), f(8, 45, 1.22), f(17, 47, 1.14)], 4.6, '#4a1d22', 'both'); p.raw(m(K.oval(-4, 32, 9, 7), f, 1.28), K.rgba('#e2a074', 0.75));
      K.mouth({ x: 0, y: 92, w: 46, h: 64, z: 1.05, lips: { w: 12.5, low: 1.15, upper: '#a1343d', lower: '#c9505a', seam: '#3a0f1a', shine: 'rgba(255,214,196,.55)' }, bow: 4, cupid: 6, teeth: 14, inside: '#43101e' });
      // curls over the forehead
      { const R = M.rng(9), dots = []; for (let i = 0; i <= 12; i++) { const u = -1 + i / 6, x = u * 122, y = -126 + 92 * Math.pow(Math.abs(u), 2.4), r = 27 + R() * 9; dots.push([x, y - 8, r, R() * 6]) } for (let i = 0; i <= 8; i++) { const u = -1 + i / 4; dots.unshift([u * 108, -166 + 44 * u * u, 40, R() * 6]) }
        for (const [x, y, r] of dots) { const q = hb(x, y, 0.42); p.raw(K.oval(q[0], q[1], r, r * 0.94), hair) } dots.forEach(([x, y, r, t], i) => { const q = r * 0.62; p.ink(l(Array.from({ length: 12 }, (_, j) => [x + Math.cos(t + j * 0.42) * q * (1 - j * 0.05), y + Math.sin(t + j * 0.42) * q * (1 - j * 0.05)]), hb, 0.44), 4.2, i % 3 ? hL : '#8a63ad', 'both') }) }
      const arm = { up: 196, fore: 198, w: [112, 92, 72], col: cob, shade: '#1c2f86', d: 15, hand: { size: 104, col: skin, shade: skD, width: 0.2, long: 1.02, crease: skD }, cuff: { w: 76, l: 18, col: must }, rest: { x: 34, y: 372 }, detail: a => { p.ink([a.X[20], a.pts[22], a.pts[25]], 4.5, '#1c2f86', 'both') } };
      K.arm(-1, arm); K.arm(1, arm);
    },
  };

  // Moss: a pond creature. One soft body, no neck
  CAST.moss = {
    name: 'Moss', fit: 0.92, line: 'a soft pond creature: one round teal body, long lop ears, two mushrooms growing on its head, sleepy lids, two lower fangs', look: 'soft',
    pal: { line: '#12383c', shade: '#0d3a4a', lw: 7, back: ['#f6c9a8', '#fbe9cf'] },
    head: { rx: 215, ry: 230, rz: 130, neck: 240, mouth: 92, chin: 200, drop: 34, sil: 0.2 }, shoulder: [214, 356], places: { chin: [70, 150], brow: [70, -84], chest: [30, 420] },
    draw(K) {
      const { p, s, h, f, b, m, l, loose } = K, teal = '#3f9d94', dk = '#216a70', belly = '#e4eeb0', coral = '#f0785f', L = this.pal.line;
      const sk = (x, y, z) => { const a = h(x, y, z === undefined ? 0 : z), c = b(x, y), k = clamp((y - 60) / 260), e = k * k * (3 - 2 * k), j = K.bump(y, 150, 90) * s.jaw * 12; return [K.lerp(a[0], c[0], e), K.lerp(a[1], c[1], e) + j] };
      K.onHead();
      // ears behind, long and heavy
      for (const sd of [-1, 1]) { const er = (x, y, z) => { const q = h(x, y, z), d = clamp((Math.abs(x) - 150) / 180, 0, 1.3), k = Math.pow(d, 1.25), dr = -Math.max(0, (sd < 0 ? s.raiseL : s.raiseR)) * 42 * k + Math.max(0, s.inner) * 26 * k; return [q[0] + s.h3x * 1.15 * k, q[1] + s.h3y * 1.2 * k + dr - s.h3x * sd * 0.3 * k] }, e = K.S('120,-176 190,-196 270,-160 330,-70 352,40 330,130 290,140 262,60 226,-30 160,-80'), i = K.S('186,-160 256,-134 306,-56 322,40 310,96 286,50 250,-42 200,-104'); p.fill(m(sd < 0 ? K.flip(e) : e, er, -0.5), '#348a85', { sh: dk, d: 18 }); p.fill(m(sd < 0 ? K.flip(i) : i, er, -0.45), coral, { sh: '#c24c4c', d: 10 }) }
      // mushrooms
      const sh = (x, y, n, sc, ro) => { const sw = s.h2x * 0.5, mp = (u, v) => { const k = clamp(-v / 80, 0, 1.2), X = (u * Math.cos(ro) - v * Math.sin(ro)) * sc, Y = (u * Math.sin(ro) + v * Math.cos(ro)) * sc, q = h(x + X, y + Y, -0.05); return [q[0] + sw * k, q[1]] }; p.fill(m('-13,14 -10,-30 -13,-62 13,-62 11,-30 15,14', mp), '#f7ead2', { sh: '#d3b493', d: 7 }); p.fill(m('-56,-52 -50,-84 -20,-110 18,-110 50,-84 56,-52 0,-42', mp), coral, { sh: '#b8413f', d: 11 }); for (const [u, v, r] of [[-26, -78, 9], [6, -94, 10], [30, -70, 8], [-4, -64, 6]]) p.raw(m(K.oval(u, v, r, r * 0.8), mp), '#fff0dc') };
      sh(-66, -208, 'a', 1.1, -0.22); sh(-6, -222, 'b', 0.72, 0.16);
      const bodyS = K.o.heads ? '0,-226 96,-212 168,-150 200,-56 206,40 196,120 158,186 92,226 0,238 -92,226 -158,186 -196,120 -206,40 -200,-56 -168,-150 -96,-212' : '0,-226 96,-212 168,-150 200,-56 206,50 232,180 288,330 322,520 336,760 344,1250 -344,1250 -336,760 -322,520 -288,330 -232,180 -206,50 -200,-56 -168,-150 -96,-212', body = m(bodyS, sk); K.torso = K.outline = body; p.fill(body, teal, { sh: dk, d: 46 });
      p.clip(body, () => { p.raw(m('0,262 120,300 190,430 214,640 214,1250 -214,1250 -214,640 -190,430 -120,300', b), belly); p.fill(m('0,252 120,296 190,430 214,640 214,1250 -214,1250 -214,640 -190,430 -120,296', b), belly, { sh: '#a9c27e', d: 22, lw: 4 }); for (const y of [400, 500, 610, 730, 860]) p.ink(l([[-150, y], [0, y + 20], [150, y]], b), 5, '#bfd08c', 'both');
        for (const [x, y, r] of [[-150, -120, 20], [-176, -70, 12], [-112, -168, 11], [152, 150, 18], [184, 196, 12], [-198, 120, 14], [-244, 300, 22], [262, 360, 20], [250, 430, 11], [-272, 420, 12]]) p.raw(m(K.oval(x, y, r, r * 0.86), sk, 0.4), K.rgba(dk, 0.55)) });
      const fr = [[118, -202], [128, -232], [144, -196], [164, -216], [162, -176]]; for (const sd of [1]) p.ink(m([[112, -198], [132, -226], [156, -232]], h, 0), 10, teal, 'out'), p.ink(m([[128, -190], [156, -208], [182, -206]], h, 0), 9, teal, 'out');
      for (const sd of [-1, 1]) p.raw(m(K.oval(sd * 138, 46, 34, 21), f, 0.6), '#d58a70');
      K.eye(-1, { x: 82, y: -56, w: 63, h: 66, iris: 35, irisCol: '#e8a72c', pupil: 18, lid: 0.86, under: 0.94, round: 0.52, pow: 2, lash: 7, lidCol: '#348a85' });
      K.eye(1, { x: 82, y: -50, w: 54, h: 57, iris: 32, irisCol: '#e8a72c', pupil: 16.5, lid: 0.82, under: 0.94, round: 0.52, pow: 2, lash: 7, lidCol: '#348a85' });
      for (const sd of [-1, 1]) K.brow(sd, { x0: 36, x1: 112, y: sd < 0 ? -150 : -138, arch: 12, w: 18, inn: 5, col: dk, lift: 19, turn: 18, block: 1 });
      for (const sd of [-1, 1]) { const q = f(sd * 14, 34, 1.02); p.raw(K.oval(q[0], q[1], 6, 8, sd * 0.4), dk) }
      K.mouth({ x: 0, y: 92, w: 104, h: 104, z: 0.92, inside: '#6d1f35', tongue: '#f2838a', teeth: 0.1, line: L, lw: 8, bow: 3, snag: [[-0.52, 12, 25], [0.6, 10, 20]], bend: 3 });
      const arm = { up: 150, fore: 150, w: [112, 96, 84], col: teal, shade: dk, d: 18, hand: { size: 104, col: '#3f9d94', shade: dk, width: 0.36, long: 0.66, fingers: 3, thumb: 0.9 }, rest: { x: 62, y: 262 }, reach: 1.12, over: 1 };
      K.arm(-1, arm); K.arm(1, arm);
    },
  };

  // ---------- one character on the canvas ----------
  // at: { x, y, k }: where the middle of the face goes and the size of a unit in pixels
  function drawCast(ctx, id, s, look, at, mk, o = {}) { const C = CAST[id]; o = { lim: at.lim, ...o }; ctx.save(); ctx.setTransform(at.k, 0, 0, at.k, at.x, at.y); C.draw(kit(ctx, C, s, look || C.look, at.k, mk, o)); ctx.restore() }
  // the frame: a half figure, cut by the bottom edge
  function place(W, H, n = 1, i = 0, fit = 1) { const w = W / n, k = (n === 1 ? Math.min(W / 900, H / 940) : Math.min(W / 1380, H / 900)) * fit, bottom = Math.min((n === 1 ? 1000 : 960) / fit, H / k - 345); const x = W * (n === 1 ? 0.5 : i ? 0.735 : 0.265), y = H - bottom * k, side = (Math.min(x, W - x) - 0.03 * W) / k; return { k, x, y, lim: [-side, (0.03 * H - y) / k, side, (0.97 * H - y) / k] } } // lim: where a hand may go, 3% inside the frame
  // the set behind it: a plain wall, one big shape and a little printed grain. Still, so the eye stays on the actor
  function backdrop(ctx, W, H, cols, mk, at) {
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, mix(cols[0], '#ffffff', 0.1)); g.addColorStop(1, mix(cols[0], '#3a2040', 0.1)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    for (const a of at) { ctx.fillStyle = cols[1]; ctx.beginPath(); ctx.arc(a.x + a.k * 26, a.y - a.k * 10, a.k * 372, 0, 7); ctx.fill(); ctx.lineWidth = a.k * 4; ctx.strokeStyle = rgba(mix(cols[1], cols[0], 0.5), 0.9); ctx.beginPath(); ctx.arc(a.x + a.k * 26, a.y - a.k * 10, a.k * 398, 0, 7); ctx.stroke() }
    ctx.fillStyle = ctx.createPattern(tile(mk, rgba('#2a1830', 0.1), 0.2), 'repeat'); ctx.fillRect(0, 0, W, H); ctx.restore();
  }
  return { CAST, LOOKS, drawCast, place, backdrop, painter, kit, S, oval, mix, rgba, spline };
}
