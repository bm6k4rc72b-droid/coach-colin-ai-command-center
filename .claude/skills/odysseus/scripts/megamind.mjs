#!/usr/bin/env node
// Megamind: the brain's graph (guides/megamind.md). It starts small and grows as Odysseus works: every refused check, watchdog
// note, maker OK or redo, fix, lesson, study and result, linked so the next brief already knows. No model, no tokens.
//   node scripts/megamind.mjs status                       counts by kind, the top repeat faults still open, the rung
//   node scripts/megamind.mjs recall <words> [--stage s] [--project p] [--style x] [--tool t] [--budget 1500]
//   node scripts/megamind.mjs ladder                       the quality ladder, 240p to Sphere, measured from the films' scores
//   node scripts/megamind.mjs fault "text" --project p --stage s [--check c]      a fault from outside the pipeline
//   node scripts/megamind.mjs fix <fault> "what fixed it" [--project p]          the fix; an older fix is superseded
//   node scripts/megamind.mjs link <kind:key> <rel> <kind:key> [--how seen|inferred|unsure] [--score 0.75]
//   node scripts/megamind.mjs alias "camera judder" <fault>   teach that two names mean one node
//   node scripts/megamind.mjs ingest <video>.audit.json --project <name>        the delivery gate: each unplanned line is a fault at "deliver"
//   node scripts/megamind.mjs tray                         what waits for the watchdog's yes (never recalled until then)
//   node scripts/megamind.mjs health                       dangling links, self-loops, missing nodes, the shrink guard (exit 2 on a problem)
//   node scripts/megamind.mjs path <a> <b>                 the shortest path, each link with its relation and how it is known
//   node scripts/megamind.mjs explain <node>               a node and its neighbours
//   node scripts/megamind.mjs rate <node> useful|dead_end|corrected ["correction"]
//   node scripts/megamind.mjs reflect                      writes MEGAMIND-LESSONS.md in the brain folder (every brief reads it)
//   node scripts/megamind.mjs report                       god nodes, surprising links, what goes with the best films, faults with no fix
//   node scripts/megamind.mjs graph [out.html]             one self-contained page: the graph, coloured by kind, with a search box
//   node scripts/megamind.mjs export --canvas [file]       the graph as a JSON Canvas (Obsidian), a column per kind, links named
//   node scripts/megamind.mjs test                        self-test on a throwaway brain
import './oops.js'; // plain-English errors, --brain <folder>
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2), o = {}, pos = [];
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[++i]; else pos.push(argv[i]);
const [cmd, ...rest] = pos, say = (...l) => console.log(l.join('\n')), fail = m => { console.error(m); process.exit(1); };
const day = t => new Date(t).toISOString().slice(0, 10), DAY = 86400000;
if (cmd === 'test') { await selfTest(); process.exit(0); }
const B = await import('./brain-store.js');
if (!B.sqliteOk()) fail('Megamind needs Node 22.5 or newer (node:sqlite).');
const d = await B.open();
const proj = s => s && (fs.existsSync(s) || /[\\/]/.test(s) ? path.basename(path.resolve(s)) : s);
// a node by id, alias, kind:key, or the best word match
function find(q) {
  if (!q) return null; if (B.getNode(d, q)) return q;
  const al = d.prepare('SELECT id FROM aliases WHERE alias = ?').get(q); if (al) return al.id;
  const m = q.match(/^([a-z]+):(.+)$/); if (m && B.getNode(d, B.idOf(d, m[1], m[2]))) return B.idOf(d, m[1], m[2]);
  for (const k of ['fault', 'fix', 'project', 'style', 'tool', 'check', 'stage', 'lesson', 'taste']) { const id = B.idOf(d, k, q); if (B.getNode(d, id)) return id; }
  return (B.rank(d.prepare('SELECT * FROM ' + B.SEEN).all(), q, n => n.label + ' ' + n.key, 1)[0] || {}).id || null;
}
const must = q => find(q) || fail(`No node matches "${q}". See megamind.mjs status or graph.`);
const label = id => (B.getNode(d, id) || {}).label || id;

if (cmd === 'status' || !cmd) {
  const kinds = d.prepare('SELECT kind, COUNT(*) c FROM nodes GROUP BY kind ORDER BY c DESC').all();
  const open = d.prepare("SELECT * FROM nodes WHERE kind = 'fault' AND json_extract(data, '$.resolved') = 0 ORDER BY n DESC, last DESC LIMIT 5").all();
  const L = B.ladder(d), last = L.films.at(-1);
  say(`Megamind: ${B.megaLine(d)}`, kinds.length ? '  ' + kinds.map(k => `${k.c} ${k.kind}`).join(', ') : '  Empty so far: it grows with every check, watchdog note and maker OK.',
    ...(open.length ? ['Top repeat faults still open:', ...open.map(f => `  - ${f.label} (seen ${f.n}x)`)] : []),
    last ? `Last film "${last.label}": score ${last.film.score}, recalled ${last.film.recalled} known fault(s) in its briefs, ${last.film.avoided} avoided.` : '');
} else if (cmd === 'recall') {
  const r = B.megaRecall(d, { words: rest.join(' '), stage: o.stage, project: proj(o.project), style: o.style, tool: o.tool, budget: +(o.budget || 1500) });
  say(`# Megamind remembers${rest.length ? ': ' + rest.join(' ') : ''}`, ...(r.lines.length ? r.lines : ['- no fault matches yet']), ...r.taste.slice(0, 4), ...r.lessons);
} else if (cmd === 'ladder') {
  const L = B.ladder(d), last = L.films.at(-1);
  if (!L.films.length) { say('The ladder: no finished film scored yet. A film is scored when its package stage is approved or the delivery gate is ingested.', 'Rungs: ' + B.RUNGS.join(' > ')); process.exit(0); }
  const top = d.prepare("SELECT n.*, (SELECT COUNT(DISTINCT src) FROM edges WHERE dst = n.id AND rel IN ('had','sent_back','shipped_with')) films FROM nodes n WHERE kind = 'fault' ORDER BY films DESC, n DESC LIMIT 3").all().filter(f => f.films > 1);
  say(`# The quality ladder: ${B.RUNGS.join(' > ')}`, '',
    L.enough ? `Rung: ${L.rung} (average ${Math.round(L.avg)} over the last 3 films: ${L.films.slice(-3).map(p => p.film.score).join(', ')}).` : `Only ${L.films.length} film(s) scored; the rung needs 3. Average so far ${Math.round(L.avg)} (that would be ${L.rung}).`,
    `Trend, last 10 films, oldest to newest: ${L.films.slice(-10).map(p => p.film.score).join(' ')}`,
    `Last film "${last.label}" scored ${last.film.score}. ${last.film.parts.length ? 'What cost the most: ' + last.film.parts.map(p => `${p.count} ${p.what}${p.known ? ` (${p.known} already known, double)` : ''} -${p.points}`).join('; ') : 'Nothing cost a point.'}`,
    `Recalled in its briefs and avoided: ${last.film.avoided} of ${last.film.recalled}.`,
    top.length ? 'The fastest way up, faults that keep coming back:\n' + top.map((f, i) => `  ${i + 1}. ${f.label} (in ${f.films} films, seen ${f.n}x)`).join('\n') : 'No fault has come back on a second film yet.');
} else if (cmd === 'fault') {
  const text = rest.join(' '); if (!text || !o.stage) fail('Use: megamind.mjs fault "text" --project <name> --stage <stage> [--check <check>]');
  B.healthWarn(d); const f = B.fault(d, { project: proj(o.project), stage: o.stage, text, check: o.check, source: 'megamind.mjs fault', how: 'seen' });
  say(f ? `Fault: ${f}` : 'Nothing to save: the text has no words once numbers and paths are taken out.');
} else if (cmd === 'fix') {
  const f = must(rest[0]), text = rest.slice(1).join(' '); if (!text) fail('Use: megamind.mjs fix <fault> "what fixed it" [--project p]');
  B.healthWarn(d); B.fixFaults(d, { project: proj(o.project), faults: [f], note: text, source: 'megamind.mjs fix' });
  say(`Fixed: ${label(f)} -> ${text}`);
} else if (cmd === 'link') {
  const [a, rel, b] = rest; if (!a || !rel || !b) fail('Use: megamind.mjs link <kind:key> <rel> <kind:key> [--how seen|inferred|unsure] [--score x]');
  const mk = s => { const m = s.match(/^([a-z]+):(.+)$/); return find(s) || (m ? B.ensure(d, m[1], m[2]) : null); }, A = mk(a), Bn = mk(b);
  B.healthWarn(d); say(B.link(d, A, rel, Bn, { how: o.how || 'inferred', score: o.score ? +o.score : undefined, source: 'megamind.mjs link' }) ? `Linked ${A} -${rel}-> ${Bn} (${o.how || 'inferred'})` : 'Not linked: a link needs two different nodes that exist.');
} else if (cmd === 'alias') {
  const t = must(rest[1]), k = t.split(':')[0], al = k + ':' + B.keyOf(k, rest[0]); if (!rest[0]) fail('Use: megamind.mjs alias "other name" <node>');
  d.prepare('INSERT INTO aliases(alias, id) VALUES (?,?) ON CONFLICT(alias) DO UPDATE SET id = excluded.id').run(al, t); say(`"${rest[0]}" now means ${t}.`);
} else if (cmd === 'ingest') {
  const f = rest[0]; if (!f || !fs.existsSync(f) || !o.project) fail('Use: megamind.mjs ingest <video>.audit.json --project <name>');
  const J = JSON.parse(fs.readFileSync(f, 'utf8')), lines = [];
  // every list of findings in the audit: an item counts unless it is marked planned, ok or passed
  (function walk(x, key) { if (Array.isArray(x)) { for (const y of x) { if (typeof y === 'string' && /flag|fault|fail|issue|problem|unplanned/i.test(key || '')) lines.push(y); else if (y && typeof y === 'object' && !y.planned && y.ok !== true && y.pass !== true && /flag|fault|fail|issue|problem|unplanned|check/i.test(key || '') && (y.kind || y.what || y.message || y.check || y.name)) lines.push(`${y.check || y.kind || y.what || y.name || ''}${y.at != null ? ' at ' + y.at + ' s' : ''}${y.message || y.why || y.note ? ': ' + (y.message || y.why || y.note) : ''}`); else walk(y, key); } } else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) walk(v, k); })(J, '');
  B.healthWarn(d); const p = proj(o.project), tool = J.tool || J.gate || 'delivery gate';
  for (const l of lines) B.fault(d, { project: p, stage: 'deliver', text: l, check: tool, rel: 'shipped_with', source: 'megamind.mjs ingest ' + path.basename(f) });
  B.markFinished(d, p);
  say(`Ingested ${path.basename(f)} for "${p}": ${lines.length} unplanned fault(s) at the delivery gate. The film is scored on the ladder (megamind.mjs ladder).`);
} else if (cmd === 'tray') {
  const T = B.trayRows(d); say(T.length ? `${T.length} item(s) wait for the watchdog's yes (not in memory, never recalled until then):` : 'The tray is empty: everything learned has been approved into memory.', ...T.map(r => `  - ${r.project} / ${r.stage} (${day(r.at)}): ${r.op.t} ${r.op.text || r.op.note || r.op.key || (r.op.a ? `${r.op.a.join(':')} -${r.op.rel}-> ${r.op.b.join(':')}` : '')}`));
} else if (cmd === 'health') {
  const h = B.health(d); say(`Megamind health: ${h.nodes} nodes, ${h.edges} links; ${h.dangling} dangling links, ${h.loops} self-loops, ${h.missing} missing nodes${h.shrank ? `; SHRANK from ${h.shrank} nodes (Megamind never deletes in bulk: restore a backup from the brain's backups folder)` : ''}. ${h.ok ? 'Healthy.' : 'NOT healthy.'}`);
  process.exitCode = h.ok ? 0 : 2;
} else if (cmd === 'path') {
  const a = must(rest[0]), b = must(rest[1]), prev = new Map([[a, null]]), q = [a];
  while (q.length && !prev.has(b)) { const x = q.shift(); for (const e of B.neighbours(d, x, true)) if (!prev.has(e.nid)) { prev.set(e.nid, { from: x, e }); q.push(e.nid); } }
  if (!prev.has(b)) { say(`No path from ${a} to ${b}.`); process.exit(0); }
  const steps = []; for (let x = b; prev.get(x); x = prev.get(x).from) steps.unshift(prev.get(x));
  say(`${label(a)}`, ...steps.map(({ from, e }) => `  ${e.src === from ? '-' + e.rel + '->' : '<-' + e.rel + '-'} ${label(e.nid)}   (${e.how} ${e.score}${e.superseded_by ? ', superseded' : ''}, ${e.source || ''})`));
} else if (cmd === 'explain') {
  const id = must(rest.join(' ')), n = B.getNode(d, id), r = B.rating(d, id);
  say(`${n.id}: ${n.label}`, `  seen ${n.n}x, first ${day(n.first)}, last ${day(n.last)}${r.preferred ? ', PREFERRED' : ''}${r.contested ? ', CONTESTED' : ''}`, `  ${JSON.stringify(n.data)}`,
    ...B.neighbours(d, id, true).map(e => `  ${e.dir === 'out' ? '-' + e.rel + '->' : '<-' + e.rel + '-'} ${label(e.nid)} (${e.how} ${e.score}, x${e.n}${e.superseded_by ? ', superseded by ' + e.superseded_by : ''}${e.source ? ', ' + e.source : ''})`));
} else if (cmd === 'rate') {
  const id = must(rest[0]), r = rest[1]; if (!['useful', 'dead_end', 'corrected'].includes(r)) fail('Use: megamind.mjs rate <node> useful|dead_end|corrected ["correction"]');
  d.prepare('INSERT INTO ratings(node, rating, correction, at) VALUES (?,?,?,?)').run(id, r, rest.slice(2).join(' ') ? B.clean(rest.slice(2).join(' ')) : null, Date.now());
  say(`Rated ${label(id)}: ${r}. node scripts/megamind.mjs reflect writes it into MEGAMIND-LESSONS.md.`);
} else if (cmd === 'reflect') {
  const R = [...new Set(d.prepare('SELECT node FROM ratings').all().map(r => r.node))].map(id => ({ id, r: B.rating(d, id) }));
  const rep = d.prepare("SELECT * FROM nodes WHERE kind = 'fault' ORDER BY json_extract(data, '$.resolved') ASC, n DESC LIMIT 8").all().filter(f => f.n > 1);
  const sec = (h, l) => [`## ${h}`, ...(l.length ? l : ['- nothing yet']), ''], f = B.dir('MEGAMIND-LESSONS.md');
  fs.writeFileSync(f, ['# Megamind lessons', '', 'Written by megamind.mjs reflect from the ratings and the graph (pure code, no model). Every stage brief reads it.', '',
    ...sec('Preferred (rated useful twice, never a dead end)', R.filter(x => x.r.preferred).map(x => '- ' + label(x.id))),
    ...sec('Contested (rated both ways: check before you trust it)', R.filter(x => x.r.contested).map(x => '- ' + label(x.id))),
    ...sec('Dead ends', R.filter(x => x.r.dead > x.r.useful && !x.r.contested).map(x => '- ' + label(x.id))),
    ...sec('Corrections', R.flatMap(x => x.r.corrections.map(c => `- ${label(x.id)}: ${c}`))),
    ...sec('Repeat faults', rep.map(x => `- ${x.label} (seen ${x.n}x${JSON.parse(x.data || '{}').resolved === false ? ', still open' : ''})`))].join('\n'));
  say('Written: ' + f);
} else if (cmd === 'report') {
  B.ladder(d);
  const deg = d.prepare("SELECT n.id, n.kind, n.label, (SELECT COUNT(*) FROM edges WHERE src = n.id OR dst = n.id) g FROM " + B.SEEN + " n").all(), D = new Map(deg.map(x => [x.id, x.g]));
  const hub = Math.max(3, ...deg.map(x => x.g).sort((a, b) => b - a).slice(0, 10).slice(-1)), projOf = id => d.prepare("SELECT src FROM edges WHERE dst = ? AND src LIKE 'project:%' UNION SELECT dst FROM edges WHERE src = ? AND dst LIKE 'project:%'").all(id, id).map(r => r.src);
  const sur = d.prepare('SELECT e.*, a.kind ak, b.kind bk FROM edges e JOIN ' + B.SEEN + ' a ON a.id = e.src JOIN ' + B.SEEN + ' b ON b.id = e.dst').all().filter(e => e.ak !== 'project' && e.bk !== 'project' && e.ak !== 'stage' && e.bk !== 'stage').map(e => {
    const pa = projOf(e.src), pb = projOf(e.dst); return { e, s: ({ unsure: 3, inferred: 2, seen: 1 })[e.how] + (e.ak !== e.bk ? 2 : 0) + (pa.length && pb.length && !pa.some(x => pb.includes(x)) ? 1 : 0) + (Math.min(D.get(e.src), D.get(e.dst)) <= 2 && Math.max(D.get(e.src), D.get(e.dst)) >= hub ? 1 : 0) }; }).sort((a, b) => b.s - a.s).slice(0, 8);
  const out = d.prepare("SELECT * FROM nodes WHERE kind IN ('style','tool','check')").all().map(n => ({ n, f: Object.values(JSON.parse(n.data || '{}').films || {}) })).filter(x => x.f.length).map(x => ({ ...x, avg: x.f.reduce((a, b) => a + b, 0) / x.f.length })).sort((a, b) => b.avg - a.avg);
  const nofix = d.prepare("SELECT * FROM nodes n WHERE kind = 'fault' AND NOT EXISTS (SELECT 1 FROM edges WHERE src = n.id AND rel = 'fixed_by') ORDER BY n DESC LIMIT 10").all();
  say('# Megamind report', '', '## God nodes (most connected, projects and stages left out)', ...deg.filter(x => !['project', 'stage'].includes(x.kind)).sort((a, b) => b.g - a.g).slice(0, 10).map(x => `- ${x.label} (${x.kind}, ${x.g} links)`), '',
    '## Surprising links (unsure 3, inferred 2, seen 1; +2 across kinds, +1 across projects, +1 a small node reaching a hub)', ...(sur.length ? sur.map(({ e, s }) => `- ${label(e.src)} -${e.rel}-> ${label(e.dst)} (${e.how}, score ${s}, ${e.source || ''})`) : ['- none yet']), '',
    '## What goes with the best films (average film score of the films that used it)', ...(out.length ? [...out.slice(0, 5), ...(out.length > 8 ? ['...'] : []), ...out.slice(5).slice(-3)].map(x => typeof x === 'string' ? x : `- ${x.n.label} (${x.n.kind}): ${Math.round(x.avg)} over ${x.f.length} film(s)`) : ['- no film scored yet']), '',
    '## Faults with no fix yet', ...(nofix.length ? nofix.map(f => `- ${f.label} (seen ${f.n}x)`) : ['- none']));
} else if (cmd === 'graph') {
  const f = path.resolve(rest[0] || B.dir('megamind.html'));
  const N = d.prepare('SELECT id, kind, label, n FROM ' + B.SEEN).all().map(n => [n.id, n.kind, n.label, n.n]), has = new Set(N.map(n => n[0])), E = d.prepare('SELECT src, dst, rel, how FROM edges WHERE superseded_by IS NULL').all().filter(e => has.has(e.src) && has.has(e.dst)).map(e => [e.src, e.dst, e.rel, e.how]);
  fs.writeFileSync(f, fs.readFileSync(path.join(here, 'megamind.html'), 'utf8').replace('__DATA__', () => JSON.stringify({ nodes: N, edges: E }).replace(/</g, '\\u003c')));
  say(`Written: ${f} (${N.length} nodes, ${E.length} links; open it in a browser, nothing is fetched)`);
} else if (cmd === 'export') {
  // --canvas [file]: the graph as a JSON Canvas for Obsidian, one column per kind (most-seen first), links with their relation
  if (!o.canvas) fail('megamind.mjs export --canvas [file.canvas]');
  const f = path.resolve(typeof o.canvas === 'string' ? o.canvas : rest[0] || B.dir('megamind.canvas')), { canvas } = await import('./canvas.js');
  const rows = d.prepare('SELECT id, kind, label, n FROM ' + B.SEEN + ' ORDER BY kind, n DESC').all(), has = new Set(rows.map(r => r.id)), kinds = [...new Set(rows.map(r => r.kind))], row = {};
  const COL = { fault: '1', fix: '4', lesson: '6', taste: '5', style: '3', tool: '2' };
  const nodes = rows.map(r => { const c = kinds.indexOf(r.kind), y = (row[c] = (row[c] ?? -1) + 1); return { id: String(r.id), text: `**${r.kind}**${r.n > 1 ? ` (seen ${r.n} times)` : ''}\n\n${r.label}`, x: c * 340, y: y * 150, w: 300, h: 130, color: COL[r.kind] } });
  const edges = d.prepare('SELECT src, dst, rel FROM edges WHERE superseded_by IS NULL').all().filter(e => has.has(e.src) && has.has(e.dst)).map(e => ({ from: String(e.src), to: String(e.dst), label: e.rel }));
  fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, canvas(nodes, edges));
  say(`Written: ${f} (${nodes.length} nodes, ${edges.length} links). Open it in Obsidian, or any JSON Canvas viewer.`);
} else fail('Unknown command. See the top of scripts/megamind.mjs.');

async function selfTest() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'megamind-test-')), brain = path.join(tmp, 'brain'); fs.mkdirSync(brain);
  const ok = (c, m) => { if (!c) { console.error('FAIL ' + m); process.exit(1); } };
  // an old brain (memory only, before 3.79.0) upgrades in place
  const { DatabaseSync } = await import('node:sqlite'), old = new DatabaseSync(path.join(brain, 'brain.sqlite'));
  old.exec('CREATE TABLE memory(id INTEGER PRIMARY KEY, type TEXT NOT NULL, about TEXT, text TEXT NOT NULL, source TEXT, at INTEGER NOT NULL)'); old.prepare("INSERT INTO memory(type, text, at) VALUES ('fact', 'kept', 1)").run(); old.close();
  process.env.ODYSSEUS_BRAIN = brain;
  const B = await import('./brain-store.js?megamind-test'), d = await B.open(), T0 = Date.now() - 10 * DAY;
  ok(['nodes', 'edges', 'aliases', 'tray', 'ratings'].every(t => d.prepare("SELECT 1 FROM sqlite_master WHERE name = ?").get(t)) && d.prepare('SELECT text FROM memory').get().text === 'kept', 'an old brain gets the graph tables and keeps its memory');
  // capture through the tray: nothing is recalled before the yes
  B.trayAdd(d, 'film-a', 'edit', { t: 'fault', text: 'jitter at 12.3 s on the pan', check: 'framegate.mjs audit', src: 'agents.mjs gate' });
  ok(B.trayAdd(d, 'film-a', 'edit', { t: 'fault', text: 'jitter at 12.3 s on the pan', check: 'framegate.mjs audit', src: 'agents.mjs gate' }) === 0, 'the same pending item is not trayed twice');
  ok(!B.megaRecall(d, { words: 'jitter', stage: 'edit' }).lines.length && B.trayRows(d).length === 1, 'the tray is never recalled');
  B.trayAdd(d, 'film-a', 'edit', { t: 'fix', note: 'clamped the camera once, not per frame' });
  ok(B.commitTray(d, 'film-a', 'edit') === 2 && !B.trayRows(d).length, 'the yes commits the tray');
  const J = B.idOf(d, 'fault', 'jitter at 40 s on the pan'), jf = B.getNode(d, J);
  ok(jf && jf.data.resolved === true && B.neighbours(d, J).some(e => e.rel === 'fixed_by'), 'the fault is fixed, and the numbers did not split it');
  const br = B.megaBrief(d, { stage: 'edit', project: 'film-b', words: 'edit' }).join('\n');
  ok(/jitter at .* on the pan/.test(br) && /fix: clamped the camera/.test(br) && /caught by framegate\.mjs audit/.test(br), 'the next brief recalls the fault with its fix and its check');
  // repeats merge; an alias makes two names one fault
  B.fault(d, { project: 'film-b', stage: 'edit', text: 'Jitter at 3.1 s on the pan', check: 'framegate.mjs audit', at: T0 + 5 * DAY });
  ok(B.getNode(d, J).n === 2 && B.getNode(d, J).data.resolved === false, 'a repeat bumps the count and reopens it');
  d.prepare('INSERT INTO aliases(alias, id) VALUES (?,?)').run('fault:' + B.keyOf('fault', 'camera judder'), J);
  ok(B.node(d, 'fault', 'camera judder', 'camera judder') === J && B.getNode(d, J).n === 3, 'an alias merges another name into the same fault');
  ok(!B.link(d, J, 'self', J) && !B.link(d, J, 'x', 'fault:nothing here') && B.health(d).ok, 'no self-loops, no dangling links, healthy');
  // a newer fix supersedes the older one, which stays as history
  B.fixFaults(d, { project: 'film-b', stage: 'edit', note: 'locked the camera on a tripod node' });
  const fx = B.neighbours(d, J, true).filter(e => e.rel === 'fixed_by');
  ok(fx.length === 2 && fx.filter(e => e.superseded_by).length === 1 && /tripod/.test(B.megaRecall(d, { words: 'jitter' }).lines[0]), 'the newest fix wins, the old one is kept');
  // the score: 100 - 3 a refusal - 4 a send-back - 8 a delivery fault - 10 a redo; a known fault costs double
  const a = B.ensure(d, 'project', 'film-a'), b = B.ensure(d, 'project', 'film-b');
  d.prepare("UPDATE edges SET first = ? WHERE src = ? AND rel = 'had'").run(T0, a);
  ok(B.filmScore(d, a).score === 97, 'one check refusal costs 3');
  B.fault(d, { project: 'film-b', stage: 'finish', text: 'captions over the face', rel: 'sent_back', check: 'watchdog', at: T0 + 6 * DAY });
  B.fault(d, { project: 'film-b', stage: 'deliver', text: 'skip or flash at 9.1 s', rel: 'shipped_with', check: 'delivery gate', at: T0 + 6 * DAY });
  B.trayAdd(d, 'film-b', 'script', { t: 'taste', text: 'the hook is too slow', loved: false }); B.commitTray(d, 'film-b', 'script');
  const sb = B.filmScore(d, b); ok(sb.score === 100 - 6 - 4 - 8 - 10 && sb.known === 1, 'a known fault costs double: 100 - 6 - 4 - 8 - 10 = 72');
  for (let i = 0; i < 9; i++) B.fault(d, { project: 'film-c', stage: 'edit', text: 'fault number ' + 'abcdefghi'[i], rel: 'shipped_with' });
  ok(B.filmScore(d, B.idOf(d, 'project', 'film-c')).score === 28 && (B.fault(d, { project: 'film-c', stage: 'edit', text: 'one more fault', rel: 'redo' }), true), 'the score is counted per fault');
  for (let i = 0; i < 4; i++) B.fault(d, { project: 'film-c', stage: 'edit', text: 'more trouble ' + 'abcd'[i], rel: 'shipped_with' });
  ok(B.filmScore(d, B.idOf(d, 'project', 'film-c')).score === 0, 'the score never goes below 0');
  // recalled and avoided: film-b's brief recalled the jitter; film-d is recalled it and never had it
  B.megaBrief(d, { stage: 'edit', project: 'film-d' }); const fd = B.filmScore(d, B.idOf(d, 'project', 'film-d')); ok(fd.avoided >= 1 && fd.avoided === fd.recalled && fd.score === 100, 'a recalled fault that did not recur counts as avoided');
  // the rung: the average of the last 3 films, in tenths
  ok([[0, '240p'], [9.9, '240p'], [10, '480p'], [29.9, '720p'], [30, '1080p'], [45, '2K'], [55, '4K'], [65, '8K'], [79.9, '16K'], [80, 'IMAX'], [89.9, 'IMAX'], [90, 'Sphere'], [100, 'Sphere']].every(([x, r]) => B.rungOf(x) === r), 'rung boundaries');
  for (const [p, t] of [['film-a', 1], ['film-b', 2], ['film-c', 3]]) B.markFinished(d, p, T0 + t * DAY);
  const L = B.ladder(d); ok(L.enough && L.films.map(p => p.film.score).join() === '97,72,0' && Math.round(L.avg) === 56 && L.rung === '4K', 'the ladder averages the last 3 films: (97 + 72 + 0) / 3 = 56, 4K');
  // decay: an old fault fades unless it recurs; an approved lesson never fades
  B.fault(d, { project: 'film-e', stage: 'sound', text: 'music drowns the voice', at: Date.now() - 120 * DAY }); B.fault(d, { project: 'film-e', stage: 'sound', text: 'voice too quiet on a phone', at: Date.now() });
  const sr = B.megaRecall(d, { stage: 'sound' }); ok(sr.faults[0].label.startsWith('voice too quiet'), 'a 120-day-old fault ranks below a fresh one');
  B.propose(d, 'Clamp the camera once per shot to stop the jitter.', 'test'); d.prepare("UPDATE lessons SET status = 'approved', at = ?").run(Date.now() - 400 * DAY);
  ok(B.megaRecall(d, { words: 'clamp camera' }).lessons.some(l => /Clamp the camera/.test(l)) && B.neighbours(d, B.idOf(d, 'lesson', 'Clamp the camera once per shot to stop the jitter.')).some(e => e.rel === 'learned_from' && e.how === 'unsure' && e.nid === J), 'approved lessons never fade, and link to the fault they came from as unsure');
  // ratings: preferred after two useful, contested when rated both ways
  const ins = (id, r, at) => d.prepare('INSERT INTO ratings(node, rating, correction, at) VALUES (?,?,?,?)').run(id, r, null, at);
  ins(J, 'useful', Date.now() - DAY); ins(J, 'useful', Date.now()); const cap = B.idOf(d, 'fault', 'captions over the face'); ins(cap, 'useful', Date.now()); ins(cap, 'dead_end', Date.now());
  ok(B.rating(d, J).preferred && !B.rating(d, cap).preferred && B.rating(d, cap).contested && Math.abs(B.rating(d, J).useful - 1.977) < 0.01, 'ratings decay, two useful = preferred, both ways = contested');
  { const c = B.clean('saw it in D:\\work\\someone\\film\\a.mp4 and /home/someone/b.mp4, mail me at a.b@c.com'); ok(/<file>.*<file>/.test(c) && !/someone|@/.test(c), 'no paths with user names, no emails: ' + c); }
  d.close();
  // the CLI and the watchdog on a real project: a broken promise is sent back and nothing reaches memory; after the fix and
  // the yes the tray is in the graph and the next project's brief recalls it
  const env = { ...process.env, ODYSSEUS_BRAIN: brain }, run = (s, ...a) => { const r = spawnSync(process.execPath, [path.join(here, s), ...a], { encoding: 'utf8', env }); return { code: r.status, out: (r.stdout || '') + (r.stderr || '') }; };
  const mk = t => { const w = path.join(tmp, t.replace(/ /g, '')); run('project.mjs', 'new', t, '--in', w, '--rights', 'licensed'); const p = fs.readdirSync(w).map(x => path.join(w, x)).find(x => fs.existsSync(path.join(x, 'project.json')));
    const bf = path.join(p, 'brief.md'); fs.writeFileSync(bf, fs.readFileSync(bf, 'utf8').replace(/\*\*Who:\*\*[^\n]*/, '**Who:** night drivers').replace(/\*\*Where:\*\*[^\n]*/, '**Where:** shorts').replace(/\*\*After watching they will:\*\*[^\n]*/, '**After watching they will:** check their tyres').replace(/\*\*Length and shape:\*\*[^\n]*/, '**Length and shape:** 60 s, 9:16').replace(/\*\*What we already have:\*\*[^\n]*/, '**What we already have:** my voice')); return p; };
  const p1 = mk('Mega one'), n1 = path.basename(p1);
  run('project.mjs', 'pick', 'look', 'film-noir', p1); run('project.mjs', 'pick', 'look', 'watercolor', p1);
  const g0 = run('agents.mjs', 'gate', 'purpose', p1);
  ok(g0.code === 2 && /promised look "film-noir", made "watercolor"/.test(g0.out), 'a pick changed without the maker\'s yes is a broken promise: sent back');
  run('agents.mjs', 'department', 'purpose', p1); const sh = path.join(p1, 'departments', 'purpose.md'); fs.writeFileSync(sh, fs.readFileSync(sh, 'utf8').replace(/^(\s*)Done: $/gm, '$1Done: checked, see brief.md'));
  const t1 = run('megamind.mjs', 'tray'), r1 = run('megamind.mjs', 'recall', 'department', 'sheet');
  ok(/no department sheet/.test(t1.out) && !/no department sheet/.test(r1.out) && /promised look/.test(run('megamind.mjs', 'recall', 'promised', 'look').out), 'the refusal waits in the tray, out of recall; the watchdog\'s send-back is stored at once');
  run('project.mjs', 'pick', 'look', 'watercolor', p1, '--yes');
  const g1 = run('agents.mjs', 'gate', 'purpose', p1); ok(g1.code === 0 && /Handed to the watchdog/.test(g1.out), 'with the maker\'s yes the promise holds and the hand-in passes: ' + g1.out.slice(-300));
  fs.appendFileSync(path.join(p1, 'watchdog', 'purpose.md'), '\n## Notes\nWho: night drivers, specific. Length: honest for Shorts.\n');
  const v = run('watchdog.mjs', 'verdict', 'purpose', p1, '--approve'); ok(v.code === 0, 'the watchdog approves: ' + v.out.slice(-300));
  ok(/tray is empty/.test(run('megamind.mjs', 'tray').out), 'the yes moved the tray into memory');
  const p2 = mk('Mega two'), b2 = run('agents.mjs', 'brief', 'purpose', p2);
  ok(/## Megamind remembers/.test(b2.out) && /no department sheet/.test(b2.out) && /fix:/.test(b2.out), 'the next project\'s brief recalls it, with its fix: ' + b2.out.slice(-600));
  const ms = path.join(here, '..', '..', '..', '..', 'tools', 'maker-says.mjs'); // the maker types it (F8): tests write the host's turn; an installed plugin has no such writer
  if (fs.existsSync(ms)) { const M = await import('file://' + ms.replace(/\\/g, '/')), fx = M.fixtureSkill(path.join(here, '..')); M.say('yes, the purpose is right'); // the gate runs from a copy that reads the test's disposable account: the real reader reads the account's own home, where no test writes
    const ga = spawnSync(process.execPath, [path.join(fx, 'scripts', 'agents.mjs'), 'gate', 'purpose', p1, '--approve', '--maker-said', 'yes, the purpose is right'], { encoding: 'utf8', env });
    ok(ga.status === 0 && /maker approved|approved/.test(run('megamind.mjs', 'explain', 'project:' + n1).out), 'the maker\'s OK is in the graph: ' + ((ga.stdout || '') + (ga.stderr || '')).slice(-300)); }
  const au = path.join(tmp, 'film.mp4.audit.json'); fs.writeFileSync(au, JSON.stringify({ clean: false, flags: [{ at: 4.2, frames: 1, kind: 'skip or flash', planned: false }, { at: 9, frames: 2, kind: 'strobe', planned: true, why: 'lightning' }] }));
  ok(/1 unplanned fault/.test(run('megamind.mjs', 'ingest', au, '--project', p1).out) && /Last film "[^"]+" scored \d+/.test(run('megamind.mjs', 'ladder').out), 'the delivery gate is ingested and the film scored');
  const html = path.join(tmp, 'g.html'); run('megamind.mjs', 'graph', html);
  ok(fs.existsSync(html) && !/https?:\/\/(?!www\.w3)/.test(fs.readFileSync(html, 'utf8')) && /skip or flash/.test(fs.readFileSync(html, 'utf8')), 'the graph page is self-contained and holds the graph');
  ok(/god nodes/i.test(run('megamind.mjs', 'report').out) && run('megamind.mjs', 'health').code === 0 && /->/.test(run('megamind.mjs', 'path', 'project:' + n1, 'stage:deliver').out), 'report, health and path run');
  run('megamind.mjs', 'rate', 'skip or flash', 'useful'); run('megamind.mjs', 'rate', 'skip or flash', 'useful'); run('megamind.mjs', 'reflect');
  ok(/## Preferred[^#]*skip or flash/.test(fs.readFileSync(path.join(brain, 'MEGAMIND-LESSONS.md'), 'utf8')), 'reflect writes the preferred node into MEGAMIND-LESSONS.md');
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log('megamind self-test: ok');
}
