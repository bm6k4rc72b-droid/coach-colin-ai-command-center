#!/usr/bin/env node
// Special masters, beyond the flat web exports of export.mjs: a VR side-by-side copy, a flat shot cut from a 360 clip,
// an HDR10 master with its SDR copy, and linear EXR or ACES frames to a Rec. 709 film. guides/captions.md, "Special masters". Needs ffmpeg.
//   node scripts/masters.mjs vr film.mp4 --depth depth.mp4 [--strength 12] [--half] --out film.vr.mp4
//        a depth clip (white near, black far) from any depth model, e.g. a depth template: node scripts/local.mjs run --template depth --video film.mp4
//   node scripts/masters.mjs 360 pano.mp4 --view yaw,pitch,fov [--size 1080x1920] --out shot.mp4     equirectangular (2:1) in, a flat shot out
//   node scripts/masters.mjs hdr film.mov --out film.hdr.mp4 [--sdr film.sdr.mp4] [--from sdr|pq|hlg]   HDR10 (HEVC 10-bit, BT.2020, PQ)
//   node scripts/masters.mjs aces frames/ --fps 24 --out film.mp4 [--ocio config.ocio --input ACEScg --display sRGB --view "ACES 1.0 - SDR Video"]
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ffmpegHas } from './drawtext.mjs'; // optional ffmpeg filters, asked before use (Homebrew's ffmpeg has none)
import { fileURLToPath } from 'node:url';

const opts = list => { const o = { _: [] }; for (let i = 0; i < list.length; i++) { const k = list[i]; if (!k.startsWith('--')) { o._.push(k); continue } const v = list[i + 1]; if (v === undefined || v.startsWith('--')) o[k.slice(2)] = true; else { o[k.slice(2)] = v; i++ } } return o };
const ff = (...a) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...a], { encoding: 'utf8' }); if (r.error) throw Error('ffmpeg is needed and was not found'); if (r.status) throw Error('ffmpeg stopped: ' + (r.stderr || '').trim().split('\n').pop()) };
export function probe(f) {
  const r = spawnSync('ffprobe', ['-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,nb_read_frames,r_frame_rate', '-of', 'json', f], { encoding: 'utf8' });
  const s = JSON.parse(r.stdout || '{}').streams?.[0]; if (!s) throw Error('Not a video ffprobe can read: ' + f);
  const [a, b = 1] = s.r_frame_rate.split('/').map(Number); return { w: s.width, h: s.height, frames: +s.nb_read_frames, fps: a / b };
}
// mean brightness of a whole clip, 0 to 255
function brightness(f) { const b = spawnSync('ffmpeg', ['-v', 'error', '-i', f, '-vf', 'scale=1:1:flags=area,format=gray', '-f', 'rawvideo', '-'], { maxBuffer: 1 << 28 }).stdout; return b.length ? b.reduce((x, y) => x + y, 0) / b.length : 0 }
const need = (f, what) => { if (!f || f === true || !fs.existsSync(f)) throw Error(`${what} not found: ${f}`) };

function vr(o) {
  const film = o._[1]; need(film, 'Film');
  if (!o.depth || !fs.existsSync(o.depth)) throw Error('A VR copy needs a depth clip of the same film (white near, black far). Make one with a depth model, e.g. node scripts/local.mjs run --template depth --video film.mp4, then --depth depth.mp4');
  const p = probe(film), s = Number(o.strength || Math.round(p.w / 40)), out = o.out || film.replace(/(\.\w+)$/, '.vr$1');
  const shift = sign => { const e = `128${sign}(lum(X,Y)/255-0.5)*${2 * s}`; return `geq=lum='${e}':cb='${e}':cr='${e}'` };
  const g = `[0:v]format=yuv444p,split[a][b];[1:v]scale=${p.w}:${p.h},format=yuv444p,split=3[d1][d2][d3];[d1]${shift('+')}[xl];[d2]${shift('-')}[xr];[d3]geq=lum=128:cb=128:cr=128,split[yl][yr];`
    + `[a][xl][yl]displace=edge=smear[l];[b][xr][yr]displace=edge=smear[r];[l][r]hstack${o.half ? `,scale=${p.w}:${p.h}` : ''},format=yuv420p[v]`;
  ff('-i', film, '-i', o.depth, '-filter_complex', g, '-map', '[v]', '-map', '0:a?', '-c:v', 'libx264', '-crf', '16', '-c:a', 'copy', '-shortest', out);
  const q = probe(out); if (q.frames !== p.frames) throw Error(`The VR copy has ${q.frames} frames where the film has ${p.frames}: the depth clip is shorter; make it the film's full length`);
  console.log(`side by side: ${q.w}x${q.h}, ${q.frames} frames, ${s} px of depth: ${path.resolve(out)}\nWatch it in a headset before posting: too much depth strains the eyes (lower --strength). YouTube VR wants full side-by-side and the 3D tag set in its upload settings.`);
}
function v360(o) {
  const pano = o._[1]; need(pano, 'Clip'); const p = probe(pano);
  if (Math.abs(p.w - 2 * p.h) > 2) throw Error(`${path.basename(pano)} is ${p.w}x${p.h}, not a 360 (equirectangular) clip: those are twice as wide as tall`);
  const [yaw = 0, pitch = 0, fov = 90] = String(o.view || '0,0,90').split(',').map(Number), [W, H] = String(o.size || '1920x1080').split('x').map(Number);
  const vfov = (2 * Math.atan(Math.tan(fov * Math.PI / 360) * H / W) * 180 / Math.PI).toFixed(2), out = o.out || pano.replace(/(\.\w+)$/, '.flat$1');
  ff('-i', pano, '-vf', `v360=e:flat:yaw=${yaw}:pitch=${pitch}:h_fov=${fov}:v_fov=${vfov}:w=${W}:h=${H},format=yuv420p`, '-map', '0:v', '-map', '0:a?', '-c:v', 'libx264', '-crf', '16', '-c:a', 'copy', out);
  console.log(`flat shot: ${W}x${H}, looking ${yaw} degrees across and ${pitch} up, ${fov} degrees wide: ${path.resolve(out)}`);
}
// HDR and ACES need ffmpeg's zscale filter (libzimg); some builds (Homebrew's) leave it out
export const hasZscale = () => ffmpegHas('zscale');
const needZscale = what => { if (!hasZscale()) throw Error(`${what} needs ffmpeg's zscale filter, and this ffmpeg was built without it: install a full build (gyan.dev on Windows, the static builds from johnvansickle.com on Linux, or ffmpeg from the official macOS builds), then run this again`) };
function hdr(o) {
  needZscale('An HDR master');
  const film = o._[1]; need(film, 'Film'); const p = probe(film), out = o.out || film.replace(/(\.\w+)$/, '.hdr.mp4'), from = o.from || 'sdr';
  const toPQ = 'zscale=t=linear:npl=203,format=gbrpf32le,zscale=p=2020:t=smpte2084:m=2020_ncl:r=tv,format=yuv420p10le';
  const to = from === 'pq' ? 'format=yuv420p10le' : from === 'hlg' ? 'setparams=color_primaries=bt2020:color_trc=arib-std-b67:colorspace=bt2020nc:range=tv,' + toPQ : 'setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv,' + toPQ;
  ff('-i', film, '-vf', to, '-map', '0:v', '-map', '0:a?', '-c:v', 'libx265', '-crf', '16', '-tag:v', 'hvc1', '-x265-params', 'hdr10=1:repeat-headers=1:colorprim=bt2020:transfer=smpte2084:colormatrix=bt2020nc:master-display=G(13250,34500)B(7500,3000)R(34000,16000)WP(15635,16450)L(10000000,1):max-cll=1000,400:log-level=error',
    '-color_primaries', 'bt2020', '-color_trc', 'smpte2084', '-colorspace', 'bt2020nc', '-c:a', 'copy', out);
  const q = probe(out); if (q.frames !== p.frames) throw Error(`The HDR master has ${q.frames} frames where the film has ${p.frames}`);
  console.log(`HDR10 master: ${q.w}x${q.h}, ${q.frames} frames, HEVC 10-bit, BT.2020, PQ: ${path.resolve(out)}${from === 'sdr' ? '\nFrom an SDR film the master looks the same as the film, not brighter. Real HDR needs a source with more range: linear EXR or ACES renders (the aces command keeps them) or camera log.' : ''}`);
  if (o.sdr && o.sdr !== true) {
    ff('-i', out, '-vf', 'setparams=color_primaries=bt2020:color_trc=smpte2084:colorspace=bt2020nc:range=tv,zscale=t=linear:npl=203,format=gbrpf32le,zscale=p=709,tonemap=hable:desat=0,zscale=t=709:m=709:r=tv,format=yuv420p', '-map', '0:v', '-map', '0:a?', '-c:v', 'libx264', '-crf', '16', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-c:a', 'aac', o.sdr);
    const a = brightness(film), b = brightness(o.sdr), off = a ? Math.abs(b - a) / a : 0;
    console.log(`SDR copy: ${path.resolve(o.sdr)} (brightness ${b.toFixed(0)} against the film's ${a.toFixed(0)}${off > 0.25 ? ': MORE THAN A QUARTER OFF. Look at it next to the film before posting' : ', close'})`);
  }
}
function aces(o) {
  needZscale('Turning EXR frames into a film');
  const src = o._[1]; need(src, 'Frames folder'); const files = fs.statSync(src).isDirectory() ? fs.readdirSync(src).filter(f => /\.exr$/i.test(f)).sort() : [path.basename(src)];
  const dir = fs.statSync(src).isDirectory() ? src : path.dirname(src); if (!files.length) throw Error(`No .exr frames in ${src}`);
  const m = /^(.*?)(\d+)(\.exr)$/i.exec(files[0]); if (!m) throw Error(`${files[0]}: name EXR frames with a number (f0001.exr) so their order is known`);
  const pattern = path.join(dir, `${m[1]}%0${m[2].length}d${m[3]}`), out = o.out || path.join(dir, '..', 'from-exr.mp4');
  const look = o.ocio ? `ocio=config=${String(o.ocio).replace(/\\/g, '/').replace(/:/g, '\\:')}:input=${o.input || 'ACEScg'}:display=${o.display || 'sRGB'}:view='${o.view || 'ACES 1.0 - SDR Video'}',format=yuv420p`
    : 'setparams=color_trc=linear:color_primaries=bt709,zscale=npl=100,tonemap=hable:desat=0,zscale=t=709:p=709:m=709:r=tv,format=yuv420p';
  ff('-framerate', String(o.fps || 24), '-start_number', String(Number(m[2])), '-i', pattern, '-vf', look, '-c:v', 'libx264', '-crf', '14', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', out);
  const q = probe(out); if (q.frames !== files.length) throw Error(`${q.frames} frames came out of ${files.length}: a frame is missing from the numbering`);
  console.log(`${q.frames} frames to Rec. 709${o.ocio ? ` through ${o.ocio} (${o.display || 'sRGB'} / ${o.view || 'ACES 1.0 - SDR Video'})` : ' (linear light, filmic tone map)'}: ${path.resolve(out)}\nFor an HDR master from the same frames: render to a mezzanine file first, then node scripts/masters.mjs hdr <file> --from pq`);
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  try {
    const o = opts(process.argv.slice(2)), c = o._[0];
    if (c === 'vr') vr(o); else if (c === '360') v360(o); else if (c === 'hdr') hdr(o); else if (c === 'aces') aces(o);
    else throw Error('Use vr, 360, hdr or aces (node scripts/masters.mjs vr film.mp4 --depth depth.mp4)');
  } catch (e) { if (e?.code) throw e; throw Error(String(e?.message || e).trim().split(/\r?\n/).map(s => s.replace(/\.$/, '')).join('; ')) }
}
