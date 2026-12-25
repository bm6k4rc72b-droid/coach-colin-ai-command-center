#!/usr/bin/env node
// Research and fact-checking. See guides/research.md.
//   node scripts/facts.mjs --sheet "the Great Molasses Flood" facts.md    a blank fact sheet to fill in
//   node scripts/facts.mjs --check facts.md                             every claim has two independent sources, a primary one where it counts, no weak sources
//   node scripts/facts.mjs --script script.txt --facts facts.md         every number, year, name and quote in the script is on the fact sheet
//        --script also takes the captions (.srt, .vtt, .ass) or a voiceover text: only the words said or shown are checked, not the timings
//   node scripts/facts.mjs --cite facts.md                              on-screen source lines and a description source list
// Fact sheet: a markdown table whose first column is the claim, then sources (URLs or "Author, Title, Year"), then kind and notes:
//   | Claim | Source 1 | Source 2 | Kind | Note |
//   | 21 people died | https://www.boston.gov/... | Puleo, Dark Tide, 2003 | primary | death records |
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';

const argv = process.argv.slice(2), o = {}, pos = [];
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[++i]; else pos.push(argv[i]);

// ---- source judgement
const WEAK = [[/chat\.openai|chatgpt|gemini\.google|claude\.ai|perplexity|copilot\.microsoft|\bai answer\b|\bchatbot\b|\bchatgpt\b/i, 'a chatbot is not a source; find where it got the fact'], [/tiktok\.com|instagram\.com|facebook\.com|x\.com\/|twitter\.com|reddit\.com|quora\.com|pinterest\./i, 'social media: find the original'], [/youtube\.com|youtu\.be/i, 'a video: cite what the video cites, unless the video itself is the primary record'], [/medium\.com|substack\.com|blogspot|wordpress\.com/i, 'a blog: fine for leads, weak as proof'], [/listverse|ranker\.com|boredpanda|buzzfeed|thefactsite|factretriever|mentalfloss\.com\/list/i, 'a list site: they copy each other; find the original'], [/\bunknown\b|\bsomewhere\b|\bi read\b|\bi heard\b|\bcommon knowledge\b|\beveryone knows\b/i, 'not a source']];
const START = [[/wikipedia\.org/i, 'Wikipedia is a starting point: cite the source in its footnote']];
const PRIMARY = /\.gov\b|\.gov\.|\.mil\b|\.edu\b|\.ac\.[a-z]{2}\b|doi\.org|pubmed|ncbi\.nlm|arxiv\.org|nature\.com|science\.org|sciencedirect|springer|wiley|jstor|archive\.org|nationalarchives|loc\.gov|britishnewspaperarchive|newspapers\.com|census|statistic|who\.int|un\.org|worldbank|oecd|imf\.org|europa\.eu|ons\.gov|data\.|court|patent/i;
const isSource = s => s && s.trim() && !/^(-|—|n\/?a|none|tbd|todo|\?)$/i.test(s.trim());
const domain = s => { const m = s.match(/https?:\/\/(?:www\.)?([^/\s)]+)/i); if (m) return m[1].toLowerCase().split('.').slice(-2).join('.'); return s.trim().toLowerCase().split(/[,.]/)[0].trim(); };

function readSheet(f) {
  if (!fs.existsSync(f)) { console.error('No file ' + f); process.exit(1); }
  const rows = [];
  let head = null;
  for (const line of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
    if (!/^\s*\|/.test(line)) { head = null; continue; }
    const cells = line.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
    if (cells.every(c => /^:?-{2,}:?$/.test(c) || c === '')) continue;
    if (!head) { head = cells.map(c => c.toLowerCase()); if (!head.some(h => /claim|fact/.test(h))) head = ['skip']; continue; }
    if (head[0] === 'skip') continue;
    const get = re => { const i = head.findIndex(h => re.test(h)); return i >= 0 ? cells[i] || '' : ''; };
    const srcCols = head.map((h, i) => /source|ref|link|cite/.test(h) ? i : -1).filter(i => i >= 0);
    const claim = cells[head.findIndex(h => /claim|fact/.test(h))] ?? cells[0];
    if (!claim || /^e\.g\./i.test(claim)) continue;
    rows.push({ claim, sources: srcCols.map(i => cells[i] || '').flatMap(s => s.split(/\s*;\s*/)).filter(isSource), kind: get(/kind|type|primary/), note: get(/note/) });
  }
  return rows;
}

// ---- blank sheet
if (o.sheet) {
  const topic = String(o.sheet === true ? 'TOPIC' : o.sheet), out = pos[0];
  const md = `# Fact sheet: ${topic}

The question the video answers: ______
The one surprising fact (the hook): ______

| Claim | Source 1 | Source 2 | Kind | Note |
|---|---|---|---|---|
| e.g. 21 people died | https://... (the record itself) | Author, Book, Year | primary | where exactly: page, table, timestamp |
|  |  |  |  |  |

Kind: primary (the record, study, document, data or witness itself), secondary (someone reporting it), or estimate.

## Disputed or uncertain

| Claim | Version A and source | Version B and source | What the video will say |
|---|---|---|---|
|  |  |  |  |

## People to quote

| Who | What they said, word for word | Where and when | Permission or licence |
|---|---|---|---|
|  |  |  |  |

## Pictures, footage and maps

| What | Source | Licence | Credit line |
|---|---|---|---|
|  |  |  |  |
`;
  if (out) { fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true }); fs.writeFileSync(out, md); console.log('Wrote ' + out); } else console.log(md);
  process.exit(0);
}

// ---- check a sheet
if (o.check) {
  const rows = readSheet(o.check);
  if (!rows.length) { console.error('No claims found. The sheet needs a markdown table whose first column is the claim (node scripts/facts.mjs --sheet "topic" facts.md).'); process.exit(1); }
  const warn = [];
  rows.forEach((r, i) => {
    const n = `Claim ${i + 1} ("${r.claim.slice(0, 50)}${r.claim.length > 50 ? '...' : ''}")`;
    const hard = /\d|\b(first|last|only|never|always|every|all|most|biggest|largest|smallest|oldest|fastest|invented|discovered|said|wrote)\b/i.test(r.claim);
    if (!r.sources.length) { warn.push(`${n}: no source.`); return; }
    const weak = r.sources.flatMap(s => WEAK.filter(([re]) => re.test(s)).map(([, why]) => why));
    const start = r.sources.flatMap(s => START.filter(([re]) => re.test(s)).map(([, why]) => why));
    const good = r.sources.filter(s => !WEAK.some(([re]) => re.test(s)) && !START.some(([re]) => re.test(s)));
    const doms = new Set(good.map(domain));
    for (const w of new Set(weak)) warn.push(`${n}: ${w}.`);
    for (const w of new Set(start)) warn.push(`${n}: ${w}.`);
    if (hard && doms.size < 2) warn.push(`${n}: ${doms.size ? 'one independent source' : 'no strong source'}. Numbers, dates, names, quotes and "first/only/biggest" need two that did not copy each other.`);
    const prim = /primary/i.test(r.kind) || good.some(s => PRIMARY.test(s));
    const est = /estimate/i.test(r.kind) && /\b(about|around|roughly|estimated|up to|as many as|nearly)\b/i.test(r.claim);
    if (/\d/.test(r.claim) && !prim && !est) warn.push(`${n}: a number with no primary source (the study, record, dataset or document itself).`);
    if (/\b(studies show|scientists say|experts say|research shows|it is said|some say|many believe)\b/i.test(r.claim)) warn.push(`${n}: "${r.claim.match(/studies show|scientists say|experts say|research shows|it is said|some say|many believe/i)[0]}" hides who. Name the study or the person.`);
    if (/\b(\d+)0{3,}\b/.test(r.claim.replace(/,/g, '')) && !/about|around|roughly|nearly|over|more than|estimate/i.test(r.claim + ' ' + r.kind)) warn.push(`${n}: a round number. Is it exact, or should the video say "about"?`);
    if (/\bestimate/i.test(r.kind) && !/about|around|roughly|estimated|up to|as many as/i.test(r.claim)) warn.push(`${n}: marked as an estimate; say "about" or "an estimated" in the video.`);
  });
  const ok = rows.length - new Set(warn.map(w => w.split(':')[0])).size;
  console.log(`${rows.length} claims, ${ok} with no problems.`);
  if (warn.length) { console.log('\nTo fix:\n- ' + warn.join('\n- ')); process.exit(2); }
  console.log('Every claim has strong sources. Now run --script to check the script against the sheet.');
  process.exit(0);
}

// ---- check a script against the sheet
if (o.script) {
  if (!fs.existsSync(o.script)) { console.error('No file ' + o.script); process.exit(1); }
  if (!o.facts) { console.error('Add --facts facts.md'); process.exit(1); }
  const rows = readSheet(o.facts), sheet = rows.map(r => r.claim + ' ' + r.note).join(' \n ').toLowerCase();
  const norm = s => s.toLowerCase().replace(/(\d),(?=\d{3})/g, '$1').replace(/(\d+(?:\.\d+)?)\s?(million|billion|thousand)\b/g, (m, n, u) => String(Math.round(+n * { thousand: 1e3, million: 1e6, billion: 1e9 }[u])));
  const sheetN = norm(sheet);
  const raw = fs.readFileSync(o.script, 'utf8'), ext = path.extname(o.script).toLowerCase();
  // captions: keep only the words (an index line, a timing line, an ASS header and its {\tags} are not claims)
  const words = ext === '.ass' || ext === '.ssa' ? raw.split(/\r?\n/).filter(l => /^Dialogue:/i.test(l)).map(l => l.split(',').slice(9).join(',').replace(/\{[^}]*\}/g, '').replace(/\\N/gi, ' '))
    : ext === '.srt' || ext === '.vtt' ? raw.replace(/\r/g, '').split(/\n\s*\n/).flatMap(b => { const ls = b.split('\n'), t = ls.findIndex(l => /-->/.test(l)); return t < 0 ? [] : ls.slice(t + 1).filter(l => l.trim()).map(l => l.replace(/<[^>]+>/g, '')); })
    : raw.split(/\r?\n/);
  const text = words.filter(l => !l.trim().startsWith('#')).map(l => l.replace(/^\s*\[[^\]]*\]\s*/, '').replace(/\b(SEE|SHOT|SOUND|CUT):.*?(?=\b(?:HEAR|TEXT):|$)/gi, '')).join('\n');
  const miss = [], seen = new Set();
  const add = (kind, v, line) => { const k = kind + v.toLowerCase(); if (seen.has(k)) return; seen.add(k); miss.push([kind, v, line.trim().slice(0, 90)]); };
  const lines = text.split('\n');
  const WORDNUM = /\b(two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|thirty|forty|fifty|hundred|thousand|million|billion|half|dozen)\b/i;
  for (const line of lines) {
    for (const m of line.matchAll(/\$?\d[\d,]*(?:\.\d+)?\s?(?:%|percent|million|billion|thousand|km|kilometres|miles|metres|meters|feet|tons|tonnes|kg|years?|days?|hours?|minutes?|°)?/gi)) {
      const v = m[0].trim(), core = norm(v).match(/\d[\d.]*/)[0].replace(/\.$/, '');
      if (core.length < 2 && !/%|million|billion/.test(v)) continue;
      if (!sheetN.includes(core)) add(/^(1[0-9]|20)\d\d$/.test(core) ? 'year' : 'number', v, line);
    }
    const wn = line.match(WORDNUM); if (wn && !new RegExp('\\d\\s?' + wn[0], 'i').test(line) && !sheet.includes(wn[0].toLowerCase())) add('number in words', wn[0], line);
    for (const q of line.matchAll(/["“]([^"”]{12,})["”]/g)) if (!sheet.includes(q[1].toLowerCase().slice(0, 30))) add('quote', q[1].slice(0, 40), line);
    const clean = line.replace(/^\s*(HEAR|TEXT):\s*/i, '');
    for (const m of clean.matchAll(/(?:^|(?<=[\s(]))((?:[A-Z][a-z]+(?:\s(?:of|de|van|von|the)\s|\s)){0,3}[A-Z][a-z]+)/g)) {
      const atStart = m.index === 0 || /[.!?:]\s*$/.test(clean.slice(0, m.index));
      if (atStart && !/\s/.test(m[0].trim())) continue;
      const v = m[0].trim().replace(/^(The|This|That|But|And|When|Then|In|On|At|By|For|So|If|A|An|From|To|Of)\s+/, ''); if (/^(The|This|That|But|And|When|Then|What|Why|How|Here|There|They|Their|It|In|On|At|By|For|So|If|We|You|He|She|His|Her|One|A|An|I)$/.test(v)) continue;
      if (!sheet.includes(v.toLowerCase())) add('name', v, line);
    }
    for (const m of line.matchAll(/\b(first|only|never|always|everyone|nobody|biggest|largest|smallest|oldest|deadliest|fastest|richest|invented|discovered)\b/gi)) if (!sheet.includes(m[0].toLowerCase())) add('strong word', m[0], line);
  }
  if (!miss.length) { console.log(`Every number, year, name, quote and strong claim in the script is on the fact sheet (${rows.length} claims).`); process.exit(0); }
  console.log(`${miss.length} things in the script are not on the fact sheet. Add each with its sources, or cut it:\n`);
  for (const [k, v, l] of miss) console.log(`- ${k.padEnd(16)} ${v.padEnd(22)} in: ${l}`);
  process.exit(2);
}

// ---- citations
if (o.cite) {
  const rows = readSheet(o.cite);
  const short = s => { const u = s.match(/https?:\/\/(?:www\.)?([^/\s)]+)/i); if (u) return u[1]; const y = s.match(/\b(?:1[5-9]|20)\d\d\b/); return [s.split(',')[0].trim(), y && y[0]].filter(Boolean).join(', '); };
  console.log('On screen (small, bottom corner, while the fact is shown):');
  rows.forEach(r => r.sources.length && console.log(`  ${r.claim.slice(0, 40)} -> Source: ${short(r.sources[0])}`));
  console.log('\nDescription:\nSources');
  const all = [...new Set(rows.flatMap(r => r.sources))];
  all.forEach(s => console.log('- ' + s));
  process.exit(0);
}

console.log(`node scripts/facts.mjs --sheet "topic" facts.md
node scripts/facts.mjs --check facts.md
node scripts/facts.mjs --script script.txt --facts facts.md
node scripts/facts.mjs --cite facts.md`);
