// Clipping: the best short clips inside a long video (a podcast, a talk, a stream, a long explainer), found from what is said and
// how, each starting on its own first sentence and ending on a full stop, then cut with real frames and reframed for a phone.
//   node scripts/clips.mjs long.mp4 --words long.mp4.transcript.json [--min 20] [--max 60] [--top 5] [--json clips.json]
//       ranks every window that starts at a sentence and ends at a sentence by numbers: the hook (the first sentence asks, names a
//       number, contradicts, or promises: why, how, never, the secret, but), pace (2.4 to 3.8 words a second), energy (how much the
//       loudness moves), a payoff (the last sentence is short and lands), and it marks down a start that leans on something earlier
//       (it, this, that, so, and, he, she, they as the first word). Overlapping windows: the best one wins.
//   node scripts/clips.mjs long.mp4 --words <file> --cut 2 [--vertical] [--center 0.5] [--out clip2.mp4]
//       cuts clip 2 frame-accurately (re-encoded, no blended frames), and with --vertical crops 9:16 around --center (0 left, 1 right).
//   node scripts/clips.mjs stream.mp4 --words <file> --cut 2 --stack 0.02,0.62,0.24,0.36 [--share 0.42] [--center 0.5]
//       a stream clip as two panels, 1080x1920: the face camera (its box in the picture: left, top, width, height as parts of 1)
//       on top at --share of the height (0.35 to 0.5), the game below, filled and cropped around --center. Captions go on the seam.
//       Idea from arcticloud/ai-stream-clipper (MIT); the numbers are in guides/style-kits.md, "Clipping someone else's stream".
//       Then: captions, soundcheck.mjs, score.mjs, as for any film.
// Words: transcript.mjs JSON, whisper.cpp -oj JSON, [{word,start,end}] or a words.js. Make them free with transcript.mjs or whisper-cli.
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

if (process.argv[2] === 'test') { // a made-up stream (blue game, a red face-camera box bottom left) cut three ways
  const os = await import('node:os'), path = await import('node:path'), { fileURLToPath } = await import('node:url');
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'clips test ')), f = path.join(d, 'stream.mp4'), w = path.join(d, 'words.json'), me = fileURLToPath(import.meta.url);
  let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.error('FAIL ' + m) } };
  const mk = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=blue:s=640x360:r=25:d=30', '-f', 'lavfi', '-i', 'sine=f=220:d=30', '-vf', 'drawbox=x=0:y=216:w=192:h=144:color=red:t=fill', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', f], { encoding: 'utf8' });
  if (mk.error || mk.status) { console.log('clips self-test: skipped, ffmpeg could not make the test stream'); process.exit(0) }
  const say = 'Why did nobody stop the cart. It rolled past nine houses. Each one had a wall. The wall was never the strange part. The driver was asleep.'.split(' ');
  fs.writeFileSync(w, JSON.stringify(Array.from({ length: 78 }, (_, i) => ({ word: say[i % say.length], start: i * 0.36, end: i * 0.36 + 0.3 }))));
  const run = (...x) => { const q = spawnSync(process.execPath, [me, f, '--words', w, '--min', '4', '--max', '6', '--cut', '1', ...x], { encoding: 'utf8' }); return { s: q.status, t: q.stdout + q.stderr } };
  const size = o => spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', o], { encoding: 'utf8' }).stdout.trim();
  const px = (o, x, y) => [...spawnSync('ffmpeg', ['-v', 'error', '-ss', '1', '-i', o, '-frames:v', '1', '-vf', 'crop=8:8:' + x + ':' + y + ',scale=1:1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 20 }).stdout];
  const red = c => c[0] > 150 && c[2] < 90, blue = c => c[2] > 150 && c[0] < 90;
  const st = path.join(d, 'stack.mp4'); let r = run('--stack', '0,0.6,0.3,0.4', '--out', st);
  ok(r.s === 0 && size(st) === '1080,1920', 'the stacked clip is 1080x1920: ' + r.t + size(st));
  const snd = o => spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'a', '-show_entries', 'stream=codec_type', '-of', 'csv=p=0', o], { encoding: 'utf8' }).stdout.trim();
  ok(snd(st) === 'audio', 'the stacked clip keeps the stream\'s sound: ' + JSON.stringify(snd(st)));
  for (const how of [['--stack', '0,0.6,0.3,0.4'], ['--vertical']]) for (const c of ['2', '-0.1', 'left']) { const o = path.join(d, 'nc.mp4'); r = run(...how, '--center', c, '--out', o); ok(r.s === 1 && /--center is 0 \(left\) to 1 \(right\)/.test(r.t) && !fs.existsSync(o), how[0] + ' --center ' + c + ' is refused and nothing is written: ' + r.t) }
  { const o = path.join(d, 'c1.mp4'); r = run('--vertical', '--center', '1', '--out', o); ok(r.s === 0 && size(o) === '1080,1920', '--center 1 (the right edge) is still fine: ' + r.t) }
  ok(red(px(st, 540, 400)) && red(px(st, 40, 780)) && blue(px(st, 540, 900)) && blue(px(st, 540, 1700)), 'the face camera fills the top 42 % and the game the rest: top ' + px(st, 540, 400) + ', seam above ' + px(st, 40, 780) + ', below ' + px(st, 540, 900));
  const sh = path.join(d, 'share.mp4'); r = run('--stack', '0,0.6,0.3,0.4', '--share', '0.5', '--out', sh);
  ok(r.s === 0 && red(px(sh, 540, 930)) && blue(px(sh, 540, 1000)), '--share 0.5 moves the seam to the middle: ' + r.t);
  for (const [box, why] of [['0.9,0.6,0.3,0.4', /outside the picture/], ['0,0.6,0.3', /four numbers/], ['0,0.6,0.01,0.4', /too small/]]) { const o = path.join(d, 'no.mp4'); r = run('--stack', box, '--out', o); ok(r.s === 1 && why.test(r.t) && !fs.existsSync(o), 'a face box of ' + box + ' is refused and nothing is written: ' + r.t) }
  r = run('--stack', '0,0.6,0.3,0.4', '--share', '0.8', '--out', path.join(d, 'no2.mp4')); ok(r.s === 1 && /0\.35 to 0\.5/.test(r.t), 'a face panel over half the screen is refused: ' + r.t);
  const v = path.join(d, 'vert.mp4'); r = run('--vertical', '--out', v);
  ok(r.s === 0 && size(v) === '1080,1920' && blue(px(v, 540, 400)), 'the plain vertical cut is unchanged: ' + r.t);
  fs.rmSync(d, { recursive: true, force: true });
  console.log(bad ? 'clips self-test: ' + bad + ' failed' : 'clips self-test: ok'); process.exit(bad ? 1 : 0);
}
const argv = process.argv.slice(2), film = argv[0];
const opt = k => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : undefined; };
if (!film || !fs.existsSync(film) || !opt('words') || !fs.existsSync(opt('words'))) { console.log('Usage: node scripts/clips.mjs long.mp4 --words transcript.json [--min 20] [--max 60] [--top 5] | --cut N [--vertical | --stack left,top,width,height [--share 0.42]] [--center 0.5]'); process.exit(1); }
const t = fs.readFileSync(opt('words'), 'utf8'); let j = JSON.parse(t.slice(t.search(/[[{]/)).replace(/;\s*$/, ''));
let W = [];
if (j.transcription) for (const seg of j.transcription) for (const tk of seg.tokens || []) { if (/^\s*\[/.test(tk.text)) continue; W.push({ w: tk.text, a: tk.offsets.from / 1000, b: tk.offsets.to / 1000 }); }
else W = (j.words || j.WORDS || j).map(x => ({ w: String(x.word ?? x.w ?? x.text ?? ''), a: +(x.start ?? x.s), b: +(x.end ?? x.e) }));
// whisper tokens: join pieces without a leading space onto the word before
const words = []; for (const x of W) { if (!isFinite(x.a)) continue; if (words.length && x.w && !/^\s/.test(x.w) && j.transcription) { words.at(-1).w += x.w; words.at(-1).b = x.b; } else words.push({ w: x.w.trim(), a: x.a, b: x.b }); }
if (words.length < 20) { console.log('Too few words to find clips in.'); process.exit(1); }
// sentences
const S = []; let cur = [];
// a sentence ends on a full stop, or (words with no punctuation) on a pause of 0.45 s or more
words.forEach((w, i) => { cur.push(w); const next = words[i + 1]; if (/[.!?]["')\]]?$/.test(w.w) || (next && next.a - w.b >= 0.45)) { S.push(cur); cur = []; } });
if (cur.length) S.push(cur);
const text = s => s.map(w => w.w).join(' ');
// loudness every 100 ms for energy
const raw = spawnSync('ffmpeg', ['-v', 'error', '-i', film, '-vn', '-af', 'aresample=async=1:first_pts=0', '-ac', '1', '-ar', '8000', '-f', 'f32le', '-'], { maxBuffer: 1 << 30 }).stdout;
const A = new Float32Array(raw.buffer, raw.byteOffset, Math.floor(raw.length / 4)); const L = [];
for (let i = 0; i + 800 <= A.length; i += 800) { let s = 0; for (let k = 0; k < 800; k++) s += A[i + k] * A[i + k]; L.push(10 * Math.log10(s / 800 + 1e-10)); }
const sd = (a, b) => { const x = L.slice(Math.floor(a * 10), Math.floor(b * 10)).filter(v => v > -50); if (x.length < 5) return 0; const m = x.reduce((p, q) => p + q, 0) / x.length; return Math.sqrt(x.reduce((p, q) => p + (q - m) ** 2, 0) / x.length); };
const minS = +(opt('min') || 20), maxS = +(opt('max') || 60);
const HOOK = /\b(why|how|never|nobody|no one|secret|wrong|mistake|actually|but|instead|truth|the reason|most people|worst|best|\d[\d,.]*\s*(%|percent|million|billion|thousand|dollars|years|times)|\$\d)/i;
const LEAN = /^(it|it's|this|that|these|those|so|and|but|because|he|she|they|which|then|also|yeah|right|um|uh)\b/i;
const cands = [];
for (let i = 0; i < S.length; i++) {
  for (let k = i; k < S.length; k++) {
    const a = S[i][0].a, b = S[k].at(-1).b, d = b - a; if (d > maxS) break; if (d < minS) continue;
    const span = S.slice(i, k + 1), first = text(S[i]), last = text(S[k]), nw = span.reduce((p, s) => p + s.length, 0), wps = nw / d;
    let score = 0; const why = [];
    if (HOOK.test(first)) { score += 3; why.push('hook'); }
    if (/\?$/.test(first)) { score += 1.5; why.push('opens on a question'); }
    if (S[i].length <= 16) { score += 1; why.push('short first line'); }
    if (LEAN.test(first)) { score -= 3; why.push('starts leaning on what came before'); }
    if (wps >= 2.4 && wps <= 3.8) { score += 2; why.push(`pace ${wps.toFixed(1)} w/s`); } else score -= Math.min(3, Math.abs(wps - 3.1));
    const e = sd(a, b); score += Math.min(3, e / 2); if (e > 4) why.push('lively');
    if (S[k].length <= 14 && /[.!]$/.test(last)) { score += 1.5; why.push('lands on a short line'); }
    const gapMax = Math.max(0, ...span.flat().slice(1).map((w, q) => w.a - span.flat()[q].b)); if (gapMax > 1.2) { score -= 2; why.push(`a ${gapMax.toFixed(1)} s pause inside`); }
    score += Math.min(1.5, (d - minS) / 40);
    cands.push({ a, b, d, score: +score.toFixed(2), first, last, why });
  }
}
cands.sort((x, y) => y.score - x.score);
const pick = []; for (const c of cands) { if (pick.some(p => c.a < p.b && c.b > p.a)) continue; pick.push(c); if (pick.length >= +(opt('top') || 5)) break; }
if (opt('cut')) {
  const c = pick[+opt('cut') - 1]; if (!c) { console.log('No clip ' + opt('cut')); process.exit(1); }
  const out = opt('out') || film.replace(/\.[^.]+$/, '') + `.clip${opt('cut')}.mp4`, pad = 0.15;
  if (opt('center') !== undefined && !(+opt('center') >= 0 && +opt('center') <= 1)) { console.log(`--center is 0 (left) to 1 (right), 0.5 when left out: "${opt('center')}" is outside it`); process.exit(1); }
  let fc = null;
  if (opt('stack')) { // face camera on top, game below
    const b = String(opt('stack')).split(',').map(Number), share = +(opt('share') ?? 0.42), stop = m => { console.log(m); process.exit(1); };
    if (b.length !== 4 || b.some(n => !isFinite(n))) stop('--stack takes four numbers, the face camera box as parts of the picture: left,top,width,height (for example 0.02,0.62,0.24,0.36)');
    const [x, y, w, h] = b;
    if (x < 0 || y < 0 || w <= 0 || h <= 0 || x + w > 1.0001 || y + h > 1.0001) stop(`The face box ${opt('stack')} reaches outside the picture: left + width and top + height must each stay within 1`);
    if (w < 0.05 || h < 0.05) stop(`The face box ${opt('stack')} is too small to fill a panel (under 5 % of the picture): check the numbers against a still of the stream`);
    if (!(share >= 0.35 && share <= 0.5)) stop('--share is the face panel\'s part of the height, 0.35 to 0.5 (0.42 when left out)');
    const fh = 2 * Math.round(1920 * share / 2), gh = 1920 - fh, cx = +(opt('center') ?? 0.5);
    fc = `[0:v]split[a][b];[a]crop=iw*${w}:ih*${h}:iw*${x}:ih*${y},scale=1080:${fh}:force_original_aspect_ratio=increase:flags=lanczos,crop=1080:${fh}[f];[b]scale=1080:${gh}:force_original_aspect_ratio=increase:flags=lanczos,crop=1080:${gh}:(iw-1080)*${cx}:(ih-${gh})/2[g];[f][g]vstack=inputs=2[v]`;
  }
  const vf = argv.includes('--vertical') ? [`crop='min(iw,ih*9/16)':ih:'(iw-min(iw,ih*9/16))*${+(opt('center') ?? 0.5)}':0`, 'scale=1080:1920:flags=lanczos'] : [];
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-ss', String(Math.max(0, c.a - pad)), '-i', film, '-t', String(c.d + 2 * pad), ...(fc ? ['-filter_complex', fc, '-map', '[v]', '-map', '0:a?'] : vf.length ? ['-vf', vf.join(',')] : []), '-c:v', 'libx264', '-crf', '16', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', out]);
  if (r.status) { console.log('ffmpeg failed: ' + r.stderr); process.exit(1); }
  console.log(`Wrote ${out}: ${c.a.toFixed(2)}-${c.b.toFixed(2)} s (${c.d.toFixed(1)} s). ${fc ? 'Face camera on top, game below; put the captions on the seam. ' : ''}Next: captions, then soundcheck.mjs and score.mjs on it.`); process.exit(0);
}
console.log(`${film}: ${words.length} words, ${S.length} sentences. Best ${pick.length} clip(s) of ${minS}-${maxS} s:`);
pick.forEach((c, i) => console.log(`\n${i + 1}. ${fmt(c.a)}-${fmt(c.b)} (${c.d.toFixed(1)} s)  score ${c.score}  [${c.why.join(', ')}]\n   starts: "${c.first.slice(0, 110)}"\n   ends:   "${c.last.slice(0, 110)}"`));
console.log(`\nCut one: node scripts/clips.mjs ${film} --words ${opt('words')} --cut 1 --vertical`);
if (opt('json')) fs.writeFileSync(opt('json'), JSON.stringify(pick, null, 1));
function fmt(s) { return `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`; }
