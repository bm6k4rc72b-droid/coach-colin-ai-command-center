// ===== Combat metal: an original heavy-metal score played live with Web Audio. Two distorted power-chord guitars
// (one left, one right), each through its own amp and cabinet filters, plus bass, double-kick drums, crash cymbals and
// a lead line, all at 172 BPM in E minor. It comes in when a fight starts, gets heavier for bosses, the Reaving and
// big brawls, and rings out on a final chord when the fight is over. U toggles it; M still mutes everything. =====
const METAL = { on: true, ctx: null, out: null, bus: null, state: 'off', want: false, hold: 0, step: 0, next: 0, sec: 'I', secN: 0, barInSec: 0, order: 0, intensity: 1, endT: 0, notes: 0, vol: 0.5, lite: IS_TOUCH || LITE };
try { METAL.on = localStorage.getItem('rc-metal') !== '0'; } catch (e) {}
const M_BPM = 172, M_STEP = 60 / M_BPM / 4, M_E2 = 82.41, M_E4 = 329.63;
// Riffs, one 16th per token: mN palm-muted chug N semitones above low E, cN open power chord, '.' let it ring, '_' rest
const M_RIFF = {
  I: 'c0 . . . . . . . . . . . . . . .',
  A1: 'm0 _ m0 m0 m0 _ m0 m0 m0 _ m0 m0 c3 . c5 .',
  A2: 'm0 _ m0 m0 m0 _ m0 m0 m0 _ m0 m0 c7 . c6 .',
  A4: 'm0 _ m0 m0 c1 . . . m0 _ m0 m0 c3 . c1 .',
  B1: 'c0 . . . . . . . c8 . . . . . . .',
  B2: 'c5 . . . . . . . c3 . . . c7 . . .',
  B4: 'c10 . . . . . . . c7 . . . c6 . c7 .',
  C1: 'm0 m0 _ m0 m0 _ m0 _ c1 . . . m0 m0 c6 .',
  C2: 'm0 m0 _ m0 m0 _ m0 _ c1 . . . c-2 . c-1 .',
  E: 'c0 . . . . . . . . . . . . . . .',
};
const M_SECTIONS = { I: ['I'], A: ['A1', 'A2', 'A1', 'A4'], B: ['B1', 'B2', 'B1', 'B4'], C: ['C1', 'C2', 'C1', 'C2'] };
// Lead line over the B section (semitones above E4)
const M_LEAD = [
  '7 . . . 5 . 3 . 2 . . . 3 . 5 .',
  '0 . . . . . . . 3 . 2 . 0 . -2 .',
  '7 . . . 10 . 8 . 7 . . . 5 . 3 .',
  '2 . . . . . . . . . 3 . 2 . -1 .',
];
const M_DRUMS = {
  I: { k: 'x...............', s: '........xxxxxxxx', h: '................' },
  A: { k: 'x.xxx.xxx.xxx.x.', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' },
  A2: { k: 'xxxxxxxxxxxxxxxx', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' },
  B: { k: 'x..x..x...x..x..', s: '........x.......', h: 'x...x...x...x...' },
  B2: { k: 'x.x.x.x.x.x.x.x.', s: '....x.......x...', h: 'x...x...x...x...' },
  C: { k: 'xx.xx.x.x...xx..', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' },
  C2: { k: 'xxxxxxxxxxxxxxxx', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' },
};
const M_ORDER = [['A', 'B', 'A', 'C'], ['A', 'C', 'B', 'C']];
const M_PARSED = {}; for (const k in M_RIFF) M_PARSED[k] = M_RIFF[k].split(' ').map((s) => ({ k: s[0] === 'm' || s[0] === 'c' ? s[0] : s, n: +s.slice(1) || 0 }));
const M_LEADP = M_LEAD.map((b) => b.split(' ').map((s) => (s === '.' || s === '_' ? { k: s } : { k: 'n', n: +s })));

function metalCurve(k) { const n = 2048, c = new Float32Array(n), d = Math.tanh(k); for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; c[i] = Math.tanh(k * x) / d; } return c; }
function metalInit(ctx, dest) {
  const M = METAL; M.ctx = ctx;
  const g = (v) => { const n = ctx.createGain(); n.gain.value = v; return n; };
  const bq = (type, f, q = 0.7, gain = 0) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.gain.value = gain; return n; };
  const chain = (...ns) => { for (let i = 0; i < ns.length - 1; i++) ns[i].connect(ns[i + 1]); return ns[0]; };
  const pan = (v) => { if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = v; return p; } return g(1); };
  M.bus = g(0);
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.knee.value = 6; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.12;
  chain(M.bus, comp, dest);
  // white noise for drums and a generated room impulse for the reverb
  const nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1; M.noise = nb;
  const len = (ctx.sampleRate * 1.6) | 0, ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
  const verb = ctx.createConvolver(); verb.buffer = ir; M.verb = g(1); chain(M.verb, verb, g(0.28), M.bus);
  // two guitar rigs: hi-pass, high-gain tanh distortion, mid scoop, presence bump, cabinet roll-off
  const sides = M.lite ? [0] : [-0.8, 0.8];
  M.amps = sides.map((p, i) => {
    const inp = g(1), sh = ctx.createWaveShaper(); sh.curve = metalCurve(40); sh.oversample = '4x';
    const tail = [bq('highpass', 120, 0.7), sh, bq('peaking', 700, 0.9, -8), bq('peaking', 2400, 1.1, 5), bq('lowpass', 4600, 0.8), bq('lowpass', 7000, 0.6), g(M.lite ? 0.16 : 0.13)];
    if (i) { const dl = ctx.createDelay(0.05); dl.delayTime.value = 0.012; tail.push(dl); }
    tail.push(pan(p), M.bus); chain(inp, ...tail); return inp;
  });
  // bass: grit then a low-pass
  const bsh = ctx.createWaveShaper(); bsh.curve = metalCurve(3);
  M.bass = g(1); chain(M.bass, bq('lowpass', 1100), bsh, bq('lowpass', 520, 0.9), g(0.42), M.bus);
  // lead: softer drive, echo and reverb
  const lsh = ctx.createWaveShaper(); lsh.curve = metalCurve(9); lsh.oversample = '2x';
  M.lead = g(1); const lout = g(0.075);
  chain(M.lead, bq('highpass', 200), lsh, bq('peaking', 1800, 1, 4), bq('lowpass', 4200), lout, M.bus);
  if (!M.lite) { const echo = ctx.createDelay(1), fb = g(0.32), ef = bq('lowpass', 2600); echo.delayTime.value = M_STEP * 3; lout.connect(echo); chain(echo, ef, fb, echo); ef.connect(pan(0.35)).connect(M.bus); lout.connect(M.verb); }
  M.drums = g(0.95); M.drums.connect(M.bus);
}
// ---------- instruments ----------
function mOsc(type, f, t, stop, det = 0) { const o = METAL.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = det; o.start(t); o.stop(stop); METAL.notes++; return o; }
function mEnv(t, a, peak, hold, rel) { const n = METAL.ctx.createGain(), gg = n.gain; gg.setValueAtTime(0.0001, t); gg.linearRampToValueAtTime(peak, t + a); gg.setValueAtTime(peak, t + a + hold); gg.exponentialRampToValueAtTime(0.0001, t + a + hold + rel); return n; }
function mGuitar(t, semi, dur, muted) {
  const ctx = METAL.ctx, f = M_E2 * Math.pow(2, semi / 12);
  METAL.amps.forEach((amp, i) => {
    const det = i ? 7 : -7, tt = t + (i ? 0.004 : 0);
    const env = muted ? mEnv(tt, 0.002, 0.5, 0.03, 0.08) : mEnv(tt, 0.004, 0.42, Math.max(0.02, dur - 0.06), 0.09);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = muted ? 480 : 3200; lp.connect(env); env.connect(amp);
    const end = tt + (muted ? 0.16 : dur + 0.12);
    for (const r of muted ? [1, 1.4983] : [1, 1.4983, 2]) mOsc('sawtooth', f * r, tt, end, det).connect(lp);
  });
}
function mBass(t, semi, dur, muted) {
  const f = (M_E2 / 2) * Math.pow(2, semi / 12), env = muted ? mEnv(t, 0.003, 0.9, 0.05, 0.08) : mEnv(t, 0.005, 0.8, Math.max(0.02, dur - 0.05), 0.08);
  env.connect(METAL.bass); const end = t + (muted ? 0.16 : dur + 0.1);
  mOsc('sawtooth', f, t, end).connect(env); mOsc('sine', f, t, end).connect(env);
}
function mNoise(t, dur, vol, type, freq, q = 0.7, dest = METAL.drums) {
  const ctx = METAL.ctx, s = ctx.createBufferSource(); s.buffer = METAL.noise;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const e = ctx.createGain(); e.gain.setValueAtTime(vol, t); e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(e); e.connect(dest); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.02); METAL.notes++; return e;
}
function mKick(t, v = 1) {
  const o = mOsc('sine', 150, t, t + 0.3), e = mEnv(t, 0.001, 1.1 * v, 0.02, 0.2);
  o.frequency.exponentialRampToValueAtTime(44, t + 0.08); o.connect(e); e.connect(METAL.drums);
  mNoise(t, 0.018, 0.35 * v, 'highpass', 2800);
}
function mSnare(t, v = 1) {
  const n = mNoise(t, 0.2, 0.75 * v, 'bandpass', 1900, 0.8); n.connect(METAL.verb);
  const o = mOsc('triangle', 210, t, t + 0.15), e = mEnv(t, 0.001, 0.55 * v, 0.01, 0.09); o.frequency.exponentialRampToValueAtTime(150, t + 0.09); o.connect(e); e.connect(METAL.drums);
}
function mHat(t, v = 1) { mNoise(t, 0.035, 0.16 * v, 'highpass', 7800); }
function mCrash(t, v = 1) { const n = mNoise(t, 1.6, 0.32 * v, 'highpass', 4600, 0.5); n.connect(METAL.verb); mNoise(t, 0.9, 0.12 * v, 'bandpass', 9500, 0.6); }
function mLead(t, semi, dur) {
  const f = M_E4 * Math.pow(2, semi / 12), end = t + dur + 0.15, e = mEnv(t, 0.012, 0.5, Math.max(0.02, dur - 0.05), 0.12); e.connect(METAL.lead);
  const lfo = mOsc('sine', 5.6, t, end), depth = METAL.ctx.createGain(); depth.gain.setValueAtTime(0, t); depth.gain.linearRampToValueAtTime(f * 0.012, t + Math.min(dur, 0.35)); lfo.connect(depth);
  for (const [type, det] of [['sawtooth', -6], ['square', 6]]) { const o = mOsc(type, f, t, end, det); depth.connect(o.frequency); o.connect(e); }
}
// ---------- sequencer ----------
function metalBar(t) {
  const M = METAL;
  if (M.sec === 'E') return false;
  if (!M.want && M.sec !== 'I') { // the fight is over: one last ringing chord
    M.sec = 'E'; mGuitar(t, 0, 2.6, false); mBass(t, 0, 2.6, false); mKick(t, 1.1); mCrash(t, 1.2);
    M.bus.gain.setTargetAtTime(0, t + 1.4, 0.7); M.state = 'end'; M.endT = t + 4; return false;
  }
  if (M.sec === 'I' && M.barInSec === 0 && M.step === 0) return true;
  M.barInSec++;
  if (M.barInSec >= M_SECTIONS[M.sec].length) { M.barInSec = 0; const ord = M_ORDER[M.intensity > 1 ? 1 : 0]; M.sec = ord[M.order % ord.length]; M.order++; }
  return true;
}
function metalStep(t) {
  const M = METAL, s = M.step % 16;
  if (s === 0 && !metalBar(t)) { M.step++; return; }
  if (M.sec === 'E') { M.step++; return; }
  const riff = M_SECTIONS[M.sec][M.barInSec], bar = M_PARSED[riff], tok = bar[s], hard = M.intensity > 1, tt = t + (Math.random() - 0.5) * 0.003;
  if (tok.k === 'm' || tok.k === 'c') { let n = 1; while (s + n < 16 && bar[s + n].k === '.') n++; mGuitar(tt, tok.n, n * M_STEP, tok.k === 'm'); mBass(tt, tok.n, n * M_STEP, tok.k === 'm'); }
  const d = M_DRUMS[M.sec + (hard && M_DRUMS[M.sec + '2'] ? '2' : '')], fill = M.sec !== 'I' && M.barInSec === 3 && s >= 12;
  if (d.k[s] === 'x') mKick(tt, s % 4 ? 0.8 : 1);
  if (fill) mSnare(tt, 0.55 + (s - 12) * 0.15);
  else { if (d.s[s] === 'x') mSnare(tt, M.sec === 'I' ? 0.3 + (s - 8) * 0.09 : 1); if (d.h[s] === 'x') mHat(tt, s % 4 ? 0.7 : 1); }
  if (s === 0 && (M.barInSec === 0 || (hard && M.sec === 'B'))) mCrash(tt, M.barInSec === 0 ? 1 : 0.7);
  if (M.sec === 'B' && (hard || M.order % 2 === 0)) {
    const lb = M_LEADP[M.barInSec], lt = lb[s];
    if (lt.k === 'n') { let n = 1; while (s + n < 16 && lb[s + n].k === '.') n++; mLead(tt, lt.n, n * M_STEP); }
  }
  M.step++;
}
function metalSchedule(ahead = 0.16) {
  const M = METAL, now = M.ctx.currentTime;
  if (M.next < now - 0.25) M.next = now + 0.05; // the tab slept: resync instead of bursting
  while (M.next < now + ahead) { metalStep(M.next); M.next += M_STEP; }
}
function metalStart(now) {
  const M = METAL; M.state = 'play'; M.sec = 'I'; M.barInSec = 0; M.step = 0; M.order = 0; M.next = now + 0.06;
  M.bus.gain.cancelScheduledValues(now); M.bus.gain.setTargetAtTime(M.vol, now, 0.05);
}
function fightHeat() {
  const boss = COMBAT.boss && COMBAT.boss.active !== false && !COMBAT.boss.dead && COMBAT.boss.aggro;
  const inv = typeof INV !== 'undefined' && INV.state === 'battle';
  let n = 0; for (const e of ENEMIES) if (e.aggro && !e.dead) n++;
  return { fight: COMBAT.inFight || boss || inv || n > 0, hard: boss || inv || n >= 4 || COMBAT.hp < COMBAT.maxHp * 0.3 };
}
function updateMetal(dt) {
  const ctx = AUD.ctx; if (!ctx || !UI_STATE.started) return;
  if (!METAL.bus) { try { metalInit(ctx, AUD.master); } catch (e) { METAL.on = false; return; } }
  const h = fightHeat(); if (h.fight && !COMBAT.dead) METAL.hold = 4; else METAL.hold = Math.max(0, METAL.hold - dt);
  METAL.want = METAL.on && !AUD.muted && METAL.hold > 0;
  if (METAL.step % 16 === 0) METAL.intensity = h.hard ? 2 : 1;
  const now = ctx.currentTime;
  if (METAL.state === 'off') { if (METAL.want) metalStart(now); else return; }
  if (METAL.state === 'end') { if (METAL.want) { metalStart(now); } else if (now > METAL.endT) { METAL.state = 'off'; return; } else return; }
  if (!METAL.on || AUD.muted) { METAL.bus.gain.setTargetAtTime(0, now, 0.15); METAL.state = 'off'; return; }
  metalSchedule();
}
function toggleMetal() { METAL.on = !METAL.on; try { localStorage.setItem('rc-metal', METAL.on ? '1' : '0'); } catch (e) {} toast(METAL.on ? 'Combat music on' : 'Combat music off'); }
// the quiet ambient lyre steps aside while the band plays
const _updateAudioMetal = updateAudio;
updateAudio = function (dt, time) {
  _updateAudioMetal(dt, time);
  try { updateMetal(dt); } catch (e) { console.warn('metal', e); METAL.on = false; }
  if (METAL.state !== 'off' && AUD.nextNote < time + 1) AUD.nextNote = time + 1;
};
addEventListener('keydown', (e) => { if (e.code === 'KeyU' && !e.repeat && !(e.target && e.target.tagName === 'INPUT')) toggleMetal(); });
// Renders a preview of the score offline (used by the test and to make a listening sample).
async function metalPreview(seconds = 30, hardAt = 14) {
  const sr = 44100, oc = new OfflineAudioContext(2, sr * seconds, sr), saved = { ...METAL };
  METAL.lite = false; metalInit(oc, oc.destination); METAL.want = true; METAL.intensity = 1; metalStart(0); METAL.bus.gain.value = METAL.vol;
  for (let t = 0; t < seconds; t += 0.05) { if (METAL.step % 16 === 0) METAL.intensity = t > hardAt ? 2 : 1; if (t > seconds - 5) METAL.want = false; while (METAL.next < t + 0.16) { metalStep(METAL.next); METAL.next += M_STEP; } }
  const buf = await oc.startRendering(); Object.assign(METAL, saved); return buf;
}
setTimeout(() => { if (window.__game) window.__game._metal = () => ({ METAL, metalPreview, fightHeat, toggleMetal }); }, 0);
