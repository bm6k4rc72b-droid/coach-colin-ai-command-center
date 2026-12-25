// The performance behind host3d.mjs: mouth.json and performance.json become a full-body pose for any second. Plain
// functions with nothing from Node or three.js: host3d.mjs imports them, and writes this file into the film page as it
// is (the word "export" taken off). Everything here depends on t alone: no clock, no random numbers but a seeded hash.
// Built from: the ideas of met4citizen/TalkingHead (MIT, Copyright (c) 2023-2024 Mika Suominen: moods, gesture templates,
// eye contact while speaking) and hackerlolord/roblox-shorts-skill-suite (MIT: a character who does not move looks
// broken); the VRM file layout follows pixiv/three-vrm (MIT). Notices: vendor/host3d/NOTICES.md

// ---------- maths ----------
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x) };
export const rnd = (seed, n) => { let a = (Math.imul(seed | 0, 2654435761) + Math.imul(n | 0, 1597334677) + 0x6D2B79F5) | 0; a = Math.imul(a ^ a >>> 15, a | 1); a ^= a + Math.imul(a ^ a >>> 7, a | 61); return ((a ^ a >>> 14) >>> 0) / 4294967296 };
// a spring let go at t = 0, from 0 to 1: starts still, passes the mark a little, settles
export const step = (t, w = 12, z = 0.72) => { if (t <= 0) return 0; if (t > 24 / w) return 1; const d = w * Math.sqrt(Math.max(1e-6, 1 - z * z)); return 1 - Math.exp(-z * w * t) * (Math.cos(d * t) + z * w / d * Math.sin(d * t)) };
// a soft hill between a and b, 1 in the middle
export const hill = (t, a, b) => t <= a || t >= b ? 0 : 0.5 - 0.5 * Math.cos(2 * Math.PI * (t - a) / (b - a));

// ---------- the mouth ----------
export const SHAPES = 'ABCDEFGHX';
//                 jaw   wide  round press teeth tongue bite
export const MOUTH = {
  A: [0.00, 0.10, 0.00, 1.0, 0.0, 0.0, 0.0], B: [0.17, 0.55, 0.00, 0.0, 1.0, 0.0, 0.0], C: [0.46, 0.45, 0.00, 0.0, 0.7, 0.2, 0.0],
  D: [0.92, 0.25, 0.00, 0.0, 0.6, 0.5, 0.0], E: [0.50, -0.25, 0.60, 0.0, 0.2, 0.2, 0.0], F: [0.22, -0.60, 1.00, 0.0, 0.0, 0.0, 0.0],
  G: [0.13, 0.20, 0.00, 0.0, 1.0, 0.0, 1.0], H: [0.42, 0.25, 0.00, 0.0, 0.6, 1.0, 0.0], X: [0.00, 0.00, 0.00, 0.0, 0.0, 0.0, 0.0] };
// each shape as the weights a model's own mouth shapes want (VRM vowels; Oculus visemes; ARKit)
export const VRM_SHAPE = { A: {}, B: { ih: 0.45, ee: 0.2 }, C: { ee: 0.65, aa: 0.2 }, D: { aa: 1 }, E: { oh: 0.9 }, F: { ou: 1 }, G: { ih: 0.3 }, H: { aa: 0.35, ih: 0.3 }, X: {} };
export const OCULUS_SHAPE = { A: { PP: 1 }, B: { I: 0.45, SS: 0.4 }, C: { E: 0.85 }, D: { aa: 1 }, E: { O: 0.9 }, F: { U: 1 }, G: { FF: 1 }, H: { nn: 0.8, aa: 0.2 }, X: { sil: 1 } };
export const ARKIT_SHAPE = {
  A: { mouthClose: 0.05, mouthPressLeft: 0.45, mouthPressRight: 0.45, mouthRollLower: 0.25, mouthRollUpper: 0.2 }, B: { jawOpen: 0.1, mouthStretchLeft: 0.2, mouthStretchRight: 0.2, mouthLowerDownLeft: 0.3, mouthLowerDownRight: 0.3, mouthUpperUpLeft: 0.15, mouthUpperUpRight: 0.15 },
  C: { jawOpen: 0.28, mouthLowerDownLeft: 0.3, mouthLowerDownRight: 0.3, mouthStretchLeft: 0.2, mouthStretchRight: 0.2 }, D: { jawOpen: 0.55, mouthLowerDownLeft: 0.2, mouthLowerDownRight: 0.2 },
  E: { jawOpen: 0.3, mouthFunnel: 0.6 }, F: { jawOpen: 0.12, mouthPucker: 0.75, mouthFunnel: 0.25 }, G: { jawOpen: 0.05, mouthRollLower: 0.6, mouthUpperUpLeft: 0.35, mouthUpperUpRight: 0.35 },
  H: { jawOpen: 0.24, tongueOut: 0.12, mouthUpperUpLeft: 0.15, mouthUpperUpRight: 0.15 }, X: {} };

// lips: every cue is eased into its neighbours by a soft window (110 ms), and a closed or bitten mouth (M B P, F V) is
// held long enough to be seen on at least one frame, whatever the vowels around it do
export function makeMouth(m, fps = 24) {
  const cues = m.cues || [], H = 0.055, LEAD = 0.02, cdf = x => { const u = clamp(x / H, -1, 1); return 0.5 + 0.5 * u + Math.sin(Math.PI * u) / (2 * Math.PI) };
  const L = m.loud && m.loud.values || [], lf = m.loud && m.loud.fps || 60, has = L.length > 0;
  const loud = t => { if (!has) return 0.6; const x = t * lf; let a = 0, w = 0; for (let k = -3; k <= 3; k++) { const i = Math.floor(x) + k, g = 1 - Math.abs(x - i) / 4.5; if (i >= 0 && i < L.length && g > 0) { a += g * L[i]; w += g } } return w ? a / w : 0 };
  const hold = Math.max(0.05, 1.15 / fps);
  const mix = t0 => {
    const t = t0 + LEAD, w = {}; let lo = 0, hi = cues.length - 1;
    while (lo < hi) { const k = (lo + hi) >> 1; if (cues[k].end < t - H) lo = k + 1; else hi = k }
    for (let i = lo; i < cues.length && cues[i].start <= t + H; i++) { const c = cues[i], k = cdf(t - c.start) - cdf(t - c.end); if (k > 0) w[c.shape] = (w[c.shape] || 0) + k }
    let shut = 0, bite = 0;
    for (let i = Math.max(0, lo - 2); i < cues.length && cues[i].start <= t + 0.15; i++) { const c = cues[i]; if (c.shape !== 'A' && c.shape !== 'G') continue;
      const mid = (c.start + c.end) / 2, h = Math.max((c.end - c.start) / 2, hold / 2), d = Math.abs(t - mid) - h, v = 1 - smooth(d / 0.055); if (c.shape === 'A') shut = Math.max(shut, v); else bite = Math.max(bite, v) }
    return { w, shut, bite };
  };
  const at = t => {
    const { w, shut, bite } = mix(t), o = [0, 0, 0, 0, 0, 0, 0]; for (const s in w) for (let k = 0; k < 7; k++) o[k] += w[s] * (MOUTH[s] || MOUTH.X)[k];
    const g = has ? 0.62 + 0.55 * Math.sqrt(clamp(loud(t))) : 0.95;
    return { jaw: clamp(o[0] * g * (1 - shut) * (1 - 0.75 * bite)), wide: o[1], round: clamp(o[2]), press: Math.max(clamp(o[3]), shut), teeth: clamp(o[4]), tongue: clamp(o[5]), bite, talk: 1 - clamp(w.X || 0), shapes: w, shut, gain: g };
  };
  return { at, loud, has };
}

// ---------- poses ----------
// hands in lengths of the arm from its own shoulder: x out from the body, y up, z to the lens. f fingers point, n the
// palm faces, e the elbow falls, c curl of thumb, index, middle, ring, little (0 straight, 1 closed), s shoulder lift, b how much a
// stiff-limbed host still bends its elbow for it
const ARM = {
  hang: { p: [0.17, -0.94, 0.08], f: [-0.04, -1, 0.14], n: [-1, 0, -0.1], e: [0.5, -0.1, -1], c: [0.25, 0.22, 0.28, 0.32, 0.36], s: 0 },
  ready: { p: [-0.2, -0.58, 0.6], f: [-0.8, 0.08, 0.5], n: [-0.45, -0.25, -0.85], e: [0.9, -0.5, -0.4], c: [0.3, 0.25, 0.32, 0.38, 0.42], s: 0.05 },
  hip: { b: 1, p: [0.34, -0.62, 0.02], f: [-0.75, -0.5, 0.3], n: [-0.5, 0.1, -0.85], e: [1, 0, -0.55], c: [0.2, 0.3, 0.4, 0.5, 0.5], s: 0.08 },
  present: { p: [0.56, -0.34, 0.6], f: [0.62, 0.2, 0.75], n: [0.05, 0.95, 0.3], e: [0.45, -0.85, -0.3], c: [0.05, 0.05, 0.12, 0.2, 0.26], s: 0.05 },
  offer: { p: [0.14, -0.4, 0.76], f: [0.16, 0.22, 1], n: [-0.1, 0.95, 0.05], e: [0.7, -0.75, -0.3], c: [0.08, 0.08, 0.14, 0.2, 0.26], s: 0.05 },
  wide: { p: [0.78, -0.18, 0.46], f: [0.72, 0.5, 0.5], n: [-0.45, 0.3, 0.85], e: [0.5, -0.8, -0.35], c: [0.02, 0.02, 0.06, 0.1, 0.14], s: 0.12 },
  small: { p: [-0.12, -0.24, 0.74], f: [-0.1, 0.55, 0.85], n: [-1, 0.05, 0], e: [0.95, -0.5, -0.2], c: [0.05, 0.2, 0.28, 0.34, 0.4], s: 0.1 },
  point: { p: [0.72, 0.04, 0.5], f: [0.86, 0.34, 0.36], n: [0.1, -0.45, 0.9], e: [0.35, -0.95, -0.2], c: [0.6, 0, 1, 1, 1], s: 0.1 },
  lens: { p: [0.2, -0.16, 0.84], f: [0, 0.16, 1], n: [-0.55, -0.85, 0.1], e: [0.7, -0.75, -0.2], c: [0.6, 0, 1, 1, 1], s: 0.1 },
  palm: { p: [0.3, -0.02, 0.76], f: [0.04, 1, 0.06], n: [-0.06, -0.05, 1], e: [0.7, -0.8, -0.2], c: [0.05, 0, 0, 0.02, 0.05], s: 0.12 },
  heart: { b: 0.7, p: [-0.36, -0.3, 0.56], f: [-0.9, 0.4, 0.05], n: [-0.05, -0.1, -1], e: [1, -0.5, 0.1], c: [0.15, 0.1, 0.12, 0.15, 0.2], s: 0.08 },
  chin: { b: 1, p: [0.05, -0.1, 0.02], f: [-0.5, 0.85, 0.12], n: [-0.45, 0, -0.9], e: [0.5, -1, 0.1], c: [0.2, 0.25, 0.95, 1, 1], s: 0.1, at: 'chin' },
  up: { p: [0.42, 0.26, 0.62], f: [0.04, 1, 0.12], n: [-0.35, 0, 0.94], e: [0.6, -0.9, -0.1], c: [0.7, 0, 1, 1, 1], s: 0.22 },
  down: { p: [0.34, -0.5, 0.72], f: [0.06, -0.55, 0.85], n: [-0.1, -0.85, -0.5], e: [0.9, -0.2, -0.3], c: [0.1, 0.05, 0.1, 0.14, 0.2], s: 0 },
  one: { p: [0.34, 0.04, 0.68], f: [0.02, 1, 0.1], n: [-0.15, 0, 1], e: [0.65, -0.85, -0.2], c: [0.85, 0, 1, 1, 1], s: 0.12 },
  two: { p: [0.34, 0.04, 0.68], f: [0.02, 1, 0.1], n: [-0.15, 0, 1], e: [0.65, -0.85, -0.2], c: [0.85, 0, 0, 1, 1], s: 0.12 },
  three: { p: [0.34, 0.04, 0.68], f: [0.02, 1, 0.1], n: [-0.15, 0, 1], e: [0.65, -0.85, -0.2], c: [0.9, 0, 0, 0, 1], s: 0.12 },
  thumb: { p: [0.16, -0.22, 0.76], f: [-0.25, 0.12, 1], n: [-1, 0, -0.2], e: [0.8, -0.7, -0.2], c: [-0.25, 1, 1, 1, 1], s: 0.08 },
  fist: { b: 0.6, p: [0.2, -0.06, 0.62], f: [-0.05, 0.95, 0.3], n: [-0.9, 0.05, 0.3], e: [0.7, -0.85, -0.1], c: [0.8, 1, 1, 1, 1], s: 0.15 },
  wave: { p: [0.6, 0.34, 0.5], f: [0.1, 1, 0.04], n: [-0.05, 0, 1], e: [0.6, -0.9, -0.1], c: [0.05, 0, 0.02, 0.04, 0.08], s: 0.2 },
  shrug: { p: [0.58, -0.44, 0.52], f: [0.85, 0.22, 0.45], n: [0.05, 0.95, 0.25], e: [0.35, -0.95, -0.1], c: [0.05, 0.08, 0.14, 0.2, 0.25], s: 0.85 },
};
// a pose: the lead arm, the other arm, and what the body adds [lean, turn, tilt, head down, head turn, head tilt] (turn and tilt to the lead side)
const POSE = {
  rest: ['hang', 'hang', [0, 0, 0, 0, 0, 0]], ready: ['ready', 'ready', [0.01, 0, 0, 0, 0, 0]], clasp: ['ready', 'ready', [0.01, 0, 0, 0, 0, 0]], easy: ['ready', 'hang', [0, 0.02, 0, 0, 0, 0]], hips: ['hip', 'hip', [-0.02, 0, 0, 0, 0, 0.02]],
  present: ['present', 'ready', [0.02, 0.1, 0, 0, 0.04, 0.03]], offer: ['offer', 'offer', [0.05, 0, 0, -0.02, 0, 0]], wide: ['wide', 'wide', [-0.03, 0, 0, -0.06, 0, 0]], small: ['small', 'small', [0.05, 0, 0, 0.07, 0, 0.03]],
  point: ['point', 'hang', [0.01, 0.14, 0, 0, 0.1, 0.02]], you: ['lens', 'ready', [0.06, 0.03, 0, 0.02, 0, 0.02]], stop: ['palm', 'hang', [-0.03, -0.04, 0, 0.03, 0, 0]], me: ['heart', 'hang', [-0.01, 0, 0, 0.05, 0, 0.06]], think: ['chin', 'ready', [0.03, -0.04, 0, 0.03, -0.1, 0.1]],
  up: ['up', 'hang', [-0.02, 0.04, 0, -0.07, 0, 0]], down: ['down', 'hang', [0.05, 0, 0, 0.07, 0, 0]], one: ['one', 'ready', [0, 0.04, 0, 0, 0, 0.03]], two: ['two', 'ready', [0, 0.04, 0, 0, 0, 0.03]], three: ['three', 'ready', [0, 0.04, 0, 0, 0, 0.03]],
  thumbsup: ['thumb', 'hang', [0.03, 0, 0, 0.02, 0, 0.05]], fist: ['fist', 'ready', [0.05, 0.04, 0, 0.05, 0, 0]], wave: ['wave', 'hang', [0, 0.03, 0, -0.02, 0, 0.08]], shrug: ['shrug', 'shrug', [-0.02, 0, 0, -0.02, 0, 0.12]],
};
export const POSES = Object.keys(POSE);
const POSE_ALIAS = { idle: 'rest', neutral: 'rest', stand: 'rest', explain: 'present', show: 'present', open: 'wide', arms: 'wide', big: 'wide', tiny: 'small', no: 'stop', halt: 'stop', hello: 'wave', hi: 'wave', goodbye: 'wave', heart: 'me', chest: 'me', 'thumbs-up': 'thumbsup', thumbs_up: 'thumbsup', count1: 'one', count2: 'two', count3: 'three', thinking: 'think', 'point-up': 'up', 'point-down': 'down', lens: 'you' };
export const poseName = n => { const k = String(n ?? '').trim().toLowerCase(); return POSE[k] ? k : POSE_ALIAS[k] || null };
// what a word asks of the hands, when nobody directed it. Ordered: the first list that has the word wins
const GESTURE = [
  [/^(hello|hi|hey|welcome|goodbye|bye)$/, 'wave', 3], [/^(never|stop|no|nobody|nothing|not|don'?t|won'?t|can'?t|wrong|avoid|without)$/, 'stop', 2.2], [/^(one|first|once|single|only)$/, 'one', 2], [/^(two|second|twice|both|pair)$/, 'two', 2], [/^(three|third)$/, 'three', 2.2],
  [/^(big|bigger|huge|giant|whole|all|every|everything|everyone|entire|world|massive|large|wide|open|ocean|sky|million|billion|thousands?)$/, 'wide', 2], [/^(small|smaller|tiny|little|narrow|close|short|thin|detail|details|inside)$/, 'small', 2], [/^(up|rise|rises|higher|high|more|grow|grows|top|above|moon|sun|stars?)$/, 'up', 1.6], [/^(down|fall|falls|lower|low|less|under|below|deep|sink|ground)$/, 'down', 1.6],
  [/^(think|thought|idea|imagine|wonder|remember|maybe|guess|secret)$/, 'think', 1.8], [/^(why|how|what|who|where|perhaps|unknown|strange|weird)$/, 'shrug', 1.5], [/^(love|feel|heart|myself|promise|honest|honestly|thanks|thank)$/, 'me', 1.7], [/^(you|your|yours|yourself)$/, 'you', 1.3], [/^(i|i'm|me|my|mine|we|our)$/, 'me', 0.9], [/^(win|won|strong|power|fight|must|always|hard)$/, 'fist', 1.5], [/^(great|good|perfect|yes|easy|works|done|right)$/, 'thumbsup', 1.4], [/^(this|here|look|see|watch|that|there|now)$/, 'present', 1.2],
];
const SMALL = /^(a|an|the|of|to|in|on|at|and|or|but|is|are|was|were|be|been|it|its|it's|as|by|for|from|with|so|than|then|that|this|if|he|she|they|them|his|her|their|we|us|our|i|you|your|my|me|do|does|did|has|have|had|will|would|can|could|just|very|into|about)$/;

// ---------- feelings ----------
//              smile browUp browIn browDown wide squint lid  headDown
const MOOD = { neutral: [0.2, 0, 0, 0, 0, 0, 0, 0], happy: [0.8, 0.28, 0, 0, 0, 0.3, 0, -0.02], excited: [0.95, 0.6, 0, 0, 0.4, 0.05, 0, -0.04], sad: [-0.55, 0.1, 0.95, 0, 0, 0, 0.28, 0.09], angry: [-0.4, 0, 0, 1, 0, 0.35, 0, 0.06], surprised: [0.02, 1, 0.1, 0, 0.95, 0, 0, -0.05], relaxed: [0.42, 0.05, 0, 0, 0, 0.1, 0.16, 0], thinking: [-0.02, 0.35, 0.15, 0.15, 0, 0.18, 0, 0], serious: [-0.1, 0, 0, 0.35, 0, 0.1, 0, 0.02] };
export const EMOTIONS = Object.keys(MOOD);
const MOOD_ALIAS = { joy: 'happy', smile: 'happy', laugh: 'excited', fun: 'relaxed', calm: 'relaxed', sorrow: 'sad', worried: 'sad', mad: 'angry', shocked: 'surprised', surprise: 'surprised', scared: 'surprised', curious: 'thinking', think: 'thinking', none: 'neutral' };
export const emotionName = n => { const k = String(n ?? '').trim().toLowerCase(); return MOOD[k] ? k : MOOD_ALIAS[k] || null };
export const MOOD_VRM = { neutral: {}, happy: { happy: 0.55 }, excited: { happy: 0.75 }, sad: { sad: 0.75 }, angry: { angry: 0.75 }, surprised: { surprised: 0.8 }, relaxed: { relaxed: 0.6 }, thinking: { relaxed: 0.12 }, serious: { angry: 0.2 } };

const bare = w => String(w || '').toLowerCase().replace(/[’`]/g, "'").replace(/^[^a-z0-9']+|[^a-z0-9']+$/g, '');

// ---------- the plan: every blink, look, beat, breath and gesture of the film, decided once ----------
export function plan(m, perf, o = {}) {
  const S = m.seconds, seed = o.seed | 0, words = (m.words || []).filter(w => w && Number.isFinite(w.start)), mouth = makeMouth(m, o.fps || 24), R = n => rnd(seed, n);
  const cues = [];
  for (const c of (perf && perf.cues) || []) { // a cue named by a word fires when that word starts
    let t = c.t; if (t === undefined && c.word !== undefined) { const w = words.find(x => bare(x.word) === bare(c.word)); if (!w) continue; t = w.start }
    if (Number.isFinite(t)) cues.push({ ...c, t });
  }
  cues.sort((a, b) => a.t - b.t);
  // phrases: words with less than 0.3 s between them, broken at a full stop too
  const phrases = []; const add = (a, b, ws) => phrases.push({ a, b, ws });
  if (words.length) { let run = [words[0]]; for (let i = 1; i <= words.length; i++) { const p = words[i - 1], w = words[i]; if (!w || w.start - p.end > 0.3 || (/[.?!]["')]*$/.test(p.word) && w.start - p.end > 0.12)) { add(run[0].start, p.end, run); run = w ? [w] : [] } else run.push(w) } }
  else { let a = null, b = 0; for (const c of m.cues || []) if (c.shape !== 'X') { if (a === null) a = c.start; else if (c.start - b > 0.28) { add(a, b, []); a = c.start } b = c.end } if (a !== null) add(a, b, []) }
  // stressed words: loud, long, and not a little joining word; at least 0.55 s apart
  const cand = [];
  for (const w of words) { let pk = 0; for (let t = w.start; t <= w.end; t += 0.02) pk = Math.max(pk, mouth.loud(t)); const len = clamp((w.end - w.start) / 0.45, 0.2, 1.2); cand.push({ t: w.start + Math.min(0.09, (w.end - w.start) * 0.35), v: (SMALL.test(bare(w.word)) ? 0.22 : 1) * (0.45 + pk) * (0.5 + 0.5 * len), w }) }
  if (!words.length && mouth.has) for (let t = 0.1; t < S; t += 0.02) { const v = mouth.loud(t); if (v > 0.35 && v >= mouth.loud(t - 0.02) && v > mouth.loud(t + 0.02) && v >= mouth.loud(t - 0.1) && v >= mouth.loud(t + 0.1)) cand.push({ t, v }) }
  const top = cand.reduce((a, c) => Math.max(a, c.v), 0) || 1, beats = [];
  for (const c of cand.slice().sort((a, b) => b.v - a.v || a.t - b.t)) if (c.v > top * 0.45 && beats.every(b => Math.abs(b.t - c.t) >= 0.55)) beats.push({ t: c.t, v: c.v / top, w: c.w });
  beats.sort((a, b) => a.t - b.t);
  const phraseAt = t => phrases.find(p => t >= p.a - 0.2 && t <= p.b + 0.05), nextPhrase = t => phrases.find(p => p.a > t);

  // hands
  const posed = cues.filter(c => c.pose !== undefined && poseName(c.pose)), wants = [];
  for (const c of posed) wants.push({ hit: c.t, pose: poseName(c.pose), side: /^(left|right)$/.test(c.hand || '') ? (c.hand === 'left' ? 1 : -1) : 0, v: 99 });
  if (o.gestures !== false) {
    const auto = []; words.forEach((w, i) => { const b = bare(w.word); for (const [re, pose, v] of GESTURE) if (re.test(b)) { const s = beats.some(x => x.w === w) ? 1 : 0; auto.push({ hit: w.start, pose, side: 0, v: v + s + 0.3 * R(900 + i) }); break } });
    beats.forEach((b, i) => { if (b.v > 0.72 && R(1500 + i) < 0.55) auto.push({ hit: b.t - 0.05, pose: ['present', 'offer', 'small', 'present'][Math.floor(R(1600 + i) * 4)], side: 0, v: 0.6 + 0.4 * b.v }) });
    auto.sort((a, b) => b.v - a.v || a.hit - b.hit);
    const used = {}; for (const a of auto) { if (a.hit < 0.25 && a.pose !== 'wave') continue; if ((used[a.pose] || 0) >= 1 + Math.floor(S / 9)) continue; if (wants.every(w => Math.abs(w.hit - a.hit) >= (w.v === 99 ? 1.7 : 1.45))) { wants.push(a); used[a.pose] = (used[a.pose] || 0) + 1 } }
  }
  wants.sort((a, b) => a.hit - b.hit);
  const moves = [{ t: -9, pose: o.start || 'rest', side: -1 }]; let side = -1; const LEAD = 0.27;
  const talking = phrases.filter(p => p.b - p.a > 0.5);
  wants.forEach((w, i) => {
    side = w.side || (R(400 + i) < 0.3 ? -side : side); const t = Math.max(-0.4, w.hit - LEAD); moves.push({ t, pose: w.pose, side, hit: w.hit });
    if (w.pose === 'rest') return; const p = phraseAt(w.hit), end = Math.max(w.hit + (w.pose === 'wave' ? 1.5 : 0.95), Math.min(p ? p.b + 0.1 : 0, w.hit + 1.9)), nx = wants[i + 1];
    if (!nx || nx.hit - LEAD - end > 0.45) { const nt = nextPhrase(end - 0.1), more = (p && p.b > end + 0.3) || (nt && nt.a - end < 0.9); moves.push({ t: end, pose: more ? 'ready' : 'rest', side }); if (more) { const q = talking.filter(x => x.b > end && (!nx || x.b < nx.hit - 0.8)).pop(); if (q) { const tail = nx && nx.hit - q.b < 1.6 ? null : q.b + 0.35; if (tail && tail > end + 0.5) moves.push({ t: tail, pose: 'rest', side }) } } }
  });
  // hands come up for the first long phrase that has no gesture near its start
  if (talking.length && o.gestures !== false) for (const p of talking) { const free = moves.every(k => k.t < -5 || k.t > p.a + 1.3 || k.t < p.a - 1.6), now = moves.filter(k => k.t <= p.a).pop(); if (free && now && now.pose === 'rest' && p.b - p.a > 1.2) { moves.push({ t: p.a + 0.05, pose: R(700 + Math.round(p.a * 10)) < 0.6 ? 'ready' : 'easy', side }); const later = moves.some(k => k.t > p.a + 0.1); if (!later) moves.push({ t: p.b + 0.4, pose: 'rest', side }) } }
  moves.sort((a, b) => a.t - b.t);

  // feelings: the base mood, the cues (held until the next one), and a raised brow on a question
  const moods = [{ t: -9, e: o.emotion && MOOD[o.emotion] ? o.emotion : 'neutral' }]; for (const c of cues) if (c.emotion !== undefined && emotionName(c.emotion)) moods.push({ t: c.t - 0.12, e: emotionName(c.emotion) });

  // eyes: on the lens most of the time, away for a moment as a new thought starts, back on the stressed word
  const looks = [{ t: -9, x: 0, y: 0 }], asked = cues.filter(c => Array.isArray(c.look) && c.look.length === 2 && c.look.every(Number.isFinite));
  { let i = 0; const starts = phrases.map(p => p.a).filter(t => t > 1.4 && t < S - 1.2), tries = starts.length ? starts : []; let last = -2;
    for (const t of tries) { i++; if (t - last < 2.2 || R(2000 + i) < 0.35) continue; last = t; const s = R(2100 + i) < 0.5 ? -1 : 1, up = R(2200 + i) < 0.6; const back = Math.min(t + 0.5 + 0.35 * R(2300 + i), (beats.find(b => b.t > t + 0.28) || { t: 1e9 }).t); looks.push({ t: t - 0.14, x: s * (0.16 + 0.16 * R(2400 + i)), y: up ? 0.07 + 0.08 * R(2500 + i) : -0.1 - 0.06 * R(2500 + i) }, { t: back, x: 0, y: 0 }) }
    let q = last > 0 ? last + 3 : 3.2; if (!tries.length) for (; q < S - 1.5; q += 3.4 + 2 * R(2600 + Math.round(q * 10))) { const s = R(Math.round(q * 100)) < 0.5 ? -1 : 1; looks.push({ t: q, x: s * 0.26, y: 0.04 }, { t: q + 0.7 + 0.5 * R(Math.round(q * 70)), x: 0, y: 0 }) } }
  for (const c of asked) { for (let k = looks.length - 1; k > 0; k--) if (looks[k].t > c.t - 0.6 && looks[k].t < c.t + 2) looks.splice(k, 1); const nx = asked.find(d => d.t > c.t), e = c.t + (Number.isFinite(c.hold) ? c.hold : 1.5); looks.push({ t: c.t, x: 0.62 * clamp(c.look[0], -1, 1), y: 0.42 * clamp(c.look[1], -1, 1), big: 1 }); if (!nx || nx.t > e) looks.push({ t: e, x: 0, y: 0 }) }
  looks.sort((a, b) => a.t - b.t);
  const darts = []; for (let t = -0.5, i = 0; t < S + 1; i++) { darts.push({ t, x: (R(3000 + i) - 0.5) * 0.05, y: (R(4000 + i) - 0.5) * 0.028 }); t += 0.45 + 0.95 * R(5000 + i) }

  // blinks: every 1.8 to 5 s, at the ends of phrases and on big looks, sometimes twice
  const blinks = [], blink = t => { if (t > 0.35 && t < S - 0.12 && blinks.every(b => Math.abs(b - t) > 0.85)) blinks.push(t) };
  for (const c of asked) blink(c.t - 0.02); for (let i = 1; i < looks.length; i++) if (R(6000 + i) < 0.55) blink(looks[i].t - 0.02); phrases.forEach((p, i) => { if (R(6200 + i) < 0.6) blink(p.b + 0.04) });
  for (let t = 1 + 1.6 * R(6400), i = 0; t < S; i++, t += 1.8 + 3 * R(6500 + i)) { if (blinks.every(b => Math.abs(b - t) > 1.4)) { blink(t); if (R(6600 + i) < 0.14 && t + 0.3 < S) blinks.push(t + 0.27) } } blinks.sort((a, b) => a - b);

  // weight: one side, hold, the other; never a constant sway
  const weight = [{ t: -9, s: R(11) < 0.5 ? -1 : 1 }]; for (let t = 1.2 + 1.5 * R(12), i = 0; t < S; i++) { const p = phrases.find(x => x.a > t - 0.6 && x.a < t + 1.6), at = p ? p.a - 0.1 : t; weight.push({ t: at, s: -weight[weight.length - 1].s * (0.65 + 0.35 * R(7000 + i)) }); t = at + 3 + 3 * R(7100 + i) }
  // head: each phrase has its own way of holding it
  const heads = [{ t: -9, v: [0, 0, 0] }]; phrases.forEach((p, i) => { const s = i % 2 ? 1 : -1; heads.push({ t: p.a - 0.12, v: [0.03 * (R(7200 + i) - 0.5), s * (0.05 + 0.07 * R(7300 + i)), s * (R(7400 + i) - 0.35) * 0.09] }); if (p.b - p.a > 2.6) heads.push({ t: p.a + (p.b - p.a) * (0.45 + 0.1 * R(7500 + i)), v: [0.02 * (R(7600 + i) - 0.5), -s * (0.04 + 0.06 * R(7700 + i)), -s * (R(7800 + i) - 0.4) * 0.07] }) });
  // breath: in quickly in the gaps before a phrase, out slowly while talking; calm in and out when silent
  const air = [[-4, 0]]; { let t = 0; const g = phrases.filter((p, i) => i === 0 || p.a - phrases[i - 1].b > 0.22); for (const p of g) { const top0 = p.a - 0.04; while (top0 - t > 4.2) { air.push([t + 1.4, 0.75], [t + 3.5, 0.05]); t += 3.8 } if (top0 - 0.42 > air[air.length - 1][0]) air.push([top0 - 0.42, 0.08]); if (top0 > air[air.length - 1][0] + 0.1) air.push([top0, 1]); const i = phrases.indexOf(p); let j = i; while (phrases[j + 1] && !g.includes(phrases[j + 1])) j++; const e = Math.max(phrases[j].b, p.a + 0.6); air.push([e, 0.1]); t = e } while (t < S + 4) { air.push([t + 1.5, 0.7], [t + 3.6, 0.05]); t += 3.9 } }
  return { S, seed, words, phrases, beats, moves, moods, looks, darts, blinks, weight, heads, air, cues, mouth, face: perf && perf.face && Array.isArray(perf.face.names) && Array.isArray(perf.face.frames) && perf.face.frames.length ? { ...perf.face, fps: perf.fps || 30 } : null };
}

// one value that moves from mark to mark like a spring let go at each: start still, pass a little, settle
const run = (list, t, get, w, z) => { let v = get(list[0]); for (let i = 1; i < list.length; i++) { const k = list[i]; if (k.t >= t) break; v += (get(k) - get(list[i - 1])) * step(t - k.t, w, z) } return v };
const flat = (name, lead) => { const [a, b, body] = POSE[name]; const k = ARM[lead ? a : b]; return { k, body, at: k.at === 'chin' ? 1 : 0, w: k === ARM.hang ? 0 : k === ARM.ready || k === ARM.hip ? 0.6 : 1 } };

// the pose at second t. Angles in radians; the host faces +z and its own left is +x (the right of the picture).
export function poseAt(P, t, o = {}) {
  const en = o.energy === undefined ? 1 : o.energy, sn = o.snap || 1, talk = P.mouth.at(t), out = { mouth: talk };
  // a beat: a small lift, the stroke on the word, then back
  let nod = 0, tilt = 0, chop = 0, brow = 0, hop = 0, yes = 0, lift = 0;
  for (const n of P.nods || []) yes += n.v * hill(t - n.t, 0, 0.42);
  for (const l of P.lifts || []) lift = Math.max(lift, l.v * smooth((t - l.t) / 0.16) * (1 - smooth((t - l.t - l.d) / 0.3)));
  for (let i = 0; i < P.beats.length; i++) { const b = P.beats[i], d = t - b.t; if (d < -0.35 || d > 0.75) continue; const s = i % 2 ? 1 : -1; nod += b.v * (-0.3 * hill(d, -0.3, 0) + hill(d, -0.12, 0.34) - 0.12 * hill(d, 0.2, 0.7)); tilt += s * b.v * hill(d, -0.15, 0.55); chop += b.v * (0.55 * hill(d, -0.3, 0.02) - hill(d, -0.1, 0.3)); if (b.v > 0.7) hop += b.v * hill(d, -0.06, 0.26); if (rnd(P.seed, 8000 + i) < 0.6) brow = Math.max(brow, b.v * hill(d, -0.2, 0.65)) }
  // arms
  const arms = { L: null, R: null }, M = P.moves;
  for (const side of ['L', 'R']) {
    const s = side === 'L' ? 1 : -1, A = M.map(m => flat(m.pose, m.side === s)), J = M.map((m, i) => ({ t: m.t, k: A[i].k, w: A[i].w, at: A[i].at }));
    const vec = (key, n, late, w = 12, z = 0.74) => { const v = []; for (let k = 0; k < n; k++) v.push(run(J, t - late, j => j.k[key][k], w * sn, z)); return v };
    const p = vec('p', 3, side === 'L' ? 0.03 : 0); 
    for (let i = 1; i < J.length; i++) { const d = t - J[i].t; if (d < -0.2 || d > 0.6) continue; const a = J[i - 1].k.p, b = J[i].k.p, len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); if (len < 0.15) continue; const pre = 0.055 * hill(d, -0.16, 0.14), arc = 0.13 * len * hill(d, 0, 0.42); for (let k = 0; k < 3; k++) p[k] -= pre * (b[k] - a[k]); p[2] += arc; p[0] += arc * 0.6; }
    const up = clamp(run(J, t, j => j.w, 12, 0.9)), cur = M.filter(m => m.t <= t).pop() || M[0], since = t - cur.t;
    p[1] += chop * 0.085 * en * up; p[2] += -chop * 0.03 * en * up;
    if (cur.pose === 'wave' && cur.side === s) p[0] += 0.15 * Math.sin((since - 0.25) * 2 * Math.PI * 2.1) * smooth((since - 0.2) / 0.2) * (1 - smooth((since - 1.35) / 0.4));
    const f = vec('f', 3, 0.05, 11, 0.62), n = vec('n', 3, 0.03, 11, 0.7); if (cur.pose === 'wave' && cur.side === s) f[0] += 0.3 * Math.sin((since - 0.32) * 2 * Math.PI * 2.1) * smooth((since - 0.2) / 0.2) * (1 - smooth((since - 1.35) / 0.4));
    f[1] += -chop * 0.2 * en * up;
    arms[side] = { p: p.map((v, k) => { const h = ARM.hang.p[k]; return h + (v - h) * (en < 1 ? 0.45 + 0.55 * en : 1 + (en - 1) * 0.12) }), f, n, e: vec('e', 3, 0, 10, 0.9), c: vec('c', 5, 0.07, 14, 0.8), s: run(J, t, j => j.k.s, 10, 0.8) * en, b: clamp(run(J, t, j => j.k.b || 0, 12 * sn, 0.9)), w: up, chin: clamp(run(J, t, j => j.at, 12, 0.9)) };
  }
  const lead = P.moves.map(m => ({ t: m.t, b: POSE[m.pose][2], s: m.side })), body = k => run(lead, t - 0.04, m => m.b[k] * (k === 0 || k === 3 ? 1 : m.s), 9, 0.8) * (0.4 + 0.6 * en);
  // weight and breath
  const side = run(P.weight, t, k => k.s, 4.2, 0.95); let air = 0; { const a = P.air; let i = 1; while (i < a.length - 1 && a[i][0] < t) i++; const [t0, v0] = a[i - 1], [t1, v1] = a[i]; air = v0 + (v1 - v0) * smooth((t - t0) / Math.max(0.01, t1 - t0)) }
  const head = [0, 1, 2].map(k => run(P.heads, t, h => h.v[k], 6, 0.85) * (0.3 + 0.7 * en));
  // eyes first (45 ms), the head follows with part of it and the eyes hold their mark while it moves
  let gx = P.looks[0].x, gy = P.looks[0].y, hx = gx, hy = gy; { const L = P.looks; for (let i = 1; i < L.length; i++) { const d = t - L[i].t; if (d <= 0) break; const k = smooth(d / 0.06), a = L[i - 1], b = L[i]; gx += (b.x - a.x) * k; gy += (b.y - a.y) * k; const s = step(d - 0.05, 8, 0.85); hx += (b.x - a.x) * s; hy += (b.y - a.y) * s } }
  { const D = P.darts; let i = 1; while (i < D.length - 1 && D[i].t < t) i++; const k = smooth((t - D[i - 1].t) / 0.04), b = D[Math.max(0, i - 2)], a = D[i - 1]; gx += b.x + (a.x - b.x) * k; gy += b.y + (a.y - b.y) * k }
  let shut = 0; for (const b of P.blinks) { const d = t - b; if (d > -0.01 && d < 0.26) shut = Math.max(shut, d < 0.075 ? smooth((d + 0.01) / 0.085) : d < 0.105 ? 1 : 1 - smooth((d - 0.105) / 0.15)) }
  const mood = MOOD.neutral.map((_, k) => run(P.moods, t, m => MOOD[m.e][k], 6, 0.95)), feel = {}; for (let i = 0; i < P.moods.length; i++) { const a = step(t - P.moods[i].t, 6, 0.99), b = P.moods[i + 1] ? step(t - P.moods[i + 1].t, 6, 0.99) : 0; const v = a - b; if (v > 0.001) feel[P.moods[i].e] = (feel[P.moods[i].e] || 0) + v }
  let ask = 0; for (const p of P.phrases) { const w = p.ws[p.ws.length - 1]; if (w && /\?/.test(w.word)) ask = Math.max(ask, smooth((t - (p.b - 0.7)) / 0.3) * (1 - smooth((t - p.b - 0.4) / 0.3))) }
  Object.assign(out, { arms, air, feel, hop: hop * en,
    hips: { x: side * 0.05, y: -0.012 - 0.01 * Math.abs(side) + 0.004 * air, z: 0, rx: 0, ry: body(1) * 0.3, rz: -side * 0.045 },
    spine: { rx: body(0) + 0.012 * nod * en - 0.018 * air, ry: body(1) * 0.7, rz: side * 0.055 + body(2) },
    head: { rx: head[0] + body(3) + 0.085 * nod * en + 0.15 * yes + mood[7] - 0.55 * hy - 0.05 * ask - body(0) * 0.7, ry: head[1] + body(4) + 0.5 * hx - body(1) * 0.75, rz: head[2] + body(5) + 0.03 * tilt * en - side * 0.012 + 0.07 * ask },
    shoulder: 0.1 * air, gaze: { x: gx, y: gy },
    face: { smile: mood[0] + 0.1 * ask, browUp: clamp(mood[1] + 0.5 * brow * en + 0.6 * ask + lift, 0, 1.2), browIn: mood[2], browDown: mood[3], wide: mood[4], squint: mood[5], lid: mood[6], blinkL: shut, blinkR: shut },
  });
  if (P.face) useFace(P, t, out);
  return out;
}
// a captured face (ARKit names) on top: its lips, lids, brows and head replace the invented ones, as far as they are there
function useFace(P, t, out) {
  const F = P.face, x = clamp(t * F.fps, 0, F.frames.length - 1), i = Math.floor(x), u = x - i, a = F.frames[i], b = F.frames[Math.min(i + 1, F.frames.length - 1)], v = {}; F.names.forEach((n, k) => { v[n] = (+a[k] || 0) + ((+b[k] || 0) - (+a[k] || 0)) * u }); applyFace(out, v);
}
// v: values by ARKit name, and headYaw (to the right of the picture), headPitch (down), headRoll in radians
export function applyFace(out, v) {
  const has = n => v[n] !== undefined, g = n => v[n] || 0, two = n => (g(n + 'Left') + g(n + 'Right')) / 2; out.arkit = v; const f = out.face, m = out.mouth;
  if (has('jawOpen')) Object.assign(m, { jaw: clamp(g('jawOpen') * 1.5), round: clamp(g('mouthPucker') + g('mouthFunnel')), wide: two('mouthStretch') + two('mouthSmile') * 0.4, press: clamp(two('mouthPress') + g('mouthClose') * 2), bite: clamp(g('mouthRollLower')), teeth: 0.7, tongue: g('tongueOut'), shut: 0 });
  if (has('mouthSmileLeft') || has('mouthFrownLeft')) f.smile = two('mouthSmile') * 1.2 - two('mouthFrown');
  if (has('eyeBlinkLeft')) { f.blinkL = clamp(g('eyeBlinkLeft')); f.blinkR = clamp(g('eyeBlinkRight')) } if (has('eyeSquintLeft')) f.squint = two('eyeSquint'); if (has('eyeWideLeft')) f.wide = two('eyeWide');
  if (has('browInnerUp') || has('browDownLeft')) { f.browUp = clamp((g('browOuterUpLeft') + g('browOuterUpRight')) / 2 + g('browInnerUp') * 0.5, 0, 1.2); f.browIn = clamp(g('browInnerUp') - (g('browOuterUpLeft') + g('browOuterUpRight')) / 2); f.browDown = two('browDown') }
  if (has('headYaw')) { const bd = out.spine; out.head.ry = g('headYaw') - bd.ry; out.head.rx = g('headPitch') - bd.rx; out.head.rz = g('headRoll') - bd.rz }
  if (has('eyeLookInLeft') || has('eyeLookOutLeft')) { out.gaze.x = (headTurn(out)) + 0.5 * ((g('eyeLookOutLeft') - g('eyeLookInLeft')) + (g('eyeLookInRight') - g('eyeLookOutRight'))) / 2; out.gaze.y = -(out.head.rx + out.spine.rx) + 0.4 * (two('eyeLookUp') - two('eyeLookDown')) }
}
// ---------- two who talk ----------
// who speaks when: the phrases of both, joined while nobody else comes in
export function turnsOf(A, B) {
  const l = [...A.phrases.map(p => ({ who: 0, a: p.a, b: p.b })), ...B.phrases.map(p => ({ who: 1, a: p.a, b: p.b }))].sort((p, q) => p.a - q.a || p.who - q.who), T = [];
  for (const p of l) { const z = T[T.length - 1]; if (z && z.who === p.who && p.a - z.b < 1.4) z.b = Math.max(z.b, p.b); else T.push({ ...p }) } return T;
}
// P listens to Q: its eyes go to the one who talks, it nods on their stressed words, lifts its brows at a question and takes
// on a little of their feeling. dir: the partner is to the right (1) or left (-1) of the picture; home: where the lens is for it
export function converse(P, Q, o) {
  const { me, turns, dir, home } = o, R = n => rnd(P.seed, 9000 + n), there = { x: dir * 0.82, y: 0.01 }, lens = { x: home, y: 0 }, keep = [], own = t => P.moods.some(m => m.t > 0 && Math.abs(m.t - t) < 1.2);
  for (let i = 1; i < P.looks.length; i++) { const l = P.looks[i]; if (l.big) { keep.push(l); if (P.looks[i + 1] && !P.looks[i + 1].big) keep.push({ t: P.looks[i + 1].t, ...there }) } }
  const L = [{ t: -9, ...lens }], add = (t, v) => { if (!keep.some(k => k.big && t > k.t - 0.3 && t < k.t + 1.6)) L.push({ t, ...v }) }; P.nods = []; P.lifts = [];
  turns.forEach((q, i) => {
    if (q.who === me) { add(q.a - (i ? 0.12 : 0.35), i ? there : lens); const long = q.b - q.a; if (long > 1.9) { const at = q.a + long * (0.34 + 0.14 * R(i)); if (!i) add(at, there); else { add(at, lens); add(Math.max(at + 0.9, q.b - 0.45), there) } } else if (!i) add(q.b - 0.3, there) }
    else {
      add(q.a + (i ? 0.16 + 0.14 * R(20 + i) : 0.35), there); P.lifts.push({ t: q.a + 0.25, d: 0.5, v: 0.28 }); let last = q.a;
      for (const b of Q.beats) if (b.t > q.a + 0.3 && b.t < q.b && b.v > 0.55 && b.t - last > 0.95 && R(40 + Math.round(b.t * 100)) < 0.8) { P.nods.push({ t: b.t + 0.2, v: 0.55 + 0.45 * b.v * R(60 + i) }); last = b.t }
      const nx = turns[i + 1]; if (!nx || nx.a - q.b > 0.25 || nx.who === me) P.nods.push({ t: q.b - 0.08, v: 0.8 });
      for (const w of Q.words) if (/\?/.test(w.word) && w.start >= q.a && w.start <= q.b) P.lifts.push({ t: w.start + 0.05, d: 0.9, v: 0.8 });
      for (const m of Q.moods) if (m.t > q.a - 0.5 && m.t < q.b && !own(m.t)) { const e = { happy: 'happy', excited: 'happy', sad: 'sad', angry: 'surprised', surprised: 'surprised', thinking: 'thinking' }[m.e]; if (e) { P.moods.push({ t: m.t + 0.4, e }); const back = Math.max(m.t + 1.8, Math.min(q.b, m.t + 3)); if (!own(back)) P.moods.push({ t: back, e: P.moods[0].e }) } }
    }
  });
  P.looks = [...L, ...keep].sort((a, b) => a.t - b.t); P.moods.sort((a, b) => a.t - b.t); return P;
}
// cuts on the change of speaker: wide first, the one who speaks alone, wide again for the last word, when both talk and now
// and then in between. No shot is shorter than 1.3 s
export function shotsOf(turns, seconds) {
  const S = [{ t: 0, shot: 'wide' }], put = (t, shot) => { const z = S[S.length - 1]; if (z.shot === shot || t > seconds - 1.2) return; if (t - z.t < 1.3) { if (S.length > 1 && S[S.length - 2].shot !== shot) z.shot = shot; return } S.push({ t, shot }) }; let n = 0;
  turns.forEach((q, i) => { const p = turns[i - 1]; if (q.b - q.a < 0.8) return; if (p && p.b > q.a + 0.4) return put(q.a, 'wide'); if (i) { n++; put(Math.max(0, q.a - 0.08), n % 4 === 0 ? 'wide' : q.who ? 'right' : 'left') } else if (q.b - q.a > 3.2) put(q.a + 1.7, q.who ? 'right' : 'left') });
  const end = turns[turns.length - 1]; if (end && end.b - end.a > 4) put(end.b - 1.6, 'wide'); return S;
}

const headTurn = o => o.head.ry + o.spine.ry + o.hips.ry;

// ---------- reading a VRM (0.x or 1.0), as plain data ----------
export const VOWELS = ['aa', 'ih', 'ou', 'ee', 'oh'];
const V0_EXP = { a: 'aa', i: 'ih', u: 'ou', e: 'ee', o: 'oh', blink: 'blink', blink_l: 'blinkLeft', blink_r: 'blinkRight', joy: 'happy', angry: 'angry', sorrow: 'sad', fun: 'relaxed', lookup: 'lookUp', lookdown: 'lookDown', lookleft: 'lookLeft', lookright: 'lookRight', neutral: 'neutral' };
const V0_THUMB = { ThumbProximal: 'ThumbMetacarpal', ThumbIntermediate: 'ThumbProximal' };
export function readVrm(j) {
  const x = j.extensions || {}, nodesOf = mesh => (j.nodes || []).map((n, i) => n.mesh === mesh ? i : -1).filter(i => i >= 0);
  if (x.VRMC_vrm) {
    const v = x.VRMC_vrm, e = {}, ex = v.expressions || {};
    for (const [n, d] of [...Object.entries(ex.preset || {}), ...Object.entries(ex.custom || {})]) if (d) e[n] = { binds: (d.morphTargetBinds || []).map(b => ({ node: b.node, index: b.index, weight: b.weight })), binary: !!d.isBinary, mouth: d.overrideMouth, blink: d.overrideBlink, look: d.overrideLookAt, colours: ((d.materialColorBinds || []).length + (d.textureTransformBinds || []).length) };
    const s = x.VRMC_springBone || {}, springs = (s.springs || []).map(p => ({ centre: p.center, groups: p.colliderGroups || [], joints: (p.joints || []).map(q => ({ node: q.node, hit: q.hitRadius || 0, stiff: q.stiffness ?? 1, grav: q.gravityPower || 0, dir: q.gravityDir || [0, -1, 0], drag: q.dragForce ?? 0.5 })) }));
    const groups = (s.colliderGroups || []).map(g => (g.colliders || []).map(i => s.colliders[i]).filter(Boolean).map(c => c.shape && c.shape.capsule ? { node: c.node, a: c.shape.capsule.offset || [0, 0, 0], b: c.shape.capsule.tail || [0, 0, 0], r: c.shape.capsule.radius || 0 } : { node: c.node, a: c.shape && c.shape.sphere && c.shape.sphere.offset || [0, 0, 0], r: c.shape && c.shape.sphere && c.shape.sphere.radius || 0 }));
    const la = v.lookAt || {}, map = k => { const r = la[k] || {}; return [r.inputMaxValue || 90, r.outputScale ?? 10] };
    const toon = (j.materials || []).map(m => { const t = m.extensions && m.extensions.VRMC_materials_mtoon; return t ? { shade: t.shadeColorFactor || [0, 0, 0], shadeTex: t.shadeMultiplyTexture && t.shadeMultiplyTexture.index, shift: t.shadingShiftFactor || 0, toony: t.shadingToonyFactor ?? 0.9, rim: t.parametricRimColorFactor, rimPow: t.parametricRimFresnelPowerFactor || 5, rimLift: t.parametricRimLiftFactor || 0, line: t.outlineWidthMode && t.outlineWidthMode !== 'none' ? t.outlineWidthFactor || 0 : 0, lineCol: t.outlineColorFactor || [0, 0, 0] } : null });
    return { version: '1.0', spec: v.specVersion, meta: v.meta || {}, bones: Object.fromEntries(Object.entries(v.humanoid && v.humanoid.humanBones || {}).filter(([, b]) => b && b.node !== undefined).map(([n, b]) => [n, b.node])), expressions: e, look: { type: la.type || 'bone', in: map('rangeMapHorizontalInner'), out: map('rangeMapHorizontalOuter'), down: map('rangeMapVerticalDown'), up: map('rangeMapVerticalUp') }, springs, groups, toon, hide: (v.firstPerson && v.firstPerson.meshAnnotations || []).filter(a => a.type === 'firstPersonOnly').map(a => a.node) };
  }
  if (x.VRM) {
    const v = x.VRM, e = {};
    for (const g of (v.blendShapeMaster && v.blendShapeMaster.blendShapeGroups) || []) { const p = V0_EXP[String(g.presetName || '').toLowerCase()] || (/^surprised?$/i.test(g.name || '') ? 'surprised' : g.name); if (!p) continue; const binds = []; for (const b of g.binds || []) for (const node of nodesOf(b.mesh)) binds.push({ node, index: b.index, weight: (b.weight || 0) / 100 }); if (!e[p] || !e[p].binds.length) e[p] = { binds, binary: !!g.isBinary, colours: (g.materialValues || []).length } }
    const sec = v.secondaryAnimation || {}, groups = (sec.colliderGroups || []).map(g => (g.colliders || []).map(c => ({ node: g.node, a: [c.offset && c.offset.x || 0, c.offset && c.offset.y || 0, -(c.offset && c.offset.z || 0)], r: c.radius || 0 })));
    const springs = []; for (const b of sec.boneGroups || []) for (const r of b.bones || []) springs.push({ root: r, centre: b.center >= 0 ? b.center : undefined, groups: b.colliderGroups || [], all: { hit: b.hitRadius || 0, stiff: b.stiffiness ?? 1, grav: b.gravityPower || 0, dir: b.gravityDir ? [b.gravityDir.x || 0, b.gravityDir.y || 0, b.gravityDir.z || 0] : [0, -1, 0], drag: b.dragForce ?? 0.4 } });
    const fp = v.firstPerson || {}, map = k => { const r = fp[k] || {}; return [r.xRange || 90, r.yRange ?? 10] };
    const lin = c => c.slice(0, 3).map(q => q <= 0.04045 ? q / 12.92 : Math.pow((q + 0.055) / 1.055, 2.4));
    const toon = (j.materials || []).map((m, i) => { const p = (v.materialProperties || [])[i]; if (!p || !/mtoon/i.test(p.shader || '')) return null; const f = p.floatProperties || {}, c = p.vectorProperties || {}, tx = p.textureProperties || {}, ty = f._ShadeToony ?? 0.9, sh = f._ShadeShift ?? 0; return { shade: lin(c._ShadeColor || [0.97, 0.81, 0.86]), shadeTex: tx._ShadeTexture, shift: -sh - (1 - ty), toony: ty + (1 - ty) * 0.5, rim: lin(c._RimColor || [0, 0, 0]), rimPow: f._RimFresnelPower ?? 1, rimLift: f._RimLift || 0, line: f._OutlineWidthMode ? (f._OutlineWidth || 0) * 0.01 : 0, lineCol: lin(c._OutlineColor || [0, 0, 0]) } });
    const bones = {}; for (const b of (v.humanoid && v.humanoid.humanBones) || []) if (b && b.node !== undefined && b.bone) { let n = b.bone; for (const [a, c] of Object.entries(V0_THUMB)) if (n.endsWith(a)) { n = n.replace(a, c); break } bones[n] = b.node }
    return { version: '0.x', spec: v.specVersion || v.exporterVersion, meta: v.meta || {}, bones, expressions: e, look: { type: /blend/i.test(fp.lookAtTypeName || '') ? 'expression' : 'bone', in: map('lookAtHorizontalInner'), out: map('lookAtHorizontalOuter'), down: map('lookAtVerticalDown'), up: map('lookAtVerticalUp') }, springs, groups, toon, hide: (fp.meshAnnotations || []).filter(a => a.firstPersonFlag === 'FirstPersonOnly').flatMap(a => nodesOf(a.mesh)) };
  }
  return null;
}
// a plain GLB: which of its bones are whose, by the names people use (Mixamo, Ready Player Me, Blender, Unreal)
const SIDED = { UpperArm: /^(upperarm|uparm|arm)$/, LowerArm: /^(lowerarm|forearm|lowarm)$/, Hand: /^(hand|wrist)$/, Shoulder: /^(shoulder|clavicle|collar)$/, UpperLeg: /^(upperleg|upleg|thigh)$/, LowerLeg: /^(lowerleg|leg|shin|calf|lowleg)$/, Foot: /^(foot|ankle)$/, Toes: /^(toes?|toebase|ball)$/, Eye: /^(eye|eyeball)$/ };
export function readBones(j) {
  const bones = {}, N = j.nodes || [], used = new Set((j.skins || []).flatMap(s => s.joints || [])); let jaw = null;
  const spines = [];
  N.forEach((n, i) => {
    const raw = String(n.name || '').replace(/^.*[:|]/, '').replace(/^mixamorig\d*/i, '').replace(/^(def|org|bip\d*|cc_base|j_bip_[clr]|armature)[-_ ]/i, ''); if (!raw) return;
    let side = ''; let s = raw; const m = /^(left|right)[-_ ]?(.+)$/i.exec(s) || /^([lr])[-_ ](.+)$/i.exec(s); if (m) { side = /^l/i.test(m[1]) ? 'left' : 'right'; s = m[2] } else { const q = /^(.+?)[-_. ]?(left|right)(_?\d*)$/i.exec(s) || /^(.+?)[-_. ](l|r)([._]\d+)?$/i.exec(s); if (q) { side = /^l/i.test(q[2]) ? 'left' : 'right'; s = q[1] } }
    const k = s.toLowerCase().replace(/[-_. ]/g, ''), put = (b, v) => { if (bones[b] === undefined || (used.has(v) && !used.has(bones[b]))) bones[b] = v };
    if (/^(jaw|jawbone|lowerjaw|mandible|jaw(root|master)?)$/.test(k) && !side) { if (jaw === null) jaw = i; return }
    if (!side) { if (/^(hips?|pelvis)$/.test(k)) put('hips', i); else if (/^(spine|chest|upperchest|torso)\d*$/.test(k)) spines.push(i); else if (/^neck0?1?$/.test(k)) put('neck', i); else if (/^head$/.test(k)) put('head', i); return }
    for (const [b, re] of Object.entries(SIDED)) if (re.test(k)) return put(side + b, i);
    const f = /^(hand)?(thumb|index|middle|ring|pinky|little)(finger)?(proximal|intermediate|distal|0?([1-3]))$/.exec(k); if (f) { const T = f[2] === 'pinky' ? 'Little' : f[2][0].toUpperCase() + f[2].slice(1), no = f[5] ? +f[5] : { proximal: 1, intermediate: 2, distal: 3 }[f[4]]; put(side + T + (T === 'Thumb' ? ['Metacarpal', 'Proximal', 'Distal'] : ['Proximal', 'Intermediate', 'Distal'])[no - 1], i) }
  });
  ['spine', 'chest', 'upperChest'].forEach((b, i) => { if (spines[i] !== undefined) bones[b] = spines[i] });
  return { bones, jaw };
}
// the mouth, lid and brow shapes a GLB carries, by name
export function readMorphs(j) {
  const names = new Map(); (j.meshes || []).forEach((m, mi) => { const count = Math.max(0, ...(m.primitives || []).map(p => (p.targets || []).length)), list = (m.extras && m.extras.targetNames) || []; for (let i = 0; i < count; i++) { const n = String(list[i] ?? ''); if (!n) continue; if (!names.has(n)) names.set(n, []); for (let k = 0; k < (j.nodes || []).length; k++) if (j.nodes[k].mesh === mi) names.get(n).push({ node: k, index: i }) } });
  const norm = n => n.replace(/^.*\./, '').replace(/[-_ ]/g, '').toLowerCase(), byNorm = new Map(); for (const n of names.keys()) if (!byNorm.has(norm(n))) byNorm.set(norm(n), n);
  const arkit = {}, oculus = {}; const AR = 'browDownLeft browDownRight browInnerUp browOuterUpLeft browOuterUpRight cheekPuff cheekSquintLeft cheekSquintRight eyeBlinkLeft eyeBlinkRight eyeLookDownLeft eyeLookDownRight eyeLookInLeft eyeLookInRight eyeLookOutLeft eyeLookOutRight eyeLookUpLeft eyeLookUpRight eyeSquintLeft eyeSquintRight eyeWideLeft eyeWideRight jawForward jawLeft jawOpen jawRight mouthClose mouthDimpleLeft mouthDimpleRight mouthFrownLeft mouthFrownRight mouthFunnel mouthLeft mouthLowerDownLeft mouthLowerDownRight mouthPressLeft mouthPressRight mouthPucker mouthRight mouthRollLower mouthRollUpper mouthShrugLower mouthShrugUpper mouthSmileLeft mouthSmileRight mouthStretchLeft mouthStretchRight mouthUpperUpLeft mouthUpperUpRight noseSneerLeft noseSneerRight tongueOut'.split(' ');
  for (const a of AR) { const s = a.toLowerCase(), alt = s.replace(/left$/, 'l').replace(/right$/, 'r'), n = byNorm.get(s) || (alt !== s ? byNorm.get(alt) : undefined); if (n) arkit[a] = names.get(n) }
  for (const v of ['sil', 'PP', 'FF', 'TH', 'DD', 'kk', 'CH', 'SS', 'nn', 'RR', 'aa', 'E', 'I', 'O', 'U']) { const s = v.toLowerCase(), n = byNorm.get('viseme' + s) || byNorm.get('v' + s); if (n) oculus[v] = names.get(n) }
  return { names: [...names.keys()], arkit, oculus };
}
