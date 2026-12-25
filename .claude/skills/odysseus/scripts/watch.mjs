#!/usr/bin/env node
// A watchdog for long jobs (renders, Blender, exports), and a tidy-up for programs left behind by earlier jobs.
//   node scripts/watch.mjs --out <folder> [--idle 20] [--tries 3] [--done 720] [--min-free 5] -- <command> [args...]
//       runs the command; if nothing new appears in <folder> for --idle minutes, it closes the job (and everything it started)
//       and runs it again, up to --tries times. --done N: the job is finished once the folder holds N files.
//       It never starts on an edit list that fails framegate.mjs edl (--edl edit.json, or the project's edit/edit.json).
//       While it runs it says the seconds a frame and, with --done, the time left: after the second new frame, then every five minutes.
//       It never starts with less than --min-free GB free on that drive. A restart runs the command again: it carries on from where it stopped only if the command skips work already done.
//       Off unless asked: with ODYSSEUS_PING set to the maker's own address (an ntfy.sh topic, or any webhook that takes a POST)
//       or --ping <address>, one short line goes there when the job ends (finished, gave up or refused), so a long render can run while they are away.
//       The line names the output folder (its last part only) and the time taken; no path, file or account detail is sent.
//   node scripts/watch.mjs --clean            lists Blender, ffmpeg and background browser programs still running, with memory and age (reads only)
//   node scripts/watch.mjs --clean --close 1234,5678   closes those, after the maker said yes; only programs the list showed
//   node scripts/watch.mjs test
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { spawnArgs } from './spawnargs.mjs'; // arguments kept whole, spaces and all (LESSONS.md)

const argv = process.argv.slice(2), cut = argv.indexOf('--'), opts = cut < 0 ? argv : argv.slice(0, cut), cmd = cut < 0 ? [] : argv.slice(cut + 1), o = {}, pos = [];
for (let i = 0; i < opts.length; i++) if (opts[i].startsWith('--')) o[opts[i].slice(2)] = opts[i + 1] === undefined || opts[i + 1].startsWith('--') ? true : opts[++i]; else pos.push(opts[i]);
const WIN = process.platform === 'win32'; const jobsPath = () => path.join(process.env.ODYSSEUS_BRAIN || path.join(os.homedir(), '.odysseus'), 'jobs.json'); // read at use, so a test's own brain is the one written
const jobs = () => { try { return JSON.parse(fs.readFileSync(jobsPath(), 'utf8')); } catch { return []; } };
const saveJobs = j => { fs.mkdirSync(path.dirname(jobsPath()), { recursive: true }); fs.writeFileSync(jobsPath(), JSON.stringify(j.slice(-50), null, 2)); };
const killTree = pid => { try { if (WIN) spawnSync('taskkill', ['/PID', String(pid), '/T', '/F']); else process.kill(-pid, 'SIGKILL'); } catch { } };
// newest change and file count in the output folder, a few levels deep
function scan(d, depth = 3) { let last = 0, n = 0; if (!fs.existsSync(d)) return { last, n }; const st = fs.statSync(d); if (!st.isDirectory()) return { last: st.mtimeMs, n: 1 };
  for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) { if (depth) { const s = scan(p, depth - 1); last = Math.max(last, s.last); n += s.n; } } else { try { last = Math.max(last, fs.statSync(p).mtimeMs); n++; } catch { } } } return { last, n }; }

// free space on the drive the job writes to, in GB (the nearest folder that exists)
export const freeGB = d => { d = path.resolve(d); while (!fs.existsSync(d) && path.dirname(d) !== d) d = path.dirname(d); try { const s = fs.statfsSync(d); return s.bavail * s.bsize / 1073741824; } catch { return Infinity; } };
// how fast the frames come and how long the rest will take: only frames made on this try count as speed (n0 were there when it started)
export function pace(n0, n, ms, done) {
  if (!(n > n0) || !(ms > 0)) return null;
  const perFrame = ms / (n - n0) / 1000, leftMs = done ? Math.max(0, done - n) * perFrame * 1000 : 0;
  const each = perFrame >= 90 ? (perFrame / 60).toFixed(1) + ' min' : perFrame.toFixed(1) + ' s', mins = leftMs / 60000;
  return { perFrame, leftMs, line: done ? `${n} of ${done} frames, ${each} a frame${leftMs ? `, about ${mins >= 90 ? (mins / 60).toFixed(1) + ' hours' : Math.max(1, Math.round(mins)) + ' min'} left` : ''}.` : `${n} files, ${each} each.` };
}
export async function watch(command, out, { idleMs, tries, done, pollMs, minFree = 5, progressMs = 300000, log = console.log }) {
  for (let t = 1; t <= tries; t++) {
    const gb = freeGB(out); // a full drive fails a render halfway and can stall the whole machine: stop before it starts
    if (gb < minFree) { log(`Not started: only ${gb.toFixed(1)} GB free where it writes (${path.resolve(out)}); it needs ${minFree} GB. Free space first: move finished videos to another drive, or let archive.mjs list the heavy files to back up or delete, then run it again.`); return 2; }
    const started = Date.now(), child = command.length === 1 && /\s/.test(command[0]) ? spawn(command[0], [], { stdio: 'inherit', detached: !WIN, shell: true }) : spawnArgs(command[0], command.slice(1), { stdio: 'inherit', detached: !WIN }); // portable-ok: one element is a whole command line the maker wrote
    saveJobs([...jobs().filter(j => j.pid !== child.pid), { pid: child.pid, cmd: command.join(' ').slice(0, 200), out: path.resolve(out), started: new Date(started).toISOString() }]);
    const r = await new Promise(res => {
      const first = scan(out); let seen = Math.max(started, first.last), told = 0, toldN = first.n;
      const tick = setInterval(() => { const s = scan(out); if (s.last > seen) seen = s.last;
        const p = pace(first.n, s.n, Date.now() - started, done); // seconds a frame and time left: said after the second new frame, then every five minutes
        if (p && s.n > toldN && s.n - first.n >= 2 && Date.now() - told >= progressMs) { log(p.line); told = Date.now(); toldN = s.n; }
        try { fs.writeFileSync(path.join(path.dirname(jobsPath()), 'progress.json'), JSON.stringify({ out: path.resolve(out), files: s.n, done: done || null, try: t, at: Date.now(), secondsPerFrame: p ? +p.perFrame.toFixed(2) : null, leftMs: p && done ? Math.round(p.leftMs) : null })) } catch { } // hud.mjs shows it
        if (done && s.n >= done) { clearInterval(tick); killTree(child.pid); res('done'); }
        else if (Date.now() - seen > idleMs) { clearInterval(tick); killTree(child.pid); res('stalled'); } }, pollMs);
      child.on('exit', code => { clearInterval(tick); res(code === 0 ? 'done' : 'failed ' + code); });
      child.on('error', e => { clearInterval(tick); res('failed ' + e.message); });
    });
    saveJobs(jobs().filter(j => j.pid !== child.pid));
    if (r === 'done') { log(`Finished on try ${t}.`); return 0; }
    log(r === 'stalled' ? `Try ${t}: nothing new in ${out} for ${Math.round(idleMs / 60000) || idleMs / 1000 + ' s'}${idleMs >= 60000 ? ' min' : ''}; closed it and everything it started.` : `Try ${t}: the job stopped (${r}).`);
  }
  log(`Gave up after ${tries} tries. Nothing is left running. Tell the maker in one line, and look at the last frames before trying again.`); return 1;
}

// one short line to the maker's own address when a long job ends; a ping that fails never changes the job's result
export async function ping(url, text, log = console.log) {
  if (!url || url === true) return false;
  try { const u = new URL(String(url)); if (!/^https?:$/.test(u.protocol)) throw Error('not a web address');
    const r = await fetch(u, { method: 'POST', body: text, headers: { 'Content-Type': 'text/plain; charset=utf-8', Title: 'Odysseus' }, signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw Error('answered ' + r.status); return true; }
  catch (e) { log(`The ping was not sent (${e.message}); the job itself is unaffected.`); return false; }
}
const took = ms => { const m = Math.round(ms / 60000); return m < 1 ? 'under a minute' : m < 90 ? m + ' min' : (m / 60).toFixed(1) + ' h'; };

function running() { // Blender, ffmpeg and browsers started without a window (headless): the usual leftovers of a render
  let rows = [];
  if (WIN) { const r = spawnSync('powershell', ['-NoProfile', '-Command', "Get-CimInstance Win32_Process | Where-Object { $_.Name -match '^(blender|ffmpeg|chrome|msedge|chromium)\\.exe$' } | Select-Object ProcessId,ParentProcessId,Name,WorkingSetSize,CreationDate,CommandLine | ConvertTo-Json -Compress"], { encoding: 'utf8' });
    try { const j = JSON.parse(r.stdout || '[]'); rows = (Array.isArray(j) ? j : [j]).map(x => ({ pid: x.ProcessId, ppid: x.ParentProcessId, name: x.Name.replace(/\.exe$/i, ''), mb: Math.round(x.WorkingSetSize / 1048576), start: Date.parse(String(x.CreationDate).replace(/\/Date\((\d+)\)\//, (_, n) => new Date(+n).toISOString())) || 0, args: x.CommandLine || '' })); } catch (e) { if (r.stdout && r.stdout.trim()) console.error('watch: could not read the process list (' + e.message + '); stalled jobs may not be found.') } }
  else { const r = spawnSync('ps', ['-eo', 'pid=,ppid=,rss=,etimes=,comm=,args='], { encoding: 'utf8' });
    rows = (r.stdout || '').split('\n').map(l => l.trim().match(/^(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\S+)\s+(.*)$/)).filter(Boolean).map(m => ({ pid: +m[1], ppid: +m[2], mb: Math.round(+m[3] / 1024), start: Date.now() - +m[4] * 1000, name: path.basename(m[5]), args: m[6] })).filter(x => /^(blender|ffmpeg|chrome|chromium|msedge|Google Chrome)/i.test(x.name)); }
  const ours = new Set(jobs().map(j => j.pid));
  // a browser counts only when it runs without a window: the maker's own browser is never listed
  return rows.filter(x => !/chrome|msedge|chromium/i.test(x.name) || /--headless/.test(x.args)).map(x => ({ ...x, ours: ours.has(x.pid) || ours.has(x.ppid) }));
}
const age = ms => { const m = Math.round((Date.now() - ms) / 60000); return m < 60 ? m + ' min' : Math.round(m / 60) + ' h'; };

if (pos[0] === 'test') {
  const ok = (c, t) => { if (!c) { console.error('FAIL ' + t); process.exit(1); } }, tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'watch-')), quiet = () => { };
  process.env.ODYSSEUS_BRAIN = fs.mkdtempSync(path.join(os.tmpdir(), 'watch-brain-')); // its own, away from the folder it watches and from the maker's real job list
  // a job that writes three frames, then hangs forever: closed and retried, then given up
  const hang = `const fs=require('fs');let i=0;const t=setInterval(()=>{fs.writeFileSync(process.argv[1]+'/f'+(i++)+'.png','x');if(i>=3)clearInterval(t)},50);setInterval(()=>{},1e6)`;
  const t0 = Date.now(), r1 = await watch([process.execPath, '-e', hang, tmp], tmp, { idleMs: 600, tries: 2, pollMs: 100, log: quiet });
  ok(r1 === 1 && Date.now() - t0 < 8000, 'a stalled job is closed and retried, then given up'); ok(jobs().length === 0, 'no job left on the list');
  // a job that reaches the frame count is finished even if it would keep running
  const d2 = fs.mkdtempSync(path.join(tmp, 'b')), r2 = await watch([process.execPath, '-e', hang, d2], d2, { idleMs: 5000, tries: 1, done: 3, pollMs: 100, log: quiet });
  ok(r2 === 0, 'reaching --done finishes it');
  // seconds a frame and time left, from the frames made on this try only
  { const p = pace(0, 30, 60000, 120); ok(p && p.perFrame === 2 && p.leftMs === 180000 && /30 of 120/.test(p.line) && /2\.0 s a frame/.test(p.line) && /about 3 min left/.test(p.line), 'pace: 30 of 120 frames in a minute is 2.0 s a frame and about 3 min left'); }
  { const p = pace(100, 130, 60000, 120); ok(p && p.leftMs === 0 && !/left/.test(p.line), 'pace: frames already there from an earlier try do not count as speed, and nothing is left past the count'); }
  ok(pace(10, 10, 60000, 120) === null, 'pace: no new frame yet, no guess');
  { const p = pace(0, 30, 60000, 0); ok(p && /30 files/.test(p.line) && !/left/.test(p.line), 'pace: with no --done count it gives the speed and never a time left'); }
  { const p = pace(0, 10, 3600000, 400); ok(p && /6\.0 min a frame/.test(p.line) && /about 39\.0 hours left/.test(p.line), 'pace: slow frames are said in minutes, a long wait in hours'); }
  { const slow = `const fs=require('fs');let i=0;setInterval(()=>{fs.writeFileSync(process.argv[1]+'/f'+(i++)+'.png','x')},120);`, d3 = fs.mkdtempSync(path.join(tmp, 'c')), said = [];
    const r = await watch([process.execPath, '-e', slow, d3], d3, { idleMs: 5000, tries: 1, done: 8, pollMs: 100, progressMs: 0, log: l => said.push(l) });
    ok(r === 0 && said.some(l => /of 8/.test(l) && /s a frame/.test(l) && /left/.test(l)), 'a watched render says its seconds a frame and time left while it runs (heard: ' + said.join(' | ') + ')'); }
  const r3 = await watch([process.execPath, '-e', 'process.exit(0)'], tmp, { idleMs: 5000, tries: 1, pollMs: 100, log: quiet }); ok(r3 === 0, 'a job that ends well is finished');
  ok(await watch([process.execPath, '-e', 'process.exit(0)'], tmp, { idleMs: 5000, tries: 1, pollMs: 100, minFree: 1e9, log: quiet }) === 2, 'a full drive stops the job before it starts');
  ok(Array.isArray(running()), 'the tidy-up list reads');
  { const http = await import('node:http'), got = []; const srv = http.createServer((q, r) => { let b = ''; q.on('data', c => b += c); q.on('end', () => { got.push({ m: q.method, b }); r.end('ok'); }); });
    await new Promise(r => srv.listen(0, '127.0.0.1', r)); const url = `http://127.0.0.1:${srv.address().port}/topic`;
    ok(await ping(url, 'Render finished: odyssey (12 min)', quiet) === true && got[0] && got[0].m === 'POST' && got[0].b === 'Render finished: odyssey (12 min)', 'the ping posts one line to the address given');
    ok(await ping(undefined, 'x', quiet) === false && got.length === 1, 'no address, no ping (it is off unless the maker sets one)');
    ok(await ping('file:///etc/passwd', 'x', quiet) === false && got.length === 1, 'only a web address is pinged');
    srv.close(); ok(await ping(url, 'x', quiet) === false, 'an address that does not answer is reported, never a crash'); }
  fs.rmSync(tmp, { recursive: true, force: true }); console.log('watch self-test: ok'); process.exit(0);
}
if (o.clean) {
  const L = running();
  if (o.close && o.close !== true) { const want = String(o.close).split(',').map(Number), shown = new Set(L.map(x => x.pid)), go = want.filter(p => shown.has(p));
    go.forEach(killTree); console.log(go.length ? `Closed ${go.join(', ')}.` : 'Nothing closed: only programs from the list can be closed.'); if (want.length > go.length) console.log(`Not on the list, left alone: ${want.filter(p => !shown.has(p)).join(', ')}.`); process.exit(0); }
  if (!L.length) { console.log('Nothing left running: no Blender, ffmpeg or background browser.'); process.exit(0); }
  const mb = L.reduce((s, x) => s + x.mb, 0);
  console.log(`Still running (${mb} MB in all):\n` + L.sort((a, b) => b.mb - a.mb).map(x => `  ${x.pid}  ${x.name}, ${x.mb} MB, running ${age(x.start)}${x.ours ? ', started by an Odysseus job' : ''}`).join('\n') +
    `\n\nAsk the maker once, in plain words, which to close (any of these may be something they opened themselves). Then:\n(For the agent, not the maker: node scripts/watch.mjs --clean --close <numbers>)`); process.exit(0);
}
if (!cmd.length || !o.out || o.out === true) { console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').filter(l => l.startsWith('//   ') || l.startsWith('//       ')).map(l => l.slice(3)).join('\n')); process.exit(cmd.length ? 1 : 0); }
const idle = +(o.idle && o.idle !== true ? o.idle : 20) * 60000;
// gate 2: an edit list that fails its gate never starts a render (hours lost on a broken edit). --edl, or edit/edit.json in the project
{ let ej = o.edl && o.edl !== true ? String(o.edl) : null, d = path.resolve(String(o.out));
  for (let i = 0; !ej && i < 5; i++) { if (fs.existsSync(path.join(d, 'project.json'))) { const f = path.join(d, 'edit', 'edit.json'); if (fs.existsSync(f)) ej = f; break; } const up = path.dirname(d); if (up === d) break; d = up; }
  if (ej) { const r = spawnSync(process.execPath, [decodeURIComponent(new URL('./framegate.mjs', import.meta.url).pathname).replace(/^\/(\w:)/, '$1'), 'edl', ej], { encoding: 'utf8' }); process.stdout.write(r.stdout); if (r.status) { console.log('Render refused: the edit list fails its gate. Fix it first; nothing is rendered on a broken edit.'); process.exit(2); } } }
// gate 3: no render over 30 minutes without a timed test and the maker's yes (eight hours were once spent on a film nobody had checked).
// --minutes N says how long it will take (estimate.mjs measures it; a .blend needs it given); --ok is the maker's yes, with the number said.
{ const fg = cmd.find(x => /\.(html?|blend)$/i.test(x)); let minutes = o.minutes && o.minutes !== true ? +o.minutes : null;
  const est = fg && fs.existsSync(fg + '.estimate.json') ? JSON.parse(fs.readFileSync(fg + '.estimate.json', 'utf8')) : null;
  if (minutes === null && est) minutes = est.minutes;
  if (minutes === null && fg && /\.html?$/i.test(fg)) { const r = spawnSync(process.execPath, [decodeURIComponent(new URL('./estimate.mjs', import.meta.url).pathname).replace(/^\/(\w:)/, '$1'), fg, ...cmd.flatMap((x, i) => ['--fps', '--shape', '--blur'].includes(x) ? [x, cmd[i + 1]] : [])], { encoding: 'utf8' }); process.stdout.write(r.stdout); if (fs.existsSync(fg + '.estimate.json')) minutes = JSON.parse(fs.readFileSync(fg + '.estimate.json', 'utf8')).minutes; }
  const renderLike = !fg && cmd.some(x => /remotion|blender|ffmpeg|render|export|hyperframes|manim|resolve|unreal/i.test(path.basename(String(x))));
  if (minutes === null && renderLike) { console.log('Render refused: this looks like a render and no one has said how long it will take. Time a few frames first, then --minutes N (and --ok if over 30).'); process.exit(2); }
  if (minutes === null && fg) { console.log(`Render refused: no one knows how long it will take. Time it first (node scripts/estimate.mjs ${fg} --frames N), or say it: --minutes N.`); process.exit(2); }
  if (minutes !== null && minutes > 30 && !o.ok) { console.log(`Render refused: about ${minutes >= 90 ? (minutes / 60).toFixed(1) + ' hours' : Math.round(minutes) + ' minutes'}, over 30. First a ten-frame test the maker has looked at, then tell them the time and ask; on their yes run this again with --ok.`); process.exit(2); }
  if (minutes !== null) console.log(`Expected: about ${minutes >= 90 ? (minutes / 60).toFixed(1) + ' hours' : Math.round(minutes) + ' minutes'}${o.ok ? ' (the maker said yes)' : ''}.`); }
const pingTo = o.ping && o.ping !== true ? o.ping : process.env.ODYSSEUS_PING, began = Date.now(), name = path.basename(path.resolve(String(o.out)));
const code = await watch(cmd, String(o.out), { idleMs: idle, tries: +(o.tries && o.tries !== true ? o.tries : 3), done: +(o.done && o.done !== true ? o.done : 0), minFree: +(o['min-free'] && o['min-free'] !== true ? o['min-free'] : 5), pollMs: Math.min(30000, Math.max(1000, idle / 4)) });
if (pingTo) await ping(pingTo, code === 0 ? `Render finished: ${name} (${took(Date.now() - began)}).` : code === 2 ? `Render not started: ${name}. Open the chat to see why.` : `Render stopped: ${name}, gave up after ${took(Date.now() - began)}. Open the chat to see why.`);
process.exit(code);
