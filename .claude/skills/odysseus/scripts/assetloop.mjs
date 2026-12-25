#!/usr/bin/env node
// The steered asset loop: one 3D model (a robot, a prop, a character) built from concept art by a builder agent, scored by a fresh
// reviewer every round, steered by the maker at a few points. The mechanics that can be code live here; the method is guides/asset-loop.md.
//   node scripts/assetloop.mjs init <folder> --concept <sheet> [--cams 18] [--parts "head, chest plate, ..."]   the fixed cameras, saved once
//   node scripts/assetloop.mjs addcam <folder> <name> --yaw <deg> --pitch <deg>      a macro camera the maker asked for (every later round renders it)
//   node scripts/assetloop.mjs crop <folder> <camera> x,y,w,h                         where that camera's view sits on the concept sheet
//   node scripts/assetloop.mjs round <folder> <round> --builder <who> [--pass texture] registers a round; refuses renders that miss a camera,
//                                                                                    and a texture or wear pass with no world-logic note
//   node scripts/assetloop.mjs sheet <folder> <round>                                 every camera's render beside the concept from the same angle
//   node scripts/assetloop.mjs review <folder> <round> [--progress]                   the cold reviewer's brief (no history), or the progress brief (with it)
//   node scripts/assetloop.mjs review <folder> <round> --read [--progress]            reads the scores and the top fixes back; refuses the builder's own review
//   node scripts/assetloop.mjs take <folder> <round> --fixes 1,3,5                    the maker's pick of the fixes: the next builder brief carries only those
//   node scripts/assetloop.mjs accept <folder> <part> --round <r> [--box "cam:x,y,w,h cam2:x,y,w,h"]   or  --render <png> --cam <c> [--box x,y,w,h]
//                                                                                    the maker accepted a part: it is frozen from now on
//   node scripts/assetloop.mjs frozen <folder>                                        the frozen parts and the renders they were accepted on
//   node scripts/assetloop.mjs check <folder> <round> [--tolerance 4]                refuses a round that changed a frozen part (exit 2)
//   node scripts/assetloop.mjs paintover <folder> <png> --legend "red = forearm shell; blue = elbow cap; green = plane change" [--part <p>]
//   node scripts/assetloop.mjs wear-note <folder> --does "..." --been "..." --causes "rock dust -> faces toward the cutter; rubs -> shoulder pivots"
//   node scripts/assetloop.mjs wear-note <folder>                                     checks the note (exit 2 when missing or incomplete)
//   node scripts/assetloop.mjs scores <folder>                                        the score per round; STALL when it has not risen for 2 rounds
//   node scripts/assetloop.mjs --test                                                 self-test on tiny generated pictures (needs ffmpeg)
// Scores inform the next round; they never decide. The maker decides what is fine, what is frozen and when it is done.
import './oops.js'; // plain-English errors
import { label } from './drawtext.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), me = fileURLToPath(import.meta.url);
const argv = process.argv.slice(2), o = {}, pos = [];
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[++i]; else pos.push(argv[i]);
const [cmd, dirArg, ...more] = pos;
const fail = (...m) => { console.error(m.join('\n')); process.exit(2); };
const usage = () => { console.log('node scripts/assetloop.mjs init|addcam|crop|round|sheet|review|take|accept|frozen|check|paintover|wear-note|scores <folder> ... | --test (guides/asset-loop.md)'); process.exit(1); };
const str = v => (v === undefined || v === true ? '' : String(v)).trim();
const now = () => new Date().toISOString().slice(0, 16).replace('T', ' ');

// ---------- the fixed cameras: the same views every round, most useful first ----------
const VIEWS = [['hero', 30, 15], ['front', 0, 5], ['right', 270, 5], ['rear', 180, 5], ['left', 90, 5], ['front-3q-left', 45, 5], ['front-3q-right', 315, 5], ['rear-3q-left', 135, 5], ['rear-3q-right', 225, 5], ['top', 0, 89],
  ['high-front-left', 45, 35], ['high-front-right', 315, 35], ['high-rear-left', 135, 35], ['high-rear-right', 225, 35], ['low-front', 0, -20], ['low-left', 90, -20], ['low-rear', 180, -20], ['low-right', 270, -20]];
const camName = (i, v) => `c${String(i + 1).padStart(2, '0')}-${v}`;

const af = d => path.join(d, 'asset.json');
const load = d => { if (!d || !fs.existsSync(af(d))) fail(`No asset loop in ${d || '(no folder)'}: node scripts/assetloop.mjs init <folder> --concept <sheet> --cams 18`); return JSON.parse(fs.readFileSync(af(d), 'utf8')); };
const store = (d, A) => fs.writeFileSync(af(d), JSON.stringify(A, null, 1) + '\n');
const rdir = (d, r) => path.join(d, 'rounds', r);
const renderOf = (d, r, cam) => ['.png', '.jpg', '.jpeg'].map(e => path.join(rdir(d, r), cam + e)).find(f => fs.existsSync(f)) || null;
const box = s => { const v = String(s).split(',').map(Number); return v.length === 4 && v.every(n => Number.isFinite(n) && n >= 0) && v[2] > 0 && v[3] > 0 ? v : null; };

// every camera has its render in rounds/<round>/<camera>.png, or the round is refused
function coverage(d, A, r) {
  if (!fs.existsSync(rdir(d, r))) fail(`No renders for ${r}: the builder renders every camera to ${path.join(d, 'rounds', r)}/<camera>.png (cameras in ${af(d)}).`);
  const missing = A.cams.filter(c => !renderOf(d, r, c.name)).map(c => c.name);
  if (missing.length) fail(`Round ${r} does not cover every camera: ${missing.length} of ${A.cams.length} missing (${missing.join(', ')}).`, 'Every round renders the same fixed cameras, so rounds and the concept can be compared view by view. Render the missing ones, then run this again.');
}

// pictures: size, and one region shrunk to 48x48 RGB for a pixel difference (no image library needed)
const size = f => { const r = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', f], { encoding: 'utf8' }); const [w, h] = (r.stdout || '').trim().split(',').map(Number); if (!w || !h) fail(`Cannot read ${f} (is ffmpeg installed?)`); return [w, h]; };
const pixels = (f, b) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-i', f, '-vf', `${b ? `crop=${b[2]}:${b[3]}:${b[0]}:${b[1]},` : ''}scale=48:48:flags=area`, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: 1 << 20 }); if (r.status || !r.stdout || r.stdout.length < 48 * 48 * 3) fail(`Cannot read the region ${b ? b.join(',') : '(whole frame)'} of ${f}: ${String(r.stderr || '').trim().slice(0, 200)}`); return r.stdout; };
const diff = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length; }; // mean difference, 0 to 255

// Megamind (guides/megamind.md): a refusal waits in the tray as a fault; never blocks anything when the brain is missing or Node is old
async function tray(d, text) { try { const B = await import('./brain-store.js'); if (typeof B.sqliteOk === 'function' && !B.sqliteOk()) return; B.trayAdd(await B.open(), path.basename(path.resolve(d)), 'make', { t: 'fault', text, check: 'assetloop.mjs check', src: 'assetloop.mjs' }); } catch { } }

// the world-logic note: what the object does, where it has been, and wear placed by cause
const noteFile = d => path.join(d, 'wear-note.md');
function noteProblems(d) {
  if (!fs.existsSync(noteFile(d))) return ['no world-logic note: node scripts/assetloop.mjs wear-note <folder> --does "what it does" --been "where it has been" --causes "cause -> where the wear goes; ..."'];
  const t = fs.readFileSync(noteFile(d), 'utf8'), get = k => ((t.match(new RegExp(`^${k}:\\s*(.+)$`, 'mi')) || [])[1] || '').trim(), bad = [];
  if (get('Does').length < 8) bad.push('the note does not say what the object does (Does: ...)');
  if (get('Been').length < 8) bad.push('the note does not say where it has been and for how long (Been: ...)');
  const causes = [...t.matchAll(/^- (.+?)\s*->\s*(.+)$/gm)];
  if (causes.length < 2) bad.push('fewer than two causes with the place their wear goes (- cause -> where)');
  for (const c of causes) if (/\b(noise|random|everywhere|all over|uniform)\b/i.test(c[0])) bad.push(`"${c[0].slice(2)}" places wear by noise, not by a cause: say what made it and exactly where`);
  return bad;
}

// the review's set format, read from below the "## Review" line only
function parseReview(text) {
  const body = text.split(/^## Review\s*$/m)[1] || '', R = { reviewer: '', parts: {}, overall: null, fixes: [] };
  R.reviewer = ((body.match(/^Reviewer:\s*(.+)$/mi) || [])[1] || '').trim();
  for (const m of body.matchAll(/^PART\s+(.+?):\s*(\d+(?:\.\d+)?)\s*(?:\|\s*(.*))?$/gmi)) R.parts[m[1].trim().toLowerCase()] = { score: +m[2], note: (m[3] || '').trim() };
  const ov = body.match(/^OVERALL:\s*(\d+(?:\.\d+)?)/mi); if (ov) R.overall = +ov[1];
  for (const m of body.matchAll(/^FIX\s+(\d+):\s*(.+)$/gmi)) R.fixes.push({ n: +m[1], text: m[2].trim() });
  return R;
}

function briefHeader(A, d) {
  return [`The asset: ${A.name || path.basename(d)}. The concept: ${A.concept}.`, `The fixed cameras (${A.cams.length}), the same every round: ${A.cams.map(c => `${c.name} (yaw ${c.yaw}, pitch ${c.pitch})`).join(', ')}.`];
}
function checklist(A) {
  const L = [];
  if (A.paintovers?.length) { L.push('', '## The maker\'s paint-overs (part of your checklist)', 'In each drawing one colour is one mesh, and a green line is a change of plane. Check the model against every one: the right number of meshes, each plane change where the green line is.'); for (const p of A.paintovers) L.push(`- ${p.file}${p.part ? ' (' + p.part + ')' : ''}: ${p.legend}`); }
  const fr = Object.keys(A.frozen || {}); if (fr.length) L.push('', '## Accepted by the maker (frozen)', `These parts are done: ${fr.join(', ')}. Score them, but do not ask for changes to them; a fix that would change one is marked "owner-accepted" and left out of the top fixes.`);
  if (A.declined?.length) L.push('', '## Fixes the maker turned down', 'Do not ask for these again:', ...A.declined.map(x => '- ' + x));
  return L;
}

if (o.test) await selfTest();
else if (!cmd || !dirArg) usage();
const d = path.resolve(dirArg || '.');

if (cmd === 'init') {
  const concept = str(o.concept); if (!concept || !fs.existsSync(concept)) fail('Give the concept sheet: --concept <the turnaround or concept picture>. It is the bar every round is put beside.');
  if (fs.existsSync(af(d)) && !o.again) fail(`${af(d)} exists: the cameras are fixed once, so rounds stay comparable. Add a macro with addcam; start over only with --again.`);
  let cams;
  if (o['cams-file']) { cams = JSON.parse(fs.readFileSync(String(o['cams-file']), 'utf8')); if (!Array.isArray(cams) || cams.some(c => !c.name || !Number.isFinite(+c.yaw) || !Number.isFinite(+c.pitch))) fail('--cams-file holds a list of {"name", "yaw", "pitch"}.'); }
  else { const n = o.cams === undefined ? 18 : +o.cams; if (!(n >= 1 && n <= VIEWS.length)) fail(`--cams is 1 to ${VIEWS.length} (the article's set is 18); for other views give --cams-file, or add macros with addcam.`); cams = VIEWS.slice(0, n).map((v, i) => ({ name: camName(i, v[0]), yaw: v[1], pitch: v[2], concept: null })); }
  const parts = str(o.parts).split(/\s*,\s*/).filter(Boolean);
  fs.mkdirSync(path.join(d, 'rounds'), { recursive: true });
  const A = { name: str(o.name) || path.basename(d), concept: path.resolve(concept), made: now(), cams, parts, rounds: {}, frozen: {}, paintovers: [], declined: [] };
  store(d, A);
  console.log(`Asset loop: ${cams.length} fixed cameras saved in ${af(d)}${parts.length ? `, ${parts.length} parts named` : ' (name the parts the reviewer scores: init again with --again --parts, or edit "parts")'}. The builder renders every camera to rounds/<round>/<camera>.png each round. Mark where each view sits on the concept: node scripts/assetloop.mjs crop ${d} <camera> x,y,w,h`);
}
else if (cmd === 'addcam') {
  const A = load(d), name = more[0]; if (!name || !Number.isFinite(+o.yaw) || !Number.isFinite(+o.pitch)) fail('node scripts/assetloop.mjs addcam <folder> <name> --yaw <deg> --pitch <deg>');
  if (A.cams.some(c => c.name === name)) fail(`A camera called ${name} exists.`);
  A.cams.push({ name, yaw: +o.yaw, pitch: +o.pitch, concept: null, added: now() }); store(d, A);
  console.log(`Camera ${name} added: every round from now on renders it (${A.cams.length} cameras).`);
}
else if (cmd === 'crop') {
  const A = load(d), c = A.cams.find(x => x.name === more[0]), b = box(more[1] || ''); if (!c || !b) fail('node scripts/assetloop.mjs crop <folder> <camera> x,y,w,h (pixels on the concept sheet)');
  c.concept = b; store(d, A); console.log(`${c.name} sits at ${b.join(',')} on the concept sheet.`);
}
else if (cmd === 'round') {
  const A = load(d), r = more[0], who = str(o.builder); if (!r || !who) fail('node scripts/assetloop.mjs round <folder> <round> --builder <the builder agent\'s name> [--pass geometry|texture]');
  const pass = str(o.pass) || 'geometry';
  if (/texture|wear|paint|material/i.test(pass)) { const p = noteProblems(d); if (p.length) fail(`A ${pass} pass needs the world-logic note first:`, ...p.map(x => '- ' + x), 'Wear placed by noise looks like noise; wear placed by cause looks earned (guides/asset-loop.md, "The world-logic note").'); }
  coverage(d, A, r);
  const sizes = new Set(A.cams.map(c => size(renderOf(d, r, c.name)).join('x'))); if (sizes.size > 1) fail(`The renders of ${r} are not all one size (${[...sizes].join(', ')}): render every camera at the same size every round.`);
  A.rounds[r] = { ...(A.rounds[r] || {}), builder: who, pass, at: now(), size: [...sizes][0] }; store(d, A);
  console.log(`Round ${r} (${pass}) by ${who}: all ${A.cams.length} cameras rendered at ${[...sizes][0]}. Next: node scripts/assetloop.mjs check ${d} ${r}, then sheet and review.`);
}
else if (cmd === 'sheet') {
  const A = load(d), r = more[0]; if (!r) fail('node scripts/assetloop.mjs sheet <folder> <round>'); coverage(d, A, r);
  const pd = path.join(rdir(d, r), 'pairs'); fs.rmSync(pd, { recursive: true, force: true }); fs.mkdirSync(pd, { recursive: true });
  const fit = 'scale=320:320:force_original_aspect_ratio=decrease,pad=320:320:(ow-iw)/2:(oh-ih)/2:color=0x808080,setsar=1';
  A.cams.forEach((c, i) => {
    const out = path.join(pd, String(i + 1).padStart(3, '0') + '.png'), cc = c.concept;
    const second = cc ? ['-i', A.concept] : ['-f', 'lavfi', '-i', 'color=c=0x808080:s=320x320'];
    const fc = `[0:v]${fit}[a];[1:v]${cc ? `crop=${cc[2]}:${cc[3]}:${cc[0]}:${cc[1]},` : ''}${fit}[b];[a][b]hstack${label(`drawtext=text='${c.name}${cc ? '' : ' (no concept view)'}':x=6:y=6:fontsize=16:fontcolor=white:box=1:boxcolor=black@0.6`)}[v]`;
    const q = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', renderOf(d, r, c.name), ...second, '-filter_complex', fc, '-map', '[v]', '-frames:v', '1', out], { encoding: 'utf8' });
    if (q.status) fail(`Could not put ${c.name} beside the concept: ${(q.stderr || '').trim().slice(0, 200)}`);
  });
  const cols = Math.min(3, A.cams.length), rows = Math.ceil(A.cams.length / cols), out = path.join(rdir(d, r), 'sheet.jpg');
  const q = spawnSync('ffmpeg', ['-v', 'error', '-y', '-framerate', '1', '-i', path.join(pd, '%03d.png'), '-vf', `tile=${cols}x${rows}:padding=4:color=white`, '-frames:v', '1', '-q:v', '3', out], { encoding: 'utf8' });
  if (q.status) fail('Could not tile the sheet: ' + (q.stderr || '').trim().slice(0, 200));
  console.log(`Sheet: ${out} (each camera: our render left, the concept from the same angle right; ${A.cams.filter(c => !c.concept).length} cameras have no concept view). Show it to the maker; the reviewer gets it too.`);
}
else if (cmd === 'review') {
  const A = load(d), r = more[0]; if (!r) fail('node scripts/assetloop.mjs review <folder> <round> [--progress] [--read]'); coverage(d, A, r);
  const mode = o.progress ? 'progress' : 'cold', bf = path.join(d, 'reviews', `${r}-${mode}.md`);
  if (!A.rounds[r]?.builder) fail(`Round ${r} is not registered: node scripts/assetloop.mjs round ${d} ${r} --builder <who built it>. The builder's name is how its own review is refused.`);
  if (o.read) {
    if (!fs.existsSync(bf)) fail(`No ${mode} review for ${r}: node scripts/assetloop.mjs review ${d} ${r}${o.progress ? ' --progress' : ''}`);
    const R = parseReview(fs.readFileSync(bf, 'utf8')), bad = [], want = +(A.fixCount || 8);
    if (!R.reviewer || /^pending$/i.test(R.reviewer)) bad.push('no "Reviewer:" line naming who wrote it: the review is not written yet');
    else if (R.reviewer.toLowerCase() === String(A.rounds[r].builder).toLowerCase()) bad.push(`the review is signed by ${R.reviewer}, who built ${r}: a builder never scores its own round. Start a fresh reviewer.`);
    if (mode === 'cold' && R.reviewer) { const seen = Object.entries(A.rounds).filter(([k, v]) => k !== r && v.cold && v.cold.reviewer.toLowerCase() === R.reviewer.toLowerCase()).map(([k]) => k); if (seen.length) bad.push(`${R.reviewer} already reviewed ${seen.join(', ')}: a cold review needs a reviewer new to this asset (one that saw earlier rounds grades progress: use --progress).`); }
    const missing = A.parts.filter(p => !R.parts[p.toLowerCase()]); if (missing.length) bad.push(`no score for ${missing.join(', ')}`);
    for (const [p, v] of Object.entries(R.parts)) if (!(v.score >= 0 && v.score <= 10)) bad.push(`${p}: score ${v.score} is not 0 to 10`);
    if (R.overall === null || !(R.overall >= 0 && R.overall <= 10)) bad.push('no OVERALL score from 0 to 10');
    if (!R.fixes.length) bad.push('no FIX lines: the top fixes, ranked');
    if (R.fixes.length > want) bad.push(`${R.fixes.length} fixes: the top ${want} only, ranked by how much they raise the score`);
    if (bad.length) fail(`The ${mode} review of ${r} is refused:`, ...bad.map(x => '- ' + x));
    A.rounds[r][mode] = { reviewer: R.reviewer, parts: R.parts, overall: R.overall, fixes: R.fixes, at: now() }; store(d, A);
    console.log(`Review (${mode}) of ${r} by ${R.reviewer}: overall ${R.overall}; ${Object.keys(R.parts).length} parts; ${R.fixes.length} fixes.`);
    console.log(R.fixes.map(f => `  ${f.n}. ${f.text}`).join('\n'));
    console.log(`The list is advice. Show the maker the sheet and the fixes, ask which to take (a short either/or, never an essay), then: node scripts/assetloop.mjs take ${d} ${r} --fixes 1,3,5`);
    process.exit(0);
  }
  if (!A.parts.length) fail(`Name the parts the reviewer scores first (8 to 12, split by how the object is built): edit "parts" in ${af(d)}.`);
  const sheet = path.join(rdir(d, r), 'sheet.jpg'), want = +(A.fixCount || 8), order = Object.keys(A.rounds), prev = order.slice(0, order.indexOf(r)).filter(k => A.rounds[k].cold);
  const L = [`# ${mode === 'cold' ? 'Cold review' : 'Progress review'}: ${r}`, '',
    mode === 'cold'
      ? 'You are a fresh reviewer: you have not seen this asset before, and you should not look at earlier rounds, notes or scores. That is the point: you grade the asset as a stranger sees it, as the blind critic does for a film (scripts/critic.mjs). Be strict and specific; do not be polite.'
      : 'You grade the progress: what this round changed against the rounds before it, and whether each change moved toward the concept. The cold review grades the asset; you grade the direction.',
    '', ...briefHeader(A, d), `The renders: ${rdir(d, r)} (open every one).`, fs.existsSync(sheet) ? `Each camera beside the concept from the same angle: ${sheet}` : `(Make the side-by-side sheet first if you can: node scripts/assetloop.mjs sheet ${d} ${r})`,
    ...(mode === 'progress' ? ['', '## The rounds before', ...prev.map(k => `- ${k}: overall ${A.rounds[k].cold.overall}; sheet ${path.join(rdir(d, k), 'sheet.jpg')}; fixes taken: ${(A.rounds[k].take?.fixes || []).map(f => f.text).join(' / ') || 'none recorded'}`)] : []),
    ...checklist(A), '', '## How to review',
    'Go part by part. For each part: look at it in every render where it shows, think about how the real object would be built and how it would have aged, then give a score from 0 to 10 (10 holds up in a close-up next to the concept; 7 good at mid distance; 5 a competent blockout; below that a placeholder) and its worst problem, tagged GEOMETRY or TEXTURE, with the camera it shows in.',
    `The parts, in this order: ${A.parts.join('; ')}.`, `Then the whole: an overall score (not an average: weight what a viewer sees first), and the top ${want} fixes, ranked by how much each would raise it.`,
    '', '## Review', 'Write below this line, in exactly this form (the script reads it). Sign it with your own name; the builder of this round may not.', '',
    'Reviewer: pending', ...A.parts.map(p => `PART ${p}: <score> | <worst problem, [GEOMETRY|TEXTURE], camera>`), 'OVERALL: <score>', ...Array.from({ length: want }, (_, i) => `FIX ${i + 1}: [GEOMETRY|TEXTURE] <part>: <what to change, where, how much>`), ''];
  fs.mkdirSync(path.dirname(bf), { recursive: true }); fs.writeFileSync(bf, L.join('\n'));
  console.log(`${mode === 'cold' ? 'Cold' : 'Progress'} review brief: ${bf}. Give it to a ${mode === 'cold' ? 'new reviewer agent that has seen nothing else (never the builder)' : 'reviewer that has seen the earlier rounds'}; when it is written: node scripts/assetloop.mjs review ${d} ${r} --read${mode === 'progress' ? ' --progress' : ''}`);
}
else if (cmd === 'take') {
  const A = load(d), r = more[0], R = A.rounds[r]?.cold; if (!r || !o.fixes) fail('node scripts/assetloop.mjs take <folder> <round> --fixes 1,3,5 (the numbers of the fixes the maker picked; --fixes none for none)');
  if (!R) fail(`No cold review read for ${r} yet: node scripts/assetloop.mjs review ${d} ${r} --read`);
  const nums = String(o.fixes) === 'none' ? [] : String(o.fixes).split(/[\s,]+/).filter(Boolean).map(Number), bad = nums.filter(n => !R.fixes.some(f => f.n === n)); if (bad.length) fail(`No fix numbered ${bad.join(', ')} in the review of ${r} (it has ${R.fixes.map(f => f.n).join(', ')}).`);
  const picked = R.fixes.filter(f => nums.includes(f.n)), declined = R.fixes.filter(f => !nums.includes(f.n));
  A.rounds[r].take = { fixes: picked, declined: declined.map(f => f.text), at: now(), why: str(o.because) };
  for (const f of declined) if (!A.declined.includes(f.text)) A.declined.push(f.text);
  store(d, A);
  const texture = /texture|wear/i.test(str(o.pass) || A.rounds[r].pass || ''), fr = Object.entries(A.frozen || {});
  const L = [`# Builder brief after ${r}`, '', 'You are the builder. You write the model as Python scripts, part by part, in your own Blender (scripts are the source of truth: never leave a shape that lives only in the open scene). You never score your own work.', '', ...briefHeader(A, d),
    '', '## The fixes the maker picked (these only)', ...(picked.length ? picked.map((f, i) => `${i + 1}. ${f.text}`) : ['None: the maker took no fixes from this review. Do only what the maker wrote below, if anything.']),
    ...(str(o.because) ? ['', 'The maker\'s words: "' + str(o.because) + '"'] : []),
    '', 'Work only on the parts these fixes name. Everything else stays exactly as it is.',
    ...(fr.length ? ['', '## Frozen parts: do not touch', ...fr.map(([p, v]) => `- ${p}: accepted ${v.at} on ${Object.values(v.cams).map(c => c.file).join(', ')}`), 'Any round that changes one is refused (assetloop.mjs check) and the change is reverted to the accepted render.'] : []),
    ...(A.paintovers.length ? ['', '## The maker\'s paint-overs', 'One colour is one mesh; a green line is a change of plane. Build exactly those meshes and bends.', ...A.paintovers.map(p => `- ${p.file}: ${p.legend}`)] : []),
    ...(texture && fs.existsSync(noteFile(d)) ? ['', '## The world-logic note (place every mark by its cause, never by noise)', fs.readFileSync(noteFile(d), 'utf8').trim()] : []),
    '', '## Hand in', `Render every fixed camera to rounds/<next round>/<camera>.png at the same size as before, save a snapshot of the .blend for the round, write what changed, the counts and what is still weak, then register it: node scripts/assetloop.mjs round ${d} <next round> --builder <your name>${texture ? ' --pass texture' : ''}.`, ''];
  const bf = path.join(d, 'briefs', `after-${r}-builder.md`); fs.mkdirSync(path.dirname(bf), { recursive: true }); fs.writeFileSync(bf, L.join('\n'));
  console.log(`Taken from ${r}: ${picked.length ? picked.map(f => f.n).join(', ') : 'none'}; left out: ${declined.map(f => f.n).join(', ') || 'none'} (the reviewer will not ask for those again). Builder brief: ${bf}`);
}
else if (cmd === 'accept') {
  const A = load(d), part = more[0]; if (!part) fail('node scripts/assetloop.mjs accept <folder> <part> --round <r> [--box "cam:x,y,w,h ..."]  or  --render <png> --cam <camera> [--box x,y,w,h]');
  const fd = path.join(d, 'frozen', part.replace(/[^\w.-]+/g, '_')), cams = {}; fs.mkdirSync(fd, { recursive: true });
  const boxes = str(o.box).split(/\s+/).filter(Boolean);
  if (o.render) {
    const f = str(o.render), cam = str(o.cam) || path.basename(f).replace(/\.[^.]+$/, ''); if (!fs.existsSync(f)) fail(`No render ${f}`); if (!A.cams.some(c => c.name === cam)) fail(`Say which camera this render is from: --cam <one of ${A.cams.map(c => c.name).join(', ')}>`);
    const b = boxes[0] ? box(boxes[0].replace(/^[^:]+:/, '')) : null; if (boxes[0] && !b) fail('--box is x,y,w,h in pixels on the render');
    const dst = path.join(fd, cam + path.extname(f).toLowerCase()); fs.copyFileSync(f, dst); cams[cam] = { file: path.relative(d, dst).split(path.sep).join('/'), box: b };
  } else {
    const r = str(o.round); if (!r) fail('Say which round the maker accepted it on (--round r08), or give --render <png> --cam <camera>.'); coverage(d, A, r);
    const list = boxes.length ? boxes.map(x => { const [c, s] = x.split(':'); const b = box(s || ''); if (!A.cams.some(k => k.name === c) || !b) fail(`--box "${x}" is camera:x,y,w,h with a known camera`); return [c, b]; }) : A.cams.map(c => [c.name, null]);
    for (const [c, b] of list) { const src = renderOf(d, r, c), dst = path.join(fd, c + path.extname(src).toLowerCase()); fs.copyFileSync(src, dst); cams[c] = { file: path.relative(d, dst).split(path.sep).join('/'), box: b }; }
  }
  A.frozen[part] = { at: now(), round: str(o.round) || null, cams, why: str(o.because) }; if (!A.parts.some(p => p.toLowerCase() === part.toLowerCase())) A.parts.push(part); store(d, A);
  console.log(`Frozen: ${part}, on ${Object.keys(cams).length} camera${Object.keys(cams).length > 1 ? 's' : ''}${Object.values(cams).some(c => !c.box) ? ' (no box on some: the whole frame is held, so any change in that view refuses; give --box to hold the part alone)' : ''}. Every later round is checked against it: node scripts/assetloop.mjs check ${d} <round>`);
}
else if (cmd === 'frozen') {
  const A = load(d), fr = Object.entries(A.frozen || {});
  console.log(fr.length ? fr.map(([p, v]) => `- ${p}: accepted ${v.at}${v.round ? ' on ' + v.round : ''}; ${Object.entries(v.cams).map(([c, x]) => `${c}${x.box ? ' [' + x.box.join(',') + ']' : ' [whole frame]'}`).join(', ')}${v.why ? '; "' + v.why + '"' : ''}`).join('\n') : 'Nothing frozen yet. When the maker says a part is fine: node scripts/assetloop.mjs accept <folder> <part> --round <r> --box "camera:x,y,w,h"');
}
else if (cmd === 'check') {
  const A = load(d), r = more[0], tol = o.tolerance === undefined ? 4 : +o.tolerance; if (!r) fail('node scripts/assetloop.mjs check <folder> <round> [--tolerance 4]'); coverage(d, A, r);
  const bad = [], seen = [];
  for (const [p, v] of Object.entries(A.frozen || {})) for (const [c, x] of Object.entries(v.cams)) {
    const acc = path.join(d, x.file), now_ = renderOf(d, r, c);
    if (!fs.existsSync(acc)) { bad.push(`${p}: the accepted render ${x.file} is gone`); continue; }
    if (size(acc).join('x') !== size(now_).join('x')) { bad.push(`${p} on ${c}: ${r} renders at ${size(now_).join('x')}, the accepted render at ${size(acc).join('x')}; render at the same size`); continue; }
    const m = diff(pixels(acc, x.box), pixels(now_, x.box)); seen.push(`${p}/${c} ${m.toFixed(1)}`);
    if (m > tol) bad.push(`${p} changed on ${c}: mean difference ${m.toFixed(1)} (over ${tol}) in ${x.box ? 'its box ' + x.box.join(',') : 'the whole frame'} against ${x.file}`);
  }
  if (!Object.keys(A.frozen || {}).length) { console.log(`Frozen parts: none yet, so nothing to hold in ${r}.`); process.exit(0); }
  if (bad.length) { await tray(d, `${r} changed a frozen part: ${bad[0]}`); fail(`Round ${r} is refused: it changed a part the maker accepted.`, ...bad.map(b => '- ' + b), 'Revert that part to the accepted version (its script and the snapshot it was accepted on), render again and check again. The maker unfreezes a part, never a builder or a reviewer.'); }
  console.log(`Frozen parts: ${Object.keys(A.frozen).length}, all unchanged in ${r} (${seen.join('; ')}).`);
}
else if (cmd === 'paintover') {
  const A = load(d), f = more[0], legend = str(o.legend); if (!f || !fs.existsSync(f)) fail('node scripts/assetloop.mjs paintover <folder> <drawing.png> --legend "red = forearm shell; blue = elbow cap; green = plane change"');
  const items = legend.split(/\s*[;\n]\s*/).filter(Boolean).map(x => x.split(/\s*=\s*/));
  const meshes = items.filter(([c, m]) => m && !/^green$/i.test(c)), green = items.find(([c]) => /^green$/i.test(c));
  if (!meshes.length || !green || !/plane|bend/i.test(green[1] || '')) fail('The legend says what each colour is, one colour = one mesh ("red = forearm shell; blue = elbow cap"), and "green = plane change". Without it the drawing is a picture, not a rule an agent can count.');
  const dst = path.join(d, 'paintovers', `${String(A.paintovers.length + 1).padStart(2, '0')}-${path.basename(f)}`); fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.copyFileSync(f, dst);
  A.paintovers.push({ file: path.relative(d, dst).split(path.sep).join('/'), legend, part: str(o.part) || null, at: now() }); store(d, A);
  console.log(`Paint-over ${A.paintovers.length} saved (${meshes.length} meshes, green = plane change): it is on every reviewer's checklist and in every builder brief from now on.`);
}
else if (cmd === 'wear-note') {
  if (o.does || o.been || o.causes) {
    load(d); const causes = str(o.causes).split(/\s*;\s*/).filter(Boolean);
    fs.writeFileSync(noteFile(d), ['# World-logic note', '', `Does: ${str(o.does)}`, `Been: ${str(o.been)}`, '', 'Wear by cause (cause -> where it goes):', ...causes.map(c => '- ' + c.replace(/\s*(->|=>|:)\s*/, ' -> ')), ''].join('\n'));
  }
  const p = noteProblems(d); if (p.length) fail('World-logic note: not ready.', ...p.map(x => '- ' + x));
  console.log(`World-logic note: ready (${noteFile(d)}). Texture and wear passes may start; every mark goes where its cause puts it.`);
}
else if (cmd === 'scores') {
  const A = load(d), rows = Object.entries(A.rounds).filter(([, v]) => v.cold);
  if (!rows.length) { console.log('No scored rounds yet.'); process.exit(0); }
  const L = ['round | pass | cold | progress | change'], s = rows.map(([, v]) => v.cold.overall);
  rows.forEach(([k, v], i) => L.push(`${k} | ${v.pass || ''} | ${v.cold.overall} | ${v.progress ? v.progress.overall : '-'} | ${i ? (s[i] - s[i - 1] >= 0 ? '+' : '') + (s[i] - s[i - 1]).toFixed(1) : ''}`));
  const stall = s.length >= 3 && Math.max(...s.slice(-2)) <= Math.max(...s.slice(0, -2));
  console.log(L.join('\n'));
  if (stall) console.log(`STALL: the score has not risen for 2 rounds (best before ${Math.max(...s.slice(0, -2))}, last two ${s.slice(-2).join(' and ')}). Stop describing it: ask the maker to paint over the concept (one colour = one mesh, a green line = a change of plane) and record it with assetloop.mjs paintover.`);
  console.log('Scores inform the next round; they do not decide. The maker says what is fine, what is frozen and when it is done.');
}
else usage();

// ---------- self-test: tiny pictures from ffmpeg, every gate ----------
async function selfTest() {
  const T = fs.mkdtempSync(path.join(os.tmpdir(), 'assetloop test ')), F = path.join(T, 'bot'), fails = [];
  const ff = (...a) => spawnSync('ffmpeg', ['-v', 'error', '-y', ...a], { encoding: 'utf8' });
  if (ff('-f', 'lavfi', '-i', 'color=c=gray:s=64x64', '-frames:v', '1', path.join(T, 'concept.png')).status) { console.log('assetloop self-test: skipped (no ffmpeg)'); fs.rmSync(T, { recursive: true, force: true }); process.exit(0); }
  const env = { ...process.env, ODYSSEUS_BRAIN: path.join(T, 'brain') }; // a throwaway brain: a refusal the test causes never reaches the maker's Megamind
  const run = (...a) => spawnSync(process.execPath, [me, ...a], { encoding: 'utf8', env }), out = q => (q.stdout || '') + (q.stderr || '');
  const t = (ok, what, q) => { if (!ok) fails.push(what + (q ? ': ' + out(q).trim().slice(-300) : '')); };
  // a picture with a coloured block: the "part" sits top-left, the rest of the frame is the body
  const pic = (f, part = 'red', body = 'blue') => { fs.mkdirSync(path.dirname(f), { recursive: true }); ff('-f', 'lavfi', '-i', `color=c=${body}:s=64x64`, '-vf', `drawbox=x=0:y=0:w=24:h=24:color=${part}:t=fill`, '-frames:v', '1', f); };
  const cams = ['c01-hero', 'c02-front', 'c03-right', 'c04-rear'], shoot = (r, part, body, skip) => cams.filter(c => c !== skip).forEach(c => pic(path.join(F, 'rounds', r, c + '.png'), part, body));
  try {
    let q = run('init', F, '--concept', path.join(T, 'concept.png'), '--cams', '4', '--parts', 'head, arm'); t(q.status === 0 && fs.existsSync(path.join(F, 'asset.json')), 'init saves 4 fixed cameras', q);
    t(run('init', F, '--concept', path.join(T, 'concept.png')).status === 2, 'init twice is refused (the cameras are fixed once)');
    t(run('crop', F, 'c01-hero', '0,0,32,32').status === 0, 'crop marks a concept view');
    shoot('r01', 'red', 'blue', 'c04-rear');
    q = run('round', F, 'r01', '--builder', 'builder-1'); t(q.status === 2 && /does not cover every camera[\s\S]*c04-rear/.test(out(q)), 'a round missing a camera is refused', q);
    shoot('r01', 'red', 'blue'); q = run('round', F, 'r01', '--builder', 'builder-1'); t(q.status === 0, 'a covered round registers', q);
    q = run('sheet', F, 'r01'); t(q.status === 0 && fs.existsSync(path.join(F, 'rounds', 'r01', 'sheet.jpg')), 'the sheet puts each render beside the concept', q);
    q = run('review', F, 'r01'); t(q.status === 0 && /has not seen this asset|have not seen this asset/.test(fs.readFileSync(path.join(F, 'reviews', 'r01-cold.md'), 'utf8')), 'the cold brief carries no history', q);
    const answer = (r, who, overall, mode = 'cold') => { const f = path.join(F, 'reviews', `${r}-${mode}.md`), head = fs.readFileSync(f, 'utf8').split(/^## Review\s*$/m)[0]; fs.writeFileSync(f, head + `## Review\nReviewer: ${who}\nPART head: 5 | flat [GEOMETRY] c01-hero\nPART arm: 4 | plates [GEOMETRY] c02-front\nOVERALL: ${overall}\nFIX 1: [GEOMETRY] arm: wrap the plates\nFIX 2: [GEOMETRY] arm: cut the chains\nFIX 3: [TEXTURE] head: dust toward the cutter\n`); };
    answer('r01', 'builder-1', 4); q = run('review', F, 'r01', '--read'); t(q.status === 2 && /never scores its own round/.test(out(q)), 'a review signed by the round\'s builder is refused', q);
    answer('r01', 'reviewer-a', 4); q = run('review', F, 'r01', '--read'); t(q.status === 0 && /overall 4/.test(out(q)), 'a fresh reviewer\'s review is read', q);
    q = run('take', F, 'r01', '--fixes', '1,3'); const brief = fs.existsSync(path.join(F, 'briefs', 'after-r01-builder.md')) ? fs.readFileSync(path.join(F, 'briefs', 'after-r01-builder.md'), 'utf8') : '';
    t(q.status === 0 && /wrap the plates/.test(brief) && /dust toward the cutter/.test(brief) && !/cut the chains/.test(brief), 'take: the builder brief carries only the picked fixes', q);
    q = run('accept', F, 'head', '--round', 'r01', '--box', 'c01-hero:0,0,24,24 c02-front:0,0,24,24'); t(q.status === 0, 'accept freezes a part', q);
    shoot('r02', 'red', 'green'); run('round', F, 'r02', '--builder', 'builder-2');
    q = run('check', F, 'r02'); t(q.status === 0 && /all unchanged/.test(out(q)), 'check passes when only unfrozen parts changed', q);
    shoot('r03', 'yellow', 'green'); run('round', F, 'r03', '--builder', 'builder-3');
    q = run('check', F, 'r03'); t(q.status === 2 && /head changed on c01-hero/.test(out(q)), 'check refuses a round that changed a frozen part', q);
    q = run('review', F, 'r02'); answer('r02', 'reviewer-a', 5); q = run('review', F, 'r02', '--read'); t(q.status === 2 && /already reviewed r01/.test(out(q)), 'a cold reviewer who saw earlier rounds is refused', q);
    answer('r02', 'reviewer-b', 5); run('review', F, 'r02', '--read'); run('review', F, 'r03'); answer('r03', 'reviewer-c', 5); run('review', F, 'r03', '--read');
    shoot('r04', 'red', 'white'); run('round', F, 'r04', '--builder', 'builder-4'); run('review', F, 'r04'); answer('r04', 'reviewer-d', 4.5); run('review', F, 'r04', '--read');
    q = run('scores', F); t(/STALL/.test(out(q)), 'scores flag a stall after 2 rounds without a rise', q);
    q = run('round', F, 'r05', '--builder', 'builder-5', '--pass', 'texture'); t(q.status === 2 && /world-logic note/.test(out(q)), 'a texture pass with no world-logic note is refused', q);
    q = run('wear-note', F, '--does', 'breaks rock with a drum cutter', '--been', 'a hundred years in open-pit mines', '--causes', 'random grime -> everywhere; soot -> above the vents'); t(q.status === 2 && /noise/.test(out(q)), 'wear by noise is refused', q);
    q = run('wear-note', F, '--does', 'breaks rock with a drum cutter', '--been', 'a hundred years in open-pit mines', '--causes', 'rock dust -> faces toward the cutter; rubs -> shoulder pivots; soot -> above the vents'); t(q.status === 0, 'a world-logic note with causes passes', q);
    shoot('r05', 'red', 'white'); q = run('round', F, 'r05', '--builder', 'builder-5', '--pass', 'texture'); t(q.status === 0, 'a texture pass with the note registers', q);
    q = run('paintover', F, path.join(T, 'concept.png'), '--legend', 'red = forearm shell'); t(q.status === 2, 'a paint-over without green = plane change is refused');
    q = run('paintover', F, path.join(T, 'concept.png'), '--legend', 'red = forearm shell; blue = elbow cap; green = plane change'); run('review', F, 'r05');
    t(q.status === 0 && /forearm shell/.test(fs.readFileSync(path.join(F, 'reviews', 'r05-cold.md'), 'utf8')), 'a paint-over joins the reviewer\'s checklist', q);
  } finally { fs.rmSync(T, { recursive: true, force: true, maxRetries: 3 }); }
  if (fails.length) { console.error('assetloop self-test FAILED:\n- ' + fails.join('\n- ')); process.exit(1); }
  console.log('assetloop self-test: ok (coverage, sheet, builder self-review, fresh reviewer, take, frozen parts, stall, world-logic note, paint-over)');
  process.exit(0);
}
