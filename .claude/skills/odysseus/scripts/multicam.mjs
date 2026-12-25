#!/usr/bin/env node
// One talking-head take, edited three ways (guides/talking-head-ai.md): multicam angles, kinetic supers, and a cut-paper collage reel.
// Word times come from any transcript Odysseus already makes: a list of {word, start, end}, whisperX JSON, or the
// film.mp4.transcript.json that transcript.mjs writes with whisper.cpp. Nothing here installs anything or calls a paid service.
//   node scripts/multicam.mjs plan <words.json> [--blocks N] [--duration s | --video take.mp4] [--kinetic] [--out plan.json]
//        the cut list: cuts on breaths and phrase starts (never mid-word), the opening held 0.8 s or more, shots of about 1 to 2.5 s,
//        static angles that differ from the source and from their neighbours, the last cut back to the original framing
//   node scripts/multicam.mjs check <plan.json> [--words words.json]     refuses (exit 2) a plan that breaks any of those rules
//   node scripts/multicam.mjs angles <take.mp4> <plan.json> <out.mp4> [--whip] [--face 0.5,0.4]
//        FREE: virtual angles cut from the real footage with ffmpeg (punch-in, tight, wide reframe, left and right side crops); the
//        original audio is copied untouched. --whip blurs 3 frames each side of every cut (the whip-pan signature shot)
//   node scripts/multicam.mjs prompt <plan.json> [--model omni|seedance] [--subject "the woman"] [--supers supers.json] [--out p.txt]
//        AI: the prompt for a video model that invents new angles from the uploaded take; price and the maker's yes first
//   node scripts/multicam.mjs measure <result.mp4> <plan.json> [--source take.mp4 --out fixed.mp4] [--threshold 0.06]
//        after an AI generation: the real cuts (ffmpeg scene filter) against the plan, 720p flagged, the ORIGINAL audio put back
//   node scripts/multicam.mjs supers <words.json> <plan.json> [--blocked words.txt] [--out supers.json]
//        kinetic supers: ALL-CAPS callouts of 2 to 6 spoken words, about one per 1.5 to 2 s, in the central safe band, never on the face
//   node scripts/multicam.mjs supers --check <supers.json> --words <words.json> [--plan plan.json] [--blocked words.txt]
//   node scripts/multicam.mjs collage <words.json> [--duration s] [--styles a,b,c] [--out collage.json]   beats of 1.4 s or more
//   node scripts/multicam.mjs collage --check <collage.json>     identity anchor, one style per beat, full frame, animated transitions
//   node scripts/multicam.mjs anchor <take.mp4> [--n 3] [--out frames]    real frames to describe the face from (never guessed)
//   node scripts/multicam.mjs test                                  self-test
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const sec = t => { const s = (Math.round(t * 100) / 100).toFixed(2); return s.endsWith('0') ? s.slice(0, -1) : s; };
const r1 = t => Math.round(t * 10) / 10, r2 = t => Math.round(t * 100) / 100, even = n => Math.max(2, Math.round(n / 2) * 2);
const MIN_GAP = 0.25, OPEN_MIN = 0.8, OPEN_MAX = 1.3, HOLD_MIN = 0.7, HOLD_MAX = 2.5, TAIL = 1.0, BEAT_MIN = 1.4;
const FUNC = new Set('the a an to of in on at and or but if is are was were be i you it its my your our this that for with so then just um uh like o os as um uma de do da dos das que e em no na nos nas pra para com se eu meu minha seu sua por mais'.split(' '));
const norm = s => String(s).toLowerCase().replace(/[’']/g, '').replace(/[^\p{L}\p{N}-]/gu, '');

// Static camera positions. scale and axis make the contrast rule measurable; fx/fy place the crop for the free route (null: AI only).
export const ANGLES = {
  original: { axis: 'centre', scale: 1, free: true, ai: 'the original camera position and framing, exactly as in the opening shot' },
  'punch-in': { axis: 'centre', scale: 1.25, free: true, fx: 0.5, ai: 'a tighter camera on the same line: head and shoulders, the face in the upper half of the frame' },
  tight: { axis: 'centre', scale: 1.5, free: true, fx: 0.5, ai: 'a close camera on the face alone, eyes on the upper third line' },
  wide: { axis: 'centre', scale: 0.8, free: true, ai: 'a camera further back that shows the whole room, the speaker in the middle of it' },
  left: { axis: 'left', scale: 1.3, free: true, fx: 0.1, ai: 'a second camera off to the speaker\'s left, seeing them in three-quarter profile from that side' },
  right: { axis: 'right', scale: 1.3, free: true, fx: 0.9, ai: 'a second camera off to the speaker\'s right, seeing them in three-quarter profile from that side' },
  high: { axis: 'high', scale: 1.1, free: false, ai: 'a camera mounted high above eye level, looking down at the speaker' },
  low: { axis: 'low', scale: 1.1, free: false, ai: 'a camera set low, looking a little up at the speaker' },
  'top-down': { axis: 'high', scale: 0.9, free: false, ai: 'a camera straight overhead, looking down on the speaker and the desk' },
  eyes: { axis: 'centre', scale: 2, free: false, ai: 'a very close camera on the eyes and brows' },
};
const MOVE = /\b(zoom\w*|pan|pans|panning|dolly\w*|push(es|ing)?\s+in|pull(s|ing)?\s+out|orbit\w*|track(s|ing)?|crane\w*|sweep\w*|whip\w*|travel\w*|mov(e|es|ing))\b/i;
const contrast = (a, b) => a !== b && (ANGLES[a]?.axis !== ANGLES[b]?.axis || Math.abs((ANGLES[a]?.scale ?? 1) - (ANGLES[b]?.scale ?? 1)) >= 0.19);

const argv = process.argv.slice(2), o = {}, pos = [];
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[++i]; else pos.push(argv[i]);
const str = k => (o[k] && o[k] !== true ? String(o[k]) : '');
const readJSON = f => { if (!f || !fs.existsSync(f)) throw Error('File not found: ' + path.resolve(String(f))); return JSON.parse(fs.readFileSync(f, 'utf8')); };
const ff = a => spawnSync('ffmpeg', ['-hide_banner', '-v', 'error', '-y', ...a], { encoding: 'utf8', maxBuffer: 1 << 26 });
const probe = f => { const r = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,width,height:format=duration', '-of', 'json', f], { encoding: 'utf8' }); if (r.error) throw Error('ffprobe is not installed. Run doctor.mjs to see how to get it.'); const j = JSON.parse(r.stdout || '{}'), v = (j.streams || []).find(s => s.codec_type === 'video') || {}; return { w: v.width, h: v.height, dur: +(j.format?.duration || 0), audio: (j.streams || []).some(s => s.codec_type === 'audio') }; };

// ---- words: a list, whisperX, or whisper.cpp (transcript.mjs); hyphen-split words joined back into one
export function loadWords(J) {
  let L = [];
  if (Array.isArray(J)) L = J;
  else if (J.word_segments || J.segments) L = J.word_segments || J.segments.flatMap(s => s.words || []);
  else if (J.transcription) for (const s of J.transcription) {
    const raw = String(s.text || '').trim(); if (!raw || /^\[.*\]$/.test(raw)) continue;
    const st = (s.offsets?.from ?? 0) / 1000, en = (s.offsets?.to ?? 0) / 1000;
    if (!/[\p{L}\p{N}]/u.test(raw)) { if (L.length) L[L.length - 1].word += raw; continue; }
    if (L.length && !/^\s/.test(String(s.text)) && st - L[L.length - 1].end < 0.05) { L[L.length - 1].word += raw; L[L.length - 1].end = en; continue; } // a token that carries on a word
    L.push({ word: raw, start: st, end: en });
  }
  const W = [];
  for (const x of L) {
    if (x.start === undefined) continue;
    const w = { w: String(x.word ?? x.text ?? '').trim(), start: +x.start, end: +(x.end ?? x.start) };
    if (!w.w) continue;
    if (W.length && (w.w.startsWith('-') || W[W.length - 1].w.endsWith('-'))) { W[W.length - 1].w += w.w; W[W.length - 1].end = w.end; continue; }
    W.push(w);
  }
  return W.sort((a, b) => a.start - b.start);
}
const wordsFrom = f => loadWords(readJSON(f));

// ---- where a cut may go: in a breath (gap of 0.25 s or more, at its start), at a phrase start (after punctuation), else between words
export function candidates(W) {
  const C = [];
  for (let i = 0; i + 1 < W.length; i++) {
    const a = W[i], b = W[i + 1], lo = a.end, hi = Math.max(a.end, b.start);
    let t = Math.ceil(lo * 10 - 1e-9) / 10; if (t > hi + 1e-9) t = r2((lo + hi) / 2);
    const kind = b.start - a.end >= MIN_GAP ? 'breath' : /[.!?,;:]$/.test(a.w) ? 'phrase' : FUNC.has(norm(a.w)) ? null : 'word';
    if (kind) C.push({ t, kind, after: a.w, before: b.w });
  }
  return C;
}
const midWord = (W, t) => W.find(w => w.start + 0.02 < t && t < w.end - 0.02);
const said = (W, a, b) => W.filter(w => w.start >= a - 0.05 && w.end <= b + 0.05).map(w => w.w).join(' ');

export function plan(W, D, { blocks, kinetic } = {}) {
  if (!W.length) throw Error('No words in the transcript: a take with no speech has no beats to cut on. Cut it by hand or pick another take.');
  const C = candidates(W), warn = [];
  if (D > 15) warn.push(`${D.toFixed(1)} s is long for this: it works best on a short hook; the cuts cover the whole take`);
  if (D < 4) warn.push(`${D.toFixed(1)} s is too short for 4 cuts with these holds: offer fewer cuts`);
  const N = Math.max(2, +blocks || (kinetic ? (D <= 10 ? 4 : D <= 15 ? 5 : 6) : Math.max(4, Math.ceil((D - 1) / 2.2))));
  const pen = k => (k === 'breath' ? 0 : k === 'phrase' ? 0.1 : 0.4), last = D - TAIL;
  const open = C.filter(c => c.t >= OPEN_MIN && c.t <= OPEN_MAX).sort((a, b) => Math.abs(a.t - 1) + pen(a.kind) - Math.abs(b.t - 1) - pen(b.kind))[0] || C.find(c => c.t >= OPEN_MIN);
  if (!open || open.t > last) throw Error('No word boundary between 0.8 s and ' + last.toFixed(1) + ' s to make the first cut on.');
  const cuts = [open];
  for (let k = 1; k < N; k++) {
    const target = open.t + k * (last - open.t) / (N - 1), prev = cuts[cuts.length - 1].t;
    const best = C.filter(c => c.t >= prev + HOLD_MIN && c.t <= last + 1e-9).sort((a, b) => Math.abs(a.t - target) + pen(a.kind) - Math.abs(b.t - target) - pen(b.kind))[0];
    if (best) cuts.push(best);
  }
  if (cuts.length < N) warn.push(`only ${cuts.length} cuts fit the holds (asked for ${N})`);
  const seq = ['punch-in', 'left', 'wide', 'right', 'tight'], shots = [{ at: 0, angle: 'original', why: 'opening, the source framing' }];
  cuts.forEach((c, i) => {
    let angle = 'original';
    if (i < cuts.length - 1) { const prev = shots[shots.length - 1].angle, fits = s => contrast(s, prev) && (i < cuts.length - 2 || contrast(s, 'original')); angle = seq.find((s, j) => j >= (i % seq.length) && fits(s)) || seq.find(fits); }
    shots.push({ at: c.t, angle, why: `${c.kind === 'breath' ? 'in the breath' : c.kind === 'phrase' ? 'at a phrase start' : 'between words'} after "${c.after}"` });
  });
  shots.forEach((s, i) => { s.says = said(W, s.at, shots[i + 1]?.at ?? D); });
  return { kind: kinetic ? 'kinetic' : 'multicam', duration: r2(D), shots, warnings: warn };
}

export function check(P, W) {
  const E = [], WARN = [], S = P.shots || [], D = +P.duration;
  if (!S.length || !D) return { errors: ['the plan has no shots or no duration'], warnings: [] };
  if (S[0].at !== 0 || S[0].angle !== 'original') E.push('the first shot must start at 0 on the original framing');
  if (S.length > 1 && S[1].at < OPEN_MIN) E.push(`the opening is held ${S[1].at} s: hold it ${OPEN_MIN} s or more before the first cut`);
  if (P.kind === 'kinetic' && S.length > 1 && S[1].at > 1.25) WARN.push(`the opening holds ${S[1].at} s: past about 1.2 s with no move, the format drags`);
  for (let i = 1; i < S.length; i++) if (!(S[i].at > S[i - 1].at)) E.push(`cut ${i} at ${S[i].at} s is not after cut ${i - 1}`);
  const lastAt = S[S.length - 1].at;
  if (S.length > 1 && lastAt > D - TAIL + 1e-9) E.push(`the last cut at ${lastAt} s leaves under ${TAIL} s: put it at ${r1(D - TAIL)} s or earlier`);
  if (S.length > 1 && S[S.length - 1].angle !== 'original') E.push('the last cut must return to the original framing');
  const C = W ? candidates(W) : [];
  S.forEach((s, i) => {
    const end = S[i + 1]?.at ?? D, hold = r2(end - s.at), tag = `shot ${i + 1} (${s.at} s, ${s.angle})`;
    if (i > 0 && i < S.length - 1 && hold < HOLD_MIN) E.push(`${tag} is held ${hold} s: ${HOLD_MIN} s at least`);
    if (s.text && MOVE.test(s.text)) E.push(`${tag} describes a move ("${s.text.match(MOVE)[0]}"): angles are static positions; the move is the cut itself`);
    if (!ANGLES[s.angle] && !s.text) E.push(`${tag}: no angle called "${s.angle}" (${Object.keys(ANGLES).join(', ')}) and no text for it`);
    if (i > 0 && i < S.length - 1 && s.angle === 'original') E.push(`${tag} repeats the source framing mid-take: it reads as no cut`);
    if (i > 0 && ANGLES[s.angle] && ANGLES[S[i - 1].angle] && !contrast(s.angle, S[i - 1].angle)) E.push(`${tag} is too close to the shot before (${S[i - 1].angle}): change the side or the size`);
    if (i > 0 && W) { const m = midWord(W, s.at); if (m) E.push(`the cut at ${s.at} s is mid-word ("${m.w}", ${m.start}-${m.end} s): move it to a breath or a phrase start`); }
    if (W && hold > HOLD_MAX) {
      const inside = C.filter(c => c.kind !== 'word' && c.t >= s.at + HOLD_MIN && c.t <= end - HOLD_MIN);
      if (inside.length) E.push(`${tag} is held ${hold} s with a clean boundary inside at ${inside[0].t} s ("${inside[0].before}"): cut there (shots run about 1 to ${HOLD_MAX} s)`);
      else WARN.push(`${tag} is held ${hold} s; no clean boundary inside to cut on`);
    }
  });
  return { errors: E, warnings: WARN };
}
const report = (P, R) => { const S = P.shots; const lines = S.map((s, i) => `${String(i + 1).padStart(2)}. ${s.at.toFixed(2).padStart(6)} s  ${s.angle.padEnd(9)} held ${(((S[i + 1]?.at ?? P.duration) - s.at)).toFixed(2)} s  ${s.why || ''}${s.says ? `  "${s.says}"` : ''}`); return [`${P.kind.toUpperCase()} PLAN: ${S.length - 1} cuts in ${P.duration} s`, ...lines, ...(P.warnings || []).concat(R?.warnings || []).map(w => 'WARN ' + w)].join('\n'); };

// ---- FREE route: virtual angles cut from the real footage
export function frameFilter(angle, W, H, face = [0.5, 0.4]) {
  const A = ANGLES[angle]; if (!A || !A.free) throw Error(`"${angle}" cannot be cut from the footage (it needs a new camera position): use the AI route, or one of ${Object.keys(ANGLES).filter(k => ANGLES[k].free).join(', ')}`);
  if (A.scale === 1) return `scale=${W}:${H},setsar=1`;
  if (A.scale > 1) { const s = A.scale, fx = A.fx ?? face[0], fy = Math.min(1, Math.max(0, face[1] - 0.05)); return `crop=iw/${s}:ih/${s}:(iw-iw/${s})*${fx}:(ih-ih/${s})*${fy},scale=${W}:${H},setsar=1`; }
  return null; // wide: built as two chains (a blurred fill behind the whole frame, smaller)
}
function render(take, P, out, { whip, face }) {
  const R = check(P, null); if (R.errors.length) return R;
  const pr = probe(take); if (!pr.w) throw Error('No video stream in ' + take);
  const W = even(pr.w), H = even(pr.h), D = Math.min(+P.duration, pr.dur || +P.duration), F = [], warn = [];
  P.shots.forEach((s, i) => {
    const a = s.at, b = P.shots[i + 1]?.at ?? D, cut = `[0:v]trim=start=${a}:end=${b},setpts=PTS-STARTPTS`, A = ANGLES[s.angle];
    if (A && A.scale >= 1.3 && Math.min(pr.w, pr.h) < 2160) warn.push(`shot ${i + 1} (${s.angle}) is a ${Math.round(A.scale * 100)} % crop of a ${pr.w}x${pr.h} take: it goes soft; shoot 4K for punch-ins`);
    if (A && A.scale < 1) { const fw = even(W * A.scale), fh = even(H * A.scale); F.push(`${cut},split[f${i}][g${i}]`, `[g${i}]scale=${even(W * 1.4)}:${even(H * 1.4)},boxblur=20,crop=${W}:${H}[bg${i}]`, `[f${i}]scale=${fw}:${fh}[fg${i}]`, `[bg${i}][fg${i}]overlay=${(W - fw) / 2}:${(H - fh) / 2},setsar=1[v${i}]`); }
    else F.push(`${cut},${frameFilter(s.angle, W, H, face)}[v${i}]`);
  });
  let tail = `${P.shots.map((_, i) => `[v${i}]`).join('')}concat=n=${P.shots.length}:v=1:a=0,format=yuv420p`;
  if (whip) { // the whip-pan recipe from shots.json: a horizontal blur over about 3 frames each side, the cut in the blurriest frame
    let sig = null; try { sig = JSON.parse(fs.readFileSync(path.join(here, 'shots.json'), 'utf8'))['whip-pan']; } catch { }
    if (!sig) warn.push('no "whip-pan" in shots.json: the blur is made without its recipe');
    const e = P.shots.slice(1).map(s => `between(t,${r2(s.at - 0.12)},${r2(s.at + 0.12)})`).join('+');
    tail += `,gblur=sigma=50:sigmaV=0.5:enable='${e}'`;
  }
  F.push(tail + '[v]');
  const r = ff(['-i', take, '-filter_complex', F.join(';'), '-map', '[v]', '-map', '0:a:0?', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-c:a', 'copy', '-t', String(D), out]);
  if (r.status !== 0) throw Error('ffmpeg could not cut the angles: ' + (r.stderr || '').trim().split('\n').slice(-2).join(' '));
  return { errors: [], warnings: R.warnings.concat(warn), audio: pr.audio };
}

// ---- AI route: the prompt (our own words). The model is told to keep the take and change only the camera.
function promptText(P, { model = 'omni', subject = 'the speaker', supers = [] }) {
  const k = P.kind === 'kinetic', S = P.shots, L = [];
  L.push('Use the uploaded video as the only source. Keep ' + subject + ' exactly as filmed: the same face, hair, clothes, body, expression and performance, the same room, light and objects. Do not redesign or add anything to the scene.');
  L.push('Keep the sound, the words, their timing and the lip sync exactly as in the source. The video stays the same length as the source.');
  L.push(k ? 'The only additions: fast camera moves between fixed positions, and bold on-screen callouts. Each move is a quick whip with heavy motion blur that lands and locks off at once; never a slow drift, never handheld, never an invisible jump.'
    : 'The only change is which camera we see. Every change is an instant hard cut to another fixed camera filming the same moment. No zoom, pan, morph, blend or animated transition, and the camera never moves within a shot.');
  if (k) L.push('Callouts are motion graphics, not subtitles: short, bold, in capitals, never over the face; keep them inside the middle band of the frame, clear of the top, the bottom and the right edge. Place them in open space or behind the speaker, as if the words stood in the room.');
  L.push('', 'Timeline:');
  S.forEach((s, i) => {
    if (i === 0) return L.push(`From 0.0 s: ${ANGLES.original.ai}.`);
    const end = sec(S[i + 1]?.at ?? P.duration), pos = s.text || ANGLES[s.angle]?.ai || s.angle;
    const sup = supers.find(x => Math.abs(x.from - s.at) < 0.05);
    L.push(k ? `From ${sec(s.at)} s to ${end} s: whip to ${pos}, then hold completely still.${sup ? ` Callout: "${sup.text}".` : ''}`
      : `At ${sec(s.at)} s: hard cut to ${pos}.`);
  });
  L.push('', 'Must hold: the same person and room in every shot; no change to the audio or lip sync; ' + (k ? 'no title cards, no captions, no scene changes.' : 'every shot looks like one of several cameras recording the same moment.'));
  const tool = model === 'seedance' ? 'Seedance (video to video)' : 'Google Omni (video to video)';
  return { text: L.join('\n'), tool };
}

// ---- measure an AI result: real cuts against the plan, resolution, the original audio put back
function measure(result, P, { source, out, threshold = 0.06 }) {
  const pr = probe(result), r = spawnSync('ffmpeg', ['-hide_banner', '-i', result, '-vf', `select='gt(scene,${threshold})',metadata=print`, '-an', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 1 << 26 });
  const raw = [...(r.stderr || '').matchAll(/pts_time:([\d.]+)/g)].map(m => +m[1]), cuts = [];
  for (const t of raw) if (!cuts.length || t - cuts[cuts.length - 1] > 0.25) cuts.push(t); // a whip lights up several frames: one cut
  const plan = P.shots.slice(1).map(s => s.at), used = new Set(), rows = [], E = [], WARN = [];
  for (const t of plan) { const m = cuts.map((c, i) => [Math.abs(c - t), i]).filter(([d, i]) => d <= 0.6 && !used.has(i)).sort((a, b) => a[0] - b[0])[0]; if (m) { used.add(m[1]); rows.push(`  planned ${t.toFixed(2)} s -> measured ${cuts[m[1]].toFixed(2)} s (${(cuts[m[1]] - t >= 0 ? '+' : '') + (cuts[m[1]] - t).toFixed(2)} s)`); P.shots.find(s => s.at === t).measured = r2(cuts[m[1]]); } else { rows.push(`  planned ${t.toFixed(2)} s -> MISSING (no cut within 0.6 s)`); E.push(`the cut planned at ${t} s did not happen`); } }
  const extra = cuts.filter((_, i) => !used.has(i)); if (extra.length) WARN.push(`cuts the plan did not ask for at ${extra.map(t => t.toFixed(2)).join(', ')} s`);
  if (pr.w && Math.min(pr.w, pr.h) <= 720) WARN.push(`the result is ${pr.w}x${pr.h} (720p): upscale it for delivery (free: -vf scale=-2:1920:flags=lanczos on a vertical clip; upscale last)`);
  if (Math.abs(pr.dur - P.duration) > 0.1) WARN.push(`the result runs ${pr.dur.toFixed(2)} s, the take ${P.duration} s: the model changed the timing`);
  if (source && out) {
    const m = ff(['-i', result, '-i', source, '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', '-shortest', out]);
    if (m.status !== 0) throw Error('ffmpeg could not put the original audio back: ' + (m.stderr || '').trim().split('\n').pop());
    WARN.push(`original audio laid back over the result in ${out}: the mouths were made to the model's audio, so watch the closest shot for lip sync before keeping it; re-run transcript.mjs on it if words matter`);
  } else WARN.push('the model may have re-made the audio: put the take\'s own audio back with --source take.mp4 --out fixed.mp4');
  return { rows, errors: E, warnings: WARN, cuts };
}

// ---- kinetic supers
// A starting list, not any model's real filter: words that commonly get a generation refused. --blocked adds the maker's own.
export const BLOCKED = ['fuck', 'fucking', 'shit', 'bitch', 'cunt', 'dick', 'porn', 'sex', 'sexy', 'nude', 'naked', 'kill', 'killing', 'gun', 'guns', 'shoot', 'blood', 'suicide', 'drug', 'drugs', 'pills', 'cocaine', 'heroin', 'meth', 'weed', 'vape', 'casino', 'bet', 'betting'];
const blockedList = f => BLOCKED.concat(f && fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split(/[\s,]+/).map(norm).filter(Boolean) : []);
export const BAND = { top: 0.13, bottom: 0.78, right: 0.89 }; // fractions of a 9:16 frame: the Reels and Shorts safe area for words
const capsOf = ws => ws.join(' ').toUpperCase().replace(/,/g, '').replace(/\.+$/, '').replace(/\.(?=\s)/g, '');
export function supersDraft(W, P, extra) {
  const S = P.shots, D = +P.duration, bl = new Set(blockedList(extra)), cand = [];
  S.forEach((s, i) => {
    if (i === 0) return;
    const a = s.at, b = S[i + 1]?.at ?? D, ws = W.filter(w => w.start >= a - 0.05 && w.end <= b + 0.05).map(w => w.w);
    let lo = 0, hi = ws.length; while (lo < hi && FUNC.has(norm(ws[lo]))) lo++; while (hi > lo && FUNC.has(norm(ws[hi - 1])) && !/^(not|no|never|dont|cant|wont)$/.test(norm(ws[hi - 1]))) hi--;
    let run = ws.slice(lo, Math.min(hi, lo + 4)); while (run.length > 2 && FUNC.has(norm(run[run.length - 1]))) run.pop();
    const content = run.filter(w => !FUNC.has(norm(w))).length;
    if (run.length < 2 || content < 1) return;
    const score = content + (run.some(w => /\d|^(not|no|never|don.?t|can.?t|won.?t)$/i.test(norm(w))) ? 1 : 0);
    cand.push({ from: a, to: r2(b), text: capsOf(run), score, blocked: run.map(norm).filter(w => bl.has(w)) });
  });
  const want = Math.max(1, Math.round(D / 1.75)), keep = new Set(cand.slice().sort((x, y) => y.score - x.score).slice(0, want));
  return cand.filter(c => keep.has(c)).map(({ score, ...c }) => ({ ...c, band: BAND }));
}
export function checkSupers(L, W, D, extra, face) {
  const E = [], WARN = [], bl = new Set(blockedList(extra));
  for (const s of L) {
    const words = String(s.text || '').trim().split(/\s+/).filter(Boolean), tag = `super "${s.text}" at ${s.from} s`;
    if (s.text !== String(s.text).toUpperCase()) E.push(`${tag} is not in capitals`);
    if (words.length < 2 || words.length > 6) E.push(`${tag} has ${words.length} words: 2 to 6`);
    const spoken = W.filter(w => w.start >= s.from - 0.05 && w.end <= s.to + 0.05).map(w => norm(w.w)), mine = words.map(norm);
    const found = spoken.some((_, i) => mine.every((m, j) => spoken[i + j] === m));
    if (!found) E.push(`${tag} is not words spoken in that window, in that order (heard: "${spoken.join(' ')}"): never reword, add or reorder`);
    const hits = mine.filter(w => bl.has(w)); if (hits.length && !s.keep) E.push(`${tag} has a word models often block (${hits.join(', ')}): take another crop of what was said, make the block camera-only, or set "keep": true once the maker accepts the risk; never respell it`);
    const b = s.box; if (b) {
      if (b.y < BAND.top || b.y + b.h > BAND.bottom || b.x + b.w > BAND.right) E.push(`${tag} sits outside the safe band (top ${BAND.top}, bottom ${BAND.bottom}, right ${BAND.right} of the frame)`);
      if (face && b.x < face.x + face.w && face.x < b.x + b.w && b.y < face.y + face.h && face.y < b.y + b.h) E.push(`${tag} covers the face: put it above the head, below the chin or behind the body`);
    }
  }
  if (L.length) { const every = D / L.length; if (every < 1.3) E.push(`${L.length} supers in ${D} s is one every ${every.toFixed(1)} s: about one per 1.5 to 2 s; leave filler blocks camera-only`); else if (every > 2.6) WARN.push(`one super every ${every.toFixed(1)} s: sparse; fine if the rest is filler`); }
  return { errors: E, warnings: WARN };
}

// ---- collage reel (motion hack): beats of 1.4 s or more, one style each, a fixed identity anchor
export const COLLAGE_STYLES = ['cut-paper collage', 'halftone newsprint', 'torn magazine cutouts', 'risograph print', 'crayon on kraft paper', 'blueprint paper', 'stamped linocut', 'watercolour wash'];
const TRANSITIONS = ['a paper tear', 'a paper shuffle', 'a spray-paint wipe', 'a cut-out fold'];
export function collageBeats(W, D, { min = BEAT_MIN, styles = COLLAGE_STYLES } = {}) {
  if (!W.length) throw Error('No words in the transcript: nothing to cut beats on.');
  const marks = [0];
  for (let i = 0; i + 1 < W.length; i++) if (W[i + 1].start - W[i].end >= MIN_GAP || /[.!?,;:]$/.test(W[i].w)) marks.push(r2(Math.ceil(W[i].end * 10 - 1e-9) / 10 > W[i + 1].start ? W[i + 1].start : Math.ceil(W[i].end * 10 - 1e-9) / 10));
  let B = []; for (let i = 0; i < marks.length; i++) B.push([marks[i], marks[i + 1] ?? D]);
  for (let i = 0; i < B.length;) { if (B[i][1] - B[i][0] >= min || B.length === 1) { i++; continue; } if (i + 1 < B.length) { B[i][1] = B[i + 1][1]; B.splice(i + 1, 1); } else { B[i - 1][1] = B[i][1]; B.splice(i, 1); i--; } }
  return { kind: 'collage', duration: r2(D), anchor: '', anchorFrames: [], beats: B.map(([a, b], i) => ({ from: r2(a), to: r2(b), says: said(W, a, b), style: styles[i % styles.length], fullFrame: true, transition: i ? TRANSITIONS[(i - 1) % TRANSITIONS.length] : null })) };
}
export function checkCollage(c, dir = '.') {
  const E = [], WARN = [], B = c.beats || [];
  const traits = String(c.anchor || '').split(/[,;]/).map(s => s.trim()).filter(Boolean);
  if (traits.length < 3) E.push('no identity anchor: describe the real person from the frames (hair, facial hair, glasses, skin tone, clothes; three traits at least) so the face stays theirs in every style');
  if (!(c.anchorFrames || []).length) E.push('the anchor names no frames: run multicam.mjs anchor <take> and describe what they show, never a guess');
  else for (const f of c.anchorFrames) if (!fs.existsSync(path.resolve(dir, f))) E.push(`anchor frame ${f} is missing`);
  B.forEach((b, i) => {
    const tag = `beat ${i + 1} (${b.from}-${b.to} s)`;
    if (b.to - b.from < BEAT_MIN - 1e-9) E.push(`${tag} lasts ${r2(b.to - b.from)} s: ${BEAT_MIN} s at least, so the look can land and the lips can sync`);
    if (!b.style || /\+|\/|\band\b|\bmixed\b|\bwith\b/i.test(b.style)) E.push(`${tag} needs one style, not "${b.style || ''}"`);
    if (i && b.style && b.style === B[i - 1].style) E.push(`${tag} repeats the style of the beat before`);
    if (b.fullFrame === false) E.push(`${tag} is a patch: the style fills the whole frame, background included`);
    if (i && (!b.transition || /\b(hard )?cut\b/i.test(b.transition))) E.push(`${tag} needs an animated transition (a tear, a shuffle, a wipe, a fold), not a cut`);
    if (i && b.from !== B[i - 1].to) E.push(`${tag} does not start where the beat before ends`);
  });
  if (B.length && (B[0].from !== 0 || Math.abs(B[B.length - 1].to - c.duration) > 0.05)) E.push('the beats must cover the whole take, 0 to the end');
  return { errors: E, warnings: WARN };
}
function anchorFrames(take, n, out) {
  const pr = probe(take); fs.mkdirSync(out, { recursive: true }); const F = [];
  for (let k = 1; k <= n; k++) { const t = r2(pr.dur * k / (n + 1)), f = path.join(out, `anchor-${k}.png`); const r = ff(['-ss', String(t), '-i', take, '-frames:v', '1', f]); if (r.status === 0) F.push(f); }
  return F;
}

// ---- self-test: the rules on made-up words, the free render and the measure on a tiny made-up take
function selfTest() {
  const fails = [], ok = (c, m) => { if (!c) fails.push(m); };
  const mk = parts => { let t = 0.3; const W = []; for (const [s, gap] of parts) { for (const w of s.split(' ')) { W.push({ word: w, start: r2(t), end: r2(t + 0.28) }); t += 0.34; } t += gap; } return W; };
  const words = mk([['Stop editing like', 0.05], ['this.', 0.35], ['One take is enough', 0.4], ['when the cuts land', 0.3], ['on your breaths.', 0.4], ['Try it today.', 0]]);
  const W = loadWords(words), D = r2(W[W.length - 1].end + 0.5), P = plan(W, D, { blocks: 4 }), R = check(P, W);
  ok(R.errors.length === 0, 'the planner broke its own rules: ' + R.errors.join('; '));
  ok(P.shots[1].at >= OPEN_MIN, 'opening under 0.8 s');
  ok(P.shots[P.shots.length - 1].angle === 'original', 'last cut not back to the original');
  ok(P.shots.slice(1).every(s => !midWord(W, s.at)), 'a cut mid-word');
  ok(loadWords([{ word: 'multi', start: 1, end: 1.2 }, { word: '-angle', start: 1.2, end: 1.5 }]).length === 1, 'hyphen halves not joined');
  ok(loadWords({ transcription: [{ text: ' Hello', offsets: { from: 0, to: 400 } }, { text: '.', offsets: { from: 400, to: 410 } }, { text: ' world', offsets: { from: 500, to: 900 } }] }).map(w => w.w).join('|') === 'Hello.|world', 'whisper.cpp words not read');
  const bad = JSON.parse(JSON.stringify(P)); bad.shots[1].at = 0.5; bad.shots[2].at = W[6].start + 0.1; bad.shots[2].angle = bad.shots[1].angle; bad.shots[bad.shots.length - 1].angle = 'wide'; bad.shots[1].text = 'slow zoom in on her face';
  const RB = check(bad, W).errors.join('\n');
  for (const [re, m] of [[/held 0\.5 s/, 'short opening'], [/mid-word/, 'mid-word cut'], [/too close to the shot before/, 'same framing as the neighbour'], [/return to the original/, 'last cut not original'], [/describes a move/, 'a zoom in an angle']]) ok(re.test(RB), 'check let through: ' + m);
  const long = { kind: 'multicam', duration: D, shots: [{ at: 0, angle: 'original' }, { at: P.shots[1].at, angle: 'punch-in' }, { at: r1(D - 1), angle: 'original' }] };
  ok(/clean boundary inside/.test(check(long, W).errors.join(' ')), 'a 3 s+ hold with a breath inside was let through');
  // supers: density, words spoken, blocked words
  const sup = supersDraft(W, P); ok(sup.length >= 1 && checkSupers(sup, W, D).errors.length === 0, 'drafted supers fail their own check: ' + checkSupers(sup, W, D).errors.join('; '));
  ok(sup.every(s => s.text === s.text.toUpperCase() && s.text.split(' ').length <= 6), 'a super not in caps or too long');
  const pw = mk([['Take these pills', 0.4], ['every single morning', 0]]), PW = loadWords(pw);
  ok(/models often block \(pills\)/.test(checkSupers([{ from: 0, to: 1.4, text: 'THESE PILLS' }], PW, 6).errors.join(' ')), 'a blocked word was not flagged');
  ok(checkSupers([{ from: 0, to: 1.4, text: 'THESE PILLS', keep: true }], PW, 6).errors.length === 0, 'a blocked word the maker kept was still refused');
  ok(/not words spoken/.test(checkSupers([{ from: 0, to: 1.4, text: 'BUY NOW' }], PW, 6).errors.join(' ')), 'an unspoken super was let through');
  ok(/one every/.test(checkSupers([1, 2, 3, 4, 5].map(i => ({ from: 0, to: 9, text: 'TAKE THESE' })), PW, 5).errors.join(' ')), 'supers too dense were let through');
  ok(/covers the face/.test(checkSupers([{ from: 0, to: 1.4, text: 'THESE PILLS', keep: true, box: { x: 0.3, y: 0.3, w: 0.4, h: 0.1 } }], PW, 6, null, { x: 0.35, y: 0.25, w: 0.3, h: 0.25 }).errors.join(' ')), 'a super over the face was let through');
  // collage
  const C = collageBeats(W, D); ok(C.beats.every(b => b.to - b.from >= BEAT_MIN - 1e-9), 'a collage beat under 1.4 s');
  ok(/identity anchor/.test(checkCollage(C).errors.join(' ')), 'a collage with no anchor was let through');
  const C2 = JSON.parse(JSON.stringify(C)); C2.beats[1].transition = 'hard cut'; C2.beats[0].style = 'collage + glitch';
  const CE = checkCollage(C2).errors.join(' '); ok(/animated transition/.test(CE) && /one style/.test(CE), 'a hard cut or two styles in a beat was let through');
  // prompts
  const pm = promptText(P, {}).text; ok(/hard cut/i.test(pm) && !/zoom in|pan to/i.test(pm.replace(/No zoom, pan/, '')), 'the multicam prompt asks for a move');
  const kp = promptText({ ...P, kind: 'kinetic' }, { supers: sup }).text; ok(/whip/i.test(kp) && /Callout: "/.test(kp), 'the kinetic prompt lacks whips or callouts');
  // the free render and the measure, on a 5 s made-up take (skipped without ffmpeg)
  if (!spawnSync('ffmpeg', ['-version']).error) {
    const T = fs.mkdtempSync(path.join(os.tmpdir(), 'multicam test ')), take = path.join(T, 'take.mp4'), out = path.join(T, 'angles.mp4');
    try {
      ff(['-f', 'lavfi', '-i', 'smptebars=s=192x320:r=12:d=5', '-f', 'lavfi', '-i', 'sine=f=220:d=5', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', take]);
      const tp = { kind: 'multicam', duration: 5, shots: [{ at: 0, angle: 'original' }, { at: 1, angle: 'punch-in' }, { at: 2, angle: 'wide' }, { at: 3, angle: 'left' }, { at: 4, angle: 'original' }] };
      ok(/held 0\.6 s/.test(render(take, { ...tp, shots: tp.shots.map(s => s.at === 3 ? { ...s, at: 3.4 } : s) }, out, {}).errors.join(' ')), 'the free render cut a plan that breaks the rules');
      const rr = render(take, tp, out, { whip: true }); const pr = probe(out);
      ok(rr.errors.length === 0 && Math.abs(pr.dur - 5) < 0.2 && pr.audio && pr.w === 192, `the free angles render failed (${pr.w}x${pr.h}, ${pr.dur} s, audio ${pr.audio})`);
      const m = measure(out, JSON.parse(JSON.stringify(tp)), { source: take, out: path.join(T, 'fixed.mp4') });
      ok(m.errors.length === 0, 'measure missed a planned cut: ' + m.rows.join(' '));
      ok(m.warnings.some(w => /720p/.test(w)) && fs.existsSync(path.join(T, 'fixed.mp4')), 'measure did not flag 720p or put the audio back');
    } finally { fs.rmSync(T, { recursive: true, force: true }); }
  }
  if (fails.length) { console.error('multicam self-test FAILED:\n- ' + fails.join('\n- ')); process.exit(1); }
  console.log('multicam self-test: ok (planner rules, check refusals, supers, collage, prompts' + (spawnSync('ffmpeg', ['-version']).error ? '' : ', free render, measure') + ')');
}

// ---- command line
const say = (R, okLine) => { for (const w of R.warnings || []) console.log('WARN ' + w); if (R.errors.length) { console.log('REFUSED:\n- ' + R.errors.join('\n- ')); process.exit(2); } console.log(okLine); };
const save = (f, j) => { fs.writeFileSync(f, JSON.stringify(j, null, 1)); console.log('Wrote ' + f); };
const durationOf = W => +str('duration') || (str('video') ? probe(str('video')).dur : r2(W[W.length - 1].end + 0.5));
const [cmd, ...rest] = pos;
if (cmd === 'test') selfTest();
else if (cmd === 'plan') {
  const W = wordsFrom(rest[0]), P = plan(W, durationOf(W), { blocks: o.blocks, kinetic: !!o.kinetic }), R = check(P, W);
  console.log(report(P, R)); if (str('out')) save(str('out'), P);
  say({ errors: R.errors }, 'Plan passes. Show the maker the cut list and the angles before anything is rendered or generated (one message: the times, the angles, which way).');
} else if (cmd === 'check') {
  const P = readJSON(rest[0]); say(check(P, str('words') ? wordsFrom(str('words')) : null), `Plan passes: ${P.shots.length - 1} cuts.`);
} else if (cmd === 'angles') {
  const [take, pf, out] = rest; if (!take || !pf || !out) throw Error('node scripts/multicam.mjs angles <take.mp4> <plan.json> <out.mp4> [--whip]');
  const face = str('face') ? str('face').split(',').map(Number) : undefined, R = render(take, readJSON(pf), out, { whip: !!o.whip, face });
  say(R, `Wrote ${out}: virtual angles cut from the take, original audio${R.audio === false ? ' (the take has none)' : ' copied untouched'}. Free; no AI.`);
} else if (cmd === 'prompt') {
  const P = readJSON(rest[0]), R = check(P, null); if (R.errors.length) say(R, '');
  const p = promptText(P, { model: str('model') || 'omni', subject: str('subject') || 'the speaker', supers: str('supers') ? readJSON(str('supers')) : [] });
  if (str('out')) { fs.writeFileSync(str('out'), p.text + '\n'); console.log('Wrote ' + str('out')); } else console.log(p.text);
  console.log(`\nFOR: ${p.tool}; upload the take itself, paste the prompt. PRICE FIRST: the tool's own price for ${P.duration} s, then node scripts/spend.mjs <project> --check <price>; nothing is generated without the maker's yes. After: multicam.mjs measure.`);
} else if (cmd === 'measure') {
  const [res, pf] = rest, P = readJSON(pf), m = measure(res, P, { source: str('source'), out: str('out'), threshold: +str('threshold') || 0.06 });
  console.log('CUTS, planned against measured:\n' + m.rows.join('\n')); save(pf.replace(/\.json$/i, '') + '.measured.json', P);
  say(m, 'Every planned cut happened. Time captions and supers to the measured times, not the plan.');
} else if (cmd === 'supers') {
  if (o.check) {
    const L = readJSON(String(o.check)), W = wordsFrom(str('words')), P = str('plan') ? readJSON(str('plan')) : null;
    say(checkSupers(L, W, +(P?.duration || str('duration') || r2(W[W.length - 1].end + 0.5)), str('blocked'), P?.face), `${L.length} supers pass: spoken words, caps, 2 to 6 words, density, blocked words, safe band.`);
  } else {
    const W = wordsFrom(rest[0]), P = readJSON(rest[1]), L = supersDraft(W, P, str('blocked'));
    for (const s of L) console.log(`${s.from.toFixed(1).padStart(5)} s  "${s.text}"${s.blocked.length ? `  BLOCKED WORD: ${s.blocked.join(', ')} (ask the maker: keep, another crop, or camera-only)` : ''}`);
    console.log(`${L.length} supers; other blocks camera-only. Band: words between ${BAND.top * 100} % and ${BAND.bottom * 100} % of the height, left of ${BAND.right * 100} %, never over the face.`);
    if (str('out')) save(str('out'), L);
    if (L.some(s => s.blocked.length)) process.exit(2);
  }
} else if (cmd === 'collage') {
  if (o.check) { const f = String(o.check); say(checkCollage(readJSON(f), path.dirname(path.resolve(f))), 'Collage plan passes: anchor, one style a beat, 1.4 s beats, full frame, animated transitions.'); }
  else {
    const W = wordsFrom(rest[0]), c = collageBeats(W, durationOf(W), { styles: str('styles') ? str('styles').split(',').map(s => s.trim()) : COLLAGE_STYLES });
    for (const b of c.beats) console.log(`${b.from.toFixed(1).padStart(5)}-${b.to.toFixed(1)} s  ${b.style.padEnd(22)} ${b.transition ? 'in by ' + b.transition : 'opening'}  "${b.says}"`);
    console.log('Fill "anchor" from real frames (multicam.mjs anchor), then multicam.mjs collage --check.');
    if (str('out')) save(str('out'), c);
  }
} else if (cmd === 'anchor') {
  const F = anchorFrames(rest[0], +str('n') || 3, str('out') || 'anchor-frames');
  console.log(F.length ? `Wrote ${F.length} frames:\n${F.join('\n')}\nLook at them and write the traits you see (hair, facial hair, glasses, skin tone, clothes) into "anchor".` : 'No frames written.');
} else console.log('node scripts/multicam.mjs plan|check|angles|prompt|measure|supers|collage|anchor|test  (see the top of this file; guides/talking-head-ai.md)');
