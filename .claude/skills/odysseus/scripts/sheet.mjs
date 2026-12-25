// node sheet.mjs <style> --subject "..." [--seconds 120] [--director nolan] [--json sheet.json]
//   the action sheet: every object in every shot as timed keys (frames at the style's fps), as text or as JSON for film.html
// node sheet.mjs <style> --subject "..." --lines lines.txt --voice vo.mp3 [--words words.json] [--director nolan] --json sheet.json
//   timed to a recorded voice: one shot per line of lines.txt, each cut just before its line, each strike on its stressed word
//   (mark it *like this* in lines.txt, or the longest word is used). Word times come from --words (whisper.cpp -oj JSON,
//   or [{word, start, end}]) or are made from --voice with whisper.cpp (WHISPER_CLI or HYPERFRAMES_WHISPER_PATH, model in WHISPER_MODEL).
// node sheet.mjs sheet.json [--json sheet.json]
//   after you change shot times, roles, intensity or strike in a saved sheet, this rebuilds every key to fit, then checks the pace
import './oops.js'; // plain-English errors
import fs from 'fs'; import os from 'os'; import path from 'path'; import { spawnSync } from 'child_process'; import { args } from './browser.mjs'; import { shots, arc, sheet, sheetText, pace } from './plan.js'; import { withBrain } from './brain-store.js';
const a = args(process.argv.slice(2)), x = a._[0], read = f => JSON.parse(fs.readFileSync(new URL(f, import.meta.url), 'utf8'));
if (!x) { console.error('node sheet.mjs <style> --subject "..." [--seconds 120] [--director <id>] [--json sheet.json]\n   or   node sheet.mjs <style> --lines lines.txt --voice vo.mp3 --json sheet.json\n   or   node sheet.mjs sheet.json'); process.exit(1) }
const { S, P } = await withBrain(read('../styles.json'), read('../plans.json')), DIR = read('./directors.json').directors, old = x.endsWith('.json') ? JSON.parse(fs.readFileSync(x, 'utf8')) : null;
const o = S.find(s => s.slug === (old ? old.style : x));
if (!o) { console.error('No style ' + (old ? old.style : x) + '. Find one: node scripts/find.mjs "words"'); process.exit(1) }
const flat = s => String(s || '').toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, ' ').trim(), dq = a.director || old?.director;
const D = dq ? DIR.find(d => d.id === flat(dq).replace(/ /g, '-')) || DIR.find(d => flat(d.name).includes(flat(dq))) : null;
if (dq && !D) { console.error('No director "' + dq + '". See: node scripts/find.mjs --director list'); process.exit(1) }
const n = s => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');

// word times: [{w, a, b}] in seconds
function words() {
  let f = a.words;
  if (!f) {
    if (!a.voice) return null;
    const cli = process.env.WHISPER_CLI || process.env.HYPERFRAMES_WHISPER_PATH, model = process.env.WHISPER_MODEL || path.join(os.homedir(), '.cache/hyperframes/whisper/models/ggml-small.en.bin');
    if (!cli || !fs.existsSync(cli) || !fs.existsSync(model)) { console.error('To time words from --voice, set WHISPER_CLI to whisper.cpp\'s whisper-cli and WHISPER_MODEL to a ggml model, or pass --words words.json'); process.exit(1) }
    const tmp = path.join(os.tmpdir(), 'sheet-voice-' + process.pid), wav = tmp + '.wav';
    let q = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', a.voice, '-ar', '16000', '-ac', '1', wav]); if (q.status) { console.error('ffmpeg could not read ' + a.voice); process.exit(1) }
    q = spawnSync(cli, ['-m', model, '-f', wav, '-ml', '1', '-sow', '-oj', '-of', tmp], { encoding: 'utf8' }); if (q.status || !fs.existsSync(tmp + '.json')) { console.error('whisper-cli failed:\n' + q.stderr); process.exit(1) }
    f = tmp + '.json'; fs.rmSync(wav, { force: true });
  }
  const j = JSON.parse(fs.readFileSync(f, 'utf8'));
  const W = j.transcription ? j.transcription.map(t => ({ w: n(t.text), a: t.offsets.from / 1000, b: t.offsets.to / 1000 })) : (j.words || j).map(t => ({ w: n(t.word ?? t.w ?? t.text), a: +(t.start ?? t.a), b: +(t.end ?? t.b) }));
  return W.filter(t => t.w).map(t => ({ ...t, w: digits([t.w])[0] })); // "one" and "1" compare the same
}

// the stressed word when none is marked: a turn word (not, never, nobody, wrong), else a number, else the last word that matters
// in the first real sentence (a short "Place, 1987." label is skipped). shortcut: a guess; mark the word *like this* to be sure.
const NEG = new Set('no not never nobody none nothing wrong neither nor without'.split(' ')), STOP = new Set('a an the of on in at to for it its is was were be and or but so this that these those all by with from as do did does you your we our they them he she his her i me my what who how why up out one day'.split(' '));
const NUM = /^(\d+|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|dozen|half)/;
function stress(l) {
  const S = l.split(/(?<=[.?!:])\s+/).map(s => s.split(/\s+/).map(n).filter(Boolean)).filter(s => s.length), body = S.length > 1 && S[0].length <= 3 && S[0].some(w => /d/.test(w)) ? S.slice(1) : S, all = body.flat();
  return all.find(w => NEG.has(w)) || all.find(w => NUM.test(w)) || body[0].filter(w => !STOP.has(w)).pop() || all[0];
}

// whisper writes numbers as digits: turn "a hundred and eight" into "108" and "twelve" into "12" before matching
const U = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' '), T = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
function digits(toks) {
  const out = []; let v = null, i = 0;
  const val = w => U.includes(w) ? U.indexOf(w) : T.includes(w) ? 20 + 10 * T.indexOf(w) : null;
  for (; i < toks.length; i++) {
    const w = toks[i], x = val(w), nx = toks[i + 1];
    if (x !== null) v = (v || 0) + x;
    else if (w === 'hundred' && (v !== null || out[out.length - 1] === 'a')) { if (v === null) { out.pop(); v = 1 } v *= 100 }
    else if (w === 'and' && v !== null && val(nx) !== null) continue;
    else { if (v !== null) out.push(String(v)), v = null; out.push(w) }
  }
  if (v !== null) out.push(String(v));
  return out;
}

// one shot per voice line: cut 0.12 s before the line's first word, strike on its stressed word
function voiced(W) {
  const L = fs.readFileSync(a.lines, 'utf8').split(/\r?\n/).map(s => s.trim()).filter(Boolean), out = arc(o, P, L.length, D && D.beats);
  let p = 0; const start = [], key = [];
  L.forEach((l, i) => {
    const toks = digits(l.split(/\s+/).map(n).filter(Boolean)), ok = f => t => t.w === f || (t.w.length > 2 && f.startsWith(t.w)) || (f.length > 2 && t.w.startsWith(f));
    // the first word, else the second or third (whisper may write "a hundred" as "108"), stepping back to where the line starts
    let j = -1; for (let q = 0; q < Math.min(3, toks.length) && j < 0; q++) { const m = W.findIndex((t, k) => k >= p + q && k - p <= 8 + q && ok(toks[q])(t)); if (m >= 0) j = Math.max(p, m - q) }
    if (j < 0) { j = Math.min(W.length - 1, p); console.error('line ' + (i + 1) + ' not matched to the voice; placed after line ' + i + ': ' + l) }
    start.push(W[j].a);
    const mark = (l.match(/\*([^*]+)\*/) || [])[1], want = digits([mark ? n(mark.split(/\s+/)[0]) : stress(l)])[0];
    const hit = W.slice(j, j + toks.length + 2).find(t => t.w === want || t.w.startsWith(want) || (t.w.length > 3 && want.startsWith(t.w)));
    // walk the line's words through the voice so the next search starts where this line really ends ("108" is one word for four)
    let k = j; for (const w of toks) { const m = W.slice(k, k + 3).findIndex(ok(w)); if (m >= 0) k += m + 1 }
    key.push(hit ? hit.a : null); p = Math.max(j + 1, k - 1);
  });
  const total = W[W.length - 1].b + 1.6;
  out.forEach((s, i) => { s.from = i ? Math.max(0, start[i] - .12) : 0; s.to = i < L.length - 1 ? start[i + 1] - .12 : total; s.line = L[i].replace(/\*/g, ''); s.strike = key[i] ?? (s.from + s.to) / 2; s.words = W.filter(t => t.a >= s.from && t.a < s.to).map(t => [t.w, +t.a.toFixed(2)]) });
  return out;
}

const W = a.lines ? words() : null;
if (a.lines && !W) { console.error('--lines needs --voice vo.mp3 or --words words.json'); process.exit(1) }
const list = old ? old.shots.map((s, i) => ({ ...s, n: i + 1 })) : W ? voiced(W) : shots(o, P, +(a.seconds || 30), D && D.beats);
const X = sheet(o, P, list, D); if (a.subject || old?.subject) X.subject = a.subject || old.subject;
const bad = pace(X);
if (a.json) { fs.writeFileSync(a.json, JSON.stringify(X, null, 1)); console.log('wrote ' + a.json + ': ' + X.shots.length + ' shots, ' + X.seconds.toFixed(1) + ' s at ' + X.fps + ' fps' + (D ? ', directed like ' + D.name : '')) }
else console.log(sheetText(X));
console.log(bad.length ? 'Pace check: FIX\n- ' + bad.join('\n- ') : 'Pace check: passes');
process.exitCode = bad.length ? 1 : 0;
