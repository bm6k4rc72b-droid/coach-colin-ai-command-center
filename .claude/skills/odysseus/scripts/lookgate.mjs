#!/usr/bin/env node
// The look gate: no AI background and no full-frame AI picture gets into a drawn, coded or built world, and no batch of
// pictures or renders starts before one test still has been put beside the reference frames and the maker has said yes.
//   node scripts/lookgate.mjs plan <project>                       reads the plan (brief.md Look line, board/shots.md, script.txt, prompts.md)
//                                                                  and refuses every line that puts an AI background, plate or full-frame
//                                                                  AI picture into the world; exit 2 with the lines
//   node scripts/lookgate.mjs test <project> <still> --beside <ref.jpg> [<ref2.jpg>]   copies the still to look/test-still.<ext> and writes
//                                                                  look/look-test.jpg: the still beside the reference frames, same height
//   node scripts/lookgate.mjs approve <project> --maker-said "<their words>"   records the maker's yes on that exact still (look/look-test.json);
//                                                                  the words must be in a message they typed after the sheet was made (makersaid.mjs)
//   node scripts/lookgate.mjs check <project>                      plan clean, test still beside the references, approved and unchanged; exit 2 otherwise
// agents.mjs brief make and the watchdog's look and make reviews run check: a batch cannot start without it.
// A project whose whole frame is meant to come from a model (project.json "pipeline": "ai", or a Look line naming a video or image
// model) keeps the test still and the yes, and skips the AI-background rule, since there the model is the medium.
import './oops.js';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { needYes } from './makersaid.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2), cmd = args[0];
const pos = args.slice(1).filter((a, i, A) => !a.startsWith('--') && !(i && A[i - 1].startsWith('--')));
const opt = k => { const i = args.indexOf('--' + k); return i < 0 ? null : args.slice(i + 1).filter(a => !a.startsWith('--')); };
const usage = () => { console.log('node scripts/lookgate.mjs plan <project> | test <project> <still> --beside <ref> [<ref2>] | approve <project> | check <project>'); process.exit(1); };
const d = pos[0] && fs.existsSync(path.join(pos[0], 'project.json')) ? path.resolve(pos[0]) : null;
if (!cmd || !d) usage();
const read = f => { try { return fs.readFileSync(path.join(d, f), 'utf8'); } catch { return ''; } };
const sha = f => crypto.createHash('sha1').update(fs.readFileSync(f)).digest('hex');
const look = path.join(d, 'look'), meta = path.join(look, 'look-test.json'), sheet = path.join(look, 'look-test.jpg');
const still = () => fs.existsSync(look) ? fs.readdirSync(look).filter(f => /^test-still\.(png|jpe?g|webp)$/i.test(f)).map(f => path.join(look, f))[0] : null;

// the plan: does the world come from a model, or from drawings, code or Blender?
const lookLine = (read('brief.md').match(/^\**Look:?\**:?\s*(.+)$/mi) || [])[1] || '';
const pipeline = (() => { try { return JSON.parse(read('project.json')).pipeline || ''; } catch { return ''; } })();
const aiWorld = () => pipeline === 'ai' || /\b(video model|image model|text[- ]to[- ](video|image))\b/i.test(lookLine);
const MODEL = '(ai|a model|generated|image model|midjourney|flux|imagen|dall-?e|nano banana|stable diffusion|magnific|higgsfield|seedance|kling|veo|sora|wan)';
const RULES = [
  [new RegExp(`\\b${MODEL}\\b[^.\\n]{0,40}\\b(backgrounds?|backdrops?|plates?|skies|sky|environments?|sets?|worlds?|scenery)\\b`, 'i'), 'an AI background'],
  [new RegExp(`\\b(backgrounds?|backdrops?|plates?|environments?|scenery)\\b[^.\\n]{0,40}\\b(from|by|with|in|via|using)\\s+${MODEL}\\b`, 'i'), 'an AI background'],
  [new RegExp(`\\b(full|whole|entire)[- ]frame\\b[^.\\n]{0,30}\\b${MODEL}\\b|\\b${MODEL}\\b[^.\\n]{0,30}\\b(full|whole|entire)[- ]frame\\b`, 'i'), 'a full-frame AI picture'],
  [new RegExp(`\\b(cut|paste|drop|place|put)\\b[^.\\n]{0,30}\\b${MODEL} (picture|image|illustration|still|render)s?\\b[^.\\n]{0,30}\\b(into|in|over|behind)\\b`, 'i'), 'an AI picture cut into the world'],
];
const NEG = /\b(no|never|not|without|instead of|rather than|refuse[sd]?)\b[^.\n]{0,30}$/i; // "no AI background" is the rule, not a breach
function plan() {
  const files = ['brief.md', 'board/shots.md', 'script.txt', 'prompts.md', 'shoot.md'].filter(f => fs.existsSync(path.join(d, f)));
  const hits = [];
  for (const f of files) read(f).split(/\r?\n/).forEach((line, i) => {
    for (const [re, what] of RULES) { const m = line.match(re); if (m && !NEG.test(line.slice(0, m.index))) { hits.push(`${f}:${i + 1} ${what}: ${line.trim().slice(0, 120)}`); break; } }
  });
  return { files, hits: aiWorld() ? [] : hits };
}
const fail = (...m) => { console.error(m.join('\n')); process.exit(2); };

if (cmd === 'plan') {
  const { files, hits } = plan();
  if (!files.length) fail('No plan to read yet (brief.md, board/shots.md, script.txt): write the plan first.');
  console.log(`Look gate: plan read (${files.join(', ')}); ${aiWorld() ? 'a model makes the whole frame here, so the AI-background rule does not apply' : hits.length ? hits.length + ' line' + (hits.length > 1 ? 's' : '') + ' put a model where the world should be' : 'no AI background or full-frame AI picture in the plan'}.`);
  if (hits.length) fail(...hits.map(h => '- ' + h), 'Stage every beat in the world itself (guides/no-slop.md): the background is drawn, coded or built, and a model makes at most a cutout that goes into it.');
} else if (cmd === 'test') {
  const src = pos[1], refs = opt('beside') || [];
  if (!src || !fs.existsSync(src)) fail('Give the test still: node scripts/lookgate.mjs test <project> <still.png> --beside <reference frame> [<second frame>]');
  if (!refs.length || refs.some(r => !fs.existsSync(r))) fail('Give the reference frames to put it beside (--beside <frame> [<frame>]): the look it must match, say a frame of the film it is modelled on.');
  fs.mkdirSync(look, { recursive: true });
  const dst = path.join(look, 'test-still' + path.extname(src).toLowerCase()); if (path.resolve(src) !== dst) { for (const old of fs.readdirSync(look).filter(f => /^test-still\./.test(f))) fs.unlinkSync(path.join(look, old)); fs.copyFileSync(src, dst); }
  const r = spawnSync(process.execPath, [path.join(here, 'gate.mjs'), 'face', dst, ...refs.slice(0, 2), '--out', sheet], { encoding: 'utf8' });
  if (r.status) fail((r.stderr || r.stdout || '').trim());
  if (fs.existsSync(meta)) fs.unlinkSync(meta); // a new still needs a new yes
  console.log(`Look test: ${path.relative(d, sheet)} (the still beside ${refs.length} reference frame${refs.length > 1 ? 's' : ''}). Show it to the maker: same medium, same marks, same light? Their yes: node scripts/lookgate.mjs approve ${d} --maker-said "<their words>"`);
} else if (cmd === 'approve') {
  const s = still(); if (!s || !fs.existsSync(sheet)) fail('No test still beside the references yet: node scripts/lookgate.mjs test <project> <still> --beside <reference frames> first.');
  const ms = args.indexOf('--maker-said'), yes = needYes(ms < 0 ? null : args[ms + 1], `The look test (${path.relative(d, sheet)}) needs the maker's yes.`, { since: fs.statSync(sheet).mtimeMs - 1000, folder: d });
  fs.writeFileSync(meta, JSON.stringify({ still: path.basename(s), sha: sha(s), sheet: sha(sheet), approved: new Date().toISOString(), makerSaid: yes }, null, 2));
  console.log(`Look gate: the maker approved ${path.relative(d, s)} ("${yes.said}",${new Date().toISOString().slice(0, 16).replace('T', ' ')}). The batch may start; a changed still needs a new yes.`);
} else if (cmd === 'check') {
  const bad = [], { hits } = plan();
  bad.push(...hits.map(h => 'plan: ' + h));
  const s = still(); let m = null; try { m = JSON.parse(fs.readFileSync(meta, 'utf8')); } catch {}
  if (!s) bad.push(`no test still in look/: make one still of the look first, then node scripts/lookgate.mjs test ${d} <still> --beside <reference frames>`);
  else if (!fs.existsSync(sheet)) bad.push('no look/look-test.jpg: the still was never put beside the references (lookgate.mjs test)');
  else if (!m || !m.makerSaid) bad.push(`the test still has no yes from the maker: show look/look-test.jpg, then node scripts/lookgate.mjs approve ${d} --maker-said "<their words>"`);
  else if (m.sha !== sha(s) || m.sheet !== sha(sheet)) bad.push('the test still changed after the maker\'s yes: lookgate.mjs test again and ask again');
  console.log(`Look gate: ${bad.length ? bad.length + ' refusal' + (bad.length > 1 ? 's' : '') : 'pass'}${m && !bad.length ? ` (approved ${m.approved.slice(0, 16).replace('T', ' ')}, plan clean)` : ''}.`);
  if (bad.length) fail(...bad.map(b => '- ' + b));
} else usage();
