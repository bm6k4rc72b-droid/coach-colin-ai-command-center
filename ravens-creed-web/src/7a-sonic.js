// ---------------------------------------------------------------- Sonic: the audio repos at work (tools/audio-repos)
// Saber first: a SmoothSwing-style continuous swing (a pair of designed swing loops crossfaded by how far the blade
// has turned, their level and pitch set by how fast it turns), the bank's own hum bent into the swing, a lock-up
// crackle while blades bind, and Lumina SFX / sfx-skill layers on every swing, clash, block and deflect; the whole
// saber is placed in 3D with an HRTF panner at the blade tip.
// Then the world: Omnitone renders the wind, sea and hearth beds binaurally (first-order ambisonics turned with the
// camera), Howler.js plays the recorded world one-shots (thunder, spells, sparks) on the game's own AudioContext,
// Walzer plays the adaptive exploration score (its WASM engine, intensity from weather and night) and Tone.js the
// war-drum combat layer that swells with the fight. Each library loads from jsDelivr on first sound; if one cannot
// load, the game keeps its procedural audio for that part.
const SFX_PACK = /*__SFXPACK__*/ '';
const SONIC_CDN = {
  tone: 'https://cdn.jsdelivr.net/npm/tone@15.1.22/build/Tone.js', // UMD builds: loaded as classic scripts (window.Tone)
  howler: 'https://cdn.jsdelivr.net/npm/howler@2.2.4/dist/howler.min.js', // core + spatial plugin (window.Howl, window.Howler)
  omnitone: 'https://cdn.jsdelivr.net/npm/omnitone@2.0.0/build/omnitone.min.esm.js',
  walzer: 'https://cdn.jsdelivr.net/npm/walzerjs@0.2.0/dist-lib/index.js',
  walzerBase: 'https://cdn.jsdelivr.net/npm/walzerjs@0.2.0/public/',
};
// SmoothSwing V2's knobs, in its own terms: degrees a second where the swing starts, the span to full swing, the
// accent curve, how far the hum ducks under a full swing, and the degrees of turn per A/B transition
const SONIC_SS = { threshold: 70, range: 520, accent: 1.6, humDuck: 0.7, period: 220, gain: 0.95, bend: 0.07 };
const SONIC = { libs: {}, errors: {}, ready: {}, howls: {}, omega: 0, theta: 0, swing: 0, lockT: 0, axis: new THREE.Vector3(), axisOk: false, music: { combat: 0, explore: 0.3, walzerT: 0 }, enabled: !/[?&]nomusic\b/.test(location.search) };
const SONIC_SABER_FX = ['fx-swing-a', 'fx-swing-b', 'fx-lockup', 'fx-clash-sizzle', 'fx-deflect', 'lu-blade-swing', 'lu-blade-swing2', 'lu-blade-swish', 'lu-arc-snap', 'lu-shield-block', 'lu-ricochet', 'lu-ion-blaster'];
SL_SAMPLES.push(...SONIC_SABER_FX);
const _sA = new THREE.Vector3(), _sB = new THREE.Vector3(), _sC = new THREE.Vector3();
const SONIC_GLOBAL = { tone: () => window.Tone, howler: () => window.Howler && { Howl: window.Howl, Howler: window.Howler } };
function sonicScript(url) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = url; s.crossOrigin = 'anonymous'; s.onload = res; s.onerror = () => rej(new Error('could not load ' + url)); document.head.appendChild(s); }); }
function sonicLib(name) {
  if (SONIC.libs[name]) return SONIC.libs[name];
  const glob = SONIC_GLOBAL[name], load = glob ? (glob() ? Promise.resolve() : sonicScript(SONIC_CDN[name])).then(() => glob()) : import(/* @vite-ignore */ SONIC_CDN[name]);
  return (SONIC.libs[name] = load.then((m) => { if (!m) throw new Error(name + ' did not load'); return m; }).catch((e) => { SONIC.errors[name] = String((e && e.message) || e); return null; }));
}
function sonicPos(node, v) { // a PannerNode or the listener, AudioParam style where the browser has it
  if (node.positionX) { const t = AUD.ctx.currentTime; node.positionX.setTargetAtTime(v.x, t, 0.02); node.positionY.setTargetAtTime(v.y, t, 0.02); node.positionZ.setTargetAtTime(v.z, t, 0.02); } else node.setPosition(v.x, v.y, v.z);
}

// ---------------------------------------------------------------- saber: SmoothSwing, lock-up, layers, HRTF
const _slBuildS = SLAudio.prototype.build;
SLAudio.prototype.build = function () {
  const c = AUD.ctx, master = AUD.master;
  const pan = (SONIC.saberPan = c.createPanner()); pan.panningModel = 'HRTF'; pan.distanceModel = 'inverse'; pan.refDistance = 4; pan.rolloffFactor = 0.5; pan.connect(master);
  AUD.master = pan; try { _slBuildS.call(this); } finally { AUD.master = master; } // the lab's chain ends in the panner
  const bus = () => { const g = c.createGain(); g.gain.value = 0; g.connect(this.out); return g; };
  this.ssA = bus(); this.ssB = bus(); this.ssH = bus(); this.lockG = bus(); this.ssSrc = {};
  this.ssHF = c.createBiquadFilter(); this.ssHF.type = 'peaking'; this.ssHF.frequency.value = 1500; this.ssHF.gain.value = 9; this.ssHF.Q.value = 0.8; this.ssHF.connect(this.ssH);
  this.loading.then(() => this.startSwingLoops());
};
SLAudio.prototype.startSwingLoops = function () {
  const c = this.ctx, b = this.buffers; if (!this.ssA) return;
  const loop = (key, buf, dst) => { const old = this.ssSrc[key]; if (old) { try { old.stop(); } catch (e) { /* stopped */ } old.disconnect(); } if (!buf) { this.ssSrc[key] = null; return; } const s = c.createBufferSource(); s.buffer = buf; s.loop = true; s.connect(dst); s.start(); this.ssSrc[key] = s; };
  loop('a', b['fx-swing-a'], this.ssA); loop('b', b['fx-swing-b'], this.ssB); loop('h', this.humBuffer(), this.ssHF); loop('lock', b['fx-lockup'], this.lockG);
};
const _slStartHumS = SLAudio.prototype.startHum;
SLAudio.prototype.startHum = function () { _slStartHumS.call(this); if (this.ssSrc && this.ssA) this.startSwingLoops(); };
const _slUpdateS = SLAudio.prototype.update;
SLAudio.prototype.update = function (speed, ignited) {
  _slUpdateS.call(this, speed, ignited);
  if (!this.ssA || !this.buffers.hum) return;
  const t = this.ctx.currentTime, P = SONIC_SS, r = this.rate();
  const s = ignited ? Math.pow(clamp((SONIC.omega - P.threshold) / P.range, 0, 1), P.accent) : 0; SONIC.swing = s;
  const u = Math.max(0, Math.min(1, (t - this.igniteAt) / this.igniteDuration)), duck = 0.12 + 0.43 * u * u * (3 - 2 * u);
  this.hum.gain.setTargetAtTime(ignited ? duck * (1 - P.humDuck * s) : 0, t, 0.04);
  const a = 0.5 + 0.5 * Math.cos(((SONIC.theta % P.period) / P.period) * Math.PI * 2); // A ↔ B as the blade keeps turning
  this.ssA.gain.setTargetAtTime(s * a * P.gain, t, 0.025); this.ssB.gain.setTargetAtTime(s * (1 - a) * P.gain, t, 0.025); this.ssH.gain.setTargetAtTime(s * 0.55, t, 0.025);
  const bend = r * (1 + P.bend * s);
  for (const k of ['a', 'b', 'h']) { const src = this.ssSrc[k]; if (src) src.playbackRate.setTargetAtTime(k === 'h' ? bend * 1.04 : bend, t, 0.05); }
  if (this.ssSrc.lock) this.ssSrc.lock.playbackRate.setTargetAtTime(r, t, 0.1);
  this.lockG.gain.setTargetAtTime(ignited && SONIC.lockT > 0 ? 0.6 : 0, t, SONIC.lockT > 0 ? 0.012 : 0.07);
};
SLAudio.prototype.layer = function (name, level, rate = 1) {
  const buf = this.buffers[name]; if (!buf) return null;
  const c = this.ctx, s = c.createBufferSource(), g = c.createGain(); s.buffer = buf; s.playbackRate.value = rate; g.gain.value = level; s.connect(g); g.connect(this.out); s.start();
  s.onended = () => { s.disconnect(); g.disconnect(); }; return s;
};
const _slEventS = SLAudio.prototype.event;
SLAudio.prototype.event = function (kind, intensity = 1) {
  _slEventS.call(this, kind, intensity);
  if (!this.buffers.hum || kind === 'ignite' || kind === 'retract') return;
  const r = this.rate();
  if (kind === 'swing') this.layer(rand() < 0.5 ? 'lu-blade-swish' : rand() < 0.5 ? 'lu-blade-swing' : 'lu-blade-swing2', 0.22 + 0.25 * clamp(intensity, 0, 1), r * rr(0.94, 1.06));
  else if (kind === 'clash' || kind === 'lightning') { this.layer('fx-clash-sizzle', 0.6, rr(0.92, 1.08)); this.layer('lu-arc-snap', 0.45, rr(0.9, 1.1)); }
  else if (kind === 'hit') this.layer('fx-clash-sizzle', 0.4, 0.8);
  else if (kind === 'saber-block') { this.layer('lu-shield-block', 0.55, rr(0.95, 1.05)); this.layer('fx-clash-sizzle', 0.35, 1.2); if (COMBAT.block) SONIC.lockT = 0.6; }
  else if (kind === 'blaster-block') { this.layer('fx-deflect', 0.6, rr(0.95, 1.05)); this.layer('lu-ricochet', 0.35); }
  else if (kind === 'blaster') this.layer('lu-ion-blaster', 0.3);
};
// blade angular speed (degrees a second) from the hilt-to-tip axis, plus the body's sweep, smoothed: SmoothSwing's input
const _updateSaberS = updateSaber;
updateSaber = function (dt) {
  const m = COMBAT.sword; let w = 0;
  if (m && SABERLAB.on && m.userData.tip && dt > 0) {
    m.updateWorldMatrix(true, false); m.localToWorld(_sA.copy(m.userData.tip)); m.getWorldPosition(_sB); _sC.subVectors(_sA, _sB).normalize();
    if (SONIC.axisOk) w = THREE.MathUtils.radToDeg(_sC.angleTo(SONIC.axis)) / dt; SONIC.axis.copy(_sC); SONIC.axisOk = true;
    if (SONIC.saberPan && AUD.ctx) sonicPos(SONIC.saberPan, _sA);
  } else SONIC.axisOk = false;
  w = Math.max(w, THREE.MathUtils.radToDeg((SABERLAB.spd || 0) / 1.1) * 0.6);
  SONIC.omega += (Math.min(w, 1500) - SONIC.omega) * Math.min(1, dt * 18); SONIC.theta += SONIC.omega * dt; SONIC.lockT -= dt;
  _updateSaberS(dt);
};

// ---------------------------------------------------------------- buses and the listener
const _initAudioS = initAudio;
initAudio = function () { sonicUnlock(); const fresh = !AUD.ctx; _initAudioS(); if (fresh && AUD.ctx) { try { sonicStart(); } catch (e) { SONIC.errors.start = String((e && e.message) || e); } sonicWatch(); } };
// iPhone/iPad: Web Audio is silenced by the ring/silent switch unless the page holds a media session, so on the first
// tap the page asks for a playback session (Safari 17+) and loops a silent <audio> clip (older iOS); every later tap
// or key also wakes the AudioContext if the browser suspended or interrupted it (calls, app switches, tab changes)
function sonicSilentWav() {
  const n = 4000, b = new Uint8Array(44 + n), v = new DataView(b.buffer), w = (o, t) => { for (let i = 0; i < t.length; i++) b[o + i] = t.charCodeAt(i); };
  w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true); b.fill(128, 44);
  return URL.createObjectURL(new Blob([b], { type: 'audio/wav' }));
}
function sonicUnlock() {
  try { if (navigator.audioSession && navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback'; } catch (e) { /* not offered */ }
  const ios = /iP(hone|ad|od)/.test(navigator.platform || '') || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) || /iPhone|iPad/.test(navigator.userAgent);
  if (ios) try { if (!SONIC.silent) { const a = (SONIC.silent = new Audio(sonicSilentWav())); a.loop = true; a.setAttribute('playsinline', ''); a.volume = 1; } const p = SONIC.silent.paused && SONIC.silent.play(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* no media element */ }
  try { if (AUD.ctx && AUD.ctx.state !== 'running') AUD.ctx.resume(); } catch (e) { /* closed */ }
}
for (const ev of ['pointerdown', 'touchend', 'keydown', 'click']) window.addEventListener(ev, () => { if (AUD.ctx && (AUD.ctx.state !== 'running' || (SONIC.silent && SONIC.silent.paused))) sonicUnlock(); }, { capture: true, passive: true });
document.addEventListener('visibilitychange', () => { if (!document.hidden && AUD.ctx) sonicUnlock(); });
function sonicWatch() { // still silent a moment after Start: say so, once, and how to fix it
  setTimeout(() => { if (AUD.ctx && AUD.ctx.state !== 'running' && !SONIC.warned) { SONIC.warned = true; toast('No sound? Tap the screen once, check the volume, and on iPhone flip off the silent switch.'); } }, 1500);
}
function sonicStart() {
  const c = AUD.ctx;
  // the game owns this context: no library may close it (the libraries share it rather than making their own)
  c.close = () => Promise.resolve();
  SONIC.sfxBus = c.createGain(); SONIC.sfxBus.gain.value = 0.9; SONIC.sfxBus.connect(AUD.master);
  SONIC.musicBus = c.createGain(); SONIC.musicBus.gain.value = 0.5; SONIC.musicBus.connect(AUD.master);
  SONIC.walzerBus = c.createGain(); SONIC.walzerBus.gain.value = 0; SONIC.walzerBus.connect(SONIC.musicBus);
  SONIC.toneBus = c.createGain(); SONIC.toneBus.gain.value = 0; SONIC.toneBus.connect(SONIC.musicBus);
  sonicHowler(); sonicAmbisonics(); sonicCombatTrackLoad();
  if (SONIC.enabled) { sonicWalzer(); sonicTone(); }
}
function sonicListener() {
  const L = AUD.ctx.listener, e = camera.matrixWorld.elements, t = AUD.ctx.currentTime;
  _sA.setFromMatrixPosition(camera.matrixWorld); _sB.set(-e[8], -e[9], -e[10]); _sC.set(e[4], e[5], e[6]);
  if (L.positionX) { L.positionX.setTargetAtTime(_sA.x, t, 0.02); L.positionY.setTargetAtTime(_sA.y, t, 0.02); L.positionZ.setTargetAtTime(_sA.z, t, 0.02); L.forwardX.setTargetAtTime(_sB.x, t, 0.02); L.forwardY.setTargetAtTime(_sB.y, t, 0.02); L.forwardZ.setTargetAtTime(_sB.z, t, 0.02); L.upX.setTargetAtTime(_sC.x, t, 0.02); L.upY.setTargetAtTime(_sC.y, t, 0.02); L.upZ.setTargetAtTime(_sC.z, t, 0.02); }
  else { L.setPosition(_sA.x, _sA.y, _sA.z); L.setOrientation(_sB.x, _sB.y, _sB.z, _sC.x, _sC.y, _sC.z); }
}

// ---------------------------------------------------------------- Howler.js: recorded world one-shots
const SONIC_SFX = { // the game's cue → [Lumina SFX render, volume, rate spread, placed around the listener?]
  thunder: ['thunder-far', 0.9, 0.06, true], thunderNear: ['thunder-near', 1, 0.04, true], rune: ['rune', 0.45, 0.03], quest: ['rune', 0.35, 0.03],
  cast: ['spell-shadow', 0.5, 0.06], ice: ['spell-frost', 0.6, 0.05], heal: ['spell-heal', 0.55, 0.04], ward: ['spell-heal', 0.4, 0.08],
  dodge: ['blink', 0.35, 0.1], phantom: ['blink', 0.5, 0.06], whoosh: ['air-whistle', 0.4, 0.1], swing: ['melee-swing', 0.45, 0.08], eswing: ['melee-swing2', 0.35, 0.1, true],
  deflect: ['ricochet', 0.5, 0.08], guardBreak: ['sparks', 0.55, 0.05], crumble: ['sparks', 0.3, 0.1], missile: ['beam', 0.5, 0.08], meteor: ['thunder-near', 0.6, 0.12, true],
};
function sonicPack() {
  return SONIC.pack || (SONIC.pack = (async () => { let src = SFX_PACK; if (!src) throw new Error('no sfx pack in this build'); if (src.startsWith('url:')) { const r = await fetch(new URL(src.slice(4), document.baseURI)); if (!r.ok) throw new Error('sfxpack ' + r.status); src = await r.text(); } return JSON.parse(src); })());
}
async function sonicHowler() {
  if (!SFX_PACK) return; const mod = await sonicLib('howler'); if (!mod) return;
  try {
    const Howl = mod.Howl || (mod.default && mod.default.Howl), Howler = mod.Howler || (mod.default && mod.default.Howler);
    // share the game's AudioContext (one context, one master, one mute) instead of Howler's own
    // Howler's mobile unlock closes and replaces any context not running at 44.1 kHz (most laptops run 48 kHz), which
    // killed every sound in the game: mark it unlocked so it never does, and never let it unload the shared context
    Howler.autoSuspend = false; Howler.autoUnlock = false; Howler._mobileUnloaded = true; Howler._audioUnlocked = true; Howler.unload = function () { return Howler; };
    Howler.ctx = AUD.ctx; Howler.usingWebAudio = true; Howler.masterGain = AUD.ctx.createGain(); Howler.masterGain.connect(SONIC.sfxBus); if (Howler._setup) Howler._setup();
    const pack = await sonicPack();
    await Promise.all(Object.keys(pack).filter((k) => !k.startsWith('music-')).map((k) => new Promise((res) => { const h = new Howl({ src: ['data:audio/flac;base64,' + pack[k]], format: ['flac'], preload: true, onload: res, onloaderror: (id, e) => { SONIC.errors['sfx:' + k] = String(e); res(); } }); SONIC.howls[k] = h; })));
    SONIC.Howler = Howler; SONIC.ready.howler = true;
  } catch (e) { SONIC.errors.howler = String((e && e.message) || e); }
}
function sonicPlay(cue) {
  const spec = SONIC_SFX[cue]; if (!spec || !SONIC.ready.howler || AUD.muted) return null; const h = SONIC.howls[spec[0]]; if (!h || h.state() !== 'loaded') return null;
  const id = h.play(); h.volume(spec[1], id); h.rate(1 + rr(-spec[2], spec[2]), id);
  if (spec[3] && h.pos) { // somewhere around the hero: thunder rolls in from a side, a foe's swing from behind the camera's flank
    const a = rand() * Math.PI * 2, d = cue.startsWith('thunder') || cue === 'meteor' ? 30 : 4; h.pannerAttr({ panningModel: 'HRTF', refDistance: 6, rolloffFactor: 0.4, distanceModel: 'inverse' }, id); h.pos(player.pos.x + Math.sin(a) * d, player.pos.y + (d > 10 ? 12 : 1.4), player.pos.z + Math.cos(a) * d, id);
  }
  return id;
}
const _sfxS = sfx;
sfx = function (name) {
  _sfxS(name);
  if (!AUD.ctx || !SONIC.ready.howler) return;
  if ((name === 'swing' || name === 'deflect' || name === 'guardBreak') && slWeapon() && COMBAT.drawn) return; // the saber has its own
  sonicPlay(name);
};

// ---------------------------------------------------------------- Omnitone: binaural ambisonic beds
async function sonicAmbisonics() {
  const mod = await sonicLib('omnitone'); const O = mod && (mod.default || mod.Omnitone); if (!O) return;
  try {
    const c = AUD.ctx, r = O.createFOARenderer(c); await r.initialize();
    const merger = c.createChannelMerger(4); merger.connect(r.input); r.output.connect(AUD.master);
    const enc = (g) => { const ch = [0, 1, 2, 3].map((i) => { const n = c.createGain(); n.gain.value = i === 0 ? 1 : 0; g.connect(n); n.connect(merger, 0, i); return n; }); g.disconnect(AUD.master); return ch; };
    SONIC.amb = { r, merger, water: enc(AUD.water), fire: enc(AUD.fire), wind: enc(AUD.wind) }; SONIC.ready.omnitone = true;
  } catch (e) { SONIC.errors.omnitone = String((e && e.message) || e); }
}
function sonicAim(ch, dx, dy, dz, focus) { // first-order ambiX (ACN W Y Z X, SN3D) from a world direction; three.js axes
  const l = Math.hypot(dx, dy, dz) || 1, k = clamp(focus, 0, 1), t = AUD.ctx.currentTime;
  ch[1].gain.setTargetAtTime((-dx / l) * k, t, 0.15); ch[2].gain.setTargetAtTime((dy / l) * k, t, 0.15); ch[3].gain.setTargetAtTime((-dz / l) * k, t, 0.15);
}
function sonicAmbUpdate(time) {
  const A = SONIC.amb; if (!A) return; const p = player.pos;
  A.r.setRotationMatrix4(camera.matrixWorldInverse.elements);
  const cz = coastZ(p.x) - p.z; sonicAim(A.water, 0, -0.2, cz, Math.min(1, Math.abs(cz) / 8));
  let best = null, bd = 1e9; for (const l of LIGHTS) if (l.userData.t && l.userData.t.hearth) { const d = l.position.distanceToSquared(p); if (d < bd) { bd = d; best = l; } }
  if (best) sonicAim(A.fire, best.position.x - p.x, best.position.y - p.y - 1, best.position.z - p.z, Math.min(1, Math.sqrt(bd) / 3));
  const wa = time * 0.07 + Math.sin(time * 0.23) * 0.8; sonicAim(A.wind, Math.sin(wa), 0.15, Math.cos(wa), 0.75); // the wind swings slowly round the fjord
}

// ---------------------------------------------------------------- Walzer: the adaptive exploration score
const SONIC_FJORD = `
const changes = "<Dm Dm C C Bb Bb C Am>";
const drone = note("<d2 d2 c2 c2 bb1 bb1 c2 a1>").sound("sub").gain(0.12);
const pad = chord(changes).voicing().sound("pad").gain(0.035).room(0.5);
const harp = degree("[0 4 7 9 7 4]").scale("D4:dorian").sound("pluck").gain(0.04).room(0.4).during("2-8");
const bell = degree("<7 ~ 9 ~ 11 ~ 9 ~>").scale("D5:minor").sound("bell").gain(0.025).room(0.6);
const drum = sound("kickSynth ~ ~ ~ kickSynth ~ kickSynth ~").gain(0.35);
const hat = sound("~ hatSynth ~ hatSynth").gain(0.12);
export default song({ title: "Fjord", bpm: 76, bars: 8 }, { drone, pad, 0.3: { harp, bell }, 0.7: { drum, hat } });`;
async function sonicWalzer() {
  const W = await sonicLib('walzer'); if (!W) return;
  try {
    const player = new W.Player({ context: AUD.ctx, output: SONIC.walzerBus, base: SONIC_CDN.walzerBase, intensity: 0.3, cache: false });
    await player.load(SONIC_FJORD); player.play(); SONIC.walzer = player; SONIC.ready.walzer = true;
    SONIC.walzerBus.gain.setTargetAtTime(3.2, AUD.ctx.currentTime, 2);
  } catch (e) { SONIC.errors.walzer = String((e && e.message) || e); }
}

// ---------------------------------------------------------------- Tone.js: the war drums of a fight
async function sonicTone() {
  const T = await sonicLib('tone'); if (!T) return;
  try {
    T.setContext(AUD.ctx); const out = new T.Gain(1); out.connect(SONIC.toneBus);
    const verb = new T.Reverb({ decay: 3.5, wet: 0.25 }).connect(out);
    const drum = new T.MembraneSynth({ pitchDecay: 0.07, octaves: 5, envelope: { attack: 0.001, decay: 0.55, sustain: 0, release: 0.2 }, volume: -2 }).connect(verb);
    const tom = new T.MembraneSynth({ pitchDecay: 0.03, octaves: 3, envelope: { attack: 0.001, decay: 0.25, sustain: 0 }, volume: -9 }).connect(verb);
    const skin = new T.NoiseSynth({ noise: { type: 'brown' }, envelope: { attack: 0.002, decay: 0.12, sustain: 0 }, volume: -18 }).connect(verb);
    const droneF = new T.Filter(420, 'lowpass').connect(out), drone = new T.FMSynth({ harmonicity: 0.5, modulationIndex: 5, envelope: { attack: 1.2, decay: 0.5, sustain: 0.8, release: 2.5 }, volume: -16 }).connect(droneF);
    const hornF = new T.Filter(1300, 'lowpass').connect(verb), horn = new T.PolySynth(T.Synth, { oscillator: { type: 'fatsawtooth', count: 3, spread: 18 }, envelope: { attack: 0.25, decay: 0.3, sustain: 0.6, release: 1.4 }, volume: -22 }).connect(hornF);
    const tr = T.getTransport(); tr.bpm.value = 92;
    new T.Sequence((t, v) => { if (v) drum.triggerAttackRelease(v === 2 ? 'D1' : 'A0', '8n', t, v === 2 ? 1 : 0.7); }, [2, 0, 0, 1, 2, 0, 1, 0], '8n').start(0);
    new T.Sequence((t, v) => { if (v && SONIC.music.combat > 0.45) tom.triggerAttackRelease(v === 2 ? 'D2' : 'A1', '16n', t, 0.6); if (v === 2 && SONIC.music.combat > 0.3) skin.triggerAttackRelease('16n', t, 0.5); }, [0, 0, 2, 0, 0, 1, 2, 1, 0, 0, 2, 0, 1, 1, 2, 2], '16n').start(0);
    new T.Loop((t) => { const n = Math.floor(tr.ticks / tr.PPQ / 8) % 2; drone.triggerAttackRelease(n ? 'C2' : 'D2', '1m', t); }, '2m').start(0);
    new T.Loop((t) => { if (SONIC.music.combat < 0.6) return; const n = Math.floor(tr.ticks / tr.PPQ / 16) % 2; horn.triggerAttackRelease(n ? ['C3', 'G3', 'E4'] : ['D3', 'A3', 'F4'], '2n', t); }, '4m').start('2m');
    SONIC.tone = { T, tr, out }; SONIC.ready.tone = true;
  } catch (e) { SONIC.errors.tone = String((e && e.message) || e); }
}
function sonicMusic(dt, time) {
  const M = SONIC.music, c = AUD.ctx, t = c.currentTime;
  let n = 0, boss = false; for (const e of ENEMIES) { if (e.dead || !e.active || !e.aggro) continue; if (Math.hypot(e.pos.x - player.pos.x, e.pos.z - player.pos.z) < 32) { n++; if (e.T && (e.T.boss || e.boss)) boss = true; } }
  const want = SONIC.forceCombat ?? (boss ? 1 : clamp(n / 4, 0, 1) + (n ? 0.25 : 0));
  M.combat += (clamp(want, 0, 1) - M.combat) * Math.min(1, dt * (want > M.combat ? 1.6 : 0.25));
  if (SONIC.trackSrc && !SONIC.trackEnd) M.combat = Math.max(M.combat, 0.9);
  if (SONIC.tone && SONIC.track) { if (SONIC.tone.tr.state === 'started') SONIC.tone.tr.stop(); SONIC.toneBus.gain.setTargetAtTime(0, t, 0.2); } // the user's track is the combat music now
  else if (SONIC.tone) {
    const tr = SONIC.tone.tr;
    if (M.combat > 0.05 && tr.state !== 'started') tr.start(); else if (M.combat < 0.02 && tr.state === 'started') tr.stop();
    tr.bpm.value = 88 + 32 * M.combat; SONIC.toneBus.gain.setTargetAtTime(Math.min(1, M.combat * 1.4), t, 0.4);
  }
  if (SONIC.walzer) {
    M.explore = clamp(0.25 + ENV.storm * 0.45 + ENV.rain * 0.15 + (ENV.daylight > 0.5 ? 0.15 : 0) + M.combat * 0.5, 0, 1);
    if ((M.walzerT -= dt) <= 0) { M.walzerT = 1; try { SONIC.walzer.setIntensity(M.explore); } catch (e) { /* engine gone */ } }
    SONIC.walzerBus.gain.setTargetAtTime(3.2 * (1 - M.combat * 0.75) * (UI_STATE.started ? 1 : 0.6), t, 0.8);
    AUD.nextNote = time + 10; // the procedural pentatonic notes rest while the score plays
  }
}
// ---------------------------------------------------------------- the combat track (the user's own, "Still More Fighting")
// Replaces the synthesised metal band and the Tone.js drums whenever a fight is on: it plays its intro once, then loops
// a bar-aligned 43 s body (7.9 s → 51.0 s, crossfaded at the seam), fades out when the fight ends and picks up where it
// left off if another fight starts soon after. Bosses and big brawls open its top end. U still toggles combat music.
const SONIC_TRACK = { loopStart: 7.915, loopEnd: 50.9866, vol: 0.5, hardVol: 0.62 };
async function sonicCombatTrackLoad() {
  try {
    const pack = await sonicPack(); if (!pack['music-combat']) return;
    const bytes = Uint8Array.from(atob(pack['music-combat']), (ch) => ch.charCodeAt(0)), c = AUD.ctx;
    const buf = await c.decodeAudioData(bytes.buffer);
    SONIC.trackGain = c.createGain(); SONIC.trackGain.gain.value = 0; SONIC.trackFilter = c.createBiquadFilter(); SONIC.trackFilter.type = 'lowpass'; SONIC.trackFilter.frequency.value = 9000; SONIC.trackFilter.Q.value = 0.5;
    SONIC.trackFilter.connect(SONIC.trackGain); SONIC.trackGain.connect(AUD.master); SONIC.track = buf; SONIC_TRACK.loopEnd = Math.min(SONIC_TRACK.loopEnd, buf.duration - 0.005); SONIC.ready.track = true;
  } catch (e) { SONIC.errors.track = String((e && e.message) || e); }
}
function sonicTrack(want, hard) {
  const T = SONIC, c = AUD.ctx, t = c.currentTime, L = SONIC_TRACK;
  if (want) {
    if (!T.trackSrc) {
      const s = c.createBufferSource(); s.buffer = T.track; s.loop = true; s.loopStart = L.loopStart; s.loopEnd = Math.min(L.loopEnd, T.track.duration - 0.005); s.connect(T.trackFilter);
      const off = T.trackOff != null && t - T.trackStopT < 20 ? T.trackOff : 0; s.start(t, off); T.trackSrc = s; T.trackT0 = t - off;
      T.trackGain.gain.cancelScheduledValues(t); T.trackGain.gain.setValueAtTime(off ? 0 : hard ? L.hardVol : L.vol, t); T.trackEnd = 0;
    }
    T.trackEnd = 0; T.trackGain.gain.setTargetAtTime(hard ? L.hardVol : L.vol, t, 0.35); T.trackFilter.frequency.setTargetAtTime(hard ? 20000 : 9000, t, 0.6);
  } else if (T.trackSrc) {
    if (!T.trackEnd) { T.trackEnd = t + 4.5; T.trackGain.gain.setTargetAtTime(0, t, 1.1); }
    else if (t > T.trackEnd) {
      const el = t - T.trackT0; T.trackOff = el < L.loopEnd ? el : L.loopStart + ((el - L.loopStart) % (L.loopEnd - L.loopStart)); T.trackStopT = t;
      try { T.trackSrc.stop(); } catch (e) { /* stopped */ } T.trackSrc.disconnect(); T.trackSrc = null; T.trackEnd = 0;
    }
  }
}
const _updateMetalS = updateMetal;
updateMetal = function (dt) {
  const c = AUD.ctx; if (!SONIC.track || !c || !UI_STATE.started) return _updateMetalS(dt);
  if (METAL.bus) METAL.bus.gain.setTargetAtTime(0, c.currentTime, 0.1); // the synth band steps aside for the track
  const h = fightHeat(); METAL.hold = h.fight && !COMBAT.dead ? 4 : Math.max(0, METAL.hold - dt);
  const want = (METAL.on && !AUD.muted && METAL.hold > 0) || SONIC.forceCombat > 0.5;
  sonicTrack(want, h.hard || SONIC.forceCombat > 0.9); METAL.want = want; METAL.state = SONIC.trackSrc ? 'play' : 'off';
};
const _updateAudioS = updateAudio;
updateAudio = function (dt, time) {
  _updateAudioS(dt, time);
  if (!AUD.ctx) return;
  sonicListener(); sonicAmbUpdate(time); sonicMusic(dt, time);
};
setTimeout(() => { if (window.__game) window.__game._sonic = () => ({ SONIC, SONIC_SS, SONIC_SFX, SONIC_CDN, sonicPlay, initAudio, AUD, slAudio, sheathe, ENV, sonicTrack, SONIC_TRACK, METAL }); }, 0);
