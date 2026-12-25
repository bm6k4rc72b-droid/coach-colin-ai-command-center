#!/usr/bin/env node
// A presenter on screen, three jobs: one person's clips kept and reused across scripts, the presenter cut out over any background,
// and a sign-language signer in a safe window for the whole film. Plain ffmpeg on this computer: nothing is uploaded, no credits.
//   node scripts/presenter.mjs library add <clip.mp4> --who "<name>" --project <folder> [--says "the words" | --words words.json] [--mood warm]
//        [--framing cu|mcu|ms|mws] [--from 3.2 --to 7.9] [--mouth x,y,w,h | --mouth hidden] [--library <file>]
//        one entry per usable stretch of a take. Cut takes at the natural pauses, the hands at rest at both ends
//   node scripts/presenter.mjs library list [--who "<name>"] [--library <file>]
//   node scripts/presenter.mjs library pick --script words.json --project <folder> [--who "<name>"] [--apart 2] [--voice full.wav] [--voice-of "<name>"|stock] [--use yes] [--out plan.json]
//        a clip for every line, none used again too soon, and which lines need new lips (with the local.mjs relip command for each).
//        --script: any transcript Odysseus makes, or { "lines": [{ "text", "start", "end", "mood", "framing" }] }. --use counts the clips as used
//   node scripts/presenter.mjs over <presenter.mp4|webm> --background <video|image|colour> --place left|right|circle|full --who "<name>" --project <folder> --out film.mp4
//        [--key auto|alpha|none|#00ff00] [--matte matte.mp4] [--size 0.6] [--side left|right] [--captions none|y0-y1|x,y,w,h] [--canvas 1920x1080]
//        [--crop x,y,w,h] [--disc #20242c] [--similarity 0.13] [--blend 0.06]     the words' place is never covered: the presenter stands beside or above it
//   node scripts/presenter.mjs sign <film.mp4> --signer signer.mp4 --kind person|machine --who "<signer>" --project <folder> --out film.signed.mp4
//        [--size 0.1667] [--standard ofcom|ami] [--side right|left] [--layout inset|beside] [--captions ...] [--keep "x,y,w,h;x,y,w,h"] [--crop x,y,w,h]
//        [--key auto|...] [--offset 0] [--hold yes] [--looked yes] [--approved-by "<Deaf signer>" | --draft yes]
//   node scripts/presenter.mjs check <film.mp4 | library.json> [--project <folder>]     the result against the same rules, measured again
//   node scripts/presenter.mjs test                                                     self-test (the picture half needs ffmpeg)
// Everyone shown needs a row under People and voices in the project's rights.md: a yes for a real person, "invented" for a made-up one.
// The same gate as local.mjs talk and relip, read again at every step, so a withdrawn yes stops a clip already in the library.
//
// Signer window, where the numbers come from (read 2026-12-11):
//   Size at least one sixth of the picture, on the right: Ofcom's Code on Television Access Services, as quoted in ITU-R Report BT.2448-1 (09/2025), annex,
//     "Size and position of a signer": https://www.itu.int/dms_pub/itu-r/opb/rep/R-REP-BT.2448-1-2025-PDF-E.pdf (Ofcom revised its code and guidelines on 2024-04-15; its own
//     pages refuse automated reading, so check the current text there before delivering to a UK broadcaster)
//   Lower right, inside the 90% action-safe area, head to belt line, hands never cropped, captions and graphics never over it, plain grey (119,119,119) behind,
//     about 1/8 of the frame, fixed place, no sound from the signer: AMI ASL Technical Specifications 2026 (Canada):
//     https://www.ami.ca/sites/default/files/2026-07/AMI_ASL_Technical%20Specifications%202026.pdf
//   Too small and the signer cannot be read: W3C technique G54, https://www.w3.org/WAI/WCAG22/Techniques/general/G54.html
//   Signing made by a machine: WFD and WASLI statement on signing avatars (2018-03-14, updated 2018-04-14): never a replacement for human signers; acceptable for
//     pre-recorded static information when deaf people advised on the signing: https://wfdeaf.org/wp-content/uploads/WFD-and-WASLI-Statement-on-Avatar-FINAL-14032018-Updated-14042018.pdf
//
// Ideas, with thanks (written fresh, no code copied): a tagged library with no clip repeated too soon and lips only where they are seen, cclank/lanshu-infinite-stream-koubo (MIT);
// pilot and cuts at pauses, cclank/lanshu-create-ai-presenter-video (MIT); picture-in-picture places, Upload-Post/avatar-mix (MIT); one locked presenter reused in every film,
// heygen-com/skills (MIT), 0xMomo-NGClubs/ai-digital-human (MIT), jiahao6635/HeyGemWeb (Apache-2.0), beatra-ai/talking-avatar-video-skill (MIT-0), PunithVT/ai-avatar-system (MIT).
// Ideas only: DFKI-SignLanguage/MMS-Player (GPL-3.0), TaekyungKi/AvatarForcing (CC BY-NC 4.0). HeyGen, Beatra and ZZAI are paid services: the maker's choice, never called here.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { faceGate } from './local.mjs';
import { answerOf } from './lora.mjs';

class Refuse extends Error { constructor(m, exit = 1) { super(m); this.exit = exit } }
const fail = (m, exit) => { throw new Refuse(m, exit) };
const r2 = v => Math.round(v * 100) / 100, r4 = v => Math.round(v * 1e4) / 1e4, even = v => Math.max(2, Math.round(v / 2) * 2), pct = v => (v * 100).toFixed(0) + ' %';
const ff = (...a) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...a], { encoding: 'utf8', maxBuffer: 1 << 28 }); if (r.error) fail('ffmpeg is needed and was not found: node scripts/doctor.mjs says how to get it'); if (r.status) fail('ffmpeg stopped: ' + (r.stderr || '').trim().split('\n').pop()) };
const rawGray = (args, vf) => { const r = spawnSync('ffmpeg', ['-v', 'error', ...args, '-vf', vf, '-an', '-pix_fmt', 'gray', '-f', 'rawvideo', '-'], { maxBuffer: 1 << 30 }); if (r.error) fail('ffmpeg is needed and was not found'); if (r.status) fail('ffmpeg stopped: ' + String(r.stderr || '').trim().split('\n').pop()); return r.stdout };
export function parse(list, allowed) {
  const flags = {}, pos = [];
  for (let i = 0; i < list.length; i++) {
    if (!list[i].startsWith('--')) { pos.push(list[i]); continue }
    const k = list[i].slice(2); if (!allowed.includes(k)) fail(`Unknown option --${k}. Use ${allowed.map(x => '--' + x).join(' ')}`);
    if (list[i + 1] === undefined || list[i + 1].startsWith('--')) fail(`--${k} needs a value after it`);
    flags[k] = list[++i]; if (YES.includes(k) && flags[k] !== 'yes') fail(`--${k} ${flags[k]}: write --${k} yes, or leave it out`);
  }
  return { flags, pos };
}
const num = (f, k, d, lo, hi) => { if (f[k] === undefined) return d; const v = Number(f[k]); if (!(v >= lo && v <= hi)) fail(`--${k} ${f[k]}: give a number from ${lo} to ${hi}`); return v };
const pick1 = (f, k, d, set) => { const v = f[k] ?? d; if (!set.includes(v)) fail(`--${k} ${v}: use ${set.join(', ')}`); return v };
const fileIn = (f, what) => { if (!f) fail(`Give ${what}`); if (!fs.existsSync(f)) fail(`File not found: ${path.resolve(f)}`); return f };
const readJson = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')) } catch (e) { fail(`${f} is not readable JSON (${e.message.split('\n')[0]})`) } };
const outMp4 = (o, ...ins) => { if (!o) fail('Give the result a name: --out film.mp4'); if (!/\.mp4$/i.test(o)) fail(`--out ${o}: name an .mp4`); if (ins.some(i => i && path.resolve(i) === path.resolve(o))) fail('--out would write over one of the files going in: give another name'); fs.mkdirSync(path.dirname(path.resolve(o)), { recursive: true }); return o };
// timed words from any transcript: a list, { words }, whisperX, or whisper.cpp (what transcript.mjs writes)
export function loadWords(J) {
  if (Array.isArray(J?.transcription)) { const L = []; for (const s of J.transcription) { const raw = String(s.text || ''), w = raw.trim(), start = (s.offsets?.from ?? 0) / 1000, end = (s.offsets?.to ?? 0) / 1000; if (!w || /^\[.*\]$/.test(w)) continue; const l = L.at(-1); if (l && (!/[\p{L}\p{N}]/u.test(w) || (!/^\s/.test(raw) && start - l.end < 0.05))) { l.w += w; l.end = Math.max(l.end, end) } else L.push({ w, start, end }) } return L }
  const L = Array.isArray(J) ? J : J?.words || J?.word_segments || J?.segments?.flatMap(s => s.words || []) || [];
  return L.map(x => ({ w: String(x.word ?? x.w ?? x.text ?? '').trim(), start: Number(x.start), end: Number(x.end ?? x.start) })).filter(x => x.w && Number.isFinite(x.start) && Number.isFinite(x.end)).sort((a, b) => a.start - b.start);
}
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'ody presenter '));

export function probe(f) {
  const r = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,codec_name,width,height,r_frame_rate,avg_frame_rate,pix_fmt:stream_tags=alpha_mode:format=duration', '-of', 'json', f], { encoding: 'utf8' });
  if (r.error) fail('ffprobe is needed and was not found'); let j; try { j = JSON.parse(r.stdout) } catch { j = {} }
  const v = (j.streams || []).find(s => s.codec_type === 'video'); if (!v) fail(`${f} has no picture ffprobe can read`);
  const rate = s => { const [a, b = 1] = String(s).split('/').map(Number); return a / b || 0 }, tags = Object.fromEntries(Object.entries(v.tags || {}).map(([k, x]) => [k.toLowerCase(), x]));
  return { w: v.width, h: v.height, fps: r4(rate(v.avg_frame_rate) || rate(v.r_frame_rate)) || 25, dur: Number(j.format?.duration) || 0, codec: v.codec_name, alpha: /^(yuva|rgba|argb|bgra|abgr|gbrap|ya)/.test(v.pix_fmt || '') || tags.alpha_mode === '1', audio: (j.streams || []).some(s => s.codec_type === 'audio') };
}

// ---------- places. Boxes are [x, y, w, h] as shares of the frame
export const overlap = (a, b) => { if (!a || !b) return 0; const w = Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0]), h = Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]); return w > 1e-6 && h > 1e-6 ? w * h : 0 };
const box4 = (s, k) => { const b = String(s).split(',').map(Number); if (b.length !== 4 || b.some(v => !(v >= 0 && v <= 1)) || !b[2] || !b[3] || b[0] + b[2] > 1.0001 || b[1] + b[3] > 1.0001) fail(`--${k} ${s}: give x,y,width,height as shares of the frame, inside it (0.6,0.1,0.3,0.4)`); return b };
// where the words go: captions.mjs sets them low on a wide film, and from just under the middle on a tall one
export function captionBox(s, W, H) {
  if (s === undefined) return H > W ? [0.04, 0.55, 0.86, 0.29] : [0.1, 0.8, 0.8, 0.17];
  if (s === 'none') return null;
  const m = /^([\d.]+)-([\d.]+)$/.exec(s); if (m) { const [a, b] = [+m[1], +m[2]]; if (!(a >= 0 && b <= 1 && a < b)) fail(`--captions ${s}: give the band as top-bottom, 0 to 1 (0.66-0.84)`); return [0.04, a, 0.92, r4(b - a)] }
  return box4(s, 'captions');
}
// the presenter's box for a place: ratio is their own width / height in pixels. It never touches the captions box, or it is refused
export function placeBox(place, { W, H, ratio, cap, size, side = 'right' }) {
  const tall = H > W, top = tall ? 0.1 : 0.05, edge = tall ? 0.04 : 0.03, gap = 0.015, wOf = h => h * ratio * H / W;
  const floor = (x, w, want) => { const b = [x, 1 - want, w, want]; return overlap(b, cap) ? cap[1] - gap : 1 }; // down to the frame's foot when the words are elsewhere
  let b;
  if (place === 'circle') {
    const d = size ?? (tall ? 0.2 : 0.3), w = d * H / W, x = side === 'left' ? edge : 1 - edge - w, foot = cap && overlap([x, 0, w, 1], cap) ? cap[1] - gap : 1 - edge;
    b = [x, foot - d, w, d];
  } else if (place === 'full') {
    if (!cap) return [0, 0, 1, 1];
    const room = cap[1] - gap - top, h = size ?? Math.min(room, 1 / wOf(1)); b = [(1 - wOf(h)) / 2, cap[1] - gap - h, wOf(h), h];
  } else {
    const maxW = tall ? 0.6 : 0.46, most = foot => Math.min(foot - top, maxW / wOf(1));
    let h = size ?? Math.min(tall ? 0.45 : 0.8, most(1)), x = place === 'left' ? edge : 1 - edge - wOf(h); const foot = floor(x, wOf(h), h);
    if (size === undefined && foot < 1) { h = Math.min(h, most(foot)); x = place === 'left' ? edge : 1 - edge - wOf(h) }
    b = [x, foot - h, wOf(h), h];
  }
  b = b.map(r4);
  if (b[1] < top - 0.001 || b[0] < -0.001 || b[0] + b[2] > 1.001) fail(`--size ${r2(b[3])} of the height does not fit ${place === 'circle' ? 'a circle' : 'the ' + place} here: it would leave the frame or reach the words. Make it smaller, move the words with --captions, or pass --captions none`);
  if (overlap(b, cap)) fail('The presenter would cover the place of the captions: make --size smaller or say where the words go with --captions');
  return b;
}

// ---------- cutting the presenter out
const YES = ['use', 'hold', 'looked', 'draft']; // flags that mean something only as "yes"
let COLOURS = null; // ffmpeg's own list of colour names
const named = c => { if (!/^[a-z]+$/i.test(c)) return null; COLOURS ??= new Set((spawnSync('ffmpeg', ['-hide_banner', '-colors'], { encoding: 'utf8' }).stdout || '').split(/\r?\n/).map(l => l.split(/\s+/)[0].toLowerCase())); return COLOURS.has(c.toLowerCase()) ? c : null };
const hex = c => { const m = /^(?:#|0x)?([0-9a-f]{6})$/i.exec(c); return m ? '0x' + m[1].toLowerCase() : null };
function corners(f) { // the colour in the two top corners: a screen if both agree and one channel leads
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', f, '-frames:v', '1', '-vf', 'scale=40:40:flags=area', '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-'], { maxBuffer: 1 << 24 }), b = r.stdout; if (!b || b.length < 4800) return null;
  const avg = x0 => { const s = [0, 0, 0]; for (let y = 1; y < 5; y++) for (let x = x0; x < x0 + 4; x++) for (let c = 0; c < 3; c++) s[c] += b[(y * 40 + x) * 3 + c] / 16; return s }, L = avg(1), R = avg(35);
  const led = s => s[1] > 80 && s[1] > 1.35 * Math.max(s[0], s[2]) ? 'green' : s[2] > 80 && s[2] > 1.35 * Math.max(s[0], s[1]) ? 'blue' : null;
  return led(L) && led(L) === led(R) && L.every((v, i) => Math.abs(v - R[i]) < 45) ? { kind: led(L), colour: '0x' + L.map((v, i) => Math.round((v + R[i]) / 2).toString(16).padStart(2, '0')).join('') } : null;
}
// { kind, args (how to open the file), chain (from [0:v] to a picture with alpha) , matte }
export function cutter(f, p, flags) {
  const want = flags.key ?? 'auto', sim = num(flags, 'similarity', 0.13, 0.01, 0.5), blend = num(flags, 'blend', 0.06, 0, 0.5);
  if (flags.matte) { const m = probe(fileIn(flags.matte, 'the matte')); if (Math.abs(m.dur - p.dur) > 0.15) fail(`The matte lasts ${r2(m.dur)} s and the presenter ${r2(p.dur)} s: a matte must match its clip frame for frame`); return { kind: 'matte', args: ['-i', f], matte: flags.matte } }
  if (want === 'alpha' || (want === 'auto' && p.alpha)) { if (!p.alpha) fail(`${f} carries no transparency: use a WebM or MOV with alpha, a green screen, or --matte`); return { kind: 'alpha', args: [...(p.codec === 'vp9' ? ['-c:v', 'libvpx-vp9'] : p.codec === 'vp8' ? ['-c:v', 'libvpx'] : []), '-i', f], chain: 'format=yuva444p' } }
  if (want === 'none') return { kind: 'none', args: ['-i', f], chain: 'format=yuva444p' };
  let c = want === 'auto' ? corners(f) : { colour: hex(want) }; if (want !== 'auto' && !c.colour) fail(`--key ${want}: use auto, alpha, none or a colour like #00ff00`);
  if (!c) return { kind: 'none', args: ['-i', f], chain: 'format=yuva444p' };
  const v = parseInt(c.colour.slice(2), 16), g = (v >> 8) & 255, b = v & 255, r = v >> 16, spill = g > Math.max(r, b) ? ',despill=type=green:mix=0.5:expand=0' : b > Math.max(r, g) ? ',despill=type=blue:mix=0.5:expand=0' : '';
  return { kind: 'key', colour: c.colour, args: ['-i', f], chain: `format=yuva444p,chromakey=${c.colour}:${sim}:${blend}${spill}` };
}
const keyed = (cut, p, iMatte) => cut.kind === 'matte' ? `[${iMatte}:v]fps=${p.fps},scale=${p.w}:${p.h},format=gray[mt];[0:v]fps=${p.fps},format=yuv444p[pv];[pv][mt]alphamerge[cut]` : `[0:v]fps=${p.fps},${cut.chain}[cut]`;
// the see-through map, small, 4 a second: the box the person ever fills, and how clean the key is
export function alphaStats(cut, p) {
  const N = 160, M = Math.max(2, Math.round(N * p.h / p.w / 2) * 2), a = [...cut.args, ...(cut.matte ? ['-i', cut.matte] : [])];
  const r = spawnSync('ffmpeg', ['-v', 'error', ...a, '-filter_complex', `${keyed(cut, p, 1)};[cut]alphaextract,fps=4,scale=${N}:${M}:flags=area,format=gray[o]`, '-map', '[o]', '-f', 'rawvideo', '-'], { maxBuffer: 1 << 30 });
  if (r.status) fail('The presenter could not be cut out: ' + String(r.stderr || '').trim().split('\n').pop());
  const b = r.stdout, n = Math.floor(b.length / (N * M)); let x0 = N, y0 = M, x1 = -1, y1 = -1, solid = 0, soft = 0, corner = 0;
  for (let i = 0; i < n * N * M; i++) { const v = b[i], k = i % (N * M), x = k % N, y = (k / N) | 0; if (v > 215) solid++; else if (v > 40) soft++; if (v > 60) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y } if (y < 4 && (x < 4 || x >= N - 4)) corner = Math.max(corner, v) }
  const tot = n * N * M || 1; return { box: x1 < 0 ? null : [x0 / N, y0 / M, (x1 + 1 - x0) / N, (y1 + 1 - y0) / M], solid: solid / tot, soft: soft / Math.max(1, solid + soft), corner };
}
const PICTURE = /\.(png|jpe?g|webp|bmp|tiff?)$/i;
const MASK = { // drawn once as a picture: a circle, a rounded card, a foot that fades out
  circle: () => `255*clip(W/2-hypot(X-(W-1)/2\\,Y-(H-1)/2)+0.5\\,0\\,1)`,
  card: r => `255*clip(${r}-hypot(max(0\\,max(${r}-X\\,X-(W-1-${r})))\\,max(0\\,max(${r}-Y\\,Y-(H-1-${r}))))+0.5\\,0\\,1)`,
  fade: () => `255*clip((H-1-Y)/(0.14*H)\\,0\\,1)`,
};
const drawMask = (expr, w, h, to) => ff('-f', 'lavfi', '-i', `color=c=black:s=${w}x${h},format=gray`, '-vf', `geq=lum='${expr}'`, '-frames:v', '1', to);
const sidecar = f => f + '.presenter.json';

const OVER = ['background', 'place', 'who', 'project', 'out', 'key', 'matte', 'size', 'side', 'captions', 'canvas', 'crop', 'disc', 'similarity', 'blend'];
export function over(file, f) {
  fileIn(file, 'the presenter: node scripts/presenter.mjs over <presenter.mp4> --background <video|image|colour> --place right --who "<name>" --project <folder> --out film.mp4');
  if (!f.background) fail('Give the background: --background <video, image or colour>');
  const person = faceGate(f.project, f.who), place = pick1(f, 'place', 'right', ['left', 'right', 'circle', 'full']), side = pick1(f, 'side', 'right', ['left', 'right']), p = probe(file);
  const isFile = fs.existsSync(f.background), colour = isFile ? null : hex(f.background) || named(f.background); if (!isFile && !colour) fail(`The background ${f.background} is neither a file here nor a colour ffmpeg knows: check the spelling of the path, or write a colour like navy or #20242c`);
  const still = isFile && PICTURE.test(f.background), bg = isFile && !still ? probe(f.background) : null, out = outMp4(f.out, file, isFile && f.background);
  let W, H; if (f.canvas) { const m = /^(\d{3,4})x(\d{3,4})$/.exec(f.canvas); if (!m) fail(`--canvas ${f.canvas}: write it as 1920x1080`); [W, H] = [+m[1], +m[2]] } else if (bg) [W, H] = [bg.w, bg.h]; else [W, H] = p.h > p.w ? [1080, 1920] : [1920, 1080];
  W = even(W); H = even(H);
  const cap = captionBox(f.captions, W, H), cut = cutter(file, p, f), notes = []; let region, st = null;
  if (cut.kind === 'none') {
    if (place === 'full') fail('full shows the presenter over the background, so they must be cut out: a clip with alpha, a green screen, or --matte');
    const want = place === 'circle' ? 1 : 0.8, rw = Math.min(1, want * p.h / p.w); region = f.crop ? box4(f.crop, 'crop') : [(1 - rw) / 2, 0, rw, Math.min(1, rw * p.w / p.h / want)];
    notes.push('no transparency and no green screen found, so the presenter keeps their own background inside the ' + (place === 'circle' ? 'circle' : 'card'));
  } else {
    st = alphaStats(cut, p); if (!st.box || st.solid < 0.01) fail(`Cutting out left nothing of the presenter (${cut.kind}${cut.colour ? ' ' + cut.colour : ''}): lower --similarity, or check the matte`);
    if (st.solid > 0.97) fail(`Cutting out removed nothing (${cut.kind}${cut.colour ? ' ' + cut.colour : ''}): name the screen's colour with --key #rrggbb`);
    if (st.corner > 60 && cut.kind === 'key') notes.push('WATCH: some of the screen is left in the top corners (uneven light): raise --similarity a little');
    if (st.soft > 0.15) notes.push(`WATCH: ${pct(st.soft)} of the presenter is half see-through: look at hair and clothes, lower --similarity or --blend`);
    const m = 0.02, [x, y, w, h] = st.box, x0 = Math.max(0, x - m), y0 = Math.max(0, y - m); region = f.crop ? box4(f.crop, 'crop') : [x0, y0, Math.min(1, x + w + m) - x0, Math.min(1, y + h + m) - y0];
    if (place === 'circle' && !f.crop) { const sq = Math.min(region[2] * p.w, region[3] * p.h); region = [region[0] + (region[2] - sq / p.w) / 2, region[1], sq / p.w, sq / p.h] } // head and shoulders: the top square
  }
  const cw = even(region[2] * p.w), ch = even(region[3] * p.h), cx = Math.floor(region[0] * p.w), cy = Math.floor(region[1] * p.h), box = placeBox(place, { W, H, ratio: place === 'circle' ? 1 : cw / ch, cap, size: f.size === undefined ? undefined : num(f, 'size', 0, 0.1, 1), side });
  let [bx, by, bw, bh] = [Math.round(box[0] * W), Math.round(box[1] * H), even(box[2] * W), even(box[3] * H)];
  const cutFoot = cut.kind !== 'none' && region[1] + region[3] > 0.97, floats = by + bh < H - 3, whole = place === 'full' && !cap;
  const dir = tmp(), mask = path.join(dir, 'mask.png'); let masked = true;
  if (place === 'circle') drawMask(MASK.circle(), bw, bh, mask); else if (cut.kind === 'none') drawMask(MASK.card(Math.round(Math.min(bw, bh) * 0.06)), bw, bh, mask); else if (cutFoot && floats) drawMask(MASK.fade(), bw, bh, mask); else masked = false; // a body that ends in mid-air fades out instead of being sawn off
  const a = [...cut.args], iM = cut.matte ? 1 : -1, iB = cut.matte ? 2 : 1, iK = iB + 1; if (cut.matte) a.push('-i', cut.matte);
  if (colour) a.push('-f', 'lavfi', '-i', `color=c=${colour}:s=${W}x${H}:r=${p.fps}`); else if (still) a.push('-loop', '1', '-framerate', String(p.fps), '-i', f.background); else { a.push('-stream_loop', '-1', '-i', f.background); if (bg.dur < p.dur - 0.05) notes.push(`the background is ${r2(bg.dur)} s, so it loops under ${r2(p.dur)} s of talk: check the join`); if (bg.audio) notes.push("the background's own sound is left out") }
  if (masked) a.push('-loop', '1', '-framerate', String(p.fps), '-i', mask);
  const disc = f.disc ? hex(f.disc) || named(f.disc) || fail(`--disc ${f.disc} is not a colour: write a name like navy, or #20242c`) : '0x20242c';
  let g = keyed(cut, p, iM) + `;[cut]${whole ? `scale=${W}:${H}:force_original_aspect_ratio=increase:flags=lanczos,crop=${W}:${H}` : `crop=${cw}:${ch}:${cx}:${cy},scale=${bw}:${bh}:flags=lanczos`},setsar=1[p0]`;
  if (place === 'circle' && cut.kind !== 'none') g += `;color=c=${disc}:s=${bw}x${bh}:r=${p.fps}[dc];[dc][p0]overlay=shortest=1:format=yuv444,format=yuva444p[p1]`; else g += ';[p0]null[p1]';
  if (masked) g += `;[p1]split[pc][pa];[pa]alphaextract,format=gray[al];[${iK}:v]format=gray[mk];[al][mk]blend=all_mode=multiply:shortest=1[am];[pc][am]alphamerge[p2]`; else g += ';[p1]null[p2]';
  g += `;[${iB}:v]scale=${W}:${H}:force_original_aspect_ratio=increase:flags=lanczos,crop=${W}:${H},setsar=1,fps=${p.fps}[bg];[bg][p2]overlay=${whole ? '0:0' : bx + ':' + by}:format=yuv444,format=yuv420p[v]`;
  ff(...a, '-filter_complex', g, '-map', '[v]', '-map', '0:a?', '-t', String(p.dur), '-r', String(p.fps), '-c:v', 'libx264', '-crf', '16', '-preset', 'medium', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', out);
  fs.rmSync(dir, { recursive: true, force: true });
  const rec = { version: 1, job: 'over', when: new Date().toISOString(), presenter: path.resolve(file), who: f.who, person, project: path.resolve(f.project), background: isFile ? path.resolve(f.background) : colour, place, cut: cut.kind, box: whole ? [0, 0, 1, 1] : box, captions: cap, canvas: [W, H], fps: p.fps, seconds: r2(p.dur) };
  fs.writeFileSync(sidecar(out), JSON.stringify(rec, null, 2)); if (!p.audio) notes.push('the presenter clip has no sound');
  return [`presenter over ${isFile ? path.basename(f.background) : colour}: ${path.resolve(out)} (${W}x${H}, ${r2(p.dur)} s, cut out by ${cut.kind === 'key' ? 'screen colour ' + cut.colour : cut.kind})`, `  ${f.who} (${person}) at ${rec.box.map(v => r2(v)).join(', ')}; the words' place ${cap ? cap.map(v => r2(v)).join(', ') + ' stays clear' : 'is not used (--captions none)'}`, ...notes.map(n => '  ' + n), `Look at it: node scripts/presenter.mjs check "${out}"`].join('\n');
}

// ---------- the signer
export const STANDARDS = { ofcom: { min: 1 / 6, name: 'one sixth of the picture (Ofcom, in ITU-R BT.2448-1)' }, ami: { min: 1 / 8, name: 'one eighth of the frame (AMI 2026)' } };
// area: share of the picture; ratio: the signer picture's width / height. Right by default, inside action-safe, above the words
export function signBox(area, ratio, W, H, { cap, side = 'right' } = {}) {
  const tall = H > W, h = Math.sqrt(area * (W / H) / ratio), w = area / h, right = tall ? 0.82 : 0.95, x = side === 'left' ? 0.05 : right - w; // on a phone the app's buttons sit right of 0.82
  const foot = cap && overlap([x, 0, w, 1], cap) ? Math.min(0.95, cap[1] - 0.01) : 0.95;
  return [x, foot - h, w, h].map(r4);
}
export function signFaults({ box, cap, keep = [], min, kind, approved, draft, layout }) {
  const L = [];
  if (box[2] * box[3] < min - 0.0012) L.push(`the signer fills ${(box[2] * box[3] * 100).toFixed(1)} % of the picture and needs ${(min * 100).toFixed(1)} %`);
  if (box[0] < 0.0499 || box[1] < 0.0499 || box[0] + box[2] > 0.9502 || box[1] + box[3] > 0.9502) L.push('the signer window leaves the 90 % action-safe area');
  if (layout !== 'beside' && overlap(box, cap)) L.push('the signer window covers the captions (or the captions cover the signer)');
  if (layout !== 'beside') for (const k of keep) if (overlap(box, k) > 0.02 * k[2] * k[3]) L.push(`the signer window covers something you marked to keep (${k.map(r2).join(', ')})`);
  if (kind === 'machine' && !approved && !draft) L.push('the signing was made by a machine and no Deaf signer has approved it');
  return L;
}
// how full of detail the picture under the window is, second by second, against the whole frame
export function underWindow(film, dur, [x, y, w, h]) {
  const N = 96, M = 54, b = rawGray(['-i', film], `fps=2,scale=${N}:${M}:flags=area`), n = Math.floor(b.length / (N * M)), busy = [];
  for (let f = 0; f < n; f++) { let a = 0, an = 0, i = 0, inn = 0;
    for (let r = 1; r < M; r++) for (let c = 1; c < N; c++) { const k = f * N * M + r * N + c, d = Math.abs(b[k] - b[k - 1]) + Math.abs(b[k] - b[k - N]), X = (c + 0.5) / N, Y = (r + 0.5) / M; a += d; an++; if (X >= x && X <= x + w && Y >= y && Y <= y + h) { i += d; inn++ } }
    const all = a / an, inside = i / (inn || 1); if (inside > 5 && inside > 1.35 * all) busy.push(r2(f / 2)) }
  return { frames: n, busy };
}
const spans = (t, step) => { const L = []; for (const v of t) { const l = L.at(-1); if (l && v - l[1] <= step * 1.5) l[1] = v; else L.push([v, v]) } return L.map(([a, b]) => `${a.toFixed(1)} to ${(b + step).toFixed(1)} s`).join(', ') };
// movement inside a box, second by second: is the signer there, and do the hands reach the side or top edge
export function signerMotion(f, crop) {
  const N = 64, c = crop ? `crop=iw*${crop[2]}:ih*${crop[3]}:iw*${crop[0]}:ih*${crop[1]},` : '', b = rawGray(['-i', f], `${c}fps=10,scale=${N}:${N}:flags=area`), n = Math.floor(b.length / (N * N)), per = [], edge = [];
  for (let s = 0; s * 10 + 1 < n; s++) { let m = 0, e = 0, k = 0;
    for (let i = s * 10 + 1; i < Math.min(n, s * 10 + 11); i++, k++) { let d = 0, ed = 0; for (let j = 0; j < N * N; j++) { const v = Math.abs(b[i * N * N + j] - b[(i - 1) * N * N + j]), X = j % N, Y = (j / N) | 0; d += v; if (v > 28 && (X < 2 || X >= N - 2 || Y < 2) && Y < N - 4) ed++ } m += d / (N * N); if (ed >= 3) e++ }
    per.push(m / (k || 1)); if (e >= 2) edge.push(s) }
  return { per, edge };
}
const stillRuns = (per, least = 6) => { const L = []; let a = -1; per.concat([9]).forEach((v, i) => { if (v < 0.12) { if (a < 0) a = i } else { if (a >= 0 && i - a >= least) L.push([a, i]); a = -1 } }); return L };
function approvedBy(f) { // a Deaf signer's yes to this signing, on the rights sheet
  if (!f['approved-by']) return null; const a = answerOf(f.project, f['approved-by']);
  if (a.says !== 'yes' || !a.rows.some(r => r.cells.some(x => x !== r.name && /\bdeaf\b/i.test(x)))) fail(`${f['approved-by']} has no row in ${path.join(f.project, 'rights.md')} that approves this signing: under People and voices write | ${f['approved-by']} | Deaf signer, watched the signing in this film | yes, 2026-12-01 |. Only write it once they have watched it and said yes`, 2);
  return f['approved-by'];
}
const SIGN = ['signer', 'kind', 'who', 'project', 'out', 'size', 'standard', 'side', 'layout', 'captions', 'keep', 'crop', 'key', 'similarity', 'blend', 'matte', 'offset', 'hold', 'looked', 'approved-by', 'draft'];
export function sign(film, f) {
  fileIn(film, 'the film: node scripts/presenter.mjs sign <film.mp4> --signer signer.mp4 --kind person --who "<signer>" --project <folder> --out film.signed.mp4'); fileIn(f.signer, 'the signer: --signer signer.mp4');
  if (!['person', 'machine'].includes(f.kind)) fail('Say who signs: --kind person (a signer filmed for this film) or --kind machine (an avatar, or signing made by AI)');
  const draft = f.draft === 'yes', out = outMp4(f.out, film, f.signer);
  if (!f.project) fail('Add --project <folder>, whose rights.md has the signer under People and voices'); const person = faceGate(f.project, f.who), approved = approvedBy(f);
  if (f.kind === 'machine' && !approved && !draft) fail('Signing made by a machine is not used as a finished track until a Deaf signer has watched it and approved it. Sign languages carry meaning in the face, the body and the use of space, generated signing gets these wrong in ways a hearing maker cannot see, and the people who depend on it would be the ones misled (WFD and WASLI, 2018). Ask a Deaf signer, then add --approved-by "<name>"; or make a marked draft to show them with --draft yes', 2);
  if (draft && !/draft/i.test(path.basename(out))) fail('A draft must say so in its name: --out film.draft.mp4');
  const F = probe(film), S = probe(f.signer), std = STANDARDS[pick1(f, 'standard', 'ofcom', Object.keys(STANDARDS))], layout = pick1(f, 'layout', 'inset', ['inset', 'beside']), side = pick1(f, 'side', 'right', ['right', 'left']), off = num(f, 'offset', 0, 0, 30), notes = [];
  const W = even(F.w), H = even(F.h), cap = captionBox(f.captions, W, H), keep = (f.keep || '').split(';').filter(Boolean).map(s => box4(s, 'keep')), crop = f.crop ? box4(f.crop, 'crop') : null;
  if (S.fps < 23.9) fail(`The signer clip runs at ${S.fps} frames a second: fingers blur together under 24. Use the original recording`);
  const end = off + S.dur, gap = F.dur - end; if (gap > 0.5) fail(`The signer stops ${gap.toFixed(1)} s before the film ends (${end.toFixed(1)} s against ${F.dur.toFixed(1)} s): the signing must run the whole film. Film the rest, or let the signer wait on screen to the end. The signing is never stretched`);
  if (gap < -0.5 && f.hold !== 'yes') fail(`The signer needs ${(-gap).toFixed(1)} s more than the film has: give the film more time in the edit, or add --hold yes to hold the film's last frame until the signing ends`);
  const dur = gap < -0.5 ? end : F.dur, ratio = (crop ? crop[2] * S.w / (crop[3] * S.h) : S.w / S.h); if (ratio > 1.45) notes.push(`WATCH: the signer clip is wide (${r2(ratio)} to 1), so the person is small in their window: trim the empty sides with --crop x,y,w,h, keeping every reach of the hands`);
  const area = num(f, 'size', std.min + 0.001, 0.02, 0.5); let box, fw = 1, fx = 0, fy = 0;
  if (layout === 'beside') { if (H >= W) fail('--layout beside is for wide films; on a tall one use the inset'); box = signBox(area, ratio, W, H, { side }); box[1] = r4((1 - box[3]) / 2); fw = r4(1 - box[2] - 0.05 - 0.04); fx = side === 'right' ? 0.02 : 1 - 0.02 - fw; fy = (1 - fw) / 2 } else box = signBox(area, ratio, W, H, { cap, side });
  const faults = signFaults({ box, cap, keep, min: std.min, kind: f.kind, approved, draft, layout }); if (faults.length) fail(`Not made: ${faults.join('; ')}. Change --size, --side or --captions, trim the signer clip's empty sides with --crop, or use --layout beside, which covers nothing`, 2);
  let under = null;
  if (layout === 'inset') {
    under = underWindow(film, F.dur, box); const sheet = out.replace(/\.mp4$/i, '') + '.under.jpg';
    ff('-i', film, '-vf', `fps=${12 / Math.max(F.dur, 0.5)},crop=iw*${box[2]}:ih*${box[3]}:iw*${box[0]}:ih*${box[1]},scale=320:-2,tile=4x3:padding=6`, '-frames:v', '1', sheet);
    if (under.busy.length && f.looked !== 'yes') fail(`Not made yet: the picture under the signer is busier than the rest of the frame at ${spans(under.busy, 0.5)}. Look at ${path.resolve(sheet)} (what the window hides, twelve moments): if nothing there matters, run again with --looked yes; if it does, use --layout beside, --side ${side === 'right' ? 'left' : 'right'}, or move it in the film`, 2);
    notes.push(under.busy.length ? `busy under the window at ${spans(under.busy, 0.5)}, looked at by the maker (${path.basename(sheet)})` : `nothing busy under the window; what it hides: ${path.basename(sheet)}`);
  }
  const cut = cutter(f.signer, S, f), mo = signerMotion(f.signer, crop); if (mo.edge.length) notes.push(`WATCH: movement reaches the side or top edge of the signer's picture at ${spans(mo.edge, 1)}: hands must never be cropped`);
  const [bx, by, bw, bh] = [Math.round(box[0] * W), Math.round(box[1] * H), even(box[2] * W), even(box[3] * H)], a = [...cut.args]; let iF = 1; if (cut.matte) { a.push('-i', cut.matte); iF = 2 } a.push('-i', film);
  const extra = Math.max(0, dur - F.dur), film2 = even(fw * W), film2h = even(fw * H), pad = r2(dur + 1);
  let g = keyed(cut, S, 1) + `;[cut]${crop ? `crop=iw*${crop[2]}:ih*${crop[3]}:iw*${crop[0]}:ih*${crop[1]},` : ''}scale=${bw}:${bh}:flags=lanczos,setsar=1[sg];color=c=0x777777:s=${bw}x${bh}:r=${S.fps}[gy];[gy][sg]overlay=shortest=1:format=yuv444[w0];[w0]${draft ? `drawbox=color=red:t=${Math.max(4, Math.round(bh * 0.03))},` : ''}fps=${F.fps},tpad=start_duration=${off}:start_mode=clone:stop_mode=clone:stop_duration=${pad}[sw]`;
  g += `;[${iF}:v]scale=${W}:${H},setsar=1,fps=${F.fps}${extra ? `,tpad=stop_mode=clone:stop_duration=${pad}` : ''}[f0]`;
  g += layout === 'beside' ? `;[f0]scale=${film2}:${film2h}:flags=lanczos,pad=${W}:${H}:${Math.round(fx * W)}:${Math.round(fy * H)}:color=0x16181c[fb]` : ';[f0]null[fb]';
  g += `;[fb][sw]overlay=${bx}:${by}:format=yuv444,format=yuv420p[v]${F.audio && extra ? `;[${iF}:a]apad[au]` : ''}`;
  ff(...a, '-filter_complex', g, '-map', '[v]', ...(F.audio ? ['-map', extra ? '[au]' : `${iF}:a`] : []), '-t', String(dur), '-r', String(F.fps), '-c:v', 'libx264', '-crf', '16', '-c:a', extra ? 'aac' : 'copy', '-movflags', '+faststart', out);
  fs.writeFileSync(sidecar(out), JSON.stringify({ version: 1, job: 'sign', when: new Date().toISOString(), film: path.resolve(film), signer: path.resolve(f.signer), kind: f.kind, who: f.who || null, person, approved_by: approved, draft, project: path.resolve(f.project), standard: f.standard || 'ofcom', layout, box, captions: layout === 'beside' ? null : cap, keep: layout === 'beside' ? [] : keep, under: under ? { busy: under.busy, looked: f.looked === 'yes' } : null, offset: off, seconds: r2(dur), film_seconds: r2(F.dur), canvas: [W, H] }, null, 2));
  return [`signed film${draft ? ' (DRAFT, red frame, not for posting)' : ''}: ${path.resolve(out)} (${dur.toFixed(1)} s)`, `  signer ${(box[2] * box[3] * 100).toFixed(1)} % of the picture, ${side}, at ${box.map(v => r2(v)).join(', ')}; needs ${std.name}`, f.kind === 'machine' ? (approved ? `  machine-made signing, approved by ${approved}` : '  machine-made signing: show it to a Deaf signer before it is used') : `  signed by ${f.who}`, ...notes.map(n => '  ' + n), `Keep the film without a signer too, and caption both. Check it: node scripts/presenter.mjs check "${out}"`].join('\n');
}

// ---------- the library
const libFile = f => f.library || path.join(process.env.ODYSSEUS_HOME || path.join(os.homedir(), '.odysseus'), 'presenter-library.json');
const loadLib = f => { const p = libFile(f); if (!fs.existsSync(p)) return { version: 1, clips: [] }; const j = readJson(p); if (!Array.isArray(j.clips)) fail(`${p} is not a presenter library (no clips list)`); return j };
const saveLib = (f, j) => { const p = libFile(f); fs.mkdirSync(path.dirname(path.resolve(p)), { recursive: true }); fs.writeFileSync(p, JSON.stringify(j, null, 2)); return p };
const FRAMING = { cu: 'close-up', mcu: 'chest up', ms: 'waist up', mws: 'thighs up' }, norm = s => String(s || '').toLowerCase().replace(/[’']/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const ADD = ['who', 'project', 'says', 'words', 'mood', 'framing', 'from', 'to', 'mouth', 'library'];
export function libAdd(file, f) {
  fileIn(file, 'the clip: node scripts/presenter.mjs library add <clip.mp4> --who "<name>" --project <folder> --says "..." --mood warm --framing mcu');
  const person = faceGate(f.project, f.who), p = probe(file), from = num(f, 'from', 0, 0, p.dur), to = num(f, 'to', r2(p.dur), 0, p.dur + 0.01); if (to - from < 0.5) fail(`A stretch of ${r2(to - from)} s is too short to use: give at least half a second`);
  if (f.framing && !FRAMING[f.framing]) fail(`--framing ${f.framing}: use ${Object.entries(FRAMING).map(([k, v]) => k + ' (' + v + ')').join(', ')}`); if (f.mouth && f.mouth !== 'hidden') box4(f.mouth, 'mouth');
  const says = f.says ?? (f.words ? loadWords(readJson(fileIn(f.words, 'the words'))).filter(w => w.start >= from - 0.05 && w.end <= to + 0.05).map(w => w.w).join(' ') : '');
  const lib = loadLib(f), full = path.resolve(file); if (lib.clips.some(c => c.file === full && Math.abs(c.from - from) < 0.05 && Math.abs(c.to - to) < 0.05)) fail(`That stretch of ${path.basename(file)} is already in the library`);
  const n = Math.max(0, ...lib.clips.map(c => +c.id.slice(1))) + 1, c = { id: 'c' + String(n).padStart(2, '0'), who: f.who, person, project: path.resolve(f.project), file: full, from: r2(from), to: r2(to), seconds: r2(to - from), w: p.w, h: p.h, fps: p.fps, says, mood: (f.mood || 'neutral').toLowerCase(), framing: f.framing || null, mouth: f.mouth || null, used: 0 };
  lib.clips.push(c); const at = saveLib(f, lib); return `added ${c.id}: ${c.who} (${person}), ${c.seconds} s, ${c.mood}${c.framing ? ', ' + FRAMING[c.framing] : ''}${says ? `, says "${says.slice(0, 60)}"` : ', no words noted'}\n  library: ${path.resolve(at)} (${lib.clips.length} clip${lib.clips.length === 1 ? '' : 's'})`;
}
export function libList(f) {
  const L = loadLib(f).clips.filter(c => !f.who || c.who.toLowerCase() === f.who.toLowerCase()); if (!L.length) return `No clips${f.who ? ' of ' + f.who : ''} in ${path.resolve(libFile(f))} yet: node scripts/presenter.mjs library add <clip.mp4> --who "<name>" --project <folder>`;
  return L.map(c => `${c.id}  ${c.who} (${c.person})  ${String(c.seconds).padStart(5)} s  ${c.mood}  ${c.framing || '-'}  used ${c.used}x  ${path.basename(c.file)}${c.from ? ' from ' + c.from + ' s' : ''}${c.says ? `  "${c.says.slice(0, 50)}"` : ''}${fs.existsSync(c.file) ? '' : '  FILE MISSING'}`).join('\n');
}
// a script's lines: given as lines, or words grouped at sentence ends and long breaths
export function scriptLines(J) {
  if (Array.isArray(J.lines)) return J.lines.map((l, i) => { if (!(Number(l.end) > Number(l.start)) || !l.text) fail(`Line ${i + 1} of the script needs "text", "start" and "end" (seconds)`); return { ...l, start: +l.start, end: +l.end } });
  const W = loadWords(J), L = []; if (!W.length) fail('The script file has no timed words: give a transcript (transcript.mjs, whisperX) or { "lines": [{ "text", "start", "end" }] }');
  for (const w of W) { const l = L.at(-1); if (!l || /[.!?…。！？]["')\]]*$/.test(l.text) || w.start - l.end > 0.6 || w.end - l.start > 12) L.push({ text: w.w, start: w.start, end: w.end }); else { l.text += ' ' + w.w; l.end = w.end } } return L;
}
// one clip per line. A clip long enough for the line up to the next one, in the line's mood, not the same framing twice running, least used first,
// and never again within --apart lines. What cannot be met is said, not hidden
export function pickClips(lines, clips, { apart = 2 } = {}) {
  const uses = new Map(), last = new Map(); let prev = null;
  return lines.map((l, i) => {
    const need = r2((lines[i + 1]?.start ?? l.end) - (i ? l.start : 0)), mood = l.mood || (/\?["')\]]*$/.test(l.text) ? 'curious' : null);
    const score = c => (norm(c.says) && norm(c.says) === norm(l.text) ? 50 : 0) + (mood && c.mood === mood ? 4 : 0) + (l.framing && c.framing === l.framing ? 4 : 0) + (prev && c.framing && c.framing !== prev.framing ? 2 : 0) - 3 * (uses.get(c.id) || 0) - Math.min(3, c.used) - Math.min(2, Math.max(0, c.seconds - need) * 0.1);
    const long = clips.filter(c => c.seconds + 0.04 >= need), far = long.filter(c => !last.has(c.id) || i - last.get(c.id) > apart), best = L => [...L].sort((a, b) => score(b) - score(a) || a.id.localeCompare(b.id))[0], flags = [];
    let c = best(far); if (!c && long.length) { c = [...long].sort((a, b) => last.get(a.id) - last.get(b.id))[0]; flags.push('repeat') } if (!c) { c = [...clips].filter(x => !last.has(x.id) || i - last.get(x.id) > apart).sort((a, b) => b.seconds - a.seconds)[0] || [...clips].sort((a, b) => b.seconds - a.seconds)[0]; flags.push('short') }
    const same = !!norm(c.says) && norm(c.says) === norm(l.text), relip = !same && c.mouth !== 'hidden'; uses.set(c.id, (uses.get(c.id) || 0) + 1); last.set(c.id, i); prev = c;
    return { line: i + 1, text: l.text, start: r2(i ? l.start : 0), seconds: need, clip: c.id, file: c.file, from: c.from, have: c.seconds, framing: c.framing, relip, why: same ? 'the clip already says these words: use it with its own sound' : relip ? 'new words on a seen mouth' : 'the mouth is not seen', flags };
  });
}
const PICK = ['script', 'project', 'who', 'apart', 'voice', 'voice-of', 'use', 'out', 'library'];
export function libPick(f) {
  fileIn(f.script, 'the script: --script words.json'); const lib = loadLib(f), names = [...new Set(lib.clips.map(c => c.who))], who = f.who || (names.length === 1 ? names[0] : fail(names.length ? `The library has ${names.join(', ')}: say which with --who "<name>"` : `The library ${path.resolve(libFile(f))} is empty: node scripts/presenter.mjs library add <clip.mp4>`));
  if (!f.project) fail('Add --project <folder>: the yes of the person shown is read again for every film'); const person = faceGate(f.project, who), clips = lib.clips.filter(c => c.who.toLowerCase() === who.toLowerCase()), gone = clips.filter(c => !fs.existsSync(c.file)), here = clips.filter(c => fs.existsSync(c.file));
  if (!here.length) fail(`No clip of ${who} is on this computer${gone.length ? ` (${gone.length} in the library point to missing files)` : ''}`);
  const apart = num(f, 'apart', 2, 0, 50), L = pickClips(scriptLines(readJson(f.script)), here, { apart }), out = f.out || f.script.replace(/\.json$/i, '') + '.presenter-plan.json', dir = out.replace(/\.json$/i, '') + '.lines';
  if (f.voice) { fileIn(f.voice, 'the voice'); fs.mkdirSync(dir, { recursive: true }) }
  for (const l of L) if (l.relip) { const wav = path.join(dir, String(l.line).padStart(2, '0') + '.wav'), c = here.find(x => x.id === l.clip); if (f.voice) ff('-ss', String(l.start), '-i', f.voice, '-t', String(l.seconds), '-vn', wav); l.command = `node scripts/local.mjs relip --video "${c.file}" --from ${c.from} --voice "${wav}" --mouth ${c.mouth || 'x,y,w,h'} --project "${f.project}" --who "${who}"${f['voice-of'] ? ` --voice-of "${f['voice-of']}"` : ''}${l.flags.includes('short') ? ' --fill pingpong' : ''} --out "${path.join(dir, String(l.line).padStart(2, '0') + '.mp4')}"` }
  fs.writeFileSync(out, JSON.stringify({ version: 1, who, person, script: path.resolve(f.script), apart, lines: L }, null, 2));
  if (f.use === 'yes') { for (const l of L) lib.clips.find(c => c.id === l.clip).used++; saveLib(f, lib) }
  const rl = L.filter(l => l.relip), rep = L.filter(l => l.flags.includes('repeat')), sh = L.filter(l => l.flags.includes('short'));
  return [...L.map(l => `${String(l.line).padStart(2)}  ${l.start.toFixed(1)} s, ${l.seconds.toFixed(1)} s  ${l.clip}${l.framing ? ' ' + l.framing : ''}  ${l.relip ? 'RELIP' : 'as it is'}${l.flags.length ? '  ' + l.flags.join(', ').toUpperCase() : ''}  "${l.text.slice(0, 60)}"`),
    `${L.length} lines, ${new Set(L.map(l => l.clip)).size} clips of ${who} (${person}); ${rl.length} line${rl.length === 1 ? ' needs' : 's need'} new lips${rl.length ? ' (' + rl.map(l => l.line).join(', ') + ')' : ''}. Lines covered by another picture need none: drop them from the plan first`,
    ...(rep.length ? [`WATCH: line ${rep.map(l => l.line).join(', ')} repeats a clip within ${apart} lines: the library is too small for this script. Film more, or cut away there`] : []), ...(sh.length ? [`WATCH: no clip is long enough for line ${sh.map(l => l.line).join(', ')}: film a longer one, or cut away part-way`] : []), ...(gone.length ? [`WATCH: ${gone.length} clip${gone.length === 1 ? ' points' : 's point'} to a missing file`] : []), `plan: ${path.resolve(out)}${f.voice ? `; the voice of each line is in ${path.resolve(dir)}` : ' (add --voice full.wav to cut the voice line by line)'}`].join('\n');
}

// ---------- check
export function check(file, f = {}) {
  fileIn(file, 'what to check: a film made here, or the library file');
  if (/\.json$/i.test(file) && !/\.presenter\.json$/i.test(file)) {
    const j = readJson(file); if (!Array.isArray(j.clips)) fail(`${file} is not a presenter library`); const bad = [];
    for (const c of j.clips) { if (!fs.existsSync(c.file)) bad.push(`${c.id}: the file is missing (${c.file})`); else if (probe(c.file).dur + 0.05 < c.to) bad.push(`${c.id}: the clip is shorter than its stretch`); try { faceGate(f.project || c.project, c.who) } catch (e) { bad.push(`${c.id}: ${e.message}`) } }
    if (bad.length) fail(`The library has ${bad.length} fault${bad.length === 1 ? '' : 's'}:\n  ${bad.join('\n  ')}`, 2); return `${j.clips.length} clips: every file is here and everyone shown is on the rights sheet`;
  }
  const film = file.replace(/\.presenter\.json$/i, ''), sc = sidecar(film); if (!fs.existsSync(sc)) fail(`${film} was not made by this tool (no ${path.basename(sc)} beside it)`); fileIn(film, 'the film'); const r = readJson(sc), p = probe(film), bad = [], ok = [];
  if (Math.abs(p.dur - r.seconds) > 0.12) bad.push(`it lasts ${r2(p.dur)} s and should last ${r.seconds} s`); else ok.push(`length ${r2(p.dur)} s`);
  if (p.w !== r.canvas[0] || p.h !== r.canvas[1]) ok.push(`resized to ${p.w}x${p.h} since it was made`);
  if (r.who) try { faceGate(f.project || r.project, r.who); ok.push(`${r.who} is on the rights sheet`) } catch (e) { bad.push(e.message) }
  if (r.job === 'over') { if (overlap(r.box, r.captions)) bad.push('the presenter covers the place of the captions'); else ok.push(r.captions ? 'the words\' place is clear' : 'no captions planned') }
  else {
    bad.push(...signFaults({ box: r.box, cap: r.captions, keep: r.keep, min: STANDARDS[r.standard].min, kind: r.kind, approved: r.approved_by, draft: false, layout: r.layout }));
    if (r.draft) bad.push('this is a draft for a Deaf signer to watch, not a finished track'); if (r.approved_by) try { approvedBy({ 'approved-by': r.approved_by, project: f.project || r.project }) } catch (e) { bad.push(e.message) }
    if (r.film_seconds - r.seconds > 0.5) bad.push('the film was cut short'); if (r.under?.busy.length && !r.under.looked) bad.push('the busy picture under the window was not looked at');
    const { per } = signerMotion(film, r.box), runs = stillRuns(per); if (per.length && per.every(v => v < 0.12)) bad.push('nothing moves in the signer window'); else { ok.push(`signer ${(r.box[2] * r.box[3] * 100).toFixed(1)} % of the picture, inside the safe area`); if (runs.length) ok.push(`WATCH: the signer stands still at ${runs.map(([a, b]) => `${a} to ${b} s`).join(', ')}: right only where the film says nothing`) }
  }
  if (bad.length) fail(`${path.basename(film)}: ${bad.length} fault${bad.length === 1 ? '' : 's'}:\n  ${bad.join('\n  ')}`, 2);
  return `${path.basename(film)} passes:\n  ${ok.join('\n  ')}\nLook at it once at full size: edges of the cut-out, hands, and what the window hides are for your eyes`;
}

// ---------- self-test
export function selfTest() {
  let pass = 0, failed = 0; const ok = (n, c) => { if (c) pass++; else { failed++; console.log('FAIL ' + n) } }, no = (n, re, fn) => { try { fn(); ok(n + ' (was let through)', false) } catch (e) { ok(`${n}: ${e.message.split('\n')[0]}`, re.test(e.message)) } };
  for (const [W, H] of [[1920, 1080], [1080, 1920], [1080, 1080]]) for (const pl of ['left', 'right', 'circle', 'full']) for (const ratio of [0.4, 0.7, 1.2]) { const cap = captionBox(undefined, W, H), b = placeBox(pl, { W, H, ratio: pl === 'circle' ? 1 : ratio, cap }); ok(`${pl} ${W}x${H} ratio ${ratio} stays off the words and in the frame`, !overlap(b, cap) && b[0] >= -0.001 && b[0] + b[2] <= 1.001 && b[1] >= 0.04 && b[1] + b[3] <= 1.001 && b[3] > 0.15) }
  ok('with the words elsewhere the presenter stands on the frame\'s foot', Math.abs((b => b[1] + b[3])(placeBox('right', { W: 1920, H: 1080, ratio: 0.6, cap: [0.05, 0.8, 0.5, 0.15] })) - 1) < 1e-3);
  no('a presenter too big for the room is refused', /does not fit/, () => placeBox('right', { W: 1920, H: 1080, ratio: 0.6, cap: captionBox(undefined, 1920, 1080), size: 0.95 }));
  no('a bad captions band', /top-bottom/, () => captionBox('0.9-0.2', 1920, 1080)); ok('captions none', captionBox('none', 1, 1) === null);
  for (const [W, H] of [[1920, 1080], [1080, 1920]]) for (const ratio of [0.75, 1, 4 / 3]) { const cap = captionBox(undefined, W, H), b = signBox(1 / 6 + 0.001, ratio, W, H, { cap }); ok(`signer window ${W}x${H} ${r2(ratio)}: one sixth, safe, off the words`, !signFaults({ box: b, cap, min: 1 / 6, kind: 'person' }).length || (H > W && b[1] < 0.05)); ok('its shape is the signer clip\'s own', Math.abs(b[2] * W / (b[3] * H) - ratio) < 0.01) }
  const F = (o = {}) => signFaults({ box: signBox(1 / 6 + 0.001, 1, 1920, 1080, {}), cap: null, min: 1 / 6, kind: 'person', ...o });
  ok('a window of one eighth fails Ofcom and passes AMI', F({ box: signBox(0.126, 1, 1920, 1080, {}) }).length === 1 && !F({ box: signBox(0.126, 1, 1920, 1080, {}), min: 1 / 8 }).length); ok('a window over the words fails', F({ cap: [0.1, 0.8, 0.8, 0.17] }).length === 1); ok('a window over a kept place fails', F({ keep: [[0.7, 0.6, 0.1, 0.1]] }).length === 1); ok('machine signing with no approval fails', F({ kind: 'machine' }).length === 1 && !F({ kind: 'machine', approved: 'x' }).length);
  const C = (id, seconds, x = {}) => ({ id, seconds, from: 0, file: id, says: '', mood: 'neutral', framing: null, mouth: null, used: 0, ...x }), T = (...t) => t.map((text, i) => ({ text, start: i * 3, end: i * 3 + 2.8 }));
  { const P = pickClips(T('One.', 'Two.', 'Three.', 'Four.', 'Five.', 'Six.'), [C('c1', 5), C('c2', 5), C('c3', 5), C('c4', 5)]), bad = P.some((l, i) => P.slice(Math.max(0, i - 2), i).some(k => k.clip === l.clip)); ok('no clip comes back within two lines', !bad && !P.some(l => l.flags.length)) }
  ok('a library too small says so', pickClips(T('One.', 'Two.'), [C('c1', 5)])[1].flags.includes('repeat')); ok('a line longer than every clip says so', pickClips([{ text: 'Long.', start: 0, end: 9 }], [C('c1', 5)])[0].flags.includes('short'));
  ok('a clip that says the line already needs no new lips', (l => l.clip === 'c2' && !l.relip)(pickClips(T('Hello there, friend.'), [C('c1', 5), C('c2', 5, { says: 'hello there friend' })])[0])); ok('a hidden mouth needs no new lips', !pickClips(T('One.'), [C('c1', 5, { mouth: 'hidden' })])[0].relip);
  ok('a question takes the curious clip', pickClips(T('Why not?'), [C('c1', 5), C('c2', 5, { mood: 'curious' })])[0].clip === 'c2'); ok('the least used clip goes first', pickClips(T('One.'), [C('c1', 5, { used: 2 }), C('c2', 5)])[0].clip === 'c2');
  ok('words become lines at sentence ends and breaths', scriptLines([{ word: 'Hi', start: 0, end: 0.3 }, { word: 'all.', start: 0.3, end: 0.6 }, { word: 'We', start: 0.7, end: 0.9 }, { word: 'go', start: 2, end: 2.2 }]).length === 3);
  ok('still stretches are found', JSON.stringify(stillRuns([1, 1, 0, 0, 0, 0, 0, 0, 0, 1])) === '[[2,9]]');
  no('an unknown flag', /Unknown option --plase/, () => parse(['--plase', 'x'], OVER)); no('a flag with no value', /needs a value/, () => parse(['--place'], OVER));
  const d = tmp();
  try {
    const R = path.join(d, 'my project'); fs.mkdirSync(R); const sheet = t => fs.writeFileSync(path.join(R, 'rights.md'), '| Who | Shot | Consent |\n|---|---|---|\n' + t + '\n');
    const P = path.join(d, 'a clip.mp4'), base = { who: 'Ava', project: R, background: 'navy', place: 'right', out: path.join(d, 'over.mp4') };
    if (spawnSync('ffmpeg', ['-version']).error) { console.log('presenter: no ffmpeg here, the picture half was not tested'); return failed }
    ff('-f', 'lavfi', '-i', 'color=c=0x00c000:s=640x360:r=25:d=2', '-f', 'lavfi', '-i', 'color=c=0xd09070:s=80x80:r=25:d=2', '-f', 'lavfi', '-i', 'sine=d=2', '-filter_complex', '[0]drawbox=x=250:y=170:w=140:h=190:color=0x303070:t=fill[b];[b][1]overlay=x=280+6*sin(6*t):y=80[v]', '-map', '[v]', '-map', '2:a', '-c:v', 'libx264', '-crf', '12', '-pix_fmt', 'yuv420p', '-c:a', 'aac', P);
    sheet(''); no('a presenter with no row', /No consent for Ava/, () => over(P, base)); no('a library clip with no row', /No consent for Ava/, () => libAdd(P, { who: 'Ava', project: R, library: path.join(d, 'lib.json') })); sheet('| Ava | all | invented |');
    over(P, base); const at = (f, x, y) => { const b = spawnSync('ffmpeg', ['-v', 'error', '-ss', '1', '-i', f, '-frames:v', '1', '-vf', `crop=8:8:${x}:${y},scale=1:1:flags=area`, '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-']).stdout; return [...b] }, j = JSON.parse(fs.readFileSync(sidecar(base.out), 'utf8')), px = (x, y) => at(base.out, Math.round((j.box[0] + x * j.box[2]) * 1920), Math.round((j.box[1] + y * j.box[3]) * 1080));
    ok('the screen is gone beside the head and the colour behind shows', (c => c[1] < 40 && c[2] > 90)(px(0.06, 0.1))); ok('the body is still there', (c => c[0] > 30 && c[0] < 70 && c[2] > 90 && c[1] > 30)(px(0.5, 0.6))); ok('the words\' place is untouched background', (c => c[0] < 12 && c[1] < 12)(at(base.out, 960, 950))); ok('check passes it', /passes/.test(check(base.out)));
    sheet('| Ava | all | invented |\n| Ava | all | withdrawn |'); no('check stops it once the yes is withdrawn', /says no/, () => check(base.out)); sheet('| Ava | all | invented |\n| Sam Lee | signer | yes, 2026-12-01 |\n| Kim Doe | Deaf signer, watched the signing | yes, 2026-12-02 |');
    const film = path.join(d, 'film.mp4'), sg = path.join(d, 'signer.mp4'), S = { signer: sg, kind: 'person', who: 'Sam Lee', project: R, out: path.join(d, 'signed.mp4') };
    ff('-f', 'lavfi', '-i', 'color=c=0x406080:s=640x360:r=25:d=3', '-f', 'lavfi', '-i', 'sine=d=3', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', film); ff('-f', 'lavfi', '-i', 'color=c=0x9090a0:s=320x240:r=25:d=3', '-f', 'lavfi', '-i', 'color=c=white:s=40x40:r=25', '-filter_complex', '[0][1]overlay=x=140+60*sin(5*t):y=100:shortest=1', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', sg);
    sign(film, S); ok('a person\'s signing is laid in and passes', /passes/.test(check(S.out))); no('machine signing is refused', /Deaf signer/, () => sign(film, { ...S, kind: 'machine', who: 'Ava' })); no('an approval with no row', /has no row/, () => sign(film, { ...S, kind: 'machine', who: 'Ava', 'approved-by': 'Nobody' })); sign(film, { ...S, kind: 'machine', who: 'Ava', 'approved-by': 'Kim Doe', out: path.join(d, 'm.mp4') }); ok('with a Deaf signer\'s yes it is made', fs.existsSync(path.join(d, 'm.mp4')));
    sign(film, { ...S, kind: 'machine', who: 'Ava', draft: 'yes', out: path.join(d, 'm.draft.mp4') }); no('a draft never passes as finished', /draft/, () => check(path.join(d, 'm.draft.mp4')));
    ff('-i', sg, '-t', '1.5', path.join(d, 'half.mp4')); no('signing that stops early', /stops 1\.5 s before/, () => sign(film, { ...S, signer: path.join(d, 'half.mp4') })); no('too small a signer', /needs 16\.7/, () => sign(film, { ...S, size: '0.1' }));
  } finally { fs.rmSync(d, { recursive: true, force: true }) }
  console.log(`presenter self-test: ${failed ? failed + ' failed, ' : 'ok, '}${pass} passed`); return failed;
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const [cmd, ...rest] = process.argv.slice(2);
  try {
    if (cmd === 'library') { const [sub, ...r] = rest;
      if (sub === 'add') { const { flags, pos } = parse(r, ADD); console.log(libAdd(pos[0], flags)) } else if (sub === 'list') console.log(libList(parse(r, ['who', 'library']).flags)); else if (sub === 'pick') console.log(libPick(parse(r, PICK).flags)); else fail('use: node scripts/presenter.mjs library add <clip.mp4> | list | pick --script words.json') }
    else if (cmd === 'over') { const { flags, pos } = parse(rest, OVER); console.log(over(pos[0], flags)) }
    else if (cmd === 'sign') { const { flags, pos } = parse(rest, SIGN); console.log(sign(pos[0], flags)) }
    else if (cmd === 'check') { const { flags, pos } = parse(rest, ['project']); console.log(check(pos[0], flags)) }
    else if (cmd === 'test') { parse(rest, []); process.exit(selfTest() ? 1 : 0) }
    else fail('use: node scripts/presenter.mjs library add|list|pick | over <presenter> --background <b> --place right --out film.mp4 | sign <film> --signer s.mp4 --kind person --out signed.mp4 | check <film> | test');
  } catch (e) {
    if (e?.code || (e instanceof TypeError) || (e instanceof ReferenceError)) throw e; // a fault of ours or the disk's: oops.js words it
    console.error(String(e.message).replace(/\.$/, '')); process.exit(e.exit || 1);
  }
}
