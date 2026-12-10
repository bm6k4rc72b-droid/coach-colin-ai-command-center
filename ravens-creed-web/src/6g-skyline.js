// ===== Sólvangr, the Drowned City of Light: an original skyline across the fjord from Valdrheim. Slender spires rise
// out of the sea, banded with lit windows, some of them broken; glowing ring-roads circle them and arched bridges of
// light join them, and a luminous causeway sweeps out over the water towards them. Spirit-lights drift up from the
// water and through the town, brightest at dusk and night, and the windows' light lies in streaks on the sea. It is
// scenery (not walkable): one merged mesh for the spires, one for the light, one Points cloud. =====
const SOLVANGR = { centre: new THREE.Vector3(30, 0, 450), spires: [], stone: null, glow: null, reflect: null, motes: null, mv: null, k: 0 };
function skyCanvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function buildSolvangr() {
  const C = SOLVANGR.centre, lite = IS_TOUCH || LITE;
  // window bands: rows of lit cells, mostly warm gold with some cold cyan, some rows dark
  const win = skyCanvas(64, 256, (x, w, h) => {
    x.fillStyle = '#000'; x.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 8) {
      const row = rand(); if (row < 0.25) continue;
      const cyan = rand() < 0.25;
      for (let i = 0; i < w; i += 4) { if (rand() < 0.35) continue; const a = 0.35 + rand() * 0.65; x.fillStyle = cyan ? `rgba(120,230,255,${a})` : `rgba(255,${190 + rand() * 40 | 0},110,${a})`; x.fillRect(i + 1, y + 2, 2, 4); }
      if (rand() < 0.15) { x.fillStyle = 'rgba(150,240,255,0.9)'; x.fillRect(0, y + 6, w, 1); }
    }
  });
  win.wrapS = win.wrapT = THREE.RepeatWrapping; win.colorSpace = THREE.SRGBColorSpace;
  const ribs = skyCanvas(64, 64, (x, w, h) => { const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, '#59646f'); g.addColorStop(0.5, '#8f9aa5'); g.addColorStop(1, '#59646f'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(20,26,34,0.55)'; for (let i = 0; i < w; i += 8) x.fillRect(i, 0, 1, h); });
  ribs.wrapS = ribs.wrapT = THREE.RepeatWrapping;
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x46505c, map: ribs, roughness: 0.38, metalness: 0.55, emissive: 0xffffff, emissiveMap: win, emissiveIntensity: 0.6 });
  const glowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.45, 1.15, 1.45), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
  const spires = [], glows = [];
  const N = lite ? 26 : 44;
  for (let i = 0; i < N; i++) {
    const a = rand() * Math.PI * 2, d = Math.sqrt(rand()), x = C.x + Math.cos(a) * d * 300, z = C.z + Math.sin(a) * d * 95;
    const core = 1 - d, h = 55 + core * 210 + rr(-20, 30), r = 5 + core * 9 + rr(0, 4), style = rand(), broken = rand() < 0.22 && h < 200;
    // lathe profile: a flared base under the waterline, a long taper, a bulb or a needle crown
    const pts = [], top = broken ? h * rr(0.55, 0.8) : h;
    for (let k = 0; k <= 18; k++) {
      const t = k / 18, y = -6 + t * (top + 6);
      let rad = r * (1.35 - 0.95 * Math.pow(t, 0.7));
      if (style < 0.4) rad += r * 0.55 * Math.exp(-Math.pow((t - 0.72) / 0.07, 2)); // a bulb
      else if (style < 0.7) rad *= t > 0.5 ? 0.75 + 0.25 * Math.cos(t * 40) * 0.5 + 0.12 : 1; // stepped tiers
      if (!broken && t > 0.94) rad *= (1 - t) / 0.06 * 0.8 + 0.05; // needle
      pts.push(new THREE.Vector2(Math.max(0.15, rad), y));
    }
    if (broken) pts.push(new THREE.Vector2(0.1, top + rr(1, 4)));
    const g = new THREE.LatheGeometry(pts, lite ? 8 : 12); g.translate(x, 0, z);
    const uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * 4, uv.getY(k) * top / 14);
    spires.push(g); SOLVANGR.spires.push({ x, z, h: top, r });
    // ring-roads around the taller spires
    if (h > 120) for (const f of rand() < 0.5 ? [0.32] : [0.28, 0.55]) { const tg = new THREE.TorusGeometry(r * 2.3 + rr(2, 8), 0.45, 4, lite ? 24 : 40); tg.rotateX(Math.PI / 2); tg.translate(x, top * f, z); glows.push(tg); }
  }
  // bridges of light between near neighbours, arching up between them
  const S = SOLVANGR.spires;
  for (let i = 0; i < S.length; i++) {
    let best = null, bd = 1e9; for (let j = 0; j < S.length; j++) { if (i === j) continue; const dd = Math.hypot(S[i].x - S[j].x, S[i].z - S[j].z); if (dd > 25 && dd < bd) { bd = dd; best = S[j]; } }
    if (!best || bd > 120 || rand() < 0.35) continue;
    const y = Math.min(S[i].h, best.h) * rr(0.25, 0.6), a = new THREE.Vector3(S[i].x, y, S[i].z), b = new THREE.Vector3(best.x, y * rr(0.85, 1.1), best.z);
    const m = a.clone().lerp(b, 0.5); m.y += bd * 0.18;
    glows.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a, m, b]), 20, 0.55, 4, false));
  }
  // the causeway: a sweep of light from the harbour out across the water
  const cw = new THREE.CatmullRomCurve3([new THREE.Vector3(-45, 3, 215), new THREE.Vector3(-32, 12, 275), new THREE.Vector3(-8, 28, 340), new THREE.Vector3(C.x - 10, 48, C.z - 70)]);
  glows.push(new THREE.TubeGeometry(cw, 60, 0.7, 5, false));
  for (const s of [-1, 1]) { const off = cw.getPoints(60).map((p) => p.clone().add(new THREE.Vector3(s * 3, -0.9, 0))); glows.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(off), 60, 0.22, 4, false)); }
  for (const g of glows) g.deleteAttribute('uv');
  const sm = new THREE.Mesh(mergeGeometries(spires, false), stoneMat); sm.frustumCulled = false; scene.add(sm);
  const gm = new THREE.Mesh(mergeGeometries(glows.map((g) => (g.index ? g.toNonIndexed() : g)), false), glowMat); gm.frustumCulled = false; gm.renderOrder = 2; scene.add(gm);
  SOLVANGR.stone = stoneMat; SOLVANGR.glow = glowMat;
  // window light lying on the sea in long streaks towards the shore
  const streak = skyCanvas(16, 128, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,210,140,0)'); g.addColorStop(0.15, 'rgba(255,210,140,0.9)'); g.addColorStop(1, 'rgba(120,220,255,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); });
  const refl = [];
  for (const s of S) if (s.h > 90) { const p = new THREE.PlaneGeometry(s.r * 0.9, 50 + s.h * 0.35); p.rotateX(-Math.PI / 2); p.translate(s.x, 0.08, s.z - 25 - s.h * 0.17); refl.push(p); }
  if (refl.length) { const rm = new THREE.MeshBasicMaterial({ map: streak, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }); const r = new THREE.Mesh(mergeGeometries(refl, false), rm); r.renderOrder = 1; scene.add(r); SOLVANGR.reflect = rm; }
  // spirit-lights: half over the water towards the city, half drifting through Valdrheim
  const M = lite ? 260 : 700, pos = new Float32Array(M * 3), col = new Float32Array(M * 3), mv = [];
  const pal = [[0.55, 1, 0.75], [0.5, 0.9, 1], [1, 0.85, 0.45], [0.8, 0.65, 1]];
  for (let i = 0; i < M; i++) { const town = i % 2 === 0; mv.push({ town, sp: rr(0.4, 1.4), ph: rand() * 10, top: town ? rr(10, 26) : rr(30, 120) }); spawnMote(i, pos, mv[i], true); const c = pick(pal); col.set(c, i * 3); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); pg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const dot = skyCanvas(32, 32, (x) => { const g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); });
  const pm = new THREE.PointsMaterial({ size: 0.9, map: dot, vertexColors: true, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true });
  const pts = new THREE.Points(pg, pm); pts.frustumCulled = false; scene.add(pts); SOLVANGR.motes = pts; SOLVANGR.mv = mv;
}
function spawnMote(i, pos, m, any) {
  let x, z, y;
  if (m.town) { x = rr(-40, 150); z = rr(-90, 150); y = groundAt(x, z, 99) + (any ? rr(0, m.top) : rr(-1, 1)); m.base = y - (any ? rand() * m.top : 0); }
  else { const C = SOLVANGR.centre; x = rr(-120, 220); z = rr(150, C.z + 40); y = any ? rr(0, m.top) : rr(0, 2); m.base = 0; }
  m.x = x; m.z = z; pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
}
function updateSolvangr(dt) {
  if (!SOLVANGR.stone) return;
  const night = clamp(1 - ENV.daylight * 1.15, 0, 1), dusk = smooth(0.15, 0.6, 1 - ENV.daylight);
  SOLVANGR.stone.emissiveIntensity = 0.5 + night * 2.4;
  SOLVANGR.glow.opacity = 0.35 + dusk * 0.6; if (SOLVANGR.reflect) SOLVANGR.reflect.opacity = 0.12 + night * 0.55;
  const P = SOLVANGR.motes, arr = P.geometry.attributes.position.array, t = COMBAT.now || TIME;
  P.material.opacity = 0.35 + dusk * 0.6; P.material.size = 1.0 + dusk * 0.9;
  for (let i = 0; i < SOLVANGR.mv.length; i++) {
    const m = SOLVANGR.mv[i], k = i * 3;
    arr[k + 1] += m.sp * dt * (m.town ? 0.6 : 2.2);
    arr[k] = m.x + Math.sin(t * 0.4 + m.ph) * (m.town ? 1.2 : 4); arr[k + 2] = m.z + Math.cos(t * 0.33 + m.ph * 1.7) * (m.town ? 1.2 : 4);
    if (arr[k + 1] > m.base + m.top) spawnMote(i, arr, m, false);
  }
  P.geometry.attributes.position.needsUpdate = true;
}
const _buildCitySolv = buildCity;
buildCity = function () { _buildCitySolv(); try { buildSolvangr(); } catch (e) { console.warn('Solvangr skyline', e); } };
const _updHudSolv = updateCombatHud;
updateCombatHud = function (dt) { _updHudSolv(dt); updateSolvangr(dt); };
setTimeout(() => { if (window.__game) window.__game._sol = () => SOLVANGR; }, 0);
