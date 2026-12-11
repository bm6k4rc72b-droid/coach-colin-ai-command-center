// ===== Phantom-edge combat, in the spirit of fast wuxia action games:
//  * PHANTOM STEP: dodge just as a blow is about to land and you leave a burning afterimage behind; time slows
//    for a heartbeat and your next cut within the window lands as a counter for bonus damage;
//  * PHANTOM ARMS: every third hit of a chain (and every finisher), a spectral blade appears at your shoulder
//    and cuts the same foe;
//  * SHA-CHI: hits, kills, deflects and phantom steps fill the killing-energy bar. Full, press P (or the ✸
//    button) for the PHANTOM FLURRY: you vanish from blade to blade through up to six foes in slowed time.
// Plus the plasma blades (hum, swoosh and crackle synthesised live) and Myrkjarl, the Iron Shogun. =====
const PH = { chi: 0, max: 100, counterT: 0, hits: 0, ghosts: [], arms: [], flurry: null, flash: 0 };
const PH_PAIRS = [['hips', 'spine'], ['spine', 'chest'], ['chest', 'neck'], ['neck', 'head'], ['chest', 'uaL'], ['uaL', 'faL'], ['chest', 'uaR'], ['uaR', 'faR'], ['hips', 'thL'], ['thL', 'shL'], ['shL', 'ftL'], ['hips', 'thR'], ['thR', 'shR'], ['shR', 'ftR']];
const _phA = new THREE.Vector3(), _phB = new THREE.Vector3(), _phC = new THREE.Vector3();
function phChi(n) { PH.chi = clamp(PH.chi + n, 0, PH.max); }

// an afterimage: the hero's pose burned into the air as glowing strokes and embers, fading out
function afterimage(rgb = [1.6, 0.25, 0.3]) {
  const J = player.ch && player.ch.J; if (!J) return;
  const pos = [], pts = [];
  for (const [a, b] of PH_PAIRS) { if (!J[a] || !J[b]) continue; J[a].getWorldPosition(_phA); J[b].getWorldPosition(_phB); pos.push(_phA.x, _phA.y, _phA.z, _phB.x, _phB.y, _phB.z); for (let k = 0; k < 6; k++) { _phC.lerpVectors(_phA, _phB, k / 6); pts.push(_phC.x + rr(-0.12, 0.12), _phC.y + rr(-0.12, 0.12), _phC.z + rr(-0.12, 0.12)); } }
  if (J.head) { J.head.getWorldPosition(_phA); for (let k = 0; k < 18; k++) pts.push(_phA.x + rr(-0.13, 0.13), _phA.y + rr(-0.05, 0.22), _phA.z + rr(-0.13, 0.13)); }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const lm = new THREE.LineBasicMaterial({ color: new THREE.Color(...rgb), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const pm = new THREE.PointsMaterial({ size: 0.34, map: DOT_TEX, color: new THREE.Color(...rgb), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const g = new THREE.Group(); g.add(new THREE.LineSegments(lg, lm)); g.add(new THREE.Points(pg, pm)); g.renderOrder = 5; scene.add(g);
  PH.ghosts.push({ g, t: 0, life: 0.7, mats: [lm, pm] });
}

// a phantom blade: a spectral sword that sweeps through the target beside you
const PH_BLADE_GEO = (() => { const g = new THREE.ConeGeometry(0.09, 1.9, 4); g.translate(0, 0.95, 0); g.scale(1, 1, 0.25); return g; })();
function phantomArm(e, dmg, rgb = [0.7, 0.55, 1.8]) {
  if (!e || e.dead) return;
  const m = new THREE.Mesh(PH_BLADE_GEO, new THREE.MeshBasicMaterial({ color: new THREE.Color(...rgb), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
  m.frustumCulled = false; scene.add(m);
  PH.arms.push({ m, e, t: 0, dur: 0.34, side: rand() < 0.5 ? -1 : 1, dmg, done: false, rgb });
}

// ---------------------------------------------------------------- phantom step
const _dodgePh = dodge;
dodge = function () {
  const ready = !COMBAT.dead && !COMBAT.dash && UI_STATE.started && COMBAT.st >= 15;
  let threat = null;
  if (ready) for (const e of ENEMIES) { if (!e.active || e.dead || e.state !== 'windup' || e.timer > 0.42) continue; const d = Math.hypot(e.pos.x - player.pos.x, e.pos.z - player.pos.z); if (d < (e.T.reach || 2) + 1.8) { threat = e; break; } }
  if (threat) afterimage();
  _dodgePh();
  if (threat && COMBAT.dash) {
    slowmo(0.75, 0.28); PH.counterT = 1.4; phChi(15); COMBAT.iframes = Math.max(COMBAT.iframes, 0.6); COMBAT.st = Math.min(COMBAT.maxSt, COMBAT.st + 12);
    floatText(player.pos.clone().add(_v.set(0, 2.3, 0)), 'Phantom Step', 'crit'); sfx('phantom'); PH.flash = 0.35;
    setTimeout(() => afterimage([1.4, 0.3, 0.4]), 90);
  }
};
// a perfect deflect feeds the bar too
const _deflectPh = deflect;
deflect = function (e) { const r = _deflectPh(e); phChi(18); return r; };

// ---------------------------------------------------------------- hits: counters, phantom arms, chi
const _onStrikeHitPh = onStrikeHit;
onStrikeHit = function (e, w, key, dmg) {
  _onStrikeHitPh(e, w, key, dmg);
  phChi(e.dead ? 9 : 4);
  if (PH.counterT > 0 && !e.dead && e.active) {
    PH.counterT = 0; const dx = e.pos.x - player.pos.x, dz = e.pos.z - player.pos.z, d = Math.hypot(dx, dz) || 1;
    e.hurt(Math.round(dmg * 0.7 + 8), dx / d, dz / d, 1.4, true, true); floatText(_v.set(e.pos.x, (e.visY ?? e.pos.y) + e.T.height + 0.4, e.pos.z).clone(), 'Counter!', 'crit');
    hitstop(0.09); shake(0.35); afterimage([1.8, 0.4, 0.3]);
  }
  PH.hits++;
  if ((PH.hits % 3 === 0 || key === 'C' || key === 'H') && !e.dead) phantomArm(e, dmg, w.plasma ? w.trail : undefined);
  if (w.plasma) { sfx('saberHit'); sparks(_v.set(e.pos.x, (e.visY ?? e.pos.y) + e.T.height * 0.6, e.pos.z), 16, w.trail); if (!e.dead) { e.bleed = 0; e.burn = Math.max(e.burn || 0, 2.4); } }
};

// ---------------------------------------------------------------- the phantom flurry
function phantomFlurry() {
  if (PH.flurry || COMBAT.dead || !UI_STATE.started || UI_STATE.forge) return;
  if (PH.chi < PH.max) { toast(`Sha-Chi ${Math.floor(PH.chi)} / ${PH.max}: land hits, deflect and phantom-step to fill it.`); return; }
  const foes = ENEMIES.filter((e) => e.active && !e.dead && Math.hypot(e.pos.x - player.pos.x, e.pos.z - player.pos.z) < 16).sort((a, b) => Math.hypot(a.pos.x - player.pos.x, a.pos.z - player.pos.z) - Math.hypot(b.pos.x - player.pos.x, b.pos.z - player.pos.z)).slice(0, 6);
  if (!foes.length) { toast('No foe close enough for the Phantom Flurry.'); return; }
  PH.chi = 0; PH.flurry = { foes, i: 0, t: 0, step: 0.16 }; COMBAT.iframes = 9; COMBAT.atk = null;
  slowmo(foes.length * 0.17 + 0.6, 0.3); sfx('phantom'); shake(0.4); FX.fov = Math.max(FX.fov, 8);
  floatText(player.pos.clone().add(_v.set(0, 2.5, 0)), 'Phantom Flurry', 'crit'); afterimage([1.8, 0.2, 0.25]);
}
function updateFlurry(dt) {
  const F = PH.flurry; if (!F) return;
  F.t -= dt; if (F.t > 0) return;
  if (F.i >= F.foes.length) { PH.flurry = null; COMBAT.iframes = 0.5; return; }
  const e = F.foes[F.i++]; F.t = F.step; if (e.dead || !e.active) return;
  afterimage([1.5, 0.3, 0.6]);
  const a = rand() * TAU, px = e.pos.x + Math.sin(a) * 1.6, pz = e.pos.z + Math.cos(a) * 1.6;
  player.pos.set(px, groundAt(px, pz, player.pos.y + 3), pz); player.yaw = Math.atan2(e.pos.x - px, e.pos.z - pz);
  player.ch.play('flowB', 1.6);
  const c = _v.set(e.pos.x, (e.visY ?? e.pos.y) + e.T.height * 0.6, e.pos.z);
  spawnArc(c, player.yaw + rr(-0.8, 0.8), rand() < 0.5 ? 'h' : 'd', [1.6, 0.3, 0.4], 1.2, rand() < 0.5, 0.22); sparks(c, 26, [1.8, 0.4, 0.5]); bloodBurst(c, Math.sin(player.yaw), Math.cos(player.yaw), 18);
  const dmg = Math.round((60 + COMBAT.level * 9) * (e.T.boss ? 0.45 : 1));
  e.hurt(dmg, Math.sin(player.yaw), Math.cos(player.yaw), 1.6, true, true); phantomArm(e, dmg * 0.3, [1.8, 0.3, 0.4]);
  sfx('saberSwing'); hitstop(0.05); shake(0.25);
}

// ---------------------------------------------------------------- the bar and the button
(function phHud() {
  const css = document.createElement('style');
  css.textContent = '#chiBar{position:fixed;left:50%;bottom:calc(18px + env(safe-area-inset-bottom));transform:translateX(-50%);width:min(260px,52vw);height:9px;border-radius:6px;background:rgba(10,8,14,.7);border:1px solid rgba(255,120,140,.35);overflow:hidden;pointer-events:none;z-index:6}#chiBar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#6a1a3a,#ff3a5a,#ffc0d0);transition:width .15s}#chiBar.full{box-shadow:0 0 14px #ff3a5a;border-color:#ffb0c0}#chiBar b{position:absolute;inset:-15px 0 auto 0;text-align:center;font:600 10px/12px Georgia,serif;letter-spacing:.2em;color:#ffb0c0;text-shadow:0 0 6px #000}';
  document.head.appendChild(css);
  const bar = document.createElement('div'); bar.id = 'chiBar'; bar.hidden = true; bar.innerHTML = '<i></i><b>SHA-CHI</b>'; document.body.appendChild(bar);
})();
setTimeout(() => { const ref = $('tbDragon'); if (!ref || $('tbChi')) return; const b = ref.cloneNode(false); b.id = 'tbChi'; b.textContent = '✸'; b.title = 'Phantom Flurry (P)'; ref.after(b); b.addEventListener('click', (ev) => { ev.preventDefault(); phantomFlurry(); }); }, 0);
addEventListener('keydown', (e) => { if (e.code === 'KeyP' && !e.repeat && UI_STATE.started && !UI_STATE.forge) phantomFlurry(); });

// ---------------------------------------------------------------- plasma blades
function makePlasmaBlade(o) {
  const g = new THREE.Group(), metal = gmat(o.hilt || 0x9aa0a8, { r: 0.25 }), dark = gmat(0x1a1a1e, { r: 0.4 }), core = glowMat([2.4, 2.4, 2.4]);
  const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(...o.rgb), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  // hilt: grip with ridges, an emitter shroud and a pommel
  g.add(at(gcyl(0.026, 0.026, 0.26, metal, 14), 0, 0.02, 0));
  for (let i = 0; i < 6; i++) g.add(at(gcyl(0.029, 0.029, 0.016, dark, 14), 0, -0.08 + i * 0.035, 0));
  g.add(at(gcyl(0.03, 0.036, 0.07, metal, 14), 0, 0.18, 0)); g.add(at(gcyl(0.036, 0.022, 0.03, dark, 14), 0, 0.23, 0));
  g.add(at(gbox(0.012, 0.05, 0.02, glowMat(o.rgb)), 0.03, 0.05, 0));
  g.add(at(gsph(0.03, metal, 12, 8), 0, -0.12, 0));
  if (o.cross) for (const s of [-1, 1]) { g.add(at(gcyl(0.014, 0.01, 0.14, dark, 8), s * 0.06, 0.2, 0, 0, 0, Math.PI / 2)); g.add(at(gcyl(0.012, 0.008, 0.16, glow, 8), s * 0.17, 0.2, 0, 0, 0, Math.PI / 2)); }
  // the blade: a white-hot core inside a coloured sheath of light
  const L = o.len || 1.05;
  g.add(at(gcyl(0.013, 0.011, L, core, 10), 0, 0.25 + L / 2, 0));
  g.add(at(gcyl(0.03, 0.026, L + 0.03, glow, 12), 0, 0.25 + L / 2, 0));
  g.add(at(gcyl(0.055, 0.045, L + 0.06, new THREE.MeshBasicMaterial({ color: new THREE.Color(...o.rgb), transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), 12), 0, 0.25 + L / 2, 0));
  g.add(at(gsph(0.03, glow, 10, 8), 0, 0.25 + L, 0));
  return finishWeapon(g, new THREE.Vector3(0, 0.25 + L, 0), new THREE.Vector3(0, 0.3, 0));
}
WEAPONS.push(
  { id: 'skuggeldr', name: 'Skuggeldr', kind: 'katana', plasma: true, price: 260, blurb: "The Shadow-Fire: the Iron Shogun's blade of crimson plasma, hissing in the hand. It hums at rest, roars in the swing and burns where it cuts.", trail: [1.9, 0.18, 0.15], stats: { spd: 1.15, dmg: 1.18, reach: 0.25, arc: 1.15 }, make: () => makePlasmaBlade({ rgb: [2.2, 0.15, 0.12], hilt: 0x2a2a2e, cross: true }) },
  { id: 'himinbrandr', name: 'Himinbrandr', kind: 'katana', plasma: true, price: 240, blurb: 'The Sky-Brand: a plasma blade of hard blue light in a silver hilt.', trail: [0.35, 0.8, 2.0], stats: { spd: 1.18, dmg: 1.12, reach: 0.25, arc: 1.1 }, make: () => makePlasmaBlade({ rgb: [0.3, 0.8, 2.4], hilt: 0xb0b4ba }) },
  { id: 'grasvigr', name: 'Grasvígr', kind: 'katana', plasma: true, price: 240, blurb: 'The Green Edge: a plasma blade the colour of the northern lights.', trail: [0.4, 1.9, 0.5], stats: { spd: 1.2, dmg: 1.1, reach: 0.25, arc: 1.1 }, make: () => makePlasmaBlade({ rgb: [0.4, 2.2, 0.5], hilt: 0x8a8e94 }) },
  { id: 'fjolubrandr', name: 'Fjólubrandr', kind: 'katana', plasma: true, price: 280, blurb: 'The Violet Brand: a long plasma blade of deep violet light.', trail: [1.3, 0.35, 2.0], stats: { spd: 1.12, dmg: 1.2, reach: 0.35, arc: 1.15 }, make: () => makePlasmaBlade({ rgb: [1.5, 0.35, 2.3], hilt: 0x3a3a40, len: 1.18 }) },
);
// the sound: two detuned saws through a lowpass make the hum; the tip's speed opens the filter and bends the pitch,
// so every swing swooshes on its own; ignition, swings and hits add their own crackle
const SABER = { n: null, last: new THREE.Vector3(), atk: null, drawn: false, spd: 0 };
function saberNodes() {
  const c = AUD.ctx; if (!c || SABER.n) return SABER.n;
  const g = c.createGain(); g.gain.value = 0; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500; lp.Q.value = 3;
  const o1 = c.createOscillator(), o2 = c.createOscillator(), o3 = c.createOscillator(); o1.type = o2.type = 'sawtooth'; o3.type = 'sine'; o1.frequency.value = 86; o2.frequency.value = 89.5; o3.frequency.value = 43;
  const g3 = c.createGain(); g3.gain.value = 0.6; o3.connect(g3); g3.connect(lp); o1.connect(lp); o2.connect(lp); lp.connect(g); g.connect(AUD.master); o1.start(); o2.start(); o3.start();
  SABER.n = { g, lp, o1, o2 }; return SABER.n;
}
const _sfxPh = sfx;
sfx = function (name) {
  if (!AUD.ctx) return _sfxPh(name);
  if (name === 'phantom') { tone(1400, 0.5, 0.06, 'sine', 0.25); noiseBurst(0.35, 0.18, 3200, 'highpass'); tone(220, 0.6, 0.05, 'triangle', 0.5, 0.05); return; }
  if (name === 'saberOn') { tone(70, 0.45, 0.16, 'sawtooth', 2.2); noiseBurst(0.3, 0.14, 1800, 'bandpass'); return; }
  if (name === 'saberOff') { tone(150, 0.4, 0.12, 'sawtooth', 0.4); return; }
  if (name === 'saberSwing') { tone(140, 0.32, 0.1, 'sawtooth', 1.7); noiseBurst(0.28, 0.12, 900, 'bandpass'); return; }
  if (name === 'saberHit') { noiseBurst(0.2, 0.32, 2600, 'highpass'); tone(900, 0.12, 0.08, 'square', 0.3); tone(60, 0.3, 0.14, 'sawtooth', 0.6); return; }
  return _sfxPh(name);
};
function updateSaber(dt) {
  const w = WEAPONS.find((x) => x.id === GEAR.weapon), on = !!(w && w.plasma && COMBAT.drawn && !UI_STATE.forge);
  if (on !== SABER.drawn) { SABER.drawn = on; if (UI_STATE.started) sfx(on ? 'saberOn' : 'saberOff'); }
  const n = saberNodes(); if (!n) return;
  const m = COMBAT.sword; let spd = 0;
  if (on && m && m.userData.tip) { m.localToWorld(_phA.copy(m.userData.tip)); spd = dt > 0 ? _phA.distanceTo(SABER.last) / dt : 0; SABER.last.copy(_phA); }
  SABER.spd += (Math.min(spd, 40) - SABER.spd) * Math.min(1, dt * 14);
  const now = AUD.ctx.currentTime, k = clamp(SABER.spd / 14, 0, 1);
  n.g.gain.setTargetAtTime(on && !AUD.muted ? 0.045 + 0.11 * k : 0, now, 0.05);
  n.lp.frequency.setTargetAtTime(420 + 2600 * k, now, 0.03);
  n.o1.frequency.setTargetAtTime(86 + 60 * k, now, 0.04); n.o2.frequency.setTargetAtTime(89.5 + 66 * k, now, 0.04);
  if (on && COMBAT.atk && COMBAT.atk !== SABER.atk) sfx('saberSwing'); SABER.atk = COMBAT.atk;
}

// ---------------------------------------------------------------- Myrkjarl, the Iron Shogun
ARMOUR_SETS.shogun = { src: /*__SHOGUN_GLB__*/ '', k: 1.08, hud: 'Myrkjarl, the Iron Shogun', name: 'Myrkjarl, the Iron Shogun', glyph: '侍', col: '#5a0a12', weapon: 'skuggeldr', blurb: 'A warlord of the far east in black lacquered plate, his face an iron mask with burning red eyes, his breath a slow rasp. He carries Skuggeldr, a blade of crimson plasma.' };
HEROES.push({ id: 'shogun', name: ARMOUR_SETS.shogun.name, blurb: ARMOUR_SETS.shogun.blurb, glyph: '侍', col: '#5a0a12' }); GEAR.owned.add('hero:shogun');

// ---------------------------------------------------------------- per frame
function updatePhantom(dt) {
  PH.counterT = Math.max(0, PH.counterT - dt);
  for (let i = PH.ghosts.length - 1; i >= 0; i--) { const G = PH.ghosts[i]; G.t += dt; const k = 1 - G.t / G.life; for (const m of G.mats) m.opacity = Math.max(0, k); G.g.position.y += dt * 0.3; if (k <= 0) { scene.remove(G.g); G.g.children.forEach((c) => c.geometry.dispose()); PH.ghosts.splice(i, 1); } }
  for (let i = PH.arms.length - 1; i >= 0; i--) {
    const A = PH.arms[i], e = A.e; A.t += dt; const k = A.t / A.dur;
    const cx = e.pos.x, cz = e.pos.z, cy = (e.visY ?? e.pos.y) + e.T.height * 0.55, base = player.yaw + Math.PI / 2 * A.side;
    const a = base - A.side * k * Math.PI * 1.1, r = 1.4;
    A.m.position.set(cx + Math.sin(a) * r, cy - 0.2, cz + Math.cos(a) * r); A.m.rotation.set(0, a, A.side * (1.6 - k * 1.2));
    A.m.material.opacity = 0.9 * Math.sin(Math.min(1, k) * Math.PI);
    if (!A.done && k > 0.5) { A.done = true; if (!e.dead && e.active) { const dx = e.pos.x - player.pos.x, dz = e.pos.z - player.pos.z, d = Math.hypot(dx, dz) || 1; e.hurt(Math.max(4, Math.round(A.dmg * 0.5)), dx / d, dz / d, 0.6, false, false); } sparks(_phA.set(cx, cy, cz), 12, A.rgb); spawnArc(_phA, a, 'd', A.rgb, 0.9, A.side > 0, 0.16); }
    if (k >= 1) { scene.remove(A.m); A.m.material.dispose(); PH.arms.splice(i, 1); }
  }
  updateFlurry(dt);
  // burning foes from plasma cuts
  for (const e of ENEMIES) if (e.burn > 0 && !e.dead && e.active) { e.burn -= dt; e._burnT = (e._burnT || 0) - dt; if (e._burnT <= 0) { e._burnT = 0.5; e.hurt(3, 0, 0, 0, false, false); sparks(_phA.set(e.pos.x, (e.visY ?? e.pos.y) + e.T.height * 0.5, e.pos.z), 5, [1.8, 0.5, 0.2]); } }
  const bar = $('chiBar'); if (bar) { bar.hidden = !(UI_STATE.started && !UI_STATE.forge && (COMBAT.drawn || PH.chi > 0)); bar.firstChild.style.width = (PH.chi / PH.max * 100).toFixed(1) + '%'; bar.classList.toggle('full', PH.chi >= PH.max); }
  try { updateSaber(dt); } catch (err) { /* audio is optional */ }
}
const _updHudPh = updateCombatHud;
updateCombatHud = function (dt) { try { updatePhantom(dt); } catch (e) { console.warn('phantom', e); } _updHudPh(dt); };
setTimeout(() => { if (window.__game) window.__game._ph = () => ({ PH, phantomFlurry, afterimage, phantomArm, SABER, phChi }); }, 0);
