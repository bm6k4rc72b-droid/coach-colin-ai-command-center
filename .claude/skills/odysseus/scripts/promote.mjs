#!/usr/bin/env node
// Helping the right people find a video after it is posted. See guides/promote.md.
//   node scripts/promote.mjs --plan [folder] [--for youtube|shorts|reels|tiktok|facebook] [--post 2027-01-15] [--also shorts,reels,tiktok]
//       a dated promotion calendar: the first hour, cut-downs, native posts on other platforms, community, a refresh
//   node scripts/promote.mjs --cuts script.txt [--n 3] [--seconds 30]
//       the moments of a long script most likely to work as stand-alone short clips, with times and a hook for each
//   node scripts/promote.mjs --check post.txt
//       checks a share post, caption or pinned comment for spam and slop
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';
import { tells as humanTells, verdict as humanVerdict } from './humanize.mjs';

const argv = process.argv.slice(2), o = {}, pos = [];
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[++i]; else pos.push(argv[i]);
const S = 'node ' + path.join('scripts', 'promote.mjs');
const day = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const wk = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' });

// ---- the calendar
if (o.plan) {
  const folder = o.plan !== true ? o.plan : pos[0];
  let p = {};
  if (folder && fs.existsSync(path.join(folder, 'project.json'))) p = JSON.parse(fs.readFileSync(path.join(folder, 'project.json'), 'utf8'));
  const main = String(o.for && o.for !== true ? o.for : p.for || 'youtube');
  const post = String(o.post && o.post !== true ? o.post : (p.post && typeof p.post === 'object' ? p.post.date : p.post) || '');
  if (!post) { console.error('No post date from the maker yet (never one we pick). When they say the day, give it: --post YYYY-MM-DD, or record it with project.mjs date <folder> --post <date> --said "<their words>"'); process.exit(1); }
  if (!/^\d{4}-\d\d-\d\d$/.test(post)) { console.error('Give --post as YYYY-MM-DD'); process.exit(1); }
  const long = main === 'youtube';
  const also = String(o.also && o.also !== true ? o.also : long ? 'shorts,reels,tiktok' : ['shorts', 'reels', 'tiktok'].filter(x => x !== main).join(',')).split(',').map(s => s.trim()).filter(Boolean).filter(a => a !== main); // the main platform is never a second post
  const N = { youtube: 'YouTube', shorts: 'YouTube Shorts', reels: 'Instagram Reels', tiktok: 'TikTok', facebook: 'Facebook Reels' };
  const rows = [];
  const add = (n, what) => rows.push([n, what]);
  add(-7, 'Distribution plan: one line per version (where, owned, rented or borrowed, when, what it points to); guides/promote.md. Every version points to one owned channel (a newsletter, a site, a community).');
  add(-2, `Write the pinned comment (a question, a correction or part 2) and the share posts (${S} --check post.txt).`);
  if (long) add(-1, `Pick the cut-downs: ${S} --cuts script.txt --n 3. Make each one stand alone: its own first second, its own ending.`);
  add(0, `Post on ${N[main] || main} when your viewers are online. Pin the comment. Stay for the first hour and answer every real comment.`);
  if (long) add(0, 'YouTube: set the end screen and one card to the next video; start Test & Compare with up to 3 titles or thumbnails (one change at a time).');
  add(0, 'Owned: send it to your own list or community the same day (a still, three lines, the link).');
  add(0, 'Share once where your viewer already talks (a forum, a group, a newsletter), with something useful in the post itself, not just the link.');
  also.forEach((a, i) => {
    const n = long ? 1 + i * 2 : 1 + i;
    if (a === 'shorts' && long) add(n, `YouTube Shorts: post cut-down 1 natively, with the related video link set to the long video (Studio on a computer).`);
    else add(n, `${N[a] || a}: post ${long ? 'cut-down ' + (i + 1) : 'the video'} natively (its own cover, caption, hashtags, no other app's watermark).${a === 'reels' ? ' Try it as a trial reel first if you want to test it on non-followers.' : ''}${a === 'tiktok' ? ' Say and write the search words.' : ''}`);
  });
  add(2, 'Read the first numbers (views, click-through or stayed-to-watch, the retention line). Change nothing yet unless something is broken (a typo, a wrong fact).');
  add(3, 'Reply to the best comment with a video reply or a pinned answer; heart good comments; fix anything people corrected.');
  if (long) add(5, 'YouTube: a community post (a poll or a picture from the making) that points back to the video.');
  add(7, `Week check: ${'node scripts/measure.mjs'} --read your export, or project.mjs log with the 7-day numbers.${long ? ' If Test & Compare finished, keep the winner.' : ''}`);
  if (long) add(10, 'Post cut-down ' + Math.min(also.length + 1, 4) + ' (the best remaining moment) on the platform where cut-down 1 did best.');
  add(14, 'Offer a collaboration to one creator your viewer also watches: a guest part, a reply video or a shared post (Instagram collab posts show on both profiles).');
  add(28, long ? 'Month check: log the 28-day numbers. If the click-through rate is weak but people who click stay, change the thumbnail or title once.' : 'Month check: log the 28-day numbers. If many swiped away, the next video needs a new first second; the posted one stays as it is.');
  add(60, 'Refresh: link it from your newest related video and add it to a playlist or a series page. Evergreen videos keep finding viewers through search.');
  rows.sort((a, b) => a[0] - b[0]);
  console.log(`# Promotion plan${p.title ? ': ' + p.title : ''}\n\n${N[main] || main}, posting ${post}. Also on: ${also.map(a => N[a] || a).join(', ') || 'nothing else'}.\n`);
  console.log('| Day | Date | Do |\n|---|---|---|');
  for (const [n, w] of rows) console.log(`| ${n < 0 ? n : n === 0 ? 'post' : '+' + n} | ${wk(day(post, n))} ${day(post, n)} | ${w} |`);
  console.log('\nNever: bought views, likes or followers; follow-for-follow; the same link pasted into many groups; comments on other channels that only advertise yours.');
  process.exit(0);
}

// ---- moments for cut-downs
if (o.cuts) {
  const f = o.cuts === true ? pos[0] : o.cuts;
  if (!f || !fs.existsSync(f)) { console.error('No file ' + f); process.exit(1); }
  const want = +(o.seconds || 30), n = +(o.n || 3);
  const toS = t => { const p = t.split(':').map(Number); return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 60 + (p[1] || 0); };
  const fmt = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
  // blocks: a [m:ss] line starts a block; HEAR/VO lines (or plain lines) are what is said
  const blocks = []; let cur = null, t = 0;
  for (const raw of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
    const l = raw.trim(); if (!l || l.startsWith('#')) continue;
    const m = l.match(/^\[(\d+:\d\d(?::\d\d)?)\]/);
    if (m) { cur = { t: toS(m[1]), say: [] }; blocks.push(cur); }
    if (!cur) { cur = { t: 0, say: [] }; blocks.push(cur); }
    const said = l.replace(/^\[[^\]]*\]\s*/, '').match(/^(?:HEAR|VO|SAY|V\.O\.):\s*(.*)/i);
    if (said) cur.say.push(said[1]);
    else if (!m && !/^[A-Z]+:/.test(l)) cur.say.push(l);
  }
  if (blocks.every(b => b.t === 0)) { // no times: estimate at 2.6 words a second
    let s = 0; for (const b of blocks) { b.t = s; s += b.say.join(' ').split(/\s+/).length / 2.6; }
  }
  const last = blocks.length ? blocks[blocks.length - 1] : null;
  const end = last ? last.t + Math.max(3, last.say.join(' ').split(/\s+/).length / 2.6) : 0;
  blocks.forEach((b, i) => { b.end = i + 1 < blocks.length ? blocks[i + 1].t : end; b.text = b.say.join(' '); });
  const score = s => {
    const why = []; let v = 0;
    if (/\d/.test(s)) { v += 2; why.push('a number'); }
    if (/\?/.test(s)) { v += 2; why.push('a question'); }
    if (/\b(but|actually|turns out|instead|until|except|nobody|no one|never|only|first|wrong|mistake|secret|real reason|why)\b/i.test(s)) { v += 2; why.push('a turn or a gap'); }
    if (/\b(died|dead|killed|lost|saved|million|billion|disaster|banned|illegal|stole|escaped|crashed|burst|exploded|sank|fired)\b/i.test(s)) { v += 2; why.push('stakes'); }
    if (/\b(you|your)\b/i.test(s)) { v += 1; why.push('talks to the viewer'); }
    const w = s.split(/\s+/).filter(Boolean).length; if (w && w <= 14) { v += 1; why.push('short and sayable'); }
    if (/^(and|so|this|that|it|they|he|she|then|which)\b/i.test(s.trim())) { v -= 2; why.push('starts mid-thought (needs the line before)'); }
    return [v, why];
  };
  const wins = [];
  for (let i = 0; i < blocks.length; i++) {
    if (!blocks[i].text) continue;
    let j = i; while (j + 1 < blocks.length && blocks[j + 1].end - blocks[i].t <= want * 1.25) j++;
    const seg = blocks.slice(i, j + 1), len = seg[seg.length - 1].end - seg[0].t;
    const [hv, hwhy] = score(seg[0].text);
    const body = seg.slice(1).reduce((a, b) => a + Math.max(0, score(b.text)[0]), 0);
    const endTurn = seg.length > 1 && score(seg[seg.length - 1].text)[1].some(w => /number|turn|stakes/.test(w));
    const fit = len < want * 0.5 ? -2 : 0;
    wins.push({ i, j, start: seg[0].t, end: seg[seg.length - 1].end, len, v: hv * 2 + body + (endTurn ? 2 : 0) + fit, hook: seg[0].text, why: hwhy, endTurn, lastLine: seg[seg.length - 1].text });
  }
  wins.sort((a, b) => b.v - a.v);
  const pick = [];
  for (const w of wins) { if (pick.length >= n) break; if (pick.some(p => !(w.j < p.i || w.i > p.j))) continue; pick.push(w); }
  if (!pick.length) { console.log('No spoken lines found. Use HEAR: or VO: lines, or plain lines, with [m:ss] times.'); process.exit(1); }
  console.log(`${pick.length} moments for ${want}-second cut-downs from ${path.basename(f)} (${blocks.length} blocks, about ${fmt(end)} long):\n`);
  pick.forEach((w, k) => {
    console.log(`${k + 1}. ${fmt(w.start)} to ${fmt(w.end)} (${Math.round(w.len)} s)`);
    console.log(`   Opens on: "${w.hook.slice(0, 110)}"`);
    console.log(`   Why: ${w.why.join(', ') || 'steady content'}${w.endTurn ? '; ends on a strong line' : ''}`);
    if (w.why.some(x => /mid-thought/.test(x))) console.log('   Fix: rewrite the first line so it makes sense with nothing before it.');
    if (w.len < want * 0.6) console.log(`   Short: add the next moment or a new last line to reach about ${want} s.`);
    console.log(`   Hook for the cut: put the most surprising part of these lines first; cut before the answer of the long video, then link it.`);
  });
  console.log('\nEach cut-down must stand alone: its own first second, captions, a real ending. Link the long video (on YouTube, with the related video link).');
  process.exit(0);
}

// ---- check a post
if (o.check) {
  const f = o.check === true ? pos[0] : o.check;
  if (!f || !fs.existsSync(f)) { console.error('No file ' + f); process.exit(1); }
  const s = fs.readFileSync(f, 'utf8'), low = s.toLowerCase(), warn = [];
  const RULES = [
    [/\b(sub4sub|follow for follow|f4f|l4l|like for like|follow back)\b/, 'follow-for-follow or like-for-like: platforms treat it as fake engagement'],
    [/\b(buy|bought|cheap)\s+(views|likes|followers|subscribers)\b/, 'bought engagement: it breaks platform rules and teaches the system the wrong viewers'],
    [/\b(comment|type)\s+["“']?\w+["”']?\s+(below|if|to)\b/, 'engagement bait ("comment YES if..."): Meta and others push it down; ask a real question instead'],
    [/\b(tag (a|3|three|your) friends?|share (this|if)|like if)\b/, 'engagement bait: ask for nothing, or ask a real question'],
    [/\bcheck out my (new )?(video|channel)\b/, '"check out my video" gives nobody a reason; say what they will learn or feel'],
    [/\b(please )?(like,? (and |& )?subscribe|smash (that|the) like|hit the bell)\b/, 'a generic like-and-subscribe ask; one specific reason to follow works better'],
    [/\b(you won'?t believe|mind[- ]?blowing|insane|shocking|must watch|game[- ]changer|delve|unlock|journey|tapestry)\b/, 'slop or hype words'],
    [/\b(link in bio)\b.*\b(link in bio)\b/s, '"link in bio" twice'],
    // AI tells, after the copywriting and social skills of Corey Haines' marketingskills (MIT)
    [/\b(it'?s|this is|that'?s) not (just )?[^.!?\n,]{1,40}[,.;] (it'?s|this is|but)\b|\bnot just\b[^.!?\n]{1,40}\bbut\b/, 'an AI tell ("it\'s not X, it\'s Y"): say Y directly, with the reason'],
    [/\bthe (result|best part|catch|secret|kicker|twist|answer)(\?|:)/, 'an AI tell (a self-answered question or colon reveal): just say it'],
    [/\b(say goodbye to|unlock the power|take (it|your \w+) to the next level|here'?s the thing|reimagined|in today'?s fast[- ]paced|whether you'?re)\b/, 'an AI stock phrase: replace it with the fact it stands for'],
    [/(^|\n)\s*(agree|thoughts)\?\s*($|\n)|\b(let that sink in|read that again)\b/, 'engagement bait ("Agree?", "Let that sink in"): end on the point or a real question'],
  ];
  for (const [re, why] of RULES) { const m = low.match(re); if (m) warn.push(`"${m[0].trim()}": ${why}.`); }
  { const H = humanTells(s, { kind: 'post' }), V = humanVerdict(H, 'post'); for (const t of V.act) if (!warn.some(w => w.toLowerCase().includes(t.quote.toLowerCase()))) warn.push(`"${t.quote}": ${t.name.toLowerCase()} (humanize.mjs, pattern ${t.n}). ${t.fix}`); }
  if (/\u2014/.test(s)) warn.push('An em dash: AI-written posts are full of them. Use a full stop or a comma.');
  const lines = s.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (lines.length >= 6 && lines.every(l => l.split(/\s+/).length <= 10 && !/[.!?].+[.!?]/.test(l))) warn.push('One short sentence per line for the whole post reads as a bot. Write paragraphs and break lines where a person would pause.');
  if (lines.filter(l => /^\p{Extended_Pictographic}/u.test(l)).length >= 3) warn.push('Emoji as bullets: an AI tell. Use plain lines or a real list.');
  const tags = s.match(/#[\p{L}\p{N}_]+/gu) || [];
  if (tags.length > 5) warn.push(`${tags.length} hashtags. Three to five exact ones do better; Instagram allows five.`);
  const links = s.match(/https?:\/\/\S+/g) || [];
  if (links.length > 2) warn.push(`${links.length} links. One link, clearly said, is followed more.`);
  if (links.length && s.replace(/https?:\/\/\S+/g, '').trim().split(/\s+/).length < 12) warn.push('Mostly a link. Put something useful in the post itself: the surprising fact, the answer, a picture.');
  const first = s.trim().split(/\r?\n/)[0] || '';
  if (/^(hey|hi|hello)\b|^(new video|i made|i just (posted|uploaded))/i.test(first)) warn.push(`The first line ("${first.slice(0, 40)}") is about you. Lead with what the reader gets.`);
  if ((s.match(/[!]/g) || []).length > 3) warn.push('Many exclamation marks read as an advert.');
  if ((s.match(/\p{Extended_Pictographic}/gu) || []).length > 4) warn.push('Many emoji read as an advert.');
  if (s.replace(/[^A-Z]/g, '').length > 20 && s.replace(/[^A-Z]/g, '').length / Math.max(1, s.replace(/[^A-Za-z]/g, '').length) > 0.4) warn.push('Lots of capitals reads as shouting.');
  const words = s.split(/\s+/).filter(Boolean).length;
  console.log(`${words} words, ${tags.length} hashtags, ${links.length} links.`);
  if (!warn.length) { console.log('No spam or slop found. Read it aloud once: would you send it to a friend who likes this topic?'); process.exit(0); }
  console.log('\nTo fix:\n- ' + warn.join('\n- ')); process.exit(2);
}

console.log(`Usage:
  ${S} --plan [folder] [--for youtube] [--post 2027-01-15] [--also shorts,reels,tiktok]
  ${S} --cuts script.txt [--n 3] [--seconds 30]
  ${S} --check post.txt`);
