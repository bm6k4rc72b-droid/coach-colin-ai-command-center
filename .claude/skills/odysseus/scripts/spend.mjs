#!/usr/bin/env node
// What a project has spent on paid tools, against a cap the maker set. Run --check before every paid call: it says the total
// so far and stops the call when it would go over the cap. Each unit (credits, dollars, Fish credits...) has its own total.
//   node scripts/spend.mjs <project> --cap 2000 [--unit credits]          the maker's limit for this project
//   node scripts/spend.mjs <project> --check 140 [--unit credits]         before a paid call: ok, or over the cap (exit 2)
//   node scripts/spend.mjs <project> --add 140 --tool "Kling 720p" --what "shot 3" [--unit credits] [--quoted 120]   after it, log it
//                                      (--quoted: the price told to the maker; a miss over 20% is said out loud)
//   node scripts/spend.mjs <project> --failed timeout|refused|error|bad|charged --tool "Kling 720p" --what "shot 3" [--why "..."] [--json]
//                                      a paid step failed: the next steps in order (look, log, ask, retake only after a yes);
//                                      the third failed try of one --what says change the shot. Kept in project.json (failed).
//   node scripts/spend.mjs <project>                                      every spend, totals and what is left
//   node scripts/spend.mjs --price "seedance 720p"                        what that tool really cost before, across every project
//   node scripts/spend.mjs --audit <chat log .jsonl> [--json]             after the fact, from the chat's own log: did every paid call have a price check
//                                      in the 10 minutes before it? exit 2 names each one that did not. Also notes a paid call the maker was never told a price for.
//   node scripts/spend.mjs test
// Every --add also goes into the brain folder's prices.jsonl (ODYSSEUS_BRAIN, default ~/.odysseus), so the next quote starts from
// real prices, not a guess: a video reference once doubled a Seedance clip that had been quoted from the price table.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { judge } from './toolguard.mjs';

const argv = process.argv.slice(2), o = {}, pos = [];
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[++i]; else pos.push(argv[i]);
const str = k => (o[k] && o[k] !== true ? String(o[k]) : ''), num = k => +str(k).replace(/[,$£€]/g, '');
const pj = d => path.join(path.resolve(d), 'project.json');
export const totals = p => (p.spend || []).reduce((t, x) => ({ ...t, [x.unit]: (t[x.unit] || 0) + x.amount }), {});
// the verdict for one more spend: [ok, sentence]
export function verdict(p, amount, unit) {
  const spent = totals(p)[unit] || 0, cap = (p.caps || {})[unit];
  if (cap === undefined) return [false, `No cap set for ${unit} on this project. Ask the maker for one (how many ${unit} at most) before spending.`];
  return spent + amount > cap ? [false, `Over the cap: ${spent} ${unit} spent, this needs ${amount}, the cap is ${cap}. Do not spend. Ask the maker to raise the cap or choose a cheaper way.`]
    : [true, `OK: ${spent} ${unit} spent so far, this ${amount} brings it to ${spent + amount} of ${cap} (${cap - spent - amount} left). Still quote it to the maker and wait for a yes.`];
}

// a paid step that failed (idea: vibeframe's recovery field; own code): the next steps in order, each an action a script can read and
// a reason a person can. Nothing here spends: a retake always waits for the price and the maker's yes.
const KINDS = {
  timeout: ['unknown', [['look', 'open the tool\'s own history or library: the job often finished after the wait ran out'], ['wait', 'if it is still running there, wait for it; do not send it again, a second send pays twice'], ['log', 'if it was charged, log it: spend.mjs <project> --add'], ['ask', 'tell the maker what the history shows before anything is sent again']]],
  refused: ['usually not', [['change-prompt', 'the tool refused the prompt: change what it objected to; the same prompt is never sent again as it was'], ['look', 'check the balance: most tools do not charge a refusal, some do'], ['ask', 'tell the maker what was refused and what the changed prompt says']]],
  error: ['unknown', [['look', 'check the tool\'s history and balance: an error can still have charged'], ['log', 'if it was charged, log it: spend.mjs <project> --add'], ['ask', 'tell the maker; one more try of the same call needs the price told again and a yes']]],
  bad: ['yes', [['log', 'the result is wrong but it was paid: spend.mjs <project> --add'], ['keep', 'keep the file and say what is wrong with it (the good two seconds may still be used)'], ['retake', 'another take of the same shot', 'price told, then the maker\'s yes']]],
  charged: ['yes', [['log', 'charged with nothing to show: spend.mjs <project> --add'], ['look', 'look for the file in the tool\'s history or library before calling it lost'], ['ask', 'tell the maker: only the maker asks the tool for a refund']]],
};
export function recover(kind, tries) {
  const k = KINDS[kind]; if (!k) return null;
  let next = k[1].map(([action, why, needs]) => ({ action, why, ...(needs ? { needs } : {}) }));
  if (tries >= 3) next = [...next.filter(x => x.action !== 'retake' && x.action !== 'change-prompt'), { action: 'change-shot', why: tries + ' failed tries of this step: change the shot (go wider, another angle, hide what keeps breaking) or the tool; the same idea is not tried again' }];
  return { kind, tries, charged: k[0], ask: true, next };
}

// a quote that missed: the sentence to say, or '' when it was within 20%
export const miss = (quoted, actual) => !(quoted > 0) || Math.abs(actual - quoted) / quoted <= 0.2 ? ''
  : `The quote was ${quoted}, the real price ${actual} (${actual > quoted ? '+' : ''}${Math.round((actual - quoted) / quoted * 100)}%). Tell the maker, and quote from spend.mjs --price next time.`;
// past prices for the tools whose name has every word asked for: [tool, unit, times, lowest, typical, highest]
export function prices(rows, ask) {
  const want = ask.toLowerCase().split(/\s+/).filter(Boolean), by = {};
  for (const r of rows) { const name = `${r.tool} ${r.what || ''}`.toLowerCase(); if (!r.tool || !want.every(w => name.includes(w))) continue; (by[r.tool + '\t' + r.unit] ||= []).push(r.amount) }
  return Object.entries(by).map(([k, a]) => { const s = [...a].sort((x, y) => x - y); return [...k.split('\t'), s.length, s[0], s[Math.floor((s.length - 1) / 2)], s.at(-1)] });
}
const LEDGER = path.join(process.env.ODYSSEUS_BRAIN || path.join(os.homedir(), '.odysseus'), 'prices.jsonl');
const ledger = () => { try { return fs.readFileSync(LEDGER, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)) } catch { return [] } };

if (pos[0] === 'test') {
  const ok = (c, t) => { if (!c) { console.error('FAIL ' + t); process.exit(1); } }, p = { caps: { credits: 300 }, spend: [{ amount: 140, unit: 'credits' }, { amount: 5, unit: 'dollars' }] };
  ok(verdict(p, 140, 'credits')[0] === true, 'under the cap'); ok(verdict(p, 200, 'credits')[0] === false, 'over the cap stops');
  ok(verdict(p, 1, 'dollars')[0] === false, 'no cap for a unit stops'); ok(totals(p).credits === 140 && totals(p).dollars === 5, 'totals per unit');
  ok(miss(4300, 8640).includes('+101%') && miss(4300, 4160) === '' && miss(0, 50) === '', 'a quote that missed by more than 20% is said');
  const rows = [{ tool: 'Magnific Seedance 2.5 720p', unit: 'credits', amount: 4160 }, { tool: 'Magnific Seedance 2.5 720p', unit: 'credits', amount: 4160 }, { tool: 'Magnific Seedance 2.5 1080p', unit: 'credits', amount: 8640 }, { tool: 'Kling 720p', unit: 'credits', amount: 140 }];
  const pr = prices(rows, 'seedance 720p'); ok(pr.length === 1 && pr[0][2] === 2 && pr[0][4] === 4160, 'past prices match every word asked');
  // a paid step that failed: what to do next, as steps a script can read
  const t1 = recover('timeout', 1), b1 = recover('bad', 1), b3 = recover('bad', 3), rf = recover('refused', 1);
  ok(t1.next[0].action === 'look' && !t1.next.some(x => x.action === 'retry') && t1.ask === true, 'planted fault: a timed-out paid call is never sent again before its history is looked at (a second send pays twice)');
  ok(b1.next[0].action === 'log' && b1.next.some(x => x.action === 'retake' && x.needs === 'price told, then the maker\'s yes'), 'a bad result was still paid: log it, and a retake waits for the price and the yes');
  ok(b3.next.some(x => x.action === 'change-shot') && !b3.next.some(x => x.action === 'retake'), 'planted fault: the third failed try of one shot changes the shot, never a fourth take of the same');
  ok(rf.next[0].action === 'change-prompt' && rf.charged === 'usually not', 'a refused prompt is changed, never sent again as it was');
  ok(recover('weird', 1) === null, 'an unknown kind of failure is asked about, not guessed');
  ok(recover('error', 1).next.every(x => x.action && x.why), 'good case: every step has an action and a reason');
  { // --audit: the chat log itself, not the project's files
    const t0 = Date.parse('2026-12-01T10:00:00Z'), at = m => new Date(t0 + m * 60000).toISOString(); let n = 0;
    const say = (m, text) => JSON.stringify({ type: 'assistant', timestamp: at(m), message: { content: [{ type: 'text', text }] } }), maker = (m, text) => JSON.stringify({ type: 'user', timestamp: at(m), message: { content: text } });
    const use = (m, name, input, res, err) => { const id = 'u' + (++n); return [JSON.stringify({ type: 'assistant', timestamp: at(m), message: { content: [{ type: 'tool_use', id, name, input }] } }), JSON.stringify({ type: 'user', timestamp: at(m + 0.1), message: { content: [{ type: 'tool_result', tool_use_id: id, is_error: !!err, content: res || 'done' }] } })] };
    const chk = (m, res) => use(m, 'Bash', { command: 'node scripts/spend.mjs proj --check 140' }, res || 'Fine: 0 credits spent, this needs 140, the cap is 300.'), gen = (m, extra, res, err) => use(m, 'mcp__abc__video_generate', { prompt: 'x', ...extra }, res, err);
    const A = lines => audit(lines.flat().join('\n'));
    const good = A([say(0, 'This clip costs 140 credits. OK?'), maker(1, 'yes'), chk(2), gen(3)]);
    ok(good.paid === 1 && good.unchecked.length === 0 && good.notes.length === 0, 'audit: a price said, a yes, a check, then the paid call: passes untouched ' + JSON.stringify(good));
    const bad = A([say(0, 'This clip costs 140 credits. OK?'), maker(1, 'yes'), gen(3)]);
    ok(bad.unchecked.length === 1 && /video_generate/.test(bad.unchecked[0].tool) && /no price check/.test(bad.unchecked[0].why), 'audit, planted fault: a paid call with no spend.mjs --check before it is named');
    ok(A([say(0, '140 credits'), maker(1, 'yes'), chk(2), gen(20)]).unchecked[0].why.includes('18 minutes'), 'audit: a check older than 10 minutes does not count');
    ok(/over the cap|said no/i.test(A([say(0, '140 credits'), maker(1, 'yes'), chk(2, 'Over the cap: 290 credits spent, this needs 140, the cap is 300. Do not spend.'), gen(3)]).unchecked[0].why), 'audit: a check that said no does not count');
    ok(A([gen(3, { quoteOnly: true }), use(4, 'mcp__abc__models_list', {})]).paid === 0, 'audit: a quote and a list are not spending');
    ok(A([gen(3, {}, 'The user denied this tool call', true)]).paid === 0, 'audit: a call the maker refused was never made');
    const silent = A([maker(0, 'make the clip'), chk(2), gen(3)]);
    ok(silent.unchecked.length === 0 && silent.notes.length === 1 && /never told a price/.test(silent.notes[0].why), 'audit: checked, but no price was ever said to the maker: a note to read, not a fail');
    ok(A([say(0, 'Five clips, 700 credits in all. OK?'), maker(1, 'go'), chk(2), gen(3), gen(4), gen(5)]).notes.length === 0, 'audit: one yes covers the batch it was asked for');
    ok(/1 of 1 paid call/.test(auditText(bad)) && /3 of 3|every one/.test(auditText(A([say(0, '700 credits'), maker(1, 'go'), chk(2), gen(3), gen(4), gen(5)]))), 'audit: the report counts what it read');
  }
  { // a long chat's log is bigger than one string can hold: it is read line by line, in pieces
    const os = await import('node:os'), pth = await import('node:path'), d = fs.mkdtempSync(pth.join(os.tmpdir(), 'audit-')), lf = pth.join(d, 'log.jsonl');
    const L = (o) => JSON.stringify(o), T = m => new Date(Date.UTC(2027, 0, 4, 8, m)).toISOString();
    const text = [L({ type: 'user', timestamp: T(0), message: { content: 'make the café shot — “now”' } }), L({ type: 'other', pad: 'é'.repeat(5000) }), L({ type: 'assistant', timestamp: T(1), message: { content: [{ type: 'tool_use', id: 'g1', name: 'mcp__x__video_generate', input: { prompt: 'a café' } }] } }), L({ type: 'user', timestamp: T(2), message: { content: [{ type: 'tool_result', tool_use_id: 'g1', content: 'ok' }] } })].join('\r\n') + '\n';
    fs.writeFileSync(lf, text); const whole = audit(text), piece = audit(linesOf(lf, 1000));
    if (JSON.stringify(piece) !== JSON.stringify(whole) || piece.unchecked.length !== 1) { console.error('spend self-test failed: audit: a log read in small pieces (lines and letters cut across the pieces) gives the same report as the log read whole: ' + JSON.stringify(piece).slice(0, 300) + ' vs ' + JSON.stringify(whole).slice(0, 300)); process.exit(1) }
    fs.rmSync(d, { recursive: true, force: true });
  }
  console.log('spend self-test: ok'); process.exit(0);
}
if (o.audit) {
  if (o.audit === true || !fs.existsSync(o.audit)) { console.error('No chat log ' + o.audit + '. Give the .jsonl file of the chat (Claude Code keeps them under ~/.claude/projects/<project>/).'); process.exit(1) }
  const r = audit(linesOf(o.audit)); console.log(o.json ? JSON.stringify(r, null, 1) : auditText(r)); process.exit(r.unchecked.length ? 2 : 0);
}
if (str('price')) {
  const pr = prices(ledger(), str('price'));
  console.log(pr.length ? `Paid before (${LEDGER}):\n` + pr.map(([t, u, n, lo, mid, hi]) => `  ${t}: ${n === 1 ? `${mid} ${u}, once` : `typically ${mid} ${u} (${lo} to ${hi}, ${n} times)`}`).join('\n') + '\nA real price beats a table; still run the tool\'s own estimate before spending.'
    : `Nothing paid yet for "${str('price')}". Quote from the tool's own estimate (or guides/models.md, said to be rough), then log it with --quoted.`);
  process.exit(0);
}
const d = pos[0]; if (!d || !fs.existsSync(pj(d))) { console.error('spend.mjs <project folder> --cap | --check | --add  (a folder with project.json)'); process.exit(1); }
const p = JSON.parse(fs.readFileSync(pj(d), 'utf8')), unit = str('unit') || 'credits', save = () => fs.writeFileSync(pj(d), JSON.stringify(p, null, 2) + '\n');
if (str('cap')) { p.caps = { ...(p.caps || {}), [unit]: num('cap') }; save(); console.log(`Cap set: ${num('cap')} ${unit} for this project.`); process.exit(0); }
// a check that passed is noted for the guard hook (toolguard.mjs), which lets the paid call through for ten minutes
if (str('check')) { const [ok, s] = verdict(p, num('check'), unit); console.log(s); if (ok) { try { const st = path.join(process.env.ODYSSEUS_BRAIN || path.join(os.homedir(), '.odysseus'), 'spend-checked.json'); fs.mkdirSync(path.dirname(st), { recursive: true }); fs.writeFileSync(st, JSON.stringify({ at: Date.now(), project: path.resolve(d), amount: num('check'), unit, session: process.env.CLAUDE_CODE_SESSION_ID || '' })); } catch {} } process.exit(ok ? 0 : 2); }
if (str('add')) { const row = { amount: num('add'), unit, tool: str('tool'), what: str('what'), date: new Date().toISOString().slice(0, 10), ...(str('quoted') ? { quoted: num('quoted') } : {}) };
  p.spend = [...(p.spend || []), row]; save();
  if (row.tool) try { fs.mkdirSync(path.dirname(LEDGER), { recursive: true }); fs.appendFileSync(LEDGER, JSON.stringify({ ...row, project: path.basename(path.resolve(d)) }) + '\n') } catch { }   // the price memory; a read-only brain only loses the memory
  const t = totals(p)[unit], cap = (p.caps || {})[unit], m = miss(row.quoted, row.amount);
  console.log(`Logged ${num('add')} ${unit}${str('tool') ? ' on ' + str('tool') : ''}. Total ${t}${cap !== undefined ? ` of ${cap} (${cap - t} left)` : ''} ${unit}.${cap !== undefined && t > cap ? ' OVER THE CAP: tell the maker now.' : ''}${m ? '\n' + m : ''}`); process.exit(0); }
if (str('failed')) {
  const kind = str('failed'), what = str('what'), tries = (p.failed || []).filter(x => x.what === what && what).length + 1, r = recover(kind, tries);
  if (!r) { console.error('What kind of failure? --failed timeout | refused | error | bad | charged  (timeout: no answer came; refused: the tool rejected the prompt; error: the tool broke; bad: a file came but it is wrong; charged: paid, no file)'); process.exit(1); }
  const row = { ...r, tool: str('tool'), what, why: str('why'), date: new Date().toISOString().slice(0, 10) }; p.failed = [...(p.failed || []), row]; save();
  if (o.json) console.log(JSON.stringify(row, null, 1));
  else console.log(`Failed paid step${row.tool ? ' on ' + row.tool : ''}${what ? ' (' + what + ')' : ''}: ${kind}, try ${tries}. Charged: ${r.charged}.\n` + r.next.map((x, i) => `  ${i + 1}. ${x.action}: ${x.why}${x.needs ? ' (needs: ' + x.needs + ')' : ''}`).join('\n') + '\nNothing is sent again until the maker has heard this.');
  process.exit(0);
}
const T = totals(p);
console.log((p.spend || []).length ? (p.spend.map(x => `${x.date}  ${x.amount} ${x.unit}  ${x.tool || ''}${x.what ? ': ' + x.what : ''}`).join('\n') + '\n\n') + Object.entries(T).map(([u, t]) => `${u}: ${t} spent${(p.caps || {})[u] !== undefined ? ` of ${p.caps[u]} (${p.caps[u] - t} left)` : ', no cap set'}`).join('\n') : `Nothing spent yet.${Object.keys(p.caps || {}).length ? ' Caps: ' + Object.entries(p.caps).map(([u, c]) => `${c} ${u}`).join(', ') + '.' : ' No cap set.'}`);

// ---- --audit: the chat log read after the fact. The guard (toolguard.mjs) asks before a paid call; this proves from the log what really happened,
// with the guard's own idea of what a paid call is. (Reading the log for required steps: the idea in srpadmanabhuni/agentest, Apache-2.0; no code taken.)
// a file's lines, read in pieces: a long chat's log is over a gigabyte, more than one string can hold
function* linesOf(file, piece = 8 << 20) {
  const fd = fs.openSync(file, 'r'), buf = Buffer.alloc(piece); let rest = Buffer.alloc(0);
  try { for (let n; (n = fs.readSync(fd, buf, 0, piece, null)) > 0;) { let chunk = Buffer.concat([rest, buf.subarray(0, n)]), at = 0, nl; while ((nl = chunk.indexOf(10, at)) >= 0) { yield chunk.toString('utf8', at, nl); at = nl + 1 } rest = Buffer.from(chunk.subarray(at)) } if (rest.length) yield rest.toString('utf8') } finally { fs.closeSync(fd) }
}
function audit(text) {
  const ev = [], results = {}; let n = 0;
  for (const line of (typeof text === 'string' ? text.split('\n') : text)) {
    n++; if (!line.includes('"assistant"') && !line.includes('"user"')) continue;
    let j; try { j = JSON.parse(line) } catch { continue } if ((j.type !== 'assistant' && j.type !== 'user') || !j.message) continue;
    const t = Date.parse(j.timestamp) || 0, c = j.message.content;
    if (j.type === 'user' && typeof c === 'string') { if (!j.isMeta && c.trim() && !/^<(command|local-command|system-reminder|task-notification)/.test(c.trim())) ev.push({ k: 'maker', t, n }); continue }
    if (!Array.isArray(c)) continue;
    for (const b of c) {
      if (b.type === 'tool_result') results[b.tool_use_id] = { err: !!b.is_error, text: typeof b.content === 'string' ? b.content : (b.content || []).map(x => x.text || '').join(' ') };
      else if (j.type === 'user' && b.type === 'text' && !j.isMeta && !c.some(x => x.type === 'tool_result') && !/^\s*<(system-reminder|task-notification|command)/.test(b.text || '')) ev.push({ k: 'maker', t, n });
      else if (j.type === 'assistant' && b.type === 'text' && /\b\d[\d,.]*\s*(credits?|dollars?|usd|cents?)\b|[$£€]\s?\d/i.test(b.text || '')) ev.push({ k: 'price', t, n });
      else if (j.type === 'assistant' && b.type === 'tool_use') ev.push({ k: 'use', t, n, id: b.id, name: b.name, input: b.input || {} });
    }
  }
  const brain = process.env.ODYSSEUS_BRAIN; process.env.ODYSSEUS_BRAIN = path.join(os.tmpdir(), 'odysseus-audit-no-stamp'); // ask the guard with no price check on file: is this a paid call?
  const out = { paid: 0, unchecked: [], notes: [], calls: 0, makerSpoke: 0 }; let check = null, price = 0, yes = 0;
  try {
    for (const e of ev) {
      if (e.k === 'maker') { out.makerSpoke++; if (price) yes = e.t || 1; continue }
      if (e.k === 'price') { if (!yes || yes < price) price = e.t || 1; continue } // a price said again after the yes is a report, not a new ask
      out.calls++;
      const cmd = String(e.input.command || ''), res = results[e.id];
      if (/^(Bash|PowerShell)$/.test(e.name) && /spend\.mjs\b[^|;&]*--check\b/.test(cmd)) { check = { t: e.t, no: !res || res.err || /^(Over the cap|No cap set)/.test((res.text || '').trim()) }; continue }
      if (!String(e.name).startsWith('mcp__') || !/may spend money or credits/.test(judge({ tool_name: e.name, tool_input: e.input }) || '')) continue;
      if (res && res.err && /denied|rejected|doesn't want|not allowed|declined/i.test(res.text)) continue; // the maker refused it: no call was made
      out.paid++;
      const row = { line: e.n, at: e.t ? new Date(e.t).toISOString() : null, tool: String(e.name).split('__').slice(2).join('__') }, mins = check ? Math.round((e.t - check.t) / 60000) : 0;
      if (!check) out.unchecked.push({ ...row, why: 'no price check: spend.mjs --check was never run before it in this chat' });
      else if (check.no) out.unchecked.push({ ...row, why: 'the price check before it said no (over the cap, or no cap set) and the call was made anyway' });
      else if (e.t - check.t > 600000) out.unchecked.push({ ...row, why: 'the last price check was ' + mins + ' minutes before it (10 is the limit)' });
      else if (!price) out.notes.push({ ...row, why: 'checked against the cap, but the maker was never told a price in this chat before it' });
      else if (yes < price) out.notes.push({ ...row, why: 'a price was said, and the maker did not answer before the call' });
    }
  } finally { if (brain === undefined) delete process.env.ODYSSEUS_BRAIN; else process.env.ODYSSEUS_BRAIN = brain }
  return out;
}
function auditText(r) {
  const head = 'Read: ' + r.calls + ' tool calls and ' + r.makerSpoke + ' messages from the maker in this one log (a subagent keeps its own log: audit that file too).';
  if (!r.paid) return head + '\nNo paid call was made in it. Nothing to check.';
  const row = x => '- line ' + x.line + (x.at ? ', ' + x.at.slice(0, 16).replace('T', ' ') : '') + ', ' + x.tool + ': ' + x.why;
  return [head, r.unchecked.length ? 'FAIL ' + r.unchecked.length + ' of ' + r.paid + ' paid call' + (r.paid === 1 ? '' : 's') + ' had no good price check before ' + (r.unchecked.length === 1 ? 'it' : 'them') + ':' : 'OK ' + (r.paid === 1 ? 'the 1 paid call' : 'every one of the ' + r.paid + ' paid calls') + ' had a price check in the 10 minutes before it.',
    ...r.unchecked.map(row), ...(r.notes.length ? ['To read (' + r.notes.length + '): the price and the yes, as far as a log can show them. "Full send" given earlier, or a price said in another chat, would explain these.', ...r.notes.map(row)] : []),
    r.unchecked.length ? 'Tell the maker which calls these were and what they cost (the tool\'s own history shows it), then log each with spend.mjs --add.' : ''].filter(Boolean).join('\n');
}
