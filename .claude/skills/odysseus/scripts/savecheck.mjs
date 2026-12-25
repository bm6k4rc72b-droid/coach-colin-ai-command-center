#!/usr/bin/env node
// A script, caption, title or description is read for AI-sounding lines and filler the moment it is saved in a project, not only when
// somebody remembers to run the check. Run by the plugin's PostToolUse hook (plugin/hooks/hooks.json) after every Write or Edit.
// It never blocks and never changes the file: when humanize.mjs would refuse the text, the agent is told which lines, once per version.
//   node scripts/savecheck.mjs script.txt     the same, by hand
//   node scripts/savecheck.mjs test
// Only inside an Odysseus project (a project.json beside it or above), only script.txt, title, description, captions, voiceover and post
// files, silent when they are clean. ODYSSEUS_SAVECHECK=off turns it off. Anything it cannot read is left alone.
// Ideas from sloptrim (Apache-2.0), habit-hooks and probity (MIT): the rule runs by itself where the text is written. Written fresh.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), OURS = /^(script|voiceover|vo|narration|title|titles|description|captions?|package|post|posts)([-_.]\w+)?\.(txt|md|srt|vtt)$/i;
export function inProject(f) { for (let d = path.dirname(path.resolve(f)), i = 0; i < 4; i++) { const p = path.join(d, 'project.json'); if (fs.existsSync(p)) { try { const j = JSON.parse(fs.readFileSync(p, 'utf8')); return j.title && j.done ? d : '' } catch { return '' } } const up = path.dirname(d); if (up === d) break; d = up } return '' }
export function look(f) {
  if (!f || !OURS.test(path.basename(f)) || /approved/i.test(f) || !fs.existsSync(f)) return ''; const d = inProject(f); if (!d) return '';
  const r = spawnSync(process.execPath, [path.join(HERE, 'humanize.mjs'), 'check', f], { encoding: 'utf8', timeout: 15000 }); if (r.status !== 2) return '';
  const L = r.stdout.split('\n').filter(l => l.startsWith('!')).slice(0, 6); return L.length ? `Odysseus read ${path.basename(f)} as it was saved. These lines sound machine-written or say nothing; rewrite each around its point before the hand-in (guides/humanize.md):\n${L.join('\n')}` : '';
}
function selfTest() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'ody-save-')), me = fileURLToPath(import.meta.url); let bad = 0; const T = (ok, n, got) => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : '\n     ' + String(got).slice(0, 400))) };
  try { const p = path.join(d, 'film'), brain = path.join(d, 'brain'), w = (f, t) => { fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); fs.writeFileSync(path.join(d, f), t); return path.join(d, f) }, hook = (f, env = {}) => { const r = spawnSync(process.execPath, [me, '--hook'], { input: JSON.stringify({ tool_name: 'Write', tool_input: { file_path: f } }), encoding: 'utf8', env: { ...process.env, ODYSSEUS_BRAIN: brain, ODYSSEUS_SAVECHECK: '', ...env } }); return { code: r.status, out: r.stdout, ctx: r.stdout ? JSON.parse(r.stdout).hookSpecificOutput.additionalContext : '' } };
    const slop = 'The tank burst.\nThat changed everything.\nIt was not just a flood, it was a testament to the enduring power of greed.\n', ok = 'The tank burst at noon on 15 January 1919.\nIt killed 21 people.\n'; w('film/project.json', '{"title":"The tank","done":{}}'); const s = w('film/script.txt', slop);
    let r = hook(s); T(r.code === 0 && /that changed everything/i.test(r.ctx) && /before the hand-in/.test(r.ctx), 'planted fault: filler in a saved script is named at once', r.out); T(!hook(s).out, 'the same version is not said twice', 0); w('film/script.txt', slop + 'More.\n'); T(!!hook(s).out, 'a new version is read again', 0);
    w('film/script.txt', ok); T(!hook(s).out, 'a clean script: silence', 0); T(!hook(w('elsewhere/script.txt', slop)).out && !hook(w('film/notes.md', slop)).out, 'outside a project, or another file: silence', 0); w('film/script.txt', slop + 'Again.\n'); T(!hook(s, { ODYSSEUS_SAVECHECK: 'off' }).out, 'the off switch works', 0);
    const junk = spawnSync(process.execPath, [me, '--hook'], { input: 'not json', encoding: 'utf8' }); T(junk.status === 0 && !junk.stdout && !junk.stderr, 'anything it cannot read is left alone', junk.stderr);
  } finally { fs.rmSync(d, { recursive: true, force: true }) }
  if (bad) { console.log(`savecheck self-test: ${bad} failed`); process.exit(1) } console.log('savecheck self-test: ok');
}
if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const a = process.argv[2];
  if (a === '--hook') {
    try { if (String(process.env.ODYSSEUS_SAVECHECK || '').toLowerCase() !== 'off') { const inp = JSON.parse(fs.readFileSync(0, 'utf8')), f = inp.tool_input?.file_path;
      if (f && OURS.test(path.basename(f)) && inProject(f)) { const t = look(f), brain = process.env.ODYSSEUS_BRAIN || path.join(os.homedir(), '.odysseus'), sf = path.join(brain, 'savecheck.json'), id = path.resolve(f), sha = crypto.createHash('sha1').update(fs.readFileSync(f)).digest('hex').slice(0, 16); let st = {}; try { st = JSON.parse(fs.readFileSync(sf, 'utf8')) } catch {}
        if (t && st[id] !== sha) { st[id] = sha; const keep = Object.entries(st).slice(-200); fs.mkdirSync(brain, { recursive: true }); fs.writeFileSync(sf, JSON.stringify(Object.fromEntries(keep))); process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: t } })) } } } } catch {}
    process.exit(0);
  }
  if (a === 'test') selfTest(); else if (!a) { console.log('node scripts/savecheck.mjs script.txt | test'); process.exit(1) } else console.log(look(a) || 'Nothing to say: clean, not a text of a project, or not in one.');
}
