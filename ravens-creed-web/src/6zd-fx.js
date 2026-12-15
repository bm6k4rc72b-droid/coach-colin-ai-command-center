// ===== Effekseer for WebGL (MIT, effekseer/EffekseerForWebGL): authored particle effects in the game's render =====
// The runtime and four sample effects ship in vendor/effekseer and are packed by build.mjs. Effects draw inside the
// post-processing chain (right after the scene pass, against its depth buffer), so walls hide them and the bloom,
// grade and film LUT apply to them like everything else.
//   hits, crits and kills: ToonHit (smaller for ordinary blows)    blasts: ToonHit, plus a fiery shockwave ring for big ones
//   landings, slams and grapple impacts: Ring1 shockwave              Líkn (heal): Cure1    Ward: Light
const EFK_PACK = /*__FXPACK__*/ '';
const EFK = { ready: false, failed: false, ctx: null, files: null, urls: {}, effects: {}, composer: null, pass: null, live: [], played: 0, budget: 0, draws: 0, err: null };
const EFK_DEFS = {
  ToonHit: { file: 'effects/ToonHit/ToonHit.efkefc', scale: 0.26 },
  Cure1: { file: 'effects/Cure1/Cure1.efkefc', scale: 0.7 },
  Light: { file: 'effects/Light/Light.efkefc', scale: 0.45 },
  Ring1: { file: 'effects/Ring1/Simple_Ring_Shape1.efk', scale: 0.9 },
};
function fxBytes(k) { if (!EFK.files[k]) throw new Error('missing ' + k); return Uint8Array.from(atob(EFK.files[k]), (c) => c.charCodeAt(0)); }
function fxUrl(k, type) { if (!EFK.urls[k]) EFK.urls[k] = URL.createObjectURL(new Blob([fxBytes(k)], { type: type || 'application/octet-stream' })); return EFK.urls[k]; }
async function loadFX() {
  try {
    let src = EFK_PACK; if (!src) throw new Error('no effect pack in this build');
    if (src.startsWith('url:')) { const r = await fetch(new URL(src.slice(4), document.baseURI)); if (!r.ok) throw new Error('fxpack ' + r.status); src = await r.text(); }
    EFK.files = JSON.parse(src);
    if (typeof effekseer === 'undefined') await new Promise((res, rej) => { const s = document.createElement('script'); s.src = fxUrl('effekseer.min.js', 'text/javascript'); s.onload = res; s.onerror = () => rej(new Error('effekseer.min.js failed to load')); document.head.appendChild(s); });
    await new Promise((res, rej) => effekseer.initRuntime(fxUrl('effekseer.wasm', 'application/wasm'), res, () => rej(new Error('effekseer wasm failed'))));
    const ctx = effekseer.createContext(); if (!ctx) throw new Error('no effekseer context');
    ctx.init(renderer.getContext()); ctx.setRestorationOfStatesFlag(true); EFK.ctx = ctx;
    EFK.ready = true; EFK.loaded = {};
    await Promise.all(Object.entries(EFK_DEFS).map(([name, d]) => new Promise((res) => {
      const dir = d.file.slice(0, d.file.lastIndexOf('/') + 1), buf = fxBytes(d.file).buffer;
      const redirect = (p) => { const k = dir + p.replace(/^\.?\//, ''); return EFK.files[k] ? fxUrl(k, /\.png$/i.test(k) ? 'image/png' : '') + '#' + k : p; }; // the runtime picks image vs binary by the extension, so keep it on the URL
      EFK.effects[name] = ctx.loadEffect(buf, d.scale, () => { EFK.loaded[name] = true; res(); }, (why, path) => { console.warn('effekseer: ' + name + ' failed', why, path); EFK.loaded[name] = 'error: ' + why + ' ' + path; res(); }, redirect); setTimeout(res, 8000);
    })));
  } catch (e) { EFK.failed = true; EFK.err = e && e.message; console.warn('Effekseer unavailable, keeping the built-in effects', EFK.err); }
}
// play an effect at a point; opts: scale, speed, rotY, color [r,g,b,a 0-255], follow (object with .pos), life (s)
function fxPlay(name, p, o = {}) {
  if (!EFK.ready || !EFK.effects[name] || !EFK.effects[name].isLoaded || !p) return null;
  if (EFK.budget > 14 && !o.must) return null; // keep bursts in check (beam ticks, swarms)
  if (camera.position.distanceToSquared(p) < 2.2 * 2.2 * (o.scale || 1)) return null; // never burst inside the lens
  const h = EFK.ctx.play(EFK.effects[name], p.x, p.y, p.z); if (!h) return null;
  EFK.budget++; EFK.played++;
  if (o.scale) h.setScale(o.scale, o.scale, o.scale); if (o.speed) h.setSpeed(o.speed); if (o.rotY) h.setRotation(0, o.rotY, 0); if (o.color) h.setAllColor(...o.color);
  if (o.follow) EFK.live.push({ h, follow: o.follow, dy: o.dy || 0, t: o.life || 2 });
  return h;
}
// draw pass: after the scene render, into the same buffer and depth
function fxInstall() {
  if (!EFK.ready || !PP.ok || !composer || EFK.composer === composer || !composer.passes) return;
  const P = PP.lib;
  class EffekseerPass extends P.Pass {
    constructor() { super('EffekseerPass'); this.needsSwap = false; }
    render(r, inputBuffer) {
      if (!EFK.ready) return;
      r.setRenderTarget(this.renderToScreen ? null : inputBuffer);
      EFK.ctx.setProjectionMatrix(camera.projectionMatrix.elements); EFK.ctx.setCameraMatrix(camera.matrixWorldInverse.elements);
      EFK.ctx.draw(); EFK.draws++; r.resetState();
    }
  }
  EFK.pass = new EffekseerPass(); composer.addPass(EFK.pass, 1); EFK.composer = composer;
}
function updateFX(dt) {
  if (!EFK.ready) return;
  fxInstall(); EFK.budget = Math.max(0, EFK.budget - dt * 30);
  for (let i = EFK.live.length - 1; i >= 0; i--) { const L = EFK.live[i]; L.t -= dt; if (L.t <= 0 || !L.h.exists) { EFK.live.splice(i, 1); continue; } L.h.setLocation(L.follow.pos.x, L.follow.pos.y + L.dy, L.follow.pos.z); }
  EFK.ctx.update(dt * 60);
}
// ---------- hooks ----------
const _fxChest = new THREE.Vector3();
const _hurtFX = Enemy.prototype.hurt;
Enemy.prototype.hurt = function (dmg, dx, dz, push, crit, heavy) {
  const was = this.dead; _hurtFX.call(this, dmg, dx, dz, push, crit, heavy);
  if (!EFK.ready || was) return;
  const now = TIME; if (this._fxT && now - this._fxT < 0.22) return; this._fxT = now;
  _fxChest.set(this.pos.x - (dx || 0) * this.radius * 0.6, this.visY + this.T.height * 0.6, this.pos.z - (dz || 0) * this.radius * 0.6);
  if (crit || heavy || this.dead) fxPlay('ToonHit', _fxChest, { scale: this.T.boss ? 1.25 : 1, must: this.dead || crit });
  else fxPlay('ToonHit', _fxChest, { scale: 0.45 + Math.min(0.35, dmg / 120) });
};
const _worldBlastFX = worldBlast;
worldBlast = function (hit, radius, dmg, opt = {}) {
  const r = _worldBlastFX(hit, radius, dmg, opt);
  if (EFK.ready && hit && hit.p && dmg >= 30 && hit.kind !== 'foe') { fxPlay('ToonHit', hit.p, { scale: Math.min(2.6, 0.9 + radius * 0.3) }); if (radius >= 2.6) fxPlay('Ring1', _fxChest.set(hit.p.x, groundAt(hit.p.x, hit.p.z, hit.p.y + 1) + 0.1, hit.p.z), { scale: Math.min(4, radius * 0.6), color: [255, 170, 90, 255], must: true }); }
  return r;
};
const _wrestleFX = typeof wrestleImpact === 'function' ? wrestleImpact : null;
if (_wrestleFX) wrestleImpact = function (e, p, dmg, r, label) { _wrestleFX(e, p, dmg, r, label); fxPlay('Ring1', _fxChest.set(p.x, p.y + 0.1, p.z), { scale: r * 0.6, must: true }); };
const _superLandFX = typeof superLanding === 'function' ? superLanding : null;
if (_superLandFX) superLanding = function () { _superLandFX(); const p = player.pos; fxPlay('Ring1', _fxChest.set(p.x, p.y + 0.1, p.z), { scale: 2.6, must: true }); fxPlay('ToonHit', _fxChest.setY(player.pos.y + 0.6), { scale: 2.2, must: true }); };
const _castFX = castSpell;
castSpell = function (id, quiet) {
  const r = _castFX(id, quiet);
  if (EFK.ready && r) {
    if (id === 'mend') fxPlay('Cure1', player.pos, { follow: player, life: 2.5, scale: 1.2, must: true });
    else if (id === 'ward') fxPlay('Light', player.pos, { follow: player, dy: 1, life: 3, must: true });
  }
  return r;
};
const _updDestructFX = updateDestruct;
updateDestruct = function (dt) { _updDestructFX(dt); updateFX(dt); };
loadFX();
setTimeout(() => { if (window.__game) window.__game._fx = () => ({ EFK, fxPlay, EFK_DEFS }); }, 0);
