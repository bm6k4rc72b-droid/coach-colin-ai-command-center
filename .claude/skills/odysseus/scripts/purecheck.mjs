#!/usr/bin/env node
// Is every frame drawn from its time alone? A film made as a page (film.html) must draw the same picture for t however it got
// there: played in order from the start, or jumped to cold. A page that keeps state between frames (a counter, a particle list
// moved a step per draw, Math.random, the clock) looks fine played once and breaks when a render restarts in pieces (render.mjs
// --parts, watch.mjs), when a still is pulled, or when a fix re-renders one range.
//   node scripts/purecheck.mjs film.html [--shape 16:9] [--fps 24] [--samples 6]
//        plays the film in order and pictures the sample frames, then opens it fresh and jumps to each sample, latest first;
//        exit 2 when a sample differs (mean difference over 1 grey level of 255), naming its time
//   node scripts/purecheck.mjs test
// Idea from raea (Shane Murphy), its "frame-pure" render check; written again for our page contract, window.film.draw(t).
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { open, findBrowser, fileUrl, sizes } from './browser.mjs';

// a JPEG screenshot to small grey pixels, so two pictures can be compared by number
const grey = jpg => { const r = spawnSync('ffmpeg', ['-v', 'error', '-i', '-', '-vf', 'scale=160:90,format=gray', '-f', 'rawvideo', '-'], { input: jpg, maxBuffer: 1 << 24 }); if (r.status) throw Error('ffmpeg could not read a frame'); return r.stdout; };
export const differ = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - (b[i] ?? 0)); return s / Math.max(1, a.length); };

export async function purecheck(page, { shape = '16:9', fps = 24, samples = 6 } = {}) {
  const [w, h] = sizes[shape] || shape.split('x').map(Number), url = fileUrl(page);
  const snap = async (b, t) => grey(await (await b.run(`Promise.resolve(film.draw(${t})).then(paint)`), b.shot()));
  let b = await open(url, w, h), inOrder = {}, frames;
  try {
    const secs = await b.run('film.seconds'), n = Math.max(1, Math.round(secs * fps));
    frames = [...new Set(Array.from({ length: samples }, (_, i) => Math.min(n - 1, Math.round(((i + 1) / (samples + 1)) * n))))];
    // shortcut: every frame up to the last sample is drawn (no picture taken); a film of many minutes takes as long as drawing it
    for (let f = 0, last = Math.max(...frames); f <= last; f++) {
      if (frames.includes(f)) inOrder[f] = await snap(b, f / fps); else await b.run(`Promise.resolve(film.draw(${f / fps})).then(()=>1)`);
    }
    if (b.errors.length) throw Error('page errors: ' + b.errors.slice(0, 3).join(' | '));
  } finally { await b.close(); }
  b = await open(url, w, h); const bad = [];
  try {
    for (const f of [...frames].reverse()) { const d = differ(inOrder[f], await snap(b, f / fps)); if (d > 1) bad.push({ t: +(f / fps).toFixed(3), diff: +d.toFixed(1) }); }
  } finally { await b.close(); }
  return { frames: frames.length, bad: bad.reverse() };
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const a = process.argv.slice(2), o = {}, pos = []; for (let i = 0; i < a.length; i++) a[i].startsWith('--') ? o[a[i].slice(2)] = a[++i] : pos.push(a[i]);
  if (pos[0] === 'test') {
    const ok = (c, t) => { if (!c) { console.error('FAIL ' + t); process.exitCode = 1; } };
    ok(differ(Buffer.from([0, 10]), Buffer.from([0, 10])) === 0 && differ(Buffer.from([0, 0]), Buffer.from([4, 0])) === 2, 'the difference is the mean per pixel');
    if (findBrowser()) {
      const d = fs.mkdtempSync(path.join(os.tmpdir(), 'purecheck-')), film = body => `<!DOCTYPE html><style>body{margin:0}canvas{display:block}</style><canvas width=320 height=180></canvas><script>const c=document.querySelector('canvas').getContext('2d');${body}</script>`;
      fs.writeFileSync(path.join(d, 'pure.html'), film(`window.film={seconds:2,draw(t){c.fillStyle='#000';c.fillRect(0,0,320,180);c.fillStyle='#fc0';c.fillRect(t*140,60,40,60)}}`));
      fs.writeFileSync(path.join(d, 'kept.html'), film(`let x=0;window.film={seconds:2,draw(t){x+=6;c.fillStyle='#000';c.fillRect(0,0,320,180);c.fillStyle='#fc0';c.fillRect(x%280,60,40,60)}}`));
      const p = await purecheck(path.join(d, 'pure.html'), { shape: '320x180', fps: 12, samples: 3 }), k = await purecheck(path.join(d, 'kept.html'), { shape: '320x180', fps: 12, samples: 3 });
      ok(p.frames === 3 && !p.bad.length, 'a frame drawn from t alone passes: ' + JSON.stringify(p.bad));
      ok(k.bad.length > 0, 'a frame that keeps state between draws is refused');
      fs.rmSync(d, { recursive: true, force: true });
    }
    if (!process.exitCode) console.log('ok'); process.exit();
  }
  if (!pos[0]) { console.error('node scripts/purecheck.mjs film.html [--shape 16:9] [--fps 24] [--samples 6]'); process.exit(1); }
  const r = await purecheck(pos[0], { shape: o.shape, fps: +(o.fps || 24), samples: +(o.samples || 6) });
  if (!r.bad.length) { console.log(`Pure: ${r.frames} frames drawn the same in order and jumped to cold.`); process.exit(0); }
  console.log(`NOT PURE: ${r.bad.length} of ${r.frames} frames change with how they were reached: ` + r.bad.map(x => `${x.t} s (off by ${x.diff})`).join(', '));
  console.log('The page keeps something between draws (a counter, a list moved a step per frame, Math.random, the clock). Work each frame out from t alone: guides/code-film.md.');
  process.exit(2);
}
