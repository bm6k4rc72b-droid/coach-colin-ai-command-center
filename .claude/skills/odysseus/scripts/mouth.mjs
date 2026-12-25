import './oops.js'; // plain-English errors
// Mouth shapes from any voice file, free and offline, in any language: which shape the mouth makes at every moment, how
// loud the voice is, and when each word is said. Drawn and 3D characters read the result (mouth.json), and Blender gets
// keys for an object's shape keys. No AI service, no credits, no network. Needs ffmpeg for make and check --voice.
//   node scripts/mouth.mjs make voice.wav --out mouth.json [--words transcript.json] [--text script.txt]
//        [--engine auto|rhubarb|sound]
//        --engine auto: Rhubarb Lip Sync when it is installed (ODYSSEUS_RHUBARB, or rhubarb on the PATH), otherwise the
//               built-in way; rhubarb: Rhubarb or a refusal; sound: always the built-in way
//        --words: word times, in any form Odysseus already reads: a list of {word, start, end}, whisperX JSON, or the
//               film.mp4.transcript.json that transcript.mjs writes. The best way to make the built-in shapes right.
//        --text: the script that is spoken (plain text, or only its HEAR: lines when it has them). Without --words the
//               words are laid along the sound first (good for short lines; less sure over a minute). Rhubarb reads it too.
//        Built in: loudness, formants and hiss are measured 100 times a second. With words, each word's letters become
//        sounds (English spelling rules, or plain letters in other Latin languages, Cyrillic, Greek, Devanagari and its
//        sister scripts, Arabic, kana, Hangul), and the sounds are fitted to the voice: M, B and P onto closures, F and V
//        onto weak hiss, vowels onto the loud parts. Other scripts are read from the sound alone, and it says so.
//        The made file is checked at once: a poor one is still written, with a line that starts "warning:".
//        When words or a script are given, the file also lists each sound with its time, as "sounds". They are named in
//        the International Phonetic Alphabet for English, Spanish, German, Italian, and the other alphabets above. Other
//        Latin languages, Chinese characters and the scripts without rules get mouth shapes but no sound names, and it
//        says so. The names come from spelling, so treat them as close, not exact; only English was measured on a voice
//        (tools/mouth-accuracy.mjs in the repository).
//   node scripts/mouth.mjs sounds mouth.json --out sounds.json|sounds.srt|sounds.TextGrid
//        the sound times on their own: JSON, subtitles, or a Praat TextGrid with a tier of words and one of sounds
//   node scripts/mouth.mjs check mouth.json [--voice voice.wav]
//        no gaps, overlaps or flaps shorter than 1/24 s, the mouth shut in silences, the mouth following the loudness,
//        the sounds (when it has them) in order and inside the voice; one plain line a fault, exit 2. --voice measures the sound again instead of trusting the file.
//   node scripts/mouth.mjs blender mouth.json --object Head --out keys.py [--map map.json] [--blinks yes|no] [--seed 1]
//        a script for Blender (Text editor, or blender scene.blend --python keys.py) that keys the object's shape keys,
//        eased, never stepped. It finds the names itself: plain A to H and X, ARKit, VRM 0 and 1, VRoid, MMD, VRChat and
//        Oculus visemes. --map gives your own: {"A": "Shut", "D": {"Open": 1, "Wide": 0.3}, "blink": ["BlinkL", "BlinkR"]}
//        --blinks (yes unless no): natural blinks from --seed, near pauses when there is one.
//   node scripts/mouth.mjs sheet mouth.json --out sheet.svg     the whole voice as a picture: loudness, shapes, words
//   node scripts/mouth.mjs test                                 self-check (no network, no ffmpeg)
// mouth.json: { version: 1, seconds, source: "rhubarb|sound|words", cues: [{ start, end, shape }], loud: { fps: 60,
// values: [0..1] }, words: [{ word, start, end }], and sometimes sounds: [{ sound, start, end, word }] }. Shapes are Rhubarb's: A shut (M B P), B slightly open, teeth together
// (most consonants, EE), C open (EH, AE), D wide open (AA), E rounded (AO, ER), F puckered (UW, OW, W), G teeth on lip
// (F, V), H tongue up (L), X rest. Cues cover 0 to seconds with no gaps or overlaps.
// For other scripts: import { shapeAt, loudAt, wordAt, soundAt, blinks, build, checkMouth } from './mouth.mjs'.
// Built from ideas (no code taken) in: speech-industry/bournemouth-forced-aligner (GPL: boundaries pulled to sudden
// changes in the sound, silence as a state of its own, sound times out as TextGrid), skys-mission/hbr_mmd_tools (GPL: formants to vowel morphs, morph
// name sets, seeded blinks with doubles). The shape letters are DanielSWolf/rhubarb-lip-sync's (MIT).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { ffmpegPath } from './drawon.mjs';
import { Refuse, fail, parseFlags, num, oneOf } from './livefilm.js';

export const SHAPES = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'X'];
export const OPEN = { A: 0, B: 0.25, C: 0.6, D: 1, E: 0.6, F: 0.35, G: 0.15, H: 0.45, X: 0 }; // how open each shape is
const SR = 16000, HOP = 160, WIN = 320, NFFT = 512, FPS = 100, LOUD = 60;
const BURST = -8; // how much more hiss than voice (dB) a tongue's release has
const FLAP = 1 / 24, MIN = 0.045; // the shortest cue check allows, and the shortest one make leaves
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, r3 = v => Math.round(v * 1000) / 1000;
const pct = (arr, p) => { const a = Float64Array.from(arr).sort(); return a.length ? a[Math.min(a.length - 1, Math.floor(p * a.length))] : 0 };

// ---------- reading mouth.json at a time ----------
function find(list, t) { let a = 0, b = list.length - 1; while (a <= b) { const m = (a + b) >> 1; if (t < list[m].start) b = m - 1; else if (t >= list[m].end) a = m + 1; else return m } return -1 }
export function shapeAt(mouth, t) { const i = find(mouth.cues, t); return i < 0 ? 'X' : mouth.cues[i].shape }
export function loudAt(mouth, t) { const v = mouth.loud.values, x = t * mouth.loud.fps, i = Math.floor(x); return i < 0 || i >= v.length ? 0 : v[i] + ((v[i + 1] ?? v[i]) - v[i]) * (x - i) }
export function wordAt(mouth, t) { const i = find(mouth.words || [], t); return i < 0 ? null : mouth.words[i] }
export function soundAt(mouth, t) { const i = find(mouth.sounds || [], t); return i < 0 ? null : mouth.sounds[i] }

// ---------- the sound ----------
export function decode(file) {
  if (!file || !fs.existsSync(file) || !fs.statSync(file).isFile()) fail(`no voice file at ${file || '(none given)'}`);
  const ff = ffmpegPath(); if (!ff) fail('this needs ffmpeg and it is not installed or not found: node scripts/doctor.mjs says how to get it');
  const r = spawnSync(ff, ['-v', 'error', '-i', file, '-vn', '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 30 });
  if (r.error || r.status || !r.stdout || r.stdout.length < 4) fail(`ffmpeg could not read any sound in ${path.basename(file)}`);
  const n = r.stdout.length >> 2, pcm = new Float32Array(n); for (let i = 0; i < n; i++) pcm[i] = r.stdout.readFloatLE(i * 4);
  return pcm;
}
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t } }
  for (let len = 2; len <= n; len <<= 1) {
    const a = -2 * Math.PI / len, h = len >> 1;
    for (let k = 0; k < h; k++) { const c = Math.cos(a * k), s = Math.sin(a * k); for (let i = k; i < n; i += len) { const x = re[i + h] * c - im[i + h] * s, y = re[i + h] * s + im[i + h] * c; re[i + h] = re[i] - x; im[i + h] = im[i] - y; re[i] += x; im[i] += y } }
  }
}
const ORDER = 16, GRID = 120, GSTEP = 3400 / GRID; // the vocal tract's outline, looked at from 0 to 3400 Hz
const COS = Array.from({ length: GRID }, (_, g) => Float64Array.from({ length: ORDER + 1 }, (_, k) => Math.cos(2 * Math.PI * g * GSTEP * k / SR)));
const SIN = Array.from({ length: GRID }, (_, g) => Float64Array.from({ length: ORDER + 1 }, (_, k) => Math.sin(2 * Math.PI * g * GSTEP * k / SR)));
function formants(x) { // x: a windowed, pre-emphasised frame; the first two peaks of its linear-prediction outline
  const R = new Float64Array(ORDER + 1); for (let k = 0; k <= ORDER; k++) { let s = 0; for (let i = k; i < x.length; i++) s += x[i] * x[i - k]; R[k] = s }
  if (!(R[0] > 1e-9)) return null; R[0] *= 1.0001;
  const a = new Float64Array(ORDER + 1), b = new Float64Array(ORDER + 1); a[0] = 1; let e = R[0];
  for (let i = 1; i <= ORDER; i++) { let k = R[i]; for (let j = 1; j < i; j++) k += a[j] * R[i - j]; k = -k / e; b.set(a); for (let j = 1; j < i; j++) a[j] = b[j] + k * b[i - j]; a[i] = k; e *= 1 - k * k; if (e <= 0) return null }
  const P = new Float64Array(GRID); for (let g = 0; g < GRID; g++) { let c = 0, s = 0; for (let k = 0; k <= ORDER; k++) { c += a[k] * COS[g][k]; s += a[k] * SIN[g][k] } P[g] = -Math.log(c * c + s * s + 1e-12) }
  const pk = []; for (let g = 7; g < GRID - 1 && pk.length < 2; g++) if (P[g] > P[g - 1] && P[g] >= P[g + 1] && g * GSTEP < (pk.length ? 3200 : 1150)) pk.push(g * GSTEP);
  return pk.length === 2 ? pk : pk.length ? [pk[0], pk[0] + 450] : null; // one broad hump: two peaks run together, as in OO and AW
}
// everything the shapes are read from, 100 times a second
export function features(pcm) {
  const n = Math.max(1, Math.ceil(pcm.length / HOP)), F = { n, seconds: pcm.length / SR, db: new Float64Array(n), mid: new Float64Array(n), hissDb: new Float64Array(n), low: new Float64Array(n), f1: new Float64Array(n), f2: new Float64Array(n) };
  const hann = Float64Array.from({ length: WIN }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * (i + 0.5) / WIN)), re = new Float64Array(NFFT), im = new Float64Array(NFFT), fr = new Float64Array(WIN), hz = SR / NFFT;
  for (let i = 0; i < n; i++) {
    const c = i * HOP + HOP / 2 - WIN / 2; let s = 0; re.fill(0); im.fill(0);
    for (let j = 0; j < WIN; j++) { const v = pcm[c + j] || 0, p = pcm[c + j - 1] || 0; s += v * v * hann[j]; re[j] = v * hann[j]; fr[j] = (v - 0.95 * p) * hann[j] }
    fft(re, im); let lo = 0, mi = 0, sp = 0, hi = 0;
    for (let k = 2; k < NFFT / 2; k++) { const f = k * hz, e = re[k] * re[k] + im[k] * im[k]; if (f < 500) lo += e; if (f >= 600 && f < 3600) mi += e; if (f >= 200 && f < 3200) sp += e; if (f >= 3800) hi += e }
    F.db[i] = 10 * Math.log10(s / (WIN / 2) + 1e-10); F.mid[i] = 10 * Math.log10(mi / WIN + 1e-10); F.hissDb[i] = 10 * Math.log10((hi + 1e-10) / (sp + 1e-10)); F.low[i] = lo / (lo + mi + hi + 1e-10);
    const p = F.db[i] > -60 ? formants(fr) : null; F.f1[i] = p ? p[0] : 0; F.f2[i] = p ? p[1] : 0;
  }
  // loud and quiet, from this voice: the gate sits above the room's noise and well under the voice
  const peak = pct(F.db, 0.97), floor = pct(F.db, 0.05), gate = peak < -55 ? Infinity : Math.max(peak - 38, Math.min(floor + 9, peak - 20));
  F.peak = peak; F.gate = gate; F.level = Float64Array.from(F.db, d => gate === Infinity ? 0 : clamp((d - gate) / (peak - gate)));
  // a closure is a dip: how far the middle of the spectrum falls under the loudest moment near it
  F.dip = new Float64Array(n); for (let i = 0; i < n; i++) { let a = -100, b = -100; for (let k = 1; k <= 18; k++) { a = Math.max(a, F.mid[i - k] ?? -100); b = Math.max(b, F.mid[i + k] ?? -100) } F.dip[i] = Math.max(0, Math.max(F.mid[i], (a + b) / 2, Math.min(a, b)) - F.mid[i]) }
  F.hiss = Float64Array.from(F.hissDb, (h, i) => F.level[i] > 0 ? clamp((h + 6) / 12) : 0);
  for (const k of ['f1', 'f2']) { const s = F[k].slice(); for (let i = 2; i < n - 2; i++) F[k][i] = [s[i - 2], s[i - 1], s[i], s[i + 1], s[i + 2]].sort((a, b) => a - b)[2] }
  // a small head has higher formants than a big one: bring this voice to a middle one
  const V = []; for (let i = 0; i < n; i++) if (F.level[i] > 0.55 && F.hiss[i] < 0.3 && F.f2[i]) V.push(i);
  const k = V.length > 30 ? clamp(pct(V.map(i => F.f2[i]), 0.5) / 1500, 0.85, 1.2) : 1; for (let i = 0; i < n; i++) { F.f1[i] /= k; F.f2[i] /= k }
  return F;
}
export function loudness(pcm, F = features(pcm)) { // 60 a second, 0 (silent) to 1 (this voice's loudest)
  const n = Math.max(1, Math.ceil(pcm.length / SR * LOUD)), v = [];
  for (let i = 0; i < n; i++) { const x = (i + 0.5) / LOUD * FPS - 0.5, a = clamp(Math.floor(x), 0, F.n - 1), b = Math.min(F.n - 1, a + 1), l = F.level[a] + (F.level[b] - F.level[a]) * clamp(x - a); v.push(l < 0.02 ? 0 : r3(l)) }
  return { fps: LOUD, values: v };
}
// the shape each moment sounds like, with no words to help
const VOWEL = { D: [760, 1300], C: [600, 1800], B: [340, 2250], E: [520, 950], F: [340, 1050], x: [520, 1500] };
const vdist = (F, i, v) => { if (!F.f1[i]) return 0.7; const a = Math.log(F.f1[i] / VOWEL[v][0]) * 1.6, b = Math.log(F.f2[i] / VOWEL[v][1]) * 1.9; return Math.min(1.6, Math.sqrt(a * a + b * b)) };
export function soundShapes(F) {
  const L = new Array(F.n);
  for (let i = 0; i < F.n; i++) {
    const l = F.level[i], h = F.hiss[i];
    if (l <= 0) { L[i] = 'X'; continue }
    if (h > 0.55) { L[i] = l < 0.45 && F.hissDb[i] < 4 && F.dip[i] > 14 ? 'G' : 'B'; continue } // a weak flat hiss is F, a strong high one is S
    if (F.dip[i] > 15 || (F.dip[i] > 11 && F.low[i] > 0.93)) { L[i] = 'A'; continue } // the middle of the sound drops out: the lips (or tongue) shut it off
    let best = 'C', bd = 9; for (const v of ['D', 'C', 'B', 'E', 'F']) { const d = vdist(F, i, v) - (v === 'D' ? 0.15 * l : 0); if (d < bd) { bd = d; best = v } }
    L[i] = best === 'D' && l < 0.4 ? 'C' : best;
  }
  // short quiet inside speech is a closed stop, not a rest
  for (let i = 0; i < F.n;) { if (L[i] !== 'X') { i++; continue } let j = i; while (j < F.n && L[j] === 'X') j++; if (i && j < F.n && j - i < 12) for (let k = i; k < j; k++) L[k] = j - i >= 4 ? 'A' : L[i - 1]; i = j }
  // a closure let go with a sharp burst was the tongue (T, K), not the lips
  for (let i = 0; i < F.n;) { if (L[i] !== 'A') { i++; continue } let j = i; while (j < F.n && L[j] === 'A') j++; let h = -99; for (let k = Math.max(i, j - 2); k < Math.min(F.n, j + 4); k++) if (F.level[k] > 0) h = Math.max(h, F.hissDb[k]); if (h > BURST) for (let k = i; k < j; k++) L[k] = 'B'; i = j }
  const S = L.slice(); for (let i = 2; i < F.n - 2; i++) { const c = {}; for (let k = -2; k <= 2; k++) c[L[i + k]] = (c[L[i + k]] || 0) + 1; const m = Object.keys(c).sort((a, b) => c[b] - c[a] || (a < b ? -1 : 1))[0]; if (c[m] >= 3) S[i] = m }
  return S;
}

// ---------- letters to sounds ----------
// One character a sound. Consonants: p b m f v w l r t d k g q n N(ng) V(ny) L(ly) s z S(sh) Z(zh) c(ch) J(j) T(th in thin)
// D(th in then) X(ch in loch) G H Q(gh, hh and ayn) P(Japanese f) j(y) h. Vowels: a(AA) e(EH) &(AE) i(EE) y(IH) o(AO) u(OO)
// Y(foot) A(cup) x(schwa) R(ER) W(u umlaut) O(o umlaut) E(Russian y) K(Korean eu), off-glides I and U, and ? for a sound
// only the voice knows. Each gives its shape (> is the next vowel's), how the fit treats it, and its usual length.
const PH = (() => { const o = {}; for (const [k, ...v] of [['pb', 'A', 'stop', 0.07], ['m', 'A', 'shut', 0.07], ['f', 'G', 'f', 0.09], ['v', 'G', 'v', 0.06], ['lL', 'H', 'soft', 0.06], ['w', 'F', 'soft', 0.07], ['r', 'E', 'soft', 0.05], ['tdkgqXG', 'B', 't', 0.06], ['nNV', 'B', 'n', 0.06], ['sz', 'B', 's', 0.1], ['SZcJ', 'B', 's', 0.09], ['TD', 'B', 't', 0.05], ['P', 'F', 'f', 0.07], ['j', 'B', 'soft', 0.05], ['hHQ', '>', 'h', 0.05],
  ['a', 'D', 'D', 0.12], ['e&', 'C', 'C', 0.1], ['iyEK', 'B', 'B', 0.09], ['oO', 'E', 'E', 0.12], ['uYW', 'F', 'F', 0.1], ['A', 'C', 'x', 0.09], ['x', 'B', 'x', 0.05], ['R', 'E', 'x', 0.1], ['I', 'B', 'B', 0.06], ['U', 'F', 'F', 0.07], ['?', '?', '?', 0.16]]) for (const c of k) o[c] = v; return o })();
const VOWELS = 'ae&iyEKoOuYWAxRIU', isVowel = c => !!c && VOWELS.includes(c);
// the same sounds in the International Phonetic Alphabet; a few letters stand for different sounds in different languages
const IPA = { N: 'ŋ', V: 'ɲ', L: 'ʎ', S: 'ʃ', Z: 'ʒ', c: 'tʃ', J: 'dʒ', T: 'θ', D: 'ð', X: 'x', G: 'ɣ', H: 'ħ', Q: 'ʕ', P: 'ɸ', '&': 'æ', y: 'ɪ', Y: 'ʊ', x: 'ə', A: 'ə', R: 'ɚ', W: 'y', O: 'ø', E: 'ɨ', K: 'ɯ', I: 'ɪ', U: 'ʊ', aI: 'aɪ', eI: 'eɪ', oI: 'ɔɪ', aU: 'aʊ', oU: 'oʊ' };
const IPA_IN = { en: { a: 'ɑ', e: 'ɛ', o: 'ɔ', A: 'ʌ', r: 'ɹ' }, de: { A: 'ɐ' }, ko: { A: 'ʌ' }, ja: { u: 'ɯ' } };
export const ipa = (sound, lang = '') => IPA_IN[lang]?.[sound] ?? IPA[sound] ?? sound;
const EN = Object.fromEntries(`a:x i:aI the:Dx to:tu of:xv and:&nd you:ju your:jor youre:jor yours:jorz is:yz was:wAz were:wR are:ar am:&m be:bi been:byn have:h&v has:h&z had:h&d do:du does:dAz done:dAn dont:doUnt he:hi she:Si we:wi me:mi my:maI by:baI they:DeI them:Dem their:Der there:Der theyre:Der this:Dys that:D&t these:Diz those:DoUz what:wAt who:hu whom:hum whose:huz where:wer when:wen why:waI how:haU now:naU one:wAn once:wAns two:tu only:oUnli some:sAm come:kAm comes:kAmz love:lAv above:xbAv other:ADR another:xnADR mother:mADR brother:brADR father:faDR together:txgeDR money:mAni son:sAn from:frAm for:for or:or our:aUR hour:aUR out:aUt said:sed says:sez could:kYd would:wYd should:SYd people:pipxl woman:wYmxn women:wymyn laugh:l&f laughs:l&fs laughed:l&ft laughing:l&fyN enough:ynAf rough:rAf tough:tAf cough:kof though:DoU through:Tru thought:Tot great:greIt break:breIk eye:aI eyes:aIz world:wRld word:wRd words:wRdz work:wRk any:eni many:meni very:veri every:evri ever:evR never:nevR over:oUvR even:ivxn give:gyv gives:gyvz live:lyv lives:lyvz living:lyvyN move:muv moves:muvz moved:muvd movie:muvi lose:luz shoe:Su shoes:Suz prove:pruv put:pYt full:fYl pull:pYl push:pYS bull:bYl sure:SYr sugar:SYgR heart:hart because:bykoz before:byfor about:xbaUt again:xgen begin:bygyn begins:bygynz get:get girl:gRl water:wotR want:want wants:wants watch:wac wash:waS walk:wok talk:tok war:wor warm:worm half:h&f calm:kam both:boUT most:moUst post:poUst no:noU so:soU go:goU also:olsoU always:olweIz all:ol into:yntu today:txdeI good:gYd book:bYk look:lYk foot:fYt wood:wYd stood:stYd blood:blAd flood:flAd door:dor friend:frend friends:frendz buy:baI guy:gaI guys:gaIz school:skul idea:aIdix area:erix real:ril build:byld built:bylt busy:byzi business:byznxs minute:mynxt machine:mxSin island:aIlxnd listen:lysxn castle:k&sxl answer:&nsR sword:sord key:ki cow:kaU town:taUn down:daUn brown:braUn power:paUR flower:flaUR problem:prablxm famous:feImxs video:vydioU okay:oUkeI ok:oUkeI ice:aIs iceberg:aIsbRg gone:gon mama:mama papa:papa yes:jes not:nat just:JAst than:D&n then:Den with:wyD if:yf its:yts it:yt at:&t as:&z on:an in:yn an:xn up:Ap us:As but:bAt can:k&n will:wyl make:meIk made:meId take:teIk time:taIm like:laIk know:noU knows:noUz knew:nu new:nu see:si day:deI way:weI say:seI zero:ziroU thousand:TaUzxnd nineteen:naIntin ninety:naInti`.split(/\s+/).map(x => x.split(':')));
const COMMON = new Set('the a and of to in is was it that you he she we they his her for on with as at this are be have had not but from or by what who when how i my one there their all will so if no do me can your an were has its'.split(' '));
const C = '[bcdfghjklmnpqrstvwxz]', END = '(?:s|d|r|rs|ly)?$';
// [before, letters, after, sounds]: the first that fits wins
const RULES = [
  ['', 'augh', '', 'o'], ['', 'aigh', '', 'eI'], ['', 'air', '', 'er'], ['', 'ai|ay', '', 'eI'], ['', 'au|aw', '', 'o'], ['', 'al', 'k', 'o'], ['', 'al', 'm', 'a'], ['', 'a', `ll?(?:$|${C})`, 'o'], ['', 'are', '$', 'er'], ['', 'ar', '(?![aeiouyr])', 'ar'], ['[aeiouy].*', 'a', 'ges?$', 'y'],
  ['', 'a', `(?:${C}|st|ng|ch)e${END}`, 'eI'], ['', 'a', `${C}(?:ing|ings|er|ers|y)$`, 'eI'], ['', 'a', '(?:tion|ble|cial|sion)', 'eI'], ['w|qu|wh', 'a', '(?=[tndsl])', 'a'], ['..', 'a', '$', 'x'], ['', 'a', '$', 'a'], ['^', 'a', `(?:b|l|r|g|c)[aeiour]`, 'x'], ['..', 'a', '[ln]s?$', 'x'], ['', 'a', '', '&'],
  ['', 'eau', 't', 'ju'], ['', 'eau', '', 'oU'], ['', 'eigh', '', 'eI'], ['', 'ear', '[ltn]', 'R'], ['', 'ear', '', 'ir'], ['', 'eer|ere', '$', 'ir'], ['', 'ea', '(?:d|lth|ther|sure|v|nt)', 'e'], ['', 'ee|ea', '', 'i'], ['', 'ei|ey', '', 'i'], ['', 'eu|ew', '', 'u'], ['', 'er', '(?![aeiouy])', 'R'],
  ['^[^aeiouy]*', 'e', '$', 'i'], ['[td]', 'ed', '$', 'xd'], ['[aeiouy].*(?:p|k|f|s|x|c|ch|sh)', 'ed', '$', 't'], ['[aeiouy].*', 'ed', '$', 'd'], ['(?:s|x|z|ch|sh|c|g)', 'es', '$', 'xz'], ['[aeiouy].*(?:[ptkf]|th)', 'es', '$', 's'], ['[aeiouy].*', 'es', '$', 'z'], ['', 'e', '$', ''], [`[aeiou].*${C}`, 'e', '(?:ly|ment|ments|ness|less|ful|fully)$', ''], ['^[^aeiouy]*', 'e', `${C}e${END}`, 'i'], ['^[brd]', 'e', `${C}[aeiou]`, 'y'], ['[aeiouy].*', 'e', '[nlr]?[dlnst]?s?$', 'x'], ['', 'e', '', 'e'],
  ['', 'igh', '', 'aI'], ['^[^aeiouy]*', 'ie', '[sd]?$', 'aI'], ['', 'ie', '', 'i'], ['', 'iou', '', 'ix'], ['', 'ire', '', 'aIR'], ['', 'ir', '(?![aeiouy])', 'R'], ['^[^aeiouy]*', 'i', `${C}e${END}`, 'aI'], ['[aeiouy].*[zsdtl]', 'i', `[dzst]e${END}`, 'aI'], ['', 'i', '(?:nd|ld|gn)s?$', 'aI'], ['^[^aeiouy]*', 'i', `${C}ing$`, 'aI'], ['', 'i', '[aou]|$', 'i'], ['', 'i', '', 'y'],
  ['', 'ough', 't', 'o'], ['', 'ough', '', 'oU'], ['', 'oor|our|oar|ore', '', 'or'], ['', 'oo', 'k', 'Y'], ['', 'oo', '', 'u'], ['', 'oul', 'd', 'Y'], ['', 'ou', 's$', 'x'], ['', 'ou', '', 'aU'], ['', 'ow', '$|n$|s$', 'oU'], ['', 'ow', '', 'aU'], ['', 'oi|oy', '', 'oI'], ['', 'oa|oe', '', 'oU'], ['w', 'or', '', 'R'], ['', 'or', '', 'or'], ['', 'o', `(?:(?!x)${C}|th|ng|st)e${END}`, 'oU'], ['', 'o', `(?:l[dtlk]|st$)`, 'oU'], ['', 'o', '$|s$', 'oU'], ['[aeiouy].*', 'o', 'n', 'x'], ['', 'o', `${C}(?:ing|er|en|y|us|ia|ic)`, 'oU'], ['', 'o', '(?:ff|ss|ng)', 'o'], ['', 'o', '', 'a'],
  ['q', 'ue', '$', ''], ['q', 'u', '', 'w'], ['g', 'u', '[eiy]', ''], ['g', 'u', 'a', 'w'], ['', 'ue|ui', '', 'u'], ['', 'ure', '$', 'R'], ['', 'ur', '(?![aeiouy])', 'R'], ['(?:^|[mfbchpv])', 'u', `${C}[aeiouy]`, 'ju'], ['', 'u', `${C}[aeiouy]`, 'u'], ['', 'u', '', 'A'],
  ['^', 'y', '', 'j'], ['^[^aeiouy]*', 'y', `$|${C}e`, 'aI'], ['', 'y', '', 'i'],
  ['m', 'b', '$|s$', ''], ['', 'b', 't$', ''], ['', 'bb?', '', 'b'], ['', 'ph', '', 'f'], ['^', 'p', '[ns]', ''], ['', 'pp?', '', 'p'], ['', 'mm?', '', 'm'], ['', 'ff?', '', 'f'], ['', 'vv?', '', 'v'],
  ['', 'ch', 'r', 'k'], ['', 'tch|ch', '', 'c'], ['', 'ck|cc?', '(?![eiy])', 'k'], ['s', 'c', '[eiy]', ''], ['', 'ci', '(?:a|ou)', 'S'], ['', 'cc?', '', 's'], ['', 'dg', 'e', 'J'], ['', 'dd?', '', 'd'], ['^', 'gh', '', 'g'], ['', 'gh', '', ''], ['^', 'g', 'n', ''], ['', 'g', 'n$', ''], ['', 'gg', '', 'g'], ['', 'g', '[eiy]', 'J'], ['', 'g', '', 'g'], ['', 'h', '', 'h'], ['', 'j', '', 'J'], ['^', 'k', 'n', ''], ['', 'kk?', '', 'k'],
  [C, 'le', '$|s$|d$', 'xl'], ['', 'll?', '', 'l'], ['', 'ng', '$|s$|ing|ed$', 'N'], ['', 'n', 'g[eiy]', 'n'], ['', 'n', '[kgqx]', 'N'], ['', 'nn?', '', 'n'], ['', 'q', '', 'k'], ['', 'rr?|rh', '', 'r'], ['', 'sh', '', 'S'], ['[aeiou]', 'si', '(?:on|ual)', 'Z'], ['s', 'ti', 'on', 'c'], ['', 'ssi|si|ti|sci', '(?:on|al|ous|an)', 'S'], ['[aeiou]', 's', '(?:ure|ual)', 'Z'], ['', 's', 'ure|ual', 'S'], ['a|ou', 's', '(?:e|es)$', 's'], ['[aeiou]', 's', '(?:e|es|ed|ing|y|ic)$', 'z'], ['(?:[bdglmnrvw]|ee|oo|ay|ey|oy|ie|ue)', 's', '$', 'z'], ['', 'ss?', '', 's'], ['[aeiour]', 'th', '(?:er|e$|ing$)', 'D'], ['', 'th', '', 'T'], ['', 't', 'ure', 'c'], ['', 'tt?', '', 't'], ['^', 'w', 'r', ''], ['', 'wh?', '', 'w'], ['^', 'x', '', 'z'], ['^e', 'x', '[aeiou]', 'gz'], ['', 'x', '', 'ks'], ['', 'zz?', '', 'z'],
].map(([b, l, a, o]) => ({ b: b ? RegExp(`(?:${b})$`) : null, l: RegExp(`(?:${l})`, 'y'), a: a ? RegExp(a.startsWith('(?!') || a.startsWith('(?=') ? a : `(?:${a})`, 'y') : null, o }));
export function english(w) {
  if (EN[w] !== undefined) return EN[w];
  const s = w.endsWith('s') && w.length > 3 && !/(ss|us|is)$/.test(w) ? w.slice(0, -1) : ''; if (s && EN[s] !== undefined) return EN[s] + (/[ptkfT]$/.test(EN[s]) ? 's' : /[szSZcJ]$/.test(EN[s]) ? 'xz' : 'z');
  let out = '';
  for (let i = 0; i < w.length;) {
    let hit = null;
    for (const r of RULES) { r.l.lastIndex = i; const m = r.l.exec(w); if (!m || !m[0]) continue; const e = i + m[0].length; if (r.b && !r.b.test(w.slice(0, i))) continue; if (r.a) { r.a.lastIndex = e; if (!r.a.exec(w)) continue } hit = [e, r.o]; break }
    if (!hit) { i++; continue } out += hit[1]; i = hit[0];
  }
  return [...out].some(isVowel) ? out : out.replace(/^(.)/, '$1x');
}
// letter tables: a key may be several letters, ^ ties it to the start of a word and $ to its end
const table = (s, o = {}) => { for (const x of s.trim().split(/\s+/)) { const k = x.lastIndexOf('='); for (const c of x.slice(0, k).split(',')) o[c] = x.slice(k + 1) } return o };
const LATIN = table('tsch,ch,cz,č=c sch,sh,sz,š,ş=S ž=Z ph=f th=t qu=kw ck=k ng=N ll=l ss,ß=s ou,oo=u au=aU eu=oI ei,ai=aI ie=i a,ą=a e,æ,ä,œ=e i=i y=i o=o u=u ö,ø=O ü=W ı=K b=b p=p m=m f=f v,w=v l=l ł=w r=r c=k d=d g=g k=k q=k t=t j=j n=n s,ç=s z=z x=ks h=h');
const BY = {
  es: table('ll=j ch=c ñ=V j=X ge=Xe gi=Xi gue=ge gui=gi ce=se ci=si z=s v=b h= que=ke qui=ki y=j y$=i rr=r ou=ou oo=o au=aU eu=eu ei=eI ai=aI ie=je ng=ng ü=w sh=S th=t w=w', { ...LATIN }),
  de: table('ch=X chs=ks ei,ai,ey=aI eu,äu=oI ie,ih,ieh=i ah,aa=a eh,ee=e oh,oo=o uh=u üh,y=W öh=O äh=e w=v v=f z,tz=ts ^st=St ^sp=Sp ^s=z er$=A e$=x en$=xn b$=p d$,dt$=t g$=k ig$=iX qu=kv j=j nk=Nk ou=u', { ...LATIN }),
  it: table('ce=ce ci=ci cia=ca cio=co ciu=cu cie=ce che=ke chi=ki chia=kja chie=kje chio=kjo ge=Je gi=Ji gia=Ja gio=Jo giu=Ju ghe=ge ghi=gi gli=Li glia=La glio=Lo glie=Le gn=V sce=Se sci=Si scia=Sa scio=So sciu=Su sche=ske schi=ski z,zz=ts h= ng=Ng nc=Nk ch=k ei=eI eu=eu ie=je ou=ou oo=o', { ...LATIN }),
};
const SAID = { es: 'el los las una que por con del se como para muy pero y está es su más al lo', de: 'der die das und ist ein eine nicht mit auf ich sie wir von im zu den wie sind war für', it: 'il lo gli una che di per con del della sono non è più come anche questo ma nel si', fr: 'le les des une et est que pour dans avec sur pas qui ce il elle nous vous du au', pt: 'o os as uma que de não com para em do da dos das por mais seu sua foi é', nl: 'de het een en van is niet met op ik dat te voor zijn was aan ook maar er naar' };
const CYR = table('а,я=a э,е,є=e о,ё=o у,ю=u и,і,ї=i ы=E й,ј=j м=m п=p б=b ф=f в=v ў=w л=l љ=L р=r с=s з=z ц=ts ш,щ=S ж=Z ч,ћ=c џ,ђ=J н=n њ=V т=t д=d к,ќ=k г,ґ,ѓ=g х=X ъ,ь= ә,ө=O ү,ұ=W қ=q ғ=G һ=h ң=N');
const GRE = table('ου=u αυ=av ευ=ev αι=e ει,οι,υι=i μπ=b ντ=d γκ,γγ=g τσ=ts α=a ε=e η,ι,υ=i ο,ω=o μ=m π=p β=v φ=f λ=l ρ=r σ,ς=s ζ=z ξ=ks θ=T ψ=ps ν=n τ=t δ=D κ=k γ=G χ=X');
const ARA = table('ا,آ,ى,ة,ٱ,أ=a إ=i ؤ=u ئ=i و=u ي,ی,ې=i ے,ە=e ب=b پ=p م=m ف=f ڤ=v ل=l ر,ڑ=r ن,ں=n س,ص=s ز=z ث=T ذ,ظ=D ش=S ج=J چ=c ژ=Z ت,ط,ٹ=t د,ض,ڈ=d ك,ک=k ق=q خ=X غ=G گ=g ه,ہ,ھ=h ح=H ع=Q ء= َ,ً=a ُ,ٌ=u ِ,ٍ=i');
const DEV = table('अ=A आ,ऑ=a इ,ई=i उ,ऊ=u ऋ=ri ए,ऐ,ऍ,ऎ=e ओ,औ,ऒ=o प,फ=p ब,भ=b म=m व=v ल,ळ,ऴ=l र,ऱ=r य=j स=s श,ष=S च,छ=c ज,झ=J न,ण,ऩ=n ङ=N ञ=V क,ख=k ग,घ=g ट,ठ,त,थ=t ड,ढ,द,ध=d ह=h');
const MATRA = table('ा,ॉ=a ि,ी=i ु,ू=u ृ=ri ॆ,े,ै,ॅ=e ॊ,ो,ौ=o');
const KANA = (() => { const o = {}; for (const [c, row] of [['', 'あいうえお'], ['k', 'かきくけこ'], ['g', 'がぎぐげご'], ['s', 'さしすせそ'], ['z', 'ざじずぜぞ'], ['t', 'たちつてと'], ['d', 'だぢづでど'], ['n', 'なにぬねの'], ['h', 'はひふへほ'], ['b', 'ばびぶべぼ'], ['p', 'ぱぴぷぺぽ'], ['m', 'まみむめも'], ['r', 'らりるれろ']]) [...row].forEach((k, i) => { o[k] = c + 'aiueo'[i] }); Object.assign(o, { し: 'Si', じ: 'Ji', ち: 'ci', ぢ: 'Ji', つ: 'tsu', づ: 'zu', ふ: 'Pu', や: 'ja', ゆ: 'ju', よ: 'jo', わ: 'wa', ゐ: 'i', ゑ: 'e', を: 'o', ん: 'n', っ: 't', ゔ: 'vu' }); return o })();
const HGI = ['g', 'k', 'n', 'd', 't', 'r', 'm', 'b', 'p', 's', 's', '', 'J', 'c', 'c', 'k', 't', 'p', 'h'], HGV = ['a', 'e', 'ja', 'je', 'A', 'e', 'jA', 'je', 'o', 'wa', 'we', 'we', 'jo', 'u', 'wA', 'we', 'wi', 'ju', 'K', 'Ki', 'i']; // initials and vowels, in Unicode order
const HGF = ['', 'k', 'k', 'k', 'n', 'n', 'n', 't', 'l', 'k', 'm', 'l', 'l', 'l', 'p', 'l', 'm', 'p', 'p', 't', 't', 'N', 't', 't', 'k', 't', 'p', 't'];
const LETTER = Object.fromEntries('a:eI b:bi c:si d:di e:i f:ef g:Ji h:eIc i:aI j:JeI k:keI l:el m:em n:en o:oU p:pi q:kju r:ar s:es t:ti u:ju v:vi w:dAbxlju x:eks y:waI z:zi'.split(' ').map(x => x.split(':')));
const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' '), TENS = 'x x twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const say = n => n < 20 ? ONES[n] : n < 100 ? TENS[n / 10 | 0] + (n % 10 ? ' ' + ONES[n % 10] : '') : n < 1000 ? ONES[n / 100 | 0] + ' hundred' + (n % 100 ? ' ' + say(n % 100) : '') : n < 1e6 ? say(n / 1000 | 0) + ' thousand' + (n % 1000 ? ' ' + say(n % 1000) : '') : String(n).split('').map(d => ONES[+d]).join(' ');
const year = n => n >= 1100 && n < 2100 && (n < 2000 || n > 2009) && n % 100 > 9 ? say(n / 100 | 0) + ' ' + say(n % 100) : say(n);
const greedy = (w, t, max) => { let o = ''; const c = [...w]; for (let i = 0; i < c.length;) { let hit = 0; for (let k = Math.min(max, c.length - i); k > 0 && !hit; k--) { const x = c.slice(i, i + k).join(''), v = (i === 0 ? t['^' + x] : undefined) ?? (i + k === c.length && i > 0 ? t[x + '$'] : undefined) ?? t[x]; if (v !== undefined) { o += v; i += k; hit = 1 } } if (!hit) i++ } return o };
const INDIC = cp => cp >= 0x900 && cp < 0xd80;
const latinWords = words => words.map(w => w.toLowerCase().normalize('NFC').replace(/[^\p{Script=Latin}]/gu, '')).filter(Boolean);
// is this Latin text English? (its spelling needs rules of its own)
export function isEnglish(words) { const L = latinWords(words); if (!L.length || L.some(w => /[à-öø-ÿāăąćčďđęěğıłńňőœřśşšťůűźżž]/.test(w) && L.length < 12)) return false; const k = L.filter(w => COMMON.has(w)).length; return k / L.length >= 0.2 || (k / L.length >= 0.1 && L.length < 12) || (L.length <= 6 && L.every(w => /^[a-z]+$/.test(w)) && (k > 0 || L.filter(w => EN[w] || /th|wh|ee|oo|ck|igh|y$|[^aeiou]e$/.test(w)).length * 2 >= L.length)) }
// the language the Latin words are in: en, es, de, it, another that is recognised (fr, pt, nl), or '' when none is
export function langOf(words) {
  const L = latinWords(words); if (!L.length) return '';
  const n = Object.entries(SAID).map(([k, s]) => { const S = new Set(s.split(' ')); return [k, L.filter(w => S.has(w)).length] }).sort((a, b) => b[1] - a[1]), k = L.filter(w => COMMON.has(w)).length;
  if (n[0][1] > k && n[0][1] / L.length >= 0.15 && n[0][1] > n[1][1]) return n[0][0];
  return isEnglish(words) ? 'en' : '';
}
const SOUNDED = new Set(['en', 'es', 'de', 'it']); // Latin spellings whose sounds are sure enough to name
// the language a word's letters are read in, for its sound names; null when its sounds cannot be named
const voiceOf = (word, lang) => /\p{Script=Latin}/u.test(word) ? (SOUNDED.has(lang) ? lang : null) : /\p{Script=Hangul}/u.test(word) ? 'ko' : /[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(word) ? 'ja' : '';
// a word's sounds, one character each, and the scripts no rule reads
export function sounds(word, lang = 'en', unknown = new Set()) {
  const eng = lang === true || lang === 'en'; let out = '';
  for (const part of String(word).normalize('NFC').match(/\p{N}+(?:[.,]\p{N}+)*|[\p{L}\p{M}'’ー]+/gu) || []) {
    if (/^\p{N}/u.test(part)) { if (eng && /^[\d.,]+$/.test(part)) { const [a, b] = part.replace(/,/g, '').split('.'); const t = (part.includes(',') || b ? say(+a) : year(+a)) + (b ? ' point ' + [...b].map(d => ONES[+d]).join(' ') : ''); out += t.split(' ').map(english).join('') } else { out += '?'.repeat(Math.min(6, part.length * 2)); unknown.add('numbers') } continue }
    const cp = part.codePointAt(0), low = part.toLowerCase().replace(/['’]/g, '');
    if (/\p{Script=Latin}/u.test(part)) {
      if (eng && /^[A-Z]+$/.test(part) && part.length > 1 && (part.length <= 3 || !/[AEIOUY]/.test(part)) && EN[low] === undefined) { out += [...low].map(c => LETTER[c]).join(''); continue }
      const t = BY[lang] || LATIN, bare = c => c.normalize('NFD').replace(/\p{M}/gu, '').replace('ß', 'ss').replace(/[æœ]/g, 'e').replace('ø', 'o').replace('ł', 'l').replace('đ', 'd');
      out += eng ? english([...low].map(bare).join('')) : greedy([...low].map(c => t[c] !== undefined ? c : bare(c)).join(''), t, 5);
    } else if (/\p{Script=Cyrillic}/u.test(part)) out += greedy(low, CYR, 1);
    else if (/\p{Script=Greek}/u.test(part)) out += greedy(low.normalize('NFD').replace(/\p{M}/gu, ''), GRE, 2);
    else if (/\p{Script=Arabic}/u.test(part)) { const s = greedy(low, ARA, 1); let o = ''; for (let i = 0; i < s.length; i++) { if (s[i] === 'u' && isVowel(s[i + 1])) o += 'w'; else if (s[i] === 'i' && isVowel(s[i + 1])) o += 'j'; else o += s[i]; if (!isVowel(s[i]) && s[i + 1] && !isVowel(s[i + 1])) o += 'x' } out += o } // the short vowels are not written: a small one between consonants
    else if (INDIC(cp)) {
      const c = [...part].map(x => { const p = x.codePointAt(0); return INDIC(p) ? String.fromCodePoint(0x900 + (p & 0x7f)) : x }); // the Indian scripts share one layout
      for (let i = 0; i < c.length; i++) { if (MATRA[c[i]]) { out += MATRA[c[i]]; continue } if (c[i] === 'ं' || c[i] === 'ँ') { out += 'n'; continue } let s = DEV[c[i]]; if (s === undefined) continue; if (c[i + 1] === '़') { s = { 'फ': 'f', 'ज': 'z', 'ड': 'r', 'ढ': 'r', 'क': 'q', 'ख': 'X', 'ग': 'G' }[c[i]] ?? s; i++ } out += s; if (isVowel(s.at(-1))) continue; if (c[i + 1] === '्') i++; else if (!MATRA[c[i + 1]] && i + 1 < c.length) out += 'A' }
    } else if (/[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}ー]/u.test(part)) {
      for (const ch of part) { const p = ch.codePointAt(0), h = p >= 0x30a1 && p <= 0x30f4 ? String.fromCodePoint(p - 0x60) : ch; if (h === 'ー') { if (isVowel(out.at(-1))) out += out.at(-1); continue } const sm = 'ぁぃぅぇぉゃゅょ'.indexOf(h); if (sm >= 0) { out = out.replace(/[iueo]$/, ''); out += (sm > 4 && !/[ScJ]$/.test(out) ? 'j' : '') + 'aiueoauo'[sm]; continue } if (KANA[h]) out += KANA[h]; else if (/\p{Script=Han}/u.test(ch)) { out += '?'; unknown.add('Chinese characters') } }
    } else if (cp >= 0xac00 && cp <= 0xd7a3) { for (const ch of part) { const s = ch.codePointAt(0) - 0xac00; if (s < 0 || s >= 11172) continue; out += HGI[s / 588 | 0] + HGV[(s % 588) / 28 | 0] + HGF[s % 28] } }
    else { const sc = ['Hebrew', 'Thai', 'Lao', 'Armenian', 'Georgian', 'Ethiopic', 'Khmer', 'Myanmar', 'Tibetan', 'Sinhala', 'Bopomofo'].find(x => RegExp(`\\p{Script=${x}}`, 'u').test(part)); unknown.add(sc || 'one script'); out += '?'.repeat(clamp(Math.round([...part].length / 2), 1, 8)) }
  }
  return out.replace(/(.)\1+/g, (m, c) => isVowel(c) || c === '?' ? m : c);
}

// ---------- words ----------
// the word lists multicam.mjs and transcript.mjs pass round: a list, whisperX, or whisper.cpp (multicam.mjs loadWords, kept the same; that file runs on import)
export function loadWords(J) {
  let L = [];
  if (Array.isArray(J)) L = J;
  else if (Array.isArray(J?.words)) L = J.words;
  else if (J?.word_segments || J?.segments) L = J.word_segments || J.segments.flatMap(s => s.words || []);
  else if (J?.transcription) for (const s of J.transcription) {
    const raw = String(s.text || '').trim(); if (!raw || /^\[.*\]$/.test(raw)) continue;
    const st = (s.offsets?.from ?? 0) / 1000, en = (s.offsets?.to ?? 0) / 1000;
    if (!/[\p{L}\p{N}]/u.test(raw)) { if (L.length) L[L.length - 1].word += raw; continue }
    if (L.length && !/^\s/.test(String(s.text)) && st - L[L.length - 1].end < 0.05) { L[L.length - 1].word += raw; L[L.length - 1].end = en; continue }
    L.push({ word: raw, start: st, end: en });
  }
  const W = [];
  for (const x of L) {
    if (!x || x.start === undefined || x.start === null) continue;
    const w = { word: String(x.word ?? x.text ?? x.w ?? '').trim(), start: +x.start, end: +(x.end ?? x.start) }; if (!w.word) continue;
    if (!Number.isFinite(w.start) || !Number.isFinite(w.end)) fail(`the word "${w.word}" has a time that is not a number`);
    const p = W[W.length - 1]; if (p && (w.word.startsWith('-') || p.word.endsWith('-'))) { p.word += w.word; p.end = w.end; continue }
    W.push(w);
  }
  W.sort((a, b) => a.start - b.start);
  W.forEach((w, i) => { const nx = W[i + 1]?.start ?? Infinity; if (w.end <= w.start) w.end = Math.min(nx, w.start + 0.4); if (w.end > nx) w.end = Math.max(w.start + 0.01, nx) });
  return W;
}
// the spoken text of a script: its HEAR: lines when it has them, otherwise all of it; notes in [brackets] are not spoken
export function spoken(text) { const t = String(text).replace(/^\uFEFF/, ''), H = t.split(/\r?\n/).map(l => (l.match(/\bHEAR:\s*(.*)$/i) || [])[1]).filter(Boolean); return (H.length ? H.join('\n') : t).replace(/\[[^\]]*\]/g, ' ').trim() }
const tokens = text => spoken(text).replace(/([。、！？…])/g, '$1 ').split(/[\s—–]+/).filter(w => /[\p{L}\p{N}]/u.test(w));

// ---------- fitting the sounds to the voice ----------
// Every sound, with an optional rest between words, is laid along the voice so that the whole costs least: closures want
// the middle of the spectrum to drop out, hiss wants hiss, vowels want loudness and their own formants, and nothing may
// stray far from its usual length or its word's time.
function cost(kind, F) {
  const c = new Float64Array(F.n + 1); let s = 0;
  for (let i = 0; i < F.n; i++) {
    const l = F.level[i], d = clamp(F.dip[i] / 14), h = F.hiss[i]; let v;
    if (kind === 'rest') v = l > 0 ? 0.6 + 5 * l : 0;
    else if (kind === 'stop') v = 3.2 * (1 - clamp(F.dip[i] / 24)) + h * 0.8;
    else if (kind === 'shut') v = 2.6 * (1 - d) + 2.2 * h + (l <= 0 ? 1.6 : 0);
    else if (kind === 'f') v = 2 * (1 - clamp((F.hissDb[i] + 14) / 12)) + 1.2 * (1 - clamp(F.dip[i] / 20)) + (l <= 0 ? 0.5 : 0);
    else if (kind === 'v') v = 1.5 * (1 - clamp(F.dip[i] / 10)) + 0.5 * h + (l <= 0 ? 1.2 : 0);
    else if (kind === 's') v = 3 * (1 - h) + (l <= 0 ? 0.6 : 0);
    else if (kind === 'h') v = 0.5 + 0.9 * l - 0.2 * h;
    else if (kind === 't') v = 0.9 + 0.7 * (1 - d) - 0.2 * h;
    else if (kind === 'n') v = 0.7 + 1.1 * (1 - clamp(F.dip[i] / 9)) + 1.6 * h + (l <= 0 ? 1.2 : 0);
    else if (kind === 'soft') v = 0.8 + 1.5 * h + (l <= 0 ? 2 : 0.3 * (1 - clamp(F.dip[i] / 6)));
    else if (kind === '?') v = l > 0 ? 0.5 : 1.5;
    else v = 0.35 + 2.2 * (kind === 'F' || kind === 'B' ? clamp((F.dip[i] - 10) / 14) : d) + 2.4 * h + (l <= 0 ? 3 : 0.8 * (1 - l)) + 0.8 * vdist(F, i, kind);
    s += v; c[i + 1] = s;
  }
  return c;
}
export function align(F, W, { sigma = 0.07, reach = 0.2 } = {}) { // W: [{ phones, start, end }]; gives [{ p, w, a, b }] in frames
  const N = F.n, S = [], costs = {}, fr = t => Math.round(t * FPS), B = Math.round(reach * FPS);
  const C2 = k => costs[k] || (costs[k] = cost(k, F));
  W.forEach((w, i) => {
    S.push({ p: '_', w: i, lo: i ? clamp(fr(W[i - 1].start) - B, 0, N) : 0, hi: clamp(fr(w.start) + B, 0, N) });
    let len = 0; for (const p of w.phones) len += PH[p][2];
    let speech = 0; for (let k = clamp(fr(w.start), 0, N); k < clamp(fr(w.end), 0, N); k++) if (F.level[k] > 0) speech++;
    const rate = clamp((speech / FPS || len) / (len || 1), 0.45, 2.2), min = [...w.phones].length * 3 > fr(w.end) - fr(w.start) ? 1 : 2;
    [...w.phones].forEach((p, k) => S.push({ p, w: i, first: k === 0, at: w.start * FPS, d: Math.max(1, PH[p][2] * rate * FPS), min, lo: clamp(fr(w.start) - B, 0, N), hi: clamp(fr(w.end) + B, 0, N) }));
  });
  S.push({ p: '_', w: W.length, lo: W.length ? clamp(fr(W.at(-1).start) - B, 0, N) : 0, hi: N });
  let prev = null, po = 0; const back = [];
  for (const s of S) {
    const lo = s.lo, n = s.hi - lo + 1, D = new Float64Array(n).fill(Infinity), K = new Int32Array(n).fill(-1), P = t => prev ? (t < po || t >= po + prev.length ? Infinity : prev[t - po]) : t === 0 ? 0 : Infinity;
    if (s.p === '_') {
      const c = C2('rest'); let best = Infinity, from = -1;
      for (let t = prev ? Math.min(po, lo) : 0; t < lo + n; t++) { const p = P(t); if (t >= lo) { D[t - lo] = p; K[t - lo] = t; const v = best + c[t] + 0.8; if (v < D[t - lo]) { D[t - lo] = v; K[t - lo] = from } } if (p - c[t] < best) { best = p - c[t]; from = t } }
    } else {
      const c = C2(PH[s.p][1]), max = Math.round(Math.max(30, s.d * 6)), dur = new Float64Array(max + 1); for (let d = 1; d <= max; d++) { const r = Math.log(d / s.d); dur[d] = 2.2 * r * r }
      for (let t = lo; t < lo + n; t++) { let b = Infinity, f = -1; for (let d = s.min; d <= max && t - d >= 0; d++) { const p = P(t - d); if (p === Infinity) continue; let v = p + c[t] - c[t - d] + dur[d]; if (s.first) { const e = (t - d - s.at) / (sigma * FPS); v += e * e } if (v < b) { b = v; f = t - d } } D[t - lo] = b; K[t - lo] = f }
    }
    back.push(K); prev = D; po = lo;
  }
  let t = N; if (prev[t - po] === undefined || prev[t - po] === Infinity) return null;
  const out = []; for (let k = S.length - 1; k >= 0; k--) { const f = back[k][t - S[k].lo]; if (f === undefined || f < 0) return null; if (f < t) out.push({ p: S[k].p, w: S[k].w, a: f, b: t }); t = f }
  return out.reverse();
}
const weight = ph => [...ph].reduce((s, p) => s + PH[p][2], 0);
// words without times, laid along the parts where someone speaks, by how long each takes to say
function guessTimes(F, W) {
  const on = []; for (let i = 0; i < F.n; i++) { if (F.level[i] > 0) on.push(i) } if (!on.length) return false;
  const total = W.reduce((s, w) => s + weight(w.phones), 0) || 1; let k = 0;
  for (const w of W) { const a = on[Math.min(on.length - 1, Math.floor(k / total * on.length))]; k += weight(w.phones); const b = on[Math.min(on.length - 1, Math.max(0, Math.ceil(k / total * on.length) - 1))]; w.start = a / FPS; w.end = Math.max(a + 1, b + 1) / FPS }
  return true;
}

// ---------- cues ----------
// merges, removes flaps and gives M, B, P, F and V the time to be seen; the cues then cover 0 to seconds exactly
export function tidy(list, seconds) {
  let q = []; const push = (a, shape, b) => { if (b - a < 1e-6) return; const p = q[q.length - 1]; if (p && p.shape === shape) p.end = b; else q.push({ start: a, end: b, shape }) };
  let at = 0; for (const c of list) { const a = clamp(c.start, at, seconds), b = clamp(c.end, a, seconds); if (a > at) push(at, 'X', a); push(a, SHAPES.includes(c.shape) ? c.shape : 'B', b); at = Math.max(at, b) } if (at < seconds) push(at, 'X', seconds);
  if (!q.length) return [{ start: 0, end: r3(seconds), shape: 'X' }];
  const len = c => c.end - c.start, KEEP = { A: 1, G: 1 };
  for (let pass = 0; pass < 40; pass++) {
    let changed = false;
    for (let i = 0; i < q.length; i++) {
      const c = q[i], p = q[i - 1], n = q[i + 1]; if (!p && !n) break;
      const same = p && n && p.shape === n.shape, short = len(c) < MIN - 1e-6, soft = same && !KEEP[c.shape] && (c.shape === 'B' || c.shape === 'H') && len(c) < 0.06 && p.shape !== 'X', blip = c.shape === 'X' && p && n && len(c) < 0.1;
      if (!short && !soft && !blip) continue;
      if (KEEP[c.shape] && short) { // the lips must be seen to meet: take the time from the neighbours that have it
        let need = MIN - len(c); const ga = p ? Math.max(0, len(p) - MIN) : 0, gb = n ? Math.max(0, len(n) - MIN) : 0;
        if (ga + gb >= need) { const a = Math.min(ga, Math.max(need / 2, need - gb)); if (p) { p.end -= a; c.start -= a } need -= a; if (n && need > 0) { n.start += need; c.end += need } changed = true; continue }
        // neighbours as short as this one: take over the softer of them
        const v = !p ? n : !n ? p : KEEP[p.shape] ? n : KEEP[n.shape] ? p : len(p) < len(n) ? p : n; if (!KEEP[v.shape]) { c.start = Math.min(c.start, v.start); c.end = Math.max(c.end, v.end); q.splice(q.indexOf(v), 1); changed = true; break }
      }
      if (!p) n.start = c.start; else if (!n) p.end = c.end; else if (p.shape === 'X' || (n.shape !== 'X' && len(n) < len(p))) n.start = c.start; else p.end = c.end;
      q.splice(i, 1); changed = true; i--;
    }
    const m = []; for (const c of q) { const p = m[m.length - 1]; if (p && p.shape === c.shape) { p.end = c.end; changed = true } else m.push(c) } q = m;
    if (!changed) break;
  }
  for (let i = 0; i < q.length; i++) { q[i].start = i ? q[i - 1].end : 0; q[i].end = i === q.length - 1 ? r3(seconds) : r3(q[i].end) }
  return q.map(c => ({ start: c.start, end: c.end, shape: c.shape }));
}
const runs = L => { const o = []; for (let i = 0; i < L.length;) { let j = i; while (j < L.length && L[j] === L[i]) j++; o.push({ start: i / FPS, end: j / FPS, shape: L[i] }); i = j } return o };
// a real silence rests the mouth, whatever else was said about it
function rest(L, F) { for (let i = 0; i < F.n;) { if (F.level[i] > 0) { i++; continue } let j = i; while (j < F.n && F.level[j] <= 0) j++; if (j - i >= 18 || i === 0 || j === F.n) for (let k = i; k < j; k++) if (L[k] !== 'A' || (j - i >= 40 && k >= i + 12 && k < j - 12)) L[k] = 'X'; i = j } return L }
// the fitted sounds with their names: a gliding vowel is one sound, and words whose sounds cannot be named are counted
function nameSounds(seg, A, lang, seconds) {
  const list = [], dumb = new Set(); let p = null;
  for (const s of seg) {
    if (s.p === '_') { p = null; continue } const w = A[s.w], l = voiceOf(w.word, lang); if (s.p === '?' || l === null) { dumb.add(s.w); p = null; continue }
    if (p && p.w === s.w && 'IU'.includes(s.p)) { p.o.sound = ipa(p.p + s.p, l); p.o.end = r3(Math.min(seconds, s.b / FPS)); p = null; continue }
    const o = { sound: ipa(s.p, l), start: r3(s.a / FPS), end: r3(Math.min(seconds, s.b / FPS)), word: w.word }; if (o.end > o.start) list.push(o); p = { o, p: s.p, w: s.w };
  }
  return { list, dumb: dumb.size };
}
// the whole job on decoded sound: { mouth, notes }
export function build(pcm, { words = null, text = '', rhubarb = null } = {}) {
  const F = features(pcm), seconds = r3(pcm.length / SR), notes = [], unknown = new Set(), loud = loudness(pcm, F);
  let W = (words || []).filter(w => w.start < seconds).map(w => ({ word: w.word, start: Math.max(0, w.start), end: Math.min(seconds, w.end) })), known = W.length > 0;
  if (words && words.length > W.length) notes.push(`${words.length - W.length} words start after the voice ends (${seconds} s) and were left out: is this transcript from another file?`);
  if (!known && text) W = tokens(text).map(word => ({ word, start: 0, end: 0 }));
  const lang = langOf(W.map(w => w.word)), eng = lang === 'en'; for (const w of W) w.phones = sounds(w.word, lang, unknown);
  let L = soundShapes(F), source = 'sound', seg = null, named = null;
  if (F.gate === Infinity) { notes.push('the voice is silent: the mouth rests throughout'); if (!known) W = [] }
  else if (W.length) {
    if (!known) guessTimes(F, W);
    const A = W.filter(w => w.phones.length);
    seg = A.length ? align(F, A, known ? {} : { sigma: 0.5, reach: Math.min(4, 0.8 + 0.06 * seconds) }) : null;
    const fitted = !!seg; if (!seg && A.length) { seg = []; for (let i = 0; i < A.length; i++) { const w = A[i], k = weight(w.phones); let t = w.start * FPS; for (const p of w.phones) { const b = t + PH[p][2] / k * (w.end - w.start) * FPS; seg.push({ p, w: i, a: Math.round(t), b: Math.round(b) }); t = b } } notes.push('the words do not fit the sound well: their letters were spread evenly, so check the word times') }
    if (seg) {
      source = 'words'; const S = new Array(F.n).fill('_'); seg.forEach((s, i) => { let x = s.p === '_' ? '_' : PH[s.p][0]; if (x === '>') { const v = seg.slice(i + 1).find(q => q.p === '_' || PH[q.p][0] !== '>'); x = v && v.p !== '_' && v.p !== '?' ? PH[v.p][0] : 'B' } for (let k = s.a; k < s.b && k < F.n; k++) S[k] = x });
      L = S.map((s, i) => s === '_' ? (F.level[i] > 0.25 ? L[i] : F.level[i] > 0 ? 'B' : 'X') : s === '?' ? L[i] : s);
      if (!known) A.forEach((w, i) => { const m = seg.filter(s => s.w === i && s.p !== '_'); if (m.length) { w.start = m[0].a / FPS; w.end = m.at(-1).b / FPS } });
      const N = nameSounds(seg, A, lang, seconds); if (fitted) named = N.list; else notes.push('it has no sound times, because the words do not fit the sound');
      if (fitted && N.dumb) notes.push(`no sound times for ${N.dumb === A.length ? 'these words' : `${N.dumb} of the ${A.length} words`}: sounds are named for English, Spanish, German, Italian, Cyrillic, Greek, Devanagari and its sister scripts, Arabic, kana and Hangul`);
      if (fitted && N.list.length && !eng) notes.push('the sound names are read from the spelling, and only English was measured against a real voice');
    }
  }
  let cues;
  if (rhubarb) { source = 'rhubarb'; cues = tidy(rhubarb, seconds) } else cues = tidy(runs(rest(L, F)), seconds);
  if (unknown.size && !rhubarb) notes.push(`no letter rules for ${[...unknown].join(', ')}: those words take their shapes from the sound alone`);
  return { mouth: { version: 1, seconds, source, cues, loud, words: W.map(w => ({ word: w.word, start: r3(w.start), end: r3(w.end) })), ...(named?.length ? { sounds: named } : {}) }, notes, seg, eng, lang };
}

// ---------- Rhubarb ----------
export const lostRhubarb = () => { const e = process.env.ODYSSEUS_RHUBARB; return e && !(fs.existsSync(e) && fs.statSync(e).isFile()) ? e : null }; // the variable names a file that is not there
export function findRhubarb() { const e = process.env.ODYSSEUS_RHUBARB; if (e) return lostRhubarb() ? null : e; try { const r = spawnSync('rhubarb', ['--version'], { stdio: 'ignore' }); return !r.error && r.status === 0 ? 'rhubarb' : null } catch { return null } }
export const fromRhubarb = J => { if (!Array.isArray(J?.mouthCues) || !J.mouthCues.length) fail('Rhubarb gave no mouth cues'); return J.mouthCues.map(c => ({ start: +c.start, end: +c.end, shape: String(c.value) })) };
function runRhubarb(exe, pcm, text, eng) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mouth-')), wav = path.join(dir, 'voice.wav'), out = path.join(dir, 'out.json');
  try {
    fs.writeFileSync(wav, wav16(pcm)); const a = ['-f', 'json', '-o', out, '--extendedShapes', 'GHX', '-r', eng ? 'pocketSphinx' : 'phonetic', '-q'];
    if (text && eng) { fs.writeFileSync(path.join(dir, 'say.txt'), text); a.push('-d', path.join(dir, 'say.txt')) } a.push(wav);
    const js = /\.m?js$/.test(exe), r = spawnSync(js ? process.execPath : exe, js ? [exe, ...a] : a, { encoding: 'utf8', timeout: 1800000 });
    if (r.error || r.status || !fs.existsSync(out)) fail(`Rhubarb stopped: ${String(r.stderr || r.error?.message || 'no reason given').trim().split(/\r?\n/).pop().replace(/\.$/, '')} (--engine sound does without it)`);
    return fromRhubarb(JSON.parse(fs.readFileSync(out, 'utf8')));
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
}
export function wav16(pcm, sr = SR) { const b = Buffer.alloc(44 + pcm.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + pcm.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(pcm.length * 2, 40); for (let i = 0; i < pcm.length; i++) b.writeInt16LE(Math.round(clamp(pcm[i], -1, 1) * 32767), 44 + i * 2); return b }

// ---------- check ----------
const corr = (a, b) => { const n = Math.min(a.length, b.length); let ma = 0, mb = 0; for (let i = 0; i < n; i++) { ma += a[i] / n; mb += b[i] / n } let x = 0, p = 0, q = 0; for (let i = 0; i < n; i++) { const u = a[i] - ma, v = b[i] - mb; x += u * v; p += u * u; q += v * v } return p > 1e-9 && q > 1e-9 ? x / Math.sqrt(p * q) : NaN };
export function checkMouth(M, voice = null) { // voice: { seconds, loud } measured again; gives a list of plain faults
  const P = [], s = t => (+t).toFixed(2) + ' s';
  if (!M || typeof M !== 'object' || M.version !== 1) return ['this is not a mouth.json: it has no "version": 1'];
  if (!(M.seconds > 0)) return ['"seconds" must be a number above 0'];
  if (!Array.isArray(M.cues) || !M.cues.length) return ['it has no cues'];
  if (!M.loud || !(M.loud.fps > 0) || !Array.isArray(M.loud.values)) P.push('it has no loudness ("loud": { "fps", "values" })');
  else if (M.loud.values.some(v => !(v >= 0 && v <= 1))) P.push('a loudness value is not from 0 to 1');
  else if (Math.abs(M.loud.values.length / M.loud.fps - M.seconds) > 0.1) P.push(`the loudness covers ${s(M.loud.values.length / M.loud.fps)} of ${s(M.seconds)}`);
  let at = 0;
  for (const c of M.cues) {
    if (!SHAPES.includes(c?.shape)) { P.push(`unknown shape "${c?.shape}" at ${s(c?.start)}`); if (!c) continue }
    if (!Number.isFinite(c.start) || !Number.isFinite(c.end)) { P.push(`a ${c.shape} cue has a time that is not a number`); continue }
    if (c.start > at + 0.0015) P.push(`gap from ${s(at)} to ${s(c.start)}`); else if (c.start < at - 0.0015) P.push(`overlap at ${s(c.start)}: the cue before it ends at ${s(at)}`);
    if (c.end <= c.start) P.push(`the ${c.shape} at ${s(c.start)} ends before it starts`); else if (c.end - c.start < FLAP - 0.002 && M.seconds > FLAP) P.push(`flap: the ${c.shape} at ${s(c.start)} lasts ${Math.round((c.end - c.start) * 1000)} ms, under 1/24 s`);
    at = Math.max(at, c.end);
  }
  if (Math.abs(at - M.seconds) > 0.0015) P.push(`the cues end at ${s(at)}, the voice at ${s(M.seconds)}`);
  for (const w of M.words || []) if (!(w.end >= w.start)) { P.push(`the word "${w.word}" ends before it starts`) }
  if (M.sounds !== undefined) { // written only when words were given; older files have none
    if (!Array.isArray(M.sounds)) P.push('"sounds" is not a list');
    else { let e = 0; const W = new Set((M.words || []).map(w => w.word)); for (const x of M.sounds) {
      const n = `the sound "${x?.sound}" at ${s(x?.start)}`; if (!x || typeof x.sound !== 'string' || !x.sound) { P.push(`a sound at ${s(x?.start)} has no name`); continue } if (!Number.isFinite(x.start) || !Number.isFinite(x.end)) { P.push(`the sound "${x.sound}" has a time that is not a number`); continue }
      if (x.end <= x.start) P.push(`${n} ends before it starts`); if (x.start < e - 0.0015) P.push(`${n} starts before the one before it ends`); if (x.start < 0 || x.end > M.seconds + 0.0015) P.push(`${n} is outside the voice`); if (x.word !== undefined && !W.has(x.word)) P.push(`${n} belongs to "${x.word}", which is not one of the words`); e = Math.max(e, x.end);
    } }
  }
  if (voice && Math.abs(voice.seconds - M.seconds) > 0.1) P.push(`the voice is ${s(voice.seconds)} long, the mouth ${s(M.seconds)}: it was made from another file`);
  if (P.length) return P; // the rest needs a sound file to stand on
  const V = voice ? voice.loud.values : M.loud.values, fps = voice ? voice.loud.fps : M.loud.fps;
  if (voice) { const c = corr(voice.loud.values, M.loud.values); if (c < 0.8) P.push(`the loudness does not match this voice (${c.toFixed(2)} of 1): it was made from another file`) }
  const open = V.map((_, i) => OPEN[shapeAt(M, (i + 0.5) / fps)]);
  for (let i = 0; i < V.length;) { const q = V[i] <= 0; let j = i; while (j < V.length && (V[j] <= 0) === q) j++; if (q && j - i >= 0.25 * fps) { const e = Math.ceil(0.08 * fps); let n = 0, f = -1; for (let k = i + (i ? e : 0); k < j - (j < V.length ? e : 0); k++) if (open[k] > 0) { n++; if (f < 0) f = k } if (n > 0.05 * fps) P.push(`the mouth is open (${shapeAt(M, (f + 0.5) / fps)}) at ${s(f / fps)} in a silence from ${s(i / fps)} to ${s(j / fps)}`) } i = j }
  for (let i = 0; i < V.length;) { if (!(V[i] > 0.4 && open[i] === 0)) { i++; continue } let j = i; while (j < V.length && V[j] > 0.4 && open[j] === 0) j++; if (j - i > 0.3 * fps) P.push(`the mouth stays shut from ${s(i / fps)} to ${s(j / fps)} while the voice is loud`); i = j }
  const c = corr(V, open); if (c < 0.2) P.push(`the mouth does not follow the loudness (match ${c.toFixed(2)} of 1, 0.2 or more is wanted)`);
  return P;
}

// ---------- blinks and Blender ----------
const rng = seed => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } };
// natural blinks: about one every 3.6 s, uneven, drawn to pauses, one in eight a double; each { t, close, hold, open }
export function blinks(mouth, seed = 1) {
  const r = rng(seed), g = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r()), pauses = mouth.cues.filter(c => c.shape === 'X' && c.end - c.start > 0.15).map(c => c.start), B = [];
  let t = 0.6 + r() * 1.8;
  while (t < mouth.seconds - 0.35) {
    const p = pauses.find(x => Math.abs(x - t) < 0.5 && x > (B.at(-1)?.t ?? -1) + 1); if (p !== undefined) t = p;
    const one = () => ({ t: r3(t), close: r3(0.06 + r() * 0.02), hold: r3(0.02 + r() * 0.03), open: r3(0.1 + r() * 0.05) }); B.push(one());
    if (r() < 0.125 && t + 0.6 < mouth.seconds) { t += 0.28 + r() * 0.06; B.push(one()) }
    t += clamp(3.6 + g() * 1.3, 1.3, 8);
  }
  return B;
}
// where each shape is fully on: the change between two shapes takes up to 0.09 s across their border
export function holds(mouth) {
  const P = [], H = 0.045, half = (a, b) => Math.min(H, (a.end - a.start) / 2, (b.end - b.start) / 2);
  mouth.cues.forEach((c, i, L) => {
    const a = i ? c.start + half(L[i - 1], c) : c.start, b = i + 1 < L.length ? c.end - half(c, L[i + 1]) : c.end; let m = 0; for (let t = c.start; t < c.end; t += 1 / 60) m = Math.max(m, loudAt(mouth, t));
    const amt = 'AGX'.includes(c.shape) ? 1 : r3(0.6 + 0.4 * m); P.push([r3(a), c.shape, amt]); if (b - a > 0.004) P.push([r3(b), c.shape, amt]);
  });
  return P;
}
export function readMap(J) {
  if (!J || typeof J !== 'object' || Array.isArray(J)) fail('the map must look like {"A": "Shut", "D": {"Open": 1}, "blink": ["Blink"]}');
  const o = {}; for (const [k, v] of Object.entries(J)) {
    if (k === 'blink') { o.blink = [].concat(v).map(String); continue }
    if (!SHAPES.includes(k)) fail(`the map has an unknown shape "${k}" (A to H, X and blink)`);
    o[k] = v === null || v === '' ? {} : typeof v === 'string' ? { [v]: 1 } : v; for (const [n, x] of Object.entries(o[k])) if (typeof x !== 'number' || !(x >= 0 && x <= 1)) fail(`the map's ${k} gives "${n}" a weight that is not from 0 to 1`);
  }
  if (!SHAPES.some(s => o[s] && Object.keys(o[s]).length)) fail('the map names no shape keys for the mouth');
  return o;
}
const two = (n, v) => ({ [n + 'Left']: v, [n + 'Right']: v });
const VOW = (a, i, u, e, o, shut) => ({ A: shut ? { [shut]: 1 } : {}, B: { [i]: 0.45 }, C: { [e]: 0.8 }, D: { [a]: 1 }, E: { [o]: 0.9 }, F: { [u]: 1 }, G: { [i]: 0.25 }, H: { [a]: 0.35 }, X: {} });
const VIS = p => ({ A: { [p + 'PP']: 1 }, B: { [p + (p === 'viseme_' ? 'I' : 'ih')]: 0.6 }, C: { [p + (p === 'viseme_' ? 'E' : 'e')]: 0.9 }, D: { [p + 'aa']: 1 }, E: { [p + (p === 'viseme_' ? 'O' : 'oh')]: 1 }, F: { [p + (p === 'viseme_' ? 'U' : 'ou')]: 1 }, G: { [p + 'FF']: 1 }, H: { [p + 'nn']: 0.9 }, X: {} });
// [name, names that prove it, shapes, blinks]: the first set whose proof is all there is used
export const SETS = [
  ['plain A to X', ['A', 'B', 'C', 'D', 'E', 'F'], Object.fromEntries(SHAPES.map(s => [s, { [s]: 1 }])), ['Blink', 'blink', 'eyesClosed']],
  ['ARKit', ['jawOpen', 'mouthPucker'], { A: { ...two('mouthPress', 0.4) }, B: { jawOpen: 0.07, ...two('mouthStretch', 0.2), ...two('mouthLowerDown', 0.25) }, C: { jawOpen: 0.28, ...two('mouthLowerDown', 0.3), ...two('mouthStretch', 0.15) }, D: { jawOpen: 0.6, ...two('mouthLowerDown', 0.3) }, E: { jawOpen: 0.35, mouthFunnel: 0.55 }, F: { jawOpen: 0.12, mouthPucker: 0.8 }, G: { jawOpen: 0.05, mouthRollLower: 0.5, ...two('mouthUpperUp', 0.25) }, H: { jawOpen: 0.25, ...two('mouthLowerDown', 0.2) }, X: {} }, ['eyeBlinkLeft', 'eyeBlinkRight']],
  ['Oculus visemes', ['viseme_PP', 'viseme_aa'], VIS('viseme_'), ['eyesClosed', 'eyeBlinkLeft', 'eyeBlinkRight']],
  ['VRChat visemes', ['vrc.v_PP', 'vrc.v_aa'], VIS('vrc.v_'), ['vrc.blink', 'Blink']],
  ['VRoid', ['Fcl_MTH_A', 'Fcl_MTH_O'], VOW('Fcl_MTH_A', 'Fcl_MTH_I', 'Fcl_MTH_U', 'Fcl_MTH_E', 'Fcl_MTH_O'), ['Fcl_EYE_Close']],
  ['VRM 1', ['aa', 'ih', 'ou', 'oh'], VOW('aa', 'ih', 'ou', 'ee', 'oh'), ['blink']],
  ['MMD', ['あ', 'い', 'う', 'お'], VOW('あ', 'い', 'う', 'え', 'お', 'ん'), ['まばたき']],
  ['VRM 0', ['A', 'I', 'U', 'O'], VOW('A', 'I', 'U', 'E', 'O'), ['Blink', 'blink']],
];
const pyText = o => JSON.stringify(JSON.stringify(o)).replace(/[\u007f-￿]/g, c => '\\\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')).replace(/\\\\\\\\u/g, '\\\\u');
export function blenderScript(mouth, { object, map = null, blink = true, seed = 1 }) {
  const data = { object, seconds: mouth.seconds, holds: holds(mouth), blinks: blink ? blinks(mouth, seed) : [], map, sets: map ? [] : SETS };
  return `# Mouth shapes for Blender, written by Odysseus (scripts/mouth.mjs). Run it in the Text editor, or:
#   blender scene.blend --python this_file.py
# Frame START is the first moment of the voice. Running it again replaces the keys it made.
import bpy, json, re

START = 1
DATA = json.loads(${pyText(data)})


def squash(s):
    s = re.sub(r"[^0-9a-z]", "", s.lower()) if s.isascii() else s
    return re.sub(r"left$", "l", re.sub(r"right$", "r", s))


def face(ob):
    for o in [ob] + list(ob.children_recursive):
        if o.type == "MESH" and o.data.shape_keys and len(o.data.shape_keys.key_blocks) > 1:
            return o
    raise RuntimeError("the object %s has no shape keys, and none of its children do" % ob.name)


def finder(names):
    def find(want):
        if want in names:
            return want
        if len(want) < 2:
            return None
        hits = [n for n in names if squash(n) == squash(want)]
        if not hits and len(want) > 6:
            hits = [n for n in names if squash(n).endswith(squash(want))]
        return hits[0] if hits else None
    return find


def curves(ad):
    act = ad.action
    if hasattr(act, "fcurves"):
        return act.fcurves
    for layer in act.layers:  # Blender 5: curves live in the action's slot
        for strip in layer.strips:
            bag = strip.channelbag(ad.action_slot)
            if bag:
                return bag.fcurves
    return []


def main():
    root = bpy.data.objects.get(DATA["object"])
    if root is None:
        raise RuntimeError("no object named %s in this file; it has: %s" % (DATA["object"], ", ".join(o.name for o in bpy.data.objects)[:300]))
    ob = face(root)
    keys = ob.data.shape_keys
    names = [k.name for k in keys.key_blocks[1:]]
    find = finder(names)
    if DATA["map"]:
        label, shapes, lids = "your map", {k: v for k, v in DATA["map"].items() if k != "blink"}, DATA["map"].get("blink", [])
        lost = [n for v in shapes.values() for n in v if not find(n)] + [n for n in lids if not find(n)]
        if lost:
            raise RuntimeError("the map names shape keys %s does not have: %s; it has: %s" % (ob.name, ", ".join(sorted(set(lost))), ", ".join(names)[:400]))
    else:
        for label, proof, shapes, lids in DATA["sets"]:
            if all(find(p) for p in proof):
                break
        else:
            raise RuntimeError("no mouth shape keys recognised on %s; name them with --map. It has: %s" % (ob.name, ", ".join(names)[:400]))
        if label == "plain A to X":  # the three extra shapes may be missing
            for s, other in (("G", "B"), ("H", "C"), ("X", "A")):
                if not find(s):
                    shapes[s] = shapes[other]
    scene = bpy.context.scene
    fps = scene.render.fps / scene.render.fps_base
    tracks = {}
    used = sorted({find(n) for v in shapes.values() for n in v if find(n)})
    for name in used:
        points = []
        for t, shape, amount in DATA["holds"]:
            value = sum(w for n, w in shapes.get(shape, {}).items() if find(n) == name) * amount
            if len(points) > 1 and abs(points[-1][1] - value) < 1e-4 and abs(points[-2][1] - value) < 1e-4:
                points[-1] = (t, value)
            else:
                points.append((t, value))
        tracks[name] = points
    eyes = [e for e in dict.fromkeys(find(n) for n in lids) if e]
    if DATA["blinks"] and eyes:
        points = [(0.0, 0.0)]
        for b in DATA["blinks"]:
            t = b["t"]
            points += [(t, 0.0), (t + b["close"], 1.0), (t + b["close"] + b["hold"], 1.0), (t + b["close"] + b["hold"] + b["open"], 0.0)]
        for e in eyes:
            tracks[e] = points
    paths = {'key_blocks["%s"].value' % bpy.utils.escape_identifier(n): n for n in tracks}
    if keys.animation_data and keys.animation_data.action:
        fc = curves(keys.animation_data)
        for c in [c for c in fc if c.data_path in paths]:
            fc.remove(c)
    for name in tracks:  # one key each makes the curves; the rest are added at once
        keys.key_blocks[name].value = tracks[name][0][1]
        keys.key_blocks[name].keyframe_insert("value", frame=START)
    for c in curves(keys.animation_data):
        if c.data_path not in paths:
            continue
        points = tracks[paths[c.data_path]]
        while len(c.keyframe_points):
            c.keyframe_points.remove(c.keyframe_points[0], fast=True)
        c.keyframe_points.add(len(points))
        for k, (t, v) in zip(c.keyframe_points, points):
            k.co = (START + t * fps, v)
            k.interpolation = "BEZIER"
            k.handle_left_type = k.handle_right_type = "AUTO_CLAMPED"
        c.update()
    end = START + int(DATA["seconds"] * fps + 0.999)
    if scene.frame_end < end:
        scene.frame_end = end
    scene.frame_set(scene.frame_current)
    print("mouth: keyed %d shape keys on %s (%s), %d blinks%s, frames %d to %d at %g fps" % (len(tracks), ob.name, label, len(DATA["blinks"]) if eyes else 0, "" if eyes or not DATA["blinks"] else " (no blink shape key found)", START, end, fps))


main()
`;
}

// ---------- sound times out ----------
export function soundsFile(M, ext) {
  const L = M.sounds; if (ext === '.json') return JSON.stringify({ version: 1, seconds: M.seconds, sounds: L }, null, 1) + '\n';
  if (ext === '.srt') { const t = x => { const ms = Math.round(x * 1000), p = (n, k = 2) => String(n).padStart(k, '0'); return `${p(ms / 3600000 | 0)}:${p((ms / 60000 | 0) % 60)}:${p((ms / 1000 | 0) % 60)},${p(ms % 1000, 3)}` }; return L.map((x, i) => `${i + 1}\n${t(x.start)} --> ${t(x.end)}\n${x.sound}\n`).join('\n') }
  const q = x => '"' + String(x).replace(/"/g, '""') + '"', o = ['File type = "ooTextFile"', 'Object class = "TextGrid"', '', 'xmin = 0', `xmax = ${M.seconds}`, 'tiers? <exists>', 'size = 2', 'item []:'];
  [['words', M.words || [], 'word'], ['sounds', L, 'sound']].forEach(([name, list, key], n) => { // a tier has no holes: the silences are empty intervals
    const I = []; let at = 0; for (const x of list) { const a = Math.max(at, x.start), b = Math.min(M.seconds, x.end); if (b <= a) continue; if (a > at) I.push([at, a, '']); I.push([a, b, x[key]]); at = b } if (at < M.seconds) I.push([at, M.seconds, '']);
    o.push(`    item [${n + 1}]:`, '        class = "IntervalTier"', `        name = "${name}"`, '        xmin = 0', `        xmax = ${M.seconds}`, `        intervals: size = ${I.length}`); I.forEach(([a, b, t], i) => o.push(`        intervals [${i + 1}]:`, `            xmin = ${a}`, `            xmax = ${b}`, `            text = ${q(t)}`));
  });
  return o.join('\n') + '\n';
}

// ---------- the sheet ----------
const COLOR = { A: '#d1495b', B: '#8fb8de', C: '#f2b134', D: '#e8743b', E: '#7d5ba6', F: '#4b7f52', G: '#c06c9b', H: '#4aa3a2', X: '#d9d9d4' };
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export function sheetSvg(M) {
  const ROW = 4, PX = 300, LEFT = 50, RH = 150, rows = Math.max(1, Math.ceil(M.seconds / ROW - 1e-9)), W = LEFT + ROW * PX + 30, H = 70 + rows * RH, o = [], f = v => +v.toFixed(1);
  o.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="Arial, Helvetica, sans-serif"><rect width="${W}" height="${H}" fill="#fbfbf8"/>`);
  SHAPES.forEach((s, i) => o.push(`<rect x="${LEFT + i * 134}" y="16" width="16" height="16" fill="${COLOR[s]}"/><text x="${LEFT + i * 134 + 22}" y="29" font-size="13" fill="#333">${s} ${['M B P', 'teeth, EE', 'EH', 'AA', 'AW, ER', 'OO, W', 'F V', 'L', 'rest'][i]}</text>`));
  for (let r = 0; r < rows; r++) {
    const y = 56 + r * RH, t0 = r * ROW, t1 = Math.min(M.seconds, t0 + ROW), X = t => f(LEFT + (t - t0) * PX);
    o.push(`<text x="8" y="${y + 66}" font-size="12" fill="#777">${t0} s</text>`);
    let d = `M${X(t0)} ${y + 50}`; for (let i = Math.ceil(t0 * M.loud.fps); i / M.loud.fps < t1 && i < M.loud.values.length; i++) d += `L${X(i / M.loud.fps)} ${f(y + 50 - 44 * M.loud.values[i])}`; o.push(`<path d="${d}L${X(t1)} ${y + 50}Z" fill="#b9c2cc"/>`);
    for (const c of M.cues) { if (c.end <= t0 || c.start >= t1) continue; const a = X(Math.max(c.start, t0)), b = X(Math.min(c.end, t1)), h = f(8 + 32 * OPEN[c.shape]); o.push(`<rect x="${a}" y="${y + 54}" width="${f(b - a)}" height="${h}" fill="${COLOR[c.shape]}" stroke="#fbfbf8" stroke-width="0.6"/>`); if (b - a > 8) o.push(`<text x="${f((a + b) / 2)}" y="${y + 107}" font-size="11" text-anchor="middle" fill="#333">${c.shape}</text>`) }
    let free = [0, 0]; for (const w of M.words || []) { if (w.start < t0 || w.start >= t1) continue; const x = X(w.start), lane = x >= free[0] ? 0 : 1; free[lane] = x + 8 * [...w.word].length + 4; o.push(`<path d="M${X(w.start)} ${y + 52}V${y + 112}" stroke="#333" stroke-width="0.7" stroke-dasharray="2 2"/><text x="${X(w.start) + 2}" y="${y + 123 + lane * 13}" font-size="12" fill="#111">${esc(w.word)}</text>`) }
  }
  return o.join('\n') + '\n</svg>\n';
}

// ---------- test voices ----------
// a small voice: pulses or noise through two or three resonances. parts: [seconds, kind, f1, f2], kinds v (vowel) m (hum) s f _ (silence)
export function testVoice(parts, f0 = 120) {
  const n = Math.round(parts.reduce((s, p) => s + p[0], 0) * SR), out = new Float32Array(n), r = rng(7); let i = 0, ph = 0;
  for (const [sec, kind, f1 = 500, f2 = 1500] of parts) {
    const N = Math.round(sec * SR), res = (kind === 'v' ? [[f1, 80], [f2, 100], [2700, 160]] : kind === 'm' ? [[250, 60]] : kind === 's' ? [[6000, 1500]] : [[4500, 6000]]).map(([f, b]) => { const q = Math.exp(-Math.PI * b / SR); return { a: 2 * q * Math.cos(2 * Math.PI * f / SR), b: -q * q, g: 1 - q, y: 0, z: 0 } }), buf = new Float64Array(N); let e = 0;
    for (let k = 0; k < N; k++) { let x = 0; if (kind === 'v' || kind === 'm') { ph += f0 / SR; if (ph >= 1) { ph -= 1; x = 1 } } else if (kind !== '_') x = r() - 0.5; let y = 0; if (kind === 'v') for (const q of res) { const v = q.g * x + q.a * q.y + q.b * q.z; q.z = q.y; q.y = v; y += v * (q === res[2] ? 0.3 : 1) } else if (kind !== '_') for (const q of res) { const v = q.g * x + q.a * q.y + q.b * q.z; q.z = q.y; q.y = v; y += v } buf[k] = y; e += y * y }
    const g = { v: 0.2, m: 0.05, s: 0.06, f: 0.012, _: 0 }[kind] / (Math.sqrt(e / N) || 1); for (let k = 0; k < N; k++) out[i + k] = buf[k] * g * Math.min(1, k / 80, (N - k) / 80); i += N;
  }
  return out;
}
export function selfTest(log = console.log) {
  let bad = 0, n = 0; const T = (name, f) => { let ok = false, why = ''; try { ok = f() === true } catch (e) { why = ' (' + e.message + ')' } n++; if (!ok) { bad++; log('FAIL ' + name + why) } };
  const refuses = (f, re) => { try { f(); return false } catch (e) { return e instanceof Refuse && re.test(e.message) } };
  const AA = [0.25, 'v', 750, 1250], EE = [0.25, 'v', 310, 2250], OO = [0.25, 'v', 320, 900], gap = [0.4, '_'], M = [0.09, 'm'];
  const sh = (parts, t) => shapeAt(build(testVoice(parts)).mouth, t), V = testVoice([gap, AA, M, AA, gap, EE, OO, gap]), S = build(V).mouth;
  T('AA is wide open', () => sh([gap, AA, gap, EE, gap], 0.52) === 'D');
  T('EE is spread', () => sh([gap, AA, gap, EE, gap], 1.17) === 'B');
  T('OO is puckered', () => ['F', 'E'].includes(sh([gap, AA, gap, OO, gap], 1.17)));
  T('a hum between vowels shuts the lips', () => shapeAt(S, 0.695) === 'A');
  T('S keeps the teeth together', () => sh([gap, AA, [0.2, 's'], AA, gap], 0.75) === 'B');
  T('silence rests', () => shapeAt(S, 0.2) === 'X' && shapeAt(S, 1.2) === 'X' && shapeAt(S, S.seconds - 0.1) === 'X');
  T('the cues cover the voice and pass check', () => checkMouth(S).length === 0 && checkMouth(S, { seconds: V.length / SR, loud: loudness(V) }).length === 0);
  T('loudness is 60 a second, 0 in silence and near 1 on the vowels', () => S.loud.fps === 60 && Math.abs(S.loud.values.length - S.seconds * 60) <= 1 && loudAt(S, 0.2) === 0 && loudAt(S, 0.52) > 0.8);
  T('a silent file rests throughout', () => { const b = build(new Float32Array(SR)); return b.mouth.cues.length === 1 && b.mouth.cues[0].shape === 'X' && /silent/.test(b.notes[0]) && checkMouth(b.mouth).length === 0 });
  T('the same voice gives the same file', () => JSON.stringify(build(V).mouth) === JSON.stringify(S));
  // words: "mama" hum-vowel-hum-vowel, with times 40 ms out; "five"
  const mama = testVoice([gap, M, AA, M, AA, gap]), mm = build(mama, { words: [{ word: 'Mama', start: 0.44, end: 1.02 }] }).mouth, As = mm.cues.filter(c => c.shape === 'A');
  T('M B P land on the closures, not on the given time', () => mm.source === 'words' && As.length === 2 && Math.abs(As[0].start - 0.4) < 0.035 && Math.abs(As[1].start - 0.74) < 0.035);
  T('F lands on the hiss', () => { const m = build(testVoice([gap, [0.12, 'f'], AA, [0.12, 'f'], gap]), { words: [{ word: 'fahf', start: 0.4, end: 0.9 }] }).mouth, g = m.cues.filter(c => c.shape === 'G'); return g.length === 2 && Math.abs(g[0].end - 0.52) < 0.04 && Math.abs(g[1].start - 0.77) < 0.04 });
  T('text without times finds its words', () => { const b = build(testVoice([gap, M, AA, gap, M, OO, gap]), { text: 'HEAR: ma [pause] moo\nSEE: a cow' }).mouth; return b.words.length === 2 && Math.abs(b.words[0].start - 0.4) < 0.06 && Math.abs(b.words[1].start - 1.14) < 0.08 });
  T('impossible word times still make a whole file', () => checkMouth(build(mama, { words: [{ word: 'incomprehensibilities', start: 0.5, end: 0.52 }, { word: 'mama', start: 0.52, end: 0.53 }] }).mouth).filter(x => /gap|overlap|flap|end/.test(x)).length === 0);
  // letters
  for (const [w, want] of Object.entries({ move: 'muv', phone: 'foUn', comb: 'kam', knight: 'naIt', blue: 'blu', boat: 'boUt', laugh: 'l&f', stopped: 'stapt', wanted: 'wantxd', shop: 'Sap', thing: 'TyN', think: 'TyNk', question: 'kwescxn', write: 'raIt', table: 'teIbxl', baby: 'beIbi', moon: 'mun', red: 'red', strange: 'streInJ', hand: 'h&nd', vision: 'vyZxn', dogs: 'dagz', cats: 'k&ts', music: 'mjuzyk' })) T(`English: ${w}, not ${english(w)}`, () => english(w) === want);
  for (const [w, want, e] of [['2026', 'twentitwentisyks', 'en'], ['FBI', 'efbiaI', 'en'], ['мама', 'mama'], ['вода', 'voda'], ['μπάλα', 'bala'], ['θάλασσα', 'Talasa'], ['मम्मी', 'mAmi'], ['फूल', 'pul'], ['باب', 'bab'], ['موز', 'muz'], ['ママ', 'mama'], ['きょう', 'kjou'], ['しゃしん', 'SaSin'], ['엄마', 'Ama'], ['한국', 'hanguk'], ['புலி', 'puli'], ['mañana', 'maVana', 'es'], ['queso', 'keso', 'es'], ['jugo', 'Xugo', 'es'], ['Straße', 'Strasx', 'de'], ['über', 'WbA', 'de'], ['zwei', 'tsvaI', 'de'], ['chiesa', 'kjesa', 'it'], ['ciao', 'cao', 'it'], ['gnocchi', 'Voki', 'it']]) T(`letters: ${w}, not ${sounds(w, e || '')}`, () => sounds(w, e || '') === want);
  T('a script with no rules is read from the sound, and it says so', () => { const b = build(mama, { words: [{ word: 'สวัสดี', start: 0.4, end: 1.08 }] }); return /no letter rules for Thai/.test(b.notes.join()) && b.mouth.cues.some(c => c.shape === 'D') });
  T('English is told from other Latin languages', () => isEnglish('the cat sat on the mat'.split(' ')) && !isEnglish('der Hund und die Katze sind im Haus'.split(' ')) && !isEnglish('el perro come una manzana roja'.split(' ')));
  T('Spanish, German, Italian and French are told apart', () => ['es:el perro come una manzana y los gatos no', 'de:der Hund und die Katze sind im Haus', 'it:il cane non \u00e8 nella casa con gli altri', 'fr:le chat est dans la maison avec les enfants', 'en:the dog is in the house', ':\u043c\u0430\u043c\u0430'].every(x => langOf(x.split(':')[1].split(' ')) === x.split(':')[0]));
  T('sounds: named in IPA, in order, on the sound they belong to', () => { const q = mm.sounds; return q.map(x => x.sound).join(' ') === 'm \u0251 m \u0251' && q.every((x, i) => x.word === 'Mama' && (!i || x.start >= q[i - 1].end)) && Math.abs(q[2].start - 0.74) < 0.035 && soundAt(mm, 0.6).sound === '\u0251' && checkMouth(mm).length === 0 });
  T('sounds: a glide is one sound, and languages name the same letter their own way', () => { const b = build(testVoice([gap, M, AA, EE, gap]), { words: [{ word: 'my', start: 0.4, end: 0.98 }] }).mouth; return b.sounds.map(x => x.sound).join() === 'm,a\u026a' && ipa('r', 'en') === '\u0279' && ipa('r', 'es') === 'r' && ipa('u', 'ja') === '\u026f' });
  T('sounds: none for a Latin language with no rules of its own, and it says so', () => { const b = build(mama, { words: [{ word: 'le', start: 0.3, end: 0.39 }, { word: 'mama', start: 0.4, end: 1.08 }, { word: 'les', start: 1.1, end: 1.2 }] }); return b.lang === 'fr' && !b.mouth.sounds && b.notes.some(x => /^no sound times for these words/.test(x)) && checkMouth(b.mouth).every(x => !/sound "/.test(x)) });
  T('sounds: none from the sound alone, and old files without them stay valid', () => S.sounds === undefined && checkMouth(S).length === 0);
  T('check: sounds out of order, outside the voice, nameless, or of no word', () => { const w = q => checkMouth({ ...mm, sounds: q }), x = mm.sounds; return /starts before the one before it ends/.test(w([x[1], x[0]])[0]) && /outside the voice/.test(w([{ ...x[0], end: 99 }])[0]) && /no name/.test(w([{ start: 0, end: 1 }])[0]) && /not one of the words/.test(w([{ ...x[0], word: 'cow' }])[0]) && /not a list/.test(w('m')[0]) });
  T('sounds file: subtitles and a TextGrid with no holes', () => { const r = soundsFile(mm, '.srt'), g = soundsFile(mm, '.textgrid'), at = [...g.split('name = "sounds"')[1].matchAll(/ {12}xmin = (\S+)\n {12}xmax = (\S+)/g)]; return /^1\n00:00:00,\d{3} --> 00:00:00,\d{3}\nm\n/.test(r) && +at[0][1] === 0 && at.every((m, i) => !i || m[1] === at[i - 1][2]) && +at.at(-1)[2] === mm.seconds && (g.match(/IntervalTier/g) || []).length === 2 });
  T('word lists: plain, whisperX and whisper.cpp', () => loadWords([{ word: 'hi', start: 1, end: 2 }])[0].end === 2 && loadWords({ segments: [{ words: [{ word: 'a', start: 0, end: 1 }, { word: 'b' }] }] }).length === 1 && loadWords({ transcription: [{ text: ' Hel', offsets: { from: 0, to: 200 } }, { text: 'lo', offsets: { from: 200, to: 400 } }, { text: '.', offsets: { from: 400, to: 400 } }, { text: '[MUSIC]', offsets: { from: 400, to: 900 } }] })[0].word === 'Hello.');
  // cues
  const flap = tidy([{ start: 0, end: 0.2, shape: 'C' }, { start: 0.2, end: 0.21, shape: 'A' }, { start: 0.21, end: 0.4, shape: 'D' }, { start: 0.4, end: 0.41, shape: 'B' }, { start: 0.43, end: 0.6, shape: 'E' }], 0.7);
  T('tidy: short closures grow, other flaps go, gaps fill', () => flap.some(c => c.shape === 'A' && c.end - c.start >= FLAP) && !flap.some(c => c.shape === 'B') && flap.every((c, i) => c.end - c.start >= FLAP && (!i || c.start === flap[i - 1].end)) && flap[0].start === 0 && flap.at(-1).end === 0.7);
  const mk = cues => ({ ...S, cues }), cut = (i, o) => S.cues.map((c, k) => k === i ? { ...c, ...o } : c);
  T('check: a gap', () => /^gap from/.test(checkMouth(mk(cut(1, { start: S.cues[1].start + 0.05 })))[0]));
  T('check: an overlap', () => checkMouth(mk(cut(1, { start: S.cues[1].start - 0.05 }))).some(x => /^overlap/.test(x)));
  T('check: a flap', () => checkMouth(mk([{ start: 0, end: 0.02, shape: 'B' }, { start: 0.02, end: S.seconds, shape: 'X' }])).some(x => /^flap: the B at 0\.00 s lasts 20 ms/.test(x)));
  T('check: open in a silence, shut while loud', () => { const p = checkMouth(mk([{ start: 0, end: 0.4, shape: 'D' }, { start: 0.4, end: S.seconds, shape: 'X' }])); return p.some(x => /open \(D\).*in a silence/.test(x)) && p.some(x => /stays shut/.test(x)) && p.some(x => /does not follow/.test(x)) });
  T('check: an unknown shape, a wrong version, another voice', () => /unknown shape "Q"/.test(checkMouth(mk(cut(0, { shape: 'Q' })))[0]) && /version/.test(checkMouth({})[0]) && checkMouth(S, { seconds: 9, loud: S.loud }).some(x => /another file/.test(x)));
  T('Rhubarb cues become clean cues', () => { const m = build(V, { rhubarb: fromRhubarb({ mouthCues: [{ start: 0, end: 0.4, value: 'X' }, { start: 0.4, end: 0.41, value: 'B' }, { start: 0.41, end: 1.8, value: 'D' }] }) }).mouth; return m.source === 'rhubarb' && m.cues.every(c => c.end - c.start >= FLAP) && m.cues.at(-1).end === m.seconds });
  T('Rhubarb with no cues is refused', () => refuses(() => fromRhubarb({}), /no mouth cues/));
  // blinks, Blender, sheet
  const long = { ...S, seconds: 120, cues: [{ start: 0, end: 120, shape: 'X' }] }, B = blinks(long, 3);
  T('blinks: seeded, natural rate, never overlapping', () => JSON.stringify(B) === JSON.stringify(blinks(long, 3)) && JSON.stringify(B) !== JSON.stringify(blinks(long, 4)) && B.length > 20 && B.length < 55 && B.every((b, i) => !i || b.t > B[i - 1].t + B[i - 1].close + B[i - 1].hold + B[i - 1].open));
  T('holds: in order, every cue reached, eased over its borders', () => { const h = holds(S); return h.every((x, i) => !i || x[0] >= h[i - 1][0]) && S.cues.every(c => h.some(x => x[1] === c.shape && x[0] >= c.start && x[0] <= c.end)) && h.some((x, i) => i && x[1] !== h[i - 1][1] && x[0] - h[i - 1][0] > 0.05) });
  T('Blender script: names the object, plain ASCII, keeps blinks out on request', () => { const a = blenderScript(S, { object: 'Tête "1"' }), b = blenderScript(S, { object: 'Head', blink: false }); return /^[\x00-\x7f]*$/.test(a) && a.includes('T\\\\u00eate') && /\\"blinks\\":\[\]/.test(b) && /AUTO_CLAMPED/.test(b) && JSON.parse(JSON.parse(a.match(/json\.loads\((".*")\)/)[1])).object === 'Tête "1"' });
  T('map: words, weights and blinks; bad ones refused', () => readMap({ A: 'Shut', D: { Open: 1 }, blink: 'Lid' }).A.Shut === 1 && refuses(() => readMap({ Z: 'x' }), /unknown shape "Z"/) && refuses(() => readMap({ A: { x: 3 } }), /from 0 to 1/) && refuses(() => readMap({}), /names no shape keys/));
  T('sheet: one svg with every word and cue', () => { const s = sheetSvg({ ...mm, words: [{ word: '<ma & "ma">', start: 0.4, end: 1 }] }); return s.startsWith('<svg') && s.trim().endsWith('</svg>') && s.includes('&lt;ma &amp; &quot;ma&quot;&gt;') && !/NaN|undefined/.test(s) });
  log(bad ? `mouth self-test: ${bad} of ${n} failed` : `mouth self-test: ok (${n} checks)`);
  return bad;
}

// ---------- commands ----------
const USE = 'use: node scripts/mouth.mjs make <voice.wav> --out mouth.json [--words transcript.json] [--text script.txt] [--engine auto|rhubarb|sound] | check <mouth.json> [--voice voice.wav] | blender <mouth.json> --object Head --out keys.py [--map map.json] [--blinks yes|no] [--seed 1] | sounds <mouth.json> --out sounds.json|sounds.srt|sounds.TextGrid | sheet <mouth.json> --out sheet.svg | test';
const readJson = (f, what) => { if (!f || !fs.existsSync(f) || !fs.statSync(f).isFile()) fail(`no ${what} at ${f || '(none given)'}`); try { return JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '')) } catch { fail(`${path.basename(f)} is not readable JSON`) } };
const write = (f, s, inputs = []) => { const p = path.resolve(f); if (inputs.some(i => i && path.resolve(i) === p)) fail(`--out would write over ${path.basename(p)}, which it reads: give another name`); if (fs.existsSync(p) && fs.statSync(p).isDirectory()) fail(`--out is a folder: give a file name in ${p}`); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); return p };
const good = f => { const M = readJson(f, 'mouth.json'), P = checkMouth(M).filter(x => /not a mouth|no cues|no loudness|"seconds"|gap|overlap|unknown shape|not a number|ends before|the sound|a sound|"sounds"/.test(x)); if (P.length) fail(`${path.basename(f)}: ${P[0]}`); return M };
function make(voice, f) {
  if (!voice || !f.out) fail(USE);
  const engine = oneOf(f.engine, '--engine', ['auto', 'rhubarb', 'sound'], 'auto'), words = f.words ? loadWords(readJson(f.words, 'word list')) : null;
  if (words && !words.length) fail(`no words with times in ${path.basename(f.words)}`);
  if (f.text && (!fs.existsSync(f.text) || !fs.statSync(f.text).isFile())) fail(`no script at ${f.text}`);
  const text = f.text ? spoken(fs.readFileSync(f.text, 'utf8')) : ''; if (f.text && !tokens(text).length) fail(`no spoken words in ${path.basename(f.text)}`);
  const exe = engine === 'sound' ? null : findRhubarb(); const lost = engine === 'sound' ? null : lostRhubarb(); if (engine === 'rhubarb' && lost) fail(`ODYSSEUS_RHUBARB points at ${lost}, and there is no file there: correct it, or use --engine sound`);
  if (engine === 'rhubarb' && !exe) fail('Rhubarb is not installed: get it free from github.com/DanielSWolf/rhubarb-lip-sync (put it on the PATH or set ODYSSEUS_RHUBARB), or use --engine sound');
  const pcm = decode(voice), say = text || (words || []).map(w => w.word).join(' '), eng = !say || langOf(tokens(say)) === 'en';
  const { mouth, notes } = build(pcm, { words, text, rhubarb: exe ? runRhubarb(exe, pcm, say, eng) : null });
  const out = write(f.out, JSON.stringify(mouth) + '\n', [voice, f.words, f.text]), how = { rhubarb: 'by Rhubarb', words: f.words ? 'from the word times and the sound' : 'from the script and the sound', sound: 'from the sound alone (give --words or --text for lips that shut on every M, B and P)' }[mouth.source];
  if (lost) notes.unshift(`ODYSSEUS_RHUBARB points at ${lost}, and there is no file there, so Rhubarb was not used`);
  const P = checkMouth(mouth); if (mouth.seconds < 0.1) P.unshift(`the voice is only ${mouth.seconds} s long`);
  return [`wrote ${out} (${mouth.seconds} s, ${mouth.cues.length} mouth shapes ${how}${mouth.sounds ? `, ${mouth.sounds.length} sounds` : ''})`, ...notes.map(x => 'note: ' + x), ...(P.length ? [`warning: the result is poor: ${P[0]}${P.length > 1 ? ` (and ${P.length - 1} more; mouth.mjs check lists them)` : ''}. Is this a clean recording of one voice?`] : [])].join('\n');
}
if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const [cmd, ...rest] = process.argv.slice(2);
  try {
    const flags = { make: ['out', 'words', 'text', 'engine'], check: ['voice'], blender: ['object', 'out', 'map', 'blinks', 'seed'], sounds: ['out'], sheet: ['out'], test: [] }[cmd];
    if (!flags) fail(cmd ? `unknown command ${cmd}; ${USE}` : USE);
    const f = parseFlags(rest, flags), file = f._[0]; if (f._.length > 1) fail(`one file at a time, not also ${f._[1]}`);
    if (cmd === 'make') console.log(make(file, f));
    else if (cmd === 'check') {
      if (!file) fail(USE); const M = readJson(file, 'mouth.json'); let v = null; if (f.voice) { const pcm = decode(f.voice); v = { seconds: pcm.length / SR, loud: loudness(pcm) } }
      const P = checkMouth(M, v); if (P.length) { for (const p of P.slice(0, 20)) console.error(p); if (P.length > 20) console.error(`and ${P.length - 20} more faults`); process.exit(2) }
      console.log(`${path.basename(file)} passes: ${M.cues.length} shapes over ${M.seconds} s, no gaps, overlaps or flaps, shut in the silences, following the voice`);
    } else if (cmd === 'blender') {
      if (!file || !f.object || !f.out) fail(USE); const M = good(file), blink = oneOf(f.blinks, '--blinks', ['yes', 'no'], 'yes') === 'yes', seed = num(f.seed, '--seed', 0, 4294967295, 1, true), map = f.map ? readMap(readJson(f.map, 'map')) : null;
      console.log(`wrote ${write(f.out, blenderScript(M, { object: f.object, map, blink, seed }), [file, f.map])} (${M.cues.length} shapes${blink ? `, ${blinks(M, seed).length} blinks` : ''}): run it in Blender's Text editor, or blender your-scene.blend --python ${path.basename(f.out)}`);
    } else if (cmd === 'sounds') {
      if (!file || !f.out) fail(USE); const ext = path.extname(f.out).toLowerCase(); if (!['.json', '.srt', '.textgrid'].includes(ext)) fail(`--out must end in .json, .srt or .TextGrid, not "${path.basename(f.out)}"`); const M = good(file); if (!M.sounds?.length) fail(`${path.basename(file)} has no sound times: make it again with --words or --text, in a language mouth.mjs names sounds for`);
      console.log(`wrote ${write(f.out, soundsFile(M, ext), [file])} (${M.sounds.length} sounds over ${M.seconds} s)`);
    } else if (cmd === 'sheet') { if (!file || !f.out) fail(USE); console.log(`wrote ${write(f.out, sheetSvg(good(file)), [file])}`) }
    else process.exit(selfTest() ? 1 : 0);
  } catch (e) { if (e instanceof Refuse) { console.error('mouth: ' + String(e.message).replace(/\.$/, '')); process.exit(1) } throw e }
}
