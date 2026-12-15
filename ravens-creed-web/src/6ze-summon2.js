// ===== Summons II: the spirits now break the land, and you take part in the strike.
//  * Aim: choosing a spirit puts a rune reticle on the ground where the camera looks (or on your locked foe). Click,
//    E or Enter calls the spirit there; Esc or right-click cancels without spending the call. On touch, tap "Call".
//  * Charge: while the spirit winds up, a bar appears. Hold the mouse button, Space or the bar to empower the strike
//    (up to ×1.8 damage and a wider blast). Tapping adds charge too.
//  * Destruction: every strike digs a crater, splits the ground in fissures of thrown rock, knocks over the houses in
//    reach (Jolt masonry), throws survivors into the air, and rolls out shock rings, dust and Effekseer bursts.
//  * Hár is now a storm colossus, 34 m tall, and his cinematic is new: the sky goes dark, a ceiling of storm cloud
//    gathers, he rises out of a churning cloud bank behind the battlefield, draws lightning into a spear, leans back,
//    and hurls it. The spear lands as a pillar of lightning and aftershocks keep striking the field.
//    An original design inspired by giant-summon cinematics: no characters or assets from any other game.
//  * The other three spirits move more (breathing, sway, lunges) and each tears the ground its own way: Surtr bursts
//    out of the earth, Skaði's frost heaves the field, Níðhöggr's beam cuts a trench across it. =====
const SUMX = { charge: 0, power: 1, hold: false, aim: null, forceTgt: null, q: [], clock: 0, dark: 0, darkT: 0, colo: null, digs: [], digT: 0, bolts: [], stats: { craters: 0, collapsed: 0, flung: 0, bolts: 0, fissures: 0 }, camHard: 0, ctex: null, hud: null };
const SUMX_WIN = { elder: [4.4, 7.5], surtr: [3.0, 5.7], skadi: [2.8, 5.1], wyrm: [3.6, 6.3] };
const _sxUP = new THREE.Vector3(0, 1, 0), _sxA = new THREE.Vector3(), _sxB = new THREE.Vector3(), _sxC = new THREE.Vector3(), _sxD = new THREE.Vector3();
SUMMONS[0].name = 'Hár, the Storm-Colossus'; SUMMONS[0].attack = 'Sky-Spear'; SUMMONS[0].dur = 12.8; SUMMONS[0].R = 18; SUMMONS[0].dmg = 170;
function sumxLater(dt, fn) { SUMX.q.push({ at: SUMX.clock + dt, fn }); }
// ---------- HUD: aim panel and charge bar ----------
function sumxHud() {
  if (SUMX.hud) return SUMX.hud;
  const st = document.createElement('style');
  st.textContent = '#sumAim{position:fixed;left:50%;bottom:13%;transform:translateX(-50%);z-index:55;padding:10px 16px;border-radius:12px;background:rgba(8,10,16,.8);border:1px solid var(--c,#6aa8ff);color:#eee;text-align:center;font-family:inherit;font-size:14px;line-height:1.4;max-width:92vw}'
    + '#sumAim b{color:var(--c)}#sumAim button{margin:7px 4px 0;padding:7px 16px;border-radius:9px;border:1px solid var(--c);background:rgba(255,255,255,.08);color:#fff;font:inherit;cursor:pointer}'
    + '#sumCharge{position:fixed;left:50%;bottom:15%;transform:translateX(-50%);z-index:55;width:min(76vw,360px);text-align:center;color:#fff;font-family:inherit;font-weight:700;font-size:13px;letter-spacing:.08em;text-transform:uppercase;text-shadow:0 1px 3px #000;touch-action:none;user-select:none;-webkit-user-select:none;cursor:pointer}'
    + '#sumCharge .bar{height:13px;margin-top:6px;border-radius:7px;background:rgba(0,0,0,.55);border:1px solid rgba(255,255,255,.4);overflow:hidden}#sumCharge .fill{height:100%;width:0;background:linear-gradient(90deg,var(--c),#fff);box-shadow:0 0 14px var(--c)}'
    + '#sumCharge.max .fill{animation:sumPulse .2s infinite alternate}@keyframes sumPulse{to{filter:brightness(1.9)}}#sumCharge.max span{color:var(--c)}';
  document.head.appendChild(st);
  const aim = document.createElement('div'); aim.id = 'sumAim'; aim.hidden = true; document.body.appendChild(aim);
  aim.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; e.stopPropagation(); if (b.dataset.k === 'go') confirmAim(); else cancelAim(); });
  const ch = document.createElement('div'); ch.id = 'sumCharge'; ch.hidden = true; ch.innerHTML = '<span>Hold to empower</span><div class="bar"><div class="fill"></div></div>'; document.body.appendChild(ch);
  ch.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); pressCharge(); });
  addEventListener('pointerup', () => { SUMX.hold = false; });
  return (SUMX.hud = { aim, ch, fill: ch.querySelector('.fill'), label: ch.querySelector('span') });
}
// ---------- aiming ----------
function beginAim(i) {
  const S = SUMMONS[i], H = sumxHud(); cancelAim();
  const ring = runeCircle(player.pos, S.glow, S.R); ring.material.depthTest = false; ring.renderOrder = 5;
  const beam = sfxMesh(new THREE.CylinderGeometry(0.35, 0.35, 40, 12, 1, true), S.glow, 0.35); beam.renderOrder = 5;
  SUMX.aim = { i, t: 0, p: null, ring, beam };
  H.aim.style.setProperty('--c', S.col); H.aim.hidden = false;
  H.aim.innerHTML = `<div><b>${S.name}</b>: aim the ${S.attack}</div><div class="n">${IS_TOUCH ? 'Turn the camera to aim.' : 'Look to aim. Click, E or Enter to call. Esc cancels.'}</div><button data-k="go">Call</button><button data-k="no">Cancel</button>`;
  if (!IS_TOUCH && !document.pointerLockElement) try { const p = canvasEl.requestPointerLock && canvasEl.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* drag fallback */ }
  sfx('choice');
}
function endAim() { const A = SUMX.aim; if (!A) return; scene.remove(A.ring); scene.remove(A.beam); A.ring.geometry.dispose(); A.beam.geometry.dispose(); SUMX.aim = null; if (SUMX.hud) SUMX.hud.aim.hidden = true; }
function cancelAim() { if (SUMX.aim) endAim(); }
function confirmAim() {
  const A = SUMX.aim; if (!A) return; const i = A.i, p = A.p ? A.p.clone() : null; endAim();
  summonNow(i, p);
}
function updateAim(dt) {
  const A = SUMX.aim, S = SUMMONS[A.i]; A.t += dt;
  if (COMBAT.dead || UI_STATE.dialog || MOUNT.on || SUMMON.on) return cancelAim();
  const lock = COMBAT.lock && !COMBAT.lock.dead ? COMBAT.lock : null; let p;
  if (lock) p = _sxA.copy(lock.pos);
  else {
    camera.getWorldDirection(_sxB); const h = probeWorld(camera.position, _sxB, 80, 0);
    if (h.kind !== 'air' && h.p) p = _sxA.copy(h.p); else { _sxB.y = 0; _sxB.normalize(); p = _sxA.copy(player.pos).addScaledVector(_sxB, 40); }
  }
  const dx = p.x - player.pos.x, dz = p.z - player.pos.z, d = Math.hypot(dx, dz) || 1, cl = clamp(d, 7, 48);
  p.x = player.pos.x + dx / d * cl; p.z = player.pos.z + dz / d * cl; p.y = groundAt(p.x, p.z, Math.max(p.y, player.pos.y) + 3);
  if (!A.p) A.p = p.clone(); else A.p.lerp(p, Math.min(1, dt * 12));
  A.ring.position.set(A.p.x, A.p.y + 0.25, A.p.z); A.ring.rotation.z += dt * 0.8; A.ring.material.opacity = 0.55 + 0.3 * Math.sin(A.t * 6);
  A.beam.position.set(A.p.x, A.p.y + 20, A.p.z); A.beam.material.opacity = 0.18 + 0.12 * Math.sin(A.t * 6);
  let n = 0; for (const e of ENEMIES) if (e.active && !e.dead && Math.hypot(e.pos.x - A.p.x, e.pos.z - A.p.z) < S.R) n++;
  const el = SUMX.hud.aim.querySelector('.n'); const txt = (n ? `${n} foe${n > 1 ? 's' : ''} in reach. ` : '') + (IS_TOUCH ? 'Turn the camera to aim.' : 'Look to aim. Click, E or Enter to call. Esc cancels.'); if (el.textContent !== txt) el.textContent = txt;
  if (A.t > 10) confirmAim();
}
const _summonTargetX = summonTarget;
summonTarget = function () { return SUMX.forceTgt ? SUMX.forceTgt.clone() : _summonTargetX(); };
const _startSummonX = startSummon;
function summonNow(i, p) { SUMX.now = true; SUMX.forceTgt = p || null; try { startSummon(i); } finally { SUMX.now = false; SUMX.forceTgt = null; } }
startSummon = function (i, now) {
  const S = SUMMONS[i];
  if (!now && !SUMX.now && S && !SUMMON.on && SUMMON.cd <= 0 && UI_STATE.started && !COMBAT.dead && !UI_STATE.dialog && !MOUNT.on) return beginAim(i);
  _startSummonX(i);
  if (SUMMON.on === S) { SUMX.charge = 0; SUMX.power = 1; SUMX.hold = false; SUMX.colo = null; SUMX.camHard = 0; SUMX.stats = { craters: 0, collapsed: 0, flung: 0, bolts: 0, fissures: 0, id: S.id }; }
};
const _toggleSummonMenuX = toggleSummonMenu;
toggleSummonMenu = function (on) { if (SUMX.aim && on !== false) { cancelAim(); } return _toggleSummonMenuX(on); };
// ---------- charging ----------
function chargeWindow() { const S = SUMMON.on; if (!S || SUMMON.hit) return false; const W = SUMX_WIN[S.id]; return !!W && SUMMON.t >= W[0] && SUMMON.t <= W[1]; }
function pressCharge() { if (!chargeWindow()) return; SUMX.hold = true; SUMX.charge = Math.min(1, SUMX.charge + 0.07); sfx('choice'); }
function updateCharge(dt) {
  const H = sumxHud(), on = chargeWindow();
  if (on && SUMX.hold) SUMX.charge = Math.min(1, SUMX.charge + dt * 0.62);
  SUMX.power = 1 + SUMX.charge * 0.8;
  if (H.ch.hidden === on) H.ch.hidden = !on;
  if (on) { H.ch.style.setProperty('--c', SUMMON.on.col); H.fill.style.width = (SUMX.charge * 100).toFixed(1) + '%'; const mx = SUMX.charge >= 0.999; H.ch.classList.toggle('max', mx); const tx = mx ? 'Full power ×1.8' : (IS_TOUCH ? 'Hold here to empower' : 'Hold click or Space to empower') + ` ×${SUMX.power.toFixed(1)}`; if (H.label.textContent !== tx) H.label.textContent = tx; if (SUMX.hold && SUMMON.on.id === 'elder' && Math.random() < 0.3) RUNEGLOW.t = 0.4; }
}
addEventListener('mousedown', (e) => {
  if (SUMX.aim) {
    if (e.target.closest && e.target.closest('#sumAim')) return;
    if (e.button === 2) { e.stopImmediatePropagation(); e.preventDefault(); cancelAim(); return; }
    if (e.button === 0 && document.pointerLockElement) { e.stopImmediatePropagation(); e.preventDefault(); confirmAim(); }
    return;
  }
  if (SUMMON.on && e.button === 0 && !(e.target.closest && e.target.closest('#summonMenu'))) { e.stopImmediatePropagation(); e.preventDefault(); pressCharge(); }
}, true);
addEventListener('mouseup', (e) => { if (e.button === 0) SUMX.hold = false; }, true);
addEventListener('keydown', (e) => {
  if (SUMX.aim) {
    if (e.code === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); cancelAim(); return; }
    if (e.code === 'Enter' || e.code === 'KeyE' || e.code === 'Digit' + (SUMX.aim.i + 1)) { e.stopImmediatePropagation(); e.preventDefault(); confirmAim(); }
    return;
  }
  if (SUMMON.on && e.code === 'Space') { e.stopImmediatePropagation(); e.preventDefault(); if (!e.repeat) pressCharge(); }
}, true);
addEventListener('keyup', (e) => { if (e.code === 'Space') SUMX.hold = false; }, true);
// ---------- lightning you can see from far away: thick jagged tubes ----------
function sumBolt(a, b, rad = 0.5, life = 0.35, rgb = [1.4, 1.8, 3.4], jag = 0.07) {
  const pts = [], L = a.distanceTo(b), n = Math.max(6, Math.min(18, Math.round(L / 4)));
  for (let i = 0; i <= n; i++) { const t = i / n, p = a.clone().lerp(b, t); if (i > 0 && i < n) p.add(_sxD.set(rr(-1, 1), rr(-0.5, 0.5), rr(-1, 1)).multiplyScalar(L * jag * Math.sin(t * Math.PI))); pts.push(p); }
  const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.1);
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, n * 4, rad, 5, false), addMat(rgb.map((c) => c * 1.3), 1)));
  g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, n * 3, rad * 3.2, 6, false), addMat(rgb, 0.22)));
  g.children.forEach((m) => { m.frustumCulled = false; }); scene.add(g);
  SUMX.bolts.push({ g, t: life, life }); SUMX.stats.bolts++;
  if (SUMX.bolts.length > 40) killBolt(SUMX.bolts.shift());
  return pts;
}
function killBolt(B) { scene.remove(B.g); B.g.children.forEach((m) => { m.geometry.dispose(); m.material.dispose(); }); }
function updateBolts(dt) {
  for (let i = SUMX.bolts.length - 1; i >= 0; i--) { const B = SUMX.bolts[i]; B.t -= dt; if (B.t <= 0) { killBolt(B); SUMX.bolts.splice(i, 1); continue; } const k = B.t / B.life, fl = 0.6 + 0.4 * Math.random(); B.g.children[0].material.opacity = k * fl; B.g.children[1].material.opacity = 0.22 * k * fl; }
}
// ---------- the ground: many craters in one terrain update ----------
function sumDig(x, z, r, depth) { SUMX.digs.push({ x, z, r, depth }); }
function digMany(list) {
  if (!TER || !TER.mesh || !list.length) return; const W = TER.sx + 1; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, n = 0;
  for (const d of list) {
    if (realmAt(d.x, d.z) != null) continue; n++;
    const iz0 = Math.max(0, Math.floor((d.z - d.r - WORLD.minZ) / TER.cellZ)), iz1 = Math.min(TER.sz, Math.ceil((d.z + d.r - WORLD.minZ) / TER.cellZ));
    const ix0 = Math.max(0, Math.floor((d.x - d.r - WORLD.minX) / TER.cellX)), ix1 = Math.min(TER.sx, Math.ceil((d.x + d.r - WORLD.minX) / TER.cellX));
    for (let iz = iz0; iz <= iz1; iz++) { const wz = WORLD.minZ + iz * TER.cellZ; for (let ix = ix0; ix <= ix1; ix++) { const wx = WORLD.minX + ix * TER.cellX, dd = Math.hypot(wx - d.x, wz - d.z); if (dd > d.r) continue; const k = 1 - dd / d.r; TH[iz * W + ix] -= d.depth * k * k * (3 - 2 * k) - (dd > d.r * 0.75 ? d.depth * 0.25 * Math.sin((dd / d.r - 0.75) * Math.PI * 4) : 0); } }
    x0 = Math.min(x0, d.x - d.r - 2); x1 = Math.max(x1, d.x + d.r + 2); z0 = Math.min(z0, d.z - d.r - 2); z1 = Math.max(z1, d.z + d.r + 2); d.ok = true;
  }
  if (!n) return;
  const P = TER.mesh.geometry.attributes.position; for (let i = 0; i < P.count; i++) { const vx = P.getX(i), vz = P.getZ(i); if (vx >= x0 && vx <= x1 && vz >= z0 && vz <= z1) P.setY(i, terrainH(vx, vz)); }
  P.needsUpdate = true; TER.mesh.geometry.computeVertexNormals();
  for (const [, g] of GRASS.tiles) for (const im of g.children) { if (!im.isInstancedMesh) continue; let ch = false; for (let i = 0; i < im.count; i++) { im.getMatrixAt(i, _dm); const e = _dm.elements; if (e[12] < x0 || e[12] > x1 || e[14] < z0 || e[14] > z1) continue; for (const d of list) if (d.ok && Math.hypot(e[12] - d.x, e[14] - d.z) < d.r * 0.85) { _dm.makeScale(0, 0, 0); im.setMatrixAt(i, _dm); ch = true; break; } } if (ch) im.instanceMatrix.needsUpdate = true; }
  for (const d of list) {
    if (!d.ok) continue; const gy = terrainH(d.x, d.z);
    for (let i = 0; i < 3 + d.r; i++) { const a = rand() * TAU, rd = rr(0, d.r * 0.6), s = rr(0.2, 0.55); const c = chunk(null, 'rock', d.x + Math.cos(a) * rd, gy + 0.3, d.z + Math.sin(a) * rd, s, s * 0.8, s, rand() * 6); if (c) launchChunk(c, Math.cos(a) * rr(2, 7), rr(6, 13), Math.sin(a) * rr(2, 7), rr(-10, 10), rr(-10, 10), rr(-10, 10)); }
    dustBurst(_sxD.set(d.x, gy + 0.5, d.z), 12, [0.38, 0.34, 0.3]);
  }
  if (PHYS.ready) rebuildTilesNear((x0 + x1) / 2, (z0 + z1) / 2, Math.max(x1 - x0, z1 - z0) / 2 + 1);
  if (player.pos.x > x0 && player.pos.x < x1 && player.pos.z > z0 && player.pos.z < z1) player.onGround = false;
  SUMX.stats.craters += n;
}
// a crack in the ground: a small pit every other step, a scorch, slabs of earth thrown up and the spirit's light in it
function fissure(x, z, a, dig, S) {
  const gy = groundAt(x, z, terrainH(x, z) + 1), p = new THREE.Vector3(x, gy + 0.05, z), rgb = S.glow;
  if (dig) sumDig(x, z, 2.1, 0.8);
  arcScorch(p, _sxUP, rr(1.2, 2.1));
  for (let i = 0; i < 2; i++) { const s = rr(0.5, 1.1), c = chunk(null, i ? 'rock' : 'stone', x + rr(-0.7, 0.7), gy + 0.3, z + rr(-0.7, 0.7), s * 1.3, s * 0.45, s, a + rr(-0.4, 0.4)); if (c) launchChunk(c, Math.cos(a) * rr(1, 4) + rr(-1, 1), rr(7, 13), Math.sin(a) * rr(1, 4) + rr(-1, 1), rr(-6, 6), rr(-6, 6), rr(-6, 6)); }
  for (let i = 0; i < 10; i++) PFX.spark.emit(x + rr(-0.6, 0.6), gy + 0.2, z + rr(-0.6, 0.6), rr(-1, 1), rr(4, 11), rr(-1, 1), rgb[0] * 1.6, rgb[1] * 1.6, rgb[2] * 1.6, rr(0.4, 0.9));
  if (S.id === 'skadi') { const c = new THREE.Mesh(new THREE.ConeGeometry(rr(0.5, 0.9), rr(2.5, 4.5), 5), addMat([0.45, 0.8, 1.5], 0.7)); c.position.set(x, gy + 1.2, z); c.rotation.set(rr(-0.35, 0.35), 0, rr(-0.35, 0.35)); scene.add(c); sumxLater(2.4, () => { scene.remove(c); c.geometry.dispose(); c.material.dispose(); }); }
  SUMX.stats.fissures++;
}
// ---------- what every strike does to the world ----------
function summonDestroy(S, pw) {
  const T = SUMMON.tgt.clone(), R = S.R, rgb = S.glow, col255 = rgb.map((c) => Math.min(255, Math.round(c * 255))).concat(255);
  const dig = TER && realmAt(T.x, T.z) == null && Math.abs(T.y - terrainH(T.x, T.z)) < 1.2;
  if (dig) crater(T.x, T.z, Math.min(11, 4.5 + 2.6 * pw), Math.min(4.2, 1.5 + 1.2 * pw)), SUMX.stats.craters++;
  else { arcScorch(T.clone().add(_sxD.set(0, 0.05, 0)), _sxUP, R * 0.5); dustBurst(T, 40, [0.4, 0.36, 0.32]); }
  destructDamage(T, R * 0.8, 140 * pw, 14);
  if (typeof joltPush === 'function') joltPush(T, R * 1.2, 16 * pw, 0.9);
  // fissures run out from the impact like the spokes of a wheel, reaching further when charged
  const rays = S.id === 'wyrm' ? 9 : 7, a0 = rand() * TAU;
  for (let k = 0; k < rays; k++) {
    const a = a0 + k / rays * TAU + rr(-0.2, 0.2), len = R * rr(0.7, 1.05), ca = Math.cos(a), sa = Math.sin(a); let j = 0;
    for (let d = 4.5; d < len; d += 2.6, j++) { const x = T.x + ca * d, z = T.z + sa * d, dg = dig && j % 2 === 1 && j < 6; sumxLater(d / 36, () => fissure(x, z, a, dg, S)); }
  }
  // houses in reach fall as the shock front reaches them, nearest first
  const cand = [];
  for (const c of COLL) {
    if (!c.on || c.collapsed || c.tag === 1 || c.hx >= 40 || c.hz >= 40 || c.y1 - c.y0 < 2.2 || Math.max(c.hx, c.hz) < 1.1) continue;
    const d = Math.hypot(c.cx - T.x, c.cz - T.z) - Math.max(c.hx, c.hz) * 0.5; if (d < R * (0.85 + 0.25 * pw)) cand.push([d, c]);
  }
  cand.sort((a, b) => a[0] - b[0]);
  for (const [d, c] of cand.slice(0, 3 + Math.round(pw * 2))) sumxLater(Math.max(0, d) / 40 + 0.05, () => { if (c.on && !c.collapsed) { collapseBuilding(c, T); SUMX.stats.collapsed++; } });
  // survivors are thrown into the air
  for (const e of ENEMIES) {
    if (!e.active || e.dead || (e.T && e.T.boss)) continue; const dx = e.pos.x - T.x, dz = e.pos.z - T.z, d = Math.hypot(dx, dz); if (d > R * 1.15) continue;
    launchBody(e, dx / (d || 1), dz / (d || 1), 9 + 7 * pw * (1 - d / R * 0.5)); SUMX.stats.flung++;
  }
  // shock rings, a rolling wall of dust and the big bursts
  for (const [w, sp] of [[2.2, 1], [1.2, 0.6]]) { const ring = addFx({ m: sfxMesh(new THREE.RingGeometry(0.6, w, 64), rgb, 1), kind: 'ring', t0: SUMMON.t + (sp < 1 ? 0.12 : 0) }); ring.m.rotation.x = -Math.PI / 2; ring.m.position.copy(T).add(_sxD.set(0, 0.4, 0)); }
  for (let r = 4; r <= R; r += 4) sumxLater(r / 32, () => { for (let i = 0; i < 10; i++) { const a = rand() * TAU, x = T.x + Math.cos(a) * r, z = T.z + Math.sin(a) * r; dustBurst(_sxD.set(x, terrainH(x, z) + 0.6, z), 3, [0.42, 0.38, 0.33]); } });
  if (typeof fxPlay === 'function') { fxPlay('Ring1', T.clone().add(_sxD.set(0, 0.5, 0)), { scale: R / 4.2, must: true, color: col255 }); fxPlay('ToonHit', T.clone().add(_sxD.set(0, 2.5, 0)), { scale: 2.4 * pw, must: true }); fxPlay('Light', T.clone().add(_sxD.set(0, 1, 0)), { scale: 2.5, must: true }); }
  sparks(T.clone().add(_sxD.set(0, 1, 0)), 120, rgb.map((c) => c * 1.8));
  shake(1.2); hitstop(0.16); slowmo(0.5, 0.35); if (typeof impactKick === 'function') impactKick(1); sfx('explode'); sumxLater(0.25, () => sfx('collapse'));
}
const _summonStrikeX = summonStrike;
summonStrike = function (S, extra = {}) {
  const pw = SUMX.power, S2 = Object.assign({}, S, { dmg: Math.round(S.dmg * pw), R: S.R * (1 + (pw - 1) * 0.45) });
  _summonStrikeX(S2, extra);
  if (pw > 1.05) floatText(SUMMON.tgt.clone().add(_sxD.set(0, 5, 0)), `Empowered ×${pw.toFixed(1)}`, 'crit');
  try { summonDestroy(S2, pw); } catch (e) { console.warn('summon destroy', e); }
};
// ---------- Hár, the Storm-Colossus ----------
function cloudTex() { if (SUMX.ctex) return SUMX.ctex; if (typeof noiseCloudTex !== 'function' || !NZ.ready) return [TEX.glow, TEX.glow, TEX.glow]; return (SUMX.ctex = [0, 1, 2].map((i) => noiseCloudTex(i + 11))); }
function coloSetup(S) {
  const T = SUMMON.tgt, O = SUMMON.origin, dir = new THREE.Vector3(T.x - O.x, 0, T.z - O.z);
  if (dir.lengthSq() < 1) dir.set(Math.sin(player.yaw), 0, Math.cos(player.yaw)); dir.normalize();
  const side = new THREE.Vector3(dir.z, 0, -dir.x), H = 34, k = H / S.h;
  const C = T.clone().addScaledVector(dir, S.R + 14).addScaledVector(side, -5), gy = terrainH(C.x, C.z);
  const f = new THREE.Vector3(O.x - C.x, 0, O.z - C.z).normalize(), X = { dir, side, H, k, C, gy, f, yaw: Math.atan2(f.x, f.z), objs: [], skirt: [], ceil: [], flick: 0.5, zap: 0, after: 0, spear: null, thrown: false, tt: 0, hitDone: false };
  const tex = cloudTex();
  const puff = (sz, col) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex[(rand() * 3) | 0], color: col, transparent: true, opacity: 0, depthWrite: false })); s.scale.setScalar(sz); s.material.rotation = rand() * TAU; scene.add(s); X.objs.push(s); return s; };
  for (let i = 0; i < 32; i++) X.skirt.push({ s: puff(rr(22, 38), new THREE.Color(0.34, 0.36, 0.44)), a: rand() * TAU, r: rr(H * 0.08, H * 0.55), y: rr(-4, H * 0.38), w: rr(0.08, 0.22) * (rand() < 0.5 ? -1 : 1), op: rr(0.65, 0.95) });
  // the storm ceiling: flat sheets of cloud seen from below (sprites this big would hang down into the view)
  for (let i = 0; i < 16; i++) {
    const a = rand() * TAU, r = Math.sqrt(rand()) * 110, sz = rr(95, 140), m = new THREE.Mesh(new THREE.PlaneGeometry(sz, sz), new THREE.MeshBasicMaterial({ map: tex[i % 3], color: new THREE.Color(0.16, 0.17, 0.22), transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
    m.rotation.set(Math.PI / 2, 0, rand() * TAU); m.renderOrder = 1; scene.add(m); X.objs.push(m);
    X.ceil.push({ s: m, x: T.x + Math.cos(a) * r, z: T.z + Math.sin(a) * r, y: T.y + rr(58, 74), w: rr(-0.05, 0.05), op: rr(0.8, 0.97) });
  }
  return X;
}
function coloClean() {
  const X = SUMX.colo; if (!X) return;
  for (const o of X.objs) { scene.remove(o); if (o.material) o.material.dispose(); if (o.geometry) o.geometry.dispose(); }
  if (X.spear) { scene.remove(X.spear); X.spear.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); }
  SUMX.colo = null;
}
function makeSpear() {
  const g = new THREE.Group(), core = [2.2, 2.6, 4.2], halo = [0.6, 0.85, 2.2];
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 8), addMat(core, 1)));
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.02, 10), addMat(halo, 0.3)));
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.24, 8), addMat(core, 1)); tip.position.y = 0.6; g.add(tip);
  const fin = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.12, 6), addMat(core, 0.9)); fin.position.y = -0.55; fin.rotation.x = Math.PI; g.add(fin);
  const glow = glowSprite(halo, 0.3); glow.position.y = 0.45; g.add(glow);
  g.children.forEach((m) => { m.frustumCulled = false; }); scene.add(g); return g;
}
function spearEnds(X, a, b) { const sp = X.spear; a.set(0, 0.6, 0); b.set(0, -0.5, 0); sp.localToWorld(a); sp.localToWorld(b); }
function playColossus(dt) {
  const S = SUMMON.on, t = (SUMMON.t += dt), T = SUMMON.tgt, O = SUMMON.origin, M = SUMMON.model;
  const X = SUMX.colo || (SUMX.colo = coloSetup(S)), { dir, side, C, H, f } = X, cam = SUMMON.camPos, look = SUMMON.camLook;
  const Ci = SUMMON.circle; if (Ci) { Ci.m.material.opacity = t < 1 ? t : t < 2.6 ? 1 : Math.max(0, 1 - (t - 2.6)); Ci.m.rotation.z += dt * 1.4; }
  if (t > 0.6 && t < 0.62 + dt) $('summonTitle').classList.add('on');
  if (t > 3.4 && t < 3.4 + dt) $('summonTitle').classList.remove('on');
  // the sky goes dark and a storm ceiling gathers
  SUMX.darkT = t < 10.6 ? Math.min(1, t / 2.2) : Math.max(0, 1 - (t - 10.6) / 1.8);
  const cloudK = clamp((t - 0.3) / 2, 0, 1) * (t > 10.8 ? Math.max(0, 1 - (t - 10.8) / 1.7) : 1), rise = smooth(1.8, 4.9, t);
  for (const c of X.ceil) { c.x += c.w * dt * 10; c.s.position.set(c.x, c.y, c.z); c.s.material.opacity = c.op * cloudK; c.s.rotation.z += c.w * dt * 0.5; }
  for (const c of X.skirt) { c.a += c.w * dt; c.s.position.set(C.x + Math.cos(c.a) * c.r, X.gy + c.y * (0.4 + 0.6 * rise), C.z + Math.sin(c.a) * c.r); c.s.material.opacity = c.op * cloudK * clamp((t - 1.2) / 1.2, 0, 1); c.s.material.rotation += c.w * dt * 2; }
  X.flick -= dt; if (t > 0.8 && t < 10.6 && X.flick <= 0) { X.flick = rr(0.15, 0.55); const c1 = X.ceil[(rand() * X.ceil.length) | 0], c2 = X.ceil[(rand() * X.ceil.length) | 0]; stormBolt(_sxA.set(c1.x, c1.y - 6, c1.z), _sxB.set(c2.x, c2.y - 8, c2.z), 6, 0.18); ENV.flash = Math.max(ENV.flash, 0.18); if (rand() < 0.25) sfx('thunder'); }
  if (t > 1.0 && t < 1.0 + dt) { sfx('thunder'); ENV.flash = 0.7; }
  // he rises out of the cloud bank, breathing, then leans back to throw and lunges forward
  const wind = smooth(5.2, 7.3, t), th = clamp((t - 7.55) / 0.3, 0, 1), rec = smooth(8.8, 10.6, t);
  if (M) {
    M.visible = t > 1.8 && t < 12.6; M.scale.setScalar(X.k * (1 + Math.sin(t * 1.6) * 0.008));
    const lean = (-0.13 * wind * (1 - th) + 0.2 * th) * (1 - rec) + Math.sin(t * 0.9) * 0.015, twist = (0.32 * wind * (1 - th) - 0.28 * th) * (1 - rec);
    M.rotation.set(lean, X.yaw + twist, Math.sin(t * 0.7) * 0.025, 'YXZ');
    M.position.set(C.x, X.gy - H * 0.62 * (1 - rise) - H * 0.12 + Math.sin(t * 1.1) * 0.35, C.z);
    setSummonOpacity(M, t < 2.6 ? Math.max(0.05, (t - 1.8) / 0.8) : t > 11.6 ? Math.max(0, 1 - (t - 11.6)) : 1);
    const L = M.userData.light; if (L) { L.distance = 150; L.decay = 1; L.userData.offNow = (X.lightOff ||= new THREE.Vector3(0, S.h * 0.95, S.h * 0.65)); } // out in open air in front of him, never touching a surface
  }
  if (t > 1.8 && t < 4.9) { shake(0.22); X.zap -= dt; if (X.zap <= 0) { X.zap = 0.12; const a = rand() * TAU, r = rr(4, H * 0.4); dustBurst(_sxA.set(C.x + Math.cos(a) * r, X.gy + 0.5, C.z + Math.sin(a) * r), 8, [0.3, 0.3, 0.34]); } }
  if (t > 1.8 && t < 1.8 + dt) { sfx('thunderNear'); sumBolt(_sxA.set(C.x, T.y + 66, C.z), _sxB.set(C.x, X.gy, C.z), 1.2, 0.5); }
  // the spear gathers in his raised hand
  let hand = null;
  if (M) { M.updateMatrixWorld(true); hand = M.localToWorld(_sxC.set(-0.26 * S.h, 1.04 * S.h, 0.08 * S.h)); }
  else hand = _sxC.copy(C).add(_sxD.set(0, X.gy + H, 0));
  if (t > 4.4 && !X.spear) { X.spear = makeSpear(); sfx('cast'); }
  const toT = _sxD.copy(T).add(_sxA.set(0, 1.2, 0)).sub(hand).normalize();
  if (X.spear && !X.thrown) {
    const grow = smooth(4.4, 5.8, t), L = H * 0.6 * (0.8 + 0.45 * SUMX.charge) * Math.max(0.02, grow);
    const held = _sxB.copy(_sxUP).lerp(toT, wind).normalize();
    X.spear.position.copy(hand).addScaledVector(held, L * 0.08).addScaledVector(toT, -wind * L * 0.22);
    X.spear.quaternion.setFromUnitVectors(_sxUP, held); X.spear.scale.setScalar(L); X.L = L;
    X.zap -= dt; if (X.zap <= 0 && t < 7.5) { X.zap = 0.07; const c = X.ceil[(rand() * X.ceil.length) | 0]; stormBolt(_sxA.set(c.x, c.y - 6, c.z), hand, 3.5, 0.14); if (rand() < 0.22) sumBolt(_sxA.clone(), hand.clone(), 0.25 + SUMX.charge * 0.25, 0.22); ENV.flash = Math.max(ENV.flash, 0.12); }
    sparks(hand, 4, [0.8, 1.1, 2.4]);
  }
  if (X.spear) { const a = _sxA, b = _sxB; spearEnds(X, a, b); stormBolt(a, b, 0.8 + (X.L || 1) * 0.02, 0.06); if (!X.hitDone || t < 10.4) stormBolt(b, a, 1.2, 0.06); }
  // the throw
  if (t >= 7.55 && !X.thrown && X.spear) { X.thrown = true; X.from = X.spear.position.clone(); X.dirT = T.clone().add(_sxA.set(0, 0.6, 0)).sub(X.from).normalize(); X.dist = X.from.distanceTo(T); X.prev = X.from.clone(); X.spear.quaternion.setFromUnitVectors(_sxUP, X.dirT); sfx('whoosh'); sfx('thunderNear'); ENV.flash = 0.5; }
  if (X.thrown && !X.hitDone) {
    X.tt += dt; const k = Math.min(1, X.tt / 0.5), e = k * k;
    X.spear.position.copy(X.from).addScaledVector(X.dirT, X.dist * e - X.L * 0.35 * e);
    sumBolt(X.prev.clone(), X.spear.position.clone(), 0.35, 0.3, [1.2, 1.6, 3.2], 0.04); X.prev.copy(X.spear.position); sparks(X.spear.position, 10, [0.8, 1.1, 2.4]);
    if (k >= 1) {
      X.hitDone = true; SUMMON.hit = true;
      summonStrike(S, { flash: 1 });
      const top = _sxA.set(T.x, T.y + 66, T.z).clone(); sumBolt(top, T.clone(), 1.6 + SUMX.charge, 0.8); sumBolt(top, T.clone(), 0.9, 0.6, [1.6, 1.9, 3.6], 0.12);
      for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + rr(-0.3, 0.3), r = S.R * rr(0.5, 0.9), q = _sxB.set(T.x + Math.cos(a) * r, 0, T.z + Math.sin(a) * r); q.y = terrainH(q.x, q.z) + 0.3; sumBolt(T.clone().add(_sxD.set(0, 1, 0)), q.clone(), 0.3, 0.45, [1.2, 1.6, 3.2], 0.12); }
      ENV.flash = 1.2; sfx('thunderNear'); sfx('boom');
    }
  }
  // aftershocks: bolts keep falling across the field and the spear crackles where it stands
  if (X.hitDone && t < 10.6) {
    X.after -= dt;
    if (X.after <= 0) {
      X.after = rr(0.16, 0.3); const a = rand() * TAU, r = Math.sqrt(rand()) * S.R * (0.9 + 0.3 * SUMX.charge), p = _sxA.set(T.x + Math.cos(a) * r, 0, T.z + Math.sin(a) * r); p.y = groundAt(p.x, p.z, terrainH(p.x, p.z) + 2);
      sumBolt(_sxB.set(p.x + rr(-12, 12), T.y + 64, p.z + rr(-12, 12)).clone(), p.clone(), 0.55, 0.3); sparks(p, 30, [0.8, 1.1, 2.4]); arcScorch(p.clone().add(_sxD.set(0, 0.05, 0)), _sxUP, rr(1.4, 2.4));
      if (rand() < 0.5 && realmAt(p.x, p.z) == null) sumDig(p.x, p.z, 2.2, 0.8);
      foeBlast(p, 3.4, 40, { push: 6, launch: 8 }); if (typeof fxPlay === 'function' && rand() < 0.5) fxPlay('ToonHit', p.clone().add(_sxD.set(0, 1, 0)), { scale: 1.2 });
      ENV.flash = Math.max(ENV.flash, 0.4); shake(0.35); if (rand() < 0.4) sfx('thunder');
    }
  }
  if (X.spear && X.hitDone) { const k = clamp(1 - (t - 10.4) / 1.2, 0, 1); X.spear.visible = k > 0; X.spear.traverse((o) => { if (o.material) o.material.opacity = (o.isSprite ? 1 : o.material.userData.o0 ??= o.material.opacity) * k; }); }
  // cameras: Bjorn, the rise from below, the spear in his hand, the incoming throw, the wide shot of the field
  X.camHard = 0;
  if (t < 1.6) { cam.copy(O).addScaledVector(side, 5 * Math.cos(t)).addScaledVector(dir, -5 * Math.sin(t) - 2).add(_sxD.set(0, 2.2, 0)); look.copy(O).add(_sxD.set(0, 1.4, 0)); }
  else if (t < 4.6) { cam.copy(O).addScaledVector(dir, -6).addScaledVector(side, 2.5).add(_sxD.set(0, 2.2, 0)); look.copy(C).add(_sxD.set(0, X.gy - C.y + H * (0.3 + 0.5 * rise), 0)); }
  else if (t < 7.45) { cam.copy(T).addScaledVector(side, -24).addScaledVector(dir, -8).add(_sxD.set(0, 9, 0)); look.copy(hand).lerp(_sxA.copy(C).setY(X.gy + H * 0.7), 0.35); }
  else if (t < 8.4) { cam.copy(T).addScaledVector(dir, -16).addScaledVector(side, 11).add(_sxD.set(0, 4, 0)); look.copy(X.spear ? X.spear.position : T); SUMX.camHard = 9; }
  else if (t < 10.7) { cam.copy(T).addScaledVector(dir, -(26 + S.R * 0.5)).addScaledVector(side, 20).add(_sxD.set(0, 17, 0)); look.copy(T).add(_sxD.set(0, 2, 0)); }
  else { cam.copy(O).addScaledVector(dir, -7).addScaledVector(side, 2).add(_sxD.set(0, 2.5, 0)); look.copy(C).setY(X.gy + H * 0.6); }
  if (M && M.userData.light) M.userData.light.intensity = M.visible ? 140 * smooth(0.6, 1, rise) : 0;
  for (const fx of SUMMON.fx) if (fx.kind === 'ring') { const k = t - fx.t0; fx.m.scale.setScalar(1 + k * 14); fx.m.material.opacity = Math.max(0, 1 - k * 0.8); }
  if (t >= S.dur) endSummon();
}
// ---------- the other spirits: more motion and their own ways of breaking the ground ----------
function summonSpot(S) {
  const T = SUMMON.tgt, O = SUMMON.origin, dir = _sxA.set(T.x - O.x, 0, T.z - O.z), dist = Math.max(4, dir.length()); dir.normalize();
  const sp = new THREE.Vector3().copy(O).addScaledVector(dir, Math.min(dist * 0.45, 9)).addScaledVector(_sxB.set(dir.z, 0, -dir.x), 3); sp.y = groundAt(sp.x, sp.z, O.y + 4); return sp;
}
function sumxExtras(S, t, dt) {
  const M = SUMMON.model, once = (k) => { const key = '_x' + k; if (SUMMON[key]) return false; SUMMON[key] = true; return true; };
  SUMX.darkT = S.id === 'wyrm' ? (t < S.dur - 1.5 ? Math.min(0.8, t / 2) : 0) : (t < S.dur - 1.5 ? Math.min(0.4, t / 3) : 0);
  if (M && M.visible) {
    M.rotation.order = 'YXZ';
    if (S.id === 'surtr') { M.scale.setScalar(1 + Math.sin(t * 5) * 0.03); const leap = clamp((t - 4.4) / 1.4, 0, 1); M.rotation.x = Math.sin(leap * Math.PI) * 0.55 - (t < 4.4 ? smooth(3.4, 4.4, t) * 0.18 : 0); M.rotation.z = Math.sin(t * 1.3) * 0.06; }
    else if (S.id === 'skadi') { M.scale.setScalar(1 + Math.sin(t * 2.2) * 0.02); M.rotation.z = Math.sin(t * 1.8) * 0.07; M.rotation.x = t > 4.6 && t < 5.4 ? -Math.sin((t - 4.6) / 0.8 * Math.PI) * 0.25 : Math.sin(t * 1.2) * 0.03; }
    else if (S.id === 'wyrm') { M.rotation.z = Math.sin(t * 1.1) * 0.14; if (SUMMON.beam) M.rotation.x -= 0.18 * Math.max(0, 1 - (t - SUMMON.beam.t0)); }
  }
  if (S.id === 'surtr') {
    if (t > 1.6 && once('erupt')) { const sp = summonSpot(S); sumDig(sp.x, sp.z, 5, 1.6); for (let i = 0; i < 6; i++) fissure(sp.x + rr(-4, 4), sp.z + rr(-4, 4), rand() * TAU, false, S); if (typeof fxPlay === 'function') fxPlay('Ring1', sp.clone().add(_sxD.set(0, 0.4, 0)), { scale: 1.6, must: true, color: [255, 120, 40, 255] }); shake(0.6); sfx('explode'); }
    if (t > 1.6 && t < 4.4) { shake(0.2); if (!SUMMON._xsp) SUMMON._xsp = summonSpot(S); const sp = SUMMON._xsp; for (let i = 0; i < 4; i++) PFX.spark.emit(sp.x + rr(-3, 3), sp.y + 0.3, sp.z + rr(-3, 3), rr(-2, 2), rr(8, 18), rr(-2, 2), 2, 0.7, 0.12, rr(0.6, 1.2)); }
  } else if (S.id === 'skadi') {
    if (t > 3 && once('shat')) { const sp = summonSpot(S); if (typeof fxPlay === 'function') fxPlay('Ring1', sp.clone().add(_sxD.set(0, 0.4, 0)), { scale: 1.4, must: true, color: [150, 220, 255, 255] }); for (let i = 0; i < 14; i++) { const s = rr(0.3, 0.7), c = chunk(null, 'stone', sp.x + rr(-1, 1), sp.y + rr(1, 5), sp.z + rr(-1, 1), s, s, s, rand() * 6); if (c) launchChunk(c, rr(-9, 9), rr(4, 12), rr(-9, 9), rr(-8, 8), rr(-8, 8), rr(-8, 8)); } }
  } else if (S.id === 'wyrm' && SUMMON.beam) {
    // the beam rakes across the field before it settles on the target, cutting a trench
    const B = SUMMON.beam, k = t - B.t0, T = SUMMON.tgt; if (!B.len0) { B.len0 = B.m.position.distanceTo(T); B.mouth = B.m.position.clone(); B.side = new THREE.Vector3(T.z - SUMMON.origin.z, 0, -(T.x - SUMMON.origin.x)).normalize(); }
    if (k < 0.9) {
      const P = _sxC.copy(T).addScaledVector(B.side, (k / 0.9 - 0.5) * S.R * 1.4); P.y = terrainH(P.x, P.z);
      const v = _sxA.copy(P).sub(B.mouth); B.m.scale.set(1, v.length() / B.len0, 1); B.m.quaternion.setFromUnitVectors(_sxB.set(0, -1, 0), v.normalize());
      B.dig = (B.dig || 0) - dt; if (B.dig <= 0) { B.dig = 0.07; sumDig(P.x, P.z, 2.4, 1.1); arcScorch(P.clone().add(_sxD.set(0, 0.05, 0)), _sxUP, 2.4); sparks(P, 24, [1.5, 1.2, 2.2]); foeBlast(P, 3, 50, { push: 6, launch: 7 }); SUMX.stats.fissures++; }
    } else if (!B.settled) { B.settled = true; const v = _sxA.copy(T).sub(B.mouth); B.m.scale.set(1, 1, 1); B.m.quaternion.setFromUnitVectors(_sxB.set(0, -1, 0), v.normalize()); }
  }
}
// a spirit's light lives in the scene, not inside the model: hiding a model with a light in it changes the light count,
// and that makes three.js recompile every material in view (a hitch, or blank frames while the shaders rebuild)
// so all four spirits share one light that is in the scene from the start and only changes its intensity
const SUMX_LIGHT = new THREE.PointLight(0xffffff, 0, 28, 1.4); scene.add(SUMX_LIGHT);
function detachLight(root) { const L = root && root.userData.light; if (!L || L === SUMX_LIGHT) return; root.remove(L); root.userData.lightSrc = { off: L.position.clone(), color: L.color.clone(), distance: L.distance }; root.userData.light = SUMX_LIGHT; }
const _summonModelX = summonModel;
summonModel = async function (S) { const root = await _summonModelX(S); detachLight(root); warmModel(root); sumxWarm(); return root; };
// compile the spirits' shaders and upload their meshes while they preload, so a spirit's first appearance does not
// stall the frame (the colossus is a big mesh and its first draw used to hang the renderer)
function warmModel(root) { if (!root || root.userData.warm) return; root.userData.warm = true; const v = root.visible; try { root.visible = true; renderer.compile(root, camera, scene); } catch (e) { console.warn('summon warm', e); } root.visible = v; }
function sumxWarm() {
  if (SUMX.warmed || !NZ.ready) return; SUMX.warmed = true; const tex = cloudTex(), g = new THREE.Group();
  g.add(new THREE.Sprite(new THREE.SpriteMaterial({ map: tex[0], transparent: true, depthWrite: false })));
  g.add(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex[0], transparent: true, depthWrite: false, side: THREE.DoubleSide })));
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1), addMat([1, 1, 1], 1)));
  scene.add(g); try { renderer.compile(g, camera, scene); } catch (e) { console.warn('summon warm fx', e); }
  scene.remove(g); g.children.forEach((m) => { m.geometry && m.geometry.dispose(); m.material.dispose(); });
}
function followLight(M) {
  const src = M && M.userData.lightSrc, L = SUMX_LIGHT; if (!src) return;
  M.updateMatrixWorld(true); L.position.copy(L.userData.offNow || src.off); M.localToWorld(L.position); L.color.copy(src.color);
  if (!L.userData.offNow) { L.distance = src.distance; L.decay = 1.4; } if (!M.visible) L.intensity = 0;
}
const _playSummonX = playSummon;
playSummon = function (dt) {
  const S = SUMMON.on; if (!S) return; if (SUMX.freeze) dt = 0;
  if (S.id === 'elder') playColossus(dt);
  else { _playSummonX(dt); if (SUMMON.on === S) sumxExtras(S, SUMMON.t, dt); }
  if (SUMMON.on === S) followLight(SUMMON.model);
};
const _endSummonX = endSummon;
endSummon = function () {
  const S = SUMMON.on, M = SUMMON.model;
  if (M) { M.scale.setScalar(1); M.rotation.set(0, 0, 0, 'XYZ'); } SUMX_LIGHT.intensity = 0; SUMX_LIGHT.userData.offNow = null;
  coloClean(); SUMX.hold = false; SUMX.darkT = 0; SUMX.camHard = 0; if (SUMX.hud) SUMX.hud.ch.hidden = true;
  for (const k of Object.keys(SUMMON)) if (k.startsWith('_x')) delete SUMMON[k];
  _endSummonX();
};
// foes thrown by a strike keep flying while the spirit is on the field (the rest hold still), and a foe that has never
// been updated gets one update first so its markers are set up before it can be hurt
const _enemyUpdSumX = Enemy.prototype.update;
Enemy.prototype.update = function (dt, ...a) {
  if (SUMMON.on && !this.dead && (this.fly || !this._sx1)) { this._sx1 = true; return _enemyUpdSum.call(this, dt, ...a); }
  this._sx1 = true; return _enemyUpdSumX.call(this, dt, ...a);
};
// ---------- per frame ----------
const _updHudSumX = updateCombatHud;
updateCombatHud = function (dt) {
  if (SUMX.aim) updateAim(dt);
  _updHudSumX(dt);
  SUMX.clock += dt;
  if (SUMX.q.length) { const due = SUMX.q.filter((j) => j.at <= SUMX.clock); if (due.length) { SUMX.q = SUMX.q.filter((j) => j.at > SUMX.clock); for (const j of due) try { j.fn(); } catch (e) { console.warn('summon job', e); } } }
  SUMX.digT -= dt; if (SUMX.digs.length && SUMX.digT <= 0) { SUMX.digT = 0.1; try { digMany(SUMX.digs.splice(0)); } catch (e) { console.warn('summon dig', e); } }
  if (SUMMON.on || (SUMX.hud && !SUMX.hud.ch.hidden)) updateCharge(dt);
  if (!SUMMON.on) SUMX.darkT = 0;
  SUMX.dark += (SUMX.darkT - SUMX.dark) * Math.min(1, dt * 2.5);
  if (SUMX.bolts.length && !SUMX.freeze) updateBolts(dt);
};
// a hard cut for fast shots (the thrown spear), on top of the summon camera's easing
const _updCamSumX = updateCamera;
updateCamera = function (dt) {
  _updCamSumX(dt);
  if (!SUMMON.on || !SUMMON.camCur) return;
  if (SUMX.camHard) { const k = Math.min(1, dt * SUMX.camHard); SUMMON.camCur.lerp(SUMMON.camPos, k); SUMMON.lookCur.lerp(SUMMON.camLook, k); }
  // never let a cinematic shot sink into a hillside or a roof
  const C = SUMMON.camCur, g = groundAt(C.x, C.z, C.y + 1.5) + 1.4; if (C.y < g) C.y = g;
  camera.position.copy(C); camera.lookAt(SUMMON.lookCur);
};
// the storm darkens the world: less sun and sky light, a darker fog and a heavy overcast dome
const _updateEnvSX = updateEnv;
updateEnv = function (dt, time) {
  _updateEnvSX(dt, time);
  const k = SUMX.dark; if (k < 0.01) return;
  sun.intensity *= 1 - 0.75 * k; hemi.intensity *= 1 - 0.45 * k; renderer.toneMappingExposure *= 1 - 0.3 * k;
  scene.fog.color.multiplyScalar(1 - 0.6 * k); renderer.setClearColor(scene.fog.color); scene.fog.density += 0.002 * k;
  overcast.material.opacity = Math.max(overcast.material.opacity, 0.9 * k); overcast.material.color.lerp(_sxD.set(0.08, 0.09, 0.12), k);
};
setTimeout(() => { if (window.__game) window.__game._sumx = () => ({ SUMX, beginAim, confirmAim, cancelAim, summonNow, comp: () => (typeof composer !== "undefined" ? composer : null), summonDestroy, digMany }); }, 0);
