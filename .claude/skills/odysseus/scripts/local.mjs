#!/usr/bin/env node
// Free AI pictures, video and music on the maker's own graphics card: ComfyUI (any open model) or stable-diffusion.cpp
// (one program, no Python). No credits, no upload. guides/local-ai.md says which model fits which card and its licence.
//   node scripts/local.mjs check [--dir <ComfyUI folder>]           what this computer can run, and what is missing (reads only)
//   node scripts/local.mjs run <workflow.json> --out <folder> [--set 6.text="a lighthouse"] [--upload 10.image=still.png] [--seed 42]
//   node scripts/local.mjs run --template wan22-still-to-clip --prompt "..." --image stills/03.png --out shots/03   named slots, no node numbers
//   node scripts/local.mjs templates [add <name> <exported.json> --slots prompt=6.text,image=10.image]   the built-in and the maker's own
//   node scripts/local.mjs batch shots.json --template <name> --out shots   every shot not yet approved, each keeping its seed
//   node scripts/local.mjs sweep --template <name> --prompt "..." --vary 3.steps=4,8,12 --out sweep   one folder per setting, same seed
//   node scripts/local.mjs talk --still face.png --voice line.wav --project <folder> --who "<name>" [--voice-of "<name>"|stock] [--mouth x,y,w,h] [--max 10] [--pilot yes] [--redo 2] --out talk.mp4
//        one still and a voice to a talking clip of any length, cut at the pauses. --pilot makes only the first piece; --redo N keeps the pieces before N
//   node scripts/local.mjs talk --still face.png --says "the line" --mouth x,y,w,h --project <folder> --who "<name>" --out talk.mp4
//        for a model that makes the face and the voice together from text (a template with a text slot, or --command with {text}); cut at sentences, its own sound kept
//   node scripts/local.mjs relip --video clip.mp4 --voice new.wav --mouth x,y,w,h --project <folder> --who "<name>" [--voice-of "<name>"|stock] --out out.mp4
//        [--template relip | --command "python infer.py --video {video} --audio {audio} --out {out}"] [--from 3.2] [--fill pingpong|hold] [--max 20] [--pilot yes] [--redo 2]
//        new words on the mouth of an existing clip: only the mouth box is replaced, the rest of the picture is the original (measured), the lips
//        are measured with sync.mjs. $ODYSSEUS_RELIP can hold the command
//   Both need the person's row in rights.md (a yes, or "invented"), and the voice's owner too: --voice-of, the same person unless said; stock = a computer or library voice.
//   run, batch and sweep ask the same two questions of any lip model and of any workflow that feeds a picture or video and a sound to a model (a song laid on a finished
//   film is not one); --no-person yes says nobody is in it
//   node scripts/local.mjs sd --model <file> --prompt "..." --out still.png [--size 1024x1024] [--steps 20] [--seed 42] [--bin sd-cli.exe]
// run talks to a ComfyUI that is already open (the app, or main.py); it never installs or downloads anything.
// The workflow must be the API format: in ComfyUI, Workflow > Export (API). Every run writes local-run.json next to the
// results: the models the graph used, the seed and the settings, for rights.mjs and the archive.
// Longest usable pause, pilot first, one pass per visible line: ideas from cclank/lanshu-create-ai-presenter-video and
// cclank/lanshu-infinite-stream-koubo (MIT), lipku/LiveTalking (Apache-2.0: forward-and-back filler). Ideas only, no code copied:
// Zz-ww/SadTalker-Video-Lip-Sync and ajay-sainy/Wav2Lip-GFPGAN (no licence stated), Rudrabha/Wav2Lip (non-commercial). Model licences: guides/local-ai.md
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { answerOf, consented, rightsRows, SAYS_NO, WRITE } from './lora.mjs';

const GB = 1024 ** 3, gb = n => (n / GB).toFixed(1) + ' GB';
const sh = (c, a, t = 15000) => spawnSync(c, a, { encoding: 'utf8', timeout: t });

// the options: --key value, and --set / --upload may repeat
export function opts(list) {
  const o = { _: [], set: [], upload: [] };
  for (let i = 0; i < list.length; i++) {
    const k = list[i];
    if (k === '--') { o.rest = list.slice(i + 1); break }
    if (!k.startsWith('--')) { o._.push(k); continue }
    const name = k.slice(2), v = list[++i];
    if (v === undefined) throw Error(`${k} needs a value after it.`);
    if (name === 'set' || name === 'upload') o[name].push(v); else o[name] = v;
  }
  return o;
}

// the graphics card, from nvidia-smi (NVIDIA only; others are named as unknown, not guessed)
export function gpu() {
  const r = sh('nvidia-smi', ['--query-gpu=name,memory.total', '--format=csv,noheader,nounits']);
  if (r.error || r.status) return null;
  const [name, mib] = r.stdout.trim().split(/\r?\n/)[0].split(',').map(s => s.trim());
  return { name, vram: Number(mib) * 1024 ** 2 };
}

// which open models a card of this size can run comfortably. Rough, from the model makers' own notes; checked on the
// date in guides/local-ai.md. Bigger models can still run with offloading to system memory, much slower.
export const TIERS = [
  [4, 'pictures: SDXL or Z-Image Turbo (GGUF), slowly; music: ACE-Step 1.5 (under 4 GB)'],
  [8, 'pictures: SDXL, FLUX.1 schnell or Z-Image Turbo (GGUF or fp8); video: Wan 2.2 TI2V-5B with offloading (short clips, low resolution); music: ACE-Step 1.5. LTX-2.3 needs about 16 GB'],
  [12, 'pictures: FLUX.1 schnell, Z-Image, Qwen-Image (GGUF); video: Wan 2.2 TI2V-5B, Wan 2.2 14B (GGUF) at 480p; music: ACE-Step 1.5'],
  [16, 'pictures: FLUX.1, Z-Image, Qwen-Image (GGUF); video: Wan 2.2 14B (fp8 or GGUF) at 480p to 720p, LTX-2.3 (fp8, with offloading); music: ACE-Step 1.5'],
  [24, 'pictures: every open model, Qwen-Image fp8 included; video: Wan 2.2 14B at 720p, LTX-2.3, HunyuanVideo; music: ACE-Step 1.5'],
];
export const tier = vramGB => (TIERS.filter(([g]) => vramGB >= g - 0.5).pop() || [0, 'too little graphics memory for local video; pictures only, slowly, or a rented GPU'])[1];

// where ComfyUI keeps its models: the folder given, $COMFY_DIR, the old Desktop app's Documents\ComfyUI, the new
// Comfy Desktop's shared folder (%LOCALAPPDATA%\Comfy-Desktop\ComfyUI-Shared), or ~/ComfyUI
export function comfyDirs(extra) {
  const c = [extra, process.env.COMFY_DIR, path.join(os.homedir(), 'Documents', 'ComfyUI'), process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Comfy-Desktop', 'ComfyUI-Shared'), path.join(os.homedir(), 'ComfyUI')].filter(Boolean);
  const real = d => { try { return fs.realpathSync(d) } catch { return path.resolve(d) } };
  return [...new Set(c.map(real))].filter(d => fs.existsSync(path.join(d, 'models')));
}
// every model file over 50 MB under models/, by kind (checkpoints, loras, text_encoders...)
export function models(dir) {
  const out = [], walk = (d, kind) => { let e = []; try { e = fs.readdirSync(d, { withFileTypes: true }) } catch { return }
    for (const f of e) { const p = path.join(d, f.name); if (f.isDirectory()) walk(p, kind || f.name); else if (/\.(safetensors|gguf|ckpt|pt|pth|bin|sft)$/i.test(f.name)) { const s = fs.statSync(p).size; if (s > 50 * 1024 ** 2) out.push({ kind: kind || '.', file: f.name, size: s }) } } };
  walk(path.join(dir, 'models'), '');
  return out.sort((a, b) => b.size - a.size);
}

// a running ComfyUI: $COMFY_URL, else the portable or git install (8188), else the Desktop app (8000)
export async function findServer(url) {
  for (const u of [url, process.env.COMFY_URL, 'http://127.0.0.1:8188', 'http://127.0.0.1:8000'].filter(Boolean)) {
    try { const r = await fetch(u.replace(/\/$/, '') + '/system_stats', { signal: AbortSignal.timeout(2500) }); if (r.ok) return { url: u.replace(/\/$/, ''), stats: await r.json() } } catch { }
  }
  return null;
}

// add-ons and packages that make the same model faster or smaller (guides/local-ai.md, "Faster and smaller")
const SPEED = [[/nunchaku/i, 'nunchaku (4-bit models)'], [/gguf/i, 'GGUF loader'], [/sage-?attention/i, 'SageAttention'], [/wavespeed|teacache|first-?block-?cache/i, 'step cache (WaveSpeed or TeaCache)'], [/cache-?dit/i, 'cache-dit'], [/tensorrt/i, 'TensorRT'], [/piflow|hyperflow/i, 'few-step sampler (piFlow or HyperFlow)'], [/skimmed/i, 'Skimmed CFG'], [/multigpu|netdist/i, 'second GPU or PC']];
export function speedAddons(dir) {
  const names = [];
  for (const d of [path.join(dir, 'custom_nodes'), ...['.venv', 'venv', 'python_embeded'].flatMap(v => [path.join(dir, v, 'Lib', 'site-packages'), path.join(dir, v, 'lib', 'site-packages')])]) { try { names.push(...fs.readdirSync(d)) } catch { } }
  return [...new Set(SPEED.filter(([re]) => names.some(n => re.test(n))).map(([, label]) => label))];
}

function sdBin(given) {
  for (const b of [given, process.env.SD_CPP, 'sd-cli', 'sd'].filter(Boolean)) { const r = sh(b, ['--help']); if (!r.error && /usage|--prompt|-p,/i.test(r.stdout + r.stderr)) return b }
  return null;
}

async function check(o) {
  const g = gpu(), srv = await findServer(o.url), dirs = comfyDirs(o.dir), sd = sdBin(o.bin), lines = ['THIS COMPUTER, FOR LOCAL AI'];
  lines.push(g ? `- Graphics card: ${g.name}, ${gb(g.vram)} of memory. Fits: ${tier(g.vram / GB)}.` : '- Graphics card: no NVIDIA card found by nvidia-smi. An AMD or Intel card can run stable-diffusion.cpp (its Vulkan build); a Mac runs ComfyUI on Apple silicon. Without one, use a rented GPU (guides/local-ai.md, "No graphics card").');
  const dev = srv?.stats?.devices?.[0];
  if (o.url && dev?.vram_total) lines.push(`- Card at ${srv.url}: ${String(dev.name).replace(/^cuda:\d+\s*/, '').replace(/\s*:.*$/, '')}, ${gb(dev.vram_total)} of memory. Fits: ${tier(dev.vram_total / GB)}.`);
  lines.push(srv ? `- ComfyUI: running at ${srv.url}${srv.stats?.system?.comfyui_version ? ' (version ' + srv.stats.system.comfyui_version + ')' : ''}. Ready for: node scripts/local.mjs run <workflow.json> --out <folder>` : '- ComfyUI: not running (looked at $COMFY_URL, port 8188 and port 8000). Open the ComfyUI app, or start it, then run this check again.');
  if (!dirs.length) lines.push('- ComfyUI folder: none found (looked in Documents\\ComfyUI, Comfy-Desktop\\ComfyUI-Shared, ~/ComfyUI and $COMFY_DIR; give another with --dir).');
  for (const d of dirs) {
    const m = models(d), nodes = (() => { try { return fs.readdirSync(path.join(d, 'custom_nodes'), { withFileTypes: true }).filter(e => e.isDirectory() && !e.name.startsWith('__')).map(e => e.name) } catch { return [] } })();
    lines.push(`- ComfyUI folder: ${d}`);
    lines.push(m.length ? `  models: ${m.map(x => `${x.file} (${x.kind}, ${gb(x.size)})`).join('; ')}` : '  models: none yet. guides/local-ai.md, "First model", says which to get for this card.');
    const big = g ? m.filter(x => /checkpoints|diffusion_models|unet/.test(x.kind) && x.size > g.vram) : [];
    if (big.length) lines.push(`  bigger than the card's ${gb(g.vram)}: ${big.map(x => x.file).join(', ')}. These run only by offloading to system memory: many times slower, and they may run out of memory. A smaller or GGUF version of the same model is the fix (guides/local-ai.md).`);
    const fast = speedAddons(d); lines.push(fast.length ? `  speed add-ons: ${fast.join(', ')}.` : '  speed add-ons: none (guides/local-ai.md, "Faster and smaller", says which fit this card).');
    if (nodes.length) lines.push(`  add-ons (custom nodes): ${nodes.join(', ')}. Add-ons run code with your rights: install only ones you trust (guides/local-ai.md, "Safety").`);
  }
  lines.push(sd ? `- stable-diffusion.cpp: found (${sd}).` : '- stable-diffusion.cpp: not found (set SD_CPP to its sd-cli.exe, or pass --bin). Optional: one program, no Python, pictures and some video.');
  lines.push('', srv ? 'NEXT: export a workflow in API format and run it (guides/local-ai.md, "Run a workflow").' : dirs.length ? 'NEXT: open ComfyUI, then run this check again.' : 'NEXT: install ComfyUI (the official Desktop app from comfy.org) after the maker says yes, then run this check again.');
  console.log(lines.join('\n'));
}

// the API-format graph with --set changes applied: "6.text=a lighthouse" sets input text of node 6
export function apply(graph, sets, seed) {
  if (!graph || typeof graph !== 'object' || Array.isArray(graph) || graph.nodes) throw Error('This is the ComfyUI screen format. Export it again with Workflow > Export (API) and give that file.');
  const g = structuredClone(graph);
  for (const s of sets) {
    const m = /^([^.=]+)\.([^=]+)=([\s\S]*)$/.exec(s);
    if (!m) throw Error(`--set ${s}: write it as node.input=value, for example 6.text="a lighthouse".`);
    const [, id, key, raw] = m;
    if (!g[id]) throw Error(`--set ${s}: the workflow has no node ${id}. Its nodes: ${Object.keys(g).join(', ')}.`);
    g[id].inputs = g[id].inputs || {};
    g[id].inputs[key] = /^-?\d+(\.\d+)?$/.test(raw) ? Number(raw) : raw === 'true' ? true : raw === 'false' ? false : raw;
  }
  if (seed !== undefined) { const n = seed === 'random' ? crypto.randomInt(2 ** 32) : Number(seed); for (const v of Object.values(g)) for (const k of ['seed', 'noise_seed']) if (v.inputs && typeof v.inputs[k] === 'number') v.inputs[k] = n }
  return g;
}
// the model files a graph loads, for rights and the archive
export const usedModels = g => [...new Set(Object.values(g).flatMap(v => Object.entries(v.inputs || {}).filter(([k, x]) => typeof x === 'string' && /(ckpt|unet|lora|clip|vae|model)_?name$|^model$/.test(k) && /\.\w{2,12}$/.test(x)).map(([, x]) => x)))];
// every file a finished prompt made, from its history entry
export const outputsOf = h => Object.entries(h?.outputs || {}).flatMap(([node, o]) => Object.values(o).filter(Array.isArray).flat().filter(f => f && typeof f.filename === 'string').map(f => ({ node, ...f })));

// workflow templates: an API graph plus named slots, so a shot is "--prompt ... --image ..." and never node numbers.
// Built in: templates/local/*.json; the maker's own (added with "templates add"): ~/.odysseus/local-templates/*.json
const TPL_DIRS = () => [path.join(process.env.ODYSSEUS_HOME || path.join(os.homedir(), '.odysseus'), 'local-templates'), fileURLToPath(new URL('../templates/local/', import.meta.url))];
export function templates() {
  const out = new Map();
  for (const d of TPL_DIRS()) { let e = []; try { e = fs.readdirSync(d) } catch { } for (const f of e) if (f.endsWith('.json') && !out.has(f.slice(0, -5))) out.set(f.slice(0, -5), path.join(d, f)) }
  return out;
}
export function loadTemplate(name) {
  const all = templates(), f = all.get(name);
  if (!f) throw Error(`There is no template ${name}. There are: ${[...all.keys()].join(', ') || 'none'} (node scripts/local.mjs templates)`);
  const t = JSON.parse(fs.readFileSync(f, 'utf8')); if (!t.graph || !t.slots) throw Error(`Template ${f} has no graph or slots`);
  return t;
}
// plain options (--prompt, --image, --seed...) become --set and --upload through the template's slots
// --mask x,y,w,h (shares of the still): a white box on black at the still's exact size, written in code, so one part is remade
export function maskFile(still, box) {
  const b = String(box).split(',').map(Number); if (b.length !== 4 || b.some(v => !(v >= 0 && v <= 1))) throw Error(`--mask ${box}: give x,y,width,height as shares of the picture, each 0 to 1 (0.25,0.5,0.5,0.5 is the lower middle)`);
  if (!still || !fs.existsSync(still)) throw Error('--mask needs the still it masks: --image <picture>');
  const [W, H] = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', still], { encoding: 'utf8' }).stdout.trim().split(',').map(Number);
  if (!W) throw Error(`${still} is not a picture ffprobe can read`);
  const [x, y, w, h] = [b[0] * W, b[1] * H, b[2] * W, b[3] * H].map(Math.round), out = path.join(os.tmpdir(), `ody-mask-${process.pid}-${Date.now()}.png`);
  ffv('-f', 'lavfi', '-i', `color=c=black:s=${W}x${H},format=gray`, '-vf', `drawbox=x=${x}:y=${y}:w=${w}:h=${h}:color=white:t=fill`, '-frames:v', '1', out);
  return out;
}
export function fillSlots(t, o) {
  const set = [...(o.set || [])], upload = [...(o.upload || [])];
  if (o.mask !== undefined && !t.slots.mask) throw Error('This template has no mask slot, so --mask would be ignored and the whole picture remade: add one with --slots ...,mask=<node>.image (a LoadImageMask node, channel red)');
  if (o.mask !== undefined && /^[\d.]+(,[\d.]+){3}$/.test(String(o.mask))) o = { ...o, mask: maskFile(o.image, o.mask) };
  for (const [k, where] of Object.entries(t.slots)) {
    if (k === 'seed' || o[k] === undefined) continue;
    if (typeof where === 'object') upload.push(`${where.upload}=${o[k]}`); else set.push(`${where}=${o[k]}`);
  }
  return { set, upload };
}
// slots that take a file from this computer: it is uploaded to ComfyUI's input folder first
export const UPLOADS = new Set(['image', 'ref', 'mask', 'end', 'pose', 'video', 'audio', 'voice', 'motion', 'camera', 'depth']);
// a template run from another script (facefix, lora check): plain slot values in, the run record out
export async function runTemplate(name, values) { const t = loadTemplate(name), o = { set: [], upload: [], quiet: true, ...values }, { set, upload } = fillSlots(t, o); return runGraph(t.graph, { ...o, set, upload, seed: resolveSeed(o.seed) }, 'template ' + name) }
const resolveSeed = s => s === undefined ? undefined : s === 'random' ? crypto.randomInt(2 ** 32) : Number(s);

async function runWorkflow(o) {
  if (!o.out) throw Error('Give a folder for the results: --out <folder>');
  let raw, file = o._[1], { set, upload } = o;
  if (o.template) { const t = loadTemplate(o.template); raw = t.graph; file = 'template ' + o.template; ({ set, upload } = fillSlots(t, o)) }
  else {
    if (!file) throw Error('Give the workflow: node scripts/local.mjs run <workflow.json> --out <folder>, or --template <name> (node scripts/local.mjs templates)');
    try { raw = JSON.parse(fs.readFileSync(file, 'utf8')) } catch (e) { throw Error(e.code === 'ENOENT' ? 'File not found: ' + path.resolve(file) : `${file} is not a workflow file (not JSON). Export it from ComfyUI with Workflow > Export (API).`) }
  }
  return runGraph(raw, { ...o, set, upload, seed: resolveSeed(o.seed) }, file);
}

// upscale last: the finished cut through the maker's upscale template, refused unless every frame, the frame rate and real frames survive
export function probeClip(f) {
  const r = spawnSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-count_frames', '-show_entries', 'stream=width,height,r_frame_rate,nb_read_frames', '-of', 'csv=p=0', f], { encoding: 'utf8' });
  if (r.error) throw Error('ffprobe is needed and was not found');
  const [w, h, rate, n] = (r.stdout || '').trim().split(','), [a, b = 1] = String(rate).split('/').map(Number);
  return { w: +w, h: +h, fps: +(a / b).toFixed(3), frames: +n };
}
// shared by talk, swap and chain: run ffmpeg or stop with its last line; one template run cut to an exact length; parts joined with a sound
const ffv = (...a) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...a], { encoding: 'utf8' }); if (r.error) throw Error('ffmpeg is needed and was not found'); if (r.status) throw Error('ffmpeg stopped: ' + (r.stderr || '').trim().split('\n').pop()) };
// a command of the maker's own, with no shell: split first, then the names filled in, so a path with spaces stays one argument
export function splitCommand(s) { // quote marks count only where an argument starts (or after =), and only the pair around it goes: "o'copy.mjs" keeps its apostrophe
  const out = []; let cur = null, q = null;
  for (const c of String(s)) { if (q) { if (c === q) q = null; else cur += c } else if ((c === '"' || c === "'") && (cur === null || cur.endsWith('='))) { q = c; cur ??= '' } else if (/\s/.test(c)) { if (cur !== null) out.push(cur); cur = null } else cur = (cur ?? '') + c }
  if (q) throw Error('--command has a quote mark that never closes'); if (cur !== null) out.push(cur); return out;
}
function runCommand(cmd, values, out, timeout) {
  const a = splitCommand(cmd); for (const k of [values.text === undefined ? 'audio' : 'text', 'out']) if (!a.some(x => x.includes('{' + k + '}'))) throw Error(`--command needs {${k}} in it: for example --command "python infer.py ${values.text !== undefined ? '--image {image} --text {text}' : values.video ? '--video {video} --audio {audio}' : '--image {image} --audio {audio}'} --out {out}"`);
  const argv = a.map(x => x.replace(/\{(\w+)\}/g, (m, k) => { const v = k === 'out' ? out : values[k]; if (v === undefined) throw Error(`--command asks for {${k}}, which is not given here (there are: ${['out', ...Object.keys(values).filter(n => values[n] !== undefined)].map(n => '{' + n + '}').join(', ')})`); return String(v) }));
  fs.rmSync(out, { force: true }); const t0 = Date.now(), r = spawnSync(argv[0], argv.slice(1), { encoding: 'utf8', timeout: Number(timeout || 3600) * 1000, maxBuffer: 1 << 28 });
  if (r.error) throw Error(r.error.code === 'ENOENT' ? `--command: the program ${argv[0]} was not found` : `--command stopped: ${r.error.message}`);
  if (r.status) throw Error(`--command stopped with code ${r.status}: ${(x => x.filter(l => /error|memory|no such|not found|missing/i.test(l)).pop() || x.pop() || 'it said nothing')((r.stderr || r.stdout || '').trim().split(/\r?\n/))}`);
  if (!fs.existsSync(out)) throw Error(`--command ran but made no file at {out} (${out})`);
  return { seconds: Math.round((Date.now() - t0) / 1000), seed: values.seed ?? null, models: [], command: argv[0] };
}
// exactly the piece's length at one frame rate: trimmed, or the last frame held
const fitPiece = (from, len, fps, part) => ffv('-i', from, '-vf', `fps=${fps},tpad=stop_mode=clone:stop_duration=${len},trim=duration=${len},setpts=PTS-STARTPTS`, '-an', '-c:v', 'libx264', '-crf', '12', '-pix_fmt', 'yuv420p', part);
async function makeRaw(t, name, o, values, part) { // one run of the template or command: the file it made, and the record
  if (!t) { const raw = part.replace(/\.mp4$/, '.raw.mp4'); return { file: raw, rec: runCommand(o.command, values, raw, o.timeout) } }
  const so = { ...o, ...values, out: part.replace(/\.mp4$/, ''), quiet: true, set: [], upload: [] }, { set, upload } = fillSlots(t, so);
  const rec = await runGraph(t.graph, { ...so, set, upload, seed: resolveSeed(values.seed ?? o.seed) }, 'template ' + name);
  const got = rec.files.find(f => /\.(mp4|mov|webm|mkv)$/i.test(f)); if (!got) throw Error(`${path.basename(part)}: the ${name} template saved no video`);
  return { file: path.join(rec.out, got), rec };
}
async function makePiece(t, name, o, values, len, fps, part) { const { file, rec } = await makeRaw(t, name, o, values, part); fitPiece(file, len, fps, part); return rec }
function joinParts(parts, work, out, sound, dur) {
  fs.writeFileSync(path.join(work, 'list.txt'), parts.map(p => `file '${path.resolve(p).replace(/\\/g, '/').replace(/'/g, "'\\''")}'`).join('\n'));
  ffv('-f', 'concat', '-safe', '0', '-i', path.join(work, 'list.txt'), ...(sound ? ['-i', sound, '-map', '0:v', '-map', '1:a?', '-c:a', 'aac'] : ['-map', '0:v']), '-c:v', 'copy', ...(dur ? ['-t', String(dur)] : []), out);
}
// the very last frame: decode the last second and keep overwriting one picture (-sseof -0.1 lands a frame early)
export const lastFrame = (part, png) => ffv('-sseof', '-1', '-i', part, '-update', '1', '-fps_mode', 'passthrough', png);

// talking heads: cut points for a long voice, at its pauses, so no piece is longer than the model takes
export function talkPlan(voice, max = 10, fps = 25) {
  if (!(max >= 1)) throw Error(`--max ${max}: give the seconds one piece may last, 1 or more`);
  const snap = t => Math.round(t * fps) / fps; // cuts on whole frames, so trimmed pieces add up to the voice without drift
  const r = spawnSync('ffmpeg', ['-hide_banner', '-i', voice, '-af', 'silencedetect=noise=-35dB:d=0.25', '-f', 'null', '-'], { encoding: 'utf8' });
  if (r.error) throw Error('ffmpeg is needed and was not found');
  const e = r.stderr || '', dur = Number((/Duration: (\d+):(\d+):([\d.]+)/.exec(e) || []).slice(1).reduce((a, x, i) => a + Number(x) * [3600, 60, 1][i], 0));
  const starts = [...e.matchAll(/silence_start: ([\d.]+)/g)].map(m => +m[1]), ends = [...e.matchAll(/silence_end: ([\d.]+)/g)].map(m => +m[1]);
  const pauses = starts.map((st, i) => +(((st + (ends[i] ?? st)) / 2).toFixed(2))).filter(p => p > 0.5 && p < dur - 0.5);
  const cuts = [], forced = []; let at = 0; // forced: cuts made inside speech, because no pause was near
  while (dur - at > max) { const p = pauses.filter(x => x > at + 1 && x <= at + max).pop(); at = p ?? at + max; at = snap(at); cuts.push(at); if (p === undefined) forced.push(at) }
  return { dur, cuts, forced, pieces: [0, ...cuts].map((s, i) => [s, cuts[i] ?? dur]) };
}
// options these two take, besides the template's own slots: a misspelt flag is refused, never ignored
const FACE_OPTS = ['voice', 'voice-of', 'template', 'command', 'max', 'fps', 'mouth', 'out', 'project', 'who', 'pilot', 'redo', 'seed', 'url', 'poll', 'timeout'];
function numOf(o, k, d, lo, hi, whole) { if (o[k] === undefined) return d; const v = Number(o[k]); if (!(v >= lo && v <= hi) || (whole && !Number.isInteger(v))) throw Error(`--${k} ${o[k]}: give ${whole ? 'a whole number' : 'a number'} from ${lo} to ${hi}`); return v }
const yesOf = (o, k) => { if (o[k] !== undefined && o[k] !== 'yes') throw Error(`--${k} ${o[k]}: write --${k} yes, or leave it out`); return o[k] === 'yes' };
// a file as it is now: its path, size and hash, so a later --redo can tell a changed file from the same one
function stamp(f) { const h = crypto.createHash('sha256'), fd = fs.openSync(f, 'r'), b = Buffer.alloc(1 << 20); let n, size = 0; while ((n = fs.readSync(fd, b))) { h.update(b.subarray(0, n)); size += n } fs.closeSync(fd); return { file: path.resolve(f), size, sha256: h.digest('hex') } }
const KEEPS = { still: 'the still', clip: 'the clip', voice: 'the voice', says: 'the words', from: '--from', fill: '--fill', mouth: 'the mouth box', fps: '--fps' };
function knownOnly(o, list, t) { for (const k of Object.keys(o)) if (!['_', 'set', 'upload', 'rest'].includes(k) && !list.includes(k) && !t?.slots?.[k]) throw Error(`Unknown option --${k}. Use ${list.map(x => '--' + x).join(' ')}`) }
const boxOf = s => { const b = String(s).split(',').map(Number); if (b.length !== 4 || b.some(v => !(v >= 0 && v <= 1)) || !b[2] || !b[3] || b[0] + b[2] > 1.0001 || b[1] + b[3] > 1.0001) throw Error(`--mouth ${s}: give x,y,width,height as shares of the frame, inside it (0.42,0.50,0.16,0.14)`); return b };
function measureLips(out, mouth) { const sy = process.env.ODYSSEUS_SYNC_SCRIPT || fileURLToPath(new URL('./sync.mjs', import.meta.url)); const r = spawnSync(process.execPath, [sy, out, '--mouth', mouth], { stdio: 'inherit' }); if (r.status === 2) throw Error('The lips are off the voice by more than a frame, or do not follow it: shift the voice by the offset above, or remake the piece where it slips (--redo <piece>)'); if (r.status) throw Error('The lips could not be measured with sync.mjs, so this clip is not checked') }
// neither job ships a template: what to export, the command to save it, and which models may be used for work that earns (guides/local-ai.md, "Licences")
const NEEDS = {
  talk: ['image=<node>.image,audio=<node>.audio,seconds=<node>.<input>', 'InfiniteTalk, MultiTalk, LiveAvatar and Wan2.2-S2V-14B (Apache-2.0), LongCat-Video-Avatar, Hallo2 and Hallo3 (MIT). Not FLOAT or AvatarForcing (non-commercial)', 'image} --audio {audio'],
  says: ['image=<node>.image,text=<node>.<input>,seconds=<node>.<input>', 'MOVA-720p (Apache-2.0). Read the card of any other', 'image} --text {text'],
  relip: ['video=<node>.video,audio=<node>.audio', 'MuseTalk (MIT) and LatentSync 1.6 (OpenRAIL++, within its use rules). Not Wav2Lip or tools built on its weights (non-commercial)', 'video} --audio {audio'],
};
function faceTemplate(name, job) {
  const [slots, fit, cmd] = NEEDS[job], add = `node scripts/local.mjs templates add ${name} "<workflow exported with Workflow > Export (API).json>" --slots ${slots}`;
  if (!templates().has(name)) throw Error(`There is no ${name} template yet, and Odysseus ships none: build the workflow in ComfyUI, export it, and save it with: ${add} (the node numbers are in the exported file). Or run your own program with --command "python infer.py --${job === 'relip' ? 'video' : 'image'} {${cmd}} --out {out}". Models that may be used for paid work: ${fit}. Checked 2026-12-11, guides/local-ai.md, "Licences"`);
  const t = loadTemplate(name); for (const s of job === 'relip' ? ['video', 'audio'] : job === 'says' ? ['image', 'text'] : ['image', 'audio']) if (!t.slots[s]) throw Error(`The ${name} template has no ${s} slot: add it with --slots ...,${s}=<node>.<input>${job === 'says' ? ', or give a finished voice with --voice' : s === 'audio' && t.slots.text ? ', or give the words with --says' : ''}`);
  if (job === 'says' && t.slots.audio) throw Error(`The ${name} template has an audio slot, so it wants a finished voice: use --voice, or save the workflow that makes the voice itself as its own template, with a text slot and no audio slot`); return t;
}
// what both start with: the gate, the template or command, the voice (or the words) cut into pieces, and what a --redo may keep
function faceJob(o, job, list, max, fps, inputs) {
  const kind = job === 'says' ? 'talk' : job, who = faceGate(o.project, o.who), voice = job === 'says' ? madeVoice(o) : voiceGate(o), cmd = o.command || (kind === 'relip' && !o.template ? process.env.ODYSSEUS_RELIP : undefined); if (cmd) o.command = cmd;
  const name = o.template || kind, t = cmd ? null : faceTemplate(name, job); knownOnly(o, list, t); o = { ...o, [GATED]: true };
  const most = numOf(o, 'max', max, 1, 600), redo = numOf(o, 'redo', 0, 1, 9999, true), wanted = yesOf(o, 'pilot'), plan = job === 'says' ? saysPlan(o.says, most) : talkPlan(o.voice, most, fps), pilot = wanted && plan.pieces.length > 1;
  if (!plan.dur) throw Error(job === 'says' ? '--says has no words in it' : `${o.voice} is not a sound ffmpeg can read`);
  console.log(`voice: ${voice}`); console.log(job === 'says' ? `${plan.pieces.length} pieces, cut at sentences (${plan.words} words, about ${plan.dur.toFixed(1)} s)` : `${plan.pieces.length} pieces, cut at ${plan.cuts.map(c => c.toFixed(1) + ' s').join(', ') || 'no pause needed'} (${plan.dur.toFixed(1)} s of voice)`);
  if (plan.forced.length) console.log(job === 'says' ? `WATCH: a sentence is longer than one piece and is cut inside it, after "${plan.forced[0]}": raise --max if the model takes more, or write shorter sentences` : `WATCH: no pause before ${plan.forced.map(c => c.toFixed(1) + ' s').join(', ')}, so the voice is cut inside a word there: raise --max if the model takes more, or re-record with a breath`);
  if (pilot) { plan.pieces.length = 1; if (job !== 'says') plan.dur = plan.pieces[0][1]; console.log(`pilot: only the first piece${job === 'says' ? '' : ` (${plan.dur.toFixed(1)} s)`}; look at it, then run again without --pilot`) }
  const out = o.out || kind + '.mp4', work = out + '.pieces', recFile = path.join(work, kind + '.json'), old = fs.existsSync(recFile) ? JSON.parse(fs.readFileSync(recFile, 'utf8')) : null;
  if (!/\.mp4$/i.test(out)) throw Error(`--out ${out}: name an .mp4`);
  if (redo) {
    if (!old || !old.inputs || redo > plan.pieces.length) throw Error(`--redo ${o.redo}: there is no earlier whole run in ${work} with that piece. Run the whole clip first`);
    const same = (a, b) => JSON.stringify(a?.sha256 ?? a ?? null) === JSON.stringify(b?.sha256 ?? b ?? null), off = Object.keys(KEEPS).filter(k => !same(old.inputs[k], inputs[k]));
    if (off.length || !same(old.pieces, plan.pieces)) throw Error(`--redo ${o.redo}: ${off.length ? off.map(k => KEEPS[k]).join(' and ') + (off.length > 1 ? ' are' : ' is') : 'the cut into pieces is'} not the same as in the earlier run, and pieces of two different jobs would be mixed. Run the whole clip again without --redo`);
  } else fs.rmSync(recFile, { force: true }); // a run that stops half-way leaves no record a later --redo could trust
  fs.mkdirSync(work, { recursive: true });
  return { o, t, name: cmd ? 'command' : name, who, voice, plan, out, work, recFile, old, redo, film: path.join(work, 'unchecked.mp4') };
}
// the film takes its name only once the checks have passed; a refused one stays in the pieces folder to look at
function passOn(film, out, checks) { try { checks() } catch (e) { throw Error(`${String(e.message).replace(/\.$/, '')}. The refused film is ${path.resolve(film)}; nothing was written to ${path.resolve(out)}`) } fs.renameSync(film, out) }
// the words of a line in pieces a model can say in one go: whole sentences, about 2.5 words a second
export function saysPlan(text, max = 10) {
  const room = Math.max(3, Math.floor((max - 0.5) * 2.5)), n = s => s.split(/\s+/).filter(Boolean).length, forced = [], bits = [];
  for (const s of (String(text).replace(/\s+/g, ' ').trim().match(/[^.!?…。！？]+(?:[.!?…。！？]+["')\]”’]*|$)/g) || []).map(x => x.trim()).filter(Boolean)) { if (n(s) <= room) { bits.push(s); continue }
    let cur = ''; for (const c of s.split(/(?<=[,;:])\s+/).flatMap(c => (n(c) <= room ? [c] : c.split(' ').reduce((L, w) => { if (n(L.at(-1)) >= room) L.push(w); else L.push((L.pop() + ' ' + w).trim()); return L }, [''])))) if (n(cur + ' ' + c) <= room) cur = (cur + ' ' + c).trim(); else { bits.push(cur); forced.push(cur.split(' ').slice(-3).join(' ')); cur = c } bits.push(cur) }
  const pieces = []; for (const b of bits.filter(Boolean)) if (pieces.length && n(pieces.at(-1) + ' ' + b) <= room) pieces.push(pieces.pop() + ' ' + b); else pieces.push(b);
  const words = n(String(text)); return { pieces, forced, words, dur: words / 2.5 };
}
async function talk(o) {
  const usage = 'node scripts/local.mjs talk --still face.png --voice line.wav (or --says "the line") --project <folder> --who "<their name>" [--voice-of "<name>"|stock] [--template talk | --command "..."] [--max 10] [--mouth x,y,w,h] [--pilot yes] [--redo 2] --out talk.mp4';
  if (o.says !== undefined && o.voice) throw Error('Give either --voice (a finished voice) or --says (the model makes the voice with the face), not both');
  if (!o.still || !fs.existsSync(o.still) || (o.says === undefined && (!o.voice || !fs.existsSync(o.voice)))) throw Error(usage);
  if (o.says !== undefined) return talkSays(o);
  const box = o.mouth ? boxOf(o.mouth) : null, fps = numOf(o, 'fps', 25, 5, 120), inputs = { still: stamp(o.still), voice: stamp(o.voice), mouth: box, fps }, J = faceJob(o, 'talk', ['still', ...FACE_OPTS], 10, fps, inputs), { t, name, who, plan, out, work, recFile, old, redo, film } = J; o = J.o;
  let start = path.resolve(o.still); const parts = [], seeds = [];
  for (const [i, [a, b]] of plan.pieces.entries()) {
    const n = String(i + 1).padStart(2, '0'), wav = path.join(work, n + '.wav'), len = +(b - a).toFixed(3), part = path.join(work, n + '.mp4'), last = path.join(work, n + '-last.png');
    if (redo && i + 1 < redo && fs.existsSync(part) && fs.existsSync(last)) { parts.push(part); seeds.push(old.seeds[i]); start = last; continue }
    ffv('-i', o.voice, '-ss', String(a), '-t', String(len), wav);
    const rec = await makePiece(t, name, o, { image: start, audio: wav, voice: undefined, seconds: Math.ceil(len), seed: redo ? o.seed ?? 'random' : o.seed }, len, fps, part); seeds.push(rec.seed); parts.push(part);
    start = last; lastFrame(part, start);
  }
  joinParts(parts, work, film, o.voice, plan.dur);
  fs.writeFileSync(recFile, JSON.stringify({ inputs, template: name, who: o.who, person: who, voice: J.voice, pieces: plan.pieces, seeds }, null, 2));
  passOn(film, out, () => { if (o.mouth) measureLips(film, o.mouth) });
  console.log(`talking clip: ${path.resolve(out)} (${plan.dur.toFixed(1)} s, the original voice laid back)`);
  if (!o.mouth) console.log('Check the lips: node scripts/sync.mjs ' + out + ' --mouth x,y,w,h (the mouth box)');
}
// face and voice made together from the words: each piece keeps the sound it came with
async function talkSays(o) {
  if (!o.mouth) throw Error('--says needs the mouth box too, --mouth x,y,width,height as shares of the frame: the lips are measured against the voice the model made');
  const box = boxOf(o.mouth), fps = numOf(o, 'fps', 25, 5, 120), inputs = { still: stamp(o.still), says: String(o.says).replace(/\s+/g, ' ').trim(), mouth: box, fps }, J = faceJob(o, 'says', ['still', 'says', ...FACE_OPTS.filter(k => k !== 'voice' && k !== 'voice-of')], 10, fps, inputs), { t, name, who, plan, out, work, recFile, old, redo, film } = J; o = J.o;
  let start = path.resolve(o.still), size = null; const parts = [], seeds = [], secs = [];
  for (const [i, text] of plan.pieces.entries()) {
    const n = String(i + 1).padStart(2, '0'), part = path.join(work, n + '.mp4'), last = path.join(work, n + '-last.png'), kept = redo && i + 1 < redo && fs.existsSync(part) && fs.existsSync(last);
    if (kept) seeds.push(old.seeds[i]); else {
      const { file, rec } = await makeRaw(t, name, o, { image: start, text, says: undefined, voice: undefined, seconds: Math.ceil(text.split(' ').length / 2.5 + 0.5), seed: redo ? o.seed ?? 'random' : o.seed }, part); seeds.push(rec.seed);
      const v = soundOf(file); if (v === null) throw Error(`Piece ${i + 1} came back with no sound: this template makes only the picture. Save the model's own sound into its video, or make the voice first and use --voice`); if (v < -50) throw Error(`Piece ${i + 1} is silent (${v.toFixed(0)} dB): the model did not say the words. Run it again, or check what its text slot expects`);
      const c = probeClip(file); size ??= [c.w - c.w % 2, c.h - c.h % 2]; const len = (c.frames / c.fps).toFixed(3);
      ffv('-i', file, '-vf', `fps=${fps},scale=${size[0]}:${size[1]},setsar=1`, '-af', 'aresample=48000,apad', '-ac', '2', '-t', len, '-c:v', 'libx264', '-crf', '12', '-pix_fmt', 'yuv420p', '-c:a', 'pcm_s16le', '-f', 'matroska', part); lastFrame(part, last);
    }
    const c = probeClip(part); size ??= [c.w, c.h]; secs.push(+(c.frames / c.fps).toFixed(2)); parts.push(part); start = last;
  }
  ffv(...parts.flatMap(p => ['-i', p]), '-filter_complex', parts.map((_, i) => `[${i}:v][${i}:a]`).join('') + `concat=n=${parts.length}:v=1:a=1[v][a]`, '-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-crf', '14', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', film);
  fs.writeFileSync(recFile, JSON.stringify({ inputs, template: name, who: o.who, person: who, voice: J.voice, pieces: plan.pieces, seconds: secs, seeds }, null, 2));
  passOn(film, out, () => { if (!(soundOf(film) >= -50)) throw Error('The joined clip has no sound'); measureLips(film, o.mouth) });
  console.log(`talking clip: ${path.resolve(out)} (${secs.reduce((a, b) => a + b, 0).toFixed(1)} s, with the voice the model made)\nListen once against the words: a made voice can drop or change one. It is a computer voice: never say it is ${o.who}'s own recording, and label the film as AI where the platform asks (guides/rights.md, "AI labels")`);
}
// the loudness of a film's sound in dB (mean), or null when it has none
function soundOf(f) { const r = spawnSync('ffmpeg', ['-hide_banner', '-i', f, '-map', '0:a:0', '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' }), m = /mean_volume: (-?[\d.]+|-inf)/.exec(r.stderr || ''); return m ? (m[1] === '-inf' ? -99 : +m[1]) : null }

// relip: new words on the mouth of an existing clip. The model sees the whole frame; only the mouth box of its answer is kept
const gray = (f, vf) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-i', f, '-vf', vf, '-pix_fmt', 'gray', '-f', 'rawvideo', '-'], { maxBuffer: 1 << 30 }); if (r.status) throw Error('ffmpeg stopped: ' + String(r.stderr || '').trim().split('\n').pop()); return r.stdout };
// how far the model's mouth box is from the original: at the box's rim (a seam would show) and in its middle (did it change anything)
export function boxDrift(base, model, [x, y, w, h]) {
  const N = 32, vf = `fps=5,crop=iw*${w}:ih*${h}:iw*${x}:ih*${y},scale=${N}:${N}:flags=area`, A = gray(base, vf), B = gray(model, vf), n = Math.min(A.length, B.length);
  let r = 0, rn = 0, c = 0, cn = 0; for (let i = 0; i < n; i++) { const px = i % N, py = Math.floor(i / N) % N, d = Math.abs(A[i] - B[i]) / 255; if (px < 3 || py < 3 || px >= N - 3 || py >= N - 3) { r += d; rn++ } else { c += d; cn++ } }
  return { rim: +(r / (rn || 1)).toFixed(4), middle: +(c / (cn || 1)).toFixed(4) };
}
// the picture outside the mouth box, original against result, in dB (both with the box blacked out)
export function outsidePsnr(base, out, [x, y, w, h]) {
  const b = `drawbox=x=iw*${x}-2:y=ih*${y}-2:w=iw*${w}+4:h=ih*${h}+4:color=black:t=fill`;
  const r = spawnSync('ffmpeg', ['-hide_banner', '-i', out, '-i', base, '-filter_complex', `[0:v]${b},setpts=N/TB/25[a];[1:v]${b},setpts=N/TB/25[b];[a][b]psnr=shortest=1`, '-an', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 1 << 28 });
  const m = /average:(inf|[\d.]+)/.exec(r.stderr || ''); if (!m) throw Error('The picture outside the mouth could not be measured'); return m[1] === 'inf' ? 99 : +m[1];
}
async function relip(o) {
  const clip = o.video ?? o._[1], usage = 'node scripts/local.mjs relip --video clip.mp4 --voice new.wav --mouth x,y,w,h --project <folder> --who "<their name>" [--template relip | --command "..."] [--from 3.2] [--fill pingpong|hold] [--max 20] [--pilot yes] [--redo 2] --out out.mp4';
  if (!clip || !fs.existsSync(clip) || !o.voice || !fs.existsSync(o.voice)) throw Error(usage);
  if (!o.mouth) throw Error('relip needs the mouth box, --mouth x,y,width,height as shares of the frame: from under the nose to under the chin, wide enough for every head move in the clip. Everything outside it stays the original picture');
  const box = boxOf(o.mouth), src = probeClip(clip); if (!src.frames) throw Error(`${clip} is not a video ffprobe can read`);
  if (o.fill && !['pingpong', 'hold'].includes(o.fill)) throw Error(`--fill ${o.fill}: use pingpong or hold`);
  const fps = numOf(o, 'fps', src.fps, 5, 120), from = numOf(o, 'from', 0, 0, 1e5), inputs = { clip: stamp(clip), voice: stamp(o.voice), from, fill: o.fill || null, mouth: box, fps }, J = faceJob(o, 'relip', ['video', 'from', 'fill', ...FACE_OPTS], 20, fps, inputs), { t, name, who, plan, out, work, recFile, old, redo, film } = J; o = J.o;
  if (path.resolve(out) === path.resolve(clip)) throw Error('--out would write over the clip itself: give another name');
  const have = src.frames / src.fps - from, W = src.w - src.w % 2, H = src.h - src.h % 2, base = path.join(work, 'base.mp4');
  if (!(have > 0)) throw Error(`--from ${o.from} is past the end of the clip (${(src.frames / src.fps).toFixed(1)} s)`);
  const short = plan.dur > have + 1 / fps; // a voice longer than the clip: never stretched, filled only the way the maker chose
  if (short && !o.fill) throw Error(`The voice is ${plan.dur.toFixed(1)} s and the clip has ${have.toFixed(1)} s: use a longer clip, cut away to another picture, or add --fill pingpong (plays the clip forward then backward: fine for a still sitter, wrong when hands move) or --fill hold (the last frame holds)`);
  const enc = ['-an', '-c:v', 'libx264', '-crf', '10', '-pix_fmt', 'yuv420p'], size = `scale=${W}:${H}`;
  if (short && o.fill === 'pingpong') {
    if (have > 60) throw Error('--fill pingpong holds the clip in memory to play it backward, so it takes clips up to 60 s: use a shorter part with --from, or a longer clip');
    ffv('-ss', String(from), '-i', clip, '-filter_complex', `[0:v]fps=${fps},${size},split[a][b];[b]reverse[r];[a][r]concat=n=2:v=1,loop=-1:32767:0,setpts=N/${fps}/TB[v]`, '-map', '[v]', '-t', String(plan.dur), ...enc, base);
  } else ffv('-ss', String(from), '-i', clip, '-vf', `fps=${fps},${size}${short ? `,tpad=stop_mode=clone:stop_duration=${Math.ceil(plan.dur)}` : ''}`, '-t', String(plan.dur), ...enc, base);
  if (!t) console.log('through your own command, one piece at a time');
  const parts = [], seeds = [], models = new Set();
  for (const [i, [a, b]] of plan.pieces.entries()) {
    const n = String(i + 1).padStart(2, '0'), len = +(b - a).toFixed(3), part = path.join(work, n + '.mp4'); parts.push(part);
    if (redo && i + 1 !== redo && fs.existsSync(part)) { seeds.push(old.seeds[i]); continue } // every piece stands alone here, so only that one is remade
    const wav = path.join(work, n + '.wav'), vin = path.join(work, n + '-in.mp4');
    ffv('-i', o.voice, '-ss', String(a), '-t', String(len), wav); ffv('-ss', String(Math.max(0, a - 0.25 / fps)), '-i', base, '-t', String(len), ...enc, vin);
    const rec = await makePiece(t, name, o, { video: vin, audio: wav, voice: undefined, from: undefined, seconds: Math.ceil(len), seed: redo ? o.seed ?? 'random' : o.seed }, len, fps, part); seeds.push(rec.seed); for (const m of rec.models || []) models.add(m);
    if (redo) console.log(`piece ${i + 1} made again`);
  }
  const model = path.join(work, 'model.mp4'); joinParts(parts, work, model, null, plan.dur);
  // only the box comes from the model, through a soft-edged mask drawn inside it, so nothing outside is touched (blended in YUV: no colour conversion)
  const [x, y, w, h] = [box[0] * W, box[1] * H, box[2] * W, box[3] * H].map(Math.round), f = Math.max(2, Math.round(Math.min(w, h) * 0.12)), mask = path.join(work, 'mask.png');
  ffv('-f', 'lavfi', '-i', `color=c=black:s=${W}x${H},format=gray`, '-vf', `drawbox=x=${x + f}:y=${y + f}:w=${Math.max(2, w - 2 * f)}:h=${Math.max(2, h - 2 * f)}:color=white:t=fill,gblur=sigma=${(f / 3).toFixed(2)}`, '-frames:v', '1', mask);
  ffv('-i', base, '-i', model, '-loop', '1', '-r', String(fps), '-i', mask, '-i', o.voice, '-filter_complex', `[0:v]format=yuv444p[b];[1:v]scale=${W}:${H},format=yuv444p[m];[2:v]format=gray,split=3[k1][k2][k3];[k1][k2][k3]mergeplanes=0x001020:yuv444p[k];[b][m][k]maskedmerge,format=yuv420p[v]`, '-map', '[v]', '-map', '3:a', '-c:v', 'libx264', '-crf', '14', '-c:a', 'aac', '-b:a', '192k', '-t', String(plan.dur), '-movflags', '+faststart', film);
  const kept = outsidePsnr(base, film, box), drift = boxDrift(base, model, box);
  fs.writeFileSync(recFile, JSON.stringify({ inputs, template: name, who: o.who, person: who, voice: J.voice, pieces: plan.pieces, seeds, models: [...models], outside_psnr_db: kept, box: drift }, null, 2));
  console.log(`picture outside the mouth box: ${kept.toFixed(1)} dB against the original`);
  if (drift.rim > 0.06) console.log(`WATCH: at the edge of the mouth box the model's picture is ${(drift.rim * 100).toFixed(0)} % off the original (it moved or recoloured the face). Look for a seam, and widen or move --mouth`);
  passOn(film, out, () => {
    if (kept < 34) throw Error(`The picture outside the mouth changed (${kept.toFixed(1)} dB, 34 is the least): the clip and the result no longer line up`);
    if (drift.middle < 0.004) throw Error('The model gave back the same mouth: nothing was re-lipped. Check that the template takes the sound and saves its result');
    measureLips(film, o.mouth);
  });
  console.log(`relipped clip: ${path.resolve(out)} (${plan.dur.toFixed(1)} s, the new voice on it)`);
  if (footageCleared(o.project, clip) === false) console.log(`${path.basename(clip)} is not under Assets in ${path.join(o.project, 'rights.md')}: list whose footage it is before posting`);
  console.log('Label the film as AI-altered where the platform asks (guides/rights.md, "AI labels"). Open-source lip models differ on commercial use: guides/local-ai.md, "Relip a clip"');
}

// where the shots of a clip change (hard cuts), in seconds
export function shotCuts(clip, threshold = 0.3) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-i', clip, '-vf', `select='gt(scene,${threshold})',showinfo`, '-f', 'null', '-'], { encoding: 'utf8' });
  return [...(r.stderr || '').matchAll(/pts_time:([\d.]+)/g)].map(m => +(+m[1]).toFixed(3)).filter(t => t > 0.2);
}
// recast a person in the maker's own footage, shot by shot, keeping the motion; the footage and the person need the rights sheet first
async function swap(o) {
  const clip = o._[1]; if (!clip || !fs.existsSync(clip) || !o.image) throw Error('node scripts/local.mjs swap clip.mp4 --image new-look.png --project <folder> --who "<person in the footage>" [--as "<new person>"] [--template swap]');
  if (!o.project) throw Error('A swap needs --project <folder>, whose rights.md lists the footage and the consent of the person in it');
  const rights = path.join(o.project, 'rights.md');
  if (!footageCleared(o.project, clip))
    throw Error(`${path.basename(clip)} is not in the rights sheet (${rights}) as your own or licensed footage. Recasting someone else's video breaks its copyright: add it under Assets with its licence first`);
  if (!o.who) throw Error('Say who is in the footage: --who "<their name>" (their consent must be in rights.md)');
  if (!consented(o.project, o.who)) throw Error(`No consent for ${o.who} in ${rights}: the person in the footage must agree to being replaced. Add their row under People and voices with their yes in Consent, like this: ${WRITE}`);
  if (o.as && !consented(o.project, o.as)) throw Error(`${o.as} is a real person: add their consent under People and voices before putting their likeness in the film`);
  const name = o.template || 'swap', t = loadTemplate(name), out = o.out || clip.replace(/(\.\w+)$/, '.swap$1'), work = out + '.shots', fps = Number(o.fps || probeClip(clip).fps || 25);
  const dur = Number(spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', clip], { encoding: 'utf8' }).stdout), cuts = shotCuts(clip, Number(o.scene || 0.3));
  const shots = [0, ...cuts].map((a, i) => [a, cuts[i] ?? dur]); fs.mkdirSync(work, { recursive: true });
  console.log(`${shots.length} shots, cut at ${cuts.map(c => c.toFixed(2) + ' s').join(', ') || 'none'}`);
  const parts = [], report = [];
  for (const [i, [a, b]] of shots.entries()) {
    const n = String(i + 1).padStart(2, '0'), len = +(b - a).toFixed(3), piece = path.join(work, n + '-in.mp4'); ffv('-ss', String(a), '-t', String(len), '-i', clip, '-an', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', piece);
    const part = path.join(work, n + '.mp4'), rec = await makePiece(t, name, o, { video: piece, image: o.image }, len, fps, part); parts.push(part); report.push({ shot: n, from: a, to: b, seconds_on_card: rec.seconds, seed: rec.seed });
  }
  joinParts(parts, work, out, clip, dur);
  const gpu = report.reduce((x, r) => x + r.seconds_on_card, 0);
  fs.writeFileSync(path.join(work, 'swap-report.json'), JSON.stringify({ clip: path.resolve(clip), who: o.who, as: o.as || null, template: name, shots: report, seconds_on_card: gpu }, null, 2));
  console.log(`recast film: ${path.resolve(out)} (${dur.toFixed(1)} s, the original sound kept)\ncost: ${gpu} s on the graphics card for ${shots.length} shots, no credits (${path.join(work, 'swap-report.json')})\nCheck the new face in every shot: node scripts/face.mjs ${o.image} ${out}. Label the film as AI-altered where the platform asks.`);
}

// a model from Civitai, checked before it comes down: file, size, format, licence, uploader, scans; downloaded only on the maker's yes,
// into the right models folder, its SHA-256 checked. Pickle formats (.ckpt, .pt, .bin) can run code when loaded and are refused.
const KIND_DIR = { LORA: 'loras', LoCon: 'loras', DoRA: 'loras', Checkpoint: 'checkpoints', TextualInversion: 'embeddings', VAE: 'vae', Controlnet: 'controlnet', Upscaler: 'upscale_models' };
async function fetchModel(o) {
  const ref = String(o._[1] || ''), id = (/models\/(\d+)/.exec(ref) || /^(\d+)$/.exec(ref) || [])[1];
  if (!id) throw Error('node scripts/local.mjs fetch <civitai model link or id> [--version <id>] [--money yes] [--yes yes] [--dir <ComfyUI folder>]');
  const api = (process.env.CIVITAI_API || 'https://civitai.com/api/v1').replace(/\/$/, ''), headers = process.env.CIVITAI_TOKEN ? { Authorization: 'Bearer ' + process.env.CIVITAI_TOKEN } : {};
  const r = await fetch(`${api}/models/${id}`, { headers }); if (!r.ok) throw Error(`Civitai would not give model ${id}: ${r.status}`);
  const m = await r.json(), v = (m.modelVersions || []).find(x => !o.version || String(x.id) === String(o.version)); if (!v) throw Error(`Model ${id} has no version ${o.version || ''}`);
  const f = (v.files || []).find(x => x.type === 'Model' && x.primary) || (v.files || []).find(x => x.type === 'Model') || v.files?.[0]; if (!f) throw Error(`Model ${id} has no file`);
  const fmt = f.metadata?.format || path.extname(f.name).slice(1), commercial = [].concat(m.allowCommercialUse ?? []).filter(x => x && x !== 'None');
  const scanned = f.pickleScanResult === 'Success' && f.virusScanResult === 'Success';
  console.log([`${m.name} (${m.type}), version ${v.name}, for ${v.baseModel || 'an unnamed base model'}`,
    `  file: ${f.name}, ${(f.sizeKB / 1024).toFixed(1)} MB, format ${fmt}`, `  uploader: ${m.creator?.username || 'unknown'}`,
    `  licence: commercial use ${commercial.length ? commercial.join(', ') : 'NOT allowed'}${m.allowNoCredit === false ? ', credit required' : ''}`,
    `  scans: ${scanned ? 'scanned clean' : `pickle ${f.pickleScanResult || 'not scanned'}, virus ${f.virusScanResult || 'not scanned'}`}`].join('\n'));
  if (!/safetensor|gguf/i.test(fmt) || /\.(ckpt|pt|pth|bin|pkl)$/i.test(f.name)) throw Error(`${f.name} is a ${fmt} file, which can run code when it is loaded. Take a .safetensors or .gguf version of it, or another model`);
  if (!scanned) throw Error(`${f.name} has not passed Civitai's scans: leave it`);
  if (o.money === 'yes' && !commercial.length) throw Error(`${m.name} forbids commercial use, and this project earns money: pick another model`);
  if (o.yes !== 'yes') return console.log('Nothing downloaded. Show the maker the lines above; on their yes, run this again with --yes yes');
  const dirs = comfyDirs(o.dir), base = dirs[0]; if (!base) throw Error('No ComfyUI folder found: give it with --dir');
  const to = path.join(base, 'models', KIND_DIR[m.type] || 'checkpoints'); fs.mkdirSync(to, { recursive: true });
  const d = await fetch(f.downloadUrl, { headers }); if (!d.ok) throw Error(`The download stopped: ${d.status}${d.status === 401 ? ' (this model needs a Civitai sign-in: set CIVITAI_TOKEN to your own key)' : ''}`);
  // streamed to a part file while hashing, so a 20 GB model never sits in memory; kept only if the hash matches
  const dest = path.join(to, path.basename(f.name)), part = dest + '.part', hash = crypto.createHash('sha256'), ws = fs.createWriteStream(part);
  try { for await (const chunk of d.body) { hash.update(chunk); if (!ws.write(chunk)) await new Promise(r => ws.once('drain', r)) } } finally { await new Promise(r => ws.end(r)) }
  const sha = hash.digest('hex').toUpperCase(), want = String(f.hashes?.SHA256 || '').toUpperCase();
  if (!want || sha !== want) { fs.rmSync(part, { force: true }); throw Error(`${f.name}: the hash does not match what Civitai lists, so the file was changed on the way or is not the one listed. It was not kept`) }
  fs.renameSync(part, dest);
  fs.appendFileSync(path.join(to, 'odysseus-models.md'), `| ${path.basename(f.name)} | civitai.com/models/${id} | ${m.creator?.username || '?'} | commercial: ${commercial.join(', ') || 'no'} | ${new Date().toISOString().slice(0, 10)} |\n`);
  console.log(`saved ${dest}, hash matches (${sha.slice(0, 12)}...). Logged in ${path.join(to, 'odysseus-models.md')} for the rights sheet.`);
}

// how far the picture jumps at each join, against the clip's own frame-to-frame steps; a join over twice the usual step (and over 4) jumps
export function seams(film, at, fps = 25) {
  const W = 64, H = 36, raw = spawnSync('ffmpeg', ['-v', 'error', '-i', film, '-vf', `fps=${fps},scale=${W}:${H}:flags=area,format=gray`, '-f', 'rawvideo', '-'], { maxBuffer: 1 << 28 }).stdout;
  const n = Math.floor(raw.length / (W * H)), step = i => { let d = 0; for (let k = 0; k < W * H; k++) d += Math.abs(raw[i * W * H + k] - raw[(i - 1) * W * H + k]); return d / (W * H) };
  const steps = Array.from({ length: Math.max(0, n - 1) }, (_, i) => step(i + 1)), sorted = [...steps].sort((a, b) => a - b), median = sorted[Math.floor(sorted.length / 2)] || 0, limit = Math.max(2 * median, 4);
  return at.map(t => { const i = Math.round(t * fps); const s = steps[i - 1] ?? 0; return { t, step: +s.toFixed(2), limit: +limit.toFixed(2), jumps: s > limit } });
}
function seamsCmd(o) {
  const film = o._[1]; if (!film || !fs.existsSync(film) || !o.at) throw Error('node scripts/local.mjs seams film.mp4 --at 2,4,6 (the join times in seconds)');
  const r = seams(film, String(o.at).split(',').map(Number), Number(o.fps || 25)), bad = r.filter(x => x.jumps);
  for (const x of r) console.log(`join at ${x.t.toFixed(1)} s: step ${x.step} (limit ${x.limit})${x.jumps ? ' JUMPS' : ''}`);
  if (bad.length) throw Error(`The picture jumps at ${bad.map(x => x.t.toFixed(1) + ' s').join(', ')}: make that segment again (chain --redo), or cut there on purpose`);
}
// a take longer than the model makes: segments, each starting on the last frame of the one before; --redo N keeps 1..N-1; --loop ends on the first frame
async function chain(o) {
  const planFile = o._[1]; if (!planFile || !fs.existsSync(planFile) || !o.image) throw Error('node scripts/local.mjs chain plan.json --image start.png [--template extend] [--redo 3] [--loop yes] --out take.mp4');
  const plan = JSON.parse(fs.readFileSync(planFile, 'utf8')); if (!Array.isArray(plan) || !plan.length) throw Error(`${planFile} must be a list of segments: [{ "prompt": "...", "seconds": 4 }]`);
  const name = o.template || 'extend', t = loadTemplate(name), out = o.out || 'take.mp4', work = out + '.parts', fps = Number(o.fps || 25), redo = Number(o.redo || 0); fs.mkdirSync(work, { recursive: true });
  const recFile = path.join(work, 'chain.json'), old = fs.existsSync(recFile) ? JSON.parse(fs.readFileSync(recFile, 'utf8')) : null;
  if (redo && (!old || old.segments.length < redo - 1)) throw Error(`Nothing to keep before segment ${redo}: run the whole chain first`);
  if (o.loop === 'yes' && !t.slots?.end) throw Error(`--loop needs an end slot in the ${name} template (the last frame it must reach): add it with --slots ...,end=<node>.image`);
  const first = path.resolve(o.image), segs = [], parts = [];
  let start = first;
  for (const [i, sg] of plan.entries()) {
    const n = String(i + 1).padStart(2, '0'), part = path.join(work, n + '.mp4'), len = Number(sg.seconds || 4);
    if (redo && i + 1 < redo) { segs.push(old.segments[i]); parts.push(part); start = path.join(work, n + '-last.png'); continue }
    // a known seed per segment, so any one segment can be made again
    const last = i === plan.length - 1, values = { prompt: sg.prompt, image: start, seconds: len, seed: redo && o['keep-seed'] !== 'yes' ? 'random' : sg.seed ?? o.seed ?? 'random', ...(o.loop === 'yes' && last ? { end: first } : {}) };
    const rec = await makePiece(t, name, o, values, len, fps, part); parts.push(part); segs.push({ prompt: sg.prompt, seconds: len, seed: rec.seed, start: path.basename(start) });
    if (redo) console.log(`segment ${i + 1} made again (seed ${rec.seed})`);
    start = path.join(work, n + '-last.png'); lastFrame(part, start);
  }
  joinParts(parts, work, out, null, null);
  const joins = plan.slice(0, -1).reduce((a, sg) => [...a, +((a.at(-1) || 0) + Number(sg.seconds || 4)).toFixed(3)], []), r = seams(out, joins, fps), jumps = r.filter(x => x.jumps);
  fs.writeFileSync(recFile, JSON.stringify({ template: name, image: first, loop: o.loop === 'yes', segments: segs, joins: r }, null, 2));
  console.log(`${plan.length} segments, ${plan.reduce((a, x) => a + Number(x.seconds || 4), 0)} s: ${path.resolve(out)}${o.loop === 'yes' ? '\nthe last segment loops back to the first frame' : ''}\njoins: ${r.length} measured, ${jumps.length ? 'JUMPS at ' + jumps.map(x => x.t + ' s').join(', ') : 'none jumps'}`);
  if (jumps.length) throw Error(`The picture jumps at ${jumps.map(x => x.t + ' s').join(', ')}: make the segment after it again with --redo <its number>`);
}

// the settings ComfyUI writes into every picture it saves (PNG text chunks "prompt" and "workflow")
export function pngText(file) {
  const b = fs.readFileSync(file), out = {}; if (b.length < 8 || b.readUInt32BE(0) !== 0x89504e47) return out;
  for (let at = 8; at + 8 <= b.length;) { const len = b.readUInt32BE(at), type = b.toString('latin1', at + 4, at + 8), d = b.subarray(at + 8, at + 8 + len);
    if (type === 'tEXt') { const z = d.indexOf(0); out[d.toString('latin1', 0, z)] = d.toString('utf8', z + 1) }
    else if (type === 'iTXt') { const z = d.indexOf(0), rest = d.subarray(z + 3), z2 = rest.indexOf(0), z3 = rest.indexOf(0, z2 + 1); if (!d[z + 1]) out[d.toString('latin1', 0, z)] = rest.toString('utf8', z3 + 1) }
    if (type === 'IEND') break; at += 12 + len }
  return out;
}
// seed, prompt and model from an API graph (a picture's "prompt" chunk, or a run's workflow)
export function graphSettings(g) {
  const nodes = Object.values(g || {}), pick = (cls, key) => nodes.filter(n => cls.test(n?.class_type || '')).map(n => n.inputs?.[key]).filter(v => v !== undefined && typeof v !== 'object');
  return { seed: pick(/Sampler|Noise/, 'seed').concat(pick(/Sampler|Noise/, 'noise_seed'))[0], prompt: pick(/TextEncode|Prompt/, 'text').filter(t => String(t).trim())[0], models: [...pick(/Loader/, 'ckpt_name'), ...pick(/Loader/, 'unet_name'), ...pick(/Lora/, 'lora_name')] };
}
// every take under a folder: runs (local-run.json) and ComfyUI pictures with settings inside, grouped by shot, oldest first
function findTakes(root) {
  const takes = [], walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name === 'local-run.json') { const r = JSON.parse(fs.readFileSync(p, 'utf8')), pr = (r.changes || []).map(c => /^\d+\.text=(.*)$/.exec(c)?.[1]).find(Boolean); takes.push({ shot: r.shot || (path.resolve(path.dirname(d)) === path.resolve(root) ? path.basename(d) : path.basename(path.dirname(d))), take: path.relative(root, d) || '.', when: r.when || '', seed: r.seed, prompt: pr || '', model: r.workflow || '', approved: !!r.approved, run: p }) }
    else if (/\.png$/i.test(e.name) && !fs.existsSync(path.join(d, 'local-run.json'))) { const t = pngText(p); if (!t.prompt) continue; let g = {}; try { g = JSON.parse(t.prompt) } catch {} const st = graphSettings(g); takes.push({ shot: path.basename(d), take: path.relative(root, p), when: fs.statSync(p).mtime.toISOString(), seed: st.seed, prompt: st.prompt || '', model: st.models.join(', '), approved: false }) } } };
  walk(root); return takes.sort((a, b) => a.shot.localeCompare(b.shot) || a.when.localeCompare(b.when));
}
function takesCmd(o) {
  const root = o._[1]; if (!root || !fs.existsSync(root)) throw Error('node scripts/local.mjs takes <folder> [--promote <take folder>]');
  if (o.promote) {
    const dir = path.resolve(o.promote), f = path.join(dir, 'local-run.json'); if (!fs.existsSync(f)) throw Error(`No local-run.json in ${dir}: promote the folder of a run`);
    const all = findTakes(root), me = all.find(t => t.run && path.resolve(t.run) === f); if (!me) throw Error(`${dir} is not under ${path.resolve(root)}`);
    for (const t of all.filter(t => t.shot === me.shot && t.run)) { const r = JSON.parse(fs.readFileSync(t.run, 'utf8')); if (t.run === me.run) r.approved = true; else delete r.approved; fs.writeFileSync(t.run, JSON.stringify(r, null, 2)) }
    console.log(`approved: ${me.shot} take ${me.take} (seed ${me.seed}); the other takes of ${me.shot} are not`);
  }
  const all = findTakes(root), shots = [...new Set(all.map(t => t.shot))];
  const md = ['# Takes', '', `${all.length} takes of ${shots.length} shots, oldest first. Approve one with: node scripts/local.mjs takes <folder> --promote <take folder>`, ''];
  for (const sh of shots) { md.push(`## ${sh}`, '', '| Take | When | Seed | Prompt | Model | Approved |', '|---|---|---|---|---|---|'); for (const t of all.filter(t => t.shot === sh)) md.push(`| ${t.take} | ${t.when.slice(0, 16).replace('T', ' ')} | ${t.seed ?? ''} | ${String(t.prompt).replace(/\|/g, '/')} | ${t.model} | ${t.approved ? 'yes' : ''} |`); md.push('') }
  fs.writeFileSync(path.join(root, 'takes.md'), md.join('\n'));
  console.log(`${all.length} takes of ${shots.length} shots: ${path.resolve(root, 'takes.md')}`);
}
// one plain sentence per sampled frame from a local vision-language template, for checking captions against pictures
async function describe(o) {
  const clip = o._[1]; if (!clip || !fs.existsSync(clip)) throw Error('node scripts/local.mjs describe clip.mp4 [--every 1] [--template describe] --out <folder>');
  const name = o.template || 'describe', every = Number(o.every || 1), out = o.out || clip + '.describe', pc = probeClip(clip), dur = pc.frames / (pc.fps || 25); fs.mkdirSync(out, { recursive: true }); loadTemplate(name);
  const lines = [];
  for (let t = 0; t < dur - 1e-6; t += every) {
    const png = path.join(out, `frame-${t.toFixed(1)}.png`); ffv('-ss', String(t), '-i', clip, '-frames:v', '1', png);
    const rec = await runTemplate(name, { ...o, image: png, out: path.join(out, 'runs', t.toFixed(1)), quiet: true });
    const said = (rec.text || []).join(' ').replace(/\s+/g, ' ').trim(); if (!said) throw Error(`The ${name} template gave no text for ${t.toFixed(1)} s: end it with a node that shows text (ShowText) or saves it`);
    lines.push(`${t.toFixed(1)} s: ${said}`);
  }
  fs.writeFileSync(path.join(out, 'describe.txt'), lines.join('\n') + '\n');
  console.log(`${lines.length} frames described: ${path.resolve(out, 'describe.txt')}\nRead it against the captions and the voice: a line that says what the picture does not show is a fix (guides/captions.md)`);
}

async function upscale(o) {
  const clip = o._[1]; if (!clip || !fs.existsSync(clip)) throw Error('node scripts/local.mjs upscale <clip.mp4> [--template upscale-video] [--out clip.up.mp4] [--ref face.jpg]');
  const name = o.template || 'upscale-video', before = probeClip(clip), out = o.out || clip.replace(/(\.\w+)$/, '.up$1');
  const t = loadTemplate(name), work = out + '.run', so = { ...o, video: clip, out: work, quiet: true, set: [], upload: [] }, { set, upload } = fillSlots(t, so);
  const rec = await runGraph(t.graph, { ...so, set, upload, seed: resolveSeed(o.seed) }, 'template ' + name);
  const got = rec.files.find(f => /\.(mp4|mov|webm|mkv)$/i.test(f)); if (!got) throw Error(`the ${name} template saved no video: it needs a Save Video node`);
  fs.copyFileSync(path.join(work, got), out); const after = probeClip(out), probs = [];
  if (after.frames !== before.frames) probs.push(`${after.frames} frames where the cut has ${before.frames}`);
  if (Math.abs(after.fps - before.fps) > 0.01) probs.push(`${after.fps} fps where the cut has ${before.fps}`);
  if (after.w * after.h <= before.w * before.h) probs.push(`${after.w}x${after.h} is not bigger than ${before.w}x${before.h}`);
  if (!probs.length) { const g = spawnSync(process.execPath, [fileURLToPath(new URL('./fit.mjs', import.meta.url)), 'ghosts', out], { encoding: 'utf8' }); if (g.status === 2) probs.push('blended frames: ' + ((g.stdout || '').split('\n').find(l => /at /.test(l)) || '').trim()) }
  if (!probs.length && o.ref) { const face = process.env.ODYSSEUS_FACE_SCRIPT || fileURLToPath(new URL('./face.mjs', import.meta.url)); if (spawnSync(process.execPath, [face, o.ref, out], { stdio: 'inherit' }).status === 2) probs.push('the face drifts in the upscaled clip') }
  if (probs.length) throw Error(`The upscaled clip is refused (${probs.join('; ')}). The cut is untouched; the refused file is ${path.resolve(out)}`);
  console.log(`upscaled: ${before.w}x${before.h} to ${after.w}x${after.h}, ${after.frames} frames at ${after.fps} fps, no blended frames${o.ref ? ', face holds' : ''}: ${path.resolve(out)}\nDetail is invented by the model: never use it on archive shown as real.`);
}

const AUDIO = /\.(wav|mp3|flac|m4a|ogg|opus|aac|webm|aiff?|wma)$/i, VIDEO = /\.(mp4|mov|mkv|webm|avi|m4v|gif)$/i;
// models that speak in someone's voice, or move a character with someone's performance: any recording or clip fed to them is checked
const VOICE_MODEL = /tts|voice|clone|speaker|f5|chatterbox|cosy|higgs|fishspeech|xtts|rvc|so-?vits|seed-?vc|singer|singing|svc|ddsp/i, MOTION_MODEL = /animate|motion|pose|recast|viggle|mimic|transfer|reangle|unianimate|controlnet.*video|dwpose/i;
const fileOf = u => (/^[^.=]+\.[^=]+=(.+)$/.exec(u) || [])[1] || '';
const hasModel = (g, re) => Object.values(g || {}).some(n => re.test(n?.class_type || ''));
// a voice cloned from a recording, or a guide vocal sung through a singer or voice-conversion model: the person's yes must be on the rights sheet first (guides/rights.md, People and voices)
function cloneGuard(o, g) {
  if (o[GATED]) return; // talk and relip have asked whose voice it is already
  const fed = [...o.upload, ...(o.set || [])].filter(u => AUDIO.test(fileOf(u)));
  const refs = fed.filter(u => hasModel(g, VOICE_MODEL) || /^[^.=]+\.[^=]*(voice|speaker|ref|clone|prompt_audio)[^=]*=/i.test(u) || (o.voice && u.endsWith('=' + o.voice)));
  if (!refs.length) return;
  const who = o['voice-of'] || o.who;
  if (!o.project || !who) throw Error(`A cloned voice needs the speaker's consent: add --project <folder> --who "<their name>", with a row for them under People and voices in rights.md whose Consent says: ${WRITE}`);
  if (!consented(o.project, who)) throw Error(`No consent for ${who} in ${path.join(o.project, 'rights.md')}: a voice cloned from a recording is a real person's. Add a row for them under People and voices whose Consent says: ${WRITE}`);
}
// a take against its line: about 2.5 words a second unless --wps says otherwise
function lengthCheck(o, files) {
  const words = String(o.line).trim().split(/\s+/).filter(Boolean).length, wps = Number(o.wps || 2.5), need = words / wps;
  for (const f of files.filter(f => AUDIO.test(f))) {
    const d = Number(spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path.join(o.out, f)], { encoding: 'utf8' }).stdout);
    if (!d) continue;
    if (d < need * 0.8) throw Error(`${f} is too short: ${d.toFixed(1)} s for ${words} words, which need about ${need.toFixed(1)} s at ${wps} words a second. Words were dropped or rushed: listen, then make it again`);
    if (d > need * 1.6) throw Error(`${f} is too long: ${d.toFixed(1)} s for ${words} words (about ${need.toFixed(1)} s): long pauses or extra words. Listen, then make it again`);
    console.log(`${f}: ${d.toFixed(1)} s for ${words} words, the right length`);
  }
}
// footage the rights sheet lists as the maker's own, licensed or cleared (guides/rights.md, Assets)
export function footageCleared(project, clip) {
  const me = path.basename(clip).toLowerCase();
  return rightsRows(project).some(c => c.some(x => path.basename(x.replace(/\\/g, '/')).toLowerCase() === me) && c.some(x => /\b(my own|own footage|licen[cs]ed|permission|consent|cc0|public domain)\b/i.test(x)) && !c.some(x => path.basename(x.replace(/\\/g, '/')).toLowerCase() !== me && SAYS_NO.test(x)));
}
// a performance that drives a character (motion transfer, recast): only from footage the rights sheet clears
function motionGuard(o, g) {
  const clips = [...new Set([o.motion, ...(hasModel(g, MOTION_MODEL) ? [...o.upload, ...(o.set || [])].map(fileOf).filter(f => VIDEO.test(f)) : [])].filter(Boolean))];
  for (const clip of clips) {
  if (!o.project) throw Error(`A driving clip needs the rights sheet first: add --project <folder> whose rights.md lists ${path.basename(clip)} as your own or licensed footage (a person in it needs their consent row too)`);
  if (!footageCleared(o.project, clip)) throw Error(`${path.basename(clip)} is not cleared in ${path.join(o.project, 'rights.md')}: list it under Assets as your own or licensed. Someone else's performance is their likeness and their copyright`);
  }
}
// models that make a face speak, by the names their ComfyUI nodes or model files carry. A second net: the first is what a workflow takes (below).
// Names are split into words first (Frames2Video: frames2 video; WanS2VSampler: wan s2 v sampler), so part of another word never counts
const LIP_MODEL = /latent ?sync|wav2 ?lip|\b(?!\w*stalk)\w*talk(er|ing)?\b|\b(ani|live|fantasy|flash) ?portrait|\bpersona ?live|\bditto|\bgene ?face|\bface ?former|\ber ?ne ?rf\b|\becho ?mimic|\bhallo ?\d?\b|lip ?sync|\bkey ?sync|\bsync ?labs|\bhedra\b|avatar ?(forcing|sampler|talk|video)|\b(stable|live|omni|video|long ?cat|kling|hunyuan|hey ?gen) ?(video ?)?avatar|long ?cat\b.*\b(avatar|audio|speech)|\bomni ?human|\bhey ?ge[mn]\b|\bjoy ?vasa|\bvasa\b|\bv ?express\b|\bmemo (?!note|text)\w|\bsonic (sampler|model|loader|run|process|image|diffusion|portrait|pre)|\bfloat (process|models|advanced|sampler|inference)\b|\bload float model\b|\bhu ?mo\b/;
// models that make a moving picture from a sound: a person speaking, or only a scene. These --no-person may open
const SOUND_VIDEO = /\bovi\b|\bmova\b|(audio|sound|speech|voice) ?(image ?)?(to|2) ?video|(?<!phantom |transfer |subject |style )\bs2 ?v\b|\ba2 ?v\b/;
const wordsOf = s => String(s).replace(/([a-z0-9])(?=[A-Z])|([A-Z])(?=[A-Z][a-z])/g, '$1$2 ').replace(/[^A-Za-z0-9]+/g, ' ').toLowerCase().trim();
// node class names and the model files they load; a LoRA's name is the maker's own words (beanstalk_style), so it is not read
const namesIn = g => Object.values(g || {}).flatMap(n => [n?.class_type || '', ...(/lora/i.test(n?.class_type || '') ? [] : Object.entries(n?.inputs || {}).filter(([k, x]) => !/lora/i.test(k) && typeof x === 'string' && /\.(safetensors|gguf|ckpt|pth?|bin|onnx|sft)$/i.test(x)).map(([, x]) => path.basename(x.replace(/\\/g, '/')).replace(/\.\w+$/, '')))]);
export const lipModel = g => namesIn(g).find(n => LIP_MODEL.test(wordsOf(n)) || SOUND_VIDEO.test(wordsOf(n)));
// does a workflow give a model a picture or a video together with a sound? The sound is followed along the wires from its loader (or a speech node,
// or any wire into an input named for sound) through the nodes that only work on sound. A song laid on the finished film by a save node drives no face;
// a sound that reaches anything else does, and so does one whose wires cannot be read
const PICTURE = /\.(png|jpe?g|webp|bmp|tiff?)$/i, INSIDE = /\b(model|models|vae|latents?|encoder|checkpoint|unet|lora)\b/;
const loads = (g, re) => Object.values(g || {}).some(n => { const w = wordsOf(n?.class_type || ''); return re.test(w) && (/\b(load|loader|upload|input|record)\b|loader\b/.test(w) || /\bfrom (url|path|web|disk|base ?64)\b/.test(w)) && !INSIDE.test(w) });
const SOUND = /\b(audios?|sounds?|voices?|speech|speaker|wavs?|music|song|tts|kokoro|chatterbox|xtts|cosy ?voice)\b/, SEEN = /\b(images?|videos?|frames?|pixels?|faces?|pictures?|photos?|portrait)\b/, JOIN = /^(vhs )?video combine\b|^(combine|create|save|preview) (video|webm|animated)/, HEARD = /^(save|preview|play) (audio|sound)/;
export function takesFaceAndSound(g, slots = {}, sent = []) {
  const all = Object.entries(g || {}).map(([id, n]) => [id, wordsOf(n?.class_type || ''), Object.entries(n?.inputs || {})]), word = new Map(all.map(([id, w]) => [id, w])), s = Object.entries(slots);
  const put = sent.map(u => [(/^([^.=]+)\.[^=]+=/.exec(u) || [])[1], fileOf(u) || u]), written = all.flatMap(([id, , I]) => I.filter(([, x]) => typeof x === 'string').map(([, x]) => [id, x])), files = [...put, ...written], isSound = f => AUDIO.test(f) && !VIDEO.test(f);
  if (!(loads(g, /\b(image|images|video|picture|photo)/) || s.some(([k]) => /^(image|video|ref|end|motion|still)$/.test(k)) || files.some(([, f]) => PICTURE.test(f) || VIDEO.test(f)))) return false;
  const wires = all.flatMap(([id, , I]) => I.filter(([, x]) => Array.isArray(x) && word.has(String(x[0]))).map(([k, x]) => ({ from: String(x[0]), to: id, key: wordsOf(k) })));
  const only = id => /^reroute\b/.test(word.get(id)) || (SOUND.test(word.get(id)) && !wires.some(w => w.to === id && SEEN.test(w.key))); // works on sound and nothing else
  const start = new Set([...all.filter(([, w]) => SOUND.test(w) && !INSIDE.test(w) && !JOIN.test(w) && !HEARD.test(w)).map(([id]) => id), ...files.filter(([id, f]) => id && isSound(f)).map(([id]) => id), ...s.filter(([k]) => /^(audio|voice|speech|sound)$/.test(k)).map(([, v]) => String(v?.upload || v).split('.')[0]).filter(id => word.has(id))]);
  const todo = [...start], seen = new Set(), joined = new Set();
  const reach = id => { const w = word.get(id); if (HEARD.test(w)) return false; if (JOIN.test(w)) { if (!joined.has(id)) { joined.add(id); for (const x of wires.filter(x => x.from === id)) if (!JOIN.test(word.get(x.to))) return true } return false } if (!only(id)) return true; todo.push(id); return false };
  for (const id of [...start]) if (!only(id) && reach(id)) return true; // a sound file or slot straight into a node that is not a sound node
  for (const w of wires) if (SOUND.test(w.key) && !INSIDE.test(w.key.replace(/\bencoder output\b/, '')) && !start.has(w.to) && reach(w.to)) return true;
  while (todo.length) { const id = todo.pop(), on = wires.filter(w => w.from === id); if (seen.has(id) || !only(id)) continue; seen.add(id); if (!on.length) return true; for (const w of on) if (reach(w.to)) return true } // no wire out of it: nobody can tell
  return files.some(([id, f]) => isSound(f) && !word.has(id));
}
const GATED = Symbol('whose face and voice were asked'); // set by talk and relip only, never from the command line
// the gate in front of every run: who is in it and whose voice it is given, or the maker's word that nobody is. Returns what the job record keeps
function personIn(o, g, file) {
  const no = yesOf(o, 'no-person'), tpl = /^template (.*)$/.exec(file)?.[1], slots = tpl && templates().has(tpl) ? loadTemplate(tpl).slots : {}, lip = namesIn(g).find(n => LIP_MODEL.test(wordsOf(n))), named = tpl && /(?<!s)talk|relip/i.test(tpl) ? tpl : null, sound = lipModel(g), both = takesFaceAndSound(g, slots, [...(o.upload || []), ...(o.set || [])]);
  if (!lip && !named && !sound && !both) return null;
  if (no && (lip || named)) throw Error(`--no-person does not fit here: ${lip || `the template ${named}`} makes a face speak. Name whose face it is with --project <folder> --who "<their name>" (a made-up one has a row that says invented)`);
  if (no) return { person: 'no person in it, said by the maker (--no-person)' };
  if (o[GATED]) return { person: `${o.who}: ${faceGate(o.project, o.who)}` }; // talk and relip have asked whose voice it is
  const textOnly = !both && !lip && !named && /\b(ovi|mova)\b/.test(wordsOf(sound)); let person;
  try { person = `${o.who}: ${faceGate(o.project, o.who)}` } catch (e) { throw Error(lip || named ? e.message : `${e.message}. This run ${sound ? `uses ${sound}, which moves a picture to a sound` : 'takes a picture or a video together with a sound'}, which is how a face is made to speak; if no person is in it (a song over landscapes), say so with --no-person yes`) }
  const voice = textOnly ? madeVoice(o) : voiceGate(o); if (!o.quiet) console.log(`voice: ${voice}`); return { person, voice };
}
// a person made to speak, or whose voice is used: a real person's yes, or a row that says they are invented. Their weakest row counts
// what a yes names: a face word, a voice word. All or everything widens only a yes that names neither ("all uses"), never "all photos" or "face, all ads"
const NAMES = { face: /\b(face|photos?|pictures?|likeness|images?|body)\b/i, voice: /\b(voice|sound)\b/i }, SCOPE = /\b(face|photos?|pictures?|likeness|images?|body|voice|sound)\b/i;
export function personGate(project, who, what) {
  const need = what === 'voice' ? 'The voice needs its owner' : 'A face made to speak needs its person', flag = what === 'voice' ? '--voice-of' : '--who';
  if (!project || !who) throw Error(`${need} on the rights sheet: add --project <folder> ${flag} "<their name>", with a row for them under People and voices in rights.md (Consent for a real person: ${WRITE}; for a made-up one: invented)`);
  const f = path.join(project, 'rights.md'), a = answerOf(project, who), v = what === 'voice' ? ' (the voice)' : '';
  const other = what === 'voice' ? 'face' : 'voice', only = new RegExp('\\b' + other + ' only\\b|\\bonly (the |her |his |their |my )?' + other + '\\b', 'i');
  // a yes that names what it covers covers only that: "yes, face" or "yes, photo" is not a yes for the voice. A plain yes, all uses or everything covers both
  const yes = a.rows.filter(r => r.says === 'yes'), named = yes.filter(r => SCOPE.test(r.answer)), covers = r => NAMES[what].test(r.answer) || !NAMES[other].test(r.answer);
  if (a.says === 'yes' && (a.rows.some(r => only.test(r.answer)) || !yes.some(covers))) throw Error(`No consent for ${who}${v}: their row in ${f} says yes to ${named.length ? 'only what it names (' + named.map(r => r.answer).join('; ') + ')' : 'their ' + other + ' only'}. Their ${what} needs its own yes, like this: yes, face and voice, 2026-12-01`);
  if (a.says === 'yes') return 'real person, consent on the sheet'; if (a.says === 'invented') return 'invented';
  if (a.says === 'no') throw Error(`No consent for ${who}${v}: a row in ${f} says no (${a.row.join(' | ')}). Their ${what} is not used until that row is settled`);
  if (a.says === 'none') throw Error(`No consent for ${who}${v}: a row in ${f} gives no clear answer in its Consent column (${a.row.join(' | ')}). If they said yes, write it like this: ${WRITE}. For a made-up person: invented`);
  throw Error(`No consent for ${who}${v} in ${f}: add a row with that name in the Who column under People and voices, and in Consent their yes (${WRITE}), or "invented" if no real person has this ${what}, before making the face speak`);
}
export const faceGate = (project, who) => personGate(project, who, 'face');
// whose voice a talking face is given: the same person unless --voice-of says another, or stock for a computer or library voice
function voiceGate(o) {
  if (/^(stock|computer)$/i.test(o['voice-of'] || '')) return 'a stock or computer voice, as the maker says';
  const w = o['voice-of'] || o.who; return `${w} (${personGate(o.project, w, 'voice')})${o['voice-of'] ? '' : '; another person spoke it? add --voice-of "<their name>", or --voice-of stock for a computer voice'}`;
}
// a voice the model makes up together with a face: on a real person's face that puts words and a voice on them, so their yes must name the voice
function madeVoice(o) {
  const a = answerOf(o.project, o.who); if (a.says === 'yes' && !a.rows.some(r => r.says === 'yes' && /\bvoice\b/i.test(r.answer))) throw Error(`${o.who} is a real person, and this gives their face a made-up voice: their Consent in ${path.join(o.project, 'rights.md')} must say yes to their voice too (for example: yes, face and voice, 2026-12-01). Ask them first, or use their own recording with --voice`);
  return `made by the model together with the face, not a recording of ${o.who}`;
}
async function runGraph(raw, o, file) {
  const asked = personIn(o, raw, file);
  cloneGuard(o, raw); motionGuard(o, raw);
  const graph = apply(raw, o.set, o.seed); // checked before ComfyUI is reached, so a wrong file is named at once
  const srv = await findServer(o.url); if (!srv) throw Error('ComfyUI is not running (looked at $COMFY_URL, port 8188 and port 8000). Open it, then run this again; node scripts/local.mjs check says what is set up.');
  for (const u of o.upload) { // send a start picture to ComfyUI's input folder and point the node at it
    const m = /^([^.=]+)\.([^=]+)=(.+)$/.exec(u); if (!m) throw Error(`--upload ${u}: write it as node.input=picture.png`);
    const [, id, key, pic] = m; if (!graph[id]) throw Error(`--upload ${u}: the workflow has no node ${id}.`);
    const fd = new FormData(); fd.append('image', new Blob([fs.readFileSync(pic)]), path.basename(pic)); fd.append('overwrite', 'true');
    const r = await fetch(srv.url + '/upload/image', { method: 'POST', body: fd }); if (!r.ok) throw Error(`ComfyUI would not take ${pic}: ${r.status} ${await r.text()}`);
    graph[id].inputs[key] = (await r.json()).name;
  }
  const client_id = crypto.randomUUID(), t0 = Date.now();
  const q = await fetch(srv.url + '/prompt', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prompt: graph, client_id }) });
  const qj = await q.json().catch(() => ({}));
  if (!q.ok || !qj.prompt_id) { const errs = Object.entries(qj.node_errors || {}).map(([n, e]) => `node ${n} (${e.class_type}): ${(e.errors || []).map(x => x.message + (x.details ? ' ' + x.details : '')).join('; ')}`); throw Error(`ComfyUI refused the workflow: ${qj.error?.message || q.status}${errs.length ? '\n' + errs.join('\n') : ''}\nA missing model or add-on is the usual cause; node scripts/local.mjs check lists what is installed.`) }
  const limit = Number(o.timeout || 3600) * 1000; let h, said = 0;
  for (;;) {
    await new Promise(r => setTimeout(r, Number(o.poll || 2000)));
    const r = await fetch(srv.url + '/history/' + qj.prompt_id); h = (await r.json())[qj.prompt_id];
    if (h?.status?.status_str === 'error') { const m = (h.status.messages || []).find(([k]) => k === 'execution_error')?.[1]; throw Error(`ComfyUI stopped with an error${m ? ` in node ${m.node_id} (${m.node_type}): ${m.exception_message}` : ''}. ${/out of memory|OOM|CUDA/i.test(m?.exception_message || '') ? 'The card ran out of memory: lower the size or length, or use a smaller (GGUF) model.' : ''}`.trim()) }
    if (h?.status?.completed || (h && outputsOf(h).length && h.status?.status_str === 'success')) break;
    if (Date.now() - t0 > limit) throw Error(`Still running after ${limit / 1000} s. It keeps going in ComfyUI; raise --timeout, or stop it there.`);
    const s = Math.floor((Date.now() - t0) / 60000); if (s > said) { said = s; console.log(`still working: ${s} min`) }
  }
  fs.mkdirSync(o.out, { recursive: true });
  const files = [];
  for (const f of outputsOf(h)) {
    const r = await fetch(srv.url + '/view?' + new URLSearchParams({ filename: f.filename, subfolder: f.subfolder || '', type: f.type || 'output' }));
    if (!r.ok) continue;
    const to = path.join(o.out, (f.type === 'temp' ? 'preview-' : '') + f.filename); fs.writeFileSync(to, Buffer.from(await r.arrayBuffer())); files.push(to);
  }
  const text = Object.values(h.outputs || {}).flatMap(x => Array.isArray(x.text) ? x.text.filter(v => typeof v === 'string') : []);
  const rec = { out: o.out, when: new Date().toISOString(), seconds: Math.round((Date.now() - t0) / 1000), server: srv.url, workflow: file.startsWith('template ') ? file : path.resolve(file), changes: o.set, uploads: o.upload, seed: o.seed ?? null, models: usedModels(graph), gpu: gpu()?.name || null, files: files.map(f => path.basename(f)), note: 'Check each model\'s licence before posting: guides/local-ai.md, "Licences".' };
  Object.assign(rec, asked); if (text.length) rec.text = text;
  fs.writeFileSync(path.join(o.out, 'local-run.json'), JSON.stringify(rec, null, 2));
  if (o.line) lengthCheck(o, rec.files);
  if (!o.quiet) console.log(`wrote ${files.length} file${files.length === 1 ? '' : 's'} to ${path.resolve(o.out)} in ${rec.seconds} s${files.length ? ':\n' + files.map(f => '  ' + path.basename(f)).join('\n') : ' (the workflow saved nothing: add a Save Image or Save Video node)'}\nmodels used: ${rec.models.join(', ') || 'none named'} (licences: guides/local-ai.md)`);
  return rec;
}

// one run per shot that is not approved yet; each shot keeps its seed (given, or the one recorded on its last run)
async function batch(o) {
  const list = o._[1]; if (!list || !o.template || !o.out) throw Error('Give the shots, a template and a folder: node scripts/local.mjs batch shots.json --template <name> --out <folder>');
  let shots; try { shots = JSON.parse(fs.readFileSync(list, 'utf8')) } catch (e) { throw Error(e.code === 'ENOENT' ? 'File not found: ' + path.resolve(list) : `${list} is not a shot list (JSON: [{ "shot": "01", "prompt": "...", "image": "stills/01.png", "seed": 42, "approved": false }])`) }
  if (!Array.isArray(shots)) throw Error(`${list} must be a list of shots: [{ "shot": "01", "prompt": "..." }]`);
  const t = loadTemplate(o.template); let made = 0, kept = 0;
  try { for (const sh of shots) {
    if (!sh.shot) throw Error(`A shot in ${list} has no "shot" name`);
    if (sh.approved) { kept++; continue }
    const out = path.join(o.out, String(sh.shot)), last = path.join(out, 'local-run.json');
    const seed = sh.seed ?? (fs.existsSync(last) ? JSON.parse(fs.readFileSync(last, 'utf8')).seed : undefined) ?? crypto.randomInt(2 ** 32);
    const so = { ...o, ...sh, out, quiet: true, set: [], upload: [] }, { set, upload } = fillSlots(t, so);
    const rec = await runGraph(t.graph, { ...so, set, upload, seed: Number(seed) }, 'template ' + o.template);
    console.log(`shot ${sh.shot}: ${rec.files.length} file${rec.files.length === 1 ? '' : 's'}, seed ${seed}, ${rec.seconds} s`); made++;
  } } finally { // a rented GPU bills while idle: the maker's own stop command runs once, after success or failure
    if (o.stop) { const r = spawnSync(o.stop, { shell: true, stdio: 'inherit' }); console.log(r.status === 0 ? `stop command ran: ${o.stop}` : `THE STOP COMMAND FAILED (${o.stop}). Stop the rented machine by hand now: it bills while idle.`) } // portable-ok: the maker's own stop command, one line they wrote for their shell
  }
  console.log(`${made} shot${made === 1 ? '' : 's'} made, ${kept} already approved and left alone, in ${path.resolve(o.out)}`);
}

// the same shot at several settings, one labelled folder each: --vary 3.steps=4,8,12
async function sweep(o) {
  const m = /^([^.=]+)\.([^=]+)=(.+)$/.exec(o.vary || ''); if (!m || !o.out) throw Error('Give what to vary and a folder: --vary 3.steps=4,8,12 --out <folder>');
  const [, id, key, vals] = m, seed = resolveSeed(o.seed ?? 'random');
  for (const v of vals.split(',')) {
    const out = path.join(o.out, `${key}-${v}`.replace(/[^\w.-]/g, '_'));
    await runWorkflow({ ...o, out, seed: String(seed), quiet: true, set: [...o.set, `${id}.${key}=${v}`] });
    console.log(`${key}-${v}: done (${out})`);
  }
  console.log(`same seed ${seed} in every folder, so only ${key} differs`);
}

function listTemplates(o) {
  if (o._[1] === 'add') {
    const [, , name, file] = o._; if (!name || !file || !o.slots) throw Error('node scripts/local.mjs templates add <name> <exported API workflow.json> --slots prompt=6.text,image=10.image,seed=3.seed');
    const graph = apply(JSON.parse(fs.readFileSync(file, 'utf8')), [], undefined), slots = {};
    for (const p of o.slots.split(',')) { const [k, w] = p.split('='); const [id] = (w || '').split('.'); if (!graph[id]) throw Error(`--slots ${p}: the workflow has no node ${id}`); slots[k] = UPLOADS.has(k) ? { upload: w } : w }
    const d = TPL_DIRS()[0]; fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, name + '.json'), JSON.stringify({ about: o.about || 'added by the maker', tried: 'exported from the maker\'s own ComfyUI', slots, graph }, null, 2));
    return console.log(`added template ${name} (${path.join(d, name + '.json')})`);
  }
  for (const [n, f] of templates()) { const t = JSON.parse(fs.readFileSync(f, 'utf8')); console.log(`${n}: ${t.about}\n  slots: ${Object.keys(t.slots).map(k => '--' + k).join(' ')}\n  models: ${t.models || 'see the file'}${t.tried ? '\n  ' + t.tried : ''}`) }
}

function runSd(o) {
  const bin = sdBin(o.bin); if (!bin) throw Error('stable-diffusion.cpp was not found. Set SD_CPP to its sd-cli.exe, or pass --bin <path> (guides/local-ai.md, "stable-diffusion.cpp").');
  if (!o.model || !o.prompt || !o.out) throw Error('Give --model <file> --prompt "..." --out <picture.png>');
  const [W, H] = String(o.size || '1024x1024').split('x').map(Number);
  const a = [/diffusion|unet|flux|qwen|wan|z-?image/i.test(path.basename(o.model)) && !/\.ckpt$/i.test(o.model) && o.full !== 'yes' ? '--diffusion-model' : '-m', o.model, '-p', o.prompt, '-o', o.out, '-W', String(W), '-H', String(H), '--steps', String(o.steps || 20)];
  if (o.seed) a.push('-s', String(o.seed === 'random' ? crypto.randomInt(2 ** 31) : o.seed));
  if (o.negative) a.push('-n', o.negative);
  a.push(...(o.rest || [])); // anything after -- goes to sd as it is (--vae, --clip_l, --t5xxl, --cfg-scale)
  const t0 = Date.now(), r = spawnSync(bin, a, { stdio: 'inherit', timeout: Number(o.timeout || 3600) * 1000 });
  if (r.status) throw Error(`stable-diffusion.cpp stopped (code ${r.status}). A separate text encoder or VAE may be needed: pass them after --, for example -- --vae ae.safetensors --clip_l clip_l.safetensors.`);
  fs.writeFileSync(o.out + '.local-run.json', JSON.stringify({ when: new Date().toISOString(), seconds: Math.round((Date.now() - t0) / 1000), program: 'stable-diffusion.cpp', models: [path.basename(o.model)], prompt: o.prompt, seed: o.seed ?? null, size: `${W}x${H}`, gpu: gpu()?.name || null }, null, 2));
  console.log(`wrote ${path.resolve(o.out)}`);
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  try {
    const o = opts(process.argv.slice(2)), cmd = o._[0];
    if (cmd === 'check' || !cmd) await check(o);
    else if (cmd === 'run') await runWorkflow(o);
    else if (cmd === 'sd') runSd(o);
    else if (cmd === 'templates') listTemplates(o);
    else if (cmd === 'batch') await batch(o);
    else if (cmd === 'sweep') await sweep(o);
    else if (cmd === 'upscale') await upscale(o);
    else if (cmd === 'talk') await talk(o);
    else if (cmd === 'relip') await relip(o);
    else if (cmd === 'swap') await swap(o);
    else if (cmd === 'fetch') await fetchModel(o);
    else if (cmd === 'chain') await chain(o);
    else if (cmd === 'takes') takesCmd(o);
    else if (cmd === 'describe') await describe(o);
    else if (cmd === 'seams') seamsCmd(o);
    else throw Error(`Unknown command ${cmd}. Use check, run, templates, batch, sweep, upscale, talk, relip, swap, fetch, chain, seams, takes, describe or sd (node scripts/local.mjs check)`);
  } catch (e) { // oops.js prints one line and adds its own full stop
    if (e?.code) throw e;
    throw Error(String(e?.message || e).trim().split(/\r?\n/).map(s => s.replace(/\.$/, '')).join('; '));
  }
}
