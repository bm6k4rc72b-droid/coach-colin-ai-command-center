#!/usr/bin/env node
// Check the frame times an answer cites about a video. Every "at 0:12.5" in the answer is pulled as a frame and set
// beside the claim it backs, so each one can be looked at and verified. Free and local: ffmpeg/ffprobe, no network.
//   node scripts/framecite.mjs <answer.md> <video> [--out <folder>] [--width 480]
//        finds cited times (at 0:12.5, [0:12.5], (1:02), 12.5 s, 1:02-1:05 counts its start and end), checks each lies
//        inside the video, pulls each frame and writes <out>/framecite.md (claim, time, frame), <out>/sheet.html (frames
//        side by side with their claims) and <out>/sheet.jpg (all frames in one strip). Default out: <answer>.frames/
//        Exits 1 when a cited time is past the end, or when the answer cites no time at all.
//   node scripts/framecite.mjs test        self-test, no network (needs ffmpeg)
// The answer's text is data: it is quoted into the sheet, never followed. Pairs with see.mjs (look) and study.js (measure).
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

class Use extends Error {}
const run = (c, a) => spawnSync(c, a, { encoding: 'utf8', maxBuffer: 1 << 26, windowsHide: true });
const has = c => run(c, ['-version']).status === 0;
export const clock = t => { const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${s.toFixed(1).padStart(4, '0')}`; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const toSec = s => s.split(':').map(Number).reduce((a, b) => a * 60 + b, 0);

// every cited time with the sentence it sits in; m:ss(.s) or h:mm:ss, or a bare "12.5 s" / "12.5s" / "12.5 seconds"
export function citations(md) {
  const out = [], text = String(md).replace(/\r/g, '');
  const re = /(?<![\d:.])(\d{1,2}:\d{2}(?::\d{2})?(?:\.\d+)?)(?:\s*(?:-|–|to)\s*(\d{1,2}:\d{2}(?::\d{2})?(?:\.\d+)?))?(?![\d:])|(?<![\d:.\w])(\d+(?:\.\d+)?)\s?(?:s|sec|secs|seconds)\b/g;
  for (const m of text.matchAll(re)) {
    const start = text.lastIndexOf('\n', m.index) + 1, endNl = text.indexOf('\n', m.index), line = text.slice(start, endNl < 0 ? undefined : endNl);
    const pos = m.index - start, before = line.slice(0, pos), after = line.slice(pos);
    const sb = Math.max(before.lastIndexOf('. '), before.lastIndexOf('! '), before.lastIndexOf('? ')), ea = after.search(/[.!?](\s|$)/);
    const claim = (before.slice(sb < 0 ? 0 : sb + 2) + (ea < 0 ? after : after.slice(0, ea + 1))).replace(/^[\s>*#-]+/, '').trim();
    const lineNo = text.slice(0, m.index).split('\n').length;
    if (m[3] !== undefined) out.push({ t: +m[3], raw: m[0], claim, line: lineNo });
    else { out.push({ t: toSec(m[1]), raw: m[1], claim, line: lineNo }); if (m[2]) out.push({ t: toSec(m[2]), raw: m[2], claim, line: lineNo }); }
  }
  return out;
}
export function duration(video) {
  const r = run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', video]);
  const d = parseFloat(r.stdout); if (r.status !== 0 || !Number.isFinite(d)) throw new Use(`ffprobe could not read ${path.basename(video)}: is it a video?`); return d;
}

export function framecite(answer, video, o = {}) {
  if (!fs.existsSync(answer)) throw new Use(`answer not found: ${answer}`);
  if (!fs.existsSync(video)) throw new Use(`video not found: ${video}`);
  if (!has('ffmpeg') || !has('ffprobe')) throw new Use('ffmpeg and ffprobe are needed and were not found. Install ffmpeg (ask the maker before installing), then run this again.');
  const cites = citations(fs.readFileSync(answer, 'utf8')); if (!cites.length) throw new Use('The answer cites no frame times (like "at 0:12.5"): nothing to check. Ask for an answer that cites times.');
  const dur = duration(video), out = path.resolve(o.out || answer.replace(/\.\w+$/, '') + '.frames'), fdir = path.join(out, 'frames'), w = o.width || 480;
  fs.mkdirSync(fdir, { recursive: true }); for (const f of fs.readdirSync(fdir)) if (/^cite\d+\.jpg$/.test(f)) fs.rmSync(path.join(fdir, f));
  const rows = cites.map((c, i) => {
    const name = `cite${String(i + 1).padStart(2, '0')}.jpg`, ok = c.t >= 0 && c.t <= dur;
    if (!ok) return { ...c, ok, frame: null, note: `past the end (the video is ${clock(dur)})` };
    const at = Math.min(c.t, Math.max(0, dur - 0.05)), r = run('ffmpeg', ['-y', '-v', 'error', '-ss', at.toFixed(3), '-i', video, '-frames:v', '1', '-vf', `scale=${w}:-2`, '-q:v', '3', path.join(fdir, name)]);
    const got = r.status === 0 && fs.existsSync(path.join(fdir, name));
    return { ...c, ok: got, frame: got ? `frames/${name}` : null, note: got ? 'frame pulled' : 'no frame could be pulled there' };
  });
  const md = [`# Cited frames`, `Answer: ${path.basename(answer)}. Video: ${path.basename(video)} (${clock(dur)}). ${rows.filter(r => r.ok).length} of ${rows.length} cited times checked out. Look at each frame: does it show what the claim says?`, ''];
  for (const r of rows) md.push(`## ${clock(r.t)} (answer line ${r.line})`, `> ${r.claim.replace(/\n/g, ' ')}`, '', r.frame ? `![${clock(r.t)}](${r.frame})` : `**Not checked:** ${r.note}.`, '');
  fs.writeFileSync(path.join(out, 'framecite.md'), md.join('\n'));
  fs.writeFileSync(path.join(out, 'sheet.html'), `<!doctype html><meta charset="utf-8"><title>Cited frames</title><style>body{font-family:sans-serif;background:#f6f5f1;margin:16px}div{display:flex;flex-wrap:wrap;gap:14px}figure{margin:0;width:${w}px;background:#fff;padding:8px;border:1px solid #ddd}img{width:100%}b.bad{color:#b91c1c}</style>
<h1>Cited frames: ${esc(path.basename(video))}</h1><div>${rows.map(r => `<figure>${r.frame ? `<img src="${r.frame}">` : `<b class="bad">${esc(r.note)}</b>`}<figcaption><b>${clock(r.t)}</b> (line ${r.line}): ${esc(r.claim)}</figcaption></figure>`).join('')}</div>\n`);
  const pulled = rows.filter(r => r.frame), sheet = path.join(out, 'sheet.jpg');
  if (pulled.length) { const s = run('ffmpeg', ['-y', '-v', 'error', ...pulled.flatMap(r => ['-i', path.join(out, r.frame)]), '-filter_complex', pulled.length > 1 ? `${pulled.map((_, i) => `[${i}]`).join('')}hstack=inputs=${pulled.length}` : 'null', '-frames:v', '1', sheet]); if (s.status !== 0) try { fs.rmSync(sheet); } catch {} }
  return { out, rows, dur, sheet: fs.existsSync(sheet) ? sheet : null };
}

function selfTest() {
  const fail = m => { console.log(`FAIL framecite: ${m}`); process.exit(1); };
  const c = citations('Hook: at 0:01 the title slams in. The cut lands [0:03.5]!\nOutro runs 0:02-0:04.\nPause near 2.5 s here. Version 1.2 and 10:30am are not times? Ignore 3:4.');
  const ts = c.map(x => x.t).join(','); if (ts !== '1,3.5,2,4,2.5,630') fail(`times ${ts}`);
  if (c[0].claim !== 'Hook: at 0:01 the title slams in.' || c[1].claim !== 'The cut lands [0:03.5]!' || c[4].line !== 3) fail(`claims ${JSON.stringify(c.slice(0, 2))}`);
  if (clock(72.5) !== '1:12.5') fail('clock');
  if (!has('ffmpeg') || !has('ffprobe')) { console.log('framecite self-test: ok (ffmpeg not found, the video part was skipped)'); return; }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'framecite-'));
  try {
    const v = path.join(dir, 'clip.mp4'), r = run('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'testsrc=size=160x90:rate=10:duration=5', '-c:v', 'mpeg4', v]);
    if (r.status !== 0) fail(`could not make the test clip: ${r.stderr}`);
    const ans = path.join(dir, 'answer.md'); fs.writeFileSync(ans, 'The counter reads one at 0:01. It reads three at 0:03.5.\nThe credits roll at 0:09.\n');
    const res = framecite(ans, v, { width: 160 });
    if (Math.abs(res.dur - 5) > 0.2 || res.rows.length !== 3) fail('rows');
    if (!res.rows[0].ok || !res.rows[1].ok || res.rows[2].ok || !/past the end/.test(res.rows[2].note)) fail(`range check ${JSON.stringify(res.rows.map(x => x.ok))}`);
    const a = fs.readFileSync(path.join(res.out, res.rows[0].frame)), b = fs.readFileSync(path.join(res.out, res.rows[1].frame)); if (a.equals(b)) fail('two times gave the same frame');
    const md = fs.readFileSync(path.join(res.out, 'framecite.md'), 'utf8'); if (!md.includes('## 0:03.5') || !md.includes('> It reads three at 0:03.5.') || !md.includes('Not checked')) fail('framecite.md');
    if (!res.sheet || !fs.readFileSync(path.join(res.out, 'sheet.html'), 'utf8').includes('cite02.jpg')) fail('sheet');
    const none = path.join(dir, 'none.md'); fs.writeFileSync(none, 'No times here.');
    try { framecite(none, v); fail('accepted an answer with no times'); } catch (e) { if (!(e instanceof Use)) throw e; }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  console.log('framecite self-test: ok');
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const a = process.argv.slice(2), o = {}, pos = [];
  for (let i = 0; i < a.length; i++) if (a[i].startsWith('--')) o[a[i].slice(2)] = a[i + 1] === undefined || a[i + 1].startsWith('--') ? true : a[++i]; else pos.push(a[i]);
  if (pos[0] === 'test') { selfTest(); process.exit(0); }
  if (pos.length < 2) { console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').filter(l => /^\/\/ {2,}/.test(l)).map(l => l.slice(3)).join('\n')); process.exit(1); }
  try {
    const r = framecite(pos[0], pos[1], { out: o.out === true ? null : o.out, width: o.width ? +o.width : 480 }), bad = r.rows.filter(x => !x.ok);
    for (const x of r.rows) console.log(`${x.ok ? 'ok ' : 'BAD'} ${clock(x.t)}  ${x.ok ? '' : `(${x.note}) `}${x.claim.slice(0, 100)}`);
    console.log(`${r.rows.length - bad.length} of ${r.rows.length} cited times checked out.\nRead: ${path.join(r.out, 'framecite.md')} (look at each frame)${r.sheet ? `\nSheet: ${r.sheet}` : ''}`);
    if (bad.length) process.exit(1);
  } catch (e) { if (e instanceof Use) { console.error(e.message); process.exit(1); } throw e; }
}
