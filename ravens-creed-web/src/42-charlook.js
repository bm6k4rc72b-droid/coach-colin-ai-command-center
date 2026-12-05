// ===== Character look: per-surface materials (skin, hair, cloth, leather, fur, metal, gloss) on one skinned shader,
// procedural micro-detail, rim light, rain wetness, contact shadows, woven cloak =====
// Surface ids, written per vertex by partGeo from the colours the character was built with.
const MAT_ID = { cloth: 0, skin: 1, hair: 2, metal: 3, leather: 4, fur: 5, gloss: 6, tattoo: 7, glow: 8 };
const TATTOO_SKIN = 0xb98a6c, RUNE_GLOW = 0xff8a2a;
const METALS = new Set([0xd9a640, 0xb8913f, 0x5d6066, 0x8a8d92, 0xa9adb3, 0xc0c4ca, 0xa8acb2, 0x8a8a8a, 0xb8b2a0, 0x6e6e72]);
const LEATHERS = new Set([0x1f2024, 0x3a2618, 0x2b211b, 0x4a3a28, 0x241c16, 0x2a1a10, 0x3a2a1e, 0x2e2620, 0x5b3a22, 0x1a1612, 0x3e2a1c, 0x5b3d26, 0x6a5a48]);
const FURS = new Set([0x6e6a63, 0x585550, 0x4a4038]);
const PG_CTX = { o: null, set(o) { this.o = o; } };
function surfaceOf(hex) {
  const o = PG_CTX.o || {};
  if (hex === TATTOO_SKIN) return MAT_ID.tattoo; if (hex === RUNE_GLOW) return MAT_ID.glow;
  if (hex === 0xffffff || hex === 0xe6ddd2 || hex === 0x0a0806 || hex === o.eyes) return MAT_ID.gloss;
  if (hex === o.skin || hex === o.__lip || hex === o.__shade || hex === 0x3a1614 || hex === 0x2a3440 || hex === 0x6a3a2a) return MAT_ID.skin;
  if (hex === o.hair || hex === o.beard || hex === o.hairHi || hex === 0x4a3020) return MAT_ID.hair;
  if (FURS.has(hex) || hex === o.fur) return MAT_ID.fur;
  if (METALS.has(hex)) return MAT_ID.metal;
  if (LEATHERS.has(hex) || hex === o.boots || hex === o.belt || hex === o.gloves) return MAT_ID.leather;
  return MAT_ID.cloth;
}
const _partGeoLook = partGeo;
partGeo = function (geo, color, ...rest) {
  const g = _partGeoLook(geo, color, ...rest), n = g.attributes.position.count, id = surfaceOf(color);
  g.setAttribute('matId', new THREE.BufferAttribute(new Float32Array(n).fill(id), 1)); return g;
};
// shared uniforms for every character material
const CHARFX = { rim: { value: new THREE.Color(0.2, 0.24, 0.3) }, wet: { value: 0 }, detail: { value: IS_TOUCH || LITE ? 0.6 : 1 }, glow: { value: 0.7 } };
const CHAR_GLSL_COMMON = `
varying float vMat; varying vec3 vObj; uniform vec3 uRim; uniform float uWet; uniform float uDetail; uniform float uGlow;
float rcHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float rcNoise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(rcHash(i), rcHash(i + vec3(1, 0, 0)), f.x), mix(rcHash(i + vec3(0, 1, 0)), rcHash(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(rcHash(i + vec3(0, 0, 1)), rcHash(i + vec3(1, 0, 1)), f.x), mix(rcHash(i + vec3(0, 1, 1)), rcHash(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
vec3 rcBump(vec3 pos, vec3 n, vec2 dH) { vec3 sx = dFdx(pos), sy = dFdy(pos), r1 = cross(sy, n), r2 = cross(n, sx); float det = dot(sx, r1);
  vec3 grad = sign(det) * (dH.x * r1 + dH.y * r2); return normalize(abs(det) * n - grad); }
`;
function makeCharMat() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uRim = CHARFX.rim; sh.uniforms.uWet = CHARFX.wet; sh.uniforms.uDetail = CHARFX.detail; sh.uniforms.uGlow = CHARFX.glow;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float matId; varying float vMat; varying vec3 vObj;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMat = matId; vObj = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + CHAR_GLSL_COMMON)
      .replace('#include <color_fragment>', `#include <color_fragment>
        int rcM = int(vMat + 0.5); float rcFade = clamp(1.0 - length(fwidth(vObj)) * 140.0, 0.0, 1.0) * uDetail;
        float n1 = rcNoise(vObj * 22.0), n2 = mix(0.5, rcNoise(vObj * 90.0), rcFade); float rcH = 0.0, rcR = 0.85, rcMet = 0.0, rcK = 0.0, rcRimK = 1.0;
        if (rcM == 0) { float w = sin((vObj.x + vObj.z) * 240.0) * sin(vObj.y * 240.0) * rcFade; rcH = w * 0.5 + n2 * 0.5; diffuseColor.rgb *= 0.88 + 0.16 * n1 + 0.03 * w; rcR = 0.92; rcK = 0.0009; }
        else if (rcM == 1) { rcH = n2; diffuseColor.rgb *= 0.74 + 0.08 * n1; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.06, 0.93, 0.9), smoothstep(0.4, 0.8, n1)); rcR = 0.55 - 0.08 * n2; rcK = 0.00035; rcRimK = 0.55; }
        else if (rcM == 2) { float s = sin(vObj.x * 420.0 + vObj.z * 180.0 + n1 * 5.0) * rcFade; rcH = s * 0.5; diffuseColor.rgb *= 0.8 + 0.3 * (0.5 + 0.5 * s); rcR = 0.58 + 0.15 * n2; rcK = 0.0007; rcRimK = 0.7; }
        else if (rcM == 3) { float sc = smoothstep(0.62, 0.7, rcNoise(vObj * vec3(18.0, 260.0, 18.0))); rcH = n2 * 0.4 + sc * 0.3; diffuseColor.rgb *= 1.12 - 0.15 * n1 + 0.2 * sc; rcR = 0.22 + 0.3 * n1 - 0.1 * sc; rcMet = 1.0; rcK = 0.0004; rcRimK = 0.6; }
        else if (rcM == 4) { float gr = mix(0.5, rcNoise(vObj * 150.0), rcFade); rcH = gr; diffuseColor.rgb *= 0.84 + 0.22 * n1 + 0.08 * (gr - 0.5); rcR = 0.5 + 0.25 * n1; rcK = 0.0008; }
        else if (rcM == 5) { float s = sin(vObj.y * 210.0 + vObj.x * 80.0 + n1 * 9.0) * rcFade; rcH = s * 0.6; diffuseColor.rgb *= 0.86 + 0.18 * (0.5 + 0.5 * s); rcR = 0.97; rcK = 0.0016; rcRimK = 1.8; }
        else if (rcM == 7) { rcH = n2; diffuseColor.rgb *= 0.74 + 0.08 * n1; rcR = 0.52; rcK = 0.00035; rcRimK = 0.55;
          float zone = step(0.16, abs(vObj.x)) * step(vObj.y, 1.52) + step(1.43, vObj.y) * step(vObj.y, 1.53);
          vec3 q = vObj * vec3(60.0, 34.0, 60.0); float sw = sin(q.y + rcNoise(vObj * 16.0) * 9.0 + sin(q.x * 0.7) * 2.0) * sin(q.x * 0.9 + rcNoise(vObj * 9.0) * 6.0);
          float ink = smoothstep(0.25, 0.42, abs(sw)) * (1.0 - smoothstep(0.55, 0.7, rcNoise(vObj * 7.0))) * zone;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.09, 0.1, 0.12), ink * 0.82); }
        else if (rcM == 8) { rcR = 0.4; rcRimK = 0.0; }
        else { rcR = 0.1; rcRimK = 0.3; }
        float rcWetK = rcM == 3 ? 0.4 : rcM == 6 ? 0.0 : 1.0; rcR = mix(rcR, rcR * 0.42, uWet * rcWetK); diffuseColor.rgb *= 1.0 - 0.14 * uWet * rcWetK * float(rcM != 1);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = rcR;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = rcMet;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (rcK > 0.0 && rcFade > 0.0) normal = rcBump(-vViewPosition, normal, vec2(dFdx(rcH), dFdy(rcH)) * rcK * rcFade * 45.0);')
      .replace('#include <opaque_fragment>', `{ vec3 vd = normalize(vViewPosition); float fr = pow(1.0 - clamp(dot(normal, vd), 0.0, 1.0), 3.0);
        outgoingLight += uRim * fr * rcRimK;
        if (rcM == 1 || rcM == 7) outgoingLight += diffuseColor.rgb * vec3(0.05, 0.012, 0.008) * (0.5 + fr);
        if (rcM == 8) outgoingLight += vec3(1.0, 0.45, 0.12) * uGlow * 2.6; }
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'rc-char-v2';
  return m;
}
CHAR_MAT.onBeforeCompile = makeCharMat().onBeforeCompile; CHAR_MAT.customProgramCacheKey = () => 'rc-char-v2'; CHAR_MAT.map = null; CHAR_MAT.needsUpdate = true;
// soft contact shadow under every character (the sun's shadow map is too coarse to ground them on its own)
let BLOB_MAT = null;
function addCharBlob(ch) {
  if (!BLOB_MAT) { const c = makeCanvas(128), g = c.getContext('2d'), grd = g.createRadialGradient(64, 64, 4, 64, 64, 62); grd.addColorStop(0, 'rgba(0,0,0,0.55)'); grd.addColorStop(0.55, 'rgba(0,0,0,0.25)'); grd.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = grd; g.fillRect(0, 0, 128, 128); BLOB_MAT = new THREE.MeshBasicMaterial({ map: toTex(c, true, false), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), BLOB_MAT); m.rotation.x = -Math.PI / 2; m.position.y = 0.03; m.renderOrder = 1; ch.root.add(m); ch.blob = m;
}
// woven normal map for the hero's cloak
function weaveNormalTex() {
  const S = 128, c = makeCanvas(S), g = c.getContext('2d'), img = g.createImageData(S, S), d = img.data;
  const h = (x, y) => Math.sin(x / S * TAU * 16) * Math.sin(y / S * TAU * 16) * 0.5 + hash2(x % S, y % S) * 0.35;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const dx = h(x + 1, y) - h(x - 1, y), dy = h(x, y + 1) - h(x, y - 1), i = (y * S + x) * 4; d[i] = 128 - dx * 60; d[i + 1] = 128 - dy * 60; d[i + 2] = 255; d[i + 3] = 255; }
  g.putImageData(img, 0, 0); const t = toTex(c, false, true); t.repeat.set(5, 10); return t;
}
function upgradeCloak(ch) {
  if (!ch.cape) return; const m = ch.cape.mesh.material;
  m.normalMap = weaveNormalTex(); m.normalScale = new THREE.Vector2(0.7, 0.7); m.roughness = 0.9; m.needsUpdate = true;
  m.onBeforeCompile = (sh) => { sh.uniforms.uRim = CHARFX.rim; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uRim;').replace('#include <opaque_fragment>', '{ vec3 vd = normalize(vViewPosition); float fr = pow(1.0 - abs(dot(normal, vd)), 3.0); outgoingLight += uRim * fr * 1.3; }\n#include <opaque_fragment>'); };
}
function updateCharFx() {
  const day = ENV.daylight, night = 1 - day;
  CHARFX.rim.value.setRGB(lerp(0.1, 0.3, day) + night * 0.06, lerp(0.13, 0.32, day) + night * 0.09, lerp(0.2, 0.36, day) + night * 0.16).multiplyScalar(0.75 + ENV.flash * 2.5);
  const under = Math.abs(player.pos.x - HALL.x) < HALL.w / 2 && Math.abs(player.pos.z - HALL.z) < HALL.d / 2;
  CHARFX.wet.value = ENV.rain * (under ? 0.2 : 1);
}
// close-up camera for screenshots and tests: __game.portrait(target, yaw, dist, height)
const PORTRAIT = { on: false, target: null, yaw: 0, dist: 1.6, h: 1.55 };
const _updateCameraLook = updateCamera;
updateCamera = function (dt) {
  if (!PORTRAIT.on) return _updateCameraLook(dt);
  const t = PORTRAIT.target, p = t.pos, y = (t.visY ?? p.y) + PORTRAIT.h;
  camera.position.set(p.x + Math.sin(PORTRAIT.yaw) * PORTRAIT.dist, y + 0.05, p.z + Math.cos(PORTRAIT.yaw) * PORTRAIT.dist); camera.lookAt(p.x, y - 0.08, p.z);
  if (t.ch) t.ch.mesh.visible = true;
};
const _updateEnvLook = updateEnv;
updateEnv = function (dt, time) { _updateEnvLook(dt, time); updateCharFx(); };
