#!/usr/bin/env node
// Sung lyrics timed to the voice: the true lyric words lined up with what a recogniser heard in the vocal, so the captions say the real
// words at the moment they are sung. guides/captions.md, "Sung lyrics".
//   node scripts/lyrics.mjs time lyrics.txt (--words heard.json | --song song.wav) [--out lyrics.ass] [--srt lyrics.srt] [--whisper exe] [--model ggml.bin]
//       heard.json: whisper.cpp's word JSON (transcript.mjs writes one). With --song, whisper.cpp listens here; split the vocal first
//       (music.mjs stems song.wav) so the drums are not heard as words. Lines in [brackets] (sections) are left out.
//       Each lyric word heard (a near spelling counts: "son" for "sun") takes the time it was heard; the rest are spread between their
//       heard neighbours; a line with nothing heard is named, its times guessed. The .ass carries a karaoke beat per word (\k).
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const opts = list => { const o = { _: [] }; for (let i = 0; i < list.length; i++) { const k = list[i]; if (!k.startsWith('--')) { o._.push(k); continue } const v = list[++i]; if (v === undefined) throw Error(`${k} needs a value after it`); o[k.slice(2)] = v } return o };
const norm = s => s.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]/g, '');
const lev = (a, b) => { const d = Array.from({ length: b.length + 1 }, (_, k) => k); for (let x = 1; x <= a.length; x++) { let p = d[0]; d[0] = x; for (let y = 1; y <= b.length; y++) { const t = d[y]; d[y] = Math.min(d[y] + 1, d[y - 1] + 1, p + (a[x - 1] === b[y - 1] ? 0 : 1)); p = t } } return d[b.length] };
const same = (a, b) => a === b || (Math.min(a.length, b.length) >= 3 && lev(a, b) <= 1);
const toS = t => { const m = String(t).match(/(\d+):(\d\d):(\d\d)[.,](\d+)/); return m ? +m[1] * 3600 + +m[2] * 60 + +m[3] + +('0.' + m[4]) : 0 };
// the words heard, from whisper.cpp's JSON (-ml 1 -sow -oj): one entry per word with from and to
export function heardWords(J) { return (J.transcription || []).flatMap(x => { const w = String(x.text || '').trim(); return norm(w) ? [{ w: norm(w), s: toS(x.timestamps?.from), e: toS(x.timestamps?.to) }] : [] }) }
// the lyric words aligned to the heard words in order (longest common run, near spellings count), then the unheard ones spread between neighbours
export function align(lines, H) {
  const L = lines.flatMap((l, li) => l.split(/\s+/).filter(w => norm(w)).map(w => ({ word: w, w: norm(w), line: li })));
  const n = L.length, m = H.length, T = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) T[i][j] = same(L[i].w, H[j].w) ? T[i + 1][j + 1] + 1 : Math.max(T[i + 1][j], T[i][j + 1]);
  for (let i = 0, j = 0; i < n && j < m;) { if (same(L[i].w, H[j].w)) { L[i].s = H[j].s; L[i].e = H[j].e; L[i].heard = true; i++; j++ } else if (T[i + 1][j] >= T[i][j + 1]) i++; else j++ }
  const avg = (() => { const d = L.filter(x => x.heard).map(x => x.e - x.s); return d.length ? Math.max(0.15, d.reduce((a, b) => a + b) / d.length) : 0.4 })();
  for (let i = 0; i < n;) {
    if (L[i].heard) { i++; continue }
    let k = i; while (k < n && !L[k].heard) k++;
    const prev = i ? L[i - 1].e : 0, next = k < n ? L[k].s : null, cnt = k - i;
    // a gap between heard words is shared out; past the last heard word each takes the usual length, a new line after a short breath
    const lead = !i && next !== null, step = lead ? avg : next !== null ? (next - prev) / (cnt + 1) : avg;
    for (let q = 0; q < cnt; q++) { const x = L[i + q], nl = next === null && x.line !== (i + q ? L[i + q - 1].line : -1) ? 0.5 : 0; x.s = +(lead ? Math.max(0, next - avg * (cnt - q)) : next !== null ? prev + step * (q + 1) - step / 2 : (i + q ? L[i + q - 1].e : 0) + nl).toFixed(3); x.e = +(x.s + Math.min(step, avg)).toFixed(3) }
    i = k;
  }
  return L;
}
const ass = t => { const c = Math.round(t * 100); return `${Math.floor(c / 360000)}:${String(Math.floor(c / 6000) % 60).padStart(2, '0')}:${String(Math.floor(c / 100) % 60).padStart(2, '0')}.${String(c % 100).padStart(2, '0')}` };
const srt = t => { const ms = Math.round(t * 1000); return `${String(Math.floor(ms / 3600000)).padStart(2, '0')}:${String(Math.floor(ms / 60000) % 60).padStart(2, '0')}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}` };

function listen(song, o) {
  const has = c => spawnSync(process.platform === 'win32' ? 'where' : 'which', [c], { encoding: 'utf8' }).status === 0;
  const whisper = o.whisper || process.env.ODYSSEUS_WHISPER || process.env.HYPERFRAMES_WHISPER_PATH || (has('whisper-cli') ? 'whisper-cli' : null);
  if (!whisper || (whisper !== 'whisper-cli' && !fs.existsSync(whisper))) throw Error('No words to time against: give --words heard.json, or install whisper.cpp (free, local) and give --whisper or set ODYSSEUS_WHISPER. Ask the maker before installing anything');
  const dirs = [path.join(os.homedir(), '.cache', 'hyperframes', 'whisper', 'models'), path.dirname(whisper), path.join(path.dirname(whisper), 'models')];
  const model = o.model || dirs.filter(fs.existsSync).flatMap(d => fs.readdirSync(d).filter(f => /^ggml-.*\.bin$/.test(f)).map(f => path.join(d, f))).sort((a, b) => fs.statSync(b).size - fs.statSync(a).size)[0];
  if (!model || !fs.existsSync(model)) throw Error('No whisper model (ggml-*.bin): download one into ~/.cache/hyperframes/whisper/models or give --model. Ask the maker before downloading');
  const base = song + '.lyrics', wav = base + '.wav';
  if (spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', song, '-vn', '-ac', '1', '-ar', '16000', wav]).status) throw Error('ffmpeg could not read ' + song);
  const w = spawnSync(whisper, ['-m', model, '-f', wav, '-ml', '1', '-sow', '-oj', '-of', base, '-np'], { encoding: 'utf8', timeout: 900000 }); fs.rmSync(wav, { force: true });
  if (w.status || !fs.existsSync(base + '.json')) throw Error('whisper did not finish: ' + (w.stderr || w.stdout || '').trim().slice(-200));
  return base + '.json';
}
function time(o) {
  const lf = o._[1]; if (!lf || !fs.existsSync(lf)) throw Error('node scripts/lyrics.mjs time lyrics.txt (--words heard.json | --song song.wav) [--out lyrics.ass] [--srt lyrics.srt]');
  const lines = fs.readFileSync(lf, 'utf8').split(/\r?\n/).map(l => l.trim()).filter(l => l && !/^\[.*\]$/.test(l) && norm(l)); if (!lines.length) throw Error(`${lf} has no lyric lines`);
  const wf = o.words && fs.existsSync(o.words) ? o.words : o.song ? listen(o.song, o) : null;
  if (!wf) throw Error(o.words ? `${o.words} is missing: give whisper.cpp's word JSON, or --song song.wav to listen with whisper` : 'No words to time against: give --words heard.json or --song song.wav');
  const H = heardWords(JSON.parse(fs.readFileSync(wf, 'utf8'))); if (!H.length) throw Error(`No words were heard in ${wf}: split the vocal first (music.mjs stems) and listen again`);
  const L = align(lines, H), heard = L.filter(x => x.heard).length, warn = [];
  const rows = lines.map((text, li) => { const ws = L.filter(x => x.line === li); if (!ws.some(x => x.heard)) warn.push(`line ${li + 1} ("${text}"): nothing heard, its times are guessed; check it by ear`); return { text, ws, s: ws[0].s, e: ws.at(-1).e } });
  const out = o.out || lf.replace(/\.\w+$/, '') + '.ass';
  const head = '[Script Info]\nScriptType: v4.00+\nPlayResX: 1080\nPlayResY: 1920\n\n[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\nStyle: Lyric,Arial,72,&H0000FFFF,&H00FFFFFF,&H00000000,&H64000000,1,0,0,0,100,100,0,0,1,4,0,2,60,60,260,1\n\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n';
  fs.writeFileSync(out, head + rows.map(r => `Dialogue: 0,${ass(r.s)},${ass(Math.max(r.e, r.s + 0.5))},Lyric,,0,0,0,,${r.ws.map((x, k) => `{\\k${Math.max(1, Math.round(((r.ws[k + 1]?.s ?? x.e) - x.s) * 100))}}${x.word}`).join(' ')}`).join('\n') + '\n');
  if (o.srt) fs.writeFileSync(o.srt, rows.map((r, k) => `${k + 1}\n${srt(r.s)} --> ${srt(Math.max(r.e, r.s + 0.5))}\n${r.text}\n`).join('\n'));
  console.log([`${lines.length} lines, ${L.length} words: ${heard} heard, ${L.length - heard} timed by their neighbours`, ...warn, `${path.resolve(out)}${o.srt ? ` and ${path.resolve(o.srt)}` : ''}`, 'Check the timing on the film: node scripts/captime.mjs ' + path.basename(out) + ' film.mp4'].join('\n'));
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  try {
    const o = opts(process.argv.slice(2));
    if (o._[0] === 'time') time(o); else throw Error('Use time (node scripts/lyrics.mjs time lyrics.txt --words heard.json)');
  } catch (e) { if (e?.code) throw e; throw Error(String(e?.message || e).trim().split(/\r?\n/).map(s => s.replace(/\.$/, '')).join('; ')) }
}
