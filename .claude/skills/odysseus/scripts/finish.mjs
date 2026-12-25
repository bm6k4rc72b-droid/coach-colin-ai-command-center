// node finish.mjs picture.mp4 film.mp4 --style stick-figure [--audio sound.wav]
// node finish.mjs in.mp4 out.mp4 --finish <name>     a finish over the whole film: grain, film, print, vhs, crt, glow, pixel... (finishes.json)
// node finish.mjs in.mp4 out.mp4 --finish tape [--wear 0.4] [--signal composite|svideo] [--crt yes] [--seed 1]
//      a home video tape, worked out and not painted on: every frame is turned into the one-wire signal a VCR records (brightness plus colour riding on a
//      3.58 MHz carrier), cut down to what tape can hold, and decoded again the way a TV does it. Colour that smears sideways, crawling dots on coloured
//      edges, rainbows on fine stripes, a torn band at the bottom and white dropouts all come from that, in step with --wear (0 a fresh tape, 1 a worn one).
//      --signal svideo keeps brightness and colour on two wires (no rainbows, no crawl); --crt yes adds the tube's scan lines. Same seed, same tape.
// node finish.mjs test
import './oops.js'; // plain-English errors
import { spawnSync, spawn } from 'child_process'; import { once } from 'events'; import fs from 'fs'; import { args, need } from './browser.mjs';
const a = args(process.argv.slice(2)), [src, out] = a._, here = f => JSON.parse(fs.readFileSync(new URL(f, import.meta.url)));
const P = here('../plans.json'), F = here('./finishes.json');
// One pixel is a quarter of a carrier cycle (the classic "four samples per cycle"), so a frame about 720 wide is a real line of picture.
const TAPE = { cycles: 0.25, wide: 720 };
if (src === 'test') { await selfTest(); process.exit(0) }
if (!src || !out || (a.style && !P.styles[a.style])) { console.error('node finish.mjs in.mp4 out.mp4 --style <slug> [--audio sound.wav]'); process.exit(1) }
need(src, a.audio);
if (!a.style && a.finish === 'tape') { await tape(); process.exit(0) }
const r = a.style ? P.recipes[P.styles[a.style][0]] : { fps: 24, hold: 1, finish: a.finish || 'clean' };
// clips from a video model come in smooth: step them down to the style's own rate first
const step = Math.max(1, Math.round(r.fps / r.hold)), base = a.keepmotion ? '' : `fps=${step},`;
const vf = base + (F[r.finish] ? F[r.finish] + ',' : '') + `fps=${Math.max(24, r.fps)},format=yuv420p`;
const cmd = ['-v', 'error', '-y', '-i', src, ...(a.audio ? ['-i', a.audio] : []), '-filter_complex', `[0:v]${vf}[v]`, '-map', '[v]', ...(a.audio ? ['-map', '1:a', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', '-shortest'] : ['-map', '0:a?']), '-c:v', 'libx264', '-crf', '17', '-preset', 'medium', '-movflags', '+faststart', out];
const q = spawnSync('ffmpeg', cmd, { stdio: ['ignore', 'inherit', 'inherit'] }); if (q.error) throw q.error; if (q.status) process.exit(1);
console.log('wrote', out, '| finish', r.finish, '|', step, 'drawings a second');

// ---- the tape finish. Written for Odysseus from how the NTSC signal and a VHS deck work; the idea of simulating the signal instead of painting the
// faults on is the one in finnmckenty/NTSCRT (MIT). No code was taken from it.
function tapeFrame(px, w, h, { wear = 0.4, signal = 'composite', seed = 1, frame = 0 } = {}) {
  const out = new Uint8Array(w * h * 3), one = signal !== 'svideo', key = (Math.floor(+seed || 1) * 7919 + frame * 104729) >>> 0;
  const rnd = n => { let t = (n + key) >>> 0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 };
  const smooth = v => { const i = Math.floor(v), f = v - i, a = rnd(i * 31 + 5), b = rnd(i * 31 + 36); return a + (b - a) * f * f * (3 - 2 * f) - 0.5 };
  const Y = new Float32Array(w), I = new Float32Array(w), Q = new Float32Array(w), C = new Float32Array(w), T = new Float32Array(w), U = new Float32Array(w);
  // a running average n pixels wide, edges held: the plainest low-pass, and one a whole carrier cycle wide removes the carrier exactly
  const box = (src, dst, n) => { const l = n >> 1, r = n - l - 1; let sum = 0; for (let k = -l; k <= r; k++) sum += src[Math.max(0, Math.min(w - 1, k))]; for (let x = 0; x < w; x++) { dst[x] = sum / n; sum += src[Math.min(w - 1, x + r + 1)] - src[Math.max(0, x - l)] } };
  const band = Math.max(2, Math.round(h * 0.025)), tear = wear * (8 + 22 * rnd(11)), noiseY = 0.012 + 0.05 * wear, noiseC = 0.012 + 0.28 * wear, late = Math.round(2 + 3 * wear);
  for (let y = 0; y < h; y++) {
    const low = y >= h - band, shift = wear * 1.6 * smooth(y / 9 + frame * 0.37) * 2 + (low ? tear * (0.6 + 0.4 * rnd(y * 13 + 3)) : 0), ph = Math.PI * (y + frame);
    for (let x = 0; x < w; x++) { // read the line where the wobbling tape puts it
      const sx = Math.max(0, Math.min(w - 1.001, x - shift)), x0 = sx | 0, fr = sx - x0, i = (y * w + x0) * 3, j = i + 3;
      const R = (px[i] + (px[j] - px[i]) * fr) / 255, G = (px[i + 1] + (px[j + 1] - px[i + 1]) * fr) / 255, B = (px[i + 2] + (px[j + 2] - px[i + 2]) * fr) / 255;
      Y[x] = 0.299 * R + 0.587 * G + 0.114 * B; I[x] = 0.596 * R - 0.274 * G - 0.322 * B; Q[x] = 0.211 * R - 0.523 * G + 0.312 * B;
    }
    if (one) { // one wire: colour rides on the carrier, on top of the brightness
      for (let x = 0; x < w; x++) { const p = Math.PI / 2 * x + ph; C[x] = Y[x] + I[x] * Math.cos(p) + Q[x] * Math.sin(p) }
      box(C, T, 4); // the deck's filter: what is left after the carrier is averaged out is brightness
      for (let x = 0; x < w; x++) { const p = Math.PI / 2 * x + ph, c = C[x] - T[x]; I[x] = 2 * c * Math.cos(p); Q[x] = 2 * c * Math.sin(p) } // and what was taken out is colour
      Y.set(T);
    }
    for (let x = 0; x < w; x++) { const n = (y * w + x) * 3; I[x] += (rnd(n + 1) - 0.5) * noiseC; Q[x] += (rnd(n + 2) - 0.5) * noiseC }
    box(Y, T, 3); Y.set(T);                       // tape holds about 3 MHz of brightness
    box(I, T, 16); box(T, I, 4); box(Q, U, 16); box(U, Q, 4); // and about a tenth of that in colour
    let drop = 0; const hit = rnd(y * 977 + 71) < wear * wear * (low ? 0.2 : 0.012) ? Math.floor(rnd(y * 31 + 9) * w) : -1, len = 20 + rnd(y * 7 + 2) * 90;
    for (let x = 0; x < w; x++) {
      if (x === hit) drop = 1; else if (drop) drop = Math.max(0, drop - 1 / len); // a dropout: the head loses the tape, the line goes white and fades back
      const n = (y * w + x) * 3, cx = Math.max(0, x - late), l = Math.max(Y[x] + (rnd(n) + rnd(n + 3) - 1) * noiseY * (low ? 2.5 : 1), drop), ci = I[cx] * (1 - drop), cq = Q[cx] * (1 - drop), o = n;
      out[o] = Math.max(0, Math.min(255, Math.round((l + 0.956 * ci + 0.621 * cq) * 255))); out[o + 1] = Math.max(0, Math.min(255, Math.round((l - 0.272 * ci - 0.647 * cq) * 255))); out[o + 2] = Math.max(0, Math.min(255, Math.round((l - 1.106 * ci + 1.703 * cq) * 255)));
    }
  }
  return out;
}
async function tape() {
  const stop = m => { console.error(m); process.exit(1) }, wear = a.wear === undefined ? 0.4 : +a.wear, signal = a.signal || 'composite';
  if (!(wear >= 0 && wear <= 1)) stop('--wear is a number between 0 and 1 (0 a fresh tape, 1 a worn one). Got ' + a.wear + '.');
  if (!['composite', 'svideo'].includes(signal)) stop('--signal is composite (one wire: rainbows and crawling dots) or svideo (two wires: clean colour). Got ' + signal + '.');
  const pr = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,r_frame_rate', '-of', 'csv=p=0', src], { encoding: 'utf8' });
  if (pr.error) stop('This needs ffmpeg and ffprobe (node scripts/doctor.mjs says how to add them).');
  const [W0, H0, rate] = (pr.stdout || '').trim().split(/[,\r\n]+/), W = +W0 - (+W0 % 2), H = +H0 - (+H0 % 2); if (!(W > 1 && H > 1) || !/^\d+(\/\d+)?$/.test(rate || '')) stop('Could not read ' + src + ' as a video.');
  const k = Math.min(1, TAPE.wide / Math.max(W, H)), w = Math.max(2, Math.round(W * k / 2) * 2), h = Math.max(2, Math.round(H * k / 2) * 2), size = w * h * 3;
  const dec = spawn('ffmpeg', ['-v', 'error', '-i', src, '-vf', 'scale=' + w + ':' + h + ':flags=area', '-r', rate, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { stdio: ['ignore', 'pipe', 'inherit'] });
  const vf = 'scale=' + W + ':' + H + ':flags=bilinear,format=yuv420p' + (a.crt && a.crt !== 'no' ? ',' + F.crt : '');
  const enc = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', w + 'x' + h, '-r', rate, '-i', '-', '-i', a.audio || src, '-map', '0:v', '-map', a.audio ? '1:a' : '1:a?', '-vf', vf, '-c:v', 'libx264', '-crf', '17', '-preset', 'medium', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  let died = null; enc.on('error', e => { died = e }); dec.on('error', e => { died = e }); enc.stdin.on('error', e => { died = died || e });
  let buf = Buffer.alloc(0), n = 0;
  for await (const chunk of dec.stdout) {
    buf = buf.length ? Buffer.concat([buf, chunk]) : chunk;
    while (buf.length >= size && !died) {
      const fr = tapeFrame(buf.subarray(0, size), w, h, { wear, signal, seed: a.seed || 1, frame: n++ }); buf = buf.subarray(size);
      if (!enc.stdin.write(Buffer.from(fr.buffer))) await once(enc.stdin, 'drain');
    }
    if (died) break;
  }
  enc.stdin.end(); const [code] = await once(enc, 'close');
  if (died || code || !n) stop('The tape finish stopped' + (died ? ': ' + died.message : n ? ' while writing ' + out : ': no frame could be read from ' + src) + '. Nothing usable was written.');
  console.log('wrote', out, '| finish tape |', n, 'frames through a', signal === 'svideo' ? 'two-wire' : 'one-wire', 'signal at wear', wear + (a.crt && a.crt !== 'no' ? ', with the tube\'s scan lines' : ''), '| seed', a.seed || 1);
  console.log('Watch it at full size before it goes in a film: wear above 0.7 is a damaged tape, right for a few seconds and tiring for a whole video.');
}

// ---- self-test: the tape's physics on frames made here, then a real clip (ffmpeg)
async function selfTest() {
  const ok = (c, m) => { if (!c) { console.error('finish self-test failed: ' + m); process.exit(1) } };
  const pic = (w, h, fn) => { const px = new Uint8Array(w * h * 3); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = fn(x, y), i = (y * w + x) * 3; px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2] } return px };
  const W = 320, H = 240, at = (px, x, y) => [px[(y * W + x) * 3], px[(y * W + x) * 3 + 1], px[(y * W + x) * 3 + 2]], sat = c => Math.max(...c) - Math.min(...c);
  const mean = (px, x0, x1, y0, y1, fn) => { let s = 0, n = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { s += fn(at(px, x, y)); n++ } return s / n };
  const clean = { wear: 0, signal: 'composite', seed: 1, frame: 0 };
  const grey = tapeFrame(pic(W, H, () => [128, 128, 128]), W, H, clean);
  ok(Math.abs(mean(grey, 20, 300, 20, 200, c => (c[0] + c[1] + c[2]) / 3) - 128) < 4 && mean(grey, 20, 300, 20, 200, sat) < 8, 'a grey frame comes back grey from a fresh tape (the signal chain adds no tint and no gain)');
  const red = tapeFrame(pic(W, H, () => [200, 40, 40]), W, H, clean), rm = [0, 1, 2].map(k => mean(red, 20, 300, 20, 200, c => c[k]));
  ok(Math.abs(rm[0] - 200) < 14 && Math.abs(rm[1] - 40) < 14 && Math.abs(rm[2] - 40) < 14, 'a flat colour comes back as that colour (' + rm.map(v => v.toFixed(0)).join(', ') + ')');
  // tape holds far less colour detail than brightness detail: a colour edge smears wider than a brightness edge
  const width = (px, fn) => { const row = Array.from({ length: W }, (_, x) => mean(px, x, x + 1, 60, 180, fn)), a = row[40], b = row[280], t = v => (v - a) / (b - a); let lo = 0, hi = 0; for (let x = 40; x < 280; x++) { if (!lo && t(row[x]) > 0.1) lo = x; if (!hi && t(row[x]) > 0.9) hi = x } return hi - lo };
  const lumEdge = width(tapeFrame(pic(W, H, x => x < 160 ? [40, 40, 40] : [210, 210, 210]), W, H, clean), c => c[0] + c[1] + c[2]);
  const colEdge = width(tapeFrame(pic(W, H, x => x < 160 ? [200, 60, 60] : [60, 60, 200]), W, H, clean), c => c[0] - c[2]);
  ok(colEdge >= lumEdge + 4, 'colour smears sideways further than brightness does (colour edge ' + colEdge + ' px, brightness edge ' + lumEdge + ' px)');
  // fine black and white stripes near the colour carrier turn into false colour on one wire, and stay grey on two
  const stripes = pic(W, H, x => Math.sin(x * 2 * Math.PI * TAPE.cycles) > 0 ? [230, 230, 230] : [25, 25, 25]);
  const rainbow = mean(tapeFrame(stripes, W, H, clean), 20, 300, 20, 200, sat), two = mean(tapeFrame(stripes, W, H, { ...clean, signal: 'svideo' }), 20, 300, 20, 200, sat);
  ok(rainbow > 25 && two < 8, 'fine stripes pick up false colour on one wire (' + rainbow.toFixed(0) + ') and none on two (' + two.toFixed(0) + '): the fault comes from the signal, not from a painted effect');
  // wear: the bottom band tears sideways, a fresh tape does not
  const edgeAt = (px, y) => { for (let x = 4; x < W - 4; x++) if (at(px, x, y)[0] > 120) return x; return -1 };
  const bar = pic(W, H, x => x < 160 ? [20, 20, 20] : [220, 220, 220]), worn = tapeFrame(bar, W, H, { ...clean, wear: 1 }), fresh = tapeFrame(bar, W, H, clean);
  ok(Math.abs(edgeAt(worn, H - 3) - edgeAt(worn, H >> 1)) >= 5, 'a worn tape tears the bottom lines sideways (head switching)');
  ok(Math.abs(edgeAt(fresh, H - 3) - edgeAt(fresh, H >> 1)) <= 1, 'planted fault the other way: a fresh tape (wear 0) keeps the bottom lines in place');
  ok(Buffer.compare(Buffer.from(worn), Buffer.from(tapeFrame(bar, W, H, { ...clean, wear: 1 }))) === 0, 'the same seed and frame give the same tape');
  ok(Buffer.compare(Buffer.from(worn), Buffer.from(tapeFrame(bar, W, H, { ...clean, wear: 1, frame: 1 }))) !== 0, 'the noise moves from frame to frame');
  // a real clip
  const os = await import('node:os'), path = await import('node:path'), { fileURLToPath } = await import('node:url');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'finish-')), src = path.join(tmp, 'in.mp4'), out = path.join(tmp, 'out.mp4');
  const mk = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=s=640x360:r=24:d=1', '-f', 'lavfi', '-i', 'sine=f=440:d=1', '-pix_fmt', 'yuv420p', '-shortest', src]);
  if (mk.error || mk.status) { console.log('finish self-test: ok (the pure checks; ffmpeg is not here, so no clip was made)'); return }
  const q = spawnSync(process.execPath, [fileURLToPath(import.meta.url), src, out, '--finish', 'tape', '--wear', '0.6', '--crt', 'yes'], { encoding: 'utf8' });
  ok(q.status === 0 && /wrote/.test(q.stdout), 'the tape finish runs on a real clip: ' + (q.stderr || q.stdout).slice(-300));
  const pr = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,width,height,nb_frames', '-of', 'csv=p=0', out], { encoding: 'utf8' }).stdout;
  ok(/video,640,360,24/.test(pr) && /audio/.test(pr), 'the clip keeps its size, its frames and its sound (' + pr.trim().replace(/\s+/g, ' | ') + ')');
  const bad = spawnSync(process.execPath, [fileURLToPath(import.meta.url), src, out, '--finish', 'tape', '--wear', '7'], { encoding: 'utf8' });
  ok(bad.status === 1 && /between 0 and 1/.test(bad.stderr), 'a wear outside 0 to 1 is refused in plain words');
  console.log('finish self-test: ok');
}
