#!/usr/bin/env node
// The slop check for code films: finds the default AI look (guides/no-slop.md) in the CSS and JS of a film.html, kit.js
// or Remotion project before anyone watches a frame.
//   node scripts/slopcheck.mjs <project folder | file> [--json]
// Three tiers, as Hallmark grades a page:
//   FLOOR   never ships (purple-to-blue gradients, emoji, phone or browser mockups): exit 2, no reason lets it through
//   REFLEX  a default the style may truly call for (cream page, near-black on near-black, radial glow, a faint grid, an italic
//           serif word in a heavy sans headline, a word in an orange pill, one easing or one stagger on every entrance):
//           exit 2 unless project.json "slop_ok": { "<id>": "why the style calls for it" }
//   FINISH  notes for the watchdog (soft-shadow rounded cards, a counter that rolls up, a chart line with a dot at its tip)
// agents.mjs gate look and gate edit run it on the project; the frames still get the watchdog's eye (guides/no-slop.md, The check).
// Built from: Nutlope/hallmark (MIT), its sloplint tiers (Floor, Reflex, Finish), rewritten for films instead of web pages.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const hex = h => { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); const n = parseInt(h.slice(0, 6), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255] };
const NAMED = { purple: [128, 0, 128], violet: [238, 130, 238], indigo: [75, 0, 130], blue: [0, 0, 255], navy: [0, 0, 128], royalblue: [65, 105, 225], blueviolet: [138, 43, 226], mediumpurple: [147, 112, 219], beige: [245, 245, 220], ivory: [255, 255, 240], linen: [250, 240, 230], cornsilk: [255, 248, 220], oldlace: [253, 245, 230], black: [0, 0, 0] };
const colours = s => [...s.matchAll(/#[0-9a-f]{3,8}\b|rgba?\(\s*\d+[\s,]+\d+[\s,]+\d+[^)]*\)|\b(purple|violet|indigo|blue|navy|royalblue|blueviolet|mediumpurple|beige|ivory|linen|cornsilk|oldlace|black)\b/gi)].map(m => { const v = m[0].toLowerCase(); if (v.startsWith('#')) return hex(v); if (v.startsWith('rgb')) return v.match(/\d+/g).slice(0, 3).map(Number); return NAMED[v] });
const hsl = ([r, g, b]) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; let h = 0; if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [(h * 60 + 360) % 360, d ? d / (1 - Math.abs(2 * l - 1)) : 0, l] };
const isPurple = c => { const [h, s, l] = hsl(c); return s > .3 && l > .15 && l < .85 && h >= 255 && h <= 310 };
const isBlue = c => { const [h, s, l] = hsl(c); return s > .3 && l > .15 && l < .85 && h >= 200 && h < 255 };
const isCream = c => { const [h, s, l] = hsl(c); return l >= .86 && l < .985 && h >= 30 && h <= 65 && s > .12 };
const isNearBlack = c => hsl(c)[2] < .12;

// [tier, id, what, test(text, files)] — text is all the film's CSS/JS/HTML joined
const TELLS = [
  ['floor', 'purple-blue', 'a purple to blue gradient', t => [...t.matchAll(/(linear|radial|conic)-gradient\(([^;{}]*)\)/gi)].some(m => { const c = colours(m[2]); return c.some(isPurple) && c.some(isBlue) })],
  ['floor', 'emoji', 'emoji in the film', t => /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(t.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, ''))],
  ['floor', 'mockup', 'a phone or browser mockup', t => /class(Name)?=["'][^"']*\b(phone|iphone|browser|device)[-_]?(mock(up)?|frame|chrome)\b/i.test(t)],
  ['reflex', 'cream', 'a cream or beige page', t => [...t.matchAll(/background(-color)?\s*:\s*([^;}]+)/gi)].some(m => { const c = colours(m[2]); return c.length && !/gradient/i.test(m[2]) && c.every(isCream) })],
  ['reflex', 'near-black-cards', 'near-black cards on a near-black page', t => { const bg = [...t.matchAll(/background(-color)?\s*:\s*([^;}]+)/gi)].flatMap(m => colours(m[2])).filter(isNearBlack).map(c => c.join()); return new Set(bg).size >= 2 }],
  ['reflex', 'radial-glow', 'a soft radial glow behind the subject', t => [...t.matchAll(/radial-gradient\(([^;{}]*)\)/gi)].some(m => /transparent|rgba\([^)]*,\s*0?\.\d+\)|#[0-9a-f]{6}[0-7][0-9a-f]\b/i.test(m[1]))],
  ['reflex', 'faint-grid', 'a faint grid behind everything', t => /background(-image)?\s*:[^;]*linear-gradient\([^;]*1px[^;]*linear-gradient\([^;]*1px/i.test(t)],
  ['reflex', 'italic-serif', 'one italic serif word in a heavy sans headline', t => /font-weight\s*:\s*(8|9)00|font-weight\s*:\s*(black|heavy)/i.test(t) && /font-style\s*:\s*italic[^}]*font-family\s*:[^;}]*\bserif\b(?!-)|font-family\s*:[^;}]*[^-]\bserif\b[^}]*font-style\s*:\s*italic/i.test(t.replace(/sans-serif/gi, 'sans'))],
  ['reflex', 'orange-pill', 'a word in an orange or red pill', t => [...t.matchAll(/\{([^}]*border-radius\s*:\s*(999|9999|100)(px|%|em)[^}]*)\}/gi)].some(m => colours(m[1]).some(c => { const [h, s, l] = hsl(c); return s > .5 && l > .3 && l < .7 && (h < 35 || h > 345) }))],
  ['reflex', 'one-easing', 'the same easing on every entrance', t => { const e = [...t.matchAll(/(animation|transition)\s*:[^;}]*?(cubic-bezier\([^)]*\)|ease-in-out|ease-out|ease-in|ease|linear|steps\([^)]*\))/gi)].map(m => m[2].replace(/\s/g, '')).concat([...t.matchAll(/\bease\s*:\s*["'`]([^"'`]+)/g)].map(m => m[1])); return e.length >= 5 && new Set(e).size === 1 }],
  ['reflex', 'one-stagger', 'the same stagger on every list', t => { const s = [...t.matchAll(/stagger\s*:\s*([\d.]+)/g)].map(m => m[1]); return s.length >= 3 && new Set(s).size === 1 }],
  ['finish', 'soft-cards', 'rounded cards with soft drop shadows', t => /\{[^}]*border-radius\s*:\s*(1[2-9]|2\d)px[^}]*box-shadow\s*:[^;]*\b(2\d|3\d|4\d)px/i.test(t)],
  ['finish', 'count-up', 'a counter that rolls up', t => /count[-_]?up|countUp|animateNumber|rollNumber/.test(t)],
  ['finish', 'chart-dot', 'a line chart that draws itself with a dot at its tip', t => /stroke-dashoffset/i.test(t) && /<circle|\.arc\(/i.test(t)],
];
const CODE = /\.(html?|css|js|mjs|jsx|tsx|ts)$/i;
export function check(target) {
  const files = [], st = fs.statSync(target);
  // Odysseus's own pages in a project (progress, storyboard, animatic, brain graph) are not the maker's film
  const OWN = /^(progress|boards|animatic|megamind|playtest)\.html$/i;
  const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (/^(node_modules|\.git|dist|build|out|renders?|frames)$/.test(e.name)) continue; const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (CODE.test(e.name) && !OWN.test(e.name) && fs.statSync(p).size < 3e6) files.push(p) } };
  if (st.isDirectory()) walk(target); else files.push(target);
  const pj = st.isDirectory() ? path.join(target, 'project.json') : path.join(path.dirname(target), 'project.json');
  let ok = {}; try { ok = JSON.parse(fs.readFileSync(pj, 'utf8')).slop_ok || {} } catch {}
  const per = files.map(f => [f, fs.readFileSync(f, 'utf8')]);
  const hits = [];
  for (const [tier, id, what, test] of TELLS) {
    // each file is judged on its own: a folder of many films must not pool their colours into one tell
    const where = per.filter(([, s]) => { try { return test(s) } catch { return false } }).map(([f]) => path.relative(st.isDirectory() ? target : path.dirname(target), f));
    if (!where.length) continue;
    hits.push({ tier, id, what, where, allowed: tier === 'reflex' && ok[id] ? String(ok[id]) : null });
  }
  return { files: files.length, hits };
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  try {
    const a = process.argv.slice(2), t = a.find(x => !x.startsWith('--'));
    if (!t || !fs.existsSync(t)) throw Error('node scripts/slopcheck.mjs <project folder | film file> [--json]');
    const r = check(t);
    if (a.includes('--json')) { console.log(JSON.stringify(r, null, 2)); process.exit(r.hits.some(h => h.tier === 'floor' || (h.tier === 'reflex' && !h.allowed)) ? 2 : 0) }
    if (!r.files) { console.log(`No code film files in ${t} (html, css, js, jsx, tsx): nothing for the slop check to read.`); process.exit(0) }
    const stop = r.hits.filter(h => h.tier === 'floor' || (h.tier === 'reflex' && !h.allowed));
    const line = h => `  ${h.tier.toUpperCase()} ${h.what}${h.where.length ? ' (' + h.where.slice(0, 4).join(', ') + ')' : ''}${h.allowed ? `\n    allowed: ${h.allowed}` : ''}`;
    console.log([`${r.files} files read: ${r.hits.length ? r.hits.length + ' tell(s)' : 'no tells found'}`, ...r.hits.map(line),
      stop.length ? `Fix before handing in (guides/no-slop.md). A REFLEX tell the style truly calls for passes with a reason in project.json: "slop_ok": { "${stop.find(h => h.tier === 'reflex')?.id || 'cream'}": "why the style calls for it" }. A FLOOR tell never passes.` : r.hits.length ? 'Nothing blocks the hand-in; the watchdog reads the FINISH notes on the frames.' : 'The frames still get the watchdog\'s eye: this reads code, not pictures.'].join('\n'));
    process.exit(stop.length ? 2 : 0);
  } catch (e) { if (e?.code) throw e; throw Error(String(e?.message || e).trim().split(/\r?\n/).map(s => s.replace(/\.$/, '')).join('; ')) }
}
