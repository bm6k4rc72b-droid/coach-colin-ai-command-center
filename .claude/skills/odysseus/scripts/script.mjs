#!/usr/bin/env node
// Script beats and script check. See guides/script.md.
//   node scripts/script.mjs --list
//   node scripts/script.mjs --method modern-arc --seconds 60 [--pace 2.5] [--no-hook]
//   node scripts/script.mjs --director nolan --seconds 60     the director's own five beats after the hook (scripts/directors.json)
//   node scripts/script.mjs --writer chekhov                  a writer's rules (scripts/crew.json); add to --check to run the measured ones
//   node scripts/script.mjs --check script.txt --story     exit 2 while a story rule fails (Chekhov, story logic marks, bookend, info-dump, all-a-dream); used by the script stage and the watchdog
//   node scripts/script.mjs --check script.txt --seconds 60 [--topic "word"] [--pace 2.5] [--raw raw.md]   raw.md = the maker's own notes or voice memo (default: raw.md beside the script)
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { tells as humanTells, verdict as humanVerdict } from './humanize.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const M = JSON.parse(fs.readFileSync(path.join(here, 'methods.json'), 'utf8'));
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i < 0 ? d : (argv[i + 1] ?? true); };
const has = k => argv.includes('--' + k);
const pace = +opt('pace', 2.5);
const clock = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

let writer = null;
if (has('writer')) {
  const WR = JSON.parse(fs.readFileSync(path.join(here, 'crew.json'), 'utf8')).writers, q = String(opt('writer')).toLowerCase();
  writer = WR.find(x => x.id === q) || WR.find(x => x.name.toLowerCase().includes(q));
  if (!writer) { console.error('No writer "' + q + '". See: node scripts/crew.mjs --writer list'); process.exit(1); }
  if (!has('check')) {
    console.log('Write like ' + writer.name + ' (' + writer.known + '):\n' + writer.rules.map(r => '  - ' + r.rule + (r.test ? '  [measured]' : '  [eye]')).join('\n') + '\nAvoid: ' + writer.avoid + '\n');
    if (!has('method') && !has('director')) { console.log('Check a script against it: node scripts/script.mjs --check script.txt --writer ' + writer.id); process.exit(0); }
  }
}

if (has('director') && !has('method')) {
  const DIR = JSON.parse(fs.readFileSync(path.join(here, 'directors.json'), 'utf8')).directors, q = String(opt('director')).toLowerCase();
  const d = DIR.find(x => x.id === q) || DIR.find(x => x.name.toLowerCase().includes(q));
  if (!d) { console.error('No director "' + q + '". See: node scripts/find.mjs --director list'); process.exit(1); }
  const sh = [0.12, 0.18, 0.25, 0.28, 0.17];
  M.methods['director-' + d.id] = { name: 'Directed like ' + d.name, beats: d.beats.map((b, i) => ['Beat ' + (i + 1), sh[i], b]) };
  argv.push('--method', 'director-' + d.id);
  console.log('Direction: ' + d.vision + '\nStory shape: ' + d.story + '\n');
}

// --pick: the techniques for this idea, chosen with a reason each (guides/script.md, "Odysseus picks the techniques")
export function pickTechniques(idea, secs = 60) {
  const t = ' ' + String(idea).toLowerCase() + ' ', has = re => re.test(t), short = secs <= 90, long = secs >= 300;
  const SHAPES = [ // first match wins: the most specific kinds first
    [/\b(vsl|sales (video|letter|page)|webinar)\b/, 'vsl', 'a sales video: the problem lived, one new idea, proof, the price out loud'],
    [/\b(ad|advert|offer|sale|discount|buy|product launch|sign ?up)\b/, 'pas', 'an advert: the pain, made worse, then the offer'],
    [/\b(crime|murder|killer|missing|disappear\w*|unsolved|heist|case)\b/, 'mystery', 'a mystery: an odd fact, clues, a false answer, the real one'],
    [/\b(myth|actually|truth about|wrong about|misconception|lie)\b/, 'myth-fact', 'a belief to bust: the myth, then the fact'],
    [/\b(top \d+|\d+ (best|worst|things|ways|tools|places)|ranked|ranking|best of)\b/, 'countdown', 'a ranked list, best last'],
    [/\b(review|vs\.?|versus|compare|comparison|worth it)\b/, 'verdict-first', 'a review: the verdict first, then the reasons'],
    [/\b(before and after|makeover|renovat\w*|transform\w*|glow.?up|restor\w*)\b/, 'before-after', 'a transformation: before, after, then how'],
    [/\b(how to|tutorial|step by step|diy|fix|recipe|build (a|my|your))\b/, 'tutorial', 'a how-to: the steps in order'],
    [/\b(skit|sketch|funny|comedy|prank)\b/, 'escalation', 'comedy: each beat bigger than the last'],
    [/\b(podcast|interview|talking head|story ?time)\b/, 'open-close', 'talk in short lines: every answer opens the next question'],
    [/\b(travel|vlog|journey|route|road ?trip|voyage|day in)\b/, 'journey', 'a journey: the road is the shape'],
    [/\b(pitch|keynote|manifesto|cause|campaign for)\b/, 'sparkline', 'a pitch: what is, against what could be'],
    [/\b(calm|cosy|cozy|quiet|gentle|slice of life)\b/, 'kishotenketsu', 'a calm story with a twist and no villain'],
    [/\b(essay|analysis|argument|why .* (failed|works|matters))\b/, long ? 'essay' : 'explainer-curve', long ? 'an argument told at length' : 'an argument kept short: the explainer curve'],
    [/\b(life of|biography|who was|rise and fall|legend of)\b/, long ? 'heros-journey' : 'three-act', 'a real life: want, struggle, end and legacy (a life in four steps)'],
    [/\b(myth(ology)?|epic|odyssey|iliad|hero|quest|saga)\b/, long ? 'heros-journey' : 'modern-arc', long ? 'an epic told at length' : 'an epic told short: peaks every 10 to 15 s'],
    [/\b(how|why|what (if|happens)|explain\w*|science|works)\b/, 'explainer-curve', 'a how or why video'],
  ];
  const hit = SHAPES.find(([re]) => has(re));
  const [, shape, why] = hit || [null, short ? 'modern-arc' : 'explainer-curve', short ? 'no clear kind, and short: the modern arc holds every second' : 'no clear kind, and long: the explainer curve'];
  const HOOKS = [
    [/\b(myth|actually|wrong|truth|lie)\b/, 'Flip a belief', '"You think X. It is Y."'],
    [/\b(crime|missing|disappear\w*|danger|survive\w*|death|died|trapped)\b/, 'Stakes', 'someone could lose something'],
    [/\b(before and after|makeover|renovat\w*|transform\w*|restor\w*|cost)\b/, 'Result first', 'show the end, then go back'],
    [/\b(i tried|challenge|for \d+ (days|hours)|24 hours|bet)\b/, 'Challenge', 'a test or a bet'],
    [/\b(how to|tutorial|diy|fix|mistake|stop)\b/, 'Warning', 'a mistake they are making'],
    [/\d/, 'Exact number', 'a number too big or too small'],
  ];
  const h = HOOKS.find(([re]) => has(re)) || [null, 'Question with a gap', 'ask what they cannot answer'];
  const extras = [];
  if (shape !== 'modern-arc' && secs >= 30) extras.push('Rehooks every 10 to 15 s from the modern arc, laid over the ' + shape + ' beats');
  if (short && shape !== 'open-close') extras.push('Open and close loops on the lines that turn ([OPEN]/[CLOSE]): a short has no room for a slow stretch');
  if (secs <= 60) extras.push('The dopamine ladder: a new picture, sound or answer every few seconds');
  if (has(/\b(series|episode|part \d|universe)\b/)) extras.push('Callbacks across episodes: plant in this one what pays off in the next (the series bible)');
  return { shape, why, hook: h[1], hookWhy: h[2], extras, always: ['the triple hook (context, lean, snapback) in the first 4 s', 'Chekhov\'s gun: every [PLANT] gets its [PAYOFF] (--story)', 'the always story rules: stakes, open loops, want and agency, one feeling', 'but and therefore between beats, never "and then"', 'rhythm: long, short, long, short (--check)', 'value inside 5 seconds', 'no AI-sounding lines (humanize.mjs)'] };
}
if (has('pick')) {
  const idea = opt('pick'), secs = +opt('seconds', 60);
  if (typeof idea !== 'string') { console.error('Say the idea: node scripts/script.mjs --pick "why ships float" --seconds 60'); process.exit(1); }
  const p = pickTechniques(idea, secs);
  console.log(`PICKED FOR "${idea}" (${secs} s)\n- Shape: ${p.shape} (${p.why}). Beats: node scripts/script.mjs --method ${p.shape} --seconds ${secs}\n- Hook: ${p.hook} (${p.hookWhy}), inside the triple hook`);
  for (const e of p.extras) console.log('- Also: ' + e);
  console.log('Always on, every script:\n' + p.always.map(a => '  - ' + a).join('\n') + '\nWrite the picks in the script notes (Shape, Hook, Also). The maker can swap any of them; say why in one line.');
  process.exit(0);
}

if (has('list') || (!has('method') && !has('check'))) {
  console.log('Methods (use the id with --method):\n');
  for (const [id, m] of Object.entries(M.methods)) console.log(`${id.padEnd(16)} ${m.name}  [${m.level}]\n${' '.repeat(17)}${m.for}`);
  console.log('\nEvery method opens with the triple hook unless you add --no-hook.');
  process.exit(0);
}

if (has('method')) {
  const id = opt('method'), m = M.methods[id];
  if (!m) { console.error(`No method "${id}". Run --list.`); process.exit(1); }
  const secs = +opt('seconds', 60);
  const rows = [];
  let t = 0;
  const add = (name, dur, what) => { rows.push([t, dur, name, what]); t += dur; };
  if (!has('no-hook')) {
    const h = Math.min(30, Math.max(5, secs * 0.1));
    for (const [n, f, w] of M.hook.beats) add(n, h * f, w);
  }
  const body = secs - t;
  if (m.loop) {
    const endS = body * m.endShare, loops = Math.max(1, Math.round((body - endS) / m.loopSeconds));
    const each = (body - endS) / loops;
    for (let i = 1; i <= loops; i++) for (const [n, f, w] of m.loop) add(`${n} ${i}`, each * f, i === 1 ? w : '');
    for (const [n, f, w] of m.end) add(n, endS * f, w);
  } else for (const [n, f, w] of m.beats) add(n, body * f, w);
  console.log(`${m.name}, ${secs} seconds, about ${Math.round(secs * pace)} words at ${pace} words a second\n`);
  for (const [s, d, n, w] of rows) console.log(`[${clock(s)}] ${n.padEnd(20)} ${String(Math.max(1, Math.round(d * pace))).padStart(4)} words${w ? '  ' + w : ''}`);
  console.log('\nWrite each line as SEE (picture) and HEAR (words). Label lines with [Beat] so --check can read them.\nChekhov\'s gun: plant every set-up in the first half ([PLANT: x]) and pay it off later ([PAYOFF: x]); cut any detail that goes nowhere.');
  process.exit(0);
}

// --check
const file = opt('check');
if (!fs.existsSync(file)) { console.error(`No file ${file}`); process.exit(1); }
const raw = fs.readFileSync(file, 'utf8');
// spoken text: HEAR lines if any, otherwise every line that is not SEE, TEXT, a heading or a name in capitals
const lines = raw.split(/\r?\n/);
const hear = lines.filter(l => /\bHEAR:/i.test(l)).map(l => l.replace(/.*\bHEAR:\s*/i, ''));
const spoken = (hear.length ? hear : lines.filter(l => l.trim() && !/^\s*(SEE|TEXT|#)/i.test(l) && !/^\s*[A-Z][A-Z .,'()0-9-]+$/.test(l.trim())))
  .map(l => l.replace(/\[[^\]]*\]/g, '').replace(/\b(SEE|TEXT):.*$/i, '').replace(/["“”]/g, '').trim()).filter(Boolean).join(' ');
const words = spoken.split(/\s+/).filter(w => /[a-z0-9]/i.test(w));
const sentences = spoken.split(/(?<=[.!?])\s+/).map(s => s.trim()).filter(s => /[a-z0-9]/i.test(s));
const syl = w => { w = w.toLowerCase().replace(/[^a-z]/g, ''); if (!w) return 0; if (w.length <= 3) return 1; w = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, ''); return Math.max(1, (w.match(/[aeiouy]{1,2}/g) || []).length); };
const sy = words.reduce((a, w) => a + syl(w), 0);
const grade = 0.39 * (words.length / Math.max(1, sentences.length)) + 11.8 * (sy / Math.max(1, words.length)) - 15.59;
const out = [], warn = m => out.push('! ' + m), ok = m => out.push('  ' + m);
const storyFails = [], story = m => { storyFails.push(m); warn(m); }; // the story rules (guides/script.md): --story exits 2 on these alone
const secs = opt('seconds') ? +opt('seconds') : 0, need = words.length / pace;
ok(`${words.length} words, ${sentences.length} sentences, about ${Math.round(need)} seconds at ${pace} words a second`);
if (secs) { const d = need - secs; if (Math.abs(d) > secs * 0.1) warn(`${d > 0 ? 'Too long' : 'Short'} for ${secs} seconds by about ${Math.abs(Math.round(d))} seconds (${Math.abs(Math.round(d * pace))} words). ${d > 0 ? 'Cut.' : 'Leave gaps for pictures, or add a beat.'}`); else ok(`Fits ${secs} seconds.`); }
const beforeHook = out.length;
const first = sentences[0] || '';
if (first.split(/\s+/).length > 14) warn(`First sentence has ${first.split(/\s+/).length} words. Keep the hook under 14.`);
if (/^(hi|hey|hello|welcome|so,? today|in this video|today (i|we))/i.test(first)) warn('The video opens with a greeting or "in this video". Open with the topic and the lean.');
const hookFailed = out.slice(beforeHook).some(line => line.startsWith('!'));
const topic = opt('topic');
if (typeof topic === 'string') {
  const half = first.split(/\s+/).slice(0, Math.max(6, Math.ceil(first.split(/\s+/).length / 2))).join(' ');
  if (half.toLowerCase().includes(topic.toLowerCase())) ok(`Topic "${topic}" is in the first half of the first sentence.`);
  else warn(`Topic "${topic}" is not in the first half of the first sentence. Say what it is about at once.`);
}
const long = sentences.filter(s => s.split(/\s+/).length > 20);
if (long.length) { warn(`${long.length} sentences over 20 words. Split them:`); for (const s of long.slice(0, 5)) out.push('    ' + s.slice(0, 110) + (s.length > 110 ? '...' : '')); }
if (sentences.length >= 4) { // rhythm (guides/script.md, "Rhythm"): long, short, long, short; a short line has 5 words or fewer
  const shape = sentences.map(s => { const k = s.split(/\s+/).filter(w => /[a-z0-9]/i.test(w)).length; return k <= 5 ? 'S' : k >= 10 ? 'L' : 'M'; }).join('');
  const flat = [...shape.matchAll(/[LM]{4,}/g)], chop = [...shape.matchAll(/S{4,}/g)];
  ok(`Rhythm ${shape.length > 48 ? shape.slice(0, 48) + '...' : shape} (S = 5 words or fewer, M = 6 to 9, L = 10 or more)`);
  if (flat.length) warn(`Flat rhythm: ${flat.length} run${flat.length > 1 ? 's' : ''} of 4 or more sentences with no short one, the first from sentence ${flat[0].index + 1} ("${sentences[flat[0].index].slice(0, 60)}"). Put a line of 5 words or fewer between them: long, short, long, short.`);
  if (chop.length) warn(`Choppy: 4 or more short sentences in a row from sentence ${chop[0].index + 1}. Join two, or let a longer one breathe.`);
}
(grade > 9 ? warn : ok)(`Reading level about school year ${Math.max(1, Math.round(grade))}${grade > 9 ? '. Aim for 6 to 8: shorter words and sentences.' : '.'}`);
const low = ' ' + spoken.toLowerCase().replace(/[’]/g, "'") + ' ';
const found = M.slop.filter(p => low.includes(p));
if (found.length) warn(`Chatbot phrases: ${found.join('; ')}. Say it the way you would to a friend.`); else ok('No chatbot phrases found.');
{ // the humanizer's 23 patterns (guides/humanize.md); the maker's voice.md beside the script overrides a habit it shares
  const vf = path.join(path.dirname(file), 'voice.md'), H = humanTells(raw, { kind: 'script', sample: fs.existsSync(vf) ? fs.readFileSync(vf, 'utf8') : '' }), V = humanVerdict(H, 'script');
  if (V.rewrite) warn(`AI-sounding lines (${V.act.length}): ${V.act.slice(0, 4).map(t => `line ${t.line} "${t.quote}" (${t.name})`).join('; ')}. Rewrite them: node scripts/humanize.mjs check ${file}, then guides/humanize.md.`);
  else ok('No AI-sounding lines (humanize.mjs).');
}
const andThen = (low.match(/\band then\b/g) || []).length;
if (andThen > 1) warn(`"and then" ${andThen} times. Join beats with "but" or "therefore".`);
const dash = (raw.match(/—/g) || []).length;
if (dash > 2) warn(`${dash} long dashes. Spoken scripts read better with full stops.`);
const vague = ['massive', 'countless', 'huge amount', 'a lot of', 'many people', 'very', 'really', 'incredibly', 'literally'].filter(v => low.includes(' ' + v + ' '));
if (vague.length) warn(`Vague words: ${vague.join(', ')}. Use a number or an exact word.`);
const rq = sentences.filter(s => s.endsWith('?')).length;
if (rq > Math.max(3, sentences.length / 5)) warn(`${rq} questions. Too many asked and answered at once sounds like a chatbot.`);
if (/(thanks for watching|see you (next time|in the next)|that's (it|all) for)/i.test(sentences.slice(-2).join(' '))) warn('Ends with a goodbye. End on the payoff and one line pointing to the next video.');
const lens = sentences.map(s => s.split(/\s+/).length), mean = lens.reduce((a, b) => a + b, 0) / Math.max(1, lens.length);
const sd = Math.sqrt(lens.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, lens.length));
if (lens.length > 6 && sd < 2.5) warn('Every sentence is about the same length. Mix very short ones with longer ones.');
// Chekhov's gun: every [PLANT: x] needs a later [PAYOFF: x], and every payoff an earlier plant (guides/script.md)
// A mark that names an earlier episode ([PAYOFF: ep1 hook], [USES: ep1 who / fact]) is a thread between episodes: series.mjs threads checks it against that episode's script.
const SERIES_REF = /^ep(?:isode)?\s*\d+[\s:,]/i, seriesRefs = [...raw.matchAll(/\[(?:PAYOFF|USES):\s*([^\]]+)\]/gi)].map(m => m[1].trim()).filter(k => SERIES_REF.test(k));
if (seriesRefs.length) ok(`${seriesRefs.length} mark${seriesRefs.length === 1 ? ' points' : 's point'} at earlier episodes (${seriesRefs.join(', ')}): node scripts/series.mjs threads <series folder> checks ${seriesRefs.length === 1 ? 'it' : 'them'}.`);
// an episode's script inside a series folder (series.json one to three folders up): the threads check runs by itself
{ let sd = path.dirname(path.resolve(file)), hit = ''; for (let i = 0; i < 4 && !hit; i++) { if (fs.existsSync(path.join(sd, 'series.json'))) hit = sd; else sd = path.dirname(sd); }
  if (hit) { const { spawnSync } = await import('node:child_process'), t = spawnSync(process.execPath, [path.join(path.dirname(fileURLToPath(import.meta.url)), 'series.mjs'), 'threads', hit], { encoding: 'utf8' }), ls = (t.stdout || '').trim().split('\n');
    if (t.status === 2) { warn('Between episodes (series.mjs threads): ' + ls[0]); for (const l of ls.slice(1)) if (/\S/.test(l) && !/^\s*owed:/.test(l)) warn('  ' + l.trim()); } else if (/^Threads: (\d|off)/.test(ls[0] || '')) ok('Between episodes (series.mjs threads): ' + ls[0]); } }
const marks = [...raw.matchAll(/\[(PLANT|PAYOFF):\s*([^\]]+)\]/gi)].filter(m => !SERIES_REF.test(m[2].trim())).map(m => ({ kind: m[1].toUpperCase(), key: m[2].trim().toLowerCase(), at: m.index, line: raw.slice(0, m.index).split('\n').length }));
const plants = marks.filter(m => m.kind === 'PLANT'), payoffs = marks.filter(m => m.kind === 'PAYOFF');
if (!marks.length) { if (words.length >= 60) story("No [PLANT: x] / [PAYOFF: x] marks. Mark each set-up and where it pays off (Chekhov's gun), so nothing is left hanging or comes from nowhere."); }
else {
  const loose = plants.filter(p => !payoffs.some(q => q.key === p.key && q.line > p.line)), sudden = payoffs.filter(q => !plants.some(p => p.key === q.key && p.line < q.line));
  if (loose.length) story(`Planted but never paid off: ${[...new Set(loose.map(p => p.key))].join(', ')}. Pay it off on a later line, or cut it.`);
  if (sudden.length) story(`Paid off but never planted earlier: ${[...new Set(sudden.map(q => q.key))].join(', ')}. Show it early, small, in passing.`);
  if (!loose.length && !sudden.length) ok(`${plants.length} set-up${plants.length === 1 ? "" : "s"}, all paid off on a later line.`);
}
// Story logic (guides/script.md, "Story logic marks"), each only when its marks are used. Idea from raea's story check (Shane Murphy), written again.
{
  const mk = kind => [...raw.matchAll(new RegExp(`\\[${kind}:\\s*([^\\]]+)\\]`, 'gi'))].filter(m => !SERIES_REF.test(m[1].trim())).map(m => ({ key: m[1].trim().toLowerCase().replace(/\s*\/\s*/g, ' / '), line: raw.slice(0, m.index).split('\n').length }));
  const before = (list, x) => list.some(y => y.key === x.key && y.line <= x.line), names = l => [...new Set(l.map(x => x.key))].join(', ');
  const learns = mk('LEARNS'), uses = mk('USES'), claims = mk('CLAIM'), proofs = mk('PROOF'), events = mk('EVENT'), causes = mk('BECAUSE'), turns = mk('TURN');
  const early = uses.filter(u => !before(learns, u)); // a character acts on a fact they cannot know yet
  if (early.length) story(`Acts on what they cannot know yet: ${names(early)}. Show them learn it ([LEARNS: who / fact]) on that line or before.`);
  const bare = claims.filter(c => !before(proofs, c)); // a claim made before its proof is on screen
  if (bare.length) story(`Claimed before it is shown: ${names(bare)}. Put the [PROOF] on that line or before, or drop the claim.`);
  const ahead = causes.filter(c => events.some(e => e.key === c.key) && !before(events, c)), none = causes.filter(c => !events.some(e => e.key === c.key));
  if (ahead.length) story(`The cause comes after what it causes: ${names(ahead)}. Show the [EVENT] first.`);
  if (none.length) story(`A [BECAUSE] names an event never shown: ${names(none)}. Add the [EVENT: x], or name another.`);
  const lastEvent = Math.max(0, ...events.map(e => e.line)), idle = events.filter(e => e.line < lastEvent && !causes.some(c => c.key === e.key && c.line >= e.line));
  if (idle.length) warn(`Leads nowhere: nothing later happens [BECAUSE] of ${names(idle)}. Let something follow from it, or cut it.`);
  if (turns.length) { // every beat (a block between blank lines) has to change something
    let at = 0; const blocks = raw.split(/\r?\n\s*\r?\n/).map(b => { const s = at + 1; at += b.split('\n').length + 1; return { b, s }; }).filter(x => x.b.replace(/\[[^\]]*\]/g, '').trim());
    const flat = blocks.filter(x => !/\[TURN:/i.test(x.b));
    if (flat.length) story(`${flat.length} beat${flat.length > 1 ? 's change' : ' changes'} nothing (no [TURN: from > to]), the first at line ${flat[0].s}. Give it a turn, or cut it.`);
  }
  const used = [learns, uses, claims, proofs, events, causes, turns].some(l => l.length);
  if (used && !early.length && !bare.length && !ahead.length && !none.length) ok('Story logic holds: no one acts on what they cannot know, no claim before its proof, every cause before its effect.');
}
// Open and close loops (guides/script.md, "Open and close loops"): every [OPEN: x] is closed later by a [CLOSE: x], and every
// close but the last line's reopens something on the same or the next line, or the chain breaks and the viewer leaves there.
const loops = [...raw.matchAll(/\[(OPEN|CLOSE):\s*([^\]]+)\]/gi)].map(m => ({ at: m.index, kind: m[1].toUpperCase(), key: m[2].trim().toLowerCase(), line: raw.slice(0, m.index).split('\n').length }));
let loopResult;
if (loops.length) {
  const opens = loops.filter(l => l.kind === 'OPEN'), closes = loops.filter(l => l.kind === 'CLOSE'), lastLine = Math.max(...loops.map(l => l.line));
  const hanging = [], early = [];
  for (const marker of loops) {
    if (marker.kind === 'OPEN') hanging.push(marker);
    else {
      const index = hanging.findIndex(o => o.key === marker.key);
      if (index < 0) early.push(marker);
      else hanging.splice(index, 1);
    }
  }
  const breaks = closes.filter(c => c.line < lastLine && !opens.some(o => o.at > c.at && o.line <= c.line + 1));
  if (hanging.length) story(`Opened but never closed: ${hanging.map(o => o.key).join(', ')}. Answer each question you open, or the viewer feels cheated.`);
  if (early.length) story(`Closed but never opened: ${early.map(c => c.key).join(', ')}. Open the question first.`);
  if (breaks.length) story(`The loop chain breaks after: ${breaks.map(c => c.key).join(', ')}. The answer must open the next "wait, what?" on the same or the next line.`);
  loopResult = { opened:opens.length, closed:closes.length, passed:!hanging.length && !early.length && !breaks.length };
  if (!hanging.length && !early.length && !breaks.length) ok(`${opens.length} loop${opens.length === 1 ? '' : 's'}, each answered, each answer opening the next.`);
}
// No info-dumps: characters never tell each other what both already know
if (/\bas (you|we) (both )?know\b/i.test(spoken)) story('"As you know..." is an info-dump: characters telling each other what both know. Show the fact in a picture or through conflict.');
// Bookend: the ending echoes the opening (guides/script.md, "Four more story rules")
if (words.length >= 60 && sentences.length >= 4) {
  const STOP = new Set('that this with from they them their there what when where which while would could should about into your have been were will just than then only also very really because these those some more most other over after before still never every being here like make made says said'.split(' '));
  const keys = ss => new Set((ss.join(' ').toLowerCase().match(/[a-z']{4,}/g) || []).filter(w => !STOP.has(w)).map(w => w.replace(/(ing|ed|es|s)$/, '')));
  const open = keys(sentences.slice(0, 2)), shared = [...keys(sentences.slice(-2))].filter(w => open.has(w));
  if (shared.length) ok(`The ending echoes the opening (${shared.slice(0, 3).join(', ')}).`);
  else story('The ending shares nothing with the opening. Bookend it: bring back the first picture, object or question, now changed.');
  if (/\b(it was (all )?(just )?a dream|(then )?(he|she|i|they) woke up)\b/i.test(sentences.slice(-3).join(' '))) story('The ending is "it was all a dream": it cancels the story, so nothing mattered. End on a real change.');
  // Ticking clock: a note, not a fail; not every story has a deadline
  // Show, don't tell: a note when feelings are named instead of shown
  const told = spoken.match(/\b(felt|feels?|was|were|is|became|got)\s+(so\s+|very\s+)?(sad|happy|angry|scared|afraid|nervous|excited|terrified|lonely|jealous|anxious|furious|heartbroken|desperate|devastated)\b/gi) || [];
  if (told.length) ok(`Note: feelings named, not shown: ${[...new Set(told.map(t => t.toLowerCase()))].slice(0, 3).join('; ')}. Show it in a picture or an action instead.`);
  if (!/\b(before|until|deadline|countdown|running out|time left|left to|tonight|midnight|dawn|tomorrow|\d+\s*(seconds?|minutes?|hours?|days?|weeks?|months?|years?))\b/i.test(spoken)) ok('Note: no time limit said. If the story has one, say it early (a ticking clock).');
}
const slots = raw.match(/\[YOU:[^\]]*\]/gi) || [];
if (slots.length) warn(`${slots.length} [YOU: ...] left open. Only the maker can answer these: ${slots.slice(0, 3).join(' ')}`);
const rawFile = typeof opt('raw') === 'string' ? opt('raw') : path.join(path.dirname(file), 'raw.md');
if (fs.existsSync(rawFile)) {
  const tri = s => { const w = s.toLowerCase().replace(/[’]/g, "'").match(/[a-z0-9']+/g) || []; const t = new Set(); for (let i = 0; i + 2 < w.length; i++) t.add(w[i] + ' ' + w[i + 1] + ' ' + w[i + 2]); return t; };
  const mine = tri(fs.readFileSync(rawFile, 'utf8')), ours = [...tri(spoken)], share = ours.length ? ours.filter(t => mine.has(t)).length / ours.length : 0;
  (share < 0.15 ? warn : ok)(`About ${Math.round(share * 100)}% of the script is in the maker's own words (${path.basename(rawFile)})${share < 0.15 ? '. It reads like the model, not them: put their phrases, stories and opinions back in.' : '.'}`);
} else warn("No raw.md from the maker (their notes or a voice memo transcript). A script with nothing of theirs in it is a draft, not the script.");
if (writer) {
  out.push('', 'Writer: ' + writer.name);
  const last = sentences.slice(-2).join(' '), lw = words.map(w => w.toLowerCase().replace(/[^a-z'-]/g, ''));
  const count = re => (spoken.match(re) || []).length;
  const T = {
    'late-start': () => /^(hi|hey|hello|welcome|so,? today|in this video|today (i|we)|once upon a time|let me tell you|have you ever wondered|before we (start|begin)|first,? let'?s)/i.test(first) ? 'The opening warms up. Cut to where something is already happening.' : null,
    abstract: () => { const W = ['beautiful','amazing','incredible','wonderful','terrible','horrible','sad','happy','scary','interesting','fascinating','stunning','emotional','heartbreaking','awesome','nice','great']; const f = lw.filter(w => W.includes(w)); return f.length > 2 ? f.length + ' named feelings or judgments (' + [...new Set(f)].join(', ') + '). Show the detail that makes us feel it.' : null; },
    'no-moral': () => /(the (lesson|moral|takeaway)|so remember|in conclusion|this (teaches|shows) us|we (should|must) all|never forget that)/i.test(last) ? 'The ending explains its meaning. Stop on the image or the event.' : null,
    'short-sentences': () => mean > 15 ? 'Sentences average ' + mean.toFixed(1) + ' words. Bring it under 15.' : null,
    adverbs: () => { const ok = ['only','early','family','really','likely','daily','holy','ugly','lonely','friendly','lovely','reply','fly','july','italy','supply','apply','belly','rely','ally','silly','jelly','bully','early','oily','hilly','chilly','curly','elderly','monthly','weekly','yearly']; const f = lw.filter(w => w.length > 4 && w.endsWith('ly') && !ok.includes(w)); return f.length / Math.max(1, lw.length) > 0.02 ? f.length + ' adverbs (' + [...new Set(f)].slice(0, 6).join(', ') + '). Find the stronger verb.' : null; },
    passive: () => { const n = count(/\b(is|are|was|were|be|been|being)\s+(\w+ed|\w+en)\b/gi); return n > 2 ? n + ' passive phrases. Say who did it.' : null; },
    cliche: () => { const L = ['at the end of the day','game changer','game-changer','think outside the box','only time will tell','in the blink of an eye','the tip of the iceberg','a perfect storm','needle in a haystack','against all odds','last but not least','push the envelope','light at the end of the tunnel','stood the test of time','paradigm shift','rabbit hole','buckle up','little did they know']; const f = L.filter(c => spoken.toLowerCase().includes(c)); return f.length ? 'Worn phrases: ' + f.join('; ') + '.' : null; },
    filler: () => { const F = ['very','really','just','actually','basically','literally','quite','rather','somewhat','totally','simply']; const f = lw.filter(w => F.includes(w)); return f.length / Math.max(1, lw.length) > 0.01 ? f.length + ' filler words (' + [...new Set(f)].join(', ') + '). Cut them.' : null; },
    'long-words': () => { const f = words.filter(w => syl(w) >= 4 && w.replace(/[^a-z]/gi, '').length >= 10); return f.length / Math.max(1, words.length) > 0.05 ? f.length + ' words of four syllables or more (' + [...new Set(f.map(w => w.toLowerCase().replace(/[^a-z]/g, '')))].slice(0, 6).join(', ') + '). Use the short word.' : null; },
    exclaim: () => { const n = count(/!/g); return n > 1 ? n + ' exclamation marks. Let the words carry it.' : null; },
    suddenly: () => /\b(suddenly|all of a sudden|all hell broke loose)\b/i.test(spoken) ? '"Suddenly" found. Just show the thing happening.' : null,
    'weather-open': () => /\b(rain|raining|sun|sunny|wind|windy|snow|storm|weather|cloud|cloudy|fog)\b/i.test(first) ? 'Opens with the weather. Open with a person or an event.' : null,
    vary: () => lens.length > 6 && sd < 3 ? 'Sentence lengths barely change. Put short against long.' : null,
  };
  for (const r of writer.rules) {
    if (!r.test) { out.push('  eye: ' + r.rule); continue; }
    if (r.test === 'plants') { out.push('  ' + writer.name + ': set-ups and payoffs are checked above for every script (Chekhov\'s gun).'); continue; }
    const m = T[r.test](); (m ? warn : ok)(m ? writer.name + ': ' + m : writer.name + ' passes: ' + r.rule);
  }
}
if (has('studio-json')) {
  console.log(JSON.stringify({ hook:first ? !hookFailed : undefined, loops:loopResult, structure:words.length ? !storyFails.length : undefined }));
  process.exit(0);
}
console.log(out.join('\n'));
const todo = out.filter(l => l.startsWith('!')).length;
console.log(todo ? `\n${todo} things to fix. Then read it aloud with a timer.` : '\nNothing to fix. Read it aloud with a timer.');
process.exitCode = todo ? 1 : 0; // a warning is a fail: the script is not ready while any line above starts with !
if (has('story')) process.exitCode = storyFails.length ? 2 : 0; // the stage and the watchdog block on the story rules only
