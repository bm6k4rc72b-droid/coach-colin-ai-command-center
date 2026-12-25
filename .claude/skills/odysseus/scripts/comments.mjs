#!/usr/bin/env node
// Comments after posting: sort them, say what each kind of reply must do, and turn questions and requests into next ideas.
// Nothing is posted: the agent drafts each reply in the maker's voice, the maker reads it and posts it. See guides/promote.md (Comments).
//   node scripts/comments.mjs <comments.txt|.csv|.json> [--out replies.md] [--channel <channel folder>]
//       comments.txt: one per line; .csv: the first column (or one named text/comment); .json: strings, or objects with text, textDisplay or comment
//       --channel saves the top viewer requests as trends (loop.mjs trend), so they can start the next video
//   node scripts/comments.mjs test
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2), o = {}, pos = [];
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[++i]; else pos.push(argv[i]);

// [kind, test, what the reply does, what it never does]. First match wins, so spam and abuse are caught before anything else.
const KINDS = [
  ['spam', /https?:\/\/|www\.|sub ?4 ?sub|check (out )?my (channel|page|profile)|follow me|dm me|promo|giveaway|crypto|telegram|whatsapp/i, 'No reply. Hide or remove it.', 'reply, or click its link'],
  ['abuse', /\b(idiot|stupid|moron|trash|garbage|kill yourself|kys|loser|retard|shut up|hate you)\b/i, 'No reply. Hide or remove it; block repeat senders.', 'argue or answer back'],
  ['correction', /\bactually\b|\bwrong\b|incorrect|not true|\bmistake\b|\bfalse\b|it'?s not\b|you forgot|you missed|misspel|mispronounc|you said|not (in )?d|it was (in )?d/i, 'Check it against the fact sheet first. If they are right, thank them, correct it in the pinned comment and note it for the next video\'s research. If not, give the source, kindly, once.', 'argue, delete fair criticism, or admit a mistake that is not one'],
  ['criticism', /boring|drags?|too (long|slow|fast|loud|quiet|much)|clickbait|annoying|hard to (hear|follow)|couldn'?t (hear|follow)|bad (audio|sound|voice|edit)|didn'?t like|skipped/i, 'Thank them in one line and say what you will try. It is a note for the next video: check it against the retention graph (measure.mjs --retention), which shows where people really left.', 'argue, get defensive, or delete it'],
  ['request', /more (of )?(this|these|history|videos?|like this)|make a video|make one|do (one|a video) (on|about)|part ?(2|two)|next (do|video)|can you (make|do|cover)|please (make|do|cover)|cover\b.*\bnext|video idea|\bnext\s*\?+|\bnext\s*(please|pls|plz)/i, 'Thank them and say if it is coming. It is a next-video idea: it goes on the ideas list.', 'promise a date you cannot keep'],
  ['question', /\?\s*$|^(how|why|what|where|when|who|which|can|does|do|is|are|will|could|would|should)\b/i, 'Answer it in one or two lines that add something (a fact, a source, a story). If many ask the same, it is the next video.', 'answer "watch the video" or with a link only'],
  ['praise', /love|great|amazing|best|thank|awesome|brilliant|beautiful|so good|well done|🔥|❤|😍|👏/i, 'A short, warm, specific reply (what they liked, one extra detail), or a heart. Pin the best one that starts a talk.', 'copy-paste the same "thanks!" to everyone'],
  ['other', /.*/, 'Reply when you can add something; a heart is enough otherwise.', 'reply just to reply'],
];
export const kindOf = t => KINDS.find(([, re]) => re.test(t))[0];

function load(f) {
  const s = fs.readFileSync(f, 'utf8');
  if (/\.json$/i.test(f)) { const j = JSON.parse(s), a = Array.isArray(j) ? j : j.comments || j.items || []; return a.map(x => typeof x === 'string' ? x : x.text || x.textDisplay || x.comment || x.snippet?.topLevelComment?.snippet?.textDisplay || '').filter(Boolean); }
  if (/\.csv$/i.test(f)) {
    const rows = s.split(/\r?\n/).filter(Boolean).map(l => (l.match(/("([^"]|"")*"|[^,]*)(,|$)/g) || []).map(c => c.replace(/,$/, '').replace(/^"|"$/g, '').replace(/""/g, '"')));
    const head = rows[0].map(x => x.toLowerCase()), col = Math.max(0, head.findIndex(x => /^(text|comment|body|message)$/.test(x)));
    return rows.slice(head.some(x => /^(text|comment|body|message)$/.test(x)) ? 1 : 0).map(r => r[col]).filter(Boolean);
  }
  return s.split(/\r?\n/).map(x => x.trim()).filter(Boolean);
}

if (pos[0] === 'test') {
  const ok = (c, t) => { if (!c) { console.error('FAIL ' + t); process.exit(1); } };
  ok(kindOf('sub4sub check my channel') === 'spam', 'spam'); ok(kindOf('you are an idiot') === 'abuse', 'abuse');
  ok(kindOf('Actually the flood was in 1919, not 1920') === 'correction', 'correction'); ok(kindOf('Please make one on the Titanic') === 'request', 'request');
  ok(kindOf('How did they clean it up?') === 'question', 'question'); ok(kindOf('Loved this, thank you') === 'praise', 'praise'); ok(kindOf('first') === 'other', 'other');
  ok(kindOf('it was 1919 not 1920 you said 1920 at 0:12') === 'correction', 'a correction without "actually"'); ok(kindOf('honestly kind of boring, the middle drags') === 'criticism', 'criticism is kept, not lost in other'); ok(kindOf('so good, more history like this pls') === 'request', 'asking for more is a request'); ok(kindOf('Halifax explosion next??') === 'request', 'a topic with next? is a request');
  console.log('comments self-test: ok'); process.exit(0);
}
const f = pos[0]; if (!f || !fs.existsSync(f)) { console.error('comments.mjs <comments.txt|.csv|.json> [--out replies.md] [--channel <folder>]'); process.exit(1); }
const C = load(f).map(t => ({ t: t.replace(/\s+/g, ' ').trim(), k: kindOf(t) })), by = Object.fromEntries(KINDS.map(([k]) => [k, C.filter(c => c.k === k)]));
const L = [`# Replies to draft (${C.length} comments)`, '', 'Draft each reply in the maker\'s own voice, then show them all to the maker at once. Nothing is posted until the maker posts it.', ''];
for (const [k, , does, never] of KINDS) { const xs = by[k]; if (!xs.length) continue;
  L.push(`## ${k[0].toUpperCase() + k.slice(1)} (${xs.length})`, '', `**The reply:** ${does}`, `**Never:** ${never}.`, '', ...xs.map(c => `- "${c.t}"${/spam|abuse/.test(k) ? '' : '\n  Draft: '}`), ''); }
const ideas = [...by.request, ...by.question].map(c => c.t);
if (ideas.length) L.push('## Next-video ideas from the comments', '', ...ideas.slice(0, 10).map(t => '- ' + t), '');
const out = o.out && o.out !== true ? o.out : path.join(path.dirname(path.resolve(f)), 'replies.md'); fs.writeFileSync(out, L.join('\n'));
if (o.channel && o.channel !== true) for (const t of by.request.slice(0, 3).map(c => c.t)) spawnSync(process.execPath, [path.join(here, 'loop.mjs'), 'trend', o.channel, '--idea', t.slice(0, 120), '--source', 'comments', '--why', 'a viewer asked for it'], { encoding: 'utf8' });
console.log(`${C.length} comments: ${KINDS.map(([k]) => by[k].length ? `${by[k].length} ${k}` : '').filter(Boolean).join(', ')}.\nWrote ${out}: what each reply must do, with a Draft line under each comment for the agent to fill.${ideas.length ? `\n${ideas.length} questions and requests are next-video ideas${o.channel && o.channel !== true && by.request.length ? `; the top ${Math.min(3, by.request.length)} requests are saved as trends` : ''}.` : ''}${by.correction.length ? `\n${by.correction.length} corrections: check each against the fact sheet before replying.` : ''}\nNothing is posted: the maker reads every draft and posts it.`);
