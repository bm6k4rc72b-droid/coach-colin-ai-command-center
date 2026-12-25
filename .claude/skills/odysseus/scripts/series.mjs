#!/usr/bin/env node
// The series bible as one file: series.json in the series folder holds the style prompt, every character card and location card
// (word for word, as pasted into every prompt), the approved reference pictures, the price of a clip, and every episode's shot
// list. Every episode reads it, so episode 8 has the same face, room and look as episode 1. See guides/kits.md, "Series".
// Nothing here spends credits; the budget is an estimate to show the maker before episode 1.
//   node scripts/series.mjs new <series folder> --name "The Clockmaker" [--episodes 8]   write series.json to fill in
//   node scripts/series.mjs check <series folder>             refuses (exit 2): a blank card, a character or place with no approved
//                                                             picture, a picture file missing, a shot naming someone not in the bible
//   node scripts/series.mjs approve <series folder> <character or location id> <picture>   the maker said yes to this picture
//        Set-ups and pay-offs planned ahead are a list in series.json ("threads", or "set_ups" beside "threads": "off"): id, what, planted,
//                                                             then paid, by or open. check refuses a set-up nobody pays off, a pay-off
//                                                             before its set-up, a deadline passed; each episode.md says what to plant and pay
//   node scripts/series.mjs budget <series folder> [--have 30000]   clips x price x expected retakes, per episode and in all
//   node scripts/series.mjs budget-ok <series folder>         record the maker's yes to the budget shown (needed before episode 1)
//   node scripts/series.mjs episode <series folder> <n> [--out <episode project>]   episode.md: the cards word for word, the
//                                                             pictures to attach, the shot list with its prompts, this episode's cost
//   node scripts/series.mjs threads <series folder> [--pace 2.5]   what carries between episodes, read from each episode's script
//        (episodes/epNN/script.txt, or episodes[].script in series.json). Marks, never spoken:
//          [PROMISE: x]              this episode opens x and leaves it for a later one (its last question, a plant left open)
//          [PAYOFF: ep1 x]           this line pays what episode 1 promised or planted
//          [USES: ep1 who / fact]    someone acts on what episode 1 showed them learn ([LEARNS: who / fact])
//        and "gone": 3 on a character in series.json: dead or gone for good after episode 3 (a shot marked "flashback": true may show them).
//        Refuses (exit 2): a payoff for something never set up, or from an episode that is not earlier; a promise no later
//        episode pays once every episode is written; an episode that pays none of what the last one left open, or pays it later
//        than its first 10 seconds; an episode before the last that opens nothing; a fact used that was never learned; a gone
//        character in a later shot. A promise whose episode is not written yet is listed as owed. check runs this too.
//        Stand-alone episodes (no such mark in any script) pass. "threads": "off" in series.json turns it all off, for check, episode
//        and script.mjs as well; "on" turns it back on.
//        Ideas from story-skills, ManjuForge (MIT) and novelix (AGPL-3.0: idea only), written fresh on guides/series.md's episode rules.
//   node scripts/series.mjs test
import './oops.js';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawnSync } from 'child_process';

const FILE = 'series.json', BLANK = /^\s*$|^<.*>$|^\(fill/i;
const today = () => new Date().toISOString().slice(0, 10);

export function template(name, episodes = 8) {
  return {
    name, made: today(),
    look: { style: '<style slug from find.mjs, or none>', prompt: '<the style prompt, pasted word for word into every still>', negative: '<what never appears: gloss, 3D render look, text...>' },
    characters: [{ id: 'C1', name: '<name>', card: '<one fixed paragraph: age, build, face, hair, clothes, one detail. Word for word in every still they are in>', refs: [] }],
    locations: [{ id: 'L1', name: '<place>', card: '<walls, floor, fixtures, the window and where the light comes from. Word for word in every still there>', refs: [] }],
    price: { unit: 'credits', model: 'Seedance 2.5 720p with one video reference (Magnific)', clip: 4160, clip_seconds: 8, retakes: 2, still: 75, stills_per_shot: 1, still_tries: 2, per_episode_extra: 0, checked: '2026-12-09' },
    plan: { episodes, seconds_per_episode: 60 },
    episodes: Array.from({ length: episodes }, (_, i) => ({ n: i + 1, title: '', shots: [] })),
    shot_example: { id: 'e01s01', seconds: 8, characters: ['C1'], location: 'L1', action: 'one action, in plain words', camera: 'orbit', blockout: 'e01s01.blockout.json', join: 'cut | pillar wipe | match cut' },
    threads: 'on',
    budget_ok: null
  };
}

export const load = dir => { const f = path.join(dir, FILE); if (!fs.existsSync(f)) throw new Error(`No ${FILE} in ${dir}. Start one: node scripts/series.mjs new "${dir}" --name "..."`); return JSON.parse(fs.readFileSync(f, 'utf8')) };
const save = (dir, S) => fs.writeFileSync(path.join(dir, FILE), JSON.stringify(S, null, 2) + '\n');

// everything that must be true before an episode is made
export function check(S, dir) {
  const bad = [], blank = x => typeof x !== 'string' || BLANK.test(x.trim());
  if (blank(S.look && S.look.prompt)) bad.push('look.prompt: the style prompt is blank');
  for (const [kind, list] of [['character', S.characters || []], ['location', S.locations || []]]) {
    if (!list.length) bad.push(`no ${kind}s in the bible`);
    for (const c of list) {
      if (blank(c.card)) bad.push(`${kind} ${c.id}: the card is blank`);
      else if (c.card.split(/\s+/).length < 15) bad.push(`${kind} ${c.id}: the card is under 15 words (say the face, hair, clothes and one detail, or the walls, floor and light)`);
      const ok = (c.refs || []).filter(r => r.approved);
      if (!ok.length) bad.push(`${kind} ${c.id}: no approved reference picture (series.mjs approve after the maker's yes)`);
      for (const r of c.refs || []) if (dir && !fs.existsSync(path.resolve(dir, r.file))) bad.push(`${kind} ${c.id}: picture ${r.file} is missing`);
    }
  }
  const ids = new Set((S.characters || []).map(c => c.id)), places = new Set((S.locations || []).map(l => l.id));
  for (const e of S.episodes || []) for (const s of e.shots || []) {
    for (const c of s.characters || []) if (!ids.has(c)) bad.push(`episode ${e.n} shot ${s.id}: character ${c} is not in the bible`);
    if (s.location && !places.has(s.location)) bad.push(`episode ${e.n} shot ${s.id}: location ${s.location} is not in the bible`);
    if (blank(s.action)) bad.push(`episode ${e.n} shot ${s.id}: no action`);
  }
  // set-ups and pay-offs (threads, optional): nothing planted is forgotten, nothing pays off before it is planted
  const N = Math.max((S.plan && S.plan.episodes) || 0, (S.episodes || []).length), written = n => ((S.episodes || []).find(e => e.n === n) || {}).shots?.length > 0;
  for (const t of setUps(S)) {
    const id = 'set-up ' + (t.id || '(no id)');
    if (blank(t.what)) bad.push(`${id}: no words for what is planted`);
    if (!(t.planted >= 1 && t.planted <= N)) { bad.push(`${id}: planted in episode ${t.planted ?? '?'}, which the series does not have (1 to ${N})`); continue }
    if (t.paid != null) { if (t.paid < t.planted) bad.push(`${id}: paid off in episode ${t.paid}, before it is planted in episode ${t.planted}`); else if (t.paid > N) bad.push(`${id}: paid off in episode ${t.paid}, which the series does not have`); continue }
    if (!blank(t.open)) continue;
    if (t.by == null) bad.push(`${id} (planted in episode ${t.planted}): no pay-off. Give "paid" (the episode), "by" (the latest episode) or "open" (why it stays open)`);
    else if (written(t.by)) bad.push(`${id} (planted in episode ${t.planted}): due by episode ${t.by}, whose shot list is written, and still not paid off`);
  }
  const p = S.price || {};
  for (const k of ['clip', 'clip_seconds', 'retakes']) if (!(p[k] > 0)) bad.push(`price.${k} is not set`);
  if (dir) bad.push(...threads(S, dir).bad);
  return bad;
}

// ---- threads between episodes (guides/series.md, "The episode rules"): read from the marks in each episode's script
const marksOf = text => {
  const spoken = l => (/\bHEAR:/i.test(l) ? l.replace(/.*\bHEAR:\s*/i, '') : /\b(SEE|TEXT|SHOT|AT|WHO):/i.test(l) || /^\s*#/.test(l) ? '' : l).replace(/\[[^\]]*\]/g, ' ').split(/\s+/).filter(w => /[A-Za-z0-9]/.test(w)).length;
  const out = []; let words = 0, n = 0;
  for (const line of String(text).split(/\r?\n/)) { n++;
    for (const m of line.matchAll(/\[(PROMISE|PLANT|PAYOFF|LEARNS|USES):\s*([^\]]+)\]/gi)) {
      const kind = m[1].toUpperCase(), raw = m[2].trim().toLowerCase().replace(/\s*\/\s*/g, ' / '), ref = raw.match(/^ep(?:isode)?\s*(\d+)[\s:,]+(.+)$/);
      out.push({ kind, key: ref ? ref[2].trim() : raw, from: ref ? +ref[1] : null, line: n, before: words + spoken(line.slice(0, m.index)) });
    }
    words += spoken(line);
  }
  return out;
};
// the planned set-ups: a list under "threads", or under "set_ups" when "threads" holds the on/off word
export const setUps = S => Array.isArray(S.threads) ? S.threads : Array.isArray(S.set_ups) ? S.set_ups : [];
export const threadsOff = S => /^(off|no|false)$/i.test(String(S.threads));
const SWITCH = 'Stand-alone episodes, or threads you follow by hand? "threads": "off" in series.json turns this check off ("on" turns it back on).';
export function threads(S, dir, pace = 2.5) {
  if (threadsOff(S)) return { bad: [], open: [], paid: 0, promises: 0, episodes: 0, lines: [], off: true };
  const bad = [], lines = [], eps = [...(S.episodes || [])].sort((a, b) => a.n - b.n), last = Math.max((S.plan && S.plan.episodes) || 0, ...eps.map(e => e.n), 0);
  const file = e => path.resolve(dir, e.script || path.join('episodes', 'ep' + String(e.n).padStart(2, '0'), 'script.txt'));
  const M = new Map(); for (const e of eps) if (fs.existsSync(file(e))) M.set(e.n, marksOf(fs.readFileSync(file(e), 'utf8')));
  const serial = [...M.values()].flat().some(m => m.from !== null || m.kind === 'PROMISE' || m.kind === 'LEARNS'); // no such mark anywhere: stand-alone episodes
  const promises = []; let paid = 0; // { ep, key, paidIn }
  for (const [n, ms] of M) for (const m of ms) if (m.kind === 'PROMISE' && !promises.some(p => p.ep === n && p.key === m.key)) promises.push({ ep: n, key: m.key, paidIn: null });
  const setUp = (k, key) => (M.get(k) || []).some(m => (m.kind === 'PROMISE' || m.kind === 'PLANT') && m.key === key);
  for (const [n, ms] of M) {
    const pays = ms.filter(m => m.kind === 'PAYOFF' && m.from !== null);
    for (const m of pays) {
      if (m.from >= n) { bad.push(`episode ${n} pays "${m.key}" from episode ${m.from}, which is not an earlier episode (line ${m.line})`); continue }
      if (!M.has(m.from)) { bad.push(`episode ${n} pays "${m.key}" from episode ${m.from}, whose script is not here to check (line ${m.line})`); continue }
      if (!setUp(m.from, m.key)) { const have = [...new Set(M.get(m.from).filter(x => x.kind === 'PROMISE' || x.kind === 'PLANT').map(x => x.key))]; bad.push(`episode ${n} pays "${m.key}" from episode ${m.from}, which never set it up (episode ${m.from} set up: ${have.join(', ') || 'nothing'}) (line ${m.line})`); continue }
      const p = promises.find(p => p.ep === m.from && p.key === m.key); if (p && !p.paidIn) { p.paidIn = n; paid++ }
    }
    for (const m of ms.filter(m => m.kind === 'USES' && m.from !== null)) {
      const [who, fact] = m.key.split(' / ');
      if (m.from >= n) bad.push(`episode ${n}: ${who} acts on "${fact || m.key}" from episode ${m.from}, which is not an earlier episode (line ${m.line})`);
      else if (!(M.get(m.from) || []).some(x => x.kind === 'LEARNS' && x.key === m.key)) bad.push(`episode ${n}: ${who} acts on "${fact || m.key}", which episode ${m.from} never showed them learn ([LEARNS: ${m.key}] there) (line ${m.line})`);
    }
    // the last episode's open promises: one is paid in this episode's first 10 seconds (series.md, rule 1)
    const owed = promises.filter(p => p.ep === n - 1);
    if (owed.length) {
      const mine = pays.filter(m => m.from === n - 1 && owed.some(p => p.key === m.key)).sort((a, b) => a.before - b.before)[0], limit = Math.round(10 * pace);
      if (!mine) bad.push(`episode ${n} pays none of what episode ${n - 1} left open (${owed.map(p => p.key).join(', ')}): pay one in its first 10 seconds, marked [PAYOFF: ep${n - 1} ${owed[0].key}]`);
      else if (mine.before > limit) bad.push(`episode ${n} pays "${mine.key}" after ${mine.before} spoken words: the first payoff belongs in the first 10 seconds (${limit} words at ${pace} a second)`);
    }
    // every episode but the last ends on a question the next one answers (rule 3)
    if (serial && n < last && !ms.some(m => m.kind === 'PROMISE')) bad.push(`episode ${n} opens nothing for the next episode: mark the question it ends on with [PROMISE: x]`);
  }
  const written = n => { for (let k = n + 1; k <= last; k++) if (!M.has(k)) return false; return true }, open = [];
  for (const p of promises) if (!p.paidIn) { if (written(p.ep) && p.ep < last) bad.push(`"${p.key}" (episode ${p.ep}) is never paid: every later episode is written and none has [PAYOFF: ep${p.ep} ${p.key}]`); else if (p.ep < last) { open.push(p); lines.push(`owed: "${p.key}" (episode ${p.ep}), to be paid by a later episode`) } }
  // gone for good: a character with "gone": N is in no shot after episode N, flashbacks apart
  for (const c of S.characters || []) if (c.gone > 0) for (const e of eps) if (e.n > c.gone) for (const sh of e.shots || []) if ((sh.characters || []).includes(c.id) && !sh.flashback) bad.push(`episode ${e.n} shot ${sh.id}: ${c.name} (${c.id}) is gone after episode ${c.gone}; mark the shot "flashback": true, or take them out`);
  return { bad, open, paid, promises: promises.length, episodes: M.size, lines, serial };
}

// clips x price x expected retakes; an episode with no shot list yet is estimated from its planned length
export function budget(S) {
  const p = S.price, rows = [];
  const planned = (S.episodes || []).filter(e => (e.shots || []).length), clipsOf = e => e.shots.reduce((a, s) => a + Math.max(1, Math.ceil((s.seconds || p.clip_seconds) / p.clip_seconds)), 0);
  const per = planned.length ? planned.reduce((a, e) => a + clipsOf(e), 0) / planned.length : Math.ceil(((S.plan && S.plan.seconds_per_episode) || 60) / p.clip_seconds);
  const N = Math.max((S.plan && S.plan.episodes) || 0, (S.episodes || []).length);
  for (let n = 1; n <= N; n++) {
    const e = (S.episodes || []).find(x => x.n === n), known = e && (e.shots || []).length, clips = known ? clipsOf(e) : Math.round(per), shots = known ? e.shots.length : clips;
    const video = clips * p.clip * p.retakes, stills = Math.ceil(shots * (p.stills_per_shot ?? 1)) * (p.still || 0) * (p.still_tries || 2), cost = Math.round(video + stills + (p.per_episode_extra || 0));
    rows.push({ n, title: (e && e.title) || '', clips, estimated: !known, video: Math.round(video), stills: Math.round(stills), cost });
  }
  const total = rows.reduce((a, r) => a + r.cost, 0), bible = ((S.characters || []).length + (S.locations || []).length) * 4 * (p.still || 0);
  return { rows, total: total + bible, bible, unit: p.unit || 'credits' };
}

export function budgetText(S, have) {
  const B = budget(S), f = x => x.toLocaleString('en-US'), p = S.price;
  const L = [`Budget for "${S.name}": ${p.model}, ${f(p.clip)} ${B.unit} per ${p.clip_seconds} s clip, ${p.retakes} tries per usable clip, stills at ${f(p.still || 0)} x ${p.still_tries || 2} tries (prices checked ${p.checked || 'never'}: run the tool's own estimate before spending).`, '',
    '| Episode | Clips | Video | Stills | Total |', '|---|---|---|---|---|',
    ...B.rows.map(r => `| ${r.n}${r.title ? ' ' + r.title : ''}${r.estimated ? ' (no shot list yet: estimated)' : ''} | ${r.clips} | ${f(r.video)} | ${f(r.stills)} | ${f(r.cost)} |`),
    `| Bible pictures (sheets and location refs, about 4 tries each) | | | ${f(B.bible)} | ${f(B.bible)} |`, '',
    `Series total: about ${f(B.total)} ${B.unit}.` + (have ? ` You have ${f(have)}: ${have >= B.total ? `it fits, with ${f(have - B.total)} left.` : `short by ${f(B.total - have)}. Fewer or shorter shots, a cheaper draft model, or 720p before 1080p.`}` : ''),
    'Each retake beyond the plan adds ' + f(p.clip) + ' ' + B.unit + '. Show this to the maker and get a yes before episode 1 (series.mjs budget-ok).'];
  return { text: L.join('\n'), B };
}

// the threads of a series, per episode: what to plant, what to pay off, what is still open
export function threadText(S, n) {
  const T = setUps(S), line = t => `${t.id}: ${t.what}`;
  if (n == null) return T.length ? T.map(t => `${t.paid != null ? 'Set' : t.open ? 'Open on purpose' : 'Still open'}: ${line(t)} (planted in episode ${t.planted}${t.paid != null ? ', paid off in ' + t.paid : t.open ? ': ' + t.open : t.by != null ? ', due by ' + t.by : ''})`).join('\n') : 'No threads in the bible ("threads": [{ "id": "T1", "what": "...", "planted": 1, "paid": 6 }]).';
  const L = [...T.filter(t => t.planted === n).map(t => 'Plant here: ' + line(t) + (t.paid != null ? ` (pays off in episode ${t.paid})` : '')),
    ...T.filter(t => t.paid === n).map(t => `Pay off here: ${line(t)} (planted in episode ${t.planted})`),
    ...T.filter(t => t.planted < n && (t.paid == null ? !t.open : t.paid > n)).map(t => `Still open, keep it true: ${line(t)} (planted in episode ${t.planted}${t.paid != null ? ', pays off in ' + t.paid : t.by != null ? ', due by ' + t.by : ''})`)];
  return L.length ? ['## Set-ups and pay-offs', '', ...L.map(x => '- ' + x), ''] : [];
}

// the episode brief: everything a maker needs for one episode, copied out of the bible, never retyped
export function episodeText(S, n) {
  const e = (S.episodes || []).find(x => x.n === n); if (!e) throw new Error(`Episode ${n} is not in ${FILE}`);
  const cs = new Map((S.characters || []).map(c => [c.id, c])), ls = new Map((S.locations || []).map(l => [l.id, l]));
  const who = [...new Set(e.shots.flatMap(s => s.characters || []))], where = [...new Set(e.shots.map(s => s.location).filter(Boolean))];
  const refs = x => (x.refs || []).filter(r => r.approved).map(r => r.file).join(', ') || 'none approved';
  const B = budget(S).rows.find(r => r.n === n);
  const L = [`# ${S.name}, episode ${n}${e.title ? ': ' + e.title : ''}`, '', `Read from ${FILE} on ${today()}. Change a card in the bible, never here: every episode must read the same words.`, '',
    '## Style prompt (word for word in every still)', '', S.look.prompt, '', S.look.negative && !BLANK.test(S.look.negative) ? `Negative: ${S.look.negative}` : '', '',
    '## Characters in this episode (each card word for word in every still they are in; attach the pictures as references)', '',
    ...who.flatMap(id => { const c = cs.get(id); return [`### ${c.name} (${c.id})`, '', c.card, '', `Pictures: ${refs(c)}`, ''] }),
    '## Places', '', ...where.flatMap(id => { const l = ls.get(id); return [`### ${l.name} (${l.id})`, '', l.card, '', `Pictures: ${refs(l)}`, ''] }),
    ...threadText(S, n),
    '## Shots', '', e.shots.length ? '' : 'No shot list yet: write it into the bible first (episodes[].shots), then run this again.',
    ...e.shots.flatMap(s => [`### ${s.id} (${s.seconds || S.price.clip_seconds} s${s.camera ? ', ' + s.camera : ''}${s.join ? ', then ' + s.join : ''})`, '',
      `- Action: ${s.action}`, s.blockout ? `- Camera reference: node scripts/blockout.mjs ${s.blockout} (guides/ai-video.md, "Camera reference")` : '',
      `- Still prompt: ${[S.look.prompt, ...(s.characters || []).map(id => cs.get(id).card), s.location ? ls.get(s.location).card : '', s.action].filter(Boolean).join(' ')}`,
      `- Motion prompt: ${s.camera ? 'The camera ' + s.camera + '. ' : ''}${s.action} Keep the same face, hair, clothes, room and light as the start frame.`,
      '- Reject if: the face drifts from the sheet, extra fingers, a tool or prop from nowhere, the look turns glossy or 3D, the camera ignores the reference move.', '']),
    '## Cost', '', B ? `About ${B.cost.toLocaleString('en-US')} ${S.price.unit} for ${B.clips} clips at ${S.price.retakes} tries each, with stills. State the price and run spend.mjs --check before each paid call.` : '',
    '', 'Gates, in order: the face gate on the first start frame (side by side with the character sheet), one test clip, then the rest one at a time, each audited at 4 frames a second.'];
  return L.filter((x, i, a) => !(x === '' && a[i - 1] === '')).join('\n');
}

const a = process.argv.slice(2), arg = k => { const i = a.indexOf(k); return i < 0 ? null : a.splice(i, 2)[1] };
const main = !!process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url));
if (main) {
  const [cmd, dir] = a;
  if (cmd === 'test') selfTest();
  else if (cmd === 'new' && dir) {
    const name = arg('--name') || path.basename(path.resolve(dir)), eps = +(arg('--episodes') || 8), f = path.join(dir, FILE);
    if (fs.existsSync(f)) { console.error(`${f} already exists; nothing changed.`); process.exit(1) }
    fs.mkdirSync(path.join(dir, 'refs'), { recursive: true }); save(dir, template(name, eps));
    console.log(`Made ${f} for ${eps} episodes, and refs/ for the approved pictures.\nFill the style prompt, the character and location cards, the price, then the shot lists; then: node scripts/series.mjs check "${dir}"`);
  } else if (cmd === 'check' && dir) {
    const bad = check(load(dir), dir), T = threads(load(dir), dir);
    if (bad.length) { console.log(`Not ready: ${bad.length} to fix\n  ` + bad.join('\n  ') + (T.bad.length ? '\n' + SWITCH : '')); process.exit(2) }
    console.log('Ready: every card filled, every character and place has an approved picture, every shot points at the bible.' + (T.off ? ' Threads: off in series.json ("threads": "on" checks them again).' : T.episodes && !T.serial ? ` Threads: ${T.episodes} stand-alone episode script${T.episodes === 1 ? '' : 's'} (no [PROMISE] or [PAYOFF: ep1 ...] marks), nothing to follow.` : T.episodes ? ` Threads: ${T.episodes} episode script${T.episodes === 1 ? '' : 's'} read, ${T.promises} promise${T.promises === 1 ? '' : 's'}, ${T.paid} paid, ${T.open.length} owed.` : ''));
  } else if (cmd === 'threads' && dir) {
    const S = load(dir), T = threads(S, dir, +(arg('--pace') || 2.5)), plan = check(S, dir).filter(b => /^set-up /.test(b)); // what the scripts carry, then the set-ups planned in the bible
    const planned = () => { if (setUps(S).length) console.log('\nPlanned set-ups and pay-offs:\n' + threadText(S) + (plan.length ? '\n\nTo fix:\n  ' + plan.join('\n  ') : '')); process.exit(T.bad.length || plan.length ? 2 : 0) };
    if (T.off) { console.log('Threads: off in series.json. "threads": "on" checks them again.'); planned() }
    if (!T.episodes && !T.bad.length) { console.log('Threads: no episode script yet (episodes/ep01/script.txt, or episodes[].script in series.json). Nothing to check.'); planned() }
    console.log(`Threads: ${T.episodes} episode script${T.episodes === 1 ? '' : 's'} read, ${T.promises} promise${T.promises === 1 ? '' : 's'}, ${T.paid} paid, ${T.open.length} owed, ${T.bad.length} to fix.${T.bad.length ? ' ' + SWITCH : T.serial ? '' : ' Stand-alone episodes: no [PROMISE] or [PAYOFF: ep1 ...] marks, so nothing to follow.'}` + (T.lines.length ? '\n  ' + T.lines.join('\n  ') : '') + (T.bad.length ? '\n  ' + T.bad.join('\n  ') : ''));
    planned();
  } else if (cmd === 'approve' && dir && a[2] && a[3]) {
    const S = load(dir), it = [...S.characters, ...S.locations].find(x => x.id === a[2]); if (!it) throw new Error(`No character or location ${a[2]} in ${FILE}`);
    if (!fs.existsSync(path.resolve(dir, a[3]))) throw new Error(`No picture ${a[3]} (give it relative to the series folder, e.g. refs/clockmaker-sheet.png)`);
    const r = (it.refs = it.refs || []).find(x => x.file === a[3]); if (r) r.approved = today(); else it.refs.push({ file: a[3], approved: today() });
    save(dir, S); console.log(`${a[2]}: ${a[3]} approved ${today()}. Every episode attaches it from now on.`);
  } else if (cmd === 'budget' && dir) {
    console.log(budgetText(load(dir), +(arg('--have') || 0)).text);
  } else if (cmd === 'budget-ok' && dir) {
    const S = load(dir), B = budget(S); S.budget_ok = { on: today(), total: B.total, unit: B.unit }; save(dir, S);
    console.log(`Recorded: the maker said yes to about ${B.total.toLocaleString('en-US')} ${B.unit} for the series. If the bible grows past that, show the new budget again.`);
  } else if (cmd === 'episode' && dir && a[2]) {
    const S = load(dir), n = +a[2], bad = check(S, dir), out = arg('--out') || path.join(dir, 'episodes', 'ep' + String(n).padStart(2, '0'));
    if (bad.length) { console.log(`The bible is not ready, so no episode yet (${bad.length} to fix):\n  ` + bad.join('\n  ') + (threads(S, dir).bad.length ? '\n' + SWITCH : '')); process.exit(2) }
    if (!S.budget_ok) { console.log(budgetText(S).text + '\n\nNo episode until the maker has seen this and said yes: then node scripts/series.mjs budget-ok "' + dir + '"'); process.exit(2) }
    const now = budget(S).total; if (now > S.budget_ok.total * 1.1) { console.log(budgetText(S).text + `\n\nThe budget grew from ${S.budget_ok.total} to ${now} since the yes: show it again, then budget-ok.`); process.exit(2) }
    fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, 'episode.md'), episodeText(S, n));
    console.log(`Wrote ${path.join(out, 'episode.md')}: the cards word for word, the pictures to attach, the shots and their prompts, the cost.`);
  } else { console.error('Use: node scripts/series.mjs new|check|approve|threads|budget|budget-ok|episode <series folder> ... | test'); process.exit(1) }
}

function selfTest() {
  const ok = (c, m) => { if (!c) { console.error('FAIL ' + m); process.exit(1) } };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'series-test-')), S = template('Test', 8);
  ok(check(S, dir).length >= 5, 'a fresh template is not ready');
  fs.mkdirSync(path.join(dir, 'refs')); fs.writeFileSync(path.join(dir, 'refs', 'c1.png'), 'x'); fs.writeFileSync(path.join(dir, 'refs', 'l1.png'), 'x');
  S.look.prompt = 'Hand-painted 2D storybook illustration, dry brush on textured paper.';
  S.characters[0] = { id: 'C1', name: 'Tomas', card: 'Old clockmaker in his seventies, short and round-shouldered, bald on top with two white tufts, small brass spectacles, green leather apron.', refs: [{ file: 'refs/c1.png', approved: '2026-12-09' }] };
  S.locations[0] = { id: 'L1', name: 'Attic', card: 'Small attic clock workshop with sloped beams, plastered walls hung with clock faces, one tall leaded window as the only light.', refs: [{ file: 'refs/l1.png', approved: '2026-12-09' }] };
  S.episodes[0].title = 'The gear'; S.episodes[0].shots = [{ id: 'e01s01', seconds: 8, characters: ['C1'], location: 'L1', action: 'He sets a tiny gear into the movement.', camera: 'orbits slowly left to right', blockout: 'e01s01.blockout.json', join: 'pillar wipe' }, { id: 'e01s02', seconds: 12, characters: ['C1'], location: 'L1', action: 'He winds the clock.' }];
  ok(check(S, dir).length === 0, 'a filled bible passes: ' + check(S, dir).join('; '));
  const B = budget(S);
  ok(B.rows[0].clips === 3 && !B.rows[0].estimated, 'a 12 s shot needs two 8 s clips: three clips in episode 1');
  ok(B.rows[0].video === 3 * 4160 * 2, 'video cost is clips x price x retakes');
  ok(B.rows[0].stills === 2 * 75 * 2, 'stills cost is shots x still price x tries');
  ok(B.rows.length === 8 && B.rows[7].estimated && B.rows[7].clips === 3, 'unplanned episodes are estimated from the planned ones');
  ok(B.total === B.rows.reduce((a, r) => a + r.cost, 0) + B.bible, 'the total adds up');
  ok(/short by/.test(budgetText(S, 1000).text) && /it fits/.test(budgetText(S, 10 ** 7).text), 'the budget says whether it fits');
  const E = episodeText(S, 1);
  ok(E.includes(S.characters[0].card) && E.includes(S.locations[0].card) && E.includes('refs/c1.png') && E.includes('blockout.mjs e01s01.blockout.json'), 'the episode carries the cards word for word, the pictures and the blockout');
  ok((E.match(/Keep the same face/g) || []).length === 2, 'every shot gets a motion prompt');
  S.episodes[1].shots = [{ id: 'e02s01', characters: ['C9'], location: 'L1', action: 'x' }];
  ok(check(S, dir).some(b => /C9 is not in the bible/.test(b)), 'a shot naming an unknown character is refused');
  S.episodes[1].shots = []; S.characters[0].refs[0].approved = null;
  ok(check(S, dir).some(b => /no approved reference/.test(b)), 'a character with no approved picture is refused');
  S.characters[0].refs[0] = { file: 'refs/gone.png', approved: '2026-12-09' };
  ok(check(S, dir).some(b => /gone.png is missing/.test(b)), 'a missing picture file is refused');
  // set-ups and pay-offs across episodes: nothing planted is forgotten, nothing pays off before it is planted
  S.characters[0].refs[0] = { file: 'refs/c1.png', approved: '2026-12-09' };
  ok(check(S, dir).length === 0 && !/Set-ups/.test(episodeText(S, 1)), 'a bible with no threads is checked and written as before');
  S.threads = [{ id: 'T1', what: 'the brass key he hides in the clock', planted: 1, paid: 6 }];
  ok(check(S, dir).length === 0, 'a thread planted in 1 and paid in 6 passes: ' + check(S, dir).join('; '));
  ok(/Set-ups and pay-offs/.test(episodeText(S, 1)) && /Plant here: T1/.test(episodeText(S, 1)), 'the episode that plants a thread is told to plant it');
  S.threads[0].paid = null;
  ok(check(S, dir).some(b => /T1.*no pay-off/.test(b)), 'planted fault: a set-up with no pay-off episode, no deadline and no reason is refused');
  S.threads[0].open = 'the key is for season two'; ok(check(S, dir).length === 0, 'a thread left open on purpose, with the reason, passes');
  delete S.threads[0].open; S.threads[0].paid = 1; S.threads[0].planted = 4;
  ok(check(S, dir).some(b => /T1.*before it is planted/.test(b)), 'a pay-off before its set-up is refused');
  S.threads[0] = { id: 'T1', what: 'the brass key', planted: 1, by: 1 };
  ok(check(S, dir).some(b => /T1.*due by episode 1/.test(b)), 'a set-up past its deadline in an episode that has its shot list is refused');
  S.threads[0] = { id: 'T1', what: 'the brass key', planted: 1, by: 5 };
  ok(check(S, dir).length === 0 && /Still open.*T1/.test(threadText(S)), 'a set-up whose deadline episode is not written yet passes and is listed as open');
  S.threads[0] = { id: 'T1', what: '', planted: 12, paid: 13 };
  ok(check(S, dir).filter(b => /T1/.test(b)).length >= 2, 'a thread with no words, or planted in an episode the series does not have, is refused');
  // the on/off word and the planned list live side by side: neither is read as the other
  S.threads = 'on'; ok(check(S, dir).length === 0, 'the word "on" is not read as a list of set-ups: ' + check(S, dir).join('; '));
  S.threads = 'off'; S.set_ups = [{ id: 'T1', what: 'the brass key', planted: 1, paid: 9999 }]; ok(check(S, dir).some(b => /T1.*does not have/.test(b)) && threads(S, dir).off, 'planted fault: a list under set_ups is still checked when the script marks are off');
  delete S.set_ups;
  delete S.threads;
  // ---- threads between episodes: promises paid, nobody uses what they never learned, nobody gone comes back
  S.characters[0].refs[0] = { file: 'refs/c1.png', approved: '2026-12-09' }; S.plan.episodes = 3; S.episodes = S.episodes.slice(0, 3);
  const ep = (n, text) => { const d = path.join(dir, 'episodes', 'ep0' + n); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'script.txt'), text) };
  const E1 = '[0:00] SEE: the attic\nHEAR: Tomas finds a gear with no clock. [PLANT: gear]\n[0:05] SEE: the gear turns\nHEAR: It fits. [PAYOFF: gear]\n[0:20] SEE: a locked door\nHEAR: But who locked the door behind him? [PROMISE: locked door] [LEARNS: tomas / the key is brass]\n';
  const E2 = '[0:00] SEE: the door opens\nHEAR: His sister locked it, forty years ago. [PAYOFF: ep1 locked door]\n[0:08] SEE: a brass key\nHEAR: He turns the brass key. [USES: ep1 tomas / the key is brass]\n[0:30] SEE: a letter\nHEAR: And what did her letter say? [PROMISE: letter]\n';
  const E3 = '[0:00] SEE: the letter\nHEAR: The letter said one word. Wait. [PAYOFF: ep2 letter]\n[0:30] SEE: the clock runs\nHEAR: The clock runs again.\n';
  ep(1, E1); ep(2, E2); ep(3, E3);
  let T = threads(S, dir);
  ok(T.bad.length === 0 && T.paid === 2 && T.open.length === 0, 'a series whose promises are all paid passes: ' + T.bad.join('; '));
  ok(check(S, dir).length === 0, 'the bible check carries the thread check');
  ep(2, E2.replace('[PAYOFF: ep1 locked door]', ''));
  T = threads(S, dir);
  ok(T.bad.some(b => /episode 2 pays none of what episode 1 left open \(locked door\)/.test(b)) && T.bad.some(b => /"locked door" \(episode 1\) is never paid/.test(b)) && check(S, dir).some(b => /never paid/.test(b)), 'planted fault: a promise no later episode pays is refused');
  ep(2, E2.replace('[PAYOFF: ep1 locked door]', '[PAYOFF: ep1 crown]'));
  ok(threads(S, dir).bad.some(b => /episode 2 pays "crown" from episode 1, which never set it up/.test(b)), 'planted fault: a payoff for something never promised is refused');
  ep(2, E2.replace('[USES: ep1 tomas / the key is brass]', '[USES: ep1 tomas / the code is 1919]'));
  ok(threads(S, dir).bad.some(b => /episode 2: tomas acts on "the code is 1919", which episode 1 never showed them learn/.test(b)), 'planted fault: a character who uses what they never learned is refused');
  ep(2, E2.replace('[PAYOFF: ep1 locked door]', '[PAYOFF: ep3 locked door]'));
  ok(threads(S, dir).bad.some(b => /episode 2 pays "locked door" from episode 3, which is not an earlier episode/.test(b)), 'a payoff that points forward is refused');
  ep(2, 'HEAR: ' + Array.from({ length: 30 }, (_, i) => 'word' + i).join(' ') + '. His sister locked it. [PAYOFF: ep1 locked door]\nHEAR: And the letter? [PROMISE: letter]\n');
  ok(threads(S, dir).bad.some(b => /episode 2 pays "locked door" after 3\d spoken words/.test(b)), 'a payoff later than the first 10 seconds is refused');
  ep(2, E2.replace(' [PROMISE: letter]', '')); ep(3, E3.replace(' [PAYOFF: ep2 letter]', ''));
  ok(threads(S, dir).bad.some(b => /episode 2 opens nothing for the next episode/.test(b)), 'an episode that leaves no question for the next is refused');
  ep(2, E2); fs.rmSync(path.join(dir, 'episodes', 'ep03'), { recursive: true });
  T = threads(S, dir);
  ok(T.bad.length === 0 && T.open.length === 1 && T.open[0].key === 'letter' && /owed: "letter" \(episode 2\)/.test(T.lines.join('\n')), 'a promise whose episode is not written yet is owed, not a fault');
  ep(3, E3); S.characters.push({ id: 'C2', name: 'Ilse', card: S.characters[0].card, refs: S.characters[0].refs, gone: 1 });
  S.episodes[2].shots = [{ id: 'e03s01', characters: ['C2'], location: 'L1', action: 'She reads the letter.' }];
  ok(threads(S, dir).bad.some(b => /episode 3 shot e03s01: Ilse \(C2\) is gone after episode 1/.test(b)), 'planted fault: a character gone after episode 1 back in episode 3 is refused');
  S.episodes[2].shots[0].flashback = true;
  ok(threads(S, dir).bad.length === 0, 'a flashback may show them');
  // the episode's own script check leaves series marks to this check
  const sc = spawnSync(process.execPath, [path.join(path.dirname(fileURLToPath(import.meta.url)), 'script.mjs'), '--check', path.join(dir, 'episodes', 'ep02', 'script.txt'), '--story'], { encoding: 'utf8' }), so = sc.stdout + sc.stderr;
  ok(!/never planted earlier/.test(so) && !/cannot know yet/.test(so) && /earlier episodes[^\n]*series\.mjs threads/.test(so), "the episode's own script check hands [PAYOFF: epN x] and [USES: epN x] to series.mjs threads: " + so.slice(-400));
  // stand-alone episodes: no thread marks anywhere, so nothing is asked of them (a [PLANT]/[PAYOFF] pair inside one episode is not a thread)
  const me = fileURLToPath(import.meta.url), run = (...x) => { const r = spawnSync(process.execPath, [me, ...x], { encoding: 'utf8' }); return { code: r.status, out: r.stdout + r.stderr } }, put = X => fs.writeFileSync(path.join(dir, FILE), JSON.stringify(X));
  const lone = 'HEAR: A tank burst in Boston. [PLANT: tank]\nHEAR: The street was brown for months. [PAYOFF: tank]\n';
  S.characters.pop(); S.episodes[2].shots = []; S.budget_ok = { on: today(), total: budget(S).total, unit: 'credits' };
  ep(1, lone); ep(2, lone.replace('Boston', 'Leeds')); fs.rmSync(path.join(dir, 'episodes', 'ep03'), { recursive: true, force: true }); put(S);
  let R = run('check', dir); ok(R.code === 0 && /Ready/.test(R.out) && /stand-alone/.test(R.out), 'a series of stand-alone episodes is ready: ' + R.out);
  R = run('episode', dir, '1'); ok(R.code === 0 && /Wrote/.test(R.out), 'a stand-alone series writes its episode: ' + R.out);
  // a serial one with a planted fault is still refused, and the refusal names the off switch
  ep(1, E1); R = run('check', dir); ok(R.code === 2 && /pays none of what episode 1 left open/.test(R.out) && /"threads": "off"/.test(R.out), 'planted fault: a serial series is still refused, with the off switch named: ' + R.out);
  R = run('episode', dir, '1'); ok(R.code === 2 && /"threads": "off"/.test(R.out), 'the refused episode names the off switch: ' + R.out);
  const story = () => { const r = spawnSync(process.execPath, [path.join(path.dirname(me), 'script.mjs'), '--check', path.join(dir, 'episodes', 'ep02', 'script.txt'), '--story'], { encoding: 'utf8' }); return r.stdout + r.stderr };
  ok(/pays none of what episode 1 left open/.test(story()), 'script.mjs shows the fault');
  // off: check, episode, threads and script.mjs all respect it; on again: refused again
  put({ ...S, threads: 'off' }); ok(run('check', dir).code === 0 && run('episode', dir, '1').code === 0 && run('threads', dir).code === 0 && /Threads: off/.test(run('threads', dir).out) && !/pays none/.test(story()) && /Threads: off/.test(story()), '"threads": "off" is respected by check, episode, threads and script.mjs: ' + run('check', dir).out + story().slice(-300));
  put({ ...S, threads: 'on' }); ok(run('check', dir).code === 2, 'the way back: "threads": "on" checks again');
  fs.rmSync(dir, { recursive: true, force: true });
  console.log('series self-test: ok');
}
