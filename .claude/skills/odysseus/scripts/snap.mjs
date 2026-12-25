#!/usr/bin/env node
// Every hand-in kept as a point you can go back to: the project's text and plan files as they were, and which pictures, sounds and clips stood
// beside them. Any earlier point can be opened as a new folder and worked on from there; the project itself is never rolled back or changed.
//   node scripts/snap.mjs save <project> [--why "before the new hook"]     agents.mjs gate does this by itself at every hand-in and every "send back"
//   node scripts/snap.mjs list <project>
//   node scripts/snap.mjs diff <project> <n> [<m>]        what is new, changed and gone since point n (or between two points), line by line for the script
//   node scripts/snap.mjs branch <project> <n> <new folder>     the project as it was at point n, in a new folder, to try another way from there
//   node scripts/snap.mjs test
// Kept in <project>/.snaps, each file once however often it is saved. Text, plans and boards are kept whole (2 MB each at most); a picture, sound or
// clip is remembered by its fingerprint, and comes along on a branch when the same file is still there. ODYSSEUS_SNAPS=off turns it off.
// Ideas only, our own code: yashneil75/gitlord (MIT), a run saved turn by turn so it can be replayed or branched.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const TEXT = /\.(txt|md|json|srt|ass|vtt|csv|html|css|m?js|jsx?|tsx?|py|svg|otio|edl|fcpxml)$/i, SKIP = /^(node_modules|\.git|\.snaps|frames|Old|old|\.rebuild|buddy)$/, MAX = 2e6;
const S = (d, ...p) => path.join(d, '.snaps', ...p), sha = b => crypto.createHash('sha256').update(b).digest('hex').slice(0, 24);
const proj = d => { d = path.resolve(d || '.'); if (!fs.existsSync(path.join(d, 'project.json'))) throw Error(`There is no project.json in ${d}`); return d };
const files = (d, r = '') => fs.readdirSync(path.join(d, r), { withFileTypes: true }).flatMap(e => SKIP.test(e.name) || e.isSymbolicLink() ? [] : e.isDirectory() ? files(d, path.join(r, e.name)) : [path.join(r, e.name).replace(/\\/g, '/')]);
export const points = d => fs.existsSync(S(d)) ? fs.readdirSync(S(d)).filter(f => /^\d+\.json$/.test(f)).map(f => JSON.parse(fs.readFileSync(S(d, f), 'utf8'))).sort((a, b) => a.n - b.n) : [];
// a big file's fingerprint: its size and three pieces of it, so a folder of clips takes a moment, not minutes
function print(f) { const size = fs.statSync(f).size, h = crypto.createHash('sha256').update(String(size)), fd = fs.openSync(f, 'r'), b = Buffer.alloc(1 << 16); try { for (const at of [0, Math.max(0, (size >> 1) - (1 << 15)), Math.max(0, size - (1 << 16))]) h.update(b.subarray(0, fs.readSync(fd, b, 0, b.length, at))) } finally { fs.closeSync(fd) } return h.digest('hex').slice(0, 24) }
export function save(dir, why = '') {
  const d = proj(dir), kept = {}, beside = {}; fs.mkdirSync(S(d, 'files'), { recursive: true });
  for (const r of files(d)) { const f = path.join(d, r); if (TEXT.test(r) && fs.statSync(f).size <= MAX) { const b = fs.readFileSync(f), id = sha(b), to = S(d, 'files', id); if (!fs.existsSync(to)) fs.writeFileSync(to, zlib.gzipSync(b)); kept[r] = id } else beside[r] = print(f) }
  const all = points(d), last = all.at(-1); if (last && JSON.stringify(last.kept) === JSON.stringify(kept) && JSON.stringify(last.beside) === JSON.stringify(beside)) return { ...last, same: true };
  const p = { n: (last?.n || 0) + 1, at: new Date().toISOString(), why: String(why || ''), kept, beside }; fs.writeFileSync(S(d, p.n + '.json'), JSON.stringify(p) + '\n'); return p;
}
const point = (d, n) => { const p = points(d).find(x => x.n === +n); if (!p) throw Error(`There is no point ${n ?? ''}: snap.mjs list shows them`); return p }, body = (d, id) => zlib.gunzipSync(fs.readFileSync(S(d, 'files', id)));
export function diff(dir, n, m) {
  const d = proj(dir), a = point(d, n); let b; if (m !== undefined) b = point(d, m); else { const kept = {}, beside = {}; for (const r of files(d)) { const f = path.join(d, r); if (TEXT.test(r) && fs.statSync(f).size <= MAX) kept[r] = sha(fs.readFileSync(f)); else beside[r] = print(f) } b = { kept, beside, live: true } }
  const A = { ...a.beside, ...a.kept }, B = { ...b.beside, ...b.kept }, out = { added: Object.keys(B).filter(r => !A[r]).sort(), gone: Object.keys(A).filter(r => !B[r]).sort(), changed: Object.keys(A).filter(r => B[r] && A[r] !== B[r]).sort(), lines: {} };
  for (const r of out.changed.filter(r => /(^|\/)(script|brief|say|pins|facts)[\w-]*\.(txt|md)$/i.test(r) && a.kept[r])) { const L = t => t.toString('utf8').split(/\r?\n/).map(x => x.trim()).filter(Boolean), x = L(body(d, a.kept[r])), y = L(b.live ? fs.readFileSync(path.join(d, r)) : body(d, b.kept[r])), X = new Set(x), Y = new Set(y); out.lines[r] = { out: x.filter(l => !Y.has(l)), in: y.filter(l => !X.has(l)) } }
  return out;
}
export function branch(dir, n, to) {
  const d = proj(dir), p = point(d, n); to = path.resolve(to); if (fs.existsSync(to) && fs.readdirSync(to).length) throw Error(`${to} is not empty: name a new folder`); if (!path.relative(d, to).startsWith('..') && !path.isAbsolute(path.relative(d, to))) throw Error('Put the new folder beside the project, not inside it');
  const put = r => { const f = path.join(to, r); fs.mkdirSync(path.dirname(f), { recursive: true }); return f }, missing = []; let media = 0;
  for (const [r, id] of Object.entries(p.kept)) fs.writeFileSync(put(r), body(d, id));
  const now = Object.keys(p.beside).length ? new Map(files(d).filter(r => !TEXT.test(r) || fs.statSync(path.join(d, r)).size > MAX).map(r => [print(path.join(d, r)), r])) : new Map(); // a clip that was only renamed since is still found
  for (const [r, id] of Object.entries(p.beside)) { const src = now.get(id); if (src) { fs.copyFileSync(path.join(d, src), put(r)); media++ } else missing.push(r) }
  const f = path.join(to, 'project.json'), j = JSON.parse(fs.readFileSync(f, 'utf8')); j.branched = { from: d, point: p.n, at: new Date().toISOString().slice(0, 10) }; delete j.tokensMark; fs.writeFileSync(f, JSON.stringify(j, null, 2) + '\n'); return { files: Object.keys(p.kept).length, media, missing };
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const a = process.argv.slice(2), i = a.indexOf('--why'), why = i < 0 ? '' : a.splice(i, 2)[1], [cmd, dir, x, y] = a;
  if (cmd === 'test') { selfTest(); process.exit(0) }
  try {
    if (cmd === 'save') { if (/^off$/i.test(process.env.ODYSSEUS_SNAPS || '')) process.exit(0); const p = save(dir, why); console.log(p.same ? `Nothing changed since point ${p.n}.` : `Point ${p.n} kept: ${Object.keys(p.kept).length} text files, ${Object.keys(p.beside).length} pictures, sounds and clips remembered${p.why ? ` (${p.why})` : ''}.`) }
    else if (cmd === 'list') { const l = points(proj(dir)); console.log(l.length ? l.map(p => `${String(p.n).padStart(3)}  ${p.at.slice(0, 16).replace('T', ' ')}  ${Object.keys(p.kept).length} files  ${p.why}`).join('\n') : 'No points kept yet: every hand-in keeps one.') }
    else if (cmd === 'diff') { const r = diff(dir, x, y), L = (t, l) => l.length ? [`${t}: ${l.slice(0, 20).join(', ')}${l.length > 20 ? ` and ${l.length - 20} more` : ''}`] : []; console.log([...L('New', r.added), ...L('Changed', r.changed), ...L('Gone', r.gone), ...Object.entries(r.lines).flatMap(([f, q]) => ['', f, ...q.out.slice(0, 30).map(l => '  taken out: ' + l.slice(0, 200)), ...q.in.slice(0, 30).map(l => '  put in:    ' + l.slice(0, 200))])].join('\n') || 'Nothing is different.') }
    else if (cmd === 'branch') { if (!y) throw Error('Use: snap.mjs branch <project> <n> <new folder>'); const r = branch(dir, x, y); console.log(`Point ${x} opened in ${path.resolve(y)}: ${r.files} text files and ${r.media} pictures, sounds and clips.${r.missing.length ? ` Not there any more, so they must be made or found again: ${r.missing.slice(0, 12).join(', ')}` : ''}\nThe project itself was not changed. Go on from there: node scripts/agents.mjs go ${path.resolve(y)}`) }
    else throw Error('Use: snap.mjs save | list | diff | branch <project> (the top of the file says how)');
  } catch (e) { console.error(String(e.message).replace(/\.$/, '')); process.exit(1) }
}

function selfTest() {
  const T = (c, m) => { if (!c) { console.error('FAIL snap: ' + m); process.exit(1) } }, root = fs.mkdtempSync(path.join(os.tmpdir(), 'snap ')), d = path.join(root, 'film'), w = (r, t) => { const f = path.join(d, r); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t) }, rd = f => fs.readFileSync(f, 'utf8');
  try {
    w('project.json', '{"title":"film","tokensMark":{"line":1}}'); w('script.txt', 'HEAR: one\nHEAR: two\n'); w('make/a.mp4', 'clip A'); w('make/b.mp4', 'clip B'); w('node_modules/x/y.js', 'no'); const p = save(d, 'first');
    T(p.n === 1 && Object.keys(p.kept).join() === 'project.json,script.txt' && Object.keys(p.beside).length === 2, 'text kept, clips remembered, other people\'s code left out: ' + JSON.stringify(p)); T(save(d).same, 'nothing changed: no new point');
    w('script.txt', 'HEAR: one\nHEAR: three\n'); fs.renameSync(path.join(d, 'make/a.mp4'), path.join(d, 'make/a_v1.mp4')); w('make/a.mp4', 'clip A, second take'); fs.rmSync(path.join(d, 'make/b.mp4')); const p2 = save(d, 'second'); T(p2.n === 2 && fs.readdirSync(path.join(d, '.snaps', 'files')).length === 3, 'each file is kept once');
    const f = diff(d, 1, 2); T(f.gone.join() === 'make/b.mp4' && f.added.join() === 'make/a_v1.mp4' && f.changed.join() === 'make/a.mp4,script.txt' && f.lines['script.txt'].out.join() === 'HEAR: two' && f.lines['script.txt'].in.join() === 'HEAR: three', 'what was taken out and put in: ' + JSON.stringify(f)); w('script.txt', 'HEAR: four\n'); T(diff(d, 2).lines['script.txt'].in.join() === 'HEAR: four', 'against the project as it is now');
    const b = path.join(root, 'film try 2'), r = branch(d, 1, b); T(rd(path.join(b, 'script.txt')) === 'HEAR: one\nHEAR: two\n' && rd(path.join(b, 'make/a.mp4')) === 'clip A' && r.missing.join() === 'make/b.mp4' && JSON.parse(rd(path.join(b, 'project.json'))).branched.point === 1, 'point 1 opened beside it, the renamed clip found, the deleted one named: ' + JSON.stringify(r)); T(rd(path.join(d, 'script.txt')) === 'HEAR: four\n', 'the project is untouched');
    for (const [go, re] of [[() => branch(d, 1, b), /not empty/], [() => branch(d, 9, path.join(root, 'z')), /no point 9/], [() => branch(d, 1, path.join(d, 'in')), /not inside/], [() => save(root), /no project\.json/]]) { let m = ''; try { go() } catch (e) { m = e.message } T(re.test(m), 'refused in plain words: ' + re) }
    const o = spawnSync(process.execPath, [fileURLToPath(import.meta.url), 'save', d], { encoding: 'utf8', env: { ...process.env, ODYSSEUS_SNAPS: 'off' } }); T(o.status === 0 && !o.stdout && points(d).length === 2, 'off means off');
  } finally { fs.rmSync(root, { recursive: true, force: true }) }
  console.log('snap self-test: ok');
}
