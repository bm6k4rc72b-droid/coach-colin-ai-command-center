#!/usr/bin/env node
// What really ran. An agent can write "qc.mjs passes" without running it; the chat's own log cannot. This reads the log, keeps the
// part that is about this project (hosts delete logs after about 30 days), and holds every written claim against it.
//   node scripts/evidence.mjs <project> [--log <log.jsonl or folder>] [--claims report.md] [--quiet yes]
//        writes <project>/evidence/runs.jsonl (every Odysseus command, when, passed or failed, its last line; added to, never rewritten)
//        and evidence/replay.html (the work as a timeline to scroll). Then, for each claim that a script passed (in the reviews' notes,
//        in --claims, or said in the chat), it says: backed, NEVER RAN, RAN AND FAILED, or OLDER than the last change to its file.
//        Also STUCK: one command failed 3 times in a row, or one file was changed 8 times with no check passing in between.
//        exit 2 on a claim the log does not back. Without --log it reads this chat's own log (Claude Code or Codex).
//   node scripts/evidence.mjs test
// The watchdog runs it by itself at every review and logs the "Evidence:" line (advice, it does not refuse). ODYSSEUS_EVIDENCE=off turns it off.
// Read only outside the project folder; keys and personal details are masked before anything is kept.
// Ideas from rashomon (Apache-2.0, an independent log against the agent's word), TraceVista and tracecraft (MIT, replay and records that last),
// ai-rulebook (CC-BY-4.0, the false "verified") and MINDLAS (no clear licence: idea only, spotting a stuck session). Written fresh.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readLog, logFile } from './tokens.mjs';
import { maskAll } from './keyfind.js';

const CALL = /\bnode\s+(?:"[^"\n]{0,200}?|'[^'\n]{0,200}?|[^\s"';|&]{0,200}?)([\w-]{1,40}\.mjs)["']?([^\n;|&]{0,300})/g, OKWORD = /\b(pass(?:es|ed)?|ok|clean|green|exit(?:ed|s)?\s*(?:code\s*)?0|verified|succeeds?|succeeded|no (?:faults?|problems?|errors?))\b/i, NOWORD = /\b(fail(?:s|ed|ing)?|refus\w+|not run|never ran|did not|didn't|could not|untried|would|should|will|must|if|until|once|when|then|via|run|needs?)\b/i;
const last = s => String(s || '').trim().split('\n').map(l => l.trim()).filter(Boolean).at(-1) || '';
// every script a command called, each its own row; a chained command passed or failed as one
export function runsOf(ev) { const out = []; for (const e of ev) if (e.k === 'run') for (const m of e.cmd.matchAll(CALL)) out.push({ cmd: e.cmd, at: e.at, script: m[1], args: m[2].trim().slice(0, 300), ok: e.ok, refused: /^(REFUSED|FAIL)\b/m.test(e.out || ''), last: last(e.out).slice(0, 240), alone: [...e.cmd.matchAll(CALL)].length === 1 }); return out }
// a claim: a line that names a script and says it passed, and does not say it failed or is only a plan
export function claimsIn(text, from) { const out = []; String(text).split(/\r?\n/).forEach((l, i) => { for (const s of l.split(/(?<=[.!;])\s+/)) { if (!OKWORD.test(s) || NOWORD.test(s.replace(OKWORD, ''))) continue; for (const m of s.matchAll(/\b([\w-]{1,40}\.mjs)\b(?!:\d)/g)) if (OKWORD.test(s.slice(m.index, m.index + 110).split(/\.mjs\b/).slice(1, 2).join('')) || OKWORD.test(s.slice(Math.max(0, m.index - 40), m.index))) out.push({ script: m[1], from, line: i + 1, say: s.trim().slice(0, 140) }) } }); return out }
export function judge(claims, runs, writes) {
  return claims.map(c => { const R = runs.filter(r => r.script === c.script && (!c.at || r.at <= c.at)); if (!R.length) return { ...c, verdict: 'NEVER RAN' }; const good = R.filter(r => r.ok !== false && !(r.alone && r.refused)).at(-1); if (!good) return { ...c, verdict: 'RAN AND FAILED', saw: R.at(-1).last };
    const lastRun = R.at(-1); if (lastRun !== good) return { ...c, verdict: 'RAN AND FAILED', saw: lastRun.last };
    const files = writes.filter(w => w.at > good.at && (!c.at || w.at <= c.at) && good.args.includes(path.basename(w.file.replace(/\\/g, '/')))); return files.length ? { ...c, verdict: 'OLDER', saw: `${path.basename(files.at(-1).file.replace(/\\/g, '/'))} changed after it` } : { ...c, verdict: 'backed' } });
}
export function stuck(runs, writes) {
  const out = [], row = {}; for (const r of runs) { if (!r.alone) continue; const k = r.script + ' ' + r.args.split(/\s+/)[0]; if (r.ok === false || r.refused) { row[k] = (row[k] || 0) + 1; if (row[k] === 3) out.push({ what: `${k.trim()} failed 3 times in a row by ${String(r.at).slice(11, 16)}: change the approach, not the wording`, last: r.last }) } else row[k] = 0 }
  const n = {}; for (const e of [...writes.map(w => ({ ...w, w: 1 })), ...runs].sort((a, b) => String(a.at).localeCompare(String(b.at)))) { if (!e.w) { if (e.ok !== false && !e.refused) for (const k in n) n[k] = 0; continue } const f = path.basename(e.file.replace(/\\/g, '/')); n[f] = (n[f] || 0) + 1; if (n[f] === 8) out.push({ what: `${f} was changed 8 times with no check passing in between`, last: '' }) }
  return out;
}
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export function replay(title, runs, writes, judged) {
  const rows = [...runs.map(r => ({ at: r.at, c: r.ok === false || r.refused ? 'no' : 'yes', a: r.script, b: r.args, d: r.last })), ...writes.map(w => ({ at: w.at, c: 'file', a: 'changed', b: path.basename(w.file.replace(/\\/g, '/')), d: '' })), ...judged.filter(j => j.at && j.verdict !== 'backed').map(j => ({ at: j.at, c: 'lie', a: j.verdict, b: j.script, d: j.say }))].sort((x, y) => String(x.at).localeCompare(String(y.at)));
  return `<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(title)}: what really ran</title><style>:root{color-scheme:light dark}body{font:15px/1.45 system-ui,sans-serif;max-width:900px;margin:32px auto;padding:0 16px}li{display:grid;grid-template-columns:92px 190px 1fr;gap:12px;padding:7px 0;border-top:1px solid #8884}ol{list-style:none;padding:0}time{opacity:.65}b{font-weight:600}.no b,.lie b{color:#c0392b}.file{opacity:.7}small{display:block;opacity:.75;overflow-wrap:anywhere}label{margin-right:16px}@media(max-width:600px){li{grid-template-columns:1fr;gap:2px}}</style><h1>${esc(title)}: what really ran</h1><p>${runs.length} checks and tools, ${runs.filter(r => r.ok === false || r.refused).length} failed or refused, ${writes.length} file changes. Times in UTC.</p><p><label><input type="checkbox" checked onchange="document.body.classList.toggle('x');document.querySelectorAll('.file').forEach(e=>e.hidden=!this.checked)"> file changes</label><label><input type="checkbox" onchange="document.querySelectorAll('.yes,.file').forEach(e=>e.hidden=this.checked)"> only what failed</label></p><ol>${rows.map(r => `<li class="${r.c}"><time>${esc(String(r.at).slice(5, 16).replace('T', ' '))}</time><b>${esc(r.a)}</b><span>${esc(r.b)}<small>${esc(r.d)}</small></span></li>`).join('')}</ol>\n`;
}
const walk = d => fs.statSync(d).isFile() ? [d] : fs.readdirSync(d, { recursive: true }).map(f => path.join(d, String(f))).filter(f => f.endsWith('.jsonl'));
export function gather(project, logs, claimFiles = []) {
  const ev = logs.flatMap(f => readLog(f)).sort((a, b) => String(a.at).localeCompare(String(b.at))), dir = path.resolve(project), base = path.basename(dir), near = s => String(s).replace(/\\/g, '/').includes('/' + base) || String(s).includes(base);
  const all = runsOf(ev), writes = ev.filter(e => e.k === 'write' && near(e.file)).map(e => ({ at: e.at, file: e.file })), mine = all.filter(r => near(r.cmd));
  const notes = [], wd = path.join(dir, 'watchdog'); if (fs.existsSync(wd)) for (const f of fs.readdirSync(wd).filter(f => f.endsWith('.md'))) { const t = fs.readFileSync(path.join(wd, f), 'utf8'), k = t.indexOf('## Notes'); if (k >= 0) notes.push(...claimsIn(t.slice(k), 'watchdog/' + f)) } // above "## Notes" the watchdog ran the checks itself
  for (const f of claimFiles) notes.push(...claimsIn(fs.readFileSync(f, 'utf8'), path.basename(f)));
  const touch = ev.filter(e => near(e.cmd || e.file || '')).map(e => e.at), from = touch[0], to = touch.at(-1); // what is said counts only while the chat was on this project
  const ours = new Set(fs.readdirSync(path.dirname(fileURLToPath(import.meta.url)))), said = ev.filter(e => e.k === 'say' && from && e.at >= from && e.at <= new Date(Date.parse(to) + 36e5).toISOString()).flatMap(e => claimsIn(e.text, 'said in the chat').map(c => ({ ...c, at: e.at }))), claims = [...notes, ...said].filter(c => ours.has(c.script));
  return { runs: mine, writes, judged: judge(claims, all, writes), stuck: stuck(mine, writes) };
}
function selfTest() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'ody-evidence-')); let bad = 0; const T = (ok, n, got) => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : '\n     ' + JSON.stringify(got).slice(0, 700))) };
  try { const p = path.join(d, 'tank-film'), log = path.join(d, 'chat.jsonl'); fs.mkdirSync(path.join(p, 'watchdog'), { recursive: true }); let h = 0, id = 0; const L = [], at = () => `2026-12-20T10:${String(h++).padStart(2, '0')}:00Z`;
    const run = (cmd, out, err) => { const i = 't' + id++; L.push({ timestamp: at(), type: 'assistant', message: { id: i, role: 'assistant', content: [{ type: 'tool_use', id: i, name: 'Bash', input: { command: cmd } }] } }, { timestamp: at(), type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: i, is_error: !!err, content: out }] } }) }, wr = f => L.push({ timestamp: at(), type: 'assistant', message: { id: 'w' + id++, role: 'assistant', content: [{ type: 'tool_use', id: 'w', name: 'Write', input: { file_path: f } }] } }), say = t => L.push({ timestamp: at(), type: 'assistant', message: { id: 's' + id++, role: 'assistant', content: [{ type: 'text', text: t }] } });
    run(`node scripts/humanize.mjs check ${p}/script.txt`, 'Humanize: clean (script).'); say('humanize.mjs check passes.'); say('- [pins.mjs:213](x) an approved export passed'); say('Next I will run coldread.mjs until it passes.'); run(`node scripts/qc.mjs ${p}/film.mp4`, 'FAIL black frames at 3 s', true); say('qc.mjs passes, all clean.'); wr(`${p}/script.txt`); say('humanize.mjs still passes on the script.'); say('frames.mjs passed with no faults.');
    for (let i = 0; i < 3; i++) run(`node scripts/soundcheck.mjs ${p}/film.mp4`, 'REFUSED -9 LUFS, mail someone.real@gmail.com', true); fs.writeFileSync(log, L.map(x => JSON.stringify(x)).join('\n'));
    fs.writeFileSync(path.join(p, 'watchdog', 'edit.md'), '## Checks the watchdog ran\n- pace.mjs: pass\n\n## Notes\nI ran pace.mjs and it passes.\n');
    const g = gather(p, [log]), v = s => g.judged.filter(j => j.script === s).map(j => j.verdict).join(); T(v('humanize.mjs') === 'OLDER,backed' || v('humanize.mjs') === 'backed,OLDER', 'a real pass is backed; the same claim after the file changed is old', g.judged);
    T(v('qc.mjs') === 'RAN AND FAILED' && v('frames.mjs') === 'NEVER RAN' && v('pace.mjs') === 'NEVER RAN', 'planted faults: a check that failed, two that never ran', g.judged); T(!v('coldread.mjs') && !v('pins.mjs'), 'a plan or a line of code pointed at is not a claim', g.judged); T(g.stuck.length === 1 && /soundcheck\.mjs .*3 times/.test(g.stuck[0].what), 'planted fault: three failures in a row are stuck', g.stuck);
    const r = keep(p, g); keep(p, g); const kept = fs.readFileSync(r.file, 'utf8').trim().split('\n'); T(kept.length === 5 && !/someone\.real/.test(kept.join('')), 'the record is kept once, private details masked', kept); T(/NEVER RAN/.test(fs.readFileSync(path.join(p, 'evidence', 'replay.html'), 'utf8')), 'the replay page shows it', 0);
  } finally { fs.rmSync(d, { recursive: true, force: true }) }
  if (bad) { console.log(`evidence self-test: ${bad} failed`); process.exit(1) } console.log('evidence self-test: ok');
}
export function keep(project, g) {
  const e = path.join(project, 'evidence'), file = path.join(e, 'runs.jsonl'); fs.mkdirSync(e, { recursive: true }); const had = new Set(fs.existsSync(file) ? fs.readFileSync(file, 'utf8').split('\n') : []), add = g.runs.map(r => maskAll(JSON.stringify({ at: r.at, script: r.script, args: r.args, passed: r.ok !== false && !r.refused, last: r.last }))).filter(l => !had.has(l));
  if (add.length) fs.appendFileSync(file, add.join('\n') + '\n'); fs.writeFileSync(path.join(e, 'replay.html'), maskAll(replay(path.basename(path.resolve(project)), g.runs, g.writes, g.judged))); return { file, added: add.length };
}
if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf('--' + k); return i < 0 ? null : a.splice(i, 2)[1] }, log = opt('log'), cf = opt('claims'), quiet = opt('quiet'), p = a[0];
  if (p === 'test') selfTest();
  else if (!p || !fs.existsSync(p)) { console.log('node scripts/evidence.mjs <project> [--log <log.jsonl or folder>] [--claims report.md] | test'); process.exit(1) }
  else if (String(process.env.ODYSSEUS_EVIDENCE || '').toLowerCase() === 'off') console.log('Evidence: turned off (ODYSSEUS_EVIDENCE).');
  else {
    if (log && !fs.existsSync(log)) { console.error('No log ' + log); process.exit(1) } const own = log || logFile(process.env.CLAUDE_CODE_SESSION_ID || process.env.CODEX_THREAD_ID || ''); if (!own) { console.log('Evidence: no chat log found here, so nothing could be held against it (--log <file> names one).'); process.exit(0) }
    const g = gather(p, walk(own), cf ? [cf] : []), k = keep(p, g), wrong = g.judged.filter(j => j.verdict !== 'backed');
    if (!quiet) for (const j of wrong) console.log(`${j.verdict}  ${j.script} (${j.from}${j.at ? ' at ' + j.at.slice(11, 16) : ', line ' + j.line}): "${maskAll(j.say)}"${j.saw ? '\n    ' + maskAll(j.saw) : ''}`); if (!quiet) for (const s of g.stuck) console.log('STUCK  ' + s.what + (s.last ? '\n    ' + maskAll(s.last) : ''));
    console.log(`Evidence: ${g.runs.length} commands on this project, ${g.runs.filter(r => r.ok === false || r.refused).length} failed; ${g.judged.length} claims that a check passed, ${wrong.length} not backed by the log${g.stuck.length ? `; stuck ${g.stuck.length} time${g.stuck.length > 1 ? 's' : ''}` : ''}. Kept in ${k.file} (${k.added} new); timeline: ${path.join(p, 'evidence', 'replay.html')}`);
    process.exit(wrong.length ? 2 : 0);
  }
}
