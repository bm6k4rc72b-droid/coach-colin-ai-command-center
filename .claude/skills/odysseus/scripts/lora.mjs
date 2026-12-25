#!/usr/bin/env node
// Character lock for local models: a LoRA trained on a character's approved pictures, so a recurring face stays one face in every
// local still and clip (guides/local-ai.md, "Character LoRA"). Nothing is installed or trained without the maker's yes.
//   node scripts/lora.mjs dataset <project> <cast id> [--trigger word] [--from folder] [--real yes]
//        pictures from cast/<id>-*/ (and --from): exact repeats and blurred or flat pictures dropped, 15 to 40 kept, one caption each
//        starting with the trigger word, in <project>/lora/<id>/dataset/. A real person (--real yes, or a cast sheet that says so)
//        needs a consent row under People and voices in <project>/rights.md first.
//   node scripts/lora.mjs config <project> <cast id> --base flux-schnell|wan22|zimage [--vram 16]
//        an ai-toolkit config sized to the card (rank, steps, resolution), in <project>/lora/<id>/config.yaml
//   node scripts/lora.mjs train <project> <cast id> --toolkit <ai-toolkit folder> [--go yes]
//        prints the training command; runs it only with --go yes (the maker's yes) and an installed ai-toolkit
//   node scripts/lora.mjs check <project> <cast id> --ref <reference face> --stills <folder of test stills>
//        test stills made with the LoRA, through the face gate (face.mjs); fails when the face drifts
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const PIC = /\.(png|jpe?g|webp)$/i, MIN = 15, MAX = 40, BLUR = 12;
const opts = list => { const o = { _: [] }; for (let i = 0; i < list.length; i++) { const k = list[i]; if (!k.startsWith('--')) { o._.push(k); continue } const v = list[++i]; if (v === undefined) throw Error(`${k} needs a value after it`); o[k.slice(2)] = v } return o };

export function castFolder(project, id) {
  const dir = path.join(project, 'cast'); let e = []; try { e = fs.readdirSync(dir, { withFileTypes: true }) } catch { }
  const d = e.find(x => x.isDirectory() && (x.name === id || x.name.startsWith(id + '-')));
  if (!d) throw Error(`No picture folder for ${id} in ${dir} (node scripts/cast.mjs new makes one)`);
  const sheet = path.join(dir, d.name + '.md');
  return { pics: path.join(dir, d.name), sheet: fs.existsSync(sheet) ? sheet : null, name: d.name.replace(id + '-', '').replace(/-/g, ' ') };
}
// how blurred a picture is (ffmpeg blurdetect; 5 is sharp, 25 is soft); null when the picture has no detail at all
export function blur(file) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-i', file, '-vf', 'blurdetect', '-f', 'null', '-'], { encoding: 'utf8' });
  if (r.error) return undefined; // no ffmpeg: blur is not checked
  const m = /blur mean:\s*([\d.]+|nan)/.exec(r.stderr || ''); return !m || m[1] === 'nan' ? null : Number(m[1]);
}
// the rights sheet's table rows, as trimmed cells (guides/rights.md)
export function rightsRows(project) {
  const f = path.join(project, 'rights.md'); if (!fs.existsSync(f)) return [];
  return fs.readFileSync(f, 'utf8').split(/\r?\n/).filter(l => l.trim().startsWith('|') && !/^\|[\s|:-]+\|?$/.test(l.trim())).map(l => l.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim()));
}
// words that say no, or not yet: a gate fails safe. Whole words only, so Una, under and until are none of them
export const SAYS_NO = /\b(no|not|none|never|nobody|refused?|refuses|declined?|denied|rejected|pending|waiting|awaiting|awaits|withdrawn|withdrew|revoked|cancell?ed|expired|without|maybe|tbc|tbd|todo|unsigned|unclear|unknown|undecided|unconfirmed|unsure|uncertain|unanswered|unresolved|unapproved|unwilling|unable|unlicen[cs]ed|uncleared|unauthori[sz]ed)\b|n['’]t\b|\?/i;
// the People and voices tables of a rights sheet, each row as { name, shot, answer }: the name from the Who column (else the first), the answer
// from the Consent column (else the last). Only a table under a People and voices heading, or one with a Consent column, holds people: crew lists,
// music cues, assets and labels do not, nor do comments and code blocks
export function peopleIn(text) {
  const clean = c => c.replace(/\\\|/g, '|').replace(/\[([^\]]*)\]\(([^)]*)\)/g, '$1').replace(/[*_`\u200b-\u200f\u2060\ufeff\u00ad]/g, '').replace(/\s+/g, ' ').trim().normalize('NFC'), out = []; let head = null, first = true, section = '', rows = [];
  const close = () => { const h = head || [], who = h.findIndex(c => /^(who|person|people|name|speaker|signer)\b/i.test(c)), exact = [/^consent$/i, /^consent\b/i].map(re => h.findIndex(c => re.test(c))).find(i => i >= 0) ?? -1, yes = exact >= 0 ? exact : h.findIndex(c => /consent|permission|agreed/i.test(c)), people = /\b(people|voices?)\b/i.test(section) || exact >= 0, W = Math.max(0, who); if (people) for (const c of rows) out.push({ name: c[W] || '', shot: W ? '' : c[1] || '', answer: (yes >= 0 ? c[yes] : c[(h.length || c.length) - 1]) || '', cells: c }); head = null; first = true; rows = [] };
  for (const l of String(text).replace(/<!--[\s\S]*?(-->|$)/g, '').replace(/^ *(```|~~~)[\s\S]*?(^ *\1|(?![\s\S]))/gm, '').split(/\r?\n/).map(x => x.trim())) {
    if (!l.startsWith('|')) { if (!first) close(); if (/^#+\s/.test(l)) section = l; continue }
    if (/^\|[\s|:-]+\|?$/.test(l) && l.includes('-') && !head && rows.length === 1) { head = rows.pop(); continue }
    rows.push(l.replace(/^\||(?<!\\)\|$/g, '').split(/(?<!\\)\|/).map(clean)); first = false;
  }
  if (!first) close(); return out;
}
export function peopleRows(project) { const f = path.join(project, 'rights.md'); return fs.existsSync(f) ? peopleIn(fs.readFileSync(f, 'utf8')) : [] }
export const WRITE = 'yes, 2026-12-01'; // the form every refusal shows
// dates, found in the ways people write them. Each becomes one mark, and gives the moment it is over; 31 June, or a year in two digits, is no date
const MON = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?', D = '\ue000', N = '\ue001';
const DATE = new RegExp(`(?<![\\p{L}\\d])(?:(20\\d\\d)[-/.](\\d\\d?)[-/.](\\d\\d?)|(20\\d\\d)-(\\d\\d?)|(\\d\\d?)(?:st|nd|rd|th)? (?:of )?(${MON})\\.?,? (20\\d\\d)|(${MON})\\.? (\\d\\d?)(?:st|nd|rd|th)?,? (20\\d\\d)|(${MON})\\.?,? (20\\d\\d)|(\\d\\d?)[-/.](\\d\\d?)[-/.](20\\d\\d)|(\\d\\d?)[-/.](20\\d\\d)|(20\\d\\d))(?![\\p{L}\\d]|[-/.]\\d)`, 'gu');
const startAt = (y, m, d) => { m = m === undefined ? 1 : isNaN(m) ? 'janfebmaraprmayjunjulaugsepoctnovdec'.indexOf(m.slice(0, 3)) / 3 + 1 : +m; return Date.UTC(+y, m - 1, d === undefined ? 1 : +d) };
function overAt(y, m, d) { // m and d may be missing: the whole month, or the whole year
  if (m === undefined) return Date.UTC(+y + 1, 0, 1); m = isNaN(m) ? 'janfebmaraprmayjunjulaugsepoctnovdec'.indexOf(m.slice(0, 3)) / 3 + 1 : +m; if (!(m >= 1 && m <= 12)) return NaN;
  if (d === undefined) return Date.UTC(+y, m, 1); const t = new Date(Date.UTC(+y, m - 1, +d)); return t.getUTCMonth() === m - 1 && +d > 0 ? +t + 864e5 : NaN;
}
// what a Consent cell may be made of. Anything else in it makes the answer unclear, so a sentence nobody thought of is never a yes
const THING = 'film|video|project|channel|series|reel|shorts?|ads?|campaign', LIMITS = new RegExp(`\\b(?:only (?:(?:for|in) )?(?:(?:this|the|her|his|their|my) )?(?:${THING}|face and voice|voice and face|face|voice)|(?:(?:this|the) (?:${THING})|face and voice|voice and face|face|voice) only)\\b`, 'g');
const FINE = /\b(no (time |end )?(limits?|date)|no (expiry|restrictions?|payment|fee|charge|problem)|never expires|without (time )?limits?)\b/g;
const KNOWN = new RegExp(`\\b(yes|signed|agreed|written|e-?mail|release|form|contract|agreement|consent|permission|message|text|phone|paper|letter|copy|scan|link|and|the|this|all|any|both|her|his|their|my|face|voice|photos?|pictures?|images?|body|sound|everything|name|likeness|${THING}|uses?|full|paid|unpaid)\\b`, 'g');
const EMPTY = /^[\s,.;:()&+"'!/|✓✔–—-]*$/;
const UNREAL = /\b(not (based on|of) (anyone|anybody|any (real )?person|a real (living )?person)( real)?|(not|no)( an?)? real( living)? (person|face|model)|not real|(no ?one|nobody) real|ai[- ](generated|made))\b/g;
// what one Consent cell says: yes (a real person agreed), invented (nobody has this face), no (a no, a not yet, or a yes that has run out), or none
// (empty or unclear). name is whose row it is: their own name in the cell says nothing new
export function readAnswer(cell, name = '') {
  const ends = [], starts = [], esc = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), low = x => String(x || '').normalize('NFC').toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim();
  let s = low(cell).replace(/[\ue000\ue001]/g, '?').replace(/(https?:\/\/|www\.)[^\s|<>]+/g, ' ');
  s = s.replace(/\b(yes|signed|agreed)\b([\s,;:–—-]*)(?:e-?mailed|texted)\b/g, '$1$2').replace(/\bmodel release\b/g, 'release'); // "yes, emailed 2026-12-01"
  s = s.replace(new RegExp(`(?<![\\p{L}\\d])20\\d\\d\\s+(?=(?:${THING})\\b)`, 'gu'), ''); // "the 2026 reel" names the film, it does not date the yes
  s = s.replace(DATE, (all, y1, m1, d1, y2, m2, d3, m3, y3, m4, d4, y4, m5, y5, p, q, y6, m7, y7, y8) => {
    const t = y1 ? overAt(y1, m1, d1) : y2 ? overAt(y2, m2) : y3 ? overAt(y3, m3, d3) : y4 ? overAt(y4, m4, d4) : y5 ? overAt(y5, m5) : y6 ? Math.min(...[overAt(y6, q, p), overAt(y6, p, q)].filter(x => x)) : y7 ? overAt(y7, m7) : overAt(y8);
    const st = y1 ? startAt(y1, m1, d1) : y2 ? startAt(y2, m2) : y3 ? startAt(y3, m3, d3) : y4 ? startAt(y4, m4, d4) : y5 ? startAt(y5, m5) : y6 ? Math.max(startAt(y6, q, p), startAt(y6, p, q)) : y7 ? startAt(y7, m7) : startAt(y8);
    return isFinite(t) ? (ends.push(t), starts.push(st), D) : all; // 03/04/2027 is read as the earlier of its two meanings, and starts at the later
  });
  const who = low(name), words = [who, ...who.split(/[^\p{L}\p{N}']+/u)].filter(w => w.length > 1 && !SAYS_NO.test(w) && !/^(yes|signed|agreed|written|e-?mail|release|on|file|only|until)$/.test(w)).sort((a, b) => b.length - a.length);
  for (const w of words) s = s.replace(new RegExp(`(?<![\\p{L}\\p{N}])${esc(w)}(?![\\p{L}\\p{N}])`, 'gu'), N);
  const bare = x => x.replace(/[\ue000\ue001]/g, ' ');
  s = s.replace(new RegExp(`^[${N}\\s:,]+`), '');
  const made = /^(yes\b[\s,(:–—-]*)?(an? )?(invented|made[- ]up|fictional)\b( (person|character|presenter|host)\b)?/.exec(s) || /^(not a|no) real (living )?person\b/.exec(s);
  if (made) { const rest = s.slice(made[0].length).replace(UNREAL, ' ').replace(new RegExp(D, 'g'), ' '); return SAYS_NO.test(rest) ? 'no' : EMPTY.test(rest) ? 'invented' : 'none' }
  s = s.replace(FINE, ' '); if (SAYS_NO.test(s)) return 'no';
  // an end: a date after until, through, expires or ends, or the second of two joined by a dash, a slash or "to". Two dates otherwise, or one ahead of today, is unclear
  const now = Date.now(); let at = -1, over = false, plain = 0, ahead = false;
  s = s.replace(new RegExp(`${D}(?:\\s*[-/\u2013\u2014]\\s*|\\s+to\\s+)(${D})|${D}|\\b(?:until|till|through|expires?(?: on)?|valid (?:to|until|till)|ends?(?: on)?) (?:the )?(${D})`, 'g'), (m, range, end) => {
    at++; if (end) { if (ends[at] <= now) over = true; return ' ' }
    if (starts[at] > now) ahead = true; if (!range) { plain++; return m } at++; if (ends[at] <= now) over = true; return ' ';
  }); if (over) return 'no'; if (plain > 1 || ahead) return 'none';
  s = s.replace(/^[\s,.:;"'(✓✔–—-]+/, ''); const strong = /^(yes|signed|agreed)\b/.test(s), weak = /^(written|e-?mail|release)\b/.test(s) && (s.includes(D) || /\b(yes|agreed|signed|on file)\b/.test(s)); if (!strong && !weak) return 'none';
  s = s.replace(new RegExp(`\\b(on|dated)\\s+(?=${D})`, 'g'), ' '); // signed on 2026-12-01
  s = s.replace(LIMITS, ' ').replace(new RegExp(`\\b(from|by) ${N}`, 'g'), ' ').replace(/\b(by (e-?mail|message|text|phone|paper|letter)|on (file|paper)|in writing)\b/g, ' ').replace(new RegExp(`\\b(for|in) (?=(this|the|all|any|both|her|his|their|my|face|voice|photos?|pictures?|${THING})\\b)`, 'g'), ' ');
  // a yes carries its date (when they said it, or until when): a bare yes is a note to ask, not a record
  return EMPTY.test(bare(s).replace(KNOWN, ' ')) && ends.length ? 'yes' : 'none';
}
// a person's answer over all their rows, the weakest winning: no, then none (an empty or unclear cell), then yes or invented; absent when nobody has that name
export function answerOf(project, name) {
  const key = x => String(x || '').normalize('NFC').replace(/\s+/g, ' ').trim().toLowerCase(), n = key(name), rows = n ? peopleRows(project).filter(r => key(r.name) === n).map(r => ({ ...r, says: readAnswer(r.answer, r.name) })) : [];
  for (const says of ['no', 'none', 'yes', 'invented']) { const r = rows.find(x => x.says === says); if (r) return { says, row: r.cells, rows } } return { says: 'absent', row: null, rows };
}
// a real person's yes, and no row of theirs that says less
export const consented = (project, name) => answerOf(project, name).says === 'yes';

function dataset(o) {
  const [, project, id] = o._; if (!project || !id) throw Error('node scripts/lora.mjs dataset <project> <cast id> [--trigger word]');
  const c = castFolder(project, id), trigger = o.trigger || ('ody' + id.toLowerCase().replace(/[^a-z0-9]/g, ''));
  const real = o.real === 'yes' || (c.sheet && /real person|likeness of|the maker (themself|themselves)|based on a real/i.test(fs.readFileSync(c.sheet, 'utf8')));
  if (real && !consented(project, c.name)) throw Error(`${c.name} is a real person: a LoRA of a face needs their yes. Add a row for ${c.name} under People and voices in ${path.join(project, 'rights.md')} with the consent written like this: ${WRITE}. Then run this again`);
  const files = [c.pics, o.from].filter(Boolean).flatMap(d => fs.readdirSync(d).filter(f => PIC.test(f)).map(f => path.join(d, f)));
  const seen = new Set(), keep = [], dropped = [];
  for (const f of files) {
    const h = crypto.createHash('sha1').update(fs.readFileSync(f)).digest('hex');
    if (seen.has(h)) { dropped.push(`${path.basename(f)} (a repeat)`); continue } seen.add(h);
    const b = blur(f); if (b === null || b > BLUR) { dropped.push(`${path.basename(f)} (${b === null ? 'no detail' : 'blurred'})`); continue }
    keep.push(f);
  }
  if (keep.length < MIN) throw Error(`Only ${keep.length} usable pictures of ${c.name}${dropped.length ? ` (${dropped.length} dropped: ${dropped.slice(0, 5).join(', ')})` : ''}; a LoRA needs ${MIN} to ${MAX}. Make more approved stills of ${c.name} from varied angles, expressions and light`);
  const out = path.join(project, 'lora', id, 'dataset'); fs.mkdirSync(out, { recursive: true });
  const kept = keep.slice(0, MAX).map((f, i) => {
    const n = String(i + 1).padStart(2, '0'), ext = path.extname(f).toLowerCase(), view = (path.basename(f).match(/front|three-?quarter|profile|back|expression\w*|full|close|smil\w*|angry|sad/i) || ['picture'])[0].toLowerCase();
    fs.copyFileSync(f, path.join(out, n + ext)); fs.writeFileSync(path.join(out, n + '.txt'), `${trigger}, ${c.name}, ${view}`); return { file: n + ext, from: f, view };
  });
  fs.writeFileSync(path.join(project, 'lora', id, 'dataset.json'), JSON.stringify({ trigger, name: c.name, real: !!real, kept, dropped }, null, 2));
  console.log(`dataset for ${c.name}: ${kept.length} pictures kept, ${dropped.length} dropped, trigger word "${trigger}" (${out})${keep.length > MAX ? `\nOnly the first ${MAX} were used.` : ''}\nNEXT: node scripts/lora.mjs config ${project} ${id} --base flux-schnell --vram <GB>`);
}

// rank, steps and resolution by graphics memory: small cards train smaller and shorter, at a lower resolution
export function sizing(vram) { return vram >= 24 ? { rank: 32, steps: 2500, res: 1024, lowvram: false } : vram >= 16 ? { rank: 16, steps: 2000, res: 768, lowvram: false } : vram >= 12 ? { rank: 16, steps: 1800, res: 768, lowvram: true } : { rank: 8, steps: 1500, res: 512, lowvram: true } }
const BASES = {
  'flux-schnell': { model: 'black-forest-labs/FLUX.1-schnell', extra: '        is_flux: true\n        assistant_lora_path: "ostris/FLUX.1-schnell-training-adapter"\n', licence: 'Apache-2.0', tried: 'ai-toolkit example config' },
  wan22: { model: 'Wan-AI/Wan2.2-TI2V-5B-Diffusers', extra: '        arch: "wan22_5b"\n', licence: 'Apache-2.0', tried: 'untried: check against ai-toolkit\'s own Wan 2.2 example before training' },
  zimage: { model: 'Tongyi-MAI/Z-Image-Turbo', extra: '        arch: "zimage"\n', licence: 'Apache-2.0', tried: 'untried: check against ai-toolkit\'s own Z-Image example before training' },
};
function config(o) {
  const [, project, id] = o._, b = BASES[o.base]; if (!project || !id || !b) throw Error(`node scripts/lora.mjs config <project> <cast id> --base ${Object.keys(BASES).join('|')} [--vram 16]`);
  const ds = path.join(project, 'lora', id, 'dataset.json'); if (!fs.existsSync(ds)) throw Error(`No dataset for ${id} yet: node scripts/lora.mjs dataset ${project} ${id}`);
  const d = JSON.parse(fs.readFileSync(ds, 'utf8')), z = sizing(Number(o.vram || 8)), name = `${id}-${o.base}`.toLowerCase();
  const y = `# ai-toolkit config for ${d.name} on ${o.base} (${b.licence}); ${b.tried}. Rank ${z.rank}, ${z.steps} steps, ${z.res} px for a ${o.vram || 8} GB card.
job: extension
config:
  name: "${name}"
  process:
    - type: "sd_trainer"
      training_folder: "${path.resolve(project, 'lora', id, 'output').replace(/\\/g, '/')}"
      device: "cuda:0"
      trigger_word: "${d.trigger}"
      network:
        type: "lora"
        linear: ${z.rank}
        linear_alpha: ${z.rank}
      save:
        dtype: "float16"
        save_every: 500
        max_step_saves_to_keep: 4
      datasets:
        - folder_path: "${path.resolve(project, 'lora', id, 'dataset').replace(/\\/g, '/')}"
          caption_ext: "txt"
          resolution: [${z.res}]
      train:
        batch_size: 1
        steps: ${z.steps}
        gradient_checkpointing: true
        lr: 0.0001
        optimizer: "adamw8bit"
      model:
        name_or_path: "${b.model}"
${b.extra}        quantize: true
        low_vram: ${z.lowvram}
      sample:
        sample_every: 500
        prompts: ["${d.trigger}, ${d.name}, front, plain light", "${d.trigger}, ${d.name}, profile, outdoors"]
`;
  const f = path.join(project, 'lora', id, 'config.yaml'); fs.writeFileSync(f, y);
  console.log(`config written: ${f} (rank ${z.rank}, ${z.steps} steps, ${z.res} px)\nNEXT: node scripts/lora.mjs train ${project} ${id} --toolkit <ai-toolkit folder>  (prints the command; --go yes runs it after the maker's yes)`);
}
function train(o) {
  const [, project, id] = o._, cfg = path.resolve(project || '', 'lora', id || '', 'config.yaml'); if (!project || !id || !fs.existsSync(cfg)) throw Error(`No config yet: node scripts/lora.mjs config ${project || '<project>'} ${id || '<id>'} --base flux-schnell`);
  const run = o.toolkit && path.join(o.toolkit, 'run.py');
  const py = o.py || process.env.ODYSSEUS_PY || 'python', cmd = `${py} "${run || '<ai-toolkit>/run.py'}" "${cfg}"`;
  if (!run || !fs.existsSync(run)) return console.log(`ai-toolkit is not installed${o.toolkit ? ' at ' + o.toolkit : ''}. Its official page is github.com/ostris/ai-toolkit (MIT); install it only after the maker's yes, in its own folder.\nThen: ${cmd}`);
  if (o.go !== 'yes') return console.log(`Ready to train (about an hour on 16 GB, longer on smaller cards). Ask the maker, then run with --go yes:\n${cmd}`);
  const r = spawnSync(py, [run, cfg], { stdio: 'inherit' }); if (r.status) throw Error(`training stopped (code ${r.status}); lower --vram in config, or free graphics memory, then run it again`);
  console.log(`trained: the LoRA is in ${path.join(project, 'lora', id, 'output')}. Copy it to ComfyUI's models/loras, then: node scripts/lora.mjs check ${project} ${id} --ref <face> --stills <test stills>`);
}
function check(o) {
  const [, project, id] = o._; if (!project || !id || !o.ref || !o.stills) throw Error('node scripts/lora.mjs check <project> <cast id> --ref <reference face> --stills <folder of test stills>');
  const face = process.env.ODYSSEUS_FACE_SCRIPT || fileURLToPath(new URL('./face.mjs', import.meta.url));
  const r = spawnSync(process.execPath, [face, o.ref, o.stills, ...(o.min ? ['--min', o.min] : [])], { stdio: 'inherit' });
  if (r.status === 1) throw Error('The face check could not run (its model is not installed; face.mjs printed how)');
  if (r.status) throw Error(`The LoRA does not hold ${id}'s face: train longer, add pictures where the face drifted, or lower the LoRA strength`);
  console.log(`LoRA holds ${id}'s face in every test still. Use it in every local shot of ${id}.`);
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  try {
    const o = opts(process.argv.slice(2)), c = o._[0];
    if (c === 'dataset') dataset(o); else if (c === 'config') config(o); else if (c === 'train') train(o); else if (c === 'check') check(o);
    else throw Error('Use dataset, config, train or check (node scripts/lora.mjs dataset <project> <cast id>)');
  } catch (e) { if (e?.code) throw e; throw Error(String(e?.message || e).trim().replace(/\.$/, '')) }
}
