// node beats.mjs track.mp3 [--hits 8] [--json beats.json] [--sections] : finds the tempo, the beat grid and the strongest hits of a song,
// so cuts and big moves can land on the music instead of on round numbers. --sections also marks intro, verse, chorus and drop from each bar's
// energy and colour, with an energy curve. Needs ffmpeg.
// node beats.mjs cut song.wav <clips folder> [--every 4] [--out cut.mp4] : cuts the clips on the beats, the most moving clips on the loudest parts.
// node beats.mjs fit song.wav --cuts 3.2,7.5,11.9 : for a film locked to a voice. Checks the beat grid on the kick drum, then finds where in the song to
// start so the beats fall on the cuts; prints that start and how far each cut is from its beat. From Barty-Bart/motion-graphics (MIT).
import './oops.js'; // plain-English errors
import { spawnSync } from 'child_process'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const args = process.argv.slice(2), opt = k => { const i = args.indexOf('--' + k); return i < 0 ? null : args[i + 1] }, flag = k => args.includes('--' + k);
const SR = 11025, HOP = 256, fps = SR / HOP;
export function analyse(file, wantHits = 8) {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 30 });
  if (r.error || r.status) throw Error('ffmpeg could not read ' + file);
  const pcm = new Float32Array(r.stdout.buffer, r.stdout.byteOffset, r.stdout.length >> 2), seconds = pcm.length / SR;
  // loudness per hop, then the rise in loudness: a hit is a sudden jump above what came just before; and how often the wave crosses zero (its colour)
  const n = Math.floor(pcm.length / HOP), env = new Float32Array(n), zcr = new Float32Array(n);
  for (let i = 0; i < n; i++) { let s = 0, z = 0; for (let j = 0; j < HOP; j++) { const v = pcm[i * HOP + j]; s += v * v; if (j && (v >= 0) !== (pcm[i * HOP + j - 1] >= 0)) z++ } env[i] = Math.log(1e-6 + Math.sqrt(s / HOP)); zcr[i] = z / HOP }
  const on = new Float32Array(n); for (let i = 1; i < n; i++) { let m = 0; for (let k = 1; k <= 6; k++) m += env[Math.max(0, i - k)]; on[i] = Math.max(0, env[i] - m / 6) }
  // tempo: the beat length (60-180 bpm) at which the onset curve repeats best
  let best = 0, lag = 0; for (let L = Math.round(fps * 60 / 180); L <= Math.round(fps * 60 / 60); L++) { let s = 0; for (let i = L; i < n; i++) s += on[i] * on[i - L]; s /= (n - L); if (s > best) { best = s; lag = L } }
  if (!(best > 0) || !lag) throw Error(`No beat found in ${file}: it is silent or has no steady rhythm`);
  let per = lag, top = -1; for (let P = lag - 1; P <= lag + 1; P += 0.005) { let sc = -1; for (let p0 = 0; p0 < P; p0 += 0.5) { let s = 0; for (let t = p0; t < n; t += P) s += on[Math.round(t)] || 0; if (s > sc) sc = s } if (sc > top) { top = sc; per = P } }
  let bpm = 60 * fps / per; while (bpm < 80) bpm *= 2; while (bpm > 160) bpm /= 2; const beat = 60 / bpm;
  // phase: where the grid sits best on the onsets
  let ph = 0, pb = -1; for (let p = 0; p < beat; p += 1 / fps) { let s = 0; for (let t = p; t < seconds; t += beat) s += on[Math.round(t * fps)] || 0; if (s > pb) { pb = s; ph = p } }
  const grid = []; for (let t = ph; t < seconds; t += beat) grid.push(+t.toFixed(2));
  // hits: the strongest onsets, at least one beat apart, each snapped to the nearest beat if it is close
  const mean = on.reduce((a, b) => a + b, 0) / n, sd = Math.sqrt(on.reduce((a, b) => a + (b - mean) ** 2, 0) / n), peaks = [];
  for (let i = 2; i < n - 2; i++) if (on[i] > mean + 1.5 * sd && on[i] >= on[i - 1] && on[i] >= on[i + 1] && on[i] >= on[i - 2] && on[i] >= on[i + 2]) peaks.push([i / fps, on[i]]);
  peaks.sort((a, b) => b[1] - a[1]); const want = +wantHits, hits = [];
  for (const [t, s] of peaks) { if (hits.length >= want) break; if (hits.every(h => Math.abs(h.t - t) > beat * .9)) { const g = grid.reduce((a, b) => Math.abs(b - t) < Math.abs(a - t) ? b : a, grid[0] ?? t); hits.push({ t: +(Math.abs(g - t) < .07 ? g : t).toFixed(2), strength: +(s / (mean + 1.5 * sd)).toFixed(2) }) } }
  hits.sort((a, b) => a.t - b.t);
  const out = { file, seconds: +seconds.toFixed(2), bpm: +bpm.toFixed(1), beat: +beat.toFixed(3), firstBeat: +ph.toFixed(2), bars: grid.filter((_, i) => i % 4 === 0), hits };
  return { ...out, grid, env, zcr, n };
}
// sections: each bar's loudness (dB) and colour, a boundary where either jumps, then names from loudness and repeats
export function sections(a) {
  const barLen = a.beat * 4, starts = a.grid.filter((_, i) => i % 4 === 0), bars = [];
  for (const t of starts) { const i0 = Math.round(t * fps), i1 = Math.min(a.n, Math.round((t + barLen) * fps)); if (i1 - i0 < fps * barLen * 0.5) continue; let e = 0, z = 0; for (let i = i0; i < i1; i++) { e += a.env[i]; z += a.zcr[i] } bars.push({ t, db: 20 / Math.LN10 * e / (i1 - i0), z: z / (i1 - i0) }) }
  if (!bars.length) return { bars, list: [] };
  const segs = [{ from: 0 }]; for (let b = 1; b < bars.length; b++) { const jump = Math.abs(bars[b].db - bars[b - 1].db) > 6 || Math.abs(bars[b].z - bars[b - 1].z) > 0.35 * Math.max(bars[b].z, bars[b - 1].z, 1e-3); if (jump && b - segs.at(-1).from >= 2) segs.push({ from: b }) }
  const list = segs.map((s, k) => { const to = k + 1 < segs.length ? segs[k + 1].from : bars.length, bb = bars.slice(s.from, to); return { start: +(s.from ? bb[0].t : 0).toFixed(2), end: +(k + 1 < segs.length ? bars[to].t : a.seconds).toFixed(2), db: +(bb.reduce((x, y) => x + y.db, 0) / bb.length).toFixed(1) } });
  const lo = Math.min(...list.map(s => s.db)), hi = Math.max(...list.map(s => s.db)), loud = s => hi - lo > 6 && s.db > (lo + hi) / 2, nLoud = list.filter(loud).length;
  list.forEach((s, k) => { s.label = loud(s) ? (nLoud >= 2 ? 'chorus' : 'drop') : k === 0 && list.length > 1 ? 'intro' : k === list.length - 1 && list.length > 2 ? 'outro' : 'verse' });
  return { bars, list };
}
const spark = v => { const lo = Math.min(...v), hi = Math.max(...v), c = ' .:-=+*#'; return v.map(x => c[Math.round((x - lo) / (hi - lo || 1) * (c.length - 1))]).join('') };
// how much a clip moves: the mean change between frames, small and grey
function motion(f) { const r = spawnSync('ffmpeg', ['-hide_banner', '-i', f, '-vf', 'scale=64:36,format=gray,tblend=all_mode=difference,signalstats,metadata=print:key=lavfi.signalstats.YAVG', '-f', 'null', '-'], { encoding: 'utf8' }); const v = [...(r.stderr || '').matchAll(/YAVG=([\d.]+)/g)].map(m => Number(m[1])); return v.length ? v.reduce((a, b) => a + b) / v.length : 0 }
const durOf = f => Number(spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { encoding: 'utf8' }).stdout) || 0;
function cut() {
  const [song, dir] = args.slice(1).filter((x, i, l) => !x.startsWith('--') && !(l[i - 1] || '').startsWith('--'));
  if (!song || !dir || !fs.existsSync(song) || !fs.existsSync(dir)) throw Error('node beats.mjs cut song.wav <clips folder> [--every 4] [--out cut.mp4]');
  const clips = fs.readdirSync(dir).filter(f => /\.(mp4|mov|mkv|webm)$/i.test(f)).sort(); if (!clips.length) throw Error(`No clips in ${dir}`);
  const a = analyse(song), every = Number(opt('every') || 4), out = opt('out') || 'cut.mp4', times = [0, ...a.grid.filter((_, i) => i % every === 0 && i).filter(t => t < a.seconds - 0.2)];
  const FR = 30, fr = t => Math.round(t * FR), pieces = times.map((t, k) => { const end = times[k + 1] ?? a.seconds, frames = Math.max(1, fr(end) - fr(t)), i0 = Math.round(t * fps), i1 = Math.max(i0 + 1, Math.round(end * fps)); let e = 0; for (let i = i0; i < i1 && i < a.n; i++) e += a.env[i]; return { t, len: frames / FR, frames, energy: e / (i1 - i0) } });
  const ranked = clips.map(f => ({ f, m: motion(path.join(dir, f)), d: durOf(path.join(dir, f)), used: 0 })).sort((x, y) => x.m - y.m), lo = Math.min(...pieces.map(p => p.energy)), hi = Math.max(...pieces.map(p => p.energy));
  // a piece's loudness between the quietest and the loudest picks the clip: quiet parts get the stillest clips, the loudest the most moving
  pieces.forEach(p => { p.clip = ranked[Math.round((hi > lo ? (p.energy - lo) / (hi - lo) : 0.5) * (ranked.length - 1))] });
  const work = out + '.parts'; fs.mkdirSync(work, { recursive: true }); const [W, H] = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', path.join(dir, ranked[0].f)], { encoding: 'utf8' }).stdout.trim().split(',');
  const list = pieces.map((p, k) => { const c = p.clip, from = c.d > p.len ? (c.used * p.len) % Math.max(0.01, c.d - p.len) : 0; c.used++; const f = path.join(work, String(k).padStart(3, '0') + '.mp4');
    const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-ss', from.toFixed(3), '-i', path.join(dir, c.f), '-vf', `scale=${W}:${H},fps=30,tpad=stop_mode=clone:stop_duration=${p.len},setpts=PTS-STARTPTS`, '-frames:v', String(p.frames), '-an', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', f]); if (r.status) throw Error('ffmpeg could not cut ' + c.f); return f });
  fs.writeFileSync(path.join(work, 'list.txt'), list.map(f => `file '${path.resolve(f).replace(/\\/g, '/').replace(/'/g, "'\\''")}'`).join('\n'));
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', path.join(work, 'list.txt'), '-i', song, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-t', a.seconds.toFixed(3), out], { encoding: 'utf8' }); if (r.status) throw Error('ffmpeg could not join the cut: ' + (r.stderr || '').trim().split('\n').pop());
  console.log(`${pieces.length} cuts every ${every} beats at ${a.bpm} bpm, ${a.seconds.toFixed(1)} s: ${path.resolve(out)}\n${pieces.map(p => `  ${p.t.toFixed(1)} s: ${p.clip.f}`).join('\n')}\nWatch it once: a cut on the beat that lands on the wrong action is still wrong (guides/edit.md)`);
}
// where the kick drum really falls against the grid (the grid is found in 23 ms steps): the middle distance, or null with too few kicks
export function kickShift(file, a) {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', file, '-ac', '1', '-af', 'lowpass=f=120,lowpass=f=120', '-ar', '2000', '-f', 'f32le', '-'], { maxBuffer: 1 << 30 }), n = Math.floor((r.stdout || '').length / 40), env = new Float32Array(n); // 5 ms steps
  for (let i = 0; i < n; i++) for (let k = 0; k < 10; k++) env[i] = Math.max(env[i], Math.abs(r.stdout.readFloatLE(i * 40 + k * 4)));
  const top = env.reduce((m, x) => Math.max(m, x), 0), gap = Math.round(0.6 * a.beat / 0.005), d = []; if (top < 0.02) return null;
  for (let i = 1, last = -gap; i < n - 1; i++) if (env[i] >= top / 2 && env[i] >= env[i - 1] && env[i] > env[i + 1] && i - last >= gap) { last = i; let s = i; while (s > 0 && env[s - 1] > env[i] * 0.3 && i - s < 12) s--; d.push(off(s * 0.005, a)); } // from the kick's start, not its peak
  d.sort((x, y) => x - y); return d.length >= 8 ? d[d.length >> 1] : null;
}
const off = (t, a) => { let x = (t - a.grid[0]) % a.beat; if (x < 0) x += a.beat; return x > a.beat / 2 ? x - a.beat : x }; // signed distance from the nearest beat
export function fitMusic(file, cuts) {
  const a = analyse(file), kick = kickShift(file, a), shift = kick != null && Math.abs(kick) < a.beat / 4 ? kick : 0; let best = null;
  for (let o = 0; o < a.beat; o += 0.005) { const errs = cuts.map(c => off(c + o - shift, a)), sum = errs.reduce((s, e) => s + Math.abs(e), 0); if (!best || sum < best.sum) best = { start: o, sum, errs } }
  return { bpm: a.bpm, beat: a.beat, seconds: a.seconds, kick, start: +best.start.toFixed(3), errs: best.errs };
}
const isMain = !!process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url));
if (isMain) {
  try {
    if (args[0] === 'cut') cut();
    else if (args[0] === 'fit') {
      const song = args[1], cuts = String(opt('cuts') || '').split(',').map(Number).filter(x => x >= 0 && isFinite(x)); if (!song || !fs.existsSync(song) || !cuts.length || !opt('cuts')) throw Error('node beats.mjs fit song.wav --cuts 3.2,7.5,11.9 (the seconds of the cuts and reveals)');
      const f = fitMusic(song, cuts); if (f.seconds < Math.max(...cuts) + f.start) throw Error(`the song is ${f.seconds.toFixed(1)} s, shorter than the film`);
      const on = f.errs.filter(e => Math.abs(e) <= 0.05).length; console.log(`${f.bpm} bpm${f.kick == null ? ', no clear kick drum to check the grid on: listen before trusting it' : `, grid checked on the kick (${Math.round(f.kick * 1000)} ms)`}\nStart the song ${f.start.toFixed(3)} s in (ffmpeg -ss ${f.start.toFixed(3)}), or that plus any whole number of beats (${f.beat} s)\n${cuts.map((c, i) => `  cut ${c} s: ${Math.round(f.errs[i] * 1000)} ms from a beat`).join('\n')}\n${on} of ${cuts.length} cuts land within 50 ms. ${on < cuts.length * 0.7 ? 'This song does not fit these cuts: try another tempo, or move the cuts that can move.' : ''}`.trim());
    }
    else {
      const file = args.find((x, i) => !x.startsWith('--') && !/^\d+$/.test(x) && !(args[i - 1] || '').match(/^--(hits|json)$/));
      if (!file || !fs.existsSync(file)) { console.error('node beats.mjs track.mp3 [--hits 8] [--json beats.json] [--sections]'); process.exit(1) }
      const a = analyse(file, +(opt('hits') || 8)), { env, zcr, n, ...out } = a, sec = flag('sections') ? sections(a) : null;
      if (opt('json')) fs.writeFileSync(opt('json'), JSON.stringify({ ...out, ...(sec ? { sections: sec.list, energy: sec.bars.map(b => ({ t: b.t, db: +b.db.toFixed(1) })) } : {}) }, null, 1));
      console.log(`${out.seconds} s, ${out.bpm} bpm, a beat every ${out.beat} s, first beat at ${out.firstBeat} s`);
      console.log('bars (cut here):', out.bars.slice(0, 24).join(' ') + (out.bars.length > 24 ? ' …' : ''));
      console.log('hits (put the big moves here):', out.hits.map(h => `${h.t}${h.strength >= 2 ? '!' : ''}`).join(' '));
      if (sec) { const L = sec.list; console.log(`${L.length} sections: ${L.map(s => `${s.label} ${s.start.toFixed(1)}`).join(', ')}`); console.log('energy per bar:', spark(sec.bars.map(b => b.db)));
        const peak = L.find(s => s.label === 'chorus') || L.find(s => s.label === 'drop'); if (peak) console.log(`${peak.label} at ${peak.start.toFixed(1)} s: land the film's peak here`) }
    }
  } catch (e) { if (e?.code) throw e; throw Error(String(e?.message || e).trim().split(/\r?\n/).map(s => s.replace(/\.$/, '')).join('; ')) }
}
