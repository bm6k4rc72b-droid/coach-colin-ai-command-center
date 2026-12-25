#!/usr/bin/env node
// Reading the numbers and deciding what to change next. See guides/measure.md.
//   node scripts/measure.mjs --read table.csv [--min-days 7]
//       a YouTube Studio export (Advanced mode > Export > Table data.csv) or any CSV with a title and views;
//       compares each video with your usual and says which part (packaging, first seconds, story, reach) to fix
//   node scripts/measure.mjs --retention curve.csv [--seconds 600] [--script script.txt]
//       a retention line (time or percent of the video, and the audience left): the opening drop, the worst dips,
//       the rewatched parts and the ending, matched to the script lines at those times
//   node scripts/measure.mjs --turns daily.csv [--videos table.csv]
//       daily channel views (date,views): the weeks the channel rose or fell against the four before, and what was published just before
//   node scripts/measure.mjs --log new > experiments.csv
//   node scripts/measure.mjs --log experiments.csv
//       one change per video: what you changed, the number you watched, before and after; says which changes are real
//   node scripts/measure.mjs --project folder
//       the results logged with project.mjs, against the healthy ranges for that platform
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';

const argv = process.argv.slice(2), o = {}, pos = [];
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[++i]; else pos.push(argv[i]);
const S = 'node ' + path.join('scripts', 'measure.mjs');
const fileOf = k => { const f = o[k] === true ? pos[0] : o[k]; if (!f || !fs.existsSync(f)) { console.error('No file ' + f); process.exit(1); } return f; };

function csv(text) {
  const rows = []; let row = [], cell = '', q = false;
  text = text.replace(/^﻿/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true;
    else if (c === ',' || c === '\t') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); if (row.some(x => x.trim())) rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  row.push(cell); if (row.some(x => x.trim())) rows.push(row);
  return rows;
}
const num = v => { if (v == null) return NaN; v = String(v).trim(); if (!v) return NaN; if (/^\d+:\d\d(:\d\d)?$/.test(v)) { const p = v.split(':').map(Number); return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 60 + p[1]; } return parseFloat(v.replace(/[,%\s]/g, '')); };
const median = a => { const b = a.filter(x => !isNaN(x)).sort((x, y) => x - y); if (!b.length) return NaN; const m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
const pct = x => isNaN(x) ? '-' : (x >= 0 ? '+' : '') + Math.round(x * 100) + '%';
const f1 = x => isNaN(x) ? '-' : (Math.round(x * 10) / 10).toString();
const mmss = s => isNaN(s) ? '-' : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

// ---- when the channel turned: daily views (Studio > Analytics > Advanced > the channel's Totals over time, Export; or any date,views CSV)
// week by week against the four weeks before; a week 1.5x or more is a rise, two-thirds or less a fall; next to each turn, the videos
// published in the 10 days before it (--videos table.csv with title and a published date). Idea from pytrendy, written fresh.
if (o.turns) {
  const rows = csv(fs.readFileSync(fileOf('turns'), 'utf8')), head = rows[0].map(h => h.toLowerCase());
  const di = head.findIndex(h => /date|day/.test(h)), vi = head.findIndex(h => /^views?$|views/.test(h));
  if (di < 0 || vi < 0) { console.error('The file needs a date column and a views column (one row per day).'); process.exit(1); }
  const days = rows.slice(1).map(r => ({ d: new Date(r[di]), v: num(r[vi]) })).filter(x => !isNaN(x.d) && !isNaN(x.v)).sort((a, b) => a.d - b.d);
  if (days.length < 35) { console.error(`Only ${days.length} days with numbers: at least 35 are needed (five weeks) to see a turn.`); process.exit(1); }
  const weeks = []; for (let e = days.length; e - 7 >= 0; e -= 7) { const w = days.slice(e - 7, e); weeks.unshift({ from: w[0].d, to: w[6].d, v: w.reduce((s, x) => s + x.v, 0) }); }
  const ymd = d => d.toISOString().slice(0, 10), turns = [];
  for (let i = 4; i < weeks.length; i++) {
    const base = weeks.slice(i - 4, i).reduce((s, w) => s + w.v, 0) / 4, r = weeks[i].v / Math.max(1, base), dir = r >= 1.5 ? 'rise' : r <= 2 / 3 ? 'fall' : null;
    if (!dir) continue; const last = turns[turns.length - 1];
    if (last && last.dir === dir && last.end === i - 1) { last.end = i; last.peak = dir === 'rise' ? Math.max(last.peak, r) : Math.min(last.peak, r); } else turns.push({ dir, start: i, end: i, peak: r, base });
  }
  let vids = [];
  if (o.videos) { const t = csv(fs.readFileSync(fileOf('videos'), 'utf8')), h = t[0].map(x => x.toLowerCase()), ti = h.findIndex(x => /title|content/.test(x)), pi = h.findIndex(x => /publish|date/.test(x)); if (ti >= 0 && pi >= 0) vids = t.slice(1).map(r => ({ t: r[ti], d: new Date(r[pi]) })).filter(x => !isNaN(x.d)); else console.log('(--videos needs a title and a published date column; skipped)'); }
  console.log(`${days.length} days, ${weeks.length} whole weeks (${ymd(weeks[0].from)} to ${ymd(weeks[weeks.length - 1].to)}).`);
  if (!turns.length) console.log('No turn: every week stayed within a third of the four before it. Steady, so change one thing and measure it (--log).');
  for (const t of turns) {
    const a = weeks[t.start], b = weeks[t.end], near = vids.filter(x => x.d <= a.to && x.d >= new Date(a.from - 10 * 864e5));
    console.log(`${t.dir === 'rise' ? 'ROSE' : 'FELL'} ${ymd(a.from)}${t.end > t.start ? ' to ' + ymd(b.to) : ''}: ${f1(t.peak)}x the usual week (${Math.round(t.base)} views a week before it)` + (near.length ? `\n   published just before: ${near.map(x => x.t).join(' | ')}` : vids.length ? '\n   no video published in the 10 days before it: look outside (a trend, a search, a share, a change in the feed)' : ''));
  }
  const n = Math.min(8, weeks.length >> 1), now = weeks.slice(-n).reduce((s, w) => s + w.v, 0), then = weeks.slice(-2 * n, -n).reduce((s, w) => s + w.v, 0);
  console.log(`Last ${n} weeks against the ${n} before: ${pct((now - then) / Math.max(1, then))}.`);
  process.exit(0);
}

// ---- a table of videos
if (o.read) {
  const rows = csv(fs.readFileSync(fileOf('read'), 'utf8'));
  if (rows.length < 2) { console.error('The file has no rows.'); process.exit(1); }
  const head = rows[0].map(h => h.trim().toLowerCase());
  const col = (...res) => { for (const re of res) { const i = head.findIndex(h => re.test(h)); if (i >= 0) return i; } return -1; };
  const C = {
    title: col(/^video title$/, /title/, /^content$/), views: col(/^views$/, /^engaged views$/, /views/),
    imp: col(/^impressions$/), ctr: col(/click-through|ctr/), apv: col(/average percentage viewed|avg.*percent|apv|retention/),
    avd: col(/average view duration|avd/), subs: col(/^subscribers( gained)?$/, /subscri/), stayed: col(/stayed to watch|viewed vs|stayed/),
    shares: col(/^shares$/), likes: col(/^likes$/), dur: col(/^duration$/, /length/), date: col(/publish time|published|^date$/), watch: col(/watch time/),
  };
  if (C.title < 0 || C.views < 0) { console.error('Need at least a title column and a views column. Found: ' + rows[0].join(', ')); process.exit(1); }
  let vids = rows.slice(1).filter(r => !/^total$/i.test((r[0] || '').trim()) && !/^total$/i.test((r[C.title] || '').trim())).map(r => {
    const g = k => C[k] < 0 ? NaN : num(r[C[k]]);
    const v = { title: (r[C.title] || '').trim(), views: g('views'), imp: g('imp'), ctr: g('ctr'), apv: g('apv'), avd: g('avd'), subs: g('subs'), stayed: g('stayed'), shares: g('shares'), likes: g('likes'), dur: g('dur'), date: C.date < 0 ? '' : (r[C.date] || '').trim() };
    if (isNaN(v.apv) && !isNaN(v.avd) && v.dur > 0) v.apv = 100 * v.avd / v.dur;
    v.subsPer1k = v.views > 0 && !isNaN(v.subs) ? 1000 * v.subs / v.views : NaN;
    v.sharesPer1k = v.views > 0 && !isNaN(v.shares) ? 1000 * v.shares / v.views : NaN;
    const d = Date.parse(v.date); v.age = isNaN(d) ? NaN : (Date.now() - d) / 864e5;
    return v;
  }).filter(v => v.title && !isNaN(v.views));
  const minDays = +(o['min-days'] || 7);
  const young = vids.filter(v => v.age < minDays);
  vids = vids.filter(v => !(v.age < minDays));
  if (!vids.length) { console.error('No videos old enough to judge (older than ' + minDays + ' days).'); process.exit(1); }
  const M = {}; for (const k of ['views', 'imp', 'ctr', 'apv', 'stayed', 'subsPer1k', 'sharesPer1k']) M[k] = median(vids.map(v => v[k]));
  const short = vids.filter(v => v.dur > 0 && v.dur <= 180).length > vids.length / 2;
  const diag = v => {
    const out = [];
    const low = (k, f = 0.8) => !isNaN(v[k]) && !isNaN(M[k]) && v[k] < M[k] * f;
    const high = (k, f = 1.25) => !isNaN(v[k]) && !isNaN(M[k]) && v[k] > M[k] * f;
    if (low('imp', 0.5)) out.push(['reach', 'shown to few people: the topic or the first test audience did not pull; check the packaging and whether the topic fits your viewers']);
    if (low('ctr')) out.push(['packaging', 'fewer clicks than usual: change the thumbnail first, then the title']);
    if (low('stayed', 0.9)) out.push(['first seconds', 'more swiped away than usual: the first second and the first line']);
    if (low('apv', 0.85)) out.push(['story', 'people left earlier than usual: run --retention on this video and fix the first big dip']);
    if (high('ctr') && low('apv', 0.85)) out.push(['promise', 'many clicked but left early: the title or thumbnail promised something the start did not give']);
    if (high('subsPer1k', 1.5)) out.push(['keep', 'many follows per view: do more of this format or topic']);
    if (high('sharesPer1k', 1.5)) out.push(['keep', 'many shares per view: people found it worth passing on']);
    return out;
  };
  vids.forEach(v => { v.ratio = v.views / M.views; v.d = diag(v); });
  vids.sort((a, b) => b.ratio - a.ratio);
  console.log(`${vids.length} videos${young.length ? ` (${young.length} younger than ${minDays} days left out)` : ''}. Your usual: ${Math.round(M.views)} views` +
    `${isNaN(M.ctr) ? '' : `, ${f1(M.ctr)}% click-through`}${isNaN(M.apv) ? '' : `, ${f1(M.apv)}% viewed`}${isNaN(M.stayed) ? '' : `, ${f1(M.stayed)}% stayed to watch`}${isNaN(M.subsPer1k) ? '' : `, ${f1(M.subsPer1k)} follows per 1,000 views`}.\n`);
  if (vids.length < 5) console.log('Fewer than 5 videos: the usual is rough. Treat every difference below as a hint, not proof.\n');
  console.log('vs usual  views     ctr    viewed  title');
  for (const v of vids) console.log(`${(v.ratio >= 1 ? 'x' + f1(v.ratio) : pct(v.ratio - 1)).padEnd(9)} ${String(Math.round(v.views)).padEnd(9)} ${(isNaN(v.ctr) ? '-' : f1(v.ctr) + '%').padEnd(6)} ${(isNaN(v.apv) ? '-' : f1(v.apv) + '%').padEnd(7)} ${v.title.slice(0, 60)}`);
  const top = vids.filter(v => v.ratio >= 2), bottom = vids.slice(-Math.max(1, Math.floor(vids.length / 3)));
  console.log('\nWhat to look at:');
  for (const v of vids.filter(v => v.d.length || v.ratio >= 2).slice(0, 12)) {
    console.log(`- ${v.title.slice(0, 60)}${v.ratio >= 2 ? ` (an outlier, x${f1(v.ratio)})` : ''}`);
    for (const [, why] of v.d) console.log(`    ${why}`);
    if (v.ratio >= 2 && !v.d.length) console.log('    find what it shares with your other outliers: ideas.mjs --outliers');
  }
  const count = {}; for (const v of bottom) for (const [k] of v.d) if (k !== 'keep') count[k] = (count[k] || 0) + 1;
  const worst = Object.entries(count).sort((a, b) => b[1] - a[1])[0];
  const fix = { reach: 'the topic and the packaging: choose ideas closer to your outliers (ideas.mjs --outliers)', packaging: 'the thumbnail and title (thumb.mjs test sheet, Test & Compare on YouTube)', 'first seconds': 'the first second and the first line (guides/script.md, the triple hook)', story: 'the middle: find the first big dip with --retention and cut or rehook there', promise: 'match the opening to the title: show what was promised in the first seconds' };
  console.log(`\nOne change for the next video: ${worst ? fix[worst[0]] + ` (the weak part in ${worst[1]} of your ${bottom.length} weakest videos)` : (top.length ? 'nothing is clearly broken; make the next video closer to your outliers' : 'nothing stands out; keep going and compare again after five more videos')}.`);
  console.log(`Write it in your log: ${S} --log experiments.csv`);
  if (short) console.log('\nShorts: from 31 March 2025 YouTube counts a Shorts view when it starts to play; the old count is "engaged views". Compare like with like.');
  process.exit(0);
}

// ---- a retention line
if (o.retention) {
  const rows = csv(fs.readFileSync(fileOf('retention'), 'utf8'));
  const head = rows[0].map(h => h.toLowerCase());
  const ti = Math.max(0, head.findIndex(h => /position|time|second|%.*video|video.*%/.test(h)));
  const ri = head.findIndex((h, i) => i !== ti && /retention|audience|watching|remain|%/.test(h));
  const hasHead = isNaN(num(rows[0][ti]));
  let pts = rows.slice(hasHead ? 1 : 0).map(r => [num(r[ti]), num(r[ri < 0 ? 1 : ri])]).filter(p => !isNaN(p[0]) && !isNaN(p[1]));
  if (pts.length < 5) { console.error('Need at least 5 points: time (or percent of the video) and audience left.'); process.exit(1); }
  const asPct = hasHead && /position|%/.test(head[ti]) && !/second|time/.test(head[ti]) || pts[pts.length - 1][0] <= 1.0001 && !o.seconds;
  const L = +(o.seconds || (asPct ? NaN : pts[pts.length - 1][0]));
  if (pts[pts.length - 1][0] <= 1.0001) pts = pts.map(([t, r]) => [t * 100, r]);
  if (pts.every(p => p[1] <= 1.5)) pts = pts.map(([t, r]) => [t, r * 100]);
  const sec = t => asPct ? (isNaN(L) ? NaN : t / 100 * L) : t;
  const label = t => asPct ? `${Math.round(t)}%${isNaN(L) ? '' : ' (' + mmss(sec(t)) + ')'}` : mmss(t);
  // script lines with times
  const lines = [];
  if (o.script && fs.existsSync(o.script)) {
    let cur = null;
    for (const l of fs.readFileSync(o.script, 'utf8').split(/\r?\n/)) { const m = l.match(/^\s*\[(\d+):(\d\d)\]/); if (m) { cur = { t: +m[1] * 60 + +m[2], text: '' }; lines.push(cur); } const h = l.match(/(?:HEAR|VO|SAY):\s*(.*)/i); if (h && cur && !cur.text) cur.text = h[1]; }
  }
  const at = t => { const s = sec(t); if (isNaN(s) || !lines.length) return ''; const l = [...lines].reverse().find(x => x.t <= s + 0.5); return l && l.text ? `  "${l.text.slice(0, 70)}"` : ''; };
  const start = pts[0][1] > 100 ? 100 : pts[0][1];
  const total = pts[pts.length - 1][0] - pts[0][0];
  // opening: the first 10% of the video (or 30 s)
  const openT = asPct ? 10 : Math.min(30, total * 0.1 > 30 ? 30 : Math.max(3, total * 0.1));
  const openPt = pts.find(p => p[0] >= openT) || pts[pts.length - 1];
  const openDrop = start - openPt[1];
  // slope per step after the opening; dips = drops much steeper than the average slope
  const after = pts.filter(p => p[0] >= openT);
  const steps = []; for (let i = 1; i < after.length; i++) steps.push({ t: after[i - 1][0], t2: after[i][0], d: after[i - 1][1] - after[i][1], per: (after[i - 1][1] - after[i][1]) / Math.max(1e-6, after[i][0] - after[i - 1][0]) });
  const avg = median(steps.map(s => s.per).filter(x => x > 0));
  const endZone = pts[pts.length - 1][0] - total * 0.1;
  const dips = steps.filter(s => s.t < endZone && s.per > Math.max(avg * 2.5, 0) && s.d >= 3).sort((a, b) => b.d - a.d).slice(0, 4);
  const bumps = steps.filter(s => s.d <= -1).sort((a, b) => a.d - b.d).slice(0, 3);
  const end = pts[pts.length - 1][1], pre = (pts.find(p => p[0] >= endZone) || pts[0])[1];
  const avgKept = pts.reduce((a, p, i) => i ? a + (p[1] + pts[i - 1][1]) / 2 * (p[0] - pts[i - 1][0]) : a, 0) / Math.max(1e-6, total);
  console.log(`${pts.length} points. About ${Math.round(avgKept)}% of the video watched on average. ${Math.round(end)}% still there at the end.\n`);
  console.log(`Opening: ${Math.round(openDrop)} points lost by ${label(openPt[0])}.${at(0)}`);
  console.log(openDrop > 40 ? '  Big. The first seconds did not match the click or took too long to start: open on the promise (guides/script.md, triple hook).' : openDrop > 25 ? '  Normal to high. Cut the slowest line before the first turn.' : '  Good. The opening held.');
  if (dips.length) { console.log('\nDips (people left faster than usual here):'); for (const d of dips) console.log(`- ${label(d.t)} to ${label(d.t2)}: ${f1(d.d)} points${at(d.t)}`); console.log('  Look at each: a slow explanation, a repeat, a sponsor, a "wrap-up" signal, or a topic change. Cut, shorten or rehook there.'); }
  else console.log('\nNo sharp dips after the opening: the middle held at a steady rate.');
  if (bumps.length) { console.log('\nRewatched or skipped-to parts (the line goes up):'); for (const b of bumps) console.log(`- ${label(b.t)}: +${f1(-b.d)} points${at(b.t2)}`); console.log('  People went back for these. Make more moments like them, and use one as a cut-down.'); }
  if (pre - end > 8) console.log(`\nThe end: ${Math.round(pre - end)} points left in the last part. People felt it was over; end faster or tease the next video before the ending.`);
  process.exit(0);
}

// ---- the experiment log
if (o.log) {
  if (o.log === 'new') { console.log('date,video,change,metric,before,after,note\n2027-01-15,molasses flood,face in thumbnail,ctr,4.1,5.6,first test\n'); process.exit(0); }
  const rows = csv(fs.readFileSync(fileOf('log'), 'utf8'));
  const head = rows[0].map(h => h.trim().toLowerCase()), ix = k => head.indexOf(k);
  if (['change', 'metric', 'before', 'after'].some(k => ix(k) < 0)) { console.error('Columns needed: date,video,change,metric,before,after,note'); process.exit(1); }
  const tests = rows.slice(1).map(r => ({ change: (r[ix('change')] || '').trim(), metric: (r[ix('metric')] || '').trim().toLowerCase(), before: num(r[ix('before')]), after: num(r[ix('after')]), video: ix('video') < 0 ? '' : r[ix('video')] })).filter(t => t.change && !isNaN(t.before) && !isNaN(t.after) && t.before);
  const groups = {}; for (const t of tests) { const k = t.change.toLowerCase() + ' | ' + t.metric; (groups[k] ||= []).push(t); }
  console.log(`${tests.length} tests, ${Object.keys(groups).length} kinds of change.\n`);
  for (const [k, g] of Object.entries(groups)) {
    const lifts = g.map(t => t.after / t.before - 1), m = median(lifts), same = lifts.filter(l => Math.sign(l) === Math.sign(m)).length;
    const verdict = g.length < 3 ? (Math.abs(m) < 0.1 ? 'inside the noise; test it again' : 'a hint; repeat it on 2 more videos before you trust it') : same === g.length && Math.abs(m) >= 0.1 ? (m > 0 ? 'works for you: make it a rule' : 'hurts: stop doing it') : 'mixed: it depends on the video';
    console.log(`- ${g[0].change} (${g[0].metric}): ${g.length} test${g.length > 1 ? 's' : ''}, median ${pct(m)}. ${verdict[0].toUpperCase() + verdict.slice(1)}.`);
  }
  console.log('\nOne change per video, the same number each time, and at least three tries before a rule. Differences under about 10% are usually noise.');
  process.exit(0);
}

// ---- a project's logged results
if (o.project) {
  const d = o.project === true ? pos[0] : o.project, f = d && path.join(d, 'project.json');
  if (!f || !fs.existsSync(f)) { console.error('No project.json in ' + d); process.exit(1); }
  const p = JSON.parse(fs.readFileSync(f, 'utf8')), R = p.results || [];
  if (!R.length) { console.log(`No results yet. After posting: node scripts/project.mjs log ${d} --views <n> --ctr <percent> --retention <percent> --note "..."`); process.exit(0); }
  const long = p.for === 'youtube';
  const G = long ? { ctr: [4, 'click-through, about 2 to 10% is normal'], retention: [40, 'percent viewed, over 40% of a long video is good'] } : { retention: [70, 'percent viewed, over 70% is strong for a short'], stayed: [60, 'stayed to watch, 60% or more is good'] };
  console.log(`${p.title} (${p.for}), ${R.length} result${R.length > 1 ? 's' : ''}:\n`);
  for (const r of R) console.log(`${r.date}  ${Object.entries(r).filter(([k]) => k !== 'date').map(([k, v]) => k + ' ' + v).join(', ')}`);
  const last = R[R.length - 1];
  console.log('');
  for (const [k, [goal, what]] of Object.entries(G)) if (last[k] != null) console.log(`${+last[k] >= goal ? 'ok ' : 'low'}  ${k} ${last[k]}: ${what}`);
  if (R.length > 1 && R[0].views) console.log(`\nViews went from ${R[0].views} to ${last.views} (${pct(last.views / R[0].views - 1)}).`);
  console.log('\nThe ranges are rough; your own usual matters more. Compare with your last five videos: --read your export.');
  process.exit(0);
}

console.log(`Usage:
  ${S} --read table.csv [--min-days 7]
  ${S} --retention curve.csv [--seconds 600] [--script script.txt]
  ${S} --log new > experiments.csv     then  ${S} --log experiments.csv
  ${S} --project folder`);
