// The signature shot library (shots.json): look a shot up by name or alias, and read the ones a shot plan names.
// A SHOT line names one with "sig: <name>", e.g. SHOT: MCU, eye level, 24mm to 70mm, sig: dolly-zoom
import fs from 'node:fs';
export const SHOTS = Object.fromEntries(Object.entries(JSON.parse(fs.readFileSync(new URL('./shots.json', import.meta.url), 'utf8'))).filter(([k]) => !k.startsWith('_')));
const norm = s => String(s).toLowerCase().trim().replace(/['’]/g, '').replace(/[\s_]+/g, '-');
export const findShot = name => { const n = norm(name); if (SHOTS[n]) return n; return Object.keys(SHOTS).find(k => (SHOTS[k].aka || []).map(norm).includes(n)) || null; };
// every "sig: name" in a plan, in order: { n (shot number from 1, by SHOT line), name (as written), key (library name or null) }
export function plannedShots(text) {
  const out = []; let n = 0;
  for (const line of String(text).split(/\r?\n/)) {
    if (/\bSHOT:/i.test(line)) n++;
    for (const m of line.matchAll(/\bsig(?:nature)?:\s*([a-z0-9][a-z0-9' _.-]*?)(?=\s*(?:[,;|)\]]|$|\b(?:SEE|HEAR|TEXT|SOUND|CUT|SHOT):))/gi)) out.push({ n, name: m[1].trim(), key: findShot(m[1]) });
  }
  return out;
}
// the part one department takes from each planned signature shot (agents.mjs briefs)
export function partsFor(text, dept) {
  const seen = new Set(), L = [];
  for (const p of plannedShots(text)) {
    if (!p.key || seen.has(p.key)) continue; seen.add(p.key);
    const e = SHOTS[p.key], mine = (e.dept || {})[dept];
    if (dept === 'make') L.push(`- ${p.key} (shot ${p.n}): ${['blender', 'code', 'ffmpeg', 'ai', 'real'].filter(k => e[k] && e[k] !== '-').map(k => `${k}: ${e[k]}`).join(' | ')}${e.fps && e.fps !== '-' ? ' | fps and blur: ' + e.fps : ''}. Reject if: ${e.reject}`);
    else if (mine) L.push(`- ${p.key} (shot ${p.n}): ${mine}${dept === 'light' && e.light && e.light !== '-' ? ' Light: ' + e.light : ''}${dept === 'vfx' && e.vfx ? ' ' + e.vfx : ''} Reject if: ${e.reject}`);
  }
  return L;
}
