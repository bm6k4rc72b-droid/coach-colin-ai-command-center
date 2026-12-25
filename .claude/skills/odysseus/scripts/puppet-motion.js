import './oops.js'; // plain-English errors
// The acting of puppet.mjs: turns a mouth.json (and an optional performance.json) into every moving part of a drawn
// character, 60 samples a second, worked out once from the start. draw(t) then only looks up a sample, so a film is
// the same after a jump back. puppetMotion() is one self-contained function: Node runs it for the tests and its source
// text goes into the film page, so both run the same code. Our own code; credits for the ideas are in puppet.mjs.
// How it acts:
//   mouth    each Rhubarb shape is a set of measures (open, wide, round, teeth, tongue, press, bite). Neighbouring
//            shapes pull on each other by weight, so lips ease from one to the next, but a closed shape (A) and a bite
//            (G) always win their moment. The voice's loudness opens the jaw more or less.
//   keys     a change of pose is a key; a spring follows it with its own speed per joint, so eyes lead the head, the
//            head leads the body, and hands arrive last, overshoot a little and settle. Just before a big change the
//            joint pulls the other way (anticipation).
//   accents  loud words (against their neighbours) raise the brows, dip the head and drop a raised hand on the beat.
//   rest     between changes the character holds still and only breathes and blinks.
export function puppetMotion() {
  const SHAPES = { //  o open, w wide, r round, tu upper teeth, tl lower teeth, tg tongue up, pr lips pressed, bi lip under teeth
    X: { o: 0, w: 0, r: 0, tu: 0.6, tl: 0, tg: 0, pr: 0, bi: 0, d: 1 },
    A: { o: 0, w: -0.06, r: 0, tu: 0.3, tl: 0, tg: 0, pr: 1, bi: 0, d: 3.6 },
    B: { o: 0.2, w: 0.14, r: 0, tu: 1, tl: 0.75, tg: 0.1, pr: 0, bi: 0, d: 0.9 },
    C: { o: 0.52, w: 0.08, r: 0.05, tu: 0.9, tl: 0.15, tg: 0.3, pr: 0, bi: 0, d: 1.15 },
    D: { o: 1, w: 0.04, r: 0.15, tu: 0.95, tl: 0.2, tg: 0.2, pr: 0, bi: 0, d: 1.4 },
    E: { o: 0.55, w: -0.26, r: 0.75, tu: 0.4, tl: 0, tg: 0.2, pr: 0, bi: 0, d: 1.5 },
    F: { o: 0.27, w: -0.52, r: 1, tu: 0, tl: 0, tg: 0, pr: 0, bi: 0, d: 2.1 },
    G: { o: 0.15, w: 0.02, r: 0, tu: 1, tl: 0, tg: 0, pr: 0, bi: 1, d: 3 },
    H: { o: 0.45, w: 0.06, r: 0, tu: 0.9, tl: 0.1, tg: 1, pr: 0, bi: 0, d: 1.2 },
  };
  const MK = ['o', 'w', 'r', 'tu', 'tl', 'tg', 'pr', 'bi'];
  // what a feeling does to the face and the body: raise (brows up), inner (inner ends up = sad, down = angry), asym (one brow), lid, low (lower lid), smile, sside (one-sided smile), pitch, roll, sh (shoulders), slump, pupil, go (how lively)
  const EMOTIONS = {
    neutral: { raise: 0.08, smile: 0.3, go: 1 },
    happy: { raise: 0.35, low: 0.55, smile: 1.1, gape: 0.1, go: 1.15, sh: 3, pupil: 1.05 },
    excited: { raise: 0.75, lid: 1.16, low: 0.3, smile: 1.2, gape: 0.42, go: 1.4, sh: 9, pitch: -0.05, pupil: 1.12 },
    sad: { raise: 0.12, inner: 0.95, lid: 0.74, smile: -1, pitch: 0.13, roll: 0.05, go: 0.6, sh: -12, slump: 1 },
    angry: { raise: -0.5, inner: -1, lid: 0.8, low: 0.5, smile: -0.75, pitch: 0.07, go: 1.25, sh: 7, pupil: 0.85 },
    surprised: { raise: 1.15, lid: 1.34, smile: 0, pitch: -0.08, go: 1.1, sh: 12, pupil: 0.78, gape: 0.5 },
    thinking: { raise: 0.3, asym: 0.7, low: 0.2, lid: 0.95, smile: -0.12, roll: 0.07, go: 0.8, lookx: 0.45, looky: -0.5 },
    worried: { raise: 0.45, inner: 0.85, lid: 1.08, smile: -0.4, go: 0.9, sh: 10, pitch: 0.03, pupil: 0.9 },
    sly: { raise: 0.05, asym: 1, lid: 0.7, low: 0.4, smile: 0.55, sside: 0.8, roll: -0.06, go: 0.9 },
    tired: { raise: -0.1, inner: 0.25, lid: 0.5, low: 0.1, smile: -0.2, pitch: 0.1, go: 0.5, sh: -9, slump: 0.8 },
  };
  const EALIAS = { joy: 'happy', smile: 'happy', laugh: 'excited', fear: 'worried', scared: 'worried', nervous: 'worried', skeptical: 'thinking', curious: 'thinking', confused: 'thinking', smug: 'sly', shocked: 'surprised', mad: 'angry', calm: 'neutral', relaxed: 'happy', fun: 'happy', sorrow: 'sad', surprise: 'surprised', think: 'thinking', none: 'neutral', bored: 'tired', serious: 'neutral' };
  // hands: how far each finger is out (thumb, index, middle, ring, little; below 0 = folded on the palm), spread, thumb angle
  const HANDS = {
    relax: [0.8, 0.78, 0.76, 0.7, 0.62, 0.3, 0.5], open: [1, 1, 1, 1, 0.95, 1, 1], flat: [0.9, 1, 1, 1, 0.95, 0.25, 0.5],
    point: [0.15, 1.05, -0.55, -0.55, -0.5, 0.2, 0.2], fist: [0.1, -0.5, -0.52, -0.52, -0.48, 0, 0.1], thumb: [1.1, -0.5, -0.52, -0.52, -0.48, 0, 1.5],
    two: [0.1, 1, 1, -0.55, -0.5, 1.1, 0.1], three: [0.1, 1, 1, 1, -0.5, 0.9, 0.1], cup: [0.9, 0.82, 0.8, 0.78, 0.7, 0.15, 0.9], think: [0.95, 0.9, -0.5, -0.52, -0.48, 0.2, 0.7],
  };
  // poses: each arm is [out, up, wrist turn, hand] in arm lengths from the shoulder; 'chin', 'brow' and 'chest' are places on the character. r is the near hand, l the other (null: that arm rests)
  const POSES = {
    rest: { r: null, l: null },
    explain: { r: [0.42, -0.36, 0.75, 'cup'], l: null, tilt: 0.03 },
    open: { r: [0.6, -0.3, 0.85, 'open'], l: [0.6, -0.3, 0.85, 'open'], sh: 5 },
    point: { r: [0.62, -0.02, 0.95, 'point'], l: null, lean: 10, yaw: 0.12 },
    up: { r: [0.3, 0.36, 0.06, 'point'], l: null, lean: 4, sh: 4 },
    think: { r: ['chin', 0, -0.2, 'think'], l: null, tilt: 0.07 },
    shrug: { r: [0.62, -0.22, 1.15, 'open'], l: [0.62, -0.22, 1.15, 'open'], sh: 34, tilt: 0.1 },
    wave: { r: [0.5, 0.42, 0.1, 'open'], l: null, tilt: -0.05, wave: 1 },
    you: { r: [0.3, -0.16, 0.1, 'point'], l: null, lean: 8 },
    small: { r: [0.02, -0.34, -0.35, 'cup'], l: [0.02, -0.34, -0.35, 'cup'], pitch: 0.04 },
    down: { r: [0.36, -0.56, 2.2, 'point'], l: null, pitch: 0.1 },
    fist: { r: [0.3, -0.12, -0.1, 'fist'], l: null, lean: 6, pitch: 0.04 },
    hips: { r: [0.16, -0.62, -1.9, 'fist'], l: [0.16, -0.62, -1.9, 'fist'] },
    stop: { r: [0.3, 0.06, -0.04, 'flat'], l: null, lean: -8 },
    thumbsup: { r: [0.4, -0.2, 1.22, 'thumb'], l: null, tilt: 0.04 },
    one: { r: [0.34, 0.16, 0.04, 'point'], l: null }, two: { r: [0.34, 0.16, 0.04, 'two'], l: null }, three: { r: [0.34, 0.16, 0.04, 'three'], l: null },
    cheer: { r: [0.42, 0.62, 0.1, 'fist'], l: [0.42, 0.62, 0.1, 'fist'], sh: 22, hop: 1 },
    heart: { r: ['chest', 0, -1.05, 'flat'], l: null, tilt: 0.05 },
    facepalm: { r: ['brow', 0, -0.45, 'flat'], l: null, tilt: 0.06, pitch: 0.2, shut: 1 },
  };
  const PALIAS = { idle: 'rest', neutral: 'rest', none: 'rest', stand: 'rest', ready: 'rest', clasp: 'rest', easy: 'rest', talk: 'explain', present: 'explain', show: 'explain', explaining: 'explain', offer: 'open', wide: 'open', arms: 'open', big: 'open', tiny: 'small', lens: 'you', 'point-down': 'down', no: 'stop', goodbye: 'wave', me: 'heart', thumbs_up: 'thumbsup', count1: 'one', count2: 'two', count3: 'three', surprise: 'open', palms: 'open', both: 'open', welcome: 'open', pointing: 'point', 'point-up': 'up', idea: 'up', thinking: 'think', hello: 'wave', hi: 'wave', halt: 'stop', thumbs: 'thumbsup', 'thumbs-up': 'thumbsup', like: 'thumbsup', count: 'one', celebrate: 'cheer', heartfelt: 'heart', chest: 'heart' };
  // a word that asks for a gesture, when the maker gave none near it (English; other languages gesture on stressed words only)
  const ASKS = [[/^(hello|hi|hey|welcome|goodbye|bye)$/, 'wave'], [/^(never|stop|nobody|don't|won't|wrong)$/, 'stop'], [/^(three)$/, 'three'], [/^(two|both)$/, 'two'], [/^(first|one)$/, 'one'], [/^(everything|everyone|whole|huge|giant|world|all)$/, 'open'], [/^(tiny|little|small)$/, 'small'], [/^(think|wonder|maybe|imagine)$/, 'think'], [/^(idea|remember|important|up|above)$/, 'up'], [/^(perhaps|who|unknown|strange)$/, 'shrug'], [/^(love|heart|thank|thanks|promise)$/, 'heart'], [/^(perfect|great|yes)$/, 'thumbsup']];
  const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k;
  const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 };
  const sig = x => x < -30 ? 0 : x > 30 ? 1 : 1 / (1 + Math.exp(-x));
  const RATE = 60, SUB = 2;

  // the voice, read once: loudness (0 to 1 against its own loud parts), phrases and the words that stand out
  function voice(m) {
    const L = m.loud && m.loud.values && m.loud.values.length ? m.loud : null, vals = L ? L.values : [];
    const top = vals.length ? Math.max(0.02, vals.slice().sort((a, b) => a - b)[Math.floor(vals.length * 0.93)]) : 1;
    const raw = t => { if (!L) return 0; const f = t * L.fps, i = Math.floor(f), a = vals[clamp(i, 0, vals.length - 1)], b = vals[clamp(i + 1, 0, vals.length - 1)]; return clamp(lerp(a, b, f - i) / top, 0, 1.25) };
    const cueAt = t => { let lo = 0, hi = m.cues.length - 1; while (lo < hi) { const k = lo + hi + 1 >> 1; if (m.cues[k].start <= t) lo = k; else hi = k - 1 } return lo };
    const loud = L ? raw : t => { const c = m.cues[cueAt(t)]; return c ? { X: 0, A: 0.35, B: 0.5, C: 0.75, D: 1, E: 0.8, F: 0.6, G: 0.4, H: 0.65 }[c.shape] : 0 };
    const phrases = []; let cur = null;
    for (const c of m.cues) { if (c.shape === 'X' && c.end - c.start > 0.22) { if (cur) phrases.push(cur); cur = null; continue } if (c.shape === 'X' && !cur) continue; if (!cur) cur = { a: c.start, b: c.end }; else cur.b = c.end }
    if (cur) phrases.push(cur);
    const peak = (a, b) => { let v = 0, at = a; for (let t = a; t <= b; t += 1 / 60) { const x = loud(t); if (x > v) { v = x; at = t } } return [v, at] };
    const cand = (m.words || []).length ? m.words.map(w => { const [v, at] = peak(w.start, w.end); return { v, t: Math.max(w.start, at - 0.03), len: w.end - w.start, word: w.word } })
      : phrases.flatMap(p => { const out = []; for (let t = p.a; t < p.b; t += 0.3) { const [v, at] = peak(t, Math.min(p.b, t + 0.3)); out.push({ v, t: at, len: 0.3 }) } return out });
    const acc = [];
    cand.forEach((c, i) => { const near = cand.slice(Math.max(0, i - 4), i + 5), mean = near.reduce((s, x) => s + x.v, 0) / near.length, score = (c.v / Math.max(0.05, mean) - 1) * 2 + (c.len - 0.28) * 0.9 + (c.v - 0.55) * 0.5; if (c.v > 0.4 && score > 0.1) acc.push({ t: c.t, a: clamp(0.5 + score, 0.45, 1.2), word: c.word }) });
    const kept = []; for (const a of acc) { const l = kept[kept.length - 1]; if (!l || a.t - l.t > 0.62) kept.push(a); else if (a.a > l.a + 0.15) kept[kept.length - 1] = a }
    return { loud, phrases, accents: kept, cueAt, speaking: t => phrases.some(p => t >= p.a - 0.05 && t <= p.b + 0.05) };
  }

  // the mouth at one moment, from the shapes around it
  function mouthAt(m, V, t, out) {
    const at = t + 0.028, s = 0.021, i = V.cueAt(at); let sum = 0, wA = 0, wG = 0; for (const k of MK) out[k] = 0;
    for (let j = Math.max(0, i - 4); j < Math.min(m.cues.length, i + 5); j++) {
      const c = m.cues[j], S = SHAPES[c.shape] || SHAPES.X, w = (sig((c.end - at) / s) - sig((c.start - at) / s)) * S.d; if (w < 1e-4) continue;
      sum += w; if (c.shape === 'A') wA += w; if (c.shape === 'G') wG += w; for (const k of MK) out[k] += S[k] * w;
    }
    if (sum > 0) for (const k of MK) out[k] /= sum;
    const shut = clamp((wA / (sum || 1) - 0.35) / 0.4), bite = clamp((wG / (sum || 1) - 0.35) / 0.4), L = V.loud(t);
    out.o *= (0.62 + 0.5 * clamp(L)) * (1 - shut); out.o = lerp(out.o, 0.13, bite); out.pr = Math.max(out.pr, shut); out.bi = Math.max(out.bi * bite, bite);
    return out;
  }

  // the moving parts. Each: [speed in Hz, damping (1 = no overshoot)]
  const CH = {
    yaw: [1.9, 0.74], pitch: [2.5, 0.6], roll: [1.7, 0.66], tx: [1.15, 0.74], trot: [1.2, 0.7], ty: [1.9, 0.58], slump: [1, 0.9], shL: [2.5, 0.6], shR: [2.6, 0.6],
    gx: [11, 0.9], gy: [11, 0.9], raiseL: [5, 0.66], raiseR: [4.6, 0.66], inner: [4.4, 0.7], lid: [6, 0.75], low: [4.5, 0.8], smile: [3.6, 0.8], sside: [3.4, 0.8], pupil: [4, 0.9], gape: [4, 0.8],
  };
  for (const s of ['L', 'R']) { Object.assign(CH, { ['on' + s]: [2.3, 0.82], ['ax' + s]: [2.35, 0.7], ['ay' + s]: [2.75, 0.64], ['ar' + s]: [2.9, 0.5], ['sp' + s]: [4, 0.7], ['ta' + s]: [4, 0.7] }); for (let i = 0; i < 5; i++) CH['f' + i + s] = [4.6 - i * 0.22, 0.72] }
  // followers: hair, ears, scarves. Each trails the head (or chest) on its own spring
  const LAG = { h1: [2.1, 0.22], h2: [3.1, 0.26], h3: [1.5, 0.3], b1: [1.7, 0.28] };
  const NAMES = [...Object.keys(CH), 'blink', 'breath', 'jaw', 'say', ...MK, 'cheek', 'h1x', 'h1y', 'h2x', 'h2y', 'h3x', 'h3y', 'b1x', 'b1y', 'wave', 'puff'];
  const IX = Object.fromEntries(NAMES.map((n, i) => [n, i]));

  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  function emotionOf(n) { n = String(n || 'neutral').toLowerCase(); return own(EMOTIONS, n) ? n : own(EALIAS, n) ? EALIAS[n] : null }
  function poseOf(n) { n = String(n || 'rest').toLowerCase(); return own(POSES, n) ? n : own(PALIAS, n) ? PALIAS[n] : null }
  // a cue's time: its own t, or the start of its word (a repeated word: the next one after the cue before)
  function cueTimes(perf, m) {
    let last = -1; const clean = w => String(w).toLowerCase().replace(/[^\p{L}\p{N}']/gu, '');
    return ((perf && perf.cues) || []).filter(c => c && typeof c === 'object').map(c => { let t = c.t; if (t === undefined && c.word !== undefined) { const w = (m.words || []).find(w => clean(w.word) === clean(c.word) && w.start > last); t = w ? w.start : undefined } if (t !== undefined) last = t; return { ...c, t } });
  }

  // opts: { mouth, perf, seconds, seed, energy, emotion, side (0 alone; -1 or 1: where the other host sits), other (their mouth.json), arms (both | near: keep gestures to one side), small (gesture size) }
  function build(o) {
    const m = o.mouth, seconds = o.seconds || m.seconds, V = voice(m), O = o.other ? voice(o.other) : null, R = rng((o.seed >>> 0) * 2654435761 + 17 | 0), en = o.energy === undefined ? 1 : o.energy, side = o.side || 0;
    const keys = {}, pulses = []; for (const n in CH) keys[n] = [];
    const key = (n, t, v) => { keys[n].push({ t, v }) };
    const pulse = (n, t, v, len = 0.16) => { pulses.push({ n, a: t - 0.2, b: t - 0.06, v: -0.32 * v }, { n, a: t - 0.06, b: t - 0.06 + len, v }) };
    const base0 = emotionOf(o.emotion) || 'neutral';
    const cues = cueTimes(o.perf, m).filter(c => c.t !== undefined).sort((a, b) => a.t - b.t);
    const goAt = t => { let e = base0; for (const c of cues) { if (c.t > t) break; if (c.emotion && emotionOf(c.emotion)) e = emotionOf(c.emotion) } return EMOTIONS[e].go || 1 };
    // feelings
    const feel = (t, name) => {
      const e = EMOTIONS[name], g = (k, d = 0) => e[k] === undefined ? d : e[k], as = g('asym'), w = side ? side : 1;
      key('raiseL', t, g('raise') + (w < 0 ? as * 0.9 : -as * 0.35)); key('raiseR', t + 0.03, g('raise') + (w < 0 ? -as * 0.35 : as * 0.9)); key('inner', t, g('inner')); key('lid', t, g('lid', 1)); key('low', t + 0.02, g('low'));
      key('smile', t + 0.04, g('smile')); key('sside', t + 0.04, g('sside') * w); key('pupil', t, g('pupil', 1)); key('gape', t, g('gape')); key('shL', t + 0.06, g('sh')); key('shR', t + 0.08, g('sh')); key('slump', t + 0.08, g('slump'));
    };
    const eTimes = [[-9, base0]]; feel(-9, base0);
    for (const c of cues) if (c.emotion && emotionOf(c.emotion)) { const n = emotionOf(c.emotion); if (eTimes[eTimes.length - 1][1] !== n) { feel(c.t - 0.1, n); eTimes.push([c.t, n]); if (n === 'surprised' || n === 'excited') pulse('ty', c.t, -14 * en, 0.14) } }
    const eAt = t => { let n = base0; for (const [a, b] of eTimes) if (a <= t) n = b; return EMOTIONS[n] };
    // where it looks: eyes first, then the head, then the chest
    const look = (t, x, y, hold = 1) => { const e = eAt(t); key('gx', t - 0.07, clamp(x + (e.lookx || 0) * hold, -1, 1)); key('gy', t - 0.07, clamp(y + (e.looky || 0) * hold, -1, 1)) };
    const turn = (t, yaw, pitch, roll) => { const e = eAt(t); key('yaw', t, yaw); key('pitch', t + 0.02, pitch + (e.pitch || 0)); key('roll', t + 0.05, roll + (e.roll || 0)); key('tx', t + 0.1, yaw * 34); key('trot', t + 0.1, yaw * 0.05 + roll * 0.12) };
    const home = side * 0.3; turn(-9, home * 0.8, 0, 0); look(-9, side * 0.35, 0);
    const taken = cues.filter(c => c.look); const free = t => !taken.some(c => t > c.t - 0.3 && t < c.t + 1.6);
    let flip = R() < 0.5 ? -1 : 1;
    V.phrases.forEach((p, i) => { // a new thought: a small new angle, held until the next one
      if (!free(p.a)) return; flip = -flip; const amt = en * goAt(p.a);
      const cam = side && R() < 0.3; // a host mostly talks to the other, and now and then to us
      turn(p.a - 0.08, side ? (cam ? side * 0.05 : home) + flip * 0.03 : flip * (0.05 + R() * 0.09) * amt, (R() - 0.55) * 0.05 * amt, flip * (0.015 + R() * 0.045) * amt);
      look(p.a - 0.1, side ? (cam ? 0 : side * 0.55) : 0, 0);
      if (p.b - p.a > 2.6) { const mid = p.a + (p.b - p.a) * (0.45 + R() * 0.15); if (free(mid)) { turn(mid, (side ? home : 0) - flip * (0.04 + R() * 0.07) * amt, 0.01, -flip * (0.02 + R() * 0.03) * amt); if (!side && R() < 0.45) { look(mid, flip * 0.4, -0.16); look(mid + 0.55, 0, 0) } } }
      if (!side && i < V.phrases.length - 1 && V.phrases[i + 1].a - p.b > 0.5) { look(p.b + 0.14, -flip * 0.35, 0.22); } // a glance away while it thinks of the next line
    });
    // accents: brows, a nod on the beat and the shoulders
    const beats = [];
    V.accents.forEach(a => { const k = a.a * en * goAt(a.t); pulse('pitch', a.t + 0.02, 0.1 * k); pulse('ty', a.t + 0.05, 6 * k); pulse('raiseL', a.t - 0.05, 0.42 * k, 0.3); pulse('raiseR', a.t - 0.03, 0.42 * k, 0.3); pulse('lid', a.t - 0.02, 0.07 * k, 0.24); beats.push({ t: a.t, k }) });
    // hands
    const armKeys = [], flipArm = (P, left) => left ? { ...P, r: P.l, l: P.r } : P;
    const setArm = (t, s, A) => armKeys.push({ t, s, A });
    const pose = (t, name, until, left) => {
      const P = flipArm(POSES[name], left), k = (o.small || 1), st = t - 0.24; let used = false;
      for (const [s, A] of [['R', P.r], ['L', P.l]]) { setArm(st + (s === 'L' ? 0.05 : 0), s, A ? [typeof A[0] === 'string' ? A[0] : A[0] * k, A[1] * k, A[2], A[3]] : null); used = used || A }
      if (P.sh) { for (const n of ['shL', 'shR']) pulses.push({ n, a: st + 0.05, b: until, v: P.sh }) }
      if (P.tilt) pulses.push({ n: 'roll', a: st + 0.1, b: until, v: P.tilt * (left ? -1 : 1) }); if (P.pitch) pulses.push({ n: 'pitch', a: st, b: until, v: P.pitch }); if (P.lean) pulses.push({ n: 'tx', a: st, b: until, v: P.lean * (left ? -1 : 1) }); if (P.yaw) pulses.push({ n: 'yaw', a: st, b: until, v: P.yaw * (left ? -1 : 1) });
      if (P.shut) pulses.push({ n: 'lid', a: st, b: until, v: -1 }); if (P.hop) for (const d of [0, 0.36]) pulse('ty', t + d, -20, 0.14);
      if (P.wave) waves.push({ a: t, b: until, s: left ? 'L' : 'R' });
      if (used) ends.push(until); return used;
    };
    const waves = [], ends = []; setArm(-9, 'L', null); setArm(-9, 'R', null);
    const endOf = t => { const p = V.phrases.find(p => p.b > t + 0.5 && p.a < t + 1.4); return clamp((p ? p.b : t + 1.8) + 0.12, t + 1.1, t + 3.8) };
    const near = side > 0 ? true : false; // two hosts: gestures stay on the outer side
    const pc = cues.filter(c => c.pose && poseOf(c.pose));
    pc.forEach((c, i) => { const n = poseOf(c.pose), next = pc[i + 1] ? pc[i + 1].t : 1e9, until = n === 'think' ? Math.min(next, Math.max(endOf(c.t), c.t + 2.2)) : Math.min(next, endOf(c.t)), P = POSES[n]; const left = side && !P.l ? near : (c.look && c.look[0] < -0.2 && (n === 'point')); pose(c.t, n, until, left); if (next > until + 0.2) { setArm(until, 'R', null); setArm(until + 0.06, 'L', null) } });
    for (const c of cues) if (c.look) { const x = clamp(c.look[0], -1, 1), y = clamp(c.look[1] || 0, -1, 1); look(c.t, x, -y * 0.8, 0); turn(c.t, x * 0.36, -y * 0.2, x * 0.05); const back = c.t + 1.7; if (!cues.some(d => d !== c && d.look && d.t > c.t && d.t < back + 0.3)) { look(back, side * 0.35, 0); turn(back, home, 0, 0) } }
    let last = -9; // its own gestures, when the maker gave none nearby
    const clear = t => t > last + 1.4 && !pc.some(c => Math.abs(c.t - t) < 2.4 || (c.t < t && endOf(c.t) > t - 0.4)), used = {}, wants = [];
    if (en > 0.05) for (const w of m.words || []) { const x = String(w.word).toLowerCase().replace(/[’`]/g, "'").replace(/[^a-z']/g, ''), a = ASKS.find(a => a[0].test(x)); if (a && !used[a[1]] && (!side || !['open', 'shrug', 'small'].includes(a[1]))) { used[a[1]] = 1; wants.push({ t: w.start, n: a[1], k: 2 }) } }
    if (en > 0.05) [...beats, ...wants].sort((a, b) => a.t - b.t).forEach((b, i, all) => {
      if (b.n) { if (clear(b.t) && b.t > 0.2) { const nx = all.find(c => c.n && c.t > b.t + 1), until = Math.min(endOf(b.t), nx ? Math.max(b.t + 1, nx.t - 0.5) : 1e9), left = side ? near : R() < 0.35; pose(b.t, b.n, until, left); setArm(until, 'R', null); setArm(until + 0.06, 'L', null); last = until } return }
      if (wants.some(w => w.t > b.t && w.t < b.t + 2 && clear(w.t))) return;
      if (b.t < last + 1.5 || pc.some(c => Math.abs(c.t - b.t) < 2.4 || (c.t < b.t && endOf(c.t) > b.t - 0.4)) || R() > 0.34 + 0.3 * b.k) return;
      const x = R(), n = x < 0.55 ? 'explain' : x < 0.8 ? 'open' : x < 0.92 ? 'up' : 'heart', until = endOf(b.t), left = side ? near : R() < 0.4;
      pose(b.t, n, until, left); setArm(until, 'R', null); setArm(until + 0.06, 'L', null); last = until;
    });
    // the listener: looks at the one who talks, nods at their stressed words, reacts when they finish
    if (O) {
      const mine = t => V.phrases.some(p => t > p.a - 0.35 && t < p.b + 0.1);
      O.phrases.forEach((p, i) => {
        const a = p.a + 0.16; if (!mine(a)) { look(a, side * 0.8, 0.02, 0); turn(a + 0.06, side * 0.42, 0.02, side * (0.03 + R() * 0.05)); if (R() < 0.55) pulses.push({ n: 'smile', a: a + 0.3, b: p.b + 0.5, v: 0.25 }) }
        O.accents.filter(x => x.t > p.a && x.t < p.b).forEach((x, j) => { const t = x.t + 0.3; if (mine(t)) return; const r = R(); if (r < 0.5) { pulse('pitch', t, 0.13 * en, 0.15); if (r < 0.25) pulse('pitch', t + 0.36, 0.08 * en, 0.13) } else if (r < 0.78 || x.a > 1) { pulses.push({ n: 'raiseL', a: t - 0.1, b: t + 0.7, v: 0.55 }, { n: 'raiseR', a: t - 0.08, b: t + 0.72, v: 0.55 }, { n: 'lid', a: t - 0.1, b: t + 0.5, v: 0.1 }) } });
        if (!mine(p.b + 0.2)) { pulse('pitch', p.b + 0.2, 0.15 * en, 0.16); pulses.push({ n: 'roll', a: p.b + 0.1, b: p.b + 1, v: side * 0.05 }) }
      });
    }
    for (const n in keys) keys[n].sort((a, b) => a.t - b.t);
    // blinks: every 2 to 6 seconds, drawn to the end of a phrase or a turn of the eyes, sometimes a double
    const blinks = []; let bt = 0.9 + R() * 1.6; const draws = [...V.phrases.map(p => p.b + 0.05), ...keys.gx.filter(k => k.t > 0).map(k => k.t)].sort((a, b) => a - b);
    while (bt < seconds + 1) { const near = draws.find(d => Math.abs(d - bt) < 0.7); let t = near !== undefined && !(blinks.length && near - blinks[blinks.length - 1] < 0.8) ? near : bt; blinks.push(t); if (R() < 0.12) blinks.push(t + 0.27); bt = t + 2 + R() * R() * 4.5 + R() * 1.1 }
    const blinkAt = t => { let v = 0; for (const b of blinks) { const d = t - b; if (d < -0.09 || d > 0.24) continue; v = Math.max(v, d < 0 ? clamp(1 + d / 0.08) : d < 0.045 ? 1 : 1 - clamp((d - 0.045) / 0.17)) } return v * v * (3 - 2 * v) };

    // the face recording, when there is one (ARKit names)
    const F = o.perf && o.perf.face && o.perf.face.frames && o.perf.face.frames.length ? o.perf.face : null, fi = F ? Object.fromEntries(F.names.map((n, i) => [n, i])) : {}, ffps = (o.perf && o.perf.fps) || 30;
    const has = n => F && fi[n] !== undefined, face = (n, t) => { if (!has(n)) return 0; const f = clamp(t * ffps, 0, F.frames.length - 1), i = Math.floor(f), j = Math.min(F.frames.length - 1, i + 1); return lerp(+F.frames[i][fi[n]] || 0, +F.frames[j][fi[n]] || 0, f - i) };

    const N = Math.ceil(seconds * RATE) + 2, W = NAMES.length, data = new Float32Array(N * W), st = {}, ptr = {}, mo = {}, dt = 1 / RATE / SUB;
    for (const n in CH) { st[n] = [0, 0]; ptr[n] = 0 }
    pulses.sort((a, b) => a.a - b.a); armKeys.sort((a, b) => a.t - b.t);
    const arm = { L: { A: null, prev: null, t: -9 }, R: { A: null, prev: null, t: -9 } }; let ai = 0, pi = 0, live = [];
    const lag = {}; for (const n in LAG) lag[n] = [0, 0, 0, 0]; const PRE = 2; // two seconds before the first frame settle the springs
    let jawV = 0, jaw = 0, sp = 0, spk = 0;
    for (let i = -PRE * RATE * SUB; i < N * SUB; i++) {
      const t = i * dt;
      while (ai < armKeys.length && armKeys[ai].t <= t) { const k = armKeys[ai++], a = arm[k.s]; a.prev = a.A || a.prev; a.A = k.A; a.t = k.t }
      while (pi < pulses.length && pulses[pi].a <= t) live.push(pulses[pi++]); if (live.length) live = live.filter(p => p.b > t);
      const add = {}; for (const p of live) add[p.n] = (add[p.n] || 0) + p.v;
      mouthAt(m, V, t, mo); const L = clamp(V.loud(t)), speaking = V.speaking(t) ? 1 : 0; sp += (L - sp) * 0.06; spk += (speaking - spk) * 0.05;
      if (has('jawOpen')) { const j = face('jawOpen', t), pu = Math.max(face('mouthPucker', t), face('mouthFunnel', t) * 0.8); mo.o = clamp(j * 1.35); mo.r = pu; mo.w = clamp((face('mouthStretchLeft', t) + face('mouthStretchRight', t)) * 0.2, 0, 0.3) - pu * 0.5; mo.pr = clamp(face('mouthClose', t) + (face('mouthPressLeft', t) + face('mouthPressRight', t)) / 2); mo.o *= 1 - clamp(face('mouthClose', t) * 1.1); mo.tu = 0.8; mo.tl = 0.1; mo.bi = 0 }
      for (const n in CH) {
        let target = 0; const ks = keys[n]; if (ks.length) { while (ptr[n] + 1 < ks.length && ks[ptr[n] + 1].t <= t) ptr[n]++; const c = ks[ptr[n]], nx = ks[ptr[n] + 1]; target = c.t <= t ? c.v : 0; if (nx && t > nx.t - 0.12 && (n === 'yaw' || n === 'pitch' || n === 'roll')) target -= 0.16 * (nx.v - target) }
        const s = n.slice(-1), b = n.slice(0, -1), isArm = (s === 'L' || s === 'R') && /^(on|ax|ay|ar|sp|ta|f\d)$/.test(b);
        if (isArm) {
          const a = arm[s], A = a.A, late = /^(ar|sp|ta|f\d)$/.test(b) ? 0.07 : 0, use = A && t - a.t >= late ? A : a.prev, H = A && use ? HANDS[use[3]] : HANDS.relax;
          if (b === 'on') target = A ? 1 : 0;
          else if (b === 'ax') target = use && typeof use[0] === 'number' ? use[0] : 0; else if (b === 'ay') target = use && typeof use[0] === 'number' ? use[1] : 0; // the drawing adds the place for chin, brow and chest
          else if (b === 'ar') target = use ? use[2] : 0; else if (b === 'sp') target = H[5]; else if (b === 'ta') target = H[6]; else target = H[+b[1]];
          if (b === 'ay' && A && t - a.t < 0.1) target -= 0.1; // a small dip before the hand goes up
          if (b === 'ay' && use) for (const x of beats) { const d = t - x.t; if (d > -0.22 && d < -0.06) target += 0.06 * x.k; else if (d >= -0.06 && d < 0.1) target -= 0.13 * x.k }
          if (b === 'ar' && use) for (const x of beats) { const d = t - x.t; if (d > -0.04 && d < 0.14) target += 0.22 * x.k }
        }
        if (add[n]) target += add[n];
        if (n === 'pitch') target += 0.03 * (sp - 0.4) * spk * en;
        if (F) {
          if (n === 'yaw' && has('headYaw')) target = face('headYaw', t) * 0.9; else if (n === 'pitch' && has('headPitch')) target = face('headPitch', t) * 0.8; else if (n === 'roll' && has('headRoll')) target = face('headRoll', t);
          else if (n === 'raiseL' && has('browInnerUp')) target = face('browInnerUp', t) * 0.6 + face('browOuterUpLeft', t) - face('browDownLeft', t) * 0.7; else if (n === 'raiseR' && has('browInnerUp')) target = face('browInnerUp', t) * 0.6 + face('browOuterUpRight', t) - face('browDownRight', t) * 0.7;
          else if (n === 'inner' && has('browDownLeft')) target = face('browInnerUp', t) * 0.5 - (face('browDownLeft', t) + face('browDownRight', t)) * 0.5;
          else if (n === 'smile' && has('mouthSmileLeft')) target = (face('mouthSmileLeft', t) + face('mouthSmileRight', t)) * 0.6 - (face('mouthFrownLeft', t) + face('mouthFrownRight', t)) * 0.6; else if (n === 'sside' && has('mouthSmileLeft')) target = face('mouthSmileRight', t) - face('mouthSmileLeft', t);
          else if (n === 'lid' && has('eyeWideLeft')) target = 1 + (face('eyeWideLeft', t) + face('eyeWideRight', t)) * 0.2; else if (n === 'low' && has('eyeSquintLeft')) target = (face('eyeSquintLeft', t) + face('eyeSquintRight', t)) * 0.5;
          else if (n === 'gx' && has('eyeLookOutLeft')) target = clamp((face('eyeLookInLeft', t) + face('eyeLookOutRight', t) - face('eyeLookOutLeft', t) - face('eyeLookInRight', t)) * 0.8, -1, 1); else if (n === 'gy' && has('eyeLookUpLeft')) target = clamp((face('eyeLookDownLeft', t) + face('eyeLookDownRight', t) - face('eyeLookUpLeft', t) - face('eyeLookUpRight', t)) * 0.7, -1, 1);
        }
        const [hz, z] = CH[n], w = 6.2832 * hz * (F && /^(yaw|pitch|roll|raise|smile|inner)/.test(n) ? 3 : 1), q = st[n];
        if (i === -PRE * RATE * SUB) q[0] = target; q[1] += (w * w * (target - q[0]) - 2 * z * w * q[1]) * dt; q[0] += q[1] * dt;
      }
      { const w = 6.2832 * 8.5; jawV += (w * w * (mo.o - jaw) - 2 * 0.78 * w * jawV) * dt; jaw += jawV * dt }
      // followers trail the head: its turn, its tilt and the body's sway all pull on them
      const hx = st.tx[0] + st.yaw[0] * 120 + st.roll[0] * 260 + st.trot[0] * 500, hy = st.ty[0] + st.pitch[0] * 90 - (st.shL[0] + st.shR[0]) * 0.2 + jaw * 5, bx = st.tx[0] + st.trot[0] * 400, by = st.ty[0] - (st.shL[0] + st.shR[0]) * 0.4;
      for (const n in LAG) { const q = lag[n], w = 6.2832 * LAG[n][0], z = LAG[n][1], X = n === 'b1' ? bx : hx, Y = n === 'b1' ? by : hy; if (i === -PRE * RATE * SUB) { q[0] = X; q[1] = Y } q[2] += (w * w * (X - q[0]) - 2 * z * w * q[2]) * dt; q[3] += (w * w * (Y - q[1]) - 2 * z * w * q[3]) * dt; q[0] += q[2] * dt; q[1] += q[3] * dt }
      if (i >= 0 && i % SUB === 0) {
        const k = i / SUB * W; for (const n in CH) data[k + IX[n]] = st[n][0];
        const ph = (t / 3.7 + 0.15) % 1, br = ph < 0.42 ? 0.5 - 0.5 * Math.cos(Math.PI * ph / 0.42) : 0.5 + 0.5 * Math.cos(Math.PI * (ph - 0.42) / 0.58); // in quicker than out
        data[k + IX.blink] = F && has('eyeBlinkLeft') ? clamp((face('eyeBlinkLeft', t) + face('eyeBlinkRight', t)) * 0.62) : blinkAt(t); data[k + IX.breath] = br; data[k + IX.jaw] = Math.max(0, jaw); data[k + IX.say] = spk;
        for (const c of MK) data[k + IX[c]] = mo[c]; data[k + IX.cheek] = clamp(Math.max(0, st.smile[0]) * 0.7 + Math.max(0, mo.w) * 1.2, 0, 1); data[k + IX.puff] = face('cheekPuff', t) || mo.pr * 0.12;
        for (const n in LAG) { data[k + IX[n + 'x']] = clamp(lag[n][0] - (n === 'b1' ? bx : hx), -70, 70); data[k + IX[n + 'y']] = clamp(lag[n][1] - (n === 'b1' ? by : hy), -50, 50) }
        let wv = 0; for (const x of waves) if (t > x.a - 0.05 && t < x.b) { const d = t - x.a, e = clamp((d + 0.05) / 0.15) * clamp((x.b - t) / 0.25) * Math.exp(-Math.max(0, d - 1) * 1.2); wv = Math.sin((d + 0.05) * 6.2832 * 2.3) * 0.36 * e } data[k + IX.wave] = wv;
      }
    }
    // which place (chin, brow, chest) each hand goes to, blended in and out with the arm
    const places = { L: [], R: [] }; for (const k of armKeys) if (k.A) places[k.s].push({ t: k.t, p: typeof k.A[0] === 'string' ? k.A[0] : null }); // a hand going down keeps its place while the arm lets go
    const sample = (t, out = {}) => { const f = clamp(t * RATE, 0, N - 2), i = Math.floor(f), a = f - i, p = i * W, q = p + W; for (let k = 0; k < W; k++) out[NAMES[k]] = data[p + k] + (data[q + k] - data[p + k]) * a; for (const s of ['L', 'R']) { let now = null, was = null, t0 = -9, t1 = 1e9; for (const x of places[s]) { if (x.t > t) { t1 = x.t; break } was = now; now = x.p; t0 = x.t } const e = clamp((t - t0) / 0.42), k = e * e * (3 - 2 * e); const d = t - t0, c = clamp((d - 0.3) / 0.35); out['calm' + s] = Math.min(clamp((t1 - t) / 0.16), c * c * (3 - 2 * c)); /* 0 while the hand is on its way from one pose to the next */ out['place' + s] = now || was; out['placek' + s] = now ? (was === now ? 1 : k) : was ? 1 - k : 0 } return out };
    return { seconds, sample, accents: V.accents, phrases: V.phrases, blinks, cues, N, data };
  }
  return { SHAPES, EMOTIONS, POSES, HANDS, NAMES, emotionOf, poseOf, cueTimes, voice, mouthAt, build, rng, clamp, lerp };
}
