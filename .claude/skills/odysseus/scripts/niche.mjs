#!/usr/bin/env node
// A niche teardown, from the videos blowing up to the maker's own scripts. See guides/idea.md, "Niche teardown".
//   node scripts/niche.mjs fetch "<phrase>; <phrase>" [--channels @a,@b] [--days 30] [--per 25] [--out videos.csv]
//       makes that CSV from YouTube's own free Data API: the top videos per phrase, the last 50 of each named channel, and for every
//       channel found its real middle views over its last 10 videos (the video itself left out), so rank says DATA, not GUESS.
//       Needs YOUTUBE_API_KEY (free; the maker makes it: guides/stats.md); prints the units it used of the 10,000 free a day
//       (a phrase 100, a channel about 3). Only the phrases and channel names are sent. Read only.
//       Ideas from youtube-scout, youtube-niche-finder and mcp-youtube (MIT), written fresh.
//   node scripts/niche.mjs rank videos.csv [--mine 5000] [--keep 10] [--out outliers.txt]
//       CSV: title,channel,views,published[,channel_median][,channel_subs][,likes,comments,length,link]
//       channel_median = the channel's middle views over its last 10 videos (from vidIQ, a stats tool or the channel page);
//       without it, the middle of that channel's rows is used (3 rows or more), and the score is marked GUESS.
//   node scripts/niche.mjs teardown <folder> [--from outliers.txt]   one teardown file per kept video, every field "not available" until filled
//   node scripts/niche.mjs patterns <folder>                         what repeats across the teardown files: PATTERN (4 or more of 10), SIGNAL (2-3), noise (1)
//   node scripts/niche.mjs gaps comments.txt [--answered titles.txt] [--top 5]   questions asked many times and answered by none of the videos
//   node scripts/niche.mjs audit claims.md                           the claim table: every row needs a source and DATA or GUESS
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';

const [cmd, ...args] = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i < 0 ? d : String(args[i + 1] ?? d); };
const pos = args.filter((a, i) => !a.startsWith('--') && !(i && args[i - 1].startsWith('--')));
const need = f => { if (!f || !fs.existsSync(f)) { console.error('No file ' + (f || '(missing)')); process.exit(1); } };
const today = new Date().toISOString().slice(0, 10);
const num = s => { const t = String(s || '').trim(); const n = +t.replace(/[^\d.]/g, ''); return /k$/i.test(t) ? n * 1e3 : /m$/i.test(t) ? n * 1e6 : n; };
const fmt = n => n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'K' : String(Math.round(n));
const med = a => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const parse = line => { const out = []; let cur = '', q = false; for (const ch of line) { if (ch === '"') q = !q; else if (ch === ',' && !q) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out.map(x => x.trim()); };
const STOP = new Set('a an and are as at be but by can could did do does for from get had has have how i if in into is it its just me my of on or so than that the their them then there they this to was we what when where which who why will with would you your yes no not im ive dont does do anyone please video videos thanks thank'.split(' '));
const keyWords = s => (s.toLowerCase().match(/[a-z0-9']+/g) || []).filter(w => w.length > 2 && !STOP.has(w));

if (cmd === 'fetch') {
  const phrases = pos.join(' ').split(';').map(s => s.trim()).filter(Boolean), names = String(opt('channels', '')).split(',').map(s => s.trim()).filter(Boolean), key = process.env.YOUTUBE_API_KEY, fixture = process.env.ODYSSEUS_NICHE_FIXTURE ? JSON.parse(fs.readFileSync(process.env.ODYSSEUS_NICHE_FIXTURE, 'utf8')) : null;
  if (!phrases.length && !names.length) { console.error('Use: niche.mjs fetch "<phrase>; <phrase>" [--channels @a,@b] [--days 30] [--out videos.csv]'); process.exit(1); }
  if (!key && !fixture) { console.error('No YOUTUBE_API_KEY. It is free: the maker makes one in the Google Cloud console (enable "YouTube Data API v3", create an API key) and sets it in their own shell; never paste it in a chat. Without it: a CSV by hand, from vidIQ or the channel pages.'); process.exit(1); }
  const days = +opt('days', 30), per = Math.min(50, +opt('per', 25)), out = opt('out', 'videos.csv'), chunk = (a, n) => a.length ? [a.slice(0, n), ...chunk(a.slice(n), n)] : [], notes = []; let units = 0;
  const { fixtureFetch, isoDur } = await import('./stats.mjs'), go = fixture ? fixtureFetch(fixture) : fetch;
  const get = async (what, cost, q) => { units += cost; const r = await go('https://www.googleapis.com/youtube/v3/' + what + '?' + new URLSearchParams({ ...q, key: key || 'x' }), { signal: AbortSignal.timeout(30000) }), j = await r.json().catch(() => ({})); if (!r.ok) { const e = Error(String(j.error?.message || 'HTTP ' + r.status).replace(/<[^>]+>/g, '').split(key || '\0').join('***')); e.status = r.status; throw e; } return j; };
  const after = new Date(Date.now() - days * 864e5).toISOString(), ids = new Set(), chans = new Map(), vids = new Map();
  try {
    for (const p of phrases) { const j = await get('search', 100, { part: 'snippet', type: 'video', order: 'viewCount', maxResults: per, publishedAfter: after, q: p }), got = (j.items || []).map(i => i.id?.videoId).filter(Boolean); got.forEach(i => ids.add(i)); if (!got.length) notes.push(`"${p}": nothing in the last ${days} days`); }
    const chan = async q => { const j = await get('channels', 1, { part: 'snippet,statistics,contentDetails', maxResults: 50, ...q }); for (const c of j.items || []) chans.set(c.id, { name: c.snippet?.title || c.id, subs: c.statistics?.hiddenSubscriberCount ? '' : +(c.statistics?.subscriberCount || 0), list: c.contentDetails?.relatedPlaylists?.uploads }); return j.items || []; };
    const read = async list => { for (const c of chunk(list.filter(i => !vids.has(i)), 50)) for (const v of (await get('videos', 1, { part: 'snippet,statistics,contentDetails', id: c.join(',') })).items || []) vids.set(v.id, { id: v.id, ch: v.snippet.channelId, title: v.snippet.title, at: v.snippet.publishedAt, views: v.statistics?.viewCount === undefined ? null : +v.statistics.viewCount, likes: v.statistics?.likeCount ?? '', comments: v.statistics?.commentCount ?? '', secs: isoDur(v.contentDetails?.duration) }); };
    const named = []; for (const n of names) { const c = await chan(/^UC[\w-]{20,}$/.test(n) ? { id: n } : { forHandle: '@' + n.replace(/^@|^https?:\/\/(www\.)?youtube\.com\/@?/g, '') }); if (c[0]) named.push(c[0].id); else notes.push(`no channel ${n}`); }
    await read([...ids]); for (const c of chunk([...new Set([...vids.values()].map(v => v.ch))].filter(c => !chans.has(c)), 50)) await chan({ id: c.join(',') });
    for (const [id, c] of chans) { if (!c.list) continue; try { c.last = ((await get('playlistItems', 1, { part: 'contentDetails', maxResults: named.includes(id) ? 50 : 11, playlistId: c.list })).items || []).map(i => i.contentDetails.videoId); } catch (e) { if (e.status === 403) throw e; notes.push(`${c.name}: its uploads could not be read`); c.last = []; } }
    await read([...new Set([...chans.values()].flatMap(c => c.last || []))]); for (const n of named) for (const i of chans.get(n).last || []) ids.add(i);
  } catch (e) { console.error(`YouTube stopped it: ${e.message}${e.status === 403 ? ' (the day\'s free units are used up, or the key may not use this API; they come back at midnight Pacific time)' : ''}. ${units} units used${vids.size ? '; what was read is saved' : ''}.`); if (!vids.size) process.exit(1); process.exitCode = 1; }
  const q = s => '"' + String(s).replace(/"/g, "'").replace(/\s+/g, ' ') + '"', rows = [...ids].map(i => vids.get(i)).filter(v => v && v.views !== null).map(v => { const c = chans.get(v.ch) || { name: v.ch, subs: '' }, others = (c.last || []).filter(i => i !== v.id).map(i => vids.get(i)).filter(x => x && x.views !== null).slice(0, 10).map(x => x.views); return [q(v.title), q(c.name), v.views, v.at.slice(0, 10), others.length >= 3 ? Math.round(med(others)) : '', c.subs, v.likes, v.comments, v.secs, 'https://www.youtube.com/watch?v=' + v.id].join(','); });
  if (rows.length || vids.size) fs.writeFileSync(out, 'title,channel,views,published,channel_median,channel_subs,likes,comments,length,link\n' + rows.join('\n') + '\n');
  for (const n of notes) console.log('note  ' + n);
  console.log(`${rows.length} videos from ${chans.size} channels, ${rows.filter(r => /,\d+,\d*,\d*,\d*,\d*,https/.test(r)).length} with a real channel median, ${units.toLocaleString('en')} of the 10,000 free units a day used. Wrote ${out}. Next: node scripts/niche.mjs rank ${out} --mine <your subscribers> --out outliers.txt`);
} else if (cmd === 'test') { await selfTest();
} else if (cmd === 'rank') {
  const [f] = pos; need(f);
  const lines = fs.readFileSync(f, 'utf8').split(/\r?\n/).filter(l => l.trim());
  const head = parse(lines[0]).map(h => h.toLowerCase()), col = re => head.findIndex(h => re.test(h));
  const C = { t: col(/title/), c: col(/^channel$|channel name|creator/), v: col(/^views?$/), p: col(/publish|date|uploaded/), m: col(/median|middle/), s: col(/subs/), l: col(/link|url/) };
  if (C.t < 0 || C.v < 0) { console.error('The CSV needs at least title and views columns (and channel, published, channel_median for a real score).'); process.exit(1); }
  const vids = lines.slice(1).map(parse).map(r => ({ title: r[C.t], ch: C.c >= 0 ? r[C.c] : 'all', views: num(r[C.v]), pub: C.p >= 0 ? r[C.p] : '', med: C.m >= 0 ? num(r[C.m]) : 0, subs: C.s >= 0 ? num(r[C.s]) : 0, link: C.l >= 0 ? r[C.l] : '' })).filter(v => v.title && v.views > 0);
  const byCh = {}; vids.forEach(v => (byCh[v.ch] = byCh[v.ch] || []).push(v));
  for (const v of vids) {
    v.src = v.med ? 'DATA' : 'GUESS';
    if (!v.med) { const rows = byCh[v.ch]; v.med = rows.length >= 3 ? med(rows.map(x => x.views)) : 0; }
    v.score = v.med ? v.views / v.med : 0;
    const d = v.pub && !isNaN(Date.parse(v.pub)) ? Math.max(1, (Date.now() - Date.parse(v.pub)) / 864e5) : 0;
    v.perDay = d ? v.views / d : 0; v.age = Math.round(d);
  }
  const mine = +opt('mine', 0), keep = +opt('keep', 10);
  const scored = vids.filter(v => v.score > 0), unscored = vids.length - scored.length;
  // a channel near the maker's size wins ties: its hit is easier to repeat than a giant's
  const near = v => !mine || !v.subs ? 1 : Math.min(v.subs, mine) / Math.max(v.subs, mine) >= 0.1 ? 1.15 : 1;
  const ranked = scored.sort((a, b) => b.score * near(b) - a.score * near(a));
  const out = ranked.filter(v => v.score >= 2).slice(0, keep);
  const L = [`Outliers, ${today}. Source: ${path.basename(f)} (${vids.length} videos, ${Object.keys(byCh).length} channels). OUTLIER SCORE = views / the channel's middle views over its last 10 videos.`, ''];
  out.forEach((v, i) => L.push(`${String(i + 1).padStart(2)}. ${v.score.toFixed(1)}x (${v.src})  ${fmt(v.views)} views, ${v.perDay ? fmt(v.perDay) + '/day over ' + v.age + ' days' : 'no date'}  ${v.ch}: ${v.title}${v.link ? '  ' + v.link : ''}`));
  const big = ranked.filter(v => v.score < 2 && v.views >= 5 * (med(vids.map(x => x.views)) || 1)).slice(0, 3);
  if (big.length) L.push('', 'Big numbers that are scale, not outliers (left out): ' + big.map(v => `${v.ch} "${v.title}" ${v.score.toFixed(1)}x`).join('; '));
  if (unscored) L.push('', `${unscored} video(s) had no channel median and fewer than 3 rows for their channel: not scored. Add channel_median to score them.`);
  if (out.length < 6) L.push('', `Only ${out.length} real outlier(s) at 2x or more. That is too few for patterns: say so, add more search phrases or channels, and do not stretch the conclusions.`);
  if (out.some(v => v.src === 'GUESS')) L.push('', 'GUESS scores use the middle of this file\'s rows for that channel, not its last 10 videos. Fetch the real channel median before trusting them.');
  const txt = L.join('\n'); console.log(txt);
  if (opt('out')) { fs.writeFileSync(opt('out'), txt + '\n'); console.log('\nWrote ' + opt('out')); }
} else if (cmd === 'teardown') {
  const [dir] = pos; if (!dir) { console.error('Usage: niche.mjs teardown <folder> [--from outliers.txt]'); process.exit(1); }
  const from = opt('from', path.join(dir, 'outliers.txt')); need(from);
  const rows = fs.readFileSync(from, 'utf8').split('\n').filter(l => /^\s*\d+\.\s/.test(l));
  if (!rows.length) { console.error('No ranked videos in ' + from + '. Run niche.mjs rank first.'); process.exit(1); }
  fs.mkdirSync(path.join(dir, 'teardown'), { recursive: true });
  rows.forEach((r, i) => {
    const f = path.join(dir, 'teardown', `video-${String(i + 1).padStart(2, '0')}.md`);
    if (fs.existsSync(f)) return;
    fs.writeFileSync(f, `# ${r.trim().replace(/^\d+\.\s*/, '')}
Date: ${today}. Source: ${path.basename(from)}. Write "not available" for anything the tools do not return; never fill a gap with a guess.

TITLE: (the exact words)
TITLE LENGTH: not available
TRIGGER: (curiosity, fear, result, contrarian, money, identity...; comma-separated)
TAGS: not available
THUMBNAIL: (faces, words on it, colours, number of elements)
THUMB WORDS: not available
HOOK TYPE: (question, bold claim, result first, story, mistake, versus...)
HOOK: (the first 30 seconds from the transcript, word for word)
SCRIPT: (beats with timestamps: hook, promise, proof, main points, payoff, call to action)
LENGTH BAND: (under 1 min, 1-8, 8-15, 15-30, over 30)
STRUCTURE: (list, story, test, explainer, versus, ranking...)
PAYOFF AT: (the minute the main payoff lands)
NEW IDEA EVERY: (seconds between new ideas)
SOUND: not available
COMMENTS: (top 20, grouped: questions, objections, praise, requests)
WHY IT WORKED: (two sentences, from this data only)
`);
  });
  console.log(`${rows.length} teardown file(s) in ${path.join(dir, 'teardown')}. Fill every field from the video's page, transcript and comments; then run niche.mjs patterns ${dir}.`);
} else if (cmd === 'patterns') {
  const [dir] = pos; const td = path.join(dir || '', 'teardown'); if (!dir || !fs.existsSync(td)) { console.error('Usage: niche.mjs patterns <folder> (with a teardown/ folder from niche.mjs teardown)'); process.exit(1); }
  const files = fs.readdirSync(td).filter(f => f.endsWith('.md')), n = files.length;
  const KEYS = ['TRIGGER', 'HOOK TYPE', 'STRUCTURE', 'LENGTH BAND', 'PAYOFF AT', 'THUMB WORDS', 'NEW IDEA EVERY'];
  const count = {}, example = {};
  for (const f of files) {
    const s = fs.readFileSync(path.join(td, f), 'utf8');
    for (const k of KEYS) {
      const m = s.match(new RegExp('^' + k + ':\\s*(.+)$', 'mi')); if (!m || /^\(|not available/i.test(m[1].trim())) continue;
      for (const v of new Set(m[1].split(',').map(x => x.trim().toLowerCase()).filter(Boolean))) { const key = k + ': ' + v; count[key] = (count[key] || 0) + 1; example[key] = example[key] || f; }
    }
  }
  const rows = Object.entries(count).sort((a, b) => b[1] - a[1]);
  if (!rows.length) { console.log(`No filled fields yet in ${n} teardown files.`); process.exit(0); }
  const band = c => c >= 4 ? 'PATTERN' : c >= 2 ? 'SIGNAL' : 'noise';
  console.log(`Patterns across ${n} videos, ${today}. PATTERN = 4 or more, SIGNAL = 2 or 3, noise = 1.${n < 6 ? ' Fewer than 6 videos: read every line as a hint.' : ''}\n`);
  for (const [k, c] of rows) if (c >= 2) console.log(`${band(c).padEnd(8)} ${c} of ${n}  ${k}  (e.g. ${example[k]})`);
  const noise = rows.filter(r => r[1] < 2).length; if (noise) console.log(`\n${noise} value(s) appear once: noise.`);
  console.log('\nFor each PATTERN, write the rule you would copy (the mechanic, never the words) and one exact example.');
} else if (cmd === 'gaps') {
  const [f] = pos; need(f);
  const ans = opt('answered') && fs.existsSync(opt('answered')) ? fs.readFileSync(opt('answered'), 'utf8').toLowerCase() : '';
  const qs = fs.readFileSync(f, 'utf8').split(/\r?\n/).map(l => l.replace(/^[^|]*\|\s*/, '').trim()).filter(l => /\?|^(how|why|what|can|does|is|should|which|when|where|will)\b/i.test(l));
  // shortcut: questions group by their two most specific words, so differently worded repeats can miss each other; read the raw lines for the top gaps
  const freq = {}; qs.forEach(q => new Set(keyWords(q)).forEach(w => freq[w] = (freq[w] || 0) + 1));
  const groups = {};
  for (const q of qs) { const k = [...new Set(keyWords(q))].sort((a, b) => freq[b] - freq[a] || a.localeCompare(b)).slice(0, 2).sort().join(' + '); if (!k) continue; (groups[k] = groups[k] || []).push(q); }
  const top = Object.entries(groups).filter(([k, l]) => l.length >= 2).map(([k, l]) => ({ k, l, answered: !!ans && k.split(' + ').every(w => ans.includes(w)) })).sort((a, b) => b.l.length - a.l.length);
  const open = top.filter(g => !g.answered).slice(0, +opt('top', 5));
  console.log(`${qs.length} questions in ${path.basename(f)}, ${today}.${ans ? ' Checked against ' + path.basename(opt('answered')) + '.' : ' Add --answered titles.txt to drop the ones these videos already answer.'}\n`);
  if (!open.length) console.log('No question was asked twice and left unanswered.');
  open.forEach((g, i) => console.log(`${i + 1}. ${g.l.length} comments: ${g.k}\n   e.g. "${g.l[0].slice(0, 120)}"`));
  if (open.length) console.log('\nDemand with no supply: these are the strongest topics. Check each against the videos before trusting it.');
} else if (cmd === 'audit') {
  const [f] = pos; need(f);
  const rows = fs.readFileSync(f, 'utf8').split(/\r?\n/).filter(l => /^\s*\|/.test(l) && !/^\s*\|[\s:|-]+\|\s*$/.test(l)).map(l => l.split('|').slice(1, -1).map(x => x.trim()));
  if (rows.length < 2) { console.error('No table in ' + f + '. Columns: claim | source | DATA or GUESS | passed'); process.exit(1); }
  let bad = 0;
  rows.slice(1).forEach(([claim = '', src = '', kind = ''], i) => {
    const w = [];
    if (!src || /^(-|none|n\/a|)$/i.test(src)) w.push('no source');
    if (!/^(DATA|GUESS)$/i.test(kind)) w.push('not marked DATA or GUESS');
    if (/GUESS/i.test(kind) && /\d/.test(claim)) w.push('a number marked GUESS: find its source or say it is an estimate on screen');
    if (/DATA/i.test(kind) && !/\d{4}-\d{2}-\d{2}|\b20\d\d\b/.test(src)) w.push('DATA with no date on its source');
    if (w.length) bad++;
    console.log(`${String(i + 1).padStart(2)}. ${w.length ? 'FAILED' : 'passed'}  ${claim.slice(0, 70)}${w.length ? '  - ' + w.join('; ') : ''}`);
  });
  console.log(bad ? `\n${bad} claim(s) failed: fix or cut them before the script is shown.` : '\nEvery claim has a dated source and is marked DATA or GUESS.');
  console.log('Then end the plan with WHY THIS COULD FAIL: each risk in one line, with its fix.');
  process.exit(bad ? 2 : 0);
} else {
  console.log('node scripts/niche.mjs fetch "<phrases>" [--channels @a,@b] | rank videos.csv | teardown <folder> | patterns <folder> | gaps comments.txt [--answered titles.txt] | audit claims.md');
}

async function selfTest() {
  const os = await import('node:os'), { spawnSync } = await import('node:child_process'), d = fs.mkdtempSync(path.join(os.tmpdir(), 'ody-niche-')); let bad = 0;
  const T = (ok, n, out) => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : '\n' + String(out).slice(-900))); };
  const vid = (id, ch, views, title = id) => ({ id, snippet: { channelId: ch, title, publishedAt: '2026-12-01T00:00:00Z' }, statistics: { viewCount: String(views), likeCount: '5' }, contentDetails: { duration: 'PT1M5S' } });
  const small = Array.from({ length: 10 }, (_, i) => vid('s' + i, 'UCsmall', 1000 + i * 10)), giant = Array.from({ length: 10 }, (_, i) => vid('g' + i, 'UCgiant', 900000)), hit = vid('hit', 'UCsmall', 90000, 'Why the "tank", burst'), big = vid('big', 'UCgiant', 1000000, 'Huge channel, usual day');
  const chan = (id, t, subs) => ({ id, snippet: { title: t }, statistics: { subscriberCount: String(subs) }, contentDetails: { relatedPlaylists: { uploads: 'UU' + t } } });
  const fx = { '/search': { items: [{ id: { videoId: 'hit' } }, { id: { videoId: 'big' } }] }, '/channels': { items: [chan('UCsmall', 'Small', 4000), chan('UCgiant', 'Giant', 9e6)] }, 'playlistId=UUSmall': { items: ['hit', ...small.map(v => v.id)].map(videoId => ({ contentDetails: { videoId } })) }, 'playlistId=UUGiant': { items: giant.map(v => ({ contentDetails: { videoId: v.id } })) }, '/videos': { items: [hit, big, ...small, ...giant] } };
  const run = (fix, ...a) => { const f = path.join(d, 'fx.json'); fs.writeFileSync(f, JSON.stringify(fix)); const r = spawnSync(process.execPath, [process.argv[1], ...a], { encoding: 'utf8', cwd: d, env: { ...process.env, ODYSSEUS_NICHE_FIXTURE: fix ? f : '', YOUTUBE_API_KEY: '' } }); return { code: r.status, out: r.stdout + r.stderr }; };
  let r = run(fx, 'fetch', 'molasses flood', '--out', 'v.csv'); const csv = fs.existsSync(path.join(d, 'v.csv')) ? fs.readFileSync(path.join(d, 'v.csv'), 'utf8') : '';
  T(r.code === 0 && /Small",90000,2026-12-01,1045,4000,5,,65,https/.test(csv), 'a CSV with each channel\'s real middle views, the video itself left out', r.out + csv);
  r = run(fx, 'rank', 'v.csv', '--mine', '5000'); T(/1\. 86\.1x \(DATA\)[^\n]*Small/.test(r.out) && !/\d\. [\d.]+x[^\n]*Giant/.test(r.out), 'rank reads it: the small channel\'s hit is an outlier, the giant\'s usual day is not', r.out);
  r = run({ '/search': { status: 403, body: { error: { message: 'The request cannot be completed because you have exceeded your quota.' } } } }, 'fetch', 'x', '--out', 'none.csv'); T(r.code === 1 && /free units are used up/.test(r.out) && !fs.existsSync(path.join(d, 'none.csv')), 'planted fault: a used-up quota is said, and no empty CSV is written', r.out);
  r = run(null, 'fetch', 'x'); T(r.code === 1 && /No YOUTUBE_API_KEY/.test(r.out) && /never paste it in a chat/.test(r.out), 'no key: how to get one', r.out);
  fs.rmSync(d, { recursive: true, force: true }); if (bad) { console.log('niche self-test: ' + bad + ' failed'); process.exit(1); } console.log('niche self-test: ok');
}
