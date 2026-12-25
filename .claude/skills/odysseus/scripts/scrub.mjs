#!/usr/bin/env node
// Strip private metadata (GPS place, phone make and model, account names, editing software) from a video before it is
// posted. Privacy only: it never hides that a video is AI. AI labels in the tags are kept, and a file that carries
// Content Credentials (C2PA) is refused, because rewriting it would drop them. Free and local: ffmpeg/ffprobe, no network.
//   node scripts/scrub.mjs <video> [--out clean.mp4]
//        writes a copy with no private metadata (streams copied, not re-encoded; default <name>.clean.<ext>), then
//        lists what was removed and what was kept.
//   node scripts/scrub.mjs <video> --check
//        lists every metadata tag the file carries, sorted into place, device, account, software, AI label and other.
//        Nothing is written.
//   node scripts/scrub.mjs test        self-test, no network (the ffmpeg part runs only when ffmpeg is present)
// Platforms ask the maker to label AI content at upload; scrub keeps that honest and the maker still sets the label.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

class Use extends Error {}
const run = (c, a) => spawnSync(c, a, { encoding: 'utf8', maxBuffer: 1 << 26, windowsHide: true });
const has = c => run(c, ['-version']).status === 0;
const NEED = 'ffmpeg and ffprobe are needed and were not found. Install ffmpeg (ask the maker before installing), then run this again.';

export const KINDS = [
  ['ai', /c2pa|synthid|ai[-_ ]?generated|generated (with|by) ai|made with ai|\bai\b|artificial intelligence|content[-_ ]?credential|provenance|digitalsourcetype|trainedalgorithmicmedia/i],
  ['place', /location|gps|xyz|iso6709|latitude|longitude|altitude|place|city|country/i],
  ['device', /make|model|camera|lens|device|serial|com\.android\.(version|manufacturer)|apple\.quicktime\.(make|model)/i],
  ['account', /author|artist|owner|user|account|email|copyright|publisher|album_artist|composer|creator/i],
  ['software', /encoder|software|handler|vendor|writing_library|creation_tool|com\.apple\.quicktime\.software/i],
  ['date', /creation_time|date/i],
];
// sort one tag by its name; a free-text tag (comment, description) that says AI is kept as a label, but a place,
// device or account tag is never kept for its value ("artist: AI Studio Jane Doe" still names a person)
export function classify(key, value = '') {
  if (KINDS[0][1].test(key)) return 'ai';
  for (const [k, re] of KINDS.slice(1, 4)) if (re.test(key)) return k;
  if (KINDS[0][1].test(String(value))) return 'ai';
  for (const [k, re] of KINDS.slice(4)) if (re.test(key)) return k;
  return 'other';
}
export function tagsOf(probe) {
  const out = []; const add = (where, tags) => { for (const [k, v] of Object.entries(tags || {})) out.push({ where, key: k, value: String(v), kind: classify(k, v) }); };
  add('file', probe.format?.tags); for (const s of probe.streams || []) add(`stream ${s.index} (${s.codec_type})`, s.tags);
  return out;
}
// Content Credentials live in a JUMBF box labelled c2pa; ffmpeg would drop it on rewrite
export function hasC2pa(file) {
  const fd = fs.openSync(file, 'r'), size = fs.fstatSync(fd).size, chunk = Buffer.alloc(1 << 20); let pos = 0, prev = Buffer.alloc(0);
  try { while (pos < size) { const n = fs.readSync(fd, chunk, 0, chunk.length, pos); if (!n) break; const b = Buffer.concat([prev, chunk.subarray(0, n)]); if (b.includes('c2pa') && b.includes('jumb')) return true; if (b.includes(Buffer.from('jumdc2pa'))) return true; prev = b.subarray(-16); pos += n; } } finally { fs.closeSync(fd); }
  return false;
}
export function probe(file) {
  const r = run('ffprobe', ['-v', 'error', '-show_format', '-show_streams', '-of', 'json', file]);
  if (r.status !== 0) throw new Use(`ffprobe could not read ${path.basename(file)}: is it a video?`); return JSON.parse(r.stdout);
}
// ffmpeg arguments: drop all global, stream and chapter metadata, write bit-exact (no encoder tag), copy streams, put AI labels back
export function scrubArgs(input, output, keep = []) {
  const a = ['-y', '-v', 'error', '-i', input, '-map', '0', '-c', 'copy', '-map_metadata', '-1', '-map_metadata:s', '-1', '-map_chapters', '-1', '-fflags', '+bitexact', '-flags:v', '+bitexact', '-flags:a', '+bitexact'];
  for (const t of keep.filter(t => t.where === 'file')) a.push('-metadata', `${t.key}=${t.value}`);
  for (const t of keep.filter(t => t.where.startsWith('stream '))) a.push(`-metadata:s:${t.where.split(' ')[1]}`, `${t.key}=${t.value}`);
  if (/\.(mp4|mov|m4v)$/i.test(output)) a.push('-movflags', '+faststart');
  a.push(output); return a;
}
const show = tags => tags.length ? tags.map(t => `  ${t.kind.padEnd(8)} ${t.where}: ${t.key} = ${t.value.length > 80 ? t.value.slice(0, 80) + '...' : t.value}`).join('\n') : '  (none)';

export function check(file) { const t = tagsOf(probe(file)); return { tags: t, c2pa: hasC2pa(file) }; }
export function scrub(file, out) {
  if (path.resolve(file) === path.resolve(out)) throw new Use('--out must be a new file: scrub never overwrites the original');
  if (hasC2pa(file)) throw new Use(`${path.basename(file)} carries Content Credentials (C2PA), which say how it was made. Rewriting would drop them, so scrub stops here. Post it as it is, or remove private tags with a C2PA-aware tool (c2patool) that keeps the credentials.`);
  const before = tagsOf(probe(file)), keep = before.filter(t => t.kind === 'ai');
  const r = run('ffmpeg', scrubArgs(file, out, keep)); if (r.status !== 0) throw new Use(`ffmpeg could not copy it: ${(r.stderr || '').trim().split('\n').pop()}`);
  return { before, after: tagsOf(probe(out)), kept: keep };
}

function selfTest() {
  const fail = m => { console.log(`FAIL scrub: ${m}`); process.exit(1); };
  if (classify('location') !== 'place' || classify('com.apple.quicktime.location.ISO6709') !== 'place' || classify('com.apple.quicktime.model') !== 'device') fail('classify place/device');
  if (classify('encoder') !== 'software' || classify('artist') !== 'account' || classify('comment', 'Made with AI') !== 'ai' || classify('comment', 'holiday') !== 'other') fail('classify');
  const a = scrubArgs('in.mp4', 'out.mp4', [{ where: 'file', key: 'comment', value: 'Made with AI' }]);
  for (const x of ['-map_metadata', '-c', 'copy', '+bitexact', 'comment=Made with AI']) if (!a.includes(x)) fail(`args miss ${x}`);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scrub-'));
  try {
    const fake = path.join(dir, 'cred.mp4'); fs.writeFileSync(fake, Buffer.concat([Buffer.alloc(2 << 20), Buffer.from('....jumb....jumdc2pa....')]));
    if (!hasC2pa(fake)) fail('c2pa not found across a chunk edge');
    try { scrub(fake, path.join(dir, 'x.mp4')); fail('scrubbed a file with Content Credentials'); } catch (e) { if (!(e instanceof Use) || !/Content Credentials/.test(e.message)) throw e; }
    try { scrub(fake, fake); fail('allowed overwrite'); } catch (e) { if (!(e instanceof Use)) throw e; }
    if (!has('ffmpeg') || !has('ffprobe')) { console.log('scrub self-test: ok (ffmpeg not found, the file part was skipped)'); return; }
    const src = path.join(dir, 'phone.mp4');
    const r = run('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'testsrc=size=64x64:rate=10:duration=1', '-f', 'lavfi', '-i', 'sine=duration=1', '-shortest', '-c:v', 'mpeg4', '-c:a', 'aac',
      '-metadata', 'location=+48.8584+002.2945/', '-metadata', 'make=Apple', '-metadata', 'model=iPhone 15', '-metadata', 'artist=someone', '-metadata', 'comment=Made with AI', '-metadata:s:v:0', 'handler_name=Core Media Video', '-movflags', 'use_metadata_tags', src]);
    if (r.status !== 0) fail(`could not make the test clip: ${r.stderr}`);
    const c = check(src); if (!c.tags.some(t => t.kind === 'place') || !c.tags.some(t => t.kind === 'device')) fail(`test clip lacks tags: ${JSON.stringify(c.tags)}`);
    const s = scrub(src, path.join(dir, 'clean.mp4'));
    if (s.after.some(t => ['place', 'device', 'account'].includes(t.kind))) fail(`private tags left: ${show(s.after)}`);
    if (!s.after.some(t => t.kind === 'ai' && /AI/.test(t.value))) fail('AI label was dropped');
    if (fs.statSync(path.join(dir, 'clean.mp4')).size < 1000) fail('output empty');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  console.log('scrub self-test: ok');
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const a = process.argv.slice(2), o = {}, pos = [];
  for (let i = 0; i < a.length; i++) if (a[i].startsWith('--')) o[a[i].slice(2)] = a[i + 1] === undefined || a[i + 1].startsWith('--') ? true : a[++i]; else pos.push(a[i]);
  if (pos[0] === 'test') { selfTest(); process.exit(0); }
  if (!pos[0]) { console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').filter(l => /^\/\/ {2,}/.test(l)).map(l => l.slice(3)).join('\n')); process.exit(1); }
  try {
    if (!fs.existsSync(pos[0])) throw new Use(`file not found: ${pos[0]}`);
    if (!has('ffmpeg') || !has('ffprobe')) throw new Use(NEED);
    if (o.check && !o.out) { const c = check(pos[0]); console.log(`${path.basename(pos[0])}: ${c.tags.length} tags${c.c2pa ? ', and Content Credentials (C2PA): scrub will not rewrite it' : ''}\n${show(c.tags)}`); }
    else {
      const out = o.out && o.out !== true ? o.out : pos[0].replace(/(\.\w+)$/, '.clean$1'), s = scrub(pos[0], out), left = new Set(s.after.map(t => `${t.where}|${t.key}|${t.value}`)), gone = s.before.filter(t => !left.has(`${t.where}|${t.key}|${t.value}`));
      console.log(`Removed ${gone.length} tags:\n${show(gone)}\nKept (AI labels): ${s.kept.length ? '\n' + show(s.kept) : 'none'}\n${o.check ? `After:\n${show(s.after)}\n` : ''}Wrote ${path.resolve(out)} (picture and sound copied, not re-encoded). Still label it as AI where the platform asks.`);
    }
  } catch (e) { if (e instanceof Use) { console.error(e.message); process.exit(1); } throw e; }
}
