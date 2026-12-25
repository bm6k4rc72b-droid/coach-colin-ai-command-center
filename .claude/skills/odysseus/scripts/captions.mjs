#!/usr/bin/env node
// Captions and subtitles: check them, restyle them, burn them in. See guides/captions.md. Needs ffmpeg (with libass) to burn.
//   node scripts/captions.mjs --styles
//   node scripts/captions.mjs --check subs.srt|out.ass [--for shorts] [--script script.txt|lines.txt]
//        reading speed, line length, timing, bad line breaks (advice), then the words against the script (script.txt or lines.txt
//        beside the captions or one folder up): a name or number missing or misspelt -> CAPTION "<script word>" shown as "<caption
//        word>" at t s, exit 2; other words that differ are warnings
//   node scripts/captions.mjs words.srt out --style bold --shape 9:16 [--video film.mp4] [--font "Arial Black"] [--accent #ffd400] [--words 3]
//        writes out.ass (styled), out.srt (clean subtitles to upload) and, with --video, out.mp4 burned in
//   node scripts/captions.mjs --demo demo.jpg [--pic frame.jpg] [--shape 9:16]   every style on one frame, to choose
// Input: .srt, .vtt, or whisper-cli JSON (-oj). Word-level timings (whisper-cli -ml 1) give the best short-form captions.
import './oops.js'; // plain-English errors
import { label } from './drawtext.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// run as a command only when called directly; export.mjs imports buildAss and readCues
const MAIN = !!process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url));
const argv = MAIN ? process.argv.slice(2) : [], a = { _: [] };
for (let i = 0; i < argv.length; i++) argv[i].startsWith('--') ? a[argv[i].slice(2)] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true : a._.push(argv[i]);
const need = f => { if (!f || f === true || !fs.existsSync(f)) { console.error('File not found: ' + f); process.exit(1); } };

// ---- the styles ---------------------------------------------------------------
// size is a share of the frame height; y is where the middle of the caption sits (share of height); words = words per caption (0 = sentences)
export const STYLES = {
  film: { for: 'films, stories, long videos, interviews: classic subtitles, quiet and readable', font: 'Arial', size: 0.048, bold: 0, y: 0.9, words: 0, outline: 0.0028, shadow: 0.0012, box: 0, upper: 0 },
  doc: { for: 'documentaries, news, explainers: white on a soft dark box, never lost on a busy shot', font: 'Arial', size: 0.044, bold: 0, y: 0.88, words: 0, outline: 0.006, shadow: 0, box: 1, upper: 0 },
  bold: { for: 'Shorts, Reels, TikTok talking heads: two to four words, heavy, high in the safe area', font: 'Arial Black', size: 0.054, bold: 1, y: 0.62, words: 3, outline: 0.0045, shadow: 0.002, box: 0, upper: 1 },
  karaoke: { for: 'podcast clips and fast talk: the spoken word lights up in the accent colour (needs word timings)', font: 'Arial Black', size: 0.05, bold: 1, y: 0.62, words: 4, outline: 0.0045, shadow: 0.002, box: 0, upper: 1, karaoke: 1 },
  boxed: { for: 'hooks and key lines: dark words on a solid accent bar, like a label', font: 'Arial Black', size: 0.046, bold: 1, y: 0.6, words: 5, outline: 0.009, shadow: 0, box: 2, upper: 0 },
  pop: { for: 'fast money and business Shorts: one big word at a time that bounces in, numbers and amounts in the accent colour (pairs with punch-in zooms)', font: 'Arial Black', size: 0.07, bold: 1, y: 0.6, words: 1, outline: 0.006, shadow: 0.002, box: 0, upper: 1, pop: 1 },
  quiet: { for: 'calm vlogs, aesthetic and personal films: small lowercase, soft shadow, low', font: 'Georgia', size: 0.036, bold: 0, y: 0.86, words: 0, outline: 0, shadow: 0.0025, box: 0, upper: 0, lower: 1 }
};
if (a.styles) { for (const [k, s] of Object.entries(STYLES)) console.log(k.padEnd(8), s.for); console.log('\nUse --style <name>. --font and --accent take your brand font and colour. --demo shows them all on one frame.'); process.exit(0); }

// ---- reading cues -------------------------------------------------------------
const toS = t => { const m = String(t).trim().match(/(?:(\d+):)?(\d+):(\d+)[.,](\d+)/); return m ? (+(m[1] || 0)) * 3600 + +m[2] * 60 + +m[3] + +('0.' + m[4]) : NaN; };
export function readCues(file) {
  const txt = fs.readFileSync(file, 'utf8').replace(/^﻿/, '');
  if (/\.ass$/i.test(file)) { // our own styled file: one Dialogue per caption (karaoke writes one per word with the same text: keep the first)
    const out = [];
    for (const l of txt.split(/\r?\n/)) {
      const m = l.match(/^Dialogue:\s*[^,]*,([^,]+),([^,]+),(?:[^,]*,){6}(.*)$/); if (!m) continue;
      const text = m[3].replace(/\{[^}]*\}/g, '').replace(/\\N/gi, '\n').trim(), prev = out[out.length - 1];
      if (prev && prev.text === text && Math.abs(prev.end - toS(m[1])) < 0.05) { prev.end = toS(m[2]); continue; }
      if (text) out.push({ start: toS(m[1]), end: toS(m[2]), text });
    }
    return out;
  }
  if (/\.json$/i.test(file)) {
    const j = JSON.parse(txt), segs = j.transcription || j.segments || [];
    return segs.map(s => ({ start: s.offsets ? s.offsets.from / 1000 : s.start, end: s.offsets ? s.offsets.to / 1000 : s.end, text: String(s.text).trim() })).filter(c => c.text);
  }
  const blocks = txt.replace(/\r/g, '').split(/\n\s*\n/), cues = [];
  for (const b of blocks) {
    const lines = b.split('\n').filter(l => l.trim() && !/^WEBVTT/.test(l)), i = lines.findIndex(l => l.includes('-->'));
    if (i < 0) continue; const [s, e] = lines[i].split('-->');
    cues.push({ start: toS(s), end: toS(e), text: lines.slice(i + 1).join('\n').replace(/<[^>]+>/g, '').trim() });
  }
  return cues.filter(c => c.text && !isNaN(c.start));
}
// spread a cue's time over its words by length, so any input can become word-level
function toWords(cues) {
  const out = [];
  for (const c of cues) {
    const ws = c.text.replace(/\n/g, ' ').split(/\s+/).filter(Boolean), total = ws.reduce((s, w) => s + w.length + 1, 0); let t = c.start;
    ws.forEach(w => { const d = (c.end - c.start) * (w.length + 1) / total; out.push({ start: t, end: t + d, text: w }); t += d; });
  }
  return out;
}
const wordLevel = cues => cues.length > 3 && cues.filter(c => !/\s/.test(c.text.trim())).length / cues.length > 0.8;

// group words into captions: by a word count (short-form) or into sentences of up to two lines (subtitles)
const SMALL = new Set(['a', 'an', 'the', 'to', 'of', 'and', 'or', 'but', 'in', 'on', 'at', 'for', 'with', 'my', 'your', 'is', 'i']);
function group(words, per, maxChars) {
  const caps = []; let cur = [];
  const flush = () => { if (cur.length) caps.push({ start: cur[0].start, end: cur[cur.length - 1].end, words: cur }); cur = []; };
  words.forEach((w, i) => {
    const next = words[i + 1], len = cur.reduce((s, x) => s + x.text.length + 1, 0) + w.text.length;
    if (cur.length && (len > maxChars || (per && cur.length >= per) || w.start - cur[cur.length - 1].end > 0.35 || cur[cur.length - 1].end - cur[0].start > 6.5)) {
      // do not leave a small word dangling at the end of a caption
      // subtitles: break after the last comma rather than leave one word over
      const comma = per ? -1 : cur.findLastIndex((x, j) => j >= cur.length * 0.4 && /[,;:]$/.test(x.text));
      if (comma >= 0 && comma < cur.length - 1) { const rest = cur.splice(comma + 1); flush(); cur = rest; }
      else if (cur.length > 1 && SMALL.has(cur[cur.length - 1].text.toLowerCase().replace(/[^a-z]/g, ''))) { const k = cur.pop(); flush(); cur.push(k); } else flush();
    }
    cur.push(w);
    if (/[.!?…]$/.test(w.text) || (!per && /[,;:]$/.test(w.text) && len > maxChars * 0.6) || (next && next.start - w.end > 0.6)) flush();
  });
  flush();
  return caps;
}
// break one caption into at most two balanced lines
function lines(text, max) {
  if (text.length <= max) return [text];
  const ws = text.split(' '); let best = null;
  for (let i = 1; i < ws.length; i++) {
    const l1 = ws.slice(0, i).join(' '), l2 = ws.slice(i).join(' '); if (l1.length > max || l2.length > max) continue;
    let score = Math.abs(l1.length - l2.length) * (l1.length > l2.length ? 0.6 : 1); // a slightly longer top line reads well
    if (/[,.;:!?]$/.test(l1)) score -= 8; if (SMALL.has(ws[i - 1].toLowerCase())) score += 10;
    if (!best || score < best[0]) best = [score, [l1, l2]];
  }
  return best ? best[1] : [text];
}

// ---- the check ------------------------------------------------------------------
if (a.check) {
  const f = a.check === true ? a._[0] : a.check; need(f);
  const cues = readCues(f), vertical = /short|reel|tiktok|9:16|facebook/i.test(a.for || ''), short = wordLevel(cues) || vertical;
  const maxLine = vertical ? 22 : 42, problems = [], fmt = t => { const m = Math.floor(t / 60); return m + ':' + (t - m * 60).toFixed(1).padStart(4, '0') };
  let words = 0, secs = 0;
  cues.forEach((c, i) => {
    const d = c.end - c.start, chars = c.text.replace(/\n/g, ' ').length, ls = c.text.split('\n'), at = `#${i + 1} ${fmt(c.start)}`;
    words += c.text.split(/\s+/).length; secs += Math.max(0, d);
    if (d <= 0) problems.push(`${at}: ends before it starts.`);
    else {
      const cps = chars / d;
      if (!short && cps > 20) problems.push(`${at}: too fast to read (${cps.toFixed(0)} characters a second; keep under 17, never over 20). Make it shorter or longer on screen.`);
      if (!short && d < 5 / 6) problems.push(`${at}: on screen only ${d.toFixed(2)} s; keep every subtitle at least 0.83 s.`);
      if (d > 7) problems.push(`${at}: on screen ${d.toFixed(1)} s; split anything longer than 7 s.`);
    }
    if (ls.length > 2) problems.push(`${at}: ${ls.length} lines; two at most.`);
    ls.forEach(l => { if (l.length > maxLine) problems.push(`${at}: a line of ${l.length} characters; keep under ${maxLine}${vertical ? ' on a vertical video' : ''}.`); });
    if (ls.length === 2 && SMALL.has(ls[0].split(' ').pop().toLowerCase())) problems.push(`${at}: the first line ends on "${ls[0].split(' ').pop()}"; break the line before it.`);
    if (c.text.length > 12 && c.text === c.text.toUpperCase() && /[A-Z]/.test(c.text) && !short) problems.push(`${at}: all capitals; harder to read in subtitles.`);
    const n = cues[i + 1];
    if (n) { // break by meaning: a number keeps its unit, a name keeps its other half
      const tail = c.text.replace(/\n/g, ' ').trim(), head = n.text.replace(/\n/g, ' ').trim(), lw = tail.split(/\s+/).pop(), fw = head.split(/\s+/)[0] || '';
      if (/\d$/.test(tail) && /^(%|percent\b|per\b|km|kg|mph|m\b|cm|mm|g\b|lb|lbs|ft|in\b|mi\b|miles?\b|metres?\b|meters?\b|kilo\w*|pounds?\b|dollars?\b|euros?\b|years?\b|days?\b|hours?\b|minutes?\b|seconds?\b|degrees?\b|°|million\b|billion\b|thousand\b|times\b|x\b)/i.test(fw)) problems.push(`${at}: the number "${lw}" ends the caption and its unit "${fw}" starts the next; keep them together.`);
      const prev = tail.split(/\s+/).slice(-2, -1)[0] || '';
      const fw0 = fw.replace(/[,.!?;:]$/, '');
      if (/^[A-Z][a-z]+$/.test(lw) && prev && !/[.!?:]$/.test(prev) && /^[A-Z][a-z]+$/.test(fw0) && !/^(I|The|A|An|But|And|So|Then|It|He|She|We|They|You|This|That|What|When)$/.test(fw0)) problems.push(`${at}: the name "${lw} ${fw0}" is split across two captions; keep it in one.`);
    }
    if (n) { const gap = n.start - c.end; if (gap < 0) problems.push(`${at}: overlaps the next one by ${(-gap).toFixed(2)} s.`); else if (gap > 0 && gap < 0.08) problems.push(`${at}: a ${Math.round(gap * 1000)} ms gap before the next one makes the text flicker; join them or leave 2 frames or more.`); }
  });
  console.log(`${f}: ${cues.length} captions, ${words} words, ${short ? 'short-form (word or phrase captions)' : 'subtitles'}, ${(words / Math.max(1, secs / 60)).toFixed(0)} words a minute on screen`);
  console.log(problems.length ? `\n${problems.length} thing(s) to fix:\n- ` + problems.slice(0, 60).join('\n- ') + (problems.length > 60 ? `\n... and ${problems.length - 60} more` : '') : '\nNo timing or layout problems.');
  // the words against the script: --script file, else script.txt or lines.txt beside the captions or one folder up
  const sf = a.script && a.script !== true ? a.script : [path.dirname(path.resolve(f)), path.dirname(path.dirname(path.resolve(f)))].flatMap(dd => ['script.txt', 'lines.txt'].map(n => path.join(dd, n))).find(fs.existsSync);
  if (!sf || !fs.existsSync(sf)) { console.log('\nNo script.txt or lines.txt found (give --script): names and numbers NOT checked against the script. Read each one by eye: auto captions get them wrong.'); process.exit(0); }
  const faults = compareToScript(cues, fs.readFileSync(sf, 'utf8'));
  const hard = faults.filter(x => x.hard), soft = faults.filter(x => !x.hard);
  for (const x of hard) console.log(`CAPTION "${x.want}" shown as "${x.got}" at ${x.t.toFixed(1)} s`);
  if (soft.length) console.log(`\nwarning: ${soft.length} plain word(s) differ from ${path.basename(sf)}: ` + soft.slice(0, 12).map(x => `"${x.want}" as "${x.got}" at ${x.t.toFixed(1)} s`).join(', '));
  console.log(hard.length ? `\n${hard.length} name(s) or number(s) in the captions do not match ${sf}. Fix the caption text (the script's spelling wins), rebuild, check again.` : `\nEvery name and number in ${path.basename(sf)} is in the captions as written.`);
  process.exit(hard.length ? 2 : 0);
}
// caption words against the script's said words: a name (capitalised, not only because it starts a sentence) or a number that is
// missing or spelled differently is a fault (hard); any other word that differs is a warning
export function compareToScript(cues, scriptText) {
  const said = /\bHEAR:/i.test(scriptText) ? scriptText.split(/\r?\n/).map(l => (l.match(/\bHEAR:\s*(.*)$/i) || [])[1]).filter(Boolean) : scriptText.split(/\r?\n/).filter(l => l.trim() && !/^\s*#/.test(l));
  const key = w => w.toLowerCase().replace(/[’']/g, '').replace(/[^\p{L}\p{N}]/gu, '');
  const S = [];
  for (const l of said) { const ws = l.replace(/\[[^\]]*\]/g, ' ').replace(/\*/g, '').split(/\s+/).filter(w => key(w)); ws.forEach((w, i) => S.push({ raw: w.replace(/^[^\p{L}\p{N}$€£]+|[^\p{L}\p{N}%]+$/gu, ''), k: key(w), start: i === 0 || /[.!?…]["”’)]?$/.test(ws[i - 1]) })); }
  const midCaps = new Set(S.filter(x => !x.start && /^\p{Lu}/u.test(x.raw)).map(x => x.k));
  for (const x of S) x.name = /\p{N}/u.test(x.raw) || (/^\p{Lu}/u.test(x.raw) && x.raw.toLowerCase() !== 'i' && (!x.start || midCaps.has(x.k) || (x.raw.length > 1 && x.raw === x.raw.toUpperCase() && /\p{L}/u.test(x.raw))));
  const C = toWords(cues).map(w => ({ raw: w.text.replace(/^[^\p{L}\p{N}$€£]+|[^\p{L}\p{N}%]+$/gu, ''), k: key(w.text), t: w.start })).filter(w => w.k);
  const n = S.length, m = C.length, L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = S[i].k === C[j].k ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  let i = 0, j = 0; while (i < n && j < m) { if (S[i].k === C[j].k) { S[i].at = j; i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++; }
  const out = [];
  S.forEach((x, i2) => {
    if (x.at !== undefined) return;
    // what the captions show in its place: the caption words between the matched neighbours
    let a = i2 - 1, b = i2 + 1; while (a >= 0 && S[a].at === undefined) a--; while (b < n && S[b].at === undefined) b++;
    const lo = a >= 0 ? S[a].at + 1 : 0, hi = b < n ? S[b].at : m, gap = C.slice(lo, hi);
    const got = gap.length ? gap.reduce((p, c) => { const s = sharedChars(x.k, c.k); return s > p.s ? { s, c } : p; }, { s: -1, c: gap[0] }).c : null;
    out.push({ want: x.raw, got: got ? got.raw : '(missing)', t: got ? got.t : (C[Math.min(lo, m - 1)] || { t: 0 }).t, hard: x.name });
  });
  return out;
}
function sharedChars(a, b) { const c = {}; for (const ch of a) c[ch] = (c[ch] || 0) + 1; let s = 0; for (const ch of b) if (c[ch] > 0) { c[ch]--; s++; } return s - Math.abs(a.length - b.length) * 0.5; }

// ---- writing ASS ------------------------------------------------------------------
const assTime = t => { t = Math.max(0, t); const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = t - h * 3600 - m * 60; return `${h}:${String(m).padStart(2, '0')}:${s.toFixed(2).padStart(5, '0')}`; };
const srtTime = t => { const ms = Math.round(Math.max(0, t) * 1000), h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}`; };
const bgr = (hex, alpha = 0) => { const h = hex.replace('#', ''), r = h.slice(0, 2), g = h.slice(2, 4), b = h.slice(4, 6); return `&H${alpha.toString(16).padStart(2, '0').toUpperCase()}${b}${g}${r}`.toUpperCase(); };
const SHAPES = { '9:16': [1080, 1920], '16:9': [1920, 1080], '1:1': [1080, 1080], '4:5': [1080, 1350] };
const esc = s => s.replace(/\\/g, '\\\\').replace(/\{/g, '(').replace(/\}/g, ')');

export function buildAss(cues, { style = 'film', shape = '16:9', font, accent = '#ffd400', words: perWords } = {}) {
  const S = STYLES[style]; if (!S) throw new Error('Unknown style ' + style);
  const [W, H] = SHAPES[shape] || SHAPES['16:9'], vertical = H > W, fs_ = Math.round(H * S.size * (vertical ? 1 : 1.1));
  const per = perWords != null ? +perWords : S.words, maxLine = per ? Math.floor(W * 0.78 / (fs_ * (S.upper ? 0.53 : 0.5))) : (vertical ? 22 : 42);
  const words = wordLevel(cues) || per ? (wordLevel(cues) ? cues : toWords(cues)) : null;
  const caps = words ? group(words, per, per ? Math.round(maxLine * 1.6) : maxLine * 2) : cues.map(c => ({ start: c.start, end: c.end, words: null, text: c.text.replace(/\n/g, ' ') }));
  // keep captions out of the buttons on vertical video: right 14%, bottom 35%, top 12%
  const marginLR = vertical ? Math.round(W * 0.1) : Math.round(W * 0.08), x = vertical ? Math.round(W * 0.46) : Math.round(W / 2), y = Math.round(H * (vertical ? Math.min(S.y, 0.64) : Math.max(S.y, 0.8)));
  const text = S.box === 2 ? '&H00141414' : '&H00FFFFFF', back = S.box === 2 ? bgr(accent) : S.box === 1 ? '&H66000000' : '&H96000000';
  const head = `[Script Info]\nScriptType: v4.00+\nPlayResX: ${W}\nPlayResY: ${H}\nWrapStyle: 2\nScaledBorderAndShadow: yes\n\n[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\n` +
    `Style: Main,${font || S.font},${fs_},${text},${bgr(accent)},${S.box ? back : '&H00000000'},${back},${S.bold ? -1 : 0},0,0,0,100,100,${S.upper ? 1 : 0},0,${S.box ? 3 : 1},${Math.round(H * S.outline)},${Math.round(H * S.shadow)},5,${marginLR},${marginLR},0,1\n\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n`;
  const ev = [], srt = []; let n = 0;
  const caseOf = t => S.upper ? t.toUpperCase() : S.lower ? t.toLowerCase().replace(/[.!]$/, '') : t;
  caps.forEach((c, k) => {
    const raw = c.words ? c.words.map(w => w.text).join(' ') : c.text, end = Math.min(c.end + (per ? 0.05 : 0.25), caps[k + 1] ? caps[k + 1].start : c.end + 1);
    const pos = `{\\an5\\pos(${x},${y})}`;
    if (S.karaoke && c.words) {
      // one event per spoken word: the whole caption, with the word being said in the accent colour
      c.words.forEach((w, i) => {
        const t1 = i ? w.start : c.start, t2 = c.words[i + 1] ? c.words[i + 1].start : end;
        const top = lines(caseOf(raw), maxLine), cut = top.length > 1 ? top[0].split(' ').length : -1;
        const body = c.words.map((v, j) => (j === cut ? '\\N' : j ? ' ' : '') + (j === i ? `{\\c${bgr(accent)}\\fscx106\\fscy106}${esc(caseOf(v.text))}{\\c&H00FFFFFF&\\fscx100\\fscy100}` : esc(caseOf(v.text)))).join('');
        ev.push(`Dialogue: 0,${assTime(t1)},${assTime(t2)},Main,,0,0,0,,${pos}${body}`);
      });
    } else {
      const ls = lines(caseOf(raw), maxLine).map(esc).join('\\N');
      // pop: each word bounces in; numbers and amounts stay bigger and in the accent colour
      const key = S.pop && /[0-9$€£¥%]/.test(raw), big = key ? 118 : 100;
      const fx = S.pop ? `{\\fscx72\\fscy72\\t(0,90,\\fscx${big + 12}\\fscy${big + 12})\\t(90,170,\\fscx${big}\\fscy${big})${key ? '\\c' + bgr(accent) : ''}}` : per ? '{\\fad(60,0)}' : '';
      ev.push(`Dialogue: 0,${assTime(c.start)},${assTime(Math.max(end, Math.min(c.start + 0.3, caps[k + 1] ? caps[k + 1].start : Infinity)))},Main,,0,0,0,,${pos}${fx}${ls}`);
    }
  });
  // the subtitle file to upload is always proper subtitles: sentences on up to two lines of 42, at least 0.83 s, never overlapping
  const sub = group(wordLevel(cues) ? cues : toWords(cues), 0, 84);
  sub.forEach((c, k) => {
    const txt = c.words.map(w => w.text).join(' '), next = sub[k + 1] ? sub[k + 1].start - 0.084 : c.end + 2;
    const end = Math.max(c.start + 0.3, Math.min(next, Math.max(c.end, c.start + Math.max(5 / 6, txt.length / 17))));
    srt.push(`${++n}\n${srtTime(c.start)} --> ${srtTime(end)}\n${lines(txt, 42).join('\n')}\n`);
  });
  return { ass: head + ev.join('\n') + '\n', srt: srt.join('\n'), count: caps.length, W, H };
}

function burn(video, assText, out, extra = []) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cap-')); fs.writeFileSync(path.join(dir, 'c.ass'), assText);
  const abs = p => path.resolve(p);
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...extra, '-i', abs(video), '-vf', 'subtitles=c.ass', ...(/\.(jpe?g|png)$/i.test(out) ? ['-frames:v', '1', '-q:v', '3'] : ['-c:v', 'libx264', '-crf', '17', '-preset', 'medium', '-c:a', 'copy', '-movflags', '+faststart']), abs(out)], { cwd: dir, encoding: 'utf8' });
  fs.rmSync(dir, { recursive: true, force: true });
  if (r.error || r.status) { console.error('Burning failed (is ffmpeg built with libass?)\n' + (r.stderr || '').slice(-500)); process.exit(1); }
}

// ---- demo: every style on one frame ---------------------------------------------
if (a.demo) {
  const out = a.demo === true ? 'captions-demo.jpg' : a.demo, shape = a.shape || '9:16', [W, H] = SHAPES[shape] || SHAPES['9:16'], dir = fs.mkdtempSync(path.join(os.tmpdir(), 'capdemo-'));
  const base = path.join(dir, 'base.png');
  const src = a.pic ? ['-i', path.resolve(a.pic), '-vf', `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H}`] : ['-f', 'lavfi', '-i', `gradients=s=${W}x${H}:c0=0x3a4a5a:c1=0xc8a27a:x0=0:y0=0:x1=${W}:y1=${H}`, '-vf', 'noise=alls=6:allf=u'];
  spawnSync('ffmpeg', ['-v', 'error', '-y', ...src, '-frames:v', '1', base]);
  const line = [{ start: 0, end: 0.6, text: 'Most' }, { start: 0.6, end: 1, text: 'people' }, { start: 1, end: 1.4, text: 'rinse' }, { start: 1.4, end: 2, text: 'rice' }, { start: 2, end: 2.5, text: 'wrong.' }];
  const names = Object.keys(STYLES);
  names.forEach((k, i) => {
    const { ass } = buildAss(line, { style: k, shape, font: a.font, accent: a.accent || '#ffd400' });
    // play the line over a still and take the frame at 1.2 s, when "rinse" is being said
    const r0 = spawnSync('ffmpeg', ['-v', 'error', '-y', '-loop', '1', '-t', '3', '-i', base, '-r', '25', '-pix_fmt', 'yuv420p', path.join(dir, 'base.mp4')]); if (r0.status) { console.error(String(r0.stderr)); process.exit(1); }
    burn(path.join(dir, 'base.mp4'), ass, path.join(dir, `v${i}.mp4`));
    spawnSync('ffmpeg', ['-v', 'error', '-y', '-ss', '1.2', '-i', path.join(dir, `v${i}.mp4`), '-frames:v', '1', path.join(dir, `s${i}.jpg`)]);
    spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', path.join(dir, `s${i}.jpg`), '-vf', `scale=-2:720${label(`drawtext=text='${k}':x=16:y=16:fontsize=34:fontcolor=white:box=1:boxcolor=black@0.7:boxborderw=8`)}`, path.join(dir, `t${i}.jpg`)]);
  });
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-framerate', '1', '-i', path.join(dir, 't%d.jpg'), '-vf', `tile=${H > W ? names.length + 'x1' : '3x2'}:padding=8:color=0x111111`, '-frames:v', '1', '-q:v', '3', path.resolve(out)], { encoding: 'utf8' });
  fs.rmSync(dir, { recursive: true, force: true });
  if (r.status) { console.error(r.stderr); process.exit(1); }
  console.log(`wrote ${out}: ${names.join(', ')} on a ${shape} frame`);
  process.exit(0);
}

// ---- convert ---------------------------------------------------------------------
if (MAIN) convert();
function convert() {
const [inp, outBase] = a._;
if (!inp || !outBase) { console.error('node scripts/captions.mjs words.srt out --style bold --shape 9:16 [--video film.mp4]\n       node scripts/captions.mjs --check subs.srt | --styles | --demo demo.jpg'); process.exit(1); }
need(inp); if (a.video) need(a.video);
const style = a.style || 'film'; if (!STYLES[style]) { console.error('Unknown style. Run --styles.'); process.exit(1); }
let shape = a.shape;
if (!shape && a.video) { const p = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', a.video], { encoding: 'utf8' }).stdout.trim().split(','); shape = +p[1] > +p[0] ? '9:16' : +p[1] === +p[0] ? '1:1' : '16:9'; }
const cues = readCues(inp);
if (STYLES[style].karaoke && !wordLevel(cues)) console.log('Note: no word timings in the input, so word times are guessed from word length. For exact karaoke use whisper-cli with -ml 1.');
const r = buildAss(cues, { style, shape: shape || '16:9', font: a.font, accent: a.accent, words: a.words });
fs.writeFileSync(outBase + '.ass', r.ass); fs.writeFileSync(outBase + '.srt', r.srt);
console.log(`wrote ${outBase}.ass (${style}, ${r.count} captions, ${r.W}x${r.H}) and ${outBase}.srt (to upload as subtitles)`);
if (a.video) { burn(a.video, r.ass, outBase + '.mp4'); console.log(`wrote ${outBase}.mp4 with the captions burned in`); }
console.log(`Check it: node scripts/captions.mjs --check ${outBase}.srt${shape === '9:16' ? ' --for shorts' : ''}`);
}
