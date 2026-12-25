#!/usr/bin/env node
// Test screening: show the finished cut to 3-5 fresh viewers before publishing, and read where they drifted. See guides/screening.md.
//   node scripts/screen.mjs --sheet screening.md [--seconds 45] [--script script.txt]
//   node scripts/screen.mjs --read screening.md [--script script.txt] [--promise "what the video promises"]   exit 0 passes, 2 has things to fix
import './oops.js'; // plain-English errors
import fs from 'node:fs';

const argv = process.argv.slice(2), o = {};
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[++i];
const sec = s => { const m = String(s).match(/(\d+):(\d{1,2}(?:\.\d+)?)/); return m ? +m[1] * 60 + +m[2] : /^\d+(\.\d+)?$/.test(String(s).trim()) ? +s : null; };
const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// the board script's [0:12] times and its HEAR lines, so a second can be turned into the line on screen
function lines(file) {
  if (!file || !fs.existsSync(file)) return [];
  const out = []; let cur = null;
  for (const l of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const t = l.match(/^\s*\[(\d+:\d{2}(?:\.\d+)?)\]/); if (t) { cur = { at: sec(t[1]), text: l.replace(/^\s*\[[^\]]+\]\s*/, '').trim() }; out.push(cur); }
    const h = l.match(/HEAR:\s*(.*)/i); if (h && cur) cur.text = h[1].trim();
  }
  return out.sort((a, b) => a.at - b.at);
}
const lineAt = (L, s) => { let r = null; for (const x of L) if (x.at <= s) r = x; return r; };
const words = s => new Set(String(s).toLowerCase().match(/[a-z0-9']{4,}/g) || []);

if (o.sheet) {
  const f = o.sheet === true ? 'screening.md' : o.sheet; if (fs.existsSync(f)) { console.error(`${f} already exists.`); process.exit(1); }
  const L = lines(o.script), n = +(o.seconds || 0);
  const marks = L.length ? L.map(x => `| ${fmt(x.at)} | ${x.text.slice(0, 70)} |`).join('\n') : '';
  fs.writeFileSync(f, `# Test screening${n ? ` (${n} s)` : ''}

How to run it (guides/screening.md): 3 to 5 people like your viewer, who have not seen it. Play it on a phone. Say nothing first.
Watch their face and write the second they look away, frown, smile or lean in. Don't explain. Then ask, in this order, and write their words:
1. What was it about, in one sentence?
2. Was there a moment you got bored or lost? Where?
3. What was confusing?
4. What will you remember tomorrow?
5. Would you send it to someone? Who?

## Viewers

<!-- Times as 0:12 or 12. Several times: 0:12, 0:31. Leave a cell empty if nothing happened. -->
| Viewer | Drifted at | Confused at | One-sentence summary | Remember | Would share |
|---|---|---|---|---|---|

## Decided

<!-- What you changed after reading it, and what you chose to keep. -->
${marks ? `\n## The script by time\n\n| At | Line |\n|---|---|\n${marks}\n` : ''}`);
  console.log(`wrote ${f}: fill one row per viewer, then screen.mjs --read ${f}${o.script ? ' --script ' + o.script : ''}`);
} else if (o.read) {
  if (!fs.existsSync(o.read)) { console.error(`No ${o.read}. Start one: screen.mjs --sheet ${o.read}`); process.exit(1); }
  const t = fs.readFileSync(o.read, 'utf8'), i = t.indexOf('| Viewer'), block = i < 0 ? '' : t.slice(i).split(/\n## /)[0];
  const V = block.split(/\r?\n/).filter(l => /^\|/.test(l) && !/^\|\s*-/.test(l)).slice(1).map(l => l.split('|').slice(1, -1).map(c => c.trim())).filter(r => r[0] && r.slice(1).some(c => c)); // a numbered row nobody filled in is not a viewer
  const L = lines(o.script), fix = [];
  console.log(`${V.length} viewer${V.length === 1 ? '' : 's'}`);
  if (V.length < 3) fix.push(`only ${V.length} viewer${V.length === 1 ? '' : 's'}: show it to at least 3 before trusting a pattern`);
  for (const [col, what] of [[1, 'drifted'], [2, 'were confused']]) {
    const hits = V.flatMap((r, vi) => String(r[col] || '').split(/[,;]/).map(sec).filter(x => x !== null).map(s => ({ s, vi })));
    const used = new Set();
    for (const h of hits.sort((a, b) => a.s - b.s)) {
      if (used.has(h)) continue;
      const near = hits.filter(x => !used.has(x) && x.s >= h.s && x.s - h.s <= 3), who = new Set(near.map(x => x.vi));
      if (who.size >= 2) { near.forEach(x => used.add(x)); const ln = lineAt(L, h.s); fix.push(`${who.size} viewers ${what} at ${fmt(h.s)}${ln ? `: "${ln.text.slice(0, 80)}"` : ''}${h.s <= 3 && col === 1 ? ' (the hook: show the payoff picture first)' : col === 2 ? ' (one idea too many, or a word they do not know)' : ' (no change on screen: cut it or add a rehook)'}`); }
    }
  }
  if (o.promise) {
    const P = words(o.promise), match = V.filter(r => [...words(r[3] || '')].some(w => P.has(w))).length;
    console.log(`Summary matches the promise: ${match} of ${V.length}`);
    if (V.length && match < Math.ceil(V.length / 2)) fix.push(`only ${match} of ${V.length} summed it up as "${o.promise}": say the promise in the first line and the last`);
  }
  const yes = V.filter(r => /^(y|yes)/i.test(r[5] || '')).length;
  console.log(`Would share: ${yes} of ${V.length}`);
  if (V.length && yes < V.length / 2) fix.push(`fewer than half would share it: end on the surprise, not an explanation`);
  for (const f of fix) console.log('  FIX  ' + f);
  console.log(fix.length ? 'Change what two or more agree on; note under "Decided" what you kept and why.' : 'Passes: no moment lost two viewers, and the point landed.');
  process.exit(fix.length ? 2 : 0);
} else {
  console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').filter(l => l.startsWith('//')).map(l => l.slice(3)).join('\n'));
}
