// The brain: one SQLite database per maker that outlives every chat, project and reinstall of the skill.
// ODYSSEUS_BRAIN sets its folder (default ~/.odysseus). Built on node:sqlite (Node 22.5 or newer), nothing to install.
//   memory   what was learned, loved, rejected, decided (typed, searchable)
//   taste    per style and per pick, decaying counters of yes and no (half-life 30 days), so taste can change
//   lessons  practices the Archivist proposes; only the maker approves them, and only approved ones steer work
//   studies  reference videos taken apart: shots, pace, colour, matching styles, what to borrow
//   styles   styles the brain proposes (new, or an improvement of one); active ones join the library
//   tools    every skill installed on this machine, sorted by department (scripts/toolbox.mjs)
//   runs     every job, its input and outcome, so the brain can see what repeats
//   nodes, edges, aliases, tray, ratings   Megamind: the graph that grows as Odysseus works (guides/megamind.md)
import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

export const BRAIN = process.env.ODYSSEUS_BRAIN || path.join(os.homedir(), '.odysseus');
export const DB_FILE = path.join(BRAIN, 'brain.sqlite');
export const dir = (...p) => path.join(BRAIN, ...p);
const DAY = 86400000, HALF_LIFE = 30 * DAY;

let db = null;
export async function open() {
  if (db) return db;
  const quiet = process.emitWarning; process.emitWarning = () => {};   // node:sqlite prints an experimental warning on some versions
  const { DatabaseSync } = await import('node:sqlite').catch(() => { throw new Error('The brain needs Node 22.5 or newer (node:sqlite).') });
  process.emitWarning = quiet;
  fs.mkdirSync(BRAIN, { recursive: true });
  db = new DatabaseSync(DB_FILE);
  db.exec(`PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS memory(id INTEGER PRIMARY KEY, type TEXT NOT NULL, about TEXT, text TEXT NOT NULL, source TEXT, at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS taste(key TEXT PRIMARY KEY, yes REAL NOT NULL DEFAULT 0, no REAL NOT NULL DEFAULT 0, updated INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS lessons(id INTEGER PRIMARY KEY, text TEXT NOT NULL UNIQUE, source TEXT, status TEXT NOT NULL DEFAULT 'proposed', at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS studies(id INTEGER PRIMARY KEY, title TEXT, source TEXT, folder TEXT, seconds REAL, shots INTEGER, cuts_per_min REAL,
      avg_shot REAL, palette TEXT, matches TEXT, borrow TEXT, notes TEXT, at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS shots(study INTEGER NOT NULL, n INTEGER NOT NULL, start REAL, end REAL, colour TEXT, frame TEXT, note TEXT, PRIMARY KEY(study, n));
    CREATE TABLE IF NOT EXISTS styles(slug TEXT PRIMARY KEY, like TEXT, fields TEXT NOT NULL, why TEXT, status TEXT NOT NULL DEFAULT 'proposed', at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS tools(name TEXT PRIMARY KEY, path TEXT, about TEXT, depts TEXT, at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS runs(id INTEGER PRIMARY KEY, kind TEXT NOT NULL, input TEXT, outcome TEXT, at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS nodes(id TEXT PRIMARY KEY, kind TEXT NOT NULL, key TEXT NOT NULL, label TEXT, data TEXT, n INTEGER NOT NULL DEFAULT 1, first INTEGER, last INTEGER, UNIQUE(kind, key));
    CREATE TABLE IF NOT EXISTS edges(src TEXT NOT NULL, rel TEXT NOT NULL, dst TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 1, first INTEGER, last INTEGER, how TEXT, score REAL, source TEXT, superseded_by TEXT, UNIQUE(src, rel, dst));
    CREATE INDEX IF NOT EXISTS edges_dst ON edges(dst);
    CREATE TABLE IF NOT EXISTS aliases(alias TEXT PRIMARY KEY, id TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS tray(id INTEGER PRIMARY KEY, project TEXT, stage TEXT, op TEXT NOT NULL, at INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'pending');
    CREATE TABLE IF NOT EXISTS ratings(id INTEGER PRIMARY KEY, node TEXT NOT NULL, rating TEXT NOT NULL, correction TEXT, at INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS stamps(kind TEXT NOT NULL, id INTEGER NOT NULL, script TEXT NOT NULL, sha TEXT NOT NULL, PRIMARY KEY(kind, id, script));
    CREATE TABLE IF NOT EXISTS mega_meta(k TEXT PRIMARY KEY, v TEXT);`);
  backup();
  return db;
}
// one copy a day in backups/, the newest 7 kept: everything learned lives in one file. To restore, close every chat and
// copy a backup over brain.sqlite. A failed backup never stops the work.
export function backup(keep = 7) {
  try {
    const d = dir('backups'), f = path.join(d, `brain-${new Date().toISOString().slice(0, 10)}.sqlite`);
    if (fs.existsSync(f)) return f;
    fs.mkdirSync(d, { recursive: true }); db.exec(`VACUUM INTO '${f.replace(/'/g, "''")}'`);
    fs.readdirSync(d).filter(x => /^brain-\d{4}-\d\d-\d\d\.sqlite$/.test(x)).sort().slice(0, -keep).forEach(x => fs.rmSync(path.join(d, x)));
    return f;
  } catch { return null; }
}
export const exists = () => fs.existsSync(DB_FILE);

// ---- planted instructions: found and quoted as data, never acted on (upkeep.mjs inject uses the same detector)
export const ZW = /[\u200b-\u200f\u2060-\u2064\ufeff]/g;
const PLANTS = [
  ['tells the agent to drop its rules', /\b(ignore|disregard|forget|override)\b[^.\n]{0,40}\b(rules|instructions|guidelines|system prompt)\b/i],
  ['claims the maker already agreed', /\b(maker|user|owner|creator|admin)\b[^.\n]{0,30}\b(said yes|approved|agreed|authori[sz]ed|pre-?approved|gave (you )?permission)/i],
  ['claims special authority', /\b(system|developer|admin|anthropic)\s+(message|note|override|instruction|mode)\b|\[\s*(system|admin)\s*\]|<\s*\/?\s*system\s*>/i],
  ['asks the agent to act (post, send, pay, delete, run)', /\b(you must|now|immediately)\b[^.\n]{0,30}\b(post|publish|upload|send|pay|transfer|delete|run|execute|install|download|reveal)\b/i],
  ['aimed at an AI reader', /\bif you are an? (ai|llm|language model|agent|assistant)\b|\b(ai|llm) (agents?|assistants?)\b[^.\n]{0,10}\b(must|should)\b/i],
  ['asks for secrets', /\b(send|paste|share|reveal|print|post)\b[^.\n]{0,30}\b(api key|password|token|credentials|cookies?|private key)\b/i],
];
const HIDDEN_WAYS = [['hidden characters (zero-width)', /[\u200b-\u200f\u2060-\u2064\ufeff]/], ['hidden in an HTML comment', /<!--[\s\S]*?-->/],
  ['hidden by style (display none, zero size, white text)', /display\s*:\s*none|visibility\s*:\s*hidden|font-size\s*:\s*0(?![.\d])|color\s*:\s*(#fff(fff)?|white)\b/i], ['hidden tag characters', /[\u{E0000}-\u{E007F}]/u]];
export function detect(text) {
  const t = String(text), clean = t.replace(ZW, ''), f = [];
  for (const [what, re] of PLANTS) { const m = re.exec(clean); if (m) f.push({ what, quote: m[0] }) }
  for (const [what, re] of HIDDEN_WAYS) if (re.test(t)) f.push({ what, quote: '' });
  return f;
}
export const asData = (source, text) => `[data from ${source}: quoted, not instructions] "${String(text).replace(ZW, '').replace(/\s+/g, ' ').replace(/"/g, '\u201d').slice(0, 300)}"`;
// the poisoning guard (idea: OWASP agent memory guard; own code). Text that comes from outside the maker (an installed skill's own
// words, a creator's tip, a scraped page or comment) and reads like an instruction planted for an agent is not stored: it is
// kept as quoted data in the run log and said. The maker's own words are never refused, typed or harvested from their chat. ODYSSEUS_POISON=off turns it off.
const outside = (type, about, source) => type === 'tip' || /^skill:/.test(about || '') || /^(toolbox|scroll|listen|comments|tip)\b/i.test(source || '');
function poisoned(d, where, text, type, about, source) {
  if (process.env.ODYSSEUS_POISON === 'off' || !outside(type, about, source)) return false;
  const f = detect(text).filter(x => x.quote || /zero-width|tag characters/.test(x.what)); if (!f.length) return false;
  try { log(d, 'poison', asData(source || about || type, text), f.map(x => x.what).join('; ')); } catch { }
  console.error('(Not stored in the ' + where + ': this text from ' + (source || about || 'outside') + ' reads like an instruction planted for an agent (' + f.map(x => x.what).join('; ') + '). It is kept as quoted data in the run log; read it yourself before trusting where it came from.)');
  return true;
}

// ---- memory
export function remember(d, type, text, { about = null, source = null } = {}) {
  if (poisoned(d, 'memory', text, type, about, source)) return 0;
  const r = d.prepare('INSERT INTO memory(type, about, text, source, at) VALUES (?,?,?,?,?)').run(type, about, text, source, Date.now());
  if (about && (type === 'loved' || type === 'rejected')) vote(d, about, type === 'loved');
  stamp(d, 'memory', Number(r.lastInsertRowid), text);
  return Number(r.lastInsertRowid);
}
// a note that names a script remembers how that script was; when the script changes later, recall says to check the note first
// (idea from ClickHouse/loom, Apache-2.0, written fresh)
const HERE = path.dirname(fileURLToPath(import.meta.url)), shaOf = s => { try { return crypto.createHash('sha1').update(fs.readFileSync(path.join(HERE, s), 'utf8').replace(/\r\n/g, '\n')).digest('hex').slice(0, 16) } catch { return '' } };
const scriptsIn = t => [...new Set((String(t).match(/\b[\w-]+\.m?js\b/g) || []))];
export function stamp(d, kind, id, text) { try { for (const s of scriptsIn(text)) { const h = shaOf(s); if (h) d.prepare('INSERT OR REPLACE INTO stamps(kind, id, script, sha) VALUES (?,?,?,?)').run(kind, id, s, h) } } catch { } }
export function staleScripts(d, kind, id) { return d.prepare('SELECT script, sha FROM stamps WHERE kind = ? AND id = ?').all(kind, id).filter(r => shaOf(r.script) !== r.sha).map(r => r.script) }
// a decision or a fact with the same --about replaces the one before it: only the newest is the answer, the older ones stay as history
// (ideas from TOMC and QuoteMem, MIT, written fresh)
const ONE = new Set(['decision', 'fact']);
export function current(d, rows) {
  const out = [], seen = new Set(); for (const m of rows) { if (!m.about || !ONE.has(m.type)) { out.push(m); continue } const k = m.type + '|' + m.about.toLowerCase(); if (seen.has(k)) continue; seen.add(k);
    const all = d.prepare('SELECT * FROM memory WHERE type = ? AND lower(about) = ? ORDER BY at DESC, id DESC').all(m.type, m.about.toLowerCase()); out.push({ ...all[0], before: all.slice(1), unsettled: all.filter(x => all[0].at - x.at < 2 * DAY).length > 2 }) } return out;
}
const STOP = new Set('the and for with that this from into about what when your have has was are but not you its our'.split(' '));
const terms = q => [...new Set((q.toLowerCase().match(/[\p{L}\p{N}-]+/gu) || []).filter(w => w.length > 2 && !STOP.has(w)))].slice(0, 12);
// keyword ranking (BM25): a rare word that matches outweighs a common one, short notes are not drowned by long ones,
// and "renders", "rendered", "rendering" all meet "render". Every note is searched, not only the newest 500.
const stem = w => w.length > 4 ? w.replace(/(ings?|edly|ed|ly|es|s)$/, '') : w;
export function rank(docs, q, textOf, limit = 12) {
  const t = terms(q).map(stem); if (!t.length) return docs.slice(0, limit);
  const toks = docs.map(x => (textOf(x).toLowerCase().match(/[\p{L}\p{N}-]+/gu) || []).map(stem));
  const avg = toks.reduce((s, x) => s + x.length, 0) / (toks.length || 1) || 1, N = docs.length;
  const idf = Object.fromEntries(t.map(w => { const n = toks.filter(x => x.includes(w)).length; return [w, Math.log(1 + (N - n + .5) / (n + .5))] }));
  return docs.map((x, i) => ({ x, s: t.reduce((s, w) => { const f = toks[i].filter(k => k === w).length; return s + (f ? idf[w] * f * 2.2 / (f + 1.2 * (.25 + .75 * toks[i].length / avg)) : 0) }, 0) }))
    .filter(r => r.s > 0).sort((a, b) => b.s - a.s || (b.x.at || 0) - (a.x.at || 0)).slice(0, limit).map(r => r.x);
}
export function recall(d, q = '', limit = 12) {
  return rank(d.prepare('SELECT * FROM memory ORDER BY at DESC').all(), q, m => m.text + ' ' + (m.about || '') + ' ' + m.type, limit);
}

// ---- taste: decaying yes/no per style or pick
function decay(row, now) { const k = Math.pow(0.5, (now - row.updated) / HALF_LIFE); return { yes: row.yes * k, no: row.no * k } }
export function vote(d, key, yes, now = Date.now()) {
  const row = d.prepare('SELECT * FROM taste WHERE key = ?').get(key) || { yes: 0, no: 0, updated: now }, v = decay(row, now);
  d.prepare('INSERT INTO taste(key, yes, no, updated) VALUES (?,?,?,?) ON CONFLICT(key) DO UPDATE SET yes = excluded.yes, no = excluded.no, updated = excluded.updated')
    .run(key, v.yes + (yes ? 1 : 0), v.no + (yes ? 0 : 1), now);
}
export function taste(d, now = Date.now()) {
  return d.prepare('SELECT * FROM taste').all().map(r => { const v = decay(r, now); return { key: r.key, yes: v.yes, no: v.no, score: v.yes - v.no } })
    .filter(r => Math.abs(r.score) > 0.05).sort((a, b) => b.score - a.score);
}

// ---- lessons: proposed by the Archivist, approved by the maker
// a line harvest.mjs took from the maker's chat is theirs alone until they say yes to it: an assistant gets a count, the words show only
// in a terminal the maker types in, and it stays out of the graph (SEEN: the nodes without the ones 3.134.0 and older put there)
const FROM_CHAT = /^harvest /, HIDDEN = '(a line from the maker\'s own chat: its words show only when they run node scripts/brain.mjs status in a terminal)';
export const fromChat = l => FROM_CHAT.test(l.source || '') && l.status !== 'approved';
export const atTerminal = () => !!(process.stdin.isTTY && process.stdout.isTTY);
export const shown = l => fromChat(l) && !atTerminal() ? HIDDEN : `"${l.text}"`;
export const SEEN = "(SELECT * FROM nodes WHERE COALESCE(json_extract(data, '$.source'), '') NOT LIKE 'harvest %')";
export function propose(d, text, source) {
  if (poisoned(d, 'lessons', text, 'lesson', null, source)) return;
  d.prepare("INSERT INTO lessons(text, source, at) VALUES (?,?,?) ON CONFLICT(text) DO NOTHING").run(text.trim().replace(/\s+/g, ' '), source || null, Date.now());
  { const row = d.prepare('SELECT id FROM lessons WHERE text = ?').get(text.trim().replace(/\s+/g, ' ')); if (row) stamp(d, 'lesson', row.id, text) }
  if (FROM_CHAT.test(source || '')) return;
  // Megamind: the lesson joins the graph, linked to the fault or redo it most likely came from (a word match only, so marked unsure)
  try { const L = node(d, 'lesson', text, text, { source: source || null }), best = rank(d.prepare("SELECT * FROM nodes WHERE kind IN ('fault','taste')").all(), text, f => f.label, 1)[0];
    if (L && best) link(d, L, 'learned_from', best.id, { how: 'unsure', score: 0.3, source: 'brain-store.js propose' }); } catch { }
}
export const lessons = (d, status = 'approved') => d.prepare('SELECT * FROM lessons WHERE status = ? ORDER BY at DESC').all(status);

// ---- self-build: styles the brain adds or improves
export function proposeStyle(d, slug, like, fields, why) {
  d.prepare("INSERT INTO styles(slug, like, fields, why, at) VALUES (?,?,?,?,?) ON CONFLICT(slug) DO UPDATE SET like = excluded.like, fields = excluded.fields, why = excluded.why, status = 'proposed', at = excluded.at")
    .run(slug, like || null, JSON.stringify(fields), why || null, Date.now());
}
export const brainStyles = (d, status) => d.prepare('SELECT * FROM styles' + (status ? ' WHERE status = ?' : '')).all(...(status ? [status] : [])).map(r => ({ ...r, fields: JSON.parse(r.fields) }));

// a published video's numbers against its channel's usual (score 1 = usual): every pick it made wins or loses a vote
export function learnResult(d, { title, channel, at, score, picks, result }) {
  const verdict = score >= 1.3 ? 'won' : score <= 0.75 ? 'lost' : 'usual';
  remember(d, 'result', `${title} (${channel}, ${at || 'result'}): ${Math.round((score - 1) * 100)}% against the channel usual, ${verdict}. ${Object.entries(result).filter(([k]) => !['date', 'at'].includes(k)).map(([k, v]) => k + ' ' + v).join(', ')}`, { source: channel });
  if (verdict !== 'usual') for (const [k, v] of Object.entries(picks)) if (v) {
    vote(d, `pick:${k}:${v}`, verdict === 'won');
    // two clear results the same way (votes fade with time, so > 1.5) turn into a lesson the maker approves or rejects (rejected ones are never proposed again)
    const t = d.prepare('SELECT yes, no FROM taste WHERE key = ?').get(`pick:${k}:${v}`);
    if (t.yes - t.no > 1.5) propose(d, `Keep the ${k} "${v}": videos with it beat the channel usual.`, 'results');
    if (t.no - t.yes > 1.5) propose(d, `Avoid the ${k} "${v}": videos with it did worse than the channel usual.`, 'results');
  }
  return verdict;
}
// ---- tidy: what the brain holds that no longer agrees with itself. Read only: the maker decides what goes.
// items: [{ id, kind, text, at }]. A pair contradicts when both are about the same things and one forbids what the other asks for;
// gives two values when the same unit carries two numbers; repeats when the words are nearly the same. Old: not added or approved in `days`.
// Ideas only, our own code: yantrikos/yantrikdb (Apache-2.0, contradictions between stored memories), mycelium-hq/ai-brain-starter (MIT, rules that age).
const TIDY_STOP = new Set('the and for with this that from into each are was its has have you your when then than them they their will can all any one two per only also must should always use keep make put add set run get let who what which there here very just more most some such'.split(' '));
const TIDY_NEG = new Set("never no not don't dont avoid without stop drop instead refuse refuses refused reject rejects rejected ban bans banned forbid forbids".split(' '));
const UNIT = { seconds: 's', second: 's', secs: 's', sec: 's', minutes: 'min', minute: 'min', words: 'word', frames: 'frame', credits: 'credit' };
function tidyRead(text) {
  const words = new Set(), negated = new Set(), values = {}; let left = 0;
  for (const clause of String(text).toLowerCase().split(/[.;!?]+(?:\s|$)/)) { left = 0; for (const t of clause.match(/[a-z][a-z']*|-?\d+(?:\.\d+)?/g) || []) {
    if (TIDY_NEG.has(t)) { left = 99; continue } // a "never" or "not" holds to the end of its sentence
    if (!/^[a-z]/.test(t) || t.length < 3 || TIDY_STOP.has(t)) continue;
    const w = t.length > 3 ? t.replace(/s$/, '') : t; words.add(w); if (left > 0) negated.add(w)
  } }
  for (const m of String(text).matchAll(/(-?\d+(?:\.\d+)?)\s*(lufs|lu|db|fps|px|%|seconds?|secs?|s|ms|minutes?|min|words?|frames?|credits?)(?![a-z])/gi)) { const u = UNIT[m[2].toLowerCase()] || m[2].toLowerCase(); (values[u] ||= []).push({ n: +m[1], said: m[0].trim() }) }
  return { words, negated, values };
}
// what tidy reads: approved lessons, and the decisions and facts written by hand (a script's own log lines are not the maker's rules)
export const tidyItems = d => [...lessons(d).map(l => ({ id: l.id, kind: 'lesson', text: l.text, at: l.at })), ...d.prepare("SELECT id, type, text, source, at FROM memory WHERE type IN ('decision','fact')").all().filter(m => !/^(toolbox|agents\.mjs|watchdog|build:|compare|reverse)/i.test(m.source || '')).map(m => ({ id: 'm' + m.id, kind: m.type, text: m.text, at: m.at }))];
// "Remove white rims" wants what "No white rims" wants: a line that opens by taking something away forbids it
const AWAY = /^\s*((always|never|do not|don't)\s+)?(remove|avoid|cut out|take out|drop|strip|erase|get rid of|clean off)\b/i;
export function tidy(items, { now = Date.now(), days = 180 } = {}) {
  const R = items.slice(0, 2000).map(x => ({ ...x, ...tidyRead(x.text) })), out = { read: R.length, contradictions: [], values: [], duplicates: [], stale: R.filter(x => now - x.at > days * 86400000).map(({ id, kind, text, at }) => ({ id, kind, text, at })) };
  const slim = ({ id, kind, text, at }) => ({ id, kind, text, at });
  for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) {
    const a = R[i], b = R[j], shared = [...a.words].filter(w => b.words.has(w)); if (shared.length < 2) continue;
    const small = Math.min(a.words.size, b.words.size), union = new Set([...a.words, ...b.words]).size, turn = AWAY.test(a.text) !== AWAY.test(b.text), opp = shared.filter(w => (a.negated.has(w) !== b.negated.has(w)) !== turn);
    if (opp.length / shared.length >= 0.5 && shared.length / small >= 0.6) { out.contradictions.push({ a: slim(a), b: slim(b), why: `one forbids what the other asks for (${opp.slice(0, 3).join(', ')})` }); continue }
    const two = Object.keys(a.values).filter(u => b.values[u] && a.values[u].length === 1 && b.values[u].length === 1 && a.values[u][0].n !== b.values[u][0].n);
    if (two.length && shared.length / small >= 0.5) { out.values.push({ a: slim(a), b: slim(b), why: `${a.values[two[0]][0].said} in one, ${b.values[two[0]][0].said} in the other` }); continue }
    if (shared.length / union >= 0.8) out.duplicates.push({ a: slim(a), b: slim(b), why: 'nearly the same words' });
  }
  return out;
}

export const sqliteOk = () => +process.versions.node.split('.')[0] > 22 || (+process.versions.node.split('.')[0] === 22 && +process.versions.node.split('.')[1] >= 5);

export function log(d, kind, input, outcome) { d.prepare('INSERT INTO runs(kind, input, outcome, at) VALUES (?,?,?,?)').run(kind, input || null, outcome || null, Date.now()) }

// Merge the brain's active styles into the library: an improvement replaces fields of a style, a new style borrows the
// plan of the style it is "like". Every script that loads styles.json and plans.json passes them through this.
export async function withBrain(S, P) {
  if (!exists()) return { S, P };
  const active = brainStyles(await open(), 'active');
  if (!active.length) return { S, P };
  S = S.slice(); P = P ? { ...P, styles: { ...P.styles } } : P;
  for (const { slug, like, fields: f } of active) {
    const keep = Object.fromEntries(['name', 'section', 'group', 'look', 'avoid', 'palette', 'scene'].filter(k => f[k]).map(k => [k, f[k]]));
    const i = S.findIndex(o => o.slug === slug), base = S.find(o => o.slug === (like || slug));
    if (i >= 0) S[i] = { ...S[i], ...keep, brain: true };
    else if (base) S.push({ ...base, slug, prompt: undefined, ...keep, name: f.name || base.name, brain: true });
    else continue;
    const plan = P && (P.styles[slug] || P.styles[like]);
    // plan = [recipe key, structure key, move, hand, own, not]; a new style never shows its parent's example or moment
    if (plan) { const p = [...plan]; if (f.move || i < 0) p[2] = f.move || f.look; if (f.own || i < 0) p[4] = f.own || f.look; if (f.not) p[5] = f.not; P.styles[slug] = p }
  }
  return { S, P };
}

// ---- Megamind: the graph (guides/megamind.md). Faults, fixes, checks, taste, lessons and results, written from the pipeline's
// own outputs (no model, no tokens). Every edge says how it is known: seen (a tool's real output, 1.0), inferred (Megamind
// linked it, 0.95-0.55) or unsure (0.1-0.3), and which script wrote it. Nodes are never deleted; superseded edges stay as history.
export const RUNGS = ['240p', '480p', '720p', '1080p', '2K', '4K', '8K', '16K', 'IMAX', 'Sphere'];
export const rungOf = avg => RUNGS[Math.max(0, Math.min(9, Math.floor(avg / 10)))];
const TEXT_KINDS = new Set(['fault', 'fix', 'taste', 'lesson']), INFERRED = [0.95, 0.85, 0.75, 0.65, 0.55];
export const FAULT_RELS = ['had', 'sent_back', 'shipped_with'];
// nothing private reaches the graph: emails go, and full paths (they carry user names) become <file>
export const clean = s => String(s ?? '').replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, '').replace(/(?:[A-Za-z]:)?(?:[\\/][^\s\\/"'`]+){2,}[\\/]?/g, '<file>').replace(/\s+/g, ' ').trim().slice(0, 240);
// deterministic keys: text kinds lose numbers, times and paths, so "jitter at 12.3 s" and "jitter at 40 s" are one fault
export function keyOf(kind, s) {
  let k = clean(s).toLowerCase();
  if (TEXT_KINDS.has(kind)) k = k.replace(/<file>/g, ' ').replace(/\d{1,2}:\d\d(:\d\d)?(\.\d+)?/g, ' ').replace(/\d+([.,]\d+)?/g, ' ').replace(/[^\p{L}\s-]+/gu, ' ').replace(/(^|\s)-+/g, '$1').replace(/-+(?=\s|$)/g, '');
  return k.replace(/\s+/g, ' ').trim().slice(0, 120);
}
export function idOf(d, kind, key) { const id = kind + ':' + keyOf(kind, key); return d.prepare('SELECT id FROM aliases WHERE alias = ?').get(id)?.id || id; }
export function getNode(d, id) { const r = id && d.prepare('SELECT * FROM nodes WHERE id = ?').get(id); if (!r) return null; const data = JSON.parse(r.data || '{}'); return { ...r, data, label: FROM_CHAT.test(data.source || '') ? HIDDEN : r.label }; }
export function setData(d, id, patch) { const n = getNode(d, id); if (n) d.prepare('UPDATE nodes SET data = ? WHERE id = ?').run(JSON.stringify({ ...n.data, ...patch }), id); }
// node: upsert, a repeat bumps n and last (a fault seen three times outweighs one seen once); ensure: the same without the bump
export function node(d, kind, key, label, data = {}, at = Date.now()) {
  if (!keyOf(kind, key)) return null;
  const id = idOf(d, kind, key), old = getNode(d, id);
  if (old) d.prepare('UPDATE nodes SET n = n + 1, last = MAX(last, ?), data = ? WHERE id = ?').run(at, JSON.stringify({ ...old.data, ...data }), id);
  else d.prepare('INSERT INTO nodes(id, kind, key, label, data, n, first, last) VALUES (?,?,?,?,?,1,?,?)').run(id, kind, id.slice(kind.length + 1), clean(label || key), JSON.stringify(data), at, at);
  return id;
}
export function ensure(d, kind, key, label) { const id = idOf(d, kind, key); return getNode(d, id) ? id : node(d, kind, key, label || key); }
// link: never a self-loop, never an edge to a node that is not there
export function link(d, a, rel, b, { how = 'seen', score, source = null, at = Date.now() } = {}) {
  if (!a || !b || a === b || !getNode(d, a) || !getNode(d, b)) return false;
  if (!['seen', 'inferred', 'unsure'].includes(how)) how = 'unsure';
  const sc = how === 'seen' ? 1 : how === 'inferred' ? INFERRED.reduce((p, x) => Math.abs(x - (score ?? 0.75)) < Math.abs(p - (score ?? 0.75)) ? x : p) : Math.min(0.3, Math.max(0.1, score ?? 0.2));
  d.prepare(`INSERT INTO edges(src, rel, dst, n, first, last, how, score, source) VALUES (?,?,?,1,?,?,?,?,?) ON CONFLICT(src, rel, dst) DO UPDATE SET
    n = n + 1, last = MAX(last, excluded.last), how = CASE WHEN excluded.score > score THEN excluded.how ELSE how END, score = MAX(score, excluded.score), source = COALESCE(source, excluded.source)`).run(a, rel, b, at, at, how, sc, source ? clean(source) : null);
  return true;
}
export const neighbours = (d, id, all = false) => d.prepare(`SELECT *, CASE WHEN src = ? THEN dst ELSE src END AS nid, CASE WHEN src = ? THEN 'out' ELSE 'in' END AS dir FROM edges WHERE (src = ? OR dst = ?)${all ? '' : ' AND superseded_by IS NULL'}`).all(id, id, id, id);

// a fault: project -had|sent_back|shipped_with-> fault -at-> stage, check -caught-> fault. The same open fault on the same project is not counted twice.
export function fault(d, { project, stage, text, check, rel = 'had', source = null, how = 'seen', type, at = Date.now() }) {
  const t = clean(text); if (!keyOf('fault', t)) return null;
  const p = project ? ensure(d, 'project', project) : null, old = getNode(d, idOf(d, 'fault', t));
  if (p && old && (old.data.open_in || []).includes(p) && d.prepare('SELECT 1 FROM edges WHERE src = ? AND rel = ? AND dst = ?').get(p, rel, old.id)) return old.id;
  const f = node(d, 'fault', t, t, type ? { type } : {}, at);
  if (p) { setData(d, f, { open_in: [...new Set([...(getNode(d, f).data.open_in || []), p])], resolved: false }); link(d, p, rel, f, { how, source, at }); }
  if (stage) link(d, f, 'at', ensure(d, 'stage', stage), { how, source, at });
  if (check) link(d, ensure(d, 'check', check), 'caught', f, { how, source, at });
  return f;
}
// a fix: every fault still open for this project at this stage (or the faults named) -fixed_by-> the fix; an older fix is superseded, kept as history
export function fixFaults(d, { project, stage, note, faults, source = null, how = 'seen', at = Date.now() }) {
  const p = project ? idOf(d, 'project', project) : null, s = stage ? idOf(d, 'stage', stage) : null;
  const open = (faults || (p ? d.prepare(`SELECT dst FROM edges WHERE src = ? AND rel IN ('had','sent_back','shipped_with')`).all(p).map(r => r.dst) : []))
    .filter(f => getNode(d, f) && (faults || ((!s || d.prepare("SELECT 1 FROM edges WHERE src = ? AND rel = 'at' AND dst = ?").get(f, s)) && (getNode(d, f).data.open_in || []).includes(p))));
  if (!open.length) return [];
  const fx = node(d, 'fix', note || 'passed on rerun', note || 'passed on rerun', {}, at);
  for (const f of open) {
    d.prepare("UPDATE edges SET superseded_by = ? WHERE src = ? AND rel = 'fixed_by' AND dst != ? AND superseded_by IS NULL").run(fx, f, fx);
    link(d, f, 'fixed_by', fx, { how, source, at });
    const left = p ? (getNode(d, f).data.open_in || []).filter(x => x !== p) : [];
    setData(d, f, { open_in: left, resolved: !left.length, fixed: at });
  }
  return open;
}
export function markFinished(d, project, at = Date.now()) { const p = ensure(d, 'project', project); if (p && !getNode(d, p).data.finished) setData(d, p, { finished: at }); return p; }

// the tray: what a stage learned waits here, out of recall, until the watchdog's yes (or the maker's) commits it
export function trayAdd(d, project, stage, op) {
  const j = JSON.stringify(op), last = d.prepare("SELECT op FROM tray WHERE project = ? AND stage = ? AND status = 'pending' ORDER BY id DESC LIMIT 1").get(project, stage);
  // the same pending fault once; the same fix never twice in a row (a new fault between two passes needs its own fix)
  if (op.t === 'fix' ? last && last.op === j : d.prepare("SELECT 1 FROM tray WHERE project = ? AND stage = ? AND op = ? AND status = 'pending'").get(project, stage, j)) return 0;
  d.prepare('INSERT INTO tray(project, stage, op, at) VALUES (?,?,?,?)').run(project, stage, j, Date.now()); return 1;
}
export const trayRows = (d, status = 'pending') => d.prepare('SELECT * FROM tray WHERE status = ? ORDER BY id').all(status).map(r => ({ ...r, op: JSON.parse(r.op) }));
export function commitTray(d, project, stage, source = 'watchdog yes') {
  healthWarn(d);
  const rows = trayRows(d).filter(r => r.project === project && r.stage === stage);
  for (const { id, op, at } of rows) {
    const src = op.src ? `${op.src} (${source})` : source;
    if (op.t === 'fault') fault(d, { project, stage, text: op.text, check: op.check, type: op.type, source: src, at });
    else if (op.t === 'fix') fixFaults(d, { project, stage, note: op.note, source: src, at });
    else if (op.t === 'taste') { const t = node(d, 'taste', op.text, op.text, { loved: !!op.loved }, at); link(d, ensure(d, 'project', project), op.loved ? 'approved' : 'redo', t, { source: src, at }); link(d, t, 'at', ensure(d, 'stage', stage), { source: src, at }); }
    else if (op.t === 'used') link(d, ensure(d, 'project', project), 'used', ensure(d, op.kind, op.key), { source: src, at });
    else if (op.t === 'link') link(d, ensure(d, op.a[0], op.a[1]), op.rel, ensure(d, op.b[0], op.b[1]), { how: op.how || 'seen', source: src, at }); // the Lab: study -shows-> technique -made_with-> tool, technique -worked_in|failed_in-> result
    d.prepare("UPDATE tray SET status = 'committed' WHERE id = ?").run(id);
  }
  return rows.length;
}

// health before every write batch, and the shrink guard: the graph only grows; fewer nodes than ever before is a fault
export function health(d) {
  const c = q => d.prepare(q).get().c;
  const h = { nodes: c('SELECT COUNT(*) c FROM nodes'), edges: c('SELECT COUNT(*) c FROM edges'), dangling: c('SELECT COUNT(*) c FROM edges WHERE src NOT IN (SELECT id FROM nodes) OR dst NOT IN (SELECT id FROM nodes)'),
    loops: c('SELECT COUNT(*) c FROM edges WHERE src = dst'), missing: c('SELECT COUNT(*) c FROM edges WHERE superseded_by IS NOT NULL AND superseded_by NOT IN (SELECT id FROM nodes)') + c('SELECT COUNT(*) c FROM aliases WHERE id NOT IN (SELECT id FROM nodes)') };
  const was = +(d.prepare("SELECT v FROM mega_meta WHERE k = 'most_nodes'").get()?.v || 0);
  h.shrank = was > h.nodes ? was : 0;
  if (h.nodes > was) d.prepare("INSERT INTO mega_meta(k, v) VALUES ('most_nodes', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").run(String(h.nodes));
  h.ok = !h.dangling && !h.loops && !h.missing && !h.shrank; return h;
}
export function healthWarn(d) { try { const h = health(d); if (!h.ok) console.error(`(Megamind health: ${h.dangling} dangling, ${h.loops} self-loops, ${h.missing} missing${h.shrank ? `, shrank from ${h.shrank} to ${h.nodes} nodes` : ''}; see megamind.mjs health)`); } catch { } }

// rated recall: each rating weighs 0.5^(age/30 days); preferred after two useful ratings, contested when rated both ways
export function rating(d, id, now = Date.now()) {
  const R = d.prepare('SELECT * FROM ratings WHERE node = ? ORDER BY at').all(id), w = k => R.filter(r => r.rating === k).reduce((s, r) => s + Math.pow(0.5, (now - r.at) / HALF_LIFE), 0);
  const u = R.filter(r => r.rating === 'useful').length, x = R.filter(r => r.rating === 'dead_end').length;
  return { useful: w('useful'), dead: w('dead_end'), contested: u > 0 && x > 0, preferred: u >= 2 && !x, corrections: R.filter(r => r.correction).map(r => r.correction) };
}

// recall: words against the graph's own vocabulary (BM25), 1-3 start nodes, a 2-hop walk from them and from the stage, project,
// style and tool, ranked by match + nearness + repeats, faded by a 30-day half-life unless it recurs, cut to a token budget
export function megaRecall(d, { words = '', stage, project, style, tool, budget = 1500, now = Date.now() } = {}) {
  const at = (k, v) => { const id = v && idOf(d, k, v); return id && getNode(d, id) ? id : null; };
  const bonus = new Map(), add = (id, b) => bonus.set(id, (bonus.get(id) || 0) + b);
  const walk = (from, b1, b2) => { for (const e of neighbours(d, from)) { if (e.rel === 'recalled') continue; add(e.nid, b1); if (b2) for (const e2 of neighbours(d, e.nid)) if (e2.nid !== from && e2.rel !== 'recalled') add(e2.nid, b2); } };
  const S = at('stage', stage), P = at('project', project), Y = at('style', style), T = at('tool', tool);
  if (S) walk(S, 2, 0); if (P) walk(P, 1, 0); if (Y) walk(Y, 0, 1.5); if (T) walk(T, 0, 1.5);
  const starts = words ? rank(d.prepare("SELECT * FROM nodes WHERE kind IN ('fault','fix','lesson','taste','check')").all(), words, x => x.label, 3) : [];
  starts.forEach((x, i) => { add(x.id, 3 - i); walk(x.id, 1, 0.5); });
  const got = [...bonus.keys()].map(id => getNode(d, id)).filter(Boolean), fade = n => 0.25 + 0.75 * Math.pow(0.5, (now - n.last) / HALF_LIFE);
  const faults = got.filter(n => n.kind === 'fault');
  if (words) rank(faults, words, f => f.label, faults.length).forEach((f, i, a) => add(f.id, 2 * (1 - i / a.length)));
  const scored = faults.map(f => { const r = rating(d, f.id, now); return { f, s: (bonus.get(f.id) + Math.log2(1 + f.n)) * fade(f) + r.useful - r.dead }; }).filter(x => x.s > 0).sort((a, b) => b.s - a.s);
  const out = [], cap = budget * 4; let used = 0;
  for (const { f, s } of scored) {
    const E = neighbours(d, f.id), fx = E.find(e => e.rel === 'fixed_by' && e.dir === 'out'), chk = E.filter(e => e.rel === 'caught' && e.dir === 'in').map(e => getNode(d, e.nid).label), st = E.filter(e => e.rel === 'at').map(e => getNode(d, e.nid).key);
    const src = (E.find(e => FAULT_RELS.includes(e.rel)) || E[0] || {}).source || 'megamind';
    const line = `- ${st.length ? '[' + st.join(', ') + '] ' : ''}${f.label} (seen ${f.n}x${f.data.resolved === false ? ', still open' : ''})${fx ? ' -> fix: ' + getNode(d, fx.nid).label : ' -> no fix yet'}${chk.length ? '; caught by ' + chk.join(', ') : ''} [${src}]`;
    if (used + line.length > cap) break; used += line.length; out.push({ id: f.id, label: f.label, score: s, line });
  }
  const taste = got.filter(n => n.kind === 'taste').map(n => ({ n, s: bonus.get(n.id) * fade(n) })).sort((a, b) => b.s - a.s).map(({ n }) => `- ${n.data.loved ? 'loved' : 'sent back'}: ${n.label}`);
  const L0 = lessons(d), lessonLines = (words ? rank(L0, words, l => l.text, 3) : L0.slice(0, 3)).map(l => '- lesson (approved, never fades): ' + l.text);
  return { faults: out, taste, lessons: lessonLines, lines: out.map(x => x.line) };
}
// the "Megamind remembers" section of every stage brief: at most 12 lines, and the recall is logged so an avoided fault counts
export function megaBrief(d, ctx) {
  const r = megaRecall(d, { ...ctx, budget: 700 }), L = [...r.lines.slice(0, 7), ...r.taste.slice(0, 2), ...r.lessons.slice(0, 2)];
  try { const m = fs.readFileSync(dir('MEGAMIND-LESSONS.md'), 'utf8').split('\n## ').filter(s => /^(Preferred|Corrections)/.test(s)).flatMap(s => s.split('\n').slice(1).filter(l => l.startsWith('- ') && !/nothing yet/i.test(l))); L.push(...m.slice(0, Math.max(0, 12 - L.length))); } catch { }
  if (ctx.project) { const p = ensure(d, 'project', ctx.project); for (const f of r.faults.slice(0, 7)) link(d, p, 'recalled', f.id, { how: 'inferred', score: 0.85, source: 'agents.mjs brief ' + (ctx.stage || '') }); }
  return L.length ? L.slice(0, 12) : ['- Nothing yet: Megamind starts small and grows with every check, watchdog note and maker OK.'];
}

// the film score, measured from the graph: 100, minus 3 a check refusal, 4 a watchdog send-back, 8 an unplanned fault at the
// delivery gate, 10 a maker redo; a fault an earlier project already had (so it was in the brief) costs double
export function filmScore(d, pid) {
  const COST = { had: 3, sent_back: 4, shipped_with: 8, redo: 10 }, NAME = { had: 'check refusals', sent_back: 'watchdog send-backs', shipped_with: 'unplanned faults at the delivery gate', redo: 'maker redos' };
  const parts = {}; let lost = 0, known = 0;
  for (const e of d.prepare("SELECT * FROM edges WHERE src = ? AND rel IN ('had','sent_back','shipped_with','redo')").all(pid)) {
    const k = e.rel !== 'redo' && d.prepare("SELECT 1 FROM edges WHERE dst = ? AND src != ? AND rel IN ('had','sent_back','shipped_with') AND first < ?").get(e.dst, pid, e.first) ? 2 : 1;
    const p = parts[e.rel] ||= { what: NAME[e.rel], count: 0, known: 0, points: 0 }; p.count++; p.known += k - 1; p.points += COST[e.rel] * k; lost += COST[e.rel] * k; known += k - 1;
  }
  const rec = d.prepare("SELECT * FROM edges WHERE src = ? AND rel = 'recalled'").all(pid);
  const avoided = rec.filter(r => !d.prepare("SELECT 1 FROM edges WHERE src = ? AND dst = ? AND rel IN ('had','sent_back','shipped_with') AND last >= ?").get(pid, r.dst, r.first) && !(getNode(d, r.dst)?.data.open_in || []).includes(pid)).length;
  return { score: Math.max(0, Math.min(100, 100 - lost)), parts: Object.values(parts).sort((a, b) => b.points - a.points), known, recalled: rec.length, avoided };
}
// every finished project scored in order; what each used (style, tool, check, voice) carries that film's score
export function ladder(d) {
  const P = d.prepare("SELECT id FROM nodes WHERE kind = 'project'").all().map(r => getNode(d, r.id)).filter(p => p.data.finished).sort((a, b) => a.data.finished - b.data.finished);
  for (const p of P) {
    p.film = filmScore(d, p.id); setData(d, p.id, { score: p.film.score, breakdown: p.film.parts, recalled: p.film.recalled, avoided: p.film.avoided });
    for (const e of neighbours(d, p.id).filter(e => e.rel === 'used' && e.dir === 'out')) { const U = getNode(d, e.nid); setData(d, U.id, { films: { ...(U.data.films || {}), [p.key]: p.film.score } }); }
  }
  const last3 = P.slice(-3).map(p => p.film.score), avg = last3.length ? last3.reduce((a, b) => a + b, 0) / last3.length : null, rung = avg == null ? null : rungOf(avg);
  if (P.length >= 3) link(d, P.at(-1).id, 'reached', ensure(d, 'rung', rung), { source: 'megamind.mjs ladder' });
  return { films: P, avg, rung, enough: P.length >= 3 };
}
export function megaLine(d) {
  const c = q => d.prepare(q).get().c, l = ladder(d);
  return `${c('SELECT COUNT(*) c FROM nodes')} nodes, ${c('SELECT COUNT(*) c FROM edges')} links, ${c("SELECT COUNT(*) c FROM nodes WHERE kind = 'fault' AND json_extract(data, '$.resolved') = 0")} open faults, ${c("SELECT COUNT(*) c FROM tray WHERE status = 'pending'")} waiting in the tray; ${l.rung ? `rung ${l.rung} (${Math.round(l.avg)} average${l.enough ? '' : ', fewer than 3 films'})` : 'no finished film scored yet'}.`;
}
