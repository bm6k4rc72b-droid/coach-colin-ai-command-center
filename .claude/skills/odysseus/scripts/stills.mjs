#!/usr/bin/env node
// Find a generated still by its prompt and make it again. Free and local: no network, nothing is sent anywhere.
// Reads PNG text chunks (A1111/Forge "parameters", ComfyUI "prompt" and "workflow", any tEXt/iTXt/zTXt), sidecar
// .json/.txt files next to the image, and download names that hold the prompt (Magnific, Flow, Midjourney style).
//   node scripts/stills.mjs index <folder> [--db stills.json]
//        walks the folder (and its subfolders) for .png .jpg .jpeg .webp, reads what each still says about itself and
//        writes the index (default <folder>/stills.json). Run it again: unchanged files are not read twice.
//   node scripts/stills.mjs find "<words>" [--db stills.json] [--max 20]
//        lists the stills whose prompt, settings or name hold those words, best match first.
//   node scripts/stills.mjs remake <file> [--db stills.json] [--workflow out.json]
//        prints the exact prompt, negative prompt and settings (seed, steps, sampler, size, model) to make it again;
//        --workflow writes the ComfyUI workflow it carried, ready to drag into ComfyUI.
//   node scripts/stills.mjs test        self-test, no network
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

class Use extends Error {}
const EXT = /\.(png|jpe?g|webp)$/i;

export function pngText(buf) {
  const out = {}; if (buf.length < 8 || buf.readUInt32BE(0) !== 0x89504e47) return out;
  for (let o = 8; o + 8 <= buf.length;) {
    const len = buf.readUInt32BE(o), type = buf.toString('latin1', o + 4, o + 8), d = buf.subarray(o + 8, o + 8 + len); o += 12 + len;
    try {
      if (type === 'tEXt') { const z = d.indexOf(0); out[d.toString('latin1', 0, z)] = d.toString('latin1', z + 1); }
      else if (type === 'zTXt') { const z = d.indexOf(0); out[d.toString('latin1', 0, z)] = zlib.inflateSync(d.subarray(z + 2)).toString('latin1'); }
      else if (type === 'iTXt') {
        const z = d.indexOf(0), key = d.toString('latin1', 0, z), comp = d[z + 1]; let p = d.indexOf(0, z + 3); p = d.indexOf(0, p + 1);
        const body = d.subarray(p + 1); out[key] = (comp ? zlib.inflateSync(body) : body).toString('utf8');
      } else if (type === 'IEND') break;
    } catch { /* a broken chunk is skipped */ }
  }
  return out;
}
export function pngSize(buf) { return buf.length > 24 && buf.readUInt32BE(0) === 0x89504e47 ? `${buf.readUInt32BE(16)}x${buf.readUInt32BE(20)}` : null; }

// A1111/Forge "parameters": prompt, "Negative prompt: ...", then "Steps: 20, Sampler: X, Seed: 1, Size: 512x512, ..."
export function parseA1111(s) {
  const lines = String(s).replace(/\r/g, '').split('\n'); let i = lines.findIndex(l => /^Steps:\s*\d/.test(l)); if (i < 0) i = lines.length;
  const head = lines.slice(0, i).join('\n'), n = head.indexOf('Negative prompt:'), settings = {};
  for (const m of (lines.slice(i).join(', ')).matchAll(/([A-Za-z][\w /-]*?):\s*("[^"]*"|[^,]+)/g)) settings[m[1].trim().toLowerCase()] = m[2].trim().replace(/^"|"$/g, '');
  return { prompt: (n >= 0 ? head.slice(0, n) : head).trim(), negative: n >= 0 ? head.slice(n + 16).trim() : '', settings };
}
// ComfyUI "prompt": a node map; the sampler's positive/negative links lead to the text encoders
export function parseComfy(s) {
  let g; try { g = JSON.parse(s); } catch { return null; } if (!g || typeof g !== 'object') return null;
  const nodes = g.nodes ? Object.fromEntries(g.nodes.map(n => [n.id, { class_type: n.type, inputs: {}, widgets: n.widgets_values }])) : g;
  const text = id => { const n = nodes[Array.isArray(id) ? id[0] : id]; if (!n) return ''; const t = n.inputs?.text ?? n.inputs?.text_g ?? n.widgets?.[0]; return typeof t === 'string' ? t : Array.isArray(t) ? text(t) : ''; };
  const sampler = Object.values(nodes).find(n => /KSampler|SamplerCustom/i.test(n.class_type || ''));
  const enc = Object.values(nodes).filter(n => /CLIPTextEncode/i.test(n.class_type || '')).map(n => n.inputs?.text ?? n.widgets?.[0]).filter(t => typeof t === 'string');
  const si = sampler?.inputs || {}, settings = {};
  for (const k of ['seed', 'noise_seed', 'steps', 'cfg', 'sampler_name', 'scheduler', 'denoise']) if (si[k] !== undefined && !Array.isArray(si[k])) settings[k.replace('noise_', '').replace('_name', '')] = si[k];
  const ckpt = Object.values(nodes).find(n => n.inputs?.ckpt_name || n.inputs?.unet_name); if (ckpt) settings.model = ckpt.inputs.ckpt_name || ckpt.inputs.unet_name;
  const lat = Object.values(nodes).find(n => n.inputs?.width && n.inputs?.height && !Array.isArray(n.inputs.width)); if (lat) settings.size = `${lat.inputs.width}x${lat.inputs.height}`;
  return { prompt: (si.positive ? text(si.positive) : enc[0]) || '', negative: (si.negative ? text(si.negative) : enc[1]) || '', settings };
}
// download names that hold the prompt: "magnific_a-woman-sanding-a-door_ab12cd34.png", "Flow - a red barn at dusk (2).png"
export function promptFromName(file) {
  let s = path.basename(file).replace(EXT, '');
  s = s.replace(/^(magnific|freepik|flow|google[-_ ]?flow|imagen\d*|nano[-_ ]?banana(?:[-_ ]?pro)?|gemini|midjourney|mj|dall[-_ ]?e\d*|chatgpt[-_ ]image|image|img|grok)[-_ ]+/i, '');
  s = s.replace(/[-_ ]*\(\d+\)$/, '').replace(/([-_ ]+((?=[0-9a-f]*\d)[0-9a-f]{6,}|[0-9a-f]{8}-[0-9a-f-]{27,}|\d{4}-?\d{2}-?\d{2}[t_ -]?[\d-]*|\d+))+$/i, '');
  const words = s.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
  return words.split(' ').filter(w => /[a-z]{2,}/i.test(w)).length >= 3 ? words : '';
}

export function readStill(file) {
  const rec = { file: path.resolve(file), prompt: '', negative: '', settings: {}, source: '' }, buf = fs.readFileSync(file), t = pngText(buf);
  const size = pngSize(buf); if (size) rec.settings.size = size;
  if (t.parameters) Object.assign(rec, parseA1111(t.parameters), { source: 'png:parameters' }), rec.settings.size ??= size;
  else if (t.prompt && parseComfy(t.prompt)) { const c = parseComfy(t.prompt); Object.assign(rec, c, { source: 'png:comfyui' }); }
  else if (t.workflow && parseComfy(t.workflow)) Object.assign(rec, parseComfy(t.workflow), { source: 'png:workflow' });
  else for (const k of ['Description', 'Comment', 'prompt', 'Prompt', 'Title']) if (t[k]) { rec.prompt = t[k]; rec.source = `png:${k}`; break; }
  if (t.workflow) rec.workflow = true;
  if (!rec.prompt) for (const ext of ['.json', '.txt']) {
    const side = [file.replace(EXT, ext), file + ext].find(f => fs.existsSync(f)); if (!side) continue;
    const s = fs.readFileSync(side, 'utf8').replace(/^﻿/, '');
    if (ext === '.json') { try { const j = JSON.parse(s), c = parseComfy(s); if (c?.prompt) Object.assign(rec, c); else { rec.prompt = j.prompt || j.positive || j.text || ''; rec.negative = j.negative_prompt || j.negative || ''; for (const k of ['seed', 'steps', 'cfg', 'model', 'sampler', 'aspect_ratio', 'size', 'style']) if (j[k] !== undefined) rec.settings[k] = j[k]; } } catch { continue; } }
    else Object.assign(rec, /Steps:\s*\d/.test(s) ? parseA1111(s) : { prompt: s.trim() });
    if (rec.prompt) { rec.source = `sidecar:${path.basename(side)}`; break; }
  }
  if (!rec.prompt) { const n = promptFromName(file); if (n) { rec.prompt = n; rec.source = 'filename (words only, may be cut short)'; } }
  return rec;
}

function walk(dir, out = []) { for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); if (e.isDirectory() && !e.name.startsWith('.') && e.name !== 'node_modules') walk(p, out); else if (EXT.test(e.name)) out.push(p); } return out; }
export function index(folder, dbFile) {
  if (!fs.existsSync(folder) || !fs.statSync(folder).isDirectory()) throw new Use(`folder not found: ${folder}`);
  const old = fs.existsSync(dbFile) ? JSON.parse(fs.readFileSync(dbFile, 'utf8')) : { items: [] }, prev = new Map(old.items.map(i => [i.file, i]));
  let read = 0; const items = walk(folder).map(f => { const st = fs.statSync(f), p = prev.get(path.resolve(f)); if (p && p.mtime === st.mtimeMs && p.bytes === st.size) return p; read++; return { ...readStill(f), mtime: st.mtimeMs, bytes: st.size }; });
  fs.writeFileSync(dbFile, JSON.stringify({ root: path.resolve(folder), indexed: new Date().toISOString(), items }, null, 1) + '\n');
  return { total: items.length, read, withPrompt: items.filter(i => i.prompt).length };
}
export function find(items, words, max = 20) {
  const q = String(words).toLowerCase().split(/\s+/).filter(Boolean);
  return items.map(i => { const hay = `${i.prompt} ${JSON.stringify(i.settings)} ${path.basename(i.file)}`.toLowerCase(), pr = i.prompt.toLowerCase(); let s = 0; for (const w of q) if (hay.includes(w)) s += pr.includes(w) ? 2 : 1; else return null; return { ...i, score: s }; })
    .filter(Boolean).sort((a, b) => b.score - a.score || b.mtime - a.mtime).slice(0, max);
}
export function remakeText(r) {
  if (!r.prompt) return `${r.file}\nNo prompt found inside it, beside it or in its name. Look for it in the tool's own history (Magnific, Flow) by date.`;
  const s = Object.entries(r.settings).map(([k, v]) => `  ${k}: ${v}`).join('\n');
  return `${r.file}\nFrom: ${r.source}\nPrompt:\n${r.prompt}\n${r.negative ? `Negative prompt:\n${r.negative}\n` : ''}${s ? `Settings:\n${s}\n` : ''}${r.settings.seed !== undefined ? 'Same prompt + same seed + same model and settings gives the same picture.' : 'No seed was saved: the prompt gets a close match, not the same picture.'}`;
}
const loadDb = f => { if (!fs.existsSync(f)) throw new Use(`no index at ${path.resolve(f)}: run node scripts/stills.mjs index <folder> first`); return JSON.parse(fs.readFileSync(f, 'utf8')); };

function selfTest() {
  const fail = m => { console.log(`FAIL stills: ${m}`); process.exit(1); };
  const crcT = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
  const crc = b => { let c = -1; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
  const ch = (t, d) => { const tb = Buffer.from(t, 'latin1'), l = Buffer.alloc(4), c = Buffer.alloc(4); l.writeUInt32BE(d.length); c.writeUInt32BE(crc(Buffer.concat([tb, d]))); return Buffer.concat([l, tb, d, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(64, 0); ihdr.writeUInt32BE(32, 4); ihdr[8] = 8; ihdr[9] = 2;
  const png = (...extra) => Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ch('IHDR', ihdr), ...extra, ch('IDAT', zlib.deflateSync(Buffer.alloc(65 * 3 * 32))), ch('IEND', Buffer.alloc(0))]);
  const a1111 = 'a red fox in snow, soft light\nNegative prompt: blurry, extra legs\nSteps: 30, Sampler: DPM++ 2M Karras, CFG scale: 6, Seed: 12345, Size: 512x768, Model: dreamshaper';
  const comfy = JSON.stringify({ 3: { class_type: 'KSampler', inputs: { seed: 99, steps: 25, cfg: 7, sampler_name: 'euler', scheduler: 'normal', positive: ['6', 0], negative: ['7', 0], model: ['4', 0], latent_image: ['5', 0] } }, 4: { class_type: 'CheckpointLoaderSimple', inputs: { ckpt_name: 'sdxl.safetensors' } }, 5: { class_type: 'EmptyLatentImage', inputs: { width: 1024, height: 1024 } }, 6: { class_type: 'CLIPTextEncode', inputs: { text: 'lighthouse on a cliff at dusk', clip: ['4', 1] } }, 7: { class_type: 'CLIPTextEncode', inputs: { text: 'text, watermark', clip: ['4', 1] } } });
  const itxt = Buffer.concat([Buffer.from('prompt\0\0\0\0\0', 'latin1'), Buffer.from(comfy, 'utf8')]);
  const dir = fs.mkdtempSync(path.join(fs.realpathSync(process.env.TEMP || process.env.TMPDIR || '/tmp'), 'stills-'));
  try {
    fs.writeFileSync(path.join(dir, 'fox.png'), png(ch('tEXt', Buffer.from('parameters\0' + a1111, 'latin1'))));
    fs.mkdirSync(path.join(dir, 'sub')); fs.writeFileSync(path.join(dir, 'sub', 'light.png'), png(ch('iTXt', itxt), ch('zTXt', Buffer.concat([Buffer.from('workflow\0\0', 'latin1'), zlib.deflateSync('{"nodes":[]}')]))));
    fs.writeFileSync(path.join(dir, 'barn.jpg'), Buffer.from([255, 216, 255, 217])); fs.writeFileSync(path.join(dir, 'barn.json'), JSON.stringify({ prompt: 'old red barn in fog', seed: 7, model: 'nano-banana-pro' }));
    fs.writeFileSync(path.join(dir, 'magnific_a-woman-sanding-a-door_3f9a2b1c.png'), png());
    fs.writeFileSync(path.join(dir, 'IMG_2041.png'), png());
    const t = pngText(fs.readFileSync(path.join(dir, 'sub', 'light.png'))); if (!t.prompt?.includes('lighthouse') || t.workflow !== '{"nodes":[]}') fail('itxt/ztxt');
    const db = path.join(dir, 'stills.json'), r1 = index(dir, db); if (r1.total !== 5 || r1.read !== 5 || r1.withPrompt !== 4) fail(`index ${JSON.stringify(r1)}`);
    if (index(dir, db).read !== 0) fail('re-index should skip unchanged files');
    const items = loadDb(db).items, by = n => items.find(i => path.basename(i.file) === n);
    const fox = by('fox.png'); if (fox.prompt !== 'a red fox in snow, soft light' || fox.negative !== 'blurry, extra legs' || fox.settings.seed !== '12345' || fox.settings.sampler !== 'DPM++ 2M Karras') fail(`a1111 ${JSON.stringify(fox)}`);
    const li = by('light.png'); if (li.prompt !== 'lighthouse on a cliff at dusk' || li.negative !== 'text, watermark' || li.settings.seed !== 99 || li.settings.model !== 'sdxl.safetensors' || li.settings.size !== '1024x1024' || !li.workflow) fail(`comfy ${JSON.stringify(li)}`);
    if (by('barn.jpg').settings.seed !== 7 || !by('barn.jpg').source.startsWith('sidecar')) fail('sidecar');
    if (by('magnific_a-woman-sanding-a-door_3f9a2b1c.png').prompt !== 'a woman sanding a door') fail(`name: ${by('magnific_a-woman-sanding-a-door_3f9a2b1c.png').prompt}`);
    if (by('IMG_2041.png').prompt) fail('camera name is not a prompt');
    if (find(items, 'red').length !== 2) fail('find red');
    if (promptFromName('flow_old_stone_facade_at_noon.png') !== 'old stone facade at noon') fail('hex-looking word cut from a name');
    if (find(items, 'fox snow').length !== 1 || find(items, 'zebra').length) fail('find words');
    if (!remakeText(fox).includes('seed: 12345') || !remakeText(fox).includes('Negative prompt:')) fail('remake');
    if (!remakeText(by('IMG_2041.png')).includes('No prompt found')) fail('remake none');
    try { loadDb(path.join(dir, 'none.json')); fail('no db accepted'); } catch (e) { if (!(e instanceof Use)) throw e; }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  console.log('stills self-test: ok');
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const a = process.argv.slice(2), o = {}, pos = [];
  for (let i = 0; i < a.length; i++) if (a[i].startsWith('--')) o[a[i].slice(2)] = a[i + 1] === undefined || a[i + 1].startsWith('--') ? true : a[++i]; else pos.push(a[i]);
  if (pos[0] === 'test') { selfTest(); process.exit(0); }
  const dbOpt = o.db && o.db !== true ? o.db : null;
  try {
    if (pos[0] === 'index' && pos[1]) { const db = dbOpt || path.join(pos[1], 'stills.json'), r = index(pos[1], db); console.log(`${r.total} stills (${r.read} read now), ${r.withPrompt} with a prompt.\nIndex: ${path.resolve(db)}`); }
    else if (pos[0] === 'find' && pos[1]) { const hits = find(loadDb(dbOpt || 'stills.json').items, pos.slice(1).join(' '), o.max ? +o.max : 20); if (!hits.length) console.log('No still matches all those words. Try fewer words.'); for (const h of hits) console.log(`${h.file}\n   ${h.prompt.slice(0, 140)}${h.prompt.length > 140 ? '...' : ''}`); }
    else if (pos[0] === 'remake' && pos[1]) {
      const f = path.resolve(pos[1]), db = dbOpt || 'stills.json', hit = fs.existsSync(db) ? loadDb(db).items.find(i => i.file === f) : null;
      if (!hit && !fs.existsSync(f)) throw new Use(`file not found: ${pos[1]}`);
      const r = hit && (!fs.existsSync(f) || fs.statSync(f).mtimeMs === hit.mtime) ? hit : readStill(f); console.log(remakeText(r));
      if (o.workflow) { const wf = pngText(fs.readFileSync(f)).workflow; if (!wf) console.log('This still carries no ComfyUI workflow.'); else { fs.writeFileSync(o.workflow, wf); console.log(`Workflow: ${path.resolve(o.workflow)} (drag it into ComfyUI)`); } }
    } else { console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').filter(l => /^\/\/ {2,}/.test(l)).map(l => l.slice(3)).join('\n')); process.exit(1); }
  } catch (e) { if (e instanceof Use) { console.error(e.message); process.exit(1); } throw e; }
}
