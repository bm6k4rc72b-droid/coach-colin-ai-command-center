// ===== Choose your hero: Bjorn as he is, or Bjorn in the Stormwraith's armour, an original cursed harness of blackened
// plate, frost-rimed crimson scale and a horned, masked helm with violet eyes (Higgsfield reference, image-to-3D,
// rigged with tools/mifblender/models/char_rig.py). It is a Hero tab in the creator; the swap rebinds the player's
// skin live, so every move, weapon and piece of gear works with both. The Stormwraith carries Vetrnótt, a frost
// katana that crackles with violet lightning; any hero can buy it at the forge. =====
const WRAITH_GLB = /*__WRAITH_GLB__*/ '';
const HEROES = [
  { id: 'bjorn', name: 'Bjorn Vargrsson', blurb: 'The fjord-raven: fur mantle, rune-carved plate and a beard the storms have salted.', glyph: 'ᚱ', col: '#c27a2a' },
  { id: 'wraith', name: 'Bjorn, the Stormwraith', blurb: 'The cursed harness from the drowned city: frost-rimed crimson scale, a horned mask with violet eyes. It comes with Vetrnótt.', glyph: 'ᚦ', col: '#7a4bd6' },
];
const HERO_SEL = { id: 'bjorn', models: {}, loading: null };
GEAR.hero = 'bjorn';
// Vetrnótt, "winter's night": a pale frost blade with a violet storm-edge
WEAPONS.push({ id: 'vetrnott', name: 'Vetrnótt', kind: 'katana', price: 160, blurb: "Winter's Night: a frost katana from the Stormwraith's hoard. Violet lightning leaps from the edge to whatever it cuts, and every cut bleeds.", trail: [0.62, 0.3, 1.25], stats: { spd: 1.24, dmg: 1.02, reach: 0.3, arc: 1.05 }, storm: true, make: () => makeKatana({ len: 1.0, blade: 0xbcd6ff, bladeE: 0x1c0b3c, edge: [1.4, 0.55, 3.4], ito: 0x1a1030, tsuba: 'black' }) });
SLOT_LIST.hero = HEROES; SLOT_LABEL.hero = 'Hero';
SHOPS.creator.slots.unshift('hero');
SHOPS.creator.sub = "Choose your hero, the steel and the look you carry into Valdrheim. The smiths on Smiths' Row can change it later.";
for (const h of HEROES) GEAR.owned.add('hero:' + h.id);

async function heroModel(id) {
  if (HERO_SEL.models[id]) return HERO_SEL.models[id];
  if (id === 'bjorn') return HERO_SEL.models.bjorn = player.ch.model || null;
  if (!WRAITH_GLB) return null;
  // the cast rig is 1.78 m; the Stormwraith stands as tall as Bjorn's model
  const k = 1.07, m = await parseCharGLB(WRAITH_GLB, new THREE.Matrix4().makeScale(k, k, k));
  return HERO_SEL.models.wraith = m;
}
async function setHero(id, quiet) {
  if (!HEROES.some((h) => h.id === id) || !player.ch) return;
  if (!HERO_SEL.models.bjorn && HERO_MODEL.ready) HERO_SEL.models.bjorn = player.ch.model;
  GEAR.hero = id;
  let m = null; try { m = await heroModel(id); } catch (e) { console.warn('hero model ' + id, e && e.message); }
  if (!m || GEAR.hero !== id || player.ch.model === m) { heroHud(); return; }
  HERO_MODEL.grip = bindCharModel(player.ch, m, m.mat, id === 'wraith' ? 0.12 : 0.1); HERO_MODEL.hipK = player.ch.hipK; HERO_MODEL.seax = HERO_MODEL.grip * 0.73;
  if (COMBAT.seax) COMBAT.seax.position.set(0, -HERO_MODEL.seax, 0.05);
  if (COMBAT.sword) sheathe(!COMBAT.drawn);
  applyArmour(); heroHud();
  if (!quiet && id === 'wraith' && UI_STATE.forge && SHOP.id === 'creator' && GEAR.weapon === 'axe') { GEAR.owned.add('weapon:vetrnott'); setGear('weapon', 'vetrnott', true); sheathe(false); player.ch.guard = 1; }
}
function heroHud() { const el = document.querySelector('#stats .hero'); if (el) el.textContent = GEAR.hero === 'wraith' ? 'Bjorn · Stormwraith' : 'Bjorn Vargrsson'; }
const _setGearHero = setGear;
setGear = function (slot, id, silent) {
  if (slot !== 'hero') return _setGearHero(slot, id, silent);
  setHero(id, silent).then(() => { if (UI_STATE.forge) renderShop(); });
  if (!silent) saveLoadout();
};
const _saveLoadoutHero = saveLoadout;
saveLoadout = function () { _saveLoadoutHero(); try { const o = JSON.parse(localStorage.getItem(LOADOUT_KEY) || '{}'); o.hero = GEAR.hero; localStorage.setItem(LOADOUT_KEY, JSON.stringify(o)); } catch (e) { /* private mode */ } };
const _applyLoadoutHero = applyLoadout;
applyLoadout = function (o) { _applyLoadoutHero(o); if (o && o.hero && o.hero !== 'bjorn') setHero(o.hero, true); };
const _swatchHero = swatch;
swatch = function (slot, o) { return slot === 'hero' ? `<div class="fg-sw" style="background:linear-gradient(135deg,#111,${o.col});color:#fff">${o.glyph}</div>` : _swatchHero(slot, o); };

// ---------- Vetrnótt's storm: forked violet lightning to whatever it cuts, and a crackle along the drawn blade ----------
const STORM_BOLTS = { list: [], next: 0 };
function stormBoltLine() {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(10 * 3), 3));
  const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: new THREE.Color(1.6, 0.8, 3.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  l.frustumCulled = false; l.visible = false; scene.add(l); return { l, t: 0 };
}
function stormBolt(a, b, jag = 0.22, life = 0.14) {
  if (STORM_BOLTS.list.length < 10) STORM_BOLTS.list.push(stormBoltLine());
  const B = STORM_BOLTS.list[STORM_BOLTS.next++ % STORM_BOLTS.list.length], p = B.l.geometry.attributes.position;
  for (let i = 0; i < 10; i++) { const t = i / 9, j = i === 0 || i === 9 ? 0 : jag; p.setXYZ(i, lerp(a.x, b.x, t) + rr(-j, j), lerp(a.y, b.y, t) + rr(-j, j), lerp(a.z, b.z, t) + rr(-j, j)); }
  p.needsUpdate = true; B.t = life; B.life = life; B.l.visible = true; B.l.material.opacity = 1;
}
const _boltA = new THREE.Vector3(), _boltB = new THREE.Vector3();
function bladePoint(out, t) { const s = COMBAT.sword; if (!s || !s.userData.tip) return null; out.copy(s.userData.base).lerp(s.userData.tip, t); return s.localToWorld(out); }
const _onStrikeHitStorm = onStrikeHit;
onStrikeHit = function (e, w, key, dmg) {
  _onStrikeHitStorm(e, w, key, dmg);
  if (!w.storm) return;
  const c = _boltB.set(e.pos.x, (e.visY ?? e.pos.y) + e.T.height * 0.6, e.pos.z);
  if (bladePoint(_boltA, rr(0.5, 1))) { stormBolt(_boltA, c); stormBolt(_boltA, c, 0.35, 0.1); }
  sparks(c, 18, [0.75, 0.45, 1.6]); sparks(c, 10, [0.7, 0.95, 1.4]);
  // the frost bites: chilled foes are slowed for a moment
  e.chill = Math.max(e.chill || 0, key === 'C' || key === 'H' ? 2.2 : 1.2);
  if (key === 'C' || key === 'H') { for (const o of ENEMIES) { if (o === e || o.dead || !o.active || o.pos.distanceTo(e.pos) > 5) continue; const oc = _boltA.set(o.pos.x, (o.visY ?? o.pos.y) + o.T.height * 0.6, o.pos.z); stormBolt(c, oc, 0.4, 0.18); o.hurt(Math.round(dmg * 0.35), o.pos.x - e.pos.x, o.pos.z - e.pos.z, 1, false, false); o.chill = 1.5; break; } }
};
const _enemyUpdChill = Enemy.prototype.update;
Enemy.prototype.update = function (dt, ...rest) {
  if (this.chill > 0 && !this.dead) { this.chill -= dt; return _enemyUpdChill.call(this, dt * 0.55, ...rest); }
  return _enemyUpdChill.call(this, dt, ...rest);
};
function updateStorm(dt) {
  for (const B of STORM_BOLTS.list) if (B.t > 0) { B.t -= dt; B.l.material.opacity = Math.max(0, B.t / B.life); if (B.t <= 0) B.l.visible = false; }
  const w = WEAPONS.find((x) => x.id === GEAR.weapon);
  if (!w || !w.storm || !COMBAT.sword || !PFX.spark) return;
  const live = COMBAT.drawn || (UI_STATE.forge && SHOP.id === 'creator');
  if (live && rand() < dt * (COMBAT.atk ? 22 : 7)) {
    const a = bladePoint(_boltA, rr(0.15, 0.9)), b = bladePoint(_boltB, rr(0.15, 1)); if (!a) return;
    b.x += rr(-0.12, 0.12); b.y += rr(-0.12, 0.12); b.z += rr(-0.12, 0.12); stormBolt(a, b, 0.05, 0.07);
    if (rand() < 0.5) PFX.spark.emit(a.x, a.y, a.z, rr(-0.6, 0.6), rr(-0.2, 0.8), rr(-0.6, 0.6), 0.7, 0.5, 1.5, rr(0.15, 0.3));
  }
}
const _updHudStorm = updateCombatHud;
updateCombatHud = function (dt) { _updHudStorm(dt); updateStorm(dt); };
setTimeout(() => { if (window.__game) window.__game._h = () => ({ HEROES, HERO_SEL, setHero, GEAR, STORM_BOLTS }); }, 0);
