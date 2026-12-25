#!/usr/bin/env node
// Finding and choosing video ideas. See guides/idea.md.
//   node scripts/ideas.mjs --score ideas.txt [--for youtube|shorts|reels|tiktok] [--top 3]
//       One idea per line. Add your own 1-5 scores after bars:  idea | click 4 | make 3 | edge 5
//       (click: would my viewer click; make: can I make it well; edge: do I know or have something others don't)
//   node scripts/ideas.mjs --angles "octopus intelligence"     16 angles on one topic, each with a draft title and the hook it needs
//   node scripts/ideas.mjs --series "castles"                  repeatable series formats for a topic or channel
//   node scripts/ideas.mjs --outliers videos.csv [--times 3]   videos that beat their channel's usual views, and what they share
//   node scripts/ideas.mjs --formats videos.csv [--floor 50000] [--max 30]   which channels run a format that works every time (judged by the worst video)
//   node scripts/ideas.mjs --spread "octopus intelligence" [--n 12] [--kind ideas|hooks|titles]   the asking step that stops every list coming back as the same few:
//       each candidate with how likely a typical answer is, most of them from the unlikely end
//   node scripts/ideas.mjs --spread-check list.txt [--max 0.35]   is the list really spread? near-twins, one opening used over and over, likely answers only; exit 2 names the lines to replace
//   node scripts/ideas.mjs test
//       CSV columns: title,views[,channel]  (export from YouTube Studio, vidIQ, NexLev or a spreadsheet)
import './oops.js'; // plain-English errors
import fs from 'node:fs';

const argv = process.argv.slice(2), o = {};
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[++i];
const words = s => (s.match(/[\p{L}\p{N}'’$%]+/gu) || []);
const has = (s, list) => list.filter(w => new RegExp(`(^|[^\\p{L}])${w}([^\\p{L}]|$)`, 'iu').test(s));

// ---- word lists for the text signals
const GAP = ['why', 'how', 'what if', 'what happens', 'secret', 'real reason', 'nobody', 'no one', 'actually', 'really', 'mistake', 'wrong', 'never', 'truth', 'hidden', 'myth', 'lie', 'lied', 'strange', 'weird', 'impossible', 'mystery', 'missing', 'vanish', 'disappeared', 'forgotten', 'unknown', 'only', 'first', 'last', 'instead', 'but', 'vs', 'versus', 'than', 'until', 'without', 'tried', 'tested', 'twice', 'again', 'still', 'almost', 'accidentally', 'by accident', 'nearly', 'refused', 'gone'];
const STAKES = ['money', 'million', 'billion', 'dollar', 'dollars', 'rich', 'broke', 'poor', 'cost', 'costs', 'paid', 'price', 'expensive', 'cheap', 'die', 'died', 'death', 'dead', 'kill', 'killed', 'deadly', 'danger', 'dangerous', 'lost', 'saved', 'survive', 'survived', 'fail', 'failed', 'failure', 'banned', 'illegal', 'crime', 'prison', 'war', 'disaster', 'collapse', 'crash', 'fire', 'flood', 'worst', 'best', 'biggest', 'smallest', 'fastest', 'oldest', 'deepest', 'richest', 'tallest', 'everyone', 'world', 'forever', 'stole', 'stolen', 'escape', 'trapped', 'fake', 'scam', 'cheated', 'fired', 'love', 'hate', 'fear', 'afraid', 'sold', 'bought', 'stole', 'robbed', 'sank', 'exploded', 'destroyed', 'caught', 'arrested', 'sued', 'won', 'lose', 'risk', 'everything'];
const SLOP = ['ultimate guide', 'everything you need to know', 'tips and tricks', 'you won\'t believe', 'mind-blowing', 'mind blowing', 'unlock', 'delve', 'journey', 'game changer', 'game-changer', 'secrets of success', 'level up', 'in today\'s video', 'must watch', 'shocking', 'insane facts', 'top 10 facts', 'fun facts', 'amazing facts', 'interesting facts', 'explained simply', 'a deep dive', 'deep dive into', 'the power of', 'unleash', 'revolutionize', 'tapestry', 'realm', 'embark', 'transform your', 'hacks', 'life hacks'];
const VAGUE = ['things', 'stuff', 'facts', 'tips', 'ideas', 'everything', 'something', 'interesting', 'amazing', 'cool', 'awesome', 'important', 'various', 'many', 'some', 'random', 'general', 'overview', 'introduction', 'basics'];

function textScore(idea) {
  const w = words(idea), n = w.length, out = { fix: [] };
  // clarity: short, plain words
  const long = w.filter(x => x.length > 11).length;
  out.clear = n === 0 ? 0 : n <= 8 ? 5 : n <= 12 ? 4 : n <= 16 ? 3 : n <= 22 ? 2 : 1;
  if (long > 1) out.clear = Math.max(1, out.clear - 1);
  if (n > 14) out.fix.push(`say it in 12 words or fewer (now ${n})`);
  // gap
  const g = has(idea, GAP); if (/(man|woman|boy|girl|kid|person|people|family|town|city|village|dog|cat|company|country|ship|soldier|king|queen) (who|that)/i.test(idea)) g.push('a character who did something');
  out.gap = Math.min(5, (g.length ? 3 : 1) + (g.length > 1 ? 1 : 0) + (/\?$/.test(idea.trim()) ? 1 : 0));
  if (!g.length) out.fix.push('open a gap: what do people think, and what is really true? (why, how, what if, the mistake, the real reason)');
  // specific: numbers and names
  const nums = (idea.match(/\$?\d[\d,.]*\s?(%|k|m|bn|million|billion|years?|days?|hours?|km|miles|kg|°)?/gi) || []).length;
  const names = w.slice(1).filter(x => /^\p{Lu}/u.test(x) && !/^(I|I'm|I've|A|The|An)$/.test(x)).length;
  const vague = has(idea, VAGUE);
  out.spec = Math.max(0, Math.min(5, 2 + Math.min(2, nums) + Math.min(2, names) - vague.length));
  if (!nums && !names) out.fix.push('make it specific: a number, a name, a place or a date');
  if (vague.length) out.fix.push(`replace vague words: ${vague.join(', ')}`);
  // stakes
  const s = has(idea, STAKES);
  out.stakes = Math.min(5, 1 + s.length * 2);
  if (!s.length) out.fix.push('show the stakes: what is won, lost, risked, the biggest or the worst');
  // slop
  const sl = has(idea, SLOP);
  out.slop = sl.length;
  if (sl.length) out.fix.push(`cut the chatbot phrases: ${sl.join(', ')}`);
  out.text = (out.clear + out.gap + out.spec + out.stakes) / 4 - sl.length * 1.5;
  return out;
}

if (o.score) {
  if (!fs.existsSync(o.score)) { console.error('No file ' + o.score); process.exit(1); }
  const rows = fs.readFileSync(o.score, 'utf8').split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith('#')).map(l => {
    const [idea, ...rest] = l.replace(/^[-*\d.)\s]+/, '').split('|').map(x => x.trim());
    const me = {}; for (const r of rest) { const m = r.match(/^(click|make|edge)\s*[:=]?\s*([1-5])/i); if (m) me[m[1].toLowerCase()] = +m[2]; }
    return { idea, me, t: textScore(idea) };
  });
  if (!rows.length) { console.error('No ideas in ' + o.score); process.exit(1); }
  const plat = String(o.for || 'youtube').toLowerCase(), short = /short|reel|tiktok/.test(plat);
  for (const r of rows) {
    const k = Object.keys(r.me);
    r.mine = k.length ? k.reduce((a, b) => a + r.me[b], 0) / k.length : null;
    // short-form wants a picture you can show in one second: favour short ideas
    const t = r.t.text + (short && words(r.idea).length <= 8 ? 0.4 : 0);
    r.total = r.mine === null ? t : (r.mine * 2 + t) / 3;
    r.total = Math.max(0, Math.min(5, r.total));
  }
  rows.sort((a, b) => b.total - a.total);
  const top = +(o.top || 3), mineGiven = rows.some(r => r.mine !== null);
  console.log(`Ideas ranked for ${plat}${mineGiven ? ' (your scores count twice the text signals)' : ' (text signals only: add | click 4 | make 3 | edge 5 to each line for a real ranking)'}\n`);
  console.log('Rank  Score  Clear Gap Specific Stakes' + (mineGiven ? '  Yours' : '') + '  Idea');
  rows.forEach((r, i) => console.log(`${String(i + 1).padStart(4)}  ${r.total.toFixed(1).padStart(5)}  ${String(r.t.clear).padStart(5)} ${String(r.t.gap).padStart(3)} ${String(r.t.spec).padStart(8)} ${String(r.t.stakes).padStart(6)}` + (mineGiven ? `  ${r.mine === null ? '   -' : r.mine.toFixed(1).padStart(5)}` : '') + `  ${r.idea}${r.t.slop ? '  [slop]' : ''}`));
  console.log('\nTo sharpen:');
  rows.slice(0, Math.max(top, 3)).forEach((r, i) => console.log(`${i + 1}. ${r.idea}\n   ${r.t.fix.length ? r.t.fix.join('\n   ') : 'clear, specific, with a gap and stakes. Check it against the five questions in guides/idea.md.'}`));
  console.log(`\nThe text signals only read the words. The real test is the five questions in guides/idea.md: who is it for, would they click, can you show it, what do you know that others don't, and what does it promise.`);
  process.exit(0);
}

// ---- angles: one topic, many ways in
const ANGLES = [
  ['The myth', 'What most people believe about it is wrong', 'Why everything you know about {t} is wrong', 'contrarian'],
  ['The real reason', 'Why it is the way it is', 'The real reason {t} works the way it does', 'curious'],
  ['How it works', 'The mechanism, shown step by step', 'How {t} actually works', 'curious'],
  ['What if', 'Push it to an extreme and follow the result', 'What if {t} suddenly stopped?', 'playful'],
  ['The cost', 'The price, the waste or the money behind it', 'The hidden cost of {t}', 'serious'],
  ['The origin', 'Where it started, and the first person who tried', 'The strange origin of {t}', 'storyteller'],
  ['The person', 'One person whose life it changed', 'The person who changed {t} forever', 'storyteller'],
  ['The mistake', 'The error that almost everyone makes, or that cost someone everything', 'The mistake everyone makes with {t}', 'warning'],
  ['The failure', 'When it went wrong, and why', 'When {t} went terribly wrong', 'serious'],
  ['Ranked', 'Every kind, from worst to best, with a reason', 'Every kind of {t}, ranked', 'playful'],
  ['Versus', 'Two of them side by side', '{t}: cheap vs expensive', 'playful'],
  ['The scale', 'How big, small, old or fast it really is, shown against something known', 'How big {t} really is', 'curious'],
  ['Inside', 'Where cameras do not usually go', 'Inside the world of {t}', 'storyteller'],
  ['I tried', 'You do it yourself and show what happened', 'I tried {t} for 30 days', 'personal'],
  ['The future', 'Where it is going, and what will be gone', 'What {t} will look like in 50 years', 'curious'],
  ['The one detail', 'One small detail that explains the whole thing', 'The tiny detail that explains {t}', 'curious'],
];
if (argv[0] === 'test') { selfTest(); process.exit(0) }
if (o.spread) { console.log(spreadStep(String(o.spread).trim(), +o.n || 12, o.kind || 'ideas')); process.exit(0) }
if (o['spread-check']) {
  if (o['spread-check'] === true || !fs.existsSync(o['spread-check'])) { console.error('No file ' + o['spread-check'] + '. Give the list, one candidate per line (a likelihood in front is read: "0.05 | the idea").'); process.exit(1) }
  const r = spreadCheck(fs.readFileSync(o['spread-check'], 'utf8'), +o.max || 0.35); console.log(r.text); process.exit(r.ok ? 0 : 2);
}

if (o.angles) {
  const t = String(o.angles).trim();
  console.log(`Angles on "${t}". Pick the one only you can make; then sharpen the title with a number, a name or a place.\n`);
  ANGLES.forEach(([name, what, title, stance], i) => console.log(`${String(i + 1).padStart(2)}. ${name.padEnd(16)} ${what}\n    Draft: ${title.replace('{t}', t)}\n    Hook stance: ${stance}\n`));
  console.log('Score your favourites: put them in a file, one per line, and run node scripts/ideas.mjs --score ideas.txt');
  process.exit(0);
}

// ---- series: a repeatable format
const SERIES = [
  ['Explained in 60 seconds', 'Each episode answers one question about {t} with the same shape: question, picture, answer, twist.', 'Shorts, Reels, TikTok'],
  ['Every one ranked', 'One tier list per episode: every kind of one thing in {t}, ranked with reasons.', 'Long video, then clips'],
  ['The real story of', 'Each episode tells one famous story from {t}, the version nobody tells.', 'Long video'],
  ['What if', 'Each episode makes one impossible change to {t} and follows it to the end.', 'Shorts and long'],
  ['Cheap vs expensive', 'Two versions side by side, from {t}, with a verdict.', 'Shorts and long'],
  ['Day by day', 'Day 1, day 2... of learning, building or testing {t}. People come back for the next day.', 'Shorts, Reels'],
  ['Map of', 'The same map style for every episode, one story from {t} at a time.', 'Long video, Shorts cut-downs'],
  ['Answering your questions', 'Each episode answers one viewer comment about {t}.', 'Shorts'],
  ['Before and after', 'One transformation per episode in {t}, the same camera angle every time.', 'Reels, TikTok'],
  ['Mistakes', 'One common mistake about {t} per episode, and the fix.', 'Shorts, Reels'],
  ['The timeline', 'The whole history of one subject from {t} in a fixed length.', 'Long video'],
  ['Small detail', 'One overlooked detail about {t} per episode.', 'Shorts'],
];
if (o.series) {
  const t = String(o.series).trim();
  console.log(`Series formats for "${t}". A series is one promise kept many times: same shape, same look, new subject.\n`);
  SERIES.forEach(([name, how, where], i) => console.log(`${String(i + 1).padStart(2)}. ${name.padEnd(26)} ${how.replace(/\{t\}/g, t)}\n    Where: ${where}\n`));
  console.log('Before you start one: write 10 episode titles. If you cannot, it is not a series yet.');
  process.exit(0);
}

// ---- outliers
const csvFile = o.outliers || o.formats;
if (csvFile && csvFile !== true) {
  if (!fs.existsSync(csvFile)) { console.error('No file ' + csvFile); process.exit(1); }
  const parse = line => { const out = []; let cur = '', q = false; for (const ch of line) { if (ch === '"') q = !q; else if (ch === ',' && !q) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out.map(x => x.trim()); };
  const lines = fs.readFileSync(csvFile, 'utf8').split(/\r?\n/).filter(l => l.trim());
  const head = parse(lines[0]).map(h => h.toLowerCase());
  const ti = head.findIndex(h => /title|name|video/.test(h)), vi = head.findIndex(h => /view/.test(h)), ci = head.findIndex(h => /channel|creator|account/.test(h));
  const body = ti >= 0 && vi >= 0 ? lines.slice(1) : lines;
  const T = ti >= 0 ? ti : 0, V = vi >= 0 ? vi : 1;
  const vids = body.map(parse).map(c => ({ title: c[T] || '', views: +String(c[V] || '').replace(/[^\d.]/g, '') * (/k$/i.test(c[V] || '') ? 1e3 : /m$/i.test(c[V] || '') ? 1e6 : 1), ch: ci >= 0 ? c[ci] : 'all' })).filter(v => v.title && v.views >= 0);
  if (vids.length < 5) { console.error('Need at least 5 videos with title and views.'); process.exit(1); }
  const med = a => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
  const byCh = {}; vids.forEach(v => (byCh[v.ch] = byCh[v.ch] || []).push(v));
  for (const k in byCh) { const m = med(byCh[k].map(v => v.views)) || 1; byCh[k].forEach(v => v.x = v.views / m); }
  if (o.formats) {
    // A format worth making is one where even the worst video did well on a young channel, not one with a few huge hits among flops.
    const floor = +(o.floor || 50000), max = +(o.max || 30), f = n => n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'K' : String(Math.round(n));
    const rows = Object.entries(byCh).map(([ch, l]) => { const v = l.map(x => x.views), worst = Math.min(...v), best = Math.max(...v), above = Math.round(100 * v.filter(x => x >= floor).length / v.length);
      const verdict = l.length < 3 ? 'too few videos to judge' : worst >= floor && l.length <= max ? 'STEADY: worth studying' : worst >= floor ? 'steady, but an old page: the format may be crowded' : above < 50 || best >= 20 * med(v) ? 'LOTTERY: a few hits among flops, skip' : 'mixed';
      return { ch, n: l.length, worst, mid: med(v), best, above, verdict }; }).sort((a, b) => b.worst - a.worst);
    console.log(`Formats judged by the worst video (floor ${f(floor)} views, young page = ${max} videos or fewer).\n`);
    for (const r of rows) console.log(`${r.ch.slice(0, 28).padEnd(28)} ${String(r.n).padStart(3)} videos  worst ${f(r.worst).padStart(6)}  middle ${f(r.mid).padStart(6)}  best ${f(r.best).padStart(6)}  ${String(r.above).padStart(3)}% over floor  ${r.verdict}`);
    console.log('\nA steady page means the format itself is wanted, not one lucky video. Take the format and its itch, then change the look, the topic or the audience (guides/idea.md, "Proven formats"). Never copy the videos.');
    process.exit(0);
  }
  const times = +(o.times || 3), out = vids.filter(v => v.x >= times).sort((a, b) => b.x - a.x), rest = vids.filter(v => v.x < times);
  const fmt = n => n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'K' : String(Math.round(n));
  console.log(`${vids.length} videos, ${Object.keys(byCh).length} channel${Object.keys(byCh).length > 1 ? 's' : ''}. Outliers: ${out.length} at ${times}x their channel's middle views or more.\n`);
  out.slice(0, 25).forEach(v => console.log(`${(v.x.toFixed(1) + 'x').padStart(7)}  ${fmt(v.views).padStart(6)}  ${ci >= 0 ? v.ch + ': ' : ''}${v.title}`));
  if (!out.length) { console.log('No outliers. Try --times 2, or add more channels in the same niche.'); process.exit(0); }
  const share = (list, f) => Math.round(100 * list.filter(f).length / Math.max(1, list.length));
  const feats = [['a question', v => /\?/.test(v.title)], ['a number', v => /\d/.test(v.title)], ['why / how / what if', v => /\b(why|how|what if)\b/i.test(v.title)], ['a superlative (biggest, worst...)', v => /\b\w+est\b|\bmost\b/i.test(v.title)], ['"I" or "my" (personal)', v => /\b(i|i'm|i've|my)\b/i.test(v.title)], ['money', v => /\$|money|million|billion|cost|cheap|expensive|rich|broke/i.test(v.title)], ['versus', v => /\bvs\.?\b|versus/i.test(v.title)], ['a capitalised name', v => { const w = words(v.title).slice(1), c = w.filter(x => /^\p{Lu}/u.test(x)).length; return c > 0 && c / Math.max(1, w.length) < 0.6; }]];
  console.log('\nWhat the outliers share, against the rest' + (out.length < 8 ? ` (only ${out.length} outliers: read these as hints, and add more videos or channels):` : ':'));
  for (const [name, f] of feats) { const a = share(out, f), b = share(rest, f); if (Math.abs(a - b) >= 15) console.log(`  ${name.padEnd(34)} ${String(a).padStart(3)}% of outliers vs ${String(b).padStart(3)}% of the rest`); }
  const len = l => l.length ? Math.round(l.reduce((a, v) => a + v.title.length, 0) / l.length) : 0;
  console.log(`  ${'average title length'.padEnd(34)} ${String(len(out)).padStart(3)} characters vs ${len(rest)}`);
  const stop = new Set('the a an of to in and is for on with my i you your this that it how what why from at by be are was we our vs or not do does can will just into out up its'.split(' '));
  const count = l => { const c = {}; l.forEach(v => new Set(words(v.title.toLowerCase()).filter(w => w.length > 2 && !stop.has(w))).forEach(w => c[w] = (c[w] || 0) + 1)); return c; };
  const co = count(out), cr = count(rest);
  const lift = Object.keys(co).filter(w => co[w] >= 2).map(w => [w, co[w] / out.length - (cr[w] || 0) / Math.max(1, rest.length)]).filter(x => x[1] > 0.1).sort((a, b) => b[1] - a[1]).slice(0, 10);
  if (lift.length) console.log('  words that come up more in outliers: ' + lift.map(x => x[0]).join(', '));
  console.log('\nAsk of each outlier: what itch did it scratch, for whom, and what was the picture? Then find your own angle on the same itch (--angles). Never copy the video.');
  process.exit(0);
}

console.log(`node scripts/ideas.mjs --score ideas.txt [--for shorts]     (lines: idea | click 4 | make 3 | edge 5)
node scripts/ideas.mjs --angles "topic"
node scripts/ideas.mjs --series "topic"
node scripts/ideas.mjs --outliers videos.csv [--times 3]
node scripts/ideas.mjs --formats videos.csv [--floor 50000]`);

// ---- spread: asking for many answers with their likelihood, and taking most from the unlikely end, is what stops a model giving the same few
// every time (the "verbalized sampling" finding, CHATS-lab; the method is theirs, the words and the check are ours).
function spreadStep(topic, n, kind) {
  const what = ['ideas', 'hooks', 'titles'].includes(kind) ? kind : 'ideas';
  return [
    'Ask for the ' + what + ' this way (a subagent, or yourself), word for word:',
    '',
    '  Give ' + n + ' ' + what + ' for: ' + topic,
    '  Before each one write how likely a typical answer to this request would be that exact ' + what.replace(/s$/, '') + ', from 0 to 1.',
    '  At least ' + Math.ceil(n * 0.7) + ' of the ' + n + ' must be under 0.10: answers you would rarely give. No two may share a subject, an angle or an opening.',
    '  One per line, as:  0.04 | the ' + what.replace(/s$/, ''),
    '  Do not explain, rank or group them.',
    '',
    'Save the answer as list.txt, then: node scripts/ideas.mjs --spread-check list.txt',
    'A list that fails is asked for again with the named lines replaced, never topped up with more of the same. Then rank what is left: node scripts/ideas.mjs --score list.txt',
    'The likelihoods are the model\'s own guess: they sort the list, they prove nothing about what a viewer will click.',
  ].join('\n');
}
function spreadCheck(text, max = 0.35) {
  const STOP = new Set('a an the of to in on for and or but is are was were be it its this that with from by as at your you we they than then so not no how why what who when where which will would can could do does did has have had i my our their his her them'.split(' '));
  const rows = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(l => { const m = /^\s*(?:[-*]\s*)?(0?\.\d+|[01](?:\.0+)?)\s*\|\s*(.+)$/.exec(l); return { p: m ? +m[1] : null, t: (m ? m[2] : l.replace(/^\s*(?:[-*]|\d+[.)])\s*/, '')).trim() } });
  if (rows.length < 5) return { ok: false, sameness: 1, text: 'REFUSED ' + rows.length + ' candidate' + (rows.length === 1 ? '' : 's') + ': a spread needs at least 5 to judge. Ask again with node scripts/ideas.mjs --spread "<topic>".' };
  const stem = x => x.toLowerCase().replace(/(?:'s|es|s|ed|ing|ly)$/, ''), key = r => new Set(words(r.t).map(stem).filter(x => x.length > 1 && !STOP.has(x)));
  const K = rows.map(key), pair = (a, b) => { let n = 0; for (const x of a) if (b.has(x)) n++; return n / Math.max(1, Math.min(a.size, b.size)) };
  const twins = []; let sum = 0, cnt = 0;
  for (let i = 0; i < rows.length; i++) for (let j = i + 1; j < rows.length; j++) { const v = pair(K[i], K[j]); sum += v; cnt++; if (v >= 0.6) twins.push([i + 1, j + 1]) }
  const sameness = sum / cnt, open = {}; rows.forEach((r, i) => { const k = words(r.t).slice(0, 2).join(' ').toLowerCase(); (open[k] = open[k] || []).push(i + 1) });
  const worst = Object.entries(open).sort((a, b) => b[1].length - a[1].length)[0], rated = rows.filter(r => r.p !== null), rare = rated.filter(r => r.p <= 0.1).length, out = [];
  if (twins.length) out.push('near-twins (the same idea in other words): ' + twins.slice(0, 8).map(t => 'lines ' + t[0] + ' and ' + t[1]).join(', ') + (twins.length > 8 ? ' and ' + (twins.length - 8) + ' more pairs' : '') + '. Keep one of each pair.');
  if (worst[1].length > Math.max(2, rows.length * 0.3)) out.push(worst[1].length + ' of ' + rows.length + ' open the same way ("' + worst[0] + ' ..."): lines ' + worst[1].join(', ') + '. Ask for other openings.');
  if (sameness > max) out.push('the list shares too many words overall: sameness ' + sameness.toFixed(2) + ', limit ' + max + ' (0 is all different, 1 is all the same).');
  if (rated.length >= rows.length / 2 && rare < rated.length / 2) out.push('likely answers only: ' + rare + ' of ' + rated.length + ' rated lines are under 0.10. Ask again for the unlikely end.');
  const ok = !out.length;
  return { ok, sameness, twins, text: (ok ? 'SPREAD ' : 'REFUSED ') + rows.length + ' candidates, sameness ' + sameness.toFixed(2) + (rated.length ? ', ' + rare + ' of ' + rated.length + ' from the unlikely end' : ', no likelihoods given') + (ok ? '. Next: node scripts/ideas.mjs --score <list>' : '\n- ' + out.join('\n- ')) };
}

// ---- self-test
function selfTest() {
  const ok = (c, m) => { if (!c) { console.error('ideas self-test failed: ' + m); process.exit(1) } };
  const step = spreadStep('octopus intelligence', 12, 'hooks');
  ok(/octopus intelligence/.test(step) && /12 hooks/.test(step) && /0\.10/.test(step) && /--spread-check/.test(step), 'the asking step names the topic, the count, the likelihood limit and the check that follows');
  ok(/titles/.test(spreadStep('x', 5, 'titles')) && /ideas/.test(spreadStep('x', 5, 'nonsense')), 'an unknown kind falls back to ideas');
  const same = ['Why octopuses are smarter than you think', 'Why octopuses are much smarter than you think', 'Why the octopus is smarter than you think', 'Why octopuses are smarter than we thought', 'Why octopuses are so smart', 'Why octopuses are smarter than dogs', 'Why an octopus is smarter than you', 'Why octopuses are secretly smart'].join('\n');
  const c = spreadCheck(same);
  ok(!c.ok && /near-twins/.test(c.text) && /open the same way/.test(c.text), 'planted fault: eight versions of one idea are refused, with the twins and the shared opening named');
  const wide = ['0.04 | An octopus tastes with its arms, so what does a handshake feel like', '0.08 | The aquarium that lost a war with one octopus', '0.02 | Nine brains and no boss: who decides where the arm goes', '0.3 | Why octopuses are smart', '0.06 | A crab dinner, a jar lid and 90 seconds', '0.05 | The colour-blind animal that paints itself', '0.07 | It dies after its eggs hatch. Scientists switched that off', '0.03 | What a sleeping octopus dreams in colour'].join('\n');
  const w = spreadCheck(wide);
  ok(w.ok && /8 candidates/.test(w.text), 'a list that really is spread passes untouched: ' + w.text.slice(0, 200));
  ok(spreadCheck(wide).sameness < spreadCheck(same).sameness, 'the sameness number is lower for the spread list (' + spreadCheck(wide).sameness.toFixed(2) + ' against ' + spreadCheck(same).sameness.toFixed(2) + ')');
  const likely = wide.split('\n').map(l => l.replace(/^[\d.]+/, '0.6')).join('\n');
  ok(!spreadCheck(likely).ok && /likely answers/.test(spreadCheck(likely).text), 'a list of only likely answers is refused: the unlikely end is where the new ones are');
  const twin = spreadCheck(wide + '\n0.05 | The aquarium that lost its war with a single octopus');
  ok(!twin.ok && /lines 2 and 9/.test(twin.text), 'one pair of twins in a good list is named by its line numbers');
  ok(!spreadCheck('one\ntwo').ok && /at least 5/.test(spreadCheck('one\ntwo').text), 'a list too short to judge says so');
  console.log('ideas self-test: ok');
}
