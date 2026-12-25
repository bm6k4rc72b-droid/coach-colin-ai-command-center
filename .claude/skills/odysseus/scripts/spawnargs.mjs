// Run a program with its arguments kept whole, so a path with a space ("E:\YouTube Channel\build.ps1") stays one
// argument on every system. On Windows a .cmd or .bat (npm, npx) can only start through the shell, which splits on
// spaces, so there each argument is quoted first; everything else starts with no shell at all.
// node spawnargs.mjs test
import { spawn, spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const WIN = process.platform === 'win32';

// cmd.exe quoting: wrap anything that is not plainly safe in double quotes, doubling any quote inside
export const winQuote = a => { a = String(a); return /^[\w\-.:\\/=@,+]+$/.test(a) ? a : '"' + a.replace(/"/g, '""') + '"'; };
const found = new Map();
// true when Windows must start this command through cmd.exe: a .cmd or .bat, given by name or found on PATH
export const needsShell = cmd => {
  if (!WIN || cmd === process.execPath) return false;
  if (/\.(cmd|bat)$/i.test(cmd)) return true;
  if (path.extname(cmd)) return false;
  if (!found.has(cmd)) found.set(cmd, String(spawnSync('where', [cmd], { encoding: 'utf8' }).stdout || '').split(/\r?\n/).map(l => l.trim()).find(l => /\.(exe|com|cmd|bat)$/i.test(l)) || ''); // where lists the Unix "npm" before npm.cmd; Windows runs only these
  return /\.(cmd|bat)$/i.test(found.get(cmd));
};
const plan = (cmd, args, opts) => needsShell(cmd) ? [[cmd, ...args].map(winQuote).join(' '), [], { ...opts, shell: true }] : [cmd, args, { ...opts, shell: false }];
export const spawnArgs = (cmd, args = [], opts = {}) => spawn(...plan(cmd, args, opts));
export const spawnArgsSync = (cmd, args = [], opts = {}) => spawnSync(...plan(cmd, args, opts));

const fsMain = await import('node:fs'), isMain = !!process.argv[1] && ((a, b) => { try { return fsMain.realpathSync(path.resolve(a)) === fsMain.realpathSync(b); } catch { return path.resolve(a) === b; } })(process.argv[1], fileURLToPath(import.meta.url));
if (isMain && process.argv[2] === 'test') {
  const fs = await import('node:fs'), os = await import('node:os');
  const ok = (c, t) => { if (!c) { console.error('FAIL ' + t); process.exit(1); } console.log('ok   ' + t); };
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'spawn args ')), f = path.join(d, 'a script with spaces.mjs');
  fs.writeFileSync(f, 'console.log(JSON.stringify(process.argv.slice(2)))');
  const r = spawnArgsSync(process.execPath, [f, 'one arg', 'quote"inside', 'a&b'], { encoding: 'utf8' });
  ok(r.status === 0 && r.stdout.trim() === JSON.stringify(['one arg', 'quote"inside', 'a&b']), 'a script path and arguments with spaces stay whole');
  ok(winQuote('E:\\YouTube Channel\\x.ps1') === '"E:\\YouTube Channel\\x.ps1"' && winQuote('plain') === 'plain' && winQuote('a"b') === '"a""b"', 'cmd.exe quoting wraps spaces and doubles inner quotes');
  if (WIN) {
    const c = path.join(d, 'echo args.cmd'); fs.writeFileSync(c, '@echo off\r\necho [%~1] [%~2]\r\n');
    const q = spawnArgsSync(c, ['E:\\YouTube Channel\\build.ps1', 'two'], { encoding: 'utf8' });
    ok(q.status === 0 && q.stdout.trim() === '[E:\\YouTube Channel\\build.ps1] [two]', 'a .cmd in a folder with spaces gets a path with spaces as one argument');
    fs.writeFileSync(path.join(d, 'odytool'), '#!/bin/sh'); fs.writeFileSync(path.join(d, 'odytool.cmd'), '@echo off\r\necho tool ran\r\n');
    const PATH = process.env.PATH; process.env.PATH = d + path.delimiter + PATH; const w = spawnArgsSync('odytool', [], { encoding: 'utf8' }); process.env.PATH = PATH;
    ok(w.status === 0 && /tool ran/.test(w.stdout), 'a Unix script beside a .cmd of the same name (npm) does not hide the .cmd');
    fs.writeFileSync(path.join(d, 'build world.ps1'), 'Write-Output "ran"');
    const p2 = spawnArgsSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(d, 'build world.ps1')], { encoding: 'utf8' });
    ok(p2.status === 0 && /ran/.test(p2.stdout), 'powershell -File "<path with a space>" runs the whole path');
  }
  fs.rmSync(d, { recursive: true, force: true });
  console.log('spawnargs self-test: ok');
}
