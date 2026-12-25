#!/usr/bin/env node
// The status line: one line under the chat with where the open project stands. Reads files only, runs in milliseconds.
//   Claude Code runs it as its statusLine command (it passes {cwd, model} on stdin):
//   Odysseus | lantern film | stage look | render 180/720 | 151k tokens | 5h 42% | cache 3 min left
//   The last two: how much of the plan's 5-hour and weekly limits is used, with "fast" when it runs ahead of an even pace, and how long the
//   chat's cache still lives, so a break is taken before it ends or a fresh chat after (past it, the next message pays for the whole chat again).
//   node scripts/hud.mjs setup     prints the lines to add to the maker's Claude Code settings; changes nothing (a settings change
//                                  is the maker's, made with their yes: guides/permissions.md)
// The project: the nearest project.json in the folder Claude works in or above it. The stage: the one a chat is working on,
// else the first not done. Render progress: watch.mjs's last report in the brain, while it is under two minutes old.
// Built from: jarrodwatts/claude-hud (MIT): the session's state in the status line instead of in the chat. Ideas only: inbrace-tech/tokenline and
// serkankorkut/tokenmeter (MIT), the cache clock and the plan's limits; nicobailon/pi-cached-compaction (no licence), a warning before the cache ends.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ORDER = 'purpose idea research plan finance rights crew script board look locations camera schedule light make edit sound finish screen package deliver publish promote measure money archive'.split(' ');
// only an Odysseus project counts: other tools (Nx, for one) also keep a project.json
const ours = f => { try { const p = JSON.parse(fs.readFileSync(f, 'utf8')); return !!p && typeof p === 'object' && !('targets' in p) && ('done' in p || 'answers' in p || 'shape' in p) } catch { return false } };
export function find(dir) { let d = path.resolve(dir || '.'); for (let i = 0; i < 6; i++) { const f = path.join(d, 'project.json'); if (fs.existsSync(f) && ours(f)) return d; const up = path.dirname(d); if (up === d) break; d = up } return null }
export function where(d) {
  const p = JSON.parse(fs.readFileSync(path.join(d, 'project.json'), 'utf8')), done = { ...(p.done || {}), ...(p.approved || {}) };
  const road = Array.isArray(p.road) && p.road.length ? p.road : ORDER;
  const stage = p.working?.stage && !/^watchdog/.test(p.working.stage) ? p.working.stage : road.find(k => !done[k]) || 'done';
  const tokens = Object.values(p.tokens || {}).reduce((n, s) => n + (s.fresh || 0), 0);
  return { title: p.title || path.basename(d), stage, tokens };
}
const HOME = () => process.env.ODYSSEUS_BRAIN || path.join(os.homedir(), '.odysseus');
// the end of the chat's log: when the last reply was, how big the chat is, and whether its cache lives five minutes or an hour
export function cache(log, now = Date.now()) {
  if (!log || !fs.existsSync(log)) return null;
  const size = fs.statSync(log).size, n = Math.min(size, 1 << 18), b = Buffer.alloc(n), fd = fs.openSync(log, 'r'); try { fs.readSync(fd, b, 0, n, size - n) } finally { fs.closeSync(fd) }
  for (const l of b.toString('utf8').split('\n').reverse()) { if (!l.includes('"usage"') || l.includes('"isSidechain":true')) continue; let j; try { j = JSON.parse(l) } catch { continue } const u = j.message?.usage, ts = Date.parse(j.timestamp || ''); if (!u || !ts) continue;
    const hour = (u.cache_creation?.ephemeral_1h_input_tokens || 0) > 0 || (!(u.cache_creation_input_tokens > 0) && b.includes('"ephemeral_1h_input_tokens":') && /"ephemeral_1h_input_tokens":[1-9]/.test(b.toString('utf8')));
    return { left: ts + (hour ? 3600e3 : 300e3) - now, size: (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0), ttl: hour ? 60 : 5 } }
  return null;
}
export const cacheWord = c => !c || c.size < 20000 ? '' : c.left <= 0 ? `cache gone: the next message pays for ${k(c.size)} again, or start fresh from card.md` : c.left < c.ttl * 60000 * .25 ? `CACHE ENDS IN ${Math.max(1, Math.round(c.left / 60000))} MIN` : `cache ${Math.round(c.left / 60000)} min left`;
// the plan's limits as Claude Code hands them to a status line; kept in the brain so tokens.mjs limits can say them too
export function limits(input, now = Date.now()) {
  const R = input?.rate_limits, out = { at: now }, words = []; if (!R) return { words, out: null };
  for (const [w, name, span] of [['five_hour', '5h', 5 * 3600e3], ['seven_day', 'week', 7 * 864e5]]) { const x = R[w]; if (!x || typeof x.used_percentage !== 'number') continue; const resets = typeof x.resets_at === 'number' ? x.resets_at * (x.resets_at < 1e12 ? 1000 : 1) : Date.parse(x.resets_at) || null, gone = resets ? 1 - (resets - now) / span : null; out[w] = { used: x.used_percentage, resets }; words.push(`${name} ${Math.round(x.used_percentage)}%${gone !== null && x.used_percentage > 100 * gone + 5 ? ' fast' : ''}`) }
  return { words, out: words.length ? out : null };
}
const k = n => n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'k' : String(n);
export function line(input) {
  const tail = []; try { const l = limits(input); tail.push(...l.words); if (l.out) { fs.mkdirSync(HOME(), { recursive: true }); fs.writeFileSync(path.join(HOME(), 'limits.json'), JSON.stringify(l.out)) } } catch {}
  try { const c = cacheWord(cache(input?.transcript_path)); if (c) tail.push(c) } catch {}
  const d = find(input?.cwd || input?.workspace?.current_dir || process.cwd()); if (!d) return ['Odysseus', ...tail].join(' | ');
  const w = where(d), parts = ['Odysseus', w.title, 'stage ' + w.stage];
  try { const g = JSON.parse(fs.readFileSync(path.join(process.env.ODYSSEUS_BRAIN || path.join(os.homedir(), '.odysseus'), 'progress.json'), 'utf8')); if (Date.now() - g.at < 120000) parts.push(`render ${g.files}${g.done ? '/' + g.done : ' files'}`) } catch {}
  if (w.tokens) parts.push(k(w.tokens) + ' tokens');
  return [...parts, ...tail].join(' | ');
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  if (process.argv[2] === 'setup') {
    const me = fileURLToPath(import.meta.url).replace(/\\/g, '/');
    console.log(`To show Odysseus's line under the chat, add this to your Claude Code settings (~/.claude/settings.json), only if you say yes:\n\n  "statusLine": { "type": "command", "command": "node \\"${me}\\"", "refreshInterval": 30 }\n\nNothing was changed. Remove the line to turn it off. refreshInterval redraws it every 30 seconds, so the cache clock moves while the chat is idle; an older app ignores it.`);
    process.exit(0);
  }
  let input = {}; try { input = JSON.parse(fs.readFileSync(0, 'utf8') || '{}') } catch {}
  try { console.log(line(input)) } catch { console.log('Odysseus') }
}
