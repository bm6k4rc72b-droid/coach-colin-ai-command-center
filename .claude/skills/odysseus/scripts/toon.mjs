// The painted-toon what-if Short (guides/painted-toon.md): the checks the other gates do not make.
//   node scripts/toon.mjs plan shots.json                 the shot list, before anything is drawn (the boxes are as typed, not measured)
//   node scripts/toon.mjs film clip.mp4 [--fps 24]        the rendered clip: flashes, cuts, coloured shadows
//   node scripts/toon.mjs test
// Exit 2 when a rule fails. film needs ffmpeg.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

const sec = (f, fps) => (f / fps).toFixed(2) + ' s';
// The shot list: pace, framing, depth, safe area, faces, impacts. Returns the faults in plain words.
export function checkPlan(p) {
  const out = [], fps = p.fps || 24, n = Math.round(fps * (p.seconds || 0)), shots = p.shots || [];
  if (!n || !shots.length || shots[0].from !== 0) return ['The shot list needs fps, seconds and shots, the first starting at frame 0.'];
  shots.forEach((s, i) => {
    const len = (shots[i + 1]?.from ?? n) - s.from, name = `Shot ${i + 1} (${sec(s.from, fps)})`;
    if (len > 2 * fps) out.push(`${name} is held ${sec(len, fps)}: longer than 2 s. Cut to a new framing.`);
    if (len < fps) out.push(`${name} lasts ${sec(len, fps)}: shorter than 1 s. Give the picture time to read.`);
    if (i && s.size === shots[i - 1].size && s.angle === shots[i - 1].angle) out.push(`${name} has the same framing as the shot before it (${s.size}, ${s.angle}). Change the size or the angle.`);
    if (!i && s.step !== 'hook') out.push(`${name} must be the hook: the most impossible image, on screen in the first 2 s.`);
    if (i && !['bigger', 'closer', 'stranger'].includes(s.step)) out.push(`${name} must say how it tops the last one: bigger, closer or stranger.`);
    if (!s.fg) out.push(`${name} has nothing in front of the subject. Name the blurred thing in front.`);
    if (!s.subject || !s.bg) out.push(`${name} needs a subject and a deep background.`);
    // box = the part that must be read (the face and the action), not the whole body: a coat may run off the bottom
    const b = s.box; if (!Array.isArray(b) || b.length !== 4) out.push(`${name} needs a box round the part that must be read (the face and the action, not the whole body): [left, top, right, bottom] as shares of the frame.`);
    else { if (!s.boxed) out.push(`${name} needs "boxed": the words for what its box is drawn round (the face and the action, not the whole body).`);
      if (b[3] > 0.8) out.push(`${name}: the part that must be read (${s.boxed || 'the box'}) reaches into the bottom 20% (to ${Math.round(b[3] * 100)}%), where captions sit.`);
      if (b[2] > 0.9) out.push(`${name}: the part that must be read (${s.boxed || 'the box'}) touches the right edge (to ${Math.round(b[2] * 100)}%), where the buttons sit.`); }
  });
  const faces = p.faces || [];
  if (new Set(faces.map(f => f.face)).size < 2) out.push('The face never changes. Give it at least two expressions.');
  else faces.forEach((f, i) => { const len = (faces[i + 1]?.from ?? n) - f.from; if (len > 2 * fps) out.push(`The face "${f.face}" is held ${sec(len, fps)}: change it within 2 s.`); });
  const fl = p.flashes || [];
  for (const f of fl) if (!(f.frames >= 2 && f.frames <= 3)) out.push(`The flash at ${sec(f.from, fps)} is ${f.frames} frame${f.frames === 1 ? '' : 's'}: a flash is 2 or 3 frames.`);
  if (fl.some(f => fl.filter(g => g.from >= f.from && g.from < f.from + fps).length > 3)) out.push('More than 3 flashes in one second: never flash over 3 a second.');
  // every hit has its own shake and its own hold: shake and hold are lists (one object still reads as a list of one)
  const list = v => (v == null ? [] : Array.isArray(v) ? v : [v]), shakes = list(p.shake), holds = list(p.hold);
  for (const f of fl) { const end = f.from + (f.frames || 0);
    if (!shakes.some(s => s.frames > 0 && s.from >= f.from && s.from < Math.max(end, f.from + 1))) out.push(`The flash at ${sec(f.from, fps)} has no shake of its own. A hit needs a shake that starts on its flash and fades.`);
    if (!holds.some(h => h.frames > 0 && h.frames <= fps / 2 && h.from >= f.from && h.from <= end + fps / 4)) out.push(`The flash at ${sec(f.from, fps)} has no hold of its own. A hit needs a short hold (under half a second) that starts right after its flash.`); }
  return out;
}
// The rendered clip, as small RGB frames (Float32Array, 0 to 1): flashes, cuts, coloured shadows.
export function checkFilm(frames, fps, w, h) {
  const n = frames.length, px = w * h, faults = [];
  const luma = frames.map(b => { let s = 0; for (let i = 0; i < px; i++) s += 0.299 * b[i * 3] + 0.587 * b[i * 3 + 1] + 0.114 * b[i * 3 + 2]; return s / px; });
  const diff = (a, b) => { let s = 0; for (let i = 0; i < px * 3; i++) s += Math.abs(frames[a][i] - frames[b][i]); return s / (px * 3); };
  // a flash frame is much brighter than the usual frame around it
  const white = luma.map((l, i) => { const near = luma.slice(Math.max(0, i - 9), i + 10).sort((x, y) => x - y); return l > 0.6 && l - near[near.length >> 1] > 0.2; });
  const flashes = []; for (let i = 0; i < n; i++) if (white[i] && !white[i - 1]) { let j = i; while (white[j]) j++; flashes.push({ from: i, frames: j - i }); }
  for (const f of flashes) if (f.frames < 2 || f.frames > 3) faults.push(`The flash at ${sec(f.from, fps)} is ${f.frames} frame${f.frames === 1 ? '' : 's'}: a flash is 2 or 3 frames.`);
  if (flashes.some(f => flashes.filter(g => g.from >= f.from && g.from < f.from + fps).length > 3)) faults.push('More than 3 flashes in one second: never flash over 3 a second.');
  // a cut is a big change between two frames; one hidden under a flash is found by comparing the frames either side of it
  const cuts = [];
  for (let i = 1; i < n; i++) { if (white[i]) continue; let a = i - 1; while (a > 0 && white[a]) a--; if (white[a]) continue; if (diff(a, i) > 0.12) cuts.push(a + 1); }
  [0, ...cuts].forEach((c, i, all) => { const len = (all[i + 1] ?? n) - c; if (len > 2 * fps + 2) faults.push(`The shot at ${sec(c, fps)} is held ${sec(len, fps)}: longer than 2 s. Cut to a new framing.`);
    if (len < fps - 2 && all[i + 1] !== undefined) faults.push(`The shot at ${sec(c, fps)} lasts ${sec(len, fps)}: shorter than 1 s.`); });
  // shadows: the darkest third of each frame should carry a colour, not grey and not black
  let dark = 0, grey = 0, black = 0;
  frames.forEach((b, f) => { if (white[f] || f % 3) return; const ls = []; for (let i = 0; i < px; i++) ls.push(0.299 * b[i * 3] + 0.587 * b[i * 3 + 1] + 0.114 * b[i * 3 + 2]);
    const cut = [...ls].sort((x, y) => x - y)[Math.floor(px / 3)];
    for (let i = 0; i < px; i++) if (ls[i] <= cut) { const r = b[i * 3], g = b[i * 3 + 1], bl = b[i * 3 + 2], mx = Math.max(r, g, bl); dark++; if (mx < 0.06) black++; else if ((mx - Math.min(r, g, bl)) / mx < 0.15) grey++; } });
  const greyShare = dark ? grey / dark : 0, blackShare = dark ? black / dark : 0;
  if (greyShare > 0.4) faults.push(`${Math.round(greyShare * 100)}% of the shadows are grey. Mix a colour into them: plum on warm skin, blue in a cold scene.`);
  if (blackShare > 0.4) faults.push(`${Math.round(blackShare * 100)}% of the shadows are black. Lift them and give them a colour.`);
  return { faults, cuts, flashes, greyShare, blackShare };
}

// ---- self-test: one good piece that must pass untouched, and one planted fault per rule ----
const GOOD = { fps: 24, seconds: 5,
  shots: [{ from: 0, size: 'wide', angle: 'low front', step: 'hook', fg: 'washing line', subject: 'girl and cone under the Moon', bg: 'roofs, crowd, sky', box: [0.2, 0.12, 0.78, 0.74], boxed: 'her face, the raised cone and the Moon' },
    { from: 40, size: 'medium', angle: 'low side', step: 'closer', fg: 'bulbs', subject: 'her gasp', bg: 'city', box: [0.12, 0.14, 0.8, 0.76], boxed: 'her face and the cone' },
    { from: 76, size: 'close', angle: 'low front', step: 'stranger', fg: 'leaves', subject: 'the Moon in the cone', bg: 'crowd', box: [0.1, 0.1, 0.8, 0.78], boxed: 'her face and the Moon in the cone' }],
  faces: [{ from: 0, face: 'wonder' }, { from: 36, face: 'gasp' }, { from: 76, face: 'blink' }, { from: 82, face: 'smile' }],
  flashes: [{ from: 76, frames: 2 }], shake: { from: 76, frames: 14 }, hold: { from: 78, frames: 6 } };
const W = 8, H = 14;
// a tiny clip: three shots of flat colour with blue shadows, and a 2-frame flash on the second cut
function clip(edit = {}) {
  const o = { n: 120, cuts: [40, 76], flash: [[76, 2]], shadow: [0.1, 0.12, 0.35], ...edit }, frames = [];
  for (let f = 0; f < o.n; f++) { const shot = o.cuts.filter(c => c <= f).length, lit = [[0.9, 0.6, 0.2], [0.2, 0.7, 0.6], [0.8, 0.3, 0.5], [0.3, 0.5, 0.9]][shot % 4], white = o.flash.some(([a, k]) => f >= a && f < a + k);
    const b = new Float32Array(W * H * 3); for (let i = 0; i < W * H; i++) { const c = white ? [1, 0.97, 0.86] : i % 2 ? lit : o.shadow; b[i * 3] = c[0]; b[i * 3 + 1] = c[1]; b[i * 3 + 2] = c[2]; } frames.push(b); }
  return frames;
}
function test() {
  let bad = 0; const T = (name, ok) => { console.log((ok ? 'ok   ' : 'FAIL ') + name); if (!ok) bad++; };
  const P = (name, edit, word) => { const p = structuredClone(GOOD); edit(p); const r = checkPlan(p); T('plan: ' + name, r.length > 0 && r.some(x => x.includes(word))); };
  T('plan: the good shot list passes untouched', checkPlan(structuredClone(GOOD)).length === 0);
  P('a shot held 3 s is refused', p => { p.shots.splice(1, 1); }, 'longer than 2 s');
  P('a shot under 1 s is refused', p => { p.shots[1].from = 20; }, 'shorter than 1 s');
  P('the same framing twice running is refused', p => { p.shots[1].size = 'wide'; p.shots[1].angle = 'low front'; }, 'same framing');
  P('a first shot that is not the hook is refused', p => { p.shots[0].step = 'closer'; }, 'hook');
  P('a later shot that is not bigger, closer or stranger is refused', p => { p.shots[2].step = 'same'; }, 'bigger, closer or stranger');
  P('a shot with nothing in front is refused', p => { p.shots[1].fg = ''; }, 'in front');
  P('a box in the bottom 20% is refused', p => { p.shots[2].box[3] = 0.9; }, 'bottom 20%');
  P('a box on the right edge is refused', p => { p.shots[2].box[2] = 0.97; }, 'right edge');
  P('a face that never changes is refused', p => { p.faces = [{ from: 0, face: 'smile' }]; }, 'face');
  P('a 1-frame flash is refused', p => { p.flashes[0].frames = 1; }, '2 or 3 frames');
  P('a 5-frame flash is refused', p => { p.flashes[0].frames = 5; }, '2 or 3 frames');
  P('four flashes in one second are refused', p => { p.flashes = [70, 76, 82, 88].map(from => ({ from, frames: 2 })); }, '3 a second');
  P('a hit with no shake is refused', p => { delete p.shake; }, 'shake');
  P('a hit with no hold is refused', p => { delete p.hold; }, 'hold');
  const two = p => { p.flashes.push({ from: 100, frames: 2 }); };
  T('plan: two hits, each with its own shake and hold (lists), pass', (p => { two(p); p.shake = [p.shake, { from: 100, frames: 10 }]; p.hold = [p.hold, { from: 102, frames: 6 }]; return checkPlan(p).length === 0; })(structuredClone(GOOD)));
  P('a second hit with no shake of its own is refused', p => { two(p); p.hold = [p.hold, { from: 102, frames: 6 }]; }, 'The flash at 4.17 s has no shake');
  P('a second hit with no hold of its own is refused', p => { two(p); p.shake = [p.shake, { from: 100, frames: 10 }]; }, 'The flash at 4.17 s has no hold');
  P('a shake nowhere near the flash is refused', p => { p.shake.from = 0; }, 'The flash at 3.17 s has no shake');
  P('a hold nowhere near the flash is refused', p => { p.hold.from = 0; }, 'The flash at 3.17 s has no hold');
  P('a hold over half a second is refused', p => { p.hold.frames = 20; }, 'has no hold');
  P('a box that does not say what it is round is refused', p => { delete p.shots[1].boxed; }, 'boxed');
  { const r = spawnSync(process.execPath, [process.argv[1], 'plan', '-'], { input: JSON.stringify(GOOD), encoding: 'utf8' });
    T('plan: the PASS line says the safe area is as typed, not measured', r.status === 0 && /as typed/.test(r.stdout) && /not measured/.test(r.stdout) && !/safe area, faces and impacts hold/.test(r.stdout)); }
  const F = (name, edit, word) => { const r = checkFilm(clip(edit), 24, W, H); T('film: ' + name, r.faults.some(x => x.includes(word))); };
  const good = checkFilm(clip(), 24, W, H);
  T('film: the good clip passes untouched, with 2 cuts and 1 flash found', good.faults?.length === 0 && good.cuts?.join() === '40,76' && good.flashes?.length === 1 && good.flashes[0].frames === 2);
  F('a 1-frame flash is refused', { flash: [[76, 1]] }, '2 or 3 frames');
  F('a 6-frame white is refused', { flash: [[76, 6]] }, '2 or 3 frames');
  F('four flashes in one second are refused', { flash: [[70, 2], [76, 2], [82, 2], [88, 2]] }, '3 a second');
  F('a shot held 3.3 s is refused', { cuts: [40] }, 'longer than 2 s');
  F('grey shadows are refused', { shadow: [0.12, 0.12, 0.12] }, 'grey');
  F('black shadows are refused', { shadow: [0.01, 0.01, 0.012] }, 'black');
  console.log(bad ? `${bad} failed` : 'toon self-test passed'); process.exit(bad ? 1 : 0);
}
const [cmd] = process.argv.slice(2);
const [, file, ...rest] = process.argv.slice(2), fpsArg = rest.indexOf('--fps') >= 0 ? +rest[rest.indexOf('--fps') + 1] : 0;
const say = (faults, good) => { if (faults.length) { console.log(faults.map(f => 'FIX  ' + f).join('\n')); process.exit(2); } console.log('PASS ' + good); };
if (cmd === 'test') test();
else if (cmd === 'plan' && file && (file === '-' || fs.existsSync(file))) { const p = JSON.parse(fs.readFileSync(file === '-' ? 0 : file, 'utf8')), hits = (p.flashes || []).length; // "-" reads the plan from stdin
  say(checkPlan(p), `${p.shots.length} shots: pace, framing, depth and faces hold; ${hits ? `${hits === 1 ? 'the 1 hit has' : `each of the ${hits} hits has`} its own shake and hold` : 'no hits planned'}. Safe area: holds for the boxes as typed (the part that must be read, not the whole body); not measured from the picture.`); }
else if (cmd === 'film' && file && fs.existsSync(file)) {
  const w = 54, h = 96, probe = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=r_frame_rate', '-of', 'csv=p=0', file], { encoding: 'utf8' });
  const [a, b] = (probe.stdout || '').trim().split('/').map(Number), fps = fpsArg || (a && b ? a / b : 24);
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', file, '-vf', `scale=${w}:${h}`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 30 });
  if (r.status !== 0 || !r.stdout?.length) { console.error('ffmpeg could not read ' + file + '. Is ffmpeg installed?'); process.exit(1); }
  const frames = []; for (let o = 0; o + w * h * 3 <= r.stdout.length; o += w * h * 3) frames.push(Float32Array.from(r.stdout.subarray(o, o + w * h * 3), v => v / 255));
  const res = checkFilm(frames, fps, w, h);
  console.log(`${frames.length} frames at ${+fps.toFixed(2)} fps. Cuts at ${res.cuts.map(c => sec(c, fps)).join(', ') || 'none'}. Flashes: ${res.flashes.map(f => sec(f.from, fps) + ' x' + f.frames).join(', ') || 'none'}. Shadows: ${Math.round(res.greyShare * 100)}% grey, ${Math.round(res.blackShare * 100)}% black.`);
  say(res.faults, 'flashes, cut pace and shadow colour hold. Not measured here: line widths, floating, depth (worldcheck.mjs), moving frames (flight.mjs).');
}
else { console.error('node scripts/toon.mjs plan shots.json | film clip.mp4 [--fps 24] | test'); process.exit(1); }
