// node scripts/rigcheck.mjs test
// node scripts/rigcheck.mjs feet contacts.json
// node scripts/rigcheck.mjs camera path.json
// node scripts/rigcheck.mjs head heads.json
// node scripts/rigcheck.mjs swap a.json b.json
// node scripts/rigcheck.mjs brief brief.json
// node scripts/rigcheck.mjs story story.md
// node scripts/rigcheck.mjs chain script.txt [--seconds 60]
// Pre-render and contact checks taken as measurements, not as a second engine:
//   FEET    a planted foot stays on its spot ON THE GROUND: slip under 2 px on screen. While the camera moves the ground crosses
//           the screen, so each contact gives heel and toe AND where their two ground spots are on screen that frame
//           ("ground": { "heel": [x, y], "toe": [x, y] }; one shared point would read a push-in as a slip); a locked camera is said ("camera": "locked").
//           With "frame": [width, height] a contact whose heel and toe are both outside the picture is counted apart, not measured.
//           A foot that sits still on screen while the ground moves under it is the slide this check is for.
//   CAMERA  on the camera path before render: no frame may sit off the line its four neighbours draw.
//           jerk: the position is off by under 5 % of the shot's biggest one-frame step; rotation: the aim (and roll) is off by under 0.1 deg.
//           A position spike that turns the aim point by under 0.01 deg (about half a pixel) is not counted. A planned shake is named, with why.
//   HEAD    head WIDTH against head HEIGHT, inside a target band (never two widths: a stretched face can grow both widths and still pass)
//   SWAP    same scene, new character: feet land on the same spots (same contacts, under 2 px; the new character may have a new name)
//   BRIEF   hardest shot: start, follow, where the camera is on each key word (in time order), end frame, one visible test
//   STORY   optional eight-beat comedy shape: eight numbered beats in order, "wait, what?" on beat 7, beat 8 calls back beat 1
//   CHAIN   optional second-person chain story ("If you ..."): opens on "If", says "you", one turn (so, but, then, now, until ...) for every
//           60 words, no sentence over 12 words, a closing sentence of five words or fewer that asks for nothing; with --seconds, a pace between 3.8 and 4.2 words a second.
//           Numbers from a study of two diorama story reels (guides/style-kits.md); ideas only, this check is new code.
// pathcheck.mjs and motioncheck.mjs still own the finished picture. This script owns the rig and the path.
// Exit 2 when a check fails. Practices from nocodehack/animation-engine (Apache-2.0); this file is new code.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SLIP = 2, JERK = 5, ROT = 0.1, SEEN = 0.01;
const argv = process.argv.slice(2);
const cmd = argv[0];

const readJson = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const hypot = (...v) => Math.hypot(...v);
const DEG = 180 / Math.PI;
const nums = (v, n) => Array.isArray(v) && v.length >= n && v.slice(0, n).every(Number.isFinite);
const said = s => typeof s === 'string' && s.trim().length > 0;
const fail = (ok, lines) => { for (const l of lines) console.log(l); process.exitCode = ok ? 0 : 2; };

// One list per planted stretch of one foot. A new stretch starts after a lifted row, on a new plant number,
// or (no plant numbers typed) after a gap in the frames.
function plantsOf(rows) {
  const by = new Map();
  for (const r of rows) { const k = `${r.actor || ''}|${r.side || ''}`; if (!by.has(k)) by.set(k, []); by.get(k).push(r); }
  const plants = [];
  for (const list of by.values()) {
    list.sort((a, b) => a.frame - b.frame);
    let cur = null, last = null;
    for (const r of list) {
      if (r.planted === false) { cur = null; continue; }
      const fresh = !cur || (r.plant != null || last.plant != null ? r.plant !== last.plant : r.frame !== last.frame + 1);
      if (fresh) plants.push(cur = []);
      cur.push(r); last = r;
    }
  }
  return plants;
}

function feetOf(data) {
  const rows = data.contacts || data;
  if (!Array.isArray(rows) || !rows.length) return { ok: false, lines: ['FEET FAIL  no contacts'] };
  const locked = data.camera === 'locked';
  const on = rows.filter(r => r.planted !== false);
  if (!on.length) return { ok: false, lines: ['FEET FAIL  no planted foot in the file: nothing was measured'] };
  const who = r => `frame ${r.frame}${r.actor ? ', ' + r.actor : ''}${r.side ? ' ' + r.side : ''}`;
  for (const r of on) {
    if (!Number.isFinite(r.frame) || !nums(r.heel, 2) || !nums(r.toe, 2)) return { ok: false, lines: [`FEET FAIL  ${who(r)}: needs frame, heel [x, y] and toe [x, y] in screen px`] };
    if (r.ground != null && !(nums(r.ground.heel, 2) && nums(r.ground.toe, 2))) return { ok: false, lines: [`FEET FAIL  ${who(r)}: ground must be { "heel": [x, y], "toe": [x, y] } in screen px: the two spots on the ground where the heel and the toe first touched, as seen that frame (one shared point would read a push-in as a slip)`] };
    if (r.ground == null && !locked) return { ok: false, lines: [`FEET FAIL  ${who(r)}: no ground point, and the file does not say "camera": "locked". Give each contact "ground": { "heel": [x, y], "toe": [x, y] } (where the two spots it first touched are on screen that frame); a foot is planted on the ground, not on the screen`] };
  }
  const size = nums(data.frame, 2) ? data.frame : null;
  const inPic = p => !size || (p[0] >= 0 && p[0] <= size[0] && p[1] >= 0 && p[1] <= size[1]);
  const plants = plantsOf(rows);
  let peak = 0, at = null, held = 0, n = 0, off = 0; const over = [];
  for (const list of plants) {
    const rel = (r, k) => r.ground ? [r[k][0] - r.ground[k][0], r[k][1] - r.ground[k][1]] : r[k];
    const h0 = rel(list[0], 'heel'), t0 = rel(list[0], 'toe');
    let top = 0, topAt = null;
    for (let i = 0; i < list.length; i++) {
      const r = list[i], h = rel(r, 'heel'), t = rel(r, 'toe');
      if (!inPic(r.heel) && !inPic(r.toe)) { off++; continue; }
      const slip = Math.max(hypot(h[0] - h0[0], h[1] - h0[1]), hypot(t[0] - t0[0], t[1] - t0[1]));
      if (slip > top) { top = slip; topAt = r; }
      n++;
      if (i && list[i - 1].frame === r.frame - 1) held++;
    }
    if (top > peak) { peak = top; at = topAt; }
    if (top >= SLIP) over.push(`  ${list[0].actor || ''} ${list[0].side || ''} frames ${list[0].frame}-${list[list.length - 1].frame}: ${top.toFixed(3)} px at frame ${topAt.frame}`);
  }
  const seen = off ? `, ${off} off screen and not measured` : '';
  if (!n && off) return { ok: true, lines: [`FEET PASS  no planted foot is in the picture (${off} samples off screen, frame ${size[0]}x${size[1]}): nothing can slip on screen, and nothing was measured`] };
  if (!held) return { ok: false, lines: [`FEET FAIL  ${n} samples${seen}, but no foot is held for two frames running: nothing was measured`] };
  const ok = peak < SLIP;
  return { ok, peak, held, n, lines: [`FEET ${ok ? 'PASS' : 'FAIL'}  ${plants.length} plant${plants.length === 1 ? '' : 's'}, ${n} samples, ${held} held, max ${peak.toFixed(3)} px${at ? ` at ${who(at)}` : ''} (limit ${SLIP}), ${locked ? 'camera locked' : 'against the ground spots'}${seen}`, ...over.slice(0, 8)] };
}

// Where frame i should be, read off its four neighbours (a cubic through i-2, i-1, i+1, i+2). A smooth move lands on it.
const between = (a, b, c, d) => a.map((_, k) => (-a[k] + 4 * b[k] + 4 * c[k] - d[k]) / 6);

function cameraOf(data) {
  const shots = data.shots || [{ name: data.name || 'shot', frames: data.frames, planned: data.planned }];
  const lines = []; let ok = true;
  const no = (name, why) => { ok = false; lines.push(`CAMERA FAIL  ${name}: ${why}`); };
  for (const shot of shots) {
    const fr = shot.frames || [], name = shot.name || 'shot', n = fr.length;
    if (n < 5) { no(name, 'need 5+ frames'); continue; }
    const badEye = fr.findIndex(f => !f || !nums(f.eye, 3));
    if (badEye >= 0) { no(name, `frame ${badEye} has no eye [x, y, z]`); continue; }
    const out = new Array(n).fill(false); let badPlan = '';
    for (const p of shot.planned || []) {
      if (!Number.isFinite(p.from) || !Number.isFinite(p.to) || p.to < p.from) badPlan = 'planned frames need from and to (frame numbers inside the shot)';
      else if (!said(p.why)) badPlan = `planned frames ${p.from}-${p.to} have no "why"`;
      else for (let i = Math.max(0, p.from); i <= Math.min(n - 1, p.to); i++) out[i] = true;
    }
    if (badPlan) { no(name, badPlan); continue; }
    const left = out.filter(Boolean).length;
    const pos = fr.map(f => f.eye.slice(0, 3));
    const aim = fr.map(f => { const d = f.look || f.target || f.lookAt; return nums(d, 3) ? [d[0] - f.eye[0], d[1] - f.eye[1], d[2] - f.eye[2]] : null; });
    // the turn is read off the aim point: without one nothing was measured, and "rotation ok" would be a lie (a made-up straight-ahead aim never turns)
    const noAim = aim.findIndex(v => !v);
    if (aim.every(v => !v)) { no(name, 'rotation not measured: no frame has an aim point. Give every frame "look": [x, y, z] (the point the camera looks at; "target" or "lookAt" also read). A rot / rotation / quaternion is not read: write out the aim point instead (in three.js: eye + camera.getWorldDirection())'); continue; }
    if (noAim >= 0) { no(name, `rotation not measured: frame ${noAim} has no look [x, y, z] (the point the camera looks at)`); continue; }
    const dir = aim.map(v => { const L = hypot(...v) || 1; return v.map(x => x / L); });
    const rolls = fr.every(f => Number.isFinite(f.roll)) ? fr.map(f => [f.roll]) : null;
    let peakStep = 0;
    for (let i = 1; i < n; i++) if (!out[i] && !out[i - 1]) peakStep = Math.max(peakStep, hypot(pos[i][0] - pos[i - 1][0], pos[i][1] - pos[i - 1][1], pos[i][2] - pos[i - 1][2]));
    let jerk = 0, jerkAt = -1, rot = 0, rotAt = -1, measured = 0;
    for (let i = 2; i < n - 2; i++) {
      if (out[i - 2] || out[i - 1] || out[i] || out[i + 1] || out[i + 2]) continue;
      measured++;
      const p = between(pos[i - 2], pos[i - 1], pos[i + 1], pos[i + 2]);
      const off = hypot(pos[i][0] - p[0], pos[i][1] - p[1], pos[i][2] - p[2]);
      const seen = aim[i] ? Math.atan2(off, hypot(...aim[i])) * DEG >= SEEN : off > 0;
      const pct = peakStep > 0 && seen ? 100 * off / peakStep : 0;
      if (pct > jerk) { jerk = pct; jerkAt = i; }
      const q = between(dir[i - 2], dir[i - 1], dir[i + 1], dir[i + 2]), L = hypot(...q) || 1;
      let turn = Math.acos(Math.max(-1, Math.min(1, (q[0] * dir[i][0] + q[1] * dir[i][1] + q[2] * dir[i][2]) / L))) * DEG;
      if (rolls) turn = Math.max(turn, Math.abs(rolls[i][0] - between(rolls[i - 2], rolls[i - 1], rolls[i + 1], rolls[i + 2])[0]));
      if (turn > rot) { rot = turn; rotAt = i; }
    }
    if (!measured) { no(name, `nothing left to measure (${left} of ${n} frames are planned)`); continue; }
    const jOk = jerk < JERK, rOk = rot < ROT, pass = jOk && rOk;
    if (!pass) ok = false;
    lines.push(`CAMERA ${pass ? 'PASS' : 'FAIL'}  ${name}  jerk ${jOk ? 'ok' : 'FAIL'} ${jerk.toFixed(3)}% of the biggest step${jerkAt >= 0 ? ` at frame ${jerkAt}` : ''} (limit ${JERK})  rotation ${rOk ? 'ok' : 'FAIL'} ${rot.toFixed(4)} deg${rotAt >= 0 ? ` at frame ${rotAt}` : ''} (limit ${ROT})  ${measured} frames measured${left ? `, ${left} planned frames left out` : ''}`);
  }
  return { ok, lines };
}

function headOf(data) {
  const heads = data.heads || data;
  if (!Array.isArray(heads) || !heads.length) return { ok: false, lines: ['HEAD FAIL  no heads'] };
  const lines = []; let ok = true;
  for (const h of heads) {
    const name = h.name || 'head';
    if (h.widthA != null && h.widthB != null && h.height == null) {
      ok = false; lines.push(`HEAD FAIL  ${name}: two widths, no height`); continue;
    }
    const w = +h.width, ht = +h.height;
    if (!(w > 0 && ht > 0)) { ok = false; lines.push(`HEAD FAIL  ${name}: need width and height`); continue; }
    const ratio = w / ht, band = h.band || data.band;
    if (!(nums(band, 2) && band[0] > 0 && band[0] <= band[1])) {
      ok = false; lines.push(`HEAD FAIL  ${name}: ${w}/${ht} = ${ratio.toFixed(4)}, but no target band [lo, hi] (measure width/height on the approved character sheet); without one any stretch would pass`); continue;
    }
    const pass = ratio >= band[0] && ratio <= band[1];
    if (!pass) ok = false;
    lines.push(`HEAD ${pass ? 'PASS' : 'FAIL'}  ${name}  ${w}/${ht} = ${ratio.toFixed(4)}, target ${band[0]}-${band[1]}`);
  }
  return { ok, lines };
}

function swapOf(a, b) {
  const A = feetOf(a), B = feetOf(b);
  if (!A.ok || !B.ok) return { ok: false, lines: [...A.lines, ...B.lines, 'SWAP FAIL  a variant already slips'] };
  // the new character may carry a new name: actors are matched by the order they first appear in
  const keyed = d => {
    const order = [], m = new Map();
    for (const r of (d.contacts || d).filter(r => r.planted !== false)) {
      const who = r.actor || ''; if (!order.includes(who)) order.push(who);
      m.set(`${r.frame}|${order.indexOf(who)}|${r.side || ''}`, r);
    }
    return m;
  };
  const mapA = keyed(a), mapB = keyed(b);
  const same = mapA.size === mapB.size && [...mapA.keys()].every(k => mapB.has(k));
  let peak = 0, at = null;
  if (same) for (const [k, r] of mapA) {
    const s = mapB.get(k), off = Math.max(hypot(r.heel[0] - s.heel[0], r.heel[1] - s.heel[1]), hypot(r.toe[0] - s.toe[0], r.toe[1] - s.toe[1]));
    if (off > peak) { peak = off; at = r; }
  }
  const ok = same && peak < SLIP;
  return { ok, lines: [`SWAP ${ok ? 'PASS' : 'FAIL'}  same contacts=${same}, max ${peak.toFixed(3)} px${at ? ` at frame ${at.frame}` : ''} (limit ${SLIP})`] };
}

function briefOf(data) {
  const miss = ['start', 'follow', 'end', 'test'].filter(k => !said(data[k]));
  const keys = Array.isArray(data.keys) ? data.keys : [];
  if (!keys.length) miss.push('keys');
  for (const [i, k] of keys.entries()) {
    if (!k || !said(k.word) || !Number.isFinite(k.t) || k.t < 0 || !said(k.where)) miss.push(`keys[${i}]`);
  }
  if (keys.some((k, i) => i && Number.isFinite(k?.t) && Number.isFinite(keys[i - 1]?.t) && k.t < keys[i - 1].t)) miss.push('keys in time order');
  const ok = !miss.length;
  return { ok, lines: [`BRIEF ${ok ? 'PASS' : 'FAIL'}  ${ok ? `start, follow, ${keys.length} key word${keys.length === 1 ? '' : 's'} in time order, end, test` : 'missing ' + miss.join(', ')}`] };
}

// The eight beats, in order. Only what can be counted is checked; whether a beat does its job is the writer's and the reader's call.
const BEATS = ['a crazy act that is secretly smart', 'the stakes', "the doubter's joke", 'a rival who looks smarter', 'escalation', 'the disaster', '"wait, what?" and the real mechanism with an everyday object', 'the callback'];
const DULL = new Set('that this with from they them their there then than what wait have will your into still just when were been because about after before every would could should which while where these those very much more most some only also over under does'.split(' '));
function storyOf(text) {
  const found = [...text.matchAll(/^\s*(\d+)[\).:-]?\s+(\S.*)$/gm)].map(m => ({ n: +m[1], line: m[2].trim() }));
  const faults = [];
  const want = found.map(b => b.n).join(',');
  if (found.length > 8 || (found.length && want !== found.map((_, i) => i + 1).join(','))) faults.push(`the beats are not numbered 1 to 8 in order (found ${want})`);
  for (let i = 0; i < 8; i++) {
    const b = found[i];
    if (!b) { faults.push(`beat ${i + 1} is missing (${BEATS[i]})`); break; }
    if (b.line.split(/\s+/).length < 4) faults.push(`beat ${i + 1} is under four words (${BEATS[i]}): "${b.line}"`);
  }
  let back = '';
  if (found.length >= 8) {
    if (!/wait,?\s*what/i.test(found[6].line)) faults.push('beat 7 has no "wait, what?"');
    const words = s => new Set((s.toLowerCase().match(/[a-z']{4,}/g) || []).filter(x => !DULL.has(x)));
    const first = words(found[0].line);
    back = [...words(found[7].line)].find(x => first.has(x)) || '';
    if (!back) faults.push('beat 8 does not call back: it shares no word of four letters or more with beat 1');
  }
  const ok = !faults.length;
  return { ok, lines: [ok ? `STORY PASS  eight beats in order, "wait, what?" on beat 7, beat 8 calls back "${back}". Not judged: whether each beat does its job (${BEATS.slice(0, 6).join('; ')})` : 'STORY FAIL  ' + faults.join('; ')] };
}

// The chain story: only what can be counted. A turn is a sentence that starts on a word that hands the story on.
const TURNS = /^(so|but|then|now|until|except|meanwhile|which means|and that is how|the problem is|by morning|so the next day)\b/i;
function chainOf(text, seconds) {
  const sentences = text.replace(/\s+/g, ' ').trim().split(/(?<=[.!?]["')\]]?)\s+/).filter(x => /[a-z]/i.test(x));
  const count = x => (x.match(/[A-Za-z0-9][A-Za-z0-9'’-]*/g) || []).length;
  const words = count(text), faults = [];
  if (!sentences.length) return { ok: false, lines: ['CHAIN FAIL  no sentences found'] };
  if (!/^["'“]?if\b/i.test(sentences[0])) faults.push(`it does not open on "If ...": the first line is "${sentences[0].slice(0, 60)}"`);
  const you = (text.match(/\byou(r|rs)?\b/gi) || []).length;
  if (you < 2) faults.push('it does not say "you": the viewer is the one who acts in this shape');
  const turns = sentences.filter(x => TURNS.test(x.replace(/^["'“]/, ''))).length, need = Math.max(1, Math.floor(words / 60));
  if (turns < need) faults.push(`${turns} turn${turns === 1 ? '' : 's'} for ${words} words (it needs ${need}): a turn is a sentence that starts with so, but, then, now, until, except, meanwhile`);
  const long = sentences.filter(x => count(x) > 12);
  if (long.length) faults.push(`${long.length} sentence${long.length === 1 ? ' runs' : 's run'} past 12 words; break at "but" or "so": "${long[0].slice(0, 70)}"`);
  const last = sentences[sentences.length - 1];
  if (count(last) >= 6) faults.push(`the last line is ${count(last)} words (under six lands it): "${last.slice(0, 70)}"`);
  if (/\b(follow|subscribe|like and|share this|link in|comment below)\b/i.test(sentences.slice(-2).join(' '))) faults.push('the ending asks for something (a follow, a like, a link): end on the story');
  const pace = seconds > 0 ? words / seconds : 0;
  if (seconds > 0 && (pace < 3.8 || pace > 4.2)) faults.push(`${words} words in ${seconds} s is ${pace.toFixed(1)} words a second (this shape runs between 3.8 and 4.2: about ${Math.round(seconds * 4)} words)`);
  const ok = !faults.length;
  return { ok, lines: [ok ? `CHAIN PASS  ${words} words${seconds > 0 ? ` at ${pace.toFixed(1)} a second` : ` (about ${Math.round(words / 4)} s at 4 words a second)`}, ${turns} turns, last line "${last}". Not judged: whether each turn causes the next, the tense, and whether every line can be shown.` : 'CHAIN FAIL  ' + faults.join('; ')] };
}

function runFile(kind, file, file2) {
  if (!file || !fs.existsSync(file)) { console.error('usage: node scripts/rigcheck.mjs ' + kind + ' <file>'); process.exit(1); }
  let r;
  if (kind === 'story') r = storyOf(fs.readFileSync(file, 'utf8'));
  else if (kind === 'chain') { const i = argv.indexOf('--seconds'); r = chainOf(fs.readFileSync(file, 'utf8'), i > 0 ? +argv[i + 1] : 0); }
  else if (kind === 'swap') {
    if (!file2 || !fs.existsSync(file2)) { console.error('usage: node scripts/rigcheck.mjs swap a.json b.json'); process.exit(1); }
    r = swapOf(readJson(file), readJson(file2));
  } else {
    const data = readJson(file);
    r = kind === 'feet' ? feetOf(data) : kind === 'camera' ? cameraOf(data) : kind === 'head' ? headOf(data) : briefOf(data);
  }
  fail(r.ok, r.lines);
}

function selfTest() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'rigcheck test ')), self = fileURLToPath(import.meta.url), bad = [];
  let count = 0;
  const w = (n, o) => { const f = path.join(d, n); fs.writeFileSync(f, typeof o === 'string' ? o : JSON.stringify(o)); return f; };
  const run = (...a) => { const q = spawnSync(process.execPath, [self, ...a], { encoding: 'utf8' }); return { code: q.status, out: (q.stdout || '') + (q.stderr || '') }; };
  // one case: the command, the exit code it must give, the text it must print, and the name of the case
  const want = (name, code, re, ...a) => { count++; const r = run(...a); if (!(r.code === code && re.test(r.out))) bad.push(`${name} (wanted exit ${code} and ${re}):\n${r.out}`); };
  try {
    // ---- FEET ----
    const foot = (f, x, extra = {}) => ({ frame: f, actor: 'hero', side: 'L', heel: [x, 800], toe: [x + 12, 800], ...extra });
    const still = Array.from({ length: 8 }, (_, f) => foot(f, 100));
    want('feet: a planted foot that stays put under a locked camera passes', 0, /FEET PASS/, 'feet', w('feet-ok.json', { camera: 'locked', contacts: still }));
    want('feet: a 4 px planted-foot slip fails', 2, /FEET FAIL.*4\.000 px/, 'feet', w('feet-slip.json', { camera: 'locked', contacts: still.map((r, i) => i < 4 ? r : foot(i, 104)) }));
    want('feet: a heel that stays while the toe swings 5 px (the foot pivots) fails', 2, /FEET FAIL.*5\.000 px/, 'feet',
      w('feet-pivot.json', { camera: 'locked', contacts: still.map((r, i) => i < 4 ? r : { ...r, toe: [112, 805] }) }));
    // the camera pans 10 px a frame: the ground spot and a planted foot both cross the screen together
    want('feet: a foot that stays on its ground spot while the camera pans passes', 0, /FEET PASS/, 'feet',
      w('feet-pan-ok.json', { contacts: still.map((r, f) => foot(f, 100 + f * 10, { ground: { heel: [100 + f * 10, 800], toe: [112 + f * 10, 800] } })) }));
    want('feet: a foot that rides with the panning camera (still on screen, sliding on the ground) fails', 2, /FEET FAIL.*70\.000 px/, 'feet',
      w('feet-pan-slide.json', { contacts: still.map((r, f) => foot(f, 100, { ground: { heel: [100 + f * 10, 800], toe: [112 + f * 10, 800] } })) }));
    want('feet: no ground point and no word on the camera is refused, not guessed', 2, /FEET FAIL.*ground/, 'feet', w('feet-unsaid.json', { contacts: still }));
    want('feet: a file with no planted foot is refused', 2, /FEET FAIL.*no planted foot/, 'feet',
      w('feet-none.json', { camera: 'locked', contacts: still.map(r => ({ ...r, planted: false })) }));
    // the camera pushes in: a planted foot grows on screen round its heel (12 px long, then 26). Against two ground spots it has not moved.
    want('feet: a planted foot that only grows on screen as the camera pushes in passes', 0, /FEET PASS/, 'feet',
      w('feet-push.json', { contacts: still.map((r, f) => ({ ...r, toe: [112 + f * 2, 800], ground: { heel: [100, 800], toe: [112 + f * 2, 800] } })) }));
    want('feet: one shared ground point is refused (a push-in would read as a slip)', 2, /FEET FAIL.*heel.*toe/, 'feet',
      w('feet-onepoint.json', { contacts: still.map(r => ({ ...r, ground: [100, 800] })) }));
    const low = still.map((r, i) => ({ ...r, heel: [i < 4 ? 100 : 104, 2000], toe: [i < 4 ? 112 : 116, 2000] }));
    want('feet: a slip below the bottom of the picture is said to be off screen, not measured, and does not fail', 0, /FEET PASS.*no planted foot is in the picture.*8 samples off screen/, 'feet',
      w('feet-off.json', { camera: 'locked', frame: [1080, 1920], contacts: low }));
    want('feet: the same slip with no picture size given fails', 2, /FEET FAIL.*4\.000 px/, 'feet', w('feet-off-unsaid.json', { camera: 'locked', contacts: low }));
    want('feet: a slip inside the picture fails, and the line names the plant', 2, /FEET FAIL[^]*hero L frames 0-7: 4\.000 px at frame 4/, 'feet',
      w('feet-in.json', { camera: 'locked', frame: [1080, 1920], contacts: still.map((r, i) => i < 4 ? r : foot(i, 104)) }));
    // a walk: two steps of the same foot on two spots, lifted in between, no plant numbers typed
    const walk = [0, 1, 2, 3].map(f => foot(f, 100)).concat([4, 5].map(f => foot(f, 130, { planted: false })), [6, 7, 8, 9].map(f => foot(f, 160)));
    want('feet: two steps of one foot on two spots (lifted between, no plant numbers) pass', 0, /FEET PASS.*2 plants/, 'feet', w('feet-walk.json', { camera: 'locked', contacts: walk }));
    want('feet: the same walk with the lifted frames left out of the file passes', 0, /FEET PASS.*2 plants/, 'feet',
      w('feet-walk-gap.json', { camera: 'locked', contacts: walk.filter(r => r.planted !== false) }));
    want('feet: two steps typed with the same plant number, lifted between, are still two plants', 0, /FEET PASS.*2 plants/, 'feet',
      w('feet-walk-same.json', { camera: 'locked', contacts: [0, 1, 2, 3].map(f => foot(f, 100, { plant: 1 })).concat([foot(4, 130, { plant: 1, planted: false })], [5, 6, 7, 8].map(f => foot(f, 160, { plant: 1 }))) }));
    want('feet: a slip inside the second step of the walk fails', 2, /FEET FAIL.*3\.000 px.*frame 9/, 'feet',
      w('feet-walk-slip.json', { camera: 'locked', contacts: walk.map(r => r.frame === 9 ? foot(9, 163) : r) }));

    // ---- CAMERA ----
    const ss = t => t * t * (3 - 2 * t), cl = t => Math.min(1, Math.max(0, t));
    const path = (n, fn, extra = {}) => ({ fps: 24, frames: Array.from({ length: n }, (_, i) => fn(i)), ...extra });
    const eased = i => { const t = ss(cl((i - 24) / 47)); return { eye: [t * 3, 1.5, 6 - t * 2], look: [t * 1.5, 1.2, 0] }; };
    want('camera: a steady pan passes', 0, /CAMERA PASS/, 'camera', w('cam-ok.json', path(16, i => ({ eye: [i * 0.1, 1, 5], look: [i * 0.1, 1, 0] }))));
    want('camera: a hold, an eased move and a hold pass', 0, /CAMERA PASS/, 'camera', w('cam-eased.json', path(96, eased)));
    want('camera: the same move written out with 3 decimals passes', 0, /CAMERA PASS/, 'camera',
      w('cam-round.json', path(96, i => { const f = eased(i), r = v => v.map(x => Math.round(x * 1000) / 1000); return { eye: r(f.eye), look: r(f.look) }; })));
    want('camera: an orbit round the subject passes', 0, /CAMERA PASS/, 'camera',
      w('cam-orbit.json', path(72, i => { const a = ss(i / 71) * 1.2; return { eye: [Math.sin(a) * 6, 1.5, Math.cos(a) * 6], look: [0, 1, 0] }; })));
    want('camera: a one-frame jump of the camera fails on jerk', 2, /CAMERA FAIL.*jerk FAIL/, 'camera',
      w('cam-jerk.json', path(16, i => ({ eye: [i === 8 ? 4 : i * 0.1, 1, 5], look: [0, 1, 0] }))));
    // a 2 cm sideways hitch for one frame, camera and aim together: the aim does not turn, only the position jerks
    want('camera: a one-frame 2 cm hitch inside an eased move fails on jerk, not on rotation', 2, /CAMERA FAIL.*jerk FAIL.*frame 40.*rotation ok/, 'camera',
      w('cam-hitch.json', path(96, i => { const f = eased(i), h = i === 40 ? 0.02 : 0; return { eye: [f.eye[0] + h, f.eye[1], f.eye[2]], look: [f.look[0] + h, f.look[1], f.look[2]] }; })));
    want('camera: an aim that steps aside and stays fails on rotation', 2, /CAMERA FAIL.*rotation FAIL/, 'camera',
      w('cam-spin.json', path(16, i => { const a = i * 0.002 + (i >= 8 ? 0.05 : 0); return { eye: [0, 1, 5], look: [Math.sin(a), 1, 5 - Math.cos(a)] }; })));
    // the aim pops half a degree for ONE frame and comes back (two big turns side by side: the old "bigger than both neighbours" test saw none)
    want('camera: an aim that pops a fifth of a degree for one frame and comes back fails on rotation', 2, /CAMERA FAIL.*jerk ok.*rotation FAIL.*frame 8/, 'camera',
      w('cam-pop.json', path(16, i => { const a = i === 8 ? 0.0035 : 0; return { eye: [0, 1, 5], look: [Math.sin(a) * 5, 1, 5 - Math.cos(a) * 5] }; })));
    want('camera: an aim that pops 0.07 of a degree for one frame is under the limit and passes', 0, /CAMERA PASS.*rotation ok 0\.0[67]/, 'camera',
      w('cam-pop-small.json', path(16, i => { const a = i === 8 ? 0.0012 : 0; return { eye: [0, 1, 5], look: [Math.sin(a) * 5, 1, 5 - Math.cos(a) * 5] }; })));
    // a slow push, 30 cm in 4 s, written with 3 decimals: the rounding is a quarter of a step but under half a pixel on screen
    const slow = (i, h = 0) => { const r = x => Math.round(x * 1000) / 1000; return { eye: [r(h), 1.5, r(6 - ss(i / 95) * 0.3)], look: [r(h), 1.2, 0] }; };
    want('camera: a slow push written with 3 decimals passes (a spike under half a pixel is not counted)', 0, /CAMERA PASS/, 'camera', w('cam-slow.json', path(96, i => slow(i))));
    want('camera: a 2 cm hitch in the same slow push still fails on jerk', 2, /CAMERA FAIL.*jerk FAIL.*frame 40/, 'camera', w('cam-slow-hitch.json', path(96, i => slow(i, i === 40 ? 0.02 : 0))));
    want('camera: a roll that pops for one frame fails on rotation', 2, /CAMERA FAIL.*rotation FAIL/, 'camera',
      w('cam-roll.json', path(16, i => ({ eye: [i * 0.1, 1, 5], look: [i * 0.1, 1, 0], roll: i === 8 ? 1 : 0 }))));
    const shaken = i => { const f = eased(i), s = i >= 30 && i < 40 ? 0.05 * Math.sin(i * 2.9) : 0; return { eye: [f.eye[0] + s, f.eye[1], f.eye[2]], look: f.look }; };
    want('camera: a shake nobody planned fails', 2, /CAMERA FAIL/, 'camera', w('cam-shake.json', path(96, shaken)));
    want('camera: the same shake, planned with its reason, passes and says how many frames were left out', 0, /CAMERA PASS.*10 planned frames left out/, 'camera',
      w('cam-shake-planned.json', path(96, shaken, { planned: [{ from: 30, to: 39, why: 'the hit shakes the camera, fading' }] })));
    want('camera: planned frames with no reason are refused', 2, /CAMERA FAIL.*why/, 'camera',
      w('cam-shake-bare.json', path(96, shaken, { planned: [{ from: 30, to: 39 }] })));
    want('camera: a plan that covers the whole shot leaves nothing to measure and is refused', 2, /CAMERA FAIL.*nothing left/, 'camera',
      w('cam-all-planned.json', path(96, shaken, { planned: [{ from: 0, to: 95, why: 'all of it' }] })));
    want('camera: a frame with no camera position is refused, not crashed on', 2, /CAMERA FAIL.*eye/, 'camera',
      w('cam-noeye.json', path(16, i => i === 5 ? { look: [0, 1, 0] } : { eye: [i * 0.1, 1, 5], look: [0, 1, 0] })));
    // a three.js camera is as often written out as position + rotation as with an aim point: no aim point = no rotation measured, never "rotation ok"
    const orbitRot = (key, val) => path(72, i => { const e = i * 2.5 * Math.PI / 180, y = i * 2.5 + (i === 30 ? 3 : 0); return { eye: [Math.sin(e) * 6, 1.6, Math.cos(e) * 6], [key]: val(y, y * Math.PI / 180) }; });
    want('camera: eye + rot with a 3 degree pop and no aim point is refused, not passed', 2, /CAMERA FAIL.*rotation not measured/, 'camera', w('cam-rot-pop.json', orbitRot('rot', y => [0, y, 0])));
    want('camera: eye + quaternion with a pop and no aim point is refused', 2, /CAMERA FAIL.*rotation not measured/, 'camera', w('cam-quat-pop.json', orbitRot('quaternion', (y, a) => [0, Math.sin(a / 2), 0, Math.cos(a / 2)])));
    want('camera: a roll alone does not stand in for the aim', 2, /CAMERA FAIL.*rotation not measured/, 'camera', w('cam-rollonly.json', path(16, i => ({ eye: [i * 0.1, 1, 5], roll: 0 }))));
    want('camera: one frame without an aim point is named, not read as a 75 degree turn', 2, /CAMERA FAIL.*frame 30 has no look/, 'camera',
      w('cam-nolook1.json', path(72, i => { const a = ss(i / 71) * 1.2, f = { eye: [Math.sin(a) * 6, 1.5, Math.cos(a) * 6] }; if (i !== 30) f.look = [0, 1, 0]; return f; })));
    want('camera: the aim point may be called lookAt, and its pop is measured', 2, /CAMERA FAIL.*rotation FAIL/, 'camera',
      w('cam-lookat-pop.json', path(16, i => { const a = i === 8 ? 0.0035 : 0; return { eye: [0, 1, 5], lookAt: [Math.sin(a) * 5, 1, 5 - Math.cos(a) * 5] }; })));
    want('camera: a steady pan with lookAt passes', 0, /CAMERA PASS/, 'camera', w('cam-lookat-ok.json', path(16, i => ({ eye: [i * 0.1, 1, 5], lookAt: [i * 0.1, 1, 0] }))));

    // ---- HEAD ----
    want('head: width against height inside the band passes', 0, /HEAD PASS/, 'head', w('head-ok.json', { heads: [{ name: 'hero', width: 80, height: 100, band: [0.7, 0.9] }] }));
    want('head: a stretched face fails width against height', 2, /HEAD FAIL/, 'head', w('head-stretch.json', { heads: [{ name: 'hero', width: 120, height: 100, band: [0.7, 0.9] }] }));
    want('head: two widths with no height are refused', 2, /two widths/, 'head', w('head-two.json', { heads: [{ name: 'hero', widthA: 80, widthB: 82 }] }));
    want('head: a head with no target band is refused (any stretch would pass)', 2, /HEAD FAIL.*band/, 'head', w('head-noband.json', { heads: [{ name: 'hero', width: 160, height: 100 }] }));

    // ---- SWAP ----
    const a = w('swap-a.json', { camera: 'locked', contacts: still });
    want('swap: the same contacts pass', 0, /SWAP PASS/, 'swap', a, w('swap-b.json', { camera: 'locked', contacts: still.map(r => ({ ...r })) }));
    want('swap: a new character with a new name on the same spots passes', 0, /SWAP PASS/, 'swap', a, w('swap-named.json', { camera: 'locked', contacts: still.map(r => ({ ...r, actor: 'rival' })) }));
    want('swap: feet that land 3 px off fail', 2, /SWAP FAIL.*3\.000 px/, 'swap', a,
      w('swap-off.json', { camera: 'locked', contacts: still.map(r => ({ ...r, actor: 'rival', heel: [r.heel[0] + 3, r.heel[1]], toe: [r.toe[0] + 3, r.toe[1]] })) }));
    want('swap: a new character who is planted on fewer frames fails', 2, /SWAP FAIL.*same contacts=false/, 'swap', a, w('swap-short.json', { camera: 'locked', contacts: still.slice(0, 6) }));

    want('swap: a new character who is planted on more frames fails', 2, /SWAP FAIL.*same contacts=false/, 'swap', a,
      w('swap-long.json', { camera: 'locked', contacts: still.concat([foot(8, 100)]) }));

    // ---- BRIEF ----
    const brief = { start: 'wide on the ridge', follow: 'the skier', keys: [{ word: 'turn', t: 3.5, where: 'skis readable' }, { word: 'hotel', t: 5, where: 'low behind him' }], end: 'hotel in frame', test: 'red cap stays readable' };
    want('brief: a complete camera brief passes', 0, /BRIEF PASS/, 'brief', w('brief-ok.json', brief));
    want('brief: a brief with no key-word camera place fails', 2, /BRIEF FAIL.*keys/, 'brief', w('brief-miss.json', { ...brief, keys: [] }));
    want('brief: key words out of time order fail', 2, /BRIEF FAIL.*order/, 'brief', w('brief-order.json', { ...brief, keys: [brief.keys[1], brief.keys[0]] }));
    want('brief: a key word with no time fails', 2, /BRIEF FAIL.*keys\[0\]/, 'brief', w('brief-not.json', { ...brief, keys: [{ word: 'turn', where: 'skis readable' }] }));
    want('brief: a visible test of spaces only fails', 2, /BRIEF FAIL.*test/, 'brief', w('brief-blank.json', { ...brief, test: '   ' }));

    // ---- STORY ----
    const story = ['A man glues a toaster to his bike.', 'You see, the bread race is at noon, and last place washes every dish.',
      '"Nice kitchen," says his neighbour. "Does it do eggs?"', 'Across the road a rival rolls out a racing bike with a chef on it.',
      'The toaster glows, the bike speeds up, the bread starts to smoke.', 'The bike hits a kerb and the toast flies into the hat of the judge.',
      'Wait, what? Toast pops because a bent strip of metal lets go of a spring, like a hair clip.', 'He still washes the dishes, but the toaster dries them.'];
    const md = l => l.map((s, i) => `${i + 1}. ${s}`).join('\n') + '\n';
    want('story: eight beats in order with the "wait, what?" and a callback pass', 0, /STORY PASS.*toaster/, 'story', w('story-ok.md', md(story)));
    want('story: the PASS line says what was not judged', 0, /not judged/i, 'story', w('story-ok2.md', md(story)));
    want('story: eight numbered lines of a shopping list fail', 2, /STORY FAIL/, 'story', w('story-list.md', md(['eggs', 'milk', 'bread', 'tea', 'salt', 'rice', 'soap', 'jam'])));
    want('story: a story that stops after two beats fails', 2, /STORY FAIL.*beat 3/, 'story', w('story-miss.md', md(story.slice(0, 2))));
    want('story: beat 7 with no "wait, what?" fails', 2, /STORY FAIL.*wait, what/, 'story', w('story-nowait.md', md(story.map((s, i) => i === 6 ? 'Toast pops because a bent strip of metal lets go of a spring.' : s))));
    want('story: a last line that calls nothing back fails', 2, /STORY FAIL.*call/, 'story', w('story-nocall.md', md(story.map((s, i) => i === 7 ? 'Everyone goes home for some lunch.' : s))));
    want('story: a beat of two words fails', 2, /STORY FAIL.*beat 5 is under four words/, 'story', w('story-short.md', md(story.map((s, i) => i === 4 ? 'It escalates.' : s))));
    want('story: beats numbered out of order fail', 2, /STORY FAIL.*order/, 'story', w('story-order.md', md(story).replace('3. ', '9. ')));

    // ---- CHAIN ---- (the second-person "If you..." chain story: 60 words, so one turn is asked; this one has five)
    const chain = ['If you lend thirty thumb-high people one ladder, who climbs first?', 'You lean it on the bookcase.', 'So they climb it, two at a time.',
      'But a ladder needs a list, and a list needs a keeper.', 'Then the keeper trades rungs for buttons.', 'Now you own a button bank and an empty floor.', 'Until one of them saws the ladder in two.', 'Two short ladders. Still no shelf.'];
    const ch = l => l.join('\n') + '\n';
    want('chain: an "If you" chain with turns and a short last line passes', 0, /CHAIN PASS.*5 turns.*Still no shelf/, 'chain', w('chain-ok.txt', ch(chain)));
    want('chain: the PASS line says what was not judged', 0, /Not judged/, 'chain', w('chain-ok2.txt', ch(chain)));
    want('chain: at 4 words a second the length passes', 0, /CHAIN PASS/, 'chain', w('chain-ok3.txt', ch(chain)), '--seconds', '17');
    want('chain: a script that opens with a greeting fails', 2, /CHAIN FAIL.*open/, 'chain', w('chain-hi.txt', ch(['Hey guys, today we look at ladders.', ...chain.slice(1)])));
    want('chain: a list of facts with no turn fails', 2, /CHAIN FAIL.*turn/, 'chain', w('chain-flat.txt', ch(['If you lend thirty thumb-high people one ladder, who climbs first?', 'You lean it on the bookcase.', 'The ladder is green.', 'The people are small.', 'The bookcase is tall.', 'You watch.'])));
    want('chain: a long last line fails', 2, /CHAIN FAIL.*last line/, 'chain', w('chain-end.txt', ch([...chain.slice(0, 7), 'And in the end you learn that nobody on the floor ever reaches the shelf.'])));
    want('chain: an ending that asks for a follow fails', 2, /CHAIN FAIL.*ask/, 'chain', w('chain-cta.txt', ch([...chain.slice(0, 7), 'Follow for more.'])));
    want('chain: a sentence of twenty words fails, and is quoted', 2, /CHAIN FAIL.*12 words.*"So they climb/, 'chain', w('chain-long.txt', ch(chain.map((x, i) => i === 2 ? 'So they climb it two at a time and argue about who was first and who pushed in near the bottom rung.' : x))));
    want('chain: far too many words for the length fails', 2, /CHAIN FAIL.*words a second/, 'chain', w('chain-fast.txt', ch(chain)), '--seconds', '8');
    want('chain: a script that never says you fails', 2, /CHAIN FAIL.*"you"/, 'chain', w('chain-they.txt', ch(chain.map(x => x.replace(/\bYou\b/g, 'They').replace(/\byou\b/g, 'they')))));
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
  if (bad.length) { console.log(`rigcheck self-test: FAILED (${bad.length} of ${count})\n` + bad.join('\n')); process.exit(2); }
  console.log(`rigcheck self-test: ok (${count} cases: planted foot slip, foot under a panning camera, walk, camera jerk, rotation pop, planned shake, stretched head, no band, swap contacts, brief, eight-beat story, "If you" chain story)`);
  process.exit(0);
}

const main = !!process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b); } catch { return path.resolve(a) === b; } })(process.argv[1], fileURLToPath(import.meta.url));
if (main) {
  if (cmd === 'test') selfTest();
  else if (['feet', 'camera', 'head', 'swap', 'brief', 'story', 'chain'].includes(cmd)) runFile(cmd, argv[1], argv[2]);
  else { console.error('usage: node scripts/rigcheck.mjs test|feet|camera|head|swap|brief|story|chain ...'); process.exit(1); }
}
