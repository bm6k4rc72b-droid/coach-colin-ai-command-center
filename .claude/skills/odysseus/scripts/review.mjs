// node review.mjs film.mp4 [--loop] : facts about the file and a contact sheet to look at
//   --loop: the seam, measured (guides/numbers.md): the step from the last frame back to the first may be no more than twice the
//   median step between frames, or 1.5 times its neighbours (frame 0 to 1, last-but-one to last). A jump is refused, exit 2.
import './oops.js'; // plain-English errors
import { spawnSync } from 'child_process'; import { need } from './browser.mjs';
const args = process.argv.slice(2), f = args.find(a => !a.startsWith('--')), loop = args.includes('--loop');
if (!f) { console.error('node review.mjs film.mp4 [--loop]'); process.exit(1) } need(f);
const sh = (c, x) => { const q = spawnSync(c, x, { encoding: 'utf8' }); if (q.error) throw q.error; return q.stdout + q.stderr };
const info = JSON.parse(spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration:stream=codec_type,width,height,r_frame_rate', '-of', 'json', f], { encoding: 'utf8' }).stdout || '{}');
if (!info.streams) throw Error('ffprobe could not read ' + f + '. Run doctor.mjs to check that ffmpeg is installed.');
const v = info.streams.find(s => s.codec_type === 'video'), au = info.streams.find(s => s.codec_type === 'audio'), d = +info.format.duration;
console.log(`${v.width}x${v.height}, ${v.r_frame_rate} fps, ${d.toFixed(1)} s, sound: ${au ? 'yes' : 'NO'}`);
const black = sh('ffmpeg', ['-i', f, '-vf', 'blackdetect=d=0.5', '-an', '-f', 'null', '-']).match(/black_start:[\d.]+ black_end:[\d.]+/g) || [];
const still = sh('ffmpeg', ['-i', f, '-vf', 'freezedetect=n=0.003:d=3', '-an', '-f', 'null', '-']).match(/freeze_start: [\d.]+/g) || [];
console.log('black parts:', black.join(', ') || 'none'); console.log('still for over 3 s:', still.join(', ') || 'none');
const out = f.replace(/\.\w+$/, '') + '-sheet.jpg';
sh('ffmpeg', ['-v', 'error', '-y', '-i', f, '-vf', `fps=${12 / d},scale=480:-2,tile=4x3`, '-frames:v', '1', out]); console.log('contact sheet:', out);
if (loop) {
  const W = 64, H = 112, px = W * H, r = spawnSync('ffmpeg', ['-v', 'error', '-i', f, '-vf', `scale=${W}:${H},format=gray`, '-f', 'rawvideo', '-'], { maxBuffer: 1 << 30 });
  const B = r.stdout, N = Math.floor((B || []).length / px);
  if (N < 4) { console.log('REFUSED the loop seam cannot be checked: fewer than 4 frames read.'); process.exit(2) }
  const diff = (i, j) => { let s = 0; for (let k = 0; k < px; k++) s += Math.abs(B[i * px + k] - B[j * px + k]); return s / px };
  const D = []; for (let i = 1; i < N; i++) D.push(diff(i, i - 1));
  const med = [...D].sort((a, b) => a - b)[Math.floor(D.length / 2)], seam = diff(N - 1, 0), nb = (D[0] + D[D.length - 1]) / 2, floor = 0.5; // half a level of 255: encoder noise
  const byMedian = 2 * Math.max(med, floor), byNeighbours = 1.5 * Math.max(nb, floor), ok = seam <= byMedian || seam <= byNeighbours;
  if (!ok) console.log(`REFUSED the loop jumps at the seam: last frame to first changes ${seam.toFixed(1)} levels, over twice the median step (${byMedian.toFixed(1)}) and over 1.5 times its neighbours (${byNeighbours.toFixed(1)}). End one step before the first frame, so the last frame leads into it.`);
  console.log(`Loop seam: last to first ${seam.toFixed(2)}, median step ${med.toFixed(2)}, neighbours ${D[0].toFixed(2)} and ${D[D.length - 1].toFixed(2)} (frames 0, 1, ${N - 2}, ${N - 1}): ${ok ? 'joins' : 'jumps'}.`);
  process.exit(ok ? 0 : 2);
}
