// ===== FastNoise Lite (MIT, Auburn/FastNoiseLite): coherent noise for the things that should never look random =====
// - wind: gusts come from two layers of OpenSimplex2 noise, so the grass, capes, sails and flight buffeting rise and fall together
// - camera shake: a smooth noise "trauma" shake with a little roll, instead of white-noise jitter
// - clouds: every cloud sprite is redrawn from domain-warped fractal noise (FBm + ridged), four variants
// - flight turbulence: at speed the flyer is buffeted by the same wind field
const NZ = { ready: false, lib: null, wind: null, shake: null, cloud: null, gust: 0.6, t: 0, shakeV: new THREE.Vector3(), roll: 0, clouds: 0 };
async function loadNoise() {
  try {
    const { default: FNL } = await import('fastnoise');
    NZ.lib = FNL;
    const mk = (seed, type, freq, oct, frac) => { const n = new FNL(seed); n.SetNoiseType(type); n.SetFrequency(freq); if (frac) { n.SetFractalType(frac); n.SetFractalOctaves(oct); } return n; };
    NZ.wind = mk(1337, FNL.NoiseType.OpenSimplex2, 0.05, 3, FNL.FractalType.FBm);
    NZ.shake = mk(7, FNL.NoiseType.OpenSimplex2S, 1, 2, FNL.FractalType.FBm);
    NZ.cloud = mk(4242, FNL.NoiseType.OpenSimplex2, 0.012, 5, FNL.FractalType.FBm);
    NZ.ridge = mk(99, FNL.NoiseType.OpenSimplex2, 0.02, 4, FNL.FractalType.Ridged);
    NZ.warp = mk(5, FNL.NoiseType.OpenSimplex2, 0.008, 2, FNL.FractalType.FBm);
    NZ.ready = true;
    noiseClouds();
  } catch (e) { console.warn('FastNoise Lite unavailable, keeping the built-in noise', e && e.message); }
}
// cloud sprites: a soft domain-warped FBm puff, shaped by a radial falloff with a flat-ish base, plus ridged wisps
function noiseCloudTex(seed) {
  const S = 256, c = makeCanvas(S), g = c.getContext('2d'), img = g.createImageData(S, S), d = img.data, o = seed * 913;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const wx = x + NZ.warp.GetNoise(x + o, y) * 40, wy = y + NZ.warp.GetNoise(x - o, y + 400) * 40;
    const f = NZ.cloud.GetNoise(wx + o, wy) * 0.5 + 0.5, r = NZ.ridge.GetNoise(wx + o, wy * 1.6) * 0.5 + 0.5;
    const dx = (x - S / 2) / (S * 0.46), dy = (y - S * 0.58) / (S * (y > S * 0.58 ? 0.16 : 0.36)), fall = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy));
    const a = clamp((f * 1.25 + r * 0.35 - 0.62) * 2.4, 0, 1) * Math.pow(fall, 0.7), shade = 0.78 + 0.22 * (1 - y / S) + (f - 0.5) * 0.18, i = (y * S + x) * 4;
    d[i] = d[i + 1] = d[i + 2] = clamp(shade * 255, 0, 255); d[i + 3] = a * 235;
  }
  g.putImageData(img, 0, 0); return toTex(c, true, false);
}
function noiseClouds() {
  if (!NZ.ready || !CLOUDS.length) return;
  const tex = [0, 1, 2, 3].map(noiseCloudTex);
  CLOUDS.forEach((s, i) => { s.material.map = tex[i % 4]; s.material.needsUpdate = true; }); NZ.clouds = CLOUDS.length;
}
// wind: the base gust follows noise, and ENV.wind (used by cloth, sails and rain) follows the gust
const _updateEnvNZ = updateEnv;
updateEnv = function (dt, time) {
  _updateEnvNZ(dt, time);
  if (!NZ.ready) return;
  if (!NZ.clouds && CLOUDS.length) noiseClouds();
  NZ.t = time; const rainK = ENV.rain || 0;
  const g = 0.55 + 0.45 * NZ.wind.GetNoise(time * 9, 3.1), dir = NZ.wind.GetNoise(-time * 2.2, 77) * 0.9 + 0.45;
  NZ.gust = g; ENV.wind.set(Math.cos(dir) * 1.6 * g * (1 + rainK + (ENV.storm || 0)), 0, Math.sin(dir) * 1.6 * g * (1 + rainK));
};
// wind gust at a world position (used for flight turbulence)
function windAt(x, z, t) { return NZ.ready ? NZ.wind.GetNoise(x * 0.4 + t * 6, z * 0.4) : 0; }
// smooth trauma shake: the old jitter is replaced from 80-ui by shakeOffset()
function shakeOffset(rdt) {
  const s = FEEL.shake, t = TIME * 28;
  if (!NZ.ready) { camera.position.x += (Math.random() - 0.5) * s * 0.35; camera.position.y += (Math.random() - 0.5) * s * 0.35; return; }
  const k = Math.min(1, s) * Math.min(1, s) * 0.55 + s * 0.12;
  camera.position.x += NZ.shake.GetNoise(t, 0) * k; camera.position.y += NZ.shake.GetNoise(0, t) * k; camera.position.z += NZ.shake.GetNoise(t, 50) * k * 0.6;
  camera.rotation.z += NZ.shake.GetNoise(t * 0.7, 200) * k * 0.08;
}
// flight buffeting: at speed the flyer rides the gusts, more so in storms
const _flightFeelNZ = typeof flightFeel === 'function' ? flightFeel : null;
if (_flightFeelNZ) flightFeel = function (dt) {
  _flightFeelNZ(dt);
  if (!NZ.ready || !FLY.on || FLY.spd < 14) return;
  const k = Math.min(1, (FLY.spd - 14) / 40) * (0.6 + (ENV.storm || 0) * 0.8 + (ENV.rain || 0) * 0.3), t = TIME;
  player.vy += windAt(player.pos.x, player.pos.z, t) * 9 * k * dt;
  FEEL.shake = Math.max(FEEL.shake, 0.22 * k * (0.6 + 0.4 * Math.abs(windAt(player.pos.z, player.pos.x, t)))); // a steady, smooth buffet
};
loadNoise();
setTimeout(() => { if (window.__game) window.__game._nz = () => ({ NZ, windAt, noiseClouds, shakeOffset }); }, 0);
