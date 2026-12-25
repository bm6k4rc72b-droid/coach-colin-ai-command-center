// node scripts/delivercheck.mjs film.mp4 [--seconds 34.3] [--size 1080x1920] [--fps 30] [--peak -1] [--lufs -14] [--channels 2]
// The delivered file, measured (reads only). A render can look right in every sheet and still be broken as a file:
//   DECODE   the whole file decodes with no error (ffmpeg -xerror over every video and audio packet)
//   LENGTH   the picture is the length planned, within one frame (--seconds)
//   SPEC     the size (--size, else one of the platform sizes), the frame rate (--fps), a constant frame rate (every
//            frame one step apart) and progressive frames. A 720p, 25 fps, variable-rate or interlaced file passed every
//            other check in the 2026-12-10 planted-fault test.
//   SYNC     picture and sound start together and end within one frame of each other (a short or late track drifts
//            every cue after it; a track longer than the picture leaves dead sound after the last frame)
//   LIPSYNC  the sound as a whole is late or early against the picture: cuts and sound hits are lined up and the best
//            offset measured (a 200 ms late track had matching start times, so SYNC could not see it). Needs 6+ cuts.
//   CHANNEL  every sound channel carries sound (a stereo file with one dead side passed every other check), --channels n
//   PEAK     true peak of the delivered sound, measured after encoding: AAC peaks higher than the WAV it came from
//   LOUDNESS integrated loudness within 1.5 LU of --lufs (default -14)
//   SOUND    always printed: numbers show levels and timing, never whether an impact feels right or one sound masks another.
//            Say so to the maker unless someone listened.
// From make-the-film (JamesDimachkie, 2026), step 5 "Deliver what you saw", and the 2026-12-10 blind-spot audit. Exit 2 on any fault.
import { spawnSync } from 'node:child_process'; import fs from 'node:fs';
const argv = process.argv.slice(2), arg = k => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : null; }, opt = k => arg(k) == null ? null : +arg(k);
const f = argv[0]; if (!f || !fs.existsSync(f)) { console.error('usage: node scripts/delivercheck.mjs film.mp4 [--seconds s] [--size WxH] [--fps n] [--peak -1] [--lufs -14] [--channels n]'); process.exit(1); }
const run = (cmd, a, big) => spawnSync(cmd, a, { encoding: big ? 'buffer' : 'utf8', maxBuffer: 1 << 30 });
const probe = run('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,start_time,duration,r_frame_rate,avg_frame_rate,width,height,field_order,channels:format=duration', '-of', 'json', f]);
if (probe.status) { console.error('ffprobe could not read', f, probe.stderr); process.exit(1); }
const J = JSON.parse(probe.stdout), v = J.streams.find(s => s.codec_type === 'video'), a = J.streams.find(s => s.codec_type === 'audio');
const rate = s => { const [p, q] = (s || '0/1').split('/'); return +p / (+q || 1); };
const bad = [], ok = [], fps = rate(v?.r_frame_rate) || 30, frame = 1 / fps;
if (!v) bad.push('DECODE  no picture stream');
const dec = run('ffmpeg', ['-v', 'error', '-xerror', '-i', f, '-map', '0', '-f', 'null', '-']);
if (dec.status || (dec.stderr || '').trim()) bad.push('DECODE  ' + ((dec.stderr || '').trim().split('\n')[0] || 'ffmpeg stopped with ' + dec.status)); else ok.push('decodes clean to the last frame');
const vd = +(v?.duration || J.format.duration), want = opt('seconds');
if (want != null) (Math.abs(vd - want) <= frame + 1e-3 ? ok : bad).push(`${Math.abs(vd - want) <= frame + 1e-3 ? '' : 'LENGTH  '}picture ${vd.toFixed(3)} s, planned ${want} s`);
else ok.push(`picture ${vd.toFixed(3)} s (no --seconds given, length not compared)`);

// SPEC: size, rate, constant rate, progressive
if (v) {
  const size = `${v.width}x${v.height}`, wantSize = arg('size'), platform = ['1080x1920', '1920x1080', '2160x3840', '3840x2160', '1080x1080', '1080x1350'];
  if (wantSize ? size !== wantSize : !platform.includes(size)) bad.push(`SPEC    picture is ${size}, ${wantSize ? 'planned ' + wantSize : 'not a platform size (' + platform.join(', ') + ')'}`); else ok.push(`picture ${size}`);
  const wantFps = opt('fps'), avg = rate(v.avg_frame_rate);
  if (wantFps != null && Math.abs(fps - wantFps) > 0.01) bad.push(`SPEC    frame rate ${+fps.toFixed(3)} fps, planned ${wantFps}`);
  const pts = run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'packet=pts_time', '-of', 'csv=p=0', f]).stdout.split(/\r?\n/).map(Number).filter(x => isFinite(x) && x >= 0).sort((x, y) => x - y);
  const steps = pts.slice(1).map((t, i) => t - pts[i]), odd = steps.slice(1, -1).filter(d => Math.abs(d - frame) > frame * 0.25); // the first and last step can be trimmed by the muxer
  if (odd.length || Math.abs(avg - fps) > 0.01) bad.push(`SPEC    variable frame rate: ${odd.length} of ${steps.length} frame steps are not ${(frame * 1000).toFixed(1)} ms (average ${+avg.toFixed(3)} fps against ${+fps.toFixed(3)})`);
  else ok.push(`constant ${+fps.toFixed(3)} fps${wantFps == null ? ' (no --fps given, rate not compared)' : ''}`);
  if (v.field_order && !['progressive', 'unknown'].includes(v.field_order)) bad.push(`SPEC    interlaced (${v.field_order}): deliver progressive frames`);
}

if (!a) bad.push('SYNC    no sound stream');
else {
  const as = +(a.start_time || 0), vs = +(v?.start_time || 0), ad = +a.duration, end = Math.abs(as + ad - (vs + vd));
  if (Math.abs(as - vs) > frame) bad.push(`SYNC    sound starts ${((as - vs) * 1000).toFixed(0)} ms after the picture`);
  if (end > frame) bad.push(`SYNC    sound ends ${end.toFixed(3)} s ${as + ad > vs + vd ? 'after' : 'before'} the picture`);
  if (Math.abs(as - vs) <= frame && end <= frame) ok.push(`picture and sound start together and end within a frame (${(end * 1000).toFixed(0)} ms)`);

  // CHANNEL: per-channel RMS
  const ch = +(arg('channels') ?? 0), st = run('ffmpeg', ['-hide_banner', '-nostats', '-i', f, '-map', '0:a:0', '-af', 'astats=measure_overall=none', '-f', 'null', '-']).stderr;
  const rms = [...st.matchAll(/Channel: (\d+)[\s\S]*?RMS level dB: (-?[\d.]+|-inf)/g)].map(m => m[2] === '-inf' ? -200 : +m[2]);
  if (ch && a.channels !== ch) bad.push(`CHANNEL sound has ${a.channels} channel(s), planned ${ch}`);
  const loud = Math.max(...rms), dead = rms.map((r, i) => [i + 1, r]).filter(([, r]) => r < -60 || r < loud - 20);
  if (rms.length > 1 && dead.length) bad.push(`CHANNEL channel ${dead.map(d => d[0]).join(', ')} of ${rms.length} is silent or ${(loud - dead[0][1]).toFixed(0)} dB under the loudest`);
  else ok.push(`${a.channels} sound channel(s)${rms.length > 1 ? ', all carrying sound' : ''}`);

  const eb = run('ffmpeg', ['-hide_banner', '-nostats', '-i', f, '-map', '0:a:0', '-af', 'ebur128=peak=true', '-f', 'null', '-']);
  const pk = (eb.stderr.match(/True peak:\s*Peak:\s*(-?[\d.]+|-inf)/) || [])[1], I = +((eb.stderr.match(/I:\s*(-?[\d.]+) LUFS/g) || []).pop() || '').replace(/[^-\d.]/g, '');
  const lim = opt('peak') ?? -1, lufs = opt('lufs') ?? -14;
  if (pk == null) bad.push('PEAK    could not measure the delivered sound');
  else (+pk <= lim ? ok : bad).push(`${+pk <= lim ? '' : 'PEAK    '}true peak ${pk} dBTP on the delivered file (limit ${lim})`);
  if (!isFinite(I) || Math.abs(I - lufs) > 1.5) bad.push(`LOUDNESS ${isFinite(I) ? I + ' LUFS integrated' : 'not measured'}, target ${lufs} within 1.5 LU`); else ok.push(`${I} LUFS integrated (target ${lufs})`);

  // LIPSYNC: the delivered sound against the project's own mix (--mix mix.wav), envelopes lined up to the millisecond.
  // Cuts against sound hits cannot decide it alone: an edit may land its hits 175 ms after each cut on purpose (BTK).
  const envOf = (src, map) => { const p = run('ffmpeg', ['-v', 'error', '-i', src, '-map', map, '-ac', '1', '-ar', '8000', '-f', 's16le', '-'], true).stdout, n = Math.floor(p.length / 16), e = new Float64Array(n); for (let k = 0; k < n; k++) { let s = 0; for (let j = 0; j < 8; j++) { const x = p.readInt16LE((k * 8 + j) * 2); s += x * x; } e[k] = Math.sqrt(s / 8); } return e; };
  const mix = arg('mix');
  if (mix && fs.existsSync(mix)) {
    const A = envOf(f, '0:a:0'), B = envOf(mix, '0:a:0'), n = Math.min(A.length, B.length), corr = l => { let s = 0; for (let k = 500; k < n - 500; k += 2) s += A[k + l] * B[k]; return s; };
    let best = 0, bs = -Infinity; for (let l = -500; l <= 500; l++) { const s = corr(l); if (s > bs) { bs = s; best = l; } }
    if (Math.abs(best) > frame * 1000) bad.push(`LIPSYNC sound runs ${Math.abs(best)} ms ${best > 0 ? 'late' : 'early'} against its mix ${mix}`); else ok.push(`sound lines up with its mix within ${Math.abs(best)} ms`);
  } else if (mix) bad.push(`LIPSYNC mix not found: ${mix}`);
  else ok.push('lip sync against the mix not measured (no --mix given)');
  // cuts against sound onsets: printed for the eye, never a fault on its own
  if (v) {
    const W = 64, H = 64, pic = run('ffmpeg', ['-v', 'error', '-i', f, '-map', '0:v:0', '-vf', `scale=${W}:${H},format=gray`, '-f', 'rawvideo', '-'], true).stdout, n = Math.floor(pic.length / (W * H));
    const diff = [0]; for (let i = 1; i < n; i++) { let s = 0; for (let p = 0; p < W * H; p++) s += Math.abs(pic[i * W * H + p] - pic[(i - 1) * W * H + p]); diff.push(s / (W * H)); }
    const med = [...diff].sort((x, y) => x - y)[n >> 1] || 1, cuts = diff.map((d, i) => [d, i]).filter(([d, i]) => d > Math.max(12, med * 6) && i > 0 && diff[i - 1] < d / 2).map(([, i]) => i * frame);
    const SR = 1000, pcm = run('ffmpeg', ['-v', 'error', '-i', f, '-map', '0:a:0', '-ac', '1', '-ar', '8000', '-f', 's16le', '-'], true).stdout, ms = Math.floor(pcm.length / 16);
    const env = new Float64Array(ms); for (let k = 0; k < ms; k++) { let s = 0; for (let j = 0; j < 8; j++) { const x = pcm.readInt16LE((k * 8 + j) * 2); s += x * x; } env[k] = Math.sqrt(s / 8); }
    const on = new Float64Array(ms); for (let k = 10; k < ms; k++) { let b = 0; for (let j = k - 10; j < k; j++) b += env[j]; on[k] = Math.max(0, env[k] - b / 10); }
    const near = (t, w) => { let m = 0; const c = Math.round(t * SR); for (let k = c - w; k <= c + w; k++) if (k >= 0 && k < ms) m = Math.max(m, on[k]); return m; };
    const score = lag => cuts.reduce((s, c) => s + near(c + lag / SR, 15), 0);
    if (cuts.length < 6) ok.push(`lip sync not measured: ${cuts.length} cuts (6+ needed)`);
    else {
      let best = 0, bs = -1; for (let l = -400; l <= 400; l += 5) { const s = score(l); if (s > bs) { bs = s; best = l; } }
      const s0 = score(0), hit = cuts.filter(c => near(c + best / SR, 15) > 0).length;
      ok.push(`sound hits land ${best} ms after the cuts at best (${cuts.length} cuts, ${hit} with a hit; at 0 ms ${(s0 / bs * 100).toFixed(0)}% of that). Compare with the edit you approved: a change here is the track sliding`);
    }
  }
}
for (const l of ok) console.log('ok      ' + l);
for (const l of bad) console.log(l);
console.log('SOUND   numbers checked levels and timing only. If nobody listened, tell the maker the balance and feel are unheard.');
console.log(bad.length ? `DELIVERY FAIL: ${bad.length} fault(s) in ${f}` : `DELIVERY PASS: ${f}`);
process.exit(bad.length ? 2 : 0);
