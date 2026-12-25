// Pins (keyframes): what the picture must be at an exact second. Every department's decision lands on a pin: the camera (size,
// angle, lens, where it is), the light, the words or no words, who is where on screen, what each body does, the face (expression,
// eyes, mouth), what the background and objects do, and the sound. A shot is ONE camera move; pins mark its states along that move.
// See guides/pins.md.
//   node scripts/pins.mjs sheet script.txt [--style <slug>] [--fps 30] [--out pins.md]   pins.md to fill: one block per shot, its pins
//       spaced by what the shot is (talk: a pin every 3 s, at least 2; normal: every 1.5 s, at least 3; action: two a second, at least 5)
//   node scripts/pins.mjs check pins.md [--cast <project>/cast]   refuses (exit 2): a blank, pins out of order or outside their shot,
//       too few pins for the kind of shot, more than one camera move in a shot (3 or more move words, or a cut inside it), a shot longer
//       than its kind allows (action 2.5 s, normal 4 s, talk 6 s, model-made 3 s; a Hold: line with the reason allows more),
//       two shots in a row from the same size and angle, dialogue with no mouth on the face line, a name with no character sheet,
//       an After: that points at a later pin
//   node scripts/pins.mjs order pins.md [--out order.json]   the strict order: every shot and pin with its time and frame, stored for
//       the make, edit and finish stages; the edit may not play them in another order
//   node scripts/pins.mjs verify order.json film.mp4 [--edit edit.json] [--tol 2] [--sheet pins-sheet.jpg]
//       measures the delivered film against the order: every planned cut lands within --tol frames, the length matches, the shots
//       play in order (edit.json pieces carry "shot"), and a sheet of the frame at every pin to compare with its lines
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const [cmd, file, ...rest] = process.argv.slice(2);
const opt = k => { const i = rest.indexOf('--' + k); return i >= 0 ? rest[i + 1] : undefined; };
const usage = 'node scripts/pins.mjs sheet script.txt [--style slug] [--out pins.md] | check pins.md [--cast dir] | order pins.md [--out order.json] | verify order.json film.mp4 [--edit edit.json]';
if (!cmd || !file || !fs.existsSync(file)) { console.log(usage); process.exit(1); }

const PIN_FIELDS = ['Camera', 'Light', 'Dialogue', 'Cast', 'Body', 'Face', 'Background', 'Objects', 'Sound'];
const KINDS = { talk: { every: 3, min: 2, max: 6 }, normal: { every: 1.5, min: 3, max: 4 }, action: { every: 0.5, min: 5, max: 2.5 } };
const MOVES = ['push', 'pull', 'pan', 'tilt', 'orbit', 'arc', 'crane', 'boom', 'dolly', 'truck', 'track', 'zoom', 'whip', 'follow', 'rise', 'drop', 'roll', 'handheld', 'drift', 'lock', 'static', 'hold'];
const SIZES = ['ecu', 'cu', 'mcu', 'ms', 'mws', 'mls', 'ws', 'ls', 'ews', 'els', 'ots', 'pov', 'insert', 'macro', 'wide', 'close', 'medium'];
const ANGLES = ['low', 'high', 'eye', 'top', 'overhead', 'dutch', 'profile', 'ground', 'bird', 'worm', 'behind', 'front', 'side'];
const ACTION = /\b(fight|punch|hit|run|runs|chase|fall|falls|fell|crash|explode|explodes|jump|throw|throws|slam|kick|grab|grabs|dodge|shoot|shoots|smash|race|flee|collapse|strike)\b/i;

if (cmd === 'sheet') {
  const fps = +(opt('fps') || 30), shots = []; let cur = null;
  for (let line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    line = line.trim(); if (!line || line.startsWith('#')) continue;
    const ts = line.match(/^\[(\d+):(\d+(?:\.\d+)?)\]/);
    if (/^\[/.test(line) || !cur) shots.push(cur = { at: ts ? +ts[1] * 60 + +ts[2] : null, see: '', hear: '', who: '', shot: '', place: '' });
    line = line.replace(/^(\[[^\]]*\]\s*)+/, '');
    const marks = [...line.matchAll(/\b(SEE|HEAR|WHO|SHOT|AT|TEXT|SOUND|CUT):/gi)];
    if (!marks.length) { cur.hear += (cur.hear ? ' ' : '') + line; continue; }
    if (marks[0].index > 0) cur.hear += ' ' + line.slice(0, marks[0].index).trim();
    marks.forEach((m, j) => { const k = m[1].toLowerCase(), v = line.slice(m.index + m[0].length, marks[j + 1]?.index ?? line.length).trim(); const key = k === 'at' ? 'place' : k; cur[key] = (cur[key] ? cur[key] + ' ' : '') + v; });
  }
  let t = 0; const out = [`# Pins${opt('style') ? ` (style: ${opt('style')})` : ''}`, '', `FPS: ${fps}`, '', 'Fill every [ ]. One camera move per shot. Names in Cast: are the character-sheet names or IDs (cast.mjs). Write a position as name@where (Mara@left third, standing, facing right; Tom@centre, on the floor). Then: node scripts/pins.mjs check pins.md --cast cast', ''];
  shots.forEach((s, i) => {
    const words = (s.hear.match(/\S+/g) || []).length;
    let d = Math.max(1.5, Math.round((words / 2.5 + 0.4) * 10) / 10);
    const next = shots[i + 1]?.at; if (s.at != null && next != null && next > s.at) d = +(next - s.at).toFixed(2);
    const a = s.at != null ? s.at : t; const b = +(a + d).toFixed(2); t = b;
    const kind = ACTION.test(s.see + ' ' + s.shot) ? 'action' : /"/.test(s.hear) || /\b(says|asks|tells|talks|replies)\b/i.test(s.see) ? 'talk' : 'normal';
    const K = KINDS[kind], n = Math.max(K.min, Math.ceil(d / K.every) + 1);
    const id = String(i + 1).padStart(2, '0');
    out.push(`## Shot ${id} | ${a.toFixed(2)}-${b.toFixed(2)} s | ${kind}`, '', `- **Shows**: ${s.see || '[what the viewer sees]'}`, `- **Words**: ${s.hear || 'none'}`, `- **Place**: ${s.place || '[the set, from the location card]'}`, `- **Move**: ${s.shot || '[ONE camera move: start state to end state, e.g. slow push in from MS to MCU]'}`, `- **Made**: [code | 3d | 2d | ai | film]`, '');
    for (let k = 0; k < n; k++) {
      const pt = +(a + (b - a) * k / (n - 1)).toFixed(2);
      out.push(`### Pin ${id}.${k + 1} @ ${pt.toFixed(2)} s (frame ${Math.round(pt * fps)})`, '', ...PIN_FIELDS.map(f => `- **${f}**: ${f === 'Dialogue' && !s.hear ? 'none' : f === 'Cast' && s.who ? s.who.split(/,/).map(x => x.trim() + '@[where, pose, facing]').join('; ') : `[${{ Camera: 'size, angle, lens, where the camera is now', Light: 'key side and colour, fill, rim, practicals', Dialogue: 'the exact words said at this pin and who says them, or none', Cast: 'name@where on screen, pose, facing; one per character', Body: 'what each body does now (weight, hands, walk style)', Face: 'expression, eyes (where they look, blinks), mouth (shape, open, closed)', Background: 'what moves behind (crowd, weather, smoke), or still', Objects: 'what each prop does now, or none', Sound: 'what is heard now (effect, foley, room tone)' }[f]}]`}`), '');
    }
  });
  const o = opt('out') || path.join(path.dirname(file), 'pins.md');
  if (fs.existsSync(o)) { console.error(`${o} is there already; pass --out to write somewhere else.`); process.exit(1); }
  fs.writeFileSync(o, out.join('\n') + '\n'); console.log(`Wrote ${o}: ${shots.length} shots. Fill every [ ], then check it.`);
  process.exit(0);
}

// ---- read pins.md
function read(f) {
  const shots = []; let fps = 30, s = null, p = null;
  for (const line of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
    const fm = line.match(/^FPS:\s*(\d+)/); if (fm) fps = +fm[1];
    const h = line.match(/^## Shot (\S+)\s*\|\s*([\d.]+)\s*-\s*([\d.]+)\s*s\s*\|\s*(\w+)/);
    if (h) { shots.push(s = { id: h[1], a: +h[2], b: +h[3], kind: h[4].toLowerCase(), f: {}, pins: [] }); p = null; continue; }
    const ph = line.match(/^### Pin (\S+)\s*@\s*([\d.]+)\s*s/);
    if (ph && s) { s.pins.push(p = { id: ph[1], t: +ph[2], f: {} }); continue; }
    const fl = line.match(/^- \*\*([^*]+)\*\*:\s*(.*)$/);
    if (fl) (p || s || {}).f && ((p || s).f[fl[1].trim()] = fl[2].trim());
  }
  return { fps, shots };
}
const blank = v => v == null || v === '' || /\[[^\]]*\]/.test(v);
const toks = (v, list) => { const w = (v || '').toLowerCase().match(/[a-z]+/g) || []; return list.filter(x => w.includes(x)); };

if (cmd === 'check' || cmd === 'order') {
  const { fps, shots } = read(file), bad = [], frame = 1 / fps;
  if (!shots.length) { console.log('No shots: blocks start with "## Shot 01 | 0.00-2.40 s | normal".'); process.exit(2); }
  let names = null; const castDir = opt('cast') || path.join(path.dirname(file), 'cast');
  if (fs.existsSync(castDir)) { names = new Set(); for (const f of fs.readdirSync(castDir).filter(x => x.endsWith('.md'))) { const t = fs.readFileSync(path.join(castDir, f), 'utf8'); for (const k of ['Name', 'ID', 'Also called']) { const m = t.match(new RegExp(`^- \\*\\*${k}\\*\\*:\\s*(.*)$`, 'm')); if (m) m[1].split(',').forEach(n => n.trim() && names.add(n.trim().toLowerCase())); } } }
  const allPins = new Map(); let prevEnd = null, prevCam = null;
  shots.forEach((s, si) => {
    const K = KINDS[s.kind]; const tag = `Shot ${s.id}`;
    if (!K) bad.push(`${tag}: kind must be talk, normal or action`);
    if (prevEnd != null && Math.abs(s.a - prevEnd) > frame / 2) bad.push(`${tag}: starts at ${s.a} s but the shot before ends at ${prevEnd} s (a gap or an overlap breaks the order)`);
    prevEnd = s.b; const d = s.b - s.a;
    if (d <= 0) bad.push(`${tag}: ends before it starts`);
    for (const k of ['Shows', 'Move', 'Made', 'Place']) if (blank(s.f[k])) bad.push(`${tag}: ${k} is blank`);
    const mv = toks(s.f.Move, MOVES); if (mv.length >= 3) bad.push(`${tag}: ${mv.length} camera moves (${mv.join(', ')}) in one shot. One shot is one move; split it into shots`);
    if (/\bcut\b/i.test(s.f.Move || '')) bad.push(`${tag}: a cut inside the Move. A cut starts a new shot`);
    if (K) {
      let max = K.max; if (/\bai\b/i.test(s.f.Made || '')) max = Math.min(max, 3);
      if (d > max + frame / 2 && blank(s.f.Hold) ) bad.push(`${tag}: ${d.toFixed(2)} s is longer than a ${s.kind}${/\bai\b/i.test(s.f.Made || '') ? ', model-made' : ''} shot may hold (${max} s). Cut to another angle, or add "- **Hold**: <why this shot must run long>"`);
      const need = Math.max(K.min, Math.ceil(d / K.every) + 1);
      if (s.pins.length < need) bad.push(`${tag}: ${s.pins.length} pins; a ${d.toFixed(1)} s ${s.kind} shot needs at least ${need}`);
    }
    if (!s.pins.length) return;
    if (Math.abs(s.pins[0].t - s.a) > frame) bad.push(`${tag}: the first pin is not at the shot's start (${s.a} s)`);
    if (Math.abs(s.pins.at(-1).t - s.b) > frame) bad.push(`${tag}: the last pin is not at the shot's end (${s.b} s)`);
    let lt = -1, speaks = false;
    for (const p of s.pins) {
      const pt = `Pin ${p.id}`;
      if (p.t <= lt) bad.push(`${pt}: not after the pin before it`); lt = p.t;
      if (p.t < s.a - frame || p.t > s.b + frame) bad.push(`${pt}: ${p.t} s is outside ${tag} (${s.a}-${s.b} s)`);
      for (const k of PIN_FIELDS) if (blank(p.f[k])) bad.push(`${pt}: ${k} is blank`);
      const dl = p.f.Dialogue || ''; if (dl && !/^none\b/i.test(dl)) { speaks = true; if (!/\bmouth\b|\blips?\b|\bA\b|\bO\b|\bM-B-P\b/i.test(p.f.Face || '')) bad.push(`${pt}: words are said but the Face line has no mouth (say the mouth shape for lip sync)`); }
      if (names && p.f.Cast && !/^none\b/i.test(p.f.Cast)) for (const n of p.f.Cast.split(';').map(x => x.split('@')[0].trim()).filter(Boolean)) if (!names.has(n.toLowerCase())) bad.push(`${pt}: "${n}" has no character sheet in ${castDir} (cast.mjs new)`);
      if (p.f.After) for (const r of p.f.After.split(/[,\s]+/).filter(Boolean)) { const q = allPins.get(r); if (!q) bad.push(`${pt}: After ${r}, a pin that does not come before it`); else if (q.t >= p.t) bad.push(`${pt}: After ${r}, but ${r} is later (${q.t} s)`); }
      allPins.set(p.id, p);
    }
    if (s.f.Words && !/^none\b/i.test(s.f.Words) && !speaks && !/narrat|voice.?over|\bvo\b/i.test(s.f.Words + ' ' + (s.pins[0].f.Dialogue || ''))) bad.push(`${tag}: the shot has words but no pin says who says them, or "none (narration)"`);
    const cam = s.pins[0].f.Camera; const key = [toks(cam, SIZES)[0], toks(cam, ANGLES)[0]].join('/');
    if (si && prevCam && key === prevCam && key !== '/') bad.push(`${tag}: same size and angle as the shot before (${key}). A cut needs a new angle or size, or it reads as a jump`);
    prevCam = [toks(s.pins.at(-1).f.Camera, SIZES)[0], toks(s.pins.at(-1).f.Camera, ANGLES)[0]].join('/');
  });
  if (cmd === 'check') {
    const n = shots.reduce((a, s) => a + s.pins.length, 0);
    console.log(`${shots.length} shots, ${n} pins, ${shots.at(-1).b.toFixed(2)} s.`);
    if (bad.length) { bad.slice(0, 60).forEach(b => console.log('  - ' + b)); if (bad.length > 60) console.log(`  ... and ${bad.length - 60} more`); console.log(`${bad.length} problem(s). The pins are the plan every department builds to: fix them before anything is made.`); process.exit(2); }
    console.log('Every pin is filled, in order, and every shot is one move.'); process.exit(0);
  }
  if (bad.length) { console.log(`Fix the pins first (pins.mjs check ${file}): ${bad.length} problem(s).`); process.exit(2); }
  const order = { fps, made: new Date().toISOString().slice(0, 10), source: path.basename(file), seconds: shots.at(-1).b, shots: shots.map((s, i) => ({ n: i + 1, id: s.id, a: s.a, b: s.b, fa: Math.round(s.a * fps), fb: Math.round(s.b * fps), kind: s.kind, move: s.f.Move, pins: s.pins.map(p => ({ id: p.id, t: p.t, frame: Math.round(p.t * fps), ...p.f })) })) };
  const o = opt('out') || path.join(path.dirname(file), 'order.json'); fs.writeFileSync(o, JSON.stringify(order, null, 1));
  console.log(`Wrote ${o}: ${order.shots.length} shots in their order. The make, edit and finish stages play them in this order and no other.`);
  process.exit(0);
}

if (cmd === 'verify') {
  const order = JSON.parse(fs.readFileSync(file, 'utf8')), film = rest.find(a => !a.startsWith('--') && /\.(mp4|mov|webm|mkv)$/i.test(a));
  if (!film || !fs.existsSync(film)) { console.log(usage); process.exit(1); }
  const fps = order.fps || 30, tol = +(opt('tol') || 2), bad = [];
  // cuts, measured: three 16-bin colour histograms of a 36x64 picture, one frame against the next
  const raw = spawnSync('ffmpeg', ['-v', 'error', '-i', film, '-vf', `fps=${fps},scale=36:64:flags=area`, '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-'], { maxBuffer: 1 << 30 }).stdout;
  const n = Math.floor(raw.length / (36 * 64 * 3)), H = [];
  for (let i = 0; i < n; i++) { const h = new Float32Array(48), o = i * 36 * 64 * 3; for (let k = 0; k < 36 * 64 * 3; k += 3) { h[raw[o + k] >> 4]++; h[16 + (raw[o + k + 1] >> 4)]++; h[32 + (raw[o + k + 2] >> 4)]++; } H.push(h.map(v => v / (36 * 64))); }
  const d = H.map((h, i) => i ? h.reduce((s, v, k) => s + Math.abs(v - H[i - 1][k]), 0) : 0);
  const med = [...d].sort((a, b) => a - b)[Math.floor(d.length / 2)] || 0;
  const cuts = []; d.forEach((v, i) => { if (i && v > Math.max(0.5, med * 6) && v >= (d[i - 1] || 0) && v >= (d[i + 1] || 0)) cuts.push(i); });
  const filmSec = n / fps;
  if (Math.abs(filmSec - order.seconds) > tol / fps) bad.push(`length ${filmSec.toFixed(2)} s, the plan is ${order.seconds.toFixed(2)} s (${Math.round((filmSec - order.seconds) * fps)} frames off)`);
  const errs = [];
  for (const s of order.shots.slice(1)) {
    const joined = /dissolve|continuous|match|wipe|no cut/i.test(s.move || '');
    const near = cuts.reduce((b, c) => Math.abs(c - s.fa) < Math.abs(b - s.fa) ? c : b, -1e9);
    const off = near - s.fa; if (!joined) errs.push(Math.abs(off));
    if (!joined && Math.abs(off) > tol) bad.push(`shot ${s.id} should start at frame ${s.fa} (${s.a.toFixed(2)} s); the nearest cut is ${Math.abs(off) > fps * 2 ? 'nowhere near' : `${off > 0 ? off + ' frames late' : -off + ' frames early'}`}`);
  }
  const extra = cuts.filter(c => !order.shots.some(s => Math.abs(c - s.fa) <= tol));
  if (extra.length) bad.push(`${extra.length} cut(s) the plan does not have, at ${extra.slice(0, 8).map(c => (c / fps).toFixed(2) + ' s').join(', ')}`);
  if (opt('edit') && fs.existsSync(opt('edit'))) {
    const seq = (JSON.parse(fs.readFileSync(opt('edit'), 'utf8')).pieces || []).map(p => p.shot).filter(Boolean);
    const pos = id => order.shots.findIndex(s => s.id === String(id) || s.n === +id);
    seq.forEach((id, i) => { if (i && pos(id) < pos(seq[i - 1])) bad.push(`edit list plays shot ${id} after shot ${seq[i - 1]}: out of order`); if (pos(id) < 0) bad.push(`edit list has shot ${id}, which is not in the order`); });
  }
  const pinsAll = order.shots.flatMap(s => s.pins.map(p => ({ ...p, shot: s.id })));
  const sheet = opt('sheet') || film.replace(/\.[^.]+$/, '') + '.pins.jpg';
  const sel = pinsAll.map(p => `eq(n\\,${Math.min(n - 1, p.frame)})`).join('+');
  const cols = Math.min(6, pinsAll.length), rows = Math.ceil(pinsAll.length / cols);
  spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', film, '-vf', `fps=${fps},select='${sel}',scale=240:-2,tile=${cols}x${rows}`, '-frames:v', '1', '-vsync', 'vfr', sheet]);
  const mean = errs.length ? errs.reduce((a, b) => a + b, 0) / errs.length : 0;
  console.log(`${film}: ${filmSec.toFixed(2)} s, ${cuts.length} cuts found, ${order.shots.length} shots planned. Cut timing: mean ${mean.toFixed(1)} frames off, worst ${errs.length ? Math.max(...errs) : 0}.`);
  console.log(`Pin sheet: ${sheet} (pins left to right, top to bottom: ${pinsAll.map(p => p.id).join(', ')}). Compare each frame with its pin's lines.`);
  if (bad.length) { bad.forEach(b => console.log('  - ' + b)); console.log('The film does not follow the order. Retime with fit.mjs (real frames only) or re-cut; never reorder to make it fit.'); process.exit(2); }
  console.log('Every cut lands within ' + tol + ' frames, in order.'); process.exit(0);
}
console.log(usage); process.exit(1);
