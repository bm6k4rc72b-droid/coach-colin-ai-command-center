#!/usr/bin/env node
// Free open video models (text to video, picture to video) on the maker's own graphics card: an optional route, OFF until
// the maker turns it on for a project. Films stay Blender and three.js unless the project says otherwise. guides/local-video.md.
//   node scripts/localvideo.mjs list                       the 11 models: what each makes, the card it needs, its licence
//   node scripts/localvideo.mjs check [--dir <ComfyUI>] [--apps <folder>[;<folder>]]   the card, and which models and apps are installed (reads only)
//   node scripts/localvideo.mjs pick [--vram 16] [--need t2v|i2v|loop|long] [--fast] [--for own|client] [--region EU]   the best fits, best first
//   node scripts/localvideo.mjs on <project> --for own|client [--region XX]      turn the route on for one project (off <project> turns it off)
//   node scripts/localvideo.mjs import <clip.mp4> --project <folder> --model <id> --prompt "..." [--image start.png] [--seed 42] [--shot 03] [--engine <id> for wangp] [--weights 2b] [--registered yes]
//        brings a clip made in ComfyUI or in a model's own app into the project, with its model, licence and prompt recorded
//        (local-run.json, as local.mjs writes): rights.mjs and local.mjs takes read it, and the frame audit treats it as AI footage
// It never installs, downloads or runs a model by itself. ComfyUI runs go through local.mjs run; WanGP and FramePack run in their own window.
// Built from: Wan-Video/Wan2.1, kijai/ComfyUI-WanVideoWrapper, Lightricks/LTX-Video, lllyasviel/FramePack, hpcaitech/Open-Sora,
// zai-org/CogVideo, guoyww/AnimateDiff, PKU-YuanGroup/Open-Sora-Plan (Apache-2.0 or MIT; facts only, no code copied),
// Stability-AI/generative-models (MIT), and the licences of Tencent-Hunyuan/HunyuanVideo and deepbeepmeep/WanGP (ideas only).
//   node scripts/localvideo.mjs test
import './oops.js'; // plain-English errors
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gpu, comfyDirs, models, probeClip, opts } from './local.mjs';

// licence kinds: free (Apache or MIT weights), register (free, but a client film needs the maker's free registration first),
// revenue (free under a yearly revenue line), region (not allowed in the EU, the UK or South Korea), tool (the app's own rules)
export const MODELS = [
  { id: 'wan21', name: 'Wan 2.1 (1.3B and 14B)', repo: 'Wan-Video/Wan2.1', makes: ['t2v', 'i2v'], vram: 8, quality: 5, speed: 2, licence: 'free', weights: 'Apache-2.0',
    runs: 'ComfyUI (built in, or ComfyUI-WanVideoWrapper), WanGP', note: '1.3B text to video fits 8 GB at 480p; the 14B models want 16 GB and up, or block swap', files: /wan2?[._-]?1[._-]|wan2_1/i },
  { id: 'hunyuan', name: 'HunyuanVideo (13B)', repo: 'Tencent-Hunyuan/HunyuanVideo', makes: ['t2v', 'i2v'], vram: 16, quality: 5, speed: 1, licence: 'region', weights: 'Tencent Hunyuan Community',
    runs: 'ComfyUI (built in, fp8 or GGUF), WanGP', note: 'the full model wants 45 GB and more; fp8 or GGUF with offloading runs on 16 GB, slowly', files: /hunyuan.?video/i },
  { id: 'ltx', name: 'LTX-Video (2B and 13B)', repo: 'Lightricks/LTX-Video', makes: ['t2v', 'i2v'], vram: 8, quality: 3, speed: 5, licence: 'revenue', weights: 'LTX-Video Open Weights (0.9.x); LTX-2: under $10M a year',
    runs: 'ComfyUI (built in, or ComfyUI-LTXVideo), WanGP', note: 'the fastest: drafts and many takes', files: /ltx.?v(ideo)?|ltxv/i },
  { id: 'framepack', name: 'FramePack', repo: 'lllyasviel/FramePack', makes: ['i2v', 'long'], vram: 6, quality: 4, speed: 2, licence: 'region', weights: 'Tencent Hunyuan Community (it runs HunyuanVideo weights)',
    runs: 'its own app (demo_gradio.py), ComfyUI-FramePackWrapper', note: 'a still to a clip of up to a minute or more on a 6 GB card, one section at a time', files: /framepack/i },
  { id: 'opensora', name: 'Open-Sora 2.0 (11B)', repo: 'hpcaitech/Open-Sora', makes: ['t2v', 'i2v'], vram: 40, quality: 4, speed: 1, licence: 'free', weights: 'Apache-2.0',
    runs: 'its own scripts (torchrun)', note: 'a big card or a rented GPU (guides/local-ai.md, "No graphics card")', files: /open.?sora(?!.?plan)/i },
  { id: 'cogvideo', name: 'CogVideoX (2B, 5B, 1.5)', repo: 'zai-org/CogVideo', makes: ['t2v', 'i2v'], vram: 6, quality: 3, speed: 2, licence: 'register', weights: '2B Apache-2.0; 5B and 1.5 CogVideoX License (free registration for commercial use)',
    runs: 'ComfyUI-CogVideoXWrapper, diffusers', note: '2B fits 6 GB with offloading; 5B wants 12 GB', files: /cogvideo/i, free: /^2b$/i },
  { id: 'wangp', name: 'WanGP (Wan2GP)', repo: 'deepbeepmeep/WanGP', makes: ['t2v', 'i2v', 'long'], vram: 6, quality: 4, speed: 3, licence: 'tool', weights: 'each model keeps its own; the app is WanGP Community License',
    runs: 'its own app (wgp.py), one window for Wan, Hunyuan, LTX and more', note: 'made for small cards: 6 to 12 GB. Its licence allows films for yourself and clients, not selling or hosting the app', app: true },
  { id: 'animatediff', name: 'AnimateDiff', repo: 'guoyww/AnimateDiff', makes: ['loop', 'i2v'], vram: 8, quality: 2, speed: 4, licence: 'free', weights: 'Apache-2.0',
    runs: 'ComfyUI-AnimateDiff-Evolved', note: 'short moving loops in the look of an SD 1.5 or SDXL picture model: styled, not real-world motion', files: /animatediff|mm_sd|v3_sd15_mm|mm-?stabilized/i },
  { id: 'opensoraplan', name: 'Open-Sora-Plan 1.3', repo: 'PKU-YuanGroup/Open-Sora-Plan', makes: ['t2v', 'i2v'], vram: 24, quality: 3, speed: 1, licence: 'free', weights: 'MIT',
    runs: 'its own scripts', note: 'wants 24 GB and more', files: /open.?sora.?plan/i },
  { id: 'svd', name: 'Stable Video Diffusion', repo: 'Stability-AI/generative-models', makes: ['i2v'], vram: 12, quality: 2, speed: 3, licence: 'revenue', weights: 'Stability Community: free under $1M a year',
    runs: 'ComfyUI (built in)', note: 'a still to 2 to 4 seconds; little control over what moves', files: /(^|[^a-z])svd(_xt)?(_1[._]1)?([._-](fp16|fp32|bf16))?\.(safetensors|ckpt)$|stable.?video/i },
  { id: 'wanwrapper', name: 'ComfyUI-WanVideoWrapper', repo: 'kijai/ComfyUI-WanVideoWrapper', makes: ['t2v', 'i2v', 'long'], vram: 8, quality: 5, speed: 3, licence: 'free', weights: 'Apache-2.0 (and each Wan model its own)',
    runs: 'ComfyUI add-on', note: 'runs Wan 2.1 and 2.2 and their add-ons (VACE, start and end frames) with block swap for small cards', nodes: /WanVideoWrapper/i },
];
const NODES = [[/WanVideoWrapper/i, 'wanwrapper'], [/LTXVideo/i, 'ltx'], [/FramePack/i, 'framepack'], [/CogVideo/i, 'cogvideo'], [/AnimateDiff/i, 'animatediff'], [/HunyuanVideo/i, 'hunyuan']];
const APPS = [[/^(wan2?gp|wangp)$/i, 'wangp'], [/^framepack/i, 'framepack'], [/^open-?sora-?plan/i, 'opensoraplan'], [/^open-?sora$/i, 'opensora'], [/^cogvideo/i, 'cogvideo'], [/^generative-models$/i, 'svd'], [/^hunyuanvideo/i, 'hunyuan'], [/^ltx-?video$/i, 'ltx'], [/^wan2\.?1$/i, 'wan21']];
const EU = ['AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE'];
// a place is a two-letter country code (ISO 3166, as on a passport: GB, DE, KR, US, IN) or EU; names are refused, so no spelling slips past
export const regionCode = r => { const c = String(r ?? '').trim().toUpperCase(); if (!/^[A-Z]{2}$/.test(c)) throw Error(`--region is the two-letter country code where the film is made (GB, DE, KR, US, IN...) or EU, not "${r}"`); return c === 'UK' ? 'GB' : c; };
export const regionBarred = r => { if (!r) return false; const c = regionCode(r); return c === 'EU' || c === 'GB' || c === 'KR' || EU.includes(c); };
const byId = id => MODELS.find(m => m.id === String(id).toLowerCase());
const LIC = { free: 'free for any use', register: 'free; for a client film, register for the free commercial licence first', revenue: 'free under a yearly revenue line', region: 'not allowed in the EU, the UK or South Korea', tool: 'films for yourself and clients; never sell or host the app' };

// the ranked fits for a card: models whose card size fits (with half a gigabyte of slack), that make what is needed, that the licence allows here
export function pick({ vram = null, need = null, fast = false, region = null, forWho = 'own' } = {}) {
  const out = [], left = [];
  for (const m of MODELS) {
    if (m.id === 'wanwrapper') continue; // an add-on, named with Wan 2.1
    if (need && !m.makes.includes(need)) continue;
    if (m.licence === 'region' && regionBarred(region)) { left.push({ m, why: `its licence does not cover ${String(region).toUpperCase()}` }); continue; }
    if (vram != null && vram < m.vram - 0.5) { left.push({ m, why: `wants about ${m.vram} GB` }); continue; }
    out.push(m);
  }
  const key = m => fast ? [m.speed, m.quality] : [m.quality, m.speed];
  out.sort((a, b) => { const [x1, x2] = key(a), [y1, y2] = key(b); return y1 - x1 || y2 - x2 || a.vram - b.vram; });
  return { fits: out.map(m => ({ ...m, warn: forWho === 'client' && m.licence === 'register' ? 'register for the free commercial licence first (or use the 2B)' : forWho === 'client' && m.licence === 'revenue' ? 'check the yearly revenue line' : '' })), left };
}

// what is installed: ComfyUI add-ons and model files, and model apps in the folders given
export function installed({ dirs = [], apps = [] } = {}) {
  const found = new Map(), add = (id, where) => { if (!found.has(id)) found.set(id, []); found.get(id).push(where); };
  for (const d of dirs) {
    let nodes = []; try { nodes = fs.readdirSync(path.join(d, 'custom_nodes')) } catch { }
    for (const n of nodes) for (const [re, id] of NODES) if (re.test(n)) add(id, `ComfyUI add-on ${n}`);
    for (const f of models(d)) for (const m of MODELS) if (m.files?.test(f.file)) add(m.id, `model ${f.file} (${(f.size / 1024 ** 3).toFixed(1)} GB)`);
  }
  for (const a of apps) { let e = []; try { e = fs.readdirSync(a, { withFileTypes: true }).filter(x => x.isDirectory()) } catch { } for (const x of e) for (const [re, id] of APPS) if (re.test(x.name)) add(id, `app folder ${path.join(a, x.name)}`); }
  return found;
}

const onFile = p => path.join(p, 'local-video.json');
export function setting(project) { try { return JSON.parse(fs.readFileSync(onFile(project), 'utf8')) } catch { return { on: false } } }

// may this model's clip go into this project? '' when yes, else why not
export function allowed(project, m, o = {}) {
  const s = setting(project);
  if (!s.on) return `Local AI video is off for this project (the default: films are Blender and three.js). Turn it on with: node scripts/localvideo.mjs on "${project}" --for own|client`;
  if (m.id === 'wangp') { const e = o.engine && byId(o.engine); if (!e || e.app || e.id === 'wanwrapper') return `Say which model WanGP ran with --engine: ${MODELS.filter(x => !x.app && x.id !== 'wanwrapper').map(x => x.id).join(', ')}. Its licence is the one that counts.`; const why = allowed(project, e, o); if (why) return why; }
  if (m.licence === 'region' && !s.region) return `${m.name}'s licence leaves out the EU, the UK and South Korea, and this project does not say where it is made. Turn it on again with --region (a country code such as US or IN).`;
  if (m.licence === 'region' && regionBarred(s.region)) return `${m.name} may not be used in ${s.region} (its licence leaves out the EU, the UK and South Korea). Pick another: node scripts/localvideo.mjs pick --region ${s.region}`;
  if (m.licence === 'register' && s.for === 'client' && !(m.free && m.free.test(String(o.weights || '').trim())) && o.registered !== 'yes') return `${m.name} 5B and 1.5 need the free commercial registration for a client film. Register on the maker's site, then add --registered yes (or use the 2B model with --weights 2b).`;
  return '';
}

function list() {
  console.log('LOCAL VIDEO MODELS (free, on your own card; off until a project turns the route on)\n');
  for (const m of MODELS) console.log(`${m.id.padEnd(13)}${m.name}\n             makes: ${m.makes.join(', ')} · card: ${m.vram} GB and up · ${LIC[m.licence]} (${m.weights})\n             runs in: ${m.runs}\n             ${m.note}`);
}
function show(fit, left, have) {
  const lines = fit.map((m, i) => `${i + 1}. ${m.name} (${m.id}): ${m.makes.join(', ')}, ${m.vram} GB and up, ${LIC[m.licence]}${have?.has(m.id) ? ', INSTALLED' : ''}${m.warn ? '. ' + m.warn : ''}. Runs in ${m.runs}.`);
  if (left.length) lines.push('', 'Left out: ' + left.map(l => `${l.m.name} (${l.why})`).join('; ') + '.');
  return lines.join('\n');
}

async function check(o) {
  const g = gpu(), dirs = comfyDirs(o.dir), apps = [...String(o.apps || process.env.ODYSSEUS_VIDEO_APPS || '').split(';').filter(Boolean), os.homedir()];
  const have = installed({ dirs, apps }), vram = g ? g.vram / 1024 ** 3 : null, lines = ['THIS COMPUTER, FOR LOCAL AI VIDEO'];
  lines.push(g ? `- Graphics card: ${g.name}, ${vram.toFixed(1)} GB.` : '- Graphics card: no NVIDIA card found. These models want an NVIDIA card; without one, a rented GPU (guides/local-ai.md, "No graphics card").');
  lines.push(dirs.length ? `- ComfyUI folders: ${dirs.join('; ')}` : '- ComfyUI: no folder found (give one with --dir). WanGP and FramePack run without it.');
  lines.push(have.size ? '- Installed:\n' + [...have].map(([id, w]) => `  ${byId(id).name}: ${w.join('; ')}`).join('\n') : '- Installed: none of the 11 yet (looked in ComfyUI\'s add-ons and models, and for app folders in your home folder and --apps).');
  const { fits, left } = pick({ vram });
  lines.push('', 'BEST FITS FOR THIS CARD', show(fits.slice(0, 5), g ? left : [], have), '', 'Nothing is installed by this. Ask the maker before installing anything (guides/local-video.md, "Install").');
  console.log(lines.join('\n'));
}

function turn(o, on) {
  const p = path.resolve(o._[1] || ''); if (!o._[1] || !fs.existsSync(path.join(p, 'project.json'))) throw Error('Give the project folder (the one with project.json): node scripts/localvideo.mjs on <project> --for own|client');
  if (on && !['own', 'client'].includes(o.for)) throw Error('Say who the film is for: --for own (your channel) or --for client (someone else\'s film). It decides which licences fit');
  if (on && !o.region) throw Error('Say where the film is made with --region and a two-letter country code (GB, DE, US, IN...) or EU: some licences leave places out');
  const s = on ? { on: true, for: o.for, region: regionCode(o.region), when: new Date().toISOString() } : { ...setting(p), on: false, when: new Date().toISOString() };
  fs.writeFileSync(onFile(p), JSON.stringify(s, null, 2) + '\n');
  console.log(on ? `Local AI video is ON for ${p} (${o.for}${o.region ? ', ' + o.region : ''}). Every clip still needs the face gate and the frame audit before it is used.` : `Local AI video is OFF for ${p}. Clips already imported stay where they are.`);
}

function importClip(o) {
  const clip = o._[1], project = o.project && path.resolve(o.project), m = o.model && byId(o.model);
  if (!clip || !fs.existsSync(clip)) throw Error('Give the clip to bring in: node scripts/localvideo.mjs import <clip.mp4> --project <folder> --model <id> --prompt "..."');
  if (!project || !fs.existsSync(path.join(project, 'project.json'))) throw Error('Give the project folder with --project (the one with project.json)');
  if (!m || m.id === 'wanwrapper') throw Error(`Say which model made it with --model: ${MODELS.filter(x => x.id !== 'wanwrapper').map(x => x.id).join(', ')} (Wan through the ComfyUI add-on is wan21)`);
  if (!o.prompt) throw Error('Give the prompt it was made from with --prompt, so the take can be found and made again');
  if (o.engine != null && m.id !== 'wangp') throw Error('--engine is only for WanGP. For other models use --model alone');
  const why = allowed(project, m, o); if (why) throw Error(why);
  const engine = o.engine && byId(o.engine);
  const info = probeClip(clip); if (!info.frames) throw Error(`${clip} has no video frames`);
  const shot = String(o.shot || path.basename(clip, path.extname(clip))).replace(/[^\w.-]+/g, '-').replace(/^\.+/, ''), dir = path.join(project, 'shots', shot);
  if (!shot || path.dirname(path.resolve(dir)) !== path.resolve(project, 'shots')) throw Error(`"${o.shot}" is not a shot name: use letters, numbers and dashes, such as 03 or 03-stairs`);
  const runFile = path.join(dir, 'local-run.json'); let runs = [];
  try { const old = JSON.parse(fs.readFileSync(runFile, 'utf8')); runs = Array.isArray(old.takes) ? old.takes : [old]; } catch (e) { if (e.code !== 'ENOENT') throw Error(`${runFile} is not readable JSON; fix or move it first (it is never written over). Nothing was copied`); }
  fs.mkdirSync(dir, { recursive: true });
  let to = path.join(dir, path.basename(clip)); if (fs.existsSync(to)) to = path.join(dir, `${path.basename(clip, path.extname(clip))}-${Date.now()}${path.extname(clip)}`);
  fs.copyFileSync(clip, to);
  const s = setting(project), rec = { out: dir, shot, when: new Date().toISOString(), program: m.name, models: [m.repo, ...(engine ? [engine.repo] : [])], engine: engine?.name, weights: o.weights || m.weights, licence: LIC[m.licence], for: s.for, imported: path.resolve(clip),
    files: [to], prompt: o.prompt, changes: [`0.text=${o.prompt}`], seed: o.seed == null ? null : Number.isFinite(Number(o.seed)) ? Number(o.seed) : o.seed, image: o.image ? path.resolve(o.image) : null, registered: o.registered === 'yes' || undefined,
    size: `${info.w}x${info.h}`, fps: info.fps, frames: info.frames, ai: true };
  fs.writeFileSync(runFile, JSON.stringify(runs.length ? { ...rec, takes: [...runs, rec] } : rec, null, 2));
  console.log(`brought in ${to} (${info.w}x${info.h}, ${info.frames} frames at ${info.fps} fps), made with ${m.name}: ${LIC[m.licence]}.\nNEXT: the face gate on its first frame, then the frame audit (node scripts/frames.mjs) before it goes in the cut.`);
}

function selfTest() {
  const T = (c, m) => { if (!c) { console.error('FAIL localvideo: ' + m); process.exit(1); } };
  T(MODELS.length === 11 && new Set(MODELS.map(m => m.repo)).size === 11, 'all 11 repos are listed once');
  const p8 = pick({ vram: 8 }); T(p8.fits.every(m => m.vram <= 8.5) && p8.fits[0].id === 'wan21', 'an 8 GB card gets Wan first and nothing bigger: ' + p8.fits.map(m => m.id));
  T(p8.left.some(l => l.m.id === 'hunyuan') && p8.left.some(l => l.m.id === 'opensora'), 'big models are left out with the reason');
  T(pick({ vram: 8, fast: true }).fits[0].id === 'ltx', 'fast puts LTX-Video first');
  T(pick({ need: 'long' }).fits.every(m => m.makes.includes('long')), 'need long keeps only long-clip models');
  const eu = pick({ region: 'DE' }); T(!eu.fits.some(m => m.licence === 'region') && eu.left.some(l => l.m.id === 'framepack'), 'Germany leaves out Hunyuan and FramePack');
  T(regionBarred('uk') && regionBarred('EU') && regionBarred('kr') && !regionBarred('US') && !regionBarred('IN') && !regionBarred(''), 'the barred places are the EU, the UK and South Korea only');
  T(pick({ forWho: 'client' }).fits.find(m => m.id === 'cogvideo').warn, 'a client film is told about CogVideoX registration');
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'lv-')), cd = path.join(d, 'ComfyUI');
  fs.mkdirSync(path.join(cd, 'custom_nodes', 'ComfyUI-WanVideoWrapper'), { recursive: true }); fs.mkdirSync(path.join(cd, 'models', 'diffusion_models'), { recursive: true }); fs.mkdirSync(path.join(d, 'apps', 'Wan2GP'), { recursive: true });
  fs.writeFileSync(path.join(cd, 'models', 'diffusion_models', 'ltxv-2b-0.9.6.safetensors'), Buffer.alloc(51 * 1024 ** 2));
  const have = installed({ dirs: [cd], apps: [path.join(d, 'apps')] }); T(have.has('wanwrapper') && have.has('ltx') && have.has('wangp') && !have.has('hunyuan'), 'add-ons, model files and app folders are found: ' + [...have.keys()]);
  const pj = path.join(d, 'film'); fs.mkdirSync(pj); fs.writeFileSync(path.join(pj, 'project.json'), '{}');
  T(/off for this project/.test(allowed(pj, byId('wan21'))), 'the route is off until the project turns it on');
  fs.writeFileSync(onFile(pj), JSON.stringify({ on: true, for: 'client', region: 'UK' }));
  const clip = path.join(d, 'sample.mp4');
  T(spawnSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'color=s=64x64:d=1', clip]).status === 0, 'sample clip created');
  let reason = '';
  try { importClip({ _: ['import', clip], project: pj, model: 'wan21', prompt: 'rain', engine: 'unknown' }); } catch (e) { reason = e.message; }
  T(/--engine/.test(reason) && !fs.existsSync(path.join(pj, 'shots')), 'invalid engine leaves no shot: ' + reason);
  T(allowed(pj, byId('wan21')) === '', 'Wan is allowed once on');
  T(/may not be used in UK/.test(allowed(pj, byId('framepack'))), 'FramePack is refused in the UK');
  T(/registration/.test(allowed(pj, byId('cogvideo'))) && allowed(pj, byId('cogvideo'), { registered: 'yes' }) === '' && allowed(pj, byId('cogvideo'), { weights: '2b' }) === '', 'CogVideoX 5B for a client needs registration; the 2B does not');
  T(regionBarred('GB') && regionBarred('uk') && regionBarred('FR') && !regionBarred('US'), 'GB, UK and France are barred, the US is not');
  let bad = ''; try { regionCode('United Kingdom') } catch (e) { bad = e.message } T(/two-letter/.test(bad), 'a country name is refused, not let through');
  T(/--engine/.test(allowed(pj, byId('wangp'))) && /may not be used/.test(allowed(pj, byId('wangp'), { engine: 'hunyuan' })) && allowed(pj, byId('wangp'), { engine: 'wan21' }) === '', 'WanGP is judged by the model it ran');
  T(/registration/.test(allowed(pj, byId('cogvideo'), { weights: 'not2b' })), 'only the 2B itself skips registration');
  fs.writeFileSync(onFile(pj), JSON.stringify({ on: true, for: 'own', region: null }));
  T(/does not say where/.test(allowed(pj, byId('hunyuan'))), 'with no place set, Hunyuan is refused');
  T(byId('svd').files.test('svd_xt.safetensors') && !byId('svd').files.test('svdq-int4_r32-flux.1-dev.safetensors'), 'SVDQuant picture files are not Stable Video Diffusion');
  fs.rmSync(d, { recursive: true, force: true });
  console.log('localvideo self-test: ok');
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const argv = process.argv.slice(2).flatMap((a, i, l) => a === '--fast' && (l[i + 1] === undefined || l[i + 1].startsWith('--')) ? [a, 'yes'] : [a]);
  const o = opts(argv), cmd = o._[0];
  if (cmd === 'test') selfTest();
  else if (cmd === 'list') list();
  else if (cmd === 'check' || !cmd) await check(o);
  else if (cmd === 'pick') { const v = o.vram != null ? Number(o.vram) : (gpu()?.vram ?? 0) / 1024 ** 3 || null; if (o.vram != null && !(v > 0)) throw Error('--vram is the card\'s memory in GB, a number such as 12'); if (o.need && !['t2v', 'i2v', 'loop', 'long'].includes(o.need)) throw Error('--need is t2v (from words), i2v (from a still), loop or long'); if (o.for && !['own', 'client'].includes(o.for)) throw Error('--for is own or client'); if (o.region) regionCode(o.region); const r = pick({ vram: v, need: o.need, fast: /^(yes|true|1)$/i.test(String(o.fast || '')), region: o.region, forWho: o.for || 'own' }); console.log(`${v ? `For a card with ${+v.toFixed(1)} GB` : 'For any card (no card found; give --vram)'}:\n` + show(r.fits, r.left)); }
  else if (cmd === 'on' || cmd === 'off') turn(o, cmd === 'on');
  else if (cmd === 'import') importClip(o);
  else throw Error(`Unknown command "${cmd}". Use list, check, pick, on, off or import`);
}
