// The live side of host3d.mjs, in the page: the microphone becomes mouth shapes, the host keeps acting for as long as the
// page is open (a nod and a hand stroke follow the loud syllables, the hands come up when you talk and go down when you
// stop), and the values of a face tracker are laid over it, eased. Plain functions first (the self-check runs them in Node),
// the page last. No sound leaves the page: only the shape of the mouth goes to the OBS page, through this computer.
import { clamp, smooth, rnd, MOUTH, SHAPES, applyFace } from './host3d-brain.js';

// ---------- the sound ----------
// 1024 samples in, the weights of the nine mouth shapes out: how loud against the room and the voice so far, where the
// energy sits (open vowel, rounded vowel, front vowel, hiss, hum)
export function makeEar() {
  const F = []; for (let f = 190; f < 3100; f += 94) F.push([f, 94]); for (let f = 3250; f < 9000; f += 300) F.push([f, 300]);
  let floor = -62, peak = -26, hann = null; const w = { X: 1 }; for (const s of SHAPES) w[s] = w[s] || 0;
  return (x, rate, dt) => {
    const n = x.length; if (!hann || hann.length !== n) hann = Float64Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n)); let e = 0; for (let i = 0; i < n; i++) e += x[i] * x[i]; const db = Math.max(-90, 10 * Math.log10(e / n + 1e-10));
    floor = db < floor ? Math.max(-75, floor + (db - floor) * 0.25) : Math.min(peak - 22, floor + 1.2 * dt); peak = db > peak ? peak + (db - peak) * 0.4 : Math.max(-38, peak - 0.8 * dt);
    const level = clamp((db - floor - 9) / Math.max(8, peak - floor - 11)), T = {}; for (const s of SHAPES) T[s] = 0;
    if (level > 0.02) { let low = 0, lowF = 0, mid = 0, midF = 0, high = 0, up = 0; for (const [f, df] of F) { if (f > rate * 0.48) break; const c = 2 * Math.cos(2 * Math.PI * f / rate); let a = 0, b = 0; for (let i = 0; i < n; i++) { const q = x[i] * hann[i] + c * a - b; b = a; a = q } const p = Math.max(0, a * a + b * b - c * a * b) * df; if (f < 1050) { low += p; lowF += p * f } else if (f < 3100) { mid += p; midF += p * f } else high += p; if (f > 620) up += p }
      const all = low + mid + high || 1, hiss = smooth((high / all - 0.3) / 0.35), hum = (1 - smooth(up / all / 0.02)) * (1 - hiss), c1 = lowF / (low || 1), open = smooth((c1 - 430) / 230), front = smooth((mid / all - 0.03) / 0.12) * smooth((midF / (mid || 1) - 1500) / 500), v = (1 - hiss) * (1 - hum);
      T.B = hiss + 0.4 * v * (1 - open) * front; T.A = hum; T.D = v * open * (0.35 + 0.65 * level); T.C = v * (open * 0.65 * (1 - level) + (1 - open) * front * 0.6); T.F = v * (1 - open) * (1 - front) * 0.7; T.E = v * (1 - open) * (1 - front) * 0.3; const on = smooth(level / 0.14); for (const s of SHAPES) T[s] *= on; T.X = 1 - on } else T.X = 1;
    const k = 1 - Math.exp(-dt / (T.X > 0.5 ? 0.06 : 0.035)); for (const s of SHAPES) w[s] += (T[s] - w[s]) * k; return { w: { ...w }, level };
  };
}
// the weights as the mouth the hosts read, the same numbers makeMouth gives
export function mouthOf(w, level) {
  const o = [0, 0, 0, 0, 0, 0, 0]; for (const s in w) for (let k = 0; k < 7; k++) o[k] += w[s] * (MOUTH[s] || MOUTH.X)[k]; const g = 0.62 + 0.55 * Math.sqrt(clamp(level)), shut = smooth((w.A || 0) * 1.3 - 0.2);
  return { jaw: clamp(o[0] * g * (1 - shut)), wide: o[1], round: clamp(o[2]), press: Math.max(clamp(o[3]), shut), teeth: clamp(o[4]), tongue: clamp(o[5]), bite: 0, talk: 1 - clamp(w.X || 0), shapes: { ...w }, shut, gain: g };
}

// ---------- the acting, for as long as it runs ----------
// The same lists plan() makes for a film, written a few seconds ahead and cut off behind. hear(t, level) puts a beat and the
// hands 0.3 s after the sound that asked for them: a live host cannot know the word before it is said.
export function makeActor(seed = 1, emotion = 'neutral') {
  let n = 0; const R = () => rnd(seed, 20000 + n++), now = { w: { X: 1 }, level: 0 }, aim = { w: { X: 1 }, level: 0 }; let shown = mouthOf(now.w, 0);
  const P = { S: 1e9, seed, words: [], phrases: [], beats: [], cues: [], nods: [], lifts: [], moves: [{ t: -9, pose: 'rest', side: -1 }], moods: [{ t: -9, e: emotion }], looks: [{ t: -9, x: 0, y: 0 }], darts: [], blinks: [], weight: [{ t: -9, s: 1 }], heads: [{ t: -9, v: [0, 0, 0] }], air: [[-4, 0]], face: null, mouth: { at: () => ({ ...shown, shapes: { ...shown.shapes } }), loud: () => now.level, has: true } };
  const next = { looks: 2.5, darts: -0.5, blinks: 1.5, weight: 2.5, heads: 1.5, air: 0 }; let speaking = false, quiet = 9, last = -9, lastMove = -9, side = -1, rise = 0, was = 0, hands = 'rest', back = 0;
  const trim = (l, t, at = q => q.t) => { let k = 0; while (k < l.length - 2 && at(l[k + 1]) < t - 14) k++; if (k) l.splice(0, k) };
  function extend(t) {
    for (const k in next) if (next[k] < t - 2) next[k] = t; // after a pause of the page: carry on from now
    while (next.looks < t + 8) { const q = next.looks, s = R() < 0.5 ? -1 : 1; P.looks.push({ t: q, x: s * (0.15 + 0.15 * R()), y: R() < 0.6 ? 0.06 : -0.09 }, { t: q + 0.5 + 0.5 * R(), x: 0, y: 0 }); next.looks += 3.6 + 3.5 * R() }
    while (next.darts < t + 8) { P.darts.push({ t: next.darts, x: (R() - 0.5) * 0.05, y: (R() - 0.5) * 0.028 }); next.darts += 0.45 + 0.95 * R() }
    while (next.blinks < t + 8) { P.blinks.push(next.blinks); if (R() < 0.14) P.blinks.push(next.blinks + 0.27); next.blinks += 1.8 + 3 * R() }
    while (next.weight < t + 8) { P.weight.push({ t: next.weight, s: -Math.sign(P.weight[P.weight.length - 1].s) * (0.65 + 0.35 * R()) }); next.weight += 3.5 + 3.5 * R() }
    while (next.heads < t + 8) { const s = R() < 0.5 ? 1 : -1; P.heads.push({ t: next.heads, v: [0.03 * (R() - 0.5), s * (0.04 + 0.07 * R()), s * (R() - 0.35) * 0.08] }); next.heads += 2.2 + 2.4 * R() }
    while (next.air < t + 8) { P.air.push([next.air + 1.5, 0.75], [next.air + 3.6, 0.05]); next.air += 3.9 }
    if (!P.beats.length || t - P.beats[P.beats.length - 1].t > 1.5) { if (P.beats.length > 40) P.beats.splice(0, P.beats.length - 2 + P.beats.length % 2) } for (const k of ['looks', 'darts', 'weight', 'heads', 'moves', 'moods']) trim(P[k], t); trim(P.air, t, q => q[0]); while (P.blinks.length > 2 && P.blinks[0] < t - 2) P.blinks.shift();
  }
  function hear(t, level, dt) {
    if (level > 0.2) { if (!speaking && quiet > 0.45) { speaking = true; if (hands === 'rest' && t - lastMove > 0.8) go(t, R() < 0.6 ? 'ready' : 'easy') } quiet = 0 } else quiet += dt; if (speaking && quiet > 1.1) { speaking = false; if (hands !== 'rest') go(t, 'rest') }
    rise = level > was ? rise + level - was : rise * Math.exp(-dt / 0.12); was = level;
    if (level > 0.5 && rise > 0.25 && t - last > 0.6) { last = t; rise = 0; const v = 0.55 + 0.45 * level; P.beats.push({ t: t + 0.3, v }); if (v > 0.8 && t - lastMove > 2.6 && R() < 0.6) { side = R() < 0.35 ? -side : side; go(t, ['present', 'offer', 'small', 'wide', 'present'][Math.floor(R() * 5)]); back = t + 1.3 + 0.7 * R() } }
    if (back && t > back) { go(t, speaking ? 'ready' : 'rest'); back = 0 }
  }
  function go(t, pose) { P.moves.push({ t: t + 0.22, pose, side, hit: t + 0.49 }); hands = pose; lastMove = t }
  // say: the latest shapes from the microphone; tick: once for every picture
  const say = (w, level) => { aim.w = w; aim.level = level }, tick = dt => { const k = 1 - Math.exp(-dt / 0.028); for (const s of SHAPES) now.w[s] = (now.w[s] || 0) + ((aim.w[s] || 0) - (now.w[s] || 0)) * k; now.level += (aim.level - now.level) * k; shown = mouthOf(now.w, now.level) };
  const feel = (t, e) => { if (P.moods[P.moods.length - 1].e !== e) P.moods.push({ t: t + 0.05, e }) }; extend(0); return { P, extend, hear, say, tick, feel };
}
// tracked values eased and faded: laid over the host's own acting while they come, given back when they stop
export function makeMask() {
  const cur = {}; let to = null, at = -9, k = 0;
  return { take(v, t) { if (!k) for (const n in v) cur[n] = v[n]; for (const n in cur) if (!(n in v)) delete cur[n]; to = v; at = t }, get on() { return k },
    tick(t, dt) { k = clamp(k + (to && t - at < 0.7 ? dt : -dt) / 0.3); if (to) for (const n in to) { const a = cur[n] === undefined ? to[n] : cur[n]; cur[n] = a + (to[n] - a) * (1 - Math.exp(-dt / (/^head/.test(n) ? 0.06 : /Blink/.test(n) ? 0.015 : 0.035))) } },
    lay(p, ownLips) { if (!k) return; const v = { ...cur }; if (ownLips) for (const n in v) if (/^(jaw|mouth(?!Smile|Frown)|tongue)/.test(n)) delete v[n]; const old = ['mouth', 'face', 'head', 'gaze'].map(n => [n, { ...p[n] }]); applyFace(p, v); if (k < 1) { for (const [n, o] of old) for (const q in o) if (typeof o[q] === 'number') p[n][q] = o[q] + (p[n][q] - o[q]) * smooth(k); if (k < 0.5) delete p.arkit } } };
}

// ---------- the page ----------
export function goLive(film, actor, o) {
  const mask = makeMask(), q = id => document.getElementById(id), t0 = performance.now(), clock = () => (performance.now() - t0) / 1000; let last = 0, mic = null, heard = -9, lips = -9, sent = 0;
  const say = (w, level) => { lips = clock(); actor.say(w, level) };
  const ev = new EventSource('/events'); ev.addEventListener('face', e => mask.take(JSON.parse(e.data), clock())); ev.addEventListener('mouth', e => { if (o.obs) { const m = JSON.parse(e.data); say(Object.fromEntries([...SHAPES].map((s, i) => [s, m.w[i]])), m.level) } });
  ev.addEventListener('status', e => { const m = JSON.parse(e.data); film.status = m; if (q('track')) { q('track').textContent = m.text; q('track').className = m.state } }); ev.addEventListener('say', e => { const m = JSON.parse(e.data); if (m.emotion) film.set({ emotion: m.emotion }) }); ev.onerror = () => { if (q('track')) { q('track').textContent = 'The program behind this page has stopped: start host3d.mjs live again'; q('track').className = 'silent' } };
  film.state = { get lips() { return clock() - lips < 0.5 }, get face() { return mask.on }, get frames() { return frames } }; let frames = 0;
  const step = () => { const t = clock(), dt = Math.min(0.1, t - last); last = t; if (t - lips > 0.5) actor.say({ X: 1 }, 0); actor.tick(dt); actor.hear(t, t - lips > 0.5 ? 0 : actor.P.mouth.loud(), dt); actor.extend(t); mask.tick(t, dt); film.live(t, p => mask.lay(p, t - lips < 0.5)); frames++; requestAnimationFrame(step) };
  film.ready.then(() => requestAnimationFrame(step)); if (o.obs) return;
  // the microphone, read in an audio worklet: its messages keep coming when this tab is behind another window
  const tell = t => { q('micsay').textContent = t }, stop = () => { for (const k of mic.stream.getTracks()) k.stop(); mic.ctx.close(); mic = null; q('mic').textContent = 'Start the microphone'; tell('Microphone off: the host waits') };
  q('mic').onclick = async () => { if (mic) return stop(); try { tell('Allow the microphone in the browser'); const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: false } }), ctx = new AudioContext(); mic = { stream, ctx }; await ctx.resume();
      const code = 'registerProcessor("ear", class extends AudioWorkletProcessor { constructor(){ super(); this.b = new Float32Array(1024); this.n = 0 } process(i){ const c = i[0][0]; if (c) { this.b.copyWithin(0, c.length); this.b.set(c, 1024 - c.length); this.n += c.length; if (this.n >= sampleRate / 50) { this.port.postMessage([this.b.slice(), this.n / sampleRate]); this.n = 0 } } return true } })', url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' })); await ctx.audioWorklet.addModule(url); URL.revokeObjectURL(url);
      const node = new AudioWorkletNode(ctx, 'ear'), ear = makeEar(); heard = clock(); node.port.onmessage = ({ data: [x, dt] }) => { const m = ear(x, ctx.sampleRate, dt), t = clock(); say(m.w, m.level); if (m.level > 0.15) heard = t; tell(t - heard > 6 ? 'Nothing heard for a while: is it the right microphone, and not muted?' : 'Microphone on'); if (t - sent > 0.03) { sent = t; fetch('/mouth', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ w: [...SHAPES].map(s => Math.round(m.w[s] * 1000) / 1000), level: Math.round(m.level * 1000) / 1000 }) }).catch(() => { }) } }; ctx.createMediaStreamSource(stream).connect(node); q('mic').textContent = 'Stop the microphone' }
    catch (e) { const why = { NotAllowedError: 'The browser was not allowed to use the microphone: allow it beside the address, then press again', NotFoundError: 'No microphone was found on this computer', NotReadableError: 'Another program holds the microphone' }[e && e.name] || 'The microphone could not start: ' + (e && e.message || e); if (mic) stop(); tell(why) } };
  q('centre').onclick = () => fetch('/centre', { method: 'POST' }); q('mood').onchange = () => fetch('/say', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ emotion: q('mood').value }) });
}