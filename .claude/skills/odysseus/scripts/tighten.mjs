#!/usr/bin/env node
// Tighten talking footage, measured: the retakes, the fillers and the dead gaps a viewer feels as a slow, unedited talk, found from
// the words as they were heard and listed as cuts an editor can make. The lines are in guides/numbers.md (Edit, talking footage).
//   node scripts/tighten.mjs film.mp4 script.txt [--check] [--shape vertical|wide] [--project <folder>] [--words words.json]
//                                                [--gap 0.7 vertical | 1.0 wide] [--within 10] [--whisper exe] [--model ggml.bin] [--out cuts.json]
//       retake: a sentence said again within --within seconds (the last take wins; a line the script itself repeats is kept)
//       filler: um, uh, er, hmm, a word cut off half way (brid-), a word said twice in a row (the the) that the script does not double
//       gap: a silence over --gap seconds inside the speech, kept when the next word is a number (the pause before a number) or the
//            script marks a beat there ([beat] or (beat) after the word)
//       each cut keeps 0.15 s of air after the last kept word on a vertical film, 0.30 s on a wide one, and 0.05 s before the next word,
//       so no first word is ever clipped. Prints the cut list and writes film.mp4.tighten.json.
//       --check: exit 2 when anything is left to cut in talking footage (a project whose pipeline is talk, footage or film, or no
//       project given). Another kind of film is listed but "not judged".
//   Word times: --words (whisperX JSON or a list of {word, start, end}), else film.mp4.words.json when newer than the film, else
//   whisperX when the Python in ODYSSEUS_PY (or --py) has it and its models are on this machine (offline, never downloads; --wxmodel
//   medium.en), else transcript.mjs runs whisper.cpp (free, local, looser word times). None of them: exit 1 with what to install.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2), o = {}, pos = [];
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[++i]; else pos.push(argv[i]);
const [film, script] = pos;
if (!film || !script || !fs.existsSync(film) || !fs.existsSync(script)) { console.log('node scripts/tighten.mjs film.mp4 script.txt [--check] [--shape vertical|wide] [--project <folder>] [--words words.json]'); process.exit(1); }
const WITHIN = +(o.within || 10), PRE = 0.05;

// 1. the shape sets the air left at each cut
let shape = o.shape && o.shape !== true ? String(o.shape) : '';
if (!shape) { const p = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', film], { encoding: 'utf8' }); const [w, h] = (p.stdout || '').trim().split(',').map(Number); shape = h > w ? 'vertical' : 'wide'; }
const AIR = shape === 'vertical' ? 0.15 : 0.30;
// calibrated on edited talking-head finals (evals/calibration.md): a wide lesson keeps sentence-end pauses up to ~0.95 s, a vertical Short up to ~0.62 s
const GAP = +(o.gap || (shape === 'vertical' ? 0.7 : 1.0));

// 2. is this talking footage? the project's pipeline says; with no project the maker ran it on purpose
let talking = true, why = 'no project given, so judged as talking footage';
if (o.project && o.project !== true) {
  let pipeline = ''; try { pipeline = JSON.parse(fs.readFileSync(path.join(String(o.project), 'project.json'), 'utf8')).pipeline || ''; } catch { }
  talking = ['talk', 'footage', 'film'].includes(pipeline) || !!o.talk; why = pipeline ? `pipeline ${pipeline}` : 'no pipeline in project.json';
}

// 3. the words heard, with times
const norm = s => String(s).toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9\s-]/g, ' ').split(/\s+/).filter(Boolean);
let W = [], source = '';
// whisperX aligns each word to the sound (whisper.cpp's own word times swallow the pauses), so it is used first when the Python in
// ODYSSEUS_PY has it and its models are already on this machine; it runs offline and never downloads
const WX = `
import sys, os, json, warnings
warnings.filterwarnings('ignore')
os.environ['HF_HUB_OFFLINE'] = '1'
ck = os.path.join(os.path.expanduser('~'), '.cache', 'torch', 'hub', 'checkpoints', 'wav2vec2_fairseq_base_ls960_asr_ls960.pth')
if not os.path.exists(ck): print('NOALIGN'); sys.exit(3)
import whisperx, torch
dev = 'cuda' if torch.cuda.is_available() else 'cpu'
audio = whisperx.load_audio(sys.argv[1])
m = whisperx.load_model(sys.argv[2], dev, compute_type='float16' if dev == 'cuda' else 'int8', language='en')
r = m.transcribe(audio, batch_size=8, language='en')
a, meta = whisperx.load_align_model(language_code='en', device=dev)
r = whisperx.align(r['segments'], a, meta, audio, dev, return_char_alignments=False)
print(json.dumps([{'word': w['word'], 'start': w['start'], 'end': w['end']} for s in r['segments'] for w in s.get('words', []) if 'start' in w]))
`;
const wf = film + '.words.json', fresh = f => fs.existsSync(f) && fs.statSync(f).mtimeMs >= fs.statSync(film).mtimeMs;
let wordsFile = o.words && o.words !== true ? String(o.words) : fresh(wf) ? wf : null;
if (!wordsFile) {
  const py = (o.py && o.py !== true && String(o.py)) || process.env.ODYSSEUS_PY || 'python3';
  const has = spawnSync(py, ['-c', 'import whisperx'], { encoding: 'utf8' });
  if (!has.error && has.status === 0) {
    const r = spawnSync(py, ['-c', WX, film, String(o.wxmodel && o.wxmodel !== true ? o.wxmodel : 'medium.en')], { encoding: 'utf8', timeout: 1800000, maxBuffer: 1 << 28 });
    try { const list = JSON.parse((r.stdout || '').trim().split('\n').pop()); if (Array.isArray(list)) { fs.writeFileSync(wf, JSON.stringify(list)); wordsFile = wf; source = 'whisperX'; } } catch { }
  }
}
if (wordsFile) {
  const J = JSON.parse(fs.readFileSync(wordsFile, 'utf8')), list = Array.isArray(J) ? J : (J.word_segments || (J.segments || []).flatMap(s => s.words || []));
  W = list.filter(x => x.start !== undefined).map(x => ({ raw: String(x.word ?? x.text ?? '').trim(), start: +x.start, end: +(x.end ?? x.start) }));
  source = source || (wordsFile === wf ? 'whisperX, saved' : path.basename(wordsFile));
} else {
  source = 'whisper.cpp (its word times blur pauses: a short gap may be missed; whisperX in ODYSSEUS_PY measures them exactly)';
  const jf = film + '.transcript.json';
  if (!fs.existsSync(jf) || fs.statSync(jf).mtimeMs < fs.statSync(film).mtimeMs) {
    const r = spawnSync(process.execPath, [path.join(here, 'transcript.mjs'), film, script, '--max', '100', ...(o.whisper ? ['--whisper', String(o.whisper)] : []), ...(o.model ? ['--model', String(o.model)] : [])], { encoding: 'utf8', timeout: 1800000 });
    if (!fs.existsSync(jf)) { console.error(((r.stderr || '') + (r.stdout || '')).trim().split('\n').slice(0, 2).join(' ') || 'whisper did not run'); process.exit(1); }
  }
  const J = JSON.parse(fs.readFileSync(jf, 'utf8'));
  for (const s of J.transcription || []) {
    const raw = String(s.text || '').trim(), from = (s.offsets ? s.offsets.from : 0) / 1000, to = (s.offsets ? s.offsets.to : 0) / 1000;
    if (/^\[.*\]$/.test(raw)) continue; // [BLANK_AUDIO], [Music]
    if (!/\w/.test(raw)) { if (W.length && /[.?!]/.test(raw)) W[W.length - 1].raw += raw; continue; } // a full stop on its own ends the last word's sentence
    W.push({ raw, start: from, end: Math.max(from, to) });
  }
}
W = W.filter(x => /\w/.test(x.raw)).sort((a, b) => a.start - b.start).map(x => ({ ...x, w: norm(x.raw).join(' ') }));
if (!W.length) { console.error('No words heard in ' + film + ': nothing to tighten (is it the right file?)'); process.exit(1); }

// 4. the script: its sentences (a line said twice on purpose is kept), its doubled words, and where it marks a beat
const st = fs.readFileSync(script, 'utf8'), heardLines = st.split(/\r?\n/).map(l => (l.match(/\bHEAR:\s*(.*)$/i) || [])[1]).filter(Boolean);
const spoken = (heardLines.length ? heardLines : st.split(/\r?\n/).filter(l => !/^\s*(\[|#|SEE:)/i.test(l))).join(' ');
const scriptSentences = spoken.replace(/\[(?:beat|pause)\]|\((?:beat|pause)\)/gi, '.').split(/[.?!]+/).map(s => norm(s).join(' ')).filter(Boolean);
const scriptWords = norm(spoken.replace(/\[(?:beat|pause)\]|\((?:beat|pause)\)/gi, ' '));
const beatWords = new Set([...spoken.matchAll(/([\w'’-]+)[\s.,!?;:]*(?:\[(?:beat|pause)\]|\((?:beat|pause)\))/gi)].map(m => norm(m[1]).join(' ')));
const scriptDoubles = new Set(scriptWords.filter((x, i) => x === scriptWords[i + 1]));
const scriptFillers = new Set(scriptWords.filter(x => /^(um+|uh+|er+m?|ah+|hmm+|mm+)$/.test(x)));
const NUM = /^(\d[\d,.]*%?|zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|billion|trillion|half|dozen|first|second|third)$/;

// 5. what goes: fillers and restarts, then retakes (the earlier take of a sentence said again within 10 s)
const why_ = new Map(), drop = (i, r) => { if (!why_.has(i)) why_.set(i, r); };
W.forEach((x, i) => {
  if (/^(um+|uh+|er+m?|ah+|hmm+|mm+)$/.test(x.w) && !scriptFillers.has(x.w)) drop(i, `filler "${x.w}"`);
  else if (/[a-z]-$/i.test(x.raw.replace(/[.,!?]+$/, ''))) drop(i, `restart "${x.raw}"`);
  else if (i + 1 < W.length && x.w === W[i + 1].w && W[i + 1].start - x.end < 0.5 && !scriptDoubles.has(x.w)) drop(i, `restart "${x.w} ${x.w}"`);
});
// sentences: a full stop, a question or exclamation mark, or a pause over 0.45 s ends one
const S = []; { let cur = []; W.forEach((x, i) => { cur.push(i); const next = W[i + 1]; if (!next || /[.?!]["”']?$/.test(x.raw) || next.start - x.end > 0.45) { S.push(cur); cur = []; } }); }
const words = s => s.filter(i => !why_.has(i)).map(i => W[i].w), text = s => words(s).join(' ');
const lcs = (a, b) => { const L = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0)); for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]); return L[0][0]; };
const inScript = t => scriptSentences.filter(x => x === t).length;
for (let a = 0; a < S.length; a++) {
  const A = words(S[a]); if (A.length < 2) continue;
  for (let b = a + 1; b < S.length; b++) {
    const B = words(S[b]); if (!B.length) continue;
    if (W[S[b][0]].start - W[S[a][S[a].length - 1]].end > WITHIN) break;
    if (A[0] !== B[0] || A.length > B.length + 2 || lcs(A, B) / A.length < 0.8) continue;
    const ta = text(S[a]), tb = text(S[b]);
    if (ta === tb ? inScript(ta) >= 2 : inScript(ta) >= 1 && inScript(tb) >= 1) continue; // the script says both: a refrain, not a retake
    S[a].forEach(i => drop(i, `retake "${A.slice(0, 6).join(' ')}${A.length > 6 ? '...' : ''}", the take at ${fmt(W[S[b][0]].start)} wins`)); break;
  }
}

// 6. the cut list: removed words with the silence around them, and gaps over the line between kept words
function fmt(t) { return `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`; }
const cuts = [], kept = W.map((x, i) => i).filter(i => !why_.has(i)), kept_ = { beats: 0, numbers: 0 };
const add = (from, to, reasons, kind) => { if (to - from > 0.05) cuts.push({ from: +from.toFixed(2), to: +to.toFixed(2), seconds: +(to - from).toFixed(2), kind, why: [...new Set(reasons)].join('; ') }); };
if (kept.length && kept[0] > 0) add(Math.max(0, W[0].start - PRE), W[kept[0]].start - PRE, W.slice(0, kept[0]).map((x, i) => why_.get(i)), why_.get(0).split(' ')[0]);
for (let k = 0; k + 1 < kept.length; k++) {
  const a = W[kept[k]], b = W[kept[k + 1]], between = [];
  for (let i = kept[k] + 1; i < kept[k + 1]; i++) between.push(why_.get(i));
  if (between.length) { add(a.end + AIR, b.start - PRE, between, between[0].split(' ')[0]); continue; }
  const gap = b.start - a.end; if (gap <= GAP) continue;
  if (NUM.test(b.w)) { kept_.numbers++; continue; } // the pause before a number stays
  if (beatWords.has(a.w)) { kept_.beats++; continue; } // a beat the script marks stays
  add(a.end + AIR, b.start - PRE, [`gap of ${gap.toFixed(2)} s after "${a.w}"`], 'gap');
}
if (!kept.length) add(Math.max(0, W[0].start - PRE), W[W.length - 1].end, [...why_.values()], 'retake');
const count = k => cuts.flatMap(c => c.why.split('; ')).filter(r => r.startsWith(k)).length, total = cuts.reduce((s, c) => s + c.seconds, 0);
for (const c of cuts) console.log(`CUT ${fmt(c.from)} to ${fmt(c.to)} (${c.seconds.toFixed(2)} s): ${c.why}`);
const out = o.out && o.out !== true ? String(o.out) : film + '.tighten.json';
fs.writeFileSync(out, JSON.stringify({ film: path.resolve(film), shape, air: AIR, talking, why, source, words: W.length, cuts, keptPauses: kept_, ran: new Date().toISOString() }, null, 1));
const summary = `${count('retake')} retake${count('retake') === 1 ? '' : 's'}, ${count('filler') + count('restart')} filler${count('filler') + count('restart') === 1 ? '' : 's'} or restart${count('filler') + count('restart') === 1 ? '' : 's'}, ${count('gap')} gap${count('gap') === 1 ? '' : 's'} over ${GAP} s`;
const keptNote = kept_.numbers + kept_.beats ? ` Kept: ${kept_.numbers} pause${kept_.numbers === 1 ? '' : 's'} before a number, ${kept_.beats} beat${kept_.beats === 1 ? '' : 's'} the script marks.` : '';
if (o.check && talking && cuts.length) console.log(`REFUSED ${cuts.length} thing${cuts.length > 1 ? 's' : ''} left to cut in talking footage (${summary}): make the cuts above, ${AIR.toFixed(2)} s of air each (${shape}), or mark a meant pause in the script with [beat] after its word.`);
console.log(`Tighten: ${W.length} words heard (${source}), ${cuts.length ? `${cuts.length} cut${cuts.length > 1 ? 's' : ''} (${summary}), ${total.toFixed(1)} s to lose` : 'nothing to cut: no retake, filler or gap over ' + GAP + ' s'}; ${shape}, ${AIR.toFixed(2)} s of air per cut.${keptNote}${talking ? '' : ` Not judged: not talking footage (${why}).`} Written: ${out}`);
process.exit(o.check && talking && cuts.length ? 2 : 0);
