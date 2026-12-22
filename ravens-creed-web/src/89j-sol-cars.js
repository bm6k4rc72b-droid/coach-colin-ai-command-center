// ===== Solmar's traffic: eight Blender-built cars and a speedboat drawn as instances (paint with clear coat, glass you
// can see the seats through, wheels that spin and steer, working brake lights), a driving model with grip, drift, weight
// and a handbrake, tyre smoke and skid marks, drivers who obey the lights, wrecks that jump, and a car radio. =====
const SOLCAR = {
  sedan: { len: 4.75, r: 0.335, zr: -1.42, zf: 1.42, top: 1.45, tr: 0.791 }, sport: { len: 4.45, r: 0.345, zr: -1.32, zf: 1.36, top: 1.27, tr: 0.808 }, super: { len: 4.55, r: 0.33, zr: -1.36, zf: 1.42, top: 1.13, tr: 0.851 }, muscle: { len: 4.85, r: 0.355, zr: -1.38, zf: 1.5, top: 1.36, tr: 0.826 },
  suv: { len: 4.95, r: 0.395, zr: -1.45, zf: 1.5, top: 1.82, tr: 0.851 }, pickup: { len: 5.6, r: 0.41, zr: -1.75, zf: 1.85, top: 1.83, tr: 0.86 }, van: { len: 5.4, r: 0.36, zr: -1.75, zf: 1.8, top: 2.18, tr: 0.86 }, cabrio: { len: 4.5, r: 0.34, zr: -1.34, zf: 1.38, top: 1.32, tr: 0.8 },
};
// makes that exist nowhere but Solmar. grip: how hard the tyres hold; wh: which wheel
const _sc = (kit, name, maxV, acc, hp, grip, wh, x = {}) => ({ kit, kind: 'car', len: SOLCAR[kit].len, rot: 0, name, maxV, acc, hp, grip, wh, ...x });
Object.assign(VSPEC, {
  sSedan: _sc('sedan', 'Marlow Regent', 42, 11, 240, 8.5, 'five'), sTaxi: _sc('sedan', 'Coral Cab', 42, 11, 260, 8, 'steel', { taxi: true, tintRGB: [0.95, 0.6, 0.04] }), sSport: _sc('sport', 'Vento Corsa', 56, 17, 230, 10.5, 'sport'), sSuper: _sc('super', 'Astrale Zenit', 68, 23, 220, 12.5, 'sport'), sMuscle: _sc('muscle', 'Bronco Bay 427', 56, 19, 280, 6.8, 'five'),
  sSuv: _sc('suv', 'Harrow Summit', 43, 12, 360, 7.5, 'five'), sPickup: _sc('pickup', 'Harrow Mule', 40, 11, 380, 7, 'steel'), sVan: _sc('van', 'Pelican Hauler', 34, 8.5, 340, 6.5, 'steel'), sCabrio: _sc('cabrio', 'Vento Brisa', 53, 15.5, 220, 10, 'sport', { open: true }),
  sPolice: _sc('sedan', 'SMPD cruiser', 54, 17, 380, 10, 'steel', { bar: true, siren: true, livery: 1, tintRGB: [0.02, 0.025, 0.035] }), sFbi: _sc('suv', 'federal SUV', 54, 17, 480, 9.5, 'five', { bar: true, siren: true, tintRGB: [0.012, 0.012, 0.014] }), sArmy: _sc('pickup', 'army truck', 44, 13, 760, 8, 'steel', { siren: true, tintRGB: [0.09, 0.1, 0.05] }),
  sBoat: { kit: 'boat', kind: 'car', boat: true, len: 8, rot: 0, name: 'Marlin 28 speedboat', maxV: 34, acc: 10, hp: 320, grip: 2.2, open: true, tintRGB: [0.85, 0.12, 0.1] },
});
const SOL_PAINTS = [[0.62, 0.62, 0.62], [0.02, 0.02, 0.025], [0.24, 0.25, 0.27], [0.45, 0.02, 0.02], [0.02, 0.07, 0.3], [0.7, 0.68, 0.6], [0.03, 0.16, 0.14], [0.55, 0.2, 0.02], [0.12, 0.28, 0.4], [0.3, 0.05, 0.2]], SOL_HOT = [[0.85, 0.05, 0.32], [0.0, 0.42, 0.5], [0.95, 0.42, 0.0], [0.72, 0.72, 0.74], [0.16, 0.03, 0.42], [0.55, 0.75, 0.02], [0.6, 0.0, 0.01]];
const SOL_MAP = { coupe: () => pick(['sSport', 'sSuper', 'sMuscle', 'sCabrio']), sedan: () => pick(['sSedan', 'sSedan', 'sSedan', 'sTaxi', 'sSuv', 'sSuv', 'sPickup', 'sVan', 'sMuscle']), police: () => 'sPolice', fbi: () => 'sFbi', army: () => 'sArmy' };
const _VehicleBase = Vehicle;
Vehicle = class extends _VehicleBase {
  constructor(type, x, z, yaw = 0, o = {}) {
    if (o.realm === 'solmar' && SOL_MAP[type]) { const t = SOL_MAP[type](); type = o.driver === 'ai' && t === 'sCabrio' ? 'sSport' : t; }
    super(type, x, z, yaw, o); const S = this.spec; if (!S.kit) return;
    this.g.clear(); this.lights = null; this.kit = true; this.H = S.boat ? 1.4 : SOLCAR[S.kit].top; this.lat = 0; this.yr = 0; this.spin = 0; this.st = 0; this.br = 0; this.bp = 0; this.lastYaw = yaw; this.lastV = 0; this.brake = false;
    if (!S.tintRGB) this.tintRGB = pick(['sSport', 'sSuper', 'sMuscle', 'sCabrio'].includes(type) ? SOL_HOT : SOL_PAINTS);
  }
  explode(by) { const was = this.dead; super.explode(by); if (this.kit && !was) { this.hop = { vy: 7.5, wx: rr(-1.6, 1.6), wz: rr(-2.2, 2.2), x: 0, z: 0 }; for (let i = 0; i < 26; i++) SMK.emit(this.pos.x + rr(-1.5, 1.5), this.pos.y + rr(0.5, 2), this.pos.z + rr(-1.5, 1.5), rr(-2, 2), rr(2, 6), rr(-2, 2), rr(1.6, 3), rr(1.5, 3.4), 0.05, 0.75); } }
};

// ---------------------------------------------------------------- smoke: soft points that grow, drift and fade
const SMK = { N: IS_TOUCH ? 160 : 420, i: 0, m: null, p: null, a: null, v: null };
SMK.emit = (x, y, z, vx, vy, vz, size, life, shade = 0.8, al = 0.35) => {
  if (!SMK.m) { const N = SMK.N, g = new THREE.BufferGeometry(); SMK.p = new Float32Array(N * 3); SMK.a = new Float32Array(N * 4); SMK.v = new Float32Array(N * 6); g.setAttribute('position', new THREE.BufferAttribute(SMK.p, 3)); g.setAttribute('aS', new THREE.BufferAttribute(SMK.a, 4));
    SMK.m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uH: { value: 600 }, uL: { value: 1 } }, vertexShader: 'attribute vec4 aS; varying vec3 vS; uniform float uH; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=aS.w>.001?min(aS.x*uH/max(.5,-p.z),420.):0.; vS=vec3(aS.y,aS.w,aS.x); }', fragmentShader: 'varying vec3 vS; uniform float uL; void main(){ vec2 q=gl_PointCoord-.5; float r=length(q)*2., n=sin(q.x*17.+vS.z*9.)*sin(q.y*13.+vS.z*5.)*.12; float a=smoothstep(1.,.15,r+n)*vS.y; if(a<.004) discard; gl_FragColor=vec4(vec3(vS.x*uL)*(1.1-.35*q.y),a); }' })); SMK.m.frustumCulled = false; SMK.m.renderOrder = 4; scene.add(SMK.m); }
  const i = SMK.i = (SMK.i + 1) % SMK.N; SMK.p.set([x, y, z], i * 3); SMK.a.set([size, shade, life, al], i * 4); SMK.v.set([vx, vy, vz, life, size, al], i * 6);
};
function smkUpdate(dt) {
  if (!SMK.m) return; const { p, a, v, N } = SMK; for (let i = 0; i < N; i++) { const o = i * 6, q = i * 4; if (a[q + 3] <= 0) continue; a[q + 2] -= dt; const k = 1 - a[q + 2] / v[o + 3]; if (k >= 1) { a[q + 3] = 0; continue; } p[i * 3] += v[o] * dt; p[i * 3 + 1] += v[o + 1] * dt; p[i * 3 + 2] += v[o + 2] * dt; const d = Math.pow(0.35, dt); v[o] *= d; v[o + 1] *= d; v[o + 2] *= d; a[q] = v[o + 4] * (1 + k * 2.6); a[q + 3] = Math.max(1e-4, v[o + 5] * (1 - k) * Math.min(1, k * 9)); }
  SMK.m.geometry.attributes.position.needsUpdate = SMK.m.geometry.attributes.aS.needsUpdate = true; SMK.m.material.uniforms.uH.value = renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360)); SMK.m.material.uniforms.uL.value = 0.35 + 0.65 * ENV.daylight;
}
// ---------------------------------------------------------------- skid marks: a ring of quads laid along the rear tyres
const SKID = { N: 900, i: 0, m: null, last: new Map() };
function skid(v, side, x, z, on, al) {
  const key = v, L = SKID.last.get(key) || {}; if (!on) { L[side] = null; SKID.last.set(key, L); return; } const w = 0.12, px = Math.cos(v.yaw) * w, pz = -Math.sin(v.yaw) * w, y = v.pos.y + 0.025, P = L[side];
  if (P && Math.hypot(P.x - x, P.z - z) < 0.35) return; if (P && Math.hypot(P.x - x, P.z - z) < 4) {
    if (!SKID.m) { const g = new THREE.BufferGeometry(), idx = []; SKID.p = new Float32Array(SKID.N * 12); SKID.c = new Float32Array(SKID.N * 16); for (let i = 0; i < SKID.N; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3); g.setAttribute('position', new THREE.BufferAttribute(SKID.p, 3)); g.setAttribute('color', new THREE.BufferAttribute(SKID.c, 4)); g.setIndex(idx); SKID.m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); SKID.m.frustumCulled = false; scene.add(SKID.m); }
    const i = SKID.i = (SKID.i + 1) % SKID.N; SKID.p.set([P.x - P.px, y, P.z - P.pz, P.x + P.px, y, P.z + P.pz, x - px, y, z - pz, x + px, y, z + pz], i * 12); SKID.c.set([0.01, 0.01, 0.012, P.al, 0.01, 0.01, 0.012, P.al, 0.01, 0.01, 0.012, al, 0.01, 0.01, 0.012, al], i * 16); SKID.m.geometry.attributes.position.needsUpdate = SKID.m.geometry.attributes.color.needsUpdate = true; }
  L[side] = { x, z, px, pz, al }; SKID.last.set(key, L);
}

// ---------------------------------------------------------------- driving: grip, slip, weight
const _driveCarBase = driveCar;
driveCar = function (v, dt, I) {
  if (!v.kit) return _driveCarBase(v, dt, I);
  const S = v.spec, sp = Math.abs(v.v), hb = !!I.up && !S.boat; v.st += (clamp(I.s, -1, 1) - v.st) * Math.min(1, dt * (Math.abs(I.s) > 0.1 ? 5.5 : 8)); v.brake = (I.f < -0.1 && v.v > 0.5) || hb;
  const thr = Math.max(0, I.f), rev = Math.max(0, -I.f), pull = S.acc * (1 - Math.pow(Math.min(1, sp / S.maxV), 1.6));
  let a = 0; if (thr) a += v.v < -0.5 ? 26 * thr : pull * thr * (sp < 6 ? 1.15 : 1); if (rev) a -= v.v > 0.5 ? (S.boat ? 9 : 27) * rev : (v.v > -11 ? S.acc * 0.55 * rev : 0); if (hb) a -= Math.sign(v.v) * 9;
  v.v += a * dt; v.v -= v.v * (S.boat ? 0.28 : 0.055) * dt; if (!thr && !rev) v.v -= Math.sign(v.v) * Math.min(Math.abs(v.v), 2.6 * dt);
  const maxA = lerp(0.62, S.boat ? 0.3 : 0.1, Math.min(1, sp / 38)), wb = S.boat ? 5 : 2.8, want = v.v * Math.tan(v.st * maxA) / wb * (hb ? 1.7 : 1), lim = (S.grip * (hb ? 1.5 : 1.25)) / Math.max(4, sp), yr = clamp(want, -lim, lim); v.yr += (yr - v.yr) * Math.min(1, dt * (hb ? 7 : 9));
  // turning the car turns only the body: what the tyres cannot hold stays as sideways slip
  const dy = -v.yr * dt, c = Math.cos(dy), s = Math.sin(dy), lo = v.v, la = v.lat; v.yaw += dy; v.v = lo * c - la * s; v.lat = la * c + lo * s; // lat: + is the car's right
  const power = !S.boat && thr > 0.8 && sp > 7 && Math.abs(v.st) > 0.75 && S.grip < 9, hold = S.boat ? 1.3 : hb ? 1.1 : power ? 2.6 : clamp(S.grip * 0.95 - Math.abs(v.lat) * 0.35, 2.4, 12), l0 = v.lat; v.lat *= Math.exp(-hold * dt); v.v += Math.sign(v.v || 1) * (Math.abs(l0) - Math.abs(v.lat)) * (hb ? 0.15 : 0.42);
  v.drift = Math.abs(v.lat); v.burn = !S.boat && ((thr > 0.8 && sp < 7 && S.acc > 15) || (hb && sp > 4) || v.drift > 3.2 || (rev > 0.5 && v.v > 14)); v.roll = 0;
  if (I.up && S.boat) v.v *= 1 - dt;
};
const _moveCarBase = moveCar;
moveCar = function (v, dt) {
  if (!v.kit) return _moveCarBase(v, dt);
  if (v.driver !== 'player') v.lat *= Math.exp(-4 * dt); if (v.lat) { v.pos.x -= Math.cos(v.yaw) * v.lat * dt; v.pos.z += Math.sin(v.yaw) * v.lat * dt; }
  const before = v.v, y0 = v.pos.y; _moveCarBase(v, dt); if (before > 8 && v.v < before * 0.6) { v.lat *= 0.4; for (let i = 0; i < 6; i++) SMK.emit(v.pos.x + Math.sin(v.yaw) * v.spec.len * 0.5, v.pos.y + 0.6, v.pos.z + Math.cos(v.yaw) * v.spec.len * 0.5, rr(-2, 2), rr(0.5, 2), rr(-2, 2), 0.7, 1, 0.6, 0.3); }
  if (v.spec.boat) { const x0 = SOL.C.x + 264; if (v.pos.x < x0) { v.pos.x = x0; v.v *= Math.pow(0.05, dt); } v.pos.y = 0.12 + Math.sin(COMBAT.now * 1.4 + v.pos.z * 0.05) * 0.09 + clamp(v.v / 90, 0, 0.3); if (Math.abs(v.v) > 4) for (let i = 0; i < 2; i++) { const s = rr(-1, 1); SMK.emit(v.pos.x - Math.sin(v.yaw) * 4 + Math.cos(v.yaw) * s, 0.2, v.pos.z - Math.cos(v.yaw) * 4 - Math.sin(v.yaw) * s, rr(-1, 1) + Math.cos(v.yaw) * s * 3, rr(1, 2.5) * clamp(v.v / 18, 0.2, 1.3), rr(-1, 1) - Math.sin(v.yaw) * s * 3, 0.55, rr(0.5, 1.1), 1, 0.4); } }
};
// drivers stop for red and amber
const _trafficAIBase = trafficAI;
trafficAI = function (v, dt) {
  const n = solNode(v.ni, v.nj), v0 = v.v; _trafficAIBase(v, dt); if (!n || v.panic > 0 || solNode(v.ni, v.nj) !== n) return;
  const [ox, oz] = laneOff(...v.dir), d = (n.x + ox - v.pos.x) * v.dir[0] + (n.z + oz - v.pos.z) * v.dir[1], ax = v.dir[0] ? 0 : 1, len = v.spec.len * 0.5 + 12; if (d > len - 1.5 && d < len + 16 && solSignal(ax, v.ni, v.nj) !== 2) { const room = Math.max(0, d - len), tgt = room < 0.6 ? 0 : Math.sqrt(2 * 7 * room); if (v.v > tgt) { v.v = Math.max(tgt, v0 - 16 * dt); v.stuck = 0; } }
};

// ---------------------------------------------------------------- the fleet, one draw per part
const FLEET = { parts: null, wheels: null, m: new THREE.Matrix4(), b: new THREE.Matrix4(), t: new THREE.Matrix4(), q: new THREE.Matrix4() };
function fleetBuild() {
  const geo = SCITY.geo; if (FLEET.parts || !geo) return; const M = solMats(), G = SCITY.group, P = (FLEET.parts = {}), N = 72, w = new THREE.Color(1, 1, 1);
  const paint = solKitMat({ clear: true, env: 1.35, side: THREE.DoubleSide }, 'carpaint'), _obc = paint.onBeforeCompile;
  paint.onBeforeCompile = (s) => { _obc(s); s.vertexShader = s.vertexShader.replace('varying vec2 vRM;', 'varying vec2 vRM; attribute float aLiv; varying float vLiv; varying vec3 vLp;').replace(' vRM=uv;', ' vRM=uv; vLiv=aLiv; vLp=position;'); s.fragmentShader = s.fragmentShader.replace('varying vec2 vRM;', 'varying vec2 vRM; varying float vLiv; varying vec3 vLp;').replace('#include <color_fragment>', '#include <color_fragment>\n if(vLiv>.5){ float dr=step(abs(vLp.z+.08),.98)*step(vLp.y,1.02)+step(1.3,vLp.y); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.8,.82),clamp(dr,0.,1.)); float st=step(abs(vLp.y-.72),.035)*step(abs(vLp.z),2.2); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.0,.36,.42),st); }\n diffuseColor.rgb*=.72+.28*smoothstep(.15,.6,vLp.y);'); };
  const lit = { head: solKitMat({ glow: '(1.2+4.*uNight)' }, 'chead'), tail: solKitMat({ glow: '1.' }, 'ctail') };
  const inst = (g, m, n, col) => { const I = new THREE.InstancedMesh(g, m, n); I.count = 0; I.frustumCulled = false; I.instanceMatrix.setUsage(THREE.DynamicDrawUsage); if (col) { for (let i = 0; i < n; i++) I.setColorAt(i, w); I.instanceColor.setUsage(THREE.DynamicDrawUsage); } G.add(I); return I; };
  for (const k of [...Object.keys(SOLCAR), 'boat']) { if (!geo[k]) continue; P[k] = {}; const n = k === 'boat' ? 4 : N; for (const [slot, g] of Object.entries(geo[k])) { if (slot === 'paint') g.setAttribute('aLiv', new THREE.InstancedBufferAttribute(new Float32Array(n), 1)); const I = inst(g, slot === 'paint' ? paint : lit[slot] || M[slot] || M.solid, n, slot !== 'glass'); I.castShadow = slot === 'paint' || slot === 'solid'; I.receiveShadow = true; if (slot === 'glass') I.renderOrder = 2; P[k][slot] = I; } }
  FLEET.wheels = {}; for (const k of ['sport', 'five', 'steel']) { const I = inst(geo['wheel_' + k].solid, M.solid, N * 4); I.castShadow = true; FLEET.wheels[k] = I; }
  FLEET.acc = { bar: inst(geo.lightbar.solid, M.solid, 24), bull: inst(geo.bullbar.solid, M.solid, 24), taxi: inst(geo.taxisign.solid, M.solid, 24) };
  FLEET.flash = inst(new THREE.BoxGeometry(0.46, 0.11, 0.24), new THREE.MeshBasicMaterial({ toneMapped: false }), 48, true);
  // pools of headlight on the road ahead at night
  const bt = rcCanvas(128, 256, (g) => { const im = g.createImageData(128, 256); for (let y = 0; y < 256; y++) for (let x = 0; x < 128; x++) { const v = 1 - y / 255, u = (x - 64) / 64, wd = 0.28 + v * 0.62, k = Math.exp(-Math.pow(u / wd, 2) * 2.4) * smooth(0, 0.12, v) * Math.pow(1 - v, 1.3) * 255, i = (y * 128 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = k; im.data[i + 3] = 255; } g.putImageData(im, 0, 0); });
  FLEET.beam = inst(new THREE.PlaneGeometry(6, 13).rotateX(-Math.PI / 2).rotateY(Math.PI), new THREE.MeshBasicMaterial({ map: bt, color: new THREE.Color(0.5, 0.46, 0.36), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), N); FLEET.beam.renderOrder = 1;
}
const _fc1 = new THREE.Color();
function fleetUpdate(dt) {
  if (!FLEET.parts) { if (SCITY.ready) fleetBuild(); return; }
  const { parts: P, wheels: W, acc: A, m, b, t, q } = FLEET, n = {}, wn = { sport: 0, five: 0, steel: 0 }, C = SOL.C, night = SCITY.uni.uNight.value; let nb = 0, nu = 0, nt = 0, nf = 0, nl = 0;
  for (const v of VEH.list) {
    if (!v.kit || !v.g.visible) continue; const S = v.spec, K = S.kit, D = SOLCAR[K] || null, far = v !== VEH.drive && Math.hypot(v.pos.x - camera.position.x, v.pos.z - camera.position.z); if (far > 330) continue; const i = n[K] || 0; if (i >= P[K].paint.instanceMatrix.count) continue; n[K] = i + 1;
    const acc = dt > 0 ? (v.v - v.lastV) / dt : 0, yr = dt > 0 ? angDiff(v.lastYaw, v.yaw) / dt : 0; v.lastV = v.v; v.lastYaw = v.yaw;
    if (!v.dead) { v.br += (clamp(yr * v.v * (S.boat ? 0.016 : 0.0052), -0.13, 0.13) - v.br) * Math.min(1, dt * 7); v.bp += (clamp(-acc * 0.0032, -0.05, 0.06) + (S.boat ? -clamp(v.v / 200, 0, 0.13) + Math.sin(COMBAT.now * 1.7 + v.pos.x) * 0.02 : 0) - v.bp) * Math.min(1, dt * 6); if (D) v.spin = (v.spin + v.v * dt / D.r) % TAU; if (v.driver === 'ai') { v.brake = acc < -2 || v.v < 0.4; v.st = clamp(-yr * 1.2, -1, 1); } else if (v.driver !== 'player') v.brake = false; }
    let hy = 0, hx = 0, hz = 0; if (v.hop) { const H = v.hop; if (!H.done) { H.y = (H.y || 0) + H.vy * dt; H.vy -= 17 * dt; H.x += H.wx * dt; H.z += H.wz * dt; if (H.y <= 0) { H.y = 0; H.done = true; H.x = Math.round(H.x / Math.PI) * Math.PI; H.z = Math.abs(H.z) > 1.6 ? Math.PI : 0.06; if (H.z > 2) H.y = D ? D.top : 1; sfx('crash'); for (let k = 0; k < 8; k++) SMK.emit(v.pos.x, v.pos.y + 0.4, v.pos.z, rr(-4, 4), rr(0, 1.5), rr(-4, 4), 1.2, 1.4, 0.45, 0.4); } } hy = H.y; hx = H.x; hz = H.z; if (rand() < dt * 9 && v.pos.distanceTo(player.pos) < 90) SMK.emit(v.pos.x + rr(-0.5, 0.5), v.pos.y + 1.1, v.pos.z + rr(-0.8, 0.8), rr(-0.3, 0.6), rr(1.6, 2.8), rr(-0.3, 0.3), 1, 3.2, 0.06, 0.5); }
    m.makeRotationY(v.yaw).setPosition(v.pos.x - C.x, v.pos.y + hy, v.pos.z - C.z); b.copy(m); if (v.br || v.bp || hx || hz) b.multiply(q.makeRotationZ(v.br + hz)).multiply(q.makeRotationX(v.bp + hx));
    const dk = v.dead ? 0.045 : 1, T = v.tintRGB || [0.5, 0.5, 0.5];
    for (const slot in P[K]) { const I = P[K][slot]; I.setMatrixAt(i, b); if (slot === 'paint') { I.setColorAt(i, _fc1.setRGB(T[0] * dk + (1 - dk) * 0.02, T[1] * dk + (1 - dk) * 0.018, T[2] * dk + (1 - dk) * 0.016)); I.geometry.attributes.aLiv.array[i] = S.livery && !v.dead ? 1 : 0; } else if (slot === 'solid') I.setColorAt(i, _fc1.setScalar(v.dead ? 0.16 : 1)); else if (slot === 'tail') I.setColorAt(i, _fc1.setScalar(v.dead ? 0.02 : v.brake ? 3.4 : (v.driver ? 0.35 + 0.7 * night : 0.12))); else if (slot === 'head') I.setColorAt(i, _fc1.setScalar(v.dead ? 0.02 : v.driver ? 1 : 0.12)); }
    if (D) { const w = W[S.wh] || W.five; for (const [z, f] of [[D.zf, 1], [D.zr, 0]]) for (const s of [1, -1]) { if (v.dead && hz > 2) break; t.copy(m).multiply(q.makeTranslation(s * (D.tr + 0.02), D.r, z)); const st = f ? -v.st * lerp(0.55, 0.16, Math.min(1, Math.abs(v.v) / 30)) : 0; t.multiply(q.makeRotationY(st + (s < 0 ? Math.PI : 0))).multiply(q.makeRotationX(v.spin * s)).scale(_vA.set(D.r, D.r, D.r)); w.setMatrixAt(wn[S.wh]++, t); } }
    if (S.bar && nb < 24) { t.copy(b).multiply(q.makeTranslation(0, D.top - 0.005, -0.12)); A.bar.setMatrixAt(nb++, t); if (!v.dead) { const on = v.siren, ph = (COMBAT.now * 5 + nb) % 1; for (const s of [0, 1]) { t.copy(b).multiply(q.makeTranslation(s ? 0.3 : -0.3, D.top + 0.085, -0.12)); FLEET.flash.setMatrixAt(nf, t); const f = on ? ((s ? ph > 0.5 : ph < 0.5) && (ph * 4) % 1 < 0.6 ? 4 : 0.15) : 0.12; FLEET.flash.setColorAt(nf++, s ? _fc1.setRGB(0.05 * f, 0.2 * f, 1.3 * f) : _fc1.setRGB(1.4 * f, 0.04 * f, 0.04 * f)); } } }
    if (S.bar && nu < 24) { t.copy(b).multiply(q.makeTranslation(0, 0, D.len / 2 + 0.06)); A.bull.setMatrixAt(nu++, t); } if (S.taxi && nt < 24) { t.copy(b).multiply(q.makeTranslation(0, D.top - 0.01, -0.1)); A.taxi.setMatrixAt(nt++, t); }
    if (night > 0.05 && D && v.driver && !v.dead && far < 120) { t.copy(m).multiply(q.makeTranslation(0, 0.05 - v.pos.y + groundAt(v.pos.x, v.pos.z, v.pos.y + 0.5), D.len / 2 + 6.3)); FLEET.beam.setMatrixAt(nl++, t); }
    // tyres: smoke and rubber, sound for the player's own
    if (!v.dead && D && v.burn && v.driver === 'player') { const al = clamp(0.25 + (v.drift || 0) * 0.08, 0.25, 0.7); for (const s of [1, -1]) { const x = v.pos.x + Math.sin(v.yaw) * D.zr + Math.cos(v.yaw) * s * D.tr, z = v.pos.z + Math.cos(v.yaw) * D.zr - Math.sin(v.yaw) * s * D.tr; skid(v, s, x, z, true, al); if (rand() < dt * 26) SMK.emit(x, v.pos.y + 0.18, z, rr(-0.6, 0.6), rr(0.3, 1), rr(-0.6, 0.6), 0.65, rr(0.8, 1.7), 0.82, 0.3); } } else if (v.driver === 'player') { skid(v, 1, 0, 0, false); skid(v, -1, 0, 0, false); }
    if (!v.dead && v.hp < v.maxHp * 0.35 && rand() < dt * 10) SMK.emit(v.pos.x + Math.sin(v.yaw) * 1.7, v.pos.y + 0.95, v.pos.z + Math.cos(v.yaw) * 1.7, rr(-0.3, 0.3), rr(1, 2), rr(-0.3, 0.3), 0.6, 1.8, v.hp < v.maxHp * 0.15 ? 0.05 : 0.5, 0.45);
  }
  const fin = (I, c) => { I.count = c; I.visible = c > 0; if (!c) return; I.instanceMatrix.needsUpdate = true; if (I.instanceColor) I.instanceColor.needsUpdate = true; if (I.geometry.attributes.aLiv) I.geometry.attributes.aLiv.needsUpdate = true; };
  for (const k in P) for (const s in P[k]) fin(P[k][s], n[k] || 0); for (const k in W) fin(W[k], wn[k]); fin(A.bar, nb); fin(A.bull, nu); fin(A.taxi, nt); fin(FLEET.flash, nf); fin(FLEET.beam, nl); FLEET.beam.material.opacity = night;
}
{ const _u = updateSolmar; updateSolmar = function (dt) { _u(dt); if (!SOL.here) { if (SMK.m) SMK.m.visible = false; if (SKID.m) SKID.m.visible = false; return; } if (SMK.m) SMK.m.visible = true; if (SKID.m) SKID.m.visible = true; fleetUpdate(dt); smkUpdate(dt); try { radioUpdate(dt); tyreSound(); } catch (e) { /* audio is optional */ } }; }
{ const _s = spawnSolmarVehicles; spawnSolmarVehicles = function () { _s(); const C = SOL.C; SOL.boats = [[272, 30, 0.2], [276, -90, 2.8], [274, 150, 0]].map(([x, z, y]) => new Vehicle('sBoat', C.x + x, C.z + z, y, { realm: 'solmar' })); const h = VEH.list.find((v) => v.realm === 'solmar' && Math.hypot(v.pos.x - C.x - 186.5, v.pos.z - C.z - 14) < 1); if (h) { h.type = 'sCabrio'; h.spec = VSPEC.sCabrio; h.H = 1.32; h.hp = h.maxHp = h.spec.hp; h.tintRGB = [0.85, 0.05, 0.32]; } }; }
// climbing out of a boat puts you on the sand
{ const _x = exitVehicle; exitVehicle = function (thrown) { const v = VEH.drive; _x(thrown); if (v && v.spec.boat) { window.__game.teleport(SOL.C.x + 251, clamp(v.pos.z, SOL.C.z - 240, SOL.C.z + 240), 0.05); } }; }
{ const _f = findInteract; findInteract = function () { const b = _f(); if (b || VEH.drive || !SOL.here || !SOL.boats) return b; let best = null, bd = 26; for (const v of SOL.boats) if (!v.dead && v.driver !== 'player') { const d = Math.hypot(v.pos.x - player.pos.x, v.pos.z - player.pos.z); if (d < bd) { bd = d; best = v; } } return best && player.pos.x > SOL.C.x + 247 ? { label: 'Swim out to the speedboat', veh: best } : b; }; }

// ---------------------------------------------------------------- chase camera: closer, lower, wider the faster you go
const _updateCameraCars = updateCamera;
updateCamera = function (dt) {
  const v = VEH.drive; if (!v || !v.kit) { if (FLEET.fov) { FLEET.fov = 0; camera.fov = 60; camera.updateProjectionMatrix(); } return _updateCameraCars(dt); }
  const sp = Math.abs(v.v), k = clamp(sp / 55, 0, 1), idle = !VEH.mouseT || COMBAT.now - VEH.mouseT > 1.2; cam.dist = (v.spec.boat ? 10 : v.spec.len * 0.95 + 1.6) + k * 1.5; if (idle) cam.pitch += ((v.spec.boat ? 0.2 : 0.155) - cam.pitch) * Math.min(1, dt * 2.5); player.visY = v.pos.y; player.mode = 'stand'; _updateCameraCars(dt);
  if (idle) { const lean = clamp(v.lat * 0.02 + v.yr * 0.16, -0.35, 0.35); camera.rotateY(-lean * 0.35); camera.rotateZ(-lean * 0.07); } const f = 58 + 20 * k * k + (v.burn ? 1 : 0); FLEET.fov = FLEET.fov ? FLEET.fov + (f - FLEET.fov) * Math.min(1, dt * 4) : 58; if (sp > 38) { const s = (sp - 38) * 0.00035; camera.position.x += rr(-s, s); camera.position.y += rr(-s, s); } if (Math.abs(camera.fov - FLEET.fov) > 0.03) { camera.fov = FLEET.fov; camera.updateProjectionMatrix(); }
};
let _tyre = null;
function tyreSound() {
  const c = AUD.ctx; if (!c || !AUD.noise) return; if (!_tyre) { const s = c.createBufferSource(); s.buffer = AUD.noise; s.loop = true; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1150; f.Q.value = 5; const g = c.createGain(); g.gain.value = 0; s.connect(f); f.connect(g); g.connect(AUD.master); s.start(); _tyre = { f, g }; }
  const v = VEH.drive, on = v && v.kit && v.burn && !v.spec.boat && !AUD.muted; _tyre.g.gain.setTargetAtTime(on ? clamp(0.1 + (v.drift || 0) * 0.02, 0.1, 0.28) : 0, c.currentTime, 0.05); if (on) _tyre.f.frequency.setTargetAtTime(900 + Math.min(900, Math.abs(v.v) * 22), c.currentTime, 0.05);
}

// ---------------------------------------------------------------- the radio: four stations, played live by synths (original music)
const RADIO = { i: 0, on: true, step: 0, next: 0, out: null, st: [
  { name: 'Radio Solar 99.1', show: 'neon hours', bpm: 104, ch: [[45, 57, 60, 64], [41, 53, 57, 60], [48, 55, 60, 64], [43, 55, 59, 62]], k: 'x...x...x...x...', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', b: 'x.xx.xx.x.xx.xx.', arp: 1, lead: 'sawtooth' },
  { name: 'Fuego Marea', show: 'dembow till dawn', bpm: 94, ch: [[40, 52, 55, 59], [45, 52, 57, 60], [43, 50, 55, 59], [47, 54, 57, 62]], k: 'x...x...x...x...', s: '...x..x....x..x.', h: 'x.x.x.x.x.x.x.x.', b: 'x..x..x.x..x..x.', arp: 0, lead: 'square' },
  { name: 'Coastline Deep', show: 'the long way home', bpm: 121, ch: [[38, 57, 60, 65], [43, 58, 62, 65], [36, 55, 60, 64], [41, 57, 60, 64]], k: 'x...x...x...x...', s: '....x.......x..x', h: '..x...x...x...x.', b: '..x..x..x..x..x.', arp: 0, lead: 'triangle' },
  { name: 'Low Tide', show: 'slow beats, warm vinyl', bpm: 78, ch: [[41, 60, 64, 67], [40, 59, 62, 67], [38, 57, 60, 65], [43, 59, 62, 65]], k: 'x.....x.x.......', s: '....x.......x...', h: 'x.x.x.xxx.x.x.x.', b: 'x.......x..x....', arp: 0, lead: 'sine' },
] };
const _mf = (n) => 440 * Math.pow(2, (n - 69) / 12);
function radioNext(d = 1) { const n = RADIO.st.length + 1; RADIO.i = (RADIO.i + d + n) % n; RADIO.next = 0; RADIO.step = 0; const S = RADIO.st[RADIO.i]; sfx('menu'); if (typeof solBanner === 'function') solBanner('radio', S ? S.name : 'Radio off', S ? S.show : ''); }
function radioUpdate() {
  const c = AUD.ctx; if (!c || !AUD.master) return; const R = RADIO, v = VEH.drive, S = R.st[R.i], on = v && v.kit && !v.dead && S && !AUD.muted; if (!R.out) { if (!on) return; R.out = c.createGain(); R.out.gain.value = 0; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 7000; R.out.connect(lp); lp.connect(AUD.master); }
  const busy = typeof METAL !== 'undefined' && METAL.state === 'play'; R.out.gain.setTargetAtTime(on ? (busy ? 0.12 : 0.5) : 0, c.currentTime, 0.15); if (!on) { R.next = 0; return; } if (R.next < c.currentTime) R.next = c.currentTime + 0.05;
  const sl = 60 / S.bpm / 4, o = (type, f, t, d, vol, cut = 0, slide = 0) => { const x = c.createOscillator(), g = c.createGain(); x.type = type; x.frequency.setValueAtTime(f, t); if (slide) x.frequency.exponentialRampToValueAtTime(f * slide, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0004, t + d); if (cut) { const q = c.createBiquadFilter(); q.type = 'lowpass'; q.frequency.setValueAtTime(cut * 2.2, t); q.frequency.exponentialRampToValueAtTime(cut, t + d); x.connect(q); q.connect(g); } else x.connect(g); g.connect(R.out); x.start(t); x.stop(t + d + 0.02); }, nz = (t, d, vol, f, type) => { const s = c.createBufferSource(); s.buffer = AUD.noise; const q = c.createBiquadFilter(); q.type = type; q.frequency.value = f; const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0004, t + d); s.connect(q); q.connect(g); g.connect(R.out); s.start(t, Math.random()); s.stop(t + d + 0.02); };
  while (R.next < c.currentTime + 0.18) {
    const i = R.step % 16, bar = Math.floor(R.step / 16), ch = S.ch[bar % 4], t = R.next + (i % 2 && S.bpm < 80 ? sl * 0.16 : 0), full = bar % 16 >= 2; if (full && S.k[i] === 'x') o('sine', 120, t, 0.2, 0.5, 0, 0.35); if (full && S.s[i] === 'x') { nz(t, 0.14, 0.22, 1800, 'bandpass'); o('triangle', 190, t, 0.09, 0.12); } if (S.h[i] === 'x') nz(t, i % 4 === 2 ? 0.07 : 0.03, 0.08, 7500, 'highpass');
    if (S.b[i] === 'x') o('sawtooth', _mf(ch[0]), t, sl * 1.7, 0.2, 260); if (i === 0) for (const n of ch.slice(1)) { o('sawtooth', _mf(n) * 1.003, t, sl * 15, 0.035, 700); o('sawtooth', _mf(n) * 0.997, t, sl * 15, 0.035, 700); } if (S.arp && i % 2 === 0) o('square', _mf(ch[1 + (i / 2) % 3] + 12), t, sl * 1.4, 0.03, 1800);
    const ph = (bar * 7 + i * 5 + (bar >> 2) * 3) % 11; if (bar % 8 >= 4 && i % 2 === 0 && ph < 5) o(S.lead, _mf(ch[1 + ph % 3] + 12 + (ph === 4 ? 12 : 0)), t, sl * 2.6, 0.05, 2400); R.next += sl; R.step++;
  }
}
