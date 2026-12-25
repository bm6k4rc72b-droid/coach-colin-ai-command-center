#!/usr/bin/env node
// The transcript diff: what the delivered file actually says, against what the script says it should. A dropped line, a word the
// voice got wrong, a name said wrong or a caption that does not match is found here, by listening, not by trusting.
//   node scripts/transcript.mjs film.mp4 script.txt [--whisper <whisper-cli.exe>] [--model <ggml-*.bin>] [--max 8] [--names say.md]
//       transcribes the film with whisper.cpp (free, local), aligns the words to the script's HEAR lines, and refuses (exit 2) when
//       more than --max percent of the words differ, when a whole line is missing, or when a name from say.md is not heard.
//       Writes film.mp4.transcript.json (the words heard, with times) and prints the differences with timecodes.
//       Names: say.md beside the script (or --names) is read; each name the HEAR lines use must be heard near its place in the film
//       (fuzzy, --name-match 0.7, on the spelling or the sound), else NAME "<name>" not heard (heard "<word>" at t s), exit 2.
//       --reuse keeps a transcript.json newer than the film instead of listening again.
//       It also names what not to trust: words written down over silence, the same line repeated, "thanks for watching" with nobody speaking
//       (whisper makes words up where there is no voice), and the words it was least sure of: said unclearly, so listen there first.
//   node scripts/transcript.mjs trust film.mp4.transcript.json [film.mp4]     only that, on a transcript that is already there; exit 2 when
//       more than a tenth of its words were heard in silence. Ideas from video-watch-plus (no clear licence: idea only) and pronunciada (Apache-2.0)
//   node scripts/transcript.mjs test
// whisper-cli: --whisper, else $ODYSSEUS_WHISPER, else $HYPERFRAMES_WHISPER_PATH, else whisper-cli on the PATH. The model: --model, else the
// largest ggml-*.bin in ~/.cache/hyperframes/whisper/models or beside the binary. Without either it says what to install, and exits 1 (ask the maker).
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const argv = process.argv.slice(2), o = {}, pos = [];
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[++i]; else pos.push(argv[i]);
if (pos[0] === 'test') { selfTest(); process.exit(0); }
if (pos[0] === 'trust') { const f = pos[1]; if (!f || !fs.existsSync(f)) { console.error('Use: transcript.mjs trust film.mp4.transcript.json [film.mp4]'); process.exit(1); } const v = pos[2] || f.replace(/\.transcript\.json$/, ''), t = trust(JSON.parse(fs.readFileSync(f, 'utf8')), fs.existsSync(v) && v !== f ? silences(v) : []); console.log(t.lines.join('\n')); process.exit(t.bad ? 2 : 0); }
const [film, script] = pos; if (!film || !script || !fs.existsSync(film) || !fs.existsSync(script)) { console.log('node scripts/transcript.mjs film.mp4 script.txt [--whisper exe] [--model ggml.bin] [--max 8] [--names say.md]'); process.exit(1); }
const has = c => spawnSync(process.platform === 'win32' ? 'where' : 'which', [c], { encoding: 'utf8' }).status === 0;
const whisper = (o.whisper && o.whisper !== true && o.whisper) || process.env.ODYSSEUS_WHISPER || process.env.HYPERFRAMES_WHISPER_PATH || (has('whisper-cli') ? 'whisper-cli' : null);
if (!whisper || (whisper !== 'whisper-cli' && !fs.existsSync(whisper))) { console.error('No whisper.cpp here. Free and local: build or download whisper.cpp (github.com/ggml-org/whisper.cpp), then --whisper <path to whisper-cli> or set ODYSSEUS_WHISPER. Ask the maker before installing anything.'); process.exit(1); }
const modelDirs = [path.join(os.homedir(), '.cache', 'hyperframes', 'whisper', 'models'), path.dirname(whisper), path.join(path.dirname(whisper), 'models')];
const model = o.model && o.model !== true ? String(o.model) : modelDirs.filter(fs.existsSync).flatMap(dd => fs.readdirSync(dd).filter(f => /^ggml-.*\.bin$/.test(f)).map(f => path.join(dd, f))).sort((a, b) => fs.statSync(b).size - fs.statSync(a).size)[0];
if (!model || !fs.existsSync(model)) { console.error('No whisper model (ggml-*.bin) found. Download one (ggml-small.en.bin is 466 MB, free) into ~/.cache/hyperframes/whisper/models or give --model. Ask the maker before downloading.'); process.exit(1); }

// 1. the sound, 16 kHz mono, then whisper with word timestamps
// --reuse: keep a film.mp4.transcript.json that is newer than the film (re-checking a script or say.md without listening again)
const wav = film + '.transcript.wav', jf = film + '.transcript.json';
if (!(o.reuse && fs.existsSync(jf) && fs.statSync(jf).mtimeMs > fs.statSync(film).mtimeMs)) {
  const fx = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', film, '-vn', '-ac', '1', '-ar', '16000', wav]); if (fx.status) { console.error('ffmpeg could not read the sound of ' + film); process.exit(1); }
  const w = spawnSync(whisper, ['-m', model, '-f', wav, '-ml', '1', '-sow', '-ojf', '-of', film + '.transcript', '-np'], { encoding: 'utf8', timeout: 900000 });
  fs.rmSync(wav, { force: true });
  if (w.status || !fs.existsSync(jf)) { console.error('whisper did not finish: ' + ((w.stderr || w.stdout || '').trim().slice(-300))); process.exit(1); }
}
const J = JSON.parse(fs.readFileSync(jf, 'utf8')), toS = t => { const m = String(t).match(/(\d+):(\d\d):(\d\d)[.,](\d+)/); return m ? +m[1] * 3600 + +m[2] * 60 + +m[3] + +('0.' + m[4]) : 0; };
const heard = (J.transcription || []).map(x => ({ w: x.text.trim(), t: toS(x.timestamps && x.timestamps.from) })).filter(x => /\w/.test(x.w));
const norm = s => s.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
const H = heard.flatMap(x => norm(x.w).map(w => ({ w, t: x.t })));
// 2. the script's spoken lines
const lines = fs.readFileSync(script, 'utf8').split(/\r?\n/).map(l => (l.match(/\bHEAR:\s*(.*)$/i) || [])[1]).filter(Boolean).map(s => s.replace(/\[YOU:[^\]]*\]/g, '').trim()).filter(Boolean);
const S = lines.flatMap((l, i) => norm(l).map(w => ({ w, line: i })));
if (!S.length) { console.error('No HEAR: lines in ' + script); process.exit(1); }
// 3. align (longest common subsequence on words), then what the script has that was never heard, and what was heard instead
const n = S.length, m = H.length, L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = S[i].w === H[j].w ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
const missed = [], extra = []; let i = 0, j = 0;
while (i < n && j < m) { if (S[i].w === H[j].w) { S[i].t = H[j].t; i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) missed.push(S[i++]); else extra.push(H[j++]); }
while (i < n) missed.push(S[i++]); while (j < m) extra.push(H[j++]);
const pct = Math.round(100 * missed.length / n), P = [];
const byLine = lines.map((_, li) => ({ total: S.filter(x => x.line === li).length, missed: missed.filter(x => x.line === li).length }));
byLine.forEach((b, li) => { if (b.total >= 3 && b.missed === b.total) P.push(`line ${li + 1} never heard: "${lines[li].slice(0, 70)}"`); });
if (pct > +(o.max || 8)) P.push(`${pct}% of the script's words were not heard as written (${missed.length} of ${n}); over ${o.max || 8}%. Missed, with where the voice was: ${missed.slice(0, 15).map(x => x.w).join(', ')}`);
// 4. names: every name on say.md ("Name = how it sounds", as say.mjs writes it) that the HEAR lines use must be heard AT ITS PLACE:
// fuzzy (normalised Levenshtein >= --name-match, default 0.7) against the spelling or the sound, on the words heard near where the script puts it
const sayFile = o.names && o.names !== true ? String(o.names) : path.join(path.dirname(script), 'say.md'), NAMES = [];
if (fs.existsSync(sayFile)) {
  const lev = (a, b) => { const d = Array.from({ length: b.length + 1 }, (_, k) => k); for (let x = 1; x <= a.length; x++) { let p = d[0]; d[0] = x; for (let y = 1; y <= b.length; y++) { const t = d[y]; d[y] = Math.min(d[y] + 1, d[y - 1] + 1, p + (a[x - 1] === b[y - 1] ? 0 : 1)); p = t; } } return d[b.length]; };
  const sim = (a, b) => a && b ? 1 - lev(a, b) / Math.max(a.length, b.length) : 0, flat = s => norm(s).join(''), need = +(o['name-match'] || 0.7);
  const sheet = fs.readFileSync(sayFile, 'utf8').split(/\r?\n/).filter(l => !/^\s*#/.test(l)).map(l => l.match(/^\s*[-*]?\s*\**([A-Z0-9][^=:|*]{0,40}?)\**\s*[=:|]\s*(.+?)\s*$/)).filter(Boolean).map(m => ({ name: m[1].trim(), sound: m[2].replace(/\([^)]*\)/g, ' ') }));
  for (const { name, sound } of sheet) {
    const ws = norm(name), forms = [flat(name), flat(sound)].filter(Boolean); if (!ws.length) continue;
    for (let k = 0; k + ws.length <= n; k++) {
      if (!ws.every((x, q) => S[k + q].w === x)) continue;
      // where the script puts it: between the nearest script words the voice was heard saying, before and after
      let a = k - 1, b = k + ws.length; while (a >= 0 && S[a].t === undefined) a--; while (b < n && S[b].t === undefined) b++;
      const t0 = a >= 0 ? S[a].t - 2 : (b < n ? S[b].t - 8 : 0), t1 = b < n ? S[b].t + 2 : (a >= 0 ? S[a].t + 8 : Infinity);
      const near = H.filter(x => x.t >= t0 && x.t <= t1); let best = { s: 0, w: '(nothing)', t: t0 };
      for (let i2 = 0; i2 < near.length; i2++) for (let len = 1; len <= ws.length + 2 && i2 + len <= near.length; len++) {
        const said = near.slice(i2, i2 + len).map(x => x.w).join(''), s = Math.max(...forms.map(f => sim(f, said)));
        if (s > best.s) best = { s, w: near.slice(i2, i2 + len).map(x => x.w).join(' '), t: near[i2].t };
      }
      NAMES.push({ name, ok: best.s >= need, score: +best.s.toFixed(2), heard: best.w, t: best.t });
      if (best.s < need) P.push(`NAME "${name}" not heard (heard "${best.w}" at ${best.t.toFixed(1)} s, match ${best.s.toFixed(2)} < ${need}); said wrong, or the voice skipped it. Re-voice that line from say.md`);
    }
  }
  console.log(`Names: ${NAMES.length} use(s) of ${new Set(NAMES.map(x => x.name)).size} say.md name(s) in the script, ${NAMES.filter(x => x.ok).length} heard at their place.`);
}
const res = { file: path.resolve(film), words: H.length, scriptWords: n, missed: missed.length, pct, extra: extra.slice(0, 40), names: NAMES, ran: new Date().toISOString() };
fs.writeFileSync(jf, JSON.stringify({ ...J, odysseus: res }, null, 1));
for (const p of P) console.log('REFUSED ' + p);
{ const t = trust(J, silences(film)); for (const l of t.lines) console.log(l); }
const lastT = x => x.t !== undefined ? x.t.toFixed(1) + ' s' : '?';
console.log(`Transcript: ${H.length} words heard, ${n} in the script, ${missed.length} not heard as written (${pct}%)${extra.length ? `; heard but not in the script: ${extra.slice(0, 12).map(x => x.w + ' at ' + x.t.toFixed(1)).join(', ')}` : ''}. Written: ${jf}`);
process.exit(P.length ? 2 : 0);

// where nobody speaks: stretches of 0.4 s or more under -45 dB, from the film's own sound
function silences(f) { const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', f, '-vn', '-af', 'silencedetect=n=-45dB:d=0.4', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 1 << 27 }), t = String(r.stderr || ''), out = []; let s = null; for (const m of t.matchAll(/silence_(start|end): (-?[\d.]+)/g)) if (m[1] === 'start') s = Math.max(0, +m[2]); else if (s !== null) { out.push([s, +m[2]]); s = null; } if (s !== null) out.push([s, Infinity]); return out; }
// what whisper wrote that nobody may have said, and what was said unclearly
function trust(J, quiet) {
  const at = x => (x.offsets ? [x.offsets.from / 1000, x.offsets.to / 1000] : [0, 0]), W = (J.transcription || []).map(x => { const [a, b] = at(x), tk = (x.tokens || []).filter(t => /[\p{L}\p{N}]/u.test(t.text) && !/^\s*\[/.test(t.text)); return { w: String(x.text).trim(), a, b, p: tk.length ? Math.min(...tk.map(t => t.p)) : null }; }).filter(x => /[\p{L}\p{N}]/u.test(x.w)), lines = [], T = s => Math.floor(s / 60) + ':' + (s % 60).toFixed(1).padStart(4, '0');
  // whisper's own times drift by up to half a second round a pause (measured on project-molasses): only words well inside a silence count
  const ghost = W.filter(x => quiet.some(([a, b]) => x.a >= (a < .05 ? 0 : a + .5) && x.b <= b - .5)), all = W.map(x => x.w.toLowerCase().replace(/[^\p{L}\p{N}' ]/gu, '')).join(' '), made = /(thanks? (you )?(so much )?for watching|subscribe to (my|the|our) channel|subtitles? by|transcri(bed|ption) by|amara\.org)/i.exec(all);
  if (ghost.length) lines.push('Heard in silence, so probably made up: ' + ghost.slice(0, 10).map(x => '"' + x.w + '" at ' + T(x.a)).join(', ') + (ghost.length > 10 ? ' and ' + (ghost.length - 10) + ' more' : ''));
  let rep = null; const ws = all.split(/\s+/); for (let n = 3; n <= 8 && !rep; n++) for (let i = 0; i + n * 3 <= ws.length; i++) { const p = ws.slice(i, i + n).join(' '); if (p === ws.slice(i + n, i + 2 * n).join(' ') && p === ws.slice(i + 2 * n, i + 3 * n).join(' ')) { rep = p; break; } } if (rep) lines.push('Stuck: "' + rep + '" three times in a row; whisper loops where it hears nothing. Listen there.'); if (made) lines.push('"' + made[0] + '" is a line whisper often invents over music or silence: is it really said?');
  const known = W.filter(x => x.p !== null), low = known.filter(x => x.p < .35 && !ghost.includes(x) && x.w.replace(/\W/g, '').length > 2).sort((a, b) => a.p - b.p); if (low.length) lines.push('Least sure of (said unclearly, or a name): ' + low.slice(0, 10).map(x => '"' + x.w + '" at ' + T(x.a) + ' (' + Math.round(x.p * 100) + '%)').join(', '));
  const share = W.length ? ghost.length / W.length : 0, clear = known.length ? Math.round(100 * known.filter(x => x.p >= .6).length / known.length) : null; lines.push('Trust: ' + W.length + ' words, ' + ghost.length + ' heard in silence' + (clear === null ? '' : ', ' + clear + '% said clearly') + (share > .1 ? '. Do not use this transcript for captions: too much of it was heard in silence' : '') + '.'); return { lines, bad: share > .1, ghost, low, clear };
}
function selfTest() {
  let bad = 0; const T = (ok, n, got) => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : '\n     ' + JSON.stringify(got).slice(0, 500))); }, w = (text, a, b, p = .95) => ({ text: ' ' + text, offsets: { from: a * 1000, to: b * 1000 }, tokens: [{ text: ' ' + text, p }] });
  let t = trust({ transcription: ['The', 'tank', 'burst', 'at', 'noon'].map((x, i) => w(x, i * .4, i * .4 + .35)) }, [[2.2, 5]]); T(!t.bad && t.lines.length === 1 && t.clear === 100, 'a clean read is left alone', t);
  t = trust({ transcription: [w('Hello', 0, .5), w('Thanks', 3, 3.3), w('for', 3.3, 3.5), w('watching', 3.5, 4)] }, [[1, 6]]); T(t.bad && t.ghost.length === 3 && /often invents/.test(t.lines.join()), 'planted fault: "thanks for watching" over silence', t.lines);
  t = trust({ transcription: [w('miles', 11.8, 12.25), w('an', 12.25, 12.47), w('hour.', 12.47, 13), w('And', 13, 13.32), w('as', 13.32, 13.45)] }, [[12.21, 13.32]]); T(!t.bad && !t.ghost.length, 'real words whose times drift into a pause are left alone (project-molasses)', t.lines);
  t = trust({ transcription: [w('The', 0, .2), w('Aeschylus', .2, .9, .21), w('play', .9, 1.2)] }, []); T(!t.bad && /"Aeschylus" at 0:00\.2 \(21%\)/.test(t.lines.join()), 'an unclear name is pointed at', t.lines);
  t = trust({ transcription: 'and then we go and then we go and then we go'.split(' ').map((x, i) => w(x, i * .3, i * .3 + .2)) }, []); T(/three times in a row/.test(t.lines.join()), 'planted fault: a loop is found', t.lines);
  if (bad) { console.log('transcript self-test: ' + bad + ' failed'); process.exit(1); } console.log('transcript self-test: ok');
}
