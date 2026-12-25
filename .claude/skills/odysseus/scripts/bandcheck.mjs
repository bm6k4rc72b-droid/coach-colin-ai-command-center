// node scripts/bandcheck.mjs film.mp4 [--watermark "@SuppA"] [--watermark-band 0.90-0.98] [--caption-band 0.66-0.84] [--band a-b]
//                                     [--channel channel.json] [--every 5] [--py python] [--floor 0.4] [--no-captions]
// Two bands of a finished film, measured (reads only):
//   WATERMARK    the channel mark is in its band on every sampled frame (one every --every 5 s), read by the skill's own OCR
//                (RapidOCR through Python, as ocr.mjs and qc.mjs --strict-safe use it: --py, else $ODYSSEUS_PY, else python3; with no Python, the reader in Windows).
//                The text and band come from --watermark / --watermark-band, else "watermark" / "watermarkBand" in channel.json
//                (--channel, else the first channel.json beside the film or up to four folders above). Without the OCR it prints
//                "WATERMARK NOT RUN: no OCR" and fails: a check asked for and not run is not a pass.
//   CAPTIONBAND  the caption band (default 0.66-0.84 of the height) stays sharp: Laplacian variance per second (median of 4
//                frames a second, 2 past 120 s) just inside each edge of the band against just outside it. A second where both
//                edges fall under --floor (35 %) while the band is not empty (pixel spread over 6 grey levels, detail outside)
//                is a caption area blurred, smeared or garbled by a bad overlay or re-encode. Measured against its own frame,
//                not the film median: depth of field, soft end cards and dissolves fade across the edge and pass.
//                Calibrated 2026-12-10: six real films (BTK, Troy 3D, Dune 2, Odyssey, Hunger Games) softest 52 %; f18 (band
//                boxblurred 2 s) 4-5 %. --trace prints every second.
// --band sets the watermark band when --watermark is given, else the caption band. Bands are fractions of the frame height.
// From the 2026-12-10 blind-spot audit: a blurred caption band (planted f18) and a dropped watermark passed every other check.
// Exit 2 on any fault. Needs ffmpeg and ffprobe.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { spawnSync } from 'node:child_process'; import { winReader, readFolder } from './ocr-win.js';
const argv = process.argv.slice(2), arg = k => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] !== undefined && !argv[i + 1].startsWith('--') ? argv[i + 1] : null; }, flag = k => argv.includes('--' + k);
const f = argv[0]; if (!f || !fs.existsSync(f)) { console.error('usage: node scripts/bandcheck.mjs film.mp4 [--watermark "@name"] [--watermark-band 0.90-0.98] [--caption-band 0.66-0.84] [--channel channel.json]'); process.exit(1); }
const pr = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height,r_frame_rate:format=duration', '-of', 'json', f], { encoding: 'utf8' });
if (pr.status) { console.error('ffprobe could not read', f, pr.stderr); process.exit(1); }
const P = JSON.parse(pr.stdout), V = P.streams[0], W = +V.width, H = +V.height, dur = +P.format.duration, [fa, fb] = (V.r_frame_rate || '30/1').split('/'), FPS = +fa / (+fb || 1);
// a band: "0.9-0.98" or [0.9, 0.98]
const band = (s, def) => { const re = /([\d.]+)\s*[-,:]\s*([\d.]+)/, m = String(s || def).match(re) || String(def).match(re); const a = Math.max(0, Math.min(+m[1], +m[2])), b = Math.min(1, Math.max(+m[1], +m[2])); return [a, b]; };
const px = ([a, b]) => { const y = Math.floor(H * a / 2) * 2, h = Math.max(8, Math.floor(H * (b - a) / 2) * 2); return { y, h: Math.min(h, H - y) }; };
// channel.json: beside the film or up to four folders above
let ch = {}, chf = arg('channel');
if (!chf) { let d = path.dirname(path.resolve(f)); for (let k = 0; k < 5 && !chf; k++, d = path.dirname(d)) if (fs.existsSync(path.join(d, 'channel.json'))) chf = path.join(d, 'channel.json'); }
if (chf) { try { ch = JSON.parse(fs.readFileSync(chf, 'utf8')); } catch { console.error('channel.json is not readable JSON: ' + chf); process.exit(1); } }
const mark = arg('watermark') || ch.watermark || null;
const wBand = band(arg('watermark-band') || (mark && arg('band')) || ch.watermarkBand, '0.90-0.98'), cBand = band(arg('caption-band') || (!mark && arg('band')), '0.66-0.84');
const bad = [], ok = [];

// ---- WATERMARK ----------------------------------------------------------------------------------
if (mark) {
  const py = arg('py') || process.env.ODYSSEUS_PY || 'python3';
  const probe = spawnSync(py, ['-c', 'import rapidocr_onnxruntime, cv2; print("ok")'], { encoding: 'utf8' });
  const none = probe.error || probe.status || !/ok/.test(probe.stdout), windows = none && !arg('py') && winReader();
  if (none && !windows) bad.push(`WATERMARK NOT RUN: no OCR (RapidOCR is not installed for ${py}; free: ${py} -m pip install rapidocr-onnxruntime opencv-python-headless, ask the maker first). Check "${mark}" by eye on the frame sheet.`);
  else {
    const every = +(arg('every') || 5), { y, h } = px(wBand), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ody-band-'));
    spawnSync('ffmpeg', ['-v', 'error', '-y', '-ss', String(Math.min(1, dur / 2)), '-i', f, '-vf', `fps=1/${every},crop=${W}:${h}:0:${y}`, '-q:v', '2', path.join(tmp, 'w%04d.jpg')]);
    const HELPER = `
import sys, json, glob, os, cv2
from rapidocr_onnxruntime import RapidOCR
ocr = RapidOCR(); out = []
for p in sorted(glob.glob(os.path.join(sys.argv[1], '*.jpg'))):
    r, _ = ocr(cv2.imread(p)); out.append({'frame': os.path.basename(p), 'text': ' '.join(t for b, t, c in (r or []) if c >= 0.5)})
print(json.dumps(out))
`;
    let r = {}, seen = null; if (windows) try { seen = readFolder(tmp).map(x => ({ frame: x.frame, text: x.words.map(w => w.text).join(' ') })); } catch (e) { r.stderr = String(e.message || e); } else r = spawnSync(py, ['-c', HELPER, tmp], { encoding: 'utf8', timeout: 1800000 });
    fs.rmSync(tmp, { recursive: true, force: true });
    let res = seen; if (!windows) try { res = JSON.parse(r.stdout.trim().split('\n').pop()); } catch { }
    if (!res) bad.push(`WATERMARK NOT RUN: the OCR stopped (${(r.stderr || '').trim().slice(-160)})`);
    else {
      const norm = s => String(s).toLowerCase().replace(/[^a-z0-9]/g, ''), want = norm(mark);
      const lev = (a, b) => { const d = Array.from({ length: b.length + 1 }, (_, k) => k); for (let x = 1; x <= a.length; x++) { let p = d[0]; d[0] = x; for (let z = 1; z <= b.length; z++) { const t = d[z]; d[z] = Math.min(d[z] + 1, d[z - 1] + 1, p + (a[x - 1] === b[z - 1] ? 0 : 1)); p = t; } } return d[b.length]; };
      const score = txt => { const g = norm(txt); if (g.includes(want)) return 1; let best = 0; for (let k = 0; k + want.length <= g.length + 1; k++) for (const L of [want.length - 1, want.length, want.length + 1]) { const s = g.slice(k, k + L); if (s) best = Math.max(best, 1 - lev(s, want) / Math.max(s.length, want.length)); } return best; };
      const t0 = Math.min(1, dur / 2), miss = res.map((x, i) => ({ t: t0 + i * every, text: x.text, s: score(x.text) })).filter(x => x.s < 0.8);
      if (!res.length) bad.push('WATERMARK NOT RUN: no frames sampled');
      else if (miss.length) bad.push(`WATERMARK "${mark}" missing in band ${wBand.join('-')} on ${miss.length} of ${res.length} sampled frames: ${miss.slice(0, 8).map(x => `${x.t.toFixed(1)} s (read "${x.text.slice(0, 24)}")`).join(', ')}`);
      else ok.push(`watermark "${mark}" read in band ${wBand.join('-')} on all ${res.length} sampled frames (one every ${every} s)${chf ? ' (channel.json ' + chf + ')' : ''}`);
    }
  }
} else ok.push('watermark not checked (no --watermark and no "watermark" in a channel.json)');

// ---- CAPTIONBAND --------------------------------------------------------------------------------
if (!flag('no-captions')) {
  // the band's sharpness is judged against the rest of the same frame, so a shot that is soft all over (depth of field, a
  // dream, a slow dissolve) is not a fault; only a band softer than its own picture, by more than the film usually shows
  const MW = 360, MH = Math.max(4, Math.round(H * MW / W / 2) * 2), mp = MW * MH, SPS = dur > 120 ? 2 : 4;
  const by0 = Math.max(1, Math.round(cBand[0] * MH)), by1 = Math.min(MH - 1, Math.round(cBand[1] * MH));
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', f, '-vf', `fps=${SPS},scale=${MW}:${MH}:flags=area,format=gray`, '-f', 'rawvideo', '-'], { maxBuffer: 2 ** 31 });
  const B = r.stdout, n = Math.floor((B ? B.length : 0) / mp);
  if (!n) bad.push('CAPTIONBAND could not read the frames: ' + String(r.stderr || '').slice(0, 160));
  else {
    const S = [], dy = Math.max(4, Math.round(0.03 * MH));
    // Laplacian variance of rows [a, b) of frame i
    const lapRows = (o, a, b) => { let l = 0, l2 = 0, c = 0; for (let yy = Math.max(1, a); yy < Math.min(MH - 1, b); yy++) for (let x = 1; x < MW - 1; x++) { const p = o + yy * MW + x, v = 4 * B[p] - B[p - 1] - B[p + 1] - B[p - MW] - B[p + MW]; l += v; l2 += v * v; c++; } return c ? l2 / c - (l / c) ** 2 : 0; };
    for (let i = 0; i < n; i++) {
      const o = i * mp; let s = 0, s2 = 0, c = 0;
      for (let yy = by0; yy < by1; yy++) for (let x = 0; x < MW; x++) { const v = B[o + yy * MW + x]; s += v; s2 += v * v; c++; }
      // the band's two edges: just inside against just outside. A blurred or smeared band breaks sharply at both edges;
      // a soft background (depth of field, a dissolve, a soft end card) fades across them, or breaks at one edge only
      const inT = lapRows(o, by0, by0 + dy), outT = lapRows(o, by0 - dy, by0), inB = lapRows(o, by1 - dy, by1), outB = lapRows(o, by1, by1 + dy);
      S.push({ t: i / SPS, band: lapRows(o, by0, by1), rest: Math.min(outT, outB), ratio: Math.max(inT / Math.max(1, outT), inB / Math.max(1, outB)), spread: Math.sqrt(Math.max(0, s2 / c - (s / c) ** 2)) });
    }
    const med = a => { const b = [...a].sort((x, z) => x - z); return b.length ? b[b.length >> 1] : 0; }, secs = [];
    for (let k = 0; k * SPS < n; k++) { const sl = S.slice(k * SPS, (k + 1) * SPS); secs.push({ t: k, ratio: med(sl.map(x => x.ratio)), band: med(sl.map(x => x.band)), rest: med(sl.map(x => x.rest)), spread: med(sl.map(x => x.spread)) }); }
    // not empty: the band has picture in it (spread over 6 grey levels) and the frame around it has detail to compare with
    const full = secs.filter(x => x.spread > 6 && x.rest > 20), floor = +(arg('floor') || 0.35), low = full.filter(x => x.ratio < floor);
    const lowest = full.reduce((m, x) => !m || x.ratio < m.ratio ? x : m, null), pct = x => Math.round(100 * x.ratio);
    if (flag('trace')) for (const x of secs) console.log(`  ${String(x.t).padStart(4)} s  band ${x.band.toFixed(0).padStart(6)}  outside ${x.rest.toFixed(0).padStart(6)}  edge ${pct(x)} %  spread ${x.spread.toFixed(0)}`);
    if (low.length) bad.push(`CAPTIONBAND band ${cBand.join('-')} breaks soft at both edges at ${low.map(x => `${x.t}-${x.t + 1} s (${pct(x)} %)`).join(', ')} of the sharpness just outside it (floor ${Math.round(floor * 100)} %): a caption area blurred or garbled. Look at those seconds.`);
    else ok.push(`caption band ${cBand.join('-')} as sharp as the picture at its edges in every second with content (${full.length} of ${secs.length}; softest ${lowest ? pct(lowest) + ' % at ' + lowest.t + ' s' : 'n/a'}, floor ${Math.round(floor * 100)} %)`);
  }
}
console.log(`${path.basename(f)}: ${W}x${H}, ${+FPS.toFixed(3)} fps, ${dur.toFixed(1)} s`);
for (const l of ok) console.log('ok      ' + l);
for (const l of bad) console.log(l);
console.log(bad.length ? `BANDS FAIL: ${bad.length} fault(s) in ${f}` : `BANDS PASS: ${f}`);
process.exit(bad.length ? 2 : 0);
