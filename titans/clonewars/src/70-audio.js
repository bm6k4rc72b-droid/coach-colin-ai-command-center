// Blaster, saber, droid and explosion voices, plus a small adaptive score. All made in the browser.
let AC, master, musicG, sfxG, noiseB;
function audioStart() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
  AC = new A(); master = AC.createDynamicsCompressor(); master.connect(AC.destination);
  musicG = AC.createGain(); sfxG = AC.createGain(); musicG.gain.value = .22; sfxG.gain.value = .7;
  musicG.connect(master); sfxG.connect(master);
  noiseB = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); const d = noiseB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = random() * 2 - 1;
}
function tone(f, t, v, o = {}) {
  if (!AC || AC.state !== 'running') return;
  const n = AC.currentTime, a = AC.createOscillator(), g = AC.createGain();
  a.type = o.w || 'sawtooth'; a.frequency.setValueAtTime(f, n); if (o.to) a.frequency.exponentialRampToValueAtTime(o.to, n + t);
  g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(v, n + .008); g.gain.exponentialRampToValueAtTime(.0001, n + t);
  a.connect(g); g.connect(o.bus || sfxG); a.start(n); a.stop(n + t + .04);
}
function hiss(t, v, f) {
  if (!AC || AC.state !== 'running') return;
  const n = AC.currentTime, s = AC.createBufferSource(), b = AC.createBiquadFilter(), g = AC.createGain();
  s.buffer = noiseB; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = .8;
  g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(.0001, n + t);
  s.connect(b); b.connect(g); g.connect(sfxG); s.start(n); s.stop(n + t + .02);
}
const SFX = {
  blue: () => { tone(920, .09, .18, { to: 240, w: 'square' }); hiss(.06, .12, 1800); },
  red: () => { tone(640, .1, .16, { to: 180, w: 'square' }); hiss(.07, .1, 1400); },
  rocket: () => { hiss(.4, .28, 400); tone(90, .4, .2, { to: 40 }); },
  boom: () => { hiss(.7, .45, 180); tone(55, .6, .35, { to: 28, w: 'sine' }); },
  saber: () => { tone(180, .18, .08, { w: 'sawtooth' }); tone(360, .12, .05, { w: 'triangle' }); },
  clash: () => { tone(1400, .08, .12, { to: 400, w: 'square' }); hiss(.08, .16, 2400); },
  droid: () => { tone(520, .08, .08, { w: 'square' }); tone(740, .1, .06, { at: .08, w: 'square' }); },
  hack: () => { tone(880, .08, .08, { w: 'sine' }); tone(1320, .1, .06, { w: 'sine' }); }
};
function snd(name) { audioStart(); SFX[name] && SFX[name](); }
let scoreT = 0, beat = 0;
function musicTick(dt) {
  if (!AC || AC.state !== 'running') return;
  scoreT -= dt; if (scoreT > 0) return;
  const hot = G.hot > 0 || ALARM.lv > 0;
  scoreT = hot ? .28 : .55; beat++;
  tone(hot ? 70 : 55, .2, hot ? .07 : .04, { w: 'sine', bus: musicG });
  if (beat % 2 === 0) tone(hot ? 140 : 110, .12, .03, { w: 'triangle', bus: musicG });
  if (hot && beat % 4 === 0) hiss(.08, .05, 900);
}
let humOn = 0;
function saberHum(on) {
  if (!AC || AC.state !== 'running') return;
  if (on && !humOn) { humOn = 1; }
  if (on && random() < .08) tone(160 + sin(G.t * 30) * 12, .08, .025, { w: 'sawtooth' });
  if (!on) humOn = 0;
}
