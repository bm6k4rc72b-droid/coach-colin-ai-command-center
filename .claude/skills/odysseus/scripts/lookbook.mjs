#!/usr/bin/env node
// The lookbook ad: one product photo to a 10 s, 16-setup film for a video model (guides/talking-head-ai.md, "Lookbook ad").
// The timeline is data (lookbook.json) and frozen; the model gets no open decisions, and no fact it was not given with a source.
//   node scripts/lookbook.mjs timeline [lookbook.json]      the shots, their times and sizes
//   node scripts/lookbook.mjs check [lookbook.json]         refuses (exit 2) a timeline that is not 15 hard cuts on the 0.25 s grid
//                                                           of 120 BPM, a 1.25 s hero, a 2.0 s end card, summing to exactly 10.00 s
//   node scripts/lookbook.mjs fits <category>              worn on the body: fits; worn but untried: says so; held or carried: does not fit
//   node scripts/lookbook.mjs dossier <dossier.md> [--max-age-days 1]   the fact gate before any prompt is written:
//        FACT: <claim or material name> | <https source> | <found YYYY-MM-DD>    a source found this session, else refused
//        ON SCREEN: "<exact words>" | <https source, or maker>                   every on-screen word dictated, never left to the model
//        PALETTE: product <tone> | set <tone>, <tone>                            the product is the only mass of its tone
//        STATE: <part> | <state> <from>-<to> | <state> <n> | ...                every shot 1 to 15 has one state (zip, hood): no flicker
//        CATEGORY: <what it is>
//   node scripts/lookbook.mjs test
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const load = f => JSON.parse(fs.readFileSync(f || path.join(here, 'lookbook.json'), 'utf8'));
const onGrid = (t, g) => Math.abs(t / g - Math.round(t / g)) < 1e-6;

export function checkTimeline(T) {
  const E = [], S = T.shots || [], g = T.grid || 60 / (T.bpm || 120) / 2;
  if (Math.abs(g - 0.25) > 1e-9) E.push(`the grid is ${g} s: eighth notes at 120 BPM are 0.25 s`);
  if (S.length !== 16) E.push(`${S.length} setups: 16 (15 hard cuts)`);
  S.forEach((s, i) => {
    if (i === 0 && s.from !== 0) E.push('the first shot must start at 0');
    if (i && Math.abs(s.from - S[i - 1].to) > 1e-9) E.push(`shot ${s.n} starts at ${s.from} s, not where shot ${S[i - 1].n} ends (${S[i - 1].to} s)`);
    if (!(s.to > s.from)) E.push(`shot ${s.n} has no length`);
    for (const t of [s.from, s.to]) if (!onGrid(t, 0.25)) E.push(`shot ${s.n}: ${t} s is off the 0.25 s beat grid`);
  });
  const hero = S.filter(s => s.hero), card = S[S.length - 1];
  if (hero.length !== 1 || Math.abs(hero[0].to - hero[0].from - 1.25) > 1e-9) E.push('one hero shot of exactly 1.25 s');
  if (!card?.card || Math.abs(card.to - card.from - 2) > 1e-9) E.push('the last setup is the end card, exactly 2.0 s');
  const sum = S.reduce((a, s) => a + (s.to - s.from), 0);
  if (Math.abs(sum - 10) > 1e-9 || Math.abs((card?.to ?? 0) - 10) > 1e-9) E.push(`the shots sum to ${sum.toFixed(2)} s: exactly 10.00 s`);
  return E;
}
export function fits(cat, T = load()) {
  const c = String(cat).toLowerCase(), has = L => L.find(w => new RegExp(`\\b${w}`).test(c));
  if (has(T.notWorn)) return { fit: 'no', why: `"${cat}" is held or carried, not worn: its size drifts between 16 camera setups. This format does not fit; offer a slow, macro-first film with few cuts instead.` };
  if (has(T.untested)) return { fit: 'untested', why: `"${cat}" is worn but untried in this format: treat it like apparel, with careful hand actions, and tell the maker it is untested.` };
  if (has(T.worn)) return { fit: 'yes', why: `"${cat}" is worn on the body: the body holds its size in every shot.` };
  return { fit: 'no', why: `"${cat}" is not a worn product this format knows: it only fits footwear, clothes, headwear, eyewear and wrist pieces.` };
}
export function checkDossier(text, { today = new Date(), maxAge = 1, T = load() } = {}) {
  const E = [], lines = text.split(/\r?\n/).map(l => l.trim()), facts = [], words = [], states = [];
  let palette = null, cat = null;
  for (const l of lines) {
    let m;
    if ((m = l.match(/^FACT:\s*(.+)$/i))) { const [claim, src, found] = m[1].split('|').map(s => s.trim()); facts.push({ claim, src, found }); }
    else if ((m = l.match(/^ON SCREEN:\s*(.+)$/i))) { const [w, src] = m[1].split('|').map(s => s.trim()); words.push({ w, src }); }
    else if ((m = l.match(/^PALETTE:\s*product\s+(.+?)\s*\|\s*set\s+(.+)$/i))) palette = { product: m[1].toLowerCase(), set: m[2].toLowerCase().split(/\s*,\s*/) };
    else if ((m = l.match(/^STATE:\s*(.+)$/i))) states.push(m[1].split('|').map(s => s.trim()));
    else if ((m = l.match(/^CATEGORY:\s*(.+)$/i))) cat = m[1];
  }
  for (const f of facts) {
    if (!/^https?:\/\/\S+$/.test(f.src || '')) { E.push(`FACT "${f.claim}" has no source link: leave it out of the prompt (memory is not research)`); continue; }
    const d = Date.parse(f.found || ''); if (isNaN(d)) E.push(`FACT "${f.claim}" has no date it was found`);
    else if ((today - d) / 864e5 > maxAge) E.push(`FACT "${f.claim}" was found ${f.found}: check it again this session`);
  }
  for (const w of words) {
    if (!/^".+"$/.test(w.w || '')) E.push(`ON SCREEN ${w.w}: put the exact words in quotes; the model gets them letter for letter`);
    if (!/^(https?:\/\/\S+|maker)$/i.test(w.src || '')) E.push(`ON SCREEN ${w.w}: needs a source link, or "maker" when the maker gave the words`);
  }
  if (!words.length) E.push('no ON SCREEN line: the end card words (or "logo only") are dictated, never left to the model');
  if (!palette) E.push('no PALETTE line: say the product tone and the set tones');
  else if (palette.set.some(s => s === palette.product || s.includes(palette.product) || palette.product.includes(s))) E.push(`the set uses "${palette.product}", the product's own tone: the product must be the only mass of its tone in frame`);
  for (const st of states) {
    const part = st[0], got = new Array(16).fill(0);
    for (const seg of st.slice(1)) { const m = seg.match(/(\d+)(?:\s*-\s*(\d+))?\s*$/); if (!m) { E.push(`STATE ${part}: "${seg}" names no shots`); continue; } for (let n = +m[1]; n <= +(m[2] || m[1]); n++) if (n >= 1 && n <= 15) got[n]++; }
    const miss = [], twice = []; for (let n = 1; n <= 15; n++) { if (!got[n]) miss.push(n); if (got[n] > 1) twice.push(n); }
    if (miss.length) E.push(`STATE ${part}: shots ${miss.join(', ')} have no state (it will flicker between cuts)`);
    if (twice.length) E.push(`STATE ${part}: shots ${twice.join(', ')} have two states`);
  }
  if (!cat) E.push('no CATEGORY line');
  else { const f = fits(cat, T); if (f.fit === 'no') E.push(f.why); }
  return E;
}

function selfTest() {
  const F = [], ok = (c, m) => { if (!c) F.push(m); }, T = load();
  ok(checkTimeline(T).length === 0, 'the shipped timeline fails: ' + checkTimeline(T).join('; '));
  const bad = JSON.parse(JSON.stringify(T)); bad.shots[3].to = 1.6; bad.shots[4].from = 1.6;
  ok(/off the 0\.25 s beat grid/.test(checkTimeline(bad).join(' ')), 'an off-grid cut was let through');
  const bad2 = JSON.parse(JSON.stringify(T)); bad2.shots[15].to = 10.5;
  ok(/sum to 10\.50 s/.test(checkTimeline(bad2).join(' ')) && /end card, exactly 2\.0 s/.test(checkTimeline(bad2).join(' ')), 'a 10.5 s film was let through');
  ok(fits('leather boots').fit === 'yes' && fits('mini crossbody bag').fit === 'no' && fits('wool scarf').fit === 'untested', 'the worn-product gate is wrong');
  const today = new Date('2026-12-10T12:00:00Z'), good = ['CATEGORY: rain jacket (outerwear)', 'FACT: shell fabric name | https://example.com/jacket | 2026-12-10', 'ON SCREEN: "BUILT FOR THE RIDGE" | maker', 'PALETTE: product orange | set slate grey, charcoal', 'STATE: hood | down 1-10 | raising 11 | up 12-15'].join('\n');
  ok(checkDossier(good, { today }).length === 0, 'a good dossier was refused: ' + checkDossier(good, { today }).join('; '));
  const worse = good.replace('https://example.com/jacket', 'I know this one').replace('slate grey', 'orange').replace('up 12-15', 'up 13-15').replace('"BUILT FOR THE RIDGE" | maker', 'BUILT FOR THE RIDGE | model');
  const E = checkDossier(worse, { today }).join(' ');
  for (const [re, m] of [[/no source link/, 'a fact with no link'], [/only mass of its tone/, 'the product tone in the set'], [/shots 12 have no state/, 'a gap in the state arc'], [/exact words in quotes/, 'unquoted on-screen words']]) ok(re.test(E), 'the dossier gate let through: ' + m);
  ok(/check it again this session/.test(checkDossier(good.replace('2026-12-10', '2026-11-01'), { today }).join(' ')), 'an old fact was let through');
  if (F.length) { console.error('lookbook self-test FAILED:\n- ' + F.join('\n- ')); process.exit(1); }
  console.log('lookbook self-test: ok (timeline 10.00 s on the grid, worn-product gate, fact, words, palette and state gates)');
}

const argv = process.argv.slice(2), o = {}, pos = [];
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[++i]; else pos.push(argv[i]);
const [cmd, arg] = pos;
const refuse = E => { console.log('REFUSED:\n- ' + E.join('\n- ')); process.exit(2); };
if (cmd === 'test') selfTest();
else if (cmd === 'timeline' || cmd === 'check') {
  const T = load(arg), E = checkTimeline(T);
  if (cmd === 'timeline') for (const s of T.shots) console.log(`${String(s.n).padStart(2)}. ${s.from.toFixed(2)}-${s.to.toFixed(2)} s  ${s.size.padEnd(22)} ${s.what}`);
  if (E.length) refuse(E);
  console.log(`Timeline passes: ${T.shots.length - 1} hard cuts on the 0.25 s grid, hero 1.25 s, end card 2.0 s, ${T.shots[T.shots.length - 1].to.toFixed(2)} s in all.`);
} else if (cmd === 'fits') { const f = fits(pos.slice(1).join(' ')); console.log(f.why); if (f.fit === 'no') process.exit(2); }
else if (cmd === 'dossier') {
  if (!arg || !fs.existsSync(arg)) throw Error('File not found: ' + path.resolve(String(arg)));
  const E = checkDossier(fs.readFileSync(arg, 'utf8'), { maxAge: +(o['max-age-days'] || 1) });
  if (E.length) refuse(E);
  console.log('Dossier passes: every fact sourced this session, every on-screen word dictated, the product alone in its tone, every state declared per shot.');
} else console.log('node scripts/lookbook.mjs timeline|check|fits|dossier|test  (see the top of this file)');
