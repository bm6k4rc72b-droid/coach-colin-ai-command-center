// Light mode: one command from a script to a finished video. One question (which voice), no uploads.
//   node scripts/light.mjs <folder> --style <slug> [--script script.txt] [--shape 9:16] [--still a.png,b.png]
//        [--voice computer|kokoro|none] [--vo made.mp3] [--speaker af_heart] [--captions bold|none] [--title "..."] [--thumb "..."] [--credit no]
//   The maker always picks the voice; never pick for them. Ask which: a voice tool they have (Fish Audio, ElevenLabs: voice it there,
//   quote the credits, pass the file with --vo), or a free one:
//   computer = the voice built into Windows or macOS (instant, nothing to install); kokoro = free and more natural, one install.
//   node scripts/light.mjs --get kokoro      installs the free Kokoro voice (kokoro-js, about 90 MB model on first use). Ask the maker first.
//   node scripts/light.mjs --voices          lists Kokoro speakers
// Facts first, even here: the script is checked against <folder>/facts.md (or --facts) before anything is voiced, every number,
// year, name and quote on the sheet with its sources (facts.mjs --script). Only a made-up story skips it, and says so: --kind fiction
// (or "kind": "fiction" in the folder's project.json).
// Steps: voice (--vo, or the one picked with --voice; with neither it stops and says to ask the maker) -> film.html in the style for as long as the voice
// -> render -> captions burned in -> voice laid under -> <folder>/video.mp4, plus title.txt, description.txt
// (with a removable "Made with Odysseus" credit line) and thumbnail/ (a real frame with the title). Everything stays on this computer.
// The pictures: --still uses yours (one per shot); without it the style's own sample picture is built on screen.
import './oops.js';
import fs from 'fs'; import path from 'path'; import os from 'os'; import { spawnSync } from 'child_process'; import { createRequire } from 'module'; import { fileURLToPath, pathToFileURL } from 'url';
import { args, sizes } from './browser.mjs'; import { look } from './looks.mjs'; import { say } from './ways.mjs'; import { BRAIN } from './brain-store.js';
import { ffmpegHas } from './drawtext.mjs'; // optional ffmpeg filters, asked before use (Homebrew's ffmpeg has none)
import { spawnArgs, spawnArgsSync } from './spawnargs.mjs'; // arguments kept whole, spaces and all (LESSONS.md)
const a = args(process.argv.slice(2)), here = f => fileURLToPath(new URL(f, import.meta.url));
const KDIR = path.join(BRAIN, 'kokoro'), node = process.execPath;
const run = (cmd, list, quiet) => { const r = spawnSync(cmd, list, { encoding: 'utf8', maxBuffer: 1 << 26 }); if (r.error || r.status) throw Error(`${path.basename(cmd)} failed: ${(r.stderr || r.error?.message || '').trim().split('\n').slice(-4).join('\n')}`); if (!quiet && r.stdout.trim()) console.log(r.stdout.trim()); return r.stdout };
const seconds = f => +run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], 1).trim();

async function kokoro() {
  for (const from of [import.meta.url, path.join(KDIR, 'package.json')]) try { const p = createRequire(from).resolve('kokoro-js'); return (await import(pathToFileURL(p).href)).KokoroTTS } catch { }
  return null;
}

if (a.get !== undefined || a._[0] === '--get') {
  if ((a.get || a._[1]) !== 'kokoro') { console.error('node light.mjs --get kokoro'); process.exit(1) }
  fs.mkdirSync(KDIR, { recursive: true }); if (!fs.existsSync(path.join(KDIR, 'package.json'))) fs.writeFileSync(path.join(KDIR, 'package.json'), '{"name":"odysseus-kokoro","private":true}');
  // --ignore-scripts: no third-party install script runs. Kokoro speaks on the CPU without them (they only fetch GPU extras or run checks).
  const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm', r = spawnArgsSync(npm, ['install', 'kokoro-js@1', '--prefix', KDIR, '--no-audit', '--no-fund', '--ignore-scripts'], { stdio: 'inherit' });
  if (r.status) process.exit(r.status || 1);
  console.log(`Installed kokoro-js in ${KDIR}. The voice model (about 90 MB, from huggingface.co) downloads the first time it speaks.`); process.exit(0);
}
if (a.voices !== undefined || a._[0] === '--voices') {
  const K = await kokoro(); if (!K) { console.log('Kokoro is not installed: node light.mjs --get kokoro'); process.exit(0) }
  const t = await K.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'q8', device: 'cpu' }); t.list_voices(); process.exit(0);
}

const dir = a._[0], slug = a.style, l = slug && look(slug);
if (!dir || !l) { console.error('node light.mjs <folder> --style <slug> [--script script.txt] [--shape 9:16]\nFind a style first: node find.mjs "words"'); process.exit(1) }
fs.mkdirSync(dir, { recursive: true });
const scriptFile = a.script || path.join(dir, 'script.txt');
if (!fs.existsSync(scriptFile)) { console.error(`No script yet. Write it to ${scriptFile} (spoken words only, one sentence a line), then run this again.`); process.exit(1) }
{ // the facts, before the voice: a script that states something is checked against its fact sheet, on every road
  let P = {}; try { P = JSON.parse(fs.readFileSync(path.join(dir, 'project.json'), 'utf8')) } catch { }
  if (a.kind !== undefined && !['fact', 'fiction'].includes(String(a.kind))) { console.error('--kind is fact or fiction'); process.exit(1) }
  if (P.kind === 'fact' && a.kind === 'fiction') { console.error('This project is marked fact (project.json kind): its script is checked against facts.md. Only the maker changes that: project.mjs policy <folder> --kind fiction'); process.exit(1) }
  const fiction = (P.kind ?? a.kind) === 'fiction', factsFile = a.facts || path.join(dir, 'facts.md');
  if (fiction) console.log('Fiction: the script is not checked against a fact sheet (kind fiction).');
  else if (!fs.existsSync(factsFile)) { console.error(`No fact sheet: every number, year, name and quote in the script goes in ${factsFile} with its sources first (node scripts/facts.mjs --sheet "topic" ${factsFile}), then run this again. A made-up story: add --kind fiction.`); process.exit(1) }
  else { const fr = spawnSync(node, [here('./facts.mjs'), '--script', scriptFile, '--facts', factsFile], { encoding: 'utf8' }); if (fr.status !== 0) { console.error((fr.stdout || fr.stderr || '').trim() + '\nNothing was voiced. Add each one to the fact sheet with its sources, or cut it from the script.'); process.exit(2) } console.log('Facts: ' + fr.stdout.trim().split('\n')[0]) }
}
const text = fs.readFileSync(scriptFile, 'utf8').replace(/\r/g, '').trim(), shape = a.shape || '9:16';
if (!sizes[shape]) { console.error('--shape is one of ' + Object.keys(sizes).join(', ')); process.exit(1) }
const vo = path.join(dir, 'vo.wav'); let used = 'none';

// 1. the voice
const want = a.voice || 'ask';
if (!a.vo && want === 'ask') { console.error(`Which voice? Ask the maker, every video, and never pick for them:
  their own voice tool (Fish Audio, ElevenLabs): voice script.txt there, quote the credits first, then --vo voice.mp3
  --voice computer   the voice built into Windows or macOS (free, instant, robotic)
  --voice kokoro     free and more natural (one install: node light.mjs --get kokoro)
  --voice none       no voice, captions only`); process.exit(2) }
if (a.vo) {
  if (!fs.existsSync(a.vo)) { console.error('No voice file at ' + a.vo); process.exit(1) }
  run('ffmpeg', ['-y', '-v', 'error', '-i', a.vo, '-ac', '1', '-ar', '24000', vo], 1); used = 'your voice file (' + path.basename(a.vo) + ')';
} else if (want !== 'none') {
  const K = want === 'computer' ? null : await kokoro();
  if (K) {
    const tts = await K.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'q8', device: 'cpu' }), parts = [];
    let rate = 24000;
    for (const s of text.split(/\n+|(?<=[.!?])\s+/).map(x => x.trim()).filter(Boolean)) { const out = await tts.generate(s, { voice: a.speaker || 'af_heart' }); rate = out.sampling_rate; parts.push(out.audio, new Float32Array(Math.round(rate * .25))) }
    const n = parts.reduce((t, p) => t + p.length, 0), b = Buffer.alloc(44 + n * 2); let o = 44;
    b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
    for (const p of parts) for (const v of p) { b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(v * 32767))), o); o += 2 }
    fs.writeFileSync(vo, b); used = 'Kokoro (' + (a.speaker || 'af_heart') + ')';
  } else {
    if (want === 'kokoro') { console.error('Kokoro is not installed. Ask the maker, then: node light.mjs --get kokoro'); process.exit(1) }
    const tmp = path.join(os.tmpdir(), 'light-say.txt'); fs.writeFileSync(tmp, text.replace(/\n+/g, ' ')); say(tmp, vo); used = 'the computer voice';
  }
}
const words = text.split(/\s+/).filter(Boolean), T = +(used === 'none' ? Math.max(6, words.length / 2.6 + 1) : seconds(vo) + .8).toFixed(2);

// 2. captions timed to the voice: short chunks, each given time by its share of the letters
const chunks = []; for (const line of text.split(/\n+|(?<=[.!?])\s+/).filter(x => x.trim())) { const w = line.trim().split(/\s+/); for (let i = 0; i < w.length; i += 6) chunks.push(w.slice(i, i + 6).join(' ')) }
const total = chunks.reduce((t, c) => t + c.length + 4, 0), span = T - .8; let t0 = .15;
const st = x => { const ms = Math.round(x * 1000), h = ms / 3600000 | 0, m = ms / 60000 % 60 | 0, s = ms / 1000 % 60 | 0; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}` };
const srt = chunks.map((c, i) => { const d = span * (c.length + 4) / total, r = `${i + 1}\n${st(t0)} --> ${st(t0 + d - .05)}\n${c}\n`; t0 += d; return r }).join('\n');
fs.writeFileSync(path.join(dir, 'words.srt'), srt);

// 3. the film, as long as the voice
const fl = ['--seconds', String(T)]; if (a.still) fl.push('--still', a.still);
try { run(node, [here('film.mjs'), slug, dir, ...fl]) } catch (e) { if (a.still) throw e; console.log('No sample picture for this style here, so the scene is drawn in code.'); run(node, [here('film.mjs'), slug, dir, ...fl, '--draw', 'yes']) }
const pic = path.join(dir, 'picture.mp4');
run(node, [here('render.mjs'), path.join(dir, 'film.html'), pic, '--fps', String(l.fps), '--hold', String(l.boil ? 1 : l.hold), '--shape', shape]);

// 4. captions burned in, then the voice under it
// Burning captions needs an ffmpeg built with libass (the subtitles filter); some builds, like Homebrew's, leave it out.
const burner = ffmpegHas('subtitles');
let capped = path.join(dir, 'captions.mp4'), capNote = a.captions || 'bold';
if (capNote === 'none') { capped = pic; capNote = 'none (--captions none)'; }
else if (burner) run(node, [here('captions.mjs'), path.join(dir, 'words.srt'), path.join(dir, 'captions'), '--style', capNote, '--shape', shape, '--video', pic]);
else { console.error(`REFUSED: the captions cannot be burned in: this ffmpeg has no subtitles filter (install one built with libass). Nothing is shipped without the captions it promised. The timed words are in ${path.join(dir, 'words.srt')}; to make it with no captions on purpose, run again with --captions none.`); process.exit(2); }
const out = path.join(dir, 'video.mp4');
if (used === 'none') fs.copyFileSync(capped, out);
else run('ffmpeg', ['-y', '-v', 'error', '-i', capped, '-i', vo, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-t', String(T), out]);
// 5. the package: a title, a description with a removable credit line, and a thumbnail from a real frame
const CREDIT = 'Made with Odysseus, free: https://github.com/shihaanhussain/odysseus';
const cut = (x, n) => x.length <= n ? x : x.slice(0, x.lastIndexOf(' ', n)).replace(/[,;:]$/, '') + '...';
const lines = text.split(/\n+|(?<=[.!?])\s+/).map(x => x.trim()).filter(Boolean);
const title = a.title || cut(lines[0].replace(/[.!]$/, ''), 70);
const credit = !/^(no|off|false)$/i.test(a.credit || '');
fs.writeFileSync(path.join(dir, 'title.txt'), title + '\n');
fs.writeFileSync(path.join(dir, 'description.txt'), [cut(lines.slice(0, 2).join(' '), 280), ...(credit ? ['', CREDIT] : [])].join('\n') + '\n');
let thumbNote = 'none';
try {
  const frame = path.join(dir, 'frame.jpg');
  run('ffmpeg', ['-y', '-v', 'error', '-ss', String(+(T * .4).toFixed(2)), '-i', pic, '-frames:v', '1', '-q:v', '2', frame], 1);
  // the thumbnail says less than the title: its first clause, five words at most
  const w = (a.thumb || title.split(/[,;:?]|\s[-–—]\s/)[0]).replace(/[|*.]/g, '').trim().split(/\s+/).slice(0, 5), half = Math.ceil(w.length / 2);
  const tt = w.length > 3 ? w.slice(0, half).join(' ') + '|*' + w.slice(half).join(' ') + '*' : '*' + w.join(' ') + '*';
  run(node, [here('thumb.mjs'), '--pic', frame, '--text', tt, '--look', 'yellow-box', '--for', shape === '9:16' ? 'vertical,youtube' : 'youtube,vertical', '--title', title, path.join(dir, 'thumbnail')], 1);
  thumbNote = path.join(dir, 'thumbnail', shape === '9:16' ? 'vertical.jpg' : 'youtube.jpg');
} catch (e) { thumbNote = 'not made (' + e.message.split('\n')[0] + ')' }
// the watchdog in light mode: the skeleton crew (guides/departments.md). The whole department is on sabbatical except the sin counter,
// who still watches the delivered file every frame: a skip or a flash is refused even here; the rest is reported for the maker to see.
{ const wd = (s, a) => spawnSync(node, [here(s), ...a], { encoding: 'utf8' });
  const fa = wd('framegate.mjs', ['audit', out]), fr = wd('frames.mjs', [out]), cu = wd('cues.mjs', [out]), qc = wd('qc.mjs', [out]);
  const line = (r, re) => (r.stdout.match(re) || [''])[0].replace(/ Written:.*$/, '');
  console.log(`\nWatchdog (light mode, sin counter only): ${line(fa, /^Frame audit:.*$/m) || 'Frame audit: could not run'}; frames.mjs: ${line(fr, /^\d+ frames, \d+ cuts, \d+ flags/m) || 'ran'}; ${line(cu, /^Sound cues:.*$|^REFUSED.*$/m) || 'cues: ran'}; ${line(qc, /^(Flashing|FLASHING):.*$/m) || 'flashing: could not run'}.`);
  // any non-zero is a refusal: a frame audit that could not run (ffprobe failed) has not passed
  if (fa.status !== 0) { console.log(`REFUSED by the watchdog: ${fa.status === 2 ? 'the film has a skip or a flash (see above)' : 'the frame audit could not run (' + ((fa.stderr || '').trim().split('\n')[0] || 'no reason given').slice(0, 120) + ')'}. It is written at ${path.resolve(out)} but is not to be sent; run again, or fix the stills and run again.`); process.exit(2); }
  if (qc.status !== 0) { console.log(`REFUSED by the watchdog: qc.mjs fails (flashing that can cause seizures, or its frame audit): ${line(qc, /^(FLASHING|Flashing):.*$/m)}. It is written at ${path.resolve(out)} but is not to be sent.`); process.exit(2); }
  // a film made with a voice carries its sound track; only --voice none is silent on purpose
  if (used !== 'none' && !/audio/.test(spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type', '-of', 'csv=p=0', out], { encoding: 'utf8' }).stdout || '')) { console.log(`REFUSED by the watchdog: ${path.resolve(out)} has no sound track, but a voice was made (${used}). It is not to be sent.`); process.exit(2); } }
console.log(`\nDone: ${path.resolve(out)}\n${T} s, ${shape}, style ${l.name}, voice: ${used}, captions: ${capNote}. Free: nothing was paid for or uploaded.`);
if (!a.still) console.log('The picture is the style\'s own sample, not the script\'s subject. For pictures of the subject, make one per shot with the style\'s prompt (free in ChatGPT or Gemini) and run again with --still a.png,b.png.');
console.log(`Package: title.txt ("${title}"), description.txt${credit ? ' (its last line is the "Made with Odysseus" credit: keep it or delete it, your call; --credit no leaves it out)' : ''}, thumbnail: ${thumbNote}. Check the title says what the video shows before posting.`);
console.log('Want it better? Full mode: real pictures per shot, a paid voice, sound design and the gates. Say "full mode".');

import { preference, launch } from './studio-store.mjs';
if (preference() === undefined) console.log('For the next round, say "switch on Odysseus Studio" to see each try and adjust timing on your computer.');
else if (preference()) launch(path.dirname(path.resolve(out)));
