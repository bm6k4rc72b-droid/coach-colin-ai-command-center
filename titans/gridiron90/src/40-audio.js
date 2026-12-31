// Stadium audio from the Web Audio API: crowd bed, hits, whistle, PA stingers.
const AUD = { ctx: null, crowd: null, gain: null, hype: 0.15 };
function audioStart() {
  if (AUD.ctx) { if (AUD.ctx.state === 'suspended') AUD.ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  const ctx = AUD.ctx = new AC();
  const master = ctx.createGain(); master.gain.value = 0.7; master.connect(ctx.destination);
  AUD.gain = master;
  const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = 0.6;
  const g = ctx.createGain(); g.gain.value = 0.0001;
  src.connect(bp); bp.connect(g); g.connect(master); src.start();
  AUD.crowd = g;
}
function crowdTo(v) {
  AUD.hype = v;
  if (AUD.crowd) AUD.crowd.gain.setTargetAtTime(0.02 + v * 0.22, AUD.ctx.currentTime, 0.25);
}
function blip(freq, dur, type, vol, slide) {
  if (!AUD.ctx) return;
  const t = AUD.ctx.currentTime, o = AUD.ctx.createOscillator(), g = AUD.ctx.createGain();
  o.type = type || 'square'; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(AUD.gain); o.start(t); o.stop(t + dur + 0.02);
}
function noiseHit(vol, dur) {
  if (!AUD.ctx) return;
  const t = AUD.ctx.currentTime, n = AUD.ctx.createBufferSource();
  const b = AUD.ctx.createBuffer(1, AUD.ctx.sampleRate * dur, AUD.ctx.sampleRate);
  const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  n.buffer = b; const f = AUD.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900;
  const g = AUD.ctx.createGain(); g.gain.value = vol; n.connect(f); f.connect(g); g.connect(AUD.gain); n.start(t);
}
const SFX = {
  whistle() { blip(1800, 0.18, 'square', 0.08, 1400); blip(2100, 0.12, 'square', 0.05); },
  hit(big) { noiseHit(big ? 0.55 : 0.22, big ? 0.28 : 0.12); blip(big ? 90 : 140, 0.16, 'sawtooth', big ? 0.12 : 0.05, 40); },
  snap() { noiseHit(0.08, 0.05); },
  kick() { noiseHit(0.2, 0.1); blip(160, 0.12, 'triangle', 0.06, 70); },
  td() { crowdTo(1); blip(520, 0.4, 'triangle', 0.06, 780); },
  pa(kind) { blip(kind === 'td' ? 660 : 440, 0.25, 'triangle', 0.04, 520); }
};
