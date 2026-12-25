#!/usr/bin/env node
// Standing loops: jobs a maker sets once for a channel or a project, which Odysseus runs on a cadence by itself, with no hosted
// service. A loop lives in loops.json in that folder: its cadence, its kind (open runs forever, closed ends when its goal is met),
// cheap scripts that run first, the job (one of this skill's scripts, or a brief for the agent), its state and its history.
// Ideas from superdesigndev/loopany-platform (MIT), written in our own words. See guides/loops.md.
//   node scripts/loops.mjs due [folder] [--json]           loops due now, briefs waiting for the agent, paused loops, steps held for the maker
//   node scripts/loops.mjs run <name> [--in <folder>] [--force]   one run (exec) under a lease: the pre-stage scripts, then the job; a guarded loop skips when nothing changed (--force runs)
//   node scripts/loops.mjs tick [folder]                   every due loop once: what a scheduler calls
//   node scripts/loops.mjs report <name> --ok|--fail|--nothing-new [--note "..."] [--set key=value,key=value] [--hold "..."]   the agent's run, recorded
//   node scripts/loops.mjs add <folder> --name <name> (--every 7d | --cron "0 9 * * 1") [--kind open|closed --goal "..."] [--pre "loop.mjs due {folder} --json ; ..."]
//        [--nothing "<regex>"] [--done "<regex>"] (--job "loop.mjs board {folder}" | --brief "...") [--starter trends|results|comments] [--fast] [--tz Europe/London] [--max-fails 3]
//        [--watch "results.json, notes.md"]   guarded: a due run does work only when a watched file changed and nothing waits on the maker (guides/long-runs.md)
//   node scripts/loops.mjs list [folder] | pause <name> [--why ".."] | resume <name> | finish <name> [--note ".."] | clear <name>   (--in <folder> for a name)
//   node scripts/loops.mjs evolve <name> [--every ..|--cron ..] [--brief ".."] [--job ".."] [--pre ".."] [--watch ".."] [--yes]   the only pass that rewrites a loop's brief or cadence
//   node scripts/loops.mjs starters <channel>              the three starter loops, offered as commands (creates nothing)
//   node scripts/loops.mjs schedule [folder]               the one line for Task Scheduler, cron or a Claude Code scheduled task (installs nothing)
//   node scripts/loops.mjs --test
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { take, release, fingerprint, decide, writeCard, leaseLine, CARD } from './guard.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2), o = {}, pos = [];
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[++i]; else pos.push(argv[i]);
const [cmd, ...rest] = pos, str = k => (o[k] && o[k] !== true ? String(o[k]) : '');
const die = (m, code = 1) => { console.error(m); process.exit(code); };
const J = f => JSON.parse(fs.readFileSync(f, 'utf8')), W = (f, x) => fs.writeFileSync(f, JSON.stringify(x, null, 2) + '\n');
const FILE = 'loops.json', DAY = 864e5, HIST = 60;
const localTz = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

// ---- cadence: "every 7d" or a five-field cron line, read in the maker's timezone
export function everyMs(s) { const m = String(s).trim().match(/^(\d+(?:\.\d+)?)\s*(m|min|h|d|w)$/i); if (!m) throw new Error(`"${s}" is not a cadence: write 30m, 12h, 1d, 7d or 2w`); return +m[1] * { m: 6e4, min: 6e4, h: 36e5, d: DAY, w: 7 * DAY }[m[2].toLowerCase()]; }
function cronField(f, lo, hi) {
  const S = new Set();
  for (const part of f.split(',')) {
    const [r, st] = part.split('/'), step = st === undefined ? 1 : +st; let [a, b] = r === '*' ? [lo, hi] : r.split('-').map(Number); if (b === undefined) b = st === undefined ? a : hi;
    if (!(step >= 1) || !Number.isInteger(a) || !Number.isInteger(b) || a < lo || b > hi || a > b) throw new Error(`the cron field "${f}" is not valid (${lo} to ${hi})`);
    for (let x = a; x <= b; x += step) S.add(x);
  }
  return S;
}
export function parseCron(c) {
  const p = String(c).trim().split(/\s+/); if (p.length !== 5) throw new Error(`"${c}" is not a cron line: five fields, minute hour day month weekday (0 9 * * 1 is Mondays at 9:00)`);
  const dow = new Set([...cronField(p[4], 0, 7)].map(x => x % 7));
  return { mi: cronField(p[0], 0, 59), h: cronField(p[1], 0, 23), dom: cronField(p[2], 1, 31), mon: cronField(p[3], 1, 12), dow, domAll: p[2] === '*', dowAll: p[4] === '*' };
}
const fmts = new Map();
function parts(d, tz) {
  let f = fmts.get(tz); if (!f) fmts.set(tz, f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', weekday: 'short' }));
  const x = {}; for (const p of f.formatToParts(d)) x[p.type] = p.value;
  return { y: +x.year, mo: +x.month, d: +x.day, h: +x.hour % 24, mi: +x.minute, dow: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(x.weekday) };
}
// the first minute after `after` that the cron line names, in tz (null if none within 400 days)
export function nextCron(c, after, tz) {
  const C = parseCron(c); let t = Math.floor(after.getTime() / 6e4) * 6e4 + 6e4; const end = t + 400 * DAY;
  while (t < end) {
    const x = parts(new Date(t), tz), day = C.mon.has(x.mo) && (C.domAll || C.dowAll ? C.dom.has(x.d) && C.dow.has(x.dow) : C.dom.has(x.d) || C.dow.has(x.dow));
    if (!day) { t += ((24 - x.h) * 60 - x.mi) * 6e4; continue; }
    if (!C.h.has(x.h)) { t += (60 - x.mi) * 6e4; continue; }
    if (!C.mi.has(x.mi)) { t += 6e4; continue; }
    return new Date(t);
  }
  return null;
}
// the cadence floor: faster than once a day only when the maker set it (fast: true at add, never by evolve)
export function tooFast(l) { if (l.every) return everyMs(l.every) < DAY; const C = parseCron(l.cron); return C.mi.size > 1 || C.h.size > 1; }
export function nextRun(l, tz) { const base = l.last ? new Date(l.last) : null; if (l.every) return base ? new Date(base.getTime() + everyMs(l.every)) : new Date(l.created); return nextCron(l.cron, base || new Date(new Date(l.created).getTime() - 6e4), tz); }
export const isDue = (l, tz, now) => l.status === 'active' && !l.waiting && (n => !!n && n <= now)(nextRun(l, tz));
const when = (d, tz) => { if (!d) return 'never'; const x = parts(new Date(d), tz), z = n => String(n).padStart(2, '0'); return `${x.y}-${z(x.mo)}-${z(x.d)} ${z(x.h)}:${z(x.mi)}`; };

// ---- steps: only this skill's own scripts run in a loop. A step that would spend credits or post is held for the maker, never run.
export function tokens(s) { const out = []; for (const m of String(s).matchAll(/"([^"]*)"|'([^']*)'|(\S+)/g)) out.push(m[1] ?? m[2] ?? m[3]); return out; }
export function stepOf(s) { const t = Array.isArray(s) ? [...s] : tokens(s); if (!t.length) throw new Error('an empty step'); t[0] = path.basename(t[0]); if (!/^[a-z0-9-]+\.(mjs|js)$/.test(t[0]) || !fs.existsSync(path.join(here, t[0]))) throw new Error(`"${t[0]}" is not one of this skill's scripts: a loop runs only those (anything else goes in the brief for the agent)`); if (t[0] === 'loops.mjs') throw new Error('a loop cannot run loops.mjs'); return t; }
const steps = s => !s ? [] : Array.isArray(s) ? s.map(stepOf) : String(s).split(/\s;\s/).map(x => x.trim()).filter(Boolean).map(stepOf);
export function holdOf(s) {
  const [sc, ...a] = s;
  if (sc === 'spend.mjs' && a.includes('--add')) return 'spends credits';
  if (sc === 'critic.mjs' && a[0] === 'run') return 'spends credits (another model reviews)';
  if (a.some(x => /^--(approve|upload|post|send)$/.test(x)) || sc === 'publish.mjs' && !a.some(x => /^--(plan|check)$/.test(x))) return 'posts';
  if (a.some(x => /^--(yes|ok)$/.test(x))) return "stands for the maker's yes";
  return null;
}
const sub = (s, dir) => s.map(x => String(x).replaceAll('{folder}', dir));
function runStep(s, dir) { const r = spawnSync(process.execPath, [path.join(here, s[0]), ...sub(s.slice(1), dir)], { cwd: dir, encoding: 'utf8', timeout: 600000, env: process.env }); return { ok: r.status === 0, out: ((r.stdout || '') + (r.stderr || '') + (r.error ? r.error.message : '')).trim() }; }
// a brief that brings in spending or posting (a sentence about it with no never, not, no or hold in it) needs the maker's yes
export const risky = t => String(t || '').split(/[.;\n!?]/).some(x => /\b(spend|credit|paid|buy|purchase|post|publish|upload|schedul)\w*/i.test(x) && !/\b(never|not|no|don't|hold|held|without)\b/i.test(x));

// ---- files
export function scan(dir, depth = 4, found = []) {
  if (depth < 0 || !fs.existsSync(dir) || fs.existsSync(path.join(dir, 'styles.json'))) return found;
  if (fs.existsSync(path.join(dir, FILE))) found.push(path.join(dir, FILE));
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) if (e.isDirectory() && !/^(\.|node_modules$|examples$|loops$)/.test(e.name)) scan(path.join(dir, e.name), depth - 1, found);
  return found;
}
const load = f => { const x = J(f); x.loops ||= []; x.timezone ||= localTz(); return x; };
function find(name, root = str('in') || '.') {
  const hits = []; for (const f of scan(path.resolve(root))) { const D = load(f), l = D.loops.find(x => x.name === name); if (l) hits.push({ f, D, l, dir: path.dirname(f) }); }
  if (!hits.length) die(`No loop called "${name}" in ${path.resolve(root)} or below: loops.mjs list shows them.`);
  if (hits.length > 1) die(`"${name}" is in more than one folder: add --in <folder>.\n${hits.map(h => '  ' + h.dir).join('\n')}`);
  return hits[0];
}
const log = (l, now, role, did, note = '') => { l.history = [...(l.history || []), { at: now.toISOString(), role, did, ...(note ? { note: String(note).split('\n')[0].slice(0, 200) } : {}) }].slice(-HIST); };
const hold = (l, now, what, step) => { l.held = [...(l.held || []), { at: now.toISOString(), what, ...(step ? { step: step.join(' ') } : {}) }]; };
function fail(l, now, role, note) { l.fails = (l.fails || 0) + 1; log(l, now, role, 'fail', note); if (l.fails >= (l.maxFails || 3)) { l.status = 'paused'; l.why = `${l.fails} failures in a row; the last: ${String(note).split('\n')[0].slice(0, 160)}`; log(l, now, 'breaker', 'paused', l.why); } }

// ---- the guarded heartbeat (guides/long-runs.md): a run spends work only when something changed. A held job is never run twice
// while the maker has not dealt with it; a guarded loop (--watch) also skips while any step waits on the maker, and while its
// watched files are as the last run left them. --force runs anyway. Returns the one line to print, or '' to run.
const watchList = s => { const w = (Array.isArray(s) ? s : String(s).split(/\s*[,;]\s*/)).map(x => String(x).trim()).filter(Boolean); for (const x of w) if (path.isAbsolute(x) || x.split(/[\\/]/).includes('..')) throw new Error(`--watch names files inside the loop's folder, not "${x}"`); return w; };
export function skipOf(l, dir) {
  const job = l.job?.script ? l.job.script.join(' ') : '', jobHeld = job && holdOf(l.job.script) && (l.held || []).find(h => h.step === job);
  const waiting = jobHeld ? jobHeld.what : l.watch && (l.held || []).length ? l.held[0].what : '';
  return decide({ waiting, same: !!l.watch && !!l.fp && l.fp === fingerprint(dir, { watch: l.watch }).all }).say || '';
}
// ---- one run (exec). Returns what happened; the caller saves the file.
export function runLoop(D, l, dir, now = new Date(), { force = false } = {}) {
  if (l.status === 'active' && !l.waiting && !force) { const s = skipOf(l, dir); if (s) { l.last = now.toISOString(); log(l, now, 'exec', 'skipped', s.slice(6)); return { did: 'skip', say: `${s} (${l.name})` }; } }
  const r = runOnce(D, l, dir, now);
  if (l.watch && r.did !== 'refused') l.fp = fingerprint(dir, { watch: l.watch }).all; // what this run read and left: the next run compares with it
  return r;
}
// the loop's recovery card, loops/<name>/card.md: goal, done-when, the last evidence, the next step, who it waits on, the lease
export function loopCard(D, l, dir, by) {
  const h = (l.history || []).at(-1), held = l.held || [], first = s => String(s || '').split(/(?<=[.!?])\s/)[0];
  return writeCard(path.join(dir, 'loops', l.name, CARD), `Loop card: ${l.name} (${l.kind}, ${l.every ? 'every ' + l.every : 'cron ' + l.cron}, ${l.status}${l.watch ? ', guarded' : ''})`, {
    by, goal: l.goal || (l.job.brief ? first(l.job.brief) : 'runs ' + l.job.script.join(' ')),
    done: l.kind === 'closed' ? `${l.goal}${l.done ? ` (or a pre-stage output matching /${l.done}/)` : ''}` : 'never: an open loop runs until the maker pauses it',
    evidence: h ? `${when(h.at, D.timezone)} ${h.role}: ${h.did}${h.note ? ' (' + h.note + ')' : ''}` : 'no run yet',
    next: l.status === 'finished' ? 'nothing: the loop is finished' : l.status === 'paused' ? `the maker resumes it after a fix: loops.mjs resume ${l.name} --in "${dir}"` : l.waiting ? `the agent does the brief ${l.brief} and records it: loops.mjs report ${l.name} --in "${dir}"` : `the next run, ${when(nextRun(l, D.timezone), D.timezone)}: loops.mjs run ${l.name} --in "${dir}"`,
    waiting: held.length ? `the maker for ${held[0].what}${held.length > 1 ? ` (and ${held.length - 1} more held)` : ''}` : l.status === 'paused' ? `the maker: paused (${l.why || 'by the maker'})` : l.waiting ? 'the agent (a brief is waiting)' : 'nothing',
    lease: leaseLine(dir, ['loop-' + l.name]) });
}
function runOnce(D, l, dir, now) {
  if (l.status === 'paused') return { did: 'refused', say: `${l.name} is paused (${l.why || 'by the maker'}). Resume it with loops.mjs resume ${l.name}.` };
  if (l.status === 'finished') return { did: 'refused', say: `${l.name} is finished.` };
  if (l.waiting) return { did: 'refused', say: `${l.name} has a brief waiting for the agent since ${when(l.waiting, D.timezone)}: do it and record it with loops.mjs report ${l.name} first.` };
  const ctx = []; let broke = null;
  for (const s of l.pre || []) {
    const h = holdOf(s); if (h) { hold(l, now, `pre-stage step ${h}`, s); ctx.push({ step: s.join(' '), ok: true, out: `(held for the maker: it ${h})` }); continue; }
    const r = runStep(s, dir); ctx.push({ step: s.join(' '), ...r }); if (!r.ok) { broke = `${s.join(' ')} failed: ${r.out.split('\n').pop() || 'no output'}`; break; }
  }
  const text = ctx.map(c => c.out).join('\n');
  l.last = now.toISOString();
  if (!broke && l.kind === 'closed' && l.done && new RegExp(l.done, 'm').test(text)) { l.status = 'finished'; l.finished = now.toISOString(); l.fails = 0; log(l, now, 'exec', 'finished', `goal met: ${l.goal || l.done}`); return { did: 'finished', say: `${l.name}: goal met (${l.goal || l.done}). The loop is closed.` }; }
  if (!broke && l.nothing && new RegExp(l.nothing, 'm').test(text)) { l.fails = 0; log(l, now, 'exec', 'nothing new'); return { did: 'nothing new', say: `${l.name}: nothing new.` }; }
  if (l.job?.script) {
    if (broke) { fail(l, now, 'exec', broke); return { did: 'fail', say: `${l.name}: the pre-stage failed, so the job did not run. ${broke}${l.status === 'paused' ? `\nPaused: ${l.why}` : ''}` }; }
    const h = holdOf(l.job.script); if (h) { hold(l, now, `the job ${h}`, l.job.script); log(l, now, 'exec', 'held', `the job ${h}`); return { did: 'held', say: `${l.name}: the job ${h}, so it is held for the maker (loops.mjs due lists it).` }; }
    const r = runStep(l.job.script, dir);
    if (!r.ok) { fail(l, now, 'exec', r.out.split('\n').pop() || 'failed with no output'); return { did: 'fail', say: `${l.name}: the job failed.\n${r.out.slice(-800)}${l.status === 'paused' ? `\nPaused: ${l.why}` : ''}` }; }
    l.fails = 0; log(l, now, 'exec', 'ok', r.out.split('\n').filter(Boolean).pop() || ''); return { did: 'ok', say: `${l.name}: done.\n${r.out.slice(-1500)}` };
  }
  // an agent's job: write the brief, with the pre-stage output (and any failure) as context; the agent reports back
  const bd = path.join(dir, 'loops', l.name); fs.mkdirSync(bd, { recursive: true });
  const bf = path.join(bd, `${now.toISOString().slice(0, 16).replace(/[:T]/g, '-')}.md`), sz = JSON.stringify(l.state || {}, null, 2);
  const B = [`# Loop run: ${l.name} (${l.kind}${l.goal ? `, goal: ${l.goal}` : ''})`, '', `Folder: ${dir}`, `Role: exec. You do the job below once and record it; you cannot change this loop's brief or cadence (propose a change with loops.mjs evolve, which needs the maker's yes when it would spend credits or change what gets posted).`, '',
    '## The job', '', String(l.job.brief).replaceAll('{folder}', dir), '',
    '## Rules for every run', '', '- Never spend credits and never post, schedule or upload. A step that would is held: record it with `--hold "what, and why"` and the maker sees it at the next wake.', '- Nothing new is a clean stop: `--nothing-new`, one line, no invented activity.', '- Something broke: `--fail --note "what"`. Three failures in a row pause the loop.', '',
    `## State carried from the last run`, '', '```json', sz, '```', '',
    '## The last runs', '', ...((l.history || []).slice(-5).map(h => `- ${when(h.at, D.timezone)} ${h.role}: ${h.did}${h.note ? ' (' + h.note + ')' : ''}`)), ...(l.history?.length ? [] : ['- none']), '',
    '## The pre-stage', '', ...(ctx.length ? ctx.map(c => `### ${c.step}: ${c.ok ? 'ok' : 'FAILED'}\n\n\`\`\`\n${c.out.slice(-1500) || '(no output)'}\n\`\`\`\n`) : ['(none)']), ...(broke ? ['', `**The pre-stage failed:** ${broke}. Work out why from the output above; fix it inside this run if you can, else report --fail.`] : []), '',
    '## When done', '', '```', `node scripts/loops.mjs report ${l.name} --in "${dir}" --ok --note "one line" [--set key=value] [--hold "..."]`, `node scripts/loops.mjs report ${l.name} --in "${dir}" --nothing-new`, `node scripts/loops.mjs report ${l.name} --in "${dir}" --fail --note "what broke"`, ...(l.kind === 'closed' ? [`node scripts/loops.mjs finish ${l.name} --in "${dir}" --note "how the goal was met"`] : []), '```', ''];
  fs.writeFileSync(bf, B.join('\n')); l.waiting = now.toISOString(); l.brief = path.relative(dir, bf); log(l, now, 'exec', 'waiting', 'brief written for the agent');
  return { did: 'waiting', brief: bf, say: `${l.name}: a brief for the agent is in ${bf}${broke ? ` (the pre-stage failed: ${broke})` : ''}.` };
}

export function report(l, now, { ok, failed, nothing, note, set, held }) {
  if (!l.waiting) throw new Error(`${l.name} has no run waiting for a report.`);
  if ([ok, failed, nothing].filter(Boolean).length !== 1) throw new Error('say one of --ok, --fail or --nothing-new');
  delete l.waiting; delete l.brief;
  if (set) for (const kv of String(set).split(',')) { const i = kv.indexOf('='); if (i < 1) throw new Error(`--set takes key=value, not "${kv}"`); const k = kv.slice(0, i).trim(), v = kv.slice(i + 1).trim(); let x = v; try { x = JSON.parse(v); } catch { } l.state = { ...(l.state || {}), [k]: x }; }
  if (held) hold(l, now, held);
  if (failed) return fail(l, now, 'exec', note || 'the agent reported a failure');
  l.fails = 0; log(l, now, 'exec', nothing ? 'nothing new' : 'ok', nothing ? '' : note || (held ? 'held: ' + held : ''));
}

// ---- the starter loops: offered to a channel, never made without the maker's yes
export const STARTERS = {
  trends: { name: 'trend-digest', kind: 'open', every: '7d', pre: 'loop.mjs trend {folder}', brief: 'Trend scout for this channel (parts/loop.md, "Trend scout"): look for what is rising on its topic with the connected read-only tools or a web search; a search that costs credits is held, never run. Keep at most three ideas that fit the channel and its formula, never a copy of one video, and save each with loop.mjs trend {folder} --idea "..." --source <tool> --why "...". Nothing rising that fits: report --nothing-new.' },
  results: { name: 'results-check-in', kind: 'open', every: '1d', pre: 'loop.mjs due {folder} --json', nothing: '^\\s*\\[\\s*\\]\\s*$', brief: 'Numbers are owed (the pre-stage lists them). For each, fetch them with a connected stats tool when the video has a saved link (parts/loop.md, "Results that arrive by themselves") and log them with loop.mjs result. A number that clashes with one already logged is not logged over it. What no tool returns (sales, money spent and earned) is held for the maker: --hold "ask for ...".' },
  comments: { name: 'comments-sweep', kind: 'open', every: '3d', brief: 'Read the new comments on the latest videos with a connected read-only tool, save them to comments/<date>.txt in this folder, then run comments.mjs comments/<date>.txt --out comments/<date>-replies.md --channel {folder} and draft each reply in the maker\'s voice (guides/promote.md, Comments). Replies are never posted by a loop: hold them for the maker (--hold "replies ready in ..."). No new comments: report --nothing-new.' },
};

export function make(o2, now = new Date()) {
  const st = o2.starter ? STARTERS[o2.starter] || (() => { throw new Error('--starter is one of: ' + Object.keys(STARTERS).join(', ')); })() : {};
  const x = { ...st, ...Object.fromEntries(Object.entries(o2).filter(([, v]) => v !== '' && v !== undefined)) };
  if (!x.name || !/^[a-z0-9][a-z0-9-]*$/.test(x.name)) throw new Error('--name: lower-case letters, numbers and dashes, such as trend-digest');
  if (st.every && o2.cron && !o2.every) delete x.every; // a starter's cadence gives way to the maker's
  if (!!x.every === !!x.cron) throw new Error('give one cadence: --every 7d or --cron "0 9 * * 1"');
  const kind = x.kind || 'open'; if (!['open', 'closed'].includes(kind)) throw new Error('--kind is open (runs forever) or closed (ends when its goal is met)');
  if (kind === 'closed' && !x.goal) throw new Error('a closed loop needs its --goal, such as "this Short reaches 10k views"');
  if (!!x.job === !!x.brief) throw new Error('give the job: --job "<one of this skill\'s scripts and its words>" or --brief "what the agent does each run"');
  const l = { name: x.name, kind, ...(x.goal ? { goal: x.goal } : {}), ...(x.every ? { every: x.every } : { cron: x.cron }), ...(x.fast ? { fast: true } : {}), ...(x.watch ? { watch: watchList(x.watch) } : {}), pre: steps(x.pre), ...(x.nothing ? { nothing: x.nothing } : {}), ...(x.done ? { done: x.done } : {}), job: x.job ? { script: stepOf(x.job) } : { brief: x.brief }, maxFails: +(x.maxFails || 3), status: 'active', fails: 0, created: now.toISOString(), state: {}, history: [], held: [] };
  if (l.every) everyMs(l.every); else parseCron(l.cron);
  for (const r of [l.nothing, l.done]) if (r) new RegExp(r);
  if (tooFast(l) && !l.fast) throw new Error('This runs more than once a day. Loops run at most daily unless the maker asks for faster: add --fast only with their yes.');
  if (!(l.maxFails >= 1)) throw new Error('--max-fails is a number, 1 or more');
  return l;
}

export function evolve(l, ch, yes) {
  const n = { ...l, ...(ch.every ? { every: ch.every, cron: undefined } : {}), ...(ch.cron ? { cron: ch.cron, every: undefined } : {}) };
  if (n.every) everyMs(n.every); else parseCron(n.cron);
  if (tooFast(n) && !l.fast) throw new Error('A loop cannot reschedule itself to run more than once a day; only the maker sets that (loops.mjs add --fast).');
  if (ch.job) n.job = { script: stepOf(ch.job) }; else if (ch.brief) n.job = { brief: ch.brief };
  if (ch.pre) n.pre = steps(ch.pre);
  if (ch.watch) { n.watch = watchList(ch.watch); delete n.fp; }
  const risk = [...(ch.job ? [holdOf(n.job.script)] : []), ...(ch.pre ? n.pre.map(holdOf) : []), ...(ch.brief && risky(ch.brief) && !(l.job?.brief && risky(l.job.brief)) ? ['brings in spending or posting'] : [])].filter(Boolean);
  if (risk.length && !yes) { const e = new Error(`This change ${risk.join(', ')}: ask the maker, and only with their yes run it again with --yes.`); e.code = 2; throw e; }
  if (!n.every) delete n.every; if (!n.cron) delete n.cron;
  return n;
}

const saveLoop = (h, l) => { h.D.loops = h.D.loops.map(x => x.name === l.name ? l : x); W(h.f, h.D); };

// ---- the self-test: a temp folder, a throwaway brain, real scripts in the pre-stage
if (o.test || cmd === 'test') {
  const t = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'loops-')); process.env.ODYSSEUS_BRAIN = path.join(t, 'brain');
  const ok = (c, m) => { if (!c) { fs.rmSync(t, { recursive: true, force: true }); die('FAIL ' + m); } };
  const throws = (f, rx) => { try { f(); return false; } catch (e) { return rx.test(e.message); } };
  const T0 = new Date('2027-01-04T08:00:00Z'), tz = 'Europe/London', D = { timezone: tz, loops: [] };
  // due: every 7d from the last run; a cron line in the maker's timezone (Monday 9:00 London is 9:00 UTC in winter, 8:00 UTC in summer)
  const a = make({ name: 'weekly', every: '7d', job: 'loop.mjs test' }, T0); a.last = '2027-01-01T08:00:00Z';
  ok(!isDue(a, tz, T0) && isDue(a, tz, new Date('2027-01-08T08:00:00Z')), 'every 7d is due seven days after the last run');
  ok(nextCron('0 9 * * 1', T0, tz).toISOString() === '2027-01-04T09:00:00.000Z' && nextCron('0 9 * * 1', new Date('2027-06-01T00:00:00Z'), tz).toISOString() === '2027-06-07T08:00:00.000Z', 'cron reads the maker\'s timezone, summer time included');
  ok(nextCron('30 18 1 * *', T0, 'Asia/Kolkata').toISOString() === '2027-02-01T13:00:00.000Z', 'cron in a half-hour timezone');
  ok(isDue(make({ name: 'fresh', cron: '0 9 * * *', job: 'loop.mjs test' }, T0), tz, new Date('2027-01-04T09:00:00Z')), 'a new cron loop is due at its first time');
  // the cadence floor
  ok(throws(() => make({ name: 'fast', every: '6h', job: 'loop.mjs test' }), /at most daily/) && throws(() => make({ name: 'fast', cron: '0 */2 * * *', job: 'loop.mjs test' }), /at most daily/), 'faster than daily is refused');
  const fast = make({ name: 'fast', every: '6h', fast: true, job: 'loop.mjs test' }); ok(fast.fast, 'the maker can set faster than daily');
  ok(throws(() => evolve(a, { every: '2h' }), /cannot reschedule itself/) && evolve(a, { every: '14d' }).every === '14d' && evolve(fast, { every: '3h' }).every === '3h', 'evolve cannot go faster than daily unless the maker set it');
  // credits and posting are held, never run; a brief that brings in posting needs the maker's yes
  ok(holdOf(stepOf('spend.mjs {folder} --add 40')) && holdOf(stepOf('loop.mjs publish {folder} --approve')) && holdOf(stepOf('publish.mjs x')) && !holdOf(stepOf('publish.mjs --check x')) && !holdOf(stepOf('loop.mjs due {folder} --json')), 'spend and post steps are spotted');
  ok(throws(() => evolve(a, { job: 'spend.mjs {folder} --add 5' }), /maker/) && evolve(a, { job: 'spend.mjs {folder} --add 5' }, true).job.script[0] === 'spend.mjs', 'evolve needs the maker\'s yes to bring in spending');
  const br = make({ name: 'br', every: '7d', brief: 'Read the comments. Never post a reply.' }); ok(throws(() => evolve(br, { brief: 'Read the comments and post the best reply.' }), /maker/) && evolve(br, { brief: 'Read the comments twice. Never post.' }).job.brief.includes('twice'), 'a brief that starts posting needs the yes, a safe one does not');
  ok(throws(() => stepOf('rm -rf /'), /this skill's scripts/), 'only the skill\'s own scripts run');
  // a run: clean stop, held job, the breaker, a brief with the failure as context, report, finish
  const n = make({ name: 'quiet', every: '1d', pre: 'loop.mjs due {folder} --json', nothing: '^\\s*\\[\\s*\\]\\s*$', job: 'loop.mjs test' }, T0); D.loops.push(n);
  let r = runLoop(D, n, t, T0); ok(r.did === 'nothing new' && n.history.length === 1 && n.history[0].did === 'nothing new' && !n.history[0].note, 'nothing new is one line, no activity');
  const s = make({ name: 'spender', every: '1d', job: 'spend.mjs {folder} --add 40' }, T0); r = runLoop(D, s, t, T0);
  ok(r.did === 'held' && s.held.length === 1 && !fs.existsSync(path.join(t, 'spend.json')), 'a credit step is held for the maker and not run');
  const b = make({ name: 'broken', every: '1d', job: 'loop.mjs formula {folder}' }, T0);
  for (let i = 0; i < 3; i++) { b.last = undefined; r = runLoop(D, b, t, T0); }
  ok(b.status === 'paused' && b.fails === 3 && /3 failures in a row/.test(b.why) && runLoop(D, b, t, T0).did === 'refused', 'three failures in a row pause the loop');
  const g = make({ name: 'goal', kind: 'closed', goal: 'ten thousand views', every: '1d', pre: 'loop.mjs formula {folder}', brief: 'Check the views of {folder}.' }, T0);
  r = runLoop(D, g, t, T0); const txt = fs.readFileSync(r.brief, 'utf8');
  ok(r.did === 'waiting' && /FAILED/.test(txt) && /pre-stage failed/.test(txt) && txt.includes(t) && runLoop(D, g, t, T0).did === 'refused', 'an agent run gets the pre-stage failure as context and waits for its report');
  report(g, T0, { ok: true, note: '8,200 views', set: 'views=8200', held: 'boost post needs the maker' });
  ok(!g.waiting && g.state.views === 8200 && g.held.length === 1 && g.fails === 0, 'report records state and held steps');
  ok(throws(() => report(g, T0, { ok: true }), /no run waiting/), 'report needs a waiting run');
  const gd = make({ name: 'goal2', kind: 'closed', goal: 'self-test passes', every: '1d', pre: 'loop.mjs test', done: 'self-test: ok', brief: 'x' }, T0); r = runLoop(D, gd, t, T0);
  ok(r.did === 'finished' && gd.status === 'finished' && !isDue(gd, tz, new Date('2030-01-01')), 'a closed loop finishes when its goal is met');
  ok(throws(() => make({ name: 'c', kind: 'closed', every: '1d', brief: 'x' }), /goal/), 'a closed loop needs a goal');
  ok(make({ name: 'trend-digest', starter: 'trends' }).every === '7d' && make({ name: 'r', starter: 'results' }).pre[0][0] === 'loop.mjs', 'starters make full loops');
  // the guarded heartbeat: a held job is not run twice; a watched loop skips when nothing changed or the maker owes an answer; --force runs
  ok(runLoop(D, s, t, T0).did === 'skip' && s.held.length === 1 && runLoop(D, s, t, T0, { force: true }).did === 'held', 'a held job is skipped until the maker deals with it, --force runs it');
  fs.writeFileSync(path.join(t, 'notes.txt'), 'one'); const w = make({ name: 'watched', every: '1d', watch: 'notes.txt', job: 'guard.mjs card {folder}' }, T0);
  ok(runLoop(D, w, t, T0).did === 'ok' && w.fp && /^skip: nothing changed/.test(runLoop(D, w, t, T0).say), 'a guarded loop runs once, then skips while nothing changed');
  fs.writeFileSync(path.join(t, 'notes.txt'), 'one, two'); ok(runLoop(D, w, t, T0).did === 'ok', 'a changed watched file runs it');
  fs.writeFileSync(path.join(t, 'notes.txt'), 'three'); w.held = [{ at: T0.toISOString(), what: 'ask the maker which title' }];
  ok(runLoop(D, w, t, T0).say === 'skip: waiting on the maker for ask the maker which title (watched)' && runLoop(D, w, t, T0, { force: true }).did === 'ok', 'a guarded loop skips while the maker owes an answer, --force runs');
  ok(throws(() => make({ name: 'w2', every: '1d', watch: '../secret', job: 'guard.mjs card {folder}' }), /inside the loop's folder/), 'a watch outside the folder is refused');
  ok(loopCard(D, w, t, 'test') <= 15 && /Waiting on:\*\* the maker for ask the maker/.test(fs.readFileSync(path.join(t, 'loops', 'watched', CARD), 'utf8')), 'the loop card says who it waits on');
  fs.rmSync(t, { recursive: true, force: true });
  console.log('loops self-test: ok'); process.exit(0);
}

const now = str('now') ? new Date(str('now')) : new Date();
const safe = f => { try { return f(); } catch (e) { die(e.message, e.code || 1); } };

if (cmd === 'add') {
  const dir = path.resolve(rest[0] || die('loops.mjs add <folder> --name <name> --every 7d --brief "..." (or --starter trends|results|comments)')); if (!fs.existsSync(dir)) die(`No folder ${dir}`);
  const f = path.join(dir, FILE), D = fs.existsSync(f) ? load(f) : { timezone: str('tz') || localTz(), loops: [] };
  if (str('tz')) { safe(() => new Intl.DateTimeFormat('en-US', { timeZone: str('tz') })); D.timezone = str('tz'); }
  const l = safe(() => make({ starter: str('starter'), name: str('name') || (STARTERS[str('starter')] || {}).name, kind: str('kind'), goal: str('goal'), every: str('every'), cron: str('cron'), fast: !!o.fast, pre: str('pre'), nothing: str('nothing'), done: str('done'), job: str('job'), brief: str('brief'), maxFails: str('max-fails'), watch: str('watch') }, now));
  if (D.loops.some(x => x.name === l.name)) die(`${dir} already has a loop called ${l.name}: evolve it, or pick another name.`);
  D.loops.push(l); W(f, D);
  console.log(`Added ${l.name} (${l.kind}, ${l.every ? 'every ' + l.every : 'cron ' + l.cron} in ${D.timezone}${l.fast ? ', faster than daily by the maker\'s choice' : ''}) to ${f}.\nNext run: ${when(nextRun(l, D.timezone), D.timezone)}. It runs when a chat opens (wake lists it) or a scheduler calls loops.mjs tick (loops.mjs schedule prints the line).`); process.exit(0);
}
if (cmd === 'due' || cmd === 'list') {
  const root = path.resolve(rest[0] || '.'), files = scan(root), all = [];
  for (const f of files) { const D = load(f); for (const l of D.loops) all.push({ dir: path.dirname(f), tz: D.timezone, l, due: isDue(l, D.timezone, now), next: l.status === 'active' ? nextRun(l, D.timezone) : null }); }
  if (o.json) { console.log(JSON.stringify(all.map(x => ({ folder: x.dir, name: x.l.name, kind: x.l.kind, status: x.l.status, due: x.due, waiting: x.l.waiting || null, next: x.next, why: x.l.why || null, held: x.l.held || [] })), null, 2)); process.exit(0); }
  if (!all.length) { if (cmd === 'list') console.log('No standing loops. loops.mjs starters <channel> offers three.'); process.exit(0); }
  const rel = d => path.relative(root, d) || '.', L = [];
  if (cmd === 'list') L.push(...all.map(x => `${x.l.name} (${rel(x.dir)}): ${x.l.kind}${x.l.goal ? ' "' + x.l.goal + '"' : ''}, ${x.l.every ? 'every ' + x.l.every : 'cron ' + x.l.cron}, ${x.l.status}${x.l.why ? ' (' + x.l.why + ')' : ''}; last ${when(x.l.last, x.tz)}, next ${x.next ? when(x.next, x.tz) : '-'}; ${(x.l.history || []).length} lines of history`));
  else {
    for (const x of all.filter(x => x.due)) L.push(`DUE  ${x.l.name} (${rel(x.dir)}), ${x.l.job.script ? 'a script' : 'a brief for the agent'}: node scripts/loops.mjs run ${x.l.name} --in "${x.dir}"`);
    for (const x of all.filter(x => x.l.waiting)) L.push(`WAITING  ${x.l.name} (${rel(x.dir)}): its brief ${x.l.brief} waits for the agent since ${when(x.l.waiting, x.tz)}; do it, then loops.mjs report ${x.l.name}`);
    for (const x of all.filter(x => x.l.status === 'paused')) L.push(`PAUSED  ${x.l.name} (${rel(x.dir)}): ${x.l.why || 'by the maker'}. Say so to the maker; loops.mjs resume ${x.l.name} --in "${x.dir}" after a fix.`);
    for (const x of all) for (const h of x.l.held || []) L.push(`HELD FOR THE MAKER  ${x.l.name} (${rel(x.dir)}): ${h.what}${h.step ? ` (${h.step})` : ''}, ${when(h.at, x.tz)}. Ask the maker; loops.mjs clear ${x.l.name} once dealt with.`);
    if (!L.length) L.push(`${all.length} standing loop(s), none due. Next: ${all.filter(x => x.next).sort((a, b) => a.next - b.next).slice(0, 1).map(x => `${x.l.name} ${when(x.next, x.tz)}`).join('') || 'none active'}.`);
  }
  console.log(L.join('\n')); process.exit(0);
}
if (cmd === 'run') {
  const h = find(rest[0] || die('loops.mjs run <name> [--in <folder>] [--force]')), lk = take(h.dir, 'loop-' + h.l.name, { ttl: '30m' }); // one run of a loop at a time
  if (!lk.ok) die(`${h.l.name} is running elsewhere: ${lk.say}`, 2);
  if (lk.took === 'expired') console.log(`(Took over the expired lease of ${lk.from.holder}; logged in .leases/log.txt.)`);
  let r; try { r = runLoop(h.D, h.l, h.dir, now, { force: !!o.force }); if (r.did !== 'refused') saveLoop(h, h.l); } finally { release(h.dir, 'loop-' + h.l.name); }
  loopCard(h.D, h.l, h.dir, 'loops.mjs run');
  console.log(r.say); if (r.brief) console.log(`\n(For the agent, not the maker: read that brief, do it once, then record it with loops.mjs report. Never spend credits or post in a loop run.)`);
  process.exit(r.did === 'refused' ? 1 : r.did === 'fail' ? 2 : 0);
}
if (cmd === 'tick') {
  const root = path.resolve(rest[0] || '.'), out = [];
  for (const f of scan(root)) { const D = load(f), dir = path.dirname(f); for (const l of D.loops) if (isDue(l, D.timezone, now)) {
    const lk = take(dir, 'loop-' + l.name, { ttl: '30m' }); if (!lk.ok) { out.push(`skip: ${lk.say.split('. ')[0]} (${l.name})`); continue; }
    try { const r = runLoop(D, l, dir, now); W(f, D); out.push(r.say.split('\n')[0]); } finally { release(dir, 'loop-' + l.name); } loopCard(D, l, dir, 'loops.mjs tick'); } }
  console.log(out.length ? out.join('\n') : 'No loop due.'); process.exit(0);
}
if (cmd === 'report') {
  const h = find(rest[0] || die('loops.mjs report <name> --ok|--fail|--nothing-new [--note ".."]')); safe(() => report(h.l, now, { ok: !!o.ok, failed: !!o.fail, nothing: !!o['nothing-new'], note: str('note'), set: str('set'), held: str('hold') }));
  if (h.l.watch) h.l.fp = fingerprint(h.dir, { watch: h.l.watch }).all; // what the agent's run left is the new baseline
  saveLoop(h, h.l); loopCard(h.D, h.l, h.dir, 'loops.mjs report');
  console.log(`Recorded ${h.l.name}: ${h.l.history.at(-1).did}${h.l.status === 'paused' ? `. Paused: ${h.l.why}` : ''}${str('hold') ? '. Held for the maker: ' + str('hold') : ''}.`); process.exit(0);
}
if (['pause', 'resume', 'finish', 'clear'].includes(cmd)) {
  const h = find(rest[0] || die(`loops.mjs ${cmd} <name> [--in <folder>]`)), l = h.l;
  if (cmd === 'pause') { l.status = 'paused'; l.why = str('why') || 'paused by the maker'; log(l, now, 'maker', 'paused', l.why); }
  if (cmd === 'resume') { if (l.status === 'finished') die(`${l.name} is finished: add a new loop instead.`); l.status = 'active'; l.fails = 0; delete l.why; delete l.waiting; delete l.brief; log(l, now, 'maker', 'resumed'); }
  if (cmd === 'finish') { if (l.kind !== 'closed') die(`${l.name} is an open loop: it runs until paused (loops.mjs pause). Only a closed loop finishes.`); l.status = 'finished'; l.finished = now.toISOString(); delete l.waiting; delete l.brief; log(l, now, 'exec', 'finished', str('note') || `goal met: ${l.goal}`); }
  if (cmd === 'clear') { console.log((l.held || []).length ? `Cleared ${l.held.length} held step(s) of ${l.name}.` : 'Nothing held.'); l.held = []; }
  saveLoop(h, l); loopCard(h.D, l, h.dir, 'loops.mjs ' + cmd); if (cmd !== 'clear') console.log(`${l.name}: ${l.status}.`); process.exit(0);
}
if (cmd === 'evolve') {
  const h = find(rest[0] || die('loops.mjs evolve <name> [--every ..|--cron ..] [--brief ..] [--job ..] [--pre ..] [--yes]'));
  const ch = { every: str('every'), cron: str('cron'), brief: str('brief'), job: str('job'), pre: str('pre'), watch: str('watch') }; if (!Object.values(ch).some(Boolean)) die('Say what changes: --every, --cron, --brief, --job, --pre or --watch.');
  const n = safe(() => evolve(h.l, ch, !!o.yes)); log(n, now, 'evolve', 'changed', Object.entries(ch).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join('; ') + (o.yes ? " (the maker's yes)" : ''));
  saveLoop(h, n); console.log(`Evolved ${n.name}. Next run: ${when(nextRun(n, h.D.timezone), h.D.timezone)}.`); process.exit(0);
}
if (cmd === 'starters') {
  const c = path.resolve(rest[0] || die('loops.mjs starters <channel folder>')), have = fs.existsSync(path.join(c, FILE)) ? load(path.join(c, FILE)).loops.map(x => x.name) : [];
  const q = s => `"${s.replace(/"/g, '\\"')}"`;
  console.log(`Three standing loops this channel could run (none made yet: offer them, and add one only with the maker's yes):\n\n` + Object.entries(STARTERS).map(([k, s]) => `${s.name}: ${{ trends: 'a weekly trend digest, from the trend scout', results: 'the 2, 7 and 28 day check-ins, every day, stopping cleanly when nothing is owed', comments: 'a comment sweep every 3 days: replies drafted, never posted' }[k]}${have.includes(s.name) ? ' (already there)' : `\n  node scripts/loops.mjs add ${q(c)} --starter ${k}`}`).join('\n\n')); process.exit(0);
}
if (cmd === 'schedule') {
  const root = path.resolve(rest[0] || '.'), node = process.execPath, me = path.join(here, 'loops.mjs');
  console.log(`Loops run whenever a chat opens (wake lists the due ones). To run them with no chat open, add ONE of these lines yourself; Odysseus installs none of them:

Windows Task Scheduler (every day at 9:00):
  schtasks /Create /TN "Odysseus loops" /SC DAILY /ST 09:00 /TR "\\"${node}\\" \\"${me}\\" tick \\"${root}\\""
Mac or Linux cron (crontab -e, every day at 9:00):
  0 9 * * * "${node}" "${me}" tick "${root}" >> "${path.join(root, 'loops.log')}" 2>&1
A Claude Code scheduled task (daily), with this prompt:
  Run node "${me}" tick "${root}". For each brief it writes, do it and record it with loops.mjs report. Never spend credits or post: hold those for me.

A scheduler runs the script loops by itself; a loop whose job is a brief waits for the next chat (or the Claude Code task). Allowing that one command is your choice: guides/permissions.md says in plain words what allowing a command means, and how to undo it.`); process.exit(0);
}
console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').filter(l => l.startsWith('//   node') || l.startsWith('//        ')).map(l => l.slice(3)).join('\n'));
