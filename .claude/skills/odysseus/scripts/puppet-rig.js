import './oops.js'; // plain-English errors
// The maker's own art as a puppet, for puppet.mjs: a folder of layers, or one flat drawing. puppetRig() is one
// self-contained function whose source text goes into the film page. Every picture becomes a fine mesh that a small
// WebGL program draws, so a turn of the head bends the art over a rounded head instead of sliding it.
// One flat drawing: the mesh is slit along the mouth line; the lower lip and the jaw move down, the upper lip a little
// up, and the gap shows a drawn inside (dark, teeth, tongue). The lids are painted in the colour of the skin around
// each eye and come down with a lash line. The head tilts and turns a little about the neck; loose edges trail.
// Our own code; the idea of soft influence regions around a mouth line and eye shapes is credited in puppet.mjs.
export function puppetRig(M, D, mascot) {
  const { clamp, lerp } = M, sm = k => { k = clamp(k); return k * k * (3 - 2 * k) };
  const image = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(Error('a picture of the rig could not be read')); i.src = src });
  // a tiny mesh drawer: one program, textures kept by name
  function mesher(W, H) {
    const c = document.createElement('canvas'); c.width = W; c.height = H; const gl = c.getContext('webgl', { alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: true }); if (!gl) throw Error('a rig made from pictures needs a browser with WebGL; the ready cast does not');
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x }, pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 p,u;varying vec2 v;uniform vec2 s;void main(){v=u;gl_Position=vec4(p.x/s.x*2.-1.,1.-p.y/s.y*2.,0.,1.);}')); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, 'precision mediump float;varying vec2 v;uniform sampler2D t;uniform float a;void main(){gl_FragColor=texture2D(t,v)*a;}')); gl.linkProgram(pr); gl.useProgram(pr);
    const bp = gl.createBuffer(), bi = gl.createBuffer(), P = gl.getAttribLocation(pr, 'p'), U = gl.getAttribLocation(pr, 'u'); gl.uniform2f(gl.getUniformLocation(pr, 's'), W, H); const A = gl.getUniformLocation(pr, 'a'); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.viewport(0, 0, W, H); const tex = new Map();
    const texture = (id, img) => { if (tex.has(id)) return tex.get(id); const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v); tex.set(id, t); return t };
    return { c, clear() { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT) }, draw(id, img, verts, idx, alpha = 1) { gl.bindTexture(gl.TEXTURE_2D, texture(id, img)); gl.bindBuffer(gl.ARRAY_BUFFER, bp); gl.bufferData(gl.ARRAY_BUFFER, verts, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(P); gl.vertexAttribPointer(P, 2, gl.FLOAT, false, 16, 0); gl.enableVertexAttribArray(U); gl.vertexAttribPointer(U, 2, gl.FLOAT, false, 16, 8); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bi); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.DYNAMIC_DRAW); gl.uniform1f(A, alpha); gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0); gl.flush() } };
  }
  const pixels = (img, w, h, max = 900) => { const k = Math.min(1, max / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, c.width, c.height); return { d: g.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height, k } };
  const hex = a => '#' + a.slice(0, 3).map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
  const median = list => { if (!list.length) return [200, 160, 140]; const s = list.slice().sort((a, b) => a[0] + a[1] + a[2] - b[0] - b[1] - b[2]); return s[s.length >> 1] };
  const bend = (P, n, s, w, pw = 1.5) => [s[n + 'x'] * w ** pw, s[n + 'y'] * w ** pw * 0.6];

  async function load(rig, W, H) {
    if (rig.kind === 'outline') return Object.assign(await mascot.load(rig, W, H), { gl: mesher(W, H), inside });
    const R = { rig, W, H, gl: mesher(W, H) };
    if (rig.kind === 'drawing') {
      const [iw, ih] = rig.size, img = await image(rig.src), px = pixels(img, iw, ih), at = (x, y) => { const i = (clamp(Math.round(y * px.k), 0, px.h - 1) * px.w + clamp(Math.round(x * px.k), 0, px.w - 1)) * 4; return [px.d[i], px.d[i + 1], px.d[i + 2], px.d[i + 3]] };
      R.img = img; R.opaque = [[2, 2], [iw - 3, 2], [2, ih * 0.3], [iw - 3, ih * 0.3]].every(([x, y]) => at(x, y)[3] > 240); R.corner = hex(median([[2, 2], [iw - 3, 2], [iw * 0.5, 2], [2, ih * 0.2], [iw - 3, ih * 0.2]].map(q => at(...q))));
      // the skin just outside each eye, top and bottom, and the darkest line in the eye
      R.eyes = rig.eyes.map(([x, y, w, h]) => { const ring = k => { const out = []; for (let i = 0; i < 24; i++) { const a = Math.PI * (k > 0 ? 0.2 + 0.6 * i / 23 : -0.8 + 0.6 * i / 23); out.push(at(x + w / 2 + Math.cos(a) * w * 0.6, y + h / 2 + Math.sin(a) * h * 0.72)) } return out.filter(c => c[3] > 200) }; const bright = l => { const s = l.slice().sort((a, b) => b[0] + b[1] + b[2] - a[0] - a[1] - a[2]); return s[Math.floor(s.length * 0.35)] || [220, 180, 160] }; let dk = [255, 255, 255]; for (let i = 0; i < 20; i++) for (let j = 0; j < 12; j++) { const c = at(x + w * i / 19, y + h * j / 11); if (c[3] > 200 && c[0] + c[1] + c[2] < dk[0] + dk[1] + dk[2]) dk = c } const lo = bright(ring(1)), hi = bright(ring(-1)); return { hi: hex(hi), lo: hex(lo), mid: hex(hi.map((v, i) => (v + lo[i]) / 2)), dark: hex(dk) } });
      if (rig.skin) R.eyes.forEach(e => { e.hi = e.lo = e.mid = rig.skin });
      const mb = rig.mouth; let md = [255, 255, 255]; for (let i = 0; i < 30; i++) for (let j = 0; j < 8; j++) { const c = at(mb[0] + mb[2] * i / 29, mb[1] + mb[3] * j / 7); if (c[3] > 200 && c[0] + c[1] + c[2] < md[0] + md[1] + md[2]) md = c } R.lip = hex(md);
      const k = R.opaque ? Math.max(W / iw, Math.min(H / ih, W / iw * 1.25)) : Math.min(W * 0.98 / iw, H * 0.94 / ih); R.k = k; R.ox = (W - iw * k) / 2; R.oy = R.opaque ? (H - ih * k) / 2 : H - ih * k; if (R.opaque && ih * k < H) R.oy = H - ih * k;
      // the mesh: rows bend so that one runs along the mouth line; that row is split between the corners
      const nx = 60, ny = Math.max(20, Math.min(96, Math.round(60 * ih / iw))), mx0 = mb[0], mx1 = mb[0] + mb[2], my = mb[1] + mb[3] * (rig.line === undefined ? 0.45 : rig.line), r = clamp(Math.round(my / ih * ny), 1, ny - 1), dy = my - r / ny * ih, G = []; let c0 = 0, c1 = nx;
      for (let i = 0; i <= nx; i++) { if (i / nx * iw <= mx0) c0 = i; } for (let i = nx; i >= 0; i--) if (i / nx * iw >= mx1) c1 = i; const snap = i => { const x = i / nx * iw, a = mx0 - c0 / nx * iw, b = mx1 - c1 / nx * iw, f = (i, c) => Math.max(0, 1 - Math.abs(i - c) / Math.max(1, (c1 - c0) / 2)); return x + a * f(i, c0) + b * f(i, c1) };
      for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) G.push([snap(i), j / ny * ih + dy * Math.max(0, 1 - Math.abs(j - r) / 6)]);
      const extra = []; for (let i = c0; i <= c1; i++) { extra.push(G.length); G.push(G[r * (nx + 1) + i].slice()) } // the lower lip's copies
      const idx = [], V = (i, j, low) => j === r && low && i >= c0 && i <= c1 ? extra[i - c0] : j * (nx + 1) + i; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const low = j >= r; idx.push(V(i, j, low), V(i + 1, j, low), V(i, j + 1, low), V(i + 1, j, low), V(i + 1, j + 1, low), V(i, j + 1, low)) }
      Object.assign(R, { G, idx: new Uint16Array(idx), upper: Array.from({ length: c1 - c0 + 1 }, (_, i) => r * (nx + 1) + c0 + i), lower: extra, my, verts: new Float32Array(G.length * 4), iw, ih });
    } else {
      R.parts = {}; const [iw, ih] = rig.size; R.iw = iw; R.ih = ih; R.k = Math.min(W * 0.98 / iw, H * 0.94 / ih); R.ox = (W - iw * R.k) / 2; R.oy = H - ih * R.k;
      for (const L of rig.layers) { const img = await image(L.src), px = pixels(img, iw, ih, 500); let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1; for (let y = 0; y < px.h; y++) for (let x = 0; x < px.w; x++) if (px.d[(y * px.w + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y } if (x1 < 0) { x0 = y0 = 0; x1 = px.w - 1; y1 = px.h - 1 } const c = document.createElement('canvas'), q = Math.min(1, 2048 / Math.max(iw, ih)); c.width = Math.round(iw * q); c.height = Math.round(ih * q); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); R.parts[L.part] = { img: c, box: [x0 / px.k, y0 / px.k, (x1 - x0 + 1) / px.k, (y1 - y0 + 1) / px.k], ...L } }
      const fb = (R.parts.face || R.parts.head || R.parts.eye_l || Object.values(R.parts)[0]).box; R.face = rig.head || fb;
    }
    return R;
  }

  // how a point of the flat drawing moves. low: the point belongs to the lower lip side
  function warpDrawing(R, s) {
    const g = R.rig, [hx, hy, hw, hh] = g.head, cx = hx + hw / 2, cy = hy + hh * 0.52, chin = hy + hh, [mx, , mw] = g.mouth, mc = mx + mw / 2, my = R.my, px = cx, py = chin + hh * 0.08, ry = hh / 2, rx = hw / 2, eyeY = (g.eyes[0][1] + g.eyes[0][3] / 2 + g.eyes[1][1] + g.eyes[1][3] / 2) / 2;
    const open = (s.jaw * 0.4 + clamp(s.o) * 0.6) * (1 - s.pr), Hh = open * Math.min(mw * 0.62, (chin - my) * 0.62), Hu = Hh * 0.26 + s.r * mw * 0.02 * (open > 0.05 ? 1 : 0), Hl = Hh * 0.78, sgn = g.turn === undefined ? 1 : g.turn, yaw = clamp(s.yaw, -0.32, 0.32) * sgn, pit = clamp(s.pitch, -0.25, 0.25), U = hw / 300;
    const roll = s.roll * 0.8 + s.trot * 0.4, cr = Math.cos(roll), sr = Math.sin(roll), keep = (x, y) => R.opaque ? sm(Math.min(x, R.iw - x) / (R.iw * 0.12)) * sm(y / (R.ih * 0.08)) * 1 : 1;
    return (x, y, low) => {
      let X = x, Y = y; const dx = x - mc, u = dx / (mw / 2), dn = y >= my && low !== false, a = Math.max(0, 1 - u * u), near = Math.exp(-((dx / (mw * 0.8)) ** 2));
      // mouth: the slit opens; above it fades quickly, below it the jaw goes along to the chin and fades in the neck
      const prof = Math.pow(a, 0.62), reach = Math.abs(u) < 1 ? prof : 0;
      if (dn) { const d = (y - my) / Math.max(1, chin - my), wide = lerp(reach, Math.exp(-((dx / (hw * 0.36)) ** 2)), sm(d * 1.2)); Y += Hl * wide * (d < 1 ? lerp(1, 0.62, d) : 0.62 * sm(1 - (d - 1) / 0.55)) } else { const d = (my - y) / (mw * 0.42); if (d < 1) Y -= Hu * reach * (1 - sm(d)) }
      const fy = Math.exp(-(((y - my) / (mw * 0.5)) ** 2)); X += dx * (s.w * 0.5 + Math.max(0, s.smile) * 0.07) * near * fy; Y -= s.smile * mw * 0.1 * (Math.min(1.3, u * u) - 0.35) * near * fy; Y -= s.sside * u * mw * 0.06 * near * fy;
      // brows and the skin under them
      for (const [i, e] of g.eyes.entries()) { const ec = e[0] + e[2] / 2, bt = e[1] - e[3] * 0.5, w = Math.exp(-(((x - ec) / (e[2] * 0.75)) ** 2) - (((y - bt) / (e[3] * 0.75)) ** 2)), inn = (i ? -1 : 1) * (x - ec) / e[2]; Y -= w * e[3] * (0.22 * (i ? s.raiseR : s.raiseL) + 0.3 * s.inner * inn) }
      // the head as a rounded form: the middle slides further than the edge
      const hu = (x - cx) / (rx * 1.04), hv = (y - cy) / (ry * 1.06), dome = Math.sqrt(Math.max(0, 1 - hu * hu - 0.75 * hv * hv)), below = sm(1 - (y - chin) / (hh * 0.34)), side = y > cy ? sm(1 - (Math.abs(x - cx) - rx * 1.05) / (rx * 0.45)) * 0.999 + 0.001 * 0 : 1, hwgt = below * lerp(1, side, sm((y - cy) / ry)) * keep(x, y);
      X += yaw * rx * (0.16 + 0.62 * dome) * hwgt - yaw * yaw * (x - cx) * 0.12 * hwgt; Y += pit * ry * (0.08 + 0.5 * dome) * hwgt;
      const rxp = X - px, ryp = Y - py; X = lerp(X, px + rxp * cr - ryp * sr, hwgt); Y = lerp(Y, py + rxp * sr + ryp * cr, hwgt);
      // loose hair at the edge of the head trails it
      const out = clamp((Math.hypot(hu, hv * 0.9) - 0.72) / 0.5) * hwgt, [lx, ly] = bend(0, 'h2', s, out, 1.2); X += lx * U * 0.55; Y += ly * U * 0.4;
      // breath and the sway of the body
      const bd = (1 - hwgt) * sm((R.ih * 1.02 - y) / (R.ih * 0.25)), all = sm((R.ih * 1.02 - y) / (R.ih * 0.4)) * (R.opaque ? keep(x, y) : 1); X += (x - cx) * 0.008 * s.breath * bd; Y -= U * 4.5 * s.breath * all; X += s.tx * U * 0.8 * all; Y += s.ty * U * 0.7 * all - (s.shL + s.shR) * 0.16 * U * bd;
      return [X * R.k + R.ox, Y * R.k + R.oy];
    };
  }
  // the inside of a mouth, between an upper and a lower edge (screen points)
  function inside(ctx, top, bot, s, o) {
    const n = top.length, H = Math.max(...bot.map((q, i) => q[1] - top[i][1])); if (H < 0.8) return; const path = q => { ctx.beginPath(); q.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath() };
    const hole = top.concat(bot.slice().reverse()), W = top[n - 1][0] - top[0][0], cx = (top[0][0] + top[n - 1][0]) / 2, by = bot[n >> 1][1], ty = top[n >> 1][1]; ctx.save(); path(hole); ctx.fillStyle = o.dark; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = o.dark; ctx.stroke(); ctx.clip();
    const tg = s.tg; ctx.fillStyle = o.tongue; ctx.beginPath(); ctx.ellipse(cx, lerp(by + H * 0.12, ty + H * 0.62, tg), W * lerp(0.34, 0.24, tg), H * 0.42 + 1, 0, 0, 7); ctx.fill();
    const th = Math.min(H * 0.42, W * 0.16) * clamp(s.tu * 1.2); if (th > 1) { ctx.fillStyle = o.teeth; path(top.map(q => [q[0], q[1] - 2]).concat(top.map((q, i) => [q[0], q[1] + th * Math.pow(Math.sin(Math.PI * i / (n - 1)), 0.45)]).reverse())); ctx.fill() }
    const tl = Math.min(H * 0.28, W * 0.1) * clamp(s.tl); if (tl > 1) { ctx.fillStyle = D.mix(o.teeth, '#8a7a7a', 0.25); path(bot.map(q => [q[0], q[1] + 2]).concat(bot.map((q, i) => [q[0], q[1] - tl * Math.pow(Math.sin(Math.PI * i / (n - 1)), 0.45)]).reverse())); ctx.fill() }
    ctx.restore();
  }

  function drawDrawing(ctx, R, s) {
    const f = warpDrawing(R, s), V = R.verts, n0 = R.G.length - R.lower.length, top = new Set(R.upper);
    R.G.forEach(([x, y], i) => { const q = f(x, y, i >= n0 ? true : top.has(i) ? false : undefined), k = i * 4; V[k] = q[0]; V[k + 1] = q[1]; V[k + 2] = x / R.iw; V[k + 3] = y / R.ih });
    R.gl.clear(); R.gl.draw('img', R.img, V, R.idx); ctx.drawImage(R.gl.c, 0, 0);
    const P = i => [V[i * 4], V[i * 4 + 1]], lw = Math.max(1.2, R.rig.mouth[2] * R.k * 0.035); const t = R.upper.map(P), b = R.lower.map(P);
    inside(ctx, t, b, s, { dark: '#4a1420', tongue: '#d9697a', teeth: '#fdf7ec' });
    if (b[b.length >> 1][1] - t[t.length >> 1][1] > 1.5) for (const [e, k] of [[t, 1], [b, 0.8]]) { ctx.strokeStyle = R.lip; ctx.lineWidth = lw * k; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); e.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke() }
    // lids
    R.rig.eyes.forEach(([x, y, w, h], i) => {
      const E = R.eyes[i], shut = clamp(1 - Math.min(1, s.lid) * (1 - s.blink)), low = s.low * 0.2 * (1 - shut); if (shut < 0.03 && low < 0.04) return; const N = 20, ec = x + w / 2, em = y + h / 2, at = (u, v) => f(ec + u * w * 0.54, em + v * h * 0.56), rim = (u, k) => k * Math.pow(Math.max(0, 1 - u * u), 0.5);
      const A = [], B = [], LB = []; for (let j = 0; j <= N; j++) { const u = -1 + 2 * j / N, e = lerp(rim(u, -1), rim(u, 1) * 0.78 + 0.1 * (1 - u * u), shut); A.push(at(u, rim(u, -1) * 1.04)); B.push(at(u, e)); LB.push(at(u, rim(u, 1) * 1.04)) }
      const poly = (a, b, c) => { ctx.beginPath(); a.concat(b.slice().reverse()).forEach(([X, Y], i) => i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y)); ctx.closePath(); ctx.fillStyle = c; ctx.fill() }, gr = ctx.createLinearGradient(0, A[N >> 1][1], 0, LB[N >> 1][1]); gr.addColorStop(0, E.hi); gr.addColorStop(1, E.lo);
      if (shut > 0.03) { poly(A, B, gr); if (shut > 0.6) poly(B, LB, gr); ctx.strokeStyle = E.dark; ctx.lineCap = 'round'; ctx.lineWidth = Math.max(1.5, h * R.k * 0.1); ctx.beginPath(); B.slice(1, -1).forEach(([X, Y], i) => i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y)); ctx.stroke() }
      if (low >= 0.04) poly(B.map((q, j) => at(-1 + 2 * j / N, rim(-1 + 2 * j / N, 1) * (1 - low * 2.4))), LB, E.lo);
    });
  }

  // layers: each part has its own depth and its own way to move
  const ORDER = ['tail', 'hair_back', 'arm_back', 'neck', 'body', 'arm_l', 'arm_r', 'ear_l', 'ear_r', 'face', 'cheek', 'nose', 'mouth', 'eye_l', 'eye_r', 'pupil_l', 'pupil_r', 'lid_l', 'lid_r', 'brow_l', 'brow_r', 'glasses', 'beard', 'hair_front', 'hat', 'hand_l', 'hand_r'];
  const DEPTH = { hair_back: -0.5, ear_l: -0.2, ear_r: -0.2, face: 0, cheek: 0.1, nose: 0.5, mouth: 0.2, eye_l: 0.2, eye_r: 0.2, pupil_l: 0.22, pupil_r: 0.22, lid_l: 0.22, lid_r: 0.22, brow_l: 0.25, brow_r: 0.25, glasses: 0.35, beard: 0.2, hair_front: 0.35, hat: 0.4 };
  const LIKE = { G: ['G', 'B', 'A', 'X'], H: ['H', 'C', 'B', 'D'], E: ['E', 'C', 'F', 'D'], F: ['F', 'E', 'B', 'C'], D: ['D', 'C', 'E', 'B'], C: ['C', 'D', 'B', 'E'], B: ['B', 'C', 'G', 'A'], A: ['A', 'X', 'G', 'B'], X: ['X', 'A', 'B', 'G'] };
  // how much of a turn an arm may make before its hand comes nearer than 3% to the side of the frame (art that starts outside stays as drawn)
  function armRoom(R, sd, pv, k, full) {
    if (!R.lim) return 1; const pts = ['arm_', 'hand_'].flatMap(n => { const p = R.parts[n + sd]; if (!p) return []; const [x, y, w, h] = p.box; return [[x, y], [x + w, y], [x, y + h], [x + w, y + h]] }), out = f => { const c = Math.cos(full * f), q = Math.sin(full * f); let o = 0; for (const [x, y] of pts) { const X = (k[0] + (x - pv[0]) * c - (y - pv[1]) * q) * R.k + R.ox; o = Math.max(o, R.lim[0] - X, X - R.lim[1]) } return o }, o0 = out(0) + 0.01;
    for (let i = 1; i <= 24; i++) if (out(i / 24) > o0) { let a = (i - 1) / 24, b = i / 24; for (let j = 0; j < 12; j++) { const m = (a + b) / 2; if (out(m) > o0) b = m; else a = m } return a } return 1;
  }
  function drawLayers(ctx, R, s, shape) {
    const P = R.parts, [fx, fy, fw, fh] = R.face, cx = fx + fw / 2, cy = fy + fh / 2, rx = fw / 2, ry = fh / 2, px = cx, py = fy + fh * 1.02, U = fw / 260, cr = Math.cos(s.roll + s.trot * 0.5), sr = Math.sin(s.roll + s.trot * 0.5), yaw = clamp(s.yaw, -0.4, 0.4), pit = clamp(s.pitch, -0.3, 0.3);
    const open = (s.jaw * 0.4 + clamp(s.o) * 0.6) * (1 - s.pr), spine = y => clamp((R.ih - y) / (R.ih - fy), 0, 1);
    const body = (x, y) => [x + (x - cx) * 0.012 * s.breath * sm((y - py) / (fh * 0.6)) * sm((R.ih - y) / (fh * 1.5)) + s.tx * U * spine(y), y - 5 * U * s.breath * spine(y) + s.ty * U * spine(y) - (s.shL + s.shR) * 0.3 * U * spine(y) * sm((y - py) / (fh * 0.1)) * Math.exp(-(((y - py) / (fh * 0.8)) ** 2))];
    const head = (x, y, z, part) => { const hu = (x - cx) / (rx * 1.1), hv = (y - cy) / (ry * 1.1), dome = Math.sqrt(Math.max(0, 1 - hu * hu - 0.8 * hv * hv)), d = z <= -0.4 ? -0.35 : 0.12 + 0.5 * dome + z * 0.55; let X = x + yaw * rx * d - yaw * yaw * (x - cx) * 0.12, Y = y + pit * ry * d * 0.85; if (part === 'face' || part === 'beard') Y += s.jaw * fh * 0.05 * sm((y - cy) / ry); const a = X - px, b = Y - py, q = body(px, py); return [q[0] + a * cr - b * sr, q[1] + a * sr + b * cr] };
    const quad = (id, p, fn, alpha = 1, seg) => { const [x, y, w, h] = p.box, pad = 2, nx = seg || 14, ny = seg || 14, V = new Float32Array((nx + 1) * (ny + 1) * 4), I = []; let k = 0; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const X = x - pad + (w + pad * 2) * i / nx, Y = y - pad + (h + pad * 2) * j / ny, q = fn(X, Y); V[k++] = q[0] * R.k + R.ox; V[k++] = q[1] * R.k + R.oy; V[k++] = X / R.iw; V[k++] = Y / R.ih } for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; I.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1) } R.gl.draw(id, p.img, V, new Uint16Array(I), alpha) };
    const flush = () => { ctx.drawImage(R.gl.c, 0, 0); R.gl.clear() }; R.gl.clear();
    for (const name of ORDER) {
      if (R.heads && /^(tail|neck|body|arm|hand)/.test(name)) continue;
      if (name === 'mouth') {
        const want = (LIKE[shape] || LIKE.X).map(k => 'mouth_' + k).find(k => P[k]) || (P.mouth && 'mouth');
        if (want) { // the picture for this shape, squeezed and stretched by the live measures so one eases into the next
          const p = P[want], S0 = M.SHAPES[want.slice(-1)] || { o: 0.4, w: 0 }, live = want !== 'mouth', ky = live ? (S0.o > 0.1 ? clamp((open + 0.18) / (S0.o * 0.9 + 0.18), 0.62, 1.22) : clamp(1 + open * 0.5, 0.8, 1.3)) : 0.5 + open * 1.9, kx = clamp((1 + s.w * 0.8) / (1 + (live ? S0.w * 0.8 : 0)), 0.8, 1.22) * (1 + Math.max(0, s.smile) * 0.08), bx = p.box[0] + p.box[2] / 2, by = p.box[1] + p.box[3] * 0.3;
          quad(want, p, (x, y) => { const u = (x - bx) / (p.box[2] / 2 || 1); return head(bx + (x - bx) * kx, by + (y - by) * ky - s.smile * p.box[2] * 0.06 * (u * u - 0.4) + open * fh * 0.015, 0.2) });
        } else { flush(); // no mouth art: a drawn one
          const mw = fw * 0.15, my = fy + fh * 0.78, t = [], b = [], n = 20, Hh = open * fh * 0.15, kx = 1 + s.w * 0.9 + Math.max(0, s.smile) * 0.2; for (let i = 0; i <= n; i++) { const u = -1 + 2 * i / n, e = Math.pow(Math.max(0, 1 - u * u), lerp(0.55, 0.4, s.r)), c = -s.smile * mw * 0.28 * (u * u - 0.35), m = (x, y) => { const q = head(x, y, 0.2); return [q[0] * R.k + R.ox, q[1] * R.k + R.oy] }; t.push(m(cx + u * mw * kx, my + c - Hh * 0.3 * e)); b.push(m(cx + u * mw * kx, my + c + Hh * 0.7 * e)) }
          inside(ctx, t, b, s, { dark: '#4a1420', tongue: '#d9697a', teeth: '#fdf7ec' }); ctx.strokeStyle = R.rig.line || '#3a1d1c'; ctx.lineWidth = Math.max(2, fw * R.k * 0.014); ctx.lineCap = ctx.lineJoin = 'round'; for (const e of [t, b]) { ctx.beginPath(); e.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke() } }
        continue;
      }
      const p = P[name]; if (!p) continue; const sd = name.endsWith('_l') ? 'L' : name.endsWith('_r') ? 'R' : '', z = p.depth === undefined ? DEPTH[name] : p.depth, [bx, by, bw, bh] = p.box;
      if (/^(eye|pupil|lid)_/.test(name)) { const eb = (P['eye_' + name.slice(-1)] || p).box, up = clamp(s.lid, 0, 1.15) * (1 - s.blink), ly = eb[1] + eb[3] * 0.66, cl = P['lid_' + name.slice(-1)]; if (name.startsWith('lid')) { if (up < 0.35) quad(name, p, (x, y) => head(x, y, z)); continue } if (cl && up < 0.35) continue; const sy = cl ? lerp(0.45, 1, clamp(up)) : lerp(0.07, 1, clamp(up)), gz = R.rig.gaze || 0, g = name.startsWith('pupil') ? [s.gx * eb[2] * 0.14, s.gy * eb[3] * 0.12] : gz && !P['pupil_' + name.slice(-1)] ? [s.gx * eb[2] * gz, s.gy * eb[3] * gz * 0.6] : [0, 0]; quad(name, p, (x, y) => head(x + g[0], ly + (y + g[1] - ly) * sy, z)); continue }
      if (name.startsWith('brow')) { const c = bx + bw / 2, dir = sd === 'L' ? 1 : -1, r = s['raise' + sd], mean = s.inner * 0.28 * dir; quad(name, p, (x, y) => { const a = x - c; return head(x, y - r * fh * 0.05 - Math.abs(s.inner) * 0 - a * mean, z) }); continue }
      if (/^(hair_front|hair_back|hat|ear_l|ear_r|beard|glasses|nose|cheek|face)$/.test(name)) { const loose = { hair_back: 1.1, hair_front: 0.7, ear_l: 0.5, ear_r: 0.5, beard: 0.5 }[name] || 0, lag = name === 'hair_back' ? 'h1' : 'h2'; quad(name, p, (x, y) => { const q = head(x, y, z, name); if (!loose) return q; const k = clamp((y - (by + bh * 0.25)) / (bh * 0.75 || 1)) ** 1.6 * loose; return [q[0] + s[lag + 'x'] * U * k, q[1] + s[lag + 'y'] * U * 0.5 * k] }, 1, name === 'face' ? 20 : 16); continue }
      if (name === 'neck') { quad(name, p, (x, y) => { const a = body(x, y), b = head(x, y, 0), k = sm(1 - (y - by) / (bh || 1)); return [lerp(a[0], b[0], k), lerp(a[1], b[1], k)] }); continue }
      if (/^(arm|hand)_/.test(name)) { // an arm turns about its shoulder: up and out with a gesture, with the hand riding on it
        const ab = (P['arm_' + name.slice(-1)] || p).box, inn = sd === 'L' ? ab[0] + ab[2] * 0.75 : ab[0] + ab[2] * 0.25, pv = R.rig.pivots && R.rig.pivots['arm_' + name.slice(-1)] || [inn, ab[1] + ab[3] * 0.08], on = s['on' + sd], full = (sd === 'L' ? 1 : -1) * (on * (0.16 + 0.5 * Math.max(0, s['ay' + sd] + 0.5)) + s.wave * 0.5 * on), k = body(pv[0], pv[1]), a = full * armRoom(R, name.slice(-1), pv, k, full), c = Math.cos(a), q = Math.sin(a); quad(name, p, (x, y) => { const X = x - pv[0], Y = y - pv[1]; return [k[0] + X * c - Y * q, k[1] + X * q + Y * c] }); continue }
      quad(name, p, (x, y) => { const q = body(x, y); if (name === 'tail') { const k = clamp((y - by) / (bh || 1)); return [q[0] + s.b1x * U * k, q[1]] } return q }, 1, 20);
    }
    flush();
  }
  const draw = (ctx, R, s, shape) => { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); R.kind === 'outline' ? mascot.draw(ctx, R, s) : R.rig.kind === 'drawing' ? drawDrawing(ctx, R, s) : drawLayers(ctx, R, s, shape); ctx.restore() };
  return { load, draw, armRoom };
}
