// Open-source pass: Rocketbox civilians, WeedsJS ground cover, a thinned CC0 splat backdrop,
// Quaternius form clips, mesh-cut droid pieces, and a lighter default picture.
const CWOPEN = { folk: [], mix: [], flora: null, splat: null, ready: 0 };
const cwBytes = cls => { const el = document.querySelector('.' + cls); if (!el) return null; const u = Uint8Array.from(atob(el.textContent.trim()), c => c.charCodeAt(0)); el.remove(); return u; };
function cwForms() {
  const el = document.querySelector('.forms'); if (!el || typeof CL === 'undefined') return;
  const F = JSON.parse(el.textContent); el.remove();
  const clip = keys => keys.map(([t, p]) => [t, p]);
  if (F.djem) { CL.cwDjem = clip(F.djem); CL.cwSoresu = clip(F.soresu); CL.cwDjemIdle = clip(F.djemIdle || []); CL.cwSoresuIdle = clip(F.soresuIdle || []); }
}
function cwFormClip(name) {
  if (!bodyA || bodyA !== (typeof bodyA !== 'undefined' ? bodyA : null)) return name;
  const jedi = typeof cwHero === 'function' ? cwHero() : 'anakin';
  if (!['swing', 'hookR', 'slam', 'upper', 'thrust'].includes(name)) return name;
  return jedi === 'obiwan' ? 'cwSoresu' : 'cwDjem';
}
{
  const play0 = Actor.prototype.play;
  Actor.prototype.play = function (clip, dur, o) {
    if (this === bodyA && CL.cwDjem) clip = cwFormClip(clip);
    return play0.call(this, clip, dur, o);
  };
}
function cwLoader() {
  const l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder); return l;
}
function cwParse(loader, bytes) {
  return new Promise((ok, bad) => loader.parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '', ok, bad));
}
async function cwFolkLoad() {
  const loader = cwLoader();
  const animU = cwBytes('rbanim'); if (!animU) return;
  const anim = await cwParse(loader, animU);
  const clips = {}; for (const c of anim.animations) clips[c.name] = c;
  const ids = ['fa1', 'fa6', 'ma1', 'ma11', 'ma16'];
  const models = [];
  for (const id of ids) { const u = cwBytes(id); if (u) models.push(await cwParse(loader, u)); }
  CWOPEN.models = models; CWOPEN.clips = clips;
}
function cwFolkClear() {
  for (const f of CWOPEN.folk) { scene.remove(f.g); f.mixer && f.mixer.stopAllAction(); }
  CWOPEN.folk.length = 0; CWOPEN.mix.length = 0;
}
function cwFolkPlace() {
  cwFolkClear();
  if (!CWOPEN.models || !CWOPEN.models.length) return;
  const spots = W
    ? [[-8, -46, 0.4], [9, -44, -0.5], [-11, -40, 1.1], [12, -38, -1.2], [0, -50, 3.1]]
    : [[-16, 128, 0.6], [16, 132, -0.4], [-18, 142, 1.2], [18, 148, -1.0], [-14, 156, 0.2], [15, 160, 2.6]];
  spots.forEach((s, i) => {
    const src = CWOPEN.models[i % CWOPEN.models.length];
    const g = cloneSkinned(src.scene);
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
    const x = (W ? W.ox : 0) + s[0], z = s[1];
    g.position.set(x, H(x, z), z); g.rotation.y = s[2]; g.scale.setScalar(1);
    scene.add(g);
    const mixer = new THREE.AnimationMixer(g);
    const clip = CWOPEN.clips[i % 2 ? 'idle_look_around' : 'talk'] || CWOPEN.clips.idle || Object.values(CWOPEN.clips)[0];
    if (clip) { const a = mixer.clipAction(clip); a.play(); }
    CWOPEN.folk.push({ g, mixer }); CWOPEN.mix.push(mixer);
  });
}
function cwFloraLoad() {
  const u = cwBytes('flora'); if (!u) return null;
  const hl = new DataView(u.buffer, u.byteOffset, u.byteLength).getUint32(4, true);
  const head = JSON.parse(new TextDecoder().decode(u.subarray(8, 8 + hl)));
  const base = 8 + hl, geos = {};
  for (const p of head.parts) {
    const dv = new DataView(u.buffer, u.byteOffset + base + p.off);
    let o = 0; const pos = new Float32Array(p.nv * 3), nrm = new Float32Array(p.nv * 3), col = new Float32Array(p.nv * 3), idx = new Uint32Array(p.ni);
    for (let i = 0; i < pos.length; i++) { pos[i] = dv.getFloat32(o, true); o += 4; }
    for (let i = 0; i < nrm.length; i++) { nrm[i] = dv.getFloat32(o, true); o += 4; }
    for (let i = 0; i < col.length; i++) { col[i] = dv.getFloat32(o, true); o += 4; }
    for (let i = 0; i < idx.length; i++) { idx[i] = dv.getUint32(o, true); o += 4; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    geos[p.name] = g;
  }
  return geos;
}
function cwFloraPlace() {
  if (CWOPEN.flora) { scene.remove(CWOPEN.flora); CWOPEN.flora = null; }
  const geos = CWOPEN.geos; if (!geos) return;
  const fel = W && W.id === 1, christ = !W || (W && (W.id === 4 || W.n === 'Christophsis')), ringo = W && W.id === 3;
  if (!fel && !christ && !ringo) return;
  const group = new THREE.Group(); CWOPEN.flora = group; scene.add(group);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .86, metalness: 0 });
  const plant = (name, n, tint) => {
    const geo = geos[name]; if (!geo) return;
    const mesh = new THREE.InstancedMesh(geo, mat, n); mesh.frustumCulled = false; mesh.receiveShadow = true;
    const R = seeded(fel ? 19 : ringo ? 23 : 11);
    for (let i = 0; i < n; i++) {
      const x = (W ? W.ox : 0) + (R() - .5) * (fel ? 36 : 22), z = fel ? -8 + R() * 90 : ringo ? -40 + R() * 40 : 10 + R() * 70;
      const s = (fel ? 1.15 : .7) + R() * (fel ? .9 : .45);
      mesh.setMatrixAt(i, M4.compose(V3(x, H(x, z), z), QE.setFromEuler(EUL.set(0, R() * 6.2, 0)), V3(s, s, s)));
    }
    if (tint) mesh.material = mat;
    group.add(mesh);
  };
  if (fel) { plant('royalFern', touchOn ? 18 : 36); plant('ostrichFern', touchOn ? 16 : 32); plant('bracken', touchOn ? 20 : 40); plant('sedge', 24); plant('painterly', touchOn ? 40 : 80); }
  else { plant('wallFern', touchOn ? 16 : 28); plant('ivy', touchOn ? 8 : 14); plant('sedge', 18); }
}
function cwSplatLoad() {
  const u = cwBytes('splat'); if (!u) return;
  const n = new DataView(u.buffer, u.byteOffset, u.byteLength).getUint32(4, true);
  const dv = new DataView(u.buffer, u.byteOffset + 8);
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), siz = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const o = i * 56;
    pos[i * 3] = dv.getFloat32(o, true); pos[i * 3 + 1] = dv.getFloat32(o + 4, true); pos[i * 3 + 2] = dv.getFloat32(o + 8, true);
    const sx = dv.getFloat32(o + 12, true), sy = dv.getFloat32(o + 16, true);
    siz[i] = Math.max(.04, Math.min(1.8, (sx + sy) * 1.6));
    col[i * 3] = dv.getFloat32(o + 40, true); col[i * 3 + 1] = dv.getFloat32(o + 44, true); col[i * 3 + 2] = dv.getFloat32(o + 48, true);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aS', new THREE.BufferAttribute(siz, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, vertexColors: true,
    uniforms: { uK: { value: touchOn ? 90 : 140 } },
    vertexShader: 'attribute float aS; varying vec3 vC; uniform float uK; void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position, 1.); gl_PointSize = clamp(aS * uK / max(1., -mv.z), 2.0, 64.); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying vec3 vC; void main(){ vec2 p = gl_PointCoord * 2. - 1.; float d = dot(p, p); if (d > 1.) discard; gl_FragColor = vec4(vC, (1. - d) * .92); }'
  });
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false; pts.renderOrder = -2;
  CWOPEN.splatGeo = pts;
}
function cwSplatPlace() {
  if (CWOPEN.splat) { scene.remove(CWOPEN.splat); CWOPEN.splat = null; }
  if (!CWOPEN.splatGeo) return;
  const pts = CWOPEN.splatGeo.clone(); pts.material = CWOPEN.splatGeo.material;
  const ox = W ? W.ox : 0;
  // Distant backdrop, scaled up from the shrine scan so it reads as a far skyline rather than a prop.
  pts.position.set(ox + 8, 22, W ? 78 : 96); pts.scale.setScalar(4.2); pts.rotation.y = .55;
  scene.add(pts); CWOPEN.splat = pts;
}
function cwWorld() { cwFolkPlace(); cwFloraPlace(); cwSplatPlace(); }
function cwOpenTick(dt) {
  for (const m of CWOPEN.mix) m.update(Math.min(dt, .05));
  if (bodyA && CL.cwDjemIdle && !bodyA.act && bodyA.cwKind && (bodyA.cwKind === 'anakin' || bodyA.cwKind === 'obiwan')) {
    const idle = bodyA.cwKind === 'obiwan' ? CL.cwSoresuIdle : CL.cwDjemIdle;
    if (idle && idle.length) { const u = (G.t * .35) % 1; let i = 0; while (i < idle.length - 2 && u > idle[i + 1][0]) i++; bodyA.poses.push([idle[i][1], .28]); }
  }
}
async function cwOpenBoot() {
  if (typeof cwM2MLoad === 'function') cwM2MLoad();
  if (typeof cwHeroLoad === 'function') await cwHeroLoad();
  if (typeof cwDressLook === 'function') cwDressLook();
  cwForms();
  await MeshoptDecoder.ready;
  CWOPEN.geos = cwFloraLoad();
  cwSplatLoad();
  try { await cwFolkLoad(); } catch (e) { console.warn('civilians', e); }
  CWOPEN.ready = 1;
  const b0 = begin; begin = function (cont) { const r = b0(cont); cwWorld(); return r; };
  const w0 = warBegin; warBegin = function (id) { const r = w0(id); cwWorld(); return r; };
  const t0 = title; title = function () { cwFolkClear(); if (CWOPEN.flora) { scene.remove(CWOPEN.flora); CWOPEN.flora = null; } if (CWOPEN.splat) { scene.remove(CWOPEN.splat); CWOPEN.splat = null; } return t0(); };
}
// Mesh-cut: split the dead droid's own skinned triangles into rigid chunks.
function cwCutMesh(f) {
  const A = f.A, root = A && A.cwRoot; if (!root || !root.geometry || !root.isSkinnedMesh) return false;
  const geo = root.geometry, pos = geo.attributes.position, si = geo.attributes.skinIndex, sw = geo.attributes.skinWeight, idx = geo.index;
  if (!pos || !si || !idx) return false;
  root.updateMatrixWorld(true);
  const groups = [[], [], [], [], [], []]; // torso, armL, armR, legL, legR, head
  const boneGroup = bi => {
    const n = A.names[bi] || '';
    if (n === 'head' || n === 'neck') return 5;
    if (n.endsWith('L') && (n.startsWith('ua') || n.startsWith('fa') || n.startsWith('hd'))) return 1;
    if (n.endsWith('R') && (n.startsWith('ua') || n.startsWith('fa') || n.startsWith('hd'))) return 2;
    if (n.endsWith('L') && (n.startsWith('th') || n.startsWith('sh') || n.startsWith('ft'))) return 3;
    if (n.endsWith('R') && (n.startsWith('th') || n.startsWith('sh') || n.startsWith('ft'))) return 4;
    return 0;
  };
  const v = new THREE.Vector3();
  for (let i = 0; i < idx.count; i += 3) {
    const ia = idx.getX(i), ib = idx.getX(i + 1), ic = idx.getX(i + 2);
    let best = 0, bw = -1;
    for (const vi of [ia, ib, ic]) for (let k = 0; k < 4; k++) { const w = sw.getComponent(vi, k); if (w > bw) { bw = w; best = si.getComponent(vi, k); } }
    groups[boneGroup(best)].push(ia, ib, ic);
  }
  f.cwBits = [];
  const mats = Array.isArray(root.material) ? root.material : [root.material];
  groups.forEach((tris, gi) => {
    if (tris.length < 9) return;
    const map = new Map(), P = [], N = [], I = [];
    const nrm = geo.attributes.normal;
    for (const vi of tris) {
      let ni = map.get(vi);
      if (ni === undefined) {
        ni = P.length / 3; map.set(vi, ni);
        v.fromBufferAttribute(pos, vi); root.localToWorld ? v.applyMatrix4(root.matrixWorld) : 0;
        // skinned position
        const sk = new THREE.Vector3(); root.applyBoneTransform(vi, sk);
        sk.applyMatrix4(root.matrixWorld);
        P.push(sk.x, sk.y, sk.z);
        if (nrm) N.push(nrm.getX(vi), nrm.getY(vi), nrm.getZ(vi));
      }
      I.push(ni);
    }
    if (P.length < 9) return;
    let cx = 0, cy = 0, cz = 0; for (let i = 0; i < P.length; i += 3) { cx += P[i]; cy += P[i + 1]; cz += P[i + 2]; }
    const nv = P.length / 3; cx /= nv; cy /= nv; cz /= nv;
    for (let i = 0; i < P.length; i += 3) { P[i] -= cx; P[i + 1] -= cy; P[i + 2] -= cz; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    if (N.length) g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); else g.computeVertexNormals();
    g.setIndex(I);
    const m = new THREE.Mesh(g, mats[Math.min(gi, mats.length - 1)] || mats[0]); m.castShadow = true; scene.add(m);
    const body = RW.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(cx, cy, cz).setLinvel((Math.random() - .5) * 3.2, 2.2 + Math.random() * 2, (Math.random() - .5) * 3.2).setAngvel({ x: Math.random() * 5, y: Math.random() * 5, z: Math.random() * 5 }));
    RW.createCollider(RAPIER.ColliderDesc.ball(.16 + gi * .01).setDensity(.7), body);
    f.cwBits.push({ m, body });
  });
  return f.cwBits.length > 0;
}
