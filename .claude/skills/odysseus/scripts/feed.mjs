#!/usr/bin/env node
// A podcast as files a maker can host anywhere: the RSS feed every app reads (Apple Podcasts, Spotify, Pocket Casts), checked before
// it goes up. Nothing is uploaded or posted; the maker puts the folder on their own host and gives the apps the feed's address, once.
//   node scripts/feed.mjs new <folder>              show.json to fill in (the show, then one row per episode)
//   node scripts/feed.mjs make <folder> [--out feed.xml]    checks it all and writes the feed; exit 2 while something is wrong:
//        a missing field, cover art that is not square or not 1400 to 3000 pixels, an episode file that is missing, is not MP3 or M4A,
//        is far too loud or too quiet (about -16 LUFS is usual), two episodes with one number, an address that is not https,
//        no date (the maker gives each date; none is ever made up), a title or description over the apps' limits
//   node scripts/feed.mjs test
// show.json: { "title", "about", "author", "site": "https://...", "files": "https://.../" (where the audio will sit), "cover": "cover.jpg",
//   "language": "en", "category": "History", "explicit": false, "made_with_ai": true (said in the show's notes),
//   "episodes": [{ "n": 1, "title", "about", "file": "ep01.mp3", "date": "2027-01-08 07:00 -0500", "chapters": "0:00 Hello\n4:10 The tank" }] }
// Making the sound: guides/sound.md; cut-down clips for Shorts: guides/repurpose.md. Idea from podflow-studio (Apache-2.0), written fresh.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const xml = s => String(s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const clock = s => [s / 3600, s / 60 % 60, s % 60].map(x => String(Math.floor(x)).padStart(2, '0')).join(':'), https = u => /^https:\/\/[^\s/]+\.[^\s/]+/.test(u || '');
// what is in the file: length, sound type, picture size, loudness. Read by ffprobe and ffmpeg, never guessed
export function probe(f, loud = false) {
  const r = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,codec_name,width,height:format=duration', '-of', 'json', f], { encoding: 'utf8' }); if (r.error) throw Error('ffprobe (it comes with ffmpeg) is not installed. Ask the maker before installing it.'); if (r.status) return null;
  const j = JSON.parse(r.stdout), a = j.streams.find(s => s.codec_type === 'audio'), v = j.streams.find(s => s.codec_type === 'video'), out = { seconds: +(j.format.duration || 0), audio: a?.codec_name, w: v?.width, h: v?.height };
  if (loud && a) { const l = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', f, '-vn', '-af', 'ebur128', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 1 << 28 }); out.lufs = +(/Integrated loudness:\s*\n\s*I:\s*(-?[\d.]+)/.exec(l.stderr || '') || [])[1] }
  return out;
}
export function check(S, dir, look = probe) {
  const bad = [], soft = [], eps = S.episodes || [], need = (o, k, where) => { if (!String(o[k] ?? '').trim() || /^\(.*\)$/.test(String(o[k]).trim())) bad.push(`${where}: "${k}" is empty`) }, info = [];
  for (const k of ['title', 'about', 'author', 'site', 'files', 'cover', 'language', 'category']) need(S, k, 'the show'); if (typeof S.explicit !== 'boolean') bad.push('the show: "explicit" is true or false; the apps ask');
  if (String(S.about || '').length > 4000) bad.push(`the show: "about" is ${S.about.length} characters; 4,000 is the most`); for (const k of ['site', 'files']) if (S[k] && !/^\(/.test(S[k]) && !https(S[k])) bad.push(`the show: "${k}" must start with https://`);
  const c = S.cover && path.join(dir, S.cover); if (c && !/^\(/.test(S.cover)) { if (!fs.existsSync(c)) bad.push(`cover art: no file ${S.cover}`); else { const p = look(c); if (!/\.(jpe?g|png)$/i.test(c) || !p?.w) bad.push('cover art: a JPG or PNG'); else if (p.w !== p.h || p.w < 1400 || p.w > 3000) bad.push(`cover art is ${p.w}x${p.h}; the apps want a square of 1400 to 3000 pixels`) } }
  if (!eps.length) bad.push('no episodes'); const seen = new Map();
  eps.forEach((e, i) => { const w = `episode ${e.n ?? i + 1}`; for (const k of ['n', 'title', 'about', 'file']) need(e, k, w); if (seen.has(e.n)) bad.push(`${w}: two episodes have this number`); seen.set(e.n, 1);
    if (!e.date || Number.isNaN(Date.parse(e.date))) bad.push(`${w}: no date the apps can read. Ask the maker when it comes out, like 2027-01-08 07:00 -0500; never make one up`); if (String(e.title || '').length > 100) soft.push(`${w}: the title is ${e.title.length} characters; phones show about 60`); if (/^(ep(isode)?\.?\s*)?#?\d+\b/i.test(e.title || '')) soft.push(`${w}: the number is in the title; the apps show it already`);
    const f = e.file && path.join(dir, e.file), row = { bytes: 0, seconds: 0 }; info.push(row); if (!f || !fs.existsSync(f)) { if (e.file) bad.push(`${w}: no file ${e.file}`); return } const p = look(f, true); row.bytes = fs.statSync(f).size; row.seconds = p?.seconds || 0;
    if (!p?.audio || !/\.(mp3|m4a)$/i.test(f) || !/^(mp3|aac)$/.test(p.audio)) bad.push(`${w}: ${e.file} is ${p?.audio || 'not sound'}; MP3 or M4A plays everywhere`); else if (Number.isFinite(p.lufs)) { if (p.lufs > -11 || p.lufs < -24) bad.push(`${w}: ${p.lufs} LUFS; about -16 is usual (mix.mjs), and next to other shows this is ${p.lufs > -11 ? 'a shout' : 'a whisper'}`); else if (Math.abs(p.lufs + 16) > 2) soft.push(`${w}: ${p.lufs} LUFS; about -16 is usual`) }
    if (e.chapters) { const t = e.chapters.split('\n').map(l => /^(?:(\d+):)?(\d+):(\d\d)\s+\S/.exec(l.trim())).map(m => m && (+m[1] || 0) * 3600 + +m[2] * 60 + +m[3]); if (t.some(x => x === null) || t[0] !== 0 || t.some((x, k) => k && x <= t[k - 1]) || (row.seconds && t.at(-1) > row.seconds)) bad.push(`${w}: chapters start at 0:00, go up, stay inside the episode and read "4:10 The tank"`) } });
  if (S.made_with_ai && !/\bAI\b|artificial intelligence/i.test(S.about || '')) soft.push('the show is made with AI and "about" does not say so'); return { bad, soft, info };
}
export function feed(S, info) {
  const base = S.files.replace(/\/?$/, '/'), url = f => base + f.split(/[\\/]/).map(encodeURIComponent).join('/'), note = e => xml(e.about + (e.chapters ? '\n\n' + e.chapters : ''));
  const items = S.episodes.map((e, i) => ({ e, i })).sort((a, b) => Date.parse(b.e.date) - Date.parse(a.e.date)).map(({ e, i }) => `    <item>\n      <title>${xml(e.title)}</title>\n      <description>${note(e)}</description>\n      <enclosure url="${xml(url(e.file))}" length="${info[i].bytes}" type="${/\.m4a$/i.test(e.file) ? 'audio/x-m4a' : 'audio/mpeg'}"/>\n      <guid isPermaLink="false">${crypto.createHash('sha1').update(S.title + '|' + e.n).digest('hex')}</guid>\n      <pubDate>${new Date(e.date).toUTCString()}</pubDate>\n      <itunes:duration>${clock(info[i].seconds)}</itunes:duration>\n      <itunes:episode>${xml(e.n)}</itunes:episode>${e.season ? `\n      <itunes:season>${xml(e.season)}</itunes:season>` : ''}\n      <itunes:explicit>${!!(e.explicit ?? S.explicit)}</itunes:explicit>\n    </item>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd" xmlns:atom="http://www.w3.org/2005/Atom">\n  <channel>\n    <title>${xml(S.title)}</title>\n    <link>${xml(S.site)}</link>\n    <atom:link href="${xml(base)}feed.xml" rel="self" type="application/rss+xml"/>\n    <language>${xml(S.language)}</language>\n    <description>${xml(S.about)}</description>\n    <itunes:author>${xml(S.author)}</itunes:author>\n    <itunes:image href="${xml(url(S.cover))}"/>\n    <itunes:category text="${xml(S.category)}"/>\n    <itunes:explicit>${!!S.explicit}</itunes:explicit>\n    <itunes:type>${S.in_order ? 'serial' : 'episodic'}</itunes:type>\n${items.join('\n')}\n  </channel>\n</rss>\n`;
}
const BLANK = { title: '(the show\'s name)', about: '(what it is and who it is for)', author: '(name shown in the apps)', site: '(https://...)', files: '(https://... the folder the audio will sit in)', cover: 'cover.jpg', language: 'en', category: 'History', explicit: false, made_with_ai: true, in_order: false, episodes: [{ n: 1, title: '(title)', about: '(what happens, who is in it, the sources)', file: 'ep01.mp3', date: '', chapters: '' }] };
function selfTest() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'ody-feed-')); let bad = 0; const T = (ok, n, got) => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : '\n     ' + JSON.stringify(got).slice(0, 600))) };
  try { for (const f of ['ep 1.mp3', 'ep2.mp3', 'cover.jpg']) fs.writeFileSync(path.join(d, f), 'x'.repeat(100)); const look = f => /cover/.test(f) ? { w: 3000, h: 3000 } : { audio: 'mp3', seconds: 605, lufs: -16.2 };
    const S = { title: 'Salt & Syrup', about: 'Odd history. Voices are AI.', author: 'Mara', site: 'https://show.example', files: 'https://cdn.show.example/a', cover: 'cover.jpg', language: 'en', category: 'History', explicit: false, made_with_ai: true, episodes: [{ n: 1, title: 'The <flood>', about: 'A tank bursts.', file: 'ep 1.mp3', date: '2027-01-08 07:00 -0500', chapters: '0:00 Hello\n4:10 The tank' }, { n: 2, title: 'After', about: 'The trial.', file: 'ep2.mp3', date: '2027-01-15 07:00 -0500' }] };
    let r = check(S, d, look), x = feed(S, r.info); T(!r.bad.length && !r.soft.length, 'a complete show passes', r);
    T(/Salt &amp; Syrup/.test(x) && /The &lt;flood&gt;/.test(x) && /a\/ep%201\.mp3" length="100" type="audio\/mpeg"/.test(x) && /<itunes:duration>00:10:05</.test(x) && x.indexOf('After') < x.indexOf('flood') && /Fri, 08 Jan 2027 12:00:00 GMT/.test(x), 'the feed: safe text, file address, length, newest first, the maker\'s date', x);
    T(feed(S, r.info).match(/<guid[^>]*>([^<]+)/)[1] === feed({ ...S, episodes: S.episodes.map(e => ({ ...e, title: e.title + '!' })) }, r.info).match(/<guid[^>]*>([^<]+)/)[1], 'a changed title keeps the episode\'s id, so nobody gets it twice', 0);
    const B = structuredClone(S); B.site = 'http://show.example'; B.episodes[0].date = ''; B.episodes[1].n = 1; B.episodes[1].file = 'gone.mp3'; B.episodes[0].chapters = '0:10 Late start'; r = check(B, d, f => /cover/.test(f) ? { w: 1280, h: 720 } : { audio: 'mp3', seconds: 605, lufs: -7 }); const s = r.bad.join('\n');
    T(/must start with https/.test(s) && /1280x720/.test(s) && /never make one up/.test(s) && /two episodes have this number/.test(s) && /no file gone\.mp3/.test(s) && /a shout/.test(s) && /chapters start at 0:00/.test(s), 'planted faults: address, cover, date, number, file, loudness and chapters are all named', r.bad); T(check(BLANK, d, look).bad.length >= 6, 'a blank show.json is refused', check(BLANK, d, look).bad);
  } finally { fs.rmSync(d, { recursive: true, force: true }) }
  if (bad) { console.log(`feed self-test: ${bad} failed`); process.exit(1) } console.log('feed self-test: ok');
}
if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const a = process.argv.slice(2), i = a.indexOf('--out'), out = i < 0 ? null : a.splice(i, 2)[1], [cmd, d] = a, f = d && path.join(d, 'show.json');
  if (cmd === 'test') selfTest();
  else if (cmd === 'new' && d) { fs.mkdirSync(d, { recursive: true }); if (fs.existsSync(f)) { console.error(f + ' is already there; not overwritten.'); process.exit(1) } fs.writeFileSync(f, JSON.stringify(BLANK, null, 2) + '\n'); console.log(`Wrote ${f}. Fill it in, put the cover and the audio beside it, then: node scripts/feed.mjs make ${d}`) }
  else if (cmd === 'make' && f && fs.existsSync(f)) { const S = JSON.parse(fs.readFileSync(f, 'utf8')), r = check(S, d); for (const x of r.bad) console.log('REFUSED ' + x); for (const x of r.soft) console.log('look    ' + x); if (r.bad.length) { console.log(`${r.bad.length} to fix; no feed written.`); process.exit(2) }
    const o = out || path.join(d, 'feed.xml'); fs.writeFileSync(o, feed(S, r.info)); console.log(`Wrote ${o}: ${S.episodes.length} episode${S.episodes.length > 1 ? 's' : ''}, ${clock(r.info.reduce((s, x) => s + x.seconds, 0))} in all. The maker uploads the folder to ${S.files} and gives the apps ${S.files.replace(/\/?$/, '/')}feed.xml once.`) }
  else { console.log('node scripts/feed.mjs new <folder> | make <folder> [--out feed.xml] | test'); process.exit(1) }
}
