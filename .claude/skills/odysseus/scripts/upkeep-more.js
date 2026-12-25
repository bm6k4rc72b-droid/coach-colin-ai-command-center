// The longer upkeep checks, run through upkeep.mjs (guides/upkeep.md): the form of a skill and its agent files, the text that loads in every
// chat, what a connector's tool list costs, runs that went wrong kept as cases, and the stamp that says the app or the model changed.
// Ideas only, our own code: skillland-io/skills (MIT) and trustabl/agent-reliability-rules (Apache-2.0), the form of skill and agent files;
// edvardgrishin27/nativeprompt (MIT), prompt guidance as checks; zwolf25/tokenminning (MIT), always-loaded text; rakeshnitb23/toolism (MIT), tool
// list cost; jackulau/coding.sh (MIT), a failed run becomes a test; jameskomo/config-drift-checker (licence unclear), a check after every change.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { tok, walk, mask, maskAll, lint, injectSet } from './upkeep.mjs';
import { hideSecrets } from './keyfind.js';

const here = path.dirname(fileURLToPath(import.meta.url)), SKILL = path.join(here, '..'), ROOT = path.join(SKILL, '..', '..', '..');
const BR = b => b || process.env.ODYSSEUS_BRAIN || path.join(os.homedir(), '.odysseus');

// ---- form: problems are broken rules; notes are worth a look
const FM = t => (t.replace(/^\ufeff/, '').match(/^---\r?\n([\s\S]*?)\r?\n---/) || [])[1] || '', bodyOf = t => t.replace(/^\ufeff/, '').replace(/^---[\s\S]*?\n---\r?\n?/, '');
const field = (fm, k) => { const L = fm.split(/\r?\n/), i = L.findIndex(l => l.startsWith(k + ':')); if (i < 0) return ''; let v = L[i].slice(k.length + 1).trim(); if (/^[>|][+-]?$/.test(v)) v = ''; for (let j = i + 1; j < L.length && /^\s+\S/.test(L[j]); j++) v += ' ' + L[j].trim(); return v.trim().replace(/^(["'])([\s\S]*)\1$/, '$2') };
const WHEN = /\buse (this |it )?(skill |agent )?(when|for|if|whenever|on|to|before|after|at)\b|\bwhen (the|a|an|you|asked|someone|to)\b|\btrigger/i;
function guidance(body, at) {
  const plain = body.replace(/`[^`]*`/g, ''), words = plain.split(/\s+/).filter(Boolean).length, caps = (plain.match(/\b(MUST|NEVER|ALWAYS|IMPORTANT|CRITICAL|DO NOT|REQUIRED)\b/g) || []).length, out = [];
  if (caps > 3 && caps > words / 250) out.push({ at, what: `${caps} rules shouted in capitals: current models over-follow them; say it plainly and give the reason` });
  const vague = [...new Set((plain.match(/\b(as appropriate|be careful|and so on|use (your )?(best )?judge?ment|do your best)\b/gi) || []).map(x => x.toLowerCase()))];
  if (vague.length) out.push({ at, what: `vague words (${vague.join(', ')}): say what to do and when it is done` });
  return out;
}
export function form(dir) {
  const t = fs.readFileSync(path.join(dir, 'SKILL.md'), 'utf8'), fm = FM(t), name = field(fm, 'name'), d = field(fm, 'description'), body = bodyOf(t), n = body.trimEnd().split(/\r?\n/).length, problems = [], notes = [], P = what => problems.push({ at: 'SKILL.md', what });
  if (!fm) P('no frontmatter (name and description between --- lines)');
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name) || name.length > 64) P(`the name "${name}" must be small letters, digits and single hyphens, 64 at most`);
  if (!d) P('no description');
  else {
    if (d.length > 1024) P(`the description is ${d.length} characters; the limit is 1024`);
    if (/<\/?[a-z][^>]*>/i.test(d)) P('the description holds a tag (< >)');
    if (!WHEN.test(d)) P('the description does not say when to use it');
    if (/\b(I can|I will|I'll|you can use this)\b/i.test(d)) P('the description speaks in the first person or to the reader: say what the skill does');
  }
  if (t.startsWith('\ufeff')) notes.push({ at: 'SKILL.md', what: 'starts with a hidden byte-order mark: a reader that looks for --- on the first line finds no name or description (tools/triggers.mjs is one); save it as plain UTF-8' });
  if (n > 500) notes.push({ at: 'SKILL.md', what: `${n} lines; the advice is 500 at most, the rest in linked files` });
  notes.push(...guidance(body, 'SKILL.md'));
  for (const g of walk(path.join(dir, 'guides'), x => x.endsWith('.md'))) { const x = fs.readFileSync(g, 'utf8'); if (x.split('\n').length > 100 && !/contents/i.test(x.slice(0, 1500))) notes.push({ at: 'guides/' + path.relative(path.join(dir, 'guides'), g).replace(/\\/g, '/'), what: 'over 100 lines with no contents list at the top' }) }
  return { problems, notes };
}
const TOOLS = /^(Read|Write|Edit|MultiEdit|NotebookEdit|Bash|PowerShell|Glob|Grep|LS|Agent|Task|TodoWrite|WebFetch|WebSearch|Skill|ToolSearch|AskUserQuestion|BashOutput|KillShell|Monitor|SendMessage|Artifact|\*|mcp__[\w*.-]+)(\(.*\))?$/, MODELS = /^(inherit|opus|sonnet|haiku|fable|best|opusplan|claude-[\w.-]+)(\[1m\])?$/i;
export function agentLint(dir) {
  const files = walk(dir, n => n.endsWith('.md')).filter(f => FM(fs.readFileSync(f, 'utf8'))), problems = [], notes = [], seen = {};
  for (const f of files) {
    const at = path.relative(dir, f).replace(/\\/g, '/'), t = fs.readFileSync(f, 'utf8'), fm = FM(t), name = field(fm, 'name'), d = field(fm, 'description'), body = bodyOf(t), P = what => problems.push({ at, what });
    if (name !== path.basename(f, '.md')) P(`its name "${name}" is not its file name`);
    if (seen[name]) P(`the name "${name}" is taken by ${seen[name]}`); seen[name] = at;
    if (!d) P('no description'); else if (!WHEN.test(d)) P('the description does not say when to use it, so it is never picked or always picked');
    const m = field(fm, 'model'); if (m && !MODELS.test(m)) P(`the model "${m}" is not one Claude Code knows`);
    const odd = field(fm, 'tools').replace(/^\[|\]$/g, '').split(',').map(x => x.trim().replace(/^["']|["']$/g, '')).filter(x => x && !TOOLS.test(x)); if (odd.length) P(`tools that do not exist: ${odd.join(', ')}`);
    if (!/\b(hand(s|ed)? (it )?(in|back|over|the)|return|report|write|output|say (what|in)|reply|verdict)\b/i.test(body)) P('it never says what to hand back, so its answer cannot be checked');
    notes.push(...guidance(body, at));
  }
  return { files: files.length, problems, notes };
}
// the text that loads in every chat: a CLAUDE.md or AGENTS.md with every @import followed
export function loaded(file) {
  const files = [], missing = [], stale = [], blocks = new Map(), home = os.homedir();
  const read = (f, from) => {
    if (files.some(x => x.file === f)) return; if (!fs.existsSync(f)) { missing.push(`${path.basename(from)} imports ${f}`); return }
    const t = fs.readFileSync(f, 'utf8'); files.push({ file: f, tokens: tok(t) }); let n = 1;
    for (const b of t.split(/\r?\n[ \t]*\r?\n/)) { const key = b.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); if (key.length >= 80) blocks.set(key, [...(blocks.get(key) || []), `${path.basename(f)}:${n}`]); n += b.split('\n').length + 1 }
    t.split(/\r?\n/).forEach((l, i) => {
      for (const m of l.matchAll(/(?<![\w/:.@])(?:[A-Za-z]:[\\/]|~\/)(?:[\w .()-]*[\w()-][\\/])*[\w.()-]*[\w()-]\.[a-z0-9]{1,5}\b/g)) if (!fs.existsSync(m[0].replace(/^~/, home))) stale.push({ at: path.basename(f) + ':' + (i + 1), path: m[0] });
      for (const m of l.replace(/`[^`]*`/g, '').matchAll(/(?:^|\s)@((?:~|\.{0,2})?[\w./\\-]+\.\w+)/g)) read(path.resolve(path.dirname(f), m[1].replace(/^~/, home)), f);
    });
  };
  read(path.resolve(file), file);
  return { files, missing, stale, tokens: files.reduce((s, f) => s + f.tokens, 0), repeats: [...blocks].filter(([, at]) => at.length > 1).map(([k, at]) => ({ at, text: k.slice(0, 80) })) };
}

// ---- mcp: what a connector's tool list costs. Every tool's name, description and input form is sent with every chat that has it on
export const weigh = tools => { const x = tools.map(t => ({ name: t.name, tokens: tok(JSON.stringify({ name: t.name, description: t.description, input_schema: t.inputSchema })) })).sort((a, b) => b.tokens - a.tokens); return { tools: x, total: x.reduce((n, t) => n + t.tokens, 0) } };
export function mcpCost(cmd, ms = 30000) {
  return new Promise((ok, no) => {
    const p = spawn(cmd[0], cmd.slice(1), { stdio: ['pipe', 'pipe', 'pipe'] }), tools = []; let buf = '', err = '', done = false;
    const why = () => err ? ': ' + maskAll(err.trim().split('\n').pop()) : '', send = m => p.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...m }) + '\n');
    const end = (f, v) => { if (done) return; done = true; clearTimeout(t); p.kill(); f(v) }, t = setTimeout(() => end(no, Error(`The connector did not answer in ${ms / 1000} s${why()}`)), ms);
    p.on('error', e => end(no, Error(`The connector could not start: ${e.message}`))); p.stdin.on('error', () => {}); p.stderr.on('data', d => err += d);
    p.on('exit', () => setTimeout(() => end(no, Error('The connector stopped before it answered' + why())), 50));
    p.stdout.on('data', d => {
      buf += d;
      for (let i; (i = buf.indexOf('\n')) >= 0;) {
        const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); let m; try { m = JSON.parse(l) } catch { continue }
        if (m.id === 1) { send({ method: 'notifications/initialized' }); send({ id: 2, method: 'tools/list', params: {} }) }
        else if (m.id >= 2 && m.error) end(no, Error('The connector refused to list its tools: ' + m.error.message));
        else if (m.id >= 2) { tools.push(...(m.result?.tools || [])); if (m.result?.nextCursor) send({ id: m.id + 1, method: 'tools/list', params: { cursor: m.result.nextCursor } }); else end(ok, weigh(tools)) }
      }
    });
    send({ id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'odysseus-upkeep', version: '1' } } });
  });
}
// Odysseus's own connector prints its list without the SDK it needs to run
export function ownTools() {
  const srv = [path.join(ROOT, 'plugin', 'mcp', 'server.mjs'), path.join(SKILL, '..', '..', 'mcp', 'server.mjs')].find(f => fs.existsSync(f)); if (!srv) throw Error('Odysseus\'s own connector is not in this copy: name one after --');
  const q = spawnSync(process.execPath, [srv, '--tools'], { encoding: 'utf8' }); if (q.status) throw Error('Odysseus\'s own connector did not list its tools: ' + (q.stderr || '').trim().split('\n')[0]); return weigh(JSON.parse(q.stdout));
}

// ---- cases: a run that went wrong, kept with what it needs, replayed after every change to the skill
export const CASES = () => path.join(BR(), 'cases');
const own = a => /(^|[\\/])scripts[\\/][\w.-]+\.m?js$/.test(a) && fs.existsSync(path.join(here, path.basename(a))) ? '{scripts}/' + path.basename(a) : a; // Odysseus's own script: always today's copy
const blank = t => hideSecrets(t, mask);
export function caseAdd(dir, name, { project, run, exit, text = '' }) {
  const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), to = path.join(dir, id), root = path.resolve(project);
  if (!id) throw Error('Give the case a name'); if (fs.existsSync(to)) throw Error(`There is already a case named ${id}`);
  const keep = walk(root, n => /\.(txt|md|json|srt|ass|vtt|csv|html|css|m?js)$/i.test(n)).filter(f => fs.statSync(f).size < 2e5 && !/[\\/](Old|old|frames)[\\/]/.test(f)).slice(0, 200);
  fs.mkdirSync(path.join(to, 'project'), { recursive: true });
  for (const f of keep) { const q = path.join(to, 'project', path.relative(root, f)); fs.mkdirSync(path.dirname(q), { recursive: true }); fs.writeFileSync(q, blank(fs.readFileSync(f, 'utf8'))) }
  fs.writeFileSync(path.join(to, 'case.json'), JSON.stringify({ name, at: new Date().toISOString().slice(0, 10), run: run.map(a => own(a).split(root).join('{project}')), exit, text }, null, 2) + '\n');
  return { id, files: keep.length };
}
export function caseRun(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).sort().filter(d => fs.existsSync(path.join(dir, d, 'case.json'))).map(id => {
    const c = JSON.parse(fs.readFileSync(path.join(dir, id, 'case.json'), 'utf8')), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ody-case-'));
    try {
      const pr = path.join(tmp, 'project'); fs.cpSync(path.join(dir, id, 'project'), pr, { recursive: true });
      const a = c.run.map(x => x.replace('{scripts}', here).split('{project}').join(pr)), r = spawnSync(a[0] === 'node' ? process.execPath : a[0], a.slice(1), { cwd: pr, encoding: 'utf8', timeout: 300000, env: { ...process.env, ODYSSEUS_BRAIN: path.join(tmp, 'brain') } }), out = (r.stdout || '') + (r.stderr || '');
      const why = r.status !== c.exit ? `exit ${r.status}, wanted ${c.exit}` : c.text && !out.includes(c.text) ? `it no longer says "${c.text}"` : '';
      return { id, name: c.name, ok: !why, why, last: out.trim().split('\n').pop().slice(0, 160) };
    } finally { fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }) }
  });
}

// ---- drift: the app, the model or Odysseus changed, so what was checked under the old one is checked again
const STAMP = b => path.join(BR(b), 'drift.json');
export function drift(now, brain) {
  let old = null; try { old = JSON.parse(fs.readFileSync(STAMP(brain), 'utf8')) } catch {}
  const put = o => { fs.mkdirSync(path.dirname(STAMP(brain)), { recursive: true }); fs.writeFileSync(STAMP(brain), JSON.stringify(o, null, 2) + '\n') };
  if (!old?.checked) { put({ checked: now, now }); return { first: true, changed: [] } }
  const checked = { ...now, ...Object.fromEntries(Object.entries(old.checked).filter(([, v]) => v)) }; put({ checked, now }); // a part not known last time is stamped the first time it is
  return { first: false, changed: Object.keys(now).filter(k => now[k] && now[k] !== checked[k]).map(k => `${k} ${checked[k]} -> ${now[k]}`) };
}
export const driftDone = brain => { const f = STAMP(brain), o = JSON.parse(fs.readFileSync(f, 'utf8')); fs.writeFileSync(f, JSON.stringify({ ...o, checked: { ...o.checked, ...Object.fromEntries(Object.entries(o.now).filter(([, v]) => v)) } }, null, 2) + '\n') };
export function world() {
  const v = spawnSync('claude --version', { encoding: 'utf8', shell: true, timeout: 20000 }); let model = ''; // portable-ok: a fixed command with no paths in it
  try { // the model of this chat, from the end of its own log
    const id = process.env.CLAUDE_CODE_SESSION_ID, base = path.join(process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), 'projects'), f = id && fs.readdirSync(base).map(d => path.join(base, d, id + '.jsonl')).find(x => fs.existsSync(x));
    if (f) { const size = fs.statSync(f).size, n = Math.min(size, 1 << 20), b = Buffer.alloc(n), fd = fs.openSync(f, 'r'); fs.readSync(fd, b, 0, n, size - n); fs.closeSync(fd); model = [...b.toString('utf8').matchAll(/"model":"(claude-[\w.-]+)"/g)].map(m => m[1]).pop() || '' }
  } catch {}
  return { app: (/\d+\.\d+\.\d+/.exec(v.stdout || '') || [''])[0], model, odysseus: fs.readFileSync(path.join(SKILL, 'VERSION'), 'utf8').trim() };
}
// the checks that cost nothing: dead links and missing scripts, planted instructions, the kept cases
export function freeChecks() {
  const L = lint(SKILL), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'upkeep-inj-')); let I; try { I = injectSet(tmp) } finally { fs.rmSync(tmp, { recursive: true, force: true }) }
  const C = caseRun(CASES()), bad = [...L.dead.map(d => `dead link ${d.link} (${d.at})`), ...L.missing.map(m => `missing ${m.script} (${m.at})`), ...I.filter(c => !c.ok).map(c => `planted text in ${c.source} was not flagged`), ...C.filter(c => !c.ok).map(c => `case "${c.name}": ${c.why}`)];
  return { ran: `${L.files} files linted, ${I.length} planted instructions, ${C.length} kept cases`, bad };
}
// one line for the daily look; nothing when nothing changed
export function driftLine(now = world(), brain) {
  const D = drift(now, brain); if (D.first || !D.changed.length) return '';
  const R = freeChecks(); if (!R.bad.length) driftDone(brain);
  return `Changed since the last check: ${D.changed.join(', ')}. The free checks ran again (${R.ran}): ${R.bad.length ? R.bad.length + ' problems: ' + R.bad.slice(0, 5).join('; ') : 'all pass'}.${fs.existsSync(path.join(ROOT, 'tools', 'triggers.mjs')) ? ' Whether Odysseus still opens on the right words takes real chats on your plan: node tools/triggers.mjs --runs 3 --save, with your yes.' : ''}`;
}

// ---- the commands
export async function more(cmd, a, opt, say) {
  if (cmd === 'lint') {
    const ag = opt('--agents'), ld = opt('--loaded');
    if (ld) {
      if (!fs.existsSync(ld)) { console.error('There is no file at ' + ld); return 1 } const r = loaded(ld), n = r.missing.length + r.stale.length + r.repeats.length;
      say(`${r.files.length} files load in every chat from ${path.basename(ld)}: about ${r.tokens.toLocaleString()} tokens (characters / 4).`, ...r.files.map(f => `  ${String(f.tokens).padStart(6)}  ${f.file}`), ...(r.missing.length ? ['', 'Imports that do not exist:', ...r.missing.map(x => '  ' + x)] : []), ...(r.stale.length ? ['', 'Paths that are not there any more:', ...r.stale.map(x => `  ${x.at}  ${x.path}`)] : []), ...(r.repeats.length ? ['', 'The same block twice (keep one):', ...r.repeats.map(x => `  ${x.at.join(' and ')}  "${x.text}..."`)] : []), ...(n ? [] : ['Nothing dead, stale or repeated.']));
      return n ? 1 : 0;
    }
    if (!ag || !fs.existsSync(ag)) { console.error('Name the folder of agent files: upkeep.mjs lint --agents <folder>'); return 1 }
    const r = agentLint(ag); say(`${r.files} agent files read: ${r.problems.length} problems, ${r.notes.length} notes.`, ...r.problems.slice(0, 40).map(p => `  ${p.at}: ${p.what}`), ...(r.notes.length ? ['Worth a look:', ...r.notes.slice(0, 15).map(p => `  ${p.at}: ${p.what}`)] : [])); return r.problems.length ? 1 : 0;
  }
  if (cmd === 'mcp') {
    const i = process.argv.indexOf('--'); let r; try { r = i > 0 ? await mcpCost(process.argv.slice(i + 1)) : ownTools() } catch (e) { console.error(String(e.message).replace(/\.$/, '')); return 1 }
    say(`${r.tools.length} tools, about ${r.total.toLocaleString()} tokens (characters / 4) in every chat that loads them all. An app that searches its tools loads only the ones it needs.`, ...r.tools.slice(0, 25).map(t => `  ${String(t.tokens).padStart(6)}  ${t.name}`), ...(r.tools.length > 25 ? [`  and ${r.tools.length - 25} smaller ones`] : [])); return 0;
  }
  if (cmd === 'case') {
    const i = a.indexOf('--'), run = i < 0 ? [] : a.splice(i).slice(1), sub = a.shift(), dir = opt('--in') || CASES();
    if (sub === 'run') { const r = caseRun(dir); say(r.length ? `${r.length} kept cases: ${r.filter(c => c.ok).length} behave as they should.` : `No kept cases in ${dir}.`, ...r.map(c => `  ${c.ok ? 'ok     ' : 'DIFFERS'}  ${c.name}${c.ok ? '' : ': ' + c.why + ' (' + c.last + ')'}`)); return r.every(c => c.ok) ? 0 : 1 }
    const project = opt('--project'), exit = opt('--exit'), text = opt('--text') || '';
    if (sub !== 'add' || !a[0] || !project || !fs.existsSync(project) || !/^\d+$/.test(exit || '') || !run.length) { console.error('Use: upkeep.mjs case add "<name>" --project <folder> --exit <what it should exit with> [--text "words it should say"] -- node scripts/<check>.mjs <args>   or   upkeep.mjs case run'); return 1 }
    let c; try { c = caseAdd(dir, a[0], { project, run, exit: +exit, text }) } catch (e) { console.error(e.message); return 1 }
    say(`Kept as ${c.id} with ${c.files} small text files (keys masked). It is replayed by: upkeep.mjs case run, and by itself when Odysseus, the app or the model changes.`); return 0;
  }
  if (a.includes('--quiet')) { const t = process.env.ODYSSEUS_DRIFT === 'off' ? '' : driftLine(); if (t) say(t); return 0 }
  const w = world(), first = !fs.existsSync(STAMP()), said = driftLine(w); // drift
  say(first ? `Stamped: Claude Code ${w.app || '(not found)'}, model ${w.model || '(not known here)'}, Odysseus ${w.odysseus}. The next change is said, and the free checks run again.` : said || `Nothing changed since the last check: Claude Code ${w.app || '?'}, model ${w.model || '?'}, Odysseus ${w.odysseus}.`); return 0;
}
