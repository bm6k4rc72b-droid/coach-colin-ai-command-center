// ===== THE ARC OF AURVANGR: a sci-fi war realm behind the Ring-Gate in Valdrheim.
// A world built in a ring around a dying star, where the Einherjar Legion holds the line against the Vharr Dominion.
// First- and third-person shooting, a running war of NPC squads, a five-mission story that starts the moment you step
// through, and a deep progression of ranks, medals, commendations, challenges and armour customisation.
// Every faction, character, weapon, suit and place here is an ORIGINAL design. The armour lines are only inspired
// by classic sci-fi shooter armour (sealed visor assault plate), bounty-hunter plate (T-slit helm, jetpack) and
// grimdark power armour (vast pauldrons, eye lenses); no names, logos or likenesses are copied.
// Libraries: Yuka (squad steering, github.com/Mugen87/yuka), three-mesh-bvh (bullet ray casts,
// github.com/gkjohnson/three-mesh-bvh) and ZzFX (sci-fi sound synthesis, github.com/KilledByAPixel/ZzFX, MIT).
// This file: state, terrain, the realm hooks, the battlefield, the sky, the Ring-Gate, audio and effects. =====
const WZ = {
  C: new THREE.Vector3(0, 0, -2400), R: 330, built: false, on: false, here: false, saved: null, t: 0,
  view: 'third', aim: 0, zoomLvl: 0, fovNow: 60, sens: 1,
  units: [], allies: [], foes: [], proj: [], nades: [], pickups: [], solid: [], bvh: null, Y: null, yMgr: null,
  prof: null, hp: 100, maxHp: 100, sh: 100, maxSh: 100, shT: 0, hurtT: -9, dead: false, deadT: 0, killer: null, lastKiller: null,
  streak: 0, multi: 0, multiT: 0, slot: 0, wpn: [], fireT: 0, burst: 0, reloadT: 0, meleeT: 0, swapT: 0, trig: false, aimHeld: false,
  frag: 2, sticky: 2, abil: { fuel: 1, cd: 0, on: 0, os: 0, camo: 0 }, ammoT: 0, bloom: 0, burstT: 0, trigEdge: false, jetHeld: false, jetOn: false, throwT: 0, reloadDur: 1,
  m: null, mi: -1, radio: [], radioCur: null, radioT: 0, cine: 0, heat: 0, diff: 1, ff: null,
  rig: null, vm: null, vmGun: null, recoil: 0, bob: 0, sway: new THREE.Vector2(), kick: 0, flash: 0,
  sky: null, ring: null, planet: null, ships: [], fighters: [], fires: [], sites: {}, gate: null, home: null, spawn: null,
  hud: null, markers: [], feed: [], medalQ: [], lastShotAt: -9, zoomNow: 1, retK: 0, overFoe: false, camD: 0, ui: null, rechargeOn: false, barrier: null, god: false,
  yaw: 0, lowT: 0, jetSnd: 0, dirty: false, saveT: 0, checkpoint: null, populated: false, bossShield: false, lastPierce: -9,
};
const WZ_TOUCH = IS_TOUCH;
const wzP = (lx, lz) => [WZ.C.x + lx, WZ.C.z + lz];
const wzV = (lx, lz, y = 0) => new THREE.Vector3(WZ.C.x + lx, y, WZ.C.z + lz);
function inWarzone(x, z) { return Math.abs(x - WZ.C.x) < WZ.R + 20 && Math.abs(z - WZ.C.z) < WZ.R + 20; }
const _realmAtWz = realmAt;
realmAt = function (x, z) { return inWarzone(x, z) ? 'arc' : _realmAtWz(x, z); };

// ---------------------------------------------------------------- terrain: rolling scorched hills, craters, a ring of ridges
const WZ_SITES = {
  base: { x: 0, z: 236, r: 46, h: 6 }, relay: { x: 0, z: -6, r: 21, h: 8.5 }, batA: { x: -150, z: -40, r: 15, h: 9 },
  batB: { x: 156, z: -86, r: 15, h: 10 }, batC: { x: -58, z: -152, r: 15, h: 9.5 }, crash: { x: 176, z: 72, r: 22, h: 5.5 },
  citadel: { x: 0, z: -248, r: 56, h: 12 }, west: { x: -170, z: 150, r: 14, h: 6 },
  ivory: { x: 165, z: -195, r: 30, h: 9 },
};
const WZ_SITE_LIST = Object.values(WZ_SITES), WZ_CRATERS = [];
{ let s = 7; const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  for (let i = 0; i < 70 && WZ_CRATERS.length < 46; i++) { const x = (r() - 0.5) * 520, z = (r() - 0.5) * 480 - 10, rad = 3 + r() * 7; if (WZ_SITE_LIST.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + rad + 8)) continue; WZ_CRATERS.push([x, z, rad, 0.8 + rad * 0.16]); } }
function wzBaseH(lx, lz) {
  let h = 5 + 2.6 * Math.sin(lx * 0.019 + 1.3) * Math.cos(lz * 0.016 - 0.4) + 1.5 * Math.sin(lx * 0.043 - lz * 0.031 + 2) + 0.55 * Math.sin(lx * 0.12 + lz * 0.095) * Math.cos(lz * 0.13 - lx * 0.05);
  const e = Math.max(Math.abs(lx), Math.abs(lz)); h += smooth(250, 335, e) * (30 + 9 * Math.sin(lx * 0.05 + lz * 0.04) + 5 * Math.sin(lx * 0.13 - lz * 0.11));
  return h;
}
function wzHraw(lx, lz) {
  let h = wzBaseH(lx, lz);
  for (const c of WZ_CRATERS) { const dx = lx - c[0], dz = lz - c[1], R = c[2] * 1.4; if (dx * dx + dz * dz > R * R) continue; const d = Math.sqrt(dx * dx + dz * dz) / c[2]; h += d < 1 ? -c[3] * (1 - d * d) : c[3] * 0.3 * (1 - (d - 1) / 0.4); }
  for (const s of WZ_SITE_LIST) { const d = Math.hypot(lx - s.x, lz - s.z); if (d < s.r + 20) h = lerp(s.h, h, smooth(s.r, s.r + 20, d)); }
  return h;
}
const WZH = { N: 341, S: 2, half: 340, g: null };
function wzBakeHeights() { const { N, S, half } = WZH, g = new Float32Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) g[j * N + i] = wzHraw(i * S - half, j * S - half); WZH.g = g; }
function wzH(lx, lz) {
  const { N, S, half, g } = WZH; if (!g) return wzHraw(lx, lz);
  const fx = clamp((lx + half) / S, 0, N - 1.001), fz = clamp((lz + half) / S, 0, N - 1.001), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * N + i;
  return (g[k] * (1 - u) + g[k + 1] * u) * (1 - v) + (g[k + N] * (1 - u) + g[k + N + 1] * u) * v;
}
const _terrainHWz = terrainH;
terrainH = function (x, z) { return inWarzone(x, z) ? wzH(x - WZ.C.x, z - WZ.C.z) : _terrainHWz(x, z); };
const wzGround = (lx, lz) => wzH(lx, lz);

// ---------------------------------------------------------------- materials and canvas textures
const WZM = {};
function wzTex(w, h, draw, rep = 1) { const t = rcCanvas(w, h, draw); t.repeat.set(rep, rep); return t; }
function wzNoise(g, w, h, a, b, n = 2200, sz = 3) { for (let i = 0; i < n; i++) { const v = a + Math.random() * (b - a) | 0; g.fillStyle = `rgba(${v},${v},${v},${Math.random() * 0.5})`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * sz, 1 + Math.random() * sz); } }
function wzMats() {
  if (WZM.metal) return WZM;
  const conc = wzTex(256, 256, (g, w, h) => { g.fillStyle = '#8c8c86'; g.fillRect(0, 0, w, h); wzNoise(g, w, h, 90, 170, 3000); g.fillStyle = 'rgba(40,36,30,0.25)'; for (let i = 0; i < 6; i++) g.fillRect(Math.random() * w, 0, 3 + Math.random() * 8, h); g.strokeStyle = 'rgba(30,30,30,0.5)'; g.strokeRect(1, 1, w - 2, h - 2); });
  const panel = wzTex(256, 256, (g, w, h) => { g.fillStyle = '#6a7076'; g.fillRect(0, 0, w, h); wzNoise(g, w, h, 80, 140, 1500); g.strokeStyle = 'rgba(20,24,28,0.8)'; g.lineWidth = 3; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(0, i * 64); g.lineTo(w, i * 64); g.stroke(); } for (let i = 0; i <= 2; i++) { g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, h); g.stroke(); } g.fillStyle = 'rgba(15,15,15,0.7)'; for (let y = 8; y < h; y += 64) for (let x = 8; x < w; x += 128) { g.fillRect(x, y, 4, 4); g.fillRect(x + 108, y, 4, 4); } });
  const sandbag = wzTex(128, 64, (g, w, h) => { g.fillStyle = '#786a4e'; g.fillRect(0, 0, w, h); for (let y = 0; y < 4; y++) for (let x = -1; x < 4; x++) { const ox = x * 40 + (y % 2) * 20; g.fillStyle = `rgb(${120 + Math.random() * 20 | 0},${104 + Math.random() * 16 | 0},${76 + Math.random() * 12 | 0})`; g.beginPath(); g.roundRect(ox + 1, y * 16 + 1, 38, 14, 6); g.fill(); g.strokeStyle = 'rgba(40,30,20,0.6)'; g.stroke(); } wzNoise(g, w, h, 60, 140, 400, 2); });
  const lines = (col, bg) => wzTex(256, 256, (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = col; g.lineWidth = 3; g.shadowColor = col; g.shadowBlur = 6; for (let i = 0; i < 9; i++) { g.beginPath(); let x = Math.random() * w, y = Math.random() * h; g.moveTo(x, y); for (let k = 0; k < 5; k++) { if (k % 2) x += (Math.random() - 0.5) * 140; else y += (Math.random() - 0.5) * 140; g.lineTo(x, y); } g.stroke(); } g.strokeRect(6, 6, w - 12, h - 12); });
  const vein = (col) => wzTex(256, 256, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.strokeStyle = col; g.shadowColor = col; g.shadowBlur = 10; for (let i = 0; i < 14; i++) { g.lineWidth = 1 + Math.random() * 3; g.beginPath(); let x = Math.random() * w, y = Math.random() * h; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (Math.random() - 0.5) * 70; y += (Math.random() - 0.2) * 60; g.quadraticCurveTo(x + 20, y - 10, x, y); } g.stroke(); } });
  const chit = wzTex(256, 256, (g, w, h) => { g.fillStyle = '#3a2c48'; g.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { const x = Math.random() * w, y = Math.random() * h, r = 10 + Math.random() * 30; const gr = g.createRadialGradient(x, y, 1, x, y, r); gr.addColorStop(0, 'rgba(120,90,150,0.5)'); gr.addColorStop(1, 'rgba(20,10,30,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); } wzNoise(g, w, h, 20, 80, 900); });
  Object.assign(WZM, {
    conc: new THREE.MeshStandardMaterial({ color: 0xa4a49c, map: conc, roughness: 0.92 }),
    metal: new THREE.MeshStandardMaterial({ color: 0x8a9096, map: panel, metalness: 0.65, roughness: 0.42 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x2a2e33, map: panel, metalness: 0.7, roughness: 0.5 }),
    olive: new THREE.MeshStandardMaterial({ color: 0x5c6646, map: panel, metalness: 0.35, roughness: 0.62 }),
    sand: new THREE.MeshStandardMaterial({ color: 0xc8b68e, map: sandbag, roughness: 1 }),
    warden: new THREE.MeshStandardMaterial({ color: 0x9aa4ae, map: panel, metalness: 0.85, roughness: 0.28, emissive: 0x2ad8ff, emissiveIntensity: 1.4, emissiveMap: lines('#5ff', '#000') }),
    vharr: new THREE.MeshStandardMaterial({ color: 0x8a70a0, map: chit, metalness: 0.55, roughness: 0.32, emissive: 0xd040ff, emissiveIntensity: 1.6, emissiveMap: vein('#e5f') }),
    burnt: new THREE.MeshStandardMaterial({ color: 0x232120, map: panel, metalness: 0.4, roughness: 0.9 }),
    rock: new THREE.MeshStandardMaterial({ color: 0x6a665e, map: TEX.rock || conc, roughness: 0.95 }),
    pad: new THREE.MeshStandardMaterial({ color: 0x4a4e52, map: panel, metalness: 0.5, roughness: 0.6 }),
    cyan: new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 2.4, 3.2), toneMapped: false }),
    mag: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.8, 0.5, 3.0), toneMapped: false }),
    amber: new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.7, 0.5), toneMapped: false }),
    red: new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 0.25, 0.2), toneMapped: false }),
    white: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.4, 2.3), toneMapped: false }),
    cloth: new THREE.MeshStandardMaterial({ color: 0x3a4430, roughness: 1, side: THREE.DoubleSide }),
  });
  return WZM;
}
// a flag of the Einherjar Legion: a raven over a ring
function wzEmblem(bg = '#22303a', fg = '#e8e0c8') {
  return rcCanvas(256, 256, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 10; g.beginPath(); g.arc(128, 128, 86, 0, TAU); g.stroke();
    g.fillStyle = fg; g.beginPath(); g.moveTo(40, 120); g.quadraticCurveTo(100, 70, 128, 108); g.quadraticCurveTo(156, 70, 216, 120); g.quadraticCurveTo(170, 110, 150, 140); g.lineTo(140, 190); g.lineTo(128, 176); g.lineTo(116, 190); g.lineTo(106, 140); g.quadraticCurveTo(86, 110, 40, 120); g.fill();
    g.beginPath(); g.arc(128, 100, 12, 0, TAU); g.fill(); g.beginPath(); g.moveTo(128, 92); g.lineTo(150, 100); g.lineTo(128, 106); g.fill();
  });
}

// ---------------------------------------------------------------- building the battlefield
function wzBox(b, mat, lx, y0, lz, sx, sy, sz, rot = 0, col = true) { const [x, z] = wzP(lx, lz); return B(b, mat, x, y0, z, sx, sy, sz, rot, col); }
function wzGeo(b, mat, geo, lx, y, lz, ry = 0, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1) { const [x, z] = wzP(lx, lz); b.add(mat, geo, xform(x, y, z, ry, rx, rz, sx, sy, sz)); }
function wzCol(lx, lz, hx, hz, rot, y0, y1) { const [x, z] = wzP(lx, lz); return addCollider(x, z, hx, hz, rot, y0, y1); }
function wzBuildTerrain() {
  const S = 680, N = 300, geo = new THREE.PlaneGeometry(S, S, N, N); geo.rotateX(-Math.PI / 2);
  const P = geo.attributes.position, col = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) {
    const lx = P.getX(i), lz = P.getZ(i), h = wzH(lx, lz); P.setY(i, h);
    const n1 = Math.sin(lx * 0.07 + Math.sin(lz * 0.05) * 2) * Math.cos(lz * 0.06 - lx * 0.02), n2 = Math.sin(lx * 0.31 + lz * 0.27) * 0.5 + 0.5;
    let r = 0.2 + n2 * 0.04, gg = 0.185 + n2 * 0.035, bb = 0.16 + n2 * 0.03; // scorched loam
    const grass = smooth(0.25, 0.7, n1) * (1 - smooth(200, 260, Math.max(Math.abs(lx), Math.abs(lz)))); r = lerp(r, 0.2, grass); gg = lerp(gg, 0.25, grass); bb = lerp(bb, 0.16, grass);
    let ash = 0; for (const c of WZ_CRATERS) { const d = Math.hypot(lx - c[0], lz - c[1]) / c[2]; if (d < 1.8) ash = Math.max(ash, 1 - d / 1.8); }
    r = lerp(r, 0.07, ash * 0.85); gg = lerp(gg, 0.065, ash * 0.85); bb = lerp(bb, 0.06, ash * 0.85);
    const rock = smooth(10, 26, h); r = lerp(r, 0.33, rock); gg = lerp(gg, 0.32, rock); bb = lerp(bb, 0.31, rock);
    col[i * 3] = r; col[i * 3 + 1] = gg; col[i * 3 + 2] = bb;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
  const detail = wzTex(256, 256, (g, w, h) => { g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, w, h); wzNoise(g, w, h, 60, 220, 5000, 2); for (let i = 0; i < 50; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '40,40,40' : '200,200,200'},0.25)`; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 2 + Math.random() * 6, 0, TAU); g.fill(); } }, 110);
  const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(1.7, 1.62, 1.5), vertexColors: true, map: detail, roughness: 0.97 });
  const mesh = new THREE.Mesh(geo, mat); mesh.position.set(WZ.C.x, 0, WZ.C.z); mesh.receiveShadow = true; scene.add(mesh); WZ.terrain = mesh; WZ.solid.push(mesh);
  // boundary walls behind the ridge line
  for (const [x, z, hx, hz] of [[0, -WZ.R, WZ.R, 2], [0, WZ.R, WZ.R, 2], [-WZ.R, 0, 2, WZ.R], [WZ.R, 0, 2, WZ.R]]) wzCol(x, z, hx, hz, 0, -5, 80);
}
function wzRock(b, lx, lz, s) { const y = wzGround(lx, lz), g = new THREE.DodecahedronGeometry(1, 0); wzGeo(b, WZM.rock, g, lx, y + s * 0.2, lz, rand() * TAU, rr(-0.3, 0.3), rr(-0.3, 0.3), s * rr(0.9, 1.5), s * rr(0.6, 1), s * rr(0.9, 1.4)); if (s > 0.9) wzCol(lx, lz, s * 0.9, s * 0.9, 0, y - 1, y + s * 0.9); }
function wzHedgehog(b, lx, lz) { const y = wzGround(lx, lz), g = new THREE.BoxGeometry(0.18, 0.18, 2.2); for (let k = 0; k < 3; k++) wzGeo(b, WZM.dark, g, lx, y + 0.65, lz, k * 1.05, 0.7, k * 0.6); wzCol(lx, lz, 0.6, 0.6, 0, y, y + 1.2); }
function wzBarrier(b, lx, lz, rot, mat = WZM.conc) { const y = wzGround(lx, lz) - 0.15; const g = new THREE.CylinderGeometry(0.22, 0.42, 1.15, 4, 1); g.rotateY(Math.PI / 4); const c = Math.cos(rot), s = Math.sin(rot); wzGeo(b, mat, g, lx, y + 0.58, lz, rot, 0, 0, 1, 1, 3.4); wzCol(lx, lz, 0.4, 1.6, rot, y, y + 1.2); }
function wzSandbags(b, lx, lz, len, rot, h = 1.1) { const y = wzGround(lx, lz) - 0.1; wzBox(b, WZM.sand, lx, y, lz, len, h, 0.9, rot); }
function wzWreck(b, lx, lz, rot, big = false) {
  const y = wzGround(lx, lz) - 0.2, s = big ? 1.35 : 1, c = Math.cos(rot), sn = Math.sin(rot), L = (a, d) => [lx + a * c + d * sn, lz - a * sn + d * c];
  wzBox(b, WZM.burnt, lx, y, lz, 3.4 * s, 1.5 * s, 6.2 * s, rot);
  { const [x, z] = L(0, -0.6 * s); wzGeo(b, WZM.burnt, new THREE.BoxGeometry(2.4 * s, 0.9 * s, 2.8 * s), x, y + 1.95 * s, z, rot + 0.5, 0, 0.15); }
  { const [x, z] = L(0.3, 1.8 * s); wzGeo(b, WZM.burnt, new THREE.CylinderGeometry(0.14, 0.18, 4.2 * s, 8), x, y + 2.1 * s, z, rot + 0.5, Math.PI / 2 - 0.25, 0); }
  for (const sd of [-1, 1]) { const [x, z] = L(sd * 1.85 * s, 0); wzGeo(b, WZM.dark, new THREE.BoxGeometry(0.6 * s, 0.9 * s, 6.6 * s), x, y + 0.45 * s, z, rot); }
  WZ.fires.push({ p: new THREE.Vector3(...[wzP(lx, lz)[0], y + 2.4 * s, wzP(lx, lz)[1]]), s: big ? 1.4 : 1 });
}
function wzMonolith(b, lx, lz, h, tilt = 0) { const y = wzGround(lx, lz) - 1; const g = new THREE.CylinderGeometry(0.9, 2.1, h, 4, 1); wzGeo(b, WZM.warden, g, lx, y + h / 2, lz, rand() * TAU, tilt, tilt * 0.5); wzCol(lx, lz, 1.5, 1.5, 0, y, y + h * 0.8); }
function wzBuildBase(b) {
  const S = WZ_SITES.base, y = S.h, bx = S.x, bz = S.z;
  // a ring of barriers with a gap facing the battlefield
  for (let a = 0; a < TAU; a += 0.085) { const da = angDiff(a, -Math.PI / 2); if (Math.abs(da) < 0.38) continue; wzBarrier(b, bx + Math.cos(a) * 44, bz + Math.sin(a) * 34, -a); }
  for (const [x, z, l, r] of [[-14, -22, 10, 0], [14, -22, 10, 0], [-26, -12, 7, 1.2], [26, -12, 7, -1.2], [0, -30, 8, 0]]) wzSandbags(b, bx + x, bz + z, l, r);
  // two bunkers at the front corners
  for (const sd of [-1, 1]) { const cx = bx + sd * 28, cz = bz - 22; wzBox(b, WZM.conc, cx, y - 0.2, cz + 2.6, 9, 2.6, 0.8); wzBox(b, WZM.conc, cx - 4.1, y - 0.2, cz - 0.5, 0.8, 2.6, 6.6); wzBox(b, WZM.conc, cx + 4.1, y - 0.2, cz - 0.5, 0.8, 2.6, 6.6); wzBox(b, WZM.conc, cx + sd * -2.5, y - 0.2, cz - 3.6, 4, 1.1, 0.8); wzBox(b, WZM.conc, cx, y + 2.4, cz - 0.5, 9.6, 0.6, 7.4); wzBox(b, WZM.sand, cx, y + 3, cz - 0.5, 8, 0.5, 6, 0, false); }
  // command post, antenna and dish
  wzBox(b, WZM.olive, bx - 18, y - 0.2, bz + 18, 14, 4.4, 8); wzBox(b, WZM.dark, bx - 18, y + 4.2, bz + 18, 14.6, 0.4, 8.6, 0, false);
  wzGeo(b, WZM.dark, new THREE.CylinderGeometry(0.12, 0.2, 16, 6), bx - 23, y + 12, bz + 18); for (let k = 1; k < 5; k++) wzGeo(b, WZM.dark, new THREE.BoxGeometry(2.4 - k * 0.4, 0.06, 0.06), bx - 23, y + 4 + k * 3, bz + 18);
  { const g = new THREE.SphereGeometry(2.2, 16, 8, 0, TAU, 0, 1.0); wzGeo(b, WZM.metal, g, bx - 14, y + 6.2, bz + 18, 0.6, -1.0, 0); }
  // the armoury hangar
  const ax = bx + 16, az = bz + 12; for (const [dx, dz] of [[-6, -5], [6, -5], [-6, 5], [6, 5]]) wzBox(b, WZM.metal, ax + dx, y - 0.2, az + dz, 0.5, 6.2, 0.5);
  wzBox(b, WZM.olive, ax, y + 6, az, 13.5, 0.5, 11.5, 0, false); wzBox(b, WZM.metal, ax, y - 0.2, az + 5.6, 12, 3.4, 0.4);
  for (let k = -2; k <= 2; k++) wzBox(b, WZM.dark, ax + k * 2.2, y, az + 5, 1.6, 2.2, 0.5, 0, false);
  wzBox(b, WZM.dark, ax, y - 0.2, az - 1, 1.6, 1.1, 1, 0, true); wzGeo(b, WZM.cyan, new THREE.BoxGeometry(1.3, 0.04, 0.7), ax, y + 0.95, az - 1);
  WZ.sites.armory = wzV(ax, az - 1, y + 0.4);
  // landing pad with amber rim lights and the Legion emblem
  const px = bx - 18, pz = bz - 4; wzGeo(b, WZM.pad, new THREE.CylinderGeometry(9, 9.4, 0.5, 40), px, y + 0.05, pz); wzCol(px, pz, 6.5, 6.5, 0, y - 1, y + 0.3);
  for (let k = 0; k < 16; k++) { const a = k / 16 * TAU; wzGeo(b, WZM.amber, new THREE.BoxGeometry(0.3, 0.12, 0.3), px + Math.cos(a) * 8.6, y + 0.36, pz + Math.sin(a) * 8.6); }
  { const m = new THREE.Mesh(new THREE.CircleGeometry(5.5, 40), new THREE.MeshStandardMaterial({ map: wzEmblem('#3a3e42', '#d8c890'), roughness: 0.8, transparent: true, opacity: 0.9 })); m.rotation.x = -Math.PI / 2; const [x, z] = wzP(px, pz); m.position.set(x, y + 0.32, z); scene.add(m); }
  WZ.sites.pad = wzV(px, pz, y + 0.3);
  // watchtower with a searchlight
  const tx = bx + 34, tz = bz + 24; for (const [dx, dz] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) wzBox(b, WZM.dark, tx + dx, y - 0.2, tz + dz, 0.25, 8, 0.25);
  wzBox(b, WZM.metal, tx, y + 7.8, tz, 4.2, 0.3, 4.2, 0, false); wzBox(b, WZM.sand, tx, y + 8.1, tz - 1.9, 4, 0.9, 0.4, 0, false);
  { const sl = new THREE.SpotLight(0xd8e8ff, 0, 90, 0.22, 0.5, 1.2); const [x, z] = wzP(tx, tz); sl.position.set(x, y + 9.2, z); sl.target.position.set(x, y, z - 50); scene.add(sl, sl.target); WZ.search = sl; }
  // flags of the Legion
  const flagM = new THREE.MeshStandardMaterial({ map: wzEmblem(), roughness: 0.9, side: THREE.DoubleSide });
  WZ.flags = []; for (const [dx, dz] of [[-8, -26], [8, -26], [-30, 22]]) { const [x, z] = wzP(bx + dx, bz + dz); wzGeo(b, WZM.dark, new THREE.CylinderGeometry(0.06, 0.08, 9, 6), bx + dx, y + 4.5, bz + dz); const f = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.6, 8, 1), flagM); f.geometry.translate(1.3, 0, 0); f.position.set(x, y + 8, z); scene.add(f); WZ.flags.push(f); }
  // ammo crates
  WZ.sites.ammo = [];
  for (const [dx, dz] of [[-6, -18], [22, -6], [-36, 0]]) { wzBox(b, WZM.olive, bx + dx, y - 0.1, bz + dz, 1.4, 0.9, 0.9); wzBox(b, WZM.olive, bx + dx + 0.3, y + 0.8, bz + dz, 0.9, 0.6, 0.7, 0.3); const p = wzV(bx + dx, bz + dz, y + 0.6); WZ.sites.ammo.push(p); INTERACT.push({ id: 'wzAmmo', pos: p, r: 2.6, label: 'Restock ammo and grenades' }); }
  INTERACT.push({ id: 'wzArmory', pos: WZ.sites.armory, r: 3.2, label: 'Open the Armory: armour, weapons, abilities (B)' });
  // the parked Land-Ram tank as cover
  { const x = bx + 2, z = bz + 4; wzBox(b, WZM.olive, x, y - 0.1, z, 4.2, 1.7, 7.4, 0.2); wzGeo(b, WZM.olive, new THREE.BoxGeometry(2.8, 1.1, 3.2), x, y + 2.15, z - 0.3, 0.2); wzGeo(b, WZM.dark, new THREE.CylinderGeometry(0.16, 0.2, 4.6, 8), x - 0.55, y + 2.25, z - 3.6, 0.2, Math.PI / 2); for (const sd of [-1, 1]) wzGeo(b, WZM.dark, new THREE.BoxGeometry(0.8, 1.1, 7.8), x + sd * 2.3 * Math.cos(0.2), y + 0.5, z - sd * 2.3 * Math.sin(0.2), 0.2); }
  // the gate home
  WZ.spawn = wzV(bx + 4, bz + 26, y + 0.05);
  { const [x, z] = wzP(bx + 4, bz + 31); WZ.home = wzPortal(x, y, z, 0); INTERACT.push({ id: 'wzHome', pos: new THREE.Vector3(x, y + 1, z), r: 3.4, label: 'Step back through the Ring-Gate to Valdrheim' }); }
}
function wzBuildRelay(b) {
  const S = WZ_SITES.relay, y = S.h;
  wzBox(b, WZM.warden, S.x, y - 1.5, S.z, 24, 3, 24);
  for (let k = 1; k <= 3; k++) for (const [dx, dz, sx, sz] of [[0, 12 + k * 0.9, 8, 0.9], [0, -12 - k * 0.9, 8, 0.9], [12 + k * 0.9, 0, 0.9, 8], [-12 - k * 0.9, 0, 0.9, 8]]) wzBox(b, WZM.metal, S.x + dx, y - 3, S.z + dz, sx, 3 - k * 0.48, sz);
  wzGeo(b, WZM.warden, new THREE.CylinderGeometry(1.2, 3.2, 40, 6), S.x, y + 20, S.z); wzCol(S.x, S.z, 2.6, 2.6, 0, y, y + 40);
  for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + 0.4; wzBox(b, WZM.warden, S.x + Math.cos(a) * 9, y, S.z + Math.sin(a) * 9, 1.4, 1.6, 4, a); }
  const rings = new THREE.Group(); const [x, z] = wzP(S.x, S.z); rings.position.set(x, y, z); scene.add(rings);
  for (let k = 0; k < 3; k++) { const r = new THREE.Mesh(new THREE.TorusGeometry(4.6 - k * 0.9, 0.12, 6, 48), WZM.cyan); r.position.y = 14 + k * 9; r.rotation.x = Math.PI / 2; rings.add(r); }
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 400, 12, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 1.6, 2.4), transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); beam.position.y = 240; rings.add(beam);
  WZ.relay = { rings, beam, pos: new THREE.Vector3(x, y, z), owner: 'foe', cap: 0 };
  for (const [dx, dz, l, r] of [[-20, 26, 8, 0.2], [18, 28, 8, -0.2], [-30, 6, 6, 1.3], [30, -4, 6, -1.3], [0, 34, 6, 0]]) wzSandbags(b, S.x + dx, S.z + dz, l, r);
}
function wzBuildBattery(b, key, i) {
  const S = WZ_SITES[key], y = S.h, face = Math.atan2(WZ_SITES.base.x - S.x, WZ_SITES.base.z - S.z);
  for (let k = -3; k <= 3; k++) { const a = face + k * 0.32, x = S.x + Math.sin(a) * 9, z = S.z + Math.cos(a) * 9; wzBox(b, WZM.vharr, x, y - 0.4, z, 3.2, 2.2, 0.9, a); wzGeo(b, WZM.vharr, new THREE.ConeGeometry(0.35, 2.4, 5), x, y + 2.8, z, 0, 0, 0); }
  const g = new THREE.Group(), [x, z] = wzP(S.x, S.z); g.position.set(x, y, z); g.rotation.y = face; scene.add(g);
  const add = (geo, m, px, py, pz, rx = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(px, py, pz); o.rotation.x = rx; o.castShadow = true; g.add(o); return o; };
  add(new THREE.CylinderGeometry(2.4, 2.8, 1.2, 10), WZM.vharr, 0, 0.6, 0); const tube = add(new THREE.CylinderGeometry(0.6, 0.9, 5.4, 10), WZM.vharr, 0, 3.2, 0.8, 0.55);
  add(new THREE.SphereGeometry(0.75, 14, 10), WZM.mag, 0, 1.6, 0); add(new THREE.TorusGeometry(1.4, 0.12, 6, 30), WZM.mag, 0, 1.25, 0, Math.PI / 2);
  wzCol(S.x, S.z, 2.6, 2.6, 0, y, y + 3);
  const p = new THREE.Vector3(x, y + 1, z); WZ.sites[key] = { g, tube, pos: p, alive: true, idx: i, fireT: rr(3, 8), planted: 0 };
  INTERACT.push({ id: 'wzCharge' + i, pos: p, r: 4.2, label: 'Plant a breaching charge on the plasma mortar' });
}
function wzBuildCrash(b) {
  const S = WZ_SITES.crash, y = S.h;
  wzGeo(b, WZM.burnt, new THREE.BoxGeometry(5, 3.6, 15), S.x, y + 1.2, S.z, 0.7, 0.08, 0.32); wzCol(S.x, S.z, 3.4, 7.5, 0.7, y - 1, y + 3.2);
  wzGeo(b, WZM.olive, new THREE.BoxGeometry(14, 0.4, 3.2), S.x + 1, y + 1.4, S.z + 1.6, 0.7, 0, 0.4); wzGeo(b, WZM.burnt, new THREE.BoxGeometry(1.6, 1.8, 6), S.x - 5.5, y + 1, S.z - 5, 0.9, 0.3, 0.5);
  wzGeo(b, WZM.olive, new THREE.BoxGeometry(0.4, 3.2, 2.6), S.x - 6.2, y + 3.2, S.z - 6.4, 0.7, 0.3, 0.2);
  for (let k = 0; k < 8; k++) { const a = rand() * TAU, r = rr(5, 14); wzGeo(b, WZM.burnt, new THREE.BoxGeometry(rr(0.4, 1.4), rr(0.2, 0.6), rr(0.6, 2)), S.x + Math.cos(a) * r, wzGround(S.x + Math.cos(a) * r, S.z + Math.sin(a) * r) + 0.2, S.z + Math.sin(a) * r, rand() * TAU, rr(-0.4, 0.4), rr(-0.4, 0.4)); }
  for (const [dx, dz, l, r] of [[-10, 10, 6, 0.4], [10, 12, 6, -0.4], [12, -8, 5, 1.2], [-12, -6, 5, -1.1]]) wzSandbags(b, S.x + dx, S.z + dz, l, r, 0.9);
  WZ.fires.push({ p: new THREE.Vector3(...[wzP(S.x, S.z)[0], y + 3.4, wzP(S.x, S.z)[1]]), s: 1.8 }, { p: new THREE.Vector3(...[wzP(S.x - 5.5, S.z - 5)[0], y + 1.8, wzP(S.x - 5.5, S.z - 5)[1]]), s: 1.2 });
  WZ.sites.crash = wzV(S.x, S.z, y);
}
function wzBuildCitadel(b) {
  const S = WZ_SITES.citadel, y = S.h, R = 48;
  for (let a = 0; a < TAU; a += 0.13) { const da = angDiff(a, Math.PI / 2); if (Math.abs(da) < 0.16) continue; const x = S.x + Math.cos(a) * R, z = S.z + Math.sin(a) * R; wzBox(b, WZM.vharr, x, y - 1, z, 6.6, 10, 2.2, -a + Math.PI / 2); }
  for (let a = 0.06; a < TAU; a += TAU / 10) { const x = S.x + Math.cos(a) * (R + 1), z = S.z + Math.sin(a) * (R + 1); wzGeo(b, WZM.vharr, new THREE.CylinderGeometry(1.2, 3, 18, 6), x, y + 8, z); wzGeo(b, WZM.mag, new THREE.ConeGeometry(0.6, 3, 6), x, y + 18.5, z); wzCol(x, z, 2.4, 2.4, 0, y, y + 18); }
  // the hard-light gate, south side
  const gx = S.x, gz = S.z + R; const gm = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.4, 2.8), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }));
  const [x, z] = wzP(gx, gz); gm.position.set(x, y + 4, z); scene.add(gm); WZ.gateWall = { m: gm, c: wzCol(gx, gz, 4, 1, 0, y - 1, y + 10), open: false, pos: new THREE.Vector3(x, y, z) };
  wzGeo(b, WZM.dark, new THREE.CylinderGeometry(R - 2, R - 2, 0.4, 48), S.x, y - 0.1, S.z);
  // throne pylon at the north wall
  const tx = S.x, tz = S.z - 34; wzGeo(b, WZM.vharr, new THREE.CylinderGeometry(1.5, 4.5, 26, 6), tx, y + 13, tz); wzCol(tx, tz, 3.4, 3.4, 0, y, y + 26);
  wzGeo(b, WZM.mag, new THREE.SphereGeometry(2.2, 18, 12), tx, y + 27.5, tz);
  WZ.sites.citadel = wzV(S.x, S.z, y); WZ.sites.throne = wzV(tx, tz, y);
  // three shield pylons that feed the Hierarch
  WZ.pylons = [];
  for (let k = 0; k < 3; k++) { const a = -Math.PI / 2 + (k - 1) * 2.1, px = S.x + Math.cos(a) * 24, pz = S.z + Math.sin(a) * 24 + 4, [qx, qz] = wzP(px, pz); const g = new THREE.Group(); g.position.set(qx, y, qz); scene.add(g);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 1.1, 6, 6), WZM.vharr); pole.position.y = 3; pole.castShadow = true; const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9, 1), WZM.mag); orb.position.y = 6.8; g.add(pole, orb);
    const link = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1, 6, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.5, 2.8), transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); scene.add(link);
    WZ.pylons.push({ g, orb, link, hp: 420, max: 420, alive: true, pos: new THREE.Vector3(qx, y + 6.8, qz), c: wzCol(px, pz, 1, 1, 0, y, y + 7) }); g.visible = false; link.visible = false; }
  for (const [dx, dz] of [[-14, 10], [14, 10], [-20, -14], [20, -14], [0, 18]]) wzBox(b, WZM.vharr, S.x + dx, y, S.z + dz, 4, 1.6, 1.2, dx * 0.05);
}
function wzPortal(x, y, z, yaw) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = yaw; scene.add(g);
  const metal = new THREE.MeshStandardMaterial({ color: 0x9aa4ae, metalness: 0.9, roughness: 0.25 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.7, 0.32, 10, 48), metal); ring.position.y = 3.1; ring.castShadow = true; g.add(ring);
  for (let k = 0; k < 12; k++) { const a = k / 12 * TAU, s = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.5, 0.78), k % 3 ? metal : WZM.cyan || metal); s.position.set(Math.cos(a) * 2.7, 3.1 + Math.sin(a) * 2.7, 0); s.rotation.z = a; g.add(s); }
  for (const sd of [-1, 1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.4, 1.2), metal); leg.position.set(sd * 2.2, 0.5, 0); g.add(leg); }
  const disc = new THREE.Mesh(new THREE.CircleGeometry(2.45, 48), new THREE.MeshBasicMaterial({ map: swirlTex('#bfefff', '#1a3aa0'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
  disc.position.y = 3.1; g.add(disc); return { g, disc, ring };
}
// the Ring-Gate in Valdrheim: the last in the row of realm doors on the square, after the Neon Rift
const WZ_GATE_SPOT = [100, 44, 3.75];
function wzBuildGate() {
  const [x, z, yaw] = WZ_GATE_SPOT, y = groundAt(x, z, 99); wzMats();
  WZ.gate = wzPortal(x, y, z, yaw); WZ.gate.pos = new THREE.Vector3(x, y, z); WZ.gate.out = new THREE.Vector3(x + Math.sin(yaw) * 2.6, y, z + Math.cos(yaw) * 2.6); WZ.gate.yaw = yaw;
  addCollider(x - Math.cos(yaw) * 2.3, z + Math.sin(yaw) * 2.3, 0.4, 0.6, yaw, y, y + 1.2); addCollider(x + Math.cos(yaw) * 2.3, z - Math.sin(yaw) * 2.3, 0.4, 0.6, yaw, y, y + 1.2);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 0.9), new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false, depthWrite: false, side: THREE.DoubleSide, map: rcCanvas(512, 110, (g, w, h) => { g.fillStyle = 'rgba(10,30,50,0.55)'; g.fillRect(0, 0, w, h); g.strokeStyle = '#7fe3ff'; g.lineWidth = 3; g.strokeRect(4, 4, w - 8, h - 8); g.fillStyle = '#bff3ff'; g.font = 'bold 44px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('THE RING-GATE', w / 2, 52); g.font = '24px system-ui, sans-serif'; g.fillText('to the Arc of Aurvangr · a war among the stars', w / 2, 88); }) }));
  sign.position.set(0, 6.9, 0); WZ.gate.g.add(sign);
  INTERACT.push({ id: 'wzGate', pos: new THREE.Vector3(x, y + 1, z), r: 3.4, label: 'Step through the Ring-Gate (sci-fi war zone)' });
}
function wzBuildField(b) {
  for (let i = 0; i < 46; i++) { const x = rr(-250, 250), z = rr(-200, 200); if (WZ_SITE_LIST.some((s) => Math.hypot(s.x - x, s.z - z) < s.r + 6)) continue; wzHedgehog(b, x, z); }
  for (const [x, z, r, big] of [[-60, 120, 0.4, 1], [70, 140, -0.8, 0], [-110, 60, 1.2, 0], [95, 30, 2.4, 1], [-30, 70, -0.3, 0], [40, -60, 0.9, 0], [-95, -100, 0.2, 1], [120, -150, 1.6, 0], [-190, 20, 0.5, 0], [210, -20, -1, 1]]) wzWreck(b, x, z, r, big);
  for (const [x, z, h, t] of [[-80, 20, 22, 0.1], [-40, -60, 30, 0], [60, -30, 26, -0.08], [110, 60, 18, 0.2], [-130, 110, 24, 0], [140, -10, 20, 0.12], [-190, -80, 28, 0], [190, -140, 30, -0.1], [40, 100, 14, 0.3], [-20, 150, 12, -0.25], [-150, -170, 26, 0], [90, -200, 24, 0.05], [230, 130, 22, 0], [-240, 120, 26, 0.1]]) wzMonolith(b, x, z, h, t);
  for (let i = 0; i < 70; i++) { const x = rr(-280, 280), z = rr(-280, 280); if (WZ_SITE_LIST.some((s) => Math.hypot(s.x - x, s.z - z) < s.r + 4)) continue; wzRock(b, x, z, rr(0.6, 2.6)); }
  for (let i = 0; i < 16; i++) { const x = rr(-140, 140), z = rr(40, 180); if (WZ_SITE_LIST.some((s) => Math.hypot(s.x - x, s.z - z) < s.r + 6)) continue; wzSandbags(b, x, z, rr(4, 8), rr(-0.6, 0.6)); }
  for (let i = 0; i < 14; i++) { const x = rr(-160, 160), z = rr(-180, 30); if (WZ_SITE_LIST.some((s) => Math.hypot(s.x - x, s.z - z) < s.r + 6)) continue; wzBox(b, WZM.vharr, x, wzGround(x, z) - 0.3, z, rr(3, 5), 1.8, 0.9, rr(0, TAU)); }
  // the west outpost: a ruined Legion firebase
  const W = WZ_SITES.west; for (let k = 0; k < 5; k++) wzBox(b, WZM.conc, W.x - 8 + k * 4, W.h - 0.2, W.z - 6, 3.6, rr(1, 3), 0.7, rr(-0.1, 0.1)); wzBox(b, WZM.conc, W.x, W.h - 0.2, W.z + 4, 8, 2.4, 6);
}
// sky: the Arc rises from the horizon, a gas giant hangs over the citadel, warships hold station in the clouds
const WZ_RING_VS = `varying vec2 vUv; varying vec3 vDir; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vDir = normalize(w.xyz - cameraPosition); gl_Position = projectionMatrix * viewMatrix * w; }`;
const WZ_RING_FS = `uniform vec3 uSky; uniform float uT; varying vec2 vUv; varying vec3 vDir;
  float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.0), f.x), f.y); }
  void main(){
    vec2 p = vec2(vUv.x * 1400.0, vUv.y * 14.0);
    float land = (n(p * 0.35) + 0.5 * n(p * 1.1) + 0.25 * n(p * 3.3)) / 1.75;
    vec3 c = land < 0.47 ? mix(vec3(0.10, 0.2, 0.33), vec3(0.16, 0.3, 0.42), land / 0.47) : mix(vec3(0.27, 0.34, 0.22), vec3(0.55, 0.49, 0.38), smoothstep(0.55, 0.78, land));
    float cl = smoothstep(0.52, 0.86, n(p * 0.7 + vec2(uT * 0.02, 0.0)) * 0.8 + 0.35 * n(p * 2.6));
    c = mix(c, vec3(0.92, 0.93, 0.95), cl * 0.8);
    float wall = smoothstep(0.05, 0.0, vUv.y) + smoothstep(0.95, 1.0, vUv.y); c = mix(c, vec3(0.5, 0.53, 0.58), clamp(wall, 0.0, 1.0));
    if (gl_FrontFacing) c = vec3(0.28, 0.3, 0.33) * (0.7 + 0.3 * n(p * 3.0));
    float haze = 1.0 - smoothstep(0.0, 0.55, vDir.y);
    c = mix(c, uSky, clamp(0.28 + haze * 0.65, 0.0, 0.96));
    gl_FragColor = vec4(c, 1.0); }`;
const WZ_PLANET_FS = `uniform vec3 uSun; uniform vec3 uSky; varying vec3 vN; varying vec3 vP;
  void main(){ float b = vP.y * 9.0 + sin(vP.x * 4.0 + vP.y * 12.0) * 0.35; vec3 c = mix(vec3(0.62, 0.52, 0.42), vec3(0.85, 0.76, 0.62), 0.5 + 0.5 * sin(b)); c = mix(c, vec3(0.5, 0.36, 0.3), smoothstep(0.7, 1.0, sin(b * 0.37 + 1.0)));
    float l = clamp(dot(normalize(vN), normalize(uSun)) * 1.2 + 0.08, 0.0, 1.0); float rim = pow(1.0 - abs(normalize(vN).z), 3.0);
    gl_FragColor = vec4(mix(c * l, uSky, 0.35) + uSky * rim * 0.4, 1.0); }`;
function wzBuildSky() {
  const sky = new THREE.Group(); scene.add(sky); WZ.sky = sky; sky.visible = false;
  const R = 2400, W = 340, geo = new THREE.CylinderGeometry(R, R, W, 720, 1, true); geo.rotateZ(Math.PI / 2);
  const ring = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: WZ_RING_VS, fragmentShader: WZ_RING_FS, uniforms: { uSky: { value: new THREE.Color(0.62, 0.7, 0.78) }, uT: { value: 0 } }, side: THREE.DoubleSide, fog: false, depthWrite: false }));
  ring.position.set(-820, R - 160, -300); ring.rotation.y = 0.32; ring.renderOrder = -5; ring.frustumCulled = false; sky.add(ring); WZ.ring = ring;
  const pg = new THREE.SphereGeometry(520, 48, 32);
  const planet = new THREE.Mesh(pg, new THREE.ShaderMaterial({ vertexShader: `varying vec3 vN; varying vec3 vP; void main(){ vN = normalMatrix * normal; vP = position / 520.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`, fragmentShader: WZ_PLANET_FS, uniforms: { uSun: { value: new THREE.Vector3(0.6, 0.4, 0.5) }, uSky: { value: new THREE.Color(0.62, 0.7, 0.78) } }, fog: false, depthWrite: false }));
  planet.position.set(900, 1500, -3400); planet.rotation.z = 0.35; planet.renderOrder = -6; sky.add(planet); WZ.planet = planet;
  const moon = new THREE.Mesh(new THREE.SphereGeometry(70, 24, 16), new THREE.MeshBasicMaterial({ color: 0xb8bcc4, fog: false })); moon.position.set(-1600, 1300, -3000); sky.add(moon);
  // warships: Vharr cruisers (organic purple hulls) and Legion frigates (grey blades)
  const vh = new THREE.MeshStandardMaterial({ color: 0x4a3858, metalness: 0.6, roughness: 0.4, emissive: 0x8a2aa0, emissiveIntensity: 0.4, fog: false });
  const lg = new THREE.MeshStandardMaterial({ color: 0x7a8088, metalness: 0.6, roughness: 0.5, fog: false });
  const cruiser = () => { const g = new THREE.Group(); const hull = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), vh); hull.scale.set(40, 22, 150); g.add(hull); for (const sd of [-1, 1]) { const f = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8), vh); f.scale.set(16, 10, 70); f.position.set(sd * 46, -6, 30); g.add(f); } const glow = new THREE.Mesh(new THREE.SphereGeometry(8, 12, 8), WZM.mag); glow.position.set(0, -18, 40); g.add(glow); return g; };
  const frigate = () => { const g = new THREE.Group(); const hull = new THREE.Mesh(new THREE.BoxGeometry(30, 18, 180), lg); g.add(hull); const bridge = new THREE.Mesh(new THREE.BoxGeometry(18, 14, 30), lg); bridge.position.set(0, 14, -40); g.add(bridge); const nose = new THREE.Mesh(new THREE.ConeGeometry(16, 50, 4), lg); nose.rotation.x = -Math.PI / 2; nose.position.z = -115; g.add(nose); for (let k = 0; k < 4; k++) { const e = new THREE.Mesh(new THREE.CircleGeometry(4, 12), WZM.cyan); e.position.set((k % 2 - 0.5) * 16, (k > 1 ? 1 : -1) * 5, 90.5); g.add(e); } return g; };
  for (const [kind, x, y, z, yaw] of [['v', -500, 620, -1500, 0.5], ['v', 700, 760, -1700, -0.4], ['v', 120, 900, -2300, 0.1], ['l', -900, 520, 900, 2.6], ['l', 600, 600, 1100, 3.4]]) {
    const s = kind === 'v' ? cruiser() : frigate(); s.position.set(WZ.C.x + x, y, WZ.C.z + z); s.rotation.y = yaw; scene.add(s); s.visible = false;
    WZ.ships.push({ g: s, kind, base: s.position.clone(), ph: rand() * TAU, fireT: rr(4, 12) });
  }
}
function buildArc() {
  wzMats(); wzBakeHeights(); wzBuildTerrain();
  const b = new Batch('arc'); wzBuildBase(b); wzBuildRelay(b); ['batA', 'batB', 'batC'].forEach((k, i) => wzBuildBattery(b, k, i)); wzBuildCrash(b); wzBuildCitadel(b); wzBuildField(b);
  const meshes = b.build(scene); WZ.solid.push(...meshes);
  wzBuildSky(); wzFxInit(); WZ.built = true;
}
const _buildCityWz = buildCity;
buildCity = function () {
  _buildCityWz();
  try { wzBuildGate(); } catch (e) { console.warn('Ring-Gate', e && e.stack); }
  try { buildArc(); } catch (e) { console.warn('Arc of Aurvangr', e && e.stack); }
};
// leave the grass to Valdrheim
const _updateGrassWz = updateGrass;
updateGrass = function (px, pz) { if (inWarzone(px, pz)) { for (const g of GRASS.tiles.values()) g.visible = false; return; } _updateGrassWz(px, pz); };
const _locationAtWz = locationAt;
locationAt = function (x, z) {
  if (!inWarzone(x, z)) return _locationAtWz(x, z);
  const lx = x - WZ.C.x, lz = z - WZ.C.z, near = (k, r) => Math.hypot(lx - WZ_SITES[k].x, lz - WZ_SITES[k].z) < r;
  return near('base', 50) ? 'Firebase Gjallar · the Arc of Aurvangr' : near('relay', 30) ? 'The Relay Spire' : near('citadel', 60) ? "The Hierarch's Citadel" : near('crash', 30) ? "Squad Hel's crash site" : 'The Arc of Aurvangr · no-man’s-land';
};

// ---------------------------------------------------------------- effects: particles, tracers, bolts, lights, scorch marks
const WFX = { add: null, smoke: null, tracers: null, bolts: null, lights: [], scorch: [], scI: 0, tr: [], trI: 0 };
function wzPoints(n, additive) {
  const geo = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), col = new Float32Array(n * 3), sz = new Float32Array(n), al = new Float32Array(n);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('size', new THREE.BufferAttribute(sz, 1)); geo.setAttribute('alpha', new THREE.BufferAttribute(al, 1));
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, toneMapped: false, uniforms: { uScale: { value: innerHeight / 2 } },
    vertexShader: `attribute float size; attribute float alpha; attribute vec3 color; varying vec3 vC; varying float vA; uniform float uScale; void main(){ vC = color; vA = alpha; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = alpha > 0.0 && -mv.z > 0.25 ? min(size * uScale / -mv.z, 180.0) : 0.0; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: additive ? `varying vec3 vC; varying float vA; void main(){ vec2 d = gl_PointCoord - 0.5; float r = dot(d, d) * 4.0; if (r > 1.0) discard; gl_FragColor = vec4(vC * vA * (1.0 - r) * (1.0 - r), 1.0); }`
      : `varying vec3 vC; varying float vA; void main(){ vec2 d = gl_PointCoord - 0.5; float r = dot(d, d) * 4.0; if (r > 1.0) discard; float a = vA * (1.0 - r) * 0.85; gl_FragColor = vec4(vC, a); }` });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = additive ? 3 : 2; scene.add(pts);
  return { pts, geo, pos, col, sz, al, n, i: 0, v: new Float32Array(n * 3), life: new Float32Array(n), max: new Float32Array(n), grow: new Float32Array(n), g: new Float32Array(n), drag: new Float32Array(n), s0: new Float32Array(n), c0: new Float32Array(n * 3) };
}
function wzFxInit() {
  WFX.add = wzPoints(WZ_TOUCH ? 1600 : 3200, true); WFX.smoke = wzPoints(WZ_TOUCH ? 700 : 1400, false);
  const tg = new THREE.BoxGeometry(1, 1, 1); tg.translate(0, 0, 0.5);
  WFX.tracers = new THREE.InstancedMesh(tg, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), 220);
  WFX.tracers.instanceMatrix.setUsage(THREE.DynamicDrawUsage); WFX.tracers.frustumCulled = false; WFX.tracers.count = 0; scene.add(WFX.tracers);
  WFX.tracers.setColorAt(0, new THREE.Color(1, 1, 1));
  const bg = new THREE.IcosahedronGeometry(1, 1);
  WFX.bolts = new THREE.InstancedMesh(bg, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), 260);
  WFX.bolts.instanceMatrix.setUsage(THREE.DynamicDrawUsage); WFX.bolts.frustumCulled = false; WFX.bolts.count = 0; WFX.bolts.setColorAt(0, new THREE.Color(1, 1, 1)); scene.add(WFX.bolts);
  for (let i = 0; i < 4; i++) { const L = new THREE.PointLight(0xffaa55, 0, 18, 2); L.visible = true; scene.add(L); WFX.lights.push({ L, t: 0, d: 0.1, i: 0 }); }
  const sm = new THREE.MeshBasicMaterial({ map: rcCanvas(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 4, 64, 64, 64); r.addColorStop(0, 'rgba(10,8,6,0.95)'); r.addColorStop(0.6, 'rgba(20,16,12,0.6)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
  for (let i = 0; i < 28; i++) { const m = new THREE.Mesh(new THREE.CircleGeometry(1, 20), sm); m.rotation.x = -Math.PI / 2; m.visible = false; scene.add(m); WFX.scorch.push(m); }
}
function wzEmit(sys, p, v, life, size, rgb, o = {}) {
  const S = sys === 'smoke' ? WFX.smoke : WFX.add; if (!S) return; const i = S.i; S.i = (S.i + 1) % S.n;
  S.pos[i * 3] = p.x; S.pos[i * 3 + 1] = p.y; S.pos[i * 3 + 2] = p.z; S.v[i * 3] = v.x; S.v[i * 3 + 1] = v.y; S.v[i * 3 + 2] = v.z;
  S.life[i] = life; S.max[i] = life; S.s0[i] = size; S.grow[i] = o.grow || 0; S.g[i] = o.g ?? 0; S.drag[i] = o.drag ?? 1.2;
  S.c0[i * 3] = rgb[0]; S.c0[i * 3 + 1] = rgb[1]; S.c0[i * 3 + 2] = rgb[2]; S.al[i] = 1;
}
function wzFxStep(S, dt, additive) {
  const { pos, v, life, max, sz, al, col, c0, s0, grow, g, drag } = S;
  for (let i = 0; i < S.n; i++) {
    if (life[i] <= 0) { if (al[i] !== 0) al[i] = 0; continue; }
    life[i] -= dt; const k = 1 - life[i] / max[i], dr = Math.max(0, 1 - drag[i] * dt);
    v[i * 3] *= dr; v[i * 3 + 1] = v[i * 3 + 1] * dr - g[i] * dt; v[i * 3 + 2] *= dr;
    pos[i * 3] += v[i * 3] * dt; pos[i * 3 + 1] += v[i * 3 + 1] * dt; pos[i * 3 + 2] += v[i * 3 + 2] * dt;
    sz[i] = s0[i] * (1 + grow[i] * k);
    if (additive) { const f = (1 - k) * (1 - k); al[i] = life[i] > 0 ? f : 0; const heat = 1 - k * 0.6; col[i * 3] = c0[i * 3] * heat; col[i * 3 + 1] = c0[i * 3 + 1] * heat * heat; col[i * 3 + 2] = c0[i * 3 + 2] * heat * heat; }
    else { al[i] = life[i] > 0 ? Math.min(1, k * 6) * (1 - k) : 0; col[i * 3] = c0[i * 3]; col[i * 3 + 1] = c0[i * 3 + 1]; col[i * 3 + 2] = c0[i * 3 + 2]; }
  }
  for (const a of ['position', 'color', 'size', 'alpha']) S.geo.attributes[a].needsUpdate = true;
  S.pts.material.uniforms.uScale.value = innerHeight / (2 * Math.tan(camera.fov * Math.PI / 360));
}
const _wzv = new THREE.Vector3(), _wv2 = new THREE.Vector3(), _wq = new THREE.Quaternion(), _wm = new THREE.Matrix4(), _wz = new THREE.Vector3(0, 0, 1), _wc = new THREE.Color();
function wzTracer(a, b, rgb, w = 0.035, speed = 420) {
  const d = _wzv.copy(b).sub(a), len = d.length(); if (len < 0.5) return;
  const t = WFX.tr[WFX.trI] || (WFX.tr[WFX.trI] = { a: new THREE.Vector3(), dir: new THREE.Vector3(), len: 0, t: 0, w, rgb: [1, 1, 1] });
  t.a.copy(a); t.dir.copy(d).divideScalar(len); t.len = len; t.t = 0; t.w = w; t.rgb = rgb; t.speed = speed; t.seg = Math.min(len, 3 + speed * 0.012);
  WFX.trI = (WFX.trI + 1) % 220;
}
function wzLight(p, rgb, inten, dur) {
  let best = WFX.lights[0]; for (const l of WFX.lights) if (l.t <= 0) { best = l; break; } else if (l.t < best.t) best = l;
  best.L.position.copy(p); best.L.color.setRGB(rgb[0], rgb[1], rgb[2]); best.i = inten; best.t = dur; best.d = dur;
}
function wzScorch(p, r) { const m = WFX.scorch[WFX.scI]; WFX.scI = (WFX.scI + 1) % WFX.scorch.length; m.position.set(p.x, terrainH(p.x, p.z) + 0.06, p.z); m.scale.setScalar(r); m.visible = true; }
function wzFxUpdate(dt) {
  if (!WFX.add) return; wzFxStep(WFX.add, dt, true); wzFxStep(WFX.smoke, dt, false);
  let n = 0; const T = WFX.tracers;
  for (const t of WFX.tr) {
    if (!t || t.t < 0) continue; t.t += dt; const head = t.t * t.speed; if (head - t.seg > t.len) { t.t = -1; continue; }
    const s0 = Math.max(0, head - t.seg), s1 = Math.min(t.len, head); if (s1 <= s0) continue;
    _wzv.copy(t.a).addScaledVector(t.dir, s0); _wq.setFromUnitVectors(_wz, t.dir); _wv2.set(t.w, t.w, s1 - s0); _wm.compose(_wzv, _wq, _wv2);
    T.setMatrixAt(n, _wm); T.setColorAt(n, _wc.setRGB(t.rgb[0], t.rgb[1], t.rgb[2])); n++;
  }
  T.count = n; T.instanceMatrix.needsUpdate = true; if (T.instanceColor) T.instanceColor.needsUpdate = true;
  let m = 0; const Bm = WFX.bolts;
  for (const p of WZ.proj) { if (p.dead || m >= 260) continue; _wv2.copy(p.v).normalize(); _wq.setFromUnitVectors(_wz, _wv2); const s = p.size || 0.12; _wzv.set(s, s, s * (p.stretch || 3)); _wm.compose(p.pos, _wq, _wzv); Bm.setMatrixAt(m, _wm); Bm.setColorAt(m, _wc.setRGB(p.rgb[0], p.rgb[1], p.rgb[2])); m++; }
  for (const g of WZ.nades) { if (g.dead || m >= 260 || !g.glow) continue; _wzv.set(0.14, 0.14, 0.14); _wm.compose(g.pos, _wq.identity(), _wzv); Bm.setMatrixAt(m, _wm); Bm.setColorAt(m, _wc.setRGB(...g.glow)); m++; }
  Bm.count = m; Bm.instanceMatrix.needsUpdate = true; if (Bm.instanceColor) Bm.instanceColor.needsUpdate = true;
  for (const l of WFX.lights) { if (l.t > 0) { l.t -= dt; l.L.intensity = l.i * Math.max(0, l.t / l.d); } else if (l.L.intensity) l.L.intensity = 0; }
}
function wzMuzzle(p, dir, rgb = [3, 2, 0.8], big = 1) {
  for (let k = 0; k < 4 * big; k++) wzEmit('add', p, _wzv.copy(dir).multiplyScalar(rr(2, 9)).add(_wv2.set(rr(-1, 1), rr(-1, 1), rr(-1, 1))), rr(0.04, 0.09), rr(0.12, 0.3) * big, rgb, { drag: 8 });
  wzEmit('smoke', p, _wzv.copy(dir).multiplyScalar(1.5).setY(0.6), 0.6, 0.25 * big, [0.6, 0.6, 0.6], { grow: 3, drag: 2 });
  wzLight(p, [rgb[0] / 3, rgb[1] / 3, rgb[2] / 3], 14 * big, 0.06);
}
function wzSparks(p, n, n0, rgb = [3, 2.2, 1]) {
  for (let k = 0; k < n; k++) wzEmit('add', p, _wzv.set(rr(-1, 1) + n0.x * 2, rr(0, 1.5) + n0.y * 2, rr(-1, 1) + n0.z * 2).multiplyScalar(rr(2, 6)), rr(0.15, 0.45), rr(0.03, 0.07), rgb, { g: 9, drag: 1 });
  wzEmit('smoke', p, _wzv.set(0, 0.6, 0), 0.7, 0.3, [0.45, 0.43, 0.4], { grow: 3, drag: 1.5 });
}
function wzBlood(p, rgb, n = 8) { for (let k = 0; k < n; k++) wzEmit('smoke', p, _wzv.set(rr(-2, 2), rr(0, 3), rr(-2, 2)), rr(0.3, 0.6), rr(0.06, 0.16), rgb, { g: 8, drag: 1, grow: 0.5 }); }
function wzBoom(p, r = 4, rgb = [3, 1.6, 0.5], silent = false) {
  for (let k = 0; k < 26 + r * 4; k++) wzEmit('add', p, _wzv.set(rr(-1, 1), rr(-0.2, 1.2), rr(-1, 1)).normalize().multiplyScalar(rr(3, 9) * r * 0.4), rr(0.3, 0.8), rr(0.5, 1.3) * r * 0.32, rgb, { grow: 1.5, drag: 3, g: -1 });
  for (let k = 0; k < 18; k++) wzEmit('add', p, _wzv.set(rr(-1, 1), rr(0.3, 1.6), rr(-1, 1)).multiplyScalar(rr(6, 16)), rr(0.5, 1.2), rr(0.04, 0.08), [3, 2, 0.8], { g: 14, drag: 0.6 });
  for (let k = 0; k < 10 + r * 2; k++) wzEmit('smoke', _wv2.copy(p).add(_wzv.set(rr(-1, 1) * r * 0.3, rr(0, 1), rr(-1, 1) * r * 0.3)), _wzv.set(rr(-1, 1), rr(1, 3), rr(-1, 1)), rr(2.5, 5), rr(0.8, 1.6) * r * 0.35, [0.18, 0.17, 0.16], { grow: 2.5, drag: 0.8, g: -0.4 });
  wzLight(p, rgb, 60 * r, 0.35); if (terrainH(p.x, p.z) > p.y - 1.5) wzScorch(p, r * 0.8);
  if (!silent) wzSoundAt('boom', p, Math.min(1.4, 0.5 + r * 0.12));
  const d = p.distanceTo(camera.position); FEEL.shake = Math.min(1.2, FEEL.shake + r * 0.6 / Math.max(3, d * 0.6));
}

// ---------------------------------------------------------------- sound: ZzFX for energy weapons, a physical model for guns and blasts
// ZzFX (Zuper Zmall Zound Zynth) by Frank Force, MIT licence: the sample generator, adapted to return samples at any rate.
function zzfxG(sr, volume = 1, randomness = 0.05, frequency = 220, attack = 0, sustain = 0, release = 0.1, shape = 0, shapeCurve = 1, slide = 0, deltaSlide = 0, pitchJump = 0, pitchJumpTime = 0, repeatTime = 0, noise = 0, modulation = 0, bitCrush = 0, delay = 0, sustainVolume = 1, decay = 0, tremolo = 0, filter = 0) {
  const PI2 = Math.PI * 2, abs = Math.abs, sign = (v) => (v < 0 ? -1 : 1);
  let startSlide = (slide *= 500 * PI2 / sr / sr), startFrequency = (frequency *= (1 + randomness * 2 * Math.random() - randomness) * PI2 / sr), modOffset = 0, repeat = 0, crush = 0, jump = 1, length, b = [], t = 0, i = 0, s = 0, f;
  const quality = 2, w = PI2 * abs(filter) * 2 / sr, cos = Math.cos(w), alpha = Math.sin(w) / 2 / quality, a0 = 1 + alpha, a1 = -2 * cos / a0, a2 = (1 - alpha) / a0, b0 = (1 + sign(filter) * cos) / 2 / a0, b1 = -(sign(filter) + cos) / a0, b2 = b0;
  let x2 = 0, x1 = 0, y2 = 0, y1 = 0;
  attack = attack * sr || 9; decay *= sr; sustain *= sr; release *= sr; delay *= sr; deltaSlide *= 500 * PI2 / sr ** 3; modulation *= PI2 / sr; pitchJump *= PI2 / sr; pitchJumpTime *= sr; repeatTime = repeatTime * sr | 0;
  for (length = attack + decay + sustain + release + delay | 0; i < length; b[i++] = s * volume) {
    if (!(++crush % (bitCrush * 100 | 0))) {
      s = shape ? (shape > 1 ? (shape > 2 ? (shape > 3 ? (shape > 4 ? (t / PI2 % 1 < shapeCurve / 2) * 2 - 1 : Math.sin(t ** 3)) : Math.max(Math.min(Math.tan(t), 1), -1)) : 1 - (2 * t / PI2 % 2 + 2) % 2) : 1 - 4 * abs(Math.round(t / PI2) - t / PI2)) : Math.sin(t);
      s = (repeatTime ? 1 - tremolo + tremolo * Math.sin(PI2 * i / repeatTime) : 1) * (shape > 4 ? s : sign(s) * abs(s) ** shapeCurve) * (i < attack ? i / attack : i < attack + decay ? 1 - ((i - attack) / decay) * (1 - sustainVolume) : i < attack + decay + sustain ? sustainVolume : i < length - delay ? (length - i - delay) / release * sustainVolume : 0);
      s = delay ? s / 2 + (delay > i ? 0 : (i < length - delay ? 1 : (length - i) / delay) * b[i - delay | 0] / 2 / volume) : s;
      if (filter) s = y1 = b2 * x2 + b1 * (x2 = x1) + b0 * (x1 = s) - a2 * y2 - a1 * (y2 = y1);
    }
    f = (frequency += slide += deltaSlide) * Math.cos(modulation * modOffset++); t += f + f * noise * (i * i * PI2 % 2 - 1);
    if (jump && ++jump > pitchJumpTime) { frequency += pitchJump; startFrequency += pitchJump; jump = 0; }
    if (repeatTime && !(++repeat % repeatTime)) { frequency = startFrequency; slide = startSlide; jump ||= 1; }
  }
  return Float32Array.from(b);
}
// a gunshot: supersonic crack, chamber body, low thump and a rolling tail
function wzGunSamples(sr, o) {
  const n = Math.floor(sr * o.len), d = new Float32Array(n); let lp = 0, lp2 = 0, hp = 0, prev = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr, nz = Math.random() * 2 - 1; hp = nz - prev; prev = nz;
    lp += (nz - lp) * o.bodyLP; lp2 += (nz - lp2) * 0.03;
    const crack = hp * Math.exp(-t * o.crackD) * o.crack, body = lp * Math.exp(-t * o.bodyD) * o.body;
    const thump = Math.sin(TAU * o.low * t * (1 - Math.min(0.6, t * 3))) * Math.exp(-t * o.lowD) * o.lowA, tail = lp2 * Math.exp(-t * o.tailD) * o.tail * Math.min(1, t * 40);
    d[i] = Math.tanh((crack + body + thump + tail) * 1.6) * 0.8;
  }
  return d;
}
const WZ_SND_DEF = {
  rifle: { g: { len: 0.55, crack: 0.9, crackD: 90, bodyLP: 0.35, body: 1.0, bodyD: 32, low: 85, lowD: 22, lowA: 0.7, tail: 0.6, tailD: 6 } },
  carbine: { g: { len: 0.6, crack: 1.0, crackD: 80, bodyLP: 0.3, body: 1.1, bodyD: 26, low: 75, lowD: 18, lowA: 0.8, tail: 0.7, tailD: 5 } },
  pistol: { g: { len: 0.45, crack: 1.0, crackD: 110, bodyLP: 0.4, body: 0.9, bodyD: 40, low: 110, lowD: 30, lowA: 0.5, tail: 0.4, tailD: 8 } },
  shotgun: { g: { len: 0.9, crack: 0.8, crackD: 50, bodyLP: 0.2, body: 1.4, bodyD: 14, low: 60, lowD: 10, lowA: 1.0, tail: 0.9, tailD: 3.5 } },
  sniper: { g: { len: 1.4, crack: 1.4, crackD: 60, bodyLP: 0.25, body: 1.3, bodyD: 16, low: 55, lowD: 9, lowA: 1.0, tail: 1.0, tailD: 2.2 } },
  bolt: { g: { len: 0.8, crack: 0.6, crackD: 40, bodyLP: 0.18, body: 1.4, bodyD: 18, low: 70, lowD: 12, lowA: 1.1, tail: 0.6, tailD: 4 } },
  boom: { g: { len: 2.6, crack: 0.5, crackD: 20, bodyLP: 0.08, body: 1.6, bodyD: 4, low: 42, lowD: 3, lowA: 1.3, tail: 1.2, tailD: 1.2 } },
  farshot: { g: { len: 0.7, crack: 0.1, crackD: 60, bodyLP: 0.06, body: 0.9, bodyD: 14, low: 70, lowD: 14, lowA: 0.4, tail: 0.6, tailD: 4 } },
  plasma: { z: [0.9, 0.05, 520, 0.01, 0.06, 0.18, 2, 1.4, -24, 0, 0, 0, 0, 0.6, 0, 0, 0, 0.7, 0.02] },
  vplasma: { z: [0.8, 0.05, 340, 0.01, 0.04, 0.16, 2, 2.2, -16, 0, 0, 0, 0, 0.4, 3, 0, 0, 0.6, 0.02] },
  shard: { z: [0.6, 0.05, 1400, 0.005, 0.02, 0.1, 1, 1, -60, 0, 0, 0, 0, 0.2, 0, 0, 0, 0.6] },
  ion: { z: [1.1, 0.03, 220, 0.01, 0.12, 0.5, 2, 3, -6, 0, 0, 0, 0, 0.8, 12, 0.1, 0, 0.8, 0.04] },
  blaster: { z: [0.9, 0.05, 880, 0.005, 0.03, 0.14, 2, 1.6, -50, 0, 0, 0, 0, 0.2, 0, 0, 0, 0.6, 0.01] },
  dart: { z: [0.7, 0.05, 300, 0.02, 0.2, 0.3, 4, 1, 12, 0, 0, 0, 0, 2, 0, 0, 0, 0.5, 0.05] },
  flame: { z: [0.6, 0.1, 120, 0.05, 0.4, 0.3, 4, 1, 0, 0, 0, 0, 0, 3, 0, 0, 0, 0.5, 0.05] },
  shieldHit: { z: [0.5, 0.1, 900, 0.005, 0.04, 0.12, 1, 1, 20, 0, 0, 0, 0, 0, 30, 0, 0, 0.5] },
  shieldPop: { z: [0.9, 0.05, 260, 0.01, 0.1, 0.5, 2, 1, -10, 0, 0, 0, 0, 0.3, 8, 0.2, 0, 0.6, 0.1] },
  shieldLow: { z: [0.5, 0, 700, 0.01, 0.08, 0.08, 1, 1, 0, 0, 0, 0, 0.1, 0, 0, 0, 0, 1] },
  recharge: { z: [0.5, 0, 200, 0.2, 0.5, 0.3, 1, 1, 6, 0, 0, 0, 0, 0, 0, 0, 0, 0.7, 0.1] },
  hit: { z: [0.5, 0, 1500, 0, 0.01, 0.03, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.5] },
  kill: { z: [0.6, 0, 900, 0, 0.02, 0.12, 1, 1, 0, 0, 400, 0.04, 0, 0, 0, 0, 0, 0.6] },
  medal: { z: [0.6, 0, 520, 0.01, 0.12, 0.35, 0, 1, 0, 0, 260, 0.08, 0.16, 0, 0, 0, 0, 0.7] },
  rankup: { z: [0.8, 0, 392, 0.02, 0.4, 0.6, 0, 1, 0, 0, 196, 0.12, 0.24, 0, 0, 0, 0.1, 0.8] },
  reload: { z: [0.5, 0.1, 300, 0, 0.02, 0.05, 4, 1, 0, 0, 120, 0.12, 0, 1, 0, 0, 0.18, 0.6] },
  empty: { z: [0.4, 0, 1800, 0, 0.005, 0.02, 1, 1, 0, 0, 0, 0, 0, 1] },
  jet: { z: [0.5, 0.2, 90, 0.05, 0.3, 0.2, 4, 1, 0, 0, 0, 0, 0, 4, 0, 0, 0, 0.6] },
  whiz: { z: [0.35, 0.2, 1300, 0.01, 0.03, 0.1, 4, 1, -40, 0, 0, 0, 0, 3] },
  melee: { z: [0.8, 0.1, 140, 0, 0.03, 0.15, 4, 1, -8, 0, 0, 0, 0, 2, 0, 0, 0, 0.6] },
  chain: { z: [0.6, 0.1, 110, 0.01, 0.4, 0.15, 2, 1, 0, 0, 0, 0, 0.02, 1, 0, 0.3, 0, 0.8, 0, 0.6] },
  pin: { z: [0.5, 0, 2200, 0, 0.01, 0.05, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0.06, 0.5] },
  beep: { z: [0.4, 0, 1200, 0, 0.04, 0.04, 1] },
  roar: { z: [1, 0.2, 70, 0.1, 0.5, 0.6, 2, 2, -2, 0, 0, 0, 0, 2, 4, 0, 0, 0.8, 0.1] },
  radio: { z: [0.25, 0.3, 2400, 0, 0.12, 0.05, 4, 1, 0, 0, 0, 0, 0, 5, 0, 0.4] },
};
const WZS = { buf: {}, ready: false, bed: null, bedG: null, voices: 0 };
function wzSoundInit() {
  const c = AUD.ctx; if (!c || WZS.ready) return; WZS.ready = true; const sr = c.sampleRate;
  for (const k in WZ_SND_DEF) { try { const d = WZ_SND_DEF[k], s = d.g ? wzGunSamples(sr, d.g) : zzfxG(sr, ...d.z); if (!s.length) continue; const b = c.createBuffer(1, s.length, sr); b.getChannelData(0).set(s); WZS.buf[k] = b; } catch (e) { /* skip one sound */ } }
  // the bed: a distant war that never stops
  const n = sr * 8, d = new Float32Array(n * 2); let lp = 0;
  for (let i = 0; i < n; i++) { lp += ((Math.random() * 2 - 1) - lp) * 0.012; d[i] = lp * 1.8; }
  const far = wzGunSamples(sr, WZ_SND_DEF.farshot.g), boom = wzGunSamples(sr, WZ_SND_DEF.boom.g);
  for (let k = 0; k < 70; k++) { const at = Math.floor(Math.random() * (n - far.length)), v = 0.05 + Math.random() * 0.12; for (let j = 0; j < far.length; j++) d[at + j] += far[j] * v; }
  for (let k = 0; k < 6; k++) { const at = Math.floor(Math.random() * (n - boom.length * 0.6)), v = 0.1 + Math.random() * 0.2; for (let j = 0; j < boom.length && at + j < n; j++) d[at + j] += boom[j] * v * 0.6; }
  const bb = c.createBuffer(1, n, sr); const ch = bb.getChannelData(0); for (let i = 0; i < n; i++) { const fade = Math.min(1, i / 4000, (n - i) / 4000); ch[i] = d[i] * fade; }
  WZS.bedBuf = bb;
}
function wzOut() { return (typeof SONIC !== 'undefined' && SONIC.sfxBus) || AUD.master; }
function wzSound(name, vol = 1, rate = 1, pan = 0, lp = 0, delay = 0) {
  const c = AUD.ctx; if (!c || AUD.muted) return; if (!WZS.ready) wzSoundInit(); const b = WZS.buf[name]; if (!b || WZS.voices > 28) return;
  const s = c.createBufferSource(); s.buffer = b; s.playbackRate.value = rate * (1 + (Math.random() - 0.5) * 0.06);
  const g = c.createGain(); g.gain.value = vol; let node = s; if (lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; node.connect(f); node = f; }
  node.connect(g); let out = g; if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); g.connect(p); out = p; } out.connect(wzOut());
  WZS.voices++; s.onended = () => { WZS.voices--; }; s.start(c.currentTime + delay);
}
// a sound somewhere on the battlefield: louder, nearer, darker with distance, and late by the speed of sound
function wzSoundAt(name, p, vol = 1, rate = 1) {
  const d = p.distanceTo(camera.position); if (d > 420) return;
  _wzv.copy(p).sub(camera.position).normalize(); const right = _wv2.set(1, 0, 0).applyQuaternion(camera.quaternion), pan = _wzv.dot(right) * 0.8;
  wzSound(name, vol / (1 + d / 14), rate, pan, d > 25 ? clamp(16000 / (1 + d / 18), 500, 16000) : 0, d > 40 ? d / 343 : 0);
}
function wzBed(on) {
  const c = AUD.ctx; if (!c) return; if (!WZS.ready) wzSoundInit();
  if (on && !WZS.bed && WZS.bedBuf) { const s = c.createBufferSource(); s.buffer = WZS.bedBuf; s.loop = true; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1800; const g = c.createGain(); g.gain.value = 0; s.connect(f); f.connect(g); g.connect(wzOut()); s.start(); g.gain.setTargetAtTime(0.55, c.currentTime, 1.2); WZS.bed = s; WZS.bedG = g; }
  if (!on && WZS.bed) { const s = WZS.bed; WZS.bedG.gain.setTargetAtTime(0, c.currentTime, 0.5); setTimeout(() => { try { s.stop(); } catch (e) { /* stopped */ } }, 2500); WZS.bed = null; }
}
