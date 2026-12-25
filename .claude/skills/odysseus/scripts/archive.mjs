#!/usr/bin/env node
// Archive and reuse: pack a finished video, keep its reusable parts in a library, and turn it into the next videos. See guides/archive.md.
//   node scripts/archive.mjs --pack <project folder>                         archive.json: files, sizes, checksums, picks, results, licences; lists heavy files (deletes nothing)
//   node scripts/archive.mjs --backup <project folder> --to <second drive folder | rclone remote:path>   copies it off this drive and checks every file
//   node scripts/archive.mjs --keep <file> --as character --name "Mara" [project folder] [--library <dir>]
//   node scripts/archive.mjs --library [<dir>]
//   node scripts/archive.mjs --next <project folder>
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const argv = process.argv.slice(2), o = {}, pos = [];
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[++i]; else pos.push(argv[i]);
const KINDS = ['character', 'voice', 'music', 'sound', 'title', 'template', 'look', 'footage', 'prompt', 'other'];
const walk = d => fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.name.startsWith('.') || e.name === 'node_modules' ? [] : e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]) : [];
const mb = n => (n / 1048576).toFixed(1) + ' MB';
const hash = f => { const h = crypto.createHash('sha256'), fd = fs.openSync(f, 'r'), b = Buffer.alloc(1 << 20); let n; while ((n = fs.readSync(fd, b, 0, b.length, null))) h.update(b.subarray(0, n)); fs.closeSync(fd); return h.digest('hex').slice(0, 16); };
const project = d => { const f = path.join(d, 'project.json'); if (!fs.existsSync(f)) { console.error(`No project.json in ${d}.`); process.exit(1); } return JSON.parse(fs.readFileSync(f, 'utf8')); };
const libOf = d => path.resolve(o.library && o.library !== true ? o.library : path.join(d ? path.dirname(path.resolve(d)) : '.', '_library'));
const licenceFor = (d, name) => { const f = path.join(d, 'rights.md'); if (!fs.existsSync(f)) return ''; const r = fs.readFileSync(f, 'utf8').split(/\r?\n/).find(l => /^\|/.test(l) && l.toLowerCase().includes(path.basename(name).toLowerCase())); return r ? r.split('|').slice(1, -1).map(c => c.trim()).slice(2, 5).join(' | ') : ''; };

if (o.pack) {
  const d = path.resolve(o.pack === true ? '.' : o.pack), p = project(d);
  const fl = walk(d).filter(f => path.basename(f) !== 'archive.json').map(f => ({ file: path.relative(d, f).replace(/\\/g, '/'), bytes: fs.statSync(f).size }));
  for (const f of fl) f.sha256 = hash(path.join(d, f.file));
  const total = fl.reduce((a, f) => a + f.bytes, 0), out = fl.filter(f => f.file.startsWith('out/'));
  const warn = [];
  if (!out.length) warn.push('no final export in out/');
  if (!fs.existsSync(path.join(d, 'rights.md'))) warn.push('no rights.md: the proof for a claim next year (rights.mjs --sheet)');
  if (!(p.results || []).length) warn.push('no results logged yet (project.mjs log), so the second brain cannot learn from this video');
  const a = { title: p.title, packed: new Date().toISOString().slice(0, 10), picks: p.picks || {}, results: p.results || [], total_bytes: total, files: fl };
  fs.writeFileSync(path.join(d, 'archive.json'), JSON.stringify(a, null, 1) + '\n');
  console.log(`wrote ${path.join(d, 'archive.json')}: ${fl.length} files, ${mb(total)}, ${out.length} in out/`);
  const heavy = fl.filter(f => !f.file.startsWith('out/')).sort((x, y) => y.bytes - x.bytes).slice(0, 8).filter(f => f.bytes > 20 * 1048576);
  if (heavy.length) console.log('Heaviest working files (keep on a backup drive or delete the failed tries; nothing was deleted):\n' + heavy.map(f => `  ${mb(f.bytes).padStart(9)}  ${f.file}`).join('\n'));
  for (const w of warn) console.log('  NOTE ' + w);
  console.log(`Back up the folder now, before deleting anything: node scripts/archive.mjs --backup ${d} --to <a second drive or an rclone remote>`);
} else if (o.backup) {
  // a copy on another drive or in the cloud, checked file by file; heavy files may be deleted only after this passes
  const d = path.resolve(o.backup === true ? '.' : o.backup), p = project(d), to = o.to && o.to !== true ? String(o.to) : '';
  if (!to) { console.error('Where to? --to E:/backups (another drive) or --to remote:videos (rclone)'); process.exit(1); }
  const remote = /^[^\/:]{2,}:/.test(to), dest = remote ? to.replace(/\/?$/, '') + '/' + path.basename(d) : path.join(path.resolve(to), path.basename(d));
  if (!remote && path.parse(path.resolve(to)).root.toLowerCase() === path.parse(d).root.toLowerCase()) console.log('Note: that is the same drive as the project. A dead disk loses both; use another drive or a cloud remote.');
  let bad = [];
  if (remote) { const { spawnSync } = await import('node:child_process'), c = spawnSync('rclone', ['copy', d, dest], { stdio: 'inherit' }), k = spawnSync('rclone', ['check', d, dest], { encoding: 'utf8' }); if (c.status || k.status) bad = ['rclone reported differences: ' + (k.stderr || '').split('\n').slice(-3).join(' ')]; }
  else { fs.cpSync(d, dest, { recursive: true }); bad = walk(d).map(f => path.relative(d, f)).filter(f => !fs.existsSync(path.join(dest, f)) || hash(path.join(d, f)) !== hash(path.join(dest, f))); }
  if (bad.length) { console.log(`Backup NOT complete, ${bad.length} file(s) differ: ${bad.slice(0, 5).join(', ')}. Delete nothing; run it again.`); process.exit(2); }
  p.backups = [...(p.backups || []), { to: dest, date: new Date().toISOString().slice(0, 10) }]; fs.writeFileSync(path.join(d, 'project.json'), JSON.stringify(p, null, 2) + '\n');
  console.log(`Backed up and checked: ${dest}. Heavy working files may now be deleted, with the maker's yes.`);
} else if (o.keep) {
  const src = path.resolve(o.keep), d = pos[0] ? path.resolve(pos[0]) : null, kind = String(o.as || 'other').toLowerCase();
  if (!fs.existsSync(src)) { console.error(`No ${o.keep}.`); process.exit(1); }
  if (!KINDS.includes(kind)) { console.error('--as ' + KINDS.join('|')); process.exit(1); }
  const lib = libOf(d), dest = path.join(lib, kind, path.basename(src)), idx = path.join(lib, 'library.json');
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  if (fs.statSync(src).isDirectory()) fs.cpSync(src, dest, { recursive: true }); else fs.copyFileSync(src, dest);
  const L = fs.existsSync(idx) ? JSON.parse(fs.readFileSync(idx, 'utf8')) : [];
  const e = { name: o.name && o.name !== true ? String(o.name) : path.basename(src), kind, file: path.relative(lib, dest).replace(/\\/g, '/'), from: d ? project(d).title : '', licence: d ? licenceFor(d, src) : '', added: new Date().toISOString().slice(0, 10) };
  fs.writeFileSync(idx, JSON.stringify([...L.filter(x => x.file !== e.file), e], null, 1) + '\n');
  console.log(`kept ${e.name} as ${kind} in ${lib}${e.licence ? ` (licence: ${e.licence})` : d ? ' (no row in rights.md: add one so it keeps its proof)' : ''}`);
} else if (o.library) {
  const lib = path.resolve(o.library === true ? '_library' : o.library), idx = path.join(lib, 'library.json');
  if (!fs.existsSync(idx)) { console.log(`No library at ${lib} yet. Add a part: archive.mjs --keep <file> --as character <project folder>`); process.exit(0); }
  const L = JSON.parse(fs.readFileSync(idx, 'utf8'));
  for (const k of KINDS) { const x = L.filter(e => e.kind === k); if (x.length) console.log(`${k} (${x.length})\n` + x.map(e => `  ${e.name}  ${e.file}${e.from ? '  from ' + e.from : ''}${e.licence ? '  [' + e.licence + ']' : ''}`).join('\n')); }
} else if (o.next) {
  const d = path.resolve(o.next === true ? '.' : o.next), p = project(d), t = p.title || 'this video';
  const r = (p.results || []).slice(-1)[0];
  console.log(`After "${t}"${r ? ` (${r.views ?? '?'} views, retention ${r.retention ?? '?'}%)` : ''}:
  - Part 2: the question the comments asked most about ${t}
  - The opposite: if it showed why something works, why something fails
  - The same format, a new topic: the next idea in ideas.txt, made the same way
  - The deeper cut: the strongest moment of ${t} as a whole video
  - A series: 3 to 5 videos with the same opening, look and promise
  - Other shapes: ${/short|tiktok|reel/.test(p.for || '') ? 'a long video built from this and the next Shorts' : 'Shorts cut from it (promote.mjs --cuts)'}
  - Other languages: dub or subtitle it where your analytics show viewers
Write the best one into ideas.txt and start again: project.mjs new "<title>"`);
} else {
  console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').filter(l => l.startsWith('//')).map(l => l.slice(3)).join('\n'));
}
