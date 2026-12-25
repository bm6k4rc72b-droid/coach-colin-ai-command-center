#!/usr/bin/env node
// Load balancing: no agent starts with more to read or fill in than it can hold. A long guide is given as a map of its sections, so an
// agent opens the ones this film needs; a department too big to fill well, or a section too long to open in one go, is refused.
//   node scripts/load.mjs [--check]     every agent: roles, lines to fill, its guide and how it is read; exit 2 when one is over a line
//   agents.mjs brief prints the map for its stage. The lines below are ours, set from the agents as they stand (2026-12-11).
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..');
export const CAP = { whole: 3000, section: 3000, lines: 40, core: 8500 }; // words read whole; words in one section; Done lines on one sheet; words in SKILL.md
const words = t => t.split(/\s+/).filter(Boolean).length;
const ALWAYS = /\bcheck\b|^before you|^the (six|seven|eight) |^(six|seven|eight) rules/i; // read whatever the film is

// the parts of a guide: its ## sections, and the ### ones inside a section that is long itself; headings inside code fences do not count
export function parts(text) {
  const L = text.split(/\r?\n/), heads = []; let fence = false;
  L.forEach((l, i) => { if (/^\s*```/.test(l)) fence = !fence; const m = !fence && /^(##|###) (.*)/.exec(l); if (m) heads.push({ level: m[1].length, title: m[2].trim(), from: i + 1 }); });
  const cut = (list, end) => list.map((h, i) => { const to = (list[i + 1]?.from ?? end + 1) - 1; return { ...h, to, words: words(L.slice(h.from - 1, to).join('\n')) }; });
  return cut(heads.filter(h => h.level === 2), L.length).flatMap(s => {
    const sub = s.words > 1200 ? heads.filter(h => h.level === 3 && h.from > s.from && h.from <= s.to) : [];
    return sub.length < 2 ? [s] : cut([{ ...s, title: s.title + ' (opening)' }, ...sub], s.to);
  });
}
// how an agent reads its stage's guide: whole when short, one stage's part of the lifecycle guide, else the map
export function reading(guide) {
  const g = (/guides\/[\w-]+\.md/.exec(guide) || [])[0], f = g && path.join(root, g); if (!f || !fs.existsSync(f)) return { how: 'whole', words: 0, text: `Read first: ${guide} (in the odysseus skill folder).` };
  const t = fs.readFileSync(f, 'utf8'), n = words(t), P = parts(t), st = /\(stage (\w+)\)/i.exec(guide), one = st && P.find(p => p.title.toLowerCase().startsWith(`stage ${st[1].toLowerCase()}.`));
  if (one) return { how: 'one section', words: one.words, biggest: one.words, text: `Read first: ${g}, lines ${one.from} to ${one.to} only ("${one.title}"; in the odysseus skill folder). The rest belongs to other agents.` };
  if (n <= CAP.whole) return { how: 'whole', words: n, biggest: n, text: `Read first: ${guide} (in the odysseus skill folder).` };
  return { how: 'by section', words: n, biggest: Math.max(...P.map(p => p.words)), text: [`Read first: ${guide} (in the odysseus skill folder), by section: it is ${n.toLocaleString('en-US')} words, so open only the lines this film needs. Always the ones marked *. Come back to the map when a question comes up; the stage's check still holds you to the whole guide.`, ...P.map(p => `- ${ALWAYS.test(p.title) ? '* ' : ''}lines ${p.from}-${p.to}: ${p.title} (${p.words} words)`)].join('\n') };
}
// every agent against the lines above
export function balance() {
  const D = JSON.parse(fs.readFileSync(path.join(here, 'departments.json'), 'utf8')), src = fs.readFileSync(path.join(here, 'project.mjs'), 'utf8');
  const guideOf = k => (new RegExp(`\\['${k}', '[^']*', '(guides/[^']+)'`).exec(src) || [])[1]; // the stage table in project.mjs is the one place guides are named
  const rows = Object.entries(D).filter(([, v]) => Array.isArray(v) && v[0]?.role).map(([k, v]) => { const lines = v.reduce((n, r) => n + (r.tasks || D._tasks).length, 0), g = guideOf(k), r = g ? reading(g) : null;
    const over = [lines > CAP.lines && `${lines} lines to fill (at most ${CAP.lines}: give support roles two tasks, or move a role to a craft)`, r && r.biggest > CAP.section && `a section of ${r.biggest} words in ${g} (at most ${CAP.section}: split it with ### headings)`].filter(Boolean);
    return { k, roles: v.length, lines, guide: g ? (/guides\/[\w-]+\.md/.exec(g) || [g])[0] : '', how: r?.how || '', words: r?.words || 0, over }; });
  const core = words(fs.readFileSync(path.join(root, 'SKILL.md'), 'utf8'));
  return { rows, core, bad: [...rows.filter(r => r.over.length).map(r => `${r.k}: ${r.over.join('; ')}`), ...(core > CAP.core ? [`SKILL.md is ${core} words (at most ${CAP.core}: every chat loads it, so move detail into parts/ or guides/)`] : [])] };
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const b = balance();
  for (const r of b.rows) console.log(`${r.over.length ? 'OVER' : 'ok  '}  ${r.k.padEnd(13)} ${String(r.roles).padStart(2)} roles  ${String(r.lines).padStart(2)} lines  ${r.guide ? `${r.guide}, ${r.how} (${r.words} words)` : 'no guide of its own'}`);
  console.log(`\nSKILL.md: ${b.core} words of ${CAP.core}.\n${b.bad.length ? 'REFUSED, too much for one agent:\n- ' + b.bad.join('\n- ') : `Balanced: no agent fills more than ${CAP.lines} lines, or opens more than ${CAP.section} words in one go.`}`);
  process.exit(b.bad.length ? 2 : 0);
}
