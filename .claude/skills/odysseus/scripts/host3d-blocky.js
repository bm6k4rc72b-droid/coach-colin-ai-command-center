// The blocky hosts of host3d.mjs, modelled in code: Cobb and Dot, two people made of boxes, our own design (proportions,
// faces and clothes; nothing from any game). The head is a wide block with a flat face drawn on it, the arms and legs are
// stiff blocks on one hinge each, and they act that way: straight arms that snap to their mark, a small hop on the strong
// words. Same bones as the other hosts, so the same solver, gestures and frame rule move them. Written into the film page
// by host3d.mjs (imports and the word "export" taken off).
import { clamp, smooth } from './host3d-brain.js';
import { makeSolver } from './host3d-rig.js';
import { makeDangles } from './host3d-cast.js';

export const BLOCKY = {
  cobb: { name: 'Cobb', skin: '#c98658', deep: '#9c5c38', blush: '#dd6f4c', brow: '#1d2230', eye: '#20242f', top: '#e2603f', trim: '#f6e7cc', legs: '#333b4f', shoe: '#f6e7cc', sole: '#e8a33a', hair: '#232a3c', extra: '#f0b23e', mouth: '#5a1d1b' },
  dot: { name: 'Dot', skin: '#f3cba6', deep: '#cf9470', blush: '#f08f7c', brow: '#3b2550', eye: '#2b1d3a', top: '#6a4c93', trim: '#f2c14e', legs: '#f4e6d4', shoe: '#2f8f83', sole: '#f4e6d4', hair: '#2f9c8f', extra: '#e4567a', mouth: '#6d1f35' },
};
export function buildBlocky(THREE, id, RoundedBox) {
  const C = BLOCKY[id], cobb = id === 'cobb', root = new THREE.Group(), V = (x, y, z) => new THREE.Vector3(x, y, z), col = c => new THREE.Color(c);
  const mats = {}, M = (c, r = 0.62) => mats[c + r] || (mats[c + r] = new THREE.MeshPhysicalMaterial({ color: col(c), roughness: r, clearcoat: 0.1, clearcoatRoughness: 0.6 }));
  const box = (w, h, d, c, parent, x = 0, y = 0, z = 0, r = 0.012) => { const o = new THREE.Mesh(new RoundedBox(w, h, d, 3, Math.min(r, w / 2.02, h / 2.02, d / 2.02)), typeof c === 'string' ? M(c) : c); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o };
  // ---------- bones ----------
  const AX = 0.268, AY = 0.79, FX = AX + 0.165, HX = FX + 0.15, HEAD = { w: 0.52, h: 0.43, d: 0.42, y: 0.235 };
  const bones = {}, rest = {}, bone = (n, p, at) => { const o = new THREE.Group(), q = p ? rest[p] : V(0, 0, 0); rest[n] = V(...at); o.position.copy(rest[n]).sub(q); (p ? bones[p] : root).add(o); bones[n] = o };
  bone('hips', null, [0, 0.44, 0]); bone('spine', 'hips', [0, 0.52, 0]); bone('chest', 'spine', [0, 0.62, 0]); bone('neck', 'chest', [0, 0.855, 0]); bone('head', 'neck', [0, 0.885, 0]);
  const FING = [['Index', 0.034], ['Middle', 0], ['Little', -0.034]];
  for (const [s, k] of [['left', 1], ['right', -1]]) {
    bone(s + 'UpperArm', 'chest', [k * AX, AY, 0]); bone(s + 'LowerArm', s + 'UpperArm', [k * FX, AY, 0]); bone(s + 'Hand', s + 'LowerArm', [k * HX, AY, 0]);
    bone(s + 'UpperLeg', 'hips', [k * 0.105, 0.42, 0]); bone(s + 'LowerLeg', s + 'UpperLeg', [k * 0.105, 0.24, 0]); bone(s + 'Foot', s + 'LowerLeg', [k * 0.105, 0.075, 0]);
    for (const [f, z] of FING) { bone(s + f + 'Proximal', s + 'Hand', [k * (HX + 0.072), AY, z]); bone(s + f + 'Intermediate', s + f + 'Proximal', [k * (HX + 0.104), AY, z]) }
    bone(s + 'ThumbMetacarpal', s + 'Hand', [k * (HX + 0.026), AY - 0.004, 0.044]); bone(s + 'ThumbProximal', s + 'ThumbMetacarpal', [k * (HX + 0.048), AY - 0.006, 0.068]);
  }
  // ---------- body ----------
  box(0.43, 0.39, 0.25, C.top, bones.chest, 0, 0.04, 0, 0.02); box(0.2, 0.13, 0.17, C.skin, bones.neck, 0, 0.02, 0);
  if (cobb) { // a jacket with one wide stripe, a zip and a badge pocket
    box(0.436, 0.075, 0.256, C.trim, bones.chest, 0, 0.062, 0, 0.012); box(0.016, 0.385, 0.012, C.hair, bones.chest, 0, 0.04, 0.126, 0.004); box(0.085, 0.07, 0.012, C.extra, bones.chest, 0.115, -0.05, 0.126, 0.004); box(0.27, 0.05, 0.21, C.trim, bones.chest, 0, 0.235, 0, 0.012); box(0.4, 0.085, 0.225, C.legs, bones.hips, 0, -0.022, 0); box(0.35, 0.12, 0.16, C.legs, bones.hips, 0, 0.03, 0);
  } else { // a pinafore: a wide skirt block, straps, two square buttons
    box(0.52, 0.15, 0.32, C.top, bones.hips, 0, 0.0, 0, 0.02); box(0.526, 0.032, 0.326, C.trim, bones.hips, 0, -0.056, 0, 0.01); for (const k of [1, -1]) { box(0.05, 0.395, 0.258, C.extra, bones.chest, k * 0.125, 0.04, 0, 0.008); box(0.036, 0.036, 0.014, C.trim, bones.chest, k * 0.125, -0.005, 0.131, 0.005) } box(0.17, 0.095, 0.014, C.trim, bones.chest, 0, -0.085, 0.128, 0.005); box(0.26, 0.045, 0.2, C.legs, bones.chest, 0, 0.235, 0, 0.012);
  }
  for (const [s, k] of [['left', 1], ['right', -1]]) {
    const A = bones[s + 'UpperArm'], F = bones[s + 'LowerArm'], H = bones[s + 'Hand'], L = bones[s + 'UpperLeg'], S = bones[s + 'LowerLeg'], T = bones[s + 'Foot'];
    box(0.225, 0.122, 0.128, C.top, A, k * 0.055, 0, 0); box(0.168, 0.112, 0.118, cobb ? C.top : C.skin, F, k * 0.06, 0, 0); if (cobb) box(0.034, 0.12, 0.126, C.trim, F, k * 0.122, 0, 0, 0.008); else box(0.05, 0.13, 0.136, C.trim, A, k * 0.15, 0, 0, 0.008);
    box(0.085, 0.052, 0.112, C.skin, H, k * 0.034, 0, 0, 0.01);
    for (const [f] of FING) { box(0.042, 0.034, 0.03, C.skin, bones[s + f + 'Proximal'], k * 0.012, 0, 0, 0.007); box(0.034, 0.033, 0.029, C.skin, bones[s + f + 'Intermediate'], k * 0.014, 0, 0, 0.007) }
    box(0.034, 0.034, 0.034, C.skin, bones[s + 'ThumbMetacarpal'], k * 0.008, 0, 0.008, 0.007).rotation.y = -k * 0.8; box(0.034, 0.032, 0.03, C.skin, bones[s + 'ThumbProximal'], k * 0.008, 0, 0.008, 0.007).rotation.y = -k * 0.8;
    box(0.165, 0.22, 0.17, C.legs, L, 0, -0.075, 0); box(0.158, 0.2, 0.163, C.legs, S, 0, -0.06, 0); if (!cobb) for (const y of [-0.03, -0.09]) box(0.163, 0.026, 0.168, C.extra, S, 0, y, 0, 0.006);
    box(0.178, 0.09, 0.265, C.shoe, T, k * 0.004, -0.018, 0.04, 0.018); box(0.188, 0.028, 0.277, C.sole, T, k * 0.004, -0.061, 0.04, 0.008); box(0.12, 0.016, 0.07, C.sole, T, k * 0.004, 0.026, 0.1, 0.005);
  }
  // ---------- head, hair ----------
  const H = bones.head, top = HEAD.y + HEAD.h / 2, zf = HEAD.d / 2, dangles = [], swing = (x, y, z, o) => { const g = new THREE.Group(); g.position.set(x, y, z); H.add(g); dangles.push({ o: g, ...o }); return g };
  box(HEAD.w, HEAD.h, HEAD.d, C.skin, H, 0, HEAD.y, 0, 0.03); box(0.07, 0.05, 0.034, M(col(C.skin).lerp(col(C.blush), 0.3).getStyle()), H, 0, HEAD.y - 0.035, zf + 0.012, 0.01);
  if (cobb) { // a flat top with a step, and square headphones
    box(HEAD.w + 0.024, 0.085, HEAD.d + 0.024, C.hair, H, 0, top + 0.012, -0.002, 0.016); box(0.35, 0.075, 0.34, C.hair, H, 0.05, top + 0.08, -0.01, 0.016); box(HEAD.w + 0.02, 0.26, 0.08, C.hair, H, 0, top - 0.11, -zf + 0.02, 0.016); for (const k of [1, -1]) box(0.04, 0.12, 0.2, C.hair, H, k * (HEAD.w / 2 - 0.006), top - 0.05, -0.04, 0.01);
    const tuft = swing(-0.12, top + 0.05, 0.1, { k: 120, d: 6, g: 0.7, max: 0.3 }); box(0.1, 0.085, 0.1, C.hair, tuft, 0, 0.035, 0, 0.012);
    for (const k of [1, -1]) { box(0.06, 0.17, 0.15, C.extra, H, k * (HEAD.w / 2 + 0.032), HEAD.y, 0.0, 0.016); box(0.02, 0.11, 0.095, C.trim, H, k * (HEAD.w / 2 + 0.066), HEAD.y, 0.0, 0.008); box(0.034, 0.285, 0.05, C.trim, H, k * (HEAD.w / 2 + 0.036), HEAD.y + 0.212, 0, 0.01) } box(HEAD.w + 0.106, 0.036, 0.052, C.trim, H, 0, top + 0.135, 0, 0.012);
  } else { // a square bob that swings at the sides, a stepped fringe, a beret
    box(HEAD.w + 0.04, 0.08, HEAD.d + 0.05, C.hair, H, 0, top + 0.005, -0.004, 0.018); box(HEAD.w + 0.036, 0.4, 0.1, C.hair, H, 0, HEAD.y + 0.0, -zf + 0.012, 0.018);
    for (const [x, w, h] of [[-0.19, 0.14, 0.12], [-0.055, 0.13, 0.085], [0.07, 0.12, 0.065], [0.195, 0.13, 0.1]]) box(w, h, 0.045, C.hair, H, x, top + 0.02 - h / 2, zf + 0.012, 0.012);
    for (const k of [1, -1]) { const g = swing(k * (HEAD.w / 2 + 0.012), top - 0.02, -0.02, { k: 95, d: 6, g: 0.6, max: 0.16, side: k }); box(0.055, 0.37, 0.3, C.hair, g, 0, -0.17, 0, 0.016); box(0.058, 0.05, 0.303, C.hair, g, k * 0.012, -0.335, 0, 0.012) }
    const hat = swing(0.07, top + 0.04, -0.02, { k: 160, d: 8, g: 0.35, max: 0.09, flip: true, rest: -0.13 }); box(0.4, 0.07, 0.38, C.extra, hat, 0, 0.035, 0, 0.025); box(0.28, 0.045, 0.27, C.extra, hat, 0.02, 0.082, 0, 0.018); box(0.03, 0.045, 0.03, C.trim, hat, 0.02, 0.122, 0, 0.008);
  }
  // ---------- the face: flat shapes on the front of the block ----------
  const FW = 0.46, FH = 0.39, N = 1024, NH = Math.round(N * FH / FW), cv = document.createElement('canvas'); cv.width = N; cv.height = NH; const g = cv.getContext('2d'), map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(FW, FH), new THREE.MeshPhysicalMaterial({ map, transparent: true, roughness: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); face.position.set(0, HEAD.y, zf + 0.001); face.receiveShadow = true; H.add(face);
  const u = x => (x / FW + 0.5) * N, w = y => (0.5 - y / FH) * NH, px = v => v / FW * N, poly = l => { g.beginPath(); l.forEach(([x, y], i) => i ? g.lineTo(u(x), w(y)) : g.moveTo(u(x), w(y))) };
  const EX = 0.115, EY = 0.026, EW = cobb ? 0.084 : 0.074, EH = cobb ? 0.1 : 0.116;
  function drawFace(p, ex, ey) {
    const m = p.mouth, f = p.face, sm = clamp(f.smile + 0.1, -1, 1); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, N, NH); g.lineJoin = 'miter'; g.lineCap = 'butt';
    g.fillStyle = C.blush; g.globalAlpha = 0.45 + 0.25 * Math.max(0, sm); for (const k of [1, -1]) g.fillRect(u(k * 0.185 - 0.026), w(-0.052 + 0.006 * sm), px(0.052), px(0.026)); g.globalAlpha = 1;
    for (const k of [1, -1]) {
      const bl = Math.max(k > 0 ? f.blinkL : f.blinkR, 0.42 * f.lid), open = clamp(1 - bl) * (1 + 0.14 * clamp(f.wide)), hi = EY - EH / 2 + EH * open, lo = EY - EH / 2 + EH * 0.26 * clamp(f.squint) * (1 - bl), x = k * EX;
      if (open > 0.12) { g.save(); g.beginPath(); g.roundRect(u(x - EW / 2), w(hi), px(EW), px(hi - lo), px(0.014)); g.clip(); g.fillStyle = '#fffaf0'; g.fillRect(u(x - EW / 2), w(hi), px(EW), px(hi - lo)); const pw = EW * 0.56, ph = EH * 0.6, cx = x + clamp(ex * 0.075, -0.019, 0.019), cy = EY + clamp(ey * 0.07, -0.022, 0.022); g.fillStyle = C.eye; g.beginPath(); g.roundRect(u(cx - pw / 2), w(cy + ph / 2), px(pw), px(ph), px(0.008)); g.fill(); g.fillStyle = '#ffffff'; g.fillRect(u(cx + 0.002), w(cy + ph / 2 - 0.009), px(0.015), px(0.015)); g.fillStyle = 'rgba(40,20,20,0.14)'; g.fillRect(u(x - EW / 2), w(hi), px(EW), px(0.012)); g.restore(); if (!cobb) { g.fillStyle = C.brow; g.fillRect(u(x - EW / 2 - (k < 0 ? 0.014 : 0)), w(hi + 0.004), px(EW + 0.014), px(0.012)) } }
      else { g.fillStyle = cobb ? C.deep : C.brow; g.fillRect(u(x - EW / 2), w(EY - EH * 0.3), px(EW), px(0.014)) }
      const by = EY + EH / 2 + 0.034 + 0.03 * f.browUp - 0.024 * f.browDown + 0.006 * f.browIn - 0.008 * bl, a = k * (0.36 * f.browDown - 0.4 * f.browIn); g.save(); g.translate(u(x - k * 0.008 * f.browDown), w(by)); g.rotate(-a); g.fillStyle = C.brow; g.fillRect(-px(0.046), -px(cobb ? 0.0115 : 0.008), px(0.092), px(cobb ? 0.023 : 0.016)); g.restore();
    }
    // the mouth: straight lines only. Corners step up for a smile and down for a frown
    const rd = m.round, W = (cobb ? 0.074 : 0.066) * (1 + 0.16 * clamp(m.wide, -1, 1) + 0.2 * Math.max(0, sm)) * (1 - 0.5 * rd), open = 0.078 * m.jaw * (1 - 0.1 * rd) + 0.022 * rd * (1 - m.press) + 0.013 * m.bite, Y = -0.1, c = 0.02 * sm * (1 - 0.8 * rd), t = Y + open * 0.22, b = Y - open * 0.86;
    if (open > 0.006) {
      const shape = [[-W, t + c], [-W * 0.62, t], [W * 0.62, t], [W, t + c], [W * (0.95 - 0.1 * (1 - rd)), b + 0.3 * open], [W * 0.6, b], [-W * 0.6, b], [-W * (0.95 - 0.1 * (1 - rd)), b + 0.3 * open]]; g.save(); poly(shape); g.closePath(); g.fillStyle = C.mouth; g.fill(); g.clip();
      g.fillStyle = C.blush; const th = open * (0.3 + 0.3 * m.tongue); g.fillRect(u(-W * 0.5), w(b + th), px(W), px(th + 0.01)); const tt = clamp(m.teeth * 1.2) * (1 - 0.75 * rd); if (tt > 0.05) { g.fillStyle = '#fffaf0'; g.fillRect(u(-W), w(t + Math.max(0, c) + 0.002), px(W * 2), px(Math.max(0, c) + 0.002 + Math.max(0.016 * tt, m.bite * 0.018))) } g.restore();
      poly(shape); g.closePath(); g.strokeStyle = C.mouth; g.lineWidth = px(0.007); g.stroke();
    } else { poly([[-W, Y + c], [-W * 0.62, Y], [W * 0.62, Y], [W, Y + c]]); g.strokeStyle = C.mouth; g.lineWidth = px(0.013 - 0.003 * m.press); g.stroke() }
    map.needsUpdate = true;
  }
  // ---------- moving it ----------
  const solver = makeSolver(THREE, rest, true), chin = V(0, rest.head.y + HEAD.y - HEAD.h / 2 + 0.02, zf + 0.01);
  function pose(p, base, view, light) {
    if (base) for (const s of ['L', 'R']) p.arms[s].g = smooth((p.arms[s].w - 0.6) / 0.4);
    const r = solver.solve(p, { base, chin, view }); for (const b of solver.bones) bones[b].quaternion.copy(r.n[b]); bones.hips.position.copy(rest.hips).add(r.hips); root.position.y = 0.026 * (p.hop || 0); if (light) return;
    const turn = p.hips.ry + p.spine.ry + p.head.ry, nod = p.hips.rx + p.spine.rx + p.head.rx; drawFace(p, clamp(p.gaze.x - turn, -0.6, 0.6), clamp(p.gaze.y + nod, -0.45, 0.45));
  }
  return { root, solver, chin, pose, springs: makeDangles(THREE, root, dangles), snap: 1.4, hipsHeight: 0.44, found: { mode: 'drawn', springs: dangles.length, arms: true, legs: true }, marks: { top: rest.head.y + top + (cobb ? 0.155 : 0.15), eye: rest.head.y + HEAD.y + EY, chin: chin.y, hips: 0.44, half: 0.33, width: 0.66, arm: solver.armLen, headHalf: 0.3 }, toon: false };
}