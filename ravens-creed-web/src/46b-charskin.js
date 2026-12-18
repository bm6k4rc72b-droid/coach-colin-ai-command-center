// ===== charbaby skin, pores and strand hair for the whole cast. The game's textured models (Bjorn, the jarls, Hild, the
// heroes, the enemies) come from image-to-3D with one baked texture and no material zones, so charbaby's tags can't be
// read off them. Instead each model's texture is read once into a small zone mask: where it is skin (by hue and
// saturation) and where its crevices are (local darkness), as charbaby's skin_zone_mask and cavity_ao do. The material
// becomes physical with charbaby's skin model behind that mask: chromatic wrap-diffuse subsurface scattering (warm
// red-orange falloff), a dual-lobe oil clearcoat and sheen on skin only, cavity occlusion, and a distance-faded
// micro-pore normal. Armour, cloth and leather keep their look. The shapes-built townsfolk get charbaby's chromatic
// scattering on skin and its dual-lobe Kajiya-Kay strand highlights on hair, beards and fur.
// A model exported by charbaby itself (glTF extras.charbaby) goes through charbaby's own upgrade unchanged. =====
const CB = { masks: 0, upgraded: 0, glb: 0, pore: null, on: !/nocharbaby/.test(location.search) };
const cbSs = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// charbaby's micro_normal: a tiling pore normal map (here drawn, not loaded)
function cbPoreTex() {
  if (CB.pore) return CB.pore;
  const S = 128, c = makeCanvas(S), g = c.getContext('2d'), img = g.createImageData(S, S), d = img.data, H = new Float32Array(S * S);
  for (let k = 0; k < 260; k++) { // pores: small soft pits
    const px = Math.random() * S, py = Math.random() * S, r = 1 + Math.random() * 1.6;
    for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) { const q = Math.hypot(x, y) / r; if (q < 1.6) H[((Math.floor(py + y) + S) % S) * S + (Math.floor(px + x) + S) % S] -= Math.exp(-q * q * 2) * 0.8; }
  }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) H[y * S + x] += (hash2(x, y) - 0.5) * 0.25 + Math.sin((x + y * 0.4) / S * TAU * 9) * 0.06; // fine grain and skin lines
  const h = (x, y) => H[((y + S) % S) * S + (x + S) % S];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = (y * S + x) * 4; d[i] = 128 - (h(x + 1, y) - h(x - 1, y)) * 90; d[i + 1] = 128 - (h(x, y + 1) - h(x, y - 1)) * 90; d[i + 2] = 255; d[i + 3] = 255; }
  g.putImageData(img, 0, 0); CB.pore = toTex(c, false, true); return CB.pore;
}
// charbaby's skin_zone_mask (R: skin) and cavity_ao (G) read out of a baked albedo
function cbZoneMask(map) {
  const im = map && map.image; if (!im || !im.width) return null;
  const S = 256, c = makeCanvas(S), g = c.getContext('2d', { willReadFrequently: true });
  try { g.drawImage(im, 0, 0, S, S); } catch (e) { return null; }
  const src = g.getImageData(0, 0, S, S), d = src.data, skin = new Float32Array(S * S), lum = new Float32Array(S * S);
  for (let i = 0; i < S * S; i++) {
    const r = d[i * 4] / 255, gg = d[i * 4 + 1] / 255, b = d[i * 4 + 2] / 255, mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), v = mx, s = mx > 0 ? (mx - mn) / mx : 0;
    let hue = 0; if (mx > mn) { if (mx === r) hue = ((gg - b) / (mx - mn)) * 60; else if (mx === gg) hue = (2 + (b - r) / (mx - mn)) * 60; else hue = (4 + (r - gg) / (mx - mn)) * 60; } if (hue < 0) hue += 360;
    lum[i] = 0.2126 * r + 0.7152 * gg + 0.0722 * b;
    // skin: warm hue, moderate saturation, not too dark, red over green over blue (dark leather fails on value)
    const warm = (hue < 48 || hue > 345) ? 1 : 0, sat = cbSs(0.12, 0.22, s) * (1 - cbSs(0.62, 0.75, s)), val = cbSs(0.26, 0.4, v), order = r > gg && gg >= b * 0.92 && r - b > 0.07 ? 1 : 0;
    skin[i] = warm * sat * val * order;
  }
  const blur = (a, R) => { // box blur, both ways, wrapping
    const o = new Float32Array(S * S), t = new Float32Array(S * S), n = 2 * R + 1;
    for (let y = 0; y < S; y++) { let acc = 0; for (let x = -R; x <= R; x++) acc += a[y * S + (x + S) % S]; for (let x = 0; x < S; x++) { t[y * S + x] = acc / n; acc += a[y * S + (x + R + 1) % S] - a[y * S + (x - R + S) % S]; } }
    for (let x = 0; x < S; x++) { let acc = 0; for (let y = -R; y <= R; y++) acc += t[((y + S) % S) * S + x]; for (let y = 0; y < S; y++) { o[y * S + x] = acc / n; acc += t[((y + R + 1) % S) * S + x] - t[((y - R + S) % S) * S + x]; } }
    return o;
  };
  const sk = blur(skin, 1), lb = blur(lum, 4); let skinCount = 0;
  for (let i = 0; i < S * S; i++) {
    const m = cbSs(0.25, 0.6, sk[i]); skinCount += m;
    d[i * 4] = m * 255; d[i * 4 + 1] = clamp(1 + (lum[i] - lb[i]) * 3.2, 0.35, 1) * 255; d[i * 4 + 2] = 0; d[i * 4 + 3] = 255;
  }
  g.putImageData(src, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.flipY = map.flipY; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true;
  CB.masks++; return { tex: t, skin: skinCount / (S * S) };
}
// the game's textured-model material, rebuilt physical with charbaby's skin model behind the mask
const _charModelMaterialCB = charModelMaterial;
charModelMaterial = function (m) {
  // a model exported by charbaby keeps charbaby's own shaders
  if (m.userData && m.userData.charbaby) { CB.glb++; const box = new THREE.Mesh(new THREE.BufferGeometry(), m); upgradeCharbabyMaterials(THREE, box); return box.material; }
  const base = _charModelMaterialCB(m); if (!CB.on || !base.map) return base;
  const zone = cbZoneMask(base.map); if (!zone) return base;
  const cheap = IS_TOUCH || LITE;
  const p = new THREE.MeshPhysicalMaterial({
    name: base.name, map: base.map, normalMap: base.normalMap || null, normalScale: base.normalScale ? base.normalScale.clone() : new THREE.Vector2(1, 1),
    roughnessMap: base.roughnessMap || null, metalnessMap: base.metalnessMap || null, roughness: base.roughness, metalness: base.metalness,
    emissive: base.emissive.clone(), emissiveMap: base.emissiveMap || null, emissiveIntensity: base.emissiveIntensity,
    aoMap: base.aoMap || null, side: base.side, specularIntensity: 0.5,
    // charbaby's oil and sheen lobes; the shader keeps them to skin
    clearcoat: cheap ? 0 : 0.16, clearcoatRoughness: 0.28, sheen: cheap ? 0 : 0.22, sheenRoughness: 0.68, sheenColor: new THREE.Color(0xf6eef2),
  });
  const pore = cbPoreTex(), gameHook = base.onBeforeCompile, falloff = new THREE.Color().setRGB(0.85, 0.34, 0.28, THREE.SRGBColorSpace);
  p.onBeforeCompile = (sh, r) => {
    gameHook(sh, r);
    sh.uniforms.uCbZone = { value: zone.tex }; sh.uniforms.uCbPore = { value: pore }; sh.uniforms.uCbSss = { value: 0.6 }; sh.uniforms.uCbFalloff = { value: falloff };
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uCbZone; uniform sampler2D uCbPore; uniform float uCbSss; uniform vec3 uCbFalloff;')
      .replace('#include <map_fragment>', '#include <map_fragment>\nvec4 cbZ = texture2D(uCbZone, vMapUv); float cbSkin = cbZ.r; float cbCav = mix(1.0, cbZ.g, 0.72);')
      // skin is a touch smoother where oily, and never metal
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, clamp(roughnessFactor * 0.85, 0.32, 0.7), cbSkin); metalnessFactor *= 1.0 - cbSkin;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (cbSkin > 0.01) { float cbFade = 1.0 - smoothstep(0.8, 4.5, length(vViewPosition));
          if (cbFade > 0.0) { vec3 mn = texture2D(uCbPore, vMapUv * 26.0).xyz * 2.0 - 1.0; vec3 dPx = dFdx(-vViewPosition), dPy = dFdy(-vViewPosition); vec2 dUx = dFdx(vMapUv), dUy = dFdy(vMapUv);
            float det = dUx.x * dUy.y - dUx.y * dUy.x; if (abs(det) > 1e-7) { vec3 tM = normalize((dPx * dUy.y - dPy * dUx.y) / det), bM = normalize((-dPx * dUy.x + dPy * dUx.x) / det);
              normal = normalize(normal + (tM * mn.x + bM * mn.y) * 0.28 * cbFade * cbSkin); } } }`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        #ifdef USE_CLEARCOAT
          material.clearcoat *= cbSkin * cbCav;
        #endif
        #ifdef USE_SHEEN
          material.sheenColor *= cbSkin;
        #endif`)
      // charbaby's chromatic RGB wrap-diffuse scattering and cavity occlusion
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        { vec3 viewDir = normalize(vViewPosition); float ndotv = clamp(dot(geometryNormal, viewDir), 0.0, 1.0); float wrapN = 0.0; vec3 sssL = vec3(0.0);
          #if NUM_DIR_LIGHTS > 0
          for (int i = 0; i < NUM_DIR_LIGHTS; i++) { vec3 lc = directionalLights[i].color; if (dot(lc, lc) > 1e-6) { float ndl = dot(geometryNormal, directionalLights[i].direction);
            sssL += lc * clamp((ndl + 0.55) / 1.55, 0.0, 1.0) * (1.0 - clamp(ndl, 0.0, 1.0) * 0.55); wrapN += 1.0; } }
          #endif
          float graze = pow(1.0 - ndotv, 1.85) * 0.42 + 0.14; vec3 sc = uCbFalloff * uCbSss * cbSkin;
          reflectedLight.directDiffuse = reflectedLight.directDiffuse * cbCav + (wrapN > 0.5 ? sssL / wrapN : vec3(1.0)) * diffuseColor.rgb * sc * (0.35 + graze) * 0.42;
          reflectedLight.indirectDiffuse = reflectedLight.indirectDiffuse * cbCav + diffuseColor.rgb * sc * graze * 0.24;
          reflectedLight.indirectSpecular *= mix(1.0, cbCav, 0.65); }`);
  };
  p.customProgramCacheKey = () => 'rc-charbaby-skin' + (cheap ? '-lite' : '');
  p.userData.charbabySkin = zone.skin; CB.upgraded++;
  base.dispose(); return p;
};
// the shapes-built characters: charbaby scattering on skin and tattoo, Kajiya-Kay strand highlights on hair and fur
function cbCharHook(m) {
  if (!CB.on) return m;
  const _cb = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    _cb(sh, r);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
float cbKajiya(vec3 T, vec3 V, vec3 L, float e) { vec3 H = normalize(L + V); float th = dot(T, H); return smoothstep(-1.0, 0.0, th) * pow(sqrt(max(0.0, 1.0 - th * th)), e); }`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        if (rcM == 1 || rcM == 7) { vec3 vd = normalize(vViewPosition); float ndotv = clamp(dot(geometryNormal, vd), 0.0, 1.0); vec3 sssL = vec3(0.0); float wn = 0.0;
          #if NUM_DIR_LIGHTS > 0
          for (int i = 0; i < NUM_DIR_LIGHTS; i++) { float ndl = dot(geometryNormal, directionalLights[i].direction); sssL += directionalLights[i].color * clamp((ndl + 0.55) / 1.55, 0.0, 1.0) * (1.0 - clamp(ndl, 0.0, 1.0) * 0.55); wn += 1.0; }
          #endif
          float graze = pow(1.0 - ndotv, 1.85) * 0.42 + 0.14; vec3 sc = vec3(0.85, 0.34, 0.28) * 0.36;
          reflectedLight.directDiffuse += (wn > 0.5 ? sssL / wn : vec3(1.0)) * diffuseColor.rgb * sc * (0.35 + graze) * 0.42; reflectedLight.indirectDiffuse += diffuseColor.rgb * sc * graze * 0.24; }
        else if (rcM == 2 || rcM == 5) { vec3 V = normalize(vViewPosition), N = normalize(geometryNormal);
          vec3 up = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz); vec3 T = up - N * dot(up, N); T = length(T) > 1e-3 ? normalize(T) : normalize(cross(N, vec3(1.0, 0.0, 0.0)));
          float sid = n1; vec3 T1 = normalize(T + N * (0.08 + (sid - 0.5) * 0.08)), T2 = normalize(T + N * (-0.14 + (sid - 0.5) * 0.1)); vec3 acc = vec3(0.0);
          #if NUM_DIR_LIGHTS > 0
          for (int i = 0; i < NUM_DIR_LIGHTS; i++) { vec3 L = directionalLights[i].direction; acc += directionalLights[i].color * (vec3(0.86, 0.85, 0.83) * cbKajiya(T1, V, L, 96.0) * 0.26 + diffuseColor.rgb * cbKajiya(T2, V, L, 28.0) * 0.34); }
          #endif
          reflectedLight.directSpecular += acc * (rcM == 2 ? 0.68 : 0.3); reflectedLight.directDiffuse *= 0.9 + 0.2 * sid; }`);
  };
  m.customProgramCacheKey = () => 'rc-char-v2-cb'; m.needsUpdate = true; return m;
}
cbCharHook(CHAR_MAT);
const _makeCharMatCB = makeCharMat;
makeCharMat = function () { return cbCharHook(_makeCharMatCB()); };
setTimeout(() => { if (window.__game) { window.__game._charbaby = CB; window.__game._charbabyUpgrade = upgradeCharbabyMaterials; } }, 0);
