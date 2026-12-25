// Drawing helpers for film.html. Everything depends only on time, so any frame can be drawn alone.
// const K = kit(document.querySelector('canvas'), { hold: 2, fps: 24 });
window.kit = (cv, { hold = 1, fps = 24 } = {}) => {
  const c = cv.getContext('2d'); let W, H, t = 0, beat = 0;
  const fit = () => { W = cv.width = innerWidth; H = cv.height = innerHeight }; fit();
  const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) };
  const rng = seed => { let s = seed * 7919 % 2147483647 || 1; return () => (s = s * 16807 % 2147483647) / 2147483647 };
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, u) => a + (b - a) * u;
  const ease = { in: u => u * u * u, out: u => 1 - (1 - u) ** 3, both: u => u < .5 ? 4 * u ** 3 : 1 - (2 - 2 * u) ** 3 / 2, back: u => 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2, line: u => u };
  const prog = (from, to, e = 'both') => ease[e](clamp((t - from) / (to - from)));   // 0 to 1 between two times
  // a spring from 0 to 1 starting at a time: overshoots, swings back and settles, worked out from time alone (the exact answer of a
  // damped spring, no stepping), so any frame can be drawn alone. bounce 0 = no overshoot, 0.35 = a light one, near 1 = wobbly; seconds = one swing
  const spring = (from, { bounce = .35, seconds = .6 } = {}) => { if (!(bounce >= 0 && bounce < 1) || !(seconds > 0)) throw Error('spring: bounce goes from 0 (no overshoot) to under 1, and seconds is above 0'); const s = t - from; if (s <= 0) return 0; const z = 1 - bounce, w = 2 * Math.PI / seconds; if (z >= 1) return 1 - Math.exp(-w * s) * (1 + w * s); const wd = w * Math.sqrt(1 - z * z); return 1 - Math.exp(-z * w * s) * (Math.cos(wd * s) + z * w / wd * Math.sin(wd * s)) };
  const boil = () => Math.floor(t * fps / (hold * 2));                                  // changes every few frames
  const begin = (time, bg) => { t = time; beat = boil(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.fillStyle = bg; c.fillRect(0, 0, W, H) };
  // a hand-drawn line through points; upTo 0..1 draws it on
  const line = (pts, { w = 8, color = '#111', wob = 2, upTo = 1, seed = 1, fill, close } = {}) => {
    if (upTo <= 0) return; const j = (k, s) => (hash(k * 3.1 + s * 17 + seed * 91 + beat * 7.7) - .5) * 2 * wob;
    const p = pts.map(([x, y], k) => [x + j(k, 1), y + j(k, 2)]); if (close) p.push(p[0]);
    const seg = p.slice(1).map((q, k) => Math.hypot(q[0] - p[k][0], q[1] - p[k][1])), total = seg.reduce((a, b) => a + b, 0); let left = total * upTo;
    c.beginPath(); c.moveTo(...p[0]); for (let k = 0; k < seg.length && left > 0; k++) { const u = Math.min(1, left / (seg[k] || 1)); c.lineTo(mix(p[k][0], p[k + 1][0], u), mix(p[k][1], p[k + 1][1], u)); left -= seg[k] }
    if (fill && upTo >= 1) { c.fillStyle = fill; c.fill() } c.lineWidth = w; c.strokeStyle = color; c.lineCap = c.lineJoin = 'round'; if (w) c.stroke();
  };
  const ring = (x, y, r, o = {}) => { const a0 = -1.2 + hash(o.seed || 3), n = 26; line([...Array(n + 1)].map((_, k) => { const a = a0 + k / n * Math.PI * 2; return [x + Math.cos(a) * r, y + Math.sin(a) * r * (o.sy || 1)] }), { wob: r * .018, ...o }) };
  const box = (x, y, w, h, o = {}) => line([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], { close: true, ...o });
  const arrow = (a, b, o = {}) => { line([a, b], o); const u = o.upTo ?? 1; if (u < 1) return; const g = Math.atan2(b[1] - a[1], b[0] - a[0]), s = (o.w || 8) * 4; for (const d of [2.6, -2.6]) line([b, [b[0] + Math.cos(g + d) * s, b[1] + Math.sin(g + d) * s]], { ...o, upTo: 1 }) };
  // text that writes on left to right
  const text = (str, x, y, { size = 60, font = 'sans-serif', weight = 600, color = '#111', align = 'center', upTo = 1, rot = 0, alpha = 1 } = {}) => {
    c.save(); c.translate(x, y); c.rotate(rot); c.font = `${weight} ${size}px ${font}`; c.textAlign = 'left'; c.textBaseline = 'middle'; c.globalAlpha *= alpha; c.fillStyle = color; const lines = String(str).split('\n'), ws = lines.map(l => c.measureText(l).width); let n = Math.round(lines.join('').length * clamp(upTo));
    lines.forEach((l, k) => { c.fillText(l.slice(0, Math.max(0, n)), align === 'center' ? -ws[k] / 2 : align === 'right' ? -ws[k] : 0, (k - (lines.length - 1) / 2) * size * 1.2); n -= l.length }); c.restore();
  };
  // kinetic type: every letter moved on its own, yet sitting exactly where the whole word would put it. A letter's place is the width of
  // the text up to and including it, less its own width, so kerned pairs (AV, To) keep their gap and an accent stays on its letter.
  // each(i, n, ch) returns that letter's { dx, dy, rot, scale, alpha }; spaces keep their gap and are not counted. Returns the places.
  const letters = (str, x, y, { size = 60, font = 'sans-serif', weight = 600, color = '#111', align = 'center' } = {}, each) => {
    c.save(); c.font = `${weight} ${size}px ${font}`; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = color;
    const g = typeof Intl !== 'undefined' && Intl.Segmenter ? [...new Intl.Segmenter().segment(String(str))].map(s => s.segment) : Array.from(String(str));
    const total = c.measureText(g.join('')).width, x0 = align === 'center' ? -total / 2 : align === 'right' ? -total : 0; let pre = '';
    const out = g.map(ch => { pre += ch; const w = c.measureText(ch).width; return { ch, x: c.measureText(pre).width - w, w } }), ink = out.filter(l => l.ch.trim());
    ink.forEach((l, i) => { const m = (each && each(i, ink.length, l.ch)) || {}, a = m.alpha ?? 1, k = m.scale ?? 1; if (a <= 0) return;
      c.save(); c.translate(x + x0 + l.x + l.w / 2 + (m.dx || 0), y + (m.dy || 0)); c.rotate(m.rot || 0); c.scale(k, k); c.globalAlpha *= a; c.fillText(l.ch, -l.w / 2, 0); c.restore() });
    c.restore(); out.width = total; return out;
  };
  // two-bone limb: joint position from where the end should be
  const bend = (ax, ay, bx, by, l1, l2, side) => { const dx = bx - ax, dy = by - ay, d = Math.min(Math.hypot(dx, dy), l1 + l2 - .01) || .01, g = Math.atan2(dy, dx), q = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)) * side; return [[ax + Math.cos(g + q) * l1, ay + Math.sin(g + q) * l1], [ax + Math.cos(g) * d, ay + Math.sin(g) * d]] };
  // stick figure. x,y = between the feet. pose: lean, hip, head [dx,dy], handL/R, footL/R offsets in units of height
  const poses = {
    stand: { handL: [-.16, -.36], handR: [.16, -.36], footL: [-.09, 0], footR: [.09, 0] },
    point: { handL: [-.15, -.36], handR: [.4, -.64], footL: [-.1, 0], footR: [.1, 0], lean: .03 },
    think: { handL: [-.14, -.38], handR: [.07, -.77], footL: [-.08, 0], footR: [.1, 0], head: [.02, .01], lean: .02 },
    cheer: { handL: [-.3, -1], handR: [.3, -1], footL: [-.14, 0], footR: [.14, 0] },
    shrug: { handL: [-.32, -.58], handR: [.32, -.58], footL: [-.1, 0], footR: [.1, 0], head: [0, .035] },
    shock: { handL: [-.2, -.82], handR: [.2, -.82], footL: [-.16, 0], footR: [.16, 0], lean: -.05 },
    push: { handL: [.38, -.58], handR: [.4, -.66], footL: [-.32, 0], footR: [.02, 0], lean: .17 },
    sit: { hip: -.25, handL: [.05, -.3], handR: [.22, -.32], footL: [.3, 0], footR: [.34, 0] },
    sad: { handL: [-.1, -.3], handR: [.1, -.3], footL: [-.07, 0], footR: [.07, 0], head: [.06, .08], lean: .07 },
    lie: { hip: -.06, handL: [-.5, -.04], handR: [-.3, -.05], footL: [.36, -.02], footR: [.4, -.04], lean: -.42 },
  };
  const lerpPose = (A, B, u) => { const a = poses[A] || A, b = poses[B] || B, v = (k, d) => { const x = a[k] ?? d, y = b[k] ?? d; return Array.isArray(d) ? [mix(x[0], y[0], u), mix(x[1], y[1], u)] : mix(x, y, u) }; return { lean: v('lean', 0), hip: v('hip', -.47), head: v('head', [0, 0]), handL: v('handL', [-.16, -.36]), handR: v('handR', [.16, -.36]), footL: v('footL', [-.09, 0]), footR: v('footR', [.09, 0]) } };
  const walk = (phase, run = 0) => { const s = Math.sin(phase), k = Math.cos(phase), L = .2 + run * .1; return { lean: .03 + run * .08, hip: -.47 + Math.abs(s) * .012, head: [0, 0], handL: [-s * L * .9, -.42 - run * .1], handR: [s * L * .9, -.42 - run * .1], footL: [s * L, -Math.max(0, k) * .1], footR: [-s * L, -Math.max(0, -k) * .1] } };
  const figure = (x, y, h, pose, { color = '#111', w = h * .032, face = 'plain', flip = 1, look = 0, seed = 1, head = '#fff', hat } = {}) => {
    const p = lerpPose(pose, pose, 0), X = u => x + u * h * flip, Y = v => y + v * h, hip = [p.lean * -.2, p.hip], neck = [p.lean, p.hip - .3], o = { w, color, wob: w * .18, seed };
    const hc = [X(neck[0] + p.head[0] + p.lean * .3), Y(neck[1] - .115 + p.head[1])], R = h * .115;
    for (const [side, ft] of [[1, p.footL], [-1, p.footR]]) { const still = Math.abs(p.footL[1]) + Math.abs(p.footR[1]) < .005 && p.hip < -.4, len = still ? Math.min(.25, Math.hypot(ft[0] - hip[0], ft[1] - hip[1]) / 2 + .00002) : .25, q = bend(hip[0], hip[1], ft[0], ft[1], len, len, still ? side : -1); line([[X(hip[0]), Y(hip[1])], [X(q[0][0]), Y(q[0][1])], [X(q[1][0]), Y(q[1][1])]], { ...o, seed: seed + side }) }
    line([[X(hip[0]), Y(hip[1])], [X(neck[0]), Y(neck[1])]], { ...o, seed: seed + 5 });
    const sh = [neck[0], neck[1] + .05]; for (const [side, hd] of [[1, p.handL], [-1, p.handR]]) { const q = bend(sh[0], sh[1], hd[0], hd[1], .18, .19, hd[0] < 0 ? -1 : 1); line([[X(sh[0]), Y(sh[1])], [X(q[0][0]), Y(q[0][1])], [X(q[1][0]), Y(q[1][1])]], { ...o, seed: seed + 8 + side }) }
    ring(hc[0], hc[1], R, { ...o, fill: head, wob: R * .03, close: true }); const d = look * R * .28 * flip, e = R * .13; c.fillStyle = color;
    const eye = (dx, r = e, sy = 1) => { c.beginPath(); c.ellipse(hc[0] + d + dx * R, hc[1] - R * .08, r, r * sy, 0, 0, 7); c.fill() }, brow = (k, up) => { for (const s of [-1, 1]) line([[hc[0] + d + s * R * .5, hc[1] - R * (.42 + k * .12)], [hc[0] + d + s * R * .18, hc[1] - R * (.42 + up * .12)]], { ...o, w: w * .6, wob: 0 }) };
    const blink = hash(Math.floor(t * 2.2) + seed * 9) > .9; for (const s of [-.33, .33]) blink ? eye(s, e, .2) : eye(s, face === 'shock' ? e * 1.4 : e);
    const m = (pts) => line(pts.map(([a, b]) => [hc[0] + d + a * R, hc[1] + b * R]), { ...o, w: w * .6, wob: 0 });
    if (face === 'happy') m([[-.34, .34], [-.15, .47], [.15, .47], [.34, .34]]); else if (face === 'sad') { m([[-.3, .52], [0, .38], [.3, .52]]); brow(-.4, 1) } else if (face === 'angry') { m([[-.26, .46], [.26, .46]]); brow(1, -.5) } else if (face === 'shock') { c.beginPath(); c.ellipse(hc[0] + d, hc[1] + R * .46, R * .17, R * .22, 0, 0, 7); c.fill() } else if (face === 'smug') { m([[-.2, .44], [.1, .44], [.32, .32]]); brow(0, .6) } else m([[-.2, .44], [.2, .44]]);
    return { head: hc, hand: [X(p.handR[0]), Y(p.handR[1])], handL: [X(p.handL[0]), Y(p.handL[1])] };
  };
  // dramatic pose change: small move the other way, snap, settle
  const snap = (A, B, at, d = .3) => { const u = clamp((t - at) / d); return lerpPose(A, B, u <= 0 ? 0 : u < .25 ? -.12 * Math.sin(u / .25 * Math.PI / 2) : u < .6 ? mix(-.12, 1.12, (u - .25) / .35) : mix(1.12, 1, (u - .6) / .4)) };
  // read a sheet.json from scripts/sheet.mjs: K.cue(sheet, 'subject') gives that object's current key (act, shot) and u, 0 to 1 of the way to its next key
  const cue = (X, obj) => { const f = t * X.fps, ks = X.shots.flatMap(s => s.keys.filter(k => k.obj === obj).map(k => ({ ...k, shot: s.n }))), i = Math.max(0, ks.findLastIndex(k => k.f <= f)), k = ks[i] || { act: '', f: 0 }, nx = ks[i + 1]; return { act: k.act, shot: k.shot || 0, u: nx ? clamp((f - k.f) / Math.max(1, nx.f - k.f)) : 1 } };
  const cam = (x, y, z, f) => { c.save(); c.translate(W / 2, H / 2); c.scale(z, z); c.translate(-x, -y); f(); c.restore() };
  return { c, get W() { return W }, get H() { return H }, get t() { return t }, hash, rng, clamp, mix, ease, prog, spring, boil, begin, line, ring, box, arrow, text, letters, bend, poses, lerpPose, walk, figure, snap, cue, cam, fit };
};
