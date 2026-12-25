#!/usr/bin/env node
// A channel mascot from parts, as layered SVG with named groups (body, cheeks, eyes, mouth, accessories) ready to animate.
// Free and local: no AI, no credits, no network. Ideas only, written fresh.
//   node scripts/mascot.mjs parts                      lists every part and its options (the built-in library)
//   node scripts/mascot.mjs build --parts parts.json --out mascot.svg [--view front|three-quarter] [--face neutral|happy|surprised|A|E|O]
//        parts.json: { "name": "Pip", "body": "bean", "eyes": "oval", "mouth": "smile", "accessories": ["cap"],
//                      "colors": { "body": "#ffb347", "outline": "#2b2b2b", "cheek": "#ff7b7b", "accent": "#3b82f6" } }
//        any part left out takes the first option. Groups: #body #cheeks #eyes (#eye-left #eye-right) #mouth #accessories.
//   node scripts/mascot.mjs sheet --parts parts.json --out sheet.svg [--png yes]
//        one sheet: front, three-quarter, happy, surprised, and the talking mouths A, E, O, each labelled. --png also
//        writes sheet.png when ffmpeg can read SVG (else it says so; the SVG is the master).
//   node scripts/mascot.mjs test        self-test, no network
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

class Use extends Error {}
const W = 200, H = 240;
// body paths in a 200x240 box, k = horizontal squash for the three-quarter view
export const BODIES = {
  bean: k => `M${100 - 70 * k},120 C${100 - 72 * k},40 ${100 + 72 * k},40 ${100 + 70 * k},120 C${100 + 74 * k},200 ${100 + 50 * k},225 100,225 C${100 - 50 * k},225 ${100 - 74 * k},200 ${100 - 70 * k},120 Z`,
  blob: k => `M${100 - 78 * k},140 C${100 - 85 * k},60 ${100 - 30 * k},35 100,38 C${100 + 40 * k},35 ${100 + 88 * k},70 ${100 + 80 * k},140 C${100 + 76 * k},205 ${100 + 40 * k},225 100,225 C${100 - 45 * k},225 ${100 - 72 * k},200 ${100 - 78 * k},140 Z`,
  square: k => `M${100 - 66 * k},60 Q${100 - 66 * k},45 ${100 - 50 * k},45 L${100 + 50 * k},45 Q${100 + 66 * k},45 ${100 + 66 * k},60 L${100 + 66 * k},210 Q${100 + 66 * k},225 ${100 + 50 * k},225 L${100 - 50 * k},225 Q${100 - 66 * k},225 ${100 - 66 * k},210 Z`,
  ghost: k => `M${100 - 66 * k},110 C${100 - 66 * k},30 ${100 + 66 * k},30 ${100 + 66 * k},110 L${100 + 66 * k},225 L${100 + 40 * k},208 L${100 + 14 * k},225 L${100 - 14 * k},208 L${100 - 40 * k},225 L${100 - 66 * k},208 Z`,
};
export const EYES = ['oval', 'dot', 'sleepy', 'star'];
export const MOUTHS = ['smile', 'grin', 'flat', 'cat'];
export const ACCESSORIES = ['cap', 'glasses', 'headphones', 'bowtie', 'antenna', 'leaf'];
export const FACES = { neutral: {}, happy: { eyes: 'happy', mouth: 'grin' }, surprised: { eyes: 'wide', mouth: 'O' }, A: { mouth: 'A' }, E: { mouth: 'E' }, O: { mouth: 'O' }, M: { mouth: 'M' } };
const DEFAULT = { name: 'Mascot', body: 'bean', eyes: 'oval', mouth: 'smile', accessories: [], colors: { body: '#ffb347', outline: '#2b2b2b', cheek: '#ff7b7b', accent: '#3b82f6' } };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export function normParts(p = {}) {
  const o = { ...DEFAULT, ...p, colors: { ...DEFAULT.colors, ...(p.colors || {}) } };
  if (!BODIES[o.body]) throw new Use(`no body "${o.body}": pick ${Object.keys(BODIES).join(', ')}`);
  if (!EYES.includes(o.eyes)) throw new Use(`no eyes "${o.eyes}": pick ${EYES.join(', ')}`);
  if (!MOUTHS.includes(o.mouth)) throw new Use(`no mouth "${o.mouth}": pick ${MOUTHS.join(', ')}`);
  o.accessories = [].concat(o.accessories || []); for (const a of o.accessories) if (!ACCESSORIES.includes(a)) throw new Use(`no accessory "${a}": pick ${ACCESSORIES.join(', ')}`);
  for (const [k, v] of Object.entries(o.colors)) if (!/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(v)) throw new Use(`colour ${k} "${v}" is not #rrggbb`);
  return o;
}

function eye(kind, x, y, c, id) {
  const ol = c.outline, s = `fill="${ol}"`;
  const inner = {
    oval: `<ellipse cx="${x}" cy="${y}" rx="8" ry="12" ${s}/><circle cx="${x + 3}" cy="${y - 5}" r="3" fill="#fff"/>`,
    dot: `<circle cx="${x}" cy="${y}" r="6" ${s}/>`,
    sleepy: `<path d="M${x - 10},${y} Q${x},${y + 8} ${x + 10},${y}" stroke="${ol}" stroke-width="4" fill="none" stroke-linecap="round"/>`,
    star: `<path d="M${x},${y - 11} L${x + 3.5},${y - 3.5} L${x + 11},${y - 3} L${x + 5},${y + 2.5} L${x + 7},${y + 10} L${x},${y + 6} L${x - 7},${y + 10} L${x - 5},${y + 2.5} L${x - 11},${y - 3} L${x - 3.5},${y - 3.5} Z" ${s}/>`,
    happy: `<path d="M${x - 10},${y + 3} Q${x},${y - 10} ${x + 10},${y + 3}" stroke="${ol}" stroke-width="4" fill="none" stroke-linecap="round"/>`,
    wide: `<circle cx="${x}" cy="${y}" r="13" fill="#fff" stroke="${ol}" stroke-width="3"/><circle cx="${x}" cy="${y}" r="5" ${s}/>`,
  }[kind];
  return `<g id="${id}">${inner}</g>`;
}
function mouth(kind, x, y, c) {
  const ol = c.outline, st = `stroke="${ol}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"`, red = '#c2410c';
  return {
    smile: `<path d="M${x - 14},${y} Q${x},${y + 14} ${x + 14},${y}" ${st} fill="none"/>`,
    grin: `<path d="M${x - 18},${y - 2} Q${x},${y + 24} ${x + 18},${y - 2} Z" ${st} fill="${red}"/>`,
    flat: `<path d="M${x - 12},${y + 3} L${x + 12},${y + 3}" ${st}/>`,
    cat: `<path d="M${x - 14},${y} Q${x - 7},${y + 9} ${x},${y} Q${x + 7},${y + 9} ${x + 14},${y}" ${st} fill="none"/>`,
    A: `<ellipse cx="${x}" cy="${y + 6}" rx="13" ry="15" ${st} fill="${red}"/>`,
    E: `<rect x="${x - 17}" y="${y}" width="34" height="11" rx="5" ${st} fill="${red}"/>`,
    O: `<ellipse cx="${x}" cy="${y + 5}" rx="8" ry="10" ${st} fill="${red}"/>`,
    M: `<path d="M${x - 10},${y + 4} L${x + 10},${y + 4}" ${st}/>`,
  }[kind];
}
function accessory(a, k, dx, c) {
  const ol = c.outline, ac = c.accent, cx = 100 + dx;
  return {
    cap: `<g id="acc-cap"><path d="M${100 - 62 * k},62 C${100 - 60 * k},10 ${100 + 60 * k},10 ${100 + 62 * k},62 Z" fill="${ac}" stroke="${ol}" stroke-width="4"/><path d="M${cx},60 L${cx + 70 * k + (dx > 0 ? 18 : 0)},64 L${cx},70 Z" fill="${ac}" stroke="${ol}" stroke-width="4" stroke-linejoin="round"/></g>`,
    glasses: `<g id="acc-glasses" fill="none" stroke="${ol}" stroke-width="4"><circle cx="${cx - 26 * k}" cy="100" r="17"/><circle cx="${cx + 26 * k}" cy="100" r="17"/><path d="M${cx - 9 * k},100 L${cx + 9 * k},100"/></g>`,
    headphones: `<g id="acc-headphones"><path d="M${100 - 72 * k},110 C${100 - 80 * k},20 ${100 + 80 * k},20 ${100 + 72 * k},110" fill="none" stroke="${ol}" stroke-width="7"/><rect x="${100 - 84 * k}" y="95" width="22" height="36" rx="8" fill="${ac}" stroke="${ol}" stroke-width="4"/><rect x="${100 + 62 * k}" y="95" width="22" height="36" rx="8" fill="${ac}" stroke="${ol}" stroke-width="4"/></g>`,
    bowtie: `<g id="acc-bowtie" fill="${ac}" stroke="${ol}" stroke-width="4" stroke-linejoin="round"><path d="M${cx},180 L${cx - 24},168 L${cx - 24},192 Z"/><path d="M${cx},180 L${cx + 24},168 L${cx + 24},192 Z"/><circle cx="${cx}" cy="180" r="6"/></g>`,
    antenna: `<g id="acc-antenna"><path d="M${cx},44 Q${cx + 6},22 ${cx + 2},10" fill="none" stroke="${ol}" stroke-width="4"/><circle cx="${cx + 2}" cy="10" r="8" fill="${ac}" stroke="${ol}" stroke-width="4"/></g>`,
    leaf: `<g id="acc-leaf"><path d="M${cx},44 L${cx},30" stroke="${ol}" stroke-width="4"/><path d="M${cx},30 C${cx - 4},8 ${cx + 26},2 ${cx + 30},10 C${cx + 24},28 ${cx + 6},34 ${cx},30 Z" fill="#4ade80" stroke="${ol}" stroke-width="4"/></g>`,
  }[a];
}

// one figure as a <g>; view three-quarter squashes the body and slides the face toward the turn
export function figure(parts, { view = 'front', face = 'neutral' } = {}) {
  const p = normParts(parts), f = FACES[face]; if (!f) throw new Use(`no face "${face}": pick ${Object.keys(FACES).join(', ')}`);
  if (!['front', 'three-quarter'].includes(view)) throw new Use('--view is front or three-quarter');
  const tq = view === 'three-quarter', k = tq ? 0.86 : 1, dx = tq ? 16 : 0, c = p.colors, gap = tq ? 22 : 26;
  const under = p.accessories.filter(a => a === 'headphones').map(a => accessory(a, k, dx, c)).join('');
  const over = p.accessories.filter(a => a !== 'headphones').map(a => accessory(a, k, dx, c)).join('');
  return `<g id="mascot" data-name="${esc(p.name)}" data-view="${view}" data-face="${face}">
  <g id="body"><path d="${BODIES[p.body](k)}" fill="${c.body}" stroke="${c.outline}" stroke-width="5" stroke-linejoin="round"/>${tq ? `<path d="${BODIES[p.body](k * 0.5)}" transform="translate(${-26 * k},0)" fill="#000" opacity="0.07"/>` : ''}</g>
  <g id="cheeks" opacity="0.6"><ellipse cx="${100 + dx - gap - 16}" cy="124" rx="10" ry="6" fill="${c.cheek}"/><ellipse cx="${100 + dx + gap + 16}" cy="124" rx="${tq ? 8 : 10}" ry="6" fill="${c.cheek}"/></g>
  <g id="eyes">${eye(f.eyes || p.eyes, 100 + dx - gap, 100, c, 'eye-left')}${eye(f.eyes || p.eyes, 100 + dx + gap, 100, c, 'eye-right')}</g>
  <g id="mouth" data-shape="${f.mouth || p.mouth}">${mouth(f.mouth || p.mouth, 100 + dx, 132, c)}</g>
  <g id="accessories">${under}${over}</g>
</g>`;
}
export function buildSvg(parts, o = {}) { return `<svg xmlns="http://www.w3.org/2000/svg" width="${W * 2}" height="${H * 2}" viewBox="0 0 ${W} ${H}">\n${figure(parts, o)}\n</svg>\n`; }

export const SHEET = [['front', 'neutral', 'Front'], ['three-quarter', 'neutral', 'Three-quarter'], ['front', 'happy', 'Happy'], ['front', 'surprised', 'Surprised'], ['front', 'A', 'Talk A'], ['front', 'E', 'Talk E'], ['front', 'O', 'Talk O'], ['front', 'M', 'Rest M']];
export function sheetSvg(parts) {
  const p = normParts(parts), cols = 4, cw = W + 20, ch = H + 40, rows = Math.ceil(SHEET.length / cols);
  const cells = SHEET.map(([view, face, label], i) => `<g transform="translate(${(i % cols) * cw + 10},${Math.floor(i / cols) * ch + 46})">${figure(p, { view, face }).replace(/ id="([^"]+)"/g, ` id="c${i}-$1"`)}<text x="${W / 2}" y="${H + 22}" text-anchor="middle" font-size="16">${label}</text></g>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${cols * cw}" height="${rows * ch + 46}" viewBox="0 0 ${cols * cw} ${rows * ch + 46}" font-family="sans-serif">
<rect width="100%" height="100%" fill="#fafaf7"/><text x="14" y="30" font-size="22" font-weight="bold">${esc(p.name)}: turnaround and expressions</text>
${cells.join('\n')}
</svg>\n`;
}
const readParts = f => { if (!f || f === true) return {}; if (!fs.existsSync(f)) throw new Use(`parts file not found: ${f}`); try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { throw new Use(`${path.basename(f)} is not valid JSON`); } };

function selfTest() {
  const fail = m => { console.log(`FAIL mascot: ${m}`); process.exit(1); };
  const svg = buildSvg({ name: 'Pip', accessories: ['cap', 'headphones'] });
  for (const id of ['body', 'cheeks', 'eyes', 'eye-left', 'eye-right', 'mouth', 'accessories', 'acc-cap', 'acc-headphones']) if (!svg.includes(`id="${id}"`)) fail(`missing group ${id}`);
  for (const b of Object.keys(BODIES)) for (const e of EYES) for (const m of MOUTHS) if (!/<path d="M[\d.]/.test(buildSvg({ body: b, eyes: e, mouth: m, accessories: ACCESSORIES }))) fail(`${b}/${e}/${m}`);
  if (buildSvg({}, { view: 'three-quarter' }) === buildSvg({})) fail('three-quarter looks the same as front');
  for (const m of ['A', 'E', 'O']) if (!buildSvg({}, { face: m }).includes(`data-shape="${m}"`)) fail(`mouth ${m}`);
  const sh = sheetSvg({ name: 'A&B' }); if ((sh.match(/data-face=/g) || []).length !== SHEET.length || !sh.includes('A&amp;B')) fail('sheet');
  const ids = [...sh.matchAll(/ id="([^"]+)"/g)].map(m => m[1]); if (new Set(ids).size !== ids.length) fail('sheet ids not unique');
  for (const bad of [{ body: 'cube' }, { eyes: 'x' }, { accessories: ['hat'] }, { colors: { body: 'red' } }]) try { normParts(bad); fail(`accepted ${JSON.stringify(bad)}`); } catch (e) { if (!(e instanceof Use)) throw e; }
  try { figure({}, { face: 'angry' }); fail('accepted face'); } catch (e) { if (!(e instanceof Use)) throw e; }
  console.log('mascot self-test: ok');
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const a = process.argv.slice(2), o = {}, pos = [];
  for (let i = 0; i < a.length; i++) if (a[i].startsWith('--')) o[a[i].slice(2)] = a[i + 1] === undefined || a[i + 1].startsWith('--') ? true : a[++i]; else pos.push(a[i]);
  if (pos[0] === 'test') { selfTest(); process.exit(0); }
  try {
    if (pos[0] === 'parts') console.log(`body: ${Object.keys(BODIES).join(', ')}\neyes: ${EYES.join(', ')}\nmouth: ${MOUTHS.join(', ')}\naccessories: ${ACCESSORIES.join(', ')}\nfaces: ${Object.keys(FACES).join(', ')}\ncolours: body, outline, cheek, accent (#rrggbb)`);
    else if (pos[0] === 'build') { const out = o.out && o.out !== true ? o.out : 'mascot.svg'; fs.writeFileSync(out, buildSvg(readParts(o.parts), { view: o.view || 'front', face: o.face || 'neutral' })); console.log(`Wrote ${path.resolve(out)} (groups: body, cheeks, eyes, mouth, accessories)`); }
    else if (pos[0] === 'sheet') {
      const out = o.out && o.out !== true ? o.out : 'sheet.svg'; fs.writeFileSync(out, sheetSvg(readParts(o.parts))); console.log(`Wrote ${path.resolve(out)} (${SHEET.map(s => s[2]).join(', ')})`);
      if (o.png) { const png = path.resolve(out.replace(/\.svg$/i, '') + '.png'), size = (sheetSvg(readParts(o.parts)).match(/width="(\d+)" height="(\d+)"/) || []).slice(1);
        try { fs.unlinkSync(png); } catch {}
        let r = spawnSync('ffmpeg', ['-y', '-v', 'error', '-i', out, png], { encoding: 'utf8', windowsHide: true });
        if (r.status !== 0) for (const b of [process.env.ODYSSEUS_BROWSER, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'google-chrome', 'chromium'].filter(Boolean)) {
          if (b.includes('/') && !fs.existsSync(b)) continue; r = spawnSync(b, ['--headless=new', '--disable-gpu', `--screenshot=${png}`, `--window-size=${size.join(',')}`, pathToFileURL(path.resolve(out)).href], { encoding: 'utf8', windowsHide: true, timeout: 60000 }); if (fs.existsSync(png)) break; }
        console.log(fs.existsSync(png) ? `Wrote ${png}` : 'No PNG: neither ffmpeg nor a browser could draw the SVG. Open the SVG in a browser and save it; the SVG is the master.'); }
    } else { console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').filter(l => /^\/\/ {2,}/.test(l)).map(l => l.slice(3)).join('\n')); process.exit(1); }
  } catch (e) { if (e instanceof Use) { console.error(e.message); process.exit(1); } throw e; }
}
