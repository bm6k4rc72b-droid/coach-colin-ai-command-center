#!/usr/bin/env node
// A brand file for a shop or business that has none, so every ad, thumbnail and end card uses the same colours, type, voice
// and "avoid" list. Drafted from the trade (scripts/industries.json), then the maker approves or changes it.
//   node scripts/brand.mjs draft <folder> --business "family bakery" [--name "Rosa's Bakery"]   writes <folder>/.agents/brand.md (never over one)
//   node scripts/brand.mjs approve <folder>     the maker's yes: the file's Status becomes approved
//   node scripts/brand.mjs check <folder>       exit 2 with no brand file, or one still a draft (the ad and package stages run it)
// The brand file is the same .agents/brand.md other skills share (parts/start.md, "Read what the maker already wrote down").
// Built from: nextlevelbuilder/ui-ux-pro-max-skill (MIT), the idea of a starting design system by industry; the table is our own.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const TRADES = () => JSON.parse(fs.readFileSync(path.join(here, 'industries.json'), 'utf8')).trades;
export function trade(business) {
  const w = String(business || '').toLowerCase().split(/[^a-z]+/).filter(Boolean), T = TRADES();
  let best = null, score = 0; for (const t of T) { const s = w.filter(x => t.words.split(' ').some(y => y && (x === y || (x.length > 3 && (x.startsWith(y) || y.startsWith(x)))))).length; if (s > score) { best = t; score = s } }
  return { t: best || T.find(t => t.id === 'general'), matched: !!best };
}
const file = d => path.join(d, '.agents', 'brand.md');

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  try {
    const a = process.argv.slice(2), o = {}, pos = [];
    for (let i = 0; i < a.length; i++) if (a[i].startsWith('--')) o[a[i].slice(2)] = a[i + 1] === undefined || a[i + 1].startsWith('--') ? true : a[++i]; else pos.push(a[i]);
    const [cmd, dir] = pos; if (!['draft', 'approve', 'check'].includes(cmd) || !dir) throw Error('node scripts/brand.mjs draft <folder> --business "..." [--name "..."] | approve <folder> | check <folder>');
    const f = file(dir);
    if (cmd === 'check') {
      if (!fs.existsSync(f)) { console.error(`No brand file in ${dir}: draft one before any ad, thumbnail or end card: node scripts/brand.mjs draft ${dir} --business "<what the business does>" --name "<its name>"`); process.exit(2) }
      const t = fs.readFileSync(f, 'utf8'); if (/^Status:\s*draft/im.test(t)) { console.error(`${f} is a draft the maker has not approved yet. Show it, change what they say, then: node scripts/brand.mjs approve ${dir}`); process.exit(2) }
      console.log(`${f}: approved (or written by the maker). Use its colours, type, voice and avoid list in every ad, thumbnail and end card.`); process.exit(0);
    }
    if (cmd === 'approve') { if (!fs.existsSync(f)) throw Error(`no ${f} to approve`); fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(/^Status:\s*draft.*$/im, `Status: approved by the maker ${new Date().toISOString().slice(0, 10)}`)); console.log(`${f} approved.`); process.exit(0) }
    if (fs.existsSync(f)) { console.error(`${f} already exists: the maker's own brand file is used as it is. Change it by hand if they want.`); process.exit(2) }
    if (!o.business || o.business === true) throw Error('say what the business does: --business "family bakery"');
    const { t, matched } = trade(o.business), name = o.name && o.name !== true ? o.name : 'The business', C = t.colours;
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, `# Brand: ${name}

Status: draft from the trade "${t.id}" (brand.mjs), waiting for the maker's yes. Change anything, then: node scripts/brand.mjs approve <folder>
Business: ${o.business}

## Colours
- Base ${C.base}: backgrounds and space
- Ink ${C.ink}: text and line work
- Accent ${C.accent}: one thing per frame, the call to act
- Support ${C.support}: second level, charts, small marks

## Type (free fonts)
- Headings: ${t.headings}
- Text: ${t.text}

## Voice
${t.voice}.

## Avoid: ${t.avoid}.

## Logo and pictures
<!-- The maker's logo file, and three pictures of their real shop, product or work. Real photos beat any generated one. -->
`);
    console.log(`Drafted ${f} from the trade "${t.id}"${matched ? '' : ` (no close match for "${o.business}": the general one; the closest trade may be better, say which)`}. Show it to the maker; on their yes: node scripts/brand.mjs approve ${dir}`);
  } catch (e) { if (e?.code) throw e; throw Error(String(e?.message || e).trim().split(/\r?\n/).map(s => s.replace(/\.$/, '')).join('; ')) }
}
