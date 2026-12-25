#!/usr/bin/env node
// The write gate: the plugin's PostToolUse hook (plugin/hooks/hooks.json). When a file of an Odysseus project is written or edited, the
// quick check that belongs to that file runs by itself, and what it refuses goes straight back to the agent, so a check is never missed
// because nobody called it. It stops nothing and says nothing when the check passes; the hand-in gate (agents.mjs gate) still has the last word.
//   node scripts/writegate.mjs <file>       the same check by hand
//   node scripts/writegate.mjs --list       which file gets which check
//   node scripts/writegate.mjs test
// Only text checks that finish in seconds. ODYSSEUS_WRITEGATE=off turns it off. A fault in the hook never stops the work.
// Ideas only, our own code: BULDEE/ai-craftsman-superpowers (Apache-2.0), quality gates run from a hook on every write.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { find } from './hud.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
// [file inside the project, what is checked, [script, arguments]...]; a check refuses with exit 2
const GATES = [
  [/^script\.txt$/i, 'the script: no AI-sounding lines, the story rules', f => [['humanize.mjs', 'check', f], ['script.mjs', '--check', f, '--story']]],
  [/(^|\/)pins\.md$/i, 'the pins: every state filled, one camera move a shot', f => [['pins.mjs', 'check', f]]],
  [/(^|\/)continuity\.md$/i, 'the continuity ledger', f => [['continuity.mjs', 'check', f]]],
  [/(^|\/)voice-direction\.md$/i, 'the voice direction', f => [['direct.mjs', 'check', f]]],
  [/^facts\.md$/i, 'the fact sheet', f => [['facts.mjs', '--check', f]]],
  [/(^|\/)[^/]*prompts?[^/]*\.txt$/i, 'the video prompts: hype words, several actions in one clip', f => [['make.mjs', '--lint', f]]],
  [/^(?!out\/|watchdog\/|board\/|progress\.html)[^.].*\.(html|css|jsx|tsx)$/i, 'a code film: the default AI look', f => [['slopcheck.mjs', f]]],
];
export function gateFor(file) {
  const d = find(path.dirname(path.resolve(file))); if (!d) return null;
  const rel = path.relative(d, path.resolve(file)).replace(/\\/g, '/'); if (/(^|\/)(node_modules|old|\.\w+)\//i.test(rel)) return null;
  const g = GATES.find(([re]) => re.test(rel)); return g ? { project: d, rel, what: g[1], cmds: g[2](path.resolve(file)) } : null;
}
export function check(file, ms = 25000) {
  const g = gateFor(file); if (!g || !fs.existsSync(file)) return null; const t0 = Date.now(), bad = [];
  for (const [script, ...args] of g.cmds) {
    const left = ms - (Date.now() - t0); if (left < 1000) break;
    const r = spawnSync(process.execPath, [path.join(here, script), ...args], { cwd: g.project, encoding: 'utf8', timeout: left }); if (r.status !== 2) continue; // only a refusal: a check that could not run is the gate's to say
    bad.push(`${script} ${args[0].startsWith('-') || /^\w+$/.test(args[0]) ? args[0] + ' ' : ''}${g.rel}:\n` + ((r.stdout || '') + (r.stderr || '')).trim().split(/\r?\n/).filter(l => l.trim()).slice(0, 14).map(l => '  ' + l.slice(0, 220)).join('\n'));
  }
  return { ...g, bad };
}
const say = r => `Odysseus checked ${r.rel} as it was written (${r.what}) and refuses it:\n${r.bad.join('\n')}\nFix it now: the hand-in runs the same check.`;

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const a = process.argv[2];
  if (a === '--hook') {
    try {
      const inp = JSON.parse(fs.readFileSync(0, 'utf8')), f = inp.tool_input?.file_path || inp.tool_input?.notebook_path;
      if (f && String(process.env.ODYSSEUS_WRITEGATE || '').toLowerCase() !== 'off' && gateFor(f)) {
        // the same refusal is said once: a file saved again unchanged, or saved while others are fixed, is not repeated
        const stamp = path.join(os.tmpdir(), 'odysseus-writegate.json'), id = crypto.createHash('sha1').update(path.resolve(f) + '\0' + (inp.session_id || '') + '\0').update(fs.readFileSync(f)).digest('hex'); let seen = []; try { seen = JSON.parse(fs.readFileSync(stamp, 'utf8')) } catch {}
        if (!seen.includes(id)) { const r = check(f); fs.writeFileSync(stamp, JSON.stringify([...seen.slice(-200), id])); if (r?.bad.length) process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: say(r) } })) }
      }
    } catch {}
    process.exit(0);
  }
  if (a === '--list') { console.log(GATES.map(([re, what, c]) => `${re.source.replace(/\\/g, '')}\n    ${what} (${c('file').map(x => x[0]).join(', ')})`).join('\n')); process.exit(0) }
  if (a === 'test') {
    const T = (c, m) => { if (!c) { console.error('FAIL writegate: ' + m); process.exit(1) } }, d = fs.mkdtempSync(path.join(os.tmpdir(), 'write gate ')), p = path.join(d, 'film'), w = (f, t) => { fs.mkdirSync(path.dirname(path.join(p, f)), { recursive: true }); fs.writeFileSync(path.join(p, f), t); return path.join(p, f) };
    try {
      w('project.json', '{"title":"film","done":{}}'); const bad = w('script.txt', 'HEAR: It is not just a storm, it is a journey, a testament to the tapestry of the sea.\nHEAR: Let us delve into the breathtaking, ever-evolving landscape of adventure.\n');
      const me = fileURLToPath(import.meta.url), hook = (f, env = {}, sid = 's1') => { const r = spawnSync(process.execPath, [me, '--hook'], { input: JSON.stringify({ tool_name: 'Write', session_id: sid + d, tool_input: { file_path: f } }), encoding: 'utf8', env: { ...process.env, ODYSSEUS_WRITEGATE: '', ...env } }); return r.status === 0 ? r.stdout : 'exit ' + r.status };
      const h = hook(bad); T(/"hookEventName":"PostToolUse"/.test(h) && /humanize\.mjs/.test(h) && /script\.txt/.test(h), 'an AI-sounding script is refused as it is written: ' + h.slice(0, 200));
      T(hook(bad) === '', 'the same refusal is said once'); T(hook(bad, { ODYSSEUS_WRITEGATE: 'off' }, 's2') === '', 'off means off');
      T(gateFor(w('make/film.html', '<b>x</b>'))?.cmds[0][0] === 'slopcheck.mjs' && gateFor(w('board/pins.md', 'x'))?.cmds[0][0] === 'pins.mjs', 'each file gets its own check');
      T(!gateFor(w('notes.md', 'x')) && !gateFor(w('out/page.html', 'x')) && !gateFor(w('Old/script.txt', 'x')) && !gateFor(w('node_modules/a/film.html', 'x')), 'other files are left alone');
      const lone = path.join(d, 'script.txt'); fs.writeFileSync(lone, fs.readFileSync(bad)); T(!gateFor(lone) && hook(lone, {}, 's3') === '', 'a script outside an Odysseus project is left alone');
      T(hook(path.join(p, 'gone', 'script.txt'), {}, 's4') === '', 'a file that is not there says nothing');
    } finally { fs.rmSync(d, { recursive: true, force: true }) }
    console.log('writegate self-test: ok'); process.exit(0);
  }
  if (!a) { console.error('node scripts/writegate.mjs <file of a project> | --list | test'); process.exit(1) }
  const r = check(a); console.log(!r ? 'No quick check belongs to this file (node scripts/writegate.mjs --list).' : r.bad.length ? say(r) : `Fine: ${r.what}.`); process.exit(r?.bad.length ? 2 : 0);
}
