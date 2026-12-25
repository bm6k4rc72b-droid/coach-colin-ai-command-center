#!/usr/bin/env node
// Captions land on the words, measured: each caption's start in the .ass or .srt is compared with when its first word is actually
// heard (the transcript transcript.mjs wrote, or whisper.cpp run here). A caption that leads or lags its word by more than --max
// seconds is refused: the viewer reads one thing and hears another.
//   node scripts/captime.mjs captions.ass|.srt film.mp4 [--max 0.3] [--whisper exe] [--model ggml.bin] [--out captions.captime.json]
//       uses film.mp4.transcript.json when it is there and newer than the film, else runs transcript.mjs's whisper step (free, local);
//       exit 2 on any caption off by more than --max, or a caption whose words are never heard; exit 1 when there is no whisper.
import './oops.js';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2), o = {}, pos = [];
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[++i]; else pos.push(argv[i]);
const [caps, film] = pos; if (!caps || !film || !fs.existsSync(caps) || !fs.existsSync(film)) { console.log('node scripts/captime.mjs captions.ass|.srt film.mp4 [--max 0.3]'); process.exit(1); }
// the captions: start time and text
const hms = s => { const m = s.trim().match(/(\d+):(\d+):(\d+)[.,](\d+)/); return +m[1] * 3600 + +m[2] * 60 + +m[3] + +m[4] / (m[4].length === 2 ? 100 : 1000); };
const clean = s => s.replace(/\{[^}]*\}/g, ' ').replace(/\\N/g, ' ').replace(/<[^>]+>/g, ' ');
const tok = s => (clean(s).toLowerCase().match(/[a-z0-9']+/g) || []);
const C = [];
const text = fs.readFileSync(caps, 'utf8');
if (/\.ass$/i.test(caps)) for (const l of text.split(/\r?\n/)) { const m = l.match(/^Dialogue:\s*\d+,([^,]+),([^,]+),[^,]*,[^,]*,\d+,\d+,\d+,[^,]*,(.*)$/); if (m && tok(m[3]).length) C.push({ start: hms(m[1]), end: hms(m[2]), words: tok(m[3]) }); }
else for (const block of text.split(/\r?\n\r?\n/)) { const m = block.match(/(\d+:\d+:\d+[.,]\d+)\s*-->\s*(\d+:\d+:\d+[.,]\d+)\s*\r?\n([\s\S]*)/); if (m && tok(m[3]).length) C.push({ start: hms(m[1]), end: hms(m[2]), words: tok(m[3]) }); }
if (!C.length) { console.error('No captions with words in ' + caps); process.exit(1); }
// the words heard, with times: film.mp4.transcript.json (transcript.mjs) or whisper now
let jf = film + '.transcript.json';
if (!fs.existsSync(jf) || fs.statSync(jf).mtimeMs < fs.statSync(film).mtimeMs) {
  const tmpScript = path.join(path.dirname(film), '.captime-lines.txt'); fs.writeFileSync(tmpScript, 'HEAR: ' + C.map(c => c.words.join(' ')).join('\nHEAR: ') + '\n');
  const r = spawnSync(process.execPath, [path.join(here, 'transcript.mjs'), film, tmpScript, '--max', '100', ...(o.whisper ? ['--whisper', String(o.whisper)] : []), ...(o.model ? ['--model', String(o.model)] : [])], { encoding: 'utf8' });
  fs.rmSync(tmpScript, { force: true });
  if (!fs.existsSync(jf)) { console.error((r.stderr || r.stdout || '').trim().split('\n').slice(0, 2).join(' ')); process.exit(1); }
}
const J = JSON.parse(fs.readFileSync(jf, 'utf8'));
const heard = (J.transcription || []).map(s => ({ t: (s.offsets ? s.offsets.from : 0) / 1000, w: (String(s.text).toLowerCase().match(/[a-z0-9']+/g) || [])[0] })).filter(x => x.w);
const STOP = new Set(['the', 'a', 'an', 'and', 'to', 'of', 'in', 'it', 'is', 'on', 'at', 'so', 'but', 'or', 'as', 'if', 'i', 'you', 'we', 'he', 'she', 'they', 'my', 'your', 'this', 'that', 'its']);
const max = +(o.max || 0.3), fmt =t => `${Math.floor(t / 60)}:${String((t % 60).toFixed(1)).padStart(4, '0')}`;
const rows = [], bad = []; let cursor = 0;
for (const c of C) {
  // the anchor is the caption's first content word (a "the" is timed loosely by whisper); the nearest time it is heard, after the last match, within 5 s
  const anchor = c.words.find(w => !STOP.has(w)) || c.words[0], lead = c.words.indexOf(anchor);
  const lo = Math.max(0, c.start - 5), hi = c.start + 5; let hit = null, hitI = -1;
  for (let i = cursor; i < heard.length && heard[i].t <= hi; i++) if (heard[i].t >= lo && heard[i].w === anchor && (!hit || Math.abs(heard[i].t - c.start) < Math.abs(hit.t - c.start))) { hit = heard[i]; hitI = i; }
  if (hit) { cursor = hitI + 1; hit = { ...hit, t: Math.max(0, hit.t - 0.25 * lead) }; } // the words before the anchor take about a quarter second each
  const off = hit ? +(c.start - hit.t).toFixed(2) : null; rows.push({ start: c.start, text: c.words.slice(0, 6).join(' '), heard: hit ? hit.t : null, offset: off });
  if (!hit) bad.push(`${fmt(c.start)} "${c.words.slice(0, 5).join(' ')}": its first word is never heard near it`);
  else if (Math.abs(off) > max) bad.push(`${fmt(c.start)} "${c.words.slice(0, 5).join(' ')}": caption ${off > 0 ? 'lags' : 'leads'} the word by ${Math.abs(off).toFixed(2)} s (heard at ${fmt(hit.t)})`);
}
for (const b of bad) console.log('REFUSED ' + b);
const out = o.out && o.out !== true ? String(o.out) : caps + '.captime.json';
fs.writeFileSync(out, JSON.stringify({ captions: caps, film, max, rows, ran: new Date().toISOString() }, null, 1));
const offs = rows.filter(r => r.offset !== null).map(r => Math.abs(r.offset));
console.log(`Caption timing: ${C.length} captions, worst offset ${offs.length ? Math.max(...offs).toFixed(2) : 'none'} s (limit ${max}), ${bad.length ? bad.length + ' refused' : 'every caption lands on its word'}. Written: ${out}`);
process.exit(bad.length ? 2 : 0);
