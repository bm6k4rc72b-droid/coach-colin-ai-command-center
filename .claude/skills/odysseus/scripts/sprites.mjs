#!/usr/bin/env node
// The game look: pixel and game art made into film parts. guides/game.md, "Game art in a film". Needs ffmpeg.
//   node scripts/sprites.mjs fx fire --out fire.png                              a timed 12-frame pixel effect (fire, hit or spell) with fire.json; both names must be unused
//   node scripts/sprites.mjs poses clip.mp4 --key 00ff00 --count 8 --out poses.png
//   node scripts/sprites.mjs sticker clip.mp4 --key 00ff00 [--from 0 --seconds 3] [--size 512] [--fps 15] --out wave.webp   a looping see-through sticker
//        (.webp animated, .webm video sticker of 3 s at most, .png APNG); refused when the key leaves the backdrop or the file is over its limit; with --for it is an app's sticker, below
//   node scripts/sprites.mjs sheet <frames folder> --cols 8 --out sheet.png     frames packed in a grid, plus sheet.json (each frame's place)
//   node scripts/sprites.mjs slice sheet.png --size 32x32 --out frames/          a sheet cut back into frames, to animate in a film
//   node scripts/sprites.mjs gif <clip | frames folder | sheet.png --size 32x32> --out loop.gif [--fps 12] [--width 320 | --scale 4] [--key #00ff00] [--max-kb 500] [--pixel yes]
//                                                                                a small looping GIF, see-through kept; over --max-kb it is refused and not written
//   node scripts/sprites.mjs sticker sheet.png --grid 3x3 --key #00ff00 --for whatsapp --out pack/
//                                                                                each cell a sticker at the app's size and weight (telegram, whatsapp, discord); a clip, a
//                                                                                frames folder or a sheet with --size makes one moving sticker; every file is measured after.
//                                                                                Art of 128 px or less is enlarged with sharp pixels by itself; --pixel yes forces that, --pixel no smooths
//   node scripts/sprites.mjs voxel art.png --out art.obj [--depth 1]             pixel art raised into blocks, one cube per solid pixel, with its colours
//   node scripts/sprites.mjs iso tile.png --out tile-iso.png                     a square top-down tile turned into an isometric (2:1) diamond
// The sticker: the idea of kobingogo/motion-sticker-pack (MIT), a film's character as a looping see-through sticker. The code is our own.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { ffmpegWrites } from './drawtext.mjs'; // optional parts of ffmpeg, asked before use (Homebrew's cannot write WebP)

const opts = list => { const o = { _: [] }; for (let i = 0; i < list.length; i++) { const k = list[i]; if (!k.startsWith('--')) { o._.push(k); continue } const v = list[++i]; if (v === undefined) throw Error(`${k} needs a value after it`); o[k.slice(2)] = v } return o };
const ff = (...a) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...a], { encoding: 'utf8', maxBuffer: 1 << 28 }); if (r.error) throw Error('ffmpeg is needed and was not found'); if (r.status) throw Error('ffmpeg stopped: ' + (r.stderr || '').trim().split('\n').pop()); return r };
const size = f => { const r = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', f], { encoding: 'utf8' }).stdout.trim().split(',').map(Number); if (!r[0]) throw Error('Not a picture ffprobe can read: ' + f); return { w: r[0], h: r[1] } };
const natural = (a, b) => a.localeCompare(b, undefined, { numeric: true });

// Draw directly on the pixel grid. A strip keeps the same frame coordinates as sheet().
function effects(o) {
  const effect = o._[1], out = o.out || effect + '.png';
  const palettes = new Map([
    ['fire', ['#c33324', '#ff8926', '#fff18a']],
    ['hit', ['#cd3055', '#ffb541', '#fffde0']],
    ['spell', ['#6941cf', '#32d9ef', '#eaffff']]
  ]);
  const palette = palettes.get(effect);
  if (!palette) throw Error('Choose fire, hit or spell');
  const local = process.platform === 'win32' ? out.replace(/^[a-z]:[\\/]/i, '') : out;
  if (!/\.png$/i.test(out) || /[:%]/.test(local) || /^[\\/]{2}/.test(out) || /(?:^|[\\/])(?:con|prn|aux|nul|com\d|lpt\d)(?:\.|[\\/])/i.test(out))
    throw Error('Give the effect a single local PNG file name');
  const colors = palette.map(c => Buffer.from(c.slice(1) + 'ff', 'hex'));
  const strip = Buffer.alloc(384 * 32 * 4), frames = [];
  for (let i = 0; i < 12; i++) {
    const phase = i * Math.PI / 6;
    frames.push({ name: effect + i, x: i * 32, y: 0, w: 32, h: 32, durationMs: 80 });
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
      const dx = x - 15.5, dy = y - 15.5, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
      let ink = -1;
      if (effect === 'fire') {
        const h = 29 - y, sway = h * 0.14 * Math.sin(phase + h / 5);
        const heat = 10 - h * 0.38 - Math.abs(dx - sway) + 1.6 * Math.sin(x + phase * 2 + h / 4);
        if (h >= 0 && heat > 0) ink = heat > 6 ? 2 : heat > 3 ? 1 : 0;
      } else if (effect === 'hit') {
        const ray = Math.cos(8 * a + 0.35);
        const edge = 4 + i + Math.max(0, ray) * (8 - i * 0.7);
        if (r < edge && r > i * 1.15 && (i < 5 || ray > (i - 5) / 8)) ink = r < edge - 3 ? 2 : r < edge - 1 ? 1 : 0;
      } else {
        const orbit = 9 + 2 * Math.sin(3 * a - phase);
        if (Math.abs(r - orbit) < 1.3) ink = Math.cos(3 * a - phase) > 0 ? 1 : 0;
        if (Math.abs(dx) * Math.abs(dy) < 3 && r < 5 + Math.sin(phase)) ink = 2;
        if (Math.hypot(dx - 13 * Math.cos(phase), dy - 13 * Math.sin(phase)) < 1.6) ink = 2;
      }
      if (ink >= 0) strip.set(colors[ink], (y * 384 + i * 32 + x) * 4);
    }
  }
  const result = spawnSync('ffmpeg', ['-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', '384x32', '-i', '-', '-frames:v', '1', '-c:v', 'png', '-f', 'image2pipe', '-'], { input: strip });
  if (result.status !== 0 || !result.stdout?.length) throw Error('Could not encode the pixel effect with ffmpeg: ' + (result.error?.message || result.stderr));
  const map = { image: path.basename(out), frameWidth: 32, frameHeight: 32, cols: 12, rows: 1, palette, loop: effect !== 'hit', frames };
  // Only Node sees the paths. Exclusive creation keeps rollback away from existing files.
  const created = [];
  try {
    for (const [file, data] of [[out, result.stdout], [out.replace(/\.png$/i, '.json'), JSON.stringify(map, null, 1)]]) {
      const fd = fs.openSync(file, 'wx');
      created.push(file);
      try { fs.writeFileSync(fd, data) } finally { fs.closeSync(fd) }
    }
  } catch (err) {
    for (const file of created) fs.unlinkSync(file);
    throw Error('Could not create both effect outputs. Choose two unused writable paths. ' + err.message);
  }
  console.log(`sprites.mjs fx ${effect}: 12 frames at 80 ms each, ${path.resolve(out)} and JSON map`);
}

// Keep the opening pose, then the silhouette furthest from any already kept.
function poses(o) {
  const film = o._[1], count = Number(o.count || 8), out = o.out || 'poses.png';
  if (!film || !/^[\da-f]{6}$/i.test(o.key || '') || !Number.isInteger(count) || count < 2 || count > 32 ||
      !/\.png$/i.test(out) || !/^[1-9]\d*$/.test(o.cols || '8') || path.resolve(film) === path.resolve(out))
    throw Error('Use poses clip.mp4 --key 00ff00 --count 8 (2 to 32) --out poses.png with whole positive columns');
  const key = `format=rgba,colorkey=0x${o.key}:0.15:0.04`, area = 48 * 48;
  const scan = spawnSync('ffmpeg', ['-v', 'error', '-i', film, '-vf', key + ',alphaextract,scale=48:48:flags=area', '-frames:v', '1801', '-fps_mode', 'passthrough', '-pix_fmt', 'gray', '-f', 'rawvideo', '-'], { maxBuffer: area * 1802 });
  if (scan.status || !scan.stdout.length) throw Error('Could not read poses from the clip');
  const n = scan.stdout.length / area;
  if (n > 1800) throw Error('Cut the action to 1800 frames or fewer');
  const masks = Array.from({ length: n }, (_, i) => scan.stdout.subarray(i * area, (i + 1) * area));
  const nearest = masks.map(m => m.some(x => x > 128) && m.some(x => x < 128) ? Infinity : -1);
  const picked = [];
  while (picked.length < count) {
    const best = Math.max(...nearest);
    if (best < area * 255 * 0.005) throw Error(`Only ${picked.length} distinct poses with this background key. Check the colour or request fewer poses`);
    const k = nearest.indexOf(best);
    picked.push(k);
    masks.forEach((m, i) => {
      if (nearest[i] <= 0) return;
      let d = 0;
      for (let p = 0; p < area; p++) d += Math.abs(m[p] - masks[k][p]);
      nearest[i] = Math.min(nearest[i], d);
    });
  }
  picked.sort((a, b) => a - b);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ody-poses-'));
  try {
    ff('-i', film, '-vf', `select='${picked.map(i => 'eq(n,' + i + ')').join('+')}',${key}`, '-fps_mode', 'passthrough', '-frames:v', String(count), path.join(dir, 'pose%03d.png'));
    if (fs.readdirSync(dir).length !== count) throw Error('Could not extract all the selected poses');
    sheet({ ...o, _: ['sheet', dir], out }, picked);
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
}
// A character clip as a sticker: the background keyed out, square, looping forever, inside the size its app takes.
// The picture kinds an ffmpeg may be built without. Asked before anything is made, so the maker hears what is missing and what works now
const WRITER = { webp: ['libwebp', 'WebP', 'libwebp'], webm: ['libvpx-vp9', 'see-through VP9 video', 'libvpx'] };
function canWrite(ext, instead, enc = WRITER[ext]?.[0]) {
  if (!enc || ffmpegWrites(enc)) return;
  throw Error(`This ffmpeg cannot write ${WRITER[ext][1]} (it was built without ${WRITER[ext][2]}). Nothing was written. What works now: ${instead}. Or install an ffmpeg that has it (on a Mac: brew install ffmpeg-full) and run this again`);
}
// An animated WebP read from its own chunks: ffmpeg and ffprobe before version 8 write one but cannot read it back (they answer 0 frames).
const webpInfo = b => { let flags = 0, loop = -1, ms = 0, frames = 0; for (let p = 12; p + 8 <= b.length;) { const id = b.toString('latin1', p, p + 4), len = b.readUInt32LE(p + 4); if (id === 'VP8X') flags = b[p + 8]; if (id === 'ANIM') loop = b.readUInt16LE(p + 12); if (id === 'ANMF') { frames++; ms += b.readUIntLE(p + 20, 3) } p += 8 + len + (len & 1) } return { flags, loop, ms, frames } };
const STICKER = { webp: { kb: 500, secs: 10, of: 'an animated WebP sticker (WhatsApp takes 512 px and 500 KB)' }, webm: { kb: 256, secs: 3, of: 'a video sticker (Telegram takes VP9, 512 px, 3 s and 256 KB)' }, png: { kb: 0, secs: 10, of: 'an APNG (web pages and apps that take it)' } };
function clipSticker(o) {
  const film = o._[1], out = o.out || 'sticker.webp', ext = path.extname(out).slice(1).toLowerCase(), kind = STICKER[ext], S = Number(o.size || 512), fps = Number(o.fps || 15), from = Number(o.from || 0);
  if (!film || !fs.existsSync(film) || !/^[\da-f]{6}$/i.test(o.key || '') || !kind || !(S >= 16 && S <= 1024) || !(fps >= 1 && fps <= 60) || !(from >= 0) || path.resolve(film) === path.resolve(out))
    throw Error('Use sticker clip.mp4 --key 00ff00 [--from 0 --seconds 3] [--size 512] [--fps 15] [--max-kb 500] --out name.webp (or .webm for a video sticker, .png for an APNG); for a pack or an app\'s own size and weight, sticker <sheet.png --grid 3x3 | clip | frames folder> --for whatsapp --out pack/');
  const whole = Number(spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', film], { encoding: 'utf8' }).stdout) || 0, secs = Number(o.seconds || Math.max(0, whole - from));
  if (!(secs > 0)) throw Error(`Nothing to use from ${from} s on: the clip is ${whole.toFixed(1)} s`);
  if (secs > kind.secs + 0.05) throw Error(`${ext} stickers run ${kind.secs} s at most and this is ${secs.toFixed(1)} s. Pick the moment with --from and --seconds`);
  const maxKb = o['max-kb'] !== undefined ? Number(o['max-kb']) : kind.kb; if (!(maxKb >= 0)) throw Error('--max-kb is a size in KB (0 for no limit)');
  const cut = ['-ss', String(from), '-t', String(secs), '-i', film], key = `fps=${fps},format=rgba,colorkey=0x${o.key}:0.15:0.04`, area = 48 * 48;
  const scan = spawnSync('ffmpeg', ['-v', 'error', ...cut, '-vf', key + ',alphaextract,scale=48:48:flags=area', '-pix_fmt', 'gray', '-f', 'rawvideo', '-'], { maxBuffer: area * 700 });
  if (scan.error?.code === 'ENOENT') throw Error('ffmpeg is needed and was not found'); if (scan.status || scan.stdout.length < area * 2) throw Error('Fewer than two frames could be read there: a sticker moves');
  const n = Math.floor(scan.stdout.length / area), m = i => scan.stdout.subarray(i * area, (i + 1) * area), gap = (a, b) => { let d = 0; for (let p = 0; p < area; p++) d += Math.abs(a[p] - b[p]); return d / area / 255 };
  let clear = 0, corner = false; for (let i = 0; i < n; i++) { const f = m(i); for (let p = 0; p < area; p++) if (f[p] < 128) clear++; if ([0, 47, 47 * 48, area - 1].some(p => f[p] >= 128)) corner = true } clear /= n * area;
  if (clear < 0.05 || corner) throw Error(`The background is still there (${Math.round(clear * 100)}% of the picture is see-through${corner ? ', and a corner is solid' : ''}). --key must be the backdrop's own colour, flat, with the camera locked and the character clear of the edges`);
  if (clear > 0.98) throw Error('Nothing is left after the key: --key is the colour of the character, not of the backdrop');
  const raw = Array.from({ length: n - 1 }, (_, i) => gap(m(i), m(i + 1))), steps = [...raw].sort((a, b) => a - b), step = steps[steps.length >> 1], big = steps.at(-1), cutAt = big > Math.max(6 * step, 0.03) ? (raw.indexOf(big) + 1) / fps : null, seam = gap(m(0), m(n - 1)), jump = seam > Math.max(4 * step, 0.02);
  const vf = `${key},scale=${S}:${S}:force_original_aspect_ratio=decrease:flags=lanczos,pad=${S}:${S}:(ow-iw)/2:(oh-ih)/2:color=black@0`, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ody-sticker-')), tmp = path.join(dir, 'sticker.' + ext);
  canWrite(ext, ext === 'webp' ? 'the same command with --out name.png (a moving picture with its see-through background) or name.webm' : 'the same command with --out name.png (a moving picture with its see-through background)', ext === 'webp' ? 'libwebp_anim' : undefined);
  try {
    const tries = ext === 'webp' ? [80, 60, 40, 25].map(q => [q, ['-c:v', 'libwebp_anim', '-loop', '0', '-q:v', String(q)]]) : ext === 'webm' ? [30, 38, 46, 54].map(q => [q, ['-c:v', 'libvpx-vp9', '-pix_fmt', 'yuva420p', '-crf', String(q), '-b:v', '0', '-auto-alt-ref', '0']]) : [[0, ['-f', 'apng', '-plays', '0']]];
    let used = null, bytes = 0;
    for (const [q, enc] of tries) {
      const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...cut, '-vf', vf, '-an', ...enc, tmp], { encoding: 'utf8' });
      if (r.status) throw Error(/Unknown encoder|Encoder not found/i.test(r.stderr || '') ? `This ffmpeg cannot write ${ext}: use --out name.${ext === 'png' ? 'webm' : 'png'} instead` : 'ffmpeg stopped: ' + (r.stderr || '').trim().split('\n').pop());
      bytes = fs.statSync(tmp).size; used = q; if (!maxKb || bytes <= maxKb * 1024) break;
    }
    if (maxKb && bytes > maxKb * 1024) throw Error(`It is ${Math.ceil(bytes / 1024)} KB at the lowest quality and ${kind.of.split(' (')[0]} may be ${maxKb} KB. Shorten it (--seconds), or lower --fps or --size`);
    // the file itself, read back: animated, see-through, playing forever
    const b = fs.readFileSync(tmp); let frames = 0, fine = false;
    if (ext === 'webp') { const { flags, loop, ms, frames: kept } = webpInfo(b); fine = (flags & 0x02) && (flags & 0x10) && loop === 0 && kept >= 2 && Math.abs(ms - n * 1000 / fps) <= 1000 / fps + 1; frames = n } // equal frames are stored once and held: the time is what must add up
    else if (ext === 'png') { const i = b.indexOf('acTL', 0, 'latin1'); frames = i > 0 ? b.readUInt32BE(i + 4) : 0; fine = i > 0 && b.readUInt32BE(i + 8) === 0 && frames >= 2 }
    else { const t = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=codec_name:stream_tags=alpha_mode', '-of', 'csv=p=0', tmp], { encoding: 'utf8' }).stdout; frames = n; fine = /vp9/.test(t) && /\b1\b/.test(t) }
    if (!fine) throw Error(`The ${ext} came out without its see-through background or its loop: nothing was written`);
    fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true }); fs.copyFileSync(tmp, out);
    fs.writeFileSync(out.replace(/\.\w+$/, '.json'), JSON.stringify({ source: path.basename(film), key: o.key, from, seconds: secs, fps, size: S, frames, bytes, quality: used, loops: true, seeThrough: +clear.toFixed(3), loopSeam: +seam.toFixed(4), usualStep: +step.toFixed(4), jumpsOnRepeat: jump, suddenJumpAt: cutAt }, null, 2) + '\n');
    console.log(`sticker: ${frames} frames, ${S}x${S}, ${secs.toFixed(1)} s at ${fps} fps, ${Math.ceil(bytes / 1024)} KB${maxKb ? ` (limit ${maxKb})` : ''}, ${Math.round(clear * 100)}% see-through, plays forever: ${path.resolve(out)}`);
    console.log(`It is ${kind.of}; an app's limits change, so read them before uploading. ${jump ? `The last frame is ${(seam * 100).toFixed(1)}% away from the first (a usual step here is ${(step * 100).toFixed(1)}%): it will jump on every repeat. End on the opening pose with --from and --seconds.` : 'The loop closes: the last frame is as near the first as one step.'}${cutAt === null ? '' : `\nA sudden jump at ${cutAt.toFixed(1)} s (${(big * 100).toFixed(0)}% of the shape changes in one frame): a cut or a zoom inside a sticker reads as a glitch. Check that moment, or pick another with --from and --seconds.`}\nLook at it on a dark and a light background before it goes out: hair and thin lines show a wrong key first.`);
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
}
function sheet(o, picked) {
  const dir = o._[1]; if (!dir || !fs.existsSync(dir)) throw Error('node scripts/sprites.mjs sheet <frames folder> --cols 8 --out sheet.png');
  const files = fs.readdirSync(dir).filter(f => /\.(png|webp|jpe?g)$/i.test(f)).sort(natural); if (!files.length) throw Error(`No pictures in ${dir}`);
  const { w, h } = size(path.join(dir, files[0])), cols = Math.min(Number(o.cols || 8), files.length), rows = Math.ceil(files.length / cols), out = o.out || path.join(dir, '..', 'sheet.png');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ody-sheet-'));
  try {
    files.forEach((f, i) => fs.copyFileSync(path.join(dir, f), path.join(tmp, `f${String(i).padStart(5, '0')}${path.extname(f).toLowerCase()}`)));
    ff('-framerate', '1', '-i', path.join(tmp, `f%05d${path.extname(files[0]).toLowerCase()}`), '-vf', `scale=${w}:${h}:flags=neighbor,format=rgba,tile=${cols}x${rows}:nb_frames=${files.length}:color=0x00000000`, '-frames:v', '1', out);
  } finally { fs.rmSync(tmp, { recursive: true, force: true }) }
  const map = { image: path.basename(out), frameWidth: w, frameHeight: h, cols, rows, frames: files.map((f, i) => ({ name: f, x: (i % cols) * w, y: Math.floor(i / cols) * h, w, h })) };
  if (picked) map.frames.forEach((f, i) => { f.sourceFrame = picked[i] });
  fs.writeFileSync(out.replace(/\.\w+$/, '.json'), JSON.stringify(map, null, 1));
  console.log(`sprite sheet: ${cols * w}x${rows * h}, ${files.length} frames of ${w}x${h}: ${path.resolve(out)} (and its map, ${path.basename(out).replace(/\.\w+$/, '.json')})`);
}
function slice(o) {
  const pic = o._[1]; if (!pic || !fs.existsSync(pic) || !/^\d+x\d+$/.test(o.size || '')) throw Error('node scripts/sprites.mjs slice sheet.png --size 32x32 --out frames/');
  const { w, h } = size(pic), [fw, fh] = o.size.split('x').map(Number), cols = Math.floor(w / fw), rows = Math.floor(h / fh); if (!cols || !rows) throw Error(`A ${fw}x${fh} frame does not fit in a ${w}x${h} sheet`);
  const out = o.out || pic.replace(/\.\w+$/, '-frames'); fs.mkdirSync(out, { recursive: true });
  ff('-i', pic, '-vf', `crop=${cols * fw}:${rows * fh}:0:0,untile=${cols}x${rows}`, '-start_number', '1', path.join(out, 'frame%03d.png'));
  console.log(`${cols * rows} frames of ${fw}x${fh} cut from ${path.basename(pic)}: ${path.resolve(out)}\nAnimate them: ffmpeg -framerate 12 -i ${path.join(out, 'frame%03d.png')} -vf scale=iw*8:ih*8:flags=neighbor sprite.mp4 (keep the pixels sharp)`);
}
// One moving input, three kinds: a folder of numbered pictures, a sheet with --size WxH (cut into frames first), or a clip or GIF.
function moving(src, o, fps) {
  if (!src || !fs.existsSync(src)) throw Error('Give a clip, a folder of frames, or a sheet with --size 32x32');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ody-move-')), done = () => fs.rmSync(tmp, { recursive: true, force: true });
  try {
    if (fs.statSync(src).isDirectory()) {
      const files = fs.readdirSync(src).filter(f => /\.(png|webp|jpe?g)$/i.test(f)).sort(natural); if (!files.length) throw Error('No pictures in ' + src);
      const ext = path.extname(files[0]).toLowerCase(); files.forEach((f, i) => fs.copyFileSync(path.join(src, f), path.join(tmp, 'f' + String(i).padStart(5, '0') + ext)));
      return { args: ['-framerate', String(fps), '-i', path.join(tmp, 'f%05d' + ext)], pre: '', tmp, done };
    }
    if (o.size) {
      if (!/^\d+x\d+$/.test(o.size)) throw Error('--size is the frame size, like 32x32');
      const { w, h } = size(src), [fw, fh] = o.size.split('x').map(Number), cols = Math.floor(w / fw), rows = Math.floor(h / fh); if (!cols || !rows) throw Error('A ' + fw + 'x' + fh + ' frame does not fit in a ' + w + 'x' + h + ' sheet');
      ff('-i', src, '-vf', 'format=rgba,crop=' + cols * fw + ':' + rows * fh + ':0:0,untile=' + cols + 'x' + rows, '-start_number', '0', path.join(tmp, 'f%05d.png'));
      return { args: ['-framerate', String(fps), '-i', path.join(tmp, 'f%05d.png')], pre: '', tmp, done };
    }
    return { args: ['-i', src], pre: 'fps=' + fps + ',', tmp, done };
  } catch (e) { done(); throw e }
}
const keyOut = o => { if (!o.key) return ''; if (!/^#?[0-9a-f]{6}$/i.test(o.key)) throw Error('--key is the backdrop colour to remove, like #00ff00'); return 'colorkey=0x' + o.key.replace('#', '') + ':0.12:0,' };
const fpsOf = (o, d) => { const n = Number(o.fps || d); if (!(n >= 1 && n <= 60)) throw Error('--fps is 1 to 60'); return n };
const countFrames = f => /\.webp$/i.test(f) ? webpInfo(fs.readFileSync(f)).frames : Number(spawnSync('ffprobe', ['-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_frames', '-of', 'csv=p=0', f], { encoding: 'utf8' }).stdout.trim()) || 0;
// what is see-through and what is solid in the first frame of a finished file, read back from the file itself
// extra = a filter chain: then it is the art as it goes in (cut and keyed), before the tool pads it to a square with see-through pixels of its own
const alphaOf = (f, pre = [], extra = []) => { const px = spawnSync('ffmpeg', ['-v', 'error', ...pre, ...(Array.isArray(f) ? f : ['-i', f]), ...extra, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'], { maxBuffer: 1 << 28 }).stdout || Buffer.alloc(0); let clear = 0, solid = 0; for (let i = 3; i < px.length; i += 4) { if (px[i] < 16) clear++; else if (px[i] >= 128) solid++ } return { clear, solid } };
const kbOf = f => fs.statSync(f).size / 1024, kbText = n => (n < 10 ? n.toFixed(1) : String(Math.ceil(n))) + ' KB';

function gif(o) {
  const src = o._[1], fps = fpsOf(o, 12), out = o.out || 'loop.gif', max = o['max-kb'] === undefined ? 0 : Number(o['max-kb']);
  if (!/\.gif$/i.test(out)) throw Error('--out is a .gif file'); if (o['max-kb'] !== undefined && !(max > 0)) throw Error('--max-kb is a size in KB, like 500');
  const scale = o.scale ? (/^[1-9]\d?$/.test(o.scale) ? 'scale=iw*' + o.scale + ':ih*' + o.scale + ':flags=neighbor,' : (() => { throw Error('--scale is a whole number of times, like 4 (keeps pixels sharp)') })()) : o.width ? (/^\d{2,4}$/.test(o.width) ? 'scale=' + o.width + ':-1:flags=' + (o.pixel === 'yes' ? 'neighbor' : 'lanczos') + ',' : (() => { throw Error('--width is in pixels, like 320') })()) : '';
  const m = moving(src, o, fps);
  try {
    const tmp = path.join(m.tmp, 'out.gif');
    ff(...m.args, '-filter_complex', '[0:v]' + m.pre + keyOut(o) + 'format=rgba,' + scale + 'split[a][b];[a]palettegen=reserve_transparent=1:stats_mode=full[p];[b][p]paletteuse=alpha_threshold=128:dither=' + (o.dither === 'yes' ? 'bayer' : 'none'), '-loop', '0', tmp);
    const kb = kbOf(tmp), { w, h } = size(tmp), n = countFrames(tmp);
    if (max && kb > max) throw Error(kbText(kb) + ' is over the ' + max + ' KB limit: lower --width or --fps, or use a shorter clip. Nothing was written');
    fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true }); fs.copyFileSync(tmp, out);
    console.log('GIF: ' + w + 'x' + h + ', ' + n + ' frames at ' + fps + ' a second, ' + kbText(kb) + (max ? ' (limit ' + max + ' KB)' : '') + ', loops: ' + path.resolve(out));
  } finally { m.done() }
}

// Sticker sizes and weights, written 21 Dec 2026 from each app's published rules as remembered, not re-read that day: the tool says so on every run.
const APPS = { telegram: { box: 512, still: ['png', 512], move: ['webm', 256], seconds: 3 }, whatsapp: { box: 512, still: ['webp', 100], move: ['webp', 500] }, discord: { box: 320, still: ['png', 512], move: ['png', 512] } };
function appSticker(o) {
  const src = o._[1], app = APPS[String(o.for || '').toLowerCase()], name = String(o.for || '').toLowerCase(), out = o.out;
  if (!app) throw Error('--for is telegram, whatsapp or discord (the apps whose sticker limits are written here)');
  if (!src || !fs.existsSync(src) || !out) throw Error('node scripts/sprites.mjs sticker <sheet.png --grid 3x3 | clip | frames folder | sheet.png --size 32x32> --for whatsapp --out pack/');
  if (o.pixel !== undefined && !/^(yes|no)$/.test(o.pixel)) throw Error('--pixel is yes (sharp pixels, for pixel art) or no (smoothed)');
  const sharp = (w, h) => o.pixel ? o.pixel === 'yes' : Math.max(w, h) <= 128; // pixel-art sized art is enlarged many times: smoothing blurs it and makes a moving sticker many times heavier
  const fit = (w, h) => 'premultiply=inplace=1,scale=' + app.box + ':' + app.box + ':force_original_aspect_ratio=decrease:flags=' + (sharp(w, h) ? 'neighbor' : 'lanczos') + ',pad=' + app.box + ':' + app.box + ':(ow-iw)/2:(oh-ih)/2:color=0x00000000,unpremultiply=inplace=1'; // scaled with colour weighted by its alpha, so the removed backdrop never bleeds into the edge
  const isMoving = fs.statSync(src).isDirectory() || !!o.size || /\.(mp4|mov|mkv|webm|gif|avi)$/i.test(src);
  if (isMoving) canWrite(app.move[0], app.move[0] === 'webp' ? 'the same command with --for telegram (a see-through .webm) or --for discord (a moving .png), then turn that into a moving WebP with any sticker maker' : 'the same command with --for discord (a moving .png)', app.move[0] === 'webp' ? 'libwebp_anim' : undefined);
  else canWrite(app.still[0], 'the same command with --for telegram, which writes the same ' + app.box + ' px see-through pictures as .png, then turn each into .webp (cwebp sticker01.png -o sticker01.webp)');
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'ody-sticker-')), made = [];
  const needClear = (a, what) => { if (!a.clear && o.opaque !== 'yes') throw Error(what + ' has no see-through pixels, so it would post as a square: remove the backdrop with --key <its colour> (or rembg first), or say --opaque yes if a square is meant. Nothing was written') };
  try {
    if (isMoving) {
      const [ext, limit] = app.move, fps = fpsOf(o, 12), m = moving(src, o, fps), file = path.join(work, 'sticker.' + ext);
      try {
        const d = size(m.pre ? src : path.join(m.tmp, fs.readdirSync(m.tmp).sort()[0])), art = m.pre + keyOut(o) + 'format=rgba', vf = art + ',' + fit(d.w, d.h), cut = app.seconds ? ['-t', String(app.seconds)] : [];
        const tries = ext === 'webp' ? [80, 60, 40, 20].map(q => ['-c:v', 'libwebp_anim', '-lossless', '0', '-q:v', String(q), '-loop', '0']) : ext === 'webm' ? [30, 40, 50].map(q => ['-c:v', 'libvpx-vp9', '-pix_fmt', 'yuva420p', '-crf', String(q), '-b:v', '0', '-an']) : [['-f', 'apng', '-plays', '0']];
        let kb = 0; for (const t of tries) { ff(...m.args, ...cut, '-vf', vf, ...t, file); kb = kbOf(file); if (kb <= limit) break }
        needClear(alphaOf(m.args, [], ['-vf', art]), 'The moving sticker');
        if (kb > limit) throw Error('The moving sticker is ' + kbText(kb) + ', over ' + name + "'s " + limit + ' KB: ' + (sharp(d.w, d.h) ? '' : 'say --pixel yes if it is pixel art (sharp pixels weigh far less), or ') + 'lower --fps or use fewer frames. Nothing was written');
        made.push({ file: 'sticker.' + ext, kb: +kb.toFixed(1), frames: countFrames(file) });
      } finally { m.done() }
    } else {
      const [ext, limit] = app.still, g = o.grid || '1x1'; if (!/^[1-9]\d?x[1-9]\d?$/.test(g)) throw Error('--grid is columns x rows, like 3x3');
      const [cols, rows] = g.split('x').map(Number), { w, h } = size(src), cw = Math.floor(w / cols), ch = Math.floor(h / rows); let empty = 0;
      for (let i = 0; i < cols * rows; i++) {
        const file = path.join(work, 'sticker' + String(made.length + 1).padStart(2, '0') + '.' + ext), vf = 'format=rgba,crop=' + cw + ':' + ch + ':' + (i % cols) * cw + ':' + Math.floor(i / cols) * ch + ',', art = vf + keyOut(o) + 'format=rgba';
        const tries = ext === 'webp' ? [['-lossless', '1'], ['-q:v', '80'], ['-q:v', '60'], ['-q:v', '40']].map(t => ['-c:v', 'libwebp', ...t]) : [[]];
        let kb = 0; for (const t of tries) { ff('-i', src, '-vf', art + ',' + fit(cw, ch), ...t, '-frames:v', '1', file); kb = kbOf(file); if (kb <= limit) break }
        const a = alphaOf(file); if (!a.solid) { fs.rmSync(file); empty++; continue }
        needClear(alphaOf(src, [], ['-vf', art]), 'Sticker ' + (i + 1));
        if (kb > limit) throw Error('Sticker ' + (i + 1) + ' is ' + kbText(kb) + ', over ' + name + "'s " + limit + ' KB even at the lowest quality: use simpler art. Nothing was written');
        made.push({ file: path.basename(file), cell: i + 1, kb: +kb.toFixed(1) });
      }
      if (!made.length) throw Error('Every cell of ' + path.basename(src) + ' is empty');
      made.empty = empty;
    }
    fs.mkdirSync(out, { recursive: true }); for (const s of made) fs.copyFileSync(path.join(work, s.file), path.join(out, s.file));
    const note = 'Sizes and weights as written in sprites.mjs on 21 Dec 2026 (' + name + ': ' + app.box + ' px, still ' + app.still[1] + ' KB, moving ' + app.move[1] + ' KB): check the app\'s own sticker page before uploading';
    fs.writeFileSync(path.join(out, 'pack.json'), JSON.stringify({ app: name, box: app.box, limitKb: isMoving ? app.move[1] : app.still[1], limitsNote: note, stickers: [...made] }, null, 1));
    console.log(isMoving ? 'moving sticker: ' + made[0].frames + ' frames, ' + app.box + 'x' + app.box + ', ' + kbText(made[0].kb) + ' of ' + app.move[1] + ' KB, for ' + name + ': ' + path.resolve(out, made[0].file)
      : made.length + ' stickers of ' + app.box + 'x' + app.box + ' for ' + name + ', heaviest ' + kbText(Math.max(...made.map(s => s.kb))) + ' of ' + app.still[1] + ' KB: ' + path.resolve(out) + (made.empty ? '\n' + made.empty + ' empty cell' + (made.empty > 1 ? 's' : '') + ' left out' : ''));
    console.log(note + '.');
  } finally { fs.rmSync(work, { recursive: true, force: true }) }
}
function voxel(o) {
  const pic = o._[1]; if (!pic || !fs.existsSync(pic)) throw Error('node scripts/sprites.mjs voxel art.png --out art.obj [--depth 1]');
  const { w, h } = size(pic); if (w * h > 512 * 512) throw Error(`${w}x${h} is too big for one cube per pixel: shrink it to pixel-art size first (under 512x512)`);
  const px = spawnSync('ffmpeg', ['-v', 'error', '-i', pic, '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'], { maxBuffer: 1 << 28 }).stdout, d = Number(o.depth || 1), out = o.out || pic.replace(/\.\w+$/, '.obj');
  const v = [], f = []; let n = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4; if (px[i + 3] < 128) continue;
    const c = [px[i], px[i + 1], px[i + 2]].map(k => (k / 255).toFixed(3)).join(' '), X = x, Y = h - 1 - y, b = n * 8;
    for (const [dx, dy, dz] of [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, d], [1, 0, d], [1, 1, d], [0, 1, d]]) v.push(`v ${X + dx} ${Y + dy} ${dz} ${c}`);
    for (const q of [[1, 4, 3, 2], [5, 6, 7, 8], [1, 2, 6, 5], [2, 3, 7, 6], [3, 4, 8, 7], [4, 1, 5, 8]]) f.push('f ' + q.map(k => k + b).join(' '));
    n++;
  }
  if (!n) throw Error(`${path.basename(pic)} has no solid pixels: voxels are made from pixels that are not see-through`);
  fs.writeFileSync(out, `# ${n} cubes from ${path.basename(pic)} (sprites.mjs voxel); colours are vertex colours, 1 unit = 1 pixel\n${v.join('\n')}\n${f.join('\n')}\n`);
  console.log(`${n} cubes, ${w}x${h}x${d}: ${path.resolve(out)}\nIn Blender: import the OBJ, then use its colour attribute in the material (guides/blender.md). Merge by distance to drop the inner faces.`);
}
function iso(o) {
  const pic = o._[1]; if (!pic || !fs.existsSync(pic)) throw Error('node scripts/sprites.mjs iso tile.png --out tile-iso.png');
  const out = o.out || pic.replace(/\.\w+$/, '-iso.png');
  ff('-i', pic, '-vf', 'format=rgba,rotate=PI/4:ow=hypot(iw\\,ih):oh=ow:c=none,scale=iw:ih/2:flags=neighbor', '-frames:v', '1', out);
  const { w, h } = size(out); console.log(`isometric tile: ${w}x${h} (2:1 diamond): ${path.resolve(out)}`);
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  try {
    const o = opts(process.argv.slice(2)), c = o._[0];
    if (c === 'poses' || (c === 'sticker' && !(o.for || o.grid))) o.key = o.key?.replace(/^#/, ''); // the colour with or without its #
    if (c === 'fx') effects(o); else if (c === 'poses') poses(o); else if (c === 'sheet') sheet(o); else if (c === 'gif') gif(o); else if (c === 'sticker') (o.for || o.grid ? appSticker : clipSticker)(o); else if (c === 'slice') slice(o); else if (c === 'voxel') voxel(o); else if (c === 'iso') iso(o);
    else throw Error('Use fx, poses, sheet, slice, gif, sticker, voxel or iso (node scripts/sprites.mjs sheet <frames folder> --cols 8)');
  } catch (e) { if (e?.code) throw e; throw Error(String(e?.message || e).trim().split(/\r?\n/).map(s => s.replace(/\.$/, '')).join('; ')) }
}
