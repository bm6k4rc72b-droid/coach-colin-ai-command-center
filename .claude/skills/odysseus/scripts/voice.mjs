#!/usr/bin/env node
// The voice of a video, made free on the maker's own machine: which local voice model fits, a narration read line by line with
// every take kept, one sentence redone without the rest, takes scored and the best picked, several characters each keeping their
// own voice across episodes, directions turned into a paid tool's tags, and who speaks when in a recording. guides/voice.md
//   node scripts/voice.mjs engines [--lang ar] [--clone yes] [--design yes] [--dialogue yes] [--timed yes] [--python no] [--on cpu|mac|windows]
//        the free voice models that fit, with licence, what they run on and an ODYSSEUS_VOICE_CMD to start from. Installs nothing.
//   node scripts/voice.mjs narrate <project> [--lang en] [--takes 2] [--only 4,7-9] [--show name]
//        script.txt's HEAR lines read one clip each (dub.mjs voice underneath), a changed line is the only one made again, then
//        stitched into <project>/voice/narration.wav with the pauses from voice-direction.md. "Ana: ..." lines are Ana's.
//        A copied voice ("ref" in voices.json) needs that person's yes under People and voices in rights.md.
//   node scripts/voice.mjs stitch <project> [--gap 0.25]        the picked clips joined again (after dub.mjs pick)
//   node scripts/voice.mjs score <folder> [--ref sample.wav] [--words-per-second 2.6] [--repick yes]
//        every take measured (length, pace, level, clipping, gaps; plus ODYSSEUS_VOICE_SCORE_CMD and ODYSSEUS_VOICE_SIM_CMD if set)
//   node scripts/voice.mjs compare "<one line>" [--out compare]  the same line through every model in ODYSSEUS_VOICE_CMDS, side by side
//   node scripts/voice.mjs tags voice-direction.md [--out v3.txt] the directions as ElevenLabs v3 audio tags, within a tag budget
//   node scripts/voice.mjs speakers <audio or film> [--rttm file] [--words film.mp4.transcript.json] [--out speakers.json]
//        who speaks when: a diarizer's RTTM (or ODYSSEUS_DIARIZE_CMD), turned into turns and talk time, words labelled by speaker
//   node scripts/voice.mjs audition "<one line>" [--voices alloy,ash,coral] [--tones "calm|warm, slow"] [--out audition]
//        the same line in several voices and tones on one page, blind (A, B, C...), so the maker picks by ear
//   node scripts/voice.mjs choose <project> --audition <folder> --pick C [--who Ana]   the maker's pick into voices.json
//   node scripts/voice.mjs clone <project> --person "<name>" --sample their.wav [--gender F|M] [--run yes]
//        the maker's (or a consenting person's) own voice as a Supertonic style, free and local; their yes in rights.md first
//   node scripts/voice.mjs openai quote <project> [--model gpt-4o-mini-tts]   what OpenAI's voice would cost for script.txt
//   node scripts/voice.mjs openai <textfile> <out.wav> --project <dir> [--voice alloy] [--model gpt-4o-mini-tts] [--tone "calm"] [--pay yes]
//        PAID and opt-in: OpenAI's speech, as an ODYSSEUS_VOICE_CMD. A dry run unless --pay yes; checks and logs the project's spend cap
//   node scripts/voice.mjs test
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { WRITE } from './lora.mjs';
import { personGate } from './local.mjs';

const KNOWN = { engines: 'lang clone design dialogue timed python on paid', audition: 'voices tones out pay', choose: 'audition pick who', clone: 'person sample gender run steps', openai: 'project voice model tone pay', narrate: 'lang takes only show pay', stitch: 'gap', score: 'ref words-per-second repick', compare: 'out pay', tags: 'out', speakers: 'rttm words out', test: '' };
function opts(list, cmd) {
  const o = { _: [] }, ok = (KNOWN[cmd] ?? '').split(' ');
  for (let i = 0; i < list.length; i++) { const k = list[i]; if (!k.startsWith('--')) { o._.push(k); continue } if (!ok.includes(k.slice(2))) throw Error(`voice.mjs ${cmd} has no ${k}`); const v = list[++i]; if (v === undefined || v.startsWith('--')) throw Error(`${k} needs a value after it`); o[k.slice(2)] = v }
  return o;
}
const here = p => fileURLToPath(new URL(p, import.meta.url));
const need = (f, what) => { if (!f || !fs.existsSync(f)) throw Error(`${what}: ${f ? `no file at ${f}` : 'missing'}`); return f };
const yes = v => v !== undefined && !/^(no|false|0)$/i.test(v);
const BRAIN = process.env.ODYSSEUS_BRAIN || path.join(os.homedir(), '.odysseus');
function ff(args, what) { const r = spawnSync('ffmpeg', ['-hide_banner', '-nostdin', '-y', ...args], { encoding: 'utf8', maxBuffer: 1 << 27 }); if (r.error) throw Error('This needs ffmpeg: install it and run again'); if (r.status) throw Error(`${what}: ${r.stderr.trim().split('\n').pop()}`); return r.stderr }
const dur = f => Number((spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { encoding: 'utf8' }).stdout || '').trim()) || 0;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const srtTime = s => { const ms = Math.round(s * 1000), h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, x = Math.floor(ms / 1000) % 60; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}` };
// a voice command that spends money (voice.mjs openai, or anything carrying --pay): every run that would use it needs its own --pay yes,
// with the number of reads said first, so a command saved once does not spend on every audition, take and compare
export const paidCmd = cmd => Array.isArray(cmd) && cmd.some((a, i) => a === '--pay' || (a === 'openai' && /voice\.mjs$/.test(String(cmd[i - 1] || ''))));
function payGate(o, cmds, reads, what) {
  if (!cmds.some(paidCmd)) return;
  if (o.pay !== 'yes') throw Error(`${what} would make ${reads} paid read${reads === 1 ? '' : 's'} with a paid voice. Quote it (voice.mjs openai quote <project>), and after the maker's yes run it again with --pay yes`);
  console.log(`${reads} paid reads; each checks the project's cap first and is logged.`);
}
const fill = (cmd, val) => cmd.map(a => String(a).replace(/\{(\w+)\}/g, (m, x) => val[x] ?? m));

// ---------- which free voice model ----------
// clone: copies a voice from a sample; design: a voice from a description; dialogue: several speakers in one go; timed: the read
// can be told how long to take; python: needs Python; on: where it runs. cmd: a start for ODYSSEUS_VOICE_CMD where the tool has a
// plain command line; otherwise wrap its own example in a small script that reads {textfile} and writes {out}. Licences are the
// code's: check the model weights' own terms before money is made, and nothing is installed without the maker's yes.
export const ENGINES = [
  { id: 'computer', name: 'The computer\'s own voice', licence: 'part of the system', langs: 'any installed', python: false, on: 'cpu', why: 'instant, free, sounds like a computer: tests and drafts' },
  { id: 'kokoro', name: 'Kokoro (82M)', url: 'https://github.com/hexgrad/kokoro', licence: 'Apache-2.0', langs: 'en es fr hi it ja pt zh', python: true, on: 'cpu', why: 'natural, fast, fixed voices; the usual free narrator' },
  { id: 'paradee', name: 'Kokoro in the browser (paradee)', url: 'https://github.com/sahilmahendrakar/paradee', licence: 'Apache-2.0', langs: 'en', python: false, on: 'cpu', why: 'a tiny Kokoro with no Python, CPU or browser' },
  { id: 'piper', name: 'Piper Plus', url: 'https://github.com/ayutaz/piper-plus', licence: 'MIT', langs: 'en ko sv de fr es and more', python: false, on: 'cpu', cmd: ['piper', '--model', '{voice}', '--input_file', '{textfile}', '--output_file', '{out}'], why: 'offline, small, Korean and Swedish, also in the browser' },
  { id: 'sherpa', name: 'sherpa-onnx', url: 'https://github.com/k2-fsa/sherpa-onnx', licence: 'Apache-2.0', langs: 'many (per model)', python: false, on: 'cpu', cmd: ['sherpa-onnx-offline-tts', '--vits-model={voice}', '--output-filename={out}', '{text}'], diarize: true, why: 'one npm package or binary for voice, speech to text and who-speaks-when; fits the no-Python rule' },
  { id: 'edge', name: 'Edge neural voices (edge-tts, lobe-tts)', url: 'https://github.com/rany2/edge-tts', licence: 'LGPL/MIT tools; the service\'s own terms', langs: '70+', python: true, on: 'net', cmd: ['edge-tts', '--file', '{textfile}', '--voice', '{voice}', '--write-media', '{out}'], why: 'natural and free with no key, but needs the internet and its terms for commercial use are unclear: ask the maker' },
  { id: 'voxcpm', name: 'VoxCPM', url: 'https://github.com/OpenBMB/VoxCPM', licence: 'Apache-2.0', langs: '30', clone: true, design: true, python: true, on: 'gpu', why: 'voice design from words and cloning in 30 languages' },
  { id: 'qwen3', name: 'Qwen3-TTS (speech.cpp, qwen3-tts, ElBruno.QwenTTS)', url: 'https://github.com/nyosegawa/speech.cpp', licence: 'MIT', langs: '10', clone: true, python: false, on: 'cpu', diarize: true, why: 'a local neural voice and cloning with no Python; speech.cpp also tells who speaks when' },
  { id: 'gpt-sovits', name: 'GPT-SoVITS (gsv.cpp, GSV-TTS-Lite, Genie-TTS)', url: 'https://github.com/RVC-Boss/GPT-SoVITS', licence: 'MIT', langs: 'en ja zh ko yue', clone: true, python: true, on: 'gpu', why: 'clone the maker\'s own voice from a short sample; gsv.cpp runs on any GPU through Vulkan, Genie-TTS on a CPU' },
  { id: 'index-tts', name: 'IndexTTS-2', url: 'https://github.com/index-tts/index-tts', licence: 'own licence: read it', langs: 'en zh', clone: true, timed: true, python: true, on: 'gpu', why: 'a cloned voice that can be told how long a line takes ({seconds})' },
  { id: 't5gemma', name: 'T5Gemma-TTS', url: 'https://github.com/Aratako/T5Gemma-TTS', licence: 'MIT', langs: 'en ja', clone: true, timed: true, python: true, on: 'gpu', why: 'set the length of each line, with a cloned voice' },
  { id: 'moss-nano', name: 'MOSS-TTS-Nano', url: 'https://github.com/OpenMOSS/MOSS-TTS-Nano', licence: 'Apache-2.0', langs: 'en zh', clone: true, python: true, on: 'cpu', why: 'cloning on a CPU' },
  { id: 'moss-ttsd', name: 'MOSS-TTSD / MOSS-TTS', url: 'https://github.com/OpenMOSS/MOSS-TTSD', licence: 'Apache-2.0', langs: 'en zh', clone: true, design: true, dialogue: true, python: true, on: 'gpu', why: 'a two-person podcast or dialogue with natural turn-taking' },
  { id: 'higgs', name: 'Higgs Audio Studio', url: 'https://github.com/Saganaki22/Higgs-Audio-v3-Studio', licence: 'read it', langs: 'many', clone: true, dialogue: true, python: false, on: 'windows', why: 'cloning and multi-speaker dialogue on Windows with no Python' },
  { id: 'chatterbox', name: 'Chatterbox', url: 'https://github.com/resemble-ai/chatterbox', licence: 'MIT', langs: 'en (+ multilingual model)', clone: true, python: true, on: 'gpu', why: 'cloning from a short sample, with an emotion knob' },
  { id: 'zonos', name: 'Zonos (and zonos-api)', url: 'https://github.com/Zyphra/Zonos', licence: 'Apache-2.0', langs: 'en de fr ja zh', clone: true, python: true, on: 'gpu', why: 'cloning with emotion, rate and pitch; zonos-api serves it like an OpenAI endpoint' },
  { id: 'ming', name: 'Ming TTS', url: 'https://github.com/inclusionAI/Ming-3.0-tts', licence: 'MIT', langs: 'en zh', clone: true, design: true, python: true, on: 'gpu', why: 'takes acting directions (whisper, laugh, pace)' },
  { id: 'emotivoice', name: 'EmotiVoice', url: 'https://github.com/netease-youdao/EmotiVoice', licence: 'Apache-2.0', langs: 'en zh', python: true, on: 'gpu', why: 'emotion-directed reads' },
  { id: 'voxtream', name: 'VoXtream', url: 'https://github.com/herimor/voxtream', licence: 'Apache-2.0', langs: 'many', clone: true, python: true, on: 'cpu', why: 'cloning in many languages on a CPU' },
  { id: 'breeze', name: 'Breeze-TTS-2.cpp / AstraTTS', url: 'https://github.com/HoppouAI/Breeze-TTS-2.cpp', licence: 'Apache-2.0 / MIT', langs: 'en zh', clone: true, design: true, python: false, on: 'cpu', why: 'cloning and design with no Python' },
  { id: 'fish-local', name: 'Fish Speech in Docker', url: 'https://github.com/EvilFreelancer/docker-fish-speech-server', licence: 'MIT server; model weights have their own terms', langs: 'many', clone: true, python: false, on: 'gpu', why: 'Fish-quality cloning run locally instead of the paid service' },
  { id: 'izwi', name: 'izwi / voicehub / folivox', url: 'https://github.com/izwi-ai/izwi', licence: 'Apache-2.0', langs: 'many', clone: true, python: true, on: 'gpu', why: 'several local models behind one API, to try them in one call' },
  { id: 'mlx', name: 'mlx-speech / Vocello', url: 'https://github.com/appautomaton/mlx-speech', licence: 'MIT', langs: 'en and more', clone: true, design: true, dialogue: true, python: true, on: 'mac', why: 'cloning, dialogue and voice design on Apple Silicon' },
  { id: 'headtts', name: 'HeadTTS', url: 'https://github.com/met4citizen/HeadTTS', licence: 'MIT', langs: 'en', python: false, on: 'cpu', why: 'voice plus word times plus mouth shapes in one step, for lip sync' },
  { id: 'applio', name: 'Applio (voice conversion)', url: 'https://github.com/IAHispano/Applio', licence: 'MIT', langs: 'any (changes a recording)', clone: true, python: true, on: 'gpu', why: 'the maker reads it, the model changes it into another (consented) voice' },
  { id: 'tts-arabic', name: 'tts_arabic', url: 'https://github.com/nipponjo/tts_arabic', licence: 'MIT', langs: 'ar', python: true, on: 'cpu', why: 'offline Arabic narration' },
  { id: 'africa', name: 'AfriSpeech africa-tts', url: 'https://github.com/AfriSpeech/africa-tts', licence: 'MIT', langs: '92 African languages', python: true, on: 'cpu', why: 'voice-over in African languages on a CPU' },
  { id: 'aivis', name: 'AivisSpeech', url: 'https://github.com/Aivis-Project/AivisSpeech', licence: 'LGPL-3.0', langs: 'ja', python: false, on: 'cpu', why: 'expressive Japanese and anime voices' },
  { id: 'pratidhvani', name: 'pratidhvani', url: 'https://github.com/svayatta/pratidhvani', licence: 'Apache-2.0', langs: 'hi ta bn and more', clone: true, python: true, on: 'gpu', why: 'cloning that keeps a regional accent, with consent records' },
  { id: 'dectalk', name: 'DECtalk', url: 'https://github.com/dectalk/dectalk', licence: 'read it', langs: 'en es de', python: false, on: 'cpu', cmd: ['say', '-fi', '{textfile}', '-fo', '{out}'], why: 'the retro robot voice, for meme and retro styles' },
  { id: 'supertonic', name: 'Supertonic 3 (archived)', url: 'https://github.com/supertone-oss-archive/supertonic', licence: 'MIT code; model OpenRAIL-M (use rules: read it)', langs: 'ar bg hr cs da nl en et fi fr de el hi hu id it ja ko lv lt pl pt ro ru sk sl es sv tr uk vi', python: false, on: 'cpu', cmd: ['node', 'example_onnx.js', '--voice-style', '{voice}', '--text', '{text}', '--lang', '{lang}', '--n-test', '1', '--save-dir', '{outdir}'], why: 'fast on a CPU in 31 languages from Node; preset voices (M1-M5, F1-F5) or a style made with voice.mjs clone. No longer developed' },
  { id: 'supertonic-clone', name: 'Supertonic 3 voice styles (supertonic3-voice-clone)', url: 'https://github.com/saurabhv749/supertonic3-voice-clone', licence: 'MIT code; model OpenRAIL-M: the person\'s permission, no deception, say it is AI', langs: 'as Supertonic 3', clone: true, python: true, on: 'cpu', why: 'one recording becomes a style file Supertonic reads (6 to 30 minutes of tuning, GPU or CPU); keeps who it is, less of how they act' },
  { id: 'openai', name: 'OpenAI speech (gpt-4o-mini-tts, tts-1, tts-1-hd)', url: 'https://platform.openai.com/docs/guides/text-to-speech', licence: 'paid service: its terms; tell viewers the voice is AI', langs: 'many', design: true, paid: true, python: false, on: 'net', cmd: ['node', 'scripts/voice.mjs', 'openai', '{textfile}', '{out}', '--project', '<project>', '--voice', '{voice}', '--tone', '{tone}', '--pay', 'yes'], why: 'PAID per use, opt-in: fixed voices told how to speak ("calm, warm"); the text goes to OpenAI. Quote first (voice.mjs openai quote)' },
  { id: 'xtts-new', name: 'XTTSv2 fine-tuning', url: 'https://github.com/anhnh2002/XTTSv2-Finetuning-for-New-Languages', licence: 'Coqui licence (non-commercial): read it', langs: 'a new one you train', clone: true, python: true, on: 'gpu', why: 'teach a voice a language no model speaks yet' },
];
export function pickEngines(q = {}) {
  const want = k => q[k] !== undefined && yes(q[k]);
  return ENGINES.filter(e => (!e.paid || want('paid')) && (!want('clone') || e.clone) && (!want('design') || e.design) && (!want('dialogue') || e.dialogue) && (!want('timed') || e.timed)
    && (q.python === undefined || yes(q.python) || !e.python) && (!q.on || e.on === q.on || (q.on !== 'net' && e.on === 'cpu'))
    && (!q.lang || e.langs.split(/[\s,]+/).includes(q.lang) || /many|any|\d|more/.test(e.langs)));
}
function engines(o) {
  const list = pickEngines(o); if (!list.length) { console.log('No free model listed fits all of that. Drop one wish (--python, --on) or use a paid voice tool (ask the maker, quote the price first).'); return 2 }
  for (const e of list) console.log(`${e.name}  [${e.licence}; ${e.on}${e.python ? ', Python' : ', no Python'}; ${e.langs}${e.clone ? '; clones' : ''}${e.design ? '; designs' : ''}${e.dialogue ? '; dialogue' : ''}${e.timed ? '; timed lines' : ''}]\n  ${e.why}${e.url ? `\n  ${e.url}` : ''}${e.cmd ? `\n  ODYSSEUS_VOICE_CMD=${JSON.stringify(e.cmd)}` : ''}`);
  console.log('\nInstall nothing without the maker\'s yes. A copied voice needs that person\'s written yes in rights.md (guides/voice.md, "Copy a voice").'); return 0;
}

// ---------- the narration ----------
// HEAR lines of script.txt, each with its speaker ("Ana: words"), and the pause before it from voice-direction.md
export function said(script, direction = '') {
  const pauses = {}; for (const b of direction.split(/^##\s+/m).slice(1)) { const line = b.split('\n')[0].replace(/^\[[^\]]*\]\s*/, '').trim(), p = (b.match(/^Pause before:\s*(\w+)/mi) || [])[1]; if (p) pauses[line] = p.toLowerCase() }
  return script.split(/\r?\n/).flatMap(l => { const h = l.match(/\bHEAR:\s*(.*)$/i); if (!h || !h[1].trim()) return []; const full = h[1].trim(), m = full.match(/^([A-Z][\p{L}' -]{0,30}):\s+(.+)$/u); return [{ who: m ? m[1].trim() : 'default', text: m ? m[2] : full, pause: pauses[full] || 'none' }] });
}
// a rough time per line, only so the clips have slots: 2.6 words a second and the pause before it
export function timeline(lines, wps = 2.6) {
  let t = 0; return lines.map(l => { t += l.pause === 'long' ? 0.6 : l.pause === 'short' ? 0.3 : 0.15; const s = Math.max(1, l.text.split(/\s+/).length / wps), c = { ...l, start: t, end: t + s }; t += s; return c });
}
// the cast: each speaker's voice, from <project>/voices.json, the show's cast in the brain, then the default. A sample to copy is
// refused unless rights.md has that person's yes (lora.mjs consented, the same check as a face)
export function castFor(project, lines, show) {
  const read = f => fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {}, showFile = show ? path.join(BRAIN, 'voices', show.replace(/[^\w-]/g, '_') + '.json') : null;
  const all = { ...(showFile ? read(showFile) : {}), ...read(path.join(project, 'voices.json')) }, out = {};
  for (const name of new Set(['default', ...lines.map(l => l.who)])) {
    const v = { ...(all[name] || (name === 'default' ? {} : all.default) || {}) };
    if (v.ref || v.clone || (v.voice && /\.(wav|mp3|flac|ogg|m4a|aac|opus)$/i.test(v.voice))) {
      const who = name === 'default' ? (v.person || '') : (v.person || name);
      voiceYes(project, who, `${name === 'default' ? 'The narrator' : name}'s voice is copied from ${v.ref || v.voice}`); if (v.voice && !v.ref && !v.clone) v.ref = v.voice;
      if (v.ref) v.ref = need(path.resolve(project, v.ref), `${name}'s voice sample`); v.consent = `rights.md, ${who}`;
    }
    out[name] = v;
  }
  if (showFile) { fs.mkdirSync(path.dirname(showFile), { recursive: true }); const keep = read(showFile); for (const [n, v] of Object.entries(out)) if (!keep[n] && (v.voice || v.ref)) keep[n] = { ...v, ref: v.ref ? path.resolve(v.ref) : undefined, consent: undefined }; fs.writeFileSync(showFile, JSON.stringify(keep, null, 1)) }
  return out;
}
// a copied voice needs a real person's dated yes that covers the voice (local.mjs personGate, the same reader as a face). "invented"
// is no answer for a recording: a sample is someone's voice
export function voiceYes(project, who, what) {
  if (!who) throw Error(`${what}, but nobody is named: add "person": "<their name>" and a row for them under People and voices in ${path.join(project, 'rights.md')} (${WRITE})`);
  let said; try { said = personGate(project, who, 'voice') } catch (e) { throw Error(`${what}: ${e.message}. Nobody's voice is copied without it`) }
  if (said === 'invented') throw Error(`${what}, but ${who}'s row says invented: a recording is a real person's voice. Their yes (${WRITE}), or a designed voice instead of a sample`);
  return said;
}
function narrate(o) {
  const project = need(o._[0], 'The project folder'), script = fs.readFileSync(need(path.join(project, 'script.txt'), 'script.txt'), 'utf8'), dirf = path.join(project, 'voice-direction.md');
  const lines = said(script, fs.existsSync(dirf) ? fs.readFileSync(dirf, 'utf8') : ''); if (!lines.length) throw Error('script.txt has no HEAR: lines to read');
  const lang = (o.lang || 'en').toLowerCase(), voice = path.join(project, 'voice'), cast = castFor(project, lines, o.show), cues = timeline(lines); fs.mkdirSync(voice, { recursive: true });
  const srt = path.join(voice, `narration.${lang}.srt`); fs.writeFileSync(srt, cues.map((c, i) => `${i + 1}\n${srtTime(c.start)} --> ${srtTime(c.end)}\n${c.text}\n`).join('\n'));
  // dub.mjs's voices.json: one entry per speaker, with the lines that are theirs
  const by = {}; cues.forEach((c, i) => (by[c.who] ||= []).push(i + 1));
  const vj = { default: cast.default || {} }; for (const [n, ls] of Object.entries(by)) if (n !== 'default') vj[n] = { ...cast[n], lines: ls.join(',') };
  for (const v of Object.values(vj)) if (v.ref && !v.consent) throw Error('a copied voice lost its consent'); // castFor sets it
  const vf = path.join(voice, 'voices.json'); fs.writeFileSync(vf, JSON.stringify(vj, null, 1));
  { const cmd = process.env.ODYSSEUS_VOICE_CMD ? JSON.parse(process.env.ODYSSEUS_VOICE_CMD) : null; payGate(o, cmd ? [cmd] : [], (o.only ? String(o.only).split(',').length : lines.length) * Number(o.takes || 1), 'This narration (at most)') }
  const r = spawnSync(process.execPath, [here('dub.mjs'), 'voice', srt, '--out', path.join(voice, 'clips'), '--voices', vf, '--lang', lang, ...(o.takes ? ['--takes', o.takes] : []), ...(o.only ? ['--only', o.only] : [])], { encoding: 'utf8', maxBuffer: 1 << 26 });
  // dub.mjs judges fit against the rough slots: a narration has no fixed slot, so "too long" is not a fault here
  const out = (r.stdout || '').split('\n').filter(l => !/too long for its|Fix these|Next: node scripts\/dub/.test(l)).join('\n').trim(); if (out) console.log(out);
  if (r.status === 1 || !fs.existsSync(path.join(voice, 'clips', 'takes.json'))) throw Error((r.stderr || r.stdout || 'The voice could not be made').trim().split('\n').pop());
  return stitch({ _: [project] });
}
function stitch(o) {
  const project = need(o._[0], 'The project folder'), voice = path.join(project, 'voice'), clips = path.join(voice, 'clips'), book = JSON.parse(fs.readFileSync(need(path.join(clips, 'takes.json'), 'The voiced lines (run narrate first)'), 'utf8'));
  const dirf = path.join(project, 'voice-direction.md'), lines = said(fs.readFileSync(path.join(project, 'script.txt'), 'utf8'), fs.existsSync(dirf) ? fs.readFileSync(dirf, 'utf8') : ''), gap = Number(o.gap ?? 0.25);
  const files = lines.map((_, i) => path.join(clips, `cue_${String(i + 1).padStart(3, '0')}.wav`)), gone = files.flatMap((f, i) => fs.existsSync(f) ? [] : [i + 1]); if (gone.length) throw Error(`Line ${gone.join(', ')} has no clip yet: run narrate`);
  const stale = lines.flatMap((l, i) => book.lines[i + 1] && book.lines[i + 1].text !== l.text ? [i + 1] : []); if (stale.length) throw Error(`The words of line ${stale.join(', ')} changed after they were voiced: run narrate (only those are made again)`);
  if (!(gap >= 0 && gap <= 3)) throw Error('--gap is seconds between lines, 0 to 3');
  const silence = s => `anullsrc=r=48000:cl=mono,atrim=0:${s.toFixed(3)}`, inputs = [];
  // before each line: a short lead-in for the first, then the pause its direction asks for
  files.forEach((f, i) => { const p = i ? (lines[i].pause === 'long' ? 0.6 : lines[i].pause === 'short' ? 0.35 : gap) : 0.1; inputs.push('-f', 'lavfi', '-i', silence(p), '-i', f) });
  const chain = files.map((_, i) => `[${2 * i + 1}:a]aresample=48000,aformat=channel_layouts=mono,afade=t=in:d=0.012,areverse,afade=t=in:d=0.02,areverse[c${i}]`).join(';') + ';' + files.map((_, i) => `[${2 * i}:a][c${i}]`).join('') + `concat=n=${files.length * 2}:v=0:a=1,apad=pad_dur=0.3,loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000[o]`;
  const out = path.join(voice, 'narration.wav'); ff([...inputs, '-filter_complex', chain, '-map', '[o]', '-c:a', 'pcm_s16le', out], 'The narration');
  console.log(`Wrote ${out}: ${files.length} lines, ${dur(out).toFixed(1)} s, every seam faded so a redone line does not click. Listen to ${path.join(clips, 'review.html')}; another take: dub.mjs pick ${clips} 4=2, then voice.mjs stitch ${project}`); return 0;
}

// ---------- which take is best ----------
// measured, not guessed: length, words a second, level, clipping, long gaps inside the line
export function measure(file, words) {
  const s = dur(file), t = ff(['-i', file, '-af', 'volumedetect,silencedetect=n=-40dB:d=0.45', '-f', 'null', '-'], `Could not hear ${file}`);
  const max = Number((/max_volume: (-?[\d.]+)/.exec(t) || [])[1] ?? -91), mean = Number((/mean_volume: (-?[\d.]+)/.exec(t) || [])[1] ?? -91), gaps = [...t.matchAll(/silence_duration: ([\d.]+)/g)].map(m => +m[1]);
  return { seconds: +s.toFixed(2), wps: s ? +(words / s).toFixed(2) : 0, max, mean, gaps: gaps.length };
}
export function judge(m, want = 2.6) {
  const bad = []; if (m.seconds < 0.15 || m.max < -45) bad.push('silent'); if (m.max > -0.1) bad.push('clips'); if (m.wps && (m.wps > want * 1.45 || m.wps < want * 0.55)) bad.push(m.wps > want ? 'rushed' : 'dragged'); if (m.gaps > 1) bad.push(`${m.gaps} long gaps`);
  return bad;
}
function score(o) {
  const dir = need(o._[0], 'The folder of takes (with takes.json)'), book = JSON.parse(fs.readFileSync(need(path.join(dir, 'takes.json'), 'takes.json'), 'utf8')), want = Number(o['words-per-second'] || 2.6);
  const sc = process.env.ODYSSEUS_VOICE_SCORE_CMD ? JSON.parse(process.env.ODYSSEUS_VOICE_SCORE_CMD) : null, sim = process.env.ODYSSEUS_VOICE_SIM_CMD ? JSON.parse(process.env.ODYSSEUS_VOICE_SIM_CMD) : null;
  if (sim && !o.ref) throw Error('ODYSSEUS_VOICE_SIM_CMD compares to a sample: add --ref sample.wav');
  const num = (cmd, val) => { const r = spawnSync(cmd[0], fill(cmd.slice(1), val), { encoding: 'utf8' }); const n = parseFloat(((r.stdout || '').match(/-?\d+(\.\d+)?/g) || []).pop()); return r.status || Number.isNaN(n) ? null : n };
  const rows = [], changed = [];
  for (const [k, b] of Object.entries(book.lines || {})) {
    const words = b.text.split(/\s+/).length;
    for (const t of b.takes) { const m = measure(path.join(dir, t.file), words); t.measured = m; t.faults = judge(m, want); if (sc) t.mos = num(sc, { audio: path.join(dir, t.file) }); if (sim) t.sim = num(sim, { audio: path.join(dir, t.file), ref: path.resolve(o.ref) }) }
    const best = [...b.takes].sort((x, y) => x.faults.length - y.faults.length || (y.sim ?? 0) - (x.sim ?? 0) || (y.mos ?? 0) - (x.mos ?? 0) || Math.abs(x.measured.wps - want) - Math.abs(y.measured.wps - want))[0];
    if (best.n !== b.pick && o.repick && yes(o.repick)) { fs.copyFileSync(path.join(dir, best.file), path.join(dir, `cue_${String(k).padStart(3, '0')}.wav`)); b.pick = best.n; changed.push(k) }
    rows.push(...b.takes.map(t => `| ${k} | ${t.n}${t.n === b.pick ? ' (used)' : ''} | ${t.measured.seconds} | ${t.measured.wps} | ${t.measured.max} | ${t.mos ?? ''} | ${t.sim ?? ''} | ${t.faults.join(', ') || 'ok'} |`));
  }
  fs.writeFileSync(path.join(dir, 'takes.json'), JSON.stringify(book, null, 1));
  fs.writeFileSync(path.join(dir, 'score.md'), ['# Takes, measured', '', `Pace wanted: about ${want} words a second.${sc ? ' Naturalness from ODYSSEUS_VOICE_SCORE_CMD.' : ''}${sim ? ` Likeness to ${path.win32.basename(o.ref)} from ODYSSEUS_VOICE_SIM_CMD.` : ''} Numbers help; the ear decides.`, '', '| Line | Take | Seconds | Words/s | Peak dB | Natural | Likeness | Faults |', '|---|---|---|---|---|---|---|---|', ...rows, ''].join('\n'));
  const faulty = Object.entries(book.lines || {}).filter(([, b]) => b.takes.find(t => t.n === b.pick)?.faults.length);
  console.log(`Scored ${rows.length} takes: ${path.join(dir, 'score.md')}${changed.length ? `. Now using the best take for line ${changed.join(', ')}` : ''}`);
  if (faulty.length) { console.log('The take used still has faults on line ' + faulty.map(([k, b]) => `${k} (${b.takes.find(t => t.n === b.pick).faults.join(', ')})`).join(', ') + ': make more takes (--takes 3 --only ...)'); return 2 }
  return 0;
}

// ---------- the same line, several models ----------
function compare(o) {
  const line = o._[0]; if (!line) throw Error('Give the line to read: voice.mjs compare "One line of the script"');
  const all = process.env.ODYSSEUS_VOICE_CMDS ? JSON.parse(process.env.ODYSSEUS_VOICE_CMDS) : null; if (!all || !Object.keys(all).length) throw Error('Set ODYSSEUS_VOICE_CMDS to {"name": [command list with {textfile} and {out}], ...} for the models to compare (voice.mjs engines lists them)');
  payGate(o, Object.values(all), Object.keys(all).length, 'This comparison');
  const dir = o.out || 'compare', words = line.split(/\s+/).length, rows = []; fs.mkdirSync(dir, { recursive: true }); const tf = path.join(dir, 'line.txt'); fs.writeFileSync(tf, line);
  for (const [name, cmd] of Object.entries(all)) {
    const raw = path.join(dir, `${name}.raw`), file = path.join(dir, `${name.replace(/[^\w-]/g, '_')}.wav`), t0 = Date.now(), r = spawnSync(cmd[0], fill(cmd.slice(1), { text: line, textfile: tf, out: raw, lang: 'en', voice: '', ref: '', seconds: '', seed: 1 }), { encoding: 'utf8' }), took = (Date.now() - t0) / 1000;
    if (r.error || r.status || !fs.existsSync(raw)) { rows.push({ name, err: (r.error?.message || r.stderr || 'wrote no file').trim().split('\n').pop() }); continue }
    ff(['-i', raw, '-ar', '48000', '-ac', '1', file], name); fs.rmSync(raw, { force: true }); const m = measure(file, words); rows.push({ name, file: path.basename(file), took, m, faults: judge(m) });
  }
  fs.writeFileSync(path.join(dir, 'compare.html'), `<!doctype html><meta charset="utf-8"><title>Voices compared</title><style>body{font:16px/1.5 system-ui;margin:2rem auto;max-width:900px;padding:0 1rem}td,th{padding:.5rem;border-bottom:1px solid #ddd;text-align:left}table{border-collapse:collapse;width:100%}</style><h1>Voices compared</h1><p>${esc(line)}</p><p>Listen with the eyes shut; pick by ear, then ask the maker.</p><table><tr><th>Model</th><th>Listen</th><th>Made in</th><th>Words/s</th><th>Faults</th></tr>${rows.map(r => r.err ? `<tr><td>${esc(r.name)}</td><td colspan="4">did not run: ${esc(r.err)}</td></tr>` : `<tr><td>${esc(r.name)}</td><td><audio controls src="${esc(r.file)}"></audio></td><td>${r.took.toFixed(1)} s</td><td>${r.m.wps}</td><td>${esc(r.faults.join(', ') || 'none')}</td></tr>`).join('')}</table>`);
  console.log(`${rows.filter(r => !r.err).length} of ${rows.length} models read the line: ${path.join(dir, 'compare.html')}`); return rows.some(r => !r.err) ? 0 : 2;
}

// ---------- directions as a paid tool's tags ----------
// ElevenLabs v3 reads [whispers], [sighs], [excited] ... A tag on every line sounds acted; the budget is one tag per line at most
// and tags on no more than a third of the lines, kept for the lines whose feeling is not plain.
const V3 = { whisper: 'whispers', whispers: 'whispers', curious: 'curious', dry: 'deadpan', deadpan: 'deadpan', warm: 'warmly', urgent: 'urgently', amused: 'amused', excited: 'excited', sad: 'sad', angry: 'angry', tired: 'tired', laugh: 'laughs', laughs: 'laughs', sigh: 'sighs', sighs: 'sighs', serious: 'serious', calm: 'calm', nervous: 'nervous', surprised: 'surprised' };
export function tagLines(text) {
  const blocks = text.split(/^##\s+/m).slice(1).map(b => ({ line: b.split('\n')[0].replace(/^\[[^\]]*\]\s*/, '').trim(), feeling: ((b.match(/^Feeling:\s*(.*)$/mi) || [])[1] || '').trim().toLowerCase(), pause: ((b.match(/^Pause before:\s*(\w+)/mi) || [])[1] || '').toLowerCase(), pace: ((b.match(/^Pace:\s*(\w+)/mi) || [])[1] || '').toLowerCase() }));
  const budget = Math.max(1, Math.floor(blocks.length / 3)), ranked = blocks.map((b, i) => ({ i, tag: V3[b.feeling.split(/[\s,]+/)[0]] })).filter(x => x.tag), keep = new Set(ranked.slice(0, budget).map(x => x.i)), unknown = blocks.filter(b => b.feeling && !/^plain$/.test(b.feeling) && !V3[b.feeling.split(/[\s,]+/)[0]]).map(b => b.feeling);
  return { budget, dropped: ranked.length - keep.size, unknown: [...new Set(unknown)], lines: blocks.map((b, i) => `${b.pause === 'long' ? '... ' : ''}${keep.has(i) ? `[${V3[b.feeling.split(/[\s,]+/)[0]]}] ` : ''}${b.line}${b.pace === 'slow' && !/[.!?…]$/.test(b.line) ? '...' : ''}`) };
}
function tags(o) {
  const f = need(o._[0], 'voice-direction.md (direct.mjs sheet makes it)'), r = tagLines(fs.readFileSync(f, 'utf8')); if (!r.lines.length) throw Error(`No "## [time] line" entries in ${f}`);
  const out = o.out || f.replace(/\.md$/, '.v3.txt'); fs.writeFileSync(out, r.lines.join('\n') + '\n');
  console.log(`Wrote ${out}: ${r.lines.length} lines, at most ${r.budget} tagged${r.dropped ? ` (${r.dropped} more feelings left as plain reads, to keep it from sounding acted)` : ''}.${r.unknown.length ? ` No v3 tag for: ${r.unknown.join(', ')} (left plain).` : ''} Paste it into the paid tool after the maker says which voice and the price.`); return 0;
}

// ---------- who speaks when ----------
export function readRttm(t) { return t.split(/\r?\n/).map(l => l.trim().split(/\s+/)).filter(c => c[0] === 'SPEAKER').map(c => ({ start: +c[3], end: +c[3] + +c[4], speaker: c[7] })) }
export function turns(segs, join = 0.5) {
  const out = []; for (const s of [...segs].sort((a, b) => a.start - b.start)) { const last = out.at(-1); if (last && last.speaker === s.speaker && s.start - last.end <= join) last.end = Math.max(last.end, s.end); else out.push({ ...s }) }
  return out;
}
export function labelWords(words, segs) { return words.map(w => { const mid = (w.start + w.end) / 2, s = segs.find(x => mid >= x.start && mid <= x.end) || segs.reduce((b, x) => Math.min(Math.abs(x.start - mid), Math.abs(x.end - mid)) < Math.min(Math.abs(b.start - mid), Math.abs(b.end - mid)) ? x : b, segs[0]); return { ...w, speaker: s?.speaker } }) }
function speakers(o) {
  const audio = need(o._[0], 'The recording or film'); let rttm = o.rttm;
  if (!rttm) { const cmd = process.env.ODYSSEUS_DIARIZE_CMD ? JSON.parse(process.env.ODYSSEUS_DIARIZE_CMD) : null; if (!cmd) throw Error('Give --rttm from a diarizer, or set ODYSSEUS_DIARIZE_CMD to one with {audio} and {out} (guides/voice.md, "Who speaks when": sherpa-onnx, speech.cpp, NeMo, FunASR)'); rttm = audio + '.rttm'; const r = spawnSync(cmd[0], fill(cmd.slice(1), { audio: path.resolve(audio), out: path.resolve(rttm) }), { encoding: 'utf8' }); if (r.error || r.status || !fs.existsSync(rttm)) throw Error(`The diarizer did not run: ${(r.error?.message || r.stderr || 'no RTTM written').trim().split('\n').pop()}`) }
  const segs = readRttm(fs.readFileSync(need(rttm, '--rttm'), 'utf8')); if (!segs.length) throw Error(`${rttm} has no SPEAKER lines`);
  const T = turns(segs), talk = {}; for (const s of T) talk[s.speaker] = +((talk[s.speaker] || 0) + s.end - s.start).toFixed(2);
  let words; if (o.words) { const j = JSON.parse(fs.readFileSync(need(o.words, '--words'), 'utf8')), list = (Array.isArray(j) ? j : j.words || []).map(w => ({ word: w.word ?? w.text ?? w.w, start: +w.start, end: +w.end })); words = labelWords(list, segs) }
  const out = o.out || audio + '.speakers.json'; fs.writeFileSync(out, JSON.stringify({ speakers: talk, turns: T, ...(words ? { words } : {}) }, null, 1));
  console.log(`${Object.keys(talk).length} speakers, ${T.length} turns: ${Object.entries(talk).map(([k, v]) => `${k} ${v} s`).join(', ')}. Wrote ${out}. Name them by listening (SPEAKER_00 is not a name), then cut and crop on the turns (clips.mjs).`); return 0;
}

// ---------- the audition: one line, several voices, picked by ear ----------
// The maker picks the voice, never the script: the page is blind (A, B, C in a shuffled order, names hidden until asked) and
// nothing is written to voices.json until voice.mjs choose is run with the letter the maker said.
export function auditionPlan(models, voices, tones, max = 12) {
  const list = []; for (const [model, cmd] of Object.entries(models)) for (const voice of voices) for (const tone of tones) list.push({ model, cmd, voice, tone });
  if (!list.length) throw Error('Nothing to audition: give --voices, or several models in ODYSSEUS_VOICE_CMDS');
  if (list.length > max) throw Error(`${list.length} reads is too many to hear side by side: at most ${max} (fewer --voices or --tones)`);
  const voiced = Object.values(models).every(c => c.some(a => a.includes('{voice}'))); if (voices.length > 1 && !voiced) throw Error('Several --voices need a voice command with {voice} in it, or each model would read the same voice');
  const toned = Object.values(models).every(c => c.some(a => a.includes('{tone}'))); if (tones.some(Boolean) && !toned) throw Error('Several --tones need a voice command with {tone} in it (voice.mjs openai takes --tone "{tone}")');
  // shuffled, but the same shuffle for the same line, so a rerun keeps the letters
  let seed = [...list.map(x => x.model + x.voice + x.tone).join('|')].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const rnd = () => (seed = (seed * 1103515245 + 12345) >>> 0) / 2 ** 32; for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [list[i], list[j]] = [list[j], list[i]] }
  return list.map((x, i) => ({ ...x, letter: String.fromCharCode(65 + i) }));
}
function audition(o) {
  const line = o._[0]; if (!line) throw Error('Give the line: voice.mjs audition "One line of the script" --voices a,b,c');
  const models = process.env.ODYSSEUS_VOICE_CMDS ? JSON.parse(process.env.ODYSSEUS_VOICE_CMDS) : process.env.ODYSSEUS_VOICE_CMD ? { voice: JSON.parse(process.env.ODYSSEUS_VOICE_CMD) } : null;
  if (!models) throw Error('Set ODYSSEUS_VOICE_CMD (one model, with {voice}) or ODYSSEUS_VOICE_CMDS (several): voice.mjs engines lists them');
  const split = (v, re) => v && v !== true ? String(v).split(re).map(x => x.trim()).filter(Boolean) : [''];
  const vs = split(o.voices, ','), file = vs.find(v => /[\\/]|\.(wav|mp3|flac|ogg|m4a|aac|opus|json|pt|pth|npy|safetensors)$/i.test(v)); if (file) throw Error(`--voices takes the model's own voice names, not a file (${file}): a copied voice is set in voices.json with that person's yes (voice.mjs clone, or "ref")`);
  const plan = auditionPlan(models, vs, split(o.tones, '|')), dir = o.out || 'audition', tf = path.join(dir, 'line.txt'), words = line.split(/\s+/).length;
  fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(tf, line);
  payGate(o, plan.map(p => p.cmd), plan.length, 'This audition');
  for (const p of plan) {
    const raw = path.join(dir, `${p.letter}.raw.wav`), file = path.join(dir, `${p.letter}.wav`), od = path.join(dir, `${p.letter}.out`); fs.mkdirSync(od, { recursive: true });
    const r = spawnSync(p.cmd[0], fill(p.cmd.slice(1), { text: line, textfile: path.resolve(tf), out: path.resolve(raw), outdir: path.resolve(od), lang: 'en', voice: p.voice, tone: p.tone, ref: '', seconds: '', seed: 1 }), { encoding: 'utf8' });
    const made = fs.existsSync(raw) ? raw : fs.readdirSync(od).filter(x => /\.wav$/i.test(x)).map(x => path.join(od, x))[0]; if (made && made !== raw) fs.renameSync(made, raw); // a tool that writes into a folder ({outdir})
    if (r.error || r.status || !fs.existsSync(raw)) { p.err = (r.error?.message || r.stderr || r.stdout || 'wrote no file').trim().split('\n').pop(); continue }
    ff(['-i', raw, '-ar', '48000', '-ac', '1', '-af', 'loudnorm=I=-16:TP=-1.5', file], p.letter); fs.rmSync(raw, { force: true }); p.file = path.basename(file); p.m = measure(file, words);
  }
  const ok = plan.filter(p => !p.err), J = plan.map(({ cmd, m, ...x }) => ({ ...x, seconds: m?.seconds }));
  fs.writeFileSync(path.join(dir, 'audition.json'), JSON.stringify({ line, made: new Date().toISOString().slice(0, 10), reads: J }, null, 1));
  const card = p => `<section class="c"><h2>${p.letter}</h2>${p.err ? `<p>did not read: ${esc(p.err)}</p>` : `<audio controls preload="none" src="${esc(p.file)}"></audio><p class="n" hidden>${esc([p.model, p.voice, p.tone].filter(Boolean).join(' · '))}</p><button onclick="pick('${p.letter}')">This one</button>`}</section>`;
  fs.writeFileSync(path.join(dir, 'audition.html'), `<!doctype html><meta charset="utf-8"><title>Which voice?</title><style>body{font:17px/1.5 system-ui;margin:2rem auto;max-width:960px;padding:0 1rem;color:#1d1d1f}main{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:1rem}.c{border:1px solid #c9c9ce;border-radius:10px;padding:1rem}.c h2{margin:0 0 .5rem}audio{width:100%}button{font:inherit;padding:.4rem .9rem;margin-top:.5rem}#said{font-weight:600}</style>
<h1>Which voice?</h1><p>The same line, ${ok.length} ways: <q>${esc(line)}</q></p><p>Listen to each with your eyes shut, more than once. The names are hidden so the name does not choose for you.</p>
<main>${plan.map(card).join('')}</main><p><button onclick="document.querySelectorAll('.n').forEach(n=>n.hidden=!n.hidden)">Show or hide the names</button></p><p id="said"></p>
<script>function pick(l){document.getElementById('said').textContent='Tell Claude: "I pick '+l+'". It runs voice.mjs choose with your letter; nothing is chosen for you.'}</script>`);
  console.log(`${ok.length} of ${plan.length} read the line: open ${path.join(dir, 'audition.html')} and listen. The maker picks; then voice.mjs choose <project> --audition ${dir} --pick <letter>`);
  return ok.length ? 0 : 2;
}
function choose(o) {
  const project = need(o._[0], 'The project folder'), dir = need(o.audition, '--audition (the folder voice.mjs audition wrote)'), j = JSON.parse(fs.readFileSync(need(path.join(dir, 'audition.json'), 'audition.json'), 'utf8'));
  const letter = String(o.pick || '').trim().toUpperCase(), p = j.reads.find(x => x.letter === letter); if (!p) throw Error(`--pick takes the letter the maker said: ${j.reads.filter(x => !x.err).map(x => x.letter).join(', ')}`); if (p.err) throw Error(`${letter} did not read the line; pick another`);
  const who = o.who || 'default', vf = path.join(project, 'voices.json'), all = fs.existsSync(vf) ? JSON.parse(fs.readFileSync(vf, 'utf8')) : {};
  if (p.voice && /[\\/]|\.(wav|mp3|flac|ogg|m4a|aac|opus|json|pt|pth|npy|safetensors)$/i.test(p.voice)) throw Error(`${letter} is a file (${p.voice}), not one of the model's voices: a copied voice is set with that person's yes (voice.mjs clone)`);
  const { ref, clone: c0, sample, person, ...kept } = all[who] || {};
  all[who] = { ...kept, ...(p.voice ? { voice: p.voice } : {}), ...(p.tone ? { tone: p.tone } : {}), model: p.model, picked: `by the maker, audition ${j.made}, ${letter}` }; fs.writeFileSync(vf, JSON.stringify(all, null, 1));
  console.log(`${who === 'default' ? 'The narrator' : who} now reads as ${letter} (${[p.model, p.voice, p.tone].filter(Boolean).join(', ')}): ${vf}`); return 0;
}

// ---------- the maker's own voice, free: a Supertonic style ----------
// supertonic3-voice-clone tunes only a style vector against one recording (the model is untouched) and writes a style JSON that
// Supertonic reads. Installs nothing: without --run yes it prints the steps; with it, it runs ODYSSEUS_SUPERTONIC_CLONE_CMD.
function clone(o) {
  const project = need(o._[0], 'The project folder'), person = o.person, sample = need(o.sample, '--sample (a clean recording of their voice, a WAV)');
  voiceYes(project, person, `${person || 'Someone'}'s voice would be copied from ${sample}`);
  const gender = String(o.gender || 'F').toUpperCase(); if (!/^[FM]$/.test(gender)) throw Error('--gender is F or M (the Supertonic preset it starts from)');
  const name = (String(person).normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'voice') + '-' + [...String(person)].reduce((h, ch) => (h * 31 + ch.codePointAt(0)) >>> 0, 7).toString(36).slice(0, 5), steps = String(o.steps || 3000); if (!/^\d+$/.test(steps)) throw Error('--steps is a whole number');
  const secs = dur(sample); if (!secs) throw Error(`Could not measure ${sample} (it needs ffprobe, part of ffmpeg, and a real recording)`); if (secs < 10) throw Error(`${sample} is ${secs.toFixed(1)} s: record at least 10 seconds of plain speech, no music, one voice`);
  const out = path.join(project, 'voice', 'styles', name + '.json'), args = ['train_style.py', '--name', name, '--gender', gender, '--target-wav-path', path.resolve(sample), '--num-steps', steps];
  const cmd = process.env.ODYSSEUS_SUPERTONIC_CLONE_CMD ? JSON.parse(process.env.ODYSSEUS_SUPERTONIC_CLONE_CMD) : null;
  if (!(o.run && yes(o.run)) || !cmd) {
    console.log(`Ready to make ${person}'s voice style (their yes is on the sheet). Nothing installed or run yet. With the maker's yes:\n  git clone https://github.com/saurabhv749/supertonic3-voice-clone  (MIT; Python; about 2.6 GB of GPU, or slower on a CPU)\n  in it, its setup.sh, then: python ${args.map(a => /\s/.test(a) ? JSON.stringify(a) : a).join(' ')}\n  6 to 30 minutes. It writes logs/${name}/${name}.json. For this script to run it: ODYSSEUS_SUPERTONIC_CLONE_CMD, a command list that runs it ({args} for the flags above) and copies that file to {out}\nThen voice.mjs clone ${project} --person "${person}" --sample ${sample} --run yes registers it. The model's licence (OpenRAIL-M) asks for their permission, no deception, and saying it is AI.`);
    return o.run && yes(o.run) ? 2 : 0;
  }
  const r = spawnSync(cmd[0], fill(cmd.slice(1), { name, gender, sample: path.resolve(sample), steps, out: path.resolve(out) }).flatMap(a => a === '{args}' ? args.slice(1) : [a]), { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  if (r.error || r.status || !fs.existsSync(out)) throw Error(`The style was not made: ${(r.error?.message || r.stderr || `no ${out} written ({out} in ODYSSEUS_SUPERTONIC_CLONE_CMD)`).trim().split('\n').pop()}`);
  const vf = path.join(project, 'voices.json'), all = fs.existsSync(vf) ? JSON.parse(fs.readFileSync(vf, 'utf8')) : {};
  all[person] = { ...(all[person] || {}), voice: path.resolve(out), clone: 'supertonic', person, sample: path.resolve(sample) }; fs.writeFileSync(vf, JSON.stringify(all, null, 1));
  console.log(`Made ${out} and gave it to ${person} in ${vf}. Read it with Supertonic (voice.mjs engines --clone yes). Every narration with it checks their yes again. Say in the description that the voice is AI.`); return 0;
}

// ---------- OpenAI's voice: paid, opt-in, a dry run unless --pay yes ----------
// Prices change: these are a starting quote (USD) and every real call is logged with spend.mjs, so the next quote uses real money.
export const OPENAI_PRICE = { 'gpt-4o-mini-tts': { per: 'minute', usd: 0.015 }, 'tts-1': { per: 'char', usd: 15e-6 }, 'tts-1-hd': { per: 'char', usd: 30e-6 } };
export const OPENAI_VOICES = ['alloy', 'ash', 'ballad', 'coral', 'echo', 'fable', 'nova', 'onyx', 'sage', 'shimmer', 'verse'];
export function openaiQuote(text, model = 'gpt-4o-mini-tts') {
  const p = OPENAI_PRICE[model]; if (!p) throw Error(`--model is one of ${Object.keys(OPENAI_PRICE).join(', ')}`);
  const chars = text.length, minutes = text.split(/\s+/).filter(Boolean).length / 2.6 / 60, usd = p.per === 'char' ? chars * p.usd : minutes * p.usd;
  return { chars, minutes: +minutes.toFixed(2), usd: Math.max(0.01, Math.ceil(usd * 100) / 100) };
}
async function openai(o) {
  const model = o.model || 'gpt-4o-mini-tts';
  if (o._[0] === 'quote') {
    const project = need(o._[1], 'The project folder'), lines = said(fs.readFileSync(need(path.join(project, 'script.txt'), 'script.txt'), 'utf8')), q = openaiQuote(lines.map(l => l.text).join(' '), model);
    console.log(`OpenAI ${model}: ${lines.length} lines, ${q.chars} characters, about ${q.minutes} minutes of voice: about $${q.usd.toFixed(2)} a take (check openai.com/api/pricing). Quote it to the maker; nothing is spent until they say yes, set a cap (spend.mjs ${project} --cap 5 --unit dollars) and --pay yes is given.`); return 0;
  }
  const tf = need(o._[0], 'The text file ({textfile})'), out = o._[1]; if (!out) throw Error('Give where the WAV goes ({out})');
  const text = fs.readFileSync(tf, 'utf8').trim(); if (!text) throw Error(`${tf} is empty`); if (text.length > 4096) throw Error(`${text.length} characters: OpenAI reads at most 4096 a call; split the line`);
  const voice = o.voice && o.voice !== true && o.voice !== '{voice}' ? String(o.voice) : 'alloy'; if (!OPENAI_VOICES.includes(voice)) throw Error(`--voice is one of OpenAI's: ${OPENAI_VOICES.join(', ')} (it cannot copy a person's voice)`);
  const tone = o.tone && o.tone !== true && o.tone !== '{tone}' ? String(o.tone) : ''; if (tone && model !== 'gpt-4o-mini-tts') throw Error('--tone (how to speak) needs --model gpt-4o-mini-tts');
  const q = openaiQuote(text, model), project = o.project && o.project !== true ? String(o.project) : '';
  if (!(o.pay && o.pay === 'yes')) { console.log(`Dry run: ${q.chars} characters to OpenAI ${model} as ${voice}${tone ? ` (${tone})` : ''}, about $${q.usd.toFixed(2)}. Nothing sent. After the maker's yes: --pay yes and --project <folder with a dollars cap>.`); return 2 }
  if (!project || !fs.existsSync(path.join(project, 'project.json'))) throw Error('A paid voice needs --project <folder with project.json> so the spend is checked against the maker\'s cap and logged');
  const key = process.env.OPENAI_API_KEY; if (!key) throw Error('Set OPENAI_API_KEY in the environment (the maker\'s own key; never typed into chat)');
  const room = model === 'gpt-4o-mini-tts' ? Math.ceil(q.usd * (tone ? 2.5 : 1.5) * 100) / 100 : q.usd; // a slow or paused read is longer than the words suggest
  const sp = here('spend.mjs'), chk = spawnSync(process.execPath, [sp, project, '--check', String(room), '--unit', 'dollars'], { encoding: 'utf8' }); if (chk.status) throw Error(`Not spent: ${(chk.stdout || chk.stderr).trim()}`);
  const base = (process.env.ODYSSEUS_OPENAI_URL || 'https://api.openai.com/v1').replace(/\/$/, ''), body = { model, voice, input: text, response_format: 'wav', ...(tone ? { instructions: tone } : {}) };
  const res = await fetch(base + '/audio/speech', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` }, body: JSON.stringify(body), signal: AbortSignal.timeout(120000) });
  if (!res.ok) throw Error(`OpenAI said ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const audio = Buffer.from(await res.arrayBuffer()), held = path.join(path.resolve(project), 'voice', `openai-${Date.now()}-${process.pid}.wav`); fs.mkdirSync(path.dirname(held), { recursive: true }); fs.writeFileSync(held, audio); // paid for: kept before anything else can fail
  const secs = dur(held), usd = model === 'gpt-4o-mini-tts' && secs ? Math.max(q.usd, Math.ceil(secs / 60 * OPENAI_PRICE[model].usd * 100) / 100) : q.usd;
  const add = spawnSync(process.execPath, [sp, project, '--add', String(usd), '--tool', `OpenAI ${model}`, '--what', text.slice(0, 60), '--unit', 'dollars', '--quoted', String(q.usd)], { encoding: 'utf8' });
  if (add.status) throw Error(`PAID BUT NOT LOGGED: OpenAI read the line (about $${usd.toFixed(2)}, audio kept at ${held}) but spend.mjs could not log it: ${(add.stderr || add.stdout).trim()}. Add it by hand: spend.mjs ${project} --add ${usd} --tool "OpenAI ${model}" --unit dollars`);
  try { fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true }); fs.copyFileSync(held, out); fs.rmSync(held) } catch (e) { throw Error(`Paid and logged ($${usd.toFixed(2)}), but ${out} could not be written (${e.message}); the audio is kept at ${held}`) }
  console.log(`OpenAI ${model} read ${q.chars} characters as ${voice}: ${out} ($${usd.toFixed(2)}${secs ? `, ${secs.toFixed(1)} s` : ''}, logged). Tell viewers the voice is AI.`); return 0;
}

function test() {
  const ok = (c, t) => { if (!c) throw Error('FAIL ' + t) };
  const L = said('[0:00] SEE: sea\nHEAR: The ship left.\nHEAR: Ana: Wait for me!\nHEAR:   \n', '## [0:00] Ana: Wait for me!\nPause before: long\n'); ok(L.length === 2 && L[1].who === 'Ana' && L[1].text === 'Wait for me!' && L[1].pause === 'long' && L[0].who === 'default', 'lines, speakers and pauses read');
  const T = timeline(L); ok(T[0].start > 0 && T[1].start >= T[0].end + 0.6 - 1e-9, 'slots leave the pause');
  ok(pickEngines({ clone: 'yes', python: 'no' }).every(e => e.clone && !e.python) && pickEngines({ clone: 'yes', python: 'no' }).length >= 2, 'engines: cloning without Python');
  ok(pickEngines({ lang: 'ar' }).some(e => e.id === 'tts-arabic') && pickEngines({ dialogue: 'yes' }).every(e => e.dialogue), 'engines: by language and dialogue');
  ok(judge({ seconds: 2, wps: 2.5, max: -3, gaps: 0 }).length === 0 && judge({ seconds: 2, wps: 5, max: 0, gaps: 2 }).join() === 'clips,rushed,2 long gaps' && judge({ seconds: 0.1, wps: 0, max: -60, gaps: 0 })[0] === 'silent', 'takes judged');
  const g = tagLines('## [0:01] One.\nFeeling: warm\n## [0:02] Two.\nFeeling: urgent\n## [0:03] Three.\nFeeling: plain\nPause before: long\n## [0:04] Four.\nFeeling: grumpy\n## [0:05] Five.\nFeeling: dry\n## [0:06] Six\nPace: slow\n');
  ok(g.budget === 2 && g.lines[0] === '[warmly] One.' && g.lines[1] === '[urgently] Two.' && g.lines[4] === 'Five.' && g.dropped === 1 && g.lines[2] === '... Three.' && g.unknown.includes('grumpy') && g.lines[5] === 'Six...', 'tags within the budget');
  const S = readRttm('SPEAKER a 1 0.00 2.00 <NA> <NA> S0 <NA> <NA>\nSPEAKER a 1 2.30 1.00 <NA> <NA> S0 <NA> <NA>\nSPEAKER a 1 3.40 2.00 <NA> <NA> S1 <NA> <NA>\n'), U = turns(S);
  ok(S.length === 3 && U.length === 2 && U[0].end === 3.3 && U[1].speaker === 'S1', 'turns joined across a short gap');
  ok(labelWords([{ word: 'hi', start: 0.2, end: 0.4 }, { word: 'yo', start: 3.6, end: 3.8 }], S).map(w => w.speaker).join() === 'S0,S1', 'words labelled by speaker');
  ok(!pickEngines({}).some(e => e.paid) && pickEngines({ paid: 'yes' }).some(e => e.id === 'openai'), 'a paid voice only when asked');
  const P = auditionPlan({ m: ['x', '{voice}', '{tone}'] }, ['a', 'b'], ['calm', 'slow']); ok(P.length === 4 && P.map(p => p.letter).join('') === 'ABCD' && new Set(P.map(p => p.voice + p.tone)).size === 4 && auditionPlan({ m: ['x', '{voice}', '{tone}'] }, ['a', 'b'], ['calm', 'slow']).map(p => p.voice + p.tone).join() === P.map(p => p.voice + p.tone).join(), 'audition: every pairing once, the same letters on a rerun');
  let e = ''; try { auditionPlan({ m: ['x', '{voice}'] }, ['a'], ['calm', 'slow']) } catch (x) { e = x.message } ok(/\{tone\}/.test(e), 'audition: tones need {tone}');
  ok(openaiQuote('word '.repeat(156), 'gpt-4o-mini-tts').usd === 0.02 && openaiQuote('a'.repeat(1000), 'tts-1').usd === 0.02 && openaiQuote('hi').usd === 0.01, 'openai: quoted by minute or by character');
  console.log('voice self-test: ok'); return 0;
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const [cmd, ...rest] = process.argv.slice(2), run = { engines, narrate, stitch, score, compare, tags, speakers, audition, choose, clone, openai, test }[cmd];
  if (!run) { console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').filter(l => l.startsWith('//   node')).map(l => l.slice(5)).join('\n')); process.exit(cmd ? 1 : 0) }
  const c = run(opts(rest, cmd)); if (c instanceof Promise) c.then(x => { process.exitCode = x }); else process.exitCode = c; // a rejection goes to oops.js like a throw
}
