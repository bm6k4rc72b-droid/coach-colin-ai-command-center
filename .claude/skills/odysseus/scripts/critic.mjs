#!/usr/bin/env node
// The critic: the 28th agent, the early-screening critic who sits after the studio executive. The executive counts sins; the critic
// watches as a working critic would (the way Roger Ebert reviewed: for the viewer, with the film's own moments as evidence) and
// says whether it is worth a stranger's time. It is also the blind second opinion the watchdog needs before a cut, a finish or a
// package is approved: another model, or a person, who has read nothing else about the project.
//   node scripts/critic.mjs brief <stage> <folder>                 the blind brief (watchdog/<stage>-second.md) and the 1-per-second sheet it reviews from
//   node scripts/critic.mjs run <stage> <folder> [--with codex|claude] [--model <name>]
//       runs the brief through another model non-interactively (codex exec with the sheets as images, or claude -p reading them),
//       writes its review into watchdog/<stage>-second.md with its SECOND VERDICT and a Signed line. Exit 2 when it disagrees.
//       The model is the one the maker pinned (critic.mjs pin), found at the same path; none, or another one, is a fail (exit 2).
//       Each run is recorded in watchdog/<stage>-critic-run.json (the binary, its version, the model's own session id, the page's and
//       the film's hash). The watchdog counts it only when the model's host kept that session and the review is in it (F8): a
//       hand-written "Signed:" line, a record with no session behind it, or a page edited after the run does not pass.
//   node scripts/critic.mjs pin <codex|claude> --maker-said "<their words>"   the maker's choice of critic, by its full path
//   node scripts/critic.mjs read <stage> <folder>                    the verdict and the review as written
import './oops.js'; // plain-English errors
import { label } from './drawtext.mjs';
import { needYes, sha, PINNED } from './makersaid.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const [cmd, ...rest] = process.argv.slice(2), o = {}, pos = [];
for (let i = 0; i < rest.length; i++) if (rest[i].startsWith('--')) o[rest[i].slice(2)] = rest[i + 1] === undefined || rest[i + 1].startsWith('--') ? true : rest[++i]; else pos.push(rest[i]);
const usage = () => { console.log('node scripts/critic.mjs brief <stage> <folder> | run <stage> <folder> [--with codex|claude] [--model m] | read <stage> <folder> | pin <codex|claude> --maker-said "<words>"'); process.exit(1); };
const k = pos[0]; if (!cmd || !k) usage();
// the critic's binary: its real path (an npm shim on Windows is codex.cmd), pinned once by the maker so a look-alike earlier on the PATH is not it
const exe = c => { const w = (spawnSync(process.platform === 'win32' ? 'where' : 'which', [c], { encoding: 'utf8' }).stdout || '').split(/\r?\n/).map(x => x.trim()).filter(Boolean); const x = (process.platform === 'win32' && w.find(x => /\.(cmd|exe|bat)$/i.test(x))) || w[0]; try { return x && fs.realpathSync(x); } catch { return x || null; } };
const PIN = path.join(PINNED, 'critic-pin.json'), pins = () => { try { return JSON.parse(fs.readFileSync(PIN, 'utf8')); } catch { return {}; } };
if (cmd === 'pin') {
  if (!['codex', 'claude'].includes(k)) usage(); const x = exe(k); if (!x) { console.error(`${k} is not on the PATH.`); process.exit(2); }
  const yes = needYes(o['maker-said'], `The critic is ${k} at ${x}. Pinning it needs the maker's yes.`, { since: Date.now() - 36e5 });
  fs.mkdirSync(PINNED, { recursive: true }); fs.writeFileSync(PIN, JSON.stringify({ ...pins(), [k]: { path: x, sha: sha(x), at: new Date().toISOString(), said: yes.said } }, null, 2) + '\n');
  console.log(`Pinned: the critic is ${k} at ${x}.`); process.exit(0);
}
const find = d => { let x = path.resolve(d || '.'); for (let i = 0; i < 4; i++) { if (fs.existsSync(path.join(x, 'project.json'))) return x; const up = path.dirname(x); if (up === x) break; x = up; } console.error('No project.json in ' + path.resolve(d || '.')); process.exit(1); };
const d = find(pos[1]), wd = path.join(d, 'watchdog'), sf = path.join(wd, `${k}-second.md`); fs.mkdirSync(wd, { recursive: true });
const VIDEO = /\.(mp4|mov|mkv|webm)$/i;
const newest = (sub) => { const p = path.join(d, sub); if (!fs.existsSync(p)) return null; return fs.readdirSync(p).filter(f => VIDEO.test(f) && !/thumb|cover/i.test(f)).map(f => path.join(p, f)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0] || null; };
const film = k === 'edit' ? newest('edit') : newest('out');
const pj = JSON.parse(fs.readFileSync(path.join(d, 'project.json'), 'utf8'));

// the frame sheet a critic reads from when it cannot play the file: one frame a second, 8 across
function sheet() {
  if (!film) return null;
  const out = path.join(wd, `${k}-critic-sheet.jpg`);
  const dur = +(spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', film], { encoding: 'utf8' }).stdout || 0) || 30;
  const n = Math.min(120, Math.ceil(dur)), step = dur / n;
  spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', film, '-vf', `fps=1/${step.toFixed(4)},scale=240:-2${label(`drawtext=text='%{pts\\:hms}':x=4:y=4:fontsize=14:fontcolor=white:box=1:boxcolor=black@0.6`)},tile=8x${Math.ceil(n / 8)}`, '-frames:v', '1', '-q:v', '4', out]);
  if (!fs.existsSync(out)) spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', film, '-vf', `fps=1/${step.toFixed(4)},scale=240:-2,tile=8x${Math.ceil(n / 8)}`, '-frames:v', '1', '-q:v', '4', out]); // no font for the timecodes
  return fs.existsSync(out) ? out : null;
}

function brief() {
  const sh = sheet(), cinema = path.join(wd, `${k}-cinema.jpg`), script = path.join(d, 'script.txt');
  const L = [`# Second opinion: the critic on the ${k} stage`, '',
    'You are the critic at the early screening. You have not read the brief, the plan or the executive\'s notes, and you should not: the point is a viewer who owes this project nothing. You review as a working critic reviews, for the person deciding whether to spend their time: what the film is trying to do, whether it does it, where exactly it works and where exactly it fails, with the film\'s own moments as your evidence (timecodes). Plain words, no jargon, no praise without a moment to point at.', '',
    `What it is: ${pj.title || '(untitled)'}, made for ${pj.for || 'the web'}, ${pj.shape || ''}, about ${pj.seconds || '?'} seconds.`,
    film ? `The file: ${film}` : `No video file for this stage yet; review the files the stage handed in (watchdog/${k}.md names them).`,
    sh ? `One frame a second, in order, with timecodes: ${sh}` : '', fs.existsSync(cinema) ? `Every frame the scanner flagged, with its neighbours: ${cinema}` : '',
    fs.existsSync(script) ? `The words (read them after the pictures, not before): ${script}` : '', '',
    '## Write the review', '- The one line: what this is and who it is for, as you would tell a friend.', '- Stars out of four, and the sentence that justifies them.', '- What works: two or three moments, each with its timecode and why it lands.', '- What fails: every moment that would make a viewer swipe, say "AI" or stop trusting it; timecode, what you saw, what fixed looks like.', '- The frame that gives it away: the one timecode where it looks like every other video of its kind.', '- Would you watch the next one from this maker? Yes or no, and why.', '',
    '## Then the verdict', 'Agree means: with the fails above fixed or accepted, this may go to the maker. Disagree means: it goes back first. End with exactly one line that starts "SECOND VERDICT: " followed by agree or disagree, then a line "Signed: " with who you are (the model or the person).', '', '## Notes', '', 'SECOND VERDICT: pending', ''];
  fs.writeFileSync(sf, L.filter(x => x !== '' || true).join('\n'));
  return { sh, cinema: fs.existsSync(cinema) ? cinema : null, script: fs.existsSync(script) ? script : null };
}

if (cmd === 'brief') { const b = brief(); console.log(`Critic's brief written: ${sf}${b.sh ? '\nFrame sheet: ' + b.sh : ''}\nGive it to a reviewer who has seen nothing else, or run it through another model: node scripts/critic.mjs run ${k} ${d} --with codex`); process.exit(0); }

if (cmd === 'run') {
  const b = brief(), text = fs.readFileSync(sf, 'utf8').split('## Notes')[0];
  const P = pins(), want = o.with && o.with !== true ? String(o.with) : ['codex', 'claude'].find(c => P[c] && exe(c)) || ['codex', 'claude'].find(c => exe(c)) || null;
  if (!want) { console.error('No critic: neither codex nor claude is on the PATH, so the second opinion fails. Give the brief to a person the maker names instead: ' + sf); process.exit(2); }
  const bin = exe(want); if (!bin) { console.error(`No critic: ${want} is not on the PATH, so the second opinion fails.`); process.exit(2); }
  if (!P[want]) { console.error(`The critic is not pinned: show the maker "${want} at ${bin}" and, on their yes, node scripts/critic.mjs pin ${want} --maker-said "<their words>". Until then the second opinion fails.`); process.exit(2); }
  if (path.resolve(P[want].path).toLowerCase() !== path.resolve(bin).toLowerCase()) { console.error(`The ${want} on the PATH (${bin}) is not the one the maker pinned (${P[want].path}), so it does not count. If they installed a new one, they pin it again.`); process.exit(2); }
  const version = ((spawnSync(/\.(cmd|bat)$/i.test(bin) ? 'cmd.exe' : bin, /\.(cmd|bat)$/i.test(bin) ? ['/d', '/c', bin, '--version'] : ['--version'], { encoding: 'utf8', timeout: 30000 }).stdout) || '').trim().split('\n')[0];
  const images = [b.sh, b.cinema].filter(Boolean), tmpOut = path.join(wd, `.${k}-second.out`);
  const prompt = text + '\n\nRead the images given to you (the frame sheets) and, if you can open files, the script named above. Then write the review and the verdict exactly in the form asked. Do not run commands, do not edit any file, do not look for anything else about this project.';
  let r, who, session = null;
  // the pinned path, and the prompt on stdin: no quoting through a shell
  const sp = (c, args, input) => { const x = bin, opt = { encoding: 'utf8', input, timeout: 600000, maxBuffer: 1 << 26, cwd: wd }; return /\.(cmd|bat)$/i.test(x) ? spawnSync('cmd.exe', ['/d', '/c', x, ...args], opt) : spawnSync(x, args, opt); };
  if (want === 'codex') {
    r = sp('codex', ['exec', '--json', '--skip-git-repo-check', '-s', 'read-only', '-C', wd, '-o', tmpOut, ...(o.model && o.model !== true ? ['-m', String(o.model)] : []), ...images.flatMap(i => ['-i', i]), '-'], prompt); who = 'codex' + (o.model && o.model !== true ? ' ' + o.model : '');
    for (const l of String(r.stdout || '').split('\n')) { try { const e = JSON.parse(l); session = session || e.thread_id || e.session_id || (e.payload && e.payload.id) || null; } catch {} } r.stdout = '';
  } else {
    // run inside watchdog/ so the sheets are in its folder; the Read tool alone, nothing else of the project (--add-dir loads too much and fails)
    r = sp('claude', ['-p', '--output-format', 'json', '--allowedTools', 'Read',...(o.model && o.model !== true ? ['--model', String(o.model)] : [])], prompt + (images.length ? '\nThe frame sheets to open with the Read tool, in this folder: ' + images.map(i => path.basename(i)).join(', ') : '')); who = 'claude' + (o.model && o.model !== true ? ' ' + o.model : '');
    try { const j = JSON.parse(r.stdout || '{}'); session = j.session_id || null; r.stdout = String(j.result || ''); } catch {}
  }
  let out = (fs.existsSync(tmpOut) ? fs.readFileSync(tmpOut, 'utf8') : '') || (r.stdout || ''); fs.rmSync(tmpOut, { force: true });
  if (r.error || (r.status && !out.trim())) { console.error(`${want} did not run: ${r.error ? r.error.message : (r.stderr || '').trim().slice(-300)}`); process.exit(1); }
  const all = [...out.matchAll(/SECOND VERDICT:\s*(agree|disagree)/gi)], m = all[all.length - 1]; // the last one is the verdict; an earlier one is the model quoting the brief
  if (!m) { fs.appendFileSync(sf, `\n## What ${who} wrote (no verdict line, so nothing is signed)\n${out.trim()}\n`); console.error(`${who} gave no SECOND VERDICT line; its text is saved in ${sf}. Run again, or have a person give the verdict.`); process.exit(1); }
  const review = out.trim().replace(/^\s*SECOND VERDICT:.*$/gim, '').replace(/^\s*Signed:.*$/gim, '').trim();
  const page = fs.readFileSync(sf, 'utf8').replace(/## Notes[\s\S]*$/, `## Notes\n\n${review}\n\nSECOND VERDICT: ${m[1].toLowerCase()}\nSigned: ${who} (critic.mjs run, ${new Date().toISOString().slice(0, 16).replace('T', ' ')})\n`);
  fs.writeFileSync(sf, page);
  fs.writeFileSync(path.join(wd, `${k}-critic-run.json`), JSON.stringify({ at: new Date().toISOString(), stage: k, tool: want, who, binary: bin, binarySha: sha(bin), version, session, verdict: m[1].toLowerCase(), review: review.slice(0, 600), page: sha(sf), film: film ? sha(film) : null }, null, 2) + '\n');
  if (!session) console.error(`${who} gave no session id, so its host's log cannot vouch for this review: the watchdog will not count it.`);
  console.log(`The critic (${who}) says: SECOND VERDICT: ${m[1].toLowerCase()}. Review in ${sf}.`);
  process.exit(m[1].toLowerCase() === 'agree' ? 0 : 2);
}

if (cmd === 'read') {
  if (!fs.existsSync(sf)) { console.log(`No second opinion yet for ${k}: node scripts/critic.mjs brief ${k} ${d}`); process.exit(2); }
  const t = fs.readFileSync(sf, 'utf8'), vs = [...t.matchAll(/^SECOND VERDICT:\s*(\w+)/gm)], v = vs.length ? vs[vs.length - 1][1] : 'pending';
  console.log(t.split('## Notes').slice(1).join('\n').trim() || '(nothing written yet)'); console.log(`\nVerdict: ${v}`); process.exit(v === 'agree' ? 0 : 2);
}
usage();
