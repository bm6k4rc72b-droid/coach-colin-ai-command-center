// Every noise in this game is worked out, not recorded. The engine note is built from the firing frequency —
// how often a cylinder actually goes bang — so a four and a V8 at the same revs really do sound different,
// and a turbo really does whistle louder as the boost comes up.
import { clamp, lerp, SET, TEST } from './core.js';

let A = null, out = null, bus = {}, started = 0;
export const Mix = { duck: 1 };

const noiseBuf = (sec = 2) => {
  const n = A.sampleRate * sec, b = A.createBuffer(1, n, A.sampleRate), d = b.getChannelData(0);
  let last = 0;
  for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; d[i] = last = (last + w * .22) * .94; }   // brown-ish: less hiss, more rumble
  return b;
};

export function wake() {
  if (A) { if (A.state !== 'running') A.resume(); return A; }
  A = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
  out = A.createDynamicsCompressor(); out.threshold.value = -14; out.ratio.value = 7; out.connect(A.destination);
  for (const k of ['engine', 'world', 'ui']) { bus[k] = A.createGain(); bus[k].gain.value = 1; bus[k].connect(out); }
  started = 1; levels(); return A;
}
export const levels = () => { if (!A) return; bus.engine.gain.value = SET.sfx * .9; bus.world.gain.value = SET.sfx * .7; bus.ui.gain.value = SET.sfx * .5; };
export const ctx = () => A;

/**
 * One engine, as a voice. Harmonics of the firing frequency through a filter that opens with load,
 * plus the induction and exhaust noise, plus whatever is strapped to it.
 */
export class EngineVoice {
  constructor(look = {}) {
    wake(); if (!A) return;
    this.cyl = look.cyl || 4; this.loud = look.loud ?? .3; this.induct = look.induct || 'none';
    this.g = A.createGain(); this.g.gain.value = 0; this.g.connect(bus.engine);
    this.lp = A.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 900; this.lp.Q.value = 1.1; this.lp.connect(this.g);
    this.body = A.createBiquadFilter(); this.body.type = 'peaking'; this.body.frequency.value = 180; this.body.gain.value = 7; this.body.Q.value = .9; this.body.connect(this.lp);
    // the harmonic stack: an even-firing eight is smooth and low, a four is harder and higher
    this.osc = []; this.gain = [];
    const N = 7;
    for (let i = 0; i < N; i++) {
      const o = A.createOscillator(), g = A.createGain();
      o.type = i === 0 ? 'sawtooth' : i % 2 ? 'square' : 'sawtooth';
      g.gain.value = 0; o.connect(g); g.connect(this.body); o.start();
      this.osc.push(o); this.gain.push(g);
    }
    // intake and exhaust air
    this.nz = A.createBufferSource(); this.nz.buffer = noiseBuf(); this.nz.loop = true;
    this.nzF = A.createBiquadFilter(); this.nzF.type = 'bandpass'; this.nzF.frequency.value = 600; this.nzF.Q.value = .7;
    this.nzG = A.createGain(); this.nzG.gain.value = 0;
    this.nz.connect(this.nzF); this.nzF.connect(this.nzG); this.nzG.connect(this.g); this.nz.start();
    // the turbo: a whistle that climbs with pressure, and the dump valve after a shift
    this.whistle = A.createOscillator(); this.whistle.type = 'sine'; this.wG = A.createGain(); this.wG.gain.value = 0;
    this.whistle.connect(this.wG); this.wG.connect(this.g); this.whistle.start();
    this.alive = 1;
  }

  /** Feed it the car: revs, load, boost and how far away it is. */
  set(rpm, load, o = {}) {
    if (!this.alive || !A) return;
    const t = A.currentTime, fire = rpm / 60 * this.cyl / 2;            // bangs a second
    const f0 = clamp(fire, 12, 420);
    for (let i = 0; i < this.osc.length; i++) {
      const h = i + 1, f = f0 * h;
      this.osc[i].frequency.setTargetAtTime(clamp(f, 10, 9000), t, .02);
      // a big engine keeps its low harmonics; a small one lives on the upper ones
      const tilt = Math.pow(h, this.cyl >= 8 ? -1.35 : this.cyl >= 6 ? -1.15 : -0.95);
      const g = tilt * (.22 + .78 * load) * (.5 + .5 * this.loud) * (o.vol ?? 1) * .28;
      this.gain[i].gain.setTargetAtTime(g, t, .03);
    }
    this.lp.frequency.setTargetAtTime(clamp(500 + rpm * .42 + load * 2600, 300, 11000), t, .04);
    this.body.frequency.setTargetAtTime(clamp(f0 * 2, 50, 400), t, .05);
    this.nzF.frequency.setTargetAtTime(clamp(400 + rpm * .3, 200, 5200), t, .05);
    this.nzG.gain.setTargetAtTime((.05 + load * .22) * (o.vol ?? 1) * (this.induct === 'none' ? .7 : 1), t, .05);
    const boost = clamp((o.boost || 0) / 160, 0, 1.2);
    this.whistle.frequency.setTargetAtTime(clamp(1600 + rpm * .9 + boost * 3200, 400, 12000), t, .06);
    this.wG.gain.setTargetAtTime(this.induct === 'turbo' ? boost * .045 * (o.vol ?? 1) : this.induct === 'super' ? clamp(rpm / 7000, 0, 1) * .05 * (o.vol ?? 1) : 0, t, .08);
    this.g.gain.setTargetAtTime((o.vol ?? 1) * (o.mute ? 0 : 1), t, .05);
  }

  /** The dump valve after a gear change, and the pops and bangs when you lift. */
  blow(kind = 'bov') {
    if (!this.alive || !A) return;
    const t = A.currentTime, s = A.createBufferSource(), g = A.createGain(), f = A.createBiquadFilter();
    s.buffer = noiseBuf(.5); f.type = kind === 'bov' ? 'bandpass' : 'lowpass';
    f.frequency.value = kind === 'bov' ? 2600 : 900; f.Q.value = kind === 'bov' ? 2.2 : .8;
    g.gain.setValueAtTime(kind === 'bov' ? .22 : .32, t); g.gain.exponentialRampToValueAtTime(.001, t + (kind === 'bov' ? .22 : .12));
    s.connect(f); f.connect(g); g.connect(bus.engine); s.start(t); s.stop(t + .4);
  }

  stop() { if (!this.alive) return; this.alive = 0; try { for (const o of this.osc) o.stop(); this.nz.stop(); this.whistle.stop(); } catch { } }
}

/** Tyres: filtered noise that rises as the rubber starts to slide. */
export class Squeal {
  constructor() {
    wake(); if (!A) return;
    this.s = A.createBufferSource(); this.s.buffer = noiseBuf(); this.s.loop = true;
    this.f = A.createBiquadFilter(); this.f.type = 'bandpass'; this.f.frequency.value = 1400; this.f.Q.value = 5.5;
    this.g = A.createGain(); this.g.gain.value = 0;
    this.s.connect(this.f); this.f.connect(this.g); this.g.connect(bus.world); this.s.start(); this.alive = 1;
  }
  set(slip, speed) {
    if (!this.alive || !A) return;
    const t = A.currentTime, k = clamp((slip - .12) * 1.8, 0, 1) * clamp(speed / 10, 0, 1);
    this.g.gain.setTargetAtTime(k * .22, t, .05);
    this.f.frequency.setTargetAtTime(900 + k * 900 + speed * 8, t, .07);
  }
  stop() { if (this.alive) { this.alive = 0; try { this.s.stop(); } catch { } } }
}

/** Wind over the body, which is the sound of the drag the aero model is calculating. */
export class Wind {
  constructor() {
    wake(); if (!A) return;
    this.s = A.createBufferSource(); this.s.buffer = noiseBuf(); this.s.loop = true;
    this.f = A.createBiquadFilter(); this.f.type = 'highpass'; this.f.frequency.value = 500;
    this.g = A.createGain(); this.g.gain.value = 0;
    this.s.connect(this.f); this.f.connect(this.g); this.g.connect(bus.world); this.s.start(); this.alive = 1;
  }
  set(v) { if (!this.alive || !A) return; const t = A.currentTime; this.g.gain.setTargetAtTime(clamp(v / 90, 0, 1) ** 2 * .3, t, .1); this.f.frequency.setTargetAtTime(300 + v * 9, t, .1); }
  stop() { if (this.alive) { this.alive = 0; try { this.s.stop(); } catch { } } }
}

/** A short tone for the interface: counting down the lights, a gear warning, a race won. */
export function beep(freq = 880, len = .12, kind = 'sine', vol = .25) {
  wake(); if (!A) return;
  const t = A.currentTime, o = A.createOscillator(), g = A.createGain();
  o.type = kind; o.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len);
  o.connect(g); g.connect(bus.ui); o.start(t); o.stop(t + len + .02);
}

/**
 * The music: four bars of a bass line and a hat, written here rather than loaded, so the whole
 * soundtrack is a few hundred bytes of code instead of a few megabytes of audio.
 */
export function music(on = true) {
  wake(); if (!A) return;
  if (!on) { if (M.timer) { clearInterval(M.timer); M.timer = 0; } return; }
  if (M.timer) return;
  const root = 55, steps = [0, 0, 3, 0, 5, 3, 0, -2], hat = [1, 0, 1, 1, 0, 1, 1, 0];
  let i = 0;
  M.timer = setInterval(() => {
    if (!A || A.state !== 'running') return;
    const t = A.currentTime, s = steps[i % steps.length], f = root * Math.pow(2, s / 12);
    const o = A.createOscillator(), g = A.createGain(), lp = A.createBiquadFilter();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); lp.type = 'lowpass'; lp.frequency.setValueAtTime(260, t);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(SET.music * .20 * Mix.duck, t + .02);
    g.gain.exponentialRampToValueAtTime(.001, t + .34);
    o.connect(lp); lp.connect(g); g.connect(bus.world); o.start(t); o.stop(t + .4);
    if (hat[i % hat.length]) {
      const n = A.createBufferSource(), hg = A.createGain(), hf = A.createBiquadFilter();
      n.buffer = noiseBuf(.2); hf.type = 'highpass'; hf.frequency.value = 6500;
      hg.gain.setValueAtTime(SET.music * .07 * Mix.duck, t); hg.gain.exponentialRampToValueAtTime(.001, t + .06);
      n.connect(hf); hf.connect(hg); hg.connect(bus.world); n.start(t); n.stop(t + .1);
    }
    i++;
  }, 280);
}
const M = { timer: 0 };
export const quiet = () => { music(false); };
