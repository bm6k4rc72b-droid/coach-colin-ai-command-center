#!/usr/bin/env node
// Plain words answered without the model: the plugin's UserPromptSubmit hook (plugin/hooks/hooks.json). When the whole message is one of the
// short commands below, the script behind it runs, its answer is shown, and no model reply is paid for. Any other message passes untouched.
//   ody status | ody next | ody notes | ody spend | ody tokens | ody render | ody commands      ("odysseus" works in place of "ody")
//   node scripts/quick.mjs "ody status" [folder]       the same by hand
//   node scripts/quick.mjs test
// Reads only. In a folder that is not an Odysseus project the message goes to the model as always. ODYSSEUS_QUICK=off turns it off.
// Ideas only, our own code: oanhduong/token-ninja (MIT), plain commands answered on the machine.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { find } from './hud.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const CMDS = {
  status: ['every stage: done, started or to do', d => ['project.mjs', 'status', d]], next: ['the next stage and what it needs', d => ['project.mjs', 'next', d]],
  notes: ['the open review notes', d => ['notes.mjs', d]], spend: ['what was spent, and the caps', d => ['spend.mjs', d]], tokens: ['tokens by stage', d => ['tokens.mjs', 'report', d]],
  render: ['how far the render is', null], commands: ['this list', null],
};
export const wordOf = prompt => { const m = /^\s*\/?(?:ody|odysseus)[\s:,]+(\w+)\s*[.?!]?\s*$/i.exec(String(prompt)); return m && Object.hasOwn(CMDS, m[1].toLowerCase()) ? m[1].toLowerCase() : null };
function render() {
  let g = null; try { g = JSON.parse(fs.readFileSync(path.join(process.env.ODYSSEUS_BRAIN || path.join(os.homedir(), '.odysseus'), 'progress.json'), 'utf8')) } catch {}
  if (!g) return 'No render has reported here (watch.mjs reports one).'; const ago = Math.round((Date.now() - g.at) / 60000);
  return `Render: ${g.files}${g.done ? ` of ${g.done}` : ''} files${g.done ? ` (${Math.round(100 * g.files / g.done)}%)` : ''}, last seen ${ago < 1 ? 'under a minute' : ago + ' min'} ago${ago > 5 ? ': it finished or stopped' : ''}.`;
}
// the answer, or null when the model should have the message
export function answer(prompt, cwd) {
  const w = wordOf(prompt); if (!w) return null;
  if (w === 'commands') return 'Answered here, with no model reply:\n' + Object.entries(CMDS).map(([k, [what]]) => `  ody ${k.padEnd(9)} ${what}`).join('\n');
  if (w === 'render') return render();
  const d = find(cwd); if (!d) return null;
  const r = spawnSync(process.execPath, [path.join(here, CMDS[w][1](d)[0]), ...CMDS[w][1](d).slice(1)], { cwd: d, encoding: 'utf8', timeout: 12000 }), t = (r.stdout || '').trim();
  return r.error || !t || (r.status && r.status !== 2) ? null : t.split('\n').slice(0, 60).join('\n'); // a script that failed: the model takes over
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const a = process.argv.slice(2);
  if (a[0] === '--hook') {
    try { if (String(process.env.ODYSSEUS_QUICK || '').toLowerCase() !== 'off') { const i = JSON.parse(fs.readFileSync(0, 'utf8')), t = answer(i.prompt, i.cwd || process.cwd()); if (t) process.stdout.write(JSON.stringify({ decision: 'block', reason: `${t}\n\n(Answered on this computer, no tokens used. ODYSSEUS_QUICK=off turns this off.)` })) } } catch {}
    process.exit(0);
  }
  if (a[0] === 'test') {
    const T = (c, m) => { if (!c) { console.error('FAIL quick: ' + m); process.exit(1) } }, d = fs.mkdtempSync(path.join(os.tmpdir(), 'quick ')), me = fileURLToPath(import.meta.url);
    try {
      const film = path.join(d, 'film'); fs.mkdirSync(film); fs.writeFileSync(path.join(film, 'project.json'), JSON.stringify({ title: 'film', done: {}, notes: [{ n: 1, at: 42, note: '0:42 the map moves too fast', by: 'maker' }] }));
      const hook = (prompt, cwd = film, env = {}) => { const r = spawnSync(process.execPath, [me, '--hook'], { input: JSON.stringify({ prompt, cwd }), encoding: 'utf8', env: { ...process.env, ODYSSEUS_QUICK: '', ODYSSEUS_BRAIN: d, ...env } }); return r.status === 0 ? r.stdout : 'exit ' + r.status };
      const n = hook('ody notes'); T(JSON.parse(n).decision === 'block' && /the map moves too fast/.test(n), 'the open notes are answered here: ' + n.slice(0, 200));
      for (const p of ['ody notes about the map please', 'ody', 'what is the status', 'odyssey status', 'ody make a short', 'ody constructor', 'status']) T(hook(p) === '', 'left to the model: ' + p);
      T(hook('ody status', d) === '', 'outside a project it goes to the model'); T(hook('ody notes', film, { ODYSSEUS_QUICK: 'off' }) === '', 'off means off');
      fs.writeFileSync(path.join(d, 'progress.json'), JSON.stringify({ at: Date.now(), files: 180, done: 720 })); T(/180 of 720 files \(25%\)/.test(hook('Odysseus render?')), 'the render is read from the watcher');
      T(/ody next/.test(hook('ody commands')), 'the list');
    } finally { fs.rmSync(d, { recursive: true, force: true }) }
    console.log('quick self-test: ok'); process.exit(0);
  }
  if (!a[0]) { console.error('node scripts/quick.mjs "ody status" [folder] | test'); process.exit(1) }
  console.log(answer(a[0], path.resolve(a[1] || '.')) ?? 'Not answered here: that message goes to the model. (ody commands lists the ones that are.)');
}
