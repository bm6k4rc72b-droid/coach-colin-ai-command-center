#!/usr/bin/env node
// The watchdog: the 27th agent, the studio executive nothing gets past. Every stage's hand-in goes to the watchdog before
// the maker sees it; the next agent starts only on the watchdog's yes. A stage not on the road is the only one it skips.
//   node scripts/watchdog.mjs review <stage> <folder>              the mechanical part: every check that stage must pass, run again
//       by the watchdog itself, plus the cinema for a cut or an export (every frame, flags on a sheet). Writes watchdog/<stage>.md
//       with the results, the hard questions, and a VERDICT: pending line for the executive's notes. Exit 2 = refused already.
//   node scripts/watchdog.mjs verdict <stage> <folder> --approve           the watchdog's yes (only on a clean, fresh review)
//       --force --because "..." --maker-said "<their words>" skips the notes, flags, UNCHECKED and second-opinion stops; the reason and the
//       maker's words are logged (watchdog/overrides.md). F8: a check that did not run (UNCHECKED) also needs --maker-said, the maker's logged
//       yes to going without it, and a second opinion counts only from critic.mjs run's record backed by the model's own session log, or a person the maker names (makersaid.mjs)
//   node scripts/watchdog.mjs verdict <stage> <folder> --back "notes"      sent back to that stage's agent with the notes
//   node scripts/watchdog.mjs second <stage> <folder>                       the blind brief for a second reviewer (written by review for edit, finish, package)
//   node scripts/watchdog.mjs log <folder>                                 every verdict so far
// Every flagged frame (frames.mjs: flash, stub, freeze, jitter, dup, lazy) and every held still must be named in the notes with why it is meant,
// or the verdict refuses. So must every check that did not run (UNCHECKED: its tool missing or offline): "<tool> not run: <why>".
// Every review also runs the promise check (what project.json and the brief chose is what was made: "promised X, made Y" goes back),
// and feeds Megamind: the yes commits the stage's tray into memory (guides/megamind.md).
// A cut or an export also needs the second opinion (watchdog/<stage>-second.md: SECOND VERDICT: agree, signed, quoting a timestamp or a line).
import { sentBack } from './oversee.mjs';
import { needYes, sha, hostWrote } from './makersaid.mjs';
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const [cmd, ...rest] = process.argv.slice(2), o = {}, pos = [];
for (let i = 0; i < rest.length; i++) if (rest[i].startsWith('--')) o[rest[i].slice(2)] = rest[i + 1] === undefined || rest[i + 1].startsWith('--') ? true : rest[++i]; else pos.push(rest[i]);
const usage = () => { console.log('node scripts/watchdog.mjs review <stage> <folder> | verdict <stage> <folder> --approve | --back "notes" | log <folder>'); process.exit(1); };
const run = (script, args) => spawnSync(process.execPath, [path.join(here, script), ...args], { encoding: 'utf8' });
const find = d => { let x = path.resolve(d || '.'); for (let i = 0; i < 4; i++) { if (fs.existsSync(path.join(x, 'project.json'))) return x; const up = path.dirname(x); if (up === x) break; x = up; } console.error('No project.json in ' + path.resolve(d || '.')); process.exit(1); };
const pj = d => JSON.parse(fs.readFileSync(path.join(d, 'project.json'), 'utf8'));
const save = (d, f) => { const p = pj(d); f(p); fs.writeFileSync(path.join(d, 'project.json'), JSON.stringify(p, null, 2) + '\n'); };
const VIDEO = /\.(mp4|mov|mkv|webm)$/i, AUDIO = /\.(wav|mp3|m4a|flac|aac)$/i;
const newest = (d, sub, re) => { const p = path.join(d, sub); if (!fs.existsSync(p)) return null; const fs2 = fs.readdirSync(p).filter(f => re.test(f)).map(f => path.join(p, f)).filter(f => fs.statSync(f).isFile()); return fs2.sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0] || null; };
// --force needs --because: the reason goes into watchdog/overrides.md and project.json, and project.mjs status shows it
function override(d, k, by, since = 0) {
  if (!o.because || o.because === true) { console.error(`--force needs a reason: --because "what was refused and why it ships anyway". It is logged in watchdog/overrides.md and shown in project.mjs status.`); process.exit(2); }
  const yes = needYes(o['maker-said'], `Forcing ${k} past the watchdog (${o.because}) needs the maker's yes to that.`, { since, folder: d }); // F8: the reason is the agent's, the yes is the maker's
  const date = new Date().toISOString().slice(0, 10); fs.mkdirSync(path.join(d, 'watchdog'), { recursive: true });
  fs.appendFileSync(path.join(d, 'watchdog', 'overrides.md'), `- ${date} ${k} (${by}): ${o.because}; the maker said "${yes.said}"\n`);
  save(d, p => { p.overrides = [...(p.overrides || []), { date, stage: k, by, because: String(o.because), said: yes.said }]; });
  return yes;
}
const latestChange =(d, files) => Math.max(0, ...files.map(f => path.join(d, f)).filter(fs.existsSync).map(f => fs.statSync(f).isDirectory() ? Math.max(0, ...fs.readdirSync(f).map(x => { try { return fs.statSync(path.join(f, x)).mtimeMs; } catch { return 0; } })) : fs.statSync(f).mtimeMs));

// the hard questions, one set per stage: what a studio executive asks before a cent or a minute more is spent
export const QUESTIONS = {
  purpose: ['Who exactly is this for, and what will they do after watching that they would not have done? If the answer is "everyone" or "enjoy it", refuse it.', 'Is the length honest for the platform, or a wish?'],
  idea: ['Would a stranger click this, and would they feel cheated after? The promise and the payoff must be the same thing.', 'Which of the three titles is the real one, and why are the other two there?', 'Where is the data: is every claim marked DATA or GUESS?'],
  research: ['Open two sources at random: do they say what the fact sheet says they say?', 'What is the one fact the whole video leans on, and how sure are we of it?'],
  plan: ['What is the cheapest way this fails, and what is the test that catches it before money is spent?', 'Is the budget a number with a cap, or a hope?'],
  finance: ['Does every line have a source of money and a date it arrives?'],
  rights: ['Name one asset and show its licence. Name one person and show their release.'],
  crew: ['Why this person for this role and not the cheaper one? Where is the deal memo?'],
  script: ['Read the first eight seconds out loud: does it earn the ninth? Where is the triple hook?', 'Which sentences are the maker\'s own words, and which did a model invent for them?', 'Where does a viewer with no context get lost? Where does a viewer who knows the subject get bored?', 'Is every number and name on the fact sheet, with how it is said?'],
  board: ['Walk the shots in order with the script covered: can you tell the story from the pictures alone?', 'Which shot does nothing, and why is it still here?'],
  look: ['Put the key frame beside the three nearest library styles: is it this style, or a generic AI picture wearing its name?', 'What in this frame could not have come from any other AI video (guides/no-slop.md)?', 'If a face appears: is it the reference face, side by side?'],
  locations: ['Can the crew park, power up and shoot without a neighbour calling the police?'],
  camera: ['Every move: what beat does it serve? A move with no reason is cut.', 'Where does the camera fly through or past repeated things and strobe?', 'Is the point of contact always in frame?'],
  schedule: ['Which day is the one that slips, and what happens to the rest when it does?'],
  light: ['Point at the source of light in every card. If you cannot, it is not lit, it is glowing.', 'Is there a scene where the light tells the viewer nothing?'],
  make: ['The hardest shot: show it alone first. Does it hold up at normal speed and frame by frame?', 'Which shot looks like every other AI video, and what is the retake?', 'Was the price stated before every paid try, and logged after?'],
  edit: ['Sit in the cinema: the whole cut at normal speed, then every flagged frame on the sheet. Any frame that should not be there is a refusal, not a note.', 'Watch it muted: can you explain every change on screen? Watch it at publishing speed: are the important actions still visible?', 'Where is the dead stretch? Where does a cut land off the action?', 'Did the voice or the script change since the picture was locked? Then every cut is checked again, not only the ones that moved.'],
  sound: ['Close your eyes: does every move on screen have its sound, landing on the frame it happens?', 'Is the voice loud enough on a phone speaker, and nothing under it fighting it?', 'Is any of this the model\'s own audio?'],
  finish: ['Is this the exact file that will be delivered, and did the frame audit run on it after the last export?', 'Captions: readable on a phone over the brightest and darkest frame?', 'One frame rate, one colour match to the hero clip?'],
  screen: ['Name the viewers. Which moment did two or more of them lose, and what changed because of it?'],
  package: ['Cover the title: does the thumbnail tell one story? Cover the thumbnail: does the title promise the same thing?', 'Is it a real frame, with the face clear of the text, readable at phone size?', 'Does the handover pass: the audit newer than the file and clean?'],
  deliver: ['Which version goes to which screen, and has each been played through once on that screen?'],
  publish: ['Is this the exact file the handover passed? Is the AI label set where the platform asks?', 'The post plan: day, hour, first comment, pinned reply?'],
  promote: ['Does every cut-down pass its own frame audit, and does each start on a line that stands alone?'],
  measure: ['Where did each number come from: the maker, a stats tool, or a guess? A guess is not logged.'],
  money: ['Is every deal written down with the number, the date and who pays?'],
  archive: ['Was the backup checked file by file before anything was deleted?'],
};

function review(k, dir) {
  const d = find(dir), st = JSON.parse(run('project.mjs', ['stage', k, d]).stdout || '{}'), stage = st.stage || {}, L = [], bad = [], ran = [], toName = [], unchecked = [];
  // a check whose tool is missing or offline did not pass: it goes on the UNCHECKED list, and the verdict waits for a notes line naming it
  const notRun = (key, why) => { ran.push(`${key}: NOT RUN, ${why}`); unchecked.push(`${key}: ${why}`); };
  if (!st.road || !st.road.includes(k)) { console.log(`${k} is not on this project's road: nothing for the watchdog here.`); process.exit(0); }
  const say = (name, r, okRe) => { const ok = r.status === 0 && (!okRe || okRe.test(r.stdout)); ran.push(`${name}: ${ok ? 'pass' : 'FAIL'}`); if (!ok) bad.push(`${name}: ${((r.stdout || '') + (r.stderr || '')).trim().split('\n').slice(-2).join(' ').slice(0, 220)}`); return ok; };
  // 1. the stage's own check, run again by the watchdog, never taken on trust
  ran.push(`stage check (project.mjs stage ${k}): ${stage.state}${stage.note ? ' (' + stage.note + ')' : ''}`);
  if (stage.state !== 'done' && !['publish', 'promote'].includes(k)) bad.push(`the ${k} check is not passed: ${stage.note || stage.state}`);
  // 2. the cinema: a cut or an export is watched every frame, and the flags go on a sheet
  const wd = path.join(d, 'watchdog'); fs.mkdirSync(wd, { recursive: true });
  const film = k === 'edit' ? newest(d, 'edit', VIDEO) : ['finish', 'package', 'publish', 'deliver'].includes(k) ? newest(d, 'out', VIDEO) : k === 'make' ? null : null;
  if (['edit', 'finish', 'package', 'publish'].includes(k) && !film) bad.push(`no video file in ${k === 'edit' ? 'edit/' : 'out/'} to watch`);
  if (film) {
    const sheet = path.join(wd, `${k}-cinema.jpg`);
    const fa = run('framegate.mjs', ['audit', film]); say('frame audit, every frame (framegate.mjs audit)', fa);
    L.push((fa.stdout.match(/^Frame audit:.*$/m) || [''])[0].replace(/ Written:.*$/, ''));
    const fr = run('frames.mjs', [film, '--sheet', sheet]); ran.push(`frame scanner (frames.mjs --sheet): ${(fr.stdout.match(/\d+ frames, \d+ cuts, \d+ flags/) || ['ran'])[0]}`);
    // every flag (flash, stub, freeze, jitter, dup, lazy) must be named in the notes as meant, or it is a refusal at the verdict
    toName.push(...fr.stdout.split('\n').filter(l => /^(FLASH|STUB|FREEZE|JITTER|DUP|LAZY)\s/.test(l)).map(l => l.trim()));
    if (fs.existsSync(sheet)) L.push(`The cinema sheet: ${sheet} (every flagged frame with its neighbours). Look at every one; a frame that should not be there is a refusal.`);
    // a later round: what changed since the version this watchdog already gave a verdict on, on its own small sheet (changed.mjs). Every check above and below still runs on the whole film
    const seenF = path.join(wd, `${k}.seen`); if (fs.existsSync(seenF)) { const cs = path.join(wd, `${k}-changed.jpg`), ch = run('changed.mjs', [film, '--old', seenF, '--sheet', cs]), t = (ch.stdout || '').split('\n').filter(x => x.trim()); ran.push(`changed since the last look (changed.mjs): ${ch.status === 1 ? 'could not run, so look at all of it' : t[0]}`); if (ch.status !== 1) L.push(...t, 'Look at the changed sheet first; the rest was looked at last round. The last look before delivery is the whole film, at normal speed.'); }
    const rv = run('review.mjs', [film]); ran.push(`file facts (review.mjs): ${(rv.stdout.match(/^\d+x\d+.*$/m) || ['ran'])[0]}`);
    const bl = (rv.stdout.match(/^black parts: (.*)$/m) || [])[1], fz = (rv.stdout.match(/^still for over 3 s: (.*)$/m) || [])[1];
    if (bl && bl !== 'none') bad.push('black parts: ' + bl); if (fz && fz !== 'none') { L.push('Held still over 3 s at: ' + fz + ' (name each in the notes as meant, or it is refused)'); toName.push(...fz.split(/,\s*/).map(x => 'HELD ' + x.trim())); }
    if (k !== 'edit') { const h = run('framegate.mjs', ['handover', film, '--project', d]); say('handover (framegate.mjs handover)', h); L.push(...h.stdout.split('\n').filter(l => l.startsWith('- '))); }
    // the sound lands where the picture moves (cues.mjs): checked on any film that carries sound
    if (k !== 'edit' || fs.existsSync(path.join(d, 'sound'))) { const cu = run('cues.mjs', [film, ...(musicLed(d) ? ['--music-led'] : [])]); if (!/no sound track/.test(cu.stdout) || k !== 'edit') say('sound on the cuts (cues.mjs)', cu); L.push((cu.stdout.match(/^Sound cues:.*$/m) || [''])[0].replace(/ Written:.*$/, '')); }
  }
  // the second opinion: a cut or an export is also watched blind by a second reviewer (another model, another person) before the yes
  if (['edit', 'finish', 'package'].includes(k)) { const sf = path.join(wd, `${k}-second.md`); if (!fs.existsSync(sf) || /SECOND VERDICT: pending/.test(fs.readFileSync(sf, 'utf8'))) second(k, d); ran.push(`second opinion: ${fs.existsSync(sf) && /SECOND VERDICT: (agree|disagree)/.test(fs.readFileSync(sf, 'utf8')) ? 'in' : 'waiting (watchdog/' + k + '-second.md)'}`); }
  // the department sheet: every role in this stage's department did its duty or was marked not needed (agents.mjs department)
  { const ds = path.join(d, 'departments', k + '.md'); if (!fs.existsSync(ds)) bad.push(`no department sheet: node scripts/agents.mjs department ${k} ${d}, then fill every Done line`); else {
      // a Done line is evidence or a reason: a file, a number or a timecode, or "not needed: why". "checked" or "ok" alone is a rubber stamp
      const lines = fs.readFileSync(ds, 'utf8').split('\n').map(l => l.trim()).filter(l => /^Done:/.test(l)), blank = lines.filter(l => /^Done:\s*$/.test(l)).length;
      // a number counts only with its unit (12 s, 4 px, -14 LUFS) or as a timecode (0:12): a bare "1" or "v2" is not evidence
      const weak = lines.filter(l => !/^Done:\s*$/.test(l) && !/not needed:\s*\S{3,}/i.test(l) && !/\d+(\.\d+)?\s?(s|ms|px|LUFS|LU|dB|dBTP|fps|frames?)\b|\d%|\b\d+:\d\d\b/i.test(l) && !/[\w-]+\.(md|txt|json|mp4|mov|wav|mp3|jpg|png|html|srt|ass)\b|[\\/]/i.test(l));
      ran.push(`department sheet: ${blank ? blank + ' duties blank' : weak.length ? weak.length + ' duties without evidence' : 'every duty answered with evidence'}`);
      if (blank) bad.push(`departments/${k}.md: ${blank} duties with no Done line (what was done, or "not needed: why")`);
      if (weak.length) bad.push(`departments/${k}.md: ${weak.length} Done line${weak.length > 1 ? 's' : ''} with no evidence (${weak[0].slice(0, 60)}): name the file, the number or the timecode that shows it was done, or write "not needed: <why>"`); } }
  // what really ran, from the chat's own log against every written "it passes" (evidence.mjs; advice, never a refusal; ODYSSEUS_EVIDENCE=off)
  { const ev = run('evidence.mjs', [d, '--quiet', 'yes']); L.push((ev.stdout.match(/^Evidence:.*$/m) || [''])[0].replace(/ Kept in.*$/, ev.status === 2 ? ' Read them: node scripts/evidence.mjs ' + d : '')); }
  // the whole tree: every role's tasks closed, each review after the work under it, and every craft this stage hosts (agents.mjs tree)
  { const t = run('agents.mjs', ['tree', k, d]); if (t.status === 2) { bad.push('the tree is not closed (agents.mjs tree ' + k + '): ' + ((t.stdout.match(/^Not closed:.*$/m) || [''])[0]).slice(0, 160)); ran.push('tree: open'); } else if (t.status === 0) ran.push('tree: closed (' + ((t.stdout.match(/closed: (.*).$/m) || [, k])[1]) + ')'); }
  // the delivered file says what the script says: the transcript diff (transcript.mjs) on a finish, package or publish, when whisper.cpp is here
  if (['finish', 'package', 'publish'].includes(k) && film && fs.existsSync(path.join(d, 'script.txt'))) { const tr = run('transcript.mjs', [film, path.join(d, 'script.txt')]); if (tr.status === 1 && /No whisper/.test(tr.stderr || '')) notRun('transcript.mjs', 'no whisper.cpp on this machine (the words are checked by ear: say.mjs, the muted and the sound pass)'); else { say('the words heard against the script (transcript.mjs)', tr); L.push((tr.stdout.match(/^Transcript:.*$/m) || [''])[0].replace(/ Written:.*$/, '')); } }
  // measured eye checks (3.47.0): each is UNCHECKED when its free model is not installed (never installed here), and named in the notes before the yes
  const measured = (name, script, args, head, why) => { const r = run(script, args); if (r.status === 1 && /not installed|No hand landmark|No whisper/.test(r.stderr || '')) notRun(script, `${(r.stderr || '').split('\n')[0].slice(0, 120)} (${name}; ${why})`); else { say(name, r); L.push((r.stdout.match(head) || [''])[0].replace(/ Written:.*$/, '')); } };
  if (k === 'make' && fs.existsSync(path.join(d, 'make'))) measured('hands, measured (hands.mjs)', 'hands.mjs', [path.join(d, 'make')], /^Hands:.*$/m, 'the eye check stands: the dailies sheet');
  if (['finish', 'package', 'publish'].includes(k) && film) { measured('words on screen read back (ocr.mjs)', 'ocr.mjs', [film, '--project', d], /^Words on screen:.*$/m, 'the eye check stands: every caption on the frame sheet'); if (fs.existsSync(path.join(d, 'script.txt'))) measured('picture against its line (match.mjs)', 'match.mjs', [film, path.join(d, 'script.txt')], /^Picture against line:.*$/m, 'the eye check stands: the frame sheet beside the script'); }
  if (k === 'plan') { const pp = pj(d).post, pd = pp && typeof pp === 'object' ? String(pp.date || '') : String(pp || ''), said = pp && typeof pp === 'object' ? String(pp.said || '').trim() : ''; if (pd && !said) bad.push(`the post date ${pd} has no words from the maker beside it: a date is never set, assumed or defaulted (project.mjs date <folder> --post <date>|soon --said "...")`); else ran.push(pd ? `post date: ${pd}, the maker's words: "${said}"` : said ? `post date: as soon as it is good (the maker: "${said}")` : 'post date: none yet; the maker has not been asked "when do you want to post?" (ask once; never pick one)'); }
  if (k === 'script') { const f = path.join(d, 'script.txt'), was = path.join(d, 'script.approved.txt'), rm = path.join(d, 'script.removed.txt'), ch = path.join(d, 'changes.md');
    if (fs.existsSync(f)) { const hz = run('humanize.mjs', ['check', f]); say('no AI-sounding lines and no filler in the voiceover or dialogue (humanize.mjs check script.txt)', hz); L.push((hz.stdout.match(/^Substance:.*$/m) || [''])[0]);
      // the version the maker last approved (kept by agents.mjs gate): a cut is named once, in script.removed.txt or in changes.md, and both checks read both files
      if (fs.existsSync(was)) { say('every number, date and name of the script the maker approved (script.approved.txt) is still in script.txt, or its cut is named in script.removed.txt or changes.md; a new fact is not a cut and is left to facts.mjs --script (humanize.mjs kept)', run('humanize.mjs', ['kept', was, f, '--cuts', ...(fs.existsSync(rm) ? ['--removed', fs.readFileSync(rm, 'utf8').split(/\r?\n/).map(x => x.trim()).filter(Boolean).join('; ')] : []), ...(fs.existsSync(ch) ? ['--said', ch] : [])]));
        if (fs.readFileSync(was, 'utf8') !== fs.readFileSync(f, 'utf8')) { const cp = run('humanize.mjs', ['compare', was, f, '--said', ch, '--also', rm]); say('nothing the maker approved was removed or softened unnamed (humanize.mjs compare script.approved.txt script.txt --said changes.md)', cp); L.push((cp.stdout.match(/^Compare:.*$/m) || [''])[0]); } } } }
  // the facts, every time (guides/research.md): the script at its stage, and the words that go out (captions or the voiceover text) on the cut
  // and the export. Only a project marked kind: fiction skips it, and the review says so. A missing fact sheet is a refusal, never a skip.
  if (['script', 'edit', 'finish'].includes(k)) { let P = {}; try { P = pj(d); } catch { } const fx = path.join(d, 'facts.md');
    if (P.kind === 'fiction') ran.push('facts: not checked, the project is fiction (kind: fiction in project.json)');
    else if (!fs.existsSync(fx)) bad.push('no facts.md: every script and every film is checked against a fact sheet (facts.mjs --sheet "topic" facts.md), or mark a made-up story: project.mjs policy ' + d + ' --kind fiction');
    else { const words = k === 'script' ? path.join(d, 'script.txt') : (((k === 'edit' ? ['edit', 'captions', 'out'] : ['out', 'edit', 'captions']).map(s => newest(d, s, /\.(srt|vtt|ass|ssa)$/i)).filter(Boolean).map(f => [f, fs.statSync(f).mtimeMs]).sort((x, y) => y[1] - x[1])[0] || [])[0] || ['sound/voiceover.txt', 'voiceover.txt', 'sound/vo.txt', 'edit/voiceover.txt'].map(x => path.join(d, x)).find(fs.existsSync));
      if (!words || !fs.existsSync(words)) { if (k === 'script') notRun('facts.mjs', 'no script.txt to check against facts.md; name in the notes why'); else bad.push('the words that go out were not checked against facts.md: no captions (out/, edit/ or captions/ as .srt, .vtt, .ass or .ssa) and no voiceover text (sound/voiceover.txt). Export the captions or save the voiceover text, then hand it in again'); }
      else { const fr = run('facts.mjs', ['--script', words, '--facts', fx]); say(`the ${k === 'script' ? 'script' : 'words that go out (' + path.relative(d, words) + ')'} against the fact sheet (facts.mjs --script)`, fr); L.push((fr.stdout.match(/^(Every number.*|\d+ things in the script are not on the fact sheet.*)$/m) || [''])[0]); } } }
  // the maker's rights policy (rightspolicy.mjs), held at rights and again at publish: every asset on rights.md, against the project's choice
  if (['rights', 'publish'].includes(k)) { const rf = path.join(d, 'rights.md'); let P = {}; try { P = pj(d); } catch { }
    if (!fs.existsSync(rf)) bad.push('no rights.md: node scripts/rights.mjs --sheet ' + rf);
    else { const rc = run('rights.mjs', ['--check', rf, '--money', P.money ? 'yes' : 'no']); say('every asset against the rights policy (rights.mjs --check)', rc); L.push(...(rc.stdout.match(/^(Rights policy: .*|\d+ assets, \d+ problems)$/gm) || [])); } }
  if (k === 'package') { const th = newest(d, 'out', /thumb|cover/i); if (th) measured('thumbnail words at phone size (ocr.mjs)', 'ocr.mjs', [th, '--project', d], /^Words on screen:.*$/m, 'the eye check stands: the thumbnail at 25% size'); }
  // free checks that need no model (3.47.0): the source says it, the voice over the music, the captions on the words, the colour match
  if (k === 'research' && fs.existsSync(path.join(d, 'facts.md'))) { const sr = run('sources.mjs', [path.join(d, 'facts.md')]); if (sr.status === 1) notRun('sources.mjs', 'some sources could not be opened (offline or blocked): ' + ((sr.stdout.match(/^Sources:.*$/m) || [''])[0]).replace(/ Written:.*$/, '') + '; the researcher checks those by hand and says so in the notes'); else { say('the source says it (sources.mjs)', sr); L.push((sr.stdout.match(/^Sources:.*$/m) || [''])[0].replace(/ Written:.*$/, '')); } }
  if (k === 'sound') { const sd = path.join(d, 'sound'), pick = re => fs.existsSync(sd) ? fs.readdirSync(sd).filter(f => re.test(f)).map(f => path.join(sd, f))[0] : null, v = pick(/^voice.*\.(wav|mp3|flac|m4a)$/i), m = pick(/^music.*\.(wav|mp3|flac|m4a)$/i); if (v && m) { const vc = run('voiceclear.mjs', ['--voice', v, '--music', m]); say('the voice over the music (voiceclear.mjs)', vc); L.push((vc.stdout.match(/^Voice over music:.*$/m) || [''])[0].replace(/ Written:.*$/, '')); } else ran.push('the voice over the music (voiceclear.mjs): not run, no sound/voice.* and sound/music.* stems (a film with no music, or the stems named otherwise)'); }
  if (['finish', 'package'].includes(k) && film) { const cap = newest(d, 'out', /\.(ass|srt)$/i); if (cap) measured('captions on the words (captime.mjs)', 'captime.mjs', [cap, film], /^Caption timing:.*$/m, 'the eye check stands: captions watched against the voice'); else ran.push('captions on the words (captime.mjs): no out/*.ass or *.srt'); }
  if (k === 'edit' && fs.existsSync(path.join(d, 'make'))) { const mk = path.join(d, 'make'), vids = fs.readdirSync(mk).filter(f => /\.(mp4|mov|mkv|webm)$/i.test(f)).sort(), hero = vids.find(f => /hero/i.test(f)) || vids[0]; if (vids.length > 1) { const cm = run('colourmatch.mjs', [path.join(mk, hero), '--folder', mk]); say(`colour match to the hero clip ${hero} (colourmatch.mjs)`, cm); L.push((cm.stdout.match(/^Colour match:.*$/m) || [''])[0].replace(/ Written:.*$/, '')); } }
  // physics and the phone look (3.48.0), judged only in a camera's world: the scripts read project.json and the Look line and say "not judged" otherwise
  if (k === 'make' && fs.existsSync(path.join(d, 'make'))) { measured('pop-ins, measured; melting pointed at (physics.mjs)', 'physics.mjs', [path.join(d, 'make'), '--project', d], /^Physics:.*$/m, 'the eye check stands: the dailies sheet'); measured('the phone look, measured (real.mjs)', 'real.mjs', [path.join(d, 'make'), '--project', d], /^Phone look:.*$/m, 'the eye check stands: grain, soft edges, ordinary colours on the dailies sheet'); }
  if (k === 'finish' && film) measured('the phone look on the delivered file (real.mjs)', 'real.mjs', [film, '--project', d], /^Phone look:.*$/m, 'the eye check stands: grain and colour on the frame sheet');
  // the numbers' eye rows, measured (3.50.0): retakes, fillers and gaps in talking footage; the loop seam; the stricter app safe zone
  if (k === 'edit' && film && fs.existsSync(path.join(d, 'script.txt'))) measured('retakes, fillers and gaps (tighten.mjs --check)', 'tighten.mjs', [film, path.join(d, 'script.txt'), '--check', '--project', d], /^Tighten:.*$/m, 'the eye check stands: the cut watched for retakes, fillers and dead air');
  if (['edit', 'finish'].includes(k) && film && wantsLoop(d)) { const lp = run('review.mjs', [film, '--loop']); say('the loop seam (review.mjs --loop)', lp); L.push((lp.stdout.match(/^Loop seam:.*$/m) || [''])[0]); }
  if (k === 'finish' && film) { let wm = ''; try { wm = JSON.parse(fs.readFileSync(path.join(d, 'project.json'), 'utf8')).watermark || ''; } catch { } const qs = run('qc.mjs', [film, '--strict-safe', ...(wm ? ['--except', wm] : [])]); say('captions and titles in the app safe zone (qc.mjs --strict-safe)', qs); L.push((qs.stdout.match(/^(Strict safe zone|STRICT SAFE ZONE):.*$/m) || [''])[0]); }
  // the face, measured (face.mjs) on the make stage, when a reference face is in refs/ and the model is installed
  if (k === 'make') { const rf = fs.existsSync(path.join(d, 'refs')) ? fs.readdirSync(path.join(d, 'refs')).filter(f => /face|front|portrait/i.test(f) && /\.(jpg|jpeg|png)$/i.test(f)).map(f => path.join(d, 'refs', f))[0] : null; if (rf && fs.existsSync(path.join(d, 'make'))) { const fc = run('face.mjs', [rf, path.join(d, 'make')]); if (fc.status === 1 && /not installed/.test(fc.stderr || '')) notRun('face.mjs', 'the face model is not installed (the eye check stands: gate.mjs face, the dailies sheet)'); else { say('face against the reference, every clip (face.mjs)', fc); L.push((fc.stdout.match(/^Face gate:.*$/m) || [''])[0].replace(/ Written:.*$/, '')); } } else ran.push('face gate, measured: no reference face in refs/ (a drawn film, or add one: refs/face.jpg)'); }
  if (k === 'script') { const cr = run('coldread.mjs', ['check', path.join(d, 'script.txt')]); say('cold read by a stranger (coldread.mjs check)', cr); L.push((cr.stdout.match(/^Cold read:.*$/m) || [''])[0]); }
  if (k === 'script') { const tc = run('taste.mjs', ['check', path.join(d, 'script.txt')]); say('taste check by a blind critic (taste.mjs check)', tc); L.push((tc.stdout.match(/^Taste.*$/m) || [''])[0]); }
  if (k === 'board') { const cf = ['continuity.md', 'board/continuity.md'].map(f => path.join(d, f)).find(fs.existsSync); if (!cf) bad.push('no continuity ledger: node scripts/continuity.mjs sheet script.txt --out ' + path.join(d, 'board', 'continuity.md')); else { const c = run('continuity.mjs', ['check', cf]); say('continuity ledger (continuity.mjs check)', c); L.push((c.stdout.match(/^Continuity:.*$/m) || [''])[0]); } }
  if (k === 'look' || k === 'make') { const lg = run('lookgate.mjs', [k === 'look' ? 'plan' : 'check', d]); say(k === 'look' ? 'the look gate on the plan (lookgate.mjs plan): no AI background or full-frame AI picture' : 'the look gate (lookgate.mjs check): plan clean, test still beside the references with the maker\'s yes', lg); L.push((lg.stdout.match(/^Look gate:.*$/m) || [''])[0]); }
  if (k === 'make' && fs.existsSync(path.join(d, 'assets'))) for (const a of fs.readdirSync(path.join(d, 'assets')).map(x => path.join(d, 'assets', x)).filter(x => fs.existsSync(path.join(x, 'asset.json')))) { const rs = Object.keys(JSON.parse(fs.readFileSync(path.join(a, 'asset.json'), 'utf8')).rounds || {}), last = rs[rs.length - 1]; if (last) say(`frozen parts held in ${path.basename(a)} ${last} (assetloop.mjs check)`, run('assetloop.mjs', ['check', a, last])); } // a steered 3D asset (guides/asset-loop.md)
  // the scene in grey boxes, when there is one: every camera against the set, every cut against the one before (previs.mjs)
  if (k === 'board') for (const f of ['board/scene.json', 'previs/scene.json', 'scene.json'].map(x => path.join(d, x)).filter(x => fs.existsSync(x) && /"shots"/.test(fs.readFileSync(x, 'utf8')))) { const p = run('previs.mjs', ['check', f]); say('the scene in grey boxes (previs.mjs check): the line, the cuts, who is hidden', p); L.push(...p.stdout.split('\n').filter(l => /^(REFUSED|ok:)/.test(l)).slice(0, 6).map(l => 'Previs: ' + l)); }
  // 3D props and materials made for the film, and Blender scripts read before they are run
  if (k === 'make') { const kids = p => fs.existsSync(p) ? fs.readdirSync(p).map(x => path.join(p, x)) : [], all = [...kids(path.join(d, 'make')), ...kids(path.join(d, 'make', 'props')), ...kids(path.join(d, 'props')), ...kids(path.join(d, 'materials'))], api = path.join(process.env.ODYSSEUS_BRAIN || path.join(os.homedir(), '.odysseus'), 'bpy-api.json');
    for (const g of all.filter(x => /\.glb$/i.test(x))) say(`a prop whole and joined, ${path.basename(g)} (glb.mjs check)`, run('glb.mjs', ['check', g, '--floor', 'no'])); for (const m of all.filter(x => fs.existsSync(path.join(x, 'material.py')))) say(`a material with no seam and no light in it, ${path.basename(m)} (texture.mjs check)`, run('texture.mjs', ['check', m]));
    const py = all.filter(x => /\.py$/i.test(x) && /\bimport bpy\b/.test(fs.readFileSync(x, 'utf8'))); if (py.length && fs.existsSync(api)) say('Blender scripts name only what this Blender has (bpycheck.mjs)', run('bpycheck.mjs', py)); }
  if (k === 'make') { const da = run('dailies.mjs', [d]); say('dailies (dailies.mjs)', da); L.push(...da.stdout.split('\n').filter(l => /^(FLAGGED|No flags|Dailies:)/.test(l))); }
  if (k === 'sound') { const hasLines = fs.existsSync(path.join(d, 'script.txt')) && /\bHEAR:/.test(fs.readFileSync(path.join(d, 'script.txt'), 'utf8')); if (hasLines) { const vf = ['sound/voice-direction.md', 'voice-direction.md'].map(f => path.join(d, f)).find(fs.existsSync); if (!vf) bad.push('no line direction for the voice: node scripts/direct.mjs sheet script.txt --out ' + path.join(d, 'sound', 'voice-direction.md')); else { const dr = run('direct.mjs', ['check', vf]); say('line direction (direct.mjs check)', dr); L.push((dr.stdout.match(/^Line direction:.*$/m) || [''])[0]); } } }
  if (k === 'make') { const flagged = fs.existsSync(path.join(d, 'make')) ? fs.readdirSync(path.join(d, 'make')).filter(f => f.endsWith('.audit.json')).filter(f => { try { return !JSON.parse(fs.readFileSync(path.join(d, 'make', f), 'utf8')).clean; } catch { return false; } }) : []; ran.push(`shot audits in make/: ${flagged.length} flagged`); if (flagged.length) bad.push('shots with flags: ' + flagged.map(f => f.replace('.audit.json', '')).join(', ')); }
  if (k === 'sound') { const mix = newest(d, 'sound', /mix\.(wav|mp3|flac|m4a)$/i); if (mix) say('mix check (mix.mjs --check)', run('mix.mjs', ['--check', mix])); else bad.push('no sound/mix.* to check'); }
  if (k === 'script') { const f = path.join(d, 'script.txt'); if (fs.existsSync(f)) { const t = fs.readFileSync(f, 'utf8'); const hype = (t.match(/\b(cinematic|epic|8k|masterpiece|hyperrealistic|stunning|breathtaking|mind-blowing|insane)\b/gi) || []); ran.push(`hype words in the script: ${hype.length}`); if (hype.length) bad.push('hype words: ' + [...new Set(hype.map(x => x.toLowerCase()))].join(', ')); const own = run('script.mjs', ['--check', f]); if (run('script.mjs', ['--check', f, '--story']).status === 2) bad.push('a story rule fails (Chekhov, bookend, info-dump or all-a-dream): script.mjs --check script.txt --story'); ran.push(`script check: ${(own.stdout.match(/\d+%[^\n]*/) || [own.status === 0 ? 'pass' : 'see script.mjs --check'])[0]}`); } }
  // a title or thumbnail panel the maker started (coldread.mjs panel) is held to its vote: no clear winner goes back, and an option two
  // viewers call misleading cannot win (the title promises only what the film delivers). ODYSSEUS_PANEL=off skips it.
  if (k === 'package' && process.env.ODYSSEUS_PANEL !== 'off' && fs.existsSync(path.join(d, 'panel', 'key.json'))) { const pc = run('coldread.mjs', ['panelcheck', path.join(d, 'panel')]); say('the viewer panel on the title or thumbnail (coldread.mjs panelcheck)', pc); L.push((pc.stdout.match(/^Panel:.*$/m) || [''])[0]); }
  if (k === 'package') { const th = newest(d, 'out', /thumb|cover/i); if (!th) bad.push('no thumbnail in out/'); else ran.push('thumbnail: ' + path.basename(th)); }
  // the plan is the audit's yardstick (3.66.0): pins, cast sheets and the strict order are checked at the board, and every cut and
  // export is measured against them, never against an opinion: verify against order.json, the graded numbers, no blended frames,
  // the voice in sync, the sound measured. A missing pins.md or order.json is a refusal, not a skip (guides/pins.md).
  const pinsF = ['board/pins.md', 'pins.md'].map(f => path.join(d, f)).find(fs.existsSync), orderF = ['board/order.json', 'order.json'].map(f => path.join(d, f)).find(fs.existsSync);
  if (k === 'board') {
    if (!pinsF) bad.push('no pins: node scripts/pins.mjs sheet script.txt --out ' + path.join(d, 'board', 'pins.md') + ' (a pin for every state of every shot: camera, light, words, who is where, body, face, background, objects, sound)');
    else { say('pins: every shot, every state, one camera move a shot (pins.mjs check)', run('pins.mjs', ['check', pinsF, '--cast', path.join(d, 'cast')])); const o = run('pins.mjs', ['order', pinsF, '--out', path.join(path.dirname(pinsF), 'order.json')]); say('the strict order written (pins.mjs order)', o); }
    say('cast sheets, one per main, side and recurring model (cast.mjs check)', run('cast.mjs', ['check', d]));
  }
  if (['edit', 'finish', 'package'].includes(k) && film) {
    if (!orderF) bad.push('no order.json: the board stage writes it (pins.mjs order board/pins.md); without it the cut cannot be held to the plan');
    else {
      const v = run('pins.mjs', ['verify', orderF, film, '--sheet', path.join(wd, `${k}-pins.jpg`)]); say('the film against the pins and the order (pins.mjs verify)', v); L.push((v.stdout.match(/^Pin sheet:.*$/m) || [''])[0]);
      measured('measured grade, every number against its threshold (score.mjs --order)', 'score.mjs', [film, '--order', orderF, '--json', path.join(wd, `${k}-score.json`), '--ledger', path.join(wd, `${k}-fixes.json`)], /^Fix round.*\nGrade:.*$/m, 'the numbers are the check: install ffmpeg');
    }
    measured('no blended or made-up frames (fit.mjs ghosts)', 'fit.mjs', ['ghosts', film], /^(No blended frames|.*blended frame).*$/m, 'the eye check stands: step through every cut frame by frame');
    const sd = path.join(d, 'sound'), voice = fs.existsSync(sd) ? fs.readdirSync(sd).filter(f => /^voice.*\.(wav|mp3|flac|m4a)$/i.test(f)).map(f => path.join(sd, f))[0] : null;
    if (voice) measured('the voice in sync with the picture, start to end (sync.mjs)', 'sync.mjs', [film, '--voice', voice], /^In sync:.*$/m, 'the eye check stands: the strike words watched against their pins');
    else ran.push('voice sync (sync.mjs): no sound/voice.* stem (a film with no voice, or name the stem voice.wav)');
    if (k !== 'edit') measured('the sound, measured: mastering, bed under the voice, air, hits, clipping (soundcheck.mjs)', 'soundcheck.mjs', [film, '--json', path.join(wd, `${k}-sound.json`), ...(pj(d).silent ? ['--silent-ok'] : [])], /^.*(with a voice|no voice):.*$/m, 'the ear check stands: the sound pass with good headphones');
  }
  // the promise check: what was chosen is what was made (guides/megamind.md)
  const pr = promises(k, d); bad.push(...pr.bad); for (const [key, why] of pr.open) notRun(key, why);
  if (pr.kept.length) ran.push('promises kept: ' + pr.kept.join(', '));
  // Megamind: a broken promise is stored at once (the watchdog's finding); the other refusals and the checks that ran wait in the tray
  mega((B, db) => { const pn = path.basename(d);
    for (const l of pr.bad) B.fault(db, { project: pn, stage: k, text: l, check: 'promise check', rel: 'sent_back', type: 'promise', source: 'watchdog.mjs review' });
    for (const l of bad.filter(x => !pr.bad.includes(x))) B.trayAdd(db, pn, k, { t: 'fault', text: l, check: (l.match(/\(([\w-]+\.mjs[^)]*)\)/) || [, 'watchdog.mjs review'])[1], src: 'watchdog.mjs review' });
    for (const r of ran) { const c = (r.match(/\(([\w-]+\.mjs[^)]*)\)/) || [])[1]; if (c) B.trayAdd(db, pn, k, { t: 'used', kind: 'check', key: c, src: 'watchdog.mjs review' }); } });
  // 3. write the review page
  const fresh = latestChange(d, stage.files || []), now = Date.now();
  const page = [`# Watchdog review: ${k}`, '', `Reviewed: ${new Date(now).toISOString().slice(0, 16).replace('T', ' ')}`, `Hand-in: ${(stage.files || []).join(', ') || '(no files)'}`, '', '## Checks the watchdog ran', ...ran.map(x => '- ' + x), ...(L.filter(Boolean).length ? ['', ...L.filter(Boolean)] : []), '', '## Refused', ...(bad.length ? bad.map(x => '- ' + x) : ['- nothing: every check passed']), ...(toName.length ? ['', '## Frames to account for (each timecode named in the notes as meant, with why, or it is refused)', ...toName.map(x => '- ' + x)] : []), ...(unchecked.length ? ['', '## UNCHECKED (a check that did not run is not a pass: install the tool and review again, or write a notes line "<tool> not run: <why>" in the maker\'s words)', ...unchecked.map(x => '- ' + x)] : []), '', '## The hard questions (answer each in one line in your notes)', ...(QUESTIONS[k] || ['Is this the best this stage can be, and what would a stranger say is wrong with it?']).map(q => '- ' + q), '', '## Notes', '(the executive writes here: what is wrong, where, and what "fixed" looks like; numbers and timecodes, not adjectives)', '', `VERDICT: ${bad.length ? 'refused by the checks' : 'pending'}`, ''];
  // never overwrite a review: a re-hand-in once wiped 17 notes. The old sheet moves to watchdog/old/ with its time.
  const sheet = path.join(wd, `${k}.md`);
  if (fs.existsSync(sheet)) {
    const base = path.join(wd, 'old', `${k}-${new Date(fs.statSync(sheet).mtimeMs).toISOString().replace(/[:.]/g, '-')}`);
    let old = base + '.md'; for (let i = 2; fs.existsSync(old); i++) old = `${base}-${i}.md`;
    fs.mkdirSync(path.dirname(old), { recursive: true }); fs.renameSync(sheet, old);
    page.splice(3, 0, `Earlier review (its notes kept): ${path.relative(wd, old).replace(/\\/g, '/')}`);
  }
  fs.writeFileSync(sheet, page.join('\n'));
  save(d, p => { p.watchdog = { ...(p.watchdog || {}), [k]: { reviewed: now, fresh, clean: !bad.length, verdict: bad.length ? 'refused' : 'pending', toName: toName.map(x => +(x.match(/([\d.]+) s/) || [])[1]).filter(x => !isNaN(x)), unchecked: [...new Set(unchecked.map(x => x.split(':')[0]))] } }; });
  console.log(page.join('\n'));
  if (bad.length) { console.log(`REFUSED: ${bad.length} problem(s). Sent back to the ${k} agent; fix them and hand in again. Nothing reaches the maker.`); process.exit(2); }
  console.log(`The checks that ran pass${unchecked.length ? `; ${unchecked.length} did not run (UNCHECKED above): each needs its "not run: <why>" line in the notes before the yes` : ''}. Now the executive's own look: answer the hard questions in ${path.join('watchdog', k + '.md')}, then node scripts/watchdog.mjs verdict ${k} ${d} --approve, or --back "notes".`);
  process.exit(0);
}

// Megamind (guides/megamind.md): the review's refusals and the checks it ran wait in the tray; a send-back and a broken promise are the
// watchdog's own finding and are stored at once; the yes commits the tray. A failure here never stops the watchdog.
let MB = null, MD = null;
if (cmd === 'review' || cmd === 'verdict') try { MB = await import('./brain-store.js'); MD = MB.sqliteOk() ? await MB.open() : null; } catch { MD = null; }
const mega = f => { try { if (MD) f(MB, MD); } catch (e) { console.error('(Megamind not updated: ' + e.message + ')'); } };

// the promise check: what was chosen (project.json picks, the brief) is what was made. A mismatch goes back as "promised X, made Y";
// a promise no code can check is listed UNCHECKED, never passed. A pick changed without the maker's yes is a suggestion, and goes back too.
let SLUGS = null;
function librarySlugs() { if (!SLUGS) { try { SLUGS = new Set(JSON.parse(fs.readFileSync(path.join(here, '..', 'styles.json'), 'utf8')).map(s => s.slug)); } catch { SLUGS = new Set(); } } return SLUGS; }
function promises(k, d) {
  const { b, p } = brief(d), picks = p.picks || {}, bad = [], open = [], kept = [], line = re => ((b.match(re) || [])[1] || '').trim();
  for (const [w, s] of Object.entries(p.suggested || {})) if (!s.yes) bad.push(`promised ${w} "${s.from}", made "${s.to}": a suggestion with no yes from the maker (once they agree: node scripts/project.mjs pick ${w} ${s.to} --yes; or go back to ${s.from})`);
  const method = picks.method || p.method || line(/^\**(?:Story method|Method|Viral style):?\**:?\s*([a-z0-9-]+)/mi);
  if (k === 'script' && method) { const f = path.join(d, 'script.txt'), t = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '';
    if (method !== 'open-close') open.push(['promise method', `the method "${method}" has no code check yet; read script.txt against its beats (script.mjs --method ${method})`]);
    else if (!/\[OPEN:/.test(t) || !/\[CLOSE:/.test(t)) bad.push('promised method open-close, made a script with no [OPEN]/[CLOSE] chain');
    else if (run('script.mjs', ['--check', f, '--story']).status === 2) bad.push('promised method open-close, made a script that fails script.mjs --check script.txt --story');
    else kept.push('method open-close'); }
  // a library slug is looked up in styles.json, never guessed from its shape: "cutaway" is as valid as "popular-mechanics-cutaway"
  const style = picks.style || picks.look, known = librarySlugs(), toks = line(/^\**Look:?\**:?\s*(.+)$/mi).toLowerCase().match(/[a-z0-9]+(?:-[a-z0-9]+)*/g) || [], made = toks.find(t => t === String(style).toLowerCase() && known.has(t)) || toks.find(t => known.has(t));
  if (k === 'look' && style) { if (!made) bad.push(`promised style ${style}, made a Look line with no library slug`); else if (made !== style) bad.push(`promised style ${style}, made ${made}`); else kept.push('style ' + style); }
  if (k === 'sound' && picks.voice) { const sd = path.join(d, 'sound'), txt = [...(fs.existsSync(sd) ? fs.readdirSync(sd).filter(f => /\.(md|txt|json)$/i.test(f)).map(f => path.join(sd, f)) : []), path.join(d, 'say.md')].filter(fs.existsSync).map(f => fs.readFileSync(f, 'utf8')).join('\n');
    if (txt.toLowerCase().includes(String(picks.voice).toLowerCase())) kept.push('voice ' + picks.voice); else open.push(['promise voice', `the voice "${picks.voice}" is named in no file in sound/ (say which voice made the take in sound/voice-direction.md)`]); }
  const film = ['finish', 'package'].includes(k) ? newest(d, 'out', VIDEO) : null;
  if (film) {
    const pr = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height:format=duration', '-of', 'json', film], { encoding: 'utf8' });
    if (pr.status !== 0) open.push(['promise length', 'ffprobe could not read the film, so its length and shape are not checked']);
    else { const j = JSON.parse(pr.stdout), dur = +j.format.duration, st = (j.streams || [])[0], sh = String(p.shape || '').match(/(\d+)\s*[:x]\s*(\d+)/);
      if (p.seconds && Math.abs(dur - p.seconds) > Math.max(3, p.seconds * 0.2)) bad.push(`promised about ${p.seconds} s, made ${dur.toFixed(1)} s`); else if (p.seconds) kept.push('length');
      if (sh && st && Math.abs(st.width / st.height - sh[1] / sh[2]) > 0.02) bad.push(`promised shape ${sh[1]}:${sh[2]}, made ${st.width}x${st.height}`); }
    let sid = picks.study || p.study; try { if (!sid && p.channel) sid = JSON.parse(fs.readFileSync(path.join(path.resolve(d, p.channel), 'channel.json'), 'utf8')).reference?.study; } catch { }
    if (sid) { const c = run('brain.mjs', ['compare', String(sid), film]);
      if (c.status === 2) bad.push(`promised the format of study #${sid}, made a film that misses it (brain.mjs compare ${sid}: ${(c.stdout.match(/^\| [^|]+ \| [^|]+ \| [^|]+ \| NO \|$/gm) || []).map(l => l.split('|')[1].trim()).join(', ') || 'see its table'})`);
      else if (c.status === 0) kept.push('study #' + sid); else open.push(['promise study', `brain.mjs compare ${sid} could not run: ${(c.stdout + c.stderr).trim().split('\n')[0].slice(0, 120)}`]); }
  }
  return { bad, open, kept };
}

// the second opinion is the critic's (critic.mjs, the 28th agent): a reviewer who has seen nothing else, another model or a person
function second(k, d) {
  const r = run('critic.mjs', ['brief', k, d]); process.stdout.write(r.stdout);
  console.log(`Second opinion brief written: ${path.join(d, 'watchdog', k + '-second.md')}. Run it through another model (node scripts/critic.mjs run ${k} ${d} --with codex) or hand it to a person; the verdict waits for it.`);
}
if (cmd === 'second') { const k = pos[0]; if (!k) usage(); const d = find(pos[1]); second(k, d); process.exit(0); }
if (cmd === 'review') { if (!pos[0]) usage(); review(pos[0], pos[1]); }

// F8: who gave the second opinion. A model's counts only when critic.mjs run recorded it for this page and this film
// (watchdog/<stage>-critic-run.json) and the model's own host kept the session with that review in it; a person's only when the
// maker's own typed words name them. A hand-typed "Signed:" line, or a record with no session behind it, is neither.
function secondFrom(d, k, sf, page, w) {
  const dir = path.join(d, k === 'edit' ? 'edit' : 'out'), films = fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => VIDEO.test(f) && !/thumb|cover/i.test(f)).map(f => path.join(dir, f)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs) : [], film = films[0];
  let run = null; try { run = JSON.parse(fs.readFileSync(path.join(d, 'watchdog', k + '-critic-run.json'), 'utf8')); } catch {}
  const runs = run ? [run] : [];
  if (run && run.page === sha(sf) && (!film || run.film === sha(film))) {
    if (hostWrote(run.tool, run.session, run.review)) return { by: run.who, run: run.at, binary: run.binary, version: run.version, session: run.session };
    console.error(`The critic's record names ${run.tool} session ${run.session || '(none)'}, but ${run.tool}'s own session log does not hold that review: run the critic again (node scripts/critic.mjs run ${k} ${d}). A record with no session behind it is not a second opinion.`); return null;
  }
  const by = (page.match(/^By:\s*(\S.*)$/m) || [])[1];
  if (by) { const said = o['maker-said']; if (said && said !== true && String(said).toLowerCase().includes(by.trim().toLowerCase())) { const y = needYes(said, '', { since: w.reviewed - 1000, folder: d, chatOnly: true }); return { by: by.trim(), person: true, makerSaid: y }; }
    console.error(`The second opinion says it is by ${by.trim()}, a person: that counts only on the maker's own words naming them (--maker-said "<their words, with ${by.trim()}'s name>"), since anyone can type a By: line.`); return null; }
  console.error(runs.length ? `watchdog/${k}-second.md is not the page critic.mjs run wrote${film ? ', or the film changed since' : ''}: run the critic again (node scripts/critic.mjs run ${k} ${d}). A hand-edited or hand-written verdict is the first reviewer agreeing with themselves.` : `No critic run is recorded for ${k}: the second opinion comes from node scripts/critic.mjs run ${k} ${d} (another model), or from a person the maker names ("By: <name>" and --maker-said with their name). A hand-written "Signed:" line is not one.`);
  return null;
}

// a verdict means this version was looked at: what it looked like is kept small, so the next round can start from what changed
function looked(k, d) { const film = k === 'edit' ? newest(d, 'edit', VIDEO) : ['finish', 'package', 'publish', 'deliver'].includes(k) ? newest(d, 'out', VIDEO) : null; if (film) run('changed.mjs', ['mark', film, '--out', path.join(d, 'watchdog', `${k}.seen`)]); }
if (cmd === 'verdict') {
  const k = pos[0]; if (!k) usage(); const d = find(pos[1]), p = pj(d), w = (p.watchdog || {})[k];
  const st = JSON.parse(run('project.mjs', ['stage', k, d]).stdout || '{}'), fresh = latestChange(d, (st.stage || {}).files || []);
  if (o.back) {
    if (o.back === true) { console.error('Say what is wrong: --back "0:42 the cut lands two frames late; the hook promises X and the picture shows Y"'); process.exit(1); }
    save(d, q => { q.watchdog = { ...(q.watchdog || {}), [k]: { ...(w || {}), verdict: 'sent back', notes: String(o.back), decided: Date.now() } }; q.redo = { ...(q.redo || {}), [k]: 'The watchdog sent it back: ' + o.back }; sentBack(q, k, 'watchdog', o.back); const i = KEYS().indexOf(k); for (const x of KEYS().slice(i)) for (const f of ['approved', 'done', 'auto', 'handedIn', 'pendingWatchdog']) if (q[f]) delete q[f][x]; });
    const f = path.join(d, 'watchdog', k + '.md'); if (fs.existsSync(f)) fs.appendFileSync(f, `\nVERDICT: sent back (${new Date().toISOString().slice(0, 10)})\n${o.back}\n`);
    // the watchdog's reasons are already reviewed: each line is a fault at this stage, stored at once; the tray stays pending
    mega((B, db) => { for (const l of String(o.back).split(/\n|;\s+/).map(x => x.trim()).filter(Boolean)) B.fault(db, { project: path.basename(d), stage: k, text: l, check: 'watchdog', rel: 'sent_back', source: 'watchdog.mjs verdict --back' }); });
    if (w?.reviewed && fresh <= w.reviewed + 1000) looked(k, d); // only the version it reviewed
    console.log(`Sent back to the ${k} agent with the watchdog's notes. It comes back here after the fix: node scripts/agents.mjs brief ${k} ${d}`); process.exit(0);
  }
  if (o.approve) {
    if (!w || !w.reviewed) { console.error(`No review yet: node scripts/watchdog.mjs review ${k} ${d} first. The watchdog approves nothing it has not checked.`); process.exit(2); }
    if (!w.clean) { console.error('The review refused it: fix the problems in watchdog/' + k + '.md and review again.'); process.exit(2); }
    if (fresh > w.reviewed + 1000) { console.error('The files changed after the review: review again, the watchdog never approves a version it has not seen.'); process.exit(2); }
    if (o.force) override(d, k, 'watchdog.mjs verdict --force', w.reviewed - 1000); // a forced yes says why, and the reason is kept where the maker sees it
    const notes = fs.existsSync(path.join(d, 'watchdog', k + '.md')) ? fs.readFileSync(path.join(d, 'watchdog', k + '.md'), 'utf8') : '';
    // the executive's own lines: anything under "## Notes" that is not the placeholder or a verdict line
    const written = notes.split('## Notes').slice(1).join('\n').split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('(the executive writes here') && !l.startsWith('VERDICT:'));
    if (!written.length && !o.force) { console.error(`No notes in watchdog/${k}.md: answer the hard questions first (one line each), then approve. An approval with nothing written is a rubber stamp.`); process.exit(2); }
    // every flagged or held frame is accounted for by its timecode in the notes, or the cut goes back
    const noteText = written.join('\n'), unnamed = (w.toName || []).filter(t => !new RegExp('(^|[^\\d.])' + t.toFixed(2).replace('.', '\\.') + '|(^|[^\\d.])' + t.toFixed(1).replace('.', '\\.') + '(?!\\d)|(^|[^\\d.])' + Math.round(t) + '(?![\\d.])').test(noteText));
    if (unnamed.length && !o.force) { console.error(`${unnamed.length} flagged frame(s) not accounted for in the notes: ${unnamed.map(t => t.toFixed(2) + ' s').join(', ')}. Name each timecode with why it is meant (lightning, a hit shake, a held title), or send the cut back.`); process.exit(2); }
    // every check that did not run (its tool missing or offline) is named in the notes, or the tool is installed and the review run again
    const unrun = (w.unchecked || []).filter(t => !written.some(l => l.includes(t) && /not run:\s*\S{3,}/i.test(l)));
    if (unrun.length && !o.force) { console.error(`${unrun.length} check(s) UNCHECKED, not passed: ${unrun.join(', ')}. Install the tool and review again, or write one line per check in the notes: "${unrun[0]} not run: <why, in the maker's words>".`); process.exit(2); }
    // F8: an UNCHECKED check is a hold, not a note. It ships only on the maker's own logged yes to going without it
    const uncheckedYes = (w.unchecked || []).length && !o.force ? needYes(o['maker-said'], `${w.unchecked.length} check(s) did not run (UNCHECKED): ${w.unchecked.join('; ')}. Tell the maker which, and what goes unchecked.`, { since: w.reviewed - 1000, folder: d }) : null;
    // the second opinion must be in and agree for a cut or an export
    let secondBy = null;
    if (['edit', 'finish', 'package'].includes(k) && !o.force) { const sf = path.join(d, 'watchdog', k + '-second.md'), s = fs.existsSync(sf) ? fs.readFileSync(sf, 'utf8') : ''; const ms = [...s.matchAll(/^SECOND VERDICT:\s*(agree|disagree|pending)/gm)], m = ms[ms.length - 1]; if (!m || m[1] === 'pending') { console.error(`No second opinion yet: give watchdog/${k}-second.md to a second reviewer who has seen nothing else (another model, another person), who fills SECOND VERDICT: agree or disagree. One pair of eyes approves nothing that ships.`); process.exit(2); } if (m[1] === 'disagree') { console.error(`The second reviewer disagrees (watchdog/${k}-second.md). Read their notes; send it back (--back), or answer every point in your notes and have them read it again.`); process.exit(2); } secondBy = secondFrom(d, k, sf, s, w); if (!secondBy) process.exit(2); { const said = s.split('## Notes').slice(1).join('\n').split('\n').filter(l => !/^\s*(SECOND VERDICT|Signed|By):/i.test(l)).join('\n'); if (!/\b\d{1,2}:\d{2}\b/.test(said) && ![...said.matchAll(/["“]([^"”\n]+)["”]/g)].some(m => m[1].trim().split(/\s+/).length >= 8)) { console.error(`The second opinion quotes nothing from the film or the script: the reviewer names at least one timestamp (0:12) or quotes one line of 8 words or more, so the verdict shows it was watched, not guessed.`); process.exit(2); } } if (fs.statSync(sf).mtimeMs < w.reviewed - 1000) { console.error('The second opinion is older than the review: the second reviewer sees this version too.'); process.exit(2); } }
    save(d, q => { q.watchdog = { ...(q.watchdog || {}), [k]: { ...w, verdict: 'approved', decided: Date.now(), ...(uncheckedYes ? { uncheckedYes } : {}), ...(secondBy ? { secondBy } : {}) } }; q.handedIn = { ...(q.handedIn || {}), [k]: new Date().toISOString().slice(0, 10) }; if (q.pendingWatchdog) delete q.pendingWatchdog[k]; });
    looked(k, d);
    fs.appendFileSync(path.join(d, 'watchdog', k + '.md'), `\nVERDICT: approved (${new Date().toISOString().slice(0, 10)})\n`);
    // the yes commits this stage's tray into memory, and links the project to what it used (project.json picks)
    if (!o.force) mega((B, db) => { const pn = path.basename(d), P = pj(d).picks || {}; B.commitTray(db, pn, k, 'watchdog yes');
      for (const [w, kind] of [['look', 'style'], ['style', 'style'], ['voice', 'tool'], ['music', 'tool'], ['tool', 'tool'], ['skill', 'tool']]) if (P[w]) B.link(db, B.ensure(db, 'project', pn), 'used', B.ensure(db, kind, P[w]), { source: 'watchdog.mjs verdict (project.json picks)' }); });
    console.log(`The watchdog approved ${k}. It may now reach the maker: node scripts/agents.mjs go ${d}`); process.exit(0);
  }
  usage();
}

if (cmd === 'log') {
  const d = find(pos[0]), w = pj(d).watchdog || {};
  for (const [k, v] of Object.entries(w)) console.log(`${k.padEnd(9)} ${v.verdict}${v.notes ? ': ' + v.notes : ''}${v.decided ? ' (' + new Date(v.decided).toISOString().slice(0, 10) + ')' : ''}`);
  if (!Object.keys(w).length) console.log('The watchdog has reviewed nothing here yet.');
  process.exit(0);
}
usage();

// the brief or project.json says the film is a loop, or cut to the music: the stricter lines in guides/numbers.md apply
function brief(d) { let b = ''; try { b = fs.readFileSync(path.join(d, 'brief.md'), 'utf8'); } catch { } let p = {}; try { p = JSON.parse(fs.readFileSync(path.join(d, 'project.json'), 'utf8')); } catch { } return { b, p }; }
function wantsLoop(d) { const { b, p } = brief(d); return !!p.loop || /^\**(Length and shape|Look|The idea in one sentence)\b[^\n]*\bloop(s|ing|ed)?\b/mi.test(b); }
function musicLed(d) { const { b, p } = brief(d); return !!p.musicLed || /\b(music[- ]led|music video|cut to the (beat|music)|beat[- ]cut)\b/i.test(b); }
function KEYS() { return ['purpose', 'idea', 'research', 'plan', 'finance', 'rights', 'crew', 'script', 'board', 'look', 'locations', 'camera', 'schedule', 'light', 'make', 'edit', 'sound', 'finish', 'screen', 'package', 'deliver', 'publish', 'promote', 'measure', 'money', 'archive']; }
