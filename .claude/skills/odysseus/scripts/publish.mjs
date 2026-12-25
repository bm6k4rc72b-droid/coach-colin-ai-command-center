#!/usr/bin/env node
// Publishing checklists and a package check. See guides/publishing.md.
//   node scripts/publish.mjs --plan [--for youtube,shorts,reels,tiktok,facebook]   also douyin, xiaohongshu, bilibili, kuaishou, channels (WeChat)
//   node scripts/publish.mjs --check package.txt [--for youtube]
//   node scripts/publish.mjs --links https://their-site.com/page --name "molasses flood" [--for youtube,shorts,tiktok]
//        one link per platform and place, tagged so the maker's own site statistics (stats.mjs ga4) say which post sent the visitor.
//        No short-link service and no account: the tags are plain text in the link. For a short address, github.com/oddbit/shrtnr (Apache-2.0)
//        runs on the maker's own free Cloudflare account and counts clicks. Only what the maker's site already collects is used.
// package.txt holds TITLE:, DESCRIPTION:, CAPTION:, TAGS: and HASHTAGS: blocks; each runs until the next one.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2), opt = k => { const i = argv.indexOf('--' + k); return i < 0 ? undefined : argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : true; };
const P = {
  youtube: { name: 'YouTube long', shape: '16:9', title: 100, seen: 65, desc: 5000, descSeen: 150, tags: 500, hash: [3, 5], hashMax: 15,
    steps: ['Final file 16:9, chapters planned', 'Thumbnail 1280x720 or larger from thumb.mjs, checked on check.jpg at sidebar size and in grey', 'Title under about 65 characters, the strongest word first', 'Description: two first lines that sell it, chapters, sources, links, 3 to 5 hashtags', 'Tags: the exact topic and its spellings', 'Subtitles file (SRT) uploaded and names checked', 'End screen and one card to the next video', 'Test and compare: up to 3 thumbnails or titles', 'Pinned comment with a question or part 2', 'Post when your viewers are online; answer comments in the first hour'] },
  shorts: { name: 'YouTube Shorts', shape: '9:16', title: 100, seen: 40, hash: [2, 3], hashMax: 15,
    steps: ['Final file 9:16, under 3 minutes, topic in the first second', 'First frame is the clearest picture of the topic (the feed shows the video, not the cover)', 'Cover from thumb.mjs (vertical.jpg) set in Studio on a computer, for search and the channel page', 'Title with the topic and the gap', '2 or 3 hashtags in the title or description', 'Related video link to the long version', 'Pinned comment'] },
  reels: { name: 'Instagram Reels', shape: '9:16', caption: 2200, seen: 125, hash: [3, 5], hashMax: 5,
    steps: ['Final file 9:16, words inside the safe area (not the top 15%, bottom 35% or right edge)', 'Cover from thumb.mjs (vertical.jpg), checked in the 3:4 grid crop on check.jpg', 'Caption: a second hook in the first line, value, one ask', '5 hashtags at most, exact ones, one series tag', 'Burned-in captions checked for spelling', 'Original audio named, or a licensed track', 'Share to Stories with a sticker; answer comments in the first hour'] },
  tiktok: { name: 'TikTok', shape: '9:16', caption: 4000, seen: 100, hash: [3, 5], hashMax: 8,
    steps: ['Final file 9:16, motion or a face in the first frame', 'Cover: a frame with text, or vertical.jpg from thumb.mjs, readable in the profile grid', 'Caption: a second hook first, then 3 to 5 exact hashtags', 'Search words said in the video and written in the caption', 'Burned-in captions inside the safe area', 'A sound: your own or a licensed one', 'Reply to comments with video replies'] },
  facebook: { name: 'Facebook Reels', shape: '9:16', caption: 2200, seen: 125, hash: [1, 3], hashMax: 5,
    steps: ['Final file 9:16, works with the sound off', 'Big captions burned in', 'Cover from thumb.mjs', 'Caption: plain first line saying what it is and why to watch', '1 to 3 hashtags', 'Post natively (no other platform watermark)', 'Answer comments; share to a group where it really helps'] },
  // China (limits change often: scripts/fresh.json says when they were checked). China's rules for labelling AI content (from 1 September 2025)
  // need a visible AI label on AI-made pictures, voices and video, and each platform has a declaration to tick when posting.
  douyin: { name: 'Douyin', shape: '9:16', title: 30, seen: 30, caption: 1000, hash: [3, 5], hashMax: 10,
    steps: ['Final file 9:16, no watermark from another platform', 'Tick the "AI-generated" declaration; a visible AI label on the video when AI made it', 'Title (30 characters) with the topic first; cover chosen in the app', 'Description: a second hook, then 3 to 5 exact topic tags (#话题)', 'Location and music: your own sound or one from the Douyin library', 'Answer comments in the first hour'] },
  xiaohongshu: { name: 'Xiaohongshu (RedNote)', shape: '3:4', title: 20, seen: 20, caption: 1000, hash: [3, 6], hashMax: 10,
    steps: ['Video 3:4 or 9:16, or an image post (carousel.mjs --for xiaohongshu)', 'Tick the AI content declaration; label AI-made pictures and video', 'Title 20 characters at most: the search words first', 'Body: useful steps or facts first, then 3 to 6 exact tags', 'Cover: a clear picture with large title text', 'Answer comments and questions; save-worthy notes travel'] },
  bilibili: { name: 'Bilibili', shape: '16:9', title: 80, seen: 40, desc: 2000, descSeen: 80, hash: [3, 10], hashMax: 10,
    steps: ['Final file 16:9 (or vertical for its short feed), chapters planned', 'Declare AI-generated content in the upload form; a visible AI label where AI made it', 'Title 80 characters at most, the topic and the hook', 'Partition (分区) chosen to match the topic; up to 10 tags', 'Description with sources and chapters', 'Cover 16:9 checked small; pinned comment; answer danmaku questions'] },
  kuaishou: { name: 'Kuaishou', shape: '9:16', caption: 500, seen: 50, hash: [2, 5], hashMax: 8,
    steps: ['Final file 9:16, the topic in the first second', 'Tick the AI content declaration; a visible AI label when AI made it', 'Caption: a plain first line, then 2 to 5 topic tags', 'Cover chosen in the app', 'Answer comments in the first hour'] },
  channels: { name: 'WeChat Channels', shape: '9:16', title: 16, seen: 16, caption: 1000, hash: [1, 3], hashMax: 5,
    steps: ['Final file 9:16 or 16:9', 'Declare AI-generated content; a visible AI label when AI made it', 'Short title 6 to 16 characters', 'Description: what it is and why to watch, 1 to 3 topic tags', 'Share to your WeChat Moments and groups only where it helps'] }
};
const forList = (opt('for') && opt('for') !== true ? opt('for') : 'youtube,shorts,reels,tiktok,facebook').split(',').map(s => s.trim()).filter(Boolean);
for (const k of forList) if (!P[k]) { console.error(`No platform "${k}". Use: ${Object.keys(P).join(', ')}`); process.exit(1); }

if (opt('links')) {
  let u; try { u = new URL(String(opt('links'))); if (!/^https?:$/.test(u.protocol)) throw 0 } catch { console.error('Use: publish.mjs --links https://their-site.com/page --name "the video"'); process.exit(1); }
  const slug = String(opt('name') && opt('name') !== true ? opt('name') : '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40); if (!slug) { console.error('Name the video: --name "molasses flood". It is what the statistics will show.'); process.exit(1); }
  if ([...u.searchParams.keys()].some(k => /^utm_/.test(k))) { console.error('That link is tagged already; give the plain one, or two posts are counted as one.'); process.exit(1); }
  const PLACE = { youtube: ['description', 'pinned-comment', 'community'], shorts: [], reels: ['bio', 'story'], tiktok: ['bio'], facebook: ['post'] }; console.log('One link per place; paste each only there:\n');
  for (const k of forList) for (const w of PLACE[k] || ['post']) { const x = new URL(u); x.searchParams.set('utm_source', { reels: 'instagram' }[k] || k); x.searchParams.set('utm_medium', w); x.searchParams.set('utm_campaign', slug); if (k === 'reels') x.searchParams.set('utm_content', k); console.log(`${(P[k].name + ', ' + w).padEnd(34)} ${x.href}`); }
  console.log('\nWhat came of them: node scripts/stats.mjs ga4 (guides/stats.md). No link in a Short (description or comments) or a TikTok caption can be clicked, so none is made: use the related video, and the bio.'); process.exit(0);
}
if (opt('plan') || !opt('check')) {
  for (const k of forList) {
    const p = P[k];
    console.log(`\n${p.name} (${p.shape})`);
    p.steps.forEach((s, i) => console.log(`  [ ] ${i + 1}. ${s}`));
  }
  console.log('\nThen: log what you posted, and after 48 hours the click-through rate, retention and shares. Change one thing next time.');
  process.exit(0);
}

const file = opt('check');
if (!fs.existsSync(file)) { console.error('No file ' + file); process.exit(1); }
const F = {}; let key = null;
for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*(TITLE|DESCRIPTION|CAPTION|TAGS|HASHTAGS|FOR):\s?(.*)$/i);
  if (m) { key = m[1].toLowerCase(); F[key] = m[2]; } else if (key) F[key] += '\n' + line;
}
for (const k in F) F[k] = F[k].trim();
const plats = F.for ? F.for.split(',').map(s => s.trim()) : forList;
const slop = JSON.parse(fs.readFileSync(path.join(here, 'methods.json'), 'utf8')).slop;
const bait = ['you won\'t believe', 'unlock the secrets', 'the ultimate guide', 'everything you need to know', 'game-changer', 'game changer', 'mind-blowing', 'shocking', 'insane', 'gone wrong', 'must watch', 'number 7 will'];
const warn = [], ok = [];
const tagsIn = s => (s || '').match(/#[\p{L}\p{N}_]+/gu) || [];
const allHash = [...new Set([...tagsIn(F.hashtags), ...tagsIn(F.description), ...tagsIn(F.caption), ...tagsIn(F.title)].map(h => h.toLowerCase()))];
const text = [F.title, F.description, F.caption].filter(Boolean).join(' ').toLowerCase();
const badWords = [...new Set([...slop, ...bait].filter(p => text.includes(p)))];
if (badWords.length) warn.push(`Slop or bait words: ${badWords.join('; ')}.`);
if (F.title) {
  const t = F.title, caps = (t.match(/\b[A-Z]{3,}\b/g) || []).length, emo = (t.match(/\p{Extended_Pictographic}/gu) || []).length;
  if (caps > 1) warn.push(`Title has ${caps} words in capitals. One at most.`);
  if (emo > 1) warn.push(`Title has ${emo} emoji. One at most.`);
  if (/^(how i|my |the |a |an |this |in this)/i.test(t) && t.split(/\s+/).length > 9) warn.push('Title starts slowly and runs long. Put the strongest word first.');
}
for (const k of plats) {
  const p = P[k]; if (!p) { warn.push(`Unknown platform ${k}.`); continue; }
  const n = p.name;
  if (p.title) {
    if (!F.title) warn.push(`${n}: no TITLE.`);
    else if (F.title.length > p.title) warn.push(`${n}: title is ${F.title.length} characters; the limit is ${p.title}.`);
    else if (F.title.length > p.seen) warn.push(`${n}: title is ${F.title.length} characters; about ${p.seen} show before it is cut.`);
    else ok.push(`${n}: title ${F.title.length} characters, all visible.`);
  }
  if (p.desc && F.description) {
    if (F.description.length > p.desc) warn.push(`${n}: description is ${F.description.length} characters; the limit is ${p.desc}.`);
    const first = F.description.split('\n')[0];
    if (first.length < 40) warn.push(`${n}: the first line of the description is short. It shows in search: say what the video is and why to watch.`);
    if (/^(hi|hey|hello|welcome|in this video|today)/i.test(first)) warn.push(`${n}: the description opens with a greeting. Open with what the video is.`);
    if (/\n0?0:00\b/.test('\n' + F.description)) ok.push(`${n}: chapters found.`); else if (k === 'youtube') warn.push(`${n}: no chapters (a line starting 0:00).`);
  } else if (p.desc) warn.push(`${n}: no DESCRIPTION.`);
  if (p.caption) {
    const c = F.caption || F.description;
    if (!c) warn.push(`${n}: no CAPTION.`);
    else {
      if (c.length > p.caption) warn.push(`${n}: caption is ${c.length} characters; the limit is ${p.caption}.`);
      const first = c.split('\n')[0];
      if (!(p.title && p.caption) && first.length > p.seen) warn.push(`${n}: the first line is ${first.length} characters; about ${p.seen} show before "more". Put the hook in them.`);
      if (/^#/.test(first)) warn.push(`${n}: the caption opens with hashtags. Open with a hook.`);
    }
  }
  if (allHash.length > p.hashMax) warn.push(`${n}: ${allHash.length} hashtags; use ${p.hash[0]} to ${p.hash[1]}${k === 'reels' ? ' (Instagram allows 5)' : ''}.`);
  else if (allHash.length < p.hash[0]) warn.push(`${n}: ${allHash.length} hashtags; ${p.hash[0]} to ${p.hash[1]} exact ones help people find it.`);
  else ok.push(`${n}: ${allHash.length} hashtags.`);
  if (k === 'youtube' && F.tags && F.tags.length > p.tags) warn.push(`${n}: tags are ${F.tags.length} characters; the limit is ${p.tags}.`);
}
const broad = allHash.filter(h => ['#fyp', '#foryou', '#foryoupage', '#viral', '#explore', '#trending', '#reels', '#shorts', '#follow', '#like'].includes(h));
if (broad.length) warn.push(`Broad tags that say nothing about the topic: ${broad.join(' ')}. Use exact ones.`);
console.log(ok.map(s => '  ' + s).join('\n'));
console.log(warn.map(s => '! ' + s).join('\n'));
console.log(`\n${warn.length} things to fix.`);
