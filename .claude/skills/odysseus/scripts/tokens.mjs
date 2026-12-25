#!/usr/bin/env node
// The token learner: how many tokens each stage of a video used, and where the maker's tokens go across videos.
// Read from the chat's own log (Claude Code and Codex each keep one per chat), so the numbers are measured, not guessed.
//   node scripts/tokens.mjs read <log.jsonl>   any one log, either host: tokens, replies, commands run and how many failed, files written
//        (Codex logs: ~/.codex/sessions; CODEX_HOME moves it. Reading both hosts: idea from letta-ai/trajectory, Apache-2.0, written fresh)
//   node scripts/tokens.mjs log <project> --stage <stage> [--tokens <n>]   add the tokens used since the last log to that stage
//        (agents.mjs gate does this by itself on every hand-in; --tokens when the host has no log: the number from /cost or /usage)
//   node scripts/tokens.mjs mark <project>               a stage starts here (agents.mjs brief does this by itself)
//   node scripts/tokens.mjs report <project>              this video, stage by stage
//   node scripts/tokens.mjs learn [--in <folder of videos>]   across videos: the usual cost per stage, the heavy stages, and how to cut them
//   node scripts/tokens.mjs tips <project>                 one line for a new video: what the last ones cost and what to do about it
//   node scripts/tokens.mjs waste <chat log .jsonl | project>   where one chat wasted tokens and time, worst first: the cache lost to an idle
//        gap, an unchanged file read again, the same call repeated, failed calls, heavy tool output, each subagent's share, the cache hit rate; and
//        what was loaded before the first word and how much each tool put into the chat. Every hand-in says the one or two that stand out ("Where it went")
//   node scripts/tokens.mjs trace <chat log .jsonl> [--out trace.md]   every tool call on one plain line (time, agent, tool, target, ok or FAILED),
//        the files each agent wrote, and a fingerprint of the whole list (a changed or dropped line changes it)
//   node scripts/tokens.mjs cap <project> <n | off>       the maker's token limit for this video; every hand-in says when it is passed
//   node scripts/tokens.mjs check <project>               under the cap or no cap: exit 0; over it: exit 2 with the sum
//   node scripts/tokens.mjs price <chat log .jsonl | project>   each agent's model and what its tokens cost at the API's list price, per prompt too,
//        and what the lighter models saved against running everything on the strongest one (a plan is not billed this way: use it to compare)
//   node scripts/tokens.mjs keep [--show]                 every chat's token totals kept in the brain (tokens-history.jsonl), because Claude Code deletes
//        its logs after 30 days; done by itself at every hand-in (this chat) and once a day (all of them)
//   node scripts/tokens.mjs limits                        new tokens in the last 5 hours and 7 days from every log here, and the plan's own percentages
//   node scripts/tokens.mjs trace <chat log .jsonl> --sign --out trace.md | verify trace.md    the trace signed with this machine's key; a changed line fails
//   node scripts/tokens.mjs --test
// Tokens first: on a plan the price of a token is not fixed, and price tables go stale (price says the date of its list). A chat log is read in pieces and never changed.
// Built from (ideas only, our own code): addyosmani/agent-house (MIT, a ranked report of where a run wasted tokens), d-date/retok and
// serkankorkut/tokenmeter (MIT, cache hit rate from local logs), nicobailon/pi-cached-compaction (an idle chat loses its cache),
// MaxonT/TRACES.md and dreadnode/agent-lens (MIT, one plain trace of every tool call and who wrote which file), ronitgupta138/BurnRate (MIT, a token cap),
// realgarit/fable-baton and CallMeDiegoJr/xrad-agent (MIT, a model per agent role with the saving measured), mag123c/toktrack and
// mordechaipotash/brain-mcp (MIT, history kept past the 30 days), Cygnux-Labs/Tracekit (MIT) and samvallad33/vestige (AGPL: idea only), a signed record.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { StringDecoder } from 'node:string_decoder';
import { maskAll } from './keyfind.js'; // a key in a command is masked before the line is cut, so a cut key is never shown either

const MAIN = !!process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url));
const argv = MAIN ? process.argv.slice(2) : [], o = {}, pos = [];
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[++i]; else pos.push(argv[i]);
const [cmd, ...rest] = MAIN ? pos : ['(imported)']; // imported by upkeep.mjs and evidence.mjs: then no command runs
const pj = d => path.join(d, 'project.json'), load = d => JSON.parse(fs.readFileSync(pj(d), 'utf8')), store = (d, p) => fs.writeFileSync(pj(d), JSON.stringify(p, null, 2) + '\n');
const k = n => n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'k' : String(n);
const med = a => { const b = [...a].sort((x, y) => x - y), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };

// the chat's log: ~/.claude/projects/<folder>/<session id>.jsonl (CLAUDE_CONFIG_DIR moves it)
export function logFile(id) {
  if (!id) return '';
  const cx = path.join(process.env.CODEX_HOME || path.join(os.homedir(), '.codex'), 'sessions'); if (process.env.CODEX_THREAD_ID === id && fs.existsSync(cx)) { const f = fs.readdirSync(cx, { recursive: true }).map(String).find(n => n.endsWith(id + '.jsonl')); if (f) return path.join(cx, f); }
  const base = path.join(process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), 'projects');
  if (!fs.existsSync(base)) return '';
  for (const d of fs.readdirSync(base)) { const f = path.join(base, d, id + '.jsonl'); if (fs.existsSync(f)) return f; }
  return '';
}
// every line of a file, one at a time, without holding the file: a chat log can be larger than one string may be (one here was 617 MB)
export function eachLine(file, fn, piece = 1 << 20, from = 0) {
  const fd = fs.openSync(file, 'r'), buf = Buffer.alloc(piece), dec = new StringDecoder('utf8'); let rest = '', i = 0, n, at = from;
  try { while ((n = fs.readSync(fd, buf, 0, piece, at)) > 0) { at += n; const parts = (rest + dec.write(buf.subarray(0, n))).split('\n'); rest = parts.pop(); for (const l of parts) fn(l, i++); } } finally { fs.closeSync(fd); }
  fn(rest + dec.end(), i++); return i;
}
// where in a log a moment begins (a log grows in time order): a few small reads instead of the whole file. A little early is fine: the caller checks each time
export function placeOf(file, ts) {
  const size = fs.statSync(file).size, fd = fs.openSync(file, 'r'), buf = Buffer.alloc(1 << 18); let lo = 0, hi = size;
  try { while (hi - lo > 1 << 20) { const mid = Math.floor((lo + hi) / 2), n = fs.readSync(fd, buf, 0, buf.length, mid), t = Date.parse((/"timestamp":"([^"]+)"/.exec(buf.toString('latin1', 0, n)) || [])[1] || ''); if (t && t < ts) lo = mid; else hi = mid; } } finally { fs.closeSync(fd); }
  return lo;
}
// a Codex log says so in its first lines
const CODEX = /^\{[^\n]{0,200}"type":"(session_meta|response_item|turn_context|event_msg)"/;
const isCodexLog = file => { const fd = fs.openSync(file, 'r'), b = Buffer.alloc(1 << 16); try { return b.toString('utf8', 0, fs.readSync(fd, b, 0, b.length, 0)).split('\n').slice(0, 40).some(l => CODEX.test(l)); } finally { fs.closeSync(fd); } };
// fresh = what was newly written or read this turn (input, cache writes, output); reread = the cached conversation sent again each turn
// read = reread, written = cache writes, secs = from the first counted reply to the last
export function usage(file, fromLine = 0, piece) {
  const seen = new Set(), t = { fresh: 0, reread: 0, out: 0, turns: 0 }; let first = 0, last = 0, base = 0, codex = false, was = { i: 0, c: 0, o: 0 };
  const lines = eachLine(file, (l, i) => {
    if (i < 40 && !codex) codex = CODEX.test(l);
    if (codex) { // Codex writes the running total after every reply; what counts is what each one added
      if (!l.includes('token_count')) return; let j; try { j = JSON.parse(l); } catch { return; } const u = j.payload?.type === 'token_count' ? j.payload.info?.total_token_usage : null; if (!u) return;
      const now = { i: u.input_tokens || 0, c: u.cached_input_tokens || 0, o: u.output_tokens || 0 }; if (now.i < was.i) was = { i: 0, c: 0, o: 0 }; const d = { i: now.i - was.i, c: now.c - was.c, o: now.o - was.o }; was = now; if (i < fromLine || !(d.i + d.o)) return;
      const ts = Date.parse(j.timestamp || ''); if (ts) { first ||= ts; last = ts; } t.fresh += d.i - d.c + d.o; t.reread += d.c; t.out += d.o; t.turns++; base += d.i; return;
    }
    if (i < fromLine || !l.includes('"usage"')) return;
    let j; try { j = JSON.parse(l); } catch { return; }
    const m = j.message; if (!m || !m.usage || seen.has(m.id)) return; // one reply is logged once per content block: count it once
    seen.add(m.id); const u = m.usage, ts = Date.parse(j.timestamp || '');
    if (ts) { first ||= ts; last = ts; }
    t.fresh += (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.output_tokens || 0); t.reread += u.cache_read_input_tokens || 0; t.out += u.output_tokens || 0; t.turns++;
    base += (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0);
  }, piece);
  return { ...t, lines, ...(last > first ? { secs: Math.round((last - first) / 1000) } : {}), ...(base ? { hit: Math.round(100 * t.reread / base) } : {}) };
}

// ---- one chat taken apart: every reply and tool call of the main chat, in order
const chars = c => typeof c === 'string' ? c.length : Array.isArray(c) ? c.reduce((n, x) => n + (typeof x?.text === 'string' ? x.text.length : 0), 0) : 0;
// what a call was about, on one line: keys masked, and the maker's own words quoted in an approval (--maker-said) left out. The maker's messages themselves are never read here
const target = (name, i = {}) => maskAll(String(i.file_path || i.path || i.command || i.pattern || i.url || i.query || i.description || i.prompt || '').replace(/(--maker-said[=\s]+)("(?:\\.|[^"\\])*"?|'[^']*'?|\S+)/g, '$1"..."').replace(/\s+/g, ' ')).slice(0, 80);
function read(file, from = 0) {
  const replies = [], calls = [], byId = new Map(), seen = new Set(); let compact = false, n = 0;
  n = eachLine(file, (l, i) => {
    if (i < from) return; if (l.includes('"isCompactSummary":true')) compact = true;
    const as = l.includes('"type":"assistant"'), us = l.includes('"tool_result"');
    if (!as && !us) return;
    let j; try { j = JSON.parse(l); } catch { return; }
    const m = j.message, ts = Date.parse(j.timestamp || '') || 0; if (!m || j.isSidechain) return;
    if (j.type === 'assistant') {
      if (m.usage && m.id && !seen.has(m.id)) { seen.add(m.id); const u = m.usage; replies.push({ ts, inp: u.input_tokens || 0, read: u.cache_read_input_tokens || 0, write: u.cache_creation_input_tokens || 0, out: u.output_tokens || 0, hour: (u.cache_creation?.ephemeral_1h_input_tokens || 0) > 0, compact }); compact = false; }
      for (const c of Array.isArray(m.content) ? m.content : []) if (c?.type === 'tool_use' && !byId.has(c.id)) { const x = { ts, name: c.name, input: c.input || {}, what: target(c.name, c.input), chars: 0, failed: false, done: false }; byId.set(c.id, x); calls.push(x); }
    } else if (j.type === 'user') for (const c of Array.isArray(m.content) ? m.content : []) if (c?.type === 'tool_result') { const x = byId.get(c.tool_use_id); if (x && !x.done) { x.done = true; x.chars = chars(c.content); x.failed = c.is_error === true; } }
  });
  return { replies, calls, lines: n };
}
const subagentLogs = file => { const d = path.join(file.replace(/\.jsonl$/i, ''), 'subagents'); return fs.existsSync(d) ? fs.readdirSync(d).filter(f => f.endsWith('.jsonl')).sort().map(f => path.join(d, f)) : []; };
const HEAVY = 5000, WRITES = /^(Edit|Write|MultiEdit|NotebookEdit)$/;

// where one chat wasted tokens, worst first. Every number is counted from the log's own lines; tokens of a tool result are its characters / 4.
export function waste(file, from = 0) { // from: only the lines after this one (a stage of a longer chat)
  const { replies, calls, lines } = read(file, from), findings = [], ttl = replies.some(r => r.hour) ? 60 : 5;
  const inp = replies.reduce((n, r) => n + r.inp, 0), rd = replies.reduce((n, r) => n + r.read, 0), wr = replies.reduce((n, r) => n + r.write, 0), out = replies.reduce((n, r) => n + r.out, 0);
  // the cache lost: a reply that could reuse under half of the conversation before it, with no compaction in between
  let idle = { n: 0, tokens: 0, longest: 0 }, other = { n: 0, tokens: 0 };
  for (let i = 1; i < replies.length; i++) { const p = replies[i - 1], r = replies[i], ctx = p.inp + p.read + p.write; if (ctx < 20000 || r.read >= ctx / 2 || r.compact) continue; const gap = (r.ts - p.ts) / 60000, t = Math.min(r.write, ctx); if (gap > ttl) { idle.n++; idle.tokens += t; idle.longest = Math.max(idle.longest, Math.round(gap)); } else { other.n++; other.tokens += t; } }
  if (idle.n) findings.push({ kind: 'idle', n: idle.n, tokens: idle.tokens, what: `the chat sat idle past the cache's ${ttl}-minute life ${idle.n} time${idle.n > 1 ? 's' : ''} (longest ${idle.longest} min) and the whole conversation was billed again`, fix: 'finish the stage before a break; after a long one start a fresh chat from card.md (agents.mjs brief <stage>)' });
  if (other.n) findings.push({ kind: 'cache', n: other.n, tokens: other.tokens, what: `the cache was lost ${other.n} time${other.n > 1 ? 's' : ''} with no idle gap (the start of the chat changed: a model, tool or settings change)`, fix: 'change the model, connectors and settings between stages, not in the middle of one' });
  // an unchanged file read again
  const last = new Map(); let rr = { n: 0, tokens: 0, files: new Map() };
  for (const c of calls) { const f = c.input.file_path; if (!f) continue; if (WRITES.test(c.name)) { for (const k of [...last.keys()]) if (k.startsWith(f + '|')) last.delete(k); } else if (c.name === 'Read') { const k = f + '|' + (c.input.offset ?? '') + '|' + (c.input.limit ?? ''); if (last.has(k)) { rr.n++; rr.tokens += Math.round(c.chars / 4); rr.files.set(f, (rr.files.get(f) || 0) + 1); } last.set(k, 1); } }
  if (rr.n) { const top = [...rr.files].sort((a, b) => b[1] - a[1])[0]; findings.push({ kind: 'reread', n: rr.n, tokens: rr.tokens, what: `an unchanged file was read again ${rr.n} time${rr.n > 1 ? 's' : ''} (most: ${path.basename(top[0])}, ${top[1]} extra)`, fix: 'read a file once and keep notes; read one section of a long guide (load.mjs gives the map)' }); }
  // the same call three times or more
  const same = new Map(); for (const c of calls) if (c.name !== 'Read' && Object.keys(c.input).length && !/update_plan|TodoWrite|Task(Create|Update|List)/.test(c.name)) { const k = c.name + ' ' + JSON.stringify(c.input); const e = same.get(k) || { n: 0, tokens: 0, c }; e.n++; if (e.n > 1) e.tokens += Math.round(c.chars / 4); same.set(k, e); }
  const reps = [...same.values()].filter(e => e.n >= 3).sort((a, b) => b.n - a.n);
  if (reps.length) findings.push({ kind: 'repeat', n: reps[0].n, tokens: reps.reduce((n, e) => n + e.tokens, 0), what: `the same call ran ${reps[0].n} times (${reps[0].c.name}: ${reps[0].c.what})${reps.length > 1 ? `, and ${reps.length - 1} more call${reps.length > 2 ? 's' : ''} ran three times or more` : ''}`, fix: 'a call that gave the same answer twice will not give a new one: change something first, or wait with one command (watch.mjs)' });
  const failed = calls.filter(c => c.failed); if (failed.length) { const by = {}; for (const c of failed) by[c.name] = (by[c.name] || 0) + 1; const top = Object.entries(by).sort((a, b) => b[1] - a[1])[0]; findings.push({ kind: 'failed', n: failed.length, tokens: failed.reduce((n, c) => n + Math.round(c.chars / 4), 0), what: `${failed.length} of ${calls.length} tool calls failed (most: ${top[0]}, ${top[1]})`, fix: 'each failure costs a reply: read the error once, fix the cause, and put a step that keeps failing into a script' }); }
  const heavy = calls.filter(c => c.chars / 4 > HEAVY).sort((a, b) => b.chars - a.chars); if (heavy.length) findings.push({ kind: 'heavy', n: heavy.length, tokens: heavy.reduce((n, c) => n + Math.round(c.chars / 4), 0), what: `${heavy.length} tool result${heavy.length > 1 ? 's' : ''} over ${k(HEAVY)} tokens (largest: ${heavy[0].name} ${heavy[0].what}, ${k(Math.round(heavy[0].chars / 4))}); each is sent again with every later reply`, fix: 'send long output to a file and read its end; ask scripts for their summary' });
  findings.sort((a, b) => b.tokens - a.tokens);
  const ts = replies.map(r => r.ts).filter(Boolean), subagents = subagentLogs(file).map(f => { const u = usage(f); return { name: path.basename(f, '.jsonl'), fresh: u.fresh, turns: u.turns }; }).sort((a, b) => b.fresh - a.fresh);
  // what the chat was made of: loaded before the first word, and what each tool put into it (a result's tokens are its characters / 4)
  const first = replies[0], start = first && !from ? first.inp + first.read + first.write : 0, by = {}; for (const c of calls) if (c.done) { const t = by[/^mcp__/.test(c.name) ? c.name.split('__').slice(0, 2).join('__') : c.name] ||= { tokens: 0, results: 0 }; t.tokens += Math.ceil(c.chars / 4); t.results++; }
  return { start, tools: Object.entries(by).map(([name, t]) => ({ name, ...t })).sort((a, b) => b.tokens - a.tokens), lines, replies: replies.length, calls: calls.length, input: inp, read: rd, written: wr, out, hit: inp + rd + wr ? Math.round(100 * rd / (inp + rd + wr)) : 0, ttl, minutes: ts.length > 1 ? Math.round((ts[ts.length - 1] - ts[0]) / 60000) : 0, subagents, findings };
}
// one line for a hand-in: the one or two things that stood out in this stage, nothing when it was tidy
export function whereLine(W, project = '.') {
  const out = W.findings.filter(x => x.tokens >= 5000 || (x.kind === 'reread' && (x.n >= 2 || x.tokens >= 2000)) || (x.kind === 'repeat' && x.tokens >= 2000)).slice(0, 2);
  return out.length ? `Where it went: ${out.map(x => `about ${k(x.tokens)} tokens, ${x.what}`).join('; ')}. Details: node scripts/tokens.mjs waste ${project}` : '';
}
// every tool call of the main chat and of each subagent on one plain line, the files each wrote, and a fingerprint of the list
export function trace(file) {
  const calls = [], wrote = {};
  for (const [who, f] of [['main', file], ...subagentLogs(file).map(f => [path.basename(f, '.jsonl'), f])]) for (const c of read(f).calls) { calls.push({ ...c, who }); if (WRITES.test(c.name) && c.input.file_path) (wrote[c.input.file_path] ||= {})[who] = (wrote[c.input.file_path][who] || 0) + 1; }
  calls.sort((a, b) => a.ts - b.ts);
  const text = calls.map(c => `${c.ts ? new Date(c.ts).toISOString().slice(0, 19).replace('T', ' ') : '(no time)         '}  ${c.who}  ${c.name}  ${c.what}  ${c.failed ? 'FAILED' : c.done ? 'ok' : 'no answer logged'}`);
  return { calls, wrote, text, print: crypto.createHash('sha256').update(text.join('\n')).digest('hex').slice(0, 16) };
}
// ---- what it cost, by model. API list prices in dollars per million tokens [input, output, cache read], cached 2026-11-03 (scripts/fresh.json has the
// date to check it again); writing the cache costs 1.25 times the input price for 5 minutes and 2 times for an hour
export const PRICED = '2026-11-03', PRICES = { 'fable-5-2': [8, 40, .2], 'fable-5-1': [10, 50, 1], 'fable-5': [10, 50, 1], 'opus-5-5': [4, 20, .2], 'opus-5': [5, 25, .5], 'opus-4-8': [5, 25, .5], 'opus-4-7': [5, 25, .5], 'opus-4-6': [5, 25, .5], 'sonnet-5-5': [2, 10, .1], 'sonnet-5': [2, 10, .2], 'sonnet-4-6': [3, 15, .3], 'haiku-5-5': [.1, .5, .01], 'haiku-4-5': [1, 5, .1] };
const short = m => String(m || '').replace(/-20\d{6}$/, '');
export function cost(model, t) {
  const k = short(model).replace(/^claude-/, ''), fam = k.split('-')[0], near = Object.keys(PRICES).find(x => x.startsWith(fam + '-')), p = PRICES[k] || PRICES[near];
  return p ? { usd: (t.inp * p[0] + t.out * p[1] + t.read * p[2] + t.w5 * p[0] * 1.25 + t.w1 * p[0] * 2) / 1e6, known: !!PRICES[k], near } : { usd: null, known: false };
}
// tokens by model of one log, each reply once; days: per day too
export function bill(file, since = 0) {
  const by = {}, seen = new Set();
  eachLine(file, l => {
    if (!l.includes('"usage"')) return; let j; try { j = JSON.parse(l); } catch { return; } const m = j.message; if (!m?.usage || !m.model || m.model === '<synthetic>' || seen.has(m.id)) return; seen.add(m.id);
    const ts = Date.parse(j.timestamp || '') || 0; if (since && ts < since) return; const u = m.usage, h = u.cache_creation?.ephemeral_1h_input_tokens || 0, w = u.cache_creation_input_tokens || 0, b = by[short(m.model)] ||= { inp: 0, read: 0, w5: 0, w1: 0, out: 0, turns: 0, first: ts, last: ts };
    b.inp += u.input_tokens || 0; b.read += u.cache_read_input_tokens || 0; b.w1 += h; b.w5 += Math.max(0, w - h); b.out += u.output_tokens || 0; b.turns++; b.last = Math.max(b.last, ts);
  }, undefined, since ? placeOf(file, since) : 0);
  return by;
}
const freshOf = by => Object.values(by).reduce((n, b) => n + b.inp + b.w5 + b.w1 + b.out, 0);
// prompts the maker typed: a user message that is not a tool result, a summary or something the app added
function prompts(file) { let n = 0; eachLine(file, l => { if (!l.includes('"type":"user"') || l.includes('"tool_result"') || l.includes('"isMeta":true') || l.includes('"isCompactSummary":true') || l.includes('"isSidechain":true')) return; try { const c = JSON.parse(l).message?.content; if (c && !/^\s*<(command|local-command|system|task)/.test(typeof c === 'string' ? c : c[0]?.text || '')) n++; } catch {} }); return n; }
const BR = (...p) => path.join(process.env.ODYSSEUS_BRAIN || path.join(os.homedir(), '.odysseus'), ...p), PROJECTS = () => path.join(process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), 'projects');
const chatLogs = () => { const b = PROJECTS(); return fs.existsSync(b) ? fs.readdirSync(b).flatMap(d => { try { return fs.readdirSync(path.join(b, d)).filter(f => f.endsWith('.jsonl')).map(f => path.join(b, d, f)); } catch { return []; } }) : []; };
export const historyRows = () => { try { return fs.readFileSync(BR('tokens-history.jsonl'), 'utf8').split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean); } catch { return []; } };
// the totals of these chats into the history: a chat already there and unchanged is skipped, one that grew is replaced; stops after ms and says how many wait
export function keep(files, ms = Infinity) {
  const rows = new Map(historyRows().map(r => [r.id, r])), t0 = Date.now(); let added = 0, updated = 0, left = 0;
  for (const f of files) {
    const id = path.basename(f, '.jsonl'), st = fs.statSync(f), subs = subagentLogs(f), size = st.size + subs.reduce((n, x) => n + fs.statSync(x).size, 0), old = rows.get(id); if (old && old.size === size) continue; if (Date.now() - t0 >= ms) { left++; continue; }
    const models = {}; for (const x of [f, ...subs]) for (const [m, b] of Object.entries(bill(x))) { const q = models[m] ||= { inp: 0, read: 0, w5: 0, w1: 0, out: 0, turns: 0 }; for (const k of Object.keys(q)) q[k] += b[k]; }
    rows.set(id, { id, folder: path.basename(path.dirname(f)), day: new Date(st.mtimeMs).toISOString().slice(0, 10), size, subagents: subs.length, models }); if (old) updated++; else added++;
  }
  if (added || updated) { fs.mkdirSync(BR(), { recursive: true }); const tmp = BR('tokens-history.jsonl.tmp'); fs.writeFileSync(tmp, [...rows.values()].map(r => JSON.stringify(r)).join('\n') + '\n'); fs.renameSync(tmp, BR('tokens-history.jsonl')); }
  return { added, updated, left, total: rows.size };
}
// the daily look (toolbox.mjs refresh): the logs closest to being deleted first, for at most this many seconds (ODYSSEUS_KEEP_SECONDS, 0 = off)
export function keepLine(seconds = +(process.env.ODYSSEUS_KEEP_SECONDS ?? 20)) { if (!(seconds > 0)) return ''; const at = new Map(chatLogs().map(f => [f, fs.statSync(f).mtimeMs])), r = keep([...at.keys()].sort((a, b) => at.get(a) - at.get(b)), seconds * 1000); return r.added || r.updated ? `Token history: ${r.added + r.updated} chats kept past the app's 30-day clean-up (${r.total} in all${r.left ? `, ${r.left} left for the next look` : ''}): node scripts/tokens.mjs keep --show` : ''; }
// the plan's percentages as the app last gave them to the status line (hud.mjs), and whether the use runs ahead of an even pace
export function paceOf(w, span, now = Date.now()) { if (!w || typeof w.used !== 'number') return null; const gone = w.resets ? Math.max(0, Math.min(1, 1 - (w.resets - now) / span)) : null; return { used: w.used, resets: w.resets, ahead: gone !== null && w.used > 100 * gone + 5, gone }; }
export const SPAN = { five_hour: 5 * 3600e3, seven_day: 7 * 864e5 };
// this machine's signing key, made the first time and kept in the brain; the public half goes on the trace
function signer() { const f = BR('sign.key'); if (!fs.existsSync(f)) { fs.mkdirSync(BR(), { recursive: true }); fs.writeFileSync(f, crypto.generateKeyPairSync('ed25519').privateKey.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600 }); } return crypto.createPrivateKey(fs.readFileSync(f)); }
const pubOf = key => crypto.createPublicKey(key).export({ type: 'spki', format: 'der' }).toString('base64');

// a chat log named outright, or the chat a project's stages were counted from
function logOf(a) {
  if (a && !fs.existsSync(a)) { console.error(`There is no file or folder at ${a}`); process.exit(1); } // never another chat's numbers under this name
  if (a && /\.jsonl$/i.test(a) && fs.existsSync(a)) return path.resolve(a);
  const d = path.resolve(a || '.'); let id = process.env.CLAUDE_CODE_SESSION_ID || ''; try { id = load(d).tokensMark?.session || id; } catch {}
  return logFile(id);
}

// a very long chat's log is read from its end: the newest 120 MB, from the first whole line
function tailOf(file, max = 12e7) { const size = fs.statSync(file).size; if (size <= max) return fs.readFileSync(file, 'utf8'); const fd = fs.openSync(file, 'r'), b = Buffer.alloc(max); try { fs.readSync(fd, b, 0, max, size - max) } finally { fs.closeSync(fd) } return b.toString('utf8', b.indexOf(10) + 1) }
// one shape for both hosts: { k: user | say | run | write, at, text | cmd | file, id, ok, out }
export function readLog(file) {
  const out = [], runs = new Map(), push = e => out.push(e), clean = s => String(s || '').replace(/<(system-reminder|command-[\w-]+|local-command-\w+|environment_context|user_instructions|INSTRUCTIONS)>[\s\S]*?<\/\1>/g, '').trim();
  for (const l of tailOf(file).split('\n')) { if (!l) continue; let j; try { j = JSON.parse(l) } catch { continue } const at = j.timestamp || '', p = j.payload;
    if (p) { // Codex
      if (p.type === 'message' && Array.isArray(p.content)) { const text = clean(p.content.map(c => c.text || '').join(' ')); if (text && (p.role === 'user' ? !/^(# AGENTS\.md|<)/.test(text) : p.role === 'assistant')) push({ k: p.role === 'user' ? 'user' : 'say', at, text }) }
      else if (/^(function_call|custom_tool_call|local_shell_call)$/.test(p.type)) { let a = p.arguments ?? p.input ?? p.action ?? ''; try { a = typeof a === 'string' ? JSON.parse(a) : a } catch { } const raw = typeof a === 'string' ? a : '', cmd = raw || (Array.isArray(a.command) ? a.command.at(-1) : a.command || a.cmd) || '';
        const files = [...String(raw || a.patch || cmd).matchAll(/^\*\*\* (?:Add|Update) File: (.+)$/gm)].map(m => m[1].trim()); if (files.length) files.forEach(f => push({ k: 'write', at, file: f, id: p.call_id })); else if (cmd) { const e = { k: 'run', at, cmd: String(cmd), id: p.call_id, ok: null }; runs.set(p.call_id, e); push(e) } }
      else if (/_output$/.test(p.type || '')) { const e = runs.get(p.call_id), t = typeof p.output === 'string' ? p.output : JSON.stringify(p.output || ''), m = /(?:exit(?:ed with)? code|exit_code)\W{0,4}(-?\d+)/i.exec(t); if (e) { e.ok = m ? +m[1] === 0 : e.ok; e.out = t.slice(-1500) } }
      continue }
    const c = j.message?.content; if (!c) continue; // Claude Code
    if (typeof c === 'string') { const text = clean(c); if (text && !j.isMeta) push({ k: j.type === 'user' ? 'user' : 'say', at, text }); continue }
    for (const x of c) { if (x.type === 'text') { const text = clean(x.text); if (text && !j.isMeta) push({ k: j.type === 'user' ? 'user' : 'say', at, text }) }
      else if (x.type === 'tool_use') { const i = x.input || {}; if (/^(Bash|PowerShell)$/.test(x.name)) { const e = { k: 'run', at, cmd: String(i.command || ''), id: x.id, ok: null }; runs.set(x.id, e); push(e) } else if (/^(Write|Edit|MultiEdit|NotebookEdit)$/.test(x.name)) push({ k: 'write', at, file: String(i.file_path || i.notebook_path || ''), id: x.id }) }
      else if (x.type === 'tool_result') { const e = runs.get(x.tool_use_id); if (e) { const t = typeof x.content === 'string' ? x.content : (x.content || []).map(y => y.text || '').join('\n'); e.ok = !x.is_error; e.out = t.slice(-1500) } } } }
  return out;
}

function add(d, stage, t, mark) {
  const p = load(d); p.tokens = p.tokens || {}; const s = p.tokens[stage] || { fresh: 0, reread: 0, out: 0, turns: 0 };
  for (const x of ['fresh', 'reread', 'out', 'turns']) s[x] += t[x] || 0;
  if (t.secs) s.secs = (s.secs || 0) + t.secs; if (t.hit !== undefined) s.hit = t.hit; // time on the stage, and how much of its last stretch came from the cache
  p.tokens[stage] = s; if (mark) p.tokensMark = mark; store(d, p); return s;
}

const total = t => Object.values(t || {}).reduce((s, x) => s + x.fresh, 0);
// the maker's token limit for one video: said at every hand-in once it is passed, never a block on a gate
const overCap = p => p.tokenCap && total(p.tokens) > p.tokenCap ? `OVER the token cap: ${total(p.tokens)} of ${p.tokenCap} tokens. Tell the maker; a fresh chat or a cheaper model for the routine stages is the usual cut (tokens.mjs waste shows where they went).` : '';

if (cmd === 'log') {
  const d = path.resolve(rest[0] || '.'), stage = o.stage && o.stage !== true ? String(o.stage) : 'other';
  if (!fs.existsSync(pj(d))) { console.error(`No project.json in ${d}.`); process.exit(1); }
  if (o.tokens && o.tokens !== true) { const n = +String(o.tokens).replace(/[,_]/g, ''); add(d, stage, { fresh: n, turns: 1 }); console.log(`${stage}: ${k(n)} tokens logged by hand.`); const oc = overCap(load(d)); if (oc) console.log(oc); process.exit(0); }
  const id = process.env.CLAUDE_CODE_SESSION_ID || process.env.CODEX_THREAD_ID || '', f = logFile(id);
  const said = () => { const oc = overCap(load(d)); if (oc) console.log(oc); }; // a cap already passed is said at every hand-in, counted or not
  if (!f) { console.log(`No chat log found to read. Log it by hand from /cost or /usage: node scripts/tokens.mjs log ${rest[0] || '.'} --stage ${stage} --tokens <n>`); said(); process.exit(0); }
  const p = load(d); if (!p.tokensMark || p.tokensMark.session !== id) { console.log(`No start mark in this chat, so nothing is counted (the chat may hold other work). Stages started with agents.mjs brief are counted by themselves.`); said(); process.exit(0); }
  const m = p.tokensMark.line;
  const t = usage(f, m), s = add(d, stage, t, { session: id, line: t.lines - 1 });
  try { const w = whereLine(waste(f, m), rest[0] || '.'); if (w) console.log(w); } catch {} // what stood out in this stage, said by itself at every hand-in
  process.exit(0);
}

if (cmd === 'mark') {
  const d = path.resolve(rest[0] || '.'), id = process.env.CLAUDE_CODE_SESSION_ID || process.env.CODEX_THREAD_ID || '', f = logFile(id);
  if (!fs.existsSync(pj(d)) || !f) process.exit(0);
  const p = load(d); p.tokensMark = { session: id, line: eachLine(f, () => {}) - 1 }; store(d, p); process.exit(0);
}

if (cmd === 'read') {
  const f = rest[0]; if (!f || !fs.existsSync(f)) { console.error('Use: tokens.mjs read <log.jsonl>'); process.exit(1); }
  const u = usage(f), E = readLog(f), R = E.filter(e => e.k === 'run'); console.log(`${isCodexLog(f) ? 'Codex' : 'Claude Code'} log: ${k(u.fresh)} new tokens and ${k(u.reread)} re-read over ${u.turns} replies; ${R.length} commands (${R.filter(e => e.ok === false).length} failed), ${new Set(E.filter(e => e.k === 'write').map(e => e.file)).size} files written.`); process.exit(0);
}
if (cmd === 'report') {
  const d = path.resolve(rest[0] || '.'), p = load(d), t = p.tokens || {};
  if (!Object.keys(t).length) { console.log('No tokens logged for this video yet. They are logged on every hand-in (agents.mjs gate), or by hand: tokens.mjs log <project> --stage <stage>.'); process.exit(0); }
  const all = total(t);
  console.log(`${p.title}: ${k(all)} new tokens${p.seconds ? `, ${k(Math.round(all / (p.seconds / 60)))} per minute of film` : ''}\n`);
  for (const [s, x] of Object.entries(t).sort((a, b) => b[1].fresh - a[1].fresh)) console.log(`${s.padEnd(10)} ${k(x.fresh).padStart(6)} new  ${k(x.reread).padStart(6)} re-read  ${String(x.turns).padStart(4)} replies  ${Math.round(100 * x.fresh / all)}%${x.secs ? `  ${Math.round(x.secs / 60)} min` : ''}${x.hit !== undefined ? `  ${x.hit}% from cache` : ''}`);
  const oc = overCap(p); if (oc) console.log('\n' + oc); else if (p.tokenCap) console.log(`\nToken cap: ${all} of ${p.tokenCap} used.`);
  process.exit(0);
}

if (cmd === 'cap' || cmd === 'check') {
  const d = path.resolve(rest[0] || '.'); if (!fs.existsSync(pj(d))) { console.error(`No project.json in ${d}`); process.exit(1); }
  const p = load(d);
  if (cmd === 'cap') { const v = String(rest[1] ?? '').replace(/[,_]/g, ''); if (v === 'off') { delete p.tokenCap; store(d, p); console.log('Token cap off.'); process.exit(0); } if (!/^\d+$/.test(v) || !+v) { console.error('Give the cap as a whole number of tokens, or off: node scripts/tokens.mjs cap <project> 2000000'); process.exit(1); } p.tokenCap = +v; store(d, p); console.log(`Token cap for this video: ${p.tokenCap} new tokens (${total(p.tokens)} used so far). Every hand-in says when it is passed.`); process.exit(0); }
  const oc = overCap(p); console.log(oc || (p.tokenCap ? `Under the token cap: ${total(p.tokens)} of ${p.tokenCap} tokens.` : 'No token cap set (tokens.mjs cap <project> <n>).')); process.exit(oc ? 2 : 0);
}
if (cmd === 'price') {
  const f = logOf(rest[0]); if (!f) { console.error('No chat log found. Name it: node scripts/tokens.mjs price <the chat\'s .jsonl file>'); process.exit(1); }
  const rows = [['main', f], ...subagentLogs(f).map(x => [path.basename(x, '.jsonl'), x])].flatMap(([who, x]) => Object.entries(bill(x)).map(([m, b]) => ({ who, m, b, ...cost(m, b) }))), $ = n => '$' + n.toFixed(2);
  if (!rows.length) { console.log('No reply with a token count in ' + path.basename(f)); process.exit(0); }
  const sum = rows.reduce((n, r) => n + (r.usd || 0), 0), n = prompts(f), guess = [...new Set(rows.filter(r => !r.known).map(r => r.m))], top = rows.filter(r => r.usd !== null).map(r => r.m).sort((a, b) => cost(b, { inp: 1, out: 1, read: 1, w5: 1, w1: 1 }).usd - cost(a, { inp: 1, out: 1, read: 1, w5: 1, w1: 1 }).usd)[0], all = top ? rows.reduce((s, r) => s + (r.usd === null ? 0 : cost(top, r.b).usd), 0) : 0;
  console.log(`${path.basename(f)}, at the API's list price of ${PRICED} (a plan is not billed this way; use it to compare runs):`);
  const list = [...rows].sort((a, b) => (b.usd || 0) - (a.usd || 0)); for (const r of list.slice(0, 25)) console.log(`  ${r.who.padEnd(24)} ${r.m.padEnd(20)} ${(r.usd === null ? 'no price' : $(r.usd)).padStart(9)}  ${k(freshOf({ x: r.b }))} new, ${k(r.b.read)} re-read, ${r.b.turns} replies`); if (list.length > 25) console.log(`  and ${list.length - 25} more agents, ${$(list.slice(25).reduce((s, r) => s + (r.usd || 0), 0))}`);
  console.log(`Total ${$(sum)}${n ? `, ${n} prompt${n > 1 ? 's' : ''}: ${$(sum / n)} each` : ''}.`);
  if (top && new Set(rows.map(r => r.m)).size > 1) console.log(`The same tokens all on ${top}: ${$(all)}. The lighter models saved ${$(all - sum)} (${all ? Math.round(100 * (all - sum) / all) : 0}%), if the work held up: check the watchdog's send-backs before moving more to them.`);
  if (guess.length) console.log(`No list price here for ${guess.join(', ')}: counted at its family's newest price, a guess.`); process.exit(0);
}
if (cmd === 'keep') {
  if (o.daily) { const t = keepLine(); if (t) console.log(t); process.exit(0); }
  if (!o.show) { const r = keep(chatLogs(), o.seconds ? +o.seconds * 1000 : Infinity); console.log(`Token history: ${r.added} chat${r.added === 1 ? '' : 's'} added, ${r.updated} chat${r.updated === 1 ? '' : 's'} updated, ${r.total} kept in ${BR('tokens-history.jsonl')}${r.left ? `; ${r.left} still to read (run it again)` : ''}.`); process.exit(0); }
  const by = {}; for (const r of historyRows()) { const m = by[r.day.slice(0, 7)] ||= { chats: 0, usd: 0, models: {} }; m.chats++; for (const [n, b] of Object.entries(r.models)) { m.models[n] = (m.models[n] || 0) + freshOf({ x: b }); m.usd += cost(n, b).usd || 0; } }
  const e = Object.entries(by).sort(); console.log(e.length ? e.map(([m, x]) => `${m}  ${x.chats} chat${x.chats > 1 ? 's' : ''}  ${Object.entries(x.models).sort((a, b) => b[1] - a[1]).map(([n, t]) => `${n} ${k(t)} new`).join(', ')}  $${x.usd.toFixed(0)} at list price`).join('\n') : 'Nothing kept yet: node scripts/tokens.mjs keep'); process.exit(0);
}
if (cmd === 'limits') {
  const now = Date.now(), logs = chatLogs().flatMap(f => [f, ...subagentLogs(f)]), win = (ms) => { let n = 0, chats = 0; for (const f of logs) { if (now - fs.statSync(f).mtimeMs > ms) continue; const x = freshOf(bill(f, now - ms)); if (x) { n += x; chats++; } } return { n, chats }; }, a = win(SPAN.five_hour), b = o.quick ? null : win(SPAN.seven_day);
  console.log(`Last 5 hours: ${k(a.n)} new tokens in ${a.chats} logs on this machine.${b ? `\nLast 7 days: ${k(b.n)} new tokens in ${b.chats} logs.` : ''}`);
  let L = null; try { L = JSON.parse(fs.readFileSync(BR('limits.json'), 'utf8')); } catch {}
  if (!L) console.log('The plan\'s own percentages are not known: Claude Code gives them to the status line only (node scripts/hud.mjs setup), or type /usage.');
  else for (const [w, name] of [['five_hour', '5-hour'], ['seven_day', 'weekly']]) { const p = paceOf(L[w], SPAN[w], now); if (p) console.log(`${Math.round(p.used)}% of the ${name} limit used${p.resets ? `, resets ${new Date(p.resets).toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' })}` : ''}${p.gone !== null ? `; ${Math.round(100 * p.gone)}% of the time has passed${p.ahead ? ': ahead of an even pace, so put heavy stages after the reset' : ''}` : ''} (seen ${Math.round((now - L.at) / 60000)} min ago)`); }
  process.exit(0);
}
if (cmd === 'verify') {
  const f = rest[0]; if (!f || !fs.existsSync(f)) { console.error('Name the signed trace: node scripts/tokens.mjs verify trace.md'); process.exit(1); }
  const t = fs.readFileSync(f, 'utf8'), signed = /^Signature: /m.test(t), m = /(?<=\n)Signature: ([\w+/=]+)\nKey: ([\w+/=]+)\n$/.exec(t); // the key line is the end of the file: nothing after it was signed
  if (!signed) { console.log('REFUSED: this trace is not signed.'); process.exit(2); }
  const good = m && [m[1], m[2]].every(x => Buffer.from(x, 'base64').toString('base64') === x) && (() => { try { return crypto.verify(null, Buffer.from(t.slice(0, m.index)), crypto.createPublicKey({ key: Buffer.from(m[2], 'base64'), format: 'der', type: 'spki' }), Buffer.from(m[1], 'base64')); } catch { return false; } })(), mine = good && fs.existsSync(BR('sign.key')) && pubOf(signer()) === m[2];
  if (!good) { console.log('REFUSED: the trace was changed after it was signed.'); process.exit(2); }
  console.log(`Unchanged since it was signed${mine ? ' on this machine' : ', by another machine\'s key: ' + m[2].slice(-12) + ' (ask whoever made it whether that is theirs)'}.`); process.exit(0);
}
if (cmd === 'waste' || cmd === 'trace') {
  const f = logOf(rest[0]); if (!f) { console.error(`No chat log found. Name it: node scripts/tokens.mjs ${cmd} <the chat's .jsonl file> (Claude Code keeps them under .claude/projects in the home folder)`); process.exit(1); }
  if (isCodexLog(f)) { console.error(`${path.basename(f)} is a Codex log, and ${cmd} reads Claude Code's only: node scripts/tokens.mjs read ${rest[0] || f}`); process.exit(1); }
  if (cmd === 'trace') {
    const T = trace(f); let body = [`# Trace of ${path.basename(f)}`, `${T.calls.length} tool calls, ${T.calls.filter(c => c.failed).length} failed. Fingerprint ${T.print} (of the lines below: a changed or dropped line changes it).`, '', ...T.text, '', '## Files written', ...(Object.keys(T.wrote).length ? Object.entries(T.wrote).map(([file, by]) => `${maskAll(file)}  (${Object.entries(by).map(([w, n]) => `${w} ${n}`).join(', ')})`) : ['none'])].join('\n') + '\n';
    if (o.sign) { const key = signer(); body += `\nSignature: ${crypto.sign(null, Buffer.from(body + '\n'), key).toString('base64')}\nKey: ${pubOf(key)}\n`; if (!o.out || o.out === true) { console.error('A signed trace goes into a file: add --out trace.md'); process.exit(1); } }
    if (o.out && o.out !== true) { fs.writeFileSync(o.out, body); console.log(`${T.calls.length} tool calls, ${T.calls.filter(c => c.failed).length} failed, ${Object.keys(T.wrote).length} files written. Fingerprint ${T.print}. ${o.sign ? 'Signed. ' : ''}Written to ${o.out}`); } else process.stdout.write(body);
    process.exit(0);
  }
  const W = waste(f), wasted = W.findings.reduce((n, x) => n + x.tokens, 0), fresh = W.input + W.written + W.out;
  console.log(`Read all ${W.lines} lines of ${path.basename(f)}: ${W.replies} replies and ${W.calls} tool calls of the main chat over ${W.minutes} min${W.subagents.length ? `, and ${W.subagents.length} subagent log${W.subagents.length > 1 ? 's' : ''}` : ''}.`);
  console.log(`${k(fresh)} new tokens (${k(W.input)} input + ${k(W.written)} written to the cache + ${k(W.out)} output); ${k(W.read)} re-read from the cache. Cache hit rate ${W.hit}% (${k(W.read)} of ${k(W.input + W.read + W.written)} sent; the cache lives ${W.ttl} min).`);
  if (W.start) console.log(`Before the first word: ${k(W.start)} tokens (the system text, the tool lists and every installed skill's description${W.start >= 40000 ? '; node scripts/upkeep.mjs skills lists the heavy ones never used' : ''}).`);
  { const all = W.tools.reduce((n, t) => n + t.tokens, 0); if (all) console.log(`The tools put about ${k(all)} tokens into the chat: ${W.tools.slice(0, 6).map(t => `${t.name} ${k(t.tokens)} (${Math.round(100 * t.tokens / all)}%, ${t.results} result${t.results > 1 ? 's' : ''})`).join(', ')}.`); }
  if (W.subagents.length) console.log(`Subagents: ${k(W.subagents.reduce((n, s) => n + s.fresh, 0))} new tokens in ${W.subagents.length}; the heaviest: ${W.subagents.slice(0, 3).map(s => `${s.name} ${k(s.fresh)} over ${s.turns} replies`).join(', ')}.`);
  if (!W.findings.length) { console.log('Nothing stands out: no lost cache, repeated read, repeated call, failed call or heavy result.'); process.exit(0); }
  console.log(`\nWhere it went wrong, worst first (about ${k(wasted)} tokens, ${fresh ? Math.round(100 * wasted / fresh) : 0}% of the new ones; a result's tokens are its characters / 4):`);
  W.findings.forEach((x, i) => console.log(`${i + 1}. ~${k(x.tokens)}: ${x.what}\n   Fix: ${x.fix}`));
  process.exit(0);
}

// across videos: the usual per stage, the heavy ones, and what to do
export function learn(dir) {
  const vids = fs.existsSync(dir) ? fs.readdirSync(dir).map(f => path.join(dir, f)).filter(f => fs.existsSync(pj(f))).map(f => load(f)).filter(p => p.tokens && total(p.tokens)) : [];
  const per = {}; for (const p of vids) for (const [s, x] of Object.entries(p.tokens)) (per[s] ||= []).push(x);
  const usual = Object.fromEntries(Object.entries(per).map(([s, xs]) => [s, { fresh: med(xs.map(x => x.fresh)), reread: med(xs.map(x => x.reread)), turns: med(xs.map(x => x.turns)), videos: xs.length }]));
  const all = vids.length ? med(vids.map(p => total(p.tokens))) : 0, heavy = Object.entries(usual).sort((a, b) => b[1].fresh - a[1].fresh).slice(0, 3);
  const tips = [];
  for (const [s, u] of heavy) {
    if (u.reread > 20 * u.fresh) tips.push(`${s}: the conversation is re-sent ${Math.round(u.reread / Math.max(1, u.fresh))} times over; run it in a fresh chat (agents.mjs brief ${s})`);
    else if (u.turns > 60) tips.push(`${s}: ${Math.round(u.turns)} replies; batch steps into the stage's scripts and read their summaries, not whole files`);
    else if (all && u.fresh > all / 3) tips.push(`${s} is a third of every video; start from the last video's files for it instead of from scratch (archive.mjs --keep)`);
  }
  return { videos: vids.length, usual, all, heavy: heavy.map(([s]) => s), tips };
}
if (cmd === 'learn') {
  const dir = path.resolve(o.in && o.in !== true ? o.in : (fs.existsSync('project.json') ? '..' : '.')), L = learn(dir);
  if (!L.videos) { console.log(`No videos with tokens logged in ${dir} yet.`); process.exit(0); }
  console.log(`${L.videos} videos with tokens logged; a video usually takes ${k(L.all)} new tokens${L.videos < 3 ? ' (fewer than 3: rough)' : ''}.\n`);
  for (const [s, u] of Object.entries(L.usual).sort((a, b) => b[1].fresh - a[1].fresh)) console.log(`${s.padEnd(10)} ${k(u.fresh).padStart(6)} new (usual)  ${k(u.reread).padStart(6)} re-read  over ${u.videos} video${u.videos > 1 ? 's' : ''}`);
  console.log(L.tips.length ? '\nTo cut it:\n' + L.tips.map(t => '- ' + t).join('\n') : '\nNothing stands out: no stage is far heavier than the rest.');
  process.exit(0);
}
if (cmd === 'tips') {
  const d = path.resolve(rest[0] || '.'), L = learn(path.dirname(d));
  console.log(L.videos ? `Your last ${L.videos} video${L.videos > 1 ? 's' : ''} took about ${k(L.all)} new tokens each, most in ${L.heavy.join(', ')}.${L.tips.length ? ' ' + L.tips[0] + '.' : ''}` : '');
  process.exit(0);
}

if (MAIN && (o.test || cmd === 'test')) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tok-')), f = path.join(tmp, 'chat.jsonl'), bad = [], ok = (name, pass) => { if (!pass) bad.push(name); };
  const M2 = n => ({ inp: n, read: 0, w5: 0, w1: 0, out: 0, turns: 1 }), line = (id, u) => JSON.stringify({ message: { id, usage: u } });
  fs.writeFileSync(f, [line('a', { input_tokens: 10, cache_creation_input_tokens: 100, cache_read_input_tokens: 5000, output_tokens: 50 }), line('a', { input_tokens: 10, cache_creation_input_tokens: 100, cache_read_input_tokens: 5000, output_tokens: 50 }), line('b', { input_tokens: 1, output_tokens: 9 })].join('\n'));
  const u = usage(f); ok('usage', u.fresh === 170 && u.reread === 5000 && u.turns === 2 && u.lines === 3);
  // a log is read in pieces, never whole (a real one here was 617 MB, more than one string can hold): a line cut by a piece's edge is still one line
  ok('usage in small pieces', JSON.stringify(usage(f, 0, 7)) === JSON.stringify(u));
  ok('usage from a line on', usage(f, 2).turns === 1 && usage(f, 2).fresh === 10);
  for (const [n, t] of [['v1', { make: { fresh: 900, reread: 90000, out: 0, turns: 10 }, script: { fresh: 100, reread: 0, out: 0, turns: 5 } }], ['v2', { make: { fresh: 1100, reread: 99000, out: 0, turns: 12 } }]]) { fs.mkdirSync(path.join(tmp, n)); fs.writeFileSync(pj(path.join(tmp, n)), JSON.stringify({ title: n, tokens: t })); }
  // the same work in a Codex log: running totals, a failed command, a patch
  const cx = path.join(tmp, 'codex.jsonl'), J = (type, payload) => JSON.stringify({ timestamp: '2026-12-20T10:00:00Z', type, payload }), tot = (i, c, out) => J('event_msg', { type: 'token_count', info: { total_token_usage: { input_tokens: i, cached_input_tokens: c, output_tokens: out } } });
  fs.writeFileSync(cx, [J('session_meta', { id: 'x' }), tot(1000, 0, 50), tot(1000, 0, 50), tot(2100, 1000, 80), J('response_item', { type: 'function_call', name: 'exec_command', call_id: 'a', arguments: '{"cmd":"node scripts/qc.mjs f.mp4"}' }), J('response_item', { type: 'function_call_output', call_id: 'a', output: 'Process exited with code 2\nbad' }), J('response_item', { type: 'custom_tool_call', name: 'apply_patch', call_id: 'b', input: '*** Begin Patch\n*** Update File: a/script.txt\n' })].join('\n'));
  const c = usage(cx), E = readLog(cx), codexOk = c.fresh === 1180 && c.reread === 1000 && c.turns === 2 && E.find(e => e.k === 'run')?.ok === false && E.find(e => e.k === 'write')?.file === 'a/script.txt'; if (!codexOk) console.log('codex', c, E); ok('codex', codexOk);
  const L = learn(tmp); ok('learn', L.videos === 2 && L.heavy[0] === 'make' && /fresh chat/.test(L.tips[0] || ''));
  // ---- waste: one chat with every planted fault, and a clean chat that must come back clean
  const at = m => new Date(Date.UTC(2026, 0, 1, 10, m)).toISOString(), U = (read, write, out = 100) => ({ input_tokens: 5, cache_read_input_tokens: read, cache_creation_input_tokens: write, output_tokens: out, cache_creation: { ephemeral_5m_input_tokens: write, ephemeral_1h_input_tokens: 0 } });
  const A = (id, m, usage, tools = []) => JSON.stringify({ type: 'assistant', timestamp: at(m), message: { id, usage, content: tools.map(([tid, name, input]) => ({ type: 'tool_use', id: tid, name, input })) } });
  const R = (m, tid, text, err) => JSON.stringify({ type: 'user', timestamp: at(m), message: { content: [{ type: 'tool_result', tool_use_id: tid, content: text, ...(err ? { is_error: true } : {}) }] } });
  const big = 'x'.repeat(40000), w = path.join(tmp, 'waste.jsonl');
  fs.writeFileSync(w, [
    A('m1', 0, U(0, 30000), [['t1', 'Read', { file_path: 'guides/sound.md' }]]), R(0, 't1', big),
    A('m2', 1, U(30000, 10000), [['t2', 'Read', { file_path: 'guides/sound.md' }]]), R(1, 't2', big),            // the same unchanged file again
    A('m3', 2, U(40000, 10000), [['t3', 'Bash', { command: 'node scripts/qc.mjs film.mp4' }]]), R(2, 't3', 'boom', true),
    A('m4', 3, U(50000, 500), [['t4', 'Bash', { command: 'node scripts/qc.mjs film.mp4' }]]), R(3, 't4', 'boom', true),
    A('m5', 4, U(50500, 500), [['t5', 'Bash', { command: 'node scripts/qc.mjs film.mp4' }]]), R(4, 't5', 'boom', true), // the same call three times, each failing
    A('m6', 30, U(0, 51000), [['t6', 'Edit', { file_path: 'guides/sound.md' }]]), R(30, 't6', 'ok'),                    // 26 idle minutes: the 5-minute cache is gone
    A('m7', 31, U(51000, 300), [['t7', 'Read', { file_path: 'guides/sound.md' }]]), R(31, 't7', big),                   // read after an edit: not a repeat
  ].join('\n') + '\n');
  fs.mkdirSync(path.join(tmp, 'waste', 'subagents'), { recursive: true });
  fs.writeFileSync(path.join(tmp, 'waste', 'subagents', 'agent-a1.jsonl'), A('s1', 5, U(0, 7000, 900)) + '\n');
  const W = waste(w), find = k => W.findings.find(x => x.kind === k);
  ok('waste: the idle gap that lost the cache', find('idle')?.n === 1 && find('idle').tokens === 51000 && W.ttl === 5);
  ok('waste: the unchanged file read twice (and the read after an edit is not counted)', find('reread')?.n === 1 && find('reread').tokens === 10000);
  ok('waste: the same call three times', find('repeat')?.n === 3 && /qc\.mjs/.test(find('repeat').what));
  ok('waste: three failed calls', find('failed')?.n === 3);
  ok('waste: three heavy results', find('heavy')?.n === 3);
  ok('waste: cache hit rate from its own lines', W.replies === 7 && W.read === 221500 && W.written === 102300 && W.hit === Math.round(100 * 221500 / (221500 + 102300 + 35)));
  ok('waste: time and the subagent', W.minutes === 31 && W.subagents.length === 1 && W.subagents[0].fresh === 7905 && W.subagents[0].turns === 1);
  ok('waste: worst first', W.findings[0].kind === 'idle' && W.findings.every((x, i, a) => !i || a[i - 1].tokens >= x.tokens));
  const clean = path.join(tmp, 'clean.jsonl');
  fs.writeFileSync(clean, [A('c1', 0, U(0, 30000), [['k1', 'Read', { file_path: 'a.md' }]]), R(0, 'k1', 'short'), A('c2', 1, U(30000, 400), [['k2', 'Read', { file_path: 'b.md' }]]), R(1, 'k2', 'short'), A('c3', 2, U(30400, 300), [['k3', 'TodoWrite', {}], ['k4', 'TodoWrite', {}], ['k5', 'TodoWrite', {}], ['k6', 'mcp__x__status', {}], ['k7', 'mcp__x__status', {}], ['k8', 'mcp__x__status', {}]])].join('\n')); // a plan kept up to date, or a call logged with no input, is not a repeated call
  ok('waste: a clean chat has no finding', waste(clean).findings.length === 0);
  // ---- trace: every tool call on one plain line, the files each agent wrote, and a fingerprint that changes when a line does
  const T1 = trace(w); ok('trace: seven calls, three failed, the file written', T1.calls.length === 7 && T1.calls.filter(c => c.failed).length === 3 && T1.wrote['guides/sound.md']?.main === 1 && /^[0-9a-f]{16}$/.test(T1.print));
  fs.writeFileSync(w, fs.readFileSync(w, 'utf8').replace('"Edit"', '"Write"')); ok('trace: a changed call changes the fingerprint', trace(w).print !== T1.print);
  { // ---- a key in a command never leaves the log: trace, trace --out and waste show it masked, also when the 80-character cut falls inside it
    const key = 'sk-ant-' + 'api03-' + 'A1b2C3d4E5f6G7h8I9j0K1l2M3n4', hex = '9f8e7d6c5b4a3928' + '1706f5e4d3c2b1a0', s = path.join(tmp, 'secret.jsonl'), outf = path.join(tmp, 'trace.md');
    const c1 = `curl -H "x-api-key: ${key}" https://api.example.com`, c2 = `curl https://api.fish.audio/v1/text-to-speech/x -H "Authorization: Bearer ${hex}"`, big2 = 'x'.repeat(40000);
    fs.writeFileSync(s, [c1, c1, c1, c2, c2, c2, c2].flatMap((c, i) => [A('k' + i, i, U(0, 100), [['q' + i, 'Bash', { command: c }]]), R(i, 'q' + i, i === 0 ? big2 : 'no', i > 0)]).join('\n') + '\n');
    const go = (...a) => { const q = spawnSync(process.execPath, [fileURLToPath(import.meta.url), ...a], { encoding: 'utf8' }); return q.stdout + q.stderr }, leaky = t => t.includes('sk-ant') || t.includes('api03') || t.includes(hex.slice(0, 6));
    const tr = go('trace', s), wa = go('waste', s); go('trace', s, '--out', outf);
    ok('trace: a key is masked', /7 tool calls/.test(tr) && /characters\)/.test(tr) && !leaky(tr)); ok('trace --out: a key is masked in the file', fs.existsSync(outf) && !leaky(fs.readFileSync(outf, 'utf8')));
    const s3 = path.join(tmp, 'secret3.jsonl'); fs.writeFileSync(s3, ['export REPLICATE_API_TOKEN=' + 'r8_' + hex, `CLOUDFLARE_API_TOKEN=${hex} npx wrangler deploy`, `echo "token: ${hex}"`, `node a.mjs --key=${hex}`, `curl "https://x.example/v1?token=${hex}"`].flatMap((c, i) => [A('m' + i, i, U(0, 100), [['r' + i, 'Bash', { command: c }]]), R(i, 'r' + i, 'ok', false)]).join('\n') + '\n');
    spawnSync(process.execPath, [fileURLToPath(import.meta.url), 'trace', s3, '--sign', '--out', outf], { env: { ...process.env, ODYSSEUS_BRAIN: path.join(tmp, 'sign-brain') } }); ok('trace --sign: an API token, a plain token and a plain key are masked in the file', (t => /Signature: /.test(t) && (t.match(/characters\)/g) || []).length === 5 && !leaky(t))(fs.readFileSync(outf, 'utf8')));
    ok('waste: a key is masked', /ran 4 times/.test(wa) && /largest: Bash curl/.test(wa) && !leaky(wa));
  }
  { // the maker's own messages, and their words quoted in an approval, are never printed or written, by any command that reads a chat log
    const pv = path.join(tmp, 'private.jsonl'), pf = path.join(tmp, 'private.md'), words = 'purple ' + 'walrus 4471'; const c = `node scripts/agents.mjs gate light film --approve --maker-said "yes, ${words}"`;
    fs.writeFileSync(pv, [JSON.stringify({ type: 'user', timestamp: at(0), message: { role: 'user', content: 'the door code is ' + words } }), ...[1, 2, 3].flatMap(i => [A('p' + i, i, U(0, 100), [['v' + i, 'Bash', { command: c }]]), R(i, 'v' + i, 'refused', true)])].join('\n') + '\n');
    const all = ['trace', 'waste', 'price', 'read'].map(x => spawnSync(process.execPath, [fileURLToPath(import.meta.url), x, pv], { encoding: 'utf8' })).map(q => q.stdout + q.stderr), wr = spawnSync(process.execPath, [fileURLToPath(import.meta.url), 'trace', pv, '--out', pf], { encoding: 'utf8' });
    ok('private words: trace, waste, price and read print none of the maker\'s message, nor the words quoted after --maker-said', all.every(t => t.length > 40 && !/walrus/.test(t)) && /--maker-said "\.\.\."/.test(all[0]) && wr.status === 0 && !/walrus/.test(fs.readFileSync(pf, 'utf8')));
  }
  { // what filled the chat, and the line a hand-in says by itself (the cases came with the other theme's own report, now one with this one)
    const g = path.join(tmp, 'where.jsonl'), doc = 'y'.repeat(2000), u = (r, w) => ({ input_tokens: 5, cache_read_input_tokens: r, cache_creation_input_tokens: w, output_tokens: 20 }), res = (m, id, t) => R(m, id, [{ type: 'text', text: t }]);
    fs.writeFileSync(g, [A('w1', 0, u(0, 30000), [['a1', 'Read', { file_path: 'guides/a.md' }]]), res(0, 'a1', doc), A('w2', 1, u(30000, 600), [['a2', 'Read', { file_path: 'guides/a.md' }]]), res(1, 'a2', doc),
      A('w3', 2, u(30600, 600), [['a3', 'Bash', { command: 'ffprobe -show_frames film.mp4' }]]), res(2, 'a3', big), A('w3', 2, u(30600, 600), [['a4', 'Edit', { file_path: 'guides/b.md' }]]), res(2, 'a4', 'ok'),
      A('w4', 3, u(31200, 10000), [['a5', 'Read', { file_path: 'guides/a.md' }], ['a6', 'Read', { file_path: 'guides/b.md' }]]), res(3, 'a5', doc), res(3, 'a6', doc),
      A('w5', 30, u(0, 52000), [['a7', 'Edit', { file_path: 'guides/a.md' }]]), res(30, 'a7', 'ok'), A('w6', 31, u(52000, 300), [['a8', 'Read', { file_path: 'guides/a.md' }]]), res(31, 'a8', doc), 'not json', JSON.stringify({ type: 'cost-state', totalCostUSD: 1.25 })].join('\n'));
    const V = waste(g), f2 = k => V.findings.find(x => x.kind === k);
    ok('waste: what was loaded before the first word, and the tool that filled the chat', V.start === 30005 && V.tools[0].name === 'Bash' && V.tools[0].tokens === 10000 && /ffprobe/.test(f2('heavy').what) && V.replies === 6);
    ok('waste: a file read three times unchanged; the read after its edit is a new read', f2('reread')?.n === 2 && f2('reread').tokens === 1000 && /a\.md/.test(f2('reread').what)); ok('waste: the pause past the cache', f2('idle')?.n === 1 && /27 min/.test(f2('idle').what));
    ok('where it went: one line at a hand-in, only what stands out, and it names this report', /^Where it went: .*idle.*tokens\.mjs waste/.test(whereLine(V)) && whereLine(waste(clean)) === '');
    ok('where it went: only this stage of a longer chat', !waste(g, 14).findings.some(x => x.kind === 'heavy') && waste(g, 14).start === 0);
    const hp = path.join(tmp, 'handin'), hc = path.join(tmp, 'hc', 'projects', 'x'); fs.mkdirSync(hp); fs.mkdirSync(hc, { recursive: true }); fs.copyFileSync(g, path.join(hc, 'sess.jsonl')); fs.writeFileSync(pj(hp), JSON.stringify({ title: 'h', tokensMark: { session: 'sess', line: 0 } }));
    const hq = spawnSync(process.execPath, [fileURLToPath(import.meta.url), 'log', hp, '--stage', 'make'], { encoding: 'utf8', env: { ...process.env, CLAUDE_CONFIG_DIR: path.join(tmp, 'hc'), CLAUDE_CODE_SESSION_ID: 'sess', CODEX_THREAD_ID: '', ODYSSEUS_BRAIN: path.join(tmp, 'hb') } }); ok('where it went: said by itself when a stage is logged', hq.status === 0 && /^Where it went: /m.test(hq.stdout));
    const H = await import('./hud.mjs'), w = m => H.cacheWord(H.cache(g, Date.parse(at(m)))); ok('status line: the cache clock while it is warm, cold after, silent with no log', w(33) === 'cache 3 min left' && /^cache gone/.test(w(45)) && H.cacheWord(H.cache(path.join(tmp, 'none.jsonl'))) === '');
  }
  { // a compacted chat starts its cache again: that is not a lost cache
    const cp = path.join(tmp, 'compact.jsonl'); fs.writeFileSync(cp, [A('z1', 0, U(0, 60000)), A('z2', 1, U(60000, 100)), JSON.stringify({ type: 'user', isCompactSummary: true, message: { content: 'summary' } }), A('z3', 2, U(0, 9000))].join('\n')); ok('waste: a compacted chat is not a lost cache', waste(cp).findings.length === 0);
  }
  ok('waste: a log that is not there is said, never another chat', (q => q.status === 1 && /nope\.jsonl/.test(q.stderr))(spawnSync(process.execPath, [fileURLToPath(import.meta.url), 'waste', 'nope.jsonl'], { encoding: 'utf8' })));
  // ---- the cap, the time and the cache hit rate per stage
  const pd = path.join(tmp, 'film'); fs.mkdirSync(pd); fs.writeFileSync(pj(pd), JSON.stringify({ title: 'film', tokens: { make: { fresh: 900, reread: 9000, out: 0, turns: 10, secs: 600, hit: 91 } } }));
  const run = (...a) => spawnSync(process.execPath, [fileURLToPath(import.meta.url), ...a], { encoding: 'utf8', env: { ...process.env, CLAUDE_CODE_SESSION_ID: '' } });
  ok('cap: under it passes', run('cap', pd, '1000').status === 0 && run('check', pd).status === 0);
  const over = (run('log', pd, '--stage', 'edit', '--tokens', '200'), run('check', pd)); ok('cap: over it is refused with the sum', over.status === 2 && /1,?100 of 1,?000/.test(over.stdout.replace(/k/g, '')) || over.status === 2 && /1\.1k|1100/.test(over.stdout));
  ok('cap: the log line says it is over', /OVER the token cap/.test(run('log', pd, '--stage', 'edit', '--tokens', '1').stdout));
  ok('report: time and cache hit per stage, and the total is the sum of its lines', (r => /make\b.*10 min.*91% from cache/.test(r) && /film: 1101 new tokens|film: 1k new tokens/.test(r))(run('report', pd).stdout));
  ok('cap: off again', run('cap', pd, 'off').status === 0 && run('check', pd).status === 0);
  { // a window of a long log is found without reading it all, and gives the same sum
    const lf = path.join(tmp, 'long.jsonl'), t0 = Date.UTC(2026, 0, 1); fs.writeFileSync(lf, Array.from({ length: 6000 }, (_, i) => JSON.stringify({ type: 'assistant', timestamp: new Date(t0 + i * 60000).toISOString(), pad: 'x'.repeat(900), message: { id: 'l' + i, model: 'claude-opus-5-5', usage: { input_tokens: 1, output_tokens: 0 } } })).join('\n') + '\n');
    ok('limits: the window of a long log', placeOf(lf, t0 + 5000 * 60000) > 3e6 && bill(lf, t0 + 5000 * 60000)['claude-opus-5-5'].inp === 1000);
  }
  { // ---- price per run and per agent, what the lighter model saved, history that outlives the logs, the last 5 hours, a signed trace
    const home = path.join(tmp, 'cfg'), pd2 = path.join(home, 'projects', 'one'), br = path.join(tmp, 'brain'), env = { ...process.env, CLAUDE_CONFIG_DIR: home, ODYSSEUS_BRAIN: br, CLAUDE_CODE_SESSION_ID: '' }, now = Date.now(); fs.mkdirSync(path.join(pd2, 'c1', 'subagents'), { recursive: true });
    const go = (...a) => { const q = spawnSync(process.execPath, [fileURLToPath(import.meta.url), ...a], { encoding: 'utf8', env, cwd: tmp }); return { s: q.status, t: q.stdout + q.stderr } };
    const R2 = (id, model, u, ago) => JSON.stringify({ type: 'assistant', timestamp: new Date(now - ago * 60000).toISOString(), message: { id, model, usage: u, content: [] } }), M = n => ({ input_tokens: n, output_tokens: 0, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 });
    const c1 = path.join(pd2, 'c1.jsonl'); fs.writeFileSync(c1, [JSON.stringify({ type: 'user', message: { role: 'user', content: 'make it' } }), R2('x1', 'claude-opus-5-5', M(1e6), 90), R2('x1', 'claude-opus-5-5', M(1e6), 90), R2('x2', 'claude-opus-5-5', { input_tokens: 0, output_tokens: 1e6, cache_read_input_tokens: 1e6, cache_creation_input_tokens: 2e6, cache_creation: { ephemeral_5m_input_tokens: 1e6, ephemeral_1h_input_tokens: 1e6 } }, 60 * 9)].join('\n') + '\n');
    fs.writeFileSync(path.join(pd2, 'c1', 'subagents', 'agent-light.jsonl'), R2('y1', 'claude-haiku-4-5-20251001', M(1e6), 30) + '\n');
    const B1 = bill(c1), m = B1['claude-opus-5-5']; ok('price: tokens by model, one reply once', m.turns === 2 && m.inp === 1e6 && m.w5 === 1e6 && m.w1 === 1e6);
    ok('price: the sum by hand', Math.abs(cost('claude-opus-5-5', m).usd - (4 + 20 + .2 + 5 + 8)) < 1e-9 && cost('claude-opus-5-5', m).known); ok('price: a model not on the list is said to be a guess', cost('claude-opus-9-9', M2(1e6)).known === false && cost('claude-opus-9-9', M2(1e6)).usd === 4 && cost('somebody-else-1', M2(5)).usd === null);
    const p1 = go('price', c1); ok('price: per agent, per prompt, and what the lighter model saved', /main\s+claude-opus-5-5\s+\$37\.20/.test(p1.t) && /agent-light\s+claude-haiku-4-5\s+\$1\.00/.test(p1.t) && /Total \$38\.20/.test(p1.t) && /1 prompt/.test(p1.t) && /saved \$3\.00/.test(p1.t) && /list price/.test(p1.t));
    ok('keep: every chat is written once', /1 chat added/.test(go('keep').t) && /0 chats added/.test(go('keep').t)); fs.appendFileSync(c1, R2('x3', 'claude-opus-5-5', M(500), 1) + '\n'); ok('keep: a chat that grew is replaced, not doubled', /1 chat updated/.test(go('keep').t) && fs.readFileSync(path.join(br, 'tokens-history.jsonl'), 'utf8').trim().split('\n').length === 1);
    fs.renameSync(pd2, path.join(tmp, 'gone')); fs.mkdirSync(pd2); const h1 = go('keep', '--show'); ok('keep: the history is still there when the logs are gone', /1 chat/.test(h1.t) && /claude-opus-5-5/.test(h1.t)); fs.rmSync(pd2, { recursive: true }); fs.renameSync(path.join(tmp, 'gone'), pd2);
    fs.writeFileSync(path.join(br, 'limits.json'), JSON.stringify({ at: now, five_hour: { used: 40, resets: now + 3600e3 }, seven_day: { used: 80, resets: now + 3 * 864e5 } }));
    const lm = go('limits'); ok('limits: the last five hours counted from every log, and the plan line the app gave', /5 hours: 2\.0M new tokens/.test(lm.t) && /40% of the 5-hour limit/.test(lm.t) && /ahead of an even pace/.test(lm.t));
    const tf = path.join(tmp, 'signed.md'); ok('trace: signed', /Signed/.test(go('trace', w, '--sign', '--out', tf).t) && go('verify', tf).s === 0); const good = fs.readFileSync(tf, 'utf8');
    fs.writeFileSync(tf, good.replace('FAILED', 'ok')); ok('verify: a changed line is refused', (q => q.s === 2 && /changed after it was signed/.test(q.t))(go('verify', tf)));
    fs.writeFileSync(tf, good.replace(/\n$/, 'approved\n')); ok('verify: a word added on the key line is refused', go('verify', tf).s === 2);
    for (const [what, more] of [['a line', 'x\n'], ['an empty line', '\n'], ['a second signature', good.slice(good.indexOf('Signature: '))]]) { fs.writeFileSync(tf, good + more); ok(`verify: ${what} added after the key is refused`, (q => q.s === 2 && /changed after it was signed/.test(q.t))(go('verify', tf))); }
    fs.writeFileSync(tf, good.replace(/Fingerprint \w+/, 'Fingerprint 0123456789abcdef').replace('FAILED', 'ok')); ok('verify: a new fingerprint does not help without the key', go('verify', tf).s === 2); fs.writeFileSync(tf, good.replace(/^Signature: .*$/m, '')); ok('verify: an unsigned trace is refused', go('verify', tf).s === 2);
  }
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(bad.length ? 'tokens.mjs: FAILED (' + bad.join('; ') + ')' : 'tokens.mjs: all checks pass'); process.exit(bad.length ? 1 : 0);
}

if (MAIN) console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').filter(l => l.startsWith('//')).map(l => l.slice(3)).join('\n'));
