#!/usr/bin/env node
// Text drafts from a finished video's script or transcript. It writes files and never posts. See guides/repurpose.md.
//   node scripts/repurpose.mjs blog script.txt [--facts facts.md] [--video URL] [--keyword "main words"] [--date 2026-12-15] [--out post.md] [--force]
//        a search article: title with the main keyword, an intro that answers first, H2s from the beats, the video, a FAQ, sources, JSON-LD
//   node scripts/repurpose.mjs newsletter script.txt [--facts facts.md] [--video URL] [--out issue.md]   subject lines, three paragraphs, the link
//   node scripts/repurpose.mjs telegram script.txt [--video URL] [--out post.md]   a channel post under 4096 characters, plus a short teaser
//   node scripts/repurpose.mjs keywords "topic" [--lang en] [--json]   what people type into web search, with how/why/what/can questions
// The script can be plain text, a beat-labelled script ("HOOK: ..." or "[Stakes] ..."), or an .srt/.vtt transcript.
// Facts file: one claim per line; a claim with a link is sourced, a claim without one is flagged. Only the topic words are sent (keywords).
//   node scripts/repurpose.mjs test
import './oops.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const UA = { 'user-agent': 'odysseus-repurpose/1.0 (keyword research)' };
let FIX = process.env.ODYSSEUS_REPURPOSE_FIXTURE ? JSON.parse(fs.readFileSync(process.env.ODYSSEUS_REPURPOSE_FIXTURE, 'utf8')) : null;
const STOP = new Set('the a an and or but of to in on at for with from by is are was were be been it its this that these those as into than then so not no you your we our they their he she his her i me my what why how who when where which can does do did just about over there here more most very really'.split(' '));
const URL_RE = /https?:\/\/[^\s)<>\]"']+/g;
export const TG_LIMIT = 4096, TG_CAPTION = 1024;

const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const sentences = t => (String(t).replace(/\s+/g, ' ').match(/[^.!?]+[.!?]+["')\]]*|[^.!?]+$/g) || []).map(s => s.trim()).filter(Boolean);
const toks = s => String(s).toLowerCase().replace(/[^\p{L}\p{N} ]/gu, ' ').split(/\s+/).filter(w => w.length > 2 && !STOP.has(w));

// script or transcript -> { title, beats: [{ label, text }] }
export function parseScript(raw) {
  let lines = String(raw).replace(/^﻿/, '').split(/\r?\n/);
  const transcript = lines.some(l => /-->/.test(l));
  if (transcript) lines = lines.filter(l => !/^\s*(WEBVTT|\d+\s*$|[\d:.,]+\s*-->)/.test(l)).map(l => l.replace(/<[^>]+>/g, ''));
  let title = '';
  const first = lines.findIndex(l => l.trim());
  if (first >= 0 && /^\s*(#\s+|title:\s*)/i.test(lines[first])) { title = lines[first].replace(/^\s*(#\s+|title:\s*)/i, '').trim(); lines.splice(first, 1); }
  const blocks = []; let cur = [];
  for (const l of lines) { if (!l.trim()) { if (cur.length) blocks.push(cur), cur = []; } else cur.push(l.trim()); }
  if (cur.length) blocks.push(cur);
  let beats = [];
  for (const b of blocks) {
    let text = b.join(' '), label = '';
    const m = text.match(/^(?:#{2,6}\s*(.+?)$|\[([^\]]{1,40})\]\s*|([A-Z][A-Za-z /&-]{1,30}):\s+)/);
    if (m) { label = (m[1] || m[2] || m[3]).trim(); text = text.slice(m[0].length).trim(); }
    text = text.replace(/^\(?\d{1,2}:\d{2}(?::\d{2})?\)?\s*/, '');
    if (!text && label && beats.length === 0) continue;
    beats.push({ label, text });
  }
  beats = beats.filter(b => b.text);
  if (beats.length === 1) { const s = sentences(beats[0].text); if (s.length > 6) beats = Array.from({ length: Math.ceil(s.length / 4) }, (_, i) => ({ label: '', text: s.slice(i * 4, i * 4 + 4).join(' ') })); }
  return { title, beats };
}

// questions the script answers: a question sentence with the next one or two sentences as its answer
export function questions(beats) {
  const out = [], all = beats.flatMap(b => sentences(b.text));
  all.forEach((s, i) => {
    if (!s.endsWith('?') || s.split(' ').length < 4) return;
    const ans = all.slice(i + 1, i + 3).filter(x => !x.endsWith('?'));
    if (ans.length) out.push({ q: s, a: ans.join(' ') });
  });
  return out.slice(0, 8);
}

export function mainKeyword(parsed, given) {
  if (given) return given.toLowerCase();
  if (parsed.title) return toks(parsed.title).slice(0, 4).join(' ') || parsed.title.toLowerCase();
  const n = {}; const w = parsed.beats.flatMap(b => toks(b.text));
  for (let i = 0; i < w.length - 1; i++) { const k = w[i] + ' ' + w[i + 1]; if (w[i] !== w[i + 1]) n[k] = (n[k] || 0) + 1; }
  const best = Object.entries(n).sort((a, b) => b[1] - a[1])[0];
  return best && best[1] > 1 ? best[0] : (w[0] || 'this topic');
}

// facts file -> { sourced: [{ claim, urls }], unsourced: [claim] }
export function parseFacts(raw) {
  const sourced = [], unsourced = [];
  for (const l of String(raw || '').split(/\r?\n/)) {
    const t = l.replace(/^\s*([-*+]|\d+[.)])\s+/, '').trim();
    if (!t || /^#/.test(t) || /^\|?\s*-{3,}/.test(t)) continue;
    const urls = [...new Set((t.match(URL_RE) || []).map(u => u.replace(/[.,;]+$/, '')))];
    const claim = t.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(URL_RE, '').replace(/\s*[-–—:|(]+\s*\)?\s*$/, '').replace(/\(\s*\)/g, '').trim();
    if (!claim) continue;
    (urls.length ? sourced.push({ claim, urls }) : unsourced.push(claim));
  }
  return { sourced, unsourced };
}

// numbers said in the script that no sourced claim carries
export function uncheckedNumbers(beats, facts) {
  const norm = n => n.replace(/[.,]+$/, '').replace(/,/g, ''); // whole numbers only: "20" is not inside "2014"
  const known = new Set(facts.sourced.flatMap(f => (f.claim.match(/\d[\d,.]*/g) || []).map(norm)));
  return beats.flatMap(b => sentences(b.text)).filter(s => (s.match(/\d[\d,.]*/g) || []).some(n => !known.has(norm(n))));
}

const ytId = u => { const m = String(u || '').match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([\w-]{11})/); return m ? m[1] : null; };
export function embed(url) {
  if (!url) return '<!-- add the video here: --video URL -->';
  const id = ytId(url);
  return id ? `<iframe width="560" height="315" src="https://www.youtube-nocookie.com/embed/${id}" title="Video" loading="lazy" allowfullscreen></iframe>\n\n[Watch on YouTube](${url})` : `[Watch the video](${url})`;
}
const heading = text => { const s = sentences(text); const q = s.find(x => x.endsWith('?') && x.length <= 90); if (q) return q; const f = (s[0] || text).replace(/[.!]+$/, ''); return f.length <= 70 ? f : f.split(/[,;:]/)[0].split(' ').slice(0, 9).join(' '); };

export function jsonLd({ title, description, video, date, faq }) {
  const id = ytId(video), graph = [];
  graph.push({ '@type': 'VideoObject', name: title, description, uploadDate: date, thumbnailUrl: id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : 'ADD-THUMBNAIL-URL', ...(id ? { embedUrl: `https://www.youtube.com/embed/${id}` } : video ? { contentUrl: video } : {}) });
  if (faq.length) graph.push({ '@type': 'FAQPage', mainEntity: faq.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) });
  return { '@context': 'https://schema.org', '@graph': graph };
}

function checklist(facts, video, extra = []) {
  return ['', '---', '', '## Before you publish (checklist)', '',
    `- [ ] Facts sourced: ${facts.sourced.length} with a source${facts.unsourced.length ? `, ${facts.unsourced.length} WITHOUT one (find a source or cut them)` : ''}`,
    '- [ ] AI-use note added where the platform asks (YouTube "altered or synthetic", Medium/Substack AI disclosure, your site policy)',
    `- [ ] The links work: ${video ? 'open the video link' : 'no video link yet'}${facts.sourced.length ? ' and every source' : ''}`, ...extra.map(e => '- [ ] ' + e), ''].join('\n');
}

export function blog(parsed, { facts = { sourced: [], unsourced: [] }, video = '', keyword, date } = {}) {
  const kw = mainKeyword(parsed, keyword), faq = questions(parsed.beats);
  const title = parsed.title ? (toks(parsed.title).join(' ').includes(toks(kw).join(' ')) ? parsed.title : `${cap(kw)}: ${parsed.title}`) : `${cap(kw)}, Explained`;
  const kwT = toks(kw), score = s => toks(s).filter(w => kwT.includes(w)).length;
  const hit = faq.find(f => score(f.q) > 0);
  const decl = parsed.beats.flatMap(b => sentences(b.text)).filter(s => !s.endsWith('?'));
  const intro = hit ? hit.a : decl.slice().sort((a, b) => score(b) - score(a)).slice(0, 2).join(' ');
  const desc = sentences(intro).slice(0, 2).join(' ').slice(0, 160);
  const out = [`# ${title}`, '', intro, '', embed(video), ''];
  for (const b of parsed.beats) out.push(`## ${heading(b.text)}`, '', b.text, '');
  if (faq.length) { out.push('## FAQ', ''); for (const f of faq) out.push(`### ${f.q}`, '', f.a, ''); }
  out.push('## Sources', '');
  if (facts.sourced.length) for (const f of facts.sourced) out.push(`- ${f.claim}: ${f.urls.map(u => `<${u}>`).join(', ')}`);
  else out.push('- (no facts file given: add one with --facts facts.md)');
  if (facts.unsourced.length) out.push('', '> **Claims without a source (not listed above; find one or cut them):**', ...facts.unsourced.map(c => `> - ${c}`));
  const nums = uncheckedNumbers(parsed.beats, facts);
  if (nums.length) out.push('', '> **Numbers in the script no sourced fact carries (check them):**', ...nums.slice(0, 10).map(s => `> - ${s}`));
  out.push('', '## Structured data (paste into the page head)', '', '```html', `<script type="application/ld+json">\n${JSON.stringify(jsonLd({ title, description: desc, video, date: date || new Date().toISOString().slice(0, 10), faq }), null, 2)}\n</script>`, '```');
  out.push(checklist(facts, video, [`Main keyword "${kw}" is in the title, the first paragraph and the page address`, 'Meta description (under 160 characters): ' + desc]));
  return { text: out.join('\n'), title, keyword: kw, faq };
}

export function newsletter(parsed, { facts = { sourced: [], unsourced: [] }, video = '', keyword } = {}) {
  const kw = mainKeyword(parsed, keyword), faq = questions(parsed.beats), s = parsed.beats.map(b => sentences(b.text));
  const title = parsed.title || cap(kw);
  const subjects = [title, faq[0] ? faq[0].q : `What nobody tells you about ${kw}`, `${cap(kw)} in ${Math.max(1, Math.round(parsed.beats.reduce((n, b) => n + b.text.split(' ').length, 0) / 150))} minute(s)`];
  const mid = s.slice(1, -1).flat().filter(x => !x.endsWith('?'));
  const p1 = (s[0] || []).slice(0, 2).join(' ');
  const p2 = (faq[0] ? faq[0].a + ' ' : '') + mid.slice(0, 2).join(' ');
  const p3 = (s.length > 1 ? s[s.length - 1].slice(0, 2).join(' ') + ' ' : '') + 'The full story is in the new video.';
  const text = ['## Subject line options', '', ...subjects.map((x, i) => `${i + 1}. ${x}`), '', `Preview text: ${sentences(p2)[0] || p1}`, '', '---', '', p1, '', p2.trim(), '', p3, '', video ? `**[Watch it here](${video})**` : '**[Watch it here](ADD-VIDEO-LINK)**', checklist(facts, video, ['Send a test issue to yourself first; the newsletter tool sends, not Odysseus'])].join('\n');
  return { text, subjects };
}

export function telegram(parsed, { video = '' } = {}) {
  const head = parsed.title || cap(mainKeyword(parsed));
  const link = video ? `\n\n▶ ${video}` : '\n\n▶ ADD-VIDEO-LINK';
  const body = parsed.beats.map(b => b.text);
  let post = `${head}\n\n${body.join('\n\n')}${link}`;
  while (post.length > TG_LIMIT && body.length > 1) { const i = Math.max(1, Math.floor(body.length / 2)); body.splice(i, 1); post = `${head}\n\n${body.join('\n\n')}${link}`; }
  if (post.length > TG_LIMIT) post = post.slice(0, TG_LIMIT - link.length - 1) + '…' + link;
  const q = questions(parsed.beats)[0], lead = q ? q.q : sentences(parsed.beats[0]?.text || head)[0] || head;
  let teaser = `${lead}${link}`; if (teaser.length > 280) teaser = lead.slice(0, 270 - link.length) + '…' + link;
  return { post, teaser };
}

// web search completions (Google suggest, client=firefox), with the question forms expanded
export const FORMS = ['how', 'why', 'what', 'can'];
const FILLER = /\b(explained|explainer|summary|story|guide|tutorial|review|in short|full)\b/gi;
export const coreTopic = t => t.replace(FILLER, ' ').replace(/\s+/g, ' ').trim() || t;
export const keywordQueries = t => { const c = coreTopic(t); return [...new Set([t, c, ...FORMS.map(f => `${f} ${t}`), ...FORMS.map(f => `${f} ${c}`), `what is ${c}`, `why did ${c}`, `how did ${c}`, ...FORMS.map(f => `${t} ${f}`)])]; };
export async function suggest(q, lang = 'en') {
  if (FIX) return (FIX.suggest || {})[q] || [];
  const r = await fetch(`https://suggestqueries.google.com/complete/search?client=firefox&hl=${lang}&q=${encodeURIComponent(q)}`, { signal: AbortSignal.timeout(15000), headers: UA });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const j = JSON.parse(await r.text()); return Array.isArray(j) && Array.isArray(j[1]) ? j[1].map(String) : [];
}
export async function keywords(topic, lang = 'en') {
  const res = { topic, typed: [], questions: Object.fromEntries(FORMS.map(f => [f, []])), notes: [] }, seen = new Set();
  for (const q of keywordQueries(topic)) {
    let list; try { list = await suggest(q, lang); } catch (e) { res.notes.push(`"${q}" could not be checked (${String(e.message || e).slice(0, 30)})`); continue; }
    for (const s of list) {
      const k = s.toLowerCase().trim(); if (seen.has(k)) continue; seen.add(k);
      const f = FORMS.find(w => k.startsWith(w + ' ') || new RegExp(`\\b${w}\\b`).test(k.replace(topic.toLowerCase(), '')));
      (f ? res.questions[f] : res.typed).push(s);
    }
  }
  return res;
}

function selfTest() {
  const T = (c, m) => { if (!c) { console.error('FAIL repurpose: ' + m); process.exit(1); } };
  const script = `# The Ramayana Explained\n\nHOOK: A prince is sent into the forest for fourteen years. Why would a king exile his own son? Because he made a promise to his queen. He could not break it.\n\n[Stakes] Sita is taken to Lanka by Ravana. The rescue needs an army.\n\nREVEAL: Rama wins, and the story is still told 2,500 years later. Who wrote the Ramayana? Tradition names the poet Valmiki. Scholars date it between 500 BCE and 100 BCE.`;
  const p = parseScript(script);
  T(p.title === 'The Ramayana Explained' && p.beats.length === 3 && p.beats[0].label === 'HOOK' && p.beats[1].label === 'Stakes', 'beats and labels are read: ' + JSON.stringify(p.beats.map(b => b.label)));
  const vtt = parseScript('WEBVTT\n\n1\n00:00:01.000 --> 00:00:03.000\nHello there.\n\n2\n00:00:03.000 --> 00:00:05.000\nThis is a test.');
  T(vtt.beats.map(b => b.text).join(' ') === 'Hello there. This is a test.', 'a transcript drops its timings: ' + JSON.stringify(vtt.beats));
  const q = questions(p.beats); T(q.length === 2 && q[1].a.startsWith('Tradition names'), 'questions get their answers: ' + JSON.stringify(q));
  T(mainKeyword(p) === 'ramayana explained' && mainKeyword(p, 'Ramayana Story') === 'ramayana story', 'main keyword from the title or --keyword');
  const f = parseFacts('# Facts\n- Valmiki is named as the author - https://www.britannica.com/topic/Ramayana-Indian-epic\n- Exile lasted fourteen years [source](https://example.org/a)\n- It is the oldest poem ever\n');
  T(f.sourced.length === 2 && f.unsourced[0] === 'It is the oldest poem ever' && f.sourced[0].claim === 'Valmiki is named as the author', 'sourced and unsourced claims split: ' + JSON.stringify(f));
  const b = blog(p, { facts: f, video: 'https://youtu.be/abcdefghijk', date: '2026-12-15' });
  T(b.text.startsWith('# The Ramayana Explained') && b.text.includes('youtube-nocookie.com/embed/abcdefghijk'), 'blog has the title and the video');
  T(b.text.includes('## FAQ') && b.text.includes('### Who wrote the Ramayana?') && b.text.includes('It is the oldest poem ever'), 'blog has a FAQ and flags the unsourced claim');
  T(/2,500 years/.test(b.text.split('Numbers in the script')[1] || ''), 'a number no source carries is flagged');
  const ld = JSON.parse(b.text.match(/<script type="application\/ld\+json">\n([\s\S]*?)\n<\/script>/)[1]);
  T(ld['@graph'][0]['@type'] === 'VideoObject' && ld['@graph'][0].thumbnailUrl.includes('abcdefghijk') && ld['@graph'][1].mainEntity.length === 2, 'JSON-LD is valid with VideoObject and FAQPage');
  T(b.text.includes('AI-use note') && b.text.includes('The links work'), 'blog ends with the checklist');
  T(b.text.split('\n')[2].startsWith('Because he made') || b.text.split('\n')[2].startsWith('Tradition'), 'the intro answers a question first: ' + b.text.split('\n')[2]);
  const n = newsletter(p, { facts: f, video: 'https://youtu.be/abcdefghijk' }); T(n.subjects.length === 3 && n.text.includes('Watch it here') && n.text.includes('checklist'), 'newsletter has subjects, link and checklist');
  const long = parseScript(Array.from({ length: 60 }, (_, i) => `Beat ${i} says something long enough to matter for the reader here and keeps going on.`.repeat(2)).join('\n\n'));
  const tg = telegram(long, { video: 'https://youtu.be/abcdefghijk' });
  T(tg.post.length <= TG_LIMIT && tg.post.endsWith('https://youtu.be/abcdefghijk') && tg.teaser.length <= 280, 'telegram post fits 4096 and keeps the link: ' + tg.post.length);
  T(keywordQueries('ramayana').includes('why ramayana') && keywordQueries('ramayana').includes('ramayana can') && keywordQueries('ramayana explained').includes('what is ramayana'), 'question forms are expanded, also on the core words');
  FIX = { suggest: { 'ramayana': ['ramayana', 'ramayana movie'], 'how ramayana': ['how ramayana ends'], 'why ramayana': ['why ramayana is important', 'ramayana movie'] } };
  return keywords('ramayana').then(k => {
    T(k.typed.includes('ramayana movie') && k.questions.how[0] === 'how ramayana ends' && k.questions.why.length === 1, 'keywords are grouped and deduped: ' + JSON.stringify(k));
    console.log('repurpose self-test: ok');
  });
}

const KINDS = { blog, newsletter, telegram };
if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const a = process.argv.slice(2); if (a[0] === 'test') { await selfTest(); process.exit(0); }
  const opt = k => { const i = a.indexOf(k); return i < 0 ? null : a.splice(i, 2)[1]; }, flag = k => { const i = a.indexOf(k); return i < 0 ? false : (a.splice(i, 1), true); };
  const cmd = a.shift(), o = { facts: opt('--facts'), video: opt('--video') || '', keyword: opt('--keyword'), date: opt('--date'), out: opt('--out'), lang: opt('--lang') || 'en', force: flag('--force'), json: flag('--json') };
  if (cmd === 'keywords') {
    const topic = a.join(' ').trim(); if (!topic) { console.log('node scripts/repurpose.mjs keywords "topic"'); process.exit(1); }
    const k = await keywords(topic, o.lang);
    if (o.json) console.log(JSON.stringify(k, null, 1));
    else console.log([`Web searches for "${topic}" (Google suggest, free):`, `  typed: ${k.typed.join(' | ') || 'none'}`, ...FORMS.map(f => `  ${f}: ${k.questions[f].join(' | ') || 'none'}`), ...k.notes.map(x => '  ' + x), '  Questions make good H2s and FAQ entries in the blog draft.'].join('\n'));
    process.exit(k.typed.length || FORMS.some(f => k.questions[f].length) ? 0 : 1);
  }
  if (!KINDS[cmd] || !a[0]) { console.log('node scripts/repurpose.mjs blog|newsletter|telegram script.txt [--facts facts.md] [--video URL]   or   keywords "topic"'); process.exit(1); }
  if (!fs.existsSync(a[0])) { console.log(`No file at ${a[0]}. Give the script or transcript of the finished video.`); process.exit(1); }
  const parsed = parseScript(fs.readFileSync(a[0], 'utf8'));
  if (!parsed.beats.length) { console.log('The script is empty. Give the finished script or a transcript (.txt, .srt, .vtt).'); process.exit(1); }
  const facts = o.facts ? (fs.existsSync(o.facts) ? parseFacts(fs.readFileSync(o.facts, 'utf8')) : (console.log(`No facts file at ${o.facts}.`), process.exit(1))) : { sourced: [], unsourced: [] };
  const r = KINDS[cmd](parsed, { ...o, facts });
  const text = cmd === 'telegram' ? `## Channel post (${r.post.length} of ${TG_LIMIT} characters)\n\n${r.post}\n\n## Teaser (${r.teaser.length} characters; fits a video caption, limit ${TG_CAPTION})\n\n${r.teaser}\n${checklist(facts, o.video, ['Telegram posts as you; Odysseus never posts'])}` : r.text;
  const out = o.out || a[0].replace(/\.[^.\\/]+$/, '') + `.${cmd}.md`;
  if (fs.existsSync(out) && !o.force) { console.log(`${out} is already there. Add --force to replace it, or --out another.md.`); process.exit(1); }
  fs.writeFileSync(out, text.endsWith('\n') ? text : text + '\n', 'utf8');
  console.log(`Wrote ${out} (a draft; nothing was posted).` + (facts.unsourced.length ? ` ${facts.unsourced.length} claim(s) have no source: see the flag in the file.` : '') + (o.facts ? '' : ' No facts file given: add --facts facts.md for the sources list.'));
}
