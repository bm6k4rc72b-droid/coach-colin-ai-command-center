// ===== Summons: press 4 (or the ✦ button) to open the summoning wheel and call one of four great spirits, each with
// its own cinematic: the camera leaves Bjorn, the spirit arrives in its own way, strikes everything near the target and
// is gone. Foes hold still while it plays. Original designs:
//  * Hár, the Thunder-Elder: comes down a pillar of light out of the storm, raises his staff, judgment falls as lightning;
//  * Surtr, the Ember-Lord: rises from a lake of fire in the earth, leaps and comes down as a sun of flame;
//  * Skaði, the Frost-Queen: grows from a cocoon of ice that shatters, and spears of rime burst from the ground;
//  * Níðhöggr, the Abyss Wyrm: drops out of a black vortex, gathers the dark in its jaws and burns the field white. =====
const SUMSURTR_GLB = /*__SUMSURTR_GLB__*/ '';
const SUMSKADI_GLB = /*__SUMSKADI_GLB__*/ '';
const SUMELDER_GLB = /*__SUMELDER_GLB__*/ '';
const SUMMONS = [
  { id: 'elder', name: 'Hár, the Thunder-Elder', attack: 'Judgment Bolt', src: SUMELDER_GLB, h: 5.2, glow: [0.4, 0.6, 1.0], dmg: 150, R: 16, dur: 8.2, col: '#6aa8ff', glyph: 'ᚦ' },
  { id: 'surtr', name: 'Surtr, the Ember-Lord', attack: 'Muspel Flame', src: SUMSURTR_GLB, h: 8.5, glow: [1.0, 0.35, 0.05], dmg: 170, R: 15, dur: 8.4, col: '#ff7a2a', glyph: 'ᛊ' },
  { id: 'skadi', name: 'Skaði, the Frost-Queen', attack: 'Rime Diamond', src: SUMSKADI_GLB, h: 5.8, glow: [0.45, 0.8, 1.0], dmg: 140, R: 16, dur: 8.4, col: '#9ad8ff', glyph: 'ᛁ' },
  { id: 'wyrm', name: 'Níðhöggr, the Abyss Wyrm', attack: 'Abyss Flare', src: null, h: 0, glow: [0.7, 0.35, 1.0], dmg: 260, R: 22, dur: 10.5, col: '#b07aff', glyph: 'ᛞ' },
];
const SUMMON = { on: null, t: 0, cd: 0, menu: false, models: {}, fx: [], tgt: new THREE.Vector3(), origin: new THREE.Vector3(), camPos: new THREE.Vector3(), camLook: new THREE.Vector3(), hit: false, el: null };
const SUMMON_CD = 40;
async function summonModel(S) {
  if (SUMMON.models[S.id]) return SUMMON.models[S.id];
  let root;
  if (S.id === 'wyrm') {
    if (!DRAGON2.root) return null;
    root = DRAGON2.root.clone(true); root.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); if (o.material.color) o.material.color.multiplyScalar(0.55).lerp(new THREE.Color(0x2a1040), 0.45); if (o.material.emissive) o.material.emissive.setRGB(0.05, 0.012, 0.09); } });
    root.scale.setScalar(2.4); root.visible = true;
  } else {
    if (!S.src) return null;
    const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([import('three/addons/loaders/GLTFLoader.js'), import('three/addons/libs/meshopt_decoder.module.js')]);
    const bin = await glbBytes(S.src), loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
    const gltf = await new Promise((res, rej) => loader.parse(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength), '', res, rej));
    root = new THREE.Group(); const m = gltf.scene; m.scale.setScalar(S.h); root.add(m);
    m.traverse((o) => { if (!o.isMesh) return; o.castShadow = true; const mt = o.material; mt.transparent = true; mt.emissive = new THREE.Color(...S.glow); mt.emissiveMap = mt.map; mt.emissiveIntensity = S.id === 'surtr' ? 0.9 : 0.35; });
  }
  const L = new THREE.PointLight(new THREE.Color(...S.glow), 0, S.id === 'wyrm' ? 70 : 28, 1.4); L.position.set(0, S.id === 'wyrm' ? 0 : S.h * 0.6, S.id === 'wyrm' ? 0 : 3); root.add(L); root.userData.light = L;
  root.visible = false; scene.add(root);
  return SUMMON.models[S.id] = root;
}
function setSummonOpacity(root, a) { root.traverse((o) => { if (o.isMesh && o.material) { o.material.transparent = a < 1; o.material.opacity = a; } }); }
// ---------- effects ----------
function sfxMesh(geo, rgb, o = 0.9) { const m = new THREE.Mesh(geo, addMat(rgb, o)); m.frustumCulled = false; scene.add(m); return m; }
function runeCircle(p, rgb, R) {
  const tex = rcCanvas(512, 512, (g) => { g.translate(256, 256); g.strokeStyle = '#fff'; g.lineWidth = 6; for (const r of [240, 200, 120]) { g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); } g.font = 'bold 34px serif'; g.fillStyle = '#fff'; g.textAlign = 'center'; const rs = 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ'; for (let i = 0; i < 24; i++) { g.save(); g.rotate(i / 24 * TAU); g.fillText(rs[i], 0, -212); g.restore(); } g.lineWidth = 4; g.beginPath(); for (let i = 0; i <= 8; i++) { const a = i * TAU * 3 / 8; i ? g.lineTo(Math.sin(a) * 200, -Math.cos(a) * 200) : g.moveTo(Math.sin(a) * 200, -Math.cos(a) * 200); } g.stroke(); });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(R * 2, R * 2), new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(...rgb).multiplyScalar(2.2), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  m.rotation.x = -Math.PI / 2; m.position.copy(p).add(_v.set(0, 0.12, 0)); scene.add(m); return m;
}
function addFx(o) { SUMMON.fx.push(o); return o; }
function clearFx() { for (const f of SUMMON.fx) { scene.remove(f.m); f.m.geometry && f.m.geometry.dispose(); } SUMMON.fx.length = 0; }
// targets: the foes around the lock or the nearest knot of them, else the ground ahead
function summonTarget() {
  const lock = COMBAT.lock && !COMBAT.lock.dead ? COMBAT.lock : null;
  if (lock) return lock.pos.clone();
  const near = ENEMIES.filter((e) => e.active && !e.dead && e.pos.distanceTo(player.pos) < 30);
  if (near.length) { const c = new THREE.Vector3(); near.forEach((e) => c.add(e.pos)); return c.multiplyScalar(1 / near.length); }
  return player.pos.clone().add(_v.set(Math.sin(player.yaw) * 10, 0, Math.cos(player.yaw) * 10));
}
function summonStrike(S, extra = {}) {
  const T = SUMMON.tgt; let n = 0;
  for (const e of ENEMIES) {
    if (e.dead || !e.active) continue; const dx = e.pos.x - T.x, dz = e.pos.z - T.z, d = Math.hypot(dx, dz); if (d > S.R) continue;
    e.hurt(Math.round(S.dmg * (1 - d / S.R * 0.4) * (1 + 0.04 * (COMBAT.level - 1))), dx / (d || 1), dz / (d || 1), 4, true, true); n++;
    if (S.id === 'skadi') e.chill = Math.max(e.chill || 0, 6);
    if (S.id === 'surtr' && !e.dead) { e.bleed = Math.max(e.bleed || 0, 4); e.bleedDps = Math.max(e.bleedDps || 0, 10); }
  }
  shake(0.8); hitstop(0.12); ENV.flash = Math.max(ENV.flash, extra.flash ?? 0.6); sfx('thunder');
  floatText(T.clone().add(_v.set(0, 3, 0)), S.attack + (n ? ' ×' + n : ''), 'xp');
}
// ---------- the wheel ----------
function summonMenuEl() {
  if (SUMMON.el) return SUMMON.el;
  const d = document.createElement('div'); d.id = 'summonMenu'; d.hidden = true;
  d.innerHTML = '<div class="sm-title">Call a spirit</div><div class="sm-row">' + SUMMONS.map((S, i) => `<button class="sm-card" data-i="${i}" style="--c:${S.col}"><b>${S.glyph}</b><span>${S.name}</span><i>${i + 1} · ${S.attack}</i></button>`).join('') + '</div><div class="sm-cd"></div>';
  const st = document.createElement('style'); st.textContent = '#summonMenu{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:60;background:rgba(8,10,16,.88);border:1px solid rgba(255,255,255,.18);border-radius:16px;padding:16px;color:#eee;font-family:inherit;text-align:center;max-width:min(92vw,760px)}#summonMenu .sm-title{font-size:20px;letter-spacing:.12em;text-transform:uppercase;margin-bottom:10px}#summonMenu .sm-row{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}#summonMenu .sm-card{background:linear-gradient(160deg,rgba(255,255,255,.06),rgba(0,0,0,.3));border:1px solid var(--c);border-radius:12px;color:#fff;padding:12px 8px;cursor:pointer;display:flex;flex-direction:column;gap:4px;align-items:center;font:inherit}#summonMenu .sm-card b{font-size:34px;color:var(--c);text-shadow:0 0 14px var(--c)}#summonMenu .sm-card span{font-size:14px}#summonMenu .sm-card i{font-size:12px;opacity:.7}#summonMenu .sm-cd{margin-top:8px;font-size:13px;opacity:.8}#summonTitle{position:fixed;left:0;right:0;bottom:16%;z-index:55;text-align:center;color:#fff;pointer-events:none;opacity:0;transition:opacity .5s;font-size:clamp(22px,4vw,44px);letter-spacing:.14em;text-transform:uppercase;text-shadow:0 0 18px var(--c),0 2px 4px #000}#summonTitle small{display:block;font-size:.42em;letter-spacing:.3em;opacity:.8}#summonTitle.on{opacity:1}';
  document.head.appendChild(st); document.body.appendChild(d);
  d.addEventListener('click', (ev) => { const c = ev.target.closest('.sm-card'); if (c) { toggleSummonMenu(false); startSummon(+c.dataset.i); } else if (ev.target === d) toggleSummonMenu(false); });
  const tt = document.createElement('div'); tt.id = 'summonTitle'; document.body.appendChild(tt);
  return SUMMON.el = d;
}
function toggleSummonMenu(on) {
  const d = summonMenuEl(); SUMMON.menu = on ?? !SUMMON.menu; d.hidden = !SUMMON.menu;
  if (SUMMON.menu) { d.querySelector('.sm-cd').textContent = SUMMON.cd > 0 ? `The spirits rest: ${Math.ceil(SUMMON.cd)} s` : 'Press 1–4 or tap a spirit. Esc to close.'; if (document.pointerLockElement) document.exitPointerLock(); }
}
function startSummon(i) {
  const S = SUMMONS[i];
  if (!S || SUMMON.on || !UI_STATE.started || COMBAT.dead || UI_STATE.dialog || MOUNT.on) return;
  if (SUMMON.cd > 0) { floatText(player.pos.clone().add(_v.set(0, 2.3, 0)), `Spirits rest ${Math.ceil(SUMMON.cd)}s`, 'blk'); sfx('choice'); return; }
  SUMMON.on = S; SUMMON.t = 0; SUMMON.hit = false; SUMMON.cd = SUMMON_CD; SUMMON.tgt.copy(summonTarget()); SUMMON.tgt.y = groundAt(SUMMON.tgt.x, SUMMON.tgt.z, player.pos.y + 4);
  SUMMON.origin.copy(player.pos); COMBAT.iframes = Math.max(COMBAT.iframes, S.dur + 1);
  player.yaw = COMBAT.faceYaw = Math.atan2(SUMMON.tgt.x - player.pos.x, SUMMON.tgt.z - player.pos.z); if (player.ch.play) player.ch.play('cast', 1.3);
  document.body.classList.add('letterbox'); sfx('cast'); RUNEGLOW.t = 2;
  const tt = $('summonTitle') || (summonMenuEl(), $('summonTitle')); tt.style.setProperty('--c', S.col); tt.innerHTML = `${S.name}<small>${S.attack}</small>`;
  SUMMON.circle = addFx({ m: runeCircle(player.pos, S.glow, 5), kind: 'circle' });
  summonModel(S).then((m) => { if (SUMMON.on === S && m) { SUMMON.model = m; m.visible = false; } }).catch((e) => console.warn('summon model', e));
}
function endSummon() {
  const S = SUMMON.on; if (!S) return;
  if (SUMMON.model) SUMMON.model.visible = false; SUMMON.model = null; clearFx();
  document.body.classList.remove('letterbox'); $('summonTitle').classList.remove('on'); SUMMON.on = null; COMBAT.iframes = Math.min(COMBAT.iframes, 0.5);
}
// ---------- each spirit's cinematic ----------
const _sumA = new THREE.Vector3(), _sumB = new THREE.Vector3(), _sumSp = new THREE.Vector3(), _sumL = new THREE.Vector3();
function playSummon(dt) {
  const S = SUMMON.on, t = (SUMMON.t += dt), T = SUMMON.tgt, O = SUMMON.origin, M = SUMMON.model, rgb = S.glow;
  const dir = _sumA.set(T.x - O.x, 0, T.z - O.z); const dist = Math.max(4, dir.length()); dir.normalize();
  const side = _sumB.set(dir.z, 0, -dir.x);
  // the summoning circle under Bjorn glows up, turns, then fades
  const C = SUMMON.circle; if (C) { C.m.material.opacity = t < 1 ? t : t < 2.6 ? 1 : Math.max(0, 1 - (t - 2.6)); C.m.rotation.z += dt * 1.4; }
  if (t > 0.6 && t < 0.62 + dt) $('summonTitle').classList.add('on');
  if (t > 3.2 && t < 3.2 + dt) $('summonTitle').classList.remove('on');
  // where the spirit stands: between Bjorn and the target, a little to the side
  const sp = _sumSp.copy(O).addScaledVector(dir, Math.min(dist * 0.45, 9)).addScaledVector(side, 3);
  sp.y = groundAt(sp.x, sp.z, O.y + 4);
  let cam = SUMMON.camPos, look = SUMMON.camLook;
  if (S.id === 'elder') {
    if (t > 1.0 && !SUMMON.pillar) { SUMMON.pillar = addFx({ m: sfxMesh(new THREE.CylinderGeometry(2.2, 3.2, 120, 24, 1, true), rgb, 0.0) }); SUMMON.pillar.m.position.copy(sp).add(_v.set(0, 60, 0)); ENV.flash = 0.6; sfx('thunder'); }
    if (SUMMON.pillar) SUMMON.pillar.m.material.opacity = t < 2.6 ? Math.min(0.55, (t - 1) * 0.8) : Math.max(0, 0.55 - (t - 2.6));
    if (M) { M.visible = t > 1.4 && t < 7.6; M.position.set(sp.x, sp.y + Math.max(0, 14 - (t - 1.4) * 9) + Math.sin(t * 2) * 0.15 + 0.4, sp.z); M.rotation.y = Math.atan2(T.x - sp.x, T.z - sp.z); setSummonOpacity(M, t > 7 ? Math.max(0, 1 - (t - 7) * 1.6) : 1); }
    if (t > 3.8 && t < 6.0) { SUMMON.zap = (SUMMON.zap || 0) - dt; if (SUMMON.zap <= 0) { SUMMON.zap = 0.12; const e = ENEMIES.filter((e) => e.active && !e.dead && e.pos.distanceTo(T) < S.R); const q = e.length ? e[(Math.random() * e.length) | 0].pos : T.clone().add(_v.set(rr(-8, 8), 0, rr(-8, 8))); const a = q.clone().add(_v.set(rr(-3, 3), 40, rr(-3, 3))); stormBolt(a, q.clone().add(_v.set(0, 1, 0)), 0.5, 0.18); stormBolt(a, q.clone(), 0.35, 0.12); sparks(q, 20, [0.7, 0.85, 1.6]); ENV.flash = Math.max(ENV.flash, 0.35); } }
    if (t > 6.0 && !SUMMON.hit) { SUMMON.hit = true; const staff = M ? M.position.clone().add(_v.set(0, S.h * 0.95, 0)) : sp.clone().add(_v.set(0, 5, 0)); for (let i = 0; i < 4; i++) stormBolt(staff, T.clone().add(_v.set(rr(-1, 1), 0.5, rr(-1, 1))), 0.7, 0.4); const ring = addFx({ m: sfxMesh(new THREE.RingGeometry(0.5, 2, 48), rgb, 1), kind: 'ring', t0: t }); ring.m.rotation.x = -Math.PI / 2; ring.m.position.copy(T).add(_v.set(0, 0.2, 0)); summonStrike(S, { flash: 1 }); }
    // camera: orbit Bjorn, then look up the pillar, then a wide low shot of the judgment
    if (t < 1.4) { cam.copy(O).addScaledVector(side, 5 * Math.cos(t)).addScaledVector(dir, -5 * Math.sin(t) - 2).add(_v.set(0, 2.2, 0)); look.copy(O).add(_v.set(0, 1.4, 0)); }
    else if (t < 3.6) { cam.copy(sp).addScaledVector(dir, 11).addScaledVector(side, -4).add(_v.set(0, 1.4, 0)); look.copy(sp).add(_v.set(0, Math.max(2.8, 14 - (t - 1.4) * 5), 0)); }
    else { cam.copy(sp).addScaledVector(dir, -9).addScaledVector(side, 10).add(_v.set(0, 4.5, 0)); look.lerpVectors(sp.clone().add(_v.set(0, 3, 0)), T, Math.min(1, (t - 3.6) / 1.5)); }
  } else if (S.id === 'surtr') {
    if (t > 0.9 && !SUMMON.pool) { SUMMON.pool = addFx({ m: runeCircle(sp, [1, 0.35, 0.05], 7), kind: 'pool' }); SUMMON.pool.m.material.opacity = 0; sfx('thunder'); }
    if (SUMMON.pool) { SUMMON.pool.m.material.opacity = t < 2 ? (t - 0.9) : t > 6 ? Math.max(0, 1 - (t - 6)) : 1; SUMMON.pool.m.rotation.z -= dt * 2; if (t < 4 && Math.random() < 0.6) sparks(sp.clone().add(_v.set(rr(-5, 5), 0.3, rr(-5, 5))), 6, [1.8, 0.6, 0.1]); }
    const leap = clamp((t - 4.4) / 1.4, 0, 1), rise = clamp((t - 1.6) / 1.8, 0, 1);
    if (M) { M.visible = t > 1.6 && t < 7.8; const lp = _sumL.copy(sp).lerp(T, leap), hy = Math.sin(leap * Math.PI) * 16; M.position.set(lp.x, lp.y - (1 - rise) * S.h + hy, lp.z); M.rotation.y = Math.atan2(T.x - sp.x, T.z - sp.z); setSummonOpacity(M, t > 7.2 ? Math.max(0, 1 - (t - 7.2) * 1.6) : 1); }
    if (t > 5.8 && !SUMMON.hit) { SUMMON.hit = true; SUMMON.sun = addFx({ m: sfxMesh(new THREE.SphereGeometry(1, 32, 16), [1.8, 0.6, 0.12], 0.85), kind: 'sun', t0: t }); SUMMON.sun.m.position.copy(T).add(_v.set(0, 1, 0)); sparks(T, 80, [2, 0.7, 0.1]); summonStrike(S, { flash: 0.9 }); }
    if (SUMMON.sun) { const k = t - SUMMON.sun.t0; SUMMON.sun.m.scale.setScalar(2 + k * 18); SUMMON.sun.m.material.opacity = Math.max(0, 0.85 - k * 0.55); }
    if (t < 1.6) { cam.copy(O).addScaledVector(dir, -4).addScaledVector(side, 3).add(_v.set(0, 2, 0)); look.copy(sp).add(_v.set(0, 1, 0)); }
    else if (t < 4.4) { cam.copy(sp).addScaledVector(dir, -4).addScaledVector(side, -15).add(_v.set(0, 1.6, 0)); look.copy(sp).add(_v.set(0, S.h * 0.5 * rise, 0)); }
    else { cam.copy(T).addScaledVector(dir, -16).addScaledVector(side, 10).add(_v.set(0, 7, 0)); look.copy(T).add(_v.set(0, 3, 0)); }
  } else if (S.id === 'skadi') {
    if (t > 0.8 && !SUMMON.cocoon) { const g = new THREE.Group(); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, c = new THREE.Mesh(new THREE.ConeGeometry(0.7, rr(5, 8), 5), addMat([0.6, 1.0, 1.6], 0.7)); c.position.set(Math.cos(a) * 1.6, 2.5, Math.sin(a) * 1.6); c.rotation.set(Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25); g.add(c); } g.position.copy(sp); g.scale.setScalar(0.01); scene.add(g); SUMMON.cocoon = addFx({ m: g }); }
    if (SUMMON.cocoon) { const g = SUMMON.cocoon.m; if (t < 3) g.scale.setScalar(Math.min(1, (t - 0.8) / 1.2)); else if (!SUMMON.shatter) { SUMMON.shatter = true; g.visible = false; sparks(sp.clone().add(_v.set(0, 3, 0)), 90, [0.8, 1.3, 2]); sfx('hit'); shake(0.4); } }
    if (M) { M.visible = t > 3 && t < 8; M.position.set(sp.x, sp.y + 0.6 + Math.sin(t * 1.5) * 0.2, sp.z); M.rotation.y = Math.atan2(T.x - sp.x, T.z - sp.z) + (t > 4 && t < 5 ? (t - 4) * TAU : 0); setSummonOpacity(M, t > 7.4 ? Math.max(0, 1 - (t - 7.4) * 1.6) : 0.92); }
    if (t > 5.2 && !SUMMON.spikes) { const g = new THREE.Group(); for (let i = 0; i < 40; i++) { const a = rand() * TAU, r = Math.sqrt(rand()) * S.R, c = new THREE.Mesh(new THREE.ConeGeometry(rr(0.4, 0.9), rr(3, 7), 5), addMat([0.35, 0.65, 1.2], 0.6)); c.position.set(T.x + Math.cos(a) * r, T.y, T.z + Math.sin(a) * r); c.rotation.set(rr(-0.3, 0.3), 0, rr(-0.3, 0.3)); c.scale.y = 0.01; g.add(c); } for (const e of ENEMIES) if (e.active && !e.dead && e.pos.distanceTo(T) < S.R) { const c = new THREE.Mesh(new THREE.ConeGeometry(1.0, 7, 5), addMat([0.7, 1.1, 1.8], 0.85)); c.position.set(e.pos.x, e.pos.y, e.pos.z); c.scale.y = 0.01; g.add(c); } scene.add(g); SUMMON.spikes = addFx({ m: g, t0: t }); }
    if (SUMMON.spikes) { const k = t - SUMMON.spikes.t0; for (const c of SUMMON.spikes.m.children) { c.scale.y = Math.min(1, k * 6); c.position.y = (c.userData.y0 ??= c.position.y) + (c.geometry.parameters.height / 2) * c.scale.y; c.material.opacity = k > 1.6 ? Math.max(0, 0.85 - (k - 1.6)) : 0.85; } if (k > 0.15 && !SUMMON.hit) { SUMMON.hit = true; summonStrike(S, { flash: 0.5 }); sparks(T, 60, [0.8, 1.2, 2]); } }
    if (t < 3) { cam.copy(sp).addScaledVector(dir, 10 - t).addScaledVector(side, -3).add(_v.set(0, 2.8, 0)); look.copy(sp).add(_v.set(0, 2.8, 0)); }
    else if (t < 5.2) { const a = (t - 3) * 0.8; cam.copy(sp).addScaledVector(dir, Math.cos(a) * 10).addScaledVector(side, Math.sin(a) * 10).add(_v.set(0, 3.2, 0)); look.copy(sp).add(_v.set(0, 3, 0)); }
    else { cam.copy(T).addScaledVector(dir, -14).addScaledVector(side, -8).add(_v.set(0, 9, 0)); look.copy(T).add(_v.set(0, 1.5, 0)); }
  } else { // the wyrm
    const top = T.clone().add(_v.set(0, 34, 0));
    if (t > 0.6 && !SUMMON.vortex) { SUMMON.vortex = addFx({ m: sfxMesh(new THREE.CircleGeometry(16, 48), [0.25, 0.05, 0.45], 0) }); SUMMON.vortex.m.position.copy(top).add(_v.set(0, 18, 0)); SUMMON.vortex.m.rotation.x = Math.PI / 2; ENV.blackout = 1.5; sfx('thunder'); }
    if (SUMMON.vortex) { SUMMON.vortex.m.material.opacity = t < 2 ? (t - 0.6) * 0.6 : t > 8 ? Math.max(0, 0.8 - (t - 8)) : 0.8; SUMMON.vortex.m.rotation.z += dt * 2; }
    if (M) { const d = clamp((t - 1.6) / 2.2, 0, 1); M.visible = t > 1.6 && t < 9.6; M.position.set(top.x, top.y + 18 * (1 - d) * (1 - d) + Math.sin(t * 1.3) * 0.8, top.z); M.rotation.set(-0.35 * d, Math.atan2(O.x - T.x, O.z - T.z) + Math.PI, 0); setSummonOpacity(M, t > 9 ? Math.max(0, 1 - (t - 9) * 1.6) : 1); }
    const mouth = top.clone().add(_v.set(0, -2, 0)).addScaledVector(dir, -4);
    if (t > 4.2 && !SUMMON.orb) { SUMMON.orb = addFx({ m: sfxMesh(new THREE.SphereGeometry(1, 24, 12), [1.2, 0.6, 2.2], 0.9), t0: t }); SUMMON.orb.m.position.copy(mouth); }
    if (SUMMON.orb) { const k = t - SUMMON.orb.t0; SUMMON.orb.m.scale.setScalar(Math.min(4, 0.3 + k * 2)); if (k < 2) for (let i = 0; i < 3; i++) { const a = rand() * TAU; PFX.spark.emit(mouth.x + Math.cos(a) * 9, mouth.y + rr(-4, 4), mouth.z + Math.sin(a) * 9, -Math.cos(a) * 9, 0, -Math.sin(a) * 9, 1.0, 0.6, 2.0, 0.9); } if (k > 2.2) SUMMON.orb.m.visible = false; }
    if (t > 6.4 && !SUMMON.beam) { const len = mouth.distanceTo(T), g = new THREE.CylinderGeometry(1.6, 3.2, len, 20, 1, true); g.translate(0, -len / 2, 0); const bm = sfxMesh(g, [1.6, 1.2, 2.4], 0.95); bm.position.copy(mouth); bm.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), T.clone().sub(mouth).normalize()); SUMMON.beam = addFx({ m: bm, t0: t }); ENV.flash = 1; }
    if (SUMMON.beam) { const k = t - SUMMON.beam.t0; SUMMON.beam.m.material.opacity = Math.max(0, 0.95 - k * 0.7); if (k > 0.25 && !SUMMON.hit) { SUMMON.hit = true; SUMMON.dome = addFx({ m: sfxMesh(new THREE.SphereGeometry(1, 40, 20, 0, TAU, 0, Math.PI / 2), [1.5, 1.2, 2.2], 0.95), t0: t }); SUMMON.dome.m.position.copy(T); summonStrike(S, { flash: 1 }); sparks(T, 120, [1.5, 1.2, 2.2]); } }
    if (SUMMON.dome) { const k = t - SUMMON.dome.t0; SUMMON.dome.m.scale.setScalar(2 + k * 26); SUMMON.dome.m.material.opacity = Math.max(0, 0.95 - k * 0.45); ENV.flash = Math.max(ENV.flash, Math.max(0, 0.8 - k)); }
    if (t < 1.6) { cam.copy(O).addScaledVector(dir, -5).add(_v.set(0, 1.5, 0)); look.copy(top).add(_v.set(0, 10, 0)); }
    else if (t < 4.2) { cam.copy(T).addScaledVector(dir, -18).addScaledVector(side, 8).add(_v.set(0, 6, 0)); look.copy(M ? M.position : top); }
    else if (t < 6.4) { cam.copy(mouth).addScaledVector(dir, -14).addScaledVector(side, -10).add(_v.set(0, 4, 0)); look.copy(mouth); }
    else { cam.copy(T).addScaledVector(dir, -26).addScaledVector(side, 12).add(_v.set(0, 30, 0)); look.copy(T).add(_v.set(0, 4, 0)); }
  }
  if (M && M.userData.light) M.userData.light.intensity = M.visible ? (S.id === 'wyrm' ? 120 : 60) : 0;
  for (const f of SUMMON.fx) if (f.kind === 'ring') { const k = t - f.t0; f.m.scale.setScalar(1 + k * 12); f.m.material.opacity = Math.max(0, 1 - k * 0.9); }
  if (t >= S.dur) endSummon();
}
// foes hold still while a spirit is on the field
const _enemyUpdSum = Enemy.prototype.update;
Enemy.prototype.update = function (dt, ...a) { if (SUMMON.on && !this.dead) { if (this.ch && this.ch.update) this.ch.update(0); return; } return _enemyUpdSum.call(this, dt, ...a); };
const _updCamSum = updateCamera;
updateCamera = function (dt) {
  _updCamSum(dt);
  if (!SUMMON.on) return;
  if (!SUMMON.camInit) { SUMMON.camInit = true; SUMMON.camCur = camera.position.clone(); SUMMON.lookCur = SUMMON.camLook.clone(); }
  SUMMON.camCur.lerp(SUMMON.camPos, Math.min(1, dt * 3)); SUMMON.lookCur.lerp(SUMMON.camLook, Math.min(1, dt * 4));
  camera.position.copy(SUMMON.camCur); camera.lookAt(SUMMON.lookCur);
};
const _updHudSum = updateCombatHud;
updateCombatHud = function (dt) {
  SUMMON.cd = Math.max(0, SUMMON.cd - dt);
  if (SUMMON.on) { try { playSummon(dt); } catch (e) { console.warn('summon', e); endSummon(); } } else SUMMON.camInit = false;
  _updHudSum(dt);
};
addEventListener('keydown', (e) => {
  if (!UI_STATE.started || UI_STATE.dialog || UI_STATE.forge) return;
  if (SUMMON.menu) {
    const i = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code);
    if (i >= 0) { e.stopImmediatePropagation(); e.preventDefault(); toggleSummonMenu(false); startSummon(i); return; }
    if (e.code === 'Escape' || e.code === 'Digit4') { e.stopImmediatePropagation(); toggleSummonMenu(false); return; }
  }
  if (e.code === 'Digit4' && !e.repeat && !SUMMON.on) { e.stopImmediatePropagation(); toggleSummonMenu(true); }
}, true);
// load the spirits quietly once the game is running, so the first call is not left waiting
(function preload() { if (!UI_STATE.started) return setTimeout(preload, 3000); let i = 0; const next = () => { const S = SUMMONS[i++]; if (S) summonModel(S).catch((e) => console.warn('summon preload', e && e.message)).finally(() => setTimeout(next, 1500)); }; setTimeout(next, 6000); })();
// a touch button beside the others
setTimeout(() => { const ref = $('tbDragon'); if (!ref || $('tbSummon')) return; const b = ref.cloneNode(false); b.id = 'tbSummon'; b.textContent = '✦'; b.title = 'Summon'; ref.after(b); b.addEventListener('click', (ev) => { ev.preventDefault(); toggleSummonMenu(); }); }, 0);
setTimeout(() => { if (window.__game) window.__game._sum = () => ({ SUMMON, SUMMONS, startSummon, toggleSummonMenu, summonModel }); }, 0);
