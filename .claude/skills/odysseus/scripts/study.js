// Measures a video the same way every time, so a reference and the maker's own version can be compared number by number.
// Needs ffmpeg; yt-dlp for links; whisper.cpp for the words (WHISPER_CLI and WHISPER_MODEL, or the usual install places).
import { label } from './drawtext.mjs';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawnSync } from 'child_process';

const run = (cmd, args, encoding = 'utf8') => spawnSync(cmd, args, { encoding, maxBuffer: 1 << 28, windowsHide: true });
const ff = args => run('ffmpeg', ['-hide_banner', ...args], 'buffer');

// a link: the video, its thumbnail and what the platform says about it (views, likes, title, description)
export function fetchLink(url, dir) {
  fs.mkdirSync(dir, { recursive: true });
  const r = run('yt-dlp', ['--js-runtimes', 'node', '-f', 'bv*[height<=1080]+ba/b', '--merge-output-format', 'mp4', '--write-thumbnail', '--convert-thumbnails', 'jpg', '--write-info-json', '--no-playlist', '-o', path.join(dir, 'source.%(ext)s'), url]);
  if (r.error) throw new Error('yt-dlp is not installed. Install it (pip install yt-dlp, or winget install yt-dlp) or download the video and study the file.');
  const files = fs.readdirSync(dir), v = files.find(f => /^source\.(mp4|mkv|webm|mov)$/.test(f));
  if (!v) throw new Error('yt-dlp could not download it (private, removed or needs a login?): ' + String(r.stderr).slice(-300));
  const j = files.includes('source.info.json') ? JSON.parse(fs.readFileSync(path.join(dir, 'source.info.json'), 'utf8')) : {};
  const t = files.find(f => /^source\.(jpg|png|webp)$/.test(f));
  return { video: path.join(dir, v), thumb: t ? path.join(dir, t) : null,
    info: { title: j.title, by: j.channel || j.uploader, views: j.view_count, likes: j.like_count, comments: j.comment_count, followers: j.channel_follower_count, date: j.upload_date, description: (j.description || '').slice(0, 600), tags: (j.tags || []).slice(0, 15) } };
}

function whisper() {
  const h = os.homedir(), cli = [process.env.WHISPER_CLI, process.env.HYPERFRAMES_WHISPER_PATH, path.join(h, 'tools/whisper-cpp/Release/whisper-cli.exe'), path.join(h, 'AppData/Local/whisper-cpp/Release/whisper-cli.exe'), '/usr/local/bin/whisper-cli', '/opt/homebrew/bin/whisper-cli'].find(p => p && fs.existsSync(p));
  const model = [process.env.WHISPER_MODEL, path.join(h, '.cache/hyperframes/whisper/models/ggml-small.en.bin'), path.join(h, '.cache/hyperframes/whisper/models/ggml-base.en.bin')].find(p => p && fs.existsSync(p));
  return cli && model ? { cli, model } : null;
}

// every number a copy has to hit, plus the shots, the words and where everything was saved
export function measure(video, out, { threshold = 0.3, frames = true, grids = false } = {}) {
  fs.mkdirSync(out, { recursive: true });
  const pj = JSON.parse(run('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,width,height,r_frame_rate:format=duration', '-of', 'json', video]).stdout || '{}');
  const seconds = +(pj.format || {}).duration; if (!seconds) throw new Error('ffprobe could not read ' + video);
  const vs = (pj.streams || []).find(s => s.codec_type === 'video') || {}, hasAudio = (pj.streams || []).some(s => s.codec_type === 'audio');
  const [fn, fd] = String(vs.r_frame_rate || '0/1').split('/').map(Number), fps = fd ? +(fn / fd).toFixed(2) : 0;

  // shots
  const cuts = findCuts(video, seconds, threshold), moves = findMoves(video, cuts);
  const edges = [0, ...cuts, seconds], shots = edges.slice(0, -1).map((s, i) => ({ n: i + 1, start: +s.toFixed(2), end: +edges[i + 1].toFixed(2) })).slice(0, 300);
  for (const s of shots) {
    const mid = String((s.start + s.end) / 2);
    if (frames) { s.frame = path.join(out, `shot-${String(s.n).padStart(3, '0')}.jpg`); ff(['-y', '-loglevel', 'error', '-ss', mid, '-i', video, '-frames:v', '1', '-vf', 'scale=480:-2', '-q:v', '4', s.frame]) }
    const px = ff(['-loglevel', 'error', '-ss', mid, '-i', video, '-frames:v', '1', '-vf', 'scale=1:1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']).stdout;
    s.colour = px.length >= 3 ? '#' + [...px.subarray(0, 3)].map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase() : null;
  }
  const cols = shots.map(s => s.colour).filter(Boolean).sort((x, y) => lum(x) - lum(y));
  const palette = [...new Set([0, 1, 2, 3, 4, 5].map(i => cols[Math.round(i * (cols.length - 1) / 5)]).filter(Boolean))];
  if (frames && shots.length) ff(['-y', '-loglevel', 'error', '-framerate', '1', '-i', path.join(out, 'shot-%03d.jpg'), '-vf', `scale=320:-2,pad=iw+6:ih+6:3:3:white,tile=6x${Math.ceil(shots.length / 6)}`, '-frames:v', '1', '-q:v', '4', path.join(out, 'sheet.jpg')]);
  // the strip: a frame every half second (every second past 90 s) with its time, so moves and captions show, not only cuts
  if (frames) { const step = seconds > 90 ? 1 : 0.5, n = Math.min(200, Math.ceil(seconds / step)), cols = 10; ff(['-y', '-loglevel', 'error', '-i', video, '-vf', `fps=${1 / step},scale=150:-2${label(`drawtext=text='%{pts\\:hms}':x=2:y=2:fontsize=13:fontcolor=yellow:box=1:boxcolor=black`)},tile=${cols}x${Math.ceil(n / cols)}`, '-frames:v', '1', '-q:v', '4', path.join(out, 'strip.jpg')]) }
  const lens = shots.map(s => s.end - s.start);

  // sound: loudness, pauses, every word with its time
  let lufs = null, silences = 0, words = [], music = false, transcribed = false;
  if (hasAudio) {
    const e = ff(['-i', video, '-vn', '-af', 'ebur128=framelog=quiet', '-f', 'null', '-']).stderr.toString(), m = [...e.matchAll(/I:\s+(-?[\d.]+) LUFS/g)].pop();
    lufs = m ? +m[1] : null;
    silences = [...ff(['-i', video, '-vn', '-af', 'silencedetect=n=-35dB:d=0.35', '-f', 'null', '-']).stderr.toString().matchAll(/silence_end/g)].length;
    const w = whisper();
    if (w) {
      const base = path.join(out, 'words'), wav = base + '.wav';
      ff(['-y', '-loglevel', 'error', '-i', video, '-vn', '-ar', '16000', '-ac', '1', wav]);
      run(w.cli, ['-m', w.model, '-f', wav, '-ml', '1', '-sow', '-oj', '-of', base]);
      fs.rmSync(wav, { force: true });
      if (fs.existsSync(base + '.json')) {
        transcribed = true;
        const raw = JSON.parse(fs.readFileSync(base + '.json', 'utf8')).transcription || [];
        music = raw.some(t => /\[(music|♪)|♪/i.test(t.text));
        words = raw.map(t => ({ w: t.text.trim(), a: t.offsets.from / 1000, b: t.offsets.to / 1000 })).filter(t => t.w && !/^[\[(].*[\])]$|^♪/.test(t.w));
      }
    }
  }
  for (const s of shots) s.said = words.filter(w => w.a >= s.start && w.a < s.end).map(w => w.w).join(' ');

  // frame by frame: brightness, colour and change of every frame, the edits they show, the sound hits, the words on screen
  const F = frameStats(video), ev = editEvents(F, cuts), snd = hasAudio ? soundHits(video, words, cuts) : { hits: [], bed: null };
  const ocr = frames && ok('tesseract');
  for (const s of shots) {
    const in_ = F.filter(f => f.t >= s.start && f.t < s.end), avg = k => in_.length ? Math.round(in_.reduce((a, f) => a + f[k], 0) / in_.length * 10) / 10 : null;
    s.bright = avg('y'); s.sat = avg('sat'); s.motion = in_.length ? +(in_.reduce((a, f) => a + f.s, 0) / in_.length).toFixed(3) : null;
    s.hits = snd.hits.filter(h => h.t >= s.start && h.t < s.end).length;
    s.text = ocr && s.frame ? run('tesseract', [s.frame, '-', '--psm', '6']).stdout.split('\n').map(x => x.trim()).filter(x => /[a-z]{2}/i.test(x)).join(' / ').slice(0, 80) : '';
  }
  if (frames && grids) frameGrids(video, out, seconds, fps);
  const lines = [];   // the script back, one line per sentence or pause
  for (const w of words) { const L = lines.at(-1); if (!L || /[.?!]$/.test(L.text) || w.a - L.end > 0.6) lines.push({ t: w.a, text: w.w, end: w.b }); else { L.text += ' ' + w.w; L.end = w.b } }
  const spec = {
    seconds: +seconds.toFixed(2), width: vs.width, height: vs.height, aspect: vs.height ? +(vs.width / vs.height).toFixed(3) : null, fps,
    shots: shots.length, cuts_per_min: +(cuts.length / seconds * 60).toFixed(1), avg_shot: +(seconds / Math.max(1, shots.length)).toFixed(2),
    shortest: +Math.min(...lens).toFixed(2), longest: +Math.max(...lens).toFixed(2), flash_cuts: lens.filter(x => x < 0.3).length, moves: moves.length, moves_per_min: +(moves.length / seconds * 60).toFixed(1), framing_per_min: +((cuts.length + moves.length) / seconds * 60).toFixed(1), move_times: moves, cut_times: cuts.map(t => +t.toFixed(2)), palette,
    audio: hasAudio, lufs, pauses: silences, music_heard: music, transcribed,
    words: transcribed ? words.length : null, wpm: transcribed ? Math.round(words.length / seconds * 60) : null,
    hook_words_3s: transcribed ? words.filter(w => w.a < 3).length : null, hook: transcribed ? words.filter(w => w.a < 3).map(w => w.w).join(' ') : null,
    first_cut: shots[1] ? shots[1].start : null,
    flashes: ev.flashes.length, dips: ev.dips.length, fast_moves: ev.whips.length,
    hits: snd.hits.length, hits_per_min: +(snd.hits.length / seconds * 60).toFixed(1), hits_on_cuts: snd.hits.filter(h => h.onCut).length, bed_db: snd.bed,
    ...energy(F, [...cuts, ...moves, ...ev.whips.map(w => w.t), ...ev.flashes, ...ev.dips.map(x => x.t), ...snd.hits.map(h => h.t)], seconds), voice_range_db: snd.voiceRange ?? null,
  };
  const events = [...cuts.map(t => [t, 'cut']), ...moves.map(t => [t, 'camera move']), ...ev.whips.map(w => [w.t, `fast move or whip (${w.len} frames)`]),
    ...ev.flashes.map(t => [t, 'flash']), ...ev.dips.map(x => [x.t, 'dip to ' + x.to]), ...snd.hits.map(h => [h.t, `sound hit ${h.db} dB${h.onCut ? ', on the cut' : ''}`]),
    ...lines.map(l => [l.t, `says: "${l.text}"`])].sort((p, q) => p[0] - q[0]).map(([t, what]) => ({ t: +t.toFixed(2), what }));
  return { spec, shots, lines, events, frames: F };
}
const ok = c => !run(c, ['--version']).error;

// energy, not structure: how much the picture moves, how often something new happens, and the longest stretch where nothing does
export function energy(F, news, seconds) {
  const motion = F.length ? +(F.reduce((a, f) => a + Math.min(f.s, 0.3), 0) / F.length).toFixed(4) : null;   // cuts capped so they do not count as motion
  const t = [0, ...news.filter(x => x > 0 && x < seconds).sort((a, b) => a - b), seconds];
  return { motion, new_per_10s: +((t.length - 2) / seconds * 10).toFixed(1), longest_still: +Math.max(...t.slice(1).map((x, i) => x - t[i])).toFixed(2) };
}

// every frame: brightness (YAVG), colour strength (SATAVG) and change from the frame before (scene score)
export function frameStats(video) {
  const txt = ff(['-i', video, '-vf', "scale=160:-2,signalstats,select='gte(scene,0)',metadata=print", '-an', '-f', 'null', '-']).stderr.toString();
  const F = []; let cur = null;
  for (const line of txt.split(/\r?\n/)) {
    let m;
    if ((m = line.match(/pts_time:([\d.]+)/))) F.push(cur = { t: +m[1], y: 0, sat: 0, s: 0 });
    else if (cur && (m = line.match(/lavfi\.(signalstats\.YAVG|signalstats\.SATAVG|scene_score)=([\d.]+)/))) cur[m[1] === 'scene_score' ? 's' : m[1].endsWith('YAVG') ? 'y' : 'sat'] = +m[2];
  }
  return F;
}
// edits the frames show: flashes (a frame or three much brighter), dips to black or white, fast moves and whips (3+ frames of big change, not a cut)
export function editEvents(F, cuts) {
  const flashes = [], dips = [], whips = [];
  F.forEach((f, i) => {
    const around = [...F.slice(Math.max(0, i - 6), Math.max(0, i - 2)), ...F.slice(i + 3, i + 7)].map(x => x.y).sort((a, b) => a - b), med = around[around.length >> 1];
    if (med != null && f.y - med > 45 && (!flashes.length || f.t - flashes.at(-1) > 0.3)) flashes.push(f.t);
    const dark = f.y <= 20, light = f.y >= 230, prev = F[i - 1];
    if ((dark || light) && !(prev && ((dark && prev.y <= 20) || (light && prev.y >= 230)))) dips.push({ t: f.t, to: dark ? 'black' : 'white' });
  });
  for (let i = 0; i < F.length;) {
    let j = i; while (j < F.length && F[j].s >= 0.035) j++;
    if (j - i >= 3 && !cuts.some(c => c > F[i].t - 0.3 && c < F[j - 1].t + 0.3)) whips.push({ t: F[i].t, len: j - i });
    i = Math.max(j, i + 1);
  }
  return { flashes, dips, whips };
}
// sound hits: the loudness of every 50 ms; a jump of 9 dB or more that is not a word starting is an effect or an accent
export function soundHits(video, words, cuts) {
  const levels = pre => {
    const txt = ff(['-i', video, '-vn', '-af', `aresample=16000,${pre}asetnsamples=n=800:p=0,astats=metadata=1:reset=1,ametadata=print:key=lavfi.astats.Overall.RMS_level`, '-f', 'null', '-']).stderr.toString();
    const R = []; let t = null;
    for (const line of txt.split(/\r?\n/)) { let m; if ((m = line.match(/pts_time:([\d.]+)/))) t = +m[1]; else if (t != null && (m = line.match(/RMS_level=(-?[\d.]+|-inf)/))) R.push({ t, db: m[1] === '-inf' ? -120 : +m[1] }) }
    return R;
  };
  // voice has little above 4 kHz; whooshes, impacts and risers are broadband. Measured: voice peaks sit 29-46 dB down there, effects 1-15 dB.
  const R = levels(''), H = levels('highpass=f=4000,highpass=f=4000,');
  const hits = [];
  R.forEach((r, i) => {
    const before = Math.min(...R.slice(Math.max(0, i - 4), i).map(x => x.db)), h = H[i]?.db ?? -120, hBefore = Math.min(...H.slice(Math.max(0, i - 4), i).map(x => x.db));
    if (i < 4 || r.db < -22 || r.db - before < 9 || r.db < (R[i + 1]?.db ?? -120) - 1) return;
    if (h - r.db < -15 || h - hBefore < 12) return;   // not broadband: a voice onset (quiet broadband blips under -22 dB are breaths and s sounds)
    // shortcut: thresholds tuned on two videos (Zack goalie 7 hits, a voice-only short 0); retune if a music-heavy reference reads wrong
    if (words.some(w => Math.abs(w.a - r.t) < 0.12)) return;   // the voice starting a word
    if (r.db - before < 14 && words.some(w => r.t > w.a && r.t < w.b)) return;   // a stressed syllable, not an effect
    if (hits.length && r.t - hits.at(-1).t < 0.25) return;
    hits.push({ t: r.t, db: Math.round(r.db), onCut: cuts.some(c => Math.abs(c - r.t) < 0.15) });
  });
  const gaps = R.filter(r => !words.some(w => r.t >= w.a - 0.1 && r.t <= w.b + 0.1)).map(r => r.db).sort((a, b) => a - b);
  const bed = words.length && gaps.length > 10 ? Math.round(gaps[gaps.length >> 1]) : null;   // what plays between the words: music or room, in dB
  // how much the voice rises and falls: loud-to-quiet spread (90th minus 10th percentile, dB) inside the words. Flat, slowed reads score low.
  const said = R.filter(r => words.some(w => r.t >= w.a && r.t <= w.b) && r.db > -50).map(r => r.db).sort((a, b) => a - b);
  const voiceRange = said.length > 20 ? Math.round(said[Math.floor(said.length * 0.9)] - said[Math.floor(said.length * 0.1)]) : null;
  return { hits, bed, voiceRange };
}
// a grid of every frame with its time (every 2nd, 3rd... frame past 1800 frames), 48 to a page: frames/grid-001.jpg
export function frameGrids(video, out, seconds, fps) {
  const dir = path.join(out, 'frames'); fs.mkdirSync(dir, { recursive: true });
  const step = Math.max(1, Math.ceil(seconds * (fps || 30) / 1800)), sel = step > 1 ? `select='not(mod(n\\,${step}))',` : '';
  ff(['-y', '-loglevel', 'error', '-i', video, '-vf', `${sel}scale=180:-2${label(`drawtext=text='%{pts\\:hms}':x=2:y=2:fontsize=12:fontcolor=yellow:box=1:boxcolor=black`)},tile=8x6`, '-q:v', '5', path.join(dir, 'grid-%03d.jpg')]);
  return { dir, step, pages: fs.readdirSync(dir).filter(f => f.startsWith('grid-')).length };
}
// A cut is a frame whose change score spikes above its neighbours. A fixed threshold misses cuts between shots that share
// a look (3D cartoons, one palette): there a cut scores 0.1 while a hard cut between different looks scores 0.4 or more.
export function findCuts(video, seconds, threshold = 0.3) {
  const txt = ff(['-i', video, '-vf', "scale=320:-2,select='gte(scene,0)',metadata=print:key=lavfi.scene_score", '-an', '-f', 'null', '-']).stderr.toString();
  const F = [...txt.matchAll(/pts_time:([\d.]+)[\s\S]*?scene_score=([\d.]+)/g)].map(m => ({ t: +m[1], s: +m[2] }));
  return spikes(F, threshold).filter(t => t > 0.2 && t < seconds - 0.2);
}
// Framing that changes without a cut: the camera moves (zoom, dolly, whip). Frames half a second apart compared; a big change
// away from any cut is a move. Some formats change framing almost only this way.
export function findMoves(video, cuts) {
  const txt = ff(['-i', video, '-vf', "fps=2,scale=160:-2,select='gte(scene,0)',metadata=print:key=lavfi.scene_score", '-an', '-f', 'null', '-']).stderr.toString();
  const F = [...txt.matchAll(/pts_time:([\d.]+)[\s\S]*?scene_score=([\d.]+)/g)].map(m => ({ t: +m[1], s: +m[2] }));
  return F.filter(f => f.s >= 0.08 && !cuts.some(c => Math.abs(c - f.t) < 0.6)).map(f => f.t).filter((t, i, A) => !i || t - A[i - 1] > 0.6);
}
export function spikes(F, threshold = 0.3) {
  const out = [];
  F.forEach((f, i) => {
    const near = F.slice(Math.max(0, i - 6), i + 7).filter((_, j) => j !== Math.min(i, 6)).map(x => x.s).sort((a, b) => a - b), med = near[near.length >> 1] || 0;
    const peak = f.s >= (F[i - 1] || f).s && f.s >= (F[i + 1] || f).s;
    if (f.s >= threshold || (peak && f.s >= 0.07 && f.s >= med * 4 + 0.03)) if (!out.length || f.t - out.at(-1) >= 0.4) out.push(f.t);
  });
  return out;
}
const lum = h => { const n = parseInt(h.slice(1), 16); return 0.3 * (n >> 16) + 0.59 * (n >> 8 & 255) + 0.11 * (n & 255) };

// how close the maker's video is to the reference, number by number. Tolerances: what a viewer notices.
export function compare(ref, mine) {
  const rgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255] }, dist = (p, q) => Math.hypot(...rgb(p).map((v, i) => v - rgb(q)[i]));
  const near = (r, m, tol) => r == null || m == null ? null : Math.abs(m - r) <= Math.abs(r) * tol;
  const pal = ref.palette.length && mine.palette.length ? Math.round(ref.palette.reduce((s, c) => s + Math.min(...mine.palette.map(m => dist(c, m))), 0) / ref.palette.length) : null;
  const rows = [
    ['length (s)', ref.seconds, mine.seconds, near(ref.seconds, mine.seconds, 0.15)],
    ['shape (width / height)', ref.aspect, mine.aspect, ref.aspect && mine.aspect ? Math.abs(ref.aspect - mine.aspect) < 0.03 : null],
    ['average shot (s)', ref.avg_shot, mine.avg_shot, near(ref.avg_shot, mine.avg_shot, 0.25)],
    ['cuts a minute', ref.cuts_per_min, mine.cuts_per_min, near(ref.cuts_per_min, mine.cuts_per_min, 0.25)],
    ['camera moves a minute', ref.moves_per_min, mine.moves_per_min, near(ref.moves_per_min, mine.moves_per_min, 0.35)],
    ['framing changes a minute (cuts + moves)', ref.framing_per_min, mine.framing_per_min, near(ref.framing_per_min, mine.framing_per_min, 0.25)],
    ['first cut at (s)', ref.first_cut, mine.first_cut, ref.first_cut == null || mine.first_cut == null ? null : Math.abs(ref.first_cut - mine.first_cut) <= Math.max(0.5, ref.first_cut * 0.3)],
    ['words a minute', ref.wpm, mine.wpm, near(ref.wpm, mine.wpm, 0.12)],
    ['words in the first 3 s', ref.hook_words_3s, mine.hook_words_3s, ref.hook_words_3s == null || mine.hook_words_3s == null ? null : mine.hook_words_3s >= ref.hook_words_3s * 0.7],
    ['loudness (LUFS)', ref.lufs, mine.lufs, ref.lufs == null || mine.lufs == null ? null : Math.abs(ref.lufs - mine.lufs) <= 2],
    ['music under the voice', ref.music_heard, mine.music_heard, ref.transcribed && mine.transcribed ? ref.music_heard === mine.music_heard : null],
    ['sound hits a minute', ref.hits_per_min, mine.hits_per_min, ref.hits_per_min == null || mine.hits_per_min == null ? null : Math.abs(mine.hits_per_min - ref.hits_per_min) <= Math.max(3, ref.hits_per_min * 0.35)],
    ['flashes and dips', ref.flashes == null ? null : ref.flashes + ref.dips, mine.flashes == null ? null : mine.flashes + mine.dips, ref.flashes == null || mine.flashes == null ? null : Math.abs(ref.flashes + ref.dips - mine.flashes - mine.dips) <= Math.max(2, (ref.flashes + ref.dips) * 0.5)],
    ['picture motion (average change a frame)', ref.motion, mine.motion, ref.motion == null || mine.motion == null ? null : mine.motion >= ref.motion * 0.85],
    ['something new every 10 s (cut, move, whip, flash, hit)', ref.new_per_10s, mine.new_per_10s, ref.new_per_10s == null || mine.new_per_10s == null ? null : mine.new_per_10s >= ref.new_per_10s * 0.85],
    ['longest stretch with nothing new (s)', ref.longest_still, mine.longest_still, ref.longest_still == null || mine.longest_still == null ? null : mine.longest_still <= ref.longest_still * 1.3 + 0.5],
    ['voice rise and fall (dB)', ref.voice_range_db, mine.voice_range_db, ref.voice_range_db == null || mine.voice_range_db == null ? null : mine.voice_range_db >= ref.voice_range_db - 3],
    ['palette distance (0 = same)', 0, pal, pal == null ? null : pal <= 60],
  ];
  return { rows, pass: rows.every(r => r[3] !== false) };
}

// the maker's own verdict words, turned into checks that fail the next build: "too slow, boring, ugly model" becomes numbers.
// Each check is stricter than compare's tolerance, in the direction the maker complained about.
export const VERDICTS = [
  [/slow|drag|long-winded|sleepy/i, 'slow', [['words a minute', 'wpm', (r, m) => m >= r * 0.97], ['something new every 10 s', 'new_per_10s', (r, m) => m >= r], ['longest stretch with nothing new (s)', 'longest_still', (r, m) => m <= r]]],
  [/boring|dull|flat energy|nothing happens|static/i, 'boring', [['picture motion', 'motion', (r, m) => m >= r], ['something new every 10 s', 'new_per_10s', (r, m) => m >= r], ['sound hits a minute', 'hits_per_min', (r, m) => m >= r * 0.8]]],
  [/monotone|robotic|flat voice|lifeless/i, 'flat voice', [['voice rise and fall (dB)', 'voice_range_db', (r, m) => m >= r]]],
  [/no sound|no sfx|no effects|silent|quiet/i, 'no effects', [['sound hits a minute', 'hits_per_min', (r, m) => m >= r * 0.8]]],
  [/too fast|rushed|too many words|overload/i, 'too fast', [['words a minute', 'wpm', (r, m) => m <= r * 1.05]]],
  [/ugly|cheap|look|model|uncanny|amateur/i, 'ugly', [['look approved by the maker (brain.mjs look)', 'look_ok', (r, m) => m === true]]],
];
export function verdictKeys(text) { return VERDICTS.filter(([re]) => re.test(text)).map(v => v[1]) }
export function verdictRows(ref, mine, keys) {
  const rows = [];
  for (const [, key, checks] of VERDICTS) if (keys.includes(key)) for (const [label, k, ok] of checks)
    rows.push([`your verdict "${key}": ${label}`, ref[k] ?? (k === 'look_ok' ? 'yes' : null), mine[k], k === 'look_ok' ? mine[k] === true : ref[k] == null || mine[k] == null ? null : ok(ref[k], mine[k])]);
  return rows;
}
