#!/usr/bin/env node
// Long form, light: one command from a script to a YouTube video of the asked length, 16:9 unless the maker says otherwise.
//   node scripts/longform.mjs plan --minutes 5 [--voice computer]   before anything: how many words to write and how long the making takes
//   node scripts/longform.mjs <folder> --minutes 5 --style <slug> --voice computer|--vo voice.mp3 [--shape 16:9] [--still a.png,b.png]
//   node scripts/longform.mjs test
// Steps: the voice is made (or the maker's file read) and fitted to the asked length: kept when it is within 5 %, else set a little
// faster or slower (0.87 to 1.15 times) to land on it; past that it stops before anything else is made and says how many words to cut
// or add. Then light.mjs builds the film from the fitted voice (its own steps and its frame-by-frame audit), with a progress line every five
// minutes. Then the delivered file is measured (plays to the end, length within 10 % of the ask, size, loudness) and its build record
// is written. The real minutes of each step go to <folder>/times.json, so the next plan is measured, not guessed (timeline.mjs).
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { say } from './ways.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), node = process.execPath;
// words a second: the computer voice measured on Windows 2026-12-16 (856 words in 389.6 s, 726 in 309 s); a person or Kokoro about 2.5
export const WPS = { computer: 2.3, other: 2.5 }, FIT = { keep: 0.05, slow: 0.87, fast: 1.15, ok: 0.10 };
// minutes per minute of video for each step, measured: a 5.16-minute real-science film on 2026-12-16 took 43 minutes (voice 0.03,
// the film through light mode 42.2: picture about 33, captions and voice about 3, its frame-by-frame audit about 6; checks 0.6).
// timeline.mjs quick long is used instead when it has measured runs of its own.
export const PACE = { voice: 0.05, picture: 6.4, captions: 0.6, checks: 1.4 };
const dur = f => +spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { encoding: 'utf8' }).stdout;
const ff = (...a) => { const r = spawnSync('ffmpeg', ['-hide_banner', '-v', 'error', '-y', ...a], { encoding: 'utf8' }); if (r.status) throw Error('ffmpeg: ' + (r.stderr || '').trim().split('\n').slice(-1)[0]) };
const mins = m => m < 1.5 ? 'about a minute' : `about ${Math.round(m)} minutes`;

// the sound made as long as the picture and brought to -14 (light mode's own mix ended 0.8 s before the picture and sat at -17.4
// on a 5-minute film, 2026-12-16): the gain, a limiter for the peaks, measured again and the shortfall added. The picture is copied.
const vdur = f => +spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=duration', '-of', 'csv=p=0', f], { encoding: 'utf8' }).stdout;
const lufs = f => +(((spawnSync('ffmpeg', ['-hide_banner', '-i', f, '-map', '0:a', '-af', 'ebur128', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 1 << 26 }).stderr || '').match(/I:\s+(-?[\d.]+) LUFS/g) || ['I: -70']).pop().split(/\s+/)[1]);
// R2: the hand-over gate on this exact file, run by the route itself: qc (writes out/qc.txt), the frame audit, then framegate handover.
// "ready" is printed only when it passes. Run after the last change to the file (finishSound re-encodes it) and after the build record.
export function handover(out, dir) {
  const r = (s, a) => spawnSync(process.execPath, [path.join(HERE, s), ...a], { encoding: 'utf8', maxBuffer: 1 << 26 });
  const qc = r('qc.mjs', [out, '--project', dir]), fa = r('framegate.mjs', ['audit', out]), ho = r('framegate.mjs', ['handover', out, '--project', dir]);
  return { status: ho.status, why: (ho.stdout.match(/NOT READY TO SEND: (.*)/) || [])[1] || '', log: ['qc exit ' + qc.status, qc.stdout, 'framegate audit exit ' + fa.status, fa.stdout, 'handover exit ' + ho.status, ho.stdout].join('\n') };
}

export function finishSound(out) {
  const V = vdur(out) || dur(out), tmp = out.replace(/\.mp4$/, '.sound.mp4'), was = lufs(out);
  for (let k = 0, gain = -14 - was; k < 4; k++) { ff('-i', out, '-map', '0:v', '-map', '0:a', '-c:v', 'copy', '-af', `apad=whole_dur=${V.toFixed(3)},volume=${gain.toFixed(2)}dB,alimiter=limit=0.84:attack=2:release=60:level=disabled`, '-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-t', V.toFixed(3), tmp); const m = lufs(tmp); if (Math.abs(m + 14) < 0.5) break; gain += -14 - m }
  fs.renameSync(tmp, out);
}
// how many words for the asked length, and how long the making takes, said before anything starts
export function plan(minutes, voice = 'computer') {
  const words = Math.round(minutes * 60 * (voice === 'computer' ? WPS.computer : WPS.other));
  const q = spawnSync(node, [path.join(HERE, 'timeline.mjs'), 'quick', 'long', '--seconds', String(minutes * 60)], { encoding: 'utf8' });
  const len = minutes < 1 ? `${Math.round(minutes * 60)}-second` : `${+minutes.toFixed(1)}-minute`;
  const steps = Object.entries(PACE).map(([k, m]) => [k, m * minutes]), all = steps.reduce((a, [, m]) => a + m, 0);
  const time = q.status === 0 && /^About/.test(q.stdout) ? q.stdout.trim() : `About ${Math.round(all)} minutes on this computer for a ${len} video (${steps.map(([k, m]) => `${k} ${Math.max(1, Math.round(m))} min`).join(', ')}), from measured runs.`;
  return { words, minutes: all, line: `A ${len} video needs a script of about ${words} words. ${time}` };
}
// the voice against the asked length: keep, fit the pace, or stop with a word count
export function fit(seconds, want, words) {
  const r = seconds / want;
  if (Math.abs(r - 1) <= FIT.keep) return { do: 'keep', f: 1 };
  if (r >= FIT.slow && r <= FIT.fast) return { do: 'fit', f: r };
  const k = Math.round(Math.abs(seconds - want) / seconds * words);
  return { do: 'stop', f: r, say: `The script reads ${(seconds / 60).toFixed(1)} minutes and the video is asked at ${(want / 60).toFixed(1)}: write about ${k} words ${r > 1 ? 'fewer' : 'more'}, then make it again` };
}

async function make(dir, a) {
  // the master spec (master.mjs): a Short and a long form are two equal cuts of one project, each from its own script and its own
  // whole voice take, rendered clean on its own timeline; neither is made from the other. --cut short reads short.txt, writes short/.
  const short = a.cut === 'short', base = dir; if (a.seconds) a.minutes = +a.seconds / 60;
  if (short) { dir = path.join(base, 'short'); fs.mkdirSync(dir, { recursive: true }) }
  const want = +a.minutes * 60, t0 = Date.now(), times = {}, lap = (k, s) => { times[k] = +((Date.now() - s) / 60000).toFixed(2) };
  if (short ? !(want >= 10 && want <= 180) : !(want >= 60 && want <= 3600)) throw Error(short ? '--seconds is the Short\'s asked length: 10 to 180' : '--minutes is the asked length: 1 to 60');
  if (!a.style) throw Error('Pick a style first (find.mjs "<topic> <mood>"), then --style <its name>');
  const script = a.script || path.join(base, short ? 'short.txt' : 'script.txt'); if (!fs.existsSync(script)) throw Error(`No script yet: write it to ${script} (spoken words only, one sentence a line), about ${plan(+a.minutes, a.voice).words} words`);
  const text = fs.readFileSync(script, 'utf8').trim(), words = text.split(/\s+/).filter(w => /\w/.test(w)).length, shape = a.shape || (short ? '9:16' : '16:9');
  const P = plan(+a.minutes, a.voice); console.log(P.line);
  // 1. the voice, fitted to the asked length before anything else is made
  let s = Date.now(), raw = path.join(dir, 'voice-raw.wav'), fitted = path.join(dir, 'voice-fitted.wav');
  if (a.vo) { if (!fs.existsSync(a.vo)) throw Error('No voice file at ' + a.vo); ff('-i', a.vo, '-ac', '1', '-ar', '24000', raw) }
  else if (a.voice === 'computer') { console.log('Making the voice...'); const tmp = path.join(os.tmpdir(), 'longform-say.txt'); fs.writeFileSync(tmp, text); say(tmp, raw) }
  else throw Error('Which voice? Ask the maker: the free computer voice (--voice computer), or their own voice file (--vo voice.mp3; Kokoro or a paid tool, made there)');
  const F = fit(dur(raw), want, words); lap('voice', s);
  if (F.do === 'stop') { console.log(`STOPPED before the film: ${F.say}.`); process.exitCode = 2; return }
  if (F.do === 'fit') { ff('-i', raw, '-af', `atempo=${F.f.toFixed(4)}`, fitted); console.log(`The voice was set ${F.f > 1 ? 'a little faster' : 'a little slower'} (${Math.round(Math.abs(F.f - 1) * 100)} %) to land on ${a.minutes} minutes.`) }
  else fs.copyFileSync(raw, fitted);
  // 2. the film from the fitted voice: light.mjs, with a progress line every minute while it works
  s = Date.now(); const args = [path.join(HERE, 'light.mjs'), dir, '--style', a.style, '--vo', fitted, '--shape', shape, '--script', script, ...(a.still ? ['--still', a.still] : []), ...(a.title ? ['--title', a.title] : []), ...(a.credit ? ['--credit', a.credit] : [])];
  const left = () => { const l = Math.round(P.minutes - (Date.now() - t0) / 60000); return l >= 1 ? `about ${l} min left` : 'taking longer than planned, still going' }, step = () => fs.existsSync(path.join(dir, 'video.mp4')) ? 'checking it frame by frame' : fs.existsSync(path.join(dir, 'captions.mp4')) ? 'putting the voice under it' : fs.existsSync(path.join(dir, 'picture.mp4')) && dur(path.join(dir, 'picture.mp4')) > 0 ? 'adding the captions' : 'drawing the picture';
  console.log(`Making the film (${mins(P.minutes - (Date.now() - t0) / 60000)} left).`);
  const ch = spawn(node, args, { stdio: ['ignore', 'pipe', 'pipe'] }); let log = '';
  ch.stdout.on('data', d => { log += d }); ch.stderr.on('data', d => { log += d });
  const tick = setInterval(() => console.log(`Still working: ${step()}, ${Math.round((Date.now() - t0) / 60000)} min in, ${left()}.`), 300000);
  const code = await new Promise(r => ch.on('close', r)); clearInterval(tick); lap('film', s);
  fs.writeFileSync(path.join(dir, 'light.log'), log);
  if (code) { console.log(log.trim().split('\n').slice(-6).join('\n')); console.log(`STOPPED: the film step did not finish (its last lines are above; all of it in ${path.join(dir, 'light.log')}).`); process.exitCode = 2; return }
  // 3. the sound finished to the picture, the delivered file measured, its build record written, the times kept
  s = Date.now(); const out = path.join(dir, 'video.mp4'); finishSound(out); const got = dur(out), lenOk = Math.abs(got - want) / want <= FIT.ok;
  const dc = spawnSync(node, [path.join(HERE, 'delivercheck.mjs'), out, '--seconds', got.toFixed(3), '--lufs', '-14'], { encoding: 'utf8' });
  const pv = spawnSync(node, [path.join(HERE, 'provenance.mjs'), 'record', out, '--from', [script, fitted, path.join(dir, 'film.html'), path.join(dir, 'words.srt')].join(','), '--by', 'longform.mjs'], { encoding: 'utf8' });
  // one frame rate for the whole project: the first cut made records it (master.json), and every later cut is held to it
  const mj = path.join(base, 'master.json'), M = fs.existsSync(mj) ? JSON.parse(fs.readFileSync(mj, 'utf8')) : {};
  const rate = M.fps || Math.round((([x, y]) => x / (y || 1))(String(spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=r_frame_rate', '-of', 'csv=p=0', out], { encoding: 'utf8' }).stdout.trim() || '0').split('/').map(Number)));
  const ho = handover(out, dir), mc = spawnSync(node, [path.join(HERE, 'master.mjs'), 'check', out, '--cut', short ? 'short' : 'long', '--fps', String(rate)], { encoding: 'utf8', maxBuffer: 1 << 26 });
  if (!M.fps && mc.status === 0) fs.writeFileSync(mj, JSON.stringify({ fps: rate, rate: 48000, cuts: { [short ? 'short' : 'long']: path.relative(base, out) } }, null, 1) + '\n');
  else if (mc.status === 0) fs.writeFileSync(mj, JSON.stringify({ ...M, cuts: { ...(M.cuts || {}), [short ? 'short' : 'long']: path.relative(base, out) } }, null, 1) + '\n');
  lap('checks', s); times.total = +((Date.now() - t0) / 60000).toFixed(2); times.seconds = +got.toFixed(1); times.planned = +P.minutes.toFixed(1);
  fs.writeFileSync(path.join(dir, 'times.json'), JSON.stringify({ route: 'long', shape, style: a.style, ...times, on: new Date().toISOString() }, null, 1) + '\n');
  fs.writeFileSync(path.join(dir, 'checks.txt'), [log, 'delivercheck exit ' + dc.status, dc.stdout, dc.stderr, 'provenance exit ' + pv.status, pv.stdout, ho.log, 'master exit ' + mc.status, mc.stdout].join('\n'));
  const why = [!lenOk && `${(got / 60).toFixed(2)} minutes is more than 10 % from the asked ${a.minutes}`, dc.status && 'the delivery check: ' + (dc.stdout.split('\n').filter(l => /^[A-Z]+ /.test(l) && !/^SOUND/.test(l)).join('; ') || 'failed'), pv.status && 'the build record could not be written', ho.status && 'the hand-over check: ' + (ho.why || 'failed'), mc.status && 'the master check: ' + ((mc.stdout || '').split('\n').filter(l => /^- /.test(l)).map(l => l.slice(2)).join('; ') || 'failed')].filter(Boolean);
  console.log(`${short ? 'Short' : 'Long form'} ${path.basename(path.resolve(base))}: ${(got / 60).toFixed(2)} min (asked ${a.minutes}), ${shape}, made in ${Math.round(times.total)} min (planned ${Math.round(P.minutes)}). Delivery check ${dc.status ? 'FAIL' : 'PASS'}, build record ${pv.status ? 'FAILED' : 'written'}, hand-over ${ho.status ? 'FAIL' : 'PASS'}, master ${mc.status ? 'FAIL' : 'PASS'}.\n  ${path.resolve(out)}\n  checks: ${path.join(dir, 'checks.txt')}`);
  if (why.length) { console.log(`REFUSED, not to be sent: ${why.join('; ')}.`); process.exitCode = 2; return }
  console.log(`For the maker: your video is ready, ${Math.floor(got / 60)} min ${Math.round(got % 60)} s, ${short ? 'upright for phones' : 'wide for YouTube'}, made in ${Math.round(times.total)} minutes. It was checked before showing you: it plays clean to the end, the length matches what you asked, the sound level suits YouTube and nothing flashes. Free: nothing was paid for or uploaded.${a.still ? "" : " The pictures show the style's own example, not your subject yet; say if you want a picture of your subject for each part and I will make them."} Nothing was posted; you post it.`);
}

function selfTest() {
  const fail = [], ok = (c, m) => { if (!c) fail.push(m) };
  const p = plan(5); ok(p.words >= 600 && p.words <= 700 && /^A 5-minute video needs a script of about \d+ words\. About/.test(p.line), 'a 5-minute plan says the words and the time: ' + p.line);
  ok(!/--|\.mjs|render|fps|LUFS/i.test(p.line), 'the plan line is plain words: ' + p.line);
  ok(fit(306, 300, 660).do === 'keep', 'within 5 % the voice is kept');
  const f = fit(330, 300, 660); ok(f.do === 'fit' && f.f > 1.09 && f.f < 1.11, 'a voice 10 % long is set a little faster');
  const st = fit(389.6, 300, 856); ok(st.do === 'stop' && /about 197 words fewer/.test(st.say), 'the baseline 856-word script (6.5 min) stops with a word count: ' + st.say);
  ok(fit(200, 300, 440).do === 'stop' && /more/.test(fit(200, 300, 440).say), 'a script far too short asks for more words');
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'longform test '));
  try { let e = ''; try { const r = spawnSync(node, [fileURLToPath(import.meta.url), d, '--minutes', '5'], { encoding: 'utf8' }); e = r.stdout + r.stderr } catch { }
    ok(/Pick a style first/.test(e), 'no style: it says to pick one first') } finally { fs.rmSync(d, { recursive: true, force: true }) }
  if (fail.length) { console.log('longform self-test: FAILED\n' + fail.join('\n')); process.exit(2) }
  console.log('longform self-test: ok (words and time said first, the voice kept, fitted or stopped with a word count, plain words)');
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) {
  const v = process.argv.slice(2), a = {}, pos = []; for (let i = 0; i < v.length; i++) if (v[i].startsWith('--')) { const k = v[i].slice(2); a[k] = v[i + 1] === undefined || v[i + 1].startsWith('--') ? true : v[++i] } else pos.push(v[i]);
  if (pos[0] === 'test') selfTest();
  else if (pos[0] === 'finish' && pos[1]) { const out = path.join(pos[1], 'video.mp4'); if (!fs.existsSync(out)) throw Error('No video.mp4 in ' + pos[1]); finishSound(out); spawnSync(node, [path.join(HERE, 'provenance.mjs'), 'record', out, '--from', ['script.txt', 'voice-fitted.wav', 'film.html', 'words.srt'].map(f => path.join(pos[1], f)).join(','), '--by', 'longform.mjs finish'], { encoding: 'utf8' }); const got = dur(out), want = +a.minutes * 60, dc = spawnSync(node, [path.join(HERE, 'delivercheck.mjs'), out, '--seconds', got.toFixed(3), '--lufs', '-14'], { encoding: 'utf8' }); console.log(dc.stdout.trim()); const ho = handover(out, pos[1]); console.log(ho.log.split('\n').filter(l => /^- |Ready to send|NOT READY/.test(l)).join('\n')); console.log(want && Math.abs(got - want) / want > FIT.ok ? 'REFUSED: the length is more than 10 % from the ask.' : dc.status ? 'REFUSED, not to be sent.' : ho.status ? 'REFUSED, not to be sent: the hand-over check: ' + (ho.why || 'failed') : 'Finished: the sound fits the picture and the level, and the hand-over check passed.'); process.exitCode = dc.status || ho.status || (want && Math.abs(got - want) / want > FIT.ok ? 2 : 0) }
  else if (pos[0] === 'plan') console.log(plan(+a.minutes || (a.seconds ? a.seconds / 60 : 5), a.voice || 'computer').line);
  else if (pos[0]) await make(pos[0], a);
  else { console.error('node scripts/longform.mjs plan --minutes 5 | <folder> --minutes 5 --style <slug> --voice computer | test'); process.exit(1) }
}
