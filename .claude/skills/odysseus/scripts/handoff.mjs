#!/usr/bin/env node
// Hand the cut to an editor app with every shot in place, so a code or Blender film can be finished by hand without rendering
// it all again. Three formats:
//   edl     edit/cut.edl     CMX 3600: DaVinci Resolve, Premiere Pro and most editors (the default)
//   fcpxml  edit/cut.fcpxml  FCPXML 1.10: Final Cut Pro (File > Import > XML) and DaVinci Resolve (File > Import > Timeline)
//   otio    edit/cut.otio    OpenTimelineIO: Resolve, Kdenlive, Premiere (with the OTIO plugin) and anything otio converts to
//   mlt     edit/cut.mlt     MLT XML: opens in Shotcut as an editable timeline (shots on V1, the mix on A1); Kdenlive takes the otio
//   all     all three
//   opencut edit/opencut/    OpenCut (opencut.app, MIT), which opens no timeline file: the shots copied in as 01_shot01.mp4 and so on, the
//                            mix, and cut.txt with each start time, so the maker drops them on the timeline in name order
//   node scripts/handoff.mjs <project> [--format edl|fcpxml|otio|mlt|all|opencut] [--from make] [--fps 24] [--sound sound/mix.wav] [--secs 4]
//     takes the shots in <project>/<from> in name order (shot01_v02.mp4: the newest version of each shot); --fps takes 23.976,
//     29.97 and 59.94 as the exact NTSC rates; a shot ffprobe cannot read counts as --secs long (4 s) and is named in the output
//   node scripts/handoff.mjs test
// In the editor: import the shot files and the sound first, then the EDL (Resolve: File > Import > Timeline; Premiere: File > Import).
// FCPXML and OTIO point at the files themselves (file:// links), so the editor finds them without a relink while they stay put.
// shortcut: one picture track and one sound track, cuts only
// Built from: denyakortunov/family-travel-editor (MIT, the FCPXML handoff to Final Cut), zenstory-ai/video-recap-skills (MIT,
// an editable draft for CapCut/JianYing; not built, because CapCut's draft format is private and changes with each release),
// Orkas-AI/Orkas-VideoStudio (MIT, a hand tweak after the agent's cut), OpenCut-app/OpenCut (MIT, the media-folder handoff).
// Ideas only, our own code.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const tc = (f, fps) => [f / fps / 3600, f / fps / 60 % 60, f / fps % 60, f % fps].map(x => String(Math.floor(x)).padStart(2, '0')).join(':');
// the newest version of each shot, in order: shot03_v01 and shot03_v04 give shot03_v04
export const latest = files => { const by = {}; for (const f of files.sort()) { const k = f.replace(/_v\d+(?=\.\w+$)/i, ''); by[k] = f; } return Object.keys(by).sort().map(k => by[k]); };
export function edl(title, clips, fps, sound) {
  const L = [`TITLE: ${title}`, 'FCM: NON-DROP FRAME', ''];
  let rec = 0;
  clips.forEach(({ name, frames }, i) => {
    L.push(`${String(i + 1).padStart(3, '0')}  AX       V     C        ${tc(0, fps)} ${tc(frames, fps)} ${tc(rec, fps)} ${tc(rec + frames, fps)}`, `* FROM CLIP NAME: ${name}`, '');
    rec += frames;
  });
  if (sound) L.push(`${String(clips.length + 1).padStart(3, '0')}  AX       A     C        ${tc(0, fps)} ${tc(rec, fps)} ${tc(0, fps)} ${tc(rec, fps)}`, `* FROM CLIP NAME: ${sound}`, '');
  return L.join('\n');
}

// a frame rate as an exact fraction: 24 -> 24/1, 23.976 -> 24000/1001, "30000/1001" stays
export function rate(v) {
  const s = String(v).trim(), m = /^(\d+)\/(\d+)$/.exec(s);
  if (m) return { num: +m[1], den: +m[2] };
  const n = +s; if (!(n > 0)) return null;
  for (const b of [24, 30, 48, 60, 120]) if (Math.abs(n - b * 1000 / 1001) < 0.01) return { num: b * 1000, den: 1001 };
  if (Number.isInteger(n)) return { num: n, den: 1 };
  return { num: Math.round(n * 1000), den: 1000 };
}
const gcd = (a, b) => b ? gcd(b, a % b) : a;
// n frames as an FCPXML time: 48 frames at 24 -> "2s", 47 -> "47/24s", 48 at 23.976 -> "48048/24000s"
export const ftime = (n, r) => { if (!n) return '0s'; if (r.den === 1) { const g = gcd(n, r.num); return r.num / g === 1 ? `${n / g}s` : `${n / g}/${r.num / g}s`; } return `${n * r.den}/${r.num}s`; };
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const url = f => pathToFileURL(path.resolve(f)).href;

// clips: [{ name, file, frames, width, height }]; sound: { name, file } or null
export function fcpxml(title, clips, r, sound) {
  const fmts = [], fmtId = c => { const k = `${c.width || 1920}x${c.height || 1080}`; let i = fmts.indexOf(k); if (i < 0) { fmts.push(k); i = fmts.length - 1; } return 'f' + (i + 1); };
  const ids = clips.map(fmtId), total = clips.reduce((a, c) => a + c.frames, 0), fd = ftime(1, r);
  const L = ['<?xml version="1.0" encoding="UTF-8"?>', '<!DOCTYPE fcpxml>', '<fcpxml version="1.10">', '  <resources>'];
  fmts.forEach((k, i) => { const [w, h] = k.split('x'); L.push(`    <format id="f${i + 1}" frameDuration="${fd}" width="${w}" height="${h}" colorSpace="1-1-1 (Rec. 709)"/>`); });
  clips.forEach((c, i) => L.push(`    <asset id="a${i + 1}" name="${esc(path.parse(c.name).name)}" start="0s" duration="${ftime(c.frames, r)}" hasVideo="1" format="${ids[i]}" hasAudio="0">`, `      <media-rep kind="original-media" src="${esc(url(c.file))}"/>`, '    </asset>'));
  if (sound) L.push(`    <asset id="s1" name="${esc(path.parse(sound.name).name)}" start="0s" duration="${ftime(total, r)}" hasAudio="1" audioSources="1" audioChannels="2" audioRate="48000">`, `      <media-rep kind="original-media" src="${esc(url(sound.file))}"/>`, '    </asset>');
  L.push('  </resources>', '  <library>', `    <event name="${esc(title)}">`, `      <project name="${esc(title)}">`, `        <sequence format="${ids[0]}" duration="${ftime(total, r)}" tcStart="0s" tcFormat="NDF" audioLayout="stereo" audioRate="48k">`, '          <spine>');
  let off = 0;
  clips.forEach((c, i) => {
    const open = `            <asset-clip ref="a${i + 1}" name="${esc(path.parse(c.name).name)}" offset="${ftime(off, r)}" start="0s" duration="${ftime(c.frames, r)}" format="${ids[i]}" tcFormat="NDF"`;
    if (i === 0 && sound) L.push(open + '>', `              <asset-clip ref="s1" lane="-1" name="${esc(path.parse(sound.name).name)}" offset="0s" start="0s" duration="${ftime(total, r)}" audioRole="dialogue"/>`, '            </asset-clip>');
    else L.push(open + '/>');
    off += c.frames;
  });
  L.push('          </spine>', '        </sequence>', '      </project>', '    </event>', '  </library>', '</fcpxml>', '');
  return L.join('\n');
}

// MLT XML for Shotcut: one producer per file, the shots end to end on a video playlist, the mix on a sound playlist under them
const xq = v => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export function mlt(title, clips, r, sound) {
  const w = clips.find(c => c.width)?.width || 1920, h = clips.find(c => c.height)?.height || 1080, total = clips.reduce((a, c) => a + c.frames, 0);
  const prod = (id, file, frames) => `  <producer id="${id}" in="0" out="${Math.max(0, frames - 1)}">\n    <property name="resource">${xq(path.resolve(file))}</property>\n    <property name="length">${frames}</property>\n  </producer>`;
  const P = clips.map((c, i) => prod('shot' + i, c.file, c.frames));
  if (sound) P.push(prod('mix', sound.file, total));
  return `<?xml version="1.0" encoding="utf-8"?>
<mlt LC_NUMERIC="C" version="7.0.0" title="${xq(title)}">
  <profile description="${w}x${h}" width="${w}" height="${h}" progressive="1" sample_aspect_num="1" sample_aspect_den="1" display_aspect_num="${w}" display_aspect_den="${h}" frame_rate_num="${r.num}" frame_rate_den="${r.den}" colorspace="709"/>
${P.join('\n')}
  <playlist id="playlist0">
    <property name="shotcut:name">V1</property>
${clips.map((c, i) => `    <entry producer="shot${i}" in="0" out="${Math.max(0, c.frames - 1)}"/>`).join('\n')}
  </playlist>
  <playlist id="playlist1">
    <property name="shotcut:name">A1</property>
    <property name="shotcut:audio">1</property>
${sound ? `    <entry producer="mix" in="0" out="${Math.max(0, total - 1)}"/>` : `    <blank length="${total}"/>`}
  </playlist>
  <tractor id="tractor0" title="${xq(title)}" in="0" out="${Math.max(0, total - 1)}">
    <property name="shotcut">1</property>
    <track producer="playlist0"/>
    <track producer="playlist1" hide="video"/>
  </tractor>
</mlt>
`;
}
// OpenCut: a numbered media folder and a cut sheet (start time, length, file) in timeline order
export function cutsheet(title, clips, fps, sound) {
  let at = 0; const pad = String(clips.length).length < 2 ? 2 : String(clips.length).length;
  const rows = clips.map((c, i) => { const n = String(i + 1).padStart(pad, '0') + '_' + c.name, line = `${tc(at, Math.round(fps))}  ${(c.frames / fps).toFixed(2).padStart(7)} s  ${n}`; at += c.frames; return { n, line }; });
  return { names: rows.map(r => r.n), text: `${title}: drop these on the OpenCut timeline in this order, end to end${sound ? ', and ' + sound.name + ' on a sound track at 00:00:00:00' : ''}\n` + rows.map(r => r.line).join('\n') + `\nTotal ${(at / fps).toFixed(2)} s at ${+fps.toFixed(3)} fps\n` };
}
export function otio(title, clips, r, sound) {
  const fps = r.num / r.den, RT = v => ({ OTIO_SCHEMA: 'RationalTime.1', rate: fps, value: v }), TR = (s, d) => ({ OTIO_SCHEMA: 'TimeRange.1', start_time: RT(s), duration: RT(d) });
  const clip = (name, file, frames) => ({ OTIO_SCHEMA: 'Clip.2', name, source_range: TR(0, frames), effects: [], markers: [], enabled: true, metadata: {}, media_references: { DEFAULT_MEDIA: { OTIO_SCHEMA: 'ExternalReference.1', name, target_url: url(file), available_range: TR(0, frames), available_image_bounds: null, metadata: {} } }, active_media_reference_key: 'DEFAULT_MEDIA' });
  const track = (name, kind, children) => ({ OTIO_SCHEMA: 'Track.1', name, kind, children, source_range: null, effects: [], markers: [], enabled: true, metadata: {} });
  const total = clips.reduce((a, c) => a + c.frames, 0), tracks = [track('V1', 'Video', clips.map(c => clip(c.name, c.file, c.frames)))];
  if (sound) tracks.push(track('A1', 'Audio', [clip(sound.name, sound.file, total)]));
  return JSON.stringify({ OTIO_SCHEMA: 'Timeline.1', name: title, global_start_time: RT(0), metadata: {}, tracks: { OTIO_SCHEMA: 'Stack.1', name: 'tracks', children: tracks, source_range: null, effects: [], markers: [], enabled: true, metadata: {} } }, null, 2) + '\n';
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const argv = process.argv.slice(2), o = {}, pos = [];
  for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[++i]; else pos.push(argv[i]);
  const USE = 'node scripts/handoff.mjs <project folder> [--format edl|fcpxml|otio|all] [--from make] [--fps 24] [--sound sound/mix.wav]';
  if (pos[0] === 'test') {
    const ok = (c, t) => { if (!c) { console.error('FAIL ' + t); process.exit(1); } };
    ok(tc(24 * 3661 + 5, 24) === '01:01:01:05', 'timecode');
    ok(latest(['shot02_v01.mp4', 'shot01_v02.mp4', 'shot01_v01.mp4']).join() === 'shot01_v02.mp4,shot02_v01.mp4', 'newest version of each shot');
    const e = edl('T', [{ name: 'a.mp4', frames: 48 }, { name: 'b.mp4', frames: 24 }], 24, 'mix.wav');
    ok(/002 {2}AX {7}V {5}C {8}00:00:00:00 00:00:01:00 00:00:02:00 00:00:03:00/.test(e) && /FROM CLIP NAME: mix\.wav/.test(e), 'events in order with the sound');
    ok(JSON.stringify(rate('23.976')) === '{"num":24000,"den":1001}' && rate(25).den === 1 && rate('x') === null, 'frame rates');
    ok(ftime(48, rate(24)) === '2s' && ftime(47, rate(24)) === '47/24s' && ftime(48, rate('23.976')) === '48048/24000s' && ftime(0, rate(24)) === '0s', 'FCPXML times');
    const cl = [{ name: 'a.mp4', file: 'a.mp4', frames: 48 }, { name: 'b.mp4', file: 'b.mp4', frames: 24 }];
    const x = fcpxml('T & U', cl, rate(24), { name: 'mix.wav', file: 'mix.wav' });
    ok(/offset="2s"/.test(x) && /<sequence [^>]*duration="3s"/.test(x) && /lane="-1"/.test(x) && /T &amp; U/.test(x), 'FCPXML spine');
    const t = JSON.parse(otio('T', cl, rate(24), null));
    ok(t.OTIO_SCHEMA === 'Timeline.1' && t.tracks.children[0].children[1].source_range.duration.value === 24, 'OTIO timeline');
    const m = mlt('A & B', cl, rate(24), { name: 'mix.wav', file: 'mix.wav' });
    ok(/frame_rate_num="24"/.test(m) && (m.match(/<entry producer="shot/g) || []).length === 2 && /<entry producer="mix" in="0" out="71"\/>/.test(m) && /A &amp; B/.test(m), 'MLT timeline');
    console.log('handoff self-test: ok'); process.exit(0);
  }
  const d = pos[0]; if (!d || !fs.existsSync(path.join(d, 'project.json'))) { console.error(USE); process.exit(1); }
  const format = (o.format || 'edl').toLowerCase(), want = format === 'all' ? ['edl', 'fcpxml', 'otio'] : [format];
  if (!want.every(f => ['edl', 'fcpxml', 'otio', 'mlt', 'opencut'].includes(f))) { console.error(`No format "${o.format}": use edl, fcpxml, otio, mlt, all or opencut (CapCut's draft format is private, so it is not offered)`); process.exit(1); }
  const r = rate(o.fps || 24); if (!r) { console.error(`--fps ${o.fps} is not a frame rate: use 24, 25, 30, 23.976 or 30000/1001`); process.exit(1); }
  const fps = r.num / r.den, dflt = +(o.secs || 4);
  if (!(dflt > 0)) { console.error('--secs is the length in seconds of a shot ffprobe cannot read, so it must be above 0'); process.exit(1); }
  const p = JSON.parse(fs.readFileSync(path.join(d, 'project.json'), 'utf8')), title = p.title || path.basename(path.resolve(d)), src = path.join(d, o.from || 'make');
  const files = latest(fs.existsSync(src) ? fs.readdirSync(src).filter(f => /\.(mp4|mov|mkv|webm)$/i.test(f)) : []);
  if (!files.length) { console.error(`No shots in ${src}: name them shot01_v01.mp4 and so on, or point --from at the folder that has them`); process.exit(1); }
  const probe = f => { const q = spawnSync(process.env.ODYSSEUS_FFPROBE || 'ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height:format=duration', '-of', 'json', f], { encoding: 'utf8' }); try { const j = JSON.parse(q.stdout); return { secs: +j.format.duration || 0, width: +(j.streams?.[0]?.width) || 0, height: +(j.streams?.[0]?.height) || 0 }; } catch { return { secs: 0 }; } };
  const guessed = [];
  const clips = files.map(f => { const file = path.join(src, f), q = probe(file); if (!(q.secs > 0)) guessed.push(f); return { name: f, file, frames: Math.round((q.secs > 0 ? q.secs : dflt) * fps), width: q.width, height: q.height }; });
  const soundRel = o.sound || (fs.existsSync(path.join(d, 'sound/mix.wav')) ? 'sound/mix.wav' : '');
  const sound = soundRel ? { name: path.basename(soundRel), file: path.isAbsolute(soundRel) ? soundRel : path.join(d, soundRel) } : null;
  fs.mkdirSync(path.join(d, 'edit'), { recursive: true });
  const wrote = [];
  for (const f of want) {
    if (f === 'opencut') { const dir = path.join(d, 'edit', 'opencut'), sh = cutsheet(title, clips, fps, sound); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true }); // only what this run hands over
      clips.forEach((c, i) => fs.copyFileSync(c.file, path.join(dir, sh.names[i]))); if (sound && fs.existsSync(sound.file)) fs.copyFileSync(sound.file, path.join(dir, sound.name));
      fs.writeFileSync(path.join(dir, 'cut.txt'), sh.text); wrote.push(dir); continue; }
    const out = path.join(d, 'edit', 'cut.' + f);
    fs.writeFileSync(out, f === 'edl' ? edl(title, clips, Math.round(fps), sound && sound.name) : f === 'mlt' ? mlt(title, clips, r, sound) : f === 'fcpxml' ? fcpxml(title, clips, r, sound) : otio(title, clips, r, sound));
    wrote.push(out);
  }
  const total = clips.reduce((a, c) => a + c.frames, 0);
  console.log(`wrote ${wrote.join(', ')}: ${clips.length} shots, ${(total / fps).toFixed(1)} s at ${+fps.toFixed(3)} fps${sound ? ', with the mix' : ''}`);
  if (guessed.length) console.log(`ffprobe could not read ${guessed.join(', ')}: counted as ${dflt} s each (set --secs, or check the files)`);
  if (want.includes('opencut')) console.log('In OpenCut (opencut.app): new project, import everything in edit/opencut, drop the shots on the timeline in name order, the mix under them; cut.txt has each start time');
  else console.log(`In the editor, import the shot files from ${src}${sound ? ' and the mix' : ''} first, then the cut (Resolve: File > Import > Timeline; Premiere: File > Import; Final Cut: File > Import > XML; Shotcut: File > Open the cut.mlt)`);
}
