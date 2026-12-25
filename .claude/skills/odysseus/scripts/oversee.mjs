#!/usr/bin/env node
// The producers' desk and the ghost director (guides/departments.md, "The producers and the ghost director").
// The executive, line and co-producer watch the whole job; the ghost director steps in when a stage keeps failing its review.
//   node scripts/oversee.mjs <project>                              the producers' report (exit 2 when somebody has to step in)
//   node scripts/oversee.mjs call <stage> <project> "why"           call the ghost director in now (the maker can, at any time)
//   node scripts/oversee.mjs close <stage> <project>                the ghost's sheet (ghost/<stage>.md) is filled: its orders go into the stage's brief
//   node scripts/oversee.mjs decide <stage> <project> "their words" the maker decided after the ghost's orders failed too: the count starts again
//   node scripts/oversee.mjs test
// agents.mjs and watchdog.mjs write every "sent back" into project.json (sentBack). Two on one stage call the ghost director;
// two more after the ghost's orders go to the maker, so a stage never goes round and round.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const LIMIT = 2, FIELDS = ['Vision', 'What drifted', 'Keep', 'Orders', 'Done when', 'Signed'];
export const sentBack = (p, k, by, why) => { p.sentBack = [...(p.sentBack || []), { k, by, why: String(why), at: Date.now() }]; };
// who has to step in on a stage: '' (nobody), 'ghost' or 'maker', with the send-backs that say so
export function stepIn(p, k) {
  const g = (p.ghost || {})[k] || {}, backs = (p.sentBack || []).filter(x => x.k === k && x.at > (g.since || 0));
  if (g.open) return { who: 'ghost', why: g.why, backs };
  if (backs.length < LIMIT) return { who: '', why: '', backs };
  return { who: g.times ? 'maker' : 'ghost', why: `sent back ${backs.length} times${g.times ? ' more after the ghost director\'s orders' : ''}`, backs };
}
export const sheet = (p, k, idea) => { const s = stepIn(p, k); return [`# Ghost director: ${k}`, '', `Called because: ${s.why || 'asked for'}`, ...s.backs.map(b => `- ${b.by}: ${b.why}`), '',
  `Vision: ${idea || ''}`, 'What drifted: ', 'Keep: ', 'Orders:', '1. ', '', 'Done when: ', 'Signed: ', ''].join('\n'); };
// the sheet read back: each field's text (Orders as its numbered lines), and what still stops it closing
export function readSheet(text) {
  const v = {}; let cur = '';
  for (const l of text.split(/\r?\n/)) { const m = l.match(/^(Vision|What drifted|Keep|Orders|Done when|Signed):\s*(.*)$/); if (m) { cur = m[1]; v[cur] = m[2]; } else if (cur && l.trim()) v[cur] += '\n' + l; }
  const orders = (v.Orders || '').split('\n').map(l => l.replace(/^\s*\d+\.\s*/, '').trim()).filter(Boolean);
  const bad = FIELDS.filter(f => f !== 'Orders' && !(v[f] || '').trim()).map(f => `"${f}:" is blank`);
  if (!orders.length) bad.push('no orders: say what to change, one numbered line each');
  if (orders.length > 5) bad.push(`${orders.length} orders: keep the five that matter most`);
  return { ...v, orders, bad };
}
// the producers' report: one line each, and the stages where somebody steps in
export function report(p, road = []) {
  const ap = p.approved || {}, at = road.find(k => !ap[k]) || 'done', notes = (p.notes || []).filter(n => !n.done).length, out = [], act = [];
  for (const k of new Set([...(p.sentBack || []).map(x => x.k), ...Object.keys(p.ghost || {})])) { const s = stepIn(p, k); if (s.who) act.push({ k, ...s }); }
  out.push(`executive producer: ${road.filter(k => ap[k]).length} of ${road.length} stages approved, now at ${at}; ${act.length ? act.map(a => `${a.k} needs ${a.who === 'maker' ? 'the maker' : 'the ghost director'} (${a.why})`).join('; ') : 'every stage is holding'}${(p.overrides || []).length ? `; ${p.overrides.length} forced yes(es) on record` : ''}`);
  const spent = (p.spend || []).reduce((t, x) => ({ ...t, [x.unit]: (t[x.unit] || 0) + x.amount }), {}), caps = p.caps || {}, units = [...new Set([...Object.keys(spent), ...Object.keys(caps)])];
  out.push('line producer: ' + (units.length ? units.map(u => `${spent[u] || 0} ${u} spent${caps[u] === undefined ? ', NO CAP SET' : ` of ${caps[u]}${(spent[u] || 0) > caps[u] ? ', OVER THE CAP' : (spent[u] || 0) >= caps[u] * 0.8 ? ', close to the cap' : ''}`}`).join('; ') : 'nothing spent'));
  out.push(`co-producer: ${notes ? notes + ' review note(s) still open' : 'no open notes'}; ${Object.keys(p.pendingWatchdog || {}).filter(k => !ap[k]).length} hand-in(s) waiting for review`);
  return { out, act };
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const [cmd, ...rest] = process.argv.slice(2);
  if (cmd === 'test') {
    const ok = (c, t) => { if (!c) { console.error('FAIL ' + t); process.exit(1); } }, p = {};
    sentBack(p, 'look', 'watchdog', 'flat light'); ok(!stepIn(p, 'look').who, 'one send-back calls nobody');
    sentBack(p, 'look', 'maker', 'still flat'); ok(stepIn(p, 'look').who === 'ghost', 'two call the ghost'); ok(!stepIn(p, 'edit').who, 'only on that stage');
    ok(readSheet(sheet(p, 'look', 'a storm')).bad.length === 5, 'a blank sheet does not close');
    const full = 'Vision: a storm\nWhat drifted: the light\nKeep: the set\nOrders:\n1. one key\n2. no fill\n\nDone when: one shadow\nSigned: ghost\n';
    ok(!readSheet(full).bad.length && readSheet(full).orders.length === 2, 'a filled sheet closes');
    ok(readSheet(full.replace('2. no fill', '2. a\n3. b\n4. c\n5. d\n6. e')).bad.length === 1, 'six orders are refused');
    p.ghost = { look: { times: 1, since: Date.now() } }; ok(!stepIn(p, 'look').who, 'the count starts again after the ghost');
    for (const _ of [1, 2]) { sentBack(p, 'look', 'watchdog', 'x'); p.sentBack.at(-1).at += 1000; } ok(stepIn(p, 'look').who === 'maker', 'failing after the ghost goes to the maker');
    ok(/OVER THE CAP/.test(report({ caps: { credits: 10 }, spend: [{ unit: 'credits', amount: 12 }] }).out[1]) && /NO CAP/.test(report({ spend: [{ unit: 'credits', amount: 1 }] }).out[1]), 'the line producer sees the cap');
    console.log('ok'); process.exit(0);
  }
  const verb = ['call', 'close', 'decide'].includes(cmd), k = verb ? rest[0] : '', d = path.resolve((verb ? rest[1] : cmd) || '.'), words = rest.slice(2).join(' ').trim(), pf = path.join(d, 'project.json');
  if (!fs.existsSync(pf)) { console.error(`No project.json in ${d}. Use: node scripts/oversee.mjs <project>, or call|close|decide <stage> <project> "words"`); process.exit(1); }
  const p = JSON.parse(fs.readFileSync(pf, 'utf8')), f = path.join(d, 'ghost', k + '.md');
  const updateProject = (_, fn) => { fn(p); fs.writeFileSync(pf, JSON.stringify(p, null, 2) + '\n'); };
  const r0 = spawnSync(process.execPath, [path.join(path.dirname(fileURLToPath(import.meta.url)), 'project.mjs'), 'stage', 'purpose', d], { encoding: 'utf8' });
  if (r0.status) { process.stderr.write(r0.stderr || r0.stdout); process.exit(1); }
  const road = JSON.parse(r0.stdout).road;
  if (!verb) { const r = report(p, road); console.log(r.out.join('\n')); process.exit(r.act.length ? 2 : 0); }
  if (!road.includes(k)) { console.error(`"${k}" is not a stage on this project's road: ${road.join(' ')}`); process.exit(1); }
  if (cmd === 'close') {
    if (!fs.existsSync(f)) { console.error(`No ghost sheet yet: node scripts/agents.mjs brief ghost ${k} "${d}" writes ${f}`); process.exit(2); }
    const s = readSheet(fs.readFileSync(f, 'utf8')); if (s.bad.length) { console.error(`Not closed: ${s.bad.join('; ')} (${f})`); process.exit(2); }
    updateProject(d, q => { const g = (q.ghost || {})[k] || {}; q.ghost = { ...(q.ghost || {}), [k]: { times: (g.times || 0) + 1, since: Date.now(), orders: s.orders, done: s['Done when'].trim() } }; });
    console.log(`The ghost director's ${s.orders.length} order(s) are in the ${k} brief; the stage's own agent carries them out.`); process.exit(0);
  }
  if (!words) { console.error(`Say why in quotes: node scripts/oversee.mjs ${cmd} ${k} "${d}" "..."`); process.exit(1); }
  if (cmd === 'call') updateProject(d, q => { q.ghost = { ...(q.ghost || {}), [k]: { ...((q.ghost || {})[k] || {}), open: true, why: words } }; });
  else updateProject(d, q => { q.ghost = { ...(q.ghost || {}), [k]: { since: Date.now() } }; q.redo = { ...(q.redo || {}), [k]: 'The maker decided: ' + words }; });
  console.log(cmd === 'call' ? `The ghost director is called in on ${k}: node scripts/agents.mjs brief ghost ${k} "${d}"` : `Decided. The ${k} stage starts again with the maker's words in its brief.`);
}
