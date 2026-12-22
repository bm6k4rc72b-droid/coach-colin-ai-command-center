// ===== The Arc, second pass: readable light, soldiers that draw in a handful of calls, a HUD that cleans up after itself. =====

// ---------------------------------------------------------------- light: sky fill and a cool rim opposite the sun
// The lamp stays in the scene at zero outside the Arc: adding or removing a light makes three.js recompile every material.
const WZ_RIM = new THREE.DirectionalLight(0xbcd2ff, 0); scene.add(WZ_RIM, WZ_RIM.target);
function wzLightUpdate() {
  hemi.intensity = 1.35; hemi.color.setRGB(0.78, 0.87, 1); hemi.groundColor.setRGB(0.56, 0.47, 0.37);
  sun.intensity = 3.1; sun.color.setRGB(1, 0.9, 0.74); renderer.toneMappingExposure = 0.94;
  const s = ENV.sunDir; WZ_RIM.intensity = 1.1; WZ_RIM.target.position.copy(player.pos); WZ_RIM.position.set(player.pos.x - s.x * 60, player.pos.y + 34, player.pos.z - s.z * 60);
}
WZ_SUBS.push(wzLightUpdate);
{ const _exit = wzExit; wzExit = function () { _exit(); WZ_RIM.intensity = 0; wzFarWorld(false); }; }

// ---------------------------------------------------------------- the other realms are 2 km away in the fog: stop drawing them
const WZ_FAR = { list: null, t: 0 };
function wzFarWorld(hide) {
  if (!hide) { if (WZ_FAR.list) for (const o of WZ_FAR.list) o.layers.enable(0); WZ_FAR.list = null; WZ_FAR.t = 0; return; }
  const list = [], c = new THREE.Vector3(), mine = new Set([player.ch.root, camera, WZ.sky, WZ.rig && WZ.rig.root]);
  const walk = (o) => { if (mine.has(o)) return;
    if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.geometry && o.layers.isEnabled(0)) {
      let r = 1; if (o.isInstancedMesh) { if (!o.boundingSphere) o.computeBoundingSphere(); c.copy(o.boundingSphere.center); r = o.boundingSphere.radius; }
      else if (o.isSprite) c.set(0, 0, 0); else { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); c.copy(o.geometry.boundingSphere.center); r = o.geometry.boundingSphere.radius; }
      c.applyMatrix4(o.matrixWorld); r *= o.matrixWorld.getMaxScaleOnAxis();
      if (r < 700 && c.y < 280 && c.z - r > WZ.C.z + WZ.R + 500) { o.layers.disable(0); list.push(o); }
    }
    for (const k of o.children) walk(k); };
  walk(scene); WZ_FAR.list = list;
}
WZ_SUBS.push((dt) => { if (WZ_FAR.list) return; WZ_FAR.t += dt; if (WZ_FAR.t > 1.2) try { wzFarWorld(true); } catch (e) { console.warn('far world', e && e.message); WZ_FAR.list = []; } });

// ---------------------------------------------------------------- soldiers as one skinned mesh
// A rig is 11 body groups holding 30 to 70 small meshes. Baking merges them into a single skinned mesh, one draw per
// material, with the groups as its bones, so the animator is untouched. Bodies built from the same parts share geometry,
// and meshoptimizer adds two lighter levels for distance.
const WZ_BONES = ['hips', 'torso', 'head', 'sL', 'sR', 'eL', 'eR', 'tL', 'tR', 'kL', 'kR', 'gun', 'fL', 'fR'];
const WZ_BAKE = { geo: new Map(), mat: new Map(), rigs: new Set(), near: IS_TOUCH ? 14 : 22, far: IS_TOUCH ? 34 : 55 };
// the baked copy of a material, with a rim of light so silhouettes read against dark ground: cool for friends, warm for foes
function wzBakedMat(m, foe) {
  const key = m.uuid + (foe ? 'f' : 'a'); let c = WZ_BAKE.mat.get(key); if (c) return c;
  c = m.clone(); WZ_BAKE.mat.set(key, c);
  if (m.isMeshStandardMaterial) {
    const rim = foe ? 'vec3(1.0, 0.52, 0.34)' : 'vec3(0.5, 0.78, 1.0)';
    c.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `float wzRimK = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 3.0); outgoingLight += ${rim} * wzRimK * 0.34;\n#include <opaque_fragment>`); };
    c.customProgramCacheKey = () => 'wzrim' + (foe ? 1 : 0);
  }
  return c;
}
function wzSimplify(g) {
  if (!LOD.ready) return [g, g, g];
  const pos = g.attributes.position.array, idx = g.index.array, mk = (ratio, err) => {
    const out = [], lg = new THREE.BufferGeometry(); for (const k in g.attributes) lg.setAttribute(k, g.attributes[k]); lg.boundingSphere = g.boundingSphere;
    for (const { start, count, materialIndex } of g.groups) { const src = idx.slice(start, start + count); let r = src; if (count > 60) { try { r = LOD.S.simplify(src, pos, 3, Math.max(3, Math.floor(count * ratio / 3) * 3), err, [])[0]; } catch (e) { /* keep full detail */ } } lg.addGroup(out.length, r.length, materialIndex); for (let i = 0; i < r.length; i++) out.push(r[i]); }
    lg.setIndex(new THREE.BufferAttribute(new Uint32Array(out), 1)); return lg; };
  return [g, mk(0.35, 0.01), mk(0.1, 0.04)];
}
function wzBake(R, foe, withGun = true) {
  if (R.baked) return R.baked;
  const skip = new Set([...WZ_BONES.map((k) => R[k]), ...(R.jets || []), R.cape, ...(R.wings || []).map((w) => w.w)].filter(Boolean));
  const parts = [], mats = [], sig = [], M = new THREE.Matrix4();
  R.root.updateMatrixWorld(true);
  WZ_BONES.forEach((name, bi) => {
    if (name === 'gun' && !withGun) return; const inv = R[name].matrixWorld.clone().invert();
    const walk = (o) => { if (skip.has(o)) return;
      if (o.isMesh && o.visible && !Array.isArray(o.material)) { let mi = mats.indexOf(o.material); if (mi < 0) mi = mats.push(o.material) - 1; M.multiplyMatrices(inv, o.matrixWorld); parts.push({ o, bi, mi, m: M.clone() }); sig.push(bi, o.geometry.uuid, mi, ...M.elements.map((v) => Math.round(v * 500))); }
      for (const c of o.children) walk(c); };
    for (const c of R[name].children) walk(c);
  });
  if (parts.length < 4) return null;
  const ankles = !R.alien;
  const key = sig.join(); let lods = WZ_BAKE.geo.get(key);
  if (!lods) {
    let nv = 0, ni = 0; for (const p of parts) { const g = p.o.geometry; nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), si = new Uint8Array(nv * 4), sw = new Uint8Array(nv * 4), idx = new Uint32Array(ni), g = new THREE.BufferGeometry(), v = new THREE.Vector3(), N = new THREE.Matrix3();
    let vo = 0, io = 0;
    for (let mi = 0; mi < mats.length; mi++) { const start = io;
      for (const p of parts) { if (p.mi !== mi) continue; const s = p.o.geometry, P = s.attributes.position, Q = s.attributes.normal, U = s.attributes.uv, flip = p.m.determinant() < 0; N.getNormalMatrix(p.m);
        for (let i = 0; i < P.count; i++) { const k = vo + i; v.fromBufferAttribute(P, i).applyMatrix4(p.m); pos[k * 3] = v.x; pos[k * 3 + 1] = v.y; pos[k * 3 + 2] = v.z; if (Q) { v.fromBufferAttribute(Q, i).applyMatrix3(N).normalize(); nor[k * 3] = v.x; nor[k * 3 + 1] = v.y; nor[k * 3 + 2] = v.z; } if (U) { uv[k * 2] = U.getX(i); uv[k * 2 + 1] = U.getY(i); } si[k * 4] = p.bi; sw[k * 4] = 255;
          if (ankles && (p.bi === 9 || p.bi === 10)) { const f = Math.round(255 * smooth(-0.355, -0.4, pos[k * 3 + 1])); si[k * 4 + 1] = p.bi + 3; sw[k * 4 + 1] = f; sw[k * 4] = 255 - f; } }
        const n = s.index ? s.index.count : P.count; for (let i = 0; i < n; i += 3) { const a = s.index ? s.index.getX(i) : i, b = s.index ? s.index.getX(i + 1) : i + 1, c = s.index ? s.index.getX(i + 2) : i + 2; idx[io++] = vo + a; idx[io++] = vo + (flip ? c : b); idx[io++] = vo + (flip ? b : c); }
        vo += P.count; }
      g.addGroup(start, io - start, mi); }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2.6); lods = wzSimplify(g); WZ_BAKE.geo.set(key, lods);
  }
  const bones = WZ_BONES.map((k) => R[k]), mesh = new THREE.SkinnedMesh(lods[0], mats.map((m) => wzBakedMat(m, foe)));
  mesh.boundingSphere = lods[0].boundingSphere.clone(); mesh.castShadow = true; mesh.receiveShadow = true; R.root.add(mesh); mesh.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones, bones.map((_, i) => (i > 11 ? new THREE.Matrix4().makeTranslation(0, 0.4, 0) : new THREE.Matrix4()))), new THREE.Matrix4());
  const gun = []; for (const p of parts) { if (p.bi === 11) gun.push([p.o, p.o.parent]); p.o.parent.remove(p.o); }
  R.baked = { mesh, lods, level: 0, gun, foe }; WZ_BAKE.rigs.add(R); return R.baked;
}
function wzUnbake(R) { const b = R && R.baked; if (!b) return; R.root.remove(b.mesh); b.mesh.skeleton.dispose(); for (const [o, p] of b.gun) p.add(o); R.baked = null; WZ_BAKE.rigs.delete(R); }
{ const _r = wzRedress; wzRedress = function (R) { if (R && !R.L.alien) wzUnbake(R); return _r(R); }; }
{ const _rm = WzUnit.prototype.remove; WzUnit.prototype.remove = function () { const b = this.rig.baked; if (b) { b.mesh.skeleton.dispose(); WZ_BAKE.rigs.delete(this.rig); } return _rm.call(this); }; }
{ const _pm = wzBuildPlayerModels; wzBuildPlayerModels = function () { const old = WZ.rig; if (old && old.baked) { old.baked.mesh.skeleton.dispose(); WZ_BAKE.rigs.delete(old); } return _pm(); }; }
WZ_SUBS.push(() => {
  if (!WZK.ready && !WZK.failed) return; // bake once, after the modelled armour has arrived
  let n = 2; const tryBake = (R, foe, gun) => { if (n > 0 && R && !R.baked && !R.noBake) { n--; try { if (!wzBake(R, foe, gun)) R.noBake = true; } catch (e) { R.noBake = true; console.warn('bake', e && e.message); } } };
  tryBake(WZ.rig, false, false); for (const u of WZ.units) if (!u.dead) tryBake(u.rig, u.team === 'foe', true);
  tryBake(WZ_IVORY.seated, true, true); for (const s of WZ_IVORY.statues) tryBake(s.R, false, true);
  const cp = camera.position;
  for (const R of WZ_BAKE.rigs) { const d = R.root.position.distanceTo(cp), lv = d < WZ_BAKE.near ? 0 : d < WZ_BAKE.far ? 1 : 2, b = R.baked; if (lv !== b.level) { b.level = lv; b.mesh.geometry = b.lods[lv]; } b.mesh.castShadow = d < 75; }
});

// ---------------------------------------------------------------- an undersuit beneath the plates closes the gaps at every joint
{ const _dress = wzDress; wzDress = function (R, L) {
  _dress(R, L); const u = R.M.u, big = R.bulk > 1.1 ? 1.2 : 1;
  for (const t of [R.tL, R.tR]) wm(t, G_CAP(), u, 0, -0.21, 0, 0.074 * big, 0.17, 0.08 * big);
  for (const k of [R.kL, R.kR]) { wm(k, G_CAP(), u, 0, -0.2, 0, 0.058 * big, 0.165, 0.064 * big); wm(k, G_SPH(), u, 0, 0.0, 0.0, 0.07 * big, 0.07, 0.074 * big); }
  for (const a of [R.sL, R.sR]) { wm(a, G_CAP(), u, 0, -0.14, 0, 0.054 * big, 0.12, 0.056 * big); wm(a, G_SPH(), u, 0, 0, 0, 0.08 * big, 0.08, 0.08 * big); }
  for (const e of [R.eL, R.eR]) { wm(e, G_CAP(), u, 0, -0.13, 0, 0.044 * big, 0.11, 0.046 * big); wm(e, G_SPH(), u, 0, 0, 0, 0.056 * big, 0.056, 0.056 * big); }
  wm(R.torso, G_CYL(), u, 0, 0.1, 0, 0.15 * big, 0.34, 0.108 * big); wm(R.torso, G_CYL(), u, 0, 0.58, 0, 0.062 * big, 0.16, 0.062 * big);
  if ((L.parts ? L.parts.helmet : L.style) === 'sovereign') { wm(R.head, G_TOR(), R.M.cloth, 0, 0.155, 0.072, 0.15, 0.178, 0.34); wm(R.head, G_TOR(), R.M.t, 0, 0.155, 0.098, 0.146, 0.174, 0.1); } // the hood's rolled, gold-edged rim
}; }

// ---------------------------------------------------------------- the HUD cleans up after itself
{ const st = document.createElement('style'); st.textContent = `body.wz #location, body.wz #dmg { display: none !important; }
#wzHud .title { text-shadow: 0 2px 10px rgba(0, 8, 16, .85), 0 0 26px rgba(0, 8, 16, .6); }
#wzHud .mks { transition: opacity .3s; } #wzHud.titling .mks { opacity: 0; }
#wzHud .boss.sov .bn { color: #ffe9b0; letter-spacing: .22em; } #wzHud .boss.sov .bb { position: relative; height: 11px; border-color: #e0b860; background: rgba(20, 14, 4, .55); } #wzHud .boss.sov .bb i { background: linear-gradient(90deg, #a8741c, #ffe6a0); }
#wzHud .boss.sov .bb::before, #wzHud .boss.sov .bb::after { content: ''; position: absolute; top: -3px; bottom: -3px; width: 2px; background: #fff3cc; left: 30%; z-index: 1; } #wzHud .boss.sov .bb::after { left: 60%; }
#wzHud .boss.sov .bs i { background: #8fd8ff; } #wzHud .boss .bt { height: 16px; margin-top: 5px; font-size: 12px; letter-spacing: .14em; font-weight: 700; color: #ffd27a; } #wzHud .boss .bt.go { color: #8dffb0; }`; document.head.appendChild(st); }
{ const _t = wzHud.title; wzHud.title = function (a, b, c) { _t.call(wzHud, a, b, c); if (!wzHud.el) return; wzHud.el.classList.add('titling'); clearTimeout(wzHud.tM); wzHud.tM = setTimeout(() => wzHud.el.classList.remove('titling'), 4300); }; }
{ const _b = wzHud.boss; wzHud.boss = function (B) { _b.call(wzHud, B); const b = wzHud.q('.boss'); b.classList.toggle('sov', !!B && B.kind === 'sovereign'); let t = b.querySelector('.bt'); if (!t) { t = document.createElement('div'); t.className = 'bt'; b.appendChild(t); } t.textContent = ''; }; }
{ const _u = wzHud.update; wzHud.update = function (dt) { _u.call(wzHud, dt); const B = wzHud.bossU; if (!B || B.kind !== 'sovereign') return; const m = WZ.m, st = m && m.stagT > 0;
  wzHud.q('.boss .bs i').style.width = clamp(B.sh / B.maxSh, 0, 1) * 100 + '%'; const t = wzHud.q('.boss .bt'); t.classList.toggle('go', !!st); t.textContent = st ? 'STAGGERED · DOUBLE DAMAGE' : WZ.sovWard ? 'WARDED · BREAK THE SENTINELS' : ''; }; }
// a mission picked over another drops the old one's boss bar, queued radio and hazards
{ const _s = wzStartMission; wzStartMission = function (i, replay = false) { if (WZ.staging && !replay) return; if (replay || WZ.m) { WZ.radio.length = 0; WZ.radioCur = null; wzHud.radio(null); try { speechSynthesis.cancel(); } catch (e) { /* no voices */ } } wzHud.boss(null); wzTeleClear(); return _s(i, replay); }; }
{ const _e = wzEnter; wzEnter = function () { $('toast').classList.remove('show'); _e(); }; }

// ---------------------------------------------------------------- telegraphed hazards: marked circles, light pillars, a wave to jump
const WZ_TELE = [], WZ_WAVES = [], WZ_PILLARS = [];
const _teleGeo = { ring: new THREE.RingGeometry(0.93, 1, 56), disc: new THREE.CircleGeometry(1, 48), wave: new THREE.CylinderGeometry(1, 1, 1, 72, 1, true), beam: new THREE.CylinderGeometry(1, 1, 1, 24, 1, true) };
_teleGeo.ring.rotateX(-Math.PI / 2); _teleGeo.disc.rotateX(-Math.PI / 2); _teleGeo.wave.translate(0, 0.5, 0); _teleGeo.beam.translate(0, 0.5, 0);
const _teleMat = (r, g, b, o) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
function wzTele(p, r, dur, fire) {
  const g = new THREE.Group(), ring = new THREE.Mesh(_teleGeo.ring, _teleMat(3, 1.1, 0.25, 0.95)), disc = new THREE.Mesh(_teleGeo.disc, _teleMat(2.2, 0.6, 0.12, 0.4)); ring.scale.setScalar(r); disc.scale.setScalar(0.01);
  g.add(ring, disc); g.position.set(p.x, groundAt(p.x, p.z, p.y + 1.5) + 0.1, p.z); scene.add(g); WZ_TELE.push({ g, ring, disc, r, t: 0, dur, fire });
}
function wzPillar(p, r, dmg, by) {
  const at = p.clone(), m = new THREE.Mesh(_teleGeo.beam, _teleMat(3, 2.3, 1, 0.85)); m.position.copy(at); m.scale.set(r * 0.8, 40, r * 0.8); scene.add(m); WZ_PILLARS.push({ m, r, t: 0 });
  wzBoom(at.clone().setY(at.y + 0.6), 2.4, [3, 2.3, 1]); const d = Math.hypot(player.pos.x - at.x, player.pos.z - at.z); if (d < r + 0.3 && player.pos.y < at.y + 4 && !WZ.dead && WZ.t - (WZ.pillarHit ?? -9) > 0.5) { WZ.pillarHit = WZ.t; wzHurt(dmg, 'plasma', at, by); } // overlapping pillars count once
}
function wzWave(p, rMax, speed, dmg, by) { const m = new THREE.Mesh(_teleGeo.wave, _teleMat(3, 2.2, 0.8, 0.7)); m.position.copy(p); m.scale.set(1, 0.9, 1); scene.add(m); WZ_WAVES.push({ m, r: 1, rMax, speed, dmg, by, hit: false }); }
function wzTeleClear() { for (const L of [WZ_TELE, WZ_WAVES, WZ_PILLARS]) { for (const x of L) { const o = x.g || x.m; scene.remove(o); o.traverse((k) => k.material && k.material.dispose()); } L.length = 0; } }
const _teleDrop = (L, i) => { const o = L[i].g || L[i].m; scene.remove(o); o.traverse((k) => k.material && k.material.dispose()); L.splice(i, 1); };
WZ_SUBS.push((dt) => {
  for (let i = WZ_TELE.length - 1; i >= 0; i--) { const T = WZ_TELE[i]; T.t += dt; const k = Math.min(1, T.t / T.dur); T.disc.scale.setScalar(Math.max(0.01, T.r * k)); T.ring.material.opacity = 0.6 + 0.4 * Math.sin(T.t * (12 + k * 26)); if (k >= 1) { const at = T.g.position.clone(); _teleDrop(WZ_TELE, i); T.fire(at); } }
  for (let i = WZ_PILLARS.length - 1; i >= 0; i--) { const P = WZ_PILLARS[i]; P.t += dt; const k = 1 - P.t / 0.55; if (k <= 0) { _teleDrop(WZ_PILLARS, i); continue; } P.m.scale.x = P.m.scale.z = P.r * 0.8 * k; P.m.material.opacity = 0.85 * k; }
  for (let i = WZ_WAVES.length - 1; i >= 0; i--) { const W = WZ_WAVES[i]; W.r += W.speed * dt; if (W.r > W.rMax) { _teleDrop(WZ_WAVES, i); continue; } const f = 1 - W.r / W.rMax; W.m.scale.set(W.r, 0.35 + 0.75 * f, W.r); W.m.material.opacity = 0.2 + 0.6 * f;
    const d = Math.hypot(player.pos.x - W.m.position.x, player.pos.z - W.m.position.z); // jump it, or be thrown by it
    if (!W.hit && Math.abs(d - W.r) < 0.7 + W.speed * dt) { if (player.pos.y < W.m.position.y + 0.8 && !WZ.dead) { W.hit = true; wzHurt(W.dmg, 'explosive', W.m.position, W.by); player.vy = 7; } } }
});
{ const _x = wzExit; wzExit = function () { _x(); wzTeleClear(); wzHud.boss(null); }; }

// ---------------------------------------------------------------- the Sovereign: hands of light, wards you can see, the last phase aloft
const WZ_SOV = { orbs: null, links: [] };
WZ_SUBS.push((dt) => {
  const m = WZ.m, B = m && m.boss && m.boss.kind === 'sovereign' && !m.boss.dead ? m.boss : null, S = WZ_SOV;
  if (!S.orbs) { if (!B) return; S.orbs = [0, 1].map(() => { const o = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 2), _teleMat(3, 2.3, 1, 0.95)); scene.add(o); return o; }); S.links = [0, 1, 2, 3, 4, 5].map(() => { const l = new THREE.Mesh(_teleGeo.beam, _teleMat(2.4, 1.9, 0.9, 0.5)); l.visible = false; scene.add(l); return l; }); }
  for (const o of S.orbs) o.visible = !!B; for (const l of S.links) l.visible = false; if (!B) return;
  const R = B.rig, stag = m.stagT > 0, cast = Math.max(0, m.castT || 0);
  if (stag) { R.torso.rotation.x = 0.75; R.head.rotation.x = 0.4; R.sL.rotation.set(-0.5, 0, 0.1); R.sR.rotation.set(-0.5, 0, -0.1); R.eL.rotation.x = R.eR.rotation.x = -0.2; R.hips.position.y = 0.6; R.tL.rotation.x = -1.5; R.kL.rotation.x = 1.6; R.tR.rotation.x = 0.1; R.kR.rotation.x = 1.4; }
  else if (cast > 0) { R.sL.rotation.set(-2.5, 0, 0.5); R.sR.rotation.set(-2.5, 0, -0.5); R.eL.rotation.x = R.eR.rotation.x = -0.35; R.head.rotation.x = -0.25; }
  else { const b = Math.sin(WZ.t * 1.8) * 0.06; R.sR.rotation.set(-1.35 + b, 0, -0.12); R.eR.rotation.x = -0.35; R.sL.rotation.set(-0.35 - b, 0, 0.42); R.eL.rotation.x = -0.7; }
  if (m.bph === 3 && !stag) { m.lift = lerp(m.lift || 0, 1.1 + Math.sin(WZ.t * 1.6) * 0.18, Math.min(1, dt * 1.5)); R.root.position.y += m.lift; R.tL.rotation.x = 0.12; R.tR.rotation.x = 0.2; R.kL.rotation.x = 0.35; R.kR.rotation.x = 0.5; if (rand() < dt * 30) wzEmit('add', _ra.set(B.pos.x + rr(-0.6, 0.6), B.pos.y + 0.2, B.pos.z + rr(-0.6, 0.6)), _rb.set(0, rr(0.8, 2), 0), 0.7, 0.12, [3, 2.2, 0.9], { grow: 0.3 }); } else m.lift = 0;
  R.root.updateMatrixWorld(true); [R.eL, R.eR].forEach((e, i) => { const o = S.orbs[i]; e.localToWorld(o.position.set(0, -0.42, 0.03)); o.scale.setScalar(stag ? 0.3 : 0.75 + cast * 1.2 + Math.sin(WZ.t * 14 + i * 2) * 0.12); });
  if (WZ.sovWard) { let n = 0; const a = _ra.set(B.pos.x, B.pos.y + 1.7, B.pos.z); for (const u of m.sentinels) { if (u.dead || n >= S.links.length) continue; const l = S.links[n++], b = _rb.set(u.pos.x, u.pos.y + 1.6, u.pos.z), d = a.distanceTo(b); l.visible = true; l.position.copy(a); l.scale.set(0.035, d, 0.035); l.quaternion.setFromUnitVectors(_pv.set(0, 1, 0), _pc.copy(b).sub(a).normalize()); } }
});
{ const _x = wzExit; wzExit = function () { _x(); if (WZ_SOV.orbs) for (const o of [...WZ_SOV.orbs, ...WZ_SOV.links]) o.visible = false; }; }
{ const _d = wzDamage; wzDamage = function (u, amt, info = {}) { return _d(u, u && u.kind === 'sovereign' && WZ.m && WZ.m.stagT > 0 ? amt * 2 : amt, info); }; }
setTimeout(() => { if (window.__game && window.__game._wz) { const _w = window.__game._wz; window.__game._wz = () => ({ ..._w(), WZ_BAKE, WZ_FAR, WZ_TELE, WZ_WAVES, WZ_SOV, wzWave, wzTele }); } }, 0);
