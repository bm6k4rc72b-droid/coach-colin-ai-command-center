#!/usr/bin/env node
// Long runs that survive a closed chat: leases (one worker per stage or loop at a time), a guarded heartbeat (work only when
// something changed and nobody is waiting on the maker) and a recovery card (where the work stands, in one short read).
// Ideas from LoopX (loopx-project/loopx, Apache-2.0), written in our own words. See guides/long-runs.md.
//   node scripts/guard.mjs lease take <folder> <name> [--ttl 2h] [--holder <id>] [--force]   take a lease; a live one held by another is refused (exit 2)
//   node scripts/guard.mjs lease release <folder> <name> [--holder <id>] [--force]           give it back (another holder's live lease needs --force)
//   node scripts/guard.mjs lease list <folder>                                                every lease in the folder, live or expired
//   node scripts/guard.mjs card <folder> [--loop <name>]                                      the recovery card, with the lease line read live
//   node scripts/guard.mjs fingerprint <folder>                                               what the heartbeat compares (files and project.json)
//   node scripts/guard.mjs split <folder> <stage> --items "shot01,shot02,..." [--lanes 3] [--needs "shot05:shot04,shot09:shot02"]
//        one stage's work (shots, parts of a model, pages) shared out to lanes that run side by side: each lane gets its own lease, its own
//        folder (<stage>/lane-N) and its own list; a thing that needs another stays in that thing's lane, after it. The lead keeps the stage lease.
//   node scripts/guard.mjs lanes <folder> <stage>      where every lane stands: who holds it, what is handed in, what is left
//   node scripts/guard.mjs join <folder> <stage>       the check before the lanes are put together (exit 2 on any): every thing handed in, by its own lane,
//        nothing twice, no lane still at work, nothing in the way; then each is COPIED into <stage>/ (the lane folders stay; nothing is deleted)
//   node scripts/guard.mjs --test
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const DEFAULT_TTL = 2 * 3600000, BEAT = '.heartbeat.json', CARD = 'card.md';
const J = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const iso = t => new Date(t).toISOString();
export const local = t => { if (!t) return '-'; const d = new Date(t), z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}`; };
export function ttlMs(s) { if (typeof s === 'number') return s; const m = String(s || '').trim().match(/^(\d+(?:\.\d+)?)\s*(s|m|h|d)$/i); if (!m) throw new Error(`"${s}" is not a lease time: write 90s, 30m, 2h or 1d`); return +m[1] * { s: 1e3, m: 6e4, h: 36e5, d: 864e5 }[m[2].toLowerCase()]; }

// ---- who is asking: --holder, then ODYSSEUS_HOLDER, then the chat's id, then user@machine (two chats on one machine
// with no id look the same; give each its own ODYSSEUS_HOLDER when that matters)
export const holderId = h => (h && h !== true ? String(h) : '') || process.env.ODYSSEUS_HOLDER || process.env.CLAUDE_CODE_SESSION_ID || `${(() => { try { return os.userInfo().username; } catch { return 'someone'; } })()}@${os.hostname()}`;

// ---- leases: <folder>/.leases/<name>.json, one per stage or loop
const safe = n => String(n).replace(/[^a-z0-9._-]+/gi, '-');
export const leaseFile = (dir, name) => path.join(dir, '.leases', safe(name) + '.json');
export const readLease = (dir, name) => J(leaseFile(dir, name));
export const isLive = (L, now = Date.now()) => !!L && Date.parse(L.expires) > now;
const logTo = (dir, line) => { fs.mkdirSync(path.join(dir, '.leases'), { recursive: true }); fs.appendFileSync(path.join(dir, '.leases', 'log.txt'), line + '\n'); };
export const refusal = (L, name) => `${L.holder} holds ${name} until ${local(L.expires)} (since ${local(L.started)}, ${L.host || 'this machine'}). Wait for it to finish or expire; only when that holder is surely gone: guard.mjs lease release <folder> ${name} --force.`;

export function take(dir, name, { holder, ttl = DEFAULT_TTL, now = Date.now(), force = false } = {}) {
  holder = holderId(holder); const f = leaseFile(dir, name), cur = readLease(dir, name), live = isLive(cur, now);
  if (live && cur.holder !== holder && !force) return { ok: false, lease: cur, say: refusal(cur, name) };
  const took = !cur ? 'new' : cur.holder === holder ? 'renewed' : live ? 'forced' : 'expired';
  const L = { name: String(name), holder, started: took === 'renewed' && live ? cur.started : iso(now), expires: iso(now + ttlMs(ttl)), pid: process.pid, host: os.hostname() };
  fs.mkdirSync(path.dirname(f), { recursive: true });
  if (took === 'new') { try { fs.writeFileSync(f, JSON.stringify(L, null, 2) + '\n', { flag: 'wx' }); } catch (e) { if (e.code === 'EEXIST') return take(dir, name, { holder, ttl, now, force }); throw e; } } // two takers at once: the second reads the first's lease
  else { const tmp = f + '.' + process.pid; fs.writeFileSync(tmp, JSON.stringify(L, null, 2) + '\n'); fs.renameSync(tmp, f); }
  if (took === 'expired' || took === 'forced') logTo(dir, `${iso(now)} ${holder} took over ${name} from ${cur.holder} (${took === 'expired' ? 'its lease expired ' + cur.expires : 'forced while it ran until ' + cur.expires})`);
  return { ok: true, lease: L, took, from: cur };
}
export function release(dir, name, { holder, force = false, now = Date.now() } = {}) {
  holder = holderId(holder); const cur = readLease(dir, name);
  if (!cur) return { ok: true, say: `No lease on ${name}.` };
  if (isLive(cur, now) && cur.holder !== holder && !force) return { ok: false, say: refusal(cur, name) };
  fs.rmSync(leaseFile(dir, name), { force: true });
  if (cur.holder !== holder) logTo(dir, `${iso(now)} ${holder} released ${name}, held by ${cur.holder}${isLive(cur, now) ? ' (forced)' : ' (expired)'}`);
  return { ok: true, say: `Released ${name} (held by ${cur.holder}).` };
}
export function list(dir, now = Date.now()) {
  const d = path.join(dir, '.leases'); if (!fs.existsSync(d)) return [];
  return fs.readdirSync(d).filter(x => x.endsWith('.json')).map(x => J(path.join(d, x))).filter(Boolean).map(L => ({ ...L, live: isLive(L, now) }));
}
// one line for a card: the live leases, or none
export const leaseLine = (dir, names) => { const L = list(dir).filter(x => x.live && (!names || names.includes(x.name))); return L.length ? L.map(x => `${x.name} by ${x.holder} until ${local(x.expires)}`).join('; ') : 'none'; };

// ---- the heartbeat: a fingerprint of what a run reads. Text files by their content (an unchanged rewrite is no change),
// everything else by size and time. Dot files, the card, the progress page and the loop's own files are never inputs.
const TEXT = /\.(json|md|txt|csv|srt|vtt|ya?ml|html?)$/i, SKIP = /^(\.|node_modules$|card\.md$|progress\.html$|loops\.json$|loops$)/;
export function fingerprint(dir, { watch } = {}) {
  const h = crypto.createHash('sha1'), pj = crypto.createHash('sha1'); let n = 0;
  const add = (f, rel) => { let st; try { st = fs.statSync(f); } catch { h.update(rel + ':gone\n'); return; }
    if (st.isDirectory()) { for (const e of fs.readdirSync(f).sort()) if (!SKIP.test(e) && n < 20000) add(path.join(f, e), rel + '/' + e); return; }
    n++; if (TEXT.test(f) && st.size < 262144) { const b = fs.readFileSync(f); h.update(rel + ':' + crypto.createHash('sha1').update(b).digest('hex') + '\n'); if (rel === '/project.json') pj.update(b); }
    else h.update(`${rel}:${st.size}:${Math.round(st.mtimeMs)}\n`); };
  if (watch && watch.length) for (const w of watch) add(path.join(dir, w), '/' + w.replace(/\\/g, '/'));
  else add(dir, '');
  return { all: h.digest('hex').slice(0, 16), pj: pj.digest('hex').slice(0, 16), files: n };
}
export const readBeat = dir => J(path.join(dir, BEAT)) || {};
export const writeBeat = (dir, b) => fs.writeFileSync(path.join(dir, BEAT), JSON.stringify({ ...b, at: new Date().toISOString() }, null, 2) + '\n');
// the decision, in order: --force runs; someone else holds the work; the maker owes an answer; nothing changed; else run
export function decide({ force, held, waiting, same }) {
  if (force) return { run: true };
  if (held) return { run: false, say: `skip: ${held}` };
  if (waiting) return { run: false, say: `skip: waiting on the maker for ${waiting}` };
  if (same) return { run: false, say: 'skip: nothing changed' };
  return { run: true };
}

// ---- the recovery card: under 15 lines, rewritten by every run, read first by a fresh session
export const FIELDS = [['goal', 'Goal'], ['done', 'Done when'], ['evidence', 'Last evidence'], ['next', 'Next step'], ['waiting', 'Waiting on'], ['lease', 'Lease']];
export function writeCard(file, title, f) {
  const one = x => String(x ?? '-').replace(/\s+/g, ' ').trim().slice(0, 240) || '-';
  const L = [`# ${title}`, `Rewritten ${local(Date.now())} by ${f.by || 'a run'}; read this first to pick the work up.`, '', ...FIELDS.map(([k, n]) => `- **${n}:** ${one(f[k])}`)];
  fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, L.join('\n') + '\n'); return L.length;
}
// the card as saved, with its lease line read live (a lease taken or released since the card was written shows as it is now)
export function cardText(file, dir, names) {
  if (!fs.existsSync(file)) return '';
  return fs.readFileSync(file, 'utf8').trim().replace(/^- \*\*Lease:\*\* .*$/m, `- **Lease:** ${leaseLine(dir, names)}`);
}

// ---- lanes: one stage's work shared out to workers side by side. Each lane is a lease of its own ("<stage>-lane-N") and a folder of its own.
// Ideas: automazeio/ccpm, vegardjorg/ravenseat and cth9191/blender-to-web (all MIT): parallel workers kept apart, a queue of what needs what, a check before the join. No code taken.
export const lanesFile = (dir, stage) => path.join(dir, '.lanes', safe(stage) + '.json');
export function splitPlan(items, lanes, needs = {}) {
  if (!items.length) return { err: 'Nothing to share out: the list is empty.' };
  const dup = items.find((x, i) => items.indexOf(x) !== i); if (dup) return { err: '"' + dup + '" is in the list twice. Every thing needs its own name.' };
  for (const [a, bs] of Object.entries(needs)) for (const b of [a, ...bs]) if (!items.includes(b)) return { err: '"' + b + '" in --needs is not in the list.' };
  // things joined by a need form one group; a group stays in one lane, in the order its needs allow
  const root = Object.fromEntries(items.map(x => [x, x])), find = x => root[x] === x ? x : (root[x] = find(root[x]));
  for (const [a, bs] of Object.entries(needs)) for (const b of bs) root[find(a)] = find(b);
  const groups = {}; for (const x of items) (groups[find(x)] ||= []).push(x);
  const ordered = []; for (const g of Object.values(groups)) {
    const out = [], left = new Set(g); while (left.size) { const next = g.find(x => left.has(x) && (needs[x] || []).every(n => !left.has(n))); if (!next) return { err: 'These need each other in a circle, so none can go first: ' + [...left].join(', ') + '. Drop one need.' }; out.push(next); left.delete(next) }
    ordered.push(out);
  }
  const n = Math.max(1, Math.min(Math.round(lanes) || 1, ordered.length)), L = Array.from({ length: n }, (_, i) => ({ n: i + 1, items: [] }));
  for (const g of ordered.sort((a, b) => b.length - a.length)) L.reduce((a, b) => b.items.length < a.items.length ? b : a).items.push(...g); // biggest group first, always into the lightest lane
  return { lanes: L, needs, asked: Math.round(lanes) || 1 };
}
export function splitWrite(dir, stage, P) {
  fs.mkdirSync(path.dirname(lanesFile(dir, stage)), { recursive: true });
  fs.writeFileSync(lanesFile(dir, stage), JSON.stringify({ stage, made: new Date().toISOString(), needs: P.needs, lanes: P.lanes }, null, 2) + '\n');
  for (const l of P.lanes) fs.mkdirSync(path.join(dir, stage, 'lane-' + l.n), { recursive: true });
  const fwd = p => p.split(path.sep).join('/'), total = P.lanes.reduce((a, l) => a + l.items.length, 0);
  return [total + ' things in ' + P.lanes.length + ' lane' + (P.lanes.length === 1 ? '' : 's') + (P.lanes.length < P.asked ? ' (' + P.asked + ' asked for; things that need each other share a lane)' : '') + '. One worker per lane; the lead keeps the stage itself.',
    ...P.lanes.map(l => 'Lane ' + l.n + ': ' + l.items.join(', ') + '\n  works only inside ' + fwd(path.join(dir, stage, 'lane-' + l.n)) + ', in this order, one file or folder per thing, named after it\n  first: node scripts/guard.mjs lease take "' + fwd(dir) + '" ' + safe(stage) + '-lane-' + l.n + '   last: the same with release'),
    'Every lane gets the same card: the character, the place and the look are read from the project, never re-invented in a lane.', 'When all are handed in: node scripts/guard.mjs join "' + fwd(dir) + '" ' + stage].join('\n');
}
export function joinCheck(dir, stage) {
  const P = J(lanesFile(dir, stage)), problems = [], where = {}, lanes = [];
  const base = e => e.replace(/\.[^.]+$/, '');
  for (const l of P.lanes) {
    const d = path.join(dir, stage, 'lane-' + l.n), has = fs.existsSync(d) ? fs.readdirSync(d).filter(e => !e.startsWith('.')) : [], L = readLease(dir, stage + '-lane-' + l.n), holder = isLive(L) ? L.holder : null;
    for (const e of has) (where[base(e)] ||= []).push({ lane: l.n, file: e });
    const done = l.items.filter(it => has.some(e => base(e) === it)), left = l.items.filter(it => !done.includes(it));
    if (holder) problems.push('lane ' + l.n + ' is still held by ' + holder + ': wait for it to release, or ask them.');
    for (const it of left) problems.push(it + ' is not handed in (lane ' + l.n + ').');
    for (const e of has) if (!P.lanes.some(x => x.items.includes(base(e)))) problems.push('lane ' + l.n + ' holds ' + e + ', which is not on any lane\'s list. Name it after its thing, or move it out.');
    lanes.push({ n: l.n, items: l.items, done, left, holder, dir: d });
  }
  for (const l of P.lanes) for (const it of l.items) { const w = (where[it] || []); if (w.length > 1) problems.push(it + ' is handed in by two lanes (' + w.map(x => x.lane).join(' and ') + '): only lane ' + l.n + ' owns it.'); else if (w.length === 1 && w[0].lane !== l.n) problems.push(it + ' is in the wrong lane (' + w[0].lane + '): lane ' + l.n + ' owns it.'); }
  for (const l of lanes) for (const it of l.done) for (const w of (where[it] || []).filter(x => x.lane === l.n)) if (fs.existsSync(path.join(dir, stage, w.file))) problems.push(w.file + ' is already in ' + path.join(dir, stage) + ': it is never written over. Move the older one aside first.');
  return { problems: [...new Set(problems)], lanes, where };
}
export function joinDo(dir, stage) {
  const c = joinCheck(dir, stage); if (c.problems.length) throw new Error('not ready to join: ' + c.problems[0]);
  let copied = 0; for (const l of c.lanes) for (const it of l.done) for (const w of c.where[it].filter(x => x.lane === l.n)) { fs.cpSync(path.join(l.dir, w.file), path.join(dir, stage, w.file), { recursive: true, errorOnExist: true, force: false }); copied++ }
  fs.appendFileSync(path.join(dir, '.lanes', 'log.txt'), new Date().toISOString() + ' joined ' + stage + ': ' + copied + ' things from ' + c.lanes.length + ' lanes\n');
  return { copied };
}

// ---- the self-test and the command line
const me = fileURLToPath(import.meta.url);
if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b); } catch { return path.resolve(a) === b; } })(process.argv[1], me)) {
  const argv = process.argv.slice(2), o = {}, pos = [];
  for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[++i]; else pos.push(argv[i]);
  const die = (m, c = 1) => { console.error(m); process.exit(c); };
  if (o.test || pos[0] === 'test') {
    const t = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'guard-')), ok = (c, m) => { if (!c) { fs.rmSync(t, { recursive: true, force: true }); die('FAIL ' + m); } };
    const T = Date.parse('2027-01-04T08:00:00Z');
    // leases: a second holder is refused, the same holder renews, an expired lease is taken over and logged, release
    ok(take(t, 'script', { holder: 'a', now: T }).took === 'new', 'a new lease is taken');
    const r2 = take(t, 'script', { holder: 'b', now: T + 6e4 }); ok(!r2.ok && /a holds script until/.test(r2.say), 'a second holder is refused with who and until when');
    ok(take(t, 'script', { holder: 'a', now: T + 6e4 }).took === 'renewed', 'the same holder renews');
    const r3 = take(t, 'script', { holder: 'b', now: T + 3 * 36e5 }); ok(r3.ok && r3.took === 'expired' && /b took over script from a/.test(fs.readFileSync(path.join(t, '.leases', 'log.txt'), 'utf8')), 'an expired lease is taken over and the takeover logged');
    ok(!release(t, 'script', { holder: 'a', now: T + 3 * 36e5 }).ok && release(t, 'script', { holder: 'b' }).ok && !readLease(t, 'script'), 'only the holder releases a live lease');
    ok(take(t, 'x', { holder: 'a', ttl: '1s', now: Date.now() - 5000 }).ok && !list(t)[0].live && leaseLine(t) === 'none','list shows an expired lease as not live');
    ok((() => { try { ttlMs('soon'); return false; } catch (e) { return /lease time/.test(e.message); } })(), 'a bad lease time is refused in plain words');
    // the heartbeat: unchanged is a skip, a changed watched file runs, an identical rewrite is no change, the maker's wait skips, --force runs
    fs.writeFileSync(path.join(t, 'project.json'), '{"a":1}'); fs.writeFileSync(path.join(t, 'notes.txt'), 'one');
    const f1 = fingerprint(t); fs.writeFileSync(path.join(t, CARD), 'card'); fs.writeFileSync(path.join(t, 'progress.html'), 'x'); writeBeat(t, { fp: f1.all });
    ok(fingerprint(t).all === f1.all, 'the card, the progress page and dot files are not inputs');
    fs.writeFileSync(path.join(t, 'notes.txt'), 'one'); ok(fingerprint(t).all === f1.all, 'rewriting a text file with the same words is no change');
    fs.writeFileSync(path.join(t, 'notes.txt'), 'two!'); const f2 = fingerprint(t); ok(f2.all !== f1.all && f2.pj === f1.pj, 'a changed file changes the fingerprint, project.json is tracked on its own');
    ok(fingerprint(t, { watch: ['project.json'] }).all !== f2.all, 'a watch list narrows the inputs');
    ok(decide({ same: true }).say === 'skip: nothing changed' && decide({ same: false }).run && /waiting on the maker for their OK/.test(decide({ waiting: 'their OK', same: false }).say) && decide({ force: true, same: true, waiting: 'x' }).run && /^skip: b holds/.test(decide({ held: 'b holds it' }).say), 'decide: unchanged skips, changed runs, the maker\'s wait skips, --force runs');
    // the card: every field, under 15 lines, the lease line read live
    const cf = path.join(t, CARD), n = writeCard(cf, 'Card: test', { by: 'guard --test', goal: 'g', done: 'd', evidence: 'e', next: 'n', waiting: 'nothing', lease: 'stale' });
    take(t, 'idea', { holder: 'chat-1' }); const txt = cardText(cf, t);
    ok(n <= 15 && FIELDS.every(([, f]) => txt.includes(`**${f}:**`)) && /Lease:\*\* idea by chat-1/.test(txt), 'the card has every field, stays short and shows the live lease');
    // lanes: one stage shared out, each lane on its own, a check before they are joined
    const P = splitPlan(['s1', 's2', 's3', 's4', 's5', 's6', 's7'], 3, { s5: ['s4'], s7: ['s2'] });
    ok(!P.err && P.lanes.length === 3 && P.lanes.flatMap(l => l.items).sort().join() === 's1,s2,s3,s4,s5,s6,s7', 'every thing lands in exactly one lane');
    const laneOf = x => P.lanes.find(l => l.items.includes(x)); ok(laneOf('s5') === laneOf('s4') && laneOf('s5').items.indexOf('s4') < laneOf('s5').items.indexOf('s5') && laneOf('s7') === laneOf('s2'), 'a thing that needs another sits in the same lane, after it');
    ok(Math.max(...P.lanes.map(l => l.items.length)) - Math.min(...P.lanes.map(l => l.items.length)) <= 1, 'the lanes carry about the same load (' + P.lanes.map(l => l.items.length).join(', ') + ')');
    ok(/each other/.test(splitPlan(['a', 'b'], 2, { a: ['b'], b: ['a'] }).err || '') && /not in the list/.test(splitPlan(['a', 'b'], 2, { a: ['zz'] }).err || '') && /twice/.test(splitPlan(['a', 'a'], 2, {}).err || '') && /Nothing to share/.test(splitPlan([], 2, {}).err || ''), 'a circle of needs, an unknown name, a name twice or an empty list is refused');
    ok(splitPlan(['a', 'b'], 5, {}).lanes.length === 2 && splitPlan(['a', 'b', 'c'], 3, { b: ['a'], c: ['b'] }).lanes.length === 1, 'never more lanes than there is separate work');
    const pd = path.join(t, 'film'); fs.mkdirSync(pd); const made = splitWrite(pd, 'make', P), put = (lane, name) => { const d = path.join(pd, 'make', 'lane-' + lane); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, name), name) };
    ok(fs.existsSync(path.join(pd, '.lanes', 'make.json')) && /lane-1/.test(made), 'the plan is kept in the project and names each lane\'s folder');
    for (const l of P.lanes) for (const it of l.items) put(l.n, it + '.mp4');
    ok(joinCheck(pd, 'make').problems.length === 0, 'a stage whose lanes are all handed in passes the check untouched');
    fs.rmSync(path.join(pd, 'make', 'lane-' + laneOf('s3').n, 's3.mp4')); ok(joinCheck(pd, 'make').problems.some(x => /s3 is not handed in/.test(x)), 'planted fault: one thing missing is named');
    put(laneOf('s3').n, 's3.mp4'); put(laneOf('s1').n === 1 ? 2 : 1, 's1.mp4'); ok(joinCheck(pd, 'make').problems.some(x => /s1 .*two lanes|s1 .*wrong lane/.test(x)), 'a thing handed in by a lane that does not own it is named');
    fs.rmSync(path.join(pd, 'make', 'lane-' + (laneOf('s1').n === 1 ? 2 : 1), 's1.mp4'));
    take(pd, 'make-lane-2', { holder: 'worker-b' }); ok(joinCheck(pd, 'make').problems.some(x => /lane 2 is still held by worker-b/.test(x)), 'a lane somebody is still working in blocks the join');
    release(pd, 'make-lane-2', { holder: 'worker-b' }); fs.writeFileSync(path.join(pd, 'make', 's6.mp4'), 'older'); ok(joinCheck(pd, 'make').problems.some(x => /s6\.mp4 is already in/.test(x)), 'a file already in the stage folder is never written over');
    fs.renameSync(path.join(pd, 'make', 's6.mp4'), path.join(pd, 'make', 'keep-s6.mp4')); const J2 = joinDo(pd, 'make');
    ok(J2.copied === 7 && fs.existsSync(path.join(pd, 'make', 's4.mp4')) && fs.existsSync(path.join(pd, 'make', 'lane-' + laneOf('s4').n, 's4.mp4')), 'the join copies every thing into the stage folder and leaves the lanes as they are');
    fs.rmSync(t, { recursive: true, force: true }); console.log('guard self-test: ok'); process.exit(0);
  }
  const [cmd, sub, ...rest] = pos;
  if (cmd === 'lease') {
    const dir = path.resolve(rest[0] || (sub === 'list' ? '.' : die('guard.mjs lease take|release <folder> <name> | list <folder>'))); if (sub === 'list') { const L = list(path.resolve(rest[0] || '.')); console.log(L.length ? L.map(x => `${x.name}: ${x.holder}, ${x.live ? 'until' : 'expired'} ${local(x.expires)} (since ${local(x.started)}, ${x.host})`).join('\n') : 'No leases.'); process.exit(0); }
    const name = rest[1] || die(`guard.mjs lease ${sub} <folder> <name>`);
    if (sub === 'take') { let r; try { r = take(dir, name, { holder: o.holder, ttl: o.ttl && o.ttl !== true ? o.ttl : DEFAULT_TTL, force: !!o.force }); } catch (e) { die(e.message); } if (!r.ok) die('Refused: ' + r.say, 2); console.log(`${r.took === 'new' ? 'Took' : r.took === 'renewed' ? 'Renewed' : 'Took over'} ${name} for ${r.lease.holder} until ${local(r.lease.expires)}${r.from && r.took !== 'renewed' ? ` (from ${r.from.holder}; logged in .leases/log.txt)` : ''}.`); process.exit(0); }
    if (sub === 'release') { const r = release(dir, name, { holder: o.holder, force: !!o.force }); if (!r.ok) die('Refused: ' + r.say, 2); console.log(r.say); process.exit(0); }
    die('guard.mjs lease take|release|list');
  }
  if (cmd === 'split' || cmd === 'lanes' || cmd === 'join') {
    const dir = path.resolve(sub || die('guard.mjs ' + cmd + ' <folder> <stage>')), stage = rest[0] || die('guard.mjs ' + cmd + ' <folder> <stage>');
    if (!fs.existsSync(dir)) die('No folder ' + dir + '.');
    if (cmd === 'split') {
      const items = o.items && o.items !== true ? String(o.items).split(',').map(x => x.trim()).filter(Boolean) : o.from && o.from !== true && fs.existsSync(o.from) ? fs.readFileSync(String(o.from), 'utf8').split(/\r?\n/).map(x => x.trim()).filter(x => x && !x.startsWith('#')) : die('Say what to share out: --items "shot01,shot02,..." or --from list.txt (one name a line).');
      const needs = {}; for (const pair of (o.needs && o.needs !== true ? String(o.needs).split(',') : [])) { const [a, b] = pair.split(':').map(x => x.trim()); if (!a || !b) die('--needs is pairs like "shot05:shot04" (shot05 needs shot04 first), with commas between.'); (needs[a] ||= []).push(b); }
      if (fs.existsSync(lanesFile(dir, stage)) && !o.force) die('This stage is already shared out (' + lanesFile(dir, stage) + '). See it with: guard.mjs lanes. A new split over a running one needs --force, and loses nothing: lane folders are never deleted.', 2);
      const P = splitPlan(items, +o.lanes || 3, needs); if (P.err) die(P.err);
      console.log(splitWrite(dir, stage, P)); process.exit(0);
    }
    if (!fs.existsSync(lanesFile(dir, stage))) die('This stage is not shared out: no ' + lanesFile(dir, stage) + '. Start with guard.mjs split.');
    const c = joinCheck(dir, stage);
    if (cmd === 'lanes') { console.log(c.lanes.map(l => 'Lane ' + l.n + ': ' + (l.holder ? 'held by ' + l.holder : 'nobody at work') + '; handed in ' + l.done.length + ' of ' + l.items.length + (l.left.length ? '; left: ' + l.left.join(', ') : '')).join('\n')); process.exit(0); }
    if (c.problems.length) die('Not ready to join (' + c.problems.length + '):\n- ' + c.problems.join('\n- ') + '\nNothing was copied.', 2);
    const r = joinDo(dir, stage); console.log('Joined: ' + r.copied + ' things copied into ' + path.join(dir, stage) + ' from ' + c.lanes.length + ' lanes. The lane folders are left as they are. Now run the stage\'s own check on the whole: the lanes were checked one by one, the joined work has not been.'); process.exit(0);
  }
  if (cmd === 'card') { const dir = path.resolve(sub || '.'), f = o.loop && o.loop !== true ? path.join(dir, 'loops', String(o.loop), CARD) : path.join(dir, CARD); console.log(cardText(f, dir, o.loop && o.loop !== true ? ['loop-' + o.loop] : undefined) || `No card yet in ${f}: agents.mjs go (a project) or loops.mjs run (a loop) writes it.`); process.exit(0); }
  if (cmd === 'fingerprint') { const dir = path.resolve(sub || '.'), f = fingerprint(dir), b = readBeat(dir); console.log(`${f.files} files, fingerprint ${f.all}, project.json ${f.pj}. Last run: ${b.fp ? (b.fp === f.all ? 'the same (a heartbeat would skip)' : 'different (a heartbeat would run)') : 'none recorded'}.`); process.exit(0); }
  console.log(fs.readFileSync(me, 'utf8').split('\n').filter(l => l.startsWith('//   node')).map(l => l.slice(3)).join('\n'));
}
