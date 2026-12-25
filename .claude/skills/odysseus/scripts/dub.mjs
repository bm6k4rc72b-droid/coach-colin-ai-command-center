#!/usr/bin/env node
// A finished video in another language, on the maker's own machine: each line voiced, fitted to the original's time, laid over the
// same music and effects, and put back on the film. Translate first (translate.mjs --sheet, then --check). guides/dub.md
//   node scripts/dub.mjs voice words.es.srt [--out folder] [--voices voices.json] [--only 4,7-9] [--takes 2] [--from words.srt]
//        one clip per line, every take kept; a line whose words and voice did not change is not voiced again. Writes review.html.
//        The voice: ODYSSEUS_VOICE_CMD, a JSON list with {text} or {textfile}, {out} and, if the model takes them, {lang} {voice} {ref}
//        {seconds} {seed} (any local voice model); without it, the computer's own voice for that language, if one is installed.
//   node scripts/dub.mjs pick <folder> 4=2 9=1           use take 2 for line 4 and take 1 for line 9
//   node scripts/dub.mjs join film.mp4 words.es.srt --clips folder (--bed bed.wav | --split yes | --over yes) [--positions original-dialogue.wav] [--keep yes] [--under 16] [--out film.es.mp4]
//        --bed: the film's music and effects without the voice (best: the mix you already have); --split: lift the voice out with Demucs;
//        --over: the original stays quietly underneath, news style. --keep: the original sound stays as a second track.
//        While a line is spoken the music is measured against the voice and lowered until it sits --under LU below it (16, the
//        maker's rule; a mix already there is left as it is; --under 0 switches the check off).
//   node scripts/dub.mjs cover film.mp4 (--box x,y,w,h | --ocr film.mp4.ocr.json [--band 0.55,0.95]) [--how blur|fill] [--colour 101010] [--out film.clean.mp4]
//        hides captions burned into the film, so the new language's can go on (captions.mjs). Box in shares of the frame, 0 to 1.
//   node scripts/dub.mjs batch jobs.csv                  film,srt,bed,voices,out on each row: every video and language in one go
//   node scripts/dub.mjs test
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const KNOWN = { voice: 'out voices only takes from lang', pick: '', join: 'clips bed split over keep out lang positions under', cover: 'box ocr band how colour out', batch: '', test: '' };
function opts(list, cmd) {
  const o = { _: [] }, ok = (KNOWN[cmd] ?? '').split(' ');
  for (let i = 0; i < list.length; i++) { const k = list[i]; if (!k.startsWith('--')) { o._.push(k); continue } if (!ok.includes(k.slice(2))) throw Error(`dub.mjs ${cmd} has no ${k}`); const v = list[++i]; if (v === undefined || v.startsWith('--')) throw Error(`${k} needs a value after it`); o[k.slice(2)] = v }
  return o;
}
const here = p => fileURLToPath(new URL(p, import.meta.url));
const need = (f, what) => { if (!f || !fs.existsSync(f)) throw Error(`${what}: ${f ? `no file at ${f}` : 'missing'}`); return f };
const yes = v => v !== undefined && !/^(no|false|0)$/i.test(v);
function ff(args, what) { const r = spawnSync('ffmpeg', ['-hide_banner', '-nostdin', '-y', ...args], { encoding: 'utf8', maxBuffer: 1 << 27 }); if (r.error) throw Error('This needs ffmpeg: install it and run again'); if (r.status) throw Error(`${what}: ${r.stderr.trim().split('\n').pop()}`); return r.stderr }
const probe = (f, entries, ...more) => (spawnSync('ffprobe', ['-v', 'error', ...more, '-show_entries', entries, '-of', 'csv=p=0', f], { encoding: 'utf8' }).stdout || '').trim();
const dur = f => Number(probe(f, 'format=duration')) || 0;
const lufs = f => Number((/I:\s*(-?[\d.]+) LUFS/.exec(ff(['-i', f, '-map', '0:a:0', '-af', 'ebur128', '-f', 'null', '-'], `Could not hear ${f}`).split('Summary:').pop()) || [])[1] ?? -70);
const level = f => { const t = ff(['-i', f, '-af', 'volumedetect', '-f', 'null', '-'], `Could not hear ${f}`); return { mean: Number((/mean_volume: (-?[\d.]+)/.exec(t) || [])[1] ?? -91), max: Number((/max_volume: (-?[\d.]+)/.exec(t) || [])[1] ?? -91) } };

const sec = t => { const m = t.trim().match(/(\d+):(\d+):(\d+)[,.](\d+)/); return m ? +m[1] * 3600 + +m[2] * 60 + +m[3] + +m[4] / 1000 : NaN };
export const parse = s => s.replace(/^\uFEFF/, '').replace(/\r/g, '').split(/\n\s*\n/).map(b => b.trim().split('\n')).filter(b => b.some(l => l.includes('-->'))).map(b => { const i = b.findIndex(l => l.includes('-->')), [a, z] = b[i].split('-->'); return { start: sec(a), end: sec(z), text: b.slice(i + 1).join(' ').trim() } });
const langOf = f => ((path.basename(f).match(/\.([a-z]{2,3}(?:-[A-Za-z]{2})?)\.srt$/i) || [])[1] || '').toLowerCase();
const ISO3 = { ar: 'ara', bn: 'ben', de: 'deu', en: 'eng', es: 'spa', fr: 'fra', hi: 'hin', id: 'ind', it: 'ita', ja: 'jpn', ko: 'kor', ms: 'msa', nl: 'nld', pl: 'pol', pt: 'por', ru: 'rus', ta: 'tam', th: 'tha', tr: 'tur', ur: 'urd', vi: 'vie', zh: 'zho' };
const num = i => String(i + 1).padStart(3, '0');
// "4,7-9" as line numbers from 0
export function lines(list, n) { const out = new Set(); for (const p of String(list).split(',')) { const m = /^\s*(\d+)(?:-(\d+))?\s*$/.exec(p); if (!m) throw Error(`"${p.trim()}" is not a line number or a range like 7-9`); for (let k = +m[1]; k <= +(m[2] || m[1]); k++) { if (k < 1 || k > n) throw Error(`There is no line ${k}: the file has ${n}`); out.add(k - 1) } } return out }

// a line may run on into the pause after it, up to just before the next line; it is sped up by 15% at most, and never slowed down
export const FAST = 1.15;
export function fit(cues, secs, end) {
  return cues.map((c, i) => { const room = Math.max(0.1, (i + 1 < cues.length ? cues[i + 1].start - 0.08 : Math.max(c.end, end ?? c.end)) - c.start), k = secs[i] / room; return { room, speed: Math.min(Math.max(1, k), FAST), over: k > FAST ? k : 0 } });
}
const tooLong = (c, i, f) => `line ${i + 1}: ${Math.round((f.over - 1) * 100)}% too long for its ${f.room.toFixed(1)} s; cut about ${Math.max(1, Math.ceil(c.text.split(/\s+/).length * (1 - FAST / f.over)))} of its words ("${c.text.slice(0, 50)}")`;

// who says which line: { "default": { "voice": "..." }, "Ana": { "voice": "...", "ref": "ana.wav", "consent": "Ana, by message, 2 May", "lines": "3,7-9" } }
export function cast(file, n) {
  const all = file ? JSON.parse(fs.readFileSync(need(file, '--voices'), 'utf8')) : {}, who = Array(n).fill(null), dir = file ? path.dirname(path.resolve(file)) : '.';
  for (const [name, v] of Object.entries(all)) {
    if (v.ref) { if (!String(v.consent || '').trim() || /^(no|false)$/i.test(String(v.consent))) throw Error(`${name} has a sample to copy ("ref") but no "consent". Ask that person, then write who said yes and when. Nobody's voice is copied without it`); v.ref = need(path.resolve(dir, v.ref), `${name}'s voice sample`) }
    if (name === 'default') continue; if (!v.lines) throw Error(`${name} needs "lines", like "3,7-9"`);
    for (const i of lines(v.lines, n)) { if (who[i]) throw Error(`Line ${i + 1} belongs to both ${who[i].name} and ${name}`); who[i] = { name, ...v } }
  }
  return who.map(w => w || { name: 'default', ...(all.default || {}) });
}

// the computer's own voice for a language, or null
function computerVoice(lang) {
  const two = lang.slice(0, 2);
  if (process.platform === 'win32') {
    const r = spawnSync('powershell', ['-NoProfile', '-Command', 'Add-Type -AssemblyName System.Speech; (New-Object System.Speech.Synthesis.SpeechSynthesizer).GetInstalledVoices() | ? Enabled | % { $_.VoiceInfo.Culture.Name + "|" + $_.VoiceInfo.Name }'], { encoding: 'utf8' });
    return (r.stdout || '').split(/\r?\n/).map(l => l.split('|')).find(([c]) => c.toLowerCase() === lang || c.slice(0, 2).toLowerCase() === two)?.[1] || null;
  }
  if (process.platform === 'darwin') return (spawnSync('say', ['-v', '?'], { encoding: 'utf8' }).stdout || '').split('\n').map(l => /^(.+?)\s+([a-z]{2,3})[_-]\w+\s+#/.exec(l)).find(m => m && m[2] === two)?.[1] || null;
  return spawnSync('espeak-ng', ['--version']).error ? null : two;
}
function computerSay(voice, textfile, out) {
  if (process.platform === 'win32') return spawnSync('powershell', ['-NoProfile', '-Command', 'Add-Type -AssemblyName System.Speech; $s = New-Object System.Speech.Synthesis.SpeechSynthesizer; $s.SelectVoice($env:ODY_V); $s.SetOutputToWaveFile($env:ODY_O); $s.Speak([IO.File]::ReadAllText($env:ODY_T)); $s.Dispose()'], { encoding: 'utf8', env: { ...process.env, ODY_V: voice, ODY_O: path.resolve(out), ODY_T: path.resolve(textfile) } });
  if (process.platform === 'darwin') return spawnSync('say', ['-v', voice, '-f', textfile, '-o', out, '--data-format=LEI16@22050'], { encoding: 'utf8' });
  return spawnSync('espeak-ng', ['-v', voice, '-f', textfile, '-w', out], { encoding: 'utf8' });
}
const readTakes = d => { const f = path.join(d, 'takes.json'); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : { lines: {} } };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function voice(o) {
  const srt = need(o._[0], 'The translated subtitles'), cues = parse(fs.readFileSync(srt, 'utf8')), lang = (o.lang || langOf(srt)).toLowerCase(), takes = Number(o.takes || 1);
  if (!cues.length) throw Error(`${srt} has no subtitle lines`); if (!lang) throw Error('Which language? Name the file words.es.srt, or add --lang es');
  if (!Number.isInteger(takes) || takes < 1 || takes > 9) throw Error('--takes is a whole number from 1 to 9');
  const blank = cues.flatMap((c, i) => !c.text || c.text.startsWith('[TRANSLATE]') ? [i + 1] : []); if (blank.length) throw Error(`Not translated yet: line ${blank.join(', ')}. Translate, then run translate.mjs --check`);
  const who = cast(o.voices, cues.length), only = o.only ? lines(o.only, cues.length) : null, master = o.from ? parse(fs.readFileSync(need(o.from, '--from'), 'utf8')) : null;
  const cmd = process.env.ODYSSEUS_VOICE_CMD ? JSON.parse(process.env.ODYSSEUS_VOICE_CMD) : null, own = cmd ? null : computerVoice(lang);
  if (cmd && !cmd.some(a => /\{text(file)?\}/.test(a)) || cmd && !cmd.some(a => a.includes('{out}'))) throw Error('ODYSSEUS_VOICE_CMD needs {text} or {textfile}, and {out}');
  const copied = who.find(w => w.ref); if (copied && !(cmd && cmd.some(a => a.includes('{ref}')))) throw Error(`${copied.name} has a voice sample, but ${cmd ? 'ODYSSEUS_VOICE_CMD has no {ref}' : 'the computer voice cannot copy a voice'}: set ODYSSEUS_VOICE_CMD to a local model that can (guides/dub.md)`);
  if (!cmd && !own) throw Error(`This computer has no ${lang} voice. Add one in the system's speech settings (free), set ODYSSEUS_VOICE_CMD to a local voice model, or use a voice tool (translate.mjs --dub); guides/dub.md, "Pick the voice"`);
  const dir = o.out || srt.replace(/\.srt$/i, '') + '.dub'; fs.mkdirSync(path.join(dir, 'takes'), { recursive: true });
  const book = readTakes(dir), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ody-dub-')); let made = 0, kept = 0; const rooms = fit(cues, cues.map(() => 0)).map(f => f.room);
  try {
    for (const [i, c] of cues.entries()) {
      const w = who[i], v = w.voice || own || '', id = createHash('sha1').update(JSON.stringify([c.text, v, w.ref || '', cmd || 'computer'])).digest('hex').slice(0, 12), was = book.lines[i + 1], cue = path.join(dir, `cue_${num(i)}.wav`);
      if (only ? !only.has(i) : was && was.id === id && fs.existsSync(cue)) { kept++; continue }
      const list = was && was.id === id ? was.takes : []; // the same words again: the new takes join the old ones
      for (let k = 0; k < takes; k++) {
        const n = 1 + Math.max(0, ...(was?.takes || []).map(t => t.n), ...list.map(t => t.n)), raw = path.join(tmp, 'raw.wav'), tf = path.join(tmp, 'say.txt'), file = `takes/cue_${num(i)}.t${n}.wav`; fs.rmSync(raw, { force: true }); fs.writeFileSync(tf, c.text);
        const val = { text: c.text, textfile: tf, out: raw, lang, voice: v, ref: w.ref || '', seconds: rooms[i].toFixed(2), seed: n };
        const r = cmd ? spawnSync(cmd[0], cmd.slice(1).map(a => String(a).replace(/\{(\w+)\}/g, (m, x) => val[x] ?? m)), { encoding: 'utf8', maxBuffer: 1 << 27 }) : computerSay(v, tf, raw);
        if (r.error) throw Error(`The voice program could not start: ${r.error.message}`); if (r.status || !fs.existsSync(raw)) throw Error(`No voice for line ${i + 1}: ${(r.stderr || r.stdout || 'the program wrote no file').trim().split('\n').pop()}`);
        // quiet before and after the words goes, so the line starts on its time
        const cut = 'silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.03'; ff(['-i', raw, '-af', `${cut},areverse,${cut},areverse`, '-ar', '48000', '-ac', '1', path.join(dir, file)], `Line ${i + 1}`);
        const s = dur(path.join(dir, file)), l = level(path.join(dir, file)), bad = s < 0.15 || l.max < -45 ? 'silent' : l.max > -0.05 ? 'clips' : ''; list.push({ n, file, seconds: +s.toFixed(2), bad });
      }
      // the take that fits with the least speeding up, a sound one first
      const best = [...list].sort((a, b) => (a.bad === 'silent') - (b.bad === 'silent') || (a.bad ? 1 : 0) - (b.bad ? 1 : 0) || Math.max(1, a.seconds / rooms[i]) - Math.max(1, b.seconds / rooms[i]) || b.n - a.n)[0];
      fs.copyFileSync(path.join(dir, best.file), cue); book.lines[i + 1] = { id, text: c.text, who: w.name, voice: v, takes: list, pick: best.n }; made++;
      fs.writeFileSync(path.join(dir, 'takes.json'), JSON.stringify(book, null, 1)); // kept as it goes: a stop halfway loses nothing
    }
  } finally { fs.rmSync(tmp, { recursive: true, force: true }) }
  for (const k of Object.keys(book.lines)) if (+k > cues.length) delete book.lines[k];
  book.lang = lang; book.engine = cmd ? path.basename(cmd[0]) : `computer voice (${own})`; fs.writeFileSync(path.join(dir, 'takes.json'), JSON.stringify(book, null, 1));
  const picked = cues.map((c, i) => { const b = book.lines[i + 1]; return b?.takes.find(t => t.n === b.pick) }), fits = fit(cues, picked.map(t => t?.seconds || 0)), miss = picked.flatMap((t, i) => t ? [] : [i + 1]);
  fs.writeFileSync(path.join(dir, 'review.html'), `<!doctype html><meta charset="utf-8"><title>Dub review</title><style>body{font:16px/1.5 system-ui;margin:2rem auto;max-width:1100px;padding:0 1rem;background:#fbfaf7;color:#1c1b19}td,th{padding:.6rem;border-bottom:1px solid #d9d5cb;text-align:left;vertical-align:top}table{border-collapse:collapse;width:100%}.no{color:#a3260f;font-weight:600}audio{height:32px;display:block}</style><h1>${esc(path.basename(srt))}</h1><p>Listen to each line. To use another take: <code>dub.mjs pick "${esc(dir)}" 4=2</code>. To say a line again: change its words, or add <code>--only 4</code>.</p><table><tr><th>Line</th><th>Who</th>${master ? '<th>Original</th>' : ''}<th>Says</th><th>Fit</th><th>Takes</th></tr>${cues.map((c, i) => { const b = book.lines[i + 1], f = fits[i]; return `<tr><td>${i + 1}<br>${c.start.toFixed(1)} s</td><td>${esc(who[i].name)}</td>${master ? `<td>${esc(master[i]?.text || '')}</td>` : ''}<td lang="${esc(lang)}" dir="auto">${esc(c.text)}</td><td${f.over ? ' class="no"' : ''}>${f.over ? 'too long' : f.speed > 1 ? `${Math.round((f.speed - 1) * 100)}% faster` : 'fits'}</td><td>${(b?.takes || []).map(t => `${t.n}${t.n === b.pick ? ' (used)' : ''}${t.bad ? ` <span class="no">${t.bad}</span>` : ''}<audio controls preload="none" src="${esc(t.file)}"></audio>`).join('')}</td></tr>` }).join('')}</table>`);
  console.log(`${made} line${made === 1 ? '' : 's'} voiced, ${kept} kept, by ${book.engine}. Listen: ${path.join(dir, 'review.html')}`);
  const fix = [...miss.map(i => `line ${i}: not voiced yet`), ...picked.flatMap((t, i) => t?.bad === 'silent' ? [`line ${i + 1}: the voice said nothing`] : []), ...fits.flatMap((f, i) => f.over ? [tooLong(cues[i], i, f)] : [])];
  if (fix.length) { console.log('Fix these, then run it again (only the changed lines are voiced):\n' + fix.map(x => '  ' + x).join('\n')); return 2 }
  console.log(`Next: node scripts/dub.mjs join film.mp4 ${srt} --clips ${dir} --bed <music and effects>`); return 0;
}

function pick(o) {
  const [dir, ...sets] = o._; need(dir && path.join(dir, 'takes.json'), 'The dub folder'); if (!sets.length) throw Error('Say which: dub.mjs pick <folder> 4=2');
  const book = readTakes(dir), todo = sets.map(s => { const m = /^(\d+)=(\d+)$/.exec(s), b = m && book.lines[m[1]], t = b && b.takes.find(x => x.n === +m[2]); if (!m) throw Error(`"${s}" is not line=take, like 4=2`); if (!t) throw Error(`Line ${m[1]} has no take ${m[2]}`); return [m[1], b, t] });
  for (const [i, b, t] of todo) { fs.copyFileSync(path.join(dir, t.file), path.join(dir, `cue_${num(i - 1)}.wav`)); b.pick = t.n; console.log(`line ${i}: take ${t.n}`) }
  fs.writeFileSync(path.join(dir, 'takes.json'), JSON.stringify(book, null, 1)); return 0;
}

// Match the channel energy ratio of the isolated original speech, never the music.
function positions(file, cues, filmEnd) {
  if (probe(need(file, '--positions'), 'stream=channels', '-select_streams', 'a:0') !== '2')
    throw Error('--positions needs a stereo dialogue track aligned with the film');
  return cues.map(({ start, end }, i) => {
    const seconds = Math.min(end, filmEnd) - start;
    const r = spawnSync('ffmpeg', ['-v', 'error', '-ss', String(start), '-i', file, '-t', String(seconds), '-map', '0:a:0', '-ar', '16000', '-f', 's16le', '-'], { maxBuffer: 1 << 26 });
    if (r.status !== 0 || r.stdout.length < Math.ceil(seconds * 16000 - 1e-6) * 4) throw Error('Need stereo dialogue through the end of line ' + (i + 1));
    let l = 0, rgt = 0;
    for (let j = 0; j < r.stdout.length; j += 4) {
      l += r.stdout.readInt16LE(j) ** 2;
      rgt += r.stdout.readInt16LE(j + 2) ** 2;
    }
    if ((l + rgt) / (r.stdout.length / 4) < 100) throw Error('No clear dialogue for line ' + (i + 1) + ': check the stereo track and times');
    return [l, rgt].map(x => Math.sqrt(x / (l + rgt)).toFixed(6));
  });
}

// How loud a sound is while someone speaks: the exact samples of those moments, read from raw sound (32-bit float, stereo, 48000 a second) and
// weighed here by the loudness standard (ITU-R BS.1770: two filters, 400 ms windows, the quiet ones left out). No ffmpeg filter picks the
// moments: aselect keeps or drops whole blocks, their length depends on how the threads ran, and in some 8.0 builds it keeps everything.
const RATE = 48000, FRAME = 8, LEAD = RATE / 5; // LEAD: 0.2 s read before each moment, so the filters have settled when it starts
const K1 = [1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585], K2 = [1, -2, 1, -1.99004745483398, 0.99007225036621];
export function loudAt(file, spans) {
  const fd = fs.openSync(file, 'r'), total = Math.floor(fs.fstatSync(fd).size / FRAME), step = RATE / 10, sums = []; let sum = 0, n = 0; // sums: the energy of each 100 ms, the moments one after another
  try {
    for (const [from, to] of spans) {
      const a = Math.max(0, Math.round(from * RATE)), b = Math.min(total, Math.round(to * RATE)), lead = Math.min(a, LEAD); if (b <= a) continue;
      const buf = Buffer.alloc((b - a + lead) * FRAME); fs.readSync(fd, buf, 0, buf.length, (a - lead) * FRAME); const x = new Float32Array(buf.buffer, buf.byteOffset, buf.length / 4), z = [[0, 0, 0, 0], [0, 0, 0, 0]];
      for (let i = 0; i < x.length / 2; i++) { let e = 0;
        for (let c = 0; c < 2; c++) { const s = z[c], v = x[i * 2 + c], p = K1[0] * v + s[0]; s[0] = K1[1] * v - K1[3] * p + s[1]; s[1] = K1[2] * v - K1[4] * p; const q = K2[0] * p + s[2]; s[2] = K2[1] * p - K2[3] * q + s[3]; s[3] = K2[2] * p - K2[4] * q; e += q * q }
        if (i < lead) continue; sum += e; if (++n === step) { sums.push(sum / step); sum = n = 0 } }
    }
  } finally { fs.closeSync(fd) }
  if (sums.length < 4) return null; // under 0.4 s in all: too little to weigh
  const L = e => e > 0 ? -0.691 + 10 * Math.log10(e) : -Infinity, mean = w => w.reduce((s, e) => s + e, 0) / w.length, win = sums.slice(3).map((_, i) => mean(sums.slice(i, i + 4))), on = win.filter(e => L(e) > -70); if (!on.length) return -Infinity;
  const floor = L(mean(on)) - 10; return L(mean(on.filter(e => L(e) > floor)));
}
const RAW = ['-ar', String(RATE), '-ac', '2', '-c:a', 'pcm_f32le', '-f', 'f32le'];

function join(o) {
  const film = need(o._[0], 'The film'), srt = need(o._[1], 'The translated subtitles'), lang = (o.lang || langOf(srt)).toLowerCase(), cues = parse(fs.readFileSync(srt, 'utf8')), dir = need(o.clips, '--clips'), D = dur(film);
  const ways = [o.bed !== undefined, o.split !== undefined && yes(o.split), o.over !== undefined && yes(o.over)].filter(Boolean).length;
  if (ways !== 1) throw Error('Say what goes under the new voice, one of: --bed bed.wav (the music and effects you mixed), --split yes (lift the old voice out with Demucs), --over yes (the original stays quietly underneath)');
  if (!cues.length) throw Error(`${srt} has no subtitle lines`); if (!probe(film, 'stream=index', '-select_streams', 'v')) throw Error(`${film} has no picture`);
  const out = o.out || film.replace(/(\.\w+)$/, `.${lang || 'dub'}.mp4`); if (path.resolve(out) === path.resolve(film)) throw Error('--out is the film itself; give the dub its own name');
  const clips = cues.map((_, i) => path.join(dir, `cue_${num(i)}.wav`)), gone = clips.flatMap((f, i) => fs.existsSync(f) ? [] : [i + 1]); if (gone.length) throw Error(`No clip for line ${gone.slice(0, 12).join(', ')} in ${dir} (cue_001.wav ...): voice them first`);
  // a clip made for other words must not slip in after the subtitles changed
  const book = readTakes(dir), stale = cues.flatMap((c, i) => book.lines[i + 1] && book.lines[i + 1].text !== c.text ? [i + 1] : []); if (stale.length) throw Error(`The words changed after line ${stale.join(', ')} was voiced: run dub.mjs voice again (only those lines are made)`);
  const late = cues.flatMap((c, i) => c.start >= D ? [i + 1] : []); if (late.length) throw Error(`Line ${late[0]} starts at ${cues[late[0] - 1].start.toFixed(1)} s, after the film ends (${D.toFixed(1)} s): these subtitles are for another cut`);
  const vo = out.replace(/\.\w+$/, '.voice.wav'), report = out.replace(/\.\w+$/, '.dub.md'), keepBed = out.replace(/\.\w+$/, '.bed.wav');
  // Existing files can have several names, including hard links.
  const identity = file => {
    const stat = fs.statSync(file, { bigint: true, throwIfNoEntry: false });
    return stat ? stat.dev + ':' + stat.ino : path.resolve(file);
  };
  const used = new Set([film, srt, o.positions, o.bed, path.join(dir, 'takes.json'), ...clips].filter(Boolean).map(identity));
  for (const file of [out, vo, report, ...(o.split && yes(o.split) ? [keepBed] : [])]) {
    const key = identity(file);
    if (used.has(key)) throw Error('Give each dub output its own name: ' + file + ' conflicts with another file');
    used.add(key);
  }
  const pans = o.positions ? positions(o.positions, cues, D) : null;
  const secs = clips.map(dur), fits = fit(cues, secs, D), long = fits.flatMap((f, i) => f.over ? [tooLong(cues[i], i, f)] : []); if (long.length) { console.log('Too long to fit, even 15% faster. Shorten the words and voice them again:\n' + long.map(x => '  ' + x).join('\n')); return 2 }
  const lev = clips.map(level), mute = lev.flatMap((l, i) => l.max < -45 ? [i + 1] : []); if (mute.length) throw Error(`Line ${mute.join(', ')} is silent: voice it again`);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ody-dub-'));
  try {
    const hasSound = !!probe(film, 'stream=index', '-select_streams', 'a'), orig = path.join(tmp, 'original.wav'); if (hasSound) ff(['-i', film, '-map', '0:a:0', '-ar', '48000', '-ac', '2', orig], 'The film\'s sound');
    let bed = o.bed && need(o.bed, '--bed');
    if (!o.bed && !hasSound) throw Error(`${film} has no sound: give the music and effects with --bed`);
    if (o.split && yes(o.split)) { const r = spawnSync(process.execPath, [here('music.mjs'), 'stems', orig, '--out', path.join(tmp, 'stems')], { encoding: 'utf8' }); bed = path.join(tmp, 'stems', 'no_vocals.wav'); if (r.status || !fs.existsSync(bed)) throw Error((r.stderr || r.stdout).trim().split('\n').pop() || 'The voice could not be lifted out'); fs.copyFileSync(bed, keepBed); bed = keepBed }
    if (o.over && yes(o.over)) bed = orig;
    if (Math.abs(dur(bed) - D) > 0.5) throw Error(`The bed is ${dur(bed).toFixed(1)} s and the film ${D.toFixed(1)} s: they must be the same cut`);
    // the voice track: every line at one level, on its own time. In batches, so a long film does not open hundreds of files at once
    const mid = [...lev.map(l => l.mean)].sort((a, b) => a - b)[lev.length >> 1], parts = [];
    for (let b = 0; b < clips.length; b += 40) {
      const set = clips.slice(b, b + 40), p = path.join(tmp, `v${b}.wav`), chain = set.map((_, j) => { const i = b + j, g = Math.max(-9, Math.min(9, mid - lev[i].mean)), k = fits[i].speed; return `[${j}:a]aresample=48000,aformat=channel_layouts=mono${k > 1.001 ? `,atempo=${k.toFixed(4)}` : ''},volume=${g.toFixed(1)}dB,alimiter=limit=0.9:level=disabled${pans ? `,pan=stereo|c0=${pans[i][0]}*c0|c1=${pans[i][1]}*c0` : ''},adelay=${Math.round(cues[i].start * 1000)}:all=1[a${j}]` });
      ff([...set.flatMap(f => ['-i', f]), '-filter_complex', chain.join(';') + ';' + set.map((_, j) => `[a${j}]`).join('') + `amix=inputs=${set.length}:normalize=0,apad=whole_dur=${D.toFixed(3)},atrim=0:${D.toFixed(3)}[o]`, '-map', '[o]', '-c:a', 'pcm_f32le', p], 'The voice track'); parts.push(p);
    }
    ff([...parts.flatMap(f => ['-i', f]), '-filter_complex', parts.map((_, i) => `[${i}:a]`).join('') + `amix=inputs=${parts.length}:normalize=0,loudnorm=I=-16:TP=-2:LRA=11,aresample=48000[o]`, '-map', '[o]', '-c:a', 'pcm_s16le', vo], 'The voice track');
    // under it the bed at its own level, dipping while someone speaks; the whole at the loudness the platforms play at
    const want = -14, over = bed === orig, mix = path.join(tmp, 'mix.wav');
    const bedLine = over ? 'volume=-17dB' : 'anull', duck = over ? 'threshold=0.02:ratio=12:attack=60:release=700' : 'threshold=0.03:ratio=3:attack=40:release=450';
    // the maker's rule (21 Dec): while someone speaks, the music sits 16 LU or more under the voice. Measured on the ducked bed, then
    // the bed alone is lowered by what is missing; the duck is keyed by the voice, so the bed drops by exactly that much
    const need16 = o.under === undefined ? 16 : Number(o.under); if (!(need16 >= 0 && need16 <= 40)) throw Error('--under is how many LU the music sits below the voice (16; 0 switches the check off)');
    const said = cues.map(c => [c.start, Math.min(c.end ?? D, D)]).filter(([a, b]) => b - a > 0.05), some = said.filter((_, i) => i % Math.ceil(said.length / 150) === 0);
    const under = extra => `[1:a]aformat=channel_layouts=stereo,asplit=2[v][key];[0:a]aresample=48000,aformat=channel_layouts=stereo,${bedLine}${extra ? `,volume=-${extra.toFixed(1)}dB` : ''}[b];[b][key]sidechaincompress=${duck}[low]`;
    let gap = null, lower = 0;
    if (need16 && some.length) {
      const hv = path.join(tmp, 'heard-voice.f32'), hb = path.join(tmp, 'heard-bed.f32');
      ff(['-i', bed, '-i', vo, '-filter_complex', `${under(0)}`, '-map', '[v]', ...RAW, hv, '-map', '[low]', ...RAW, hb], 'The voice and the music apart');
      const lv = loudAt(hv, some), lb = loudAt(hb, some); for (const f of [hv, hb]) fs.rmSync(f); // raw sound is large
      if (lv !== null && lv > -60) { if (lb === null || lb < -69.5) gap = Infinity; else { gap = lv - lb; if (gap < need16) lower = need16 - gap + 0.5 } } // a silent bed is under any voice
    }
    ff(['-i', bed, '-i', vo, '-filter_complex', `${under(lower)};[low][v]amix=inputs=2:normalize=0,apad=whole_dur=${D.toFixed(3)},atrim=0:${D.toFixed(3)}[o]`, '-map', '[o]', '-c:a', 'pcm_f32le', mix], 'The mix');
    const musicLine = !need16 ? 'Music against the voice: not checked (--under 0).' : gap === null ? 'Music against the voice: not measured (too little speech to measure).' : gap === Infinity ? 'Music: silent while the voice speaks.' : `Music: ${(gap + lower).toFixed(1)} LU under the voice while it speaks (the rule is ${need16} LU or more)${lower ? `; it was ${gap.toFixed(1)}, so the music was lowered ${lower.toFixed(1)} dB` : ''}.`;
    const gain = want - lufs(mix), keep = hasSound && o.keep !== undefined && yes(o.keep);
    ff(['-i', film, '-i', mix, '-filter_complex', `[1:a]volume=${gain.toFixed(2)}dB,alimiter=limit=0.84:level=disabled,aresample=48000[a]`, '-map', '0:v:0', '-map', '[a]', ...(keep ? ['-map', '0:a:0'] : []), '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-metadata:s:a:0', `language=${ISO3[lang.slice(0, 2)] || 'und'}`, '-disposition:a:0', 'default', ...(keep ? ['-disposition:a:1', '0'] : []), '-t', D.toFixed(3), '-movflags', '+faststart', out], 'The dubbed film');
    // what came out, measured, not assumed
    const d2 = dur(out), l2 = lufs(out), bad = []; if (Math.abs(d2 - D) > 0.15) bad.push(`it is ${d2.toFixed(2)} s, the film ${D.toFixed(2)} s`); if (Math.abs(l2 - want) > 2) bad.push(`its loudness is ${l2} LUFS, not ${want.toFixed(1)}`);
    const quick = fits.filter(f => f.speed > 1.001).length;
    fs.writeFileSync(report, [`# Dub: ${path.basename(out)}`, '', `Language: ${lang || 'not given'}. Voice: ${book.engine || 'clips made elsewhere'}. Under it: ${over ? 'the original, quiet (voice-over)' : o.bed ? path.basename(o.bed) : 'the original with its voice lifted out (Demucs); listen for leftovers of the old voice'}.`, `Length ${d2.toFixed(2)} s (film ${D.toFixed(2)}), ${l2} LUFS${keep ? ', the original sound kept as track 2' : ''}.`, musicLine, '', '- [ ] A native speaker listened to it once, start to end', '- [ ] Words on screen still in the old language: cover and redo them (dub.mjs cover, captions.mjs), or leave them on purpose', '- [ ] AI voice labelled where the platform asks (rights.mjs --disclose)', '', ...(pans ? ['Stereo positions from ' + path.basename(o.positions) + ' (left/right gains by line): ' + pans.map(p => p.join('/')).join(', '), ''] : []), '| Line | Starts | Room | Said in | Speed |', '|---|---|---|---|---|', ...cues.map((c, i) => `| ${i + 1} | ${c.start.toFixed(2)} | ${fits[i].room.toFixed(2)} | ${secs[i].toFixed(2)} | ${fits[i].speed.toFixed(2)} |`), ''].join('\n'));
    if (bad.length) { console.log(`The dub came out wrong: ${bad.join('; ')}`); return 2 }
    console.log(`Wrote ${out}: ${cues.length} lines, ${quick} sped up (15% at most), ${d2.toFixed(1)} s, ${l2} LUFS${keep ? ', original sound as track 2' : ''}.${lower ? ` The music was ${gap.toFixed(1)} LU under the voice and was lowered ${lower.toFixed(1)} dB to sit ${need16} LU under it.` : ''}\nThe voice alone, for re-drawing a mouth to it: ${vo}\nTo do before posting: ${report}`); return 0;
  } finally { fs.rmSync(tmp, { recursive: true, force: true }) }
}

// where the burned-in captions are, from an ocr.mjs reading: one box round every line in the band, and the times it is needed
export function captionArea(clip, [lo, hi]) {
  const step = 1 / (clip.fps || 1), hit = clip.frames_.map(f => f.words.filter(w => w.conf >= 0.5 && (w.box[1] + w.box[3]) / 2 >= lo && (w.box[1] + w.box[3]) / 2 <= hi)), all = hit.flat(); if (!all.length) return null;
  const x0 = Math.max(0, Math.min(...all.map(w => w.box[0])) - 0.015), y0 = Math.max(0, Math.min(...all.map(w => w.box[1])) - 0.01), x1 = Math.min(1, Math.max(...all.map(w => w.box[2])) + 0.015), y1 = Math.min(1, Math.max(...all.map(w => w.box[3])) + 0.01), times = [];
  hit.forEach((h, i) => { if (!h.length) return; const a = Math.max(0, (i - 1) * step), b = (i + 1) * step, last = times.at(-1); if (last && a <= last[1] + 0.001) last[1] = b; else times.push([a, b]) });
  return { box: [x0, y0, x1 - x0, y1 - y0], times };
}
function cover(o) {
  const film = need(o._[0], 'The film'), how = o.how || 'blur', colour = o.colour || '101010'; if (!['blur', 'fill'].includes(how)) throw Error('--how is blur or fill'); if (!/^[0-9a-f]{6}$/i.test(colour)) throw Error('--colour is six letters or digits, like 101010');
  if (!o.box === !o.ocr) throw Error('Say where the captions are: --box x,y,w,h in shares of the frame, or --ocr with the reading from ocr.mjs');
  let box, times = null;
  if (o.box) box = o.box.split(',').map(Number);
  else { const band = (o.band || '0.55,0.95').split(',').map(Number), all = JSON.parse(fs.readFileSync(need(o.ocr, '--ocr'), 'utf8')).clips, clip = all[path.basename(film)] || (Object.keys(all).length === 1 ? Object.values(all)[0] : null); if (band.length !== 2 || band.some(Number.isNaN) || band[0] >= band[1]) throw Error('--band is two shares of the height, like 0.55,0.95'); if (!clip) throw Error(`${o.ocr} holds no reading of ${path.basename(film)}`); const a = captionArea(clip, band); if (!a) throw Error(`No words were read between ${band[0]} and ${band[1]} of the height: nothing to cover`); ({ box, times } = a) }
  if (box.length !== 4 || box.some(v => !(v >= 0 && v <= 1)) || !box[2] || !box[3] || box[0] + box[2] > 1.0001 || box[1] + box[3] > 1.0001) throw Error('--box is x,y,width,height in shares of the frame, 0 to 1, and stays inside it');
  const [W, H] = probe(film, 'stream=width,height', '-select_streams', 'v:0').split(',').map(Number); if (!W) throw Error(`${film} has no picture`);
  const even = v => Math.max(2, Math.round(v / 2) * 2), w = Math.min(even(box[2] * W), W), h = Math.min(even(box[3] * H), H), x = Math.min(Math.floor(box[0] * W / 2) * 2, W - w), y = Math.min(Math.floor(box[1] * H / 2) * 2, H - h), on = times ? `:enable='${times.map(([a, b]) => `between(t,${a.toFixed(3)},${b.toFixed(3)})`).join('+')}'` : '', r = Math.max(2, Math.round(h / 5));
  const g = how === 'fill' ? `[0:v]drawbox=x=${x}:y=${y}:w=${w}:h=${h}:color=0x${colour}:t=fill${on}[v]` : `[0:v]split[a][b];[b]crop=${w}:${h}:${x}:${y},gblur=sigma=${r}:steps=3[c];[a][c]overlay=${x}:${y}${on}[v]`, out = o.out || film.replace(/(\.\w+)$/, '.clean.mp4');
  if (path.resolve(out) === path.resolve(film)) throw Error('--out is the film itself; give the covered one its own name');
  ff(['-i', film, '-filter_complex', g, '-map', '[v]', '-map', '0:a?', '-c:v', 'libx264', '-crf', '16', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-c:a', 'copy', '-movflags', '+faststart', out], 'The covered film');
  console.log(`Wrote ${out}: ${how === 'fill' ? 'a plain bar' : 'a blur'} over ${w}x${h} at ${x},${y}${times ? `, only while words are there (${times.length} stretch${times.length === 1 ? '' : 'es'})` : ''}. Read it back with ocr.mjs, then put the new captions on: captions.mjs`); return 0;
}

// every row a film and a language; one bad row does not stop the others
function batch(o) {
  const file = need(o._[0], 'The list (a .csv)'), dir = path.dirname(path.resolve(file)), cells = l => [...l.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map(m => (m[1] !== undefined ? m[1].replace(/""/g, '"') : m[2]).trim());
  const [head, ...rows] = fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => l.trim()).map(cells), at = n => head.findIndex(h => h.toLowerCase() === n); for (const n of ['film', 'srt', 'bed']) if (at(n) < 0) throw Error(`The list needs a ${n} column (film,srt,bed,voices,out; in bed write split or over for no bed file)`);
  if (!rows.length) throw Error('The list has no rows'); const done = [], self = fileURLToPath(import.meta.url), abs = p => path.resolve(dir, p);
  for (const [n, r] of rows.entries()) {
    const v = k => at(k) < 0 ? '' : r[at(k)] || '', srt = abs(v('srt')), clips = srt.replace(/\.srt$/i, '') + '.dub', bed = v('bed'), under = /^(split|over)$/i.test(bed) ? [`--${bed.toLowerCase()}`, 'yes'] : ['--bed', abs(bed)], go = a => spawnSync(process.execPath, [self, ...a], { encoding: 'utf8' });
    let q = go(['voice', srt, ...(v('voices') ? ['--voices', abs(v('voices'))] : [])]); if (!q.status) q = go(['join', abs(v('film')), srt, '--clips', clips, ...under, ...(v('out') ? ['--out', abs(v('out'))] : [])]);
    done.push(!q.status); console.log(`${q.status ? 'STOPPED' : 'done   '} row ${n + 1}, ${path.basename(srt)}: ${(q.status ? (q.stderr || '') + q.stdout : q.stdout).trim().split('\n').filter(Boolean).slice(0, q.status ? 4 : 1).join('\n        ')}`);
  }
  console.log(`${done.filter(Boolean).length} of ${rows.length} dubbed`); return done.every(Boolean) ? 0 : 2;
}

function test() {
  const ok = (c, t) => { if (!c) throw Error('FAIL ' + t) }, throws = (f, re) => { try { f() } catch (e) { return re.test(e.message) } return false };
  const c = parse('1\r\n00:00:01,000 --> 00:00:02,000\r\nHola\r\n\r\n2\r\n00:00:04,000 --> 00:00:05,000\r\nAdiós\r\namigos\r\n'); ok(c.length === 2 && c[1].text === 'Adiós amigos' && c[1].start === 4, 'subtitles read');
  let f = fit(c, [2.5, 1], 6); ok(f[0].speed === 1 && !f[0].over, 'a line may use the pause after it'); f = fit(c, [3.2, 1], 6); ok(f[0].speed > 1 && f[0].speed <= FAST && !f[0].over, 'a little long is sped up'); ok(fit(c, [4, 1], 6)[0].over > FAST, 'far too long is refused'); ok(fit(c, [1, 1.9], 6)[1].speed === 1, 'the last line may run to the film\'s end');
  ok([...lines('1,3-4', 5)].join() === '0,2,3' && throws(() => lines('9', 5), /no line 9/) && throws(() => lines('a', 5), /not a line/), 'line lists');
  const a = captionArea({ fps: 2, frames_: [{ words: [] }, { words: [] }, { words: [{ conf: 0.9, box: [0.2, 0.8, 0.8, 0.85] }] }, { words: [{ conf: 0.9, box: [0.2, 0.1, 0.8, 0.15] }] }] }, [0.55, 0.95]); ok(a.times.length === 1 && a.times[0].join() === '0.5,1.5' && a.box[1] > 0.7 && a.box[1] + a.box[3] < 0.9, 'caption area and its times; words outside the band left alone'); ok(captionArea({ fps: 1, frames_: [{ words: [] }] }, [0, 1]) === null, 'no captions, no area');
  // loudness while a line is spoken, from the samples: a 997 Hz tone at -23 dB in both ears is -23 LUFS by the standard; what plays outside the line changes nothing
  { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'ody-dub-test-')), p = path.join(d, 't.f32'), amp = db => 10 ** (db / 20), wave = g => { const x = new Float32Array(8 * RATE * 2); for (let i = 0; i < x.length / 2; i++) x[i * 2] = x[i * 2 + 1] = g(i / RATE) * Math.sin(2 * Math.PI * 997 * i / RATE); fs.writeFileSync(p, Buffer.from(x.buffer)) }, line = [[1, 2], [4, 5]];
    try {
      wave(() => amp(-23)); const flat = loudAt(p, line); ok(Math.abs(flat + 23) < 0.1, `the standard's own tone is -23 LUFS (${flat.toFixed(2)})`);
      wave(t => (t >= 0.8 && t < 2) || (t >= 3.8 && t < 5) ? amp(-23) : 1); const loudOutside = loudAt(p, line); ok(Math.abs(loudOutside - flat) < 0.05, `planted fault: music that is loud again right after the line is not counted (${loudOutside.toFixed(2)})`);
      ok(loudAt(p, [[1, 1.3]]) === null, 'too little speech is said, not guessed'); wave(() => 0); ok(loudAt(p, line) === -Infinity, 'silence is silence');
    } finally { fs.rmSync(d, { recursive: true, force: true }) } }
  console.log('dub self-test: ok'); return 0;
}

// started directly (real paths: on macOS the temp folder is a link, so the two spellings differ)
if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const [cmd, ...rest] = process.argv.slice(2), run = { voice, pick, join, cover, batch, test }[cmd];
  if (!run) { console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').filter(l => l.startsWith('//   node')).map(l => l.slice(5)).join('\n')); process.exit(cmd ? 1 : 0) }
  process.exitCode = run(opts(rest, cmd));
}
