// node render.mjs film.html picture.mp4 [--fps 24] [--hold 2] [--shape 16:9] [--still 3.5,8] [--parts <folder> [--chunk 5]]
// --blur 8 [--shutter 180]: real motion blur. Each frame is drawn 8 times across the time the shutter is open (180 = half a frame, as a film camera)
//   and the drawings are averaged, so fast moves smear the way a camera sees them. It costs 8 drawings a frame (estimate.mjs --blur 8 says how long).
// --parts renders in pieces of --chunk seconds and skips pieces already made: a restart (watch.mjs) carries on where it stopped;
//   pieces made before the page or the settings changed are moved to old-<stamp>/ and made again
// Before a film is drawn, textfit.mjs reads its words at this shape, once a second: words under 3 to 1 against the flat colour behind them (4.5 to 1 for small words) stop the
//   render before it costs anything. --contrast off renders anyway (a watermark meant to be faint). Stills are not checked.
import './oops.js'; // plain-English errors
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { spawn, spawnSync } from 'child_process'; import fs from 'fs'; import { open, sizes, args, fileUrl } from './browser.mjs';
const a = args(process.argv.slice(2)), [page, out] = a._;
if (!page || !out) { console.error('node render.mjs film.html picture.mp4 [--fps 24] [--hold 2] [--shape 16:9] [--still seconds,seconds]'); process.exit(1) }
const fps = +(a.fps || 24), hold = +(a.hold || 1), blur = Math.round(+(a.blur || 1)), shutter = +(a.shutter || 180), [w, h] = sizes[a.shape || '16:9'] || a.shape.split('x').map(Number);
if (!(blur >= 1 && blur <= 64)) { console.error('--blur is how many drawings make one frame: a whole number from 2 to 64 (8 is usual).'); process.exit(1) }
if (!(shutter > 0 && shutter <= 360)) { console.error('--shutter is how long the shutter is open, in degrees of one frame: more than 0, at most 360 (180 is usual).'); process.exit(1) }
if (blur > 1 && hold > 1) { console.error('--blur with --hold: a drawing held for several frames has no motion to blur. Use one or the other.'); process.exit(1) }
if ('contrast' in a && a.contrast !== 'off') { console.error('--contrast takes only "off": the check of pale words runs by itself before a film renders.'); process.exit(1) }
// Keep approval separate from capture. Compare decoded pixels, including the dimensions in the PAM header.
const sibling = out.replace(/\.png$/i, '.approved.png');
const golden = 'golden' in a ? a.golden : a.still && sibling !== out && fs.existsSync(sibling) && sibling;
if ('golden' in a && !golden) throw Error('Give --golden an approved PNG');
const times = typeof a.still === 'string' ? a.still.split(',') : [];
if ('still' in a && (!times.length || times.some(t => !/^(?:\d+\.?\d*|\.\d+)$/.test(t) || !Number.isFinite(Number(t))))) throw Error('Give a finite, non-negative --still time in seconds');
if (golden) {
  if (!/\.png$/i.test(out) || !/\.png$/i.test(golden) || times.length !== 1) throw Error('Use one --still time and PNG files for a golden frame');
  if (!fs.existsSync(golden)) throw Error('Missing approved frame: ' + golden);
  if (fs.existsSync(out)) {
    const ref = fs.statSync(golden, { bigint: true }), dest = fs.statSync(out, { bigint: true });
    if (ref.dev === dest.dev && ref.ino === dest.ino) throw Error('Choose a different output to protect the approved frame');
  }
}
function pixels(input, file) {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-f', 'image2pipe', '-c:v', 'png', '-i', '-', '-frames:v', '1', '-pix_fmt', 'rgba', '-c:v', 'pam', '-f', 'image2pipe', '-'], { input, maxBuffer: 128 << 20 });
  const end = r.stdout?.indexOf('ENDHDR\n');
  if (r.status !== 0 || !(end > 0)) throw Error('Could not read PNG pixels from ' + file);
  return { header: r.stdout.subarray(0, end), data: r.stdout.subarray(end + 7) };
}
const approval = golden && fs.readFileSync(golden);
const b = await open(fileUrl(page), w, h);
try {
  if (a.still) { // one or many: --still 1,4.5,9 joins them in one sheet
    const ts = times, cols = Math.min(3, ts.length);
    let captured;
    if (ts.length === 1 && /\.png$/i.test(out)) {
      // Keep the original pixels and treat %d in the filename literally.
      await b.run(`Promise.resolve(film.draw(${+ts[0]})).then(paint)`);
      captured = await b.shot('png');
      // Replace the directory entry without following a link planted during capture.
      const temp = path.join(path.dirname(out), '.' + randomUUID() + '.tmp');
      fs.writeFileSync(temp, captured, { flag: 'wx' });
      try { fs.renameSync(temp, out) }
      catch (err) { fs.rmSync(temp, { force: true }); throw err }
    } else {
      const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-i', '-', '-vf', ts.length > 1 ? `scale=640:-2,tile=${cols}x${Math.ceil(ts.length / cols)}` : 'null', '-frames:v', '1', '-q:v', '3', out], { stdio: ['pipe', 'inherit', 'inherit'] });
      for (const s of ts) { await b.run(`Promise.resolve(film.draw(${+s})).then(paint)`); ff.stdin.write(await b.shot()) }
      ff.stdin.end(); const code = await new Promise(r => ff.once('exit', r));
      if (code !== 0) throw Error('Could not write the still frame');
    }
    console.log('wrote', out);
    if (golden) {
      const ref = pixels(approval, golden), current = pixels(captured, out);
      if (!ref.header.equals(current.header)) throw Error('Golden frame dimensions changed: ' + out);
      let changed = 0;
      for (let i = 0; i < ref.data.length; i += 4) if (ref.data.readUInt32LE(i) !== current.data.readUInt32LE(i)) changed++;
      if (changed) throw Error(`Golden frame at ${a.still}s: ${changed} pixels changed against ${golden}`);
      console.log(`Golden frame matches ${golden} at ${a.still}s`);
    }
  }
  else {
    if (a.contrast === 'off') console.log('Text contrast (textfit.mjs): off, as asked');
    else {
      const { read, judge } = await import('./textfit.mjs'), r = judge(await read(b, { step: 1 }), 1), low = r.bad.filter(x => x.kind === 'low contrast');
      console.log(r.texts ? `Text contrast (textfit.mjs): ${r.texts} text${r.texts === 1 ? '' : 's'} read, ${low.length} low, ${r.unmeasured} not measured${r.unmeasured ? ' (a picture, drawing or gradient behind them, or an outline or shadow on them: look at those yourself)' : ''}` : 'Text contrast (textfit.mjs): no words on the page to read. Words painted into a canvas are not seen here: ocr.mjs reads them in the finished film');
      for (const x of low.slice(0, 10)) console.log(`REFUSED ${x.at.toFixed(1)} s, low contrast: "${x.text.slice(0, 60)}" (${x.why})`);
      if (low.length) throw Error(`${low.length} piece${low.length === 1 ? '' : 's'} of text too pale to read (textfit.mjs read the page before any frame was drawn). Change the colour of the words or of what is behind them, or render as it is with --contrast off`);
    }
    const secs = await b.run('film.seconds'), n = Math.round(secs * fps), smooth = await b.run('!!film.smooth');
    const encode = async (from, to, file) => { // frames [from, to) into one mp4
      // with --blur N the pipe carries N drawings a frame; tmix averages each run of N and select keeps the one that closes it
      const avg = blur > 1 ? ['-vf', `tmix=frames=${blur},select='eq(mod(n\,${blur})\,${blur - 1})',setpts=N/${fps}/TB`, '-r', String(fps)] : [];
      const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(fps * blur), '-i', '-', ...avg, '-c:v', 'libx264', '-crf', '15', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-f', 'mp4', file], { stdio: ['pipe', 'inherit', 'inherit'] });
      let last = -1, buf;
      for (let f = from; f < to; f++) {
        // film.smooth: the camera may move every frame while drawings are held (the page handles it)
        const g = hold > 1 && !smooth ? Math.floor(f / hold) * hold : f;
        if (blur > 1) for (let k = 0; k < blur; k++) { // the shutter opens at the frame's time and stays open shutter/360 of a frame
          await b.run(`Promise.resolve(film.draw(${(f + k / blur * shutter / 360) / fps})).then(paint)`); buf = await b.shot();
          if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r)); }
        else { if (g !== last) { await b.run(`Promise.resolve(film.draw(${g / fps})).then(paint)`); buf = await b.shot(); last = g }
        if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r)); }
        if (f % (fps * 5) === 0) console.log(`${(f / fps).toFixed(0)} of ${secs} s`);
      }
      ff.stdin.end(); const code = await new Promise(r => ff.once('exit', r)); if (code) throw Error('ffmpeg failed');
    };
    if (a.parts) { // --parts <folder>: render in pieces and skip the ones already made, so a restart carries on where it stopped
      fs.mkdirSync(a.parts, { recursive: true }); const per = Math.round(+(a.chunk || 5) * fps), list = [];
      // pieces made from an older page or other settings are moved aside, never stitched into the new film (idea from cinecode's capture.mjs)
      // shortcut: hashes the page and the .js/.css/.json beside it, not pictures or fonts; delete the parts folder after swapping those
      const { createHash } = await import('crypto'), dir = page.replace(/[^\\/]+$/, '') || './', hash = createHash('sha1');
      for (const f of [page, ...fs.readdirSync(dir).filter(f => /\.(js|css|json)$/i.test(f) && !/\.(build|estimate)\.json$|^project\.json$/i.test(f) && fs.statSync(dir + f).isFile()).sort().map(f => dir + f)]) hash.update(fs.readFileSync(f));
      hash.update(JSON.stringify([fps, hold, blur, shutter, w, h, per])); const stamp = hash.digest('hex').slice(0, 12), sf = `${a.parts}/stamp.txt`;
      const old = fs.existsSync(sf) ? fs.readFileSync(sf, 'utf8').trim() : null, made = fs.readdirSync(a.parts).filter(f => /^part_\d+\.mp4$/.test(f));
      if (made.length && old !== stamp) { const aside = `${a.parts}/old-${old || 'unknown'}-${Date.now()}`; fs.mkdirSync(aside); for (const f of made) fs.renameSync(`${a.parts}/${f}`, `${aside}/${f}`); console.log(`the page or the settings changed since ${made.length} pieces were made: moved them to ${aside}, rendering again`) }
      fs.writeFileSync(sf, stamp);
      for (let i = 0, f = 0; f < n; i++, f += per) {
        const p = `${a.parts}/part_${String(i).padStart(4, '0')}.mp4`; list.push(p);
        if (fs.existsSync(p) && fs.statSync(p).size > 0) continue;
        await encode(f, Math.min(n, f + per), p + '.tmp'); fs.renameSync(p + '.tmp', p); // a half-written piece never counts as done
      }
      fs.writeFileSync(`${a.parts}/list.txt`, list.map(p => `file '${fs.realpathSync(p).replace(/\\/g, '/').replace(/'/g, "'\\''")}'`).join('\n'));
      const cat = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', `${a.parts}/list.txt`, '-c', 'copy', out], { stdio: 'inherit' });
      if (await new Promise(r => cat.once('exit', r))) throw Error('ffmpeg could not join the pieces');
    } else await encode(0, n, out);
    console.log('wrote', out, secs + ' s');
    // the build record: what this file was rendered from, so provenance.mjs check can refuse a hand-patched or stale export
    const kit = fs.existsSync(page.replace(/[^\\/]+$/, 'kit.js')) ? [page.replace(/[^\\/]+$/, 'kit.js')] : [];
    spawnSync(process.execPath, [new URL('./provenance.mjs', import.meta.url).pathname.replace(/^\/(\w:)/, '$1').replace(/%20/g, ' '), 'record', out, '--from', [page, ...kit].join(','), '--by', 'render.mjs'], { stdio: 'inherit' });
  }
  if (b.errors.length) throw Error('page errors: ' + b.errors.slice(0, 3).join(' | '));
} finally { await b.close() }
