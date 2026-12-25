#!/usr/bin/env node
// One folder per video, its stages tracked (21 core, plus film-set stages when it needs them), and the next step with its command. See guides/lifecycle.md.
//   node scripts/project.mjs questions [--json]       the questions to ask before anything is made, with a link to read when the maker is not sure
//   node scripts/project.mjs new "The molasses flood" [--for shorts] [--seconds 60] [--post 2026-12-20 --said "the maker's words"] [--level first|good|pro] [--in <parent folder>]
//        [--who "..."] [--will "..."] [--have "..."] [--edge "..."] [--budget "..."] [--director nolan] [--earns yes]   the answers go into brief.md and project.json
//   node scripts/project.mjs date [folder] --post YYYY-MM-DD|soon --said "the maker's own words"   the post date, only ever the maker's: never set,
//        assumed or defaulted. With no date, ask once "when do you want to post?" ("as soon as it's good" is the plain answer: --post soon)
//   node scripts/project.mjs ask                     the same questions (the name 2.39.0 used); --after and --where also work
//   node scripts/project.mjs policy [folder] [--kind fact|fiction] [--rights copyright-free|licensed] [--credit-ok yes|no]   truth and rights, the
//        maker's answers (also on new): fact scripts are checked against facts.md, fiction says so; copyright-free allows only own work, CC0 and
//        public domain (CC BY with --credit-ok yes). With no flags it shows them. No rights policy holds the purpose stage.
//   node scripts/project.mjs road [folder] [--add crew,locations] [--skip screen --why "..."] [--back <stages>]   which stages this project needs
//   node scripts/project.mjs status [folder]          every stage: done, started or to do, read from the files
//   node scripts/project.mjs next [folder]            the next stage, what it needs and the commands
//   node scripts/project.mjs done <stage> [folder] [--because "..."]   mark a stage done by hand (stages with no file to read: publish, promote, measure;
//        make, edit and sound once their checks pass). A failing check passes by hand only with --because and the maker's own typed words, said after they were shown it (--maker-said "<their whole message>", makersaid.mjs), shown in status as "passed by hand"; a gate never does
//   node scripts/project.mjs undo <stage> [folder]
//   node scripts/project.mjs log [folder] --views 12000 --ctr 6.1 --retention 54 [--earned 42] [--note "..."]   record results (measure, money)
//   node scripts/project.mjs pick <what> <value> [folder] [--yes]   remember a choice: look, director, hook, thumb, music, voice, title, method, study (any word);
//        changing a choice already made is a suggestion until the maker says yes (--yes), and the watchdog holds it till then
//   node scripts/project.mjs stage <stage> [folder]   one stage as JSON (used by agents.mjs)
//   node scripts/project.mjs files [folder]           every stage's files in this video's folder
//   node scripts/project.mjs learn [--in <folder of videos>]   the second brain: what your own numbers say about your picks
// Stage names: purpose idea research plan (finance) rights (crew) script board look (locations) camera (schedule) light make edit sound finish screen package (deliver) publish promote measure money archive; in brackets: off until road --add
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import { preference, offer, launch } from './studio-store.mjs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { needYes } from './makersaid.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..');
const argv = process.argv.slice(2), o = {}, pos = [];
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[++i]; else pos.push(argv[i]);
const [cmd, ...rest] = pos;
const rel = p => { let r = path.relative(process.cwd(), p) || '.'; if (r.startsWith('..') || path.isAbsolute(r)) r = path.resolve(p); r = r.split(path.sep).join('/'); return /\s/.test(r) ? `"${r}"` : r; }; // outside this folder: the full path, never ..\..\; forward slashes, which node takes everywhere and "always allow" rules match
const S = n => `node ${rel(path.join(here, n))}`;
const run = (n, args) => spawnSync(process.execPath, [path.join(here, n), ...args], { encoding: 'utf8' });
const exists = (d, f) => fs.existsSync(path.join(d, f));
// the maker's answers on truth and rights (--kind, --rights, --credit-ok), checked; nothing is filled in that the maker did not say
const policyFields = o => { const p = {};
  if (o.kind !== undefined) { const k = String(o.kind).toLowerCase(); if (!['fact', 'fiction'].includes(k)) { console.error('--kind is fact (every claim checked against facts.md) or fiction (a made-up story)'); process.exit(1); } p.kind = k; }
  if (o.rights !== undefined) { const r = String(o.rights).toLowerCase(); if (!['copyright-free', 'licensed'].includes(r)) { console.error('--rights is copyright-free (own work, CC0, public domain only) or licensed (copyrighted material with a licence and proof)'); process.exit(1); } p.rights = r; }
  if (o['credit-ok'] !== undefined) { const c = String(o['credit-ok']).toLowerCase(); if (!/^(yes|no)$/.test(c)) { console.error('--credit-ok is yes or no: may CC BY material go in, with its credit line?'); process.exit(1); } p.creditOk = c === 'yes'; }
  return p; };
const read = (d, f) => exists(d, f) ? fs.readFileSync(path.join(d, f), 'utf8') : '';
// sound files bound to cues (sounddesign.mjs bind): only then is each one checked on its time; projects without them are unchanged
const boundCues = d => { try { return (JSON.parse(read(d, 'sound/spots.json') || '{}').spots || []).some(s => s.asset); } catch { return false; } };
const files = (d, sub, re = /./) => { const p = path.join(d, sub); return fs.existsSync(p) ? fs.readdirSync(p).filter(f => !f.startsWith('.') && re.test(f) &&fs.statSync(path.join(p, f)).isFile()) : []; };
// what the edit was locked against: the script, the voice and the edit list. Any change re-opens every cut.
const editPrint = d => { const h = require_crypto().createHash('sha1'); for (const f of ['script.txt', 'edit/edit.json', ...files(d, 'sound', /\.(wav|mp3|m4a|flac|aac)$/i).filter(f => /voice|vo\b|vo[_.-]|narrat/i.test(f)).map(f => 'sound/' + f)]) if (exists(d, f)) h.update(f + ':' + fs.readFileSync(path.join(d, f)).length + ':').update(fs.readFileSync(path.join(d, f))); return h.digest('hex').slice(0, 16); };
import * as __crypto from 'node:crypto'; const require_crypto = () => __crypto;
const frameGate = (args) => run('framegate.mjs', args);
const body = (d, f) => read(d, f).split(/\r?\n/).filter(l => l.trim() && !l.trim().startsWith('#'));
const newestIn = (d, subs, re) => subs.flatMap(s => files(d, s, re).map(f => path.join(d, s, f))).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0] || null;
const MEDIA = /\.(mp4|mov|webm|mkv|png|jpe?g|webp|html)$/i, AUDIO = /\.(wav|mp3|m4a|aac|flac|ogg)$/i, VIDEO = /\.(mp4|mov|webm|mkv)$/i;

function field(brief, k) {
  const m = brief.replace(/<!--[\s\S]*?-->/g, '').match(new RegExp(`\\*\\*${k}:\\*\\*([^\\n]*)`));
  const v = m ? m[1].trim() : '';
  return /^_*$/.test(v) ? '' : v;
}

// ---- the stages: [key, title, guide, check(dir) -> {state, note}, commands]
const STAGES = [
  ['purpose', 'What is it for', 'guides/lifecycle.md (stage 0)', d => { const b = read(d, 'brief.md'), n = ['Who', 'Where', 'After watching they will', 'Length and shape', 'What we already have'].filter(k => field(b, k)).length; const guess = ['Who', 'After watching they will'].filter(k => /\bguess/i.test(field(b, k) || '')); const lead = (b.replace(/<!--[\s\S]*?-->/g, '').split('\n').map(l => l.trim()).find(l => l && !/^(#|\*\*|>|-|\|)/.test(l)) || ''), leak = guess.length && /\bfor\b/i.test(lead) && !/guess/i.test(lead) ? '; the first sentence names who it is for without (guess): mark it or leave the audience out until the maker answers' : ''; if (guess.length) return ['started', `the maker has not answered yet: ${guess.join(' and ')} still marked (guess)${leak}`]; if (n === 5 && !['copyright-free', 'licensed'].includes(proj(d).rights)) return ['started', 'ask the maker the rights policy (copyright-free: only their own work, CC0 and public domain; or licensed: copyrighted material with a licence and proof), then: project.mjs policy ' + rel(d) + ' --rights copyright-free|licensed [--credit-ok yes]', 'gate']; return n === 5 ? ['done'] : n ? ['started', `${n} of 5 answers in brief.md`] : ['todo', 'answer who, where, what they will do, length, what you have, in brief.md']; }, d => [`edit ${rel(path.join(d, 'brief.md'))}: the first sentence and the first five lines`]],
  ['idea', 'Idea', 'guides/idea.md', d => { const b = read(d, 'brief.md'), n = ['The idea in one sentence', 'The promise', 'Three titles'].filter(k => field(b, k)).length; const il = body(d, 'ideas.txt').length; if (n === 3 && exists(d, 'claims.md') && run('niche.mjs', ['audit', path.join(d, 'claims.md')]).status === 2) return ['started', 'claims.md fails its audit (a claim with no source, or not marked DATA or GUESS): niche.mjs audit claims.md', 'gate']; return n === 3 ? ['done'] : n || il > 1 ? ['started', `${n} of 3 idea lines in brief.md`] : ['todo']; }, d => [`${S('ideas.mjs')} --angles "${JSON.parse(read(d, 'project.json') || '{}').title || 'topic'}"`, `${S('ideas.mjs')} --score ${rel(path.join(d, 'ideas.txt'))}`]],
  ['research', 'Research', 'guides/research.md', d => { if (!exists(d, 'facts.md')) return ['todo']; const r = run('facts.mjs', ['--check', path.join(d, 'facts.md')]); return r.status === 0 ? ['done'] : r.status === 2 ? ['started', (r.stdout.match(/^\d+ claims, \d+ with no problems/m) || ['claims need sources'])[0]] : ['todo', 'no claims in facts.md yet']; }, d => [`${S('facts.mjs')} --check ${rel(path.join(d, 'facts.md'))}`]],
  ['plan', 'Plan', 'guides/plan.md', d => { const po = postOf(proj(d)); if (po.date && !po.said) return ['started', `the post date ${po.date} has no words from the maker beside it: a date is never set, assumed or defaulted. Ask "when do you want to post?" and record the answer: project.mjs date ${rel(d)} --post <date>|soon --said "<their words>"`, 'gate'];
    const bp = (field(read(d, 'brief.md'), 'Post date') || '').match(/\d{4}-\d{2}-\d{2}/g) || []; if (bp.some(x => x !== po.date)) return ['started', `brief.md says post ${bp.join(', ')}, but the maker's date is ${po.date || 'not given'}${po.said ? ` ("${po.said}")` : ''}: a date is never set, assumed or defaulted. Ask the maker and record it: project.mjs date ${rel(d)} --post <date>|soon --said "<their words>"`, 'gate']; const r = run('brief.mjs', ['--check', path.join(d, 'brief.md')]); const br = read(d, 'brief.md'), b = exists(d, 'budget.txt'), pf = ['Way of making', 'Budget', 'Test first', 'Backup', 'Post date'].filter(k => field(br, k)).length; return r.status === 0 && b ? ['done'] : r.status === 0 ? ['started', 'budget.txt missing'] : pf ? ['started', (r.stdout.match(/^\d+ of \d+ lines answered/m) || [''])[0] + '; brief.mjs --check lists what is left'] : ['todo']; }, d => [`${S('brief.mjs')} --check ${rel(path.join(d, 'brief.md'))}`, `${S('brief.mjs')} --budget ${rel(path.join(d, 'budget.txt'))}`, scheduleCmd(d)]],
  ['finance', 'Money for the film', 'guides/production.md', d => { if (!exists(d, 'finance.md')) return ['todo']; const r = run('shoot.mjs', ['--check', 'finance', d]); return r.status === 0 ? ['done'] : ['started', (r.stdout.match(/^\d+ problems in .+$/m) || ['sheet to fill'])[0]]; }, d => [`${S('shoot.mjs')} --sheet finance ${rel(d)}`, `${S('shoot.mjs')} --check finance ${rel(d)}`]],
  ['rights', 'Rights and safety', 'guides/rights.md', d => { if (!exists(d, 'rights.md')) return ['todo']; const c = run('rights.mjs', ['--check', path.join(d, 'rights.md'), '--money', proj(d).money ? 'yes' : 'no']), s = run('rights.mjs', ['--scan', d]); return c.status === 0 && s.status === 0 ? ['done'] : ['started', c.status ? (c.stdout.match(/^\d+ assets, \d+ problems/m) || ['problems'])[0] : (s.stdout.match(/^\d+ of \d+ files are not on the rights sheet/m) || ['files missing'])[0]]; }, d => [`${S('rights.mjs')} --sheet ${rel(path.join(d, 'rights.md'))}`, `${S('rights.mjs')} --scan ${rel(d)}`, `${S('rights.mjs')} --check ${rel(path.join(d, 'rights.md'))}`, `${S('rights.mjs')} --disclose --for ${proj(d).for}`]],
  ['crew', 'Cast and crew', 'guides/production.md', d => { if (!exists(d, 'crew.md')) return ['todo']; const r = run('shoot.mjs', ['--check', 'crew', d]); return r.status === 0 ? ['done'] : ['started', (r.stdout.match(/^\d+ problems in .+$/m) || ['sheet to fill'])[0]]; }, d => [`${S('shoot.mjs')} --sheet crew ${rel(d)}`, `${S('shoot.mjs')} --check crew ${rel(d)}`]],
  ['script', 'Script', 'guides/script.md', d => { const t = body(d, 'script.txt'); if (t.length < 3) return ['todo'];
    const open = t.join('\n').match(/\[YOU:[^\]]*\]/gi) || []; if (open.length) return ['started', `${open.length} [YOU: ...] still open: only the maker can answer them`]; /* never built on: the film would go out without the maker's words */
    const fiction = proj(d).kind === 'fiction'; /* a made-up story is the only script not checked against a fact sheet, and it says so */
    if (!fiction) { if (!exists(d, 'facts.md')) return ['started', `no facts.md: every script is checked against a fact sheet (facts.mjs --sheet "${proj(d).title || 'topic'}" ${rel(path.join(d, 'facts.md'))}), or, for a made-up story, project.mjs policy ${rel(d)} --kind fiction`, 'gate']; const r = run('facts.mjs', ['--script', path.join(d, 'script.txt'), '--facts', path.join(d, 'facts.md')]); if (r.status !== 0) return ['started', r.status === 2 ? (r.stdout.match(/^\d+ things in the script are not on the fact sheet/m) || ['facts to check'])[0] : 'the fact check did not run: facts.mjs --script script.txt --facts facts.md', 'gate']; } if (run('say.mjs', [d]).status === 2) return ['started', 'names without how to say them: say.mjs']; if (run('script.mjs', ['--check', path.join(d, 'script.txt'), '--story']).status === 2) return ['started', 'a story rule fails (Chekhov, bookend, info-dump, all-a-dream): script.mjs --check script.txt --story', 'gate']; return fiction ? ['done', 'fiction (kind: fiction in project.json): not checked against a fact sheet'] : ['done']; }, d => [`${S('script.mjs')} --help`, `${S('facts.mjs')} --script ${rel(path.join(d, 'script.txt'))} --facts ${rel(path.join(d, 'facts.md'))}`, `${S('say.mjs')} ${rel(d)}  (every name with how to say it, in say.md)`]],
  ['board', 'Storyboard', 'guides/storyboard.md', d => { if (!exists(d, 'board/shots.md')) return ['todo']; if ((exists(d, 'prompts.md') || proj(d).make === 'paid') && run('gate.mjs', ['briefs', path.join(d, 'board', 'shots.md')]).status !== 0) return ['started', 'model-made clips need a full brief per shot (start, action, end, camera, reject if): gate.mjs briefs board/shots.md', 'gate']; if ((exists(d, 'cast') || /WHO:/.test(read(d, 'script.txt'))) && run('cast.mjs', ['check', d]).status !== 0) return ['started', 'every recurring character and model needs a full sheet with its pictures, named as the script names them: cast.mjs check ' + rel(d), 'gate']; if (!exists(d, 'pins.md')) return ['started', 'pin every shot (camera, light, words, who is where, body, face, background, objects, sound at exact seconds): pins.mjs sheet ' + rel(path.join(d, 'script.txt')), 'gate']; if (run('pins.mjs', ['check', path.join(d, 'pins.md'), '--cast', path.join(d, 'cast')]).status !== 0) return ['started', 'the pins fail their check: pins.mjs check ' + rel(path.join(d, 'pins.md')), 'gate']; if (!exists(d, 'order.json') || fs.statSync(path.join(d, 'order.json')).mtimeMs < fs.statSync(path.join(d, 'pins.md')).mtimeMs) return ['started', 'store the order from the pins (the edit plays it and no other): pins.mjs order ' + rel(path.join(d, 'pins.md')), 'gate']; return ['done']; }, d => [`${S('board.mjs')} ${rel(path.join(d, 'script.txt'))} ${rel(path.join(d, 'board'))} --shape ${proj(d).shape}`]],
  ['look', 'Look', 'guides/no-slop.md and find.mjs', d => { const v = field(read(d, 'brief.md'), 'Look'); if (!v) return ['todo']; const slug = (v.match(/[a-z0-9]+(?:-[a-z0-9]+)+|[a-z0-9]{4,}/) || [''])[0]; const ok = JSON.parse(fs.readFileSync(path.join(root, 'styles.json'), 'utf8')).some(x => x.slug === slug); if (ok && exists(d, 'prompts.md') && run('make.mjs', ['--lint', path.join(d, 'prompts.md'), '--still']).status === 2) return ['started', 'still prompts in prompts.md fail the lint (hype words, gear words, golden light, no edge-to-edge ending): make.mjs --lint prompts.md --still', 'gate']; return ok ? ['done'] : ['started', `"${v.slice(0, 40)}" has no style slug from the library`]; }, () => [`${S('find.mjs')} "words for the look"`, `${S('rank.mjs')} --idea "the idea" --for shorts --goal explain`]],
  ['locations', 'Locations, gear and sets', 'guides/production.md', d => { if (!exists(d, 'locations.md')) return ['todo']; const r = run('shoot.mjs', ['--check', 'locations', d]); return r.status === 0 ? ['done'] : ['started', (r.stdout.match(/^\d+ problems in .+$/m) || ['sheet to fill'])[0]]; }, d => [`${S('shoot.mjs')} --sheet locations ${rel(d)}`, `${S('shoot.mjs')} --check locations ${rel(d)}`]],
  ['camera', 'Camera', 'guides/camera.md', d => { if (!body(d, 'script.txt').some(l => /SHOT:/i.test(l))) return ['todo', 'add SHOT: lines to script.txt']; const r = run('camera.mjs', ['--check', path.join(d, 'script.txt')]); return r.status === 0 ? ['done'] : ['started', 'camera checks to read']; }, d => [`${S('camera.mjs')} --check ${rel(path.join(d, 'script.txt'))}`]],
  ['schedule', 'Shooting schedule', 'guides/production.md', d => { if (!exists(d, 'schedule.md')) return ['todo']; const r = run('shoot.mjs', ['--check', 'schedule', d]); return r.status === 0 ? ['done'] : ['started', (r.stdout.match(/^\d+ problems in .+$/m) || ['sheet to fill'])[0]]; }, d => [`${S('shoot.mjs')} --sheet schedule ${rel(d)}`, `${S('shoot.mjs')} --check schedule ${rel(d)}`, `${S('shoot.mjs')} --callsheet ${rel(d)} --day 1`]],
  ['light', 'Light', 'guides/lighting.md', d => { if (!exists(d, 'lights.md')) return ['todo']; const scenes = Math.max(1, body(d, 'script.txt').filter(l => /^\[/.test(l.trim())).length), cards = (read(d, 'lights.md').match(/^#{2,3}\s/gm) || []).length, blank = /_{3,}|\bTODO\b|\.\.\./.test(read(d, 'lights.md')); return cards >= scenes && !blank ? ['done'] : ['started', `${cards} light cards for ${scenes} scenes${blank ? ', blanks left' : ''}: one filled card (## heading) per scene`, 'gate']; }, d => [`write a light card per scene (guides/lighting.md), then: ${S('project.mjs')} done light ${rel(d)}`]],
  ['make', 'Make', 'guides/shooting.md, guides/ai-video.md', d => { const n = files(d, 'make', MEDIA).length; const flagged = files(d, 'make', /\.audit\.json$/).filter(f => { try { return !JSON.parse(read(d, 'make/' + f)).clean; } catch { return false; } }); const unaudited = files(d, 'make', VIDEO).filter(f => !exists(d, 'make/' + f + '.audit.json')); if (unaudited.length) return ['started', `${unaudited.length} clip(s) never frame-audited (${unaudited[0]}): framegate.mjs audit make/<clip>`, 'gate']; if (flagged.length) return ['started', `${flagged.length} shot(s) fail the frame audit (${flagged[0].replace('.audit.json', '')}): retake or trim before the edit`, 'gate']; return n ? ['started', `${n} files in make/; mark done when every shot exists`, 'hand'] : ['todo']; }, d => [`${S('make.mjs')} --shoot ${rel(path.join(d, 'script.txt'))} --out ${rel(path.join(d, 'shoot.md'))}`, `${S('make.mjs')} --video ${rel(path.join(d, 'script.txt'))} --style <slug> --shape ${proj(d).shape} --out ${rel(path.join(d, 'prompts.md'))}`]],
  ['edit', 'Edit', 'guides/editing.md', d => { if (!files(d, 'edit', /./).length) return ['todo']; if (exists(d, 'edit/edit.json')) { const r = frameGate(['edl', path.join(d, 'edit', 'edit.json')]); if (r.status) return ['started', (r.stdout.match(/^Edit gate:.*$/m) || ['the edit list fails framegate.mjs edl'])[0], 'gate']; } const cut = newestIn(d, ['edit'], VIDEO); if (cut) { const r = run('pace.mjs', [cut]), fix = r.status ? r.stdout.split('\n').filter(l => /^- /.test(l) && !/no sound at all|silent motion/.test(l)) : []; /* the sound comes at the next stage: a cut with no sound yet is not a pace fault */ if (fix.length) return ['started', `the cut fails its pace check (${fix[0].slice(2, 90)}): pace.mjs ${rel(cut)}`, 'gate']; } const p = proj(d); if ((p.done || {}).edit && p.editPrint && p.editPrint !== editPrint(d)) return ['started', 'the voice, script or edit list changed after the picture was locked: every cut is checked again (framegate.mjs edl, then the frame audit), then project.mjs done edit', 'gate']; return ['started', 'mark done when the picture is locked', 'hand']; }, d => [`${S('edit.mjs')} --list`, `${S('notes.mjs')} ${rel(d)}  (open review notes: fix each before the stop)`, `${S('handoff.mjs')} ${rel(d)}  (the cut for Resolve, Premiere or FilmCraft)`]],
  ['sound', 'Sound', 'guides/sound.md', d => { if (!files(d, 'sound', AUDIO).length) return ['todo']; if (exists(d, 'order.json') && !exists(d, 'sound/spots.json')) return ['started', 'spot every sound before mixing (each action, place, fast move, reveal; layers and pan): sounddesign.mjs spot ' + rel(path.join(d, 'order.json')) + ' --palette "..." --out ' + rel(path.join(d, 'sound', 'spots.md')), 'gate']; if (exists(d, 'sound/spots.json')) { const film = newestIn(d, ['out', 'edit'], VIDEO), stem = re => files(d, 'sound', re).map(f => path.join(d, 'sound', f))[0], v = stem(/^voice.*\.(wav|mp3|flac|m4a)$/i), m = stem(/^music.*\.(wav|mp3|flac|m4a)$/i); if (!film) return ['started', 'no cut in out/ or edit/ to check the spotted sounds against: sounddesign.mjs check sound/spots.json <film>', 'gate']; if (run('sounddesign.mjs', ['check', path.join(d, 'sound', 'spots.json'), film, ...(v ? ['--voice', v] : []), ...(m ? ['--music', m] : [])]).status !== 0) return ['started', `the spotted sounds do not land in ${path.basename(film)}: sounddesign.mjs check ${rel(path.join(d, 'sound', 'spots.json'))} ${rel(film)}`, 'gate']; if (boundCues(d) && run('sounddesign.mjs', ['verify', path.join(d, 'sound', 'spots.json'), film]).status === 2) return ['started', `a bound sound file is not heard on its time in ${path.basename(film)}: sounddesign.mjs verify ${rel(path.join(d, 'sound', 'spots.json'))} ${rel(film)}`, 'gate']; } return ['started', 'mark done when the mix passes mix.mjs --check', 'hand']; }, d => [`${S('say.mjs')} ${rel(d)} --voice voice-script.txt  (the script for the voice tool, names spelled as said)`, `${S('mix.mjs')} --voice voice.wav --music music.mp3 ${rel(path.join(d, 'sound', 'mix.wav'))} --for ${proj(d).for}`]],
  ['finish', 'Finish', 'guides/colour.md, guides/captions.md', d => { const v = files(d, 'out', VIDEO); if (!v.length) return ['todo']; const newest = Math.max(...v.map(f => fs.statSync(path.join(d, 'out', f)).mtimeMs)); if (!/RESULT: PASS/.test(read(d, 'out/qc.txt'))) return ['started', 'run qc.mjs on the delivered file: frame audit, flashing, colour-blind sheet and captions must pass', 'gate']; if (fs.statSync(path.join(d, 'out', 'qc.txt')).mtimeMs < newest - 1000) return ['started', 'qc.txt is older than the export: run qc.mjs again on the file you deliver', 'gate']; const film = v.find(f => fs.statSync(path.join(d, 'out', f)).mtimeMs === newest); if (run('provenance.mjs', ['check', path.join(d, 'out', film)]).status === 2) return ['started', `${film} has no build record, or was changed after it was built: rebuild it with render.mjs or export.mjs (provenance.mjs check)`, 'gate']; { const fp = path.join(d, 'out', film); const sc = run('soundcheck.mjs', [fp, ...(proj(d).silent ? ['--silent-ok'] : [])]); if (sc.status !== 0) return ['started', /no sound track/.test(sc.stdout) ? `${film} has no sound track: add the mix, or set "silent": true in project.json if it is silent on purpose` : `the sound of ${film} fails its numbers (loudness, peaks, silence, hits, the bed under the voice): soundcheck.mjs ${rel(fp)}`, 'gate']; if (boundCues(d) && run('sounddesign.mjs', ['verify', path.join(d, 'sound', 'spots.json'), fp]).status === 2) return ['started', `a bound sound file is not heard on its time in ${film}: sounddesign.mjs verify ${rel(path.join(d, 'sound', 'spots.json'))} ${rel(fp)}`, 'gate']; if (exists(d, 'order.json')) { if (run('pins.mjs', ['verify', path.join(d, 'order.json'), fp]).status === 2) return ['started', `${film} does not follow the stored order (cuts off their pins, or out of order): pins.mjs verify ${rel(path.join(d, 'order.json'))} ${rel(fp)}`, 'gate']; if (run('score.mjs', [fp, '--order', path.join(d, 'order.json')]).status === 2) return ['started', `${film} fails its measured grade (sharpness, jitter, stutter, blended frames, dead stretches, shot length, jump cuts): score.mjs ${rel(fp)} --order ${rel(path.join(d, 'order.json'))}`, 'gate']; } } return ['done']; }, d => [`${S('grade.mjs')} --check film.mp4`, `${S('qc.mjs')} film.mp4 --project ${rel(d)} --ass captions.ass --thumb thumb.jpg`, `${S('export.mjs')} film.mp4 ${rel(path.join(d, 'out'))} --for ${proj(d).for}`]],
  ['screen', 'Test screening', 'guides/screening.md', d => { if (!exists(d, 'screening.md')) return ['todo']; const r = run('screen.mjs', ['--read', path.join(d, 'screening.md'), '--script', path.join(d, 'script.txt')]), dec = (read(d, 'screening.md').split('## Decided')[1] || '').split(/\n## /)[0].replace(/<!--[\s\S]*?-->/g, '').trim(); return r.status === 0 || (r.status === 2 && dec && !/only \d viewer/.test(r.stdout)) ? ['done'] : ['started', (r.stdout.match(/^\d+ viewers?/m) || ['no viewers'])[0] + (r.status === 2 ? '; fix or note under Decided' : '')]; }, d => [`${S('screen.mjs')} --sheet ${rel(path.join(d, 'screening.md'))} --seconds ${proj(d).seconds || 60} --script ${rel(path.join(d, 'script.txt'))}`, `${S('screen.mjs')} --read ${rel(path.join(d, 'screening.md'))} --script ${rel(path.join(d, 'script.txt'))}`]],
  ['package', 'Package', 'guides/publishing.md', d => { if (!files(d, 'out', /thumb|cover/i).length) return ['todo']; const v = files(d, 'out', VIDEO).filter(f => !/thumb|cover|short|cut/i.test(f)); for (const f of v) { const r = frameGate(['handover', path.join(d, 'out', f), '--project', d]); if (r.status) return ['started', 'not ready to send ' + f + ': ' + ((r.stdout.match(/NOT READY TO SEND: (.*)/) || [])[1] || 'framegate.mjs handover fails'), 'gate']; } return ['done']; }, d => [`${S('thumb.mjs')} --pic frame.jpg --text "..." --look yellow-box ${rel(path.join(d, 'out', 'thumb'))}`, `${S('publish.mjs')} --plan --for ${proj(d).for}`]],
  ['deliver', 'Delivery and press', 'guides/production.md', d => { if (!exists(d, 'deliver.md')) return ['todo']; const r = run('shoot.mjs', ['--check', 'deliver', d]); return r.status === 0 ? ['done'] : ['started', (r.stdout.match(/^\d+ problems in .+$/m) || ['sheet to fill'])[0]]; }, d => [`${S('shoot.mjs')} --sheet deliver ${rel(d)}`, `${S('shoot.mjs')} --check deliver ${rel(d)}`, `${S('shoot.mjs')} --dcp <master.mp4>  (only for cinemas and festivals)`]],
  ['publish', 'Publish', 'guides/publishing.md', d => { if (/^\|[^\n]*\|\s*unresolved\s*\|\s*$/im.test(read(d, 'rights.md'))) return ['started', 'rights.md has an asset marked unresolved: clear it or replace it before posting (rights.mjs --check rights.md)', 'gate']; { const rc = exists(d, 'rights.md') ? run('rights.mjs', ['--check', path.join(d, 'rights.md'), '--money', proj(d).money ? 'yes' : 'no']) : null; if (!rc || rc.status !== 0) return ['started', rc ? `the rights check fails against this project's policy (${(rc.stdout.match(/^\d+ assets, \d+ problems/m) || ['problems'])[0]}): rights.mjs --check rights.md` : 'no rights.md: every film is posted with its rights sheet checked (rights.mjs --sheet rights.md)', 'gate']; } const v = files(d, 'out', VIDEO).sort((a, b) => fs.statSync(path.join(d, 'out', b)).mtimeMs - fs.statSync(path.join(d, 'out', a)).mtimeMs); if (v.length && run('framegate.mjs', ['handover', path.join(d, 'out', v[0]), '--project', d]).status !== 0) return ['started', `${v[0]} fails the handover (fresh clean audit, qc, build record): framegate.mjs handover out/${v[0]} --project`, 'gate']; return ['manual']; }, d => [`${S('publish.mjs')} --plan --for ${proj(d).for}`, `then: ${S('project.mjs')} done publish ${rel(d)}`]],
  ['promote', 'Promote', 'guides/promote.md', d => { const bad = files(d, 'out', VIDEO).filter(f => { const a = path.join(d, 'out', f + '.audit.json'); if (!fs.existsSync(a) || fs.statSync(a).mtimeMs < fs.statSync(path.join(d, 'out', f)).mtimeMs - 1000) return true; try { return !JSON.parse(fs.readFileSync(a, 'utf8')).clean; } catch { return true; } }); if (bad.length) return ['started', `${bad.length} file(s) in out/ without a fresh, clean frame audit (${bad[0]}): framegate.mjs audit out/<file> before it goes out`, 'gate']; return ['manual']; }, d => [`${S('promote.mjs')} --plan ${rel(d)}`, `${S('promote.mjs')} --cuts ${rel(path.join(d, 'script.txt'))}   (long videos: the moments for cut-downs)`, `${S('project.mjs')} done promote ${rel(d)}`]],
  ['measure', 'Measure and learn', 'guides/measure.md', d => proj(d).results?.length ? ['done'] : ['manual'], d => [`${S('project.mjs')} log ${rel(d)} --views <n> --ctr <percent> --retention <percent> --note "what you learned"`, `${S('measure.mjs')} --read <your Studio export>.csv   and   --retention <curve>.csv --script ${rel(path.join(d, 'script.txt'))}`]],
  ['money', 'Make money', 'guides/money.md', d => { const m = read(d, 'money.md'), st = field(m, 'Streams'), earned = (proj(d).results || []).some(r => r.earned !== undefined) || field(m, 'Earned after a month'); if (/^## Deal:/m.test(m) && run('money.mjs', ['--deal', d]).status === 2) return ['started', 'a deal is not written down in full: money.mjs --deal']; return st && earned ? ['done'] : st ? ['started', 'log what it earned: project.mjs log --earned'] : ['manual']; }, d => [`${S('money.mjs')} --plan --level ${proj(d).level || 'first'}`, `${S('money.mjs')} --check --for ${proj(d).for} --subs <n> --hours <n> --shorts-views <n>`, `${S('money.mjs')} --sponsor --views <median views>`, `${S('money.mjs')} --deal ${rel(d)} --brand <name>  (a deal written down in full)`, `fill ${rel(path.join(d, 'money.md'))}, then after a month: ${S('project.mjs')} log ${rel(d)} --earned <amount>`]],
  ['archive', 'Archive and reuse', 'guides/archive.md', d => !exists(d, 'archive.json') ? ['todo'] : (proj(d).backups || []).length ? ['done'] : ['started', 'back it up off this drive: archive.mjs --backup'], d => [`${S('archive.mjs')} --pack ${rel(d)}`, `${S('archive.mjs')} --backup ${rel(d)} --to <second drive or rclone remote>`, `${S('archive.mjs')} --keep <file> --as character|music|sound|template|look ${rel(d)}`, `${S('archive.mjs')} --next ${rel(d)}`]],
];
const KEYS = STAGES.map(s => s[0]);
// the road: not every project needs every stage. Film-set stages are off until a project needs them; a stage that does not fit is skipped with a reason. The stops and posting are never skipped.
const EXTRA = ['finance', 'crew', 'locations', 'schedule', 'deliver'], KEEP = ['purpose', 'light', 'package', 'publish'], ALWAYS = ['camera']; // ALWAYS: the maker wants these on every road, drawn films included (framing is checked, not assumed from the storyboard)
const road = d => { const p = proj(d), add = p.extras || [], skip = Object.keys(p.skip || {}).filter(k => !ALWAYS.includes(k)); return KEYS.filter(k => (!EXTRA.includes(k) || add.includes(k)) && !skip.includes(k)); };
// the post date is the maker's, never ours: { date, said } with their own words beside it; an old plain string has no words, so the plan stage stops on it
export const postOf = p => { const v = p && p.post; if (!v) return { date: '', said: '' }; if (typeof v === 'object') return { date: String(v.date || ''), said: String(v.said || '').trim() }; return { date: String(v), said: '' }; };
const postShow = p => { const { date, said } = postOf(p); return date || (said ? 'as soon as it is good' : ''); };
function postFrom(o) { // --post and --said, checked: a date only with the maker's words
  if (o.post === undefined) return null;
  const v = String(o.post === true ? '' : o.post).trim(), said = o.said && o.said !== true ? String(o.said).trim() : '';
  if (/^(soon|asap|when it'?s good|as soon as it'?s good)$/i.test(v)) return { date: '', said: said || "as soon as it's good" };
  const real = /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(new Date(v + 'T12:00:00Z')) && new Date(v + 'T12:00:00Z').toISOString().slice(0, 10) === v; // 2027-02-30 is not a day
  if (said && (said.length < 2 || /^(true|false|yes|no|y|n|ok|x|-|\.|none|n\/a|tbd)$/i.test(said))) throw new Error(`--said is the maker's own words about when to post (such as "the 18th, after school starts"), not "${said}"`);
  if (!real) throw new Error(`--post is a date (YYYY-MM-DD) the maker gave, or soon ("as soon as it's good")`);
  if (!said) throw new Error(`A post date goes in only with the maker's own words beside it: --post ${v} --said "<what they said>". Never set, assume or default a date: ask once "when do you want to post?" ("as soon as it's good" is the plain answer)`);
  return { date: v, said };
}
const proj = d => ({ for: 'shorts', shape: '9:16', ...JSON.parse(read(d, 'project.json') || '{}') });
function scheduleCmd(d) { const p = proj(d); return `${S('brief.mjs')} --schedule --post ${postOf(p).date || "<the maker's date>"} --for ${p.for} --seconds ${p.seconds || 60} --level ${p.level || 'first'}`; }

function find(dir) {
  let d = path.resolve(dir || '.');
  for (let i = 0; i < 4; i++) { if (fs.existsSync(path.join(d, 'project.json'))) return d; const up = path.dirname(d); if (up === d) break; d = up; }
  console.error(`No project.json in ${path.resolve(dir || '.')}. Start one: ${S('project.mjs')} new "title"`); process.exit(1);
}
function states(d, only) {
  const p = proj(d), marks = p.done || {}, why = p.because || {};
  const on = road(d);
  return STAGES.filter(([k]) => on.includes(k) && (!only || k === only)).map(([k, title, guide, check, cmds]) => {
    let [state, note, gate] = check(d);
    // a gate refuses: a hand mark never gets past a failing check (rules learned from failures live in checks, not checklists).
    // A stage that waits for the maker's hand ('manual', or 'hand') takes a plain mark; any other failing check takes a mark only with a reason
    if (marks[k] && state !== 'done' && gate !== 'gate') {
      if (state === 'manual' || gate === 'hand') { state = 'done'; note = 'marked by hand'; }
      else if (why[k]) { state = 'done'; note = 'passed by hand: ' + why[k]; }
      else note = `${note || 'the check is not passed'}; marked by hand with no reason, so the check stands: ${S('project.mjs')} done ${k} --because "..."`;
    }
    if (state === 'manual') state = 'todo';
    return { k, title, guide, state, note, reopen: !!(gate === 'gate' && marks[k]), cmds: cmds(d) };
  });
}

// ---- the second brain: picks + results across all the maker's videos
const STAGE_FILES = { purpose: ['brief.md'], idea: ['ideas.txt', 'brief.md'], research: ['facts.md'], plan: ['brief.md', 'budget.txt'], rights: ['rights.md'], screen: ['screening.md'], money: ['money.md', 'project.json'], archive: ['archive.json'], script: ['script.txt'], board: ['board/'], look: ['brief.md'], camera: ['script.txt'], light: ['lights.md'], finance: ['finance.md'], crew: ['crew.md'], locations: ['locations.md'], schedule: ['schedule.md', 'callsheets/'], deliver: ['deliver.md'], make: ['make/', 'shoot.md', 'prompts.md'], edit: ['edit/'], sound: ['sound/'], finish: ['out/'], package: ['out/'], publish: ['project.json'], promote: ['project.json'], measure: ['project.json'] };
const PICK_STAGE = { look: 'look', director: 'plan', hook: 'script', title: 'package', thumb: 'package', music: 'sound', voice: 'sound', length: 'plan', for: 'purpose' };
const METRICS = ['views', 'ctr', 'retention', 'earned'];
const band = n => !n ? '' : n <= 30 ? 'up to 30 s' : n <= 60 ? '31-60 s' : n <= 180 ? '1-3 min' : n <= 600 ? '3-10 min' : 'over 10 min';
const med = a => { const b = [...a].sort((x, y) => x - y), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
function picksOf(d) {
  const p = proj(d), out = { for: p.for, length: band(p.seconds) };
  const look = field(read(d, 'brief.md'), 'Look'), slug = (look.match(/[a-z0-9]+(?:-[a-z0-9]+)+/) || [''])[0];
  if (slug) out.look = slug;
  return Object.fromEntries(Object.entries({ ...out, ...(p.picks || {}) }).filter(([, v]) => v));
}
function videosIn(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).map(f => path.join(dir, f)).filter(f => fs.existsSync(path.join(f, 'project.json'))).map(d => {
    const p = proj(d), r = (p.results || []).slice(-1)[0] || null; return { d, title: p.title, picks: picksOf(d), result: r };
  });
}
function learn(dir) {
  const vids = videosIn(dir), scored = vids.filter(v => v.result), lessons = [], usual = {};
  for (const m of METRICS) { const xs = scored.map(v => v.result[m]).filter(x => typeof x === 'number' && x > 0); if (xs.length) usual[m] = med(xs); }
  const groups = {};
  for (const v of scored) for (const [k, val] of Object.entries(v.picks)) for (const m of METRICS) {
    const x = v.result[m]; if (typeof x !== 'number' || !usual[m]) continue;
    (groups[`${k}\t${val}\t${m}`] ||= []).push(x / usual[m] - 1);
  }
  for (const [key, lifts] of Object.entries(groups)) {
    const [what, value, metric] = key.split('\t'), m = med(lifts), same = lifts.filter(l => Math.sign(l) === Math.sign(m)).length;
    if (scored.every(v => v.picks[what] === value)) continue; // everything shares it: nothing to compare
    const kind = lifts.length < 3 ? (Math.abs(m) < 0.1 ? 'noise' : 'hint') : same === lifts.length && Math.abs(m) >= 0.1 ? (m > 0 ? 'rule: keep it' : 'rule: stop it') : 'mixed';
    if (kind !== 'noise') lessons.push({ what, value, metric, videos: lifts.length, lift: +m.toFixed(2), kind, stage: PICK_STAGE[what] || 'plan' });
  }
  lessons.sort((a, b) => (b.kind.startsWith('rule') - a.kind.startsWith('rule')) || Math.abs(b.lift) - Math.abs(a.lift));
  return { folder: dir, videos: vids.length, withResults: scored.length, usual, lessons, updated: new Date().toISOString().slice(0, 10) };
}
const say = l => `${l.what} "${l.value}": ${l.metric} ${l.lift > 0 ? '+' : ''}${Math.round(l.lift * 100)}% against your usual over ${l.videos} video${l.videos > 1 ? 's' : ''} (${l.kind})`;
function brainFor(d, stage) {
  const b = learn(path.dirname(d)), L = b.lessons.filter(l => !stage || l.stage === stage);
  if (!b.withResults) return '';
  return L.length ? `\nYour own numbers (${b.withResults} videos with results):\n${L.slice(0, 5).map(l => '  - ' + say(l)).join('\n')}\n` : '';
}

// ---- questions: asked before anything is made. Each has a link to read when the maker is not sure.
const SITE = 'https://shihaanhussain.github.io/odysseus', GH = 'https://github.com/shihaanhussain/odysseus';
const web = g => (g.match(/guides\/([a-z-]+)\.md/g) || []).map(x => `${SITE}/${x.slice(7, -3)}-guide/`).join(' ');
// seven short questions, each one line with options, that still cover everything: two answers share a question where they belong together
const QUESTIONS = [
  { key: 'title', q: 'What is it about, in one line?', options: ['A topic I have', 'Help me find an idea', 'A product or service', 'A story'], unsure: `${SITE}/idea-guide/`, flag: 'the title' },
  { key: 'who', q: 'Who is it for, and what should they feel or do at the end?', options: ['Beginners, learn one thing', 'Fans, feel something', 'Kids or students', 'Buyers, buy or book', 'Anyone, laugh and share', 'Followers, follow for more'], unsure: `${SITE}/lifecycle-guide/`, flag: '--who --will' },
  { key: 'for', q: 'Where, how long, and by when?', options: ['Shorts, Reels or TikTok, under 1 min', 'Facebook or Instagram, 1-3 min', 'YouTube, 8-20 min', 'A client or website', "When to post: as soon as it's good, or a date you choose (never one we pick)"], unsure: `${SITE}/publishing-guide/`, flag: '--for --seconds --post' },
  { key: 'have', q: 'What do you already have, and any references you love (send as many as you like: pictures of the look, thumbnails, videos, voices, music, sound effects)?', options: ['My face or voice', 'Footage or photos', 'A brand, colours, music', 'References to send', 'Nothing yet'], multi: true, unsure: `${SITE}/plan-guide/`, flag: '--have' },
  { key: 'edge', q: 'What should make it better than the rest on this topic?', options: ['An angle only I have', 'A look nobody in the niche uses', 'Deeper research and proof', 'Directed like a film (show me directors)', 'You decide'], unsure: `${SITE}/direction-guide/`, flag: '--edge --director' },
  { key: 'make', q: 'How should it be made, and what can it spend?', options: ['Free, open source on my computer', 'Online tools, free tiers', 'Paid AI, credits I have', 'A real budget, best tools', 'You decide'], unsure: `${SITE}/plan-guide/`, flag: '--make open|online|paid|mix --budget' },
  { key: 'rights', q: 'Is it true or made up, and what may go in it?', options: ['True: every fact checked', 'Made up: a story', 'Copyright-free only: my own work, CC0, public domain', 'CC BY with a credit line is fine too', 'Licensed material is fine, with proof'], multi: true, unsure: `${SITE}/rights-guide/`, flag: '--kind fact|fiction --rights copyright-free|licensed --credit-ok yes|no' },
  { key: 'level', q: 'Your first video, and will it earn money?', options: ['First video, no money yet', 'First video, it must earn', 'I post often, it earns', 'Pro or client work'], unsure: `${SITE}/money-guide/`, flag: '--level first|good|pro --earns' },
];
if (cmd === 'questions' || cmd === 'ask') {
  if (!o.light && preference() === undefined) QUESTIONS.push({ key: 'studio', flag: '--studio yes|no', q: offer, options: ['Yes', 'No'], unsure: 'Off unless you say yes. Record with --studio yes or --studio no.' });
  if (o.json) { console.log(JSON.stringify({ ask: 'all at once, before making anything', questions: QUESTIONS, browse: { styles: SITE + '/', guides: SITE + '/lifecycle-guide/', code: GH, example: GH + '/tree/main/plugin/skills/odysseus/examples' } }, null, 1)); process.exit(0); }
  console.log(`Ask these before making anything, in one go. Offer the options, always allow "you decide", and give the link to anyone who is not sure.\n`);
  QUESTIONS.forEach((x, i) => console.log(`${String(i + 1).padStart(2)}. ${x.q}\n    ${x.options.join(' / ')}\n    Not sure? ${x.unsure}\n`));
  console.log(`Easier as one form the maker clicks through: ${S('pick.mjs')} ask --open yes (the answers come back in answers.json).\n`);
  console.log(`Still unsure what to make? Browse the styles at ${SITE}/ , the whole road at ${SITE}/lifecycle-guide/ , worked examples at ${GH}/tree/main/plugin/skills/odysseus/examples\n\nThen record the answers:\n  ${S('project.mjs')} new "<title>" --for shorts --seconds 45 --who "..." --will "..." --have "..." --edge "..." --make open --budget free --earns no --level first --kind fact --rights copyright-free --post YYYY-MM-DD`);
  process.exit(0);
}

// ---- new
if (cmd === 'new') {
  const title = rest.join(' ').trim();
  if (!title) { console.error(`${S('project.mjs')} new "title" [--for shorts] [--post YYYY-MM-DD --said "the maker's words"]`); process.exit(1); }
  const post = postFrom(o);
  const plat = String(o.for || 'shorts').toLowerCase(), long = /youtube|long/.test(plat) && !/short/.test(plat);
  const date = post && post.date ? post.date : new Date().toISOString().slice(0, 10); // the folder name: the post date, or the day the project was made
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50);
  const d = path.resolve(o.in && o.in !== true ? o.in : '.', `${date}-${slug}`);
  if (fs.existsSync(d) && fs.readdirSync(d).length) { console.error(`${d} already exists and is not empty.`); process.exit(1); }
  for (const sub of ['board', 'assets', 'make', 'edit', 'sound', 'out']) fs.mkdirSync(path.join(d, sub), { recursive: true });
  const p = { title, for: plat, shape: long ? '16:9' : (plat === 'square' ? '1:1' : '9:16'), seconds: +(o.seconds || (long ? 600 : 60)), post: post || '', level: String(o.level || 'first'), created: new Date().toISOString().slice(0, 10), done: {}, results: [] };
  fs.writeFileSync(path.join(d, 'project.json'), JSON.stringify(p, null, 2) + '\n');
  run('brief.mjs', ['--brief', path.join(d, 'brief.md')]);
  // the intake answers (project.mjs questions) go straight into the brief, so stage 0 is never asked twice
  const ans = k => { const v = o[k] ?? (k === 'will' ? o.after : undefined); return v && v !== true ? String(v).trim() : ''; }; // --after: the 2.39.0 name for --will
  const put = (t, k, v) => v ? t.replace(new RegExp(`(\\*\\*${k}:\\*\\*)[^\\n]*`), `$1 ${v}`) : t;
  let bt = read(d, 'brief.md').replace('# Brief: ______', `# Brief: ${title}`);
  if (ans('who') || ans('will')) bt = bt.replace(/This is for ______ who want ______; after watching they will ______\./, `This is for ${ans('who') || '______'}${ans('want') ? ' who want ' + ans('want') : ''}; after watching they will ${ans('will') || '______'}.`);
  for (const [k, v] of [['Who', ans('who')], ['Where', ans('where') || plat], ['After watching they will', ans('will')], ['Length and shape', `${p.seconds} seconds, ${p.shape}`], ['What we already have', ans('have')], ['Budget', ans('budget')], ['Post date', post ? (post.date ? `${post.date} (the maker: "${post.said}")` : `as soon as it is good (the maker: "${post.said}")`) : ''], ['Direction', ans('director')], ['The vision', ans('edge')]]) bt = put(bt, k, v);
  fs.writeFileSync(path.join(d, 'brief.md'), bt);
  p.answers = Object.fromEntries([['Who', ans('who')], ['Where', ans('where') || plat], ['After watching they will', ans('will')], ['Length and shape', `${p.seconds} seconds, ${p.shape}`], ['What we already have', ans('have')]].filter(([, v]) => v)); p.answers.asked = new Date().toISOString().slice(0, 10);
  if (ans('edge')) p.edge = ans('edge');
  if (ans('make')) p.make = ans('make'); // advise.mjs reads it: which tools to suggest
  if (ans('earns')) p.money = /^(y|yes|true)/i.test(ans('earns'));
  Object.assign(p, policyFields(o)); // --kind, --rights, --credit-ok: never guessed, asked at purpose when missing
  if (ans('director')) p.picks = { ...(p.picks || {}), director: ans('director') };
  fs.writeFileSync(path.join(d, 'project.json'), JSON.stringify(p, null, 2) + '\n');
  fs.writeFileSync(path.join(d, 'money.md'), `# Money: ${title}\n\nSee guides/money.md and money.mjs --plan.\n\n**Streams:** \n<!-- ad share, affiliate links, sponsor, own product, client work, none yet -->\n\n**Labels set:** \n<!-- paid promotion box, affiliate links marked, said in the video -->\n\n**Earned after a month:** \n<!-- also: project.mjs log --earned <amount> -->\n`);
  run('facts.mjs', ['--sheet', title, path.join(d, 'facts.md')]);
  fs.writeFileSync(path.join(d, 'budget.txt'), run('brief.mjs', ['--budget', 'new']).stdout);
  fs.writeFileSync(path.join(d, 'ideas.txt'), `# One idea per line. Score each 1-5:  idea | click 4 | make 3 | edge 5\n${title}\n`);
  fs.writeFileSync(path.join(d, 'script.txt'), `# One shot per block. See guides/script.md and guides/storyboard.md.\n# [0:00] SEE: what we see  SHOT: MS, eye level, still  AT: place  WHO: person\n# HEAR: the words\n`);
  fs.writeFileSync(path.join(d, 'README.md'), `# ${title}\n\n${p.for}, ${p.shape}, about ${p.seconds} seconds${postShow(p) ? ', post ' + postShow(p) : ''}.\n\nWhere things are: brief.md (the plan page), ideas.txt, facts.md (sources), budget.txt, script.txt (the board script), board/ (shot list, boards, animatic), assets/ (pictures, footage, music: licences in facts.md), make/ (shots, named shot01_v01), edit/, sound/, out/ (exports, thumbnails, captions).\n\nWhat to do next: ${S('project.mjs')} next ${rel(d)}\n`);
  const b = learn(path.dirname(d)), keep = b.lessons.filter(l => l.lift > 0).slice(0, 5), avoid = b.lessons.filter(l => l.lift < 0).slice(0, 3);
  if (preference(o.studio) === true) launch(d);
  console.log(`Made ${d}${b.withResults ? `\n\nFrom your ${b.withResults} earlier videos with results:${keep.length ? '\n  worked: ' + keep.map(say).join('\n          ') : ''}${avoid.length ? '\n  did worse: ' + avoid.map(say).join('\n             ') : ''}${!keep.length && !avoid.length ? ' nothing stands out yet. Record your picks (project.mjs pick look <slug>) so the next videos can be compared.' : ''}` : ''}\n\n${tokenTips(p, d)}\n\nNext: ${S('project.mjs')} next ${rel(d)}`);
  process.exit(0);
}

// ---- token tips: what this video will cost in tokens and how to keep it down, said once when the project starts
function tokenTips(p, d) {
  const homes = [path.join(os.homedir(), '.claude', 'skills'), path.join(process.cwd(), '.claude', 'skills'), path.join(root, '..')];
  const has = n => homes.some(h => fs.existsSync(path.join(h, n, 'SKILL.md')));
  const diet = ['rainman', 'caveman'].find(has), big = (p.seconds || 60) > 180, T = [];
  T.push(big ? 'this is a long video: run each stage in its own chat (agents.mjs brief <stage> carries what it needs), so no chat grows huge' : 'a short video fits in one chat; open a new chat if this one gets long, and carry on with agents.mjs go');
  T.push(diet ? `${diet} is installed: say "${diet}" to answer and read with fewer tokens (checks and stops stay)` : 'a token-saving skill such as rainman or caveman cuts what the chat says and reads');
  T.push('films drawn in code cost no tokens to render; the tokens go on writing the film and reading check results');
  const mine = run('tokens.mjs', ['tips', d]).stdout.trim();
  return (mine ? mine + '\n' : '') + 'Save tokens (if needed): ' + T.join('; ') + '.';
}

// ---- date: the post date, only in the maker's words
if (cmd === 'date') {
  const d = find(rest[0]), p = JSON.parse(read(d, 'project.json'));
  if (o.post === undefined) { const po = postOf(p); console.log(po.date || po.said ? `Post: ${po.date || 'as soon as it is good'}${po.said ? ` (the maker: "${po.said}")` : ' (no words from the maker: ask them, then record it)'}` : 'No post date: ask the maker once, "when do you want to post?" ("as soon as it\'s good" is the plain answer). Never set one yourself.'); process.exit(0); }
  p.post = postFrom(o); fs.writeFileSync(path.join(d, 'project.json'), JSON.stringify(p, null, 2));
  const bf = path.join(d, 'brief.md'); if (fs.existsSync(bf)) fs.writeFileSync(bf, fs.readFileSync(bf, 'utf8').replace(/(\*\*Post date:\*\*)[^\n]*/, `$1 ${p.post.date || 'as soon as it is good'} (the maker: "${p.post.said.replace(/\$/g, '$$$$')}")`));
  console.log(`Post: ${p.post.date || 'as soon as it is good'} (the maker: "${p.post.said}")`); process.exit(0);
}

// ---- done / undo
if (cmd === 'done' || cmd === 'undo') {
  const k = rest[0]; if (!KEYS.includes(k)) { console.error('Stages: ' + KEYS.join(' ')); process.exit(1); }
  const d = find(rest[1]), p = JSON.parse(read(d, 'project.json'));
  p.done = p.done || {}; if (cmd === 'done') p.done[k] = new Date().toISOString().slice(0, 10); else delete p.done[k];
  if (cmd === 'done' && o.because === true) { console.error('Say why, in words: --because "the maker checked the sources by hand"'); process.exit(1); }
  p.because = p.because || {}; if (cmd === 'done' && o.because) { // the reason a hand mark passes a failing check: the maker's own logged yes to it (F8), counted with the overrides
    const now = states(d, k).find(s => s.k === k), asked = (p.askedBecause || {})[k]; // F8: the yes is said after the maker was shown what fails and why
    if (!o['maker-said'] || o['maker-said'] === true || !asked || asked.because !== String(o.because)) {
      p.askedBecause = { ...(p.askedBecause || {}), [k]: { ms: Date.now(), because: String(o.because) } }; delete p.done[k]; fs.writeFileSync(path.join(d, 'project.json'), JSON.stringify(p, null, 2) + '\n');
      console.error(`Show the maker this: ${k} ${now && now.state !== 'done' ? `fails (${now.note})` : 'is marked by hand'}, and it would pass by hand because "${o.because}". On their yes, run the same command with --maker-said "<their whole answer>".`); process.exit(2);
    }
    const yes = needYes(o['maker-said'], `Passing ${k} by hand (${o.because}) needs the maker's yes.`, { since: asked.ms, folder: d, chatOnly: true }); delete p.askedBecause[k];
    p.because[k] = String(o.because); p.overrides = [...(p.overrides || []), { date: p.done[k], stage: k, by: 'project.mjs done --because', because: String(o.because), said: yes.said }];
    fs.mkdirSync(path.join(d, 'watchdog'), { recursive: true }); fs.appendFileSync(path.join(d, 'watchdog', 'overrides.md'), `- ${p.done[k]} ${k} (project.mjs done --because): ${o.because}; the maker said "${yes.said}"\n`);
  } else delete p.because[k];
  if (k === 'edit') { if (cmd === 'done') p.editPrint = editPrint(d); else delete p.editPrint; }
  fs.writeFileSync(path.join(d, 'project.json'), JSON.stringify(p, null, 2) + '\n');
  const now = cmd === 'done' && states(d, k).find(s => s.k === k);
  console.log(`${k}: ${cmd === 'undo' ? 'not done' : now && now.state !== 'done' ? `marked, but the check still fails (${now.note})` : 'done' + (p.because[k] ? ` (passed by hand: ${p.because[k]})` : '')}.`); process.exit(0);
}

// ---- pick / files / learn
if (cmd === 'policy') {
  const d = find(rest[0]), pf = path.join(d, 'project.json'), p = JSON.parse(read(d, 'project.json')), add = policyFields(o);
  if (Object.keys(add).length) { Object.assign(p, add); p.policySet = new Date().toISOString().slice(0, 10); fs.writeFileSync(pf, JSON.stringify(p, null, 2) + '\n'); }
  console.log(`${p.title || rel(d)}\n  truth:  ${p.kind === 'fiction' ? 'fiction, a made-up story: the script is not checked against a fact sheet' : p.kind === 'fact' ? 'fact: every number, name, date and quote is checked against facts.md' : 'not said (treated as fact: the script is checked against facts.md)'}\n  rights: ${p.rights === 'licensed' ? 'licensed: copyrighted material with a licence and proof' : p.rights === 'copyright-free' ? `copyright-free: own work, CC0 and public domain${p.creditOk ? ', and CC BY with its credit' : ' (no credit-required licences)'}` : 'not chosen: ask the maker (--rights copyright-free|licensed)'}`);
  process.exit(0);
}

if (cmd === 'pick') {
  const [what, value, dir] = rest; if (!what || !value) { console.error(`${S('project.mjs')} pick <what> <value> [folder]   e.g. pick look film-noir, pick hook question, pick thumb face-and-word`); process.exit(1); }
  const d = find(dir), p = JSON.parse(read(d, 'project.json')), w = what.toLowerCase(), was = (p.picks || {})[w];
  p.picks = { ...(p.picks || {}), [w]: value };
  // changing what was already chosen is a suggestion until the maker says yes (--yes): the watchdog's promise check holds it (guides/megamind.md)
  if (was && was !== value && !o.yes) p.suggested = { ...(p.suggested || {}), [w]: { from: (p.suggested || {})[w]?.from || was, to: value } };
  else if (p.suggested && (o.yes || (p.suggested[w] && p.suggested[w].from === value))) { delete p.suggested[w]; if (!Object.keys(p.suggested).length) delete p.suggested; }
  fs.writeFileSync(path.join(d, 'project.json'), JSON.stringify(p, null, 2) + '\n');
  if (p.suggested && p.suggested[w]) console.log(`This changes the ${w} chosen before ("${p.suggested[w].from}"): it is a suggestion until the maker says yes. With their yes: ${S('project.mjs')} pick ${w} ${value} ${rel(d)} --yes`);
  console.log(`Picked ${what}: ${value}. Picks: ${Object.entries(picksOf(d)).map(([k, v]) => k + ' ' + v).join(', ')}`); process.exit(0);
}
if (cmd === 'stage') {
  const k = rest[0]; if (!KEYS.includes(k)) { console.error('Stages: ' + KEYS.join(' ')); process.exit(1); }
  const d = find(rest[1]), st = states(d, k).find(x => x.k === k) || { k, state: 'off', note: 'not on this project\'s road', cmds: [], guide: '' }, b = learn(path.dirname(d));
  console.log(JSON.stringify({ folder: d, project: proj(d), picks: picksOf(d), brief: Object.fromEntries(['Who', 'Where', 'After watching they will', 'Length and shape', 'The idea in one sentence', 'The promise', 'Look'].map(f => [f, field(read(d, 'brief.md'), f)]).filter(([, v]) => v)), road: road(d), skipped: proj(d).skip || {}, stage: { ...st, index: KEYS.indexOf(k), files: STAGE_FILES[k] }, lessons: b.lessons.filter(l => l.stage === k).map(say) }, null, 2));
  process.exit(0);
}
if (cmd === 'files') {
  const d = find(rest[0]);
  for (const [k, fl] of Object.entries(STAGE_FILES)) {
    const have = fl.flatMap(f => f.endsWith('/') ? files(d, f).map(x => f + x) : exists(d, f) ? [f] : []);
    console.log(`${k.padEnd(9)} ${have.length ? have.slice(0, 8).join(', ') + (have.length > 8 ? ` and ${have.length - 8} more` : '') : '-'}`);
  }
  process.exit(0);
}
if (cmd === 'learn') {
  const dir = path.resolve(o.in && o.in !== true ? o.in : (fs.existsSync('project.json') ? '..' : '.')), b = learn(dir);
  fs.writeFileSync(path.join(dir, 'brain.json'), JSON.stringify(b, null, 2) + '\n');
  console.log(`${b.videos} videos in ${dir}, ${b.withResults} with results.`);
  if (!b.withResults) { console.log(`Log results after posting: ${S('project.mjs')} log <folder> --views <n> --ctr <percent> --retention <percent>`); process.exit(0); }
  console.log(`Your usual: ${Object.entries(b.usual).map(([k, v]) => k + ' ' + v).join(', ')}${b.withResults < 5 ? ' (fewer than 5 videos: rough)' : ''}\n`);
  if (!b.lessons.length) console.log('Nothing stands out yet. Change one pick per video and record it with project.mjs pick.');
  for (const l of b.lessons) console.log('- ' + say(l) + `  [stage: ${l.stage}]`);
  console.log(`\nSaved ${rel(path.join(dir, 'brain.json'))}. Under 3 videos is a hint, not proof; differences under 10% are noise.`);
  process.exit(0);
}

// ---- log results
if (cmd === 'log') {
  const d = find(rest[0]), p = JSON.parse(read(d, 'project.json'));
  const r = { date: new Date().toISOString().slice(0, 10) };
  for (const k of ['views', 'ctr', 'retention', 'likes', 'comments', 'shares', 'subs', 'watch', 'earned']) if (o[k] !== undefined && o[k] !== true) r[k] = +String(o[k]).replace(/[,%]/g, '');
  if (o.note && o.note !== true) r.note = String(o.note);
  if (Object.keys(r).length < 2) { console.error('Add numbers, e.g. --views 12000 --ctr 6.1 --retention 54 --note "the hook worked"'); process.exit(1); }
  p.results = [...(p.results || []), r];
  fs.writeFileSync(path.join(d, 'project.json'), JSON.stringify(p, null, 2) + '\n');
  console.log(`Logged ${JSON.stringify(r)}. ${p.results.length} result${p.results.length > 1 ? 's' : ''} for this video.`); process.exit(0);
}

// ---- road: which stages this project needs
if (cmd === 'road') {
  const d = find(rest[0]), p = JSON.parse(read(d, 'project.json')), list = v => v && v !== true ? String(v).split(',').map(x => x.trim()).filter(Boolean) : [];
  const why = o.why && o.why !== true ? String(o.why) : '', bad = [...list(o.add), ...list(o.skip), ...list(o.back)].filter(k => !KEYS.includes(k));
  if (bad.length) { console.error(`Not a stage: ${bad.join(', ')}. Stages: ${KEYS.join(' ')}`); process.exit(1); }
  if (list(o.skip).some(k => KEEP.includes(k))) { console.error(`${KEEP.join(', ')} are never skipped: they are the maker's stops and posting.`); process.exit(1); }
  if (list(o.skip).some(k => ALWAYS.includes(k))) { console.error(`${ALWAYS.join(', ')} always runs, drawn films included: the maker chose to have framing and camera moves checked on every video.`); process.exit(1); }
  if (list(o.skip).length && !why) { console.error('Say why, in the maker\'s words: --why "faceless video, no actors"'); process.exit(1); }
  p.extras = [...new Set([...(p.extras || []), ...list(o.add).filter(k => EXTRA.includes(k))])].filter(k => !list(o.back).includes(k));
  p.skip = { ...(p.skip || {}) }; for (const k of list(o.skip)) p.skip[k] = why; for (const k of list(o.back)) delete p.skip[k];
  if (o.add || o.skip || o.back) fs.writeFileSync(path.join(d, 'project.json'), JSON.stringify(p, null, 2) + '\n');
  // a hint only: the agent decides from what the maker said; the maker sees the road at Stop 1
  const said = [read(d, 'brief.md'), JSON.stringify(p.answers || {}), p.title, p.edge || ''].join(' ').toLowerCase(), hint = [];
  if (/actor|cast|crew|on set|location|film(ing)? (it|real|people)|shoot(ing)? (day|real)|short film|feature|interview(s|ing)? people/.test(said)) hint.push('crew, locations, schedule: real people are filmed');
  if (/investor|grant|loan|financ|tax|insur|payroll/.test(said)) hint.push('finance: outside money, insurance or pay');
  if (/festival|cinema|theat|distribut|press|buyer|premiere/.test(said)) hint.push('deliver: cinemas, festivals or press');
  console.log(`Road for "${p.title}": ${road(d).join(' > ')}`);
  const sk = Object.entries(p.skip || {}).filter(([k]) => !ALWAYS.includes(k)); if (sk.length) console.log('Skipped: ' + sk.map(([k, w]) => `${k} (${w})`).join('; '));
  const off = EXTRA.filter(k => !(p.extras || []).includes(k)); if (off.length) console.log(`Off (film-set stages): ${off.join(', ')}`);
  if (hint.length && !(o.add || o.skip || o.back)) console.log('The brief mentions: ' + hint.join('; ') + `.\nAdd what fits: ${S('project.mjs')} road ${rel(d)} --add crew,locations,schedule`);
  console.log(`Change it: --add <stages> (film-set stages), --skip <stages> --why "reason", --back <stages> (undo either). The maker sees this road at Stop 1.`);
  process.exit(0);
}

// ---- status / next
if (cmd === 'status' || cmd === 'next' || !cmd) {
  const d = find(cmd ? rest[0] : undefined), p = proj(d), st = states(d);
  const next = st.find(s => s.state !== 'done');
  if (cmd === 'next') {
    if (p.posted) { console.log(`"${p.title}" was posted on ${p.posted}. What is left is its numbers at 2, 7 and 28 days: node scripts/loop.mjs due ${rel(path.dirname(path.dirname(d)))}`); process.exit(0); } // a posted video is never sent back to stage 0
    if (!next) { console.log(`Every stage is done for "${p.title}". Log the results again after a week and a month, then start the next video.`); process.exit(0); }
    const i = st.indexOf(next);
    console.log(`Next for "${p.title}": stage ${i} ${next.title}${next.note ? ` (${next.note})` : ''}\nRead: ${next.guide}${web(next.guide) ? `  (online: ${web(next.guide)})` : ''}\n\n${next.cmds.map(c => '  ' + c).join('\n')}\n${brainFor(d, next.k)}\nThen: ${S('project.mjs')} status ${rel(d)}`);
    process.exit(0);
  }
  if (o.json) { console.log(JSON.stringify({ title: p.title, for: p.for, shape: p.shape, seconds: p.seconds, post: postShow(p), postSaid: postOf(p).said, stages: st.map(({ k, title, state, note }) => ({ k, title, state, note: note || '' })), skipped: p.skip || {} })); process.exit(0); } // for the progress page (agents.mjs show)
  const mark = { done: 'done   ', started: 'started', todo: 'to do  ' };
  console.log(`${p.title} · ${p.for} ${p.shape} · ${p.seconds} s${postShow(p) ? ' · post ' + postShow(p) : ''}\n`);
  st.forEach((s, i) => console.log(`${String(i).padStart(2)}  ${mark[s.state]}  ${s.title.padEnd(18)} ${s.note || ''}`));
  const n = st.filter(s => s.state === 'done').length;
  console.log(`\n${n} of ${st.length} stages done.${next ? ` Next: ${next.title}. Run ${S('project.mjs')} next ${rel(d)}` : ''}`);
  const ov = p.overrides || []; if (ov.length) console.log(`\nForced past a refusal ${ov.length} time${ov.length > 1 ? 's' : ''} (watchdog/overrides.md):\n${ov.map(x => `  ${x.date} ${x.stage} (${x.by}): ${x.because}${x.said ? ` (the maker said "${x.said}")` : ' (no words from the maker logged)'}`).join('\n')}`);
  if (p.results?.length) { const r = p.results[p.results.length - 1]; console.log(`Last result (${r.date}): ${Object.entries(r).filter(([k]) => k !== 'date').map(([k, v]) => k + ' ' + v).join(', ')}`); }
  process.exit(0);
}

console.error(`Unknown command "${cmd}". Commands: questions (or ask), new, road, status, next, done, undo, log, pick, files, learn, stage`); process.exit(1);
