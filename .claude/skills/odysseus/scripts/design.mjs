#!/usr/bin/env node
// The project's design system and the way designs are made from it: thumbnails, ads, pages, cards and on-screen text.
// design.md is written once at the look stage and read by every later stage that makes a page, card, caption or thumbnail.
// Ideas from superdesigndev/superdesign-skill (MIT) and superdesign-prompts (CC0 prompt content), in our own words; see guides/design.md.
//   node scripts/design.mjs init <project> [--display "Fraunces 600"] [--body "Inter 400"] [--context "..."]   writes design.md once (palette from the project's look)
//   node scripts/design.mjs check <project>        refuses (exit 2) design.md with no hex palette, a font with no free substitute, an Arial fallback, the
//                                                  default framework look, spacing off the 4/8 px grid, no hairline, or motion that is not duration + easing + property;
//                                                  and a replica that was not rebuilt exactly before it was changed
//   node scripts/design.mjs motion "700ms cubic-bezier(0.16,1,0.3,1) clip-path"   reads one motion token and prints its CSS
//   node scripts/design.mjs vary <project> --for thumbnail|page|ad|card|caption --directions "dark editorial, brutalist, minimal"   2 or 3 versions, each from a one-line direction
//   node scripts/design.mjs pick <project> <number>   the maker's pick: refine that version in place
//   node scripts/design.mjs replicate <project> --of <file or link> --ask "what to change"   rebuild it exactly first, then change only what was asked
//   node scripts/design.mjs test
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2), o = {}, pos = [];
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[++i]; else pos.push(argv[i]);
const [cmd, ...rest] = pos, str = k => (o[k] && o[k] !== true ? String(o[k]) : '');
const die = (m, code = 1) => { console.error(m); process.exit(code); };
const rd = (d, f) => { try { return fs.readFileSync(path.join(d, f), 'utf8'); } catch { return ''; } };

// ---- motion tokens: duration, easing curve, property ("700ms cubic-bezier(0.16,1,0.3,1) clip-path"), never "smooth" or "subtle"
const EASE = /^(linear|ease|ease-in|ease-out|ease-in-out|step-start|step-end|steps\(\d+(,\s*(start|end|jump-\w+))?\)|cubic-bezier\(\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*\))$/;
export function motion(t) {
  const m = String(t).trim().match(/^(\d+(?:\.\d+)?)(ms|s)\s+((?:cubic-bezier|steps)\([^)]*\)|[a-z-]+)\s+([a-z-]+(?:\s*,\s*[a-z-]+)*)(?:\s+(\d+(?:\.\d+)?)(ms|s)(?:\s+delay)?)?$/i);
  if (!m) throw new Error(`"${t}" is not a motion token: write duration, easing curve, property, such as 700ms cubic-bezier(0.16,1,0.3,1) clip-path`);
  const ms = +m[1] * (m[2] === 's' ? 1000 : 1), e = m[3].toLowerCase(), q = e.match(EASE);
  if (!q) throw new Error(`"${m[3]}" is not an easing curve: linear, ease-out, ease-in-out, steps(4) or cubic-bezier(x1,y1,x2,y2)`);
  if (q[4] !== undefined && [q[4], q[6]].some(x => +x < 0 || +x > 1)) throw new Error(`cubic-bezier x values must be 0 to 1 in "${m[3]}"`);
  if (ms < 1 || ms > 10000) throw new Error(`${ms} ms is not a usable duration`);
  const props = m[4].split(/\s*,\s*/), delay = m[5] ? +m[5] * (m[6] === 's' ? 1000 : 1) : 0;
  return { ms, ease: e, props, delay, css: `transition: ${props.map(p => `${p} ${ms}ms ${e}${delay ? ` ${delay}ms` : ''}`).join(', ')};` };
}

// ---- design.md: sections of "- key: value" lines
export function parse(t) { const S = {}; let cur = null; for (const l of String(t).split(/\r?\n/)) { const h = l.match(/^##\s+(.+?)\s*$/); if (h) { cur = h[1].toLowerCase(); S[cur] = []; continue; } const m = cur && l.match(/^\s*-\s*([^:]+):\s*(.*)$/); if (m) S[cur].push([m[1].trim().toLowerCase(), m[2].trim()]); } return S; }
const sec = (S, w) => S[Object.keys(S).find(k => k.startsWith(w))] || null;
// the default framework look: Tailwind indigo and violet, the Bootstrap blue, shadcn as a named look
const DEFAULT_HEX = ['#6366f1', '#4f46e5', '#4338ca', '#818cf8', '#8b5cf6', '#7c3aed', '#a855f7', '#0d6efd'];
const VAGUE = /\b(smooth|subtle|snappy|gentle|nice|elegant|fluid|slick|silky)\b/i, FALLBACK = /^\s*(arial|helvetica|helvetica neue|times new roman|times|system-ui|sans-serif|serif|monospace|-apple-system)\s*$/i;
export function check(t) {
  const S = parse(t), bad = [], hex = s => s.match(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/gi) || [];
  if (/<[^>\n]*>|\bTODO\b|#_{3,}/.test(t)) bad.push('blanks left: fill every <...> and #______ (a real value, or delete the line)');
  const ctx = sec(S, 'product'); if (!ctx || ctx.filter(([, v]) => v).length < 2) bad.push('Product context: what it is and who it is for, at least two lines');
  const pal = sec(S, 'palette') || []; if (pal.length < 3) bad.push('Palette: at least three colours, each a role and a hex (background, text, accent)');
  for (const [k, v] of pal) if (!hex(v).length) bad.push(`Palette ${k}: no hex value`);
  const all = hex(t).map(x => x.toLowerCase()); for (const h of DEFAULT_HEX) if (all.includes(h)) bad.push(`${h} is the default framework look (indigo, violet or the stock blue): take the accent from the look's palette`);
  if (/\bshadcn\b|default tailwind|stock bootstrap/i.test(t)) bad.push('a stock component kit as the look (shadcn, default Tailwind, Bootstrap): name the look in the project\'s own words');
  const ty = sec(S, 'type') || [];
  for (const role of ['display', 'body']) {
    const v = (ty.find(([k]) => k === role) || [])[1]; if (!v) { bad.push(`Type: no ${role} font line`); continue; }
    const name = v.split(/[,(]/)[0].trim(), sub = (v.match(/substitute:\s*([^)]+)/i) || [])[1] || '';
    if (!/\b[1-9]00\b/.test(v)) bad.push(`Type ${role}: a weight (100 to 900)`);
    if (!/tracking\s+-?[\d.]+(em|px)?|tracking\s+0\b/i.test(v)) bad.push(`Type ${role}: tracking (letter spacing, such as -0.02em or 0)`);
    if (!/leading\s+[\d.]+/i.test(v)) bad.push(`Type ${role}: leading (line height, such as 1.1)`);
    if (FALLBACK.test(name)) bad.push(`Type ${role}: "${name}" is the fallback everyone gets; pick a font with character`);
    if (!sub.trim()) bad.push(`Type ${role}: name a free substitute (substitute: <a free font>), so nothing falls back to Arial without anyone choosing it`);
    else if (sub.split(',').some(x => FALLBACK.test(x))) bad.push(`Type ${role}: the substitute "${sub.trim()}" is a silent fallback; name a real free font`);
  }
  const sp = sec(S, 'spacing') || [], nums = sp.flatMap(([, v]) => (v.match(/\d+(\.\d+)?/g) || []).map(Number));
  if (nums.length < 4) bad.push('Spacing: a scale of at least four steps on the 4/8 px grid (4 8 16 24 32 48)');
  for (const n of nums) if (n % 4) bad.push(`Spacing: ${n} px is off the 4/8 px grid`);
  if (!(sec(S, 'radi') || []).some(([, v]) => /\d+(\.\d+)?\s*px|\b0\b/.test(v))) bad.push('Radii: at least one radius in px (0 is a choice)');
  if (!(sec(S, 'border') || []).some(([, v]) => /\b(0\.5|1)px\b/.test(v))) bad.push('Borders: a hairline, 1px or 0.5px');
  const mo = sec(S, 'motion') || []; if (!mo.length) bad.push('Motion: at least one token (duration, easing curve, property)');
  for (const [k, v] of mo) { try { motion(v); } catch (e) { bad.push(`Motion ${k}: ${VAGUE.test(v) ? `"${v.match(VAGUE)[0]}" is a vague word; ` : ''}${e.message}`); } }
  return bad;
}

// ---- init: a design.md to fill, with the palette from the project's look when the library has one
const lum = h => { const n = parseInt(h, 16), r = n >> 16 & 255, g = n >> 8 & 255, b = n & 255; return .2126 * r + .7152 * g + .0722 * b; };
const sat = h => { const n = parseInt(h, 16), c = [n >> 16 & 255, n >> 8 & 255, n & 255]; return Math.max(...c) - Math.min(...c); };
const mix = (a, b, t) => { const A = parseInt(a, 16), B = parseInt(b, 16); return [16, 8, 0].map(s => Math.round((A >> s & 255) * (1 - t) + (B >> s & 255) * t).toString(16).padStart(2, '0')).join(''); };
export function paletteOf(slug) {
  let P; try { P = JSON.parse(fs.readFileSync(path.join(here, 'palettes.json'), 'utf8'))[slug]; } catch { return null; }
  if (!P || typeof P[0] !== 'string') return null; const cs = P[0].match(/.{6}/g) || []; if (cs.length < 3) return null;
  const byL = [...cs].sort((a, b) => lum(b) - lum(a)), bg = byL[0], text = byL[byL.length - 1], acc = [...cs].filter(c => c !== bg && c !== text).sort((a, b) => sat(b) - sat(a))[0] || byL[1];
  return { background: bg, surface: byL[1] === acc ? mix(bg, text, 0.05) : byL[1], text, muted: mix(text, bg, 0.45), accent: acc, line: mix(bg, text, 0.15) };
}
export function draft({ title, what, who, look, display, body }) {
  const P = look && paletteOf(look), H = k => P ? '#' + P[k].toUpperCase() : '#______';
  const font = (v, lead) => v ? `${v}, tracking ${lead < 1.3 ? '-0.02em' : '0'}, leading ${lead} (substitute: <a free font, or the same name if it is free>)` : `<font name> <weight 100 to 900>, tracking ${lead < 1.3 ? '-0.02em' : '0'}, leading ${lead} (substitute: <a free font>)`;
  return `# Design system: ${title}

Written once at the look stage (design.mjs init) and read by every stage that makes a page, card, caption or thumbnail. Change it here, never in one piece. \`design.mjs check\` must pass. See guides/design.md.

## Product context
- What: ${what || '<what it is, in one sentence>'}
- For: ${who || '<who it is for>'}
- Feeling: <the one feeling a glance should leave>
- Look: ${look || '<the library style slug>'}

## Palette
- background: ${H('background')}
- surface: ${H('surface')}
- text: ${H('text')}
- muted: ${H('muted')}
- accent: ${H('accent')}
- line: ${H('line')} (hairlines)

## Type
- display: ${font(display, 1.05)}
- body: ${font(body, 1.5)}

## Spacing (4/8 px grid)
- scale: 4 8 12 16 24 32 48 64 96

## Radii
- small: 2px
- card: 4px

## Borders
- hairline: 1px solid line

## Motion
- enter: 700ms cubic-bezier(0.16,1,0.3,1) clip-path
- hover: 160ms ease-out color
- exit: 240ms cubic-bezier(0.7,0,0.84,0) opacity
`;
}
const projOf = d => { d = path.resolve(d || '.'); if (!fs.existsSync(path.join(d, 'project.json'))) die(`No project.json in ${d}: run it on a project folder.`); return d; };
const field = (t, k) => (t.match(new RegExp('^[-*\\s]*\\**' + k + '\\**:?\\**[ \\t]*(.+)$', 'im')) || [])[1]?.replace(/<!--[\s\S]*?-->/g, '').trim() || '';

// ---- variations by direction: 2 or 3, each a one-line direction, never a hand-picked colour
export function directions(s) {
  const ds = String(s || '').split(/\s*[,;|]\s*/).map(x => x.trim()).filter(Boolean);
  if (ds.length < 2 || ds.length > 3) throw new Error('give 2 or 3 directions, such as "dark editorial, brutalist, minimal"');
  for (const d of ds) { if (/#[0-9a-f]{3,6}\b|\b(red|blue|green|yellow|orange|purple|violet|pink|teal|gold|colou?rs?)\b/i.test(d)) throw new Error(`"${d}" picks a colour: a direction is a world (dark editorial, brutalist, minimal, archival print); the colours come from design.md`); if (d.split(/\s+/).length > 8) throw new Error(`"${d}" is longer than one line of eight words`); }
  return ds;
}
const REPL = 'design/replicate.md';
export function replicaOpen(d) { const t = rd(d, REPL); if (!t) return null; const m = t.match(/^- Rebuilt exactly:\s*(.*)$/m), v = (m?.[1] || '').trim(); if (!/^yes\b/i.test(v)) return 'it is not rebuilt exactly yet: rebuild the original first, put the copy beside it, then write "- Rebuilt exactly: yes, <the side-by-side picture>"'; const f = (v.match(/yes\W+(\S+)/i) || [])[1]; return f && fs.existsSync(path.resolve(d, f)) ? null : `the side-by-side picture named on "Rebuilt exactly" (${f || 'none'}) is not in the folder`; }

if (cmd === 'test') {
  const ok = (c, m) => { if (!c) die('FAIL ' + m); }, throws = (f, rx) => { try { f(); return false; } catch (e) { return rx.test(e.message); } };
  ok(motion('700ms cubic-bezier(0.16,1,0.3,1) clip-path').css === 'transition: clip-path 700ms cubic-bezier(0.16,1,0.3,1);' && motion('0.2s ease-out opacity, transform').props.length === 2, 'motion tokens read');
  ok(throws(() => motion('smooth fade'), /not a motion token/) && throws(() => motion('300ms bouncy opacity'), /not an easing/) && throws(() => motion('300ms cubic-bezier(1.4,0,0.2,1) opacity'), /0 to 1/), 'vague or broken motion is refused');
  const good = draft({ title: 'T', what: 'a page for a film', who: 'history fans', look: 'x', display: 'Fraunces 600', body: 'Inter 400' }).replace(/#______/g, () => '#1A1A1A').replace(/<[^>]+>/g, 'Fraunces').replace('Feeling: Fraunces', 'Feeling: awe');
  ok(check(good).length === 0, 'a filled design.md passes: ' + check(good).join('; '));
  ok(check(draft({ title: 'T' })).some(x => /blanks/.test(x)), 'blanks are refused');
  ok(check(good.replace('#1A1A1A', '#6366F1')).some(x => /default framework/.test(x)), 'Tailwind indigo is refused');
  ok(check(good.replace(/display: .*/, 'display: Arial 700, tracking 0, leading 1.1')).some(x => /fallback everyone gets|free substitute/.test(x)), 'Arial with no substitute is refused');
  ok(check(good.replace('4 8 12 16', '4 8 10 16')).some(x => /10 px is off/.test(x)), 'spacing off the grid is refused');
  ok(check(good.replace(/- enter: .*/, '- enter: smooth and subtle')).some(x => /vague word/.test(x)), 'vague motion is refused');
  ok(check(good.replace('1px solid', '2px solid')).some(x => /hairline/.test(x)), 'a hairline is needed');
  ok(directions('dark editorial, brutalist, minimal').length === 3 && throws(() => directions('red one, blue one'), /picks a colour/) && throws(() => directions('minimal'), /2 or 3/), 'directions, not colours');
  const p = paletteOf(Object.keys(JSON.parse(fs.readFileSync(path.join(here, 'palettes.json'), 'utf8')))[0]); ok(p && /^[0-9a-f]{6}$/i.test(p.accent) && lum(p.background) >= lum(p.text), 'a palette comes from the look');
  const t = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'design-')); fs.mkdirSync(path.join(t, 'design'));
  fs.writeFileSync(path.join(t, REPL), '- Rebuilt exactly: (no)\n'); ok(/not rebuilt/.test(replicaOpen(t)), 'a replica must be rebuilt first');
  fs.writeFileSync(path.join(t, REPL), '- Rebuilt exactly: yes, design/side.jpg\n'); ok(/not in the folder/.test(replicaOpen(t)), 'the side-by-side must exist');
  fs.writeFileSync(path.join(t, 'design', 'side.jpg'), 'x'); ok(replicaOpen(t) === null, 'rebuilt with its side-by-side passes');
  fs.rmSync(t, { recursive: true, force: true });
  console.log('design self-test: ok'); process.exit(0);
}
if (cmd === 'motion') { try { const m = motion(rest.join(' ') || die('design.mjs motion "700ms cubic-bezier(0.16,1,0.3,1) clip-path"')); console.log(m.css); } catch (e) { die(e.message, 2); } process.exit(0); }
if (cmd === 'init') {
  const d = projOf(rest[0]), f = path.join(d, 'design.md'); if (fs.existsSync(f)) die(`${f} is already there: edit it (it is written once), then design.mjs check.`);
  const p = JSON.parse(rd(d, 'project.json')), b = rd(d, 'brief.md'), look = (p.picks || {}).look || field(b, 'Look').split(/\s/)[0];
  fs.writeFileSync(f, draft({ title: p.title || path.basename(d), what: str('context') || field(b, 'The idea in one sentence'), who: field(b, 'Who'), look, display: str('display'), body: str('body') }));
  const n = check(fs.readFileSync(f, 'utf8')).length;
  console.log(`Wrote ${f}${paletteOf(look) ? ` with the palette of ${look}` : ''}. Fix the ${n} open point(s) (fonts with a free substitute each, the feeling${paletteOf(look) ? '' : ', the palette in hex'}), then: node scripts/design.mjs check "${d}"`); process.exit(0);
}
if (cmd === 'check') {
  const d = path.resolve(rest[0] || '.'), f = fs.statSync(d).isDirectory() ? path.join(d, 'design.md') : d, dir = fs.statSync(d).isDirectory() ? d : path.dirname(d);
  if (!fs.existsSync(f)) die(`No design.md in ${dir}: node scripts/design.mjs init "${dir}" writes one.`, 2);
  const bad = check(fs.readFileSync(f, 'utf8')), rep = replicaOpen(dir); if (rep) bad.push('Replicate before change: ' + rep);
  console.log(bad.length ? bad.map(x => 'FIX   ' + x).join('\n') : `ok    ${f}: palette, type with free substitutes, 4/8 px spacing, radii, hairline and motion tokens`); process.exit(bad.length ? 2 : 0);
}
if (cmd === 'vary') {
  const d = projOf(rest[0]), what = str('for') || die('--for thumbnail|page|ad|card|caption'); if (!fs.existsSync(path.join(d, 'design.md'))) die(`Write design.md first: node scripts/design.mjs init "${d}"`, 2);
  let ds; try { ds = directions(str('directions')); } catch (e) { die(e.message, 2); }
  const L = [`# Variations: ${what}`, '', `Each version is built from design.md (palette, fonts, spacing, radii, hairlines, motion) and differs only by its direction: the direction decides layout, scale, density, texture and which palette role leads. No colour outside design.md. Show all ${ds.length} at the size they are seen (a thumbnail at phone size); the maker picks one, then that one is refined in place.`, ''];
  ds.forEach((x, i) => { fs.mkdirSync(path.join(d, 'design', `v${i + 1}`), { recursive: true }); L.push(`## v${i + 1}: ${x}`, '', `- Direction: ${x}`, `- Folder: design/v${i + 1}/`, '- Made: (no)', ''); });
  fs.mkdirSync(path.join(d, 'design'), { recursive: true }); fs.writeFileSync(path.join(d, 'design', 'variations.md'), L.join('\n'));
  const p = JSON.parse(rd(d, 'project.json')); p.design = { for: what, directions: ds }; fs.writeFileSync(path.join(d, 'project.json'), JSON.stringify(p, null, 2) + '\n');
  console.log(`Wrote design/variations.md: ${ds.map((x, i) => `v${i + 1} ${x}`).join(', ')}. Make each in its folder from design.md, show them together, and record the maker's pick: node scripts/design.mjs pick "${d}" <number>`); process.exit(0);
}
if (cmd === 'pick') {
  const d = projOf(rest[0]), n = +rest[1], p = JSON.parse(rd(d, 'project.json')); if (!p.design?.directions) die('No variations yet: design.mjs vary first.'); if (!(n >= 1 && n <= p.design.directions.length)) die(`Pick 1 to ${p.design.directions.length}.`);
  p.design.pick = n; fs.writeFileSync(path.join(d, 'project.json'), JSON.stringify(p, null, 2) + '\n');
  console.log(`Picked v${n} (${p.design.directions[n - 1]}). Refine it in place, in design/v${n}/: change only what the maker names, one note at a time; the other versions stay as they are. Tell the brain: node scripts/brain.mjs note loved "${p.design.for}: ${p.design.directions[n - 1]}"`); process.exit(0);
}
if (cmd === 'replicate') {
  const d = projOf(rest[0]), of = str('of') || die('--of <the file or link of the existing page or thumbnail>'), ask = str('ask') || die('--ask "the change the maker asked for"');
  fs.mkdirSync(path.join(d, 'design', 'replica'), { recursive: true });
  fs.writeFileSync(path.join(d, REPL), `# Replicate before change\n\nSource: ${of}\nAsked: ${ask}\n\n1. Rebuild it exactly in design/replica/: the same size, every word as written, the same fonts (or a named free substitute for each), colours sampled in hex, spacing and radii measured. Put the copy beside the original (one picture, side by side) and look for any difference.\n- Rebuilt exactly: (no)\n\n2. Then change only what was asked: ${ask}. Everything else stays as it was.\n- Changed only what was asked: (no)\n`);
  console.log(`Wrote ${REPL}. Rebuild the original exactly first; design.mjs check refuses until "Rebuilt exactly: yes, <side-by-side picture>" names a picture in the folder.`); process.exit(0);
}
console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').filter(l => /^\/\/   (node|  )/.test(l)).map(l => l.slice(3)).join('\n'));
