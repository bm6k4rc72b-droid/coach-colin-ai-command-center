// ===== Strikes: each weapon family swings its own way (katana draw-cuts and iaido, buster sweeps and giant-crushers,
// gunblade cuts with a trigger blast), and every hit lands harder: slash arcs, blood on the ground, bleeding, hit-stop
// and camera punch, lock-on dashes across the field, gunblade shots, chain kills and short kill-cams. =====
const STRIKE_NAMES = { slash1: 'A', flowA: 'A', beat1: 'A', slash2: 'B', flowB: 'B', beat2: 'B', slash3: 'C', flowC: 'C', heavy: 'H' };
const STRIKE_BASE = {}; for (const n of Object.keys(STRIKE_NAMES)) STRIKE_BASE[n] = { ...ATK[n] };
ATK.gshot = { dur: 0.62, hit: 99, range: 0, arc: 0, mult: 0, st: 0, lunge: 0 };
function applyWeaponStats() {
  const w = weaponDef(), s = w.stats, etch = 1 + 0.12 * GEAR.etch, lungeK = w.kind === 'katana' ? 1.2 : w.kind === 'buster' ? 0.85 : 1;
  for (const [n, b] of Object.entries(STRIKE_BASE)) { const A = ATK[n]; A.dur = b.dur / s.spd; A.hit = b.hit / s.spd; A.range = b.range + s.reach; A.arc = Math.min(Math.PI, b.arc * s.arc); A.mult = b.mult * s.dmg * etch; A.lunge = b.lunge * lungeK; }
}

// souls/free-flow switching rewrites these timings, so re-apply the weapon on top of whichever style is active
const _applyStyleStr = applyStyle;
applyStyle = function () { for (const [n, b] of Object.entries(STRIKE_BASE)) Object.assign(ATK[n], b); _applyStyleStr(); for (const n of Object.keys(STRIKE_BASE)) STRIKE_BASE[n] = { ...ATK[n] }; applyWeaponStats(); };

// ---------- poses per weapon family (k runs 0..1 through the swing) ----------
const twoHand = (v, off = 0.35) => { v[C.sLX] = v[C.sRX] * 0.95; v[C.sLZ] = v[C.sRZ] + off; v[C.eLX] = v[C.eRX] - 0.2; };
const stance = (v, h, lf, rb) => { v[C.hipY] = h; v[C.tLX] = -lf; v[C.kLX] = lf * 1.1; v[C.tRX] = rb; v[C.kRX] = rb * 0.6; };
const KIT_POSES = {
  katana: {
    A(k, v) { const e = smooth(0.12, 0.42, k), r = 1 - smooth(0.75, 1, k); v[C.sRX] = -1.25; v[C.sRZ] = lerp(-1.65, 0.95, e); v[C.eRX] = lerp(-1.0, -0.08, e); twoHand(v); v[C.chYaw] = lerp(-0.95, 0.95, e) * (0.4 + 0.6 * r); v[C.hipYaw] = lerp(-0.35, 0.35, e); v[C.spX] = 0.2; stance(v, lerp(0.86, 0.78, e), 0.75 * r + 0.1, 0.45); },
    B(k, v) { const e = smooth(0.12, 0.4, k); v[C.sRX] = lerp(-0.35, -2.5, e); v[C.sRZ] = lerp(0.75, -0.95, e); v[C.eRX] = lerp(-0.7, -0.1, e); twoHand(v); v[C.chYaw] = lerp(0.75, -0.7, e); v[C.hipYaw] = lerp(0.3, -0.3, e); v[C.spX] = lerp(0.4, -0.05, e); v[C.tRX] = -0.65; v[C.kRX] = 0.75; v[C.tLX] = 0.4; v[C.kLX] = 0.2; v[C.hipY] = 0.8; },
    C(k, v) { const up = smooth(0, 0.3, k), dn = smooth(0.3, 0.46, k); v[C.sRX] = lerp(-0.4, -3.05, up) + dn * 2.6; v[C.eRX] = lerp(-0.3, -1.25, up) + dn * 1.15; v[C.sRZ] = -0.05; v[C.sLX] = v[C.sRX]; v[C.sLZ] = 0.32; v[C.eLX] = v[C.eRX]; v[C.spX] = -0.15 * up + 0.6 * dn; v[C.hipY] = 0.92 + 0.07 * up * (1 - dn) - 0.24 * dn; v[C.tLX] = -0.95 * dn; v[C.kLX] = 1.05 * dn; v[C.tRX] = 0.5 * dn; v[C.kRX] = 0.5 * dn; },
    H(k, v) { // iaido: crouch with the blade low, a lunging draw-thrust, then the blood-flick
      const draw = smooth(0, 0.3, k), th = smooth(0.32, 0.45, k), fl = smooth(0.62, 0.85, k);
      v[C.hipY] = lerp(0.92, 0.7, draw) + 0.06 * fl; v[C.spX] = 0.35 * draw - 0.1 * fl; v[C.tLX] = -0.6 * draw - 0.55 * th; v[C.kLX] = 0.8 * draw + 0.4 * th; v[C.tRX] = 0.3 * draw + 0.45 * th; v[C.kRX] = 0.6 * draw;
      v[C.sRX] = lerp(lerp(-0.2, -0.9, draw), -1.55, th) + fl * 0.9; v[C.eRX] = lerp(-1.3 * draw, -0.02, th) - fl * 0.4; v[C.sRZ] = lerp(0.6 * draw, 0.05, th) - fl * 1.5; v[C.chYaw] = lerp(-0.7 * draw, 0.25, th); v[C.sLX] = -0.5 * draw; v[C.sLZ] = 0.5 + 0.4 * fl; v[C.eLX] = -0.9 * draw;
    },
  },
  buster: {
    A(k, v) { const w = smooth(0, 0.3, k), e = smooth(0.3, 0.55, k); v[C.sRX] = lerp(-1.2, -2.0, w) * (1 - e) - 1.35 * e; v[C.sRZ] = lerp(-0.4, -1.3, w) * (1 - e) + 0.95 * e; v[C.eRX] = lerp(-0.6, -1.1, w) * (1 - e) - 0.15 * e; twoHand(v, 0.3); v[C.chYaw] = -1.25 * w * (1 - e) + 1.15 * e; v[C.hipYaw] = -0.45 * w * (1 - e) + 0.5 * e; v[C.spX] = 0.25; stance(v, 0.76, 0.7, 0.55); },
    B(k, v) { const w = smooth(0, 0.25, k), e = smooth(0.25, 0.5, k); v[C.sRX] = -1.4; v[C.sRZ] = lerp(0.95, 1.1, w) * (1 - e) - 1.5 * e; v[C.eRX] = -0.2; twoHand(v, 0.3); v[C.chYaw] = lerp(1.1, 1.25, w) * (1 - e) - 1.1 * e; v[C.hipYaw] = 0.45 * (1 - e) - 0.5 * e; v[C.spX] = 0.25; stance(v, 0.76, 0.55, 0.7); },
    C(k, v) { // the giant-crusher: a hop, the slab overhead, and down into the ground
      const up = smooth(0, 0.38, k), dn = smooth(0.38, 0.52, k); v[C.sRX] = lerp(-0.5, -3.1, up) + dn * 2.9; v[C.eRX] = lerp(-0.4, -1.0, up) + dn * 1.0; v[C.sRZ] = -0.1; v[C.sLX] = v[C.sRX]; v[C.sLZ] = 0.28; v[C.eLX] = v[C.eRX];
      v[C.spX] = -0.25 * up + 0.95 * dn; v[C.hipY] = 0.92 + 0.14 * up * (1 - dn) - 0.36 * dn; v[C.tLX] = -1.0 * up * (1 - dn) - 1.25 * dn; v[C.kLX] = 0.9 * up * (1 - dn) + 1.55 * dn; v[C.tRX] = 0.2 - 0.5 * dn; v[C.kRX] = 0.4 + 0.9 * dn;
    },
    H(k, v) { const w = smooth(0, 0.25, k), sp = smooth(0.25, 0.8, k); stance(v, 0.8, 0.55, 0.5); v[C.sRX] = -1.5; v[C.sRZ] = lerp(-0.4, -1.1, w); v[C.eRX] = -0.1; v[C.sLX] = -1.45; v[C.sLZ] = -0.6; v[C.eLX] = -0.3; v[C.chYaw] = -0.9 * w; v[C.hipYaw] = -0.5 * w + sp * TAU * 1.5; v[C.spX] = 0.2; },
  },
  gunblade: {
    A(k, v) { const e = smooth(0.12, 0.42, k); v[C.sRX] = -1.3; v[C.sRZ] = lerp(-1.7, 0.6, e); v[C.eRX] = lerp(-1.0, -0.12, e); v[C.chYaw] = lerp(-0.85, 0.8, e); v[C.hipYaw] = lerp(-0.3, 0.3, e); v[C.spX] = 0.15; v[C.sLX] = -0.5; v[C.sLZ] = 0.75; v[C.eLX] = -0.6; stance(v, 0.84, 0.5, 0.35); },
    B(k, v) { const e = smooth(0.12, 0.42, k); v[C.sRX] = -1.2; v[C.sRZ] = lerp(0.7, -1.7, e); v[C.eRX] = lerp(-1.6, -0.2, e); v[C.chYaw] = lerp(0.8, -0.85, e); v[C.hipYaw] = lerp(0.3, -0.3, e); v[C.spX] = 0.2; v[C.sLX] = -0.3; v[C.sLZ] = 0.7; stance(v, 0.84, 0.35, 0.5); },
    C(k, v) { const up = smooth(0, 0.3, k), dn = smooth(0.3, 0.45, k), rc = k > 0.46 ? Math.exp(-(k - 0.46) * 18) : 0; v[C.sRX] = lerp(-0.5, -2.9, up) + dn * 2.4 - rc * 0.7; v[C.eRX] = lerp(-0.3, -1.1, up) + dn * 1.0 - rc * 0.4; v[C.sRZ] = -0.2; v[C.spX] = -0.15 * up + 0.5 * dn - 0.15 * rc; v[C.hipY] = 0.92 - 0.18 * dn; v[C.tLX] = -0.6 * dn; v[C.kLX] = 0.7 * dn; v[C.tRX] = 0.35 * dn; v[C.sLX] = -0.4; v[C.sLZ] = 0.6; },
    H(k, v) { const aim = smooth(0, 0.22, k), rc = k > 0.32 ? Math.exp(-(k - 0.32) * 12) : 0; v[C.sRX] = -1.55 * aim - rc * 0.75; v[C.eRX] = -0.05 - rc * 0.5; v[C.sRZ] = 0.1; v[C.chYaw] = -0.35 * aim; v[C.hipYaw] = -0.2 * aim; v[C.spX] = 0.05 - rc * 0.2; v[C.sLX] = -1.2 * aim; v[C.sLZ] = -0.35 * aim; v[C.eLX] = -0.7 * aim; stance(v, 0.86, 0.45, 0.4); },
  },
};
for (const [name, key] of Object.entries(STRIKE_NAMES)) {
  const base = COMBAT_POSES[name];
  COMBAT_POSES[name] = function (t, v, ch) { const set = ch === player.ch ? KIT_POSES[weaponDef().kind] : null; if (set) set[key](clamp(t / ATK[name].dur, 0, 1), v, ch); else base(t, v, ch); };
}
COMBAT_POSES.gshot = (t, v) => KIT_POSES.gunblade.H(clamp(t / ATK.gshot.dur, 0, 1), v);

// ---------- effects: slash arcs, blood on the ground, dash streaks, tracers, camera punch ----------
const FX = { arcs: [], ai: 0, decals: [], di: 0, lines: [], fov: 0, chainT: -9, chainN: 0, savedDist: null, ready: false };
function arcGeo(seg = 36, span = Math.PI * 0.95) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= seg; i++) { const a = -span / 2 + (span * i) / seg; for (const [r, v] of [[0.72, 0], [1, 1]]) { pos.push(Math.cos(a) * r, Math.sin(a) * r, 0); uv.push(i / seg, v); } }
  for (let i = 0; i < seg; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
function canvasTex(w, h, draw) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; }
function initStrikeFx() {
  if (FX.ready) return; FX.ready = true;
  const arcTex = canvasTex(256, 32, (x, w, h) => { const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.75, 'rgba(255,255,255,0.55)'); g.addColorStop(0.97, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); const v = x.createLinearGradient(0, 0, 0, h); v.addColorStop(0, 'rgba(0,0,0,1)'); v.addColorStop(0.6, 'rgba(0,0,0,0.3)'); v.addColorStop(0.92, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.8)'); x.globalCompositeOperation = 'destination-out'; x.fillStyle = v; x.fillRect(0, 0, w, h); });
  const ag = arcGeo();
  for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(ag, new THREE.MeshBasicMaterial({ map: arcTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); m.rotation.order = 'YXZ'; m.visible = false; m.frustumCulled = false; scene.add(m); FX.arcs.push({ m, t: 0, dur: 0.2, R: 1 }); }
  const bloodTex = canvasTex(128, 128, (x) => { for (let i = 0; i < 30; i++) { const big = i < 3, r = big ? rr(18, 30) : rr(3, 11), a = rand() * TAU, d = big ? rr(0, 10) : rr(14, 58); x.fillStyle = `rgba(${Math.round(rr(90, 130))},4,6,${rr(0.75, 0.95)})`; x.beginPath(); x.ellipse(64 + Math.cos(a) * d, 64 + Math.sin(a) * d * 0.8, r, r * rr(0.55, 1), a, 0, TAU); x.fill(); } });
  const dg = new THREE.PlaneGeometry(1, 1); dg.rotateX(-Math.PI / 2);
  for (let i = 0; i < 44; i++) { const m = new THREE.Mesh(dg, new THREE.MeshStandardMaterial({ map: bloodTex, transparent: true, depthWrite: false, roughness: 0.18, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.visible = false; m.renderOrder = 2; scene.add(m); FX.decals.push({ m, t: 0 }); }
  const streakTex = canvasTex(128, 32, (x, w, h) => { const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,0.9)'); x.fillStyle = g; x.fillRect(0, 0, w, h); const v = x.createLinearGradient(0, 0, 0, h); v.addColorStop(0, 'rgba(0,0,0,1)'); v.addColorStop(0.5, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,1)'); x.globalCompositeOperation = 'destination-out'; x.fillStyle = v; x.fillRect(0, 0, w, h); });
  for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: streakTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); m.visible = false; m.frustumCulled = false; scene.add(m); FX.lines.push({ m, t: 0, dur: 0.2 }); }
}
const rgbCol = (c, k = 1) => [c[0] * k, c[1] * k, c[2] * k];
function spawnArc(c, yaw, mode, rgb, R, flip, dur = 0.2) {
  if (!FX.ready) return; const a = FX.arcs[(FX.ai = (FX.ai + 1) % FX.arcs.length)], m = a.m;
  m.position.copy(c); m.rotation.set(mode === 'v' ? 0 : -Math.PI / 2 + (mode === 'd' ? 0.6 : 0), yaw - Math.PI / 2, 0); m.scale.set(R, flip ? -R : R, R);
  m.material.color.setRGB(...rgb); m.material.opacity = 1; m.visible = true; a.t = dur; a.dur = dur; a.R = R;
}
function spawnDecal(x, z, size, yaw) {
  if (!FX.ready) return; const d = FX.decals[(FX.di = (FX.di + 1) % FX.decals.length)], m = d.m;
  m.position.set(x, groundAt(x, z, player.pos.y + 1.5) + 0.03, z); m.rotation.y = yaw; m.scale.set(size, 1, size * rr(0.8, 1.7)); m.material.opacity = 0.92; m.visible = true; d.t = 40;
}
function spawnStreak(a, b, rgb, width = 1.1, dur = 0.22) {
  if (!FX.ready) return; const l = FX.lines.find((q) => q.t <= 0) || FX.lines[0], m = l.m, d = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
  m.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); m.lookAt(camera.position); m.up.set(0, 1, 0);
  const dir = new THREE.Vector3().subVectors(b, a).normalize(), toCam = new THREE.Vector3().subVectors(camera.position, m.position).normalize(), side = new THREE.Vector3().crossVectors(toCam, dir).normalize(), nrm = new THREE.Vector3().crossVectors(dir, side);
  m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(dir, side, nrm)); m.scale.set(d, width, 1); m.material.color.setRGB(...rgb); m.material.opacity = 1; m.visible = true; l.t = dur; l.dur = dur;
}
function updateStrikeFx(dt) {
  for (const a of FX.arcs) { if (a.t <= 0) continue; a.t -= dt; const k = 1 - a.t / a.dur; if (a.t <= 0) { a.m.visible = false; continue; } const s = a.R * (0.82 + 0.38 * k); a.m.scale.set(s, Math.sign(a.m.scale.y) * s, s); a.m.material.opacity = Math.pow(1 - k, 1.4); }
  for (const d of FX.decals) { if (d.t <= 0) continue; d.t -= dt; if (d.t <= 0) d.m.visible = false; else if (d.t < 6) d.m.material.opacity = 0.92 * (d.t / 6); }
  for (const l of FX.lines) { if (l.t <= 0) continue; l.t -= dt; if (l.t <= 0) l.m.visible = false; else l.m.material.opacity = Math.pow(l.t / l.dur, 1.2); }
}

// ---------- what a hit does, per weapon ----------
const KIT_FEEL = { axe: { stop: 0.05, shake: 0.2, blood: 22, fov: 2.5, snd: 'hit' }, katana: { stop: 0.045, shake: 0.15, blood: 26, fov: 2.5, snd: 'slice' }, buster: { stop: 0.11, shake: 0.45, blood: 34, fov: 5, snd: 'crush' }, gunblade: { stop: 0.055, shake: 0.22, blood: 18, fov: 3, snd: 'hit' } };
const _chest = new THREE.Vector3();
function swingArc(w, key, A) {
  const yaw = player.yaw, c = _chest.set(player.pos.x + Math.sin(yaw) * 0.35, player.pos.y + (key === 'C' ? 1.05 : 1.15), player.pos.z + Math.cos(yaw) * 0.35), col = rgbCol(w.trail, w.kind === 'buster' ? 1.15 : 1);
  if (key === 'C') spawnArc(c, yaw, 'v', col, A.range * 0.8, false, 0.22);
  else if (key === 'H' && w.kind === 'buster') { spawnArc(c, yaw, 'h', col, A.range * 0.95, false, 0.3); spawnArc(c, yaw + Math.PI, 'h', col, A.range * 0.95, false, 0.3); }
  else if (key === 'H' && w.kind === 'katana') spawnArc(c, yaw, 'd', col, A.range * 0.7, true, 0.18);
  else if (!(key === 'H' && w.kind === 'gunblade')) spawnArc(c, yaw, key === 'B' && w.kind === 'katana' ? 'd' : 'h', col, A.range * 0.82, key === 'B', 0.2);
}
function onStrikeHit(e, w, key, dmg) {
  const F = KIT_FEEL[w.kind], dx = e.pos.x - player.pos.x, dz = e.pos.z - player.pos.z, d = Math.hypot(dx, dz) || 1, nx = dx / d, nz = dz / d, big = key === 'C' || key === 'H';
  const c = _chest.set(e.pos.x, (e.visY ?? e.pos.y) + e.T.height * 0.62, e.pos.z);
  bloodBurst(c, nx, nz, Math.round(F.blood * (big ? 1.5 : 1))); if (e.T.armored || e.T.boss) sparks(c, 10);
  spawnArc(c, player.yaw + rr(-0.5, 0.5), 'd', [1.3, 0.12, 0.1], 0.55, rand() < 0.5, 0.16);
  spawnDecal(e.pos.x + nx * rr(0.3, 1.3), e.pos.z + nz * rr(0.3, 1.3), (w.kind === 'buster' ? 1.6 : 1.0) * rr(0.7, 1.3), Math.atan2(nx, nz));
  if (w.kind === 'katana') { e.bleed = Math.max(e.bleed || 0, 3.2); e.bleedDps = Math.max(e.bleedDps || 0, dmg * 0.1 + 2.5); }
  if (w.kind === 'buster' && !e.T.boss && !e.dead) { ensureDuel(e); e.kv.set(nx * (big ? 9 : 5), 0, nz * (big ? 9 : 5)); }
  if (w.kind === 'buster' && key === 'C') { sparks(_v.set(e.pos.x, e.pos.y + 0.1, e.pos.z), 24, [1, 0.75, 0.4]); spawnArc(_v.set(player.pos.x + Math.sin(player.yaw) * 1.6, player.pos.y + 0.15, player.pos.z + Math.cos(player.yaw) * 1.6), player.yaw, 'h', [1.2, 0.8, 0.4], 2.6, false, 0.35); }
  if (w.kind === 'gunblade' && big && GEAR.rounds > 0 && !e.dead) { GEAR.rounds--; GEAR.roundT = 0; setTimeout(() => triggerBlast(e, w, dmg), 70); }
  if (e.dead) onStrikeKill(e, w, key);
}
function triggerBlast(e, w, dmg) {
  const m = COMBAT.sword, p = m && m.userData.muzzle ? m.localToWorld(m.userData.muzzle.clone()) : player.pos.clone().add(_v.set(0, 1.3, 0)), c = new THREE.Vector3(e.pos.x, (e.visY ?? e.pos.y) + e.T.height * 0.6, e.pos.z);
  sparks(p, 18, w.shot); sparks(c, 26, w.shot); spawnStreak(p, c, rgbCol(w.shot, 1.4), 0.35, 0.12); sfx('gunshot'); shake(0.3); FX.fov = Math.max(FX.fov, 4);
  if (!e.dead && e.active) { const dx = e.pos.x - player.pos.x, dz = e.pos.z - player.pos.z, d = Math.hypot(dx, dz) || 1; e.hurt(Math.round(dmg * 0.55 + 6), dx / d, dz / d, 1.2, false, true); floatText(c.clone().add(_v.set(0, 0.6, 0)), 'Trigger!', 'crit'); if (e.dead) onStrikeKill(e, w, 'C'); }
}
function onStrikeKill(e, w, key) {
  if (e._killFx) return; e._killFx = true; setTimeout(() => { e._killFx = false; }, 3000);
  FX.chainN = COMBAT.now - FX.chainT < 1.8 ? FX.chainN + 1 : 1; FX.chainT = COMBAT.now;
  if (FX.chainN >= 2) floatText(player.pos.clone().add(_v.set(0, 2.5, 0)), `Chain kill ×${FX.chainN}`, 'chain');
  const c = _chest.set(e.pos.x, e.pos.y + e.T.height * 0.7, e.pos.z);
  for (let i = 0; i < 3; i++) bloodBurst(c, rr(-0.6, 0.6), rr(-0.6, 0.6), 14);
  spawnDecal(e.pos.x, e.pos.z, rr(1.4, 2.2), rand() * TAU);
  if (CINE.t <= 0 && !STANDOFF.on && (key === 'C' || key === 'H' || FX.chainN >= 2 || COMBAT.lock === e)) {
    slowmo(0.42, 0.2); FX.fov = Math.max(FX.fov, 7); sfx('execute');
    if (rand() < 0.4 || FX.chainN >= 3) cine(player.yaw + Math.PI * (rand() < 0.5 ? 0.6 : -0.6), 3.1, 0.12, 0.9);
  }
}
const _resolveHitStr = resolveHit;
resolveHit = function (A, name) {
  const key = STRIKE_NAMES[name], before = key ? ENEMIES.filter((e) => e.active && !e.dead).map((e) => [e, e.hp]) : null;
  _resolveHitStr(A, name);
  if (!key) return;
  const w = weaponDef(), F = KIT_FEEL[w.kind]; swingArc(w, key, A);
  let n = 0; for (const [e, hp0] of before) if (e.hp < hp0 || e.dead) { n++; onStrikeHit(e, w, key, hp0 - Math.max(0, e.hp)); }
  if (n) { const big = key === 'C' || key === 'H'; hitstop(F.stop * (big ? 1.6 : 1)); shake(F.shake * (big ? 1.5 : 1)); FX.fov = Math.max(FX.fov, F.fov + (big ? 3 : 0)); if (F.snd !== 'hit') sfx(F.snd); }
  else if (w.kind === 'buster') sfx('whoosh');
};

// ---------- gunblade shots: Heavy at range fires a round ----------
function shotTarget() {
  const L = COMBAT.lock && !COMBAT.lock.dead && COMBAT.lock.active ? COMBAT.lock : null;
  if (L) { const d = L.pos.distanceTo(player.pos); if (d > 3.2 && d < 30) return L; }
  const e = nearestEnemy(26, 0.55); return e && e.pos.distanceTo(player.pos) > 3.2 ? e : null;
}
function fireShot(e) {
  const w = weaponDef(); if (!w.shot || !e) return; GEAR.rounds--; GEAR.roundT = 0;
  const m = COMBAT.sword; m.updateMatrixWorld(true); const p = m.userData.muzzle ? m.localToWorld(m.userData.muzzle.clone()) : player.pos.clone().add(_v.set(0, 1.4, 0));
  const c = new THREE.Vector3(e.pos.x, (e.visY ?? e.pos.y) + e.T.height * 0.62, e.pos.z);
  sparks(p, 20, w.shot); spawnStreak(p, c, rgbCol(w.shot, 1.5), 0.28, 0.14); sfx('gunshot'); shake(0.25); FX.fov = Math.max(FX.fov, 4);
  if (!e.dead && e.active) {
    const dx = e.pos.x - player.pos.x, dz = e.pos.z - player.pos.z, d = Math.hypot(dx, dz) || 1, crit = rand() < 0.15;
    const dmg = Math.round((14 + 5 * (COMBAT.level - 1)) * 1.6 * w.stats.dmg * (1 + 0.12 * GEAR.etch) * rr(0.9, 1.1) * (crit ? 1.6 : 1));
    sparks(c, 22, w.shot); bloodBurst(c, dx / d, dz / d, 16); e.hurt(dmg, dx / d, dz / d, 0.9, crit, true); if (e.dead) onStrikeKill(e, w, 'H');
  }
}
const _attackStr = attack;
attack = function (kind) {
  if (kind === 'heavy' && weaponDef().kind === 'gunblade' && UI_STATE.started && !COMBAT.dead && !COMBAT.atk && !COMBAT.dash && !STANDOFF.on && !MOUNT.on && !UI_STATE.dialog) {
    const e = shotTarget();
    if (e && GEAR.rounds > 0) { if (!COMBAT.drawn) sheathe(false); COMBAT.drawT = COMBAT.now; COMBAT.faceYaw = player.yaw = Math.atan2(e.pos.x - player.pos.x, e.pos.z - player.pos.z); COMBAT.atk = { name: 'gshot', t: 0, hit: true, target: e, fired: false }; player.ch.play('gshot', ATK.gshot.dur); return; }
    if (e && !GEAR.rounds) floatText(player.pos.clone().add(_v.set(0, 2.2, 0)), 'Out of rounds', 'blk');
  }
  return _attackStr(kind);
};

// ---------- lock-on: strike a locked foe from much further, dashing in with a streak ----------
const _flowTargetStr = flowTarget;
flowTarget = function (standingOnly) {
  const L = COMBAT.lock && !COMBAT.lock.dead && COMBAT.lock.active ? COMBAT.lock : null;
  if (L && !inputDir() && L.state !== 'executed') { const d = L.pos.distanceTo(player.pos); if (d < 15 && Math.abs(L.pos.y - player.pos.y) < 3 && !(standingOnly && L.state === 'down')) return L; }
  return _flowTargetStr(standingOnly);
};
const _flowStrikeStr = flowStrike;
flowStrike = function (e) {
  const had = FLOW.warp, from = player.pos.clone(); _flowStrikeStr(e);
  if (FLOW.warp && FLOW.warp !== had && e) {
    const w = weaponDef(), d = from.distanceTo(e.pos); FLOW.warp.dur = clamp((d - 1.4) / 26, 0.08, 0.3);
    spawnStreak(from.clone().add(_v.set(0, 1.0, 0)), new THREE.Vector3(e.pos.x, e.pos.y + 1.0, e.pos.z), rgbCol(w.trail, 0.7), 0.55, 0.24);
    for (let i = 0; i < 10; i++) PFX.splash && PFX.splash.emit(from.x + rr(-0.4, 0.4), from.y + 0.1, from.z + rr(-0.4, 0.4), rr(-1.5, 1.5), rr(0.5, 2), rr(-1.5, 1.5), 0.55, 0.5, 0.45, 0.5);
    FX.fov = Math.max(FX.fov, d > 6 ? 6 : 3.5);
  }
};

// ---------- trail in the weapon's own colour ----------
updateTrail = function () {
  const sw = COMBAT.sword; if (!sw) return; const w = weaponDef(), col = w.trail, on = COMBAT.atk && COMBAT.atk.name !== 'gshot'; TRAIL.on = lerp(TRAIL.on, on ? 1 : 0, 0.35);
  sw.updateMatrixWorld(true); _tw.copy(sw.userData.tip).applyMatrix4(sw.matrixWorld); _bw.copy(sw.userData.base).applyMatrix4(sw.matrixWorld);
  TRAIL.tip.pop(); TRAIL.base.pop(); TRAIL.tip.unshift(_tw.clone()); TRAIL.base.unshift(_bw.clone());
  const P = TRAIL.mesh.geometry.attributes.position, Cc = TRAIL.mesh.geometry.attributes.color;
  for (let i = 0; i < TRAIL.n; i++) { P.setXYZ(i * 2, TRAIL.tip[i].x, TRAIL.tip[i].y, TRAIL.tip[i].z); P.setXYZ(i * 2 + 1, TRAIL.base[i].x, TRAIL.base[i].y, TRAIL.base[i].z); const a = (1 - i / TRAIL.n) * TRAIL.on; Cc.setXYZ(i * 2, col[0] * a, col[1] * a, col[2] * a); Cc.setXYZ(i * 2 + 1, col[0] * 0.15 * a, col[1] * 0.15 * a, col[2] * 0.15 * a); }
  P.needsUpdate = true; Cc.needsUpdate = true; TRAIL.mesh.visible = TRAIL.on > 0.02;
};

// ---------- bleeding ----------
const _updEnemyStr = Enemy.prototype.update;
Enemy.prototype.update = function (dt) {
  _updEnemyStr.call(this, dt);
  if (this.bleed > 0 && !this.dead && this.active) {
    this.bleed -= dt; this.hp -= this.bleedDps * dt;
    if (PFX.blood && rand() < dt * 16) PFX.blood.emit(this.pos.x + rr(-0.2, 0.2), (this.visY ?? this.pos.y) + this.T.height * rr(0.4, 0.75), this.pos.z + rr(-0.2, 0.2), rr(-0.4, 0.4), rr(-0.5, 0.3), rr(-0.4, 0.4), 0.45, 0.02, 0.03, 0.8);
    if (rand() < dt * 0.8) spawnDecal(this.pos.x + rr(-0.3, 0.3), this.pos.z + rr(-0.3, 0.3), rr(0.25, 0.45), rand() * TAU);
    if (this.hp <= 0) { this.hp = 0; this.trueKill = true; this.bleed = 0; floatText(this.pos.clone().add(_v.set(0, this.T.height + 0.3, 0)), 'Bled out', 'crit'); this.die(0, 0); }
  }
  if (this.dead) this.bleed = 0;
};

// ---------- per frame ----------
const _updHeroStr = updateHeroCombat;
updateHeroCombat = function (dt) {
  _updHeroStr(dt); initStrikeFx(); updateStrikeFx(dt);
  const a = COMBAT.atk; if (a && a.name === 'gshot' && !a.fired && a.t >= 0.2) { a.fired = true; fireShot(a.target); }
  if (CINE.t <= 0) {
    if (COMBAT.lock && !COMBAT.lock.dead && COMBAT.inFight) { if (FX.savedDist === null) FX.savedDist = cam.dist; cam.dist = lerp(cam.dist, Math.min(FX.savedDist, 4.1), Math.min(1, dt * 2)); }
    else if (FX.savedDist !== null) { cam.dist = lerp(cam.dist, FX.savedDist, Math.min(1, dt * 2)); if (Math.abs(cam.dist - FX.savedDist) < 0.05) { cam.dist = FX.savedDist; FX.savedDist = null; } }
  }
};
const _updCamStr = updateCamera;
updateCamera = function (dt) {
  _updCamStr(dt);
  if (FX.fov > 0.02) { camera.fov = 60 - FX.fov; FX.fov *= Math.pow(0.0006, dt); camera.updateProjectionMatrix(); }
  else if (camera.fov !== 60) { camera.fov = 60; FX.fov = 0; camera.updateProjectionMatrix(); }
};
const _sfxStr = sfx;
sfx = function (name) {
  if (!AUD.ctx) return _sfxStr(name);
  if (name === 'slice') { noiseBurst(0.12, 0.22, 3800, 'highpass'); tone(1400, 0.12, 0.03, 'sawtooth', 0.4); }
  else if (name === 'crush') { noiseBurst(0.35, 0.5, 260); tone(70, 0.4, 0.3, 'sine', 0.5); }
  else if (name === 'gunshot') { noiseBurst(0.22, 0.6, 1800, 'bandpass'); noiseBurst(0.5, 0.35, 300); tone(110, 0.25, 0.2, 'square', 0.4); }
  else if (name === 'clang') { tone(1180, 0.5, 0.035, 'triangle', 0.98); tone(2650, 0.35, 0.02, 'sine', 0.99); noiseBurst(0.05, 0.06, 4000, 'highpass'); }
  else _sfxStr(name);
};
setTimeout(() => { window.__game._s = () => ({ FX, ATK, KIT_POSES, applyWeaponStats, fireShot, shotTarget }); }, 0);
