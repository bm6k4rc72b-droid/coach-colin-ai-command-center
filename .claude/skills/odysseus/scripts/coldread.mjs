#!/usr/bin/env node
// The cold read: a stranger reads the script with no context before anything is built, and says where they got lost or bored.
// The cheapest test there is, and it catches the most expensive mistakes.
//   node scripts/coldread.mjs brief script.txt [--out coldread/brief.md]     the brief for a fresh reader (a subagent with nothing else loaded)
//   node scripts/coldread.mjs check script.txt [--answers coldread/answers.md] [--promise "..."]
//       refuses: no answers, answers older than the script, a reader lost in the first 15 seconds, more than two lost moments,
//       a retell that misses the promise, or a question left blank
//   node scripts/coldread.mjs panel options.txt [--audience "people who camp"] [--viewers 5] [--out panel]
//       a panel of five different viewers for 2 to 8 titles, thumbnail lines, hooks or pictures (one per line): one brief per
//       viewer, the options in another order for each, every brief for its own fresh subagent
//   node scripts/coldread.mjs panelcheck options.txt     the vote: refuses a missing viewer, two answers in the same words, and a
//       split vote; an option two viewers call misleading cannot win (the title promises only what the film delivers)
//   node scripts/coldread.mjs test
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';

const [cmd, file, ...rest] = process.argv.slice(2), opt = k => { const i = rest.indexOf('--' + k); return i < 0 ? null : rest[i + 1]; };
const usage = () => { console.log('node scripts/coldread.mjs brief script.txt [--out coldread/brief.md] | check script.txt [--answers coldread/answers.md] [--promise "..."] | panel options.txt [--audience "..."] | panelcheck options.txt | test'); process.exit(1); };
// ---- the viewer panel: five different strangers choose between titles, thumbnail lines or pictures before anything is posted
// (ideas: claude-persona, ai-marketing-panel, fireworks-design; own code). One reader is a cold read; five who disagree are a vote.
const POOL = [
  ['the commuter', 'You are on a bus with one thumb free and the sound off. You give a video one second. You tap what is clear at a glance and skip what makes you work.'],
  ['the expert', 'You know this subject well, from work or years of interest. You tap what promises something you do not already know, and you distrust big claims.'],
  ['the newcomer', 'You have never looked into this subject. Words from inside it mean nothing to you. You tap what you understand at once and what touches your own life.'],
  ['the skeptic', 'You have been fooled by clickbait before and you resent it. You look for the catch in every title, and you reward one that says exactly what it will show.'],
  ['the teenager', 'You are 16 and have seen ten thousand videos. You tap what feels new or funny, and you skip anything that sounds like school or an advert.'],
  ['the second-language reader', 'English is your second language. Idioms, puns and slang slow you down or lose you. You tap plain words and things you can picture.'],
  ['the late-night scroller', 'It is 1 am and you are tired. You want something that pulls you in without effort, and a title that needs thinking loses you.'],
  ['the regular', 'You watch this kind of channel every week. You have seen the usual titles a hundred times, and you tap the one that does not sound like the others.'],
];
const viewers = (n, audience) => POOL.slice(0, Math.max(2, Math.min(POOL.length, n))).map(([who, text]) => ({ who, text: text + (audience ? ' You are also one of the people this video is for: ' + audience + '.' : '') }));
const LET = 'ABCDEFGH', letter = v => ((String(v || '').split('|')[0].match(/\b([A-H])\b/i) || [])[1] || '').toUpperCase(), letters = v => /^\s*none\b/i.test(String(v || '')) ? [] : [...new Set((String(v || '').split('|')[0].match(/\b[A-H]\b/gi) || []).map(x => x.toUpperCase()))];
// options: the lines voted on; answers: one { TAP, SECOND, NEVER, MISLEADING, EXPECT } per viewer, letters in the options' own order.
// A tap is 2 points, a second choice 1. An option two viewers call misleading cannot win. The winner needs 3 of 5 taps or a 3-point lead.
function tally(options, answers, want = 5) {
  const problems = [], notes = [], rows = options.map((text, i) => ({ i, text, taps: 0, seconds: 0, score: 0, misleading: [], never: 0 }));
  if (answers.length < want) problems.push('only ' + answers.length + ' of ' + want + ' viewers answered: a panel with viewers missing is not a panel');
  const seen = new Map();
  answers.forEach((a, v) => {
    const key = JSON.stringify(['TAP', 'SECOND', 'NEVER', 'MISLEADING', 'EXPECT'].map(k => String(a[k] || '').toLowerCase().replace(/\s+/g, ' ').trim()));
    if (seen.has(key)) problems.push('viewers ' + (seen.get(key) + 1) + ' and ' + (v + 1) + ' answered in the same words: that is one viewer, not two (each brief goes to its own fresh reader)'); else seen.set(key, v);
    const t = LET.indexOf(letter(a.TAP)), s2 = LET.indexOf(letter(a.SECOND));
    if (t < 0 || t >= options.length || !letter(a.TAP)) { problems.push('viewer ' + (v + 1) + ' named no option to tap ("' + String(a.TAP || '').slice(0, 40) + '")'); return; }
    rows[t].taps++; rows[t].score += 2; if (s2 >= 0 && s2 < options.length && s2 !== t && letter(a.SECOND)) { rows[s2].seconds++; rows[s2].score++; }
    for (const L of letters(a.MISLEADING)) { const m = LET.indexOf(L); if (m < options.length) rows[m].misleading.push(v + 1); }
    for (const L of letters(a.NEVER)) { const m = LET.indexOf(L); if (m < options.length) rows[m].never++; }
  });
  for (const r of rows) if (r.misleading.length >= 2) notes.push(LET[r.i] + ' "' + r.text.slice(0, 60) + '" promises more than the film can show, say viewers ' + r.misleading.join(' and ') + ': it cannot win, however many tap it');
  const fit = rows.filter(r => r.misleading.length < 2).sort((a, b) => b.score - a.score || b.taps - a.taps), top = fit[0], next = fit[1];
  let winner = null;
  if (!problems.length) { if (top && (top.taps >= 3 || top.score - (next ? next.score : 0) >= 3)) winner = top.i; else problems.push('no clear winner: ' + (top ? LET[top.i] + ' leads with ' + top.taps + ' tap' + (top.taps === 1 ? '' : 's') + ' and ' + top.score + ' points' + (next ? ', ' + LET[next.i] + ' has ' + next.score : '') : 'every option was called misleading') + '. Write new options from what the viewers said they expected, and ask a fresh panel'); }
  return { rows, problems, notes, winner };
}
if (cmd === 'test') {
  const ok = (c, t) => { if (!c) { console.error('coldread self-test failed: ' + t); process.exit(1); } };
  const opts = ['Your lantern is lying to you', 'Lantern battery test', 'This lantern will change your life forever'];
  const V = (tap, second, mis = 'none', why = 'because') => ({ TAP: tap + ' | ' + why, SECOND: second, NEVER: 'none', MISLEADING: mis, EXPECT: 'a lantern timed against its box, by ' + why });
  const good = tally(opts, [V('A', 'B', 'none', 'it accuses me'), V('A', 'C', 'none', 'I own one'), V('A', 'B', 'none', 'short'), V('B', 'A', 'none', 'I like tests'), V('A', 'B', 'none', 'curious')]);
  ok(good.problems.length === 0 && good.winner === 0 && good.rows[0].taps === 4, 'good case: four of five viewers tap the same title, nobody calls it misleading, it wins');
  const mis = tally(opts, [V('C', 'A', 'C', 'big promise'), V('C', 'A', 'C', 'wow'), V('C', 'B', 'none', 'life'), V('C', 'A', 'none', 'forever'), V('A', 'C', 'none', 'lying')]);
  ok(mis.winner === 0 && mis.notes.some(p => /promises more than/.test(p)), 'planted fault: the most tapped title cannot win when two viewers say it promises more than the film can show');
  const split = tally(opts, [V('A', 'B', 'none', '1'), V('B', 'A', 'none', '2'), V('C', 'A', 'none', '3'), V('B', 'C', 'none', '4'), V('A', 'C', 'none', '5')]);
  ok(split.winner === null && split.problems.some(p => /no clear winner/.test(p)), 'planted fault: a split panel has no winner');
  ok(tally(opts, [V('A', 'B'), V('A', 'B'), V('A', 'B'), V('A', 'B'), V('A', 'B')]).problems.some(p => /same words/.test(p)), 'planted fault: five identical answers are one viewer, not five');
  ok(tally(opts, [V('A', 'B', 'none', 'x'), V('A', 'B', 'none', 'y')]).problems.some(p => /2 of 5/.test(p)), 'a panel with viewers missing is not a panel');
  ok(tally(opts, [V('Z', 'B', 'none', '1'), V('A', 'A', 'none', '2'), V('A', 'B', 'none', '3'), V('A', 'B', 'none', '4'), V('A', 'B', 'none', '5')]).problems.some(p => /viewer 1/.test(p)), 'an answer that names no option is said');
  const five = viewers(5, 'people who camp'), ids = new Set(five.map(v => v.who));
  ok(five.length === 5 && ids.size === 5 && five.every(v => /people who camp/.test(v.text)), 'five different viewers, each inside the audience');
  console.log('coldread self-test: ok'); process.exit(0);
}
if (!cmd || !file || !fs.existsSync(file)) usage();
const Q = ['LOST: the seconds where you did not know what was going on, or why (timestamps from the [m:ss] marks; "none" if none)', 'BORED: the seconds where you would have swiped away, and why', 'PROMISE: what the first ten seconds promised you, in your words', 'PAID: did the ending pay that promise? yes or no, and what you got', 'RETELL: the whole video in three lines, as you would tell a friend', 'LEARNED: one thing you did not know before', 'DOUBT: one claim you did not believe', 'ASK: the question you still have at the end'];
const dir = path.dirname(file), words = fs.statSync(file).isDirectory() ? '' : fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(l => /^\s*HEAR:|^\[/.test(l)).map(l => l.replace(/\bSHOT:.*$/i, '').replace(/\bAT:.*$/i, '')).join('\n');

if (cmd === 'panel') {
  const isDir = fs.statSync(file).isDirectory(); if (isDir) usage();
  const out = opt('out') || path.join(dir, 'panel'), n = Math.max(5, Math.min(8, +(opt('viewers') || 5))), audience = opt('audience') || '';
  const options = fs.readFileSync(file, 'utf8').split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith('#'));
  if (options.length < 2 || options.length > 8) { console.log('The panel chooses between 2 to 8 options, one per line (titles, thumbnail words, hooks, or the paths of pictures). ' + file + ' has ' + options.length + '.'); process.exit(1); }
  fs.mkdirSync(out, { recursive: true });
  const vs = viewers(n, audience).map((v, i) => { const order = options.map((_, k) => k); for (let k = order.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [order[k], order[j]] = [order[j], order[k]]; } // each viewer sees another order, so no option wins by being first
    const show = k => { const p = path.resolve(dir, options[k]); return /\.(png|jpe?g|webp)$/i.test(options[k]) && fs.existsSync(p) ? '(a picture: open ' + p + ' and look at it as a thumbnail, small)' : options[k]; };
    const L = ['# Viewer ' + (i + 1) + ': ' + v.who, '', v.text, '', 'You know nothing about the maker or the channel; read nothing else. You are scrolling, and these ' + options.length + ' appear, each for a different video. Answer as this viewer, bluntly.', '', ...order.map((k, j) => '- ' + LET[j] + ': ' + show(k)), '', '## Answer these, every one',
      '- TAP: the letter you would tap first | why, in your own words', '- SECOND: the letter you would tap next, or none', '- NEVER: a letter you would never tap, or none | why', '- MISLEADING: the letters that promise more than a video could honestly show, or none | why', '- EXPECT: what you expect to see in the first ten seconds of the one you tapped', '',
      'Write the answers to ' + path.join(out, 'viewer-' + (i + 1) + '.answers.md') + ', one line per question starting with its word (TAP:, SECOND:, ...).'];
    fs.writeFileSync(path.join(out, 'viewer-' + (i + 1) + '.md'), L.join('\n') + '\n'); return { who: v.who, order }; });
  fs.writeFileSync(path.join(out, 'key.json'), JSON.stringify({ file: path.resolve(file), options, viewers: vs, at: new Date().toISOString() }, null, 1) + '\n');
  console.log('Wrote ' + n + ' viewer briefs in ' + out + ' (viewer-1.md to viewer-' + n + '.md), each with the options in another order. Give each to its own fresh subagent with nothing else loaded, never one agent for all five. Then: node scripts/coldread.mjs panelcheck ' + file);
  process.exit(0);
}
if (cmd === 'panelcheck') {
  const pd = fs.statSync(file).isDirectory() ? file : opt('out') || path.join(dir, 'panel'), kf = path.join(pd, 'key.json');
  if (!fs.existsSync(kf)) { console.log('REFUSED no panel yet: ' + kf + ' is missing. node scripts/coldread.mjs panel <options.txt>'); process.exit(2); }
  const key = JSON.parse(fs.readFileSync(kf, 'utf8')), ans = [], extra = [];
  if (fs.existsSync(key.file) && fs.statSync(key.file).mtimeMs > fs.statSync(kf).mtimeMs + 1000) extra.push('the options changed after the panel was briefed: a fresh panel reads them');
  key.viewers.forEach((v, i) => { const af = path.join(pd, 'viewer-' + (i + 1) + '.answers.md'); if (!fs.existsSync(af)) return;
    const a = fs.readFileSync(af, 'utf8'), get = k => ((a.match(new RegExp('^\\s*[-*]?\\s*' + k + ':[ \\t]*(.*)$', 'mi')) || [])[1] || '').trim();
    const back = val => { const [head, ...why] = val.split('|'); return [head.replace(/\b([A-H])\b/gi, L => { const j = LET.indexOf(L.toUpperCase()); return j < v.order.length ? LET[v.order[j]] : L; }), ...why].join('|'); }; // the viewer's letters back to the file's own order
    ans.push({ TAP: back(get('TAP')), SECOND: back(get('SECOND')), NEVER: back(get('NEVER')), MISLEADING: back(get('MISLEADING')), EXPECT: get('EXPECT'), who: v.who }); });
  const r = tally(key.options, ans, key.viewers.length); r.problems.unshift(...extra);
  for (const x of [...r.rows].sort((a, b) => b.score - a.score)) console.log(LET[x.i] + '  ' + String(x.score).padStart(2) + ' points  ' + x.taps + ' tap' + (x.taps === 1 ? ' ' : 's') + '  ' + x.seconds + ' second  ' + x.misleading.length + ' misleading  ' + x.never + ' never   ' + x.text.slice(0, 70));
  for (const p of r.notes) console.log('NOTE ' + p); for (const p of r.problems) console.log('REFUSED ' + p);
  const w = r.winner === null ? null : r.rows[r.winner], firstTap = w && ans.find(a => letter(a.TAP) === LET[w.i]);
  fs.writeFileSync(path.join(pd, 'result.json'), JSON.stringify({ winner: w ? w.text : null, rows: r.rows, problems: r.problems, notes: r.notes, at: new Date().toISOString() }, null, 1) + '\n');
  console.log(r.problems.length ? 'Panel: ' + r.problems.length + ' problem' + (r.problems.length > 1 ? 's' : '') + '. No option is chosen on this vote.' : 'Panel: ' + w.taps + ' of ' + ans.length + ' viewers tap "' + w.text + '" first (' + w.score + ' points). They expect: ' + (firstTap ? firstTap.EXPECT.slice(0, 140) : '') + '. The film must show that, or the title changes. The maker still chooses.');
  process.exit(r.problems.length ? 2 : 0);
}
if (cmd === 'brief') {
  const out = opt('out') || path.join(dir, 'coldread', 'brief.md'); fs.mkdirSync(path.dirname(out), { recursive: true });
  const L = ['# Cold read', '', 'You are a viewer who has never heard of this channel or this subject. You know nothing about the maker, the brief or the style; read nothing else. Read the script once, at the speed it would play (about 2.5 words a second), then answer every question below in one or two lines each. Be blunt: you are the viewer who swipes, not a colleague.', '', '## The script', '', '```', words, '```', '', '## Answer these, every one', ...Q.map(q => '- ' + q), '', `Write the answers to ${path.join(path.dirname(out), 'answers.md')}, one line per question starting with its word (LOST:, BORED:, ...).`];
  fs.writeFileSync(out, L.join('\n') + '\n');
  console.log(`Wrote ${out}. Give it to a fresh subagent with nothing else loaded (no brief, no project): the point is the stranger's eyes. Then: node scripts/coldread.mjs check ${file}`);
  process.exit(0);
}

if (cmd === 'check') {
  const af = opt('answers') || path.join(dir, 'coldread', 'answers.md'), P = [];
  if (!fs.existsSync(af)) { console.log(`REFUSED no cold read yet: ${af} is missing. node scripts/coldread.mjs brief ${file}`); process.exit(2); }
  if (fs.statSync(af).mtimeMs < fs.statSync(file).mtimeMs - 1000) P.push('the script changed after the cold read: a fresh reader reads it again');
  const a = fs.readFileSync(af, 'utf8'), get = k => ((a.match(new RegExp('^' + k + ':[ \\t]*(.*)$', 'mi')) || [])[1] || '').trim();
  for (const k of Q.map(q => q.split(':')[0])) if (!get(k)) P.push(`${k} left blank`);
  // a range "0:20-0:26" is one moment (its start), not two
  const secs = s => [...s.matchAll(/(\d+):(\d\d)(?:\s*[-–]\s*\d+:\d\d)?/g)].map(m => +m[1] * 60 + +m[2]).concat([...s.replace(/\d+:\d\d/g, '').matchAll(/(\d+)\s*s\b/g)].map(m => +m[1]));
  const lost = /^none\b/i.test(get('LOST')) ? [] : secs(get('LOST')), bored = /^none\b/i.test(get('BORED')) ? [] : secs(get('BORED'));
  if (lost.some(t => t <= 15)) P.push(`the reader was lost in the first 15 seconds (${get('LOST').slice(0, 80)}): the opening does not set the scene`);
  if (lost.length > 2) P.push(`lost ${lost.length} times (${get('LOST').slice(0, 80)}): at most two`);
  if (bored.some(t => t <= 10)) P.push(`bored inside the first 10 seconds: the hook does not hold`);
  if (/^no\b/i.test(get('PAID'))) P.push(`the ending did not pay the promise: ${get('PAID').slice(0, 100)}`);
  const promise = opt('promise'); if (promise) { const keys = promise.toLowerCase().split(/\W+/).filter(w => w.length > 3), hit = keys.filter(w => get('RETELL').toLowerCase().includes(w) || get('PROMISE').toLowerCase().includes(w)); if (keys.length && hit.length < Math.ceil(keys.length / 2)) P.push(`the reader's retell and promise do not carry the promise "${promise}" (matched ${hit.length} of ${keys.length} words): the video is not saying what the brief thinks it says`); }
  for (const p of P) console.log('REFUSED ' + p);
  console.log(P.length ? `Cold read: ${P.length} problem${P.length > 1 ? 's' : ''}. Fix the script where the reader fell off, then a fresh read.` : `Cold read: the stranger followed it, was not bored early, and the ending paid. Lost at: ${get('LOST')}. Doubt: ${get('DOUBT')}. Ask: ${get('ASK')}`);
  process.exit(P.length ? 2 : 0);
}
usage();
