// ===== SOLMAR, a neon coastal city in another timeline, reached through the Neon Rift in Ravenmoor.
// Pastel art-deco hotels on Ocean Drive, a beach and a turquoise sea, palm-lined avenues, a downtown of glass
// towers, a container port, Police Plaza with its helicopter and an air base with a fighter jet on the runway.
// Traffic runs the grid and stops for people; the sidewalks are busy. Break the law and the Wanted stars climb:
// patrol cruisers and officers with sidearms at one star, a police helicopter at three, federal agents at four,
// the army and a jet on strafing runs at five. Get out of sight long enough and they lose you; a Neon Respray
// shop wipes your stars for silver while you sit in a car; die and you wake at Solmar General.
// An original city. =====
const SOL = {
  C: new THREE.Vector3(-2600, 0, 0), built: false, here: false, saved: null, spawn: null, hospital: null, riftRaven: null, riftHome: null,
  traffic: [], law: [], crew: [], pool: [], heli: null, jet: null, light: null, signs: [], ocean: null, neon: [], nodes: [],
};
const SOL_AX = [-240, -180, -120, -60, 0, 60, 120, 180], SOL_AZ = [-240, -180, -120, -60, 0, 60, 120, 180, 240];
const WANTED = { heat: 0, stars: 0, lostT: 0, seen: false, last: {}, hud: null, flash: 0 };
const inSolmar = (x, z) => Math.abs(x - SOL.C.x) < 380 && Math.abs(z - SOL.C.z) < 380;
const _realmAtSol = realmAt;
realmAt = function (x, z) { return inSolmar(x, z) ? 'solmar' : _realmAtSol(x, z); };

// the law and its guns
Object.assign(ETYPES, {
  solCop: { ...ETYPES.cutthroat, name: 'Solmar PD officer', hp: 90, dmg: 8, speed: 4.6, reach: 13, windup: 0.4, xp: 35, sight: 40, gun: true, acc: 0.42, lawful: true, look: { skin: 0xc99a78, hair: 0x2a1a10, top: 0x1e2c4a, sleeve: 0x1e2c4a, pants: 0x161c2a, trim: 0xd8c070, helmet: undefined, gloves: 0x111111 } },
  solAgent: { ...ETYPES.cutthroat, name: 'Federal agent', hp: 140, dmg: 10, speed: 5, reach: 15, windup: 0.35, xp: 55, sight: 45, gun: true, acc: 0.52, lawful: true, look: { skin: 0xe0b896, hair: 0x1a1a1a, top: 0x141416, sleeve: 0x141416, pants: 0x101012, trim: 0xe8e8e8, gloves: 0x111111 } },
  solSoldier: { ...ETYPES.wolfhead, name: 'Army rifleman', hp: 200, dmg: 12, speed: 4.4, reach: 18, windup: 0.32, xp: 70, sight: 50, gun: true, acc: 0.58, lawful: true, look: { skin: 0xb88a68, hair: 0x2a2018, top: 0x4a5634, sleeve: 0x4a5634, pants: 0x3e4a2c, trim: 0x2a3020, helmet: 0x3e4a2c, fur: undefined, beard: undefined } },
});
function lawShot(from, dmg, acc, rgb = [2.4, 1.7, 0.6]) {
  const to = new THREE.Vector3(player.pos.x, player.pos.y + 1.1, player.pos.z), d = from.distanceTo(to);
  const hit = (VEH.drive || lineOfSight(from, to)) && rand() < acc * (d < 8 ? 1.3 : d > 30 ? 0.6 : 1);
  if (!hit) to.add(_v.set(rr(-1.6, 1.6), rr(-0.6, 1.2), rr(-1.6, 1.6)));
  spawnStreak(from, to, rgbCol(rgb, 1.2), 0.07, 0.05); sparks(to, 3, rgb); sfx('gun');
  if (hit) heroHurt(dmg, from.x, from.z);
}
const _strikeSol = Enemy.prototype.strike;
Enemy.prototype.strike = function (d, toP) {
  if (!this.T.gun) return _strikeSol.call(this, d, toP);
  const T = this.T, from = new THREE.Vector3(this.pos.x + Math.sin(this.yaw) * 0.5, this.visY + 1.45 * this.ch.k, this.pos.z + Math.cos(this.yaw) * 0.5);
  if (d < 2.6) return _strikeSol.call(this, d, toP); // close in, they club you with it
  lawShot(from, Math.round(T.dmg * rr(0.85, 1.15)), T.acc); this.cool = rr(0.5, 1.2);
  if (rand() < 0.4) this.burst = 2;
};
const _enemyUpdSol = Enemy.prototype.update;
Enemy.prototype.update = function (dt) {
  if (this.T.lawful) {
    if (WANTED.stars === 0) { this.aggro = false; this.aware = 0; }
    else { this.spawn.copy(this.pos); if (!this.aggro && !this.dead && this.active && Math.hypot(player.pos.x - this.pos.x, player.pos.z - this.pos.z) < 60) this.alertNow(); }
  }
  _enemyUpdSol.call(this, dt);
  if (this.T.gun && !this.dead) {
    if (this.state === 'windup' && !this._aim) { this._aim = true; this.ch.play('cast', this.T.windup + 0.2); }
    else if (this.state !== 'windup') this._aim = false;
    if (this.burst > 0 && this.state === 'recover' && this.timer < 0.3) { this.burst--; this.timer = 0.55; lawShot(new THREE.Vector3(this.pos.x, this.visY + 1.45 * this.ch.k, this.pos.z), Math.round(this.T.dmg * 0.8), this.T.acc * 0.8); }
  }
};
const _hurtSol = Enemy.prototype.hurt;
Enemy.prototype.hurt = function (dmg, ...a) { const was = this.dead, r = _hurtSol.call(this, dmg, ...a); if (this.T.lawful && !was && inSolmar(this.pos.x, this.pos.z)) CRIME(this.dead ? 'killcop' : 'hitcop', this.pos, this); return r; };
function armCop(e) {
  const J = e.ch && e.ch.J; if (!J || !J.faR || e._gun) return; e._gun = true;
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.1, e.type === 'solSoldier' ? 0.7 : 0.24), new THREE.MeshStandardMaterial({ color: 0x151515, metalness: 0.7, roughness: 0.35 }));
  m.position.set(0, -0.27, 0.1); J.faR.add(m);
}

// ---------------------------------------------------------------- the city
const solNeon = (rgb) => new THREE.MeshBasicMaterial({ color: new THREE.Color(...rgb), toneMapped: false });
function solSign(text, col, w = 512, h = 128) {
  const t = rcCanvas(w, h, (g) => { g.clearRect(0, 0, w, h); g.font = `italic bold ${Math.round(h * 0.62)}px "Trebuchet MS", Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = col; g.shadowBlur = 18; g.fillStyle = col; g.fillText(text, w / 2, h / 2); g.shadowBlur = 0; g.fillStyle = '#fff'; g.globalAlpha = 0.65; g.fillText(text, w / 2, h / 2); });
  return new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, depthWrite: false, side: THREE.DoubleSide, color: new THREE.Color(1.8, 1.8, 1.8) });
}
// just east of the Timeline Door, on the square where Bjorn wakes
const NEON_GATE = [88, 46, 3.75];
function buildSolmar() {
  // the plan: what stands where, with its colliders. src/89i-sol-city.js turns it into meshes the first time you arrive
  const C = SOL.C, P = (x, z) => [C.x + x, C.z + z], plan = (SOL.plan = { b: [], props: [], neon: [], signs: [], solid: [] });
  let sd = 90210; const R = () => { sd = (sd + 0x6d2b79f5) | 0; let t = Math.imul(sd ^ (sd >>> 15), 1 | sd); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, q = (a, b) => a + (b - a) * R(), pk = (a) => a[Math.floor(R() * a.length)];
  const PASTEL = [0xf4b8cc, 0xa8dcd2, 0xfbe6a8, 0xcdbbec, 0xfbc49c, 0xb4d6f4, 0xf6f0e4, 0xf29f8c], NEONS = [[2.6, 0.35, 1.5], [0.25, 2.1, 2.5], [1.4, 0.45, 2.7], [2.7, 1.15, 0.25], [0.45, 2.5, 0.9]];
  // st: 0 deco stucco, 1 glass tower, 2 balcony condo, 3 brick and plain, 5 container, 6 metal shed. gh: height of the shop floor
  const bld = (x, z, w, h, d, o = {}) => { const e = { x, z, w, h, d, y: 0.2, st: 0, col: 0xffffff, seed: R() * 97, gh: 4.2, ...o }; plan.b.push(e); if (o.col3 !== false) addCollider(x, z, w / 2, d / 2, 0, e.y, e.y + h); return e; };
  const prop = (k, x, z, ry = 0, o = {}) => { plan.props.push({ k, x, y: 0.2, z, ry, s: 1, ...o }); if (o.r) addCollider(x, z, o.r, o.r2 || o.r, 0, 0, o.h || 1.2); };
  const neon = (x, y, z, sx, sy, sz, c) => plan.neon.push([x, y, z, sx, sy, sz, c]), solid = (x, y, z, sx, sy, sz, c, r = 0.8) => plan.solid.push([x, y, z, sx, sy, sz, c, r]), sign = (text, col, x, y, z, w, h, ry) => plan.signs.push({ text, col, x, y, z, w, h, ry });
  const palm = (x, z) => { const k = pk(['palm_a', 'palm_a', 'palm_b', 'palm_c']); prop(k, x, z, q(0, TAU), { s: q(0.8, 1.15), r: 0.28, h: 6 }); };
  const roof = (e) => { const top = e.y + e.h, a = e.w * e.d; solid(e.x, top + 0.35, e.z + e.d / 2 - 0.15, e.w, 0.7, 0.3, 0xe8e2d6); solid(e.x, top + 0.35, e.z - e.d / 2 + 0.15, e.w, 0.7, 0.3, 0xe8e2d6); solid(e.x + e.w / 2 - 0.15, top + 0.35, e.z, 0.3, 0.7, e.d, 0xe8e2d6); solid(e.x - e.w / 2 + 0.15, top + 0.35, e.z, 0.3, 0.7, e.d, 0xe8e2d6);
    for (let k = 0; k < Math.min(5, a / 130); k++) prop(pk(['roofac', 'roofac', 'vent', 'dish']), e.x + q(-0.34, 0.34) * e.w, e.z + q(-0.32, 0.32) * e.d, pk([0, Math.PI / 2, Math.PI]), { y: top, far: 1 }); if (a > 300 && R() < 0.3) prop('watertank', e.x + e.w * 0.26, e.z - e.d * 0.22, 0, { y: top, far: 1 }); };

  addCollider(C.x, C.z, 380, 380, 0, -2, 0); realmFence(C, 350);
  // a skyline of far towers past the fence on the land sides
  for (let i = 0; i < 76; i++) { const a = Math.PI * 0.5 + i / 76 * Math.PI, r = q(385, 520), [x, z] = P(Math.cos(a) * r - 60, Math.sin(a) * r * 1.1), w = q(18, 34); bld(x, z, w, q(36, 165), w * q(0.8, 1.2), { st: pk([1, 1, 2]), col: pk([0x5f8a9c, 0x4a6c80, 0x8a8fb0, 0xe6e0d4]), col3: false, y: 0 }); }

  const blockSpecial = { '-150,-210': 'police', '-90,210': 'hospital', '90,150': 'respray', '-30,30': 'park', '30,-150': 'mall', '90,-150': 'guns', '-150,30': 'club', '-90,-150': 'bank', '30,150': 'clothes', '-150,150': 'store', '90,-210': 'store' };
  const HOTELS = ['AURORA', 'SEABREEZE', 'CORALINE', 'VELVET', 'LUNA', 'SUNSET', 'MARLIN', 'PALMETTO', 'TIDEWAY', 'SOLANA', 'FLAMINGO', 'LAGUNA', 'MIRADOR', 'BISCAYA', 'CORSAIR', 'TROPICA'], SIGNC = ['#ff6ad0', '#60f0ff', '#c080ff', '#ffb040', '#70ff9a'];
  let hi = 0; const towers = []; SOL.shops = [];
  const shop = (id, x, z, label) => { const pos = new THREE.Vector3(x, 0.2, z); SOL.shops.push({ id, pos }); INTERACT.push({ id: 'sol_' + id, pos: pos.clone().setY(1), r: 2.6, label }); return pos; };
  for (let i = 0; i < SOL_AX.length - 1; i++) for (let j = 0; j < SOL_AZ.length - 1; j++) {
    const cx = (SOL_AX[i] + SOL_AX[i + 1]) / 2, cz = (SOL_AZ[j] + SOL_AZ[j + 1]) / 2, [x, z] = P(cx, cz), kind = blockSpecial[cx + ',' + cz], front = cx === 150;
    addCollider(x, z, 23, 23, 0, 0, 0.2);
    // lamps, palms and street furniture round the kerb
    for (const s of [-1, 1]) for (const t of [-21, 0, 21]) prop('lamp', x + s * 21.6, z + t, s > 0 ? 0 : Math.PI, { r: 0.18, h: 7, far: 1 });
    for (const s of [-1, 1]) for (const t of [-14, -7, 7, 14]) { if (R() < 0.62) palm(x + s * 21.2, z + t + q(-1, 1)); if (R() < 0.5) palm(x + t + q(-1, 1), z + s * 21.2); }
    for (let k = 0; k < 9; k++) { const s = pk([-1, 1]), t = q(-18, 18), side = R() < 0.5, px = side ? x + s * 21.9 : x + t, pz = side ? z + t : z + s * 21.9, ry = side ? (s > 0 ? Math.PI / 2 : -Math.PI / 2) : s > 0 ? 0 : Math.PI, kd = pk(['hydrant', 'bin', 'meter', 'meter', 'mailbox', 'newsbox', 'bench', 'planter', 'bin']); prop(kd, px, pz, ry, { r: kd === 'meter' ? 0.1 : 0.3, h: 1.1 }); if (kd === 'planter') prop('shrub', px, pz, q(0, 6), { y: 0.72, s: 1.1 }); }
    if (R() < 0.28) prop('shelter', x + 20.6, z + q(-10, 10), Math.PI / 2, { r: 0.8, r2: 1.9, h: 2.4 });
    const F = z + 23; // the south kerb, where the shops look out
    if (kind === 'park') { plan.park = [x, z]; prop('fountain', x, z, 0, { far: 1 }); addCollider(x, z, 5, 5, 0, 0, 1.1); for (let k = 0; k < 14; k++) palm(x + q(-17, 17) + 0.01, z + pk([-1, 1]) * q(8, 17)); for (let k = 0; k < 34; k++) { const a = q(0, TAU), r = q(7, 19); prop('shrub', x + Math.cos(a) * r, z + Math.sin(a) * r, a, { s: q(0.8, 1.7) }); } for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; prop('bench', x + Math.cos(a) * 8, z + Math.sin(a) * 8, -a - Math.PI / 2, { r: 0.5, h: 0.9 }); } continue; }
    if (kind === 'police') { roof(bld(x - 10, z, 22, 14, 40, { st: 3, col: 0xdfe6ee, gh: 4.2 })); neon(x + 1.2, 11.2, z, 0.3, 0.25, 30, NEONS[1]); sign('POLICE', '#6ad8ff', x + 1.3, 8, z, 18, 4.5, Math.PI / 2); solid(x + 12, 0.28, z, 15, 0.16, 15, 0x34383e); neon(x + 12, 0.38, z, 1, 0.03, 7, [1.6, 1.3, 0.3]); neon(x + 9.5, 0.38, z, 1, 0.03, 8, [1.6, 1.3, 0.3]); neon(x + 14.5, 0.38, z, 1, 0.03, 8, [1.6, 1.3, 0.3]); SOL.police = new THREE.Vector3(x, 0.2, z); continue; }
    if (kind === 'hospital') { roof(bld(x, z - 4, 40, 26, 30, { st: 2, col: 0xf4f6f6 })); neon(x, 22, z + 11.2, 6, 1.6, 0.4, [2.6, 0.3, 0.3]); neon(x, 22, z + 11.2, 1.6, 6, 0.4, [2.6, 0.3, 0.3]); sign('SOLMAR GENERAL', '#ff7070', x, 16, z + 11.6, 26, 4, 0); SOL.hospital = new THREE.Vector3(x, 0.2, z + 17); continue; }
    if (kind === 'respray') { bld(x, z - 8, 36, 9, 26, { st: 6, col: 0x9fdcd0, gh: 0 }); sign('NEON RESPRAY', '#ff5ae0', x, 7.4, z + 5.4, 20, 3.4, 0); solid(x, 2.9, z + 5.1, 10, 5.6, 0.2, 0x16181c, 0.4); for (const s of [-1, 1]) neon(x + s * 5.3, 2.9, z + 5.25, 0.2, 5.8, 0.2, NEONS[0]); neon(x, 5.9, z + 5.25, 10.8, 0.2, 0.2, NEONS[0]); SOL.respray = new THREE.Vector3(x, 0.2, z + 14); continue; }
    if (kind === 'mall') { roof(bld(x, z, 40, 12, 38, { st: 3, col: 0xe3d6f2, gh: 5 })); bld(x, z, 18, 8, 18, { y: 12.2, st: 1, col: 0x6fa8b8, gh: 0, col3: false }); sign('SOLMAR MALL', '#ffd060', x, 9.6, z + 19.4, 22, 4, 0); continue; }
    const SH = { guns: ['IRONCLAD ARMS', '#ffb040', 'guns', 'Browse the gun shop'], clothes: ['THREADS', '#c080ff', 'clothes', 'Change your outfit'], store: ['QUICK STOP', '#70ff9a', 'store', 'Quick Stop corner store'], bank: ['CORAL TRUST', '#60f0ff', 'bank', 'Coral Trust bank'], club: ['CLUB PRISMA', '#ff6ad0', 'club', 'Club Prisma'] }[kind];
    if (SH) { const h = kind === 'club' ? 11 : kind === 'bank' ? 18 : q(9, 13), e = bld(x, z - 2, 38, h, 38, { st: kind === 'bank' ? 1 : kind === 'club' ? 6 : 0, col: { guns: 0x8f8a7c, clothes: 0xf6f0e4, store: 0xfbe6a8, bank: 0x7fa0a8, club: 0x2a2036 }[kind], gh: 4.4 }); roof(e); sign(SH[0], SH[1], x, 6.1, z + 17.3, 20, 3.4, 0); neon(x, 4.35, z + 17.15, 38, 0.18, 0.22, NEONS[(i + j) % 5]); for (let k = -2; k <= 2; k++) prop('awning', x + k * 7.4, z + 17, 0, { c: { guns: 0x7a2a20, clothes: 0x6a3aa0, store: 0x1f8a4a, bank: 0x1a5a7a, club: 0xc02a8a }[kind] }); shop(SH[2], x, z + 19, SH[3]); if (kind === 'club') for (let k = 0; k < 6; k++) neon(x - 15 + k * 6, 8, z + 17.15, 0.25, 5, 0.2, NEONS[k % 5]); continue; }
    if (front) { // Ocean Drive's art-deco hotels, facing the sea across a cafe terrace
      for (const oz of [-11.5, 11.5]) {
        const fl = Math.floor(q(3, 7)), h = 4.6 + fl * 3.3, col = PASTEL[hi % PASTEL.length], fx = x + 14, e = bld(x - 3, z + oz, 34, h, 20.6, { col, gh: 4.2 }), nc = NEONS[hi % 5], top = 0.2 + h; roof(e);
        for (let k = 0; k <= fl; k++) prop('eyebrow', fx, z + oz, Math.PI / 2, { y: 4.35 + k * 3.3, sx: 20.6 / 4, far: 1 });
        for (let k = 0; k < fl; k++) neon(fx + 0.66, 4.3 + k * 3.3 + 3.2, z + oz, 0.07, 0.07, 20.2, nc);
        prop('fin', fx - 0.6, z + oz, Math.PI / 2, { y: 0.2, sx: 1.7, sy: h + 3.6, far: 1 }); neon(fx + 0.75, h * 0.5 + 3.4, z + oz - 0.52, 0.1, h - 2.6, 0.1, nc); neon(fx + 0.75, h * 0.5 + 3.4, z + oz + 0.52, 0.1, h - 2.6, 0.1, nc);
        solid(fx - 0.5, top + 1.0, z + oz, 1, 2, 9, col); solid(fx - 0.5, top + 0.6, z + oz, 1, 1.2, 14, col);
        for (let k = 0; k < fl; k++) for (const s of [-7.6, -4.4, 4.4, 7.6]) if (R() < 0.75) prop('balcony', fx, z + oz + s, Math.PI / 2, { y: 4.5 + k * 3.3, sx: 0.92, far: 1 });
        for (const s of [-6.6, 6.6]) prop('awning', fx, z + oz + s, Math.PI / 2, { sx: 1.35, c: pk([0xc83a5a, 0x1f8a9a, 0xe08a2a, 0x3a4aa0, 0x2f8a5a]) });
        sign(HOTELS[hi % HOTELS.length], SIGNC[hi % 5], fx + 1.0, top - 0.6, z + oz, 11, 2.7, Math.PI / 2);
        for (const s of [-7, -3.6, 3.6, 7]) if (R() < 0.85) { prop('cafe', x + 18.4, z + oz + s, q(0, 3), { r: 0.5, h: 1 }); if (R() < 0.7) prop('umbrella', x + 18.4, z + oz + s, 0, { c: pk([0xe05070, 0x30a8b8, 0xf0b040, 0x7a60c8]) }); }
        hi++;
      }
      continue;
    }
    if (Math.abs(cx) <= 90 && Math.abs(cz) <= 90) { // downtown: a shop podium with a tower on it
      const pod = bld(x, z, 40, 9, 40, { st: 3, col: pk([0xd9d2c6, 0xbfc6cc, 0xe8dcc8]), gh: 5 }); roof(pod); const h = q(58, 142), w = q(24, 32), st = pk([1, 1, 1, 2]), c = pk([0x6f9fb4, 0x5d8494, 0x8f94bc, 0x7fa89c, 0xb8a890]), e = bld(x, z, w, h - 9, w, { y: 9.2, st, col: st === 2 ? 0xf2eee6 : c, gh: 0 }); roof(e); towers.push([x, z, h]);
      bld(x, z, w * 0.62, 9, w * 0.62, { y: h + 0.2, st, col: c, gh: 0, col3: false }); neon(x, h + 0.4, z, w + 0.5, 0.3, w + 0.5, NEONS[(i * 3 + j) % 5]); neon(x, h + 14, z, 0.5, 0.5, 0.5, [3, 0.2, 0.2]); solid(x, h + 11.5, z, 0.25, 5, 0.25, 0x33363c, 0.4);
      neon(x, 5.3, z + 20.1, 40, 0.14, 0.14, NEONS[(i + j * 2) % 5]); neon(x, 5.3, z - 20.1, 40, 0.14, 0.14, NEONS[(i + j * 2) % 5]); for (let k = -2; k <= 2; k++) { prop('awning', x + k * 7.6, z + 20, 0, { c: pk([0x2a5a7a, 0x7a2a3a, 0x2f7a5a]) }); prop('awning', x + k * 7.6, z - 20, Math.PI, { c: pk([0x2a5a7a, 0x7a2a3a, 0x2f7a5a]) }); }
      continue;
    }
    // everywhere else: two to four mid-rise blocks round a service yard
    const n = 2 + Math.floor(R() * 3), slots = n === 2 ? [[-10, 0, 17, 37], [10, 0, 17, 37]] : n === 3 ? [[-10, -10, 17, 17], [10, -10, 17, 17], [0, 10, 37, 17]] : [[-10, -10, 17, 17], [10, -10, 17, 17], [-10, 10, 17, 17], [10, 10, 17, 17]];
    for (const [ox, oz, sw, sd2] of slots) {
      const fl = Math.floor(q(1, 7)), h = 4.6 + fl * 3.3, st = pk([0, 0, 2, 3]), e = bld(x + ox, z + oz, sw, h, sd2, { st, col: st === 3 ? pk([0xb5705a, 0xc89a78, 0xa8a090]) : pk(PASTEL), gh: R() < 0.7 ? 4.2 : 0 }); roof(e); const s = oz >= 0 ? 1 : -1, fz = z + oz + s * sd2 / 2, ry = s > 0 ? 0 : Math.PI;
      if (st !== 3) for (let k = 0; k <= fl; k++) prop('eyebrow', x + ox, fz, ry, { y: 4.35 + k * 3.3, sx: sw / 4, far: 1 });
      if (st === 2) for (let k = 0; k < fl; k++) for (let m = -1; m <= 1; m++) prop('balcony', x + ox + m * sw * 0.3, fz, ry, { y: 4.5 + k * 3.3, sx: sw / 17, far: 1 });
      if (e.gh) for (const m of [-0.25, 0.25]) prop('awning', x + ox + m * sw, fz, ry, { sx: sw / 17, c: pk([0xc83a5a, 0x1f8a9a, 0xe08a2a, 0x3a4aa0, 0x2f8a5a]) });
      if (R() < 0.4) neon(x + ox, 4.6, fz + s * 0.1, sw, 0.12, 0.12, pk(NEONS)); if (R() < 0.12 && fl < 4) prop('billboard', x + ox, z + oz, ry, { y: 0.2 + h, far: 1, ad: Math.floor(R() * 6) });
    }
    for (let k = 0; k < 2; k++) prop('dumpster', x + q(-1.5, 1.5), z + pk([-1, 1]) * q(1, 14), Math.PI / 2, { r: 0.9, h: 1.3 });
  }
  SOL.towers = towers;
  // traffic signals: one for each way into each junction, on its far right corner, the arm over the lanes
  plan.signals = [];
  for (let i = 0; i < SOL_AX.length; i++) for (let j = 0; j < SOL_AZ.length; j++) for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    if (i - di < 0 || i - di >= SOL_AX.length || j - dj < 0 || j - dj >= SOL_AZ.length) continue; const [nx, nz] = P(SOL_AX[i], SOL_AZ[j]), x = nx + di * 8.4 + dj * 8.4, z = nz + dj * 8.4 - di * 8.4;
    prop('signal', x, z, Math.atan2(-di, -dj), { r: 0.15, h: 6, far: 1 }); plan.signals.push({ i, j, ax: di ? 0 : 1, x, z, ry: Math.atan2(-di, -dj) });
  }
  // the promenade and the beach
  addCollider(C.x + 197, C.z, 10, 250, 0, 0, 0.2);
  for (let z = -244; z <= 244; z += 9) { palm(C.x + 189.5 + q(-0.4, 0.4), C.z + z); if (R() < 0.7) palm(C.x + 205 + q(-0.4, 0.4), C.z + z + 4); }
  for (let z = -236; z <= 236; z += 18) { prop('lamp', C.x + 188.4, C.z + z, Math.PI, { r: 0.18, h: 7, far: 1 }); if (Math.abs(z) > 14) prop('bench', C.x + 203.4, C.z + z + 6, Math.PI / 2, { r: 0.4, r2: 0.9, h: 0.9 }); if (R() < 0.6) prop('bin', C.x + 203.6, C.z + z + 9, 0, { r: 0.28, h: 1 }); }
  for (let z = -220; z <= 220; z += 55) { prop('lifeguard', C.x + 234, C.z + z, 0, { y: 0, c: PASTEL[(z / 55 + 8) % 8 | 0], far: 1 }); addCollider(C.x + 234, C.z + z, 1.9, 1.8, 0, 0, 4); }
  for (let k = 0; k < 92; k++) { const x = C.x + q(211, 247), z = C.z + q(-238, 238); if (Math.abs((((z - C.z + 220) % 55) + 55) % 55 - 27.5) > 23) continue; const c = pk([0xe05070, 0x30a8b8, 0xf0b040, 0x7a60c8, 0x3a9a5a]); prop('umbrella', x, z, q(0, 1), { y: 0, c }); prop('lounger', x + 0.3, z + 1.1, Math.PI / 2 + q(-0.15, 0.15), { y: 0, c }); if (R() < 0.6) prop('lounger', x + 0.3, z - 1.1, Math.PI / 2 + q(-0.15, 0.15), { y: 0, c }); }
  // the container port to the west
  for (let z = -230; z <= 230; z += 20) for (const x of [-304, -288, -272]) { if (R() < 0.3) continue; const s = 1 + Math.floor(R() * 4); for (let k = 0; k < s; k++) bld(C.x + x, C.z + z, 12, 2.6, 2.5, { y: k * 2.6, st: 5, col: pk([0x8f2a20, 0x1f5488, 0x27693a, 0xb07a18, 0x4a5a66, 0xb8b2a4]), gh: 0 }); }
  // the air base: a runway, hangars and a control tower
  for (let x = -320; x < 120; x += 24) solid(C.x + x, 0.05, C.z + 306, 12, 0.02, 0.8, 0xe8e8e8);
  for (const x of [-300, -240, -180]) bld(C.x + x, C.z + 272, 40, 12, 18, { y: 0, st: 6, col: 0x7f8a90, gh: 0 });
  bld(C.x + 60, C.z + 272, 7, 24, 7, { y: 0, st: 3, col: 0xe8e4dc, gh: 0 }); bld(C.x + 60, C.z + 272, 11, 5, 11, { y: 24, st: 1, col: 0x5f8a9c, gh: 0 });
  SOL.base = new THREE.Vector3(C.x - 280, 0, C.z + 306);

  // the Neon Rift home, on the promenade
  const tex = swirlTex('#ff6ad8', '#30e0ff');
  const disc = new THREE.Mesh(new THREE.CircleGeometry(2.4, 48), new THREE.MeshBasicMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
  disc.position.set(C.x + 205, 3.2, C.z); disc.rotation.y = Math.PI / 2; disc.scale.set(1, 1.3, 1); scene.add(disc); SOL.homeDisc = disc;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.55, 0.14, 8, 48), solNeon([2.4, 0.5, 2])); ring.position.copy(disc.position); ring.rotation.y = Math.PI / 2; ring.scale.set(1, 1.3, 1); scene.add(ring);
  INTERACT.push({ id: 'solHome', pos: new THREE.Vector3(C.x + 205, 1, C.z), r: 3.4, label: 'Step back through the Neon Rift' });
  SOL.spawn = new THREE.Vector3(C.x + 199, 0.25, C.z + 4);
  // taco trucks on the promenade heal you for a little cash; the respray shop wipes your stars
  for (const z of [-60, 70, -170, 170]) { const [x, zz] = P(200, z); prop('foodtruck', x, zz, Math.PI, { c: pk([0xf29f8c, 0x58c0b8, 0xf0c050, 0xe070a0]), far: 1 }); addCollider(x, zz, 1.3, 3.2, 0, 0, 2.8); INTERACT.push({ id: 'solFood', pos: new THREE.Vector3(x - 2.6, 1, zz + 0.7), r: 2.6, label: 'Buy a mango-shrimp taco ($5)' }); }
  INTERACT.push({ id: 'solRespray', pos: SOL.respray.clone(), r: 6, label: 'Neon Respray: lose your stars ($60, in a car)' });
  const lt = new THREE.PointLight(0xff9ad8, 0, 60, 1.6); scene.add(lt); SOL.light = lt;

  // the road network the traffic and the law run on
  for (const x of SOL_AX) for (const z of SOL_AZ) SOL.nodes.push(new THREE.Vector3(C.x + x, 0, C.z + z));
  // the Neon Rift in Ravenmoor
  const RV = REALM.raven, rx = RV.x - 44, rz = RV.z + 150;
  const d2 = new THREE.Mesh(new THREE.CircleGeometry(2.4, 48), disc.material); d2.position.set(rx, 3.2, rz); d2.scale.set(1, 1.3, 1); scene.add(d2); SOL.ravenDisc = d2;
  const r2 = ring.clone(); r2.position.copy(d2.position); r2.rotation.y = 0; scene.add(r2);
  INTERACT.push({ id: 'solRift', pos: new THREE.Vector3(rx, 1, rz), r: 3.4, label: 'Step into the Neon Rift' });
  SOL.ravenOut = new THREE.Vector3(rx, 0.2, rz + 4);
  // and a third gate beside the Dream-Gate and the Timeline Door in Valdrheim, so Solmar is open from the very start
  { const [vx, vz, vyaw] = NEON_GATE, vy = groundAt(vx, vz, 99), c = Math.cos(vyaw), sn = Math.sin(vyaw), L = (lx, lz) => [vx + lx * c + lz * sn, vz - lx * sn + lz * c];
    const VB = new Batch('neonGate'), dark = new THREE.MeshStandardMaterial({ color: 0x15121c, metalness: 0.7, roughness: 0.3 }), pink = solNeon([2.4, 0.5, 2]), cyan = solNeon([0.4, 2, 2.4]);
    for (const sd of [-1, 1]) { const [px, pz] = L(sd * 2.6, 0); B(VB, dark, px, vy, pz, 0.9, 6.2, 0.9, vyaw, true); B(VB, sd < 0 ? pink : cyan, px, vy + 0.3, pz, 1.0, 5.6, 0.2, vyaw, false); }
    { const [px, pz] = L(0, 0); B(VB, dark, px, vy + 6.2, pz, 6.1, 0.8, 1.0, vyaw, false); B(VB, pink, px, vy + 6.25, pz, 6.2, 0.18, 1.1, vyaw, false); }
    VB.build(scene);
    const d3 = new THREE.Mesh(new THREE.CircleGeometry(2.25, 48), disc.material); d3.position.set(vx, vy + 3.0, vz); d3.rotation.y = vyaw; d3.scale.set(1, 1.3, 1); scene.add(d3); SOL.valdDisc = d3;
    const r3 = ring.clone(); r3.position.copy(d3.position); r3.rotation.y = vyaw; r3.scale.set(0.94, 1.22, 1); scene.add(r3);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.1), new THREE.MeshBasicMaterial({ map: rcCanvas(512, 128, (g, w, h) => { g.fillStyle = '#0a0612'; g.fillRect(0, 0, w, h); g.font = 'bold 70px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = '#ff4ad0'; g.shadowBlur = 24; g.fillStyle = '#ffd0f4'; g.fillText('SOLMAR', w / 2, h / 2); }), toneMapped: false, side: THREE.DoubleSide }));
    const [sx, sz] = L(0, 0.55); sign.position.set(sx, vy + 7.4, sz); sign.rotation.y = vyaw; scene.add(sign);
    const [ox, oz] = L(0, 3.2); SOL.valdOut = new THREE.Vector3(ox, groundAt(ox, oz, 99) + 0.2, oz); SOL.valdYaw = vyaw;
    INTERACT.push({ id: 'solGate', pos: new THREE.Vector3(vx, vy + 1, vz), r: 3.4, label: 'Step through the Neon Rift to Solmar' }); }
}

// ---------------------------------------------------------------- vehicles and traffic
const solNode = (i, j) => (i >= 0 && j >= 0 && i < SOL_AX.length && j < SOL_AZ.length ? SOL.nodes[i * SOL_AZ.length + j] : null);
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
function laneOff(di, dj) { return [dj * 3.4, -di * 3.4]; } // the right-hand lane
function placeTraffic(v, i, j, d) { v.ni = i + d[0]; v.nj = j + d[1]; v.dir = d; const n = solNode(i, j), [ox, oz] = laneOff(...d); v.pos.set(n.x + ox + d[0] * 12, 0.2, n.z + oz + d[1] * 12); v.yaw = Math.atan2(d[0], d[1]); v.v = 8; v.stuck = 0; }
function randomTrafficSlot(minD = 0, maxD = 1e9) {
  for (let k = 0; k < 40; k++) {
    const i = Math.floor(rand() * SOL_AX.length), j = Math.floor(rand() * SOL_AZ.length), d = pick(DIRS), n = solNode(i, j);
    if (!solNode(i + d[0], j + d[1])) continue; const dd = Math.hypot(n.x - player.pos.x, n.z - player.pos.z); if (dd < minD || dd > maxD) continue; return [i, j, d];
  }
  return null;
}
function trafficAI(v, dt) {
  const n = solNode(v.ni, v.nj); if (!n) { v.driver = null; return; }
  const [ox, oz] = laneOff(...v.dir), ax = n.x + ox, az = n.z + oz, dx = ax - v.pos.x, dz = az - v.pos.z, d = Math.hypot(dx, dz);
  if (d < 8) { // pick the next road: mostly straight on, sometimes a turn, never back
    const opts = DIRS.filter((q) => !(q[0] === -v.dir[0] && q[1] === -v.dir[1]) && solNode(v.ni + q[0], v.nj + q[1]));
    const st = opts.find((q) => q[0] === v.dir[0] && q[1] === v.dir[1]); const nd = st && rand() < 0.6 ? st : pick(opts.length ? opts : [[-v.dir[0], -v.dir[1]]]);
    v.dir = nd; v.ni += nd[0]; v.nj += nd[1];
  }
  const want = Math.atan2(dx, dz), turn = Math.abs(angDiff(v.yaw, want));
  v.yaw += clamp(angDiff(v.yaw, want), -1.8 * dt, 1.8 * dt);
  // something in the lane ahead? slow and stop (and lean on the horn)
  let ahead = 99; const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
  const look = (x, z, r) => { const rx = x - v.pos.x, rz = z - v.pos.z, f = rx * fx + rz * fz, side = Math.abs(rx * fz - rz * fx); if (f > 0 && f < 16 && side < r) ahead = Math.min(ahead, f); };
  for (const o of VEH.list) if (o !== v && !o.dead && o.spec.kind === 'car' && Math.abs(o.pos.x - v.pos.x) < 18 && Math.abs(o.pos.z - v.pos.z) < 18) look(o.pos.x, o.pos.z, 2.4);
  if (!VEH.drive) look(player.pos.x, player.pos.z, 2);
  for (const w of CROWD.list) if (w.alive && w.realm === 'solmar' && Math.abs(w.pos.x - v.pos.x) < 14 && Math.abs(w.pos.z - v.pos.z) < 14) look(w.pos.x, w.pos.z, 1.6);
  const cruise = (v.panic > 0 ? 22 : 13) * (turn > 0.5 ? 0.5 : 1), tgt = ahead < 7 ? 0 : ahead < 14 ? Math.min(cruise, (ahead - 7) * 1.5) : cruise;
  v.v += clamp(tgt - v.v, -16 * dt, 5 * dt); v.panic = Math.max(0, (v.panic || 0) - dt);
  if (ahead < 9 && !VEH.drive && Math.hypot(player.pos.x - v.pos.x, player.pos.z - v.pos.z) < 10) { v.honkT -= dt; if (v.honkT < 0) { v.honkT = rr(2, 4); if (v.pos.distanceTo(player.pos) < 40) sfx('horn'); } }
  v.stuck = v.v < 1 && ahead > 14 ? v.stuck + dt : 0;
  if (v.stuck > 5 && v.pos.distanceTo(player.pos) > 60) { const s = randomTrafficSlot(80); if (s) placeTraffic(v, ...s); }
}
function newTraffic(slot) {
  const [i, j, d] = slot, type = rand() < 0.25 ? 'coupe' : 'sedan', v = new Vehicle(type, 0, 0, 0, { realm: 'solmar', driver: 'ai' });
  if (type === 'coupe') v.tintRGB = pick([[1, 0.3, 0.6], [0.2, 0.8, 0.9], [1, 0.85, 0.3], [0.95, 0.95, 0.95], [0.6, 0.3, 0.9]]);
  placeTraffic(v, i, j, d); v.ai = trafficAI; v.onJack = (car) => { try { const w = new Walker(CROWD.defs.solmar, car.pos.clone().add(_v.set(Math.cos(car.yaw) * 2.4, 0, -Math.sin(car.yaw) * 2.4))); w.scare(car.pos, 10); floatText(w.pos.clone().add(_v.set(0, 2, 0)), pick(['Hey! My car!', 'Are you insane?!', 'Somebody call the cops!']), 'bark'); } catch (e) { /* a missing walker is fine */ } };
  SOL.traffic.push(v); return v;
}
function spawnSolmarVehicles() {
  for (let k = 0; k < 26; k++) { const s = randomTrafficSlot(); if (s) newTraffic(s); }
  // parked cars by the kerb, free to take
  const C = SOL.C;
  for (let k = 0; k < 14; k++) { const x = pick(SOL_AX.slice(0, -1)), z = rr(-230, 230); if (SOL_AZ.some((q) => Math.abs(q - z) < 12)) continue; const v = new Vehicle(rand() < 0.4 ? 'coupe' : 'sedan', C.x + x + 6.2, C.z + z, rand() < 0.5 ? 0 : Math.PI, { realm: 'solmar' }); if (v.type === 'coupe') v.tintRGB = [rr(0.2, 1), rr(0.2, 1), rr(0.2, 1)]; }
  const hero = new Vehicle('coupe', C.x + 186.5, C.z + 14, 0, { realm: 'solmar' }); hero.tintRGB = [1, 0.3, 0.62];
  // the law's own: cruisers at Police Plaza, the helicopter on its pad, the jet at the air base
  const Pp = SOL.police; for (const dz of [-14, 14]) new Vehicle('police', Pp.x + 22, Pp.z + dz, 0, { realm: 'solmar', tag: 'law' });
  SOL.padHeli = new Vehicle('heli', Pp.x + 12, Pp.z, -Math.PI / 2, { realm: 'solmar', tag: 'law' });
  SOL.baseJet = new Vehicle('jet', SOL.base.x, SOL.base.z, Math.PI / 2, { realm: 'solmar', tag: 'base' });
  new Vehicle('heli', C.x + 240, C.z - 120, Math.PI, { realm: 'solmar' }); // a tour helicopter on the sand
}

// ---------------------------------------------------------------- the law
const lawNear = () => [...SOL.law.filter((v) => !v.dead), ...SOL.crew.filter((e) => e.active && !e.dead)];
function getCop(type, p) {
  let e = SOL.pool.find((o) => o.type === type && !o.active);
  if (e) { e.spawn.copy(p); e.revive(); e.active = true; SOL.pool.splice(SOL.pool.indexOf(e), 1); }
  else { e = new Enemy(type, p.clone()); e.respawns = false; e.realm = 'solmar'; }
  e.pos.copy(p); e.visY = p.y; armCop(e); SOL.crew.push(e); return e;
}
function dropCop(e) { e.active = false; e.aggro = false; const i = SOL.crew.indexOf(e); if (i >= 0) SOL.crew.splice(i, 1); SOL.pool.push(e); }
function spawnLawCar(type) {
  let best = null; for (let k = 0; k < 30; k++) { const s = randomTrafficSlot(80, 180); if (s && (!best || rand() < 0.5)) best = s; }
  if (!best) return null; const [i, j, d] = best, n = solNode(i, j);
  const v = new Vehicle(type, n.x, n.z, Math.atan2(player.pos.x - n.x, player.pos.z - n.z), { realm: 'solmar', tag: 'law', driver: 'ai' });
  v.siren = true; v.ai = lawCarAI; v.crewType = type === 'police' ? 'solCop' : type === 'fbi' ? 'solAgent' : 'solSoldier'; SOL.law.push(v); return v;
}
function nearestNode(p) { let b = null, bd = 1e9, bi = 0, bj = 0; for (let i = 0; i < SOL_AX.length; i++) for (let j = 0; j < SOL_AZ.length; j++) { const n = solNode(i, j), d = Math.hypot(n.x - p.x, n.z - p.z); if (d < bd) { bd = d; b = n; bi = i; bj = j; } } return [b, bd, bi, bj]; }
function lawCarAI(v, dt) {
  const tp = VEH.drive ? VEH.drive.pos : player.pos, d = Math.hypot(tp.x - v.pos.x, tp.z - v.pos.z);
  if (WANTED.stars === 0) { v.siren = false; trafficAIish(v, dt); return; }
  // grid pathing when the player is round a corner; straight at them when in sight
  let ax = tp.x, az = tp.z;
  if (d > 20 && !lineOfSight(_vA.set(v.pos.x, 1.2, v.pos.z).clone(), new THREE.Vector3(tp.x, 1.2, tp.z))) {
    const [n, nd, i, j] = nearestNode(v.pos);
    if (!v.wp || Math.hypot(v.wp.x - v.pos.x, v.wp.z - v.pos.z) < 8) { let best = n, bd = 1e9; if (nd < 10) for (const q of DIRS) { const m = solNode(i + q[0], j + q[1]); if (m) { const md = Math.hypot(m.x - tp.x, m.z - tp.z); if (md < bd) { bd = md; best = m; } } } v.wp = best; }
    ax = v.wp.x; az = v.wp.z;
  } else v.wp = null;
  const want = Math.atan2(ax - v.pos.x, az - v.pos.z);
  if (v.rev > 0) { v.rev -= dt; v.v = Math.max(v.v - 30 * dt, -8); v.yaw -= 1.2 * dt; return; }
  v.yaw += clamp(angDiff(v.yaw, want), -2.2 * dt, 2.2 * dt);
  const stop = !VEH.drive && d < 14, tgt = stop ? 0 : VEH.drive ? v.spec.maxV * 0.95 : Math.min(v.spec.maxV * 0.8, d * 1.2);
  v.v += clamp(tgt - v.v, -24 * dt, v.spec.acc * dt);
  v.stuck = Math.abs(v.v) < 1.5 && !stop ? (v.stuck || 0) + dt : 0; if (v.stuck > 1.6) { v.rev = 1.1; v.stuck = 0; }
  if (stop && Math.abs(v.v) < 3 && !v.crewOut) { v.crewOut = true; for (const s of [-1, 1]) { const p = new THREE.Vector3(v.pos.x + Math.cos(v.yaw) * 2.4 * s, 0.2, v.pos.z - Math.sin(v.yaw) * 2.4 * s); const e = getCop(v.crewType, p); e.alertNow(); } sfx('door'); }
  if (VEH.drive && d < 40 && v.gunT < 0) { v.gunT = rr(0.7, 1.3); lawShot(new THREE.Vector3(v.pos.x, v.pos.y + 1.6, v.pos.z), 7, 0.3); }
}
function trafficAIish(v, dt) { v.v += clamp(10 - v.v, -10 * dt, 5 * dt); if (v.stuck === undefined) v.stuck = 0; }
function lawHeli() {
  const a = rand() * TAU, p = player.pos; const v = new Vehicle('heli', p.x + Math.cos(a) * 160, p.z + Math.sin(a) * 160, 0, { realm: 'solmar', tag: 'law', driver: 'ai' });
  v.pos.y = 60; v.siren = true; v.ai = heliAI; SOL.law.push(v); SOL.heli = v;
  const beam = new THREE.Mesh(((g) => { g.translate(0, -20, 0); return g; })(new THREE.CylinderGeometry(0.4, 5, 40, 16, 1, true)), addMat([1.6, 1.6, 1.3], 0.13)); beam.material.fog = false; v.g.add(beam); v.beam = beam; return v;
}
function heliAI(v, dt) {
  const p = player.pos, t = COMBAT.now, leave = WANTED.stars < 3;
  const want = leave ? new THREE.Vector3(v.pos.x + (v.pos.x - p.x), 90, v.pos.z + (v.pos.z - p.z)) : new THREE.Vector3(p.x + Math.cos(t * 0.3) * 26, Math.max(p.y, groundAt(p.x, p.z, 99)) + 30, p.z + Math.sin(t * 0.3) * 26);
  for (const tw of SOL.towers || []) if (Math.hypot(tw[0] - v.pos.x, tw[1] - v.pos.z) < 30) want.y = Math.max(want.y, tw[2] + 14);
  const dx = want.x - v.pos.x, dz = want.z - v.pos.z, sp = Math.min(26, Math.hypot(dx, dz) * 0.8), l = Math.hypot(dx, dz) || 1;
  v.vel.x += (dx / l * sp - v.vel.x) * Math.min(1, dt * 1.5); v.vel.z += (dz / l * sp - v.vel.z) * Math.min(1, dt * 1.5); v.vy = clamp((want.y - v.pos.y) * 0.8, -10, 10);
  const face = Math.atan2(p.x - v.pos.x, p.z - v.pos.z); v.yaw += clamp(angDiff(v.yaw, face), -1.5 * dt, 1.5 * dt); v.pitch = clamp(sp / 140, 0, 0.2);
  if (v.beam) { v.beam.rotation.x = -v.pitch; }
  if (!leave && v.gunT < 0 && v.pos.distanceTo(p) < 70) { v.gunT = rr(0.35, 0.6); lawShot(new THREE.Vector3(v.pos.x, v.pos.y - 0.5, v.pos.z), 6, 0.28, [2.6, 1.2, 0.5]); }
}
function lawJet() {
  const a = rand() * TAU, p = player.pos; const v = new Vehicle('jet', p.x + Math.cos(a) * 340, p.z + Math.sin(a) * 340, Math.atan2(-Math.cos(a), -Math.sin(a)), { realm: 'solmar', tag: 'law', driver: 'ai' });
  v.pos.y = 140; v.v = 95; v.ai = jetAI; SOL.law.push(v); SOL.jet = v; toast('A fighter jet screams in off the sea. They have sent the air force.'); return v;
}
function jetAI(v, dt) {
  const p = player.pos, dx = p.x - v.pos.x, dz = p.z - v.pos.z, d = Math.hypot(dx, dz), leave = WANTED.stars < 5;
  v.v = 95; const want = leave ? v.yaw : Math.atan2(dx, dz), da = angDiff(v.yaw, want);
  if (v.pass > 0) v.pass -= dt; else v.yaw += clamp(da, -0.55 * dt, 0.55 * dt);
  v.roll += (clamp(-da, -0.8, 0.8) - v.roll) * Math.min(1, dt * 2);
  const alt = 130; v.pitch += (clamp((v.pos.y - alt) / 60, -0.3, 0.3) - v.pitch) * Math.min(1, dt * 2);
  if (!leave && v.gunT < 0 && Math.abs(da) < 0.25 && d < 260 && d > 60) {
    v.gunT = 1.2; const from = v.pos.clone().addScaledVector(v.fwd(_vA), 9), tgt = new THREE.Vector3(p.x, p.y + 0.5, p.z); if (VEH.drive) tgt.addScaledVector(VEH.drive.fwd(_vB).setY(0), (VEH.drive.v || 0) * 0.8);
    fireMissile(from, tgt.sub(from).normalize(), 'law'); const s = VEH.shots[VEH.shots.length - 1]; if (s) s.target = true;
    if (d < 120) v.pass = 3;
  }
  if (leave && d > 600) { v.remove(); SOL.law.splice(SOL.law.indexOf(v), 1); SOL.jet = null; }
}

// ---------------------------------------------------------------- crimes and stars
const CRIME_HEAT = { assault: 0.5, murder: 1, carjack: 0.6, wreck: 0.5, hitcop: 0.6, killcop: 1.2, copcar: 1, stealcop: 1.5, stealjet: 3 };
CRIME = function (kind, pos) {
  if (!inSolmar(player.pos.x, player.pos.z)) return;
  const now = COMBAT.now; if (WANTED.last[kind] && now - WANTED.last[kind] < 0.35) return; WANTED.last[kind] = now;
  let h = WANTED.heat + (CRIME_HEAT[kind] || 0.4);
  if (kind === 'hitcop' || kind === 'killcop' || kind === 'stealcop' || kind === 'copcar') h = Math.max(h, 1);
  if (kind === 'stealjet') h = Math.max(h, 4);
  setHeat(h);
};
function setHeat(h) {
  const before = WANTED.stars; WANTED.heat = clamp(h, 0, 5.99); WANTED.stars = Math.floor(WANTED.heat); WANTED.lostT = 0;
  if (WANTED.stars > before) { WANTED.flash = 2; WANTED.rush = true; sfx('alert'); if (before === 0) toast('Wanted. Sirens are on their way.'); if (WANTED.stars >= 3 && before < 3) toast('Three stars: a police helicopter is up.'); if (WANTED.stars >= 4 && before < 4) toast('Four stars: federal agents have joined the hunt.'); if (WANTED.stars >= 5 && before < 5) toast('Five stars: the army is rolling in.'); }
}
function clearWanted(msg) {
  WANTED.heat = 0; WANTED.stars = 0; WANTED.lostT = 0; if (msg) toast(msg);
  for (const v of SOL.law) v.siren = false;
}
function updateLaw(dt) {
  const S = WANTED.stars, p = player.pos;
  // units the law wants out on the streets
  const cars = SOL.law.filter((v) => !v.dead && v.spec.kind === 'car'), wantCars = [0, 1, 2, 3, 4, 5][S];
  if (WANTED.rush) { WANTED.rush = false; for (let k = cars.length; k < wantCars; k++) spawnLawCar(S >= 5 && k % 2 ? 'army' : S >= 4 && k % 2 ? 'fbi' : 'police'); if (S >= 3 && (!SOL.heli || SOL.heli.dead)) lawHeli(); if (S >= 5 && !SOL.jet) lawJet(); return; }
  if (cars.length < wantCars && rand() < dt * 1.5) spawnLawCar(S >= 5 && rand() < 0.5 ? 'army' : S >= 4 && rand() < 0.5 ? 'fbi' : 'police');
  if (S >= 3 && (!SOL.heli || SOL.heli.dead) && rand() < dt * 0.6) lawHeli();
  if (S >= 5 && !SOL.jet && rand() < dt * 0.2) lawJet();
  // do they still see you?
  let seen = false;
  if (S > 0) {
    const eye = new THREE.Vector3(p.x, p.y + 1.4, p.z);
    for (const u of lawNear()) { const up = u.pos, d = Math.hypot(up.x - p.x, up.z - p.z), air = u.spec && u.spec.kind !== 'car'; if (d < (air ? 110 : 55) && (air || d < 12 || lineOfSight(new THREE.Vector3(up.x, up.y + 1.6, up.z), eye))) { seen = true; break; } }
    WANTED.seen = seen; if (seen) WANTED.lostT = 0; else WANTED.lostT += dt;
    if (WANTED.lostT > 7 + S * 3) clearWanted('You lost them. The stars fade.');
  }
  // the law goes home when there is no one to chase
  for (let i = SOL.law.length - 1; i >= 0; i--) { const v = SOL.law[i], d = v.pos.distanceTo(p); if (v.dead) { SOL.law.splice(i, 1); if (v === SOL.heli) SOL.heli = null; if (v === SOL.jet) SOL.jet = null; continue; } if ((S === 0 && d > 70 && v.spec.kind !== 'jet') || (S < 3 && v === SOL.heli && d > 160)) { v.remove(); SOL.law.splice(i, 1); if (v === SOL.heli) SOL.heli = null; } }
  for (const e of [...SOL.crew]) { const d = e.pos.distanceTo(p); if (e.dead ? d > 60 : S === 0 && d > 50) dropCop(e); }
  // traffic keeps its numbers up out of sight
  SOL.traffic = SOL.traffic.filter((v) => VEH.list.includes(v));
  if (SOL.traffic.filter((v) => v.driver === 'ai').length < 24 && rand() < dt * 0.5) { const s = randomTrafficSlot(90, 260); if (s) newTraffic(s); }
  // gunfire and explosions frighten drivers
  if (S > 0) for (const v of SOL.traffic) if (v.driver === 'ai' && v.pos.distanceTo(p) < 40) v.panic = 3;
}
function wantedHud() {
  if (!WANTED.hud) { const d = document.createElement('div'); d.id = 'wantedHud'; d.style.cssText = 'position:fixed;right:20px;top:calc(112px + env(safe-area-inset-top));font:700 26px Georgia,serif;letter-spacing:3px;z-index:6;pointer-events:none;text-shadow:0 0 8px #000,0 0 2px #000'; document.body.appendChild(d); WANTED.hud = d; }
  const on = SOL.here; WANTED.hud.hidden = !on; if (!on) return;
  const S = WANTED.stars, blink = (WANTED.lostT > 0 && S > 0 && Math.sin(COMBAT.now * 10) > 0) || (WANTED.flash > 0 && Math.sin(COMBAT.now * 18) > 0);
  WANTED.hud.innerHTML = Array.from({ length: 5 }, (_, i) => `<span style="color:${i < S ? (blink ? '#fff' : '#ffd24a') : 'rgba(255,255,255,.22)'}">★</span>`).join('');
}

// ---------------------------------------------------------------- wiring
const _buildCitySol = buildCity;
buildCity = function () { _buildCitySol(); try { if (REALM.built) { buildSolmar(); SOL.built = true; } } catch (e) { console.warn('Solmar', e && e.stack); } };
const _spawnEnemiesSol = spawnEnemies;
spawnEnemies = function () {
  _spawnEnemiesSol(); if (!SOL.built) return;
  try { spawnSolmarVehicles(); } catch (e) { console.warn('Solmar vehicles', e && e.stack); }
  const C = SOL.C; for (const [x, z] of [[SOL.police.x - C.x + 24, SOL.police.z - C.z - 6], [SOL.police.x - C.x + 24, SOL.police.z - C.z + 6], [188, -30], [188, 90], [-5, 30]]) { const e = getCop('solCop', new THREE.Vector3(C.x + x, 0.2, C.z + z)); SOL.crew.splice(SOL.crew.indexOf(e), 1); e.beat = true; }
};
const _useThingSol = useThing;
useThing = function (it) {
  const hop = (text, to, yaw) => { fade(900, text, () => { window.__game.teleport(to.x, to.z, to.y + 0.05); player.yaw = yaw; cam.yaw = yaw + Math.PI; }); sfx('rune'); };
  if (it.id === 'solRift' || it.id === 'solGate') { SOL.from = it.id === 'solGate' ? 'vald' : 'raven'; return hop('Through the Neon Rift, into another time…', SOL.spawn, -Math.PI / 2); }
  if (it.id === 'solHome') { if (VEH.drive) exitVehicle(); clearWanted(); return SOL.from === 'raven' ? hop('Back through the rift, into the rain…', SOL.ravenOut, 0) : hop('Back through the rift, home to Valdrheim…', SOL.valdOut, SOL.valdYaw); }
  if (it.id === 'solFood') { if (flag('SILVER') < 5) { toast('Five dollars for a taco. You are short.'); return; } FLAGS.SILVER = flag('SILVER') - 5; COMBAT.hp = Math.min(COMBAT.maxHp, COMBAT.hp + 45); sfx('choice'); toast('Mango-shrimp taco. Hot sauce, lime, sea air. You feel better.'); return; }
  if (it.id === 'solRespray') {
    if (!VEH.drive || VEH.drive.spec.kind !== 'car') { toast('Drive a car in here and they will spray it a new colour, no questions asked.'); return; }
    if (WANTED.stars === 0) { toast('"Car is clean, friend. Come back when somebody is looking for it."'); return; }
    if (flag('SILVER') < 60) { toast('"Sixty dollars. No cash, no paint."'); return; }
    FLAGS.SILVER = flag('SILVER') - 60; const v = VEH.drive; v.tintRGB = [rr(0.2, 1), rr(0.2, 1), rr(0.2, 1)]; if (v.body) { v.body.material = v.body.material.clone(); v.body.material.color = new THREE.Color(...v.tintRGB); } v.hp = v.maxHp;
    fade(1200, 'Neon Respray…', () => clearWanted('New paint, new plates, hull patched. Nobody is looking for you now.')); return;
  }
  return _useThingSol(it);
};
const _respawnSol = respawn;
respawn = function () {
  if (inSolmar(player.pos.x, player.pos.z) && SOL.hospital) { COMBAT.dead = false; COMBAT.hp = COMBAT.maxHp; COMBAT.st = COMBAT.maxSt; $('death').hidden = true; if (VEH.drive) exitVehicle(); clearWanted(); const lose = Math.min(flag('SILVER'), 50); FLAGS.SILVER = flag('SILVER') - lose; window.__game.teleport(SOL.hospital.x, SOL.hospital.z); player.yaw = 0; toast(`You wake on a gurney outside Solmar General. The bill: $${lose}.`); return; }
  return _respawnSol();
};
// the respray shop answers while you sit in a car
const _findInteractSol = findInteract;
findInteract = function () { if (VEH.drive && SOL.respray && VEH.drive.pos.distanceTo(SOL.respray) < 8) return INTERACT.find((i) => i.id === 'solRespray'); return _findInteractSol(); };
const _locationAtSol = locationAt;
locationAt = function (x, z) {
  if (!inSolmar(x, z)) return _locationAtSol(x, z);
  const lx = x - SOL.C.x, lz = z - SOL.C.z;
  if (lz > 255) return 'Solmar · Fort Coral air base'; if (lx > 205) return 'Solmar · Sunline Beach'; if (lx > 125) return 'Solmar · Ocean Drive'; if (lx < -250) return 'Solmar · the container port';
  if (SOL.police && Math.hypot(x - SOL.police.x, z - SOL.police.z) < 30) return 'Solmar · Police Plaza';
  return Math.abs(lx) < 100 && Math.abs(lz) < 100 ? 'Solmar · Downtown' : 'Solmar · Little Coral';
};
function updateSolmar(dt) {
  if (!SOL.built) return;
  const p = player.pos, here = inSolmar(p.x, p.z), t = COMBAT.now;
  for (const d of [SOL.homeDisc, SOL.ravenDisc]) if (d) d.rotation.z += dt * 1.2;
  if (here !== SOL.here) {
    SOL.here = here;
    if (here) { SOL.saved = { hour: ENV.hour, weather: ENV.weather }; ENV.hour = 17.1; setWeather('clear', true); toast('Solmar. Warm wind, salt air, neon coming on along the shore. A different time altogether.'); }
    else { if (SOL.saved) { ENV.hour = SOL.saved.hour; setWeather(SOL.saved.weather, true); SOL.saved = null; } clearWanted(); for (const e of [...SOL.crew]) dropCop(e); }
  }
  wantedHud(); WANTED.flash = Math.max(0, WANTED.flash - dt);
  if (!here) { if (SOL.light) SOL.light.intensity = 0; return; }
  if (ENV.weather !== 'clear') setWeather('clear', true);
  if (p.y < -6) window.__game.teleport(SOL.spawn.x, SOL.spawn.z, SOL.spawn.y + 0.05);
  const night = clamp(1 - ENV.daylight * 1.3, 0, 1); SOL.light.position.set(p.x, p.y + 7, p.z); SOL.light.intensity = 6 + 26 * night;
  if (SOL.foam) { SOL.foam.position.x = SOL.C.x + 254 + Math.sin(t * 0.6) * 2.5; SOL.foam.material.opacity = 0.35 + 0.2 * Math.sin(t * 0.6 + 1); }
  for (const [i, s] of SOL.signs.entries()) s.material.opacity = Math.sin(t * 3 + i * 7) > -0.92 ? 1 : 0.25;
  updateLaw(dt);
}
const _updHudSol = updateCombatHud;
updateCombatHud = function (dt) { try { updateSolmar(dt); } catch (e) { console.warn('solmar', e); } _updHudSol(dt); };

// the people of Solmar
defineCrowd('solmar', { count: 40,
  points: () => { const C = SOL.C, P = []; for (let i = 0; i < SOL_AX.length - 1; i++) for (let j = 0; j < SOL_AZ.length - 1; j++) { const cx = C.x + (SOL_AX[i] + SOL_AX[i + 1]) / 2, cz = C.z + (SOL_AZ[j] + SOL_AZ[j + 1]) / 2; for (let k = 0; k < 6; k++) { const s = pick([-1, 1]), t = rr(-20, 20), [x, z] = rand() < 0.5 ? [cx + s * 21.8, cz + t] : [cx + t, cz + s * 21.8]; if (!pointBlocked(x, 1, z)) P.push(new THREE.Vector3(x, 0.2, z)); } } for (let k = 0; k < 80; k++) { const x = C.x + rr(190, 250), z = C.z + rr(-230, 230); if (!pointBlocked(x, 1, z)) P.push(new THREE.Vector3(x, 0.2, z)); } return P; },
  look: () => { const beach = rand() < 0.3; return { height: rr(1.6, 1.92), skin: pick(SKINS), hair: pick(HAIRS), hairStyle: pick(['short', 'long', 'bun']), eyes: 0x2a1a10, top: _hx([0xff6aa0, 0x5ad8e8, 0xffd84a, 0xffffff, 0x8a5ad8, 0xff8a40, 0x40c870, 0x222222]), sleeve: _hx([0xffffff, 0xf0e8d8, 0x2a2a2a]), pants: _hx([0xe8dcc0, 0x3a4a8a, 0xffffff, 0x2a2a30, 0x5ac8e0]), boots: _hx([0xffffff, 0x2a2a2a, 0xd8a878]), trim: _hx([0xffd84a, 0xff5a8a, 0x40d0e0]), belt: 0x3a2a1a, gloves: 0xd8a888, bareArms: beach || rand() < 0.6 }; },
  lines: ['Nice coat. Bit warm for it, no?', 'You lost? The beach is that way. Everything is that way.', 'Do not jaywalk in front of the cops. They have had a long week.', 'The respray guy on 4th does not ask questions. That is his whole business.', 'Somebody stole a fighter jet from Fort Coral last month. Last month!', 'Best tacos are on the promenade. Five dollars, and worth twice that.', 'There is a pink light by the beach that hums. Tourists walk into it all the time.', 'My cousin drives a cab. He has been hit by the same bus twice.'] });

setTimeout(() => { if (window.__game) { window.__game._solmar = () => ({ SOL, WANTED, VEH, CROWD, pointBlocked, setHeat, clearWanted, spawnLawCar, lawHeli, lawJet }); } }, 0);
