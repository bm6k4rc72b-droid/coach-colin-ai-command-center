#!/usr/bin/env node
// The source says it, checked: facts.mjs makes sure every claim has a source; this opens each web source and looks for the claim's
// own numbers, years and names in the page's text. A source that does not contain them is a citation that does not back the claim.
//   node scripts/sources.mjs facts.md [--timeout 15] [--out facts.md.sources.json]
//       exit 2 when a claim's numbers or names are missing from every source given for it; exit 1 when offline or the page cannot be fetched
//       (it says so, and the research agent checks that source by hand). Sources that are books or records with no link are listed as "by hand".
//   A source with a DOI (10.xxxx/..., or a doi.org link) is looked up in CrossRef (free, no key): a DOI that does not exist is refused as a
//   made-up citation, a real one prints its title and year to compare with the claim. --papers also searches CrossRef for sources written
//   as "Author, Title, Year" and says when no paper matches that title (check by hand: it may be a book or an old record).
//   Only the DOI or the title is sent. Ideas from Anti-Autoresearch, lit-review-skill, nature-academic-search and paper-fetch.
//   A page that is gone, blocked or no longer says it is looked up in the Internet Archive (free, no key; only the link is sent): when a
//   saved copy holds the claim, its date and the link to cite are printed ("archived" or "changed"). --archive no turns this off.
//   Two links whose pages carry the same sentences (one press release printed twice) count as one source ("same text"); a claim left
//   with one source that way is refused, exit 2. A book, a record or a paper beside them still makes two. --copies no turns this off.
//   Ideas from hyperresearch (syndicated copies) and mcp-wayback-machine (archived snapshots), written fresh.
//   A page that only fills in once a browser runs it (almost no words in what the server sends) is opened in the Chrome or Edge already
//   here, hidden, and read again ("rendered"). --browser no turns this off. Idea from crawl4ai (Apache-2.0), written fresh, nothing installed.
//   With --papers, a paper that has a free legal copy (OpenAlex, no key) has its link printed for wiki.mjs add. Idea from auto-paper-harvester (MIT).
//   node scripts/sources.mjs counter facts.md [--check yes]     try to prove each claim wrong before the script uses it: writes
//       facts.md.counter.md with searches that look for the opposite, to fill in (what speaks against it, where, stands | changed | cut).
//       --check yes refuses (exit 2) a blank row, a "stands" that names no place looked, and a claim ruled out that is still in facts.md
//       Idea from Socialpranker/deepdive (MIT), written fresh.
//   node scripts/sources.mjs test         self-test on saved pages, no network
import './oops.js';
import fs from 'node:fs';
import https from 'node:https';
import { article } from './readpage.js';

const argv = process.argv.slice(2), o = {}, pos = [];
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[++i]; else pos.push(argv[i]);
if (pos[0] === 'test') { await selfTest(); process.exit(0); }
if (pos[0] === 'counter') { counter(pos[1]); process.exit(process.exitCode || 0); }
const [file] = pos; if (!file || !fs.existsSync(file)) { console.log('node scripts/sources.mjs facts.md [--timeout 15]'); process.exit(1); }
const rows = fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(l => /^\|/.test(l) && !/^\|\s*-/.test(l) && !/^\|\s*claim\s*\|/i.test(l)).map(l => l.split('|').slice(1, -1).map(c => c.trim())).filter(c => c.length >= 2 && c[0] && !/^e\.g\./i.test(c[0]));
if (!rows.length) { console.error('No claim rows in ' + file + ' (a table: | claim | source | ...)'); process.exit(1); }
// what the page must contain: numbers (digits), years, and capitalised names from the claim
const keys = claim => { const nums = (claim.match(/\d[\d,.]*/g) || []).map(n => n.replace(/[,.]$/, '')); const names = (claim.match(/\b[A-Z][a-z]{2,}(?:\s[A-Z][a-z]{2,})*/g) || []).filter(n => !/^(The|This|That|When|After|Before|During|Then|They|There|Most|Some|Many|About)$/.test(n)); return [...new Set([...nums, ...names])]; };
const norm = s => s.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').toLowerCase();
const timeout = +(o.timeout || 15) * 1000;
// ---- papers: CrossRef. ODYSSEUS_CROSSREF_FIXTURE (a JSON file: {"dois": {doi: {title, year} | null}, "search": {title: [{title, year, doi, score}]}}) runs it offline
const FIX = process.env.ODYSSEUS_CROSSREF_FIXTURE ? JSON.parse(fs.readFileSync(process.env.ODYSSEUS_CROSSREF_FIXTURE, 'utf8')) : null;
export const doisIn = text => [...new Set((String(text).match(/\b10\.\d{4,9}\/[^\s|"<>]+/g) || []).map(d => d.replace(/[.,;)\]]+$/, '').toLowerCase()))];
const cr = async u => { const r = await fetch(u, { signal: AbortSignal.timeout(timeout), headers: { 'user-agent': 'odysseus-sources/1.0 (citation check)' } }); if (r.status === 404) return null; if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); };
const lookDoi = async d => { if (FIX) { if (!(d in (FIX.dois || {}))) throw new Error('offline'); return FIX.dois[d]; } const j = await cr('https://api.crossref.org/works/' + encodeURIComponent(d)); return j && { title: (j.message.title || [''])[0], year: ((j.message.issued || {})['date-parts'] || [[null]])[0][0] }; };
const lookTitle = async t => { if (FIX) return (FIX.search || {})[t] || []; const j = await cr('https://api.crossref.org/works?rows=3&query.bibliographic=' + encodeURIComponent(t)); return ((j && j.message.items) || []).map(i => ({ title: (i.title || [''])[0], year: ((i.issued || {})['date-parts'] || [[null]])[0][0], doi: i.DOI, score: i.score })); };
const words = t => String(t).toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(w => w.length > 3);
export const titleMatch = (want, got) => { const a = new Set(words(want)), b = words(got); return a.size ? b.filter(w => a.has(w)).length / a.size : 0; };
// ---- pages. ODYSSEUS_SOURCES_FIXTURE (a JSON file: {"pages": {url: html | null (gone)}, "wayback": {url: {timestamp, html}}}) runs it offline
const PFIX = process.env.ODYSSEUS_SOURCES_FIXTURE ? JSON.parse(fs.readFileSync(process.env.ODYSSEUS_SOURCES_FIXTURE, 'utf8')) : null;
const inArticle = new Map(); // the same page without its menus and side boxes, for saying where a number stands
const keepBoth = raw => { const t = norm(raw); inArticle.set(t, norm(article(raw))); return t; };
const fetchText = async u => { if (PFIX) { const p = (PFIX.pages || {})[u]; if (p === undefined) throw new Error('offline'); if (p === null) throw new Error('HTTP 404'); return keepBoth(p); } const r = await fetch(u, { signal: AbortSignal.timeout(timeout), headers: { 'user-agent': 'Mozilla/5.0 (odysseus sources check)' }, redirect: 'follow' }); if (!r.ok) throw new Error('HTTP ' + r.status); const raw = await r.text(), t = keepBoth(raw); if (t.replace(/\s+/g, ' ').length < 400 && /<script/i.test(raw) && String(o.browser || 'yes') !== 'no') { const b = await rendered(u); if (b.length > t.length) { fromBrowser++; console.log('rendered ' + u.slice(0, 80) + ': the page fills in only in a browser; read there'); return b; } } return t; };
let fromBrowser = 0;
// what a visitor would see: the page opened hidden in the browser that is already installed; '' when there is none or it does not finish
const rendered = async u => { try { const { openPage } = await import('./browser.mjs'), p = await openPage(u, 1200, 1600); try { for (let i = 0; i < 40 && (p.busy() || i < 4); i++) await new Promise(r => setTimeout(r, 200)); return norm(String(await p.run('document.body.innerText'))); } finally { await p.close(); } } catch (e) { console.log(`check ${u.slice(0, 60)}: the page needs a browser, and it did not open here (${String(e.message || e).slice(0, 80)}): read it by hand`); throw new Error('the page needs a browser, and it did not open'); } };
// a plain GET with no browser-style headers: the archive answers 429 to the "sec-fetch-mode" header that fetch() always adds
const plainGet = (u, hops = 5) => new Promise((ok, no) => { const q = https.get(u, { headers: { 'user-agent': 'odysseus-sources/1.0 (citation check)', 'accept-encoding': 'identity' }, timeout }, r => {
  if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location && hops > 0) { r.resume(); return plainGet(new URL(r.headers.location, u).href.replace(/^http:/, 'https:'), hops - 1).then(ok, no); }
  if (r.statusCode !== 200) { r.resume(); return no(new Error('HTTP ' + r.statusCode)); }
  const b = []; r.on('data', d => b.push(d)); r.on('end', () => ok(Buffer.concat(b).toString('utf8'))); r.on('error', no); });
  q.on('timeout', () => q.destroy(new Error('timed out'))); q.on('error', no); });
// the newest copy the Internet Archive holds: { snapshot (the link to cite), date, text }, or null when it has none
const stampDay = t => String(t).replace(/^(\d{4})(\d{2})(\d{2}).*$/, '$1-$2-$3');
const archivedCopy = async u => {
  if (PFIX) { const w = (PFIX.wayback || {})[u]; return w ? { snapshot: 'https://web.archive.org/web/' + w.timestamp + '/' + u, date: stampDay(w.timestamp), text: norm(w.html) } : null; }
  const r = await fetch('https://archive.org/wayback/available?url=' + encodeURIComponent(u), { signal: AbortSignal.timeout(timeout), headers: { 'user-agent': 'odysseus-sources/1.0 (citation check)' } }); if (!r.ok) throw new Error('HTTP ' + r.status);
  const c = ((await r.json()).archived_snapshots || {}).closest; if (!c || !c.available || !c.timestamp) return null;
  return { snapshot: 'https://web.archive.org/web/' + c.timestamp + '/' + u, date: stampDay(c.timestamp), text: norm(await plainGet('https://web.archive.org/web/' + c.timestamp + 'id_/' + u)) }; // id_: the page as it was saved, without the archive's own bar
};
// two pages are one text when they share most of their long sentences: a reprint, a wire story, one press release
// (the site is the name and its ending; a two-part ending such as .co.uk, .com.au or .gov.uk keeps three labels, or every British paper is one site)
function site(u) { const m = u.match(/^https?:\/\/(?:www\.)?([^/:\s]+)/i); if (!m) return u; const p = m[1].toLowerCase().split('.'); return p.slice(p.length > 2 && p.at(-1).length === 2 && /^(co|com|org|net|gov|gob|gouv|gov|go|edu|ac|sch|nhs|police|mil|or|ne|ltd|plc|me|id|info|nom|govt)$/.test(p.at(-2)) ? -3 : -2).join('.'); }
// (footnote marks such as [ 12 ] and [ edit ] are dropped first, so a copy with other footnotes still matches)
const sentences = t => new Set(String(t).replace(/\[\s*(?:\d+|edit|citation needed|note \d+)\s*\]/g, ' ').replace(/\s+/g, ' ').split(/(?<=[.!?])\s+/).map(x => x.trim()).filter(x => { const n = x.split(' ').length; return n >= 8 && n <= 80; }));
// { n: long sentences found word for word in both, share: n over the shorter page's long sentences }
export const sameText = (a, b) => { const A = sentences(a), B = sentences(b), small = A.size <= B.size ? A : B, big = small === A ? B : A; let n = 0; for (const x of small) if (big.has(x)) n++; return { n, share: small.size ? n / small.size : 0 }; };
const HARD = /\d|\b(first|last|only|never|always|every|all|most|biggest|largest|smallest|oldest|fastest|invented|discovered|said|wrote)\b/i; // as facts.mjs: these need two sources
const results = []; let bad = 0, offline = 0, fromArchive = 0, oneText = 0;
const useArchive = String(o.archive || 'yes') !== 'no', useCopies = String(o.copies || 'yes') !== 'no';
for (const row of rows) {
  const cells = row.slice(1), dois = doisIn(cells.join(' '));
  const claim = row[0], urls = (cells.join(' ').match(/https?:\/\/[^\s)|]+/g) || []).filter(u => !/^https?:\/\/(dx\.)?doi\.org\//i.test(u)), ks = keys(claim);
  const res = { claim, urls, keys: ks, found: [], missing: [], note: '', papers: [], archived: [], copies: [], beside: [] };
  for (const d of dois) { try { const m = await lookDoi(d); if (!m) { bad++; res.papers.push({ doi: d, exists: false }); console.log(`REFUSED "${claim.slice(0, 60)}": DOI ${d} does not exist in CrossRef (a made-up or mistyped citation)`); } else { res.papers.push({ doi: d, exists: true, ...m }); console.log(`paper "${claim.slice(0, 50)}": ${d} is "${String(m.title).slice(0, 80)}" (${m.year || 'no year'}): does it say this?`); } } catch (e) { offline++; res.papers.push({ doi: d, error: String(e.message || e) }); console.log(`check "${claim.slice(0, 60)}": could not look up DOI ${d} (${String(e.message || e).slice(0, 40)})`); } }
  if (o.papers) for (const d of dois) { if (!res.papers.some(x => x.doi === d && x.exists)) continue; try { const oa = FIX ? FIX.dois[d].oa : ((await cr('https://api.openalex.org/works/doi:' + encodeURIComponent(d) + '?select=best_oa_location')) || {}).best_oa_location, link = oa && (oa.pdf_url || oa.landing_page_url || oa); if (link) { res.papers.find(x => x.doi === d).free = link; console.log(`free copy of ${d}: ${link}  (read it: node scripts/wiki.mjs add ${link})`); } else console.log(`no free copy of ${d} is known: the maker's library, or the author's own page`); } catch { console.log(`could not ask OpenAlex for a free copy of ${d}`); } }
  if (o.papers) for (const c of cells.filter(c => !/https?:|\b10\.\d{4,9}\//.test(c) && /,\s*[^,]{6,},\s*(1[5-9]|20)\d\d\b/.test(c))) { const t = c.split(',').slice(1, -1).join(',').trim(); try { const hits = await lookTitle(t), best = hits.map(h => ({ ...h, m: titleMatch(t, h.title) })).sort((a, b) => b.m - a.m)[0]; if (best && best.m >= 0.7) { res.papers.push({ title: t, match: best }); console.log(`paper "${t.slice(0, 50)}": CrossRef has "${best.title.slice(0, 70)}" (${best.year}, doi ${best.doi})`); } else { res.papers.push({ title: t, match: null }); console.log(`check "${t.slice(0, 60)}": no paper with this title in CrossRef (a book or record? check by hand)`); } } catch (e) { offline++; console.log(`check "${t.slice(0, 60)}": CrossRef could not be reached`); } }
  if (dois.length && !urls.length) { results.push(res); continue; }
  if (!urls.length) res.note = 'by hand: no link (a book, a record, a person)';
  else if (!ks.length) res.note = 'nothing to look for: the claim has no number, year or name';
  else {
    const pages = [], got = [], has = (p, k) => p.includes(k.toLowerCase().replace(/,/g, '')) || p.includes(k.toLowerCase()), short = u => u.replace(/^https?:\/\/(www\.)?/, '').slice(0, 50);
    const copyOf = async (u, why) => { if (!useArchive) return false; try { const c = await archivedCopy(u); if (!c) { res.note += `${u}: no archived copy; `; return false; } if (why === 'changed' && !ks.some(k => has(c.text, k))) return false; pages.push(c.text); got.push({ u, text: c.text }); res.archived.push({ url: u, snapshot: c.snapshot, date: c.date, why }); fromArchive++; console.log(`${why} "${claim.slice(0, 50)}": ${short(u)} ${why === 'changed' ? 'no longer says it' : 'could not be opened'}; read from the copy of ${c.date}. Cite this link: ${c.snapshot}`); return true; } catch (e) { res.note += `${u}: the archive could not be reached; `; return false; } };
    for (const u of urls) { try { const t = await fetchText(u); if (!ks.some(k => has(t, k)) && await copyOf(u, 'changed')) continue; pages.push(t); got.push({ u, text: t }); } catch (e) { res.note += `${u}: ${String(e.message || e).slice(0, 60)}; `; await copyOf(u, 'archived'); } }
    if (useCopies) for (let i = 0; i < got.length; i++) for (let j = i + 1; j < got.length; j++) { if (site(got[i].u) === site(got[j].u)) continue; const sh = sameText(got[i].text, got[j].text); if (sh.n >= 5 && sh.share >= 0.5) res.copies.push({ a: got[i].u, b: got[j].u, shared: Math.round(sh.share * 100) }); else if (sh.n >= 8) { res.note += 'long passages shared word for word; '; console.log(`check "${claim.slice(0, 60)}": ${short(got[i].u)} and ${short(got[j].u)} share ${sh.n} long sentences word for word. Did one copy the other? If so they are one source`); } }
    if (res.copies.length) {
      // sources left: each group of pages that copy each other is one, plus every source with no link (a book, a record, a paper)
      const group = new Map(got.map(g => [g.u, g.u])), top = u => { while (group.get(u) !== u) u = group.get(u); return u; }; for (const c of res.copies) group.set(top(c.b), top(c.a));
      const left = new Set(got.map(g => top(g.u))).size + dois.length + cells.filter(c => !/https?:|\b10\.\d{4,9}\//.test(c) && /,\s*[^,]{3,},\s*(1[5-9]|20)\d\d\b/.test(c)).length;
      const pair = res.copies.map(c => `${short(c.a)} and ${short(c.b)} (${c.shared}% of the shorter page)`).join('; ');
      if (left < 2 && HARD.test(claim)) { bad++; oneText++; res.note += 'two sources, one text; '; console.log(`REFUSED "${claim.slice(0, 60)}": ${pair} carry the same text, so they are one source. Find a second that did not copy it`); }
      else console.log(`check "${claim.slice(0, 60)}": ${pair} carry the same text and count as one source`);
    }
    if (!pages.length) { offline++; res.note = 'could not open any source (offline, blocked or gone): check it by hand. ' + res.note; }
    else { for (const k of ks) (pages.some(p => has(p, k)) ? res.found : res.missing).push(k); res.beside = res.found.filter(k => /\d/.test(k) && !pages.some(p => has(inArticle.get(p) ?? p, k))); if (res.beside.length) console.log(`check "${claim.slice(0, 60)}": ${res.beside.join(', ')} stands only beside the article (a menu, a side box, a list of links), not in it. Read the page before it counts`); if (res.missing.length && !res.found.length) { bad++; console.log(`REFUSED "${claim.slice(0, 60)}": none of ${ks.join(', ')} appears in ${urls.map(u => u.replace(/^https?:\/\/(www\.)?/, '').slice(0, 40)).join(', ')}`); } else if (res.missing.length) console.log(`check "${claim.slice(0, 60)}": ${res.missing.join(', ')} not found in the source (${res.found.join(', ')} found)`); }
  }
  results.push(res);
}
const out = o.out && o.out !== true ? String(o.out) : file + '.sources.json';
fs.writeFileSync(out, JSON.stringify({ file, results, ran: new Date().toISOString() }, null, 1));
const byHand = results.filter(r => /by hand/.test(r.note)).length;
console.log(`Sources: ${rows.length} claims, ${results.filter(r => r.found.length && !r.missing.length).length} fully found in their source, ${bad} with nothing found, ${byHand} to check by hand${offline ? ', ' + offline + ' could not be opened' : ''}${fromArchive ? ', ' + fromArchive + ' read from an archived copy' : ''}${oneText ? ', ' + oneText + ' where two sources are one text' : ''}. Written: ${out}`);
process.exit(bad ? 2 : offline ? 1 : 0);

// ---- the counter-search: the best case against each claim, looked for before anyone else does
function counter(f) {
  if (!f || !fs.existsSync(f)) { console.error('Use: node scripts/sources.mjs counter facts.md [--check yes]'); process.exitCode = 1; return; }
  const text = fs.readFileSync(f, 'utf8'); let inClaims = false; const out = o.out && o.out !== true ? String(o.out) : f + '.counter.md', C = text.split(/\r?\n/).filter(l => { if (!/^\|/.test(l)) inClaims = false; else if (/^\|\s*claim\s*\|/i.test(l)) inClaims = true; return inClaims; }).filter(l => /^\|/.test(l) && !/^\|\s*-/.test(l) && !/^\|\s*claim\s*\|/i.test(l)).map(l => l.split('|')[1].trim()).filter(c => c && !/^e\.g\./i.test(c));
  if (!o.check) {
    const old = fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : '', stay = c => { const i = old.indexOf('## ' + c + '\n'); return i < 0 ? null : old.slice(i).split(/\n(?=## )/)[0].trimEnd(); }, L = ['# The case against each claim', '', 'Look for the page that proves it wrong, not one more that agrees. One claim at a time, by someone who did not write the script.', ''];
    for (const c of C) { const w = (c.match(/\b[A-Z][\w'-]+(?:\s[A-Z][\w'-]+)*/g) || []).filter(x => !/^(The|A|An|In|It|This|That|When|After|Before|January|February|March|April|May|June|July|August|September|October|November|December)$/.test(x)).slice(0, 3).join(' ') || c.split(/\s+/).slice(0, 5).join(' '), n = (c.match(/\d[\d,.]*\d|\d/) || [])[0];
      L.push(stay(c) || ['## ' + c, '', 'Search: "' + w + ' myth" / "' + w + ' debunked OR disputed OR wrong"' + (n ? ' / "' + w + '" with another number than ' + n : ' / "' + w + '" by a historian or a critic'), 'Against: ', 'Where: ', 'Verdict: (stands | changed | cut)'].join('\n'), ''); }
    fs.writeFileSync(out, L.join('\n')); console.log(`Wrote ${out}: ${C.length} claims to try to break. Then: node scripts/sources.mjs counter ${f} --check yes`); return;
  }
  if (!fs.existsSync(out)) { console.log(`REFUSED no counter-search yet: node scripts/sources.mjs counter ${f}`); process.exitCode = 2; return; }
  const S = fs.readFileSync(out, 'utf8').split(/\n(?=## )/).filter(s => s.startsWith('## ')).map(s => ({ c: s.split('\n')[0].slice(3).trim(), g: k => ((new RegExp('^' + k + ':[ \\t]*(.*)$', 'mi').exec(s) || [])[1] || '').trim() })), n = { stands: 0, changed: 0, cut: 0 }; let bad = 0; const no = m => { bad++; console.log('REFUSED ' + m); };
  for (const c of C) { const s = S.find(x => x.c === c); if (!s) { no(`"${c.slice(0, 60)}" was never tried (new or reworded since)`); continue; } const v = (/^(stands|changed|cut)\b/i.exec(s.g('Verdict')) || [])[1]?.toLowerCase(); if (!v) { no(`"${c.slice(0, 60)}": no verdict`); continue; } n[v]++;
    if (s.g('Against').length < 8) no(`"${c.slice(0, 60)}": what speaks against it? "Nothing found" counts, with the words you searched`); if (!/https?:|\b(1[5-9]|20)\d\d\b|search/i.test(s.g('Where'))) no(`"${c.slice(0, 60)}": where was it looked for? A link, a book with its year, or the searches run`); if (v === 'cut' || v === 'changed') no(`"${c.slice(0, 60)}" was ruled ${v} and still stands in the fact sheet word for word`); }
  console.log(`Counter-search: ${C.length} claims, ${n.stands} stand${bad ? ', ' + bad + ' to settle' : ', every one tried'}.`); process.exitCode = bad ? 2 : 0;
}

// ---- self-test: saved pages and saved archive answers (ODYSSEUS_SOURCES_FIXTURE), no network
async function selfTest() {
  const os = await import('node:os'), path = await import('node:path'), { spawnSync } = await import('node:child_process'), { fileURLToPath } = await import('node:url');
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'ody-sources-')), me = fileURLToPath(import.meta.url); let bad = 0;
  const T = (ok, name, out) => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + name + (ok ? '' : '\n' + String(out).slice(-700))); };
  const run = (sheet, fix, extra = []) => { const f = path.join(d, 'facts.md'), x = path.join(d, 'fix.json'); fs.writeFileSync(f, '| Claim | Source 1 | Source 2 | Kind | Note |\n|---|---|---|---|---|\n' + sheet); fs.writeFileSync(x, JSON.stringify(fix)); const r = spawnSync(process.execPath, [me, f, ...extra], { encoding: 'utf8', env: { ...process.env, ODYSSEUS_SOURCES_FIXTURE: x, ODYSSEUS_CROSSREF_FIXTURE: '' } }); return { code: r.status, out: r.stdout + r.stderr, json: fs.existsSync(f + '.sources.json') ? JSON.parse(fs.readFileSync(f + '.sources.json', 'utf8')) : null }; };
  const story = n => Array.from({ length: n }, (_, i) => 'The tank on Commercial Street held molasses for the distillery in week ' + (i + 1) + ' of that cold winter.').join(' ');
  const flood = '<html><body><p>On 15 January 1919 the tank burst and 21 people died in Boston.</p><p>' + story(8) + '</p></body></html>';
  // a dead page with an archived copy
  let r = run('| 21 people died in Boston in 1919 | https://gone.example/flood | | primary | |\n', { pages: { 'https://gone.example/flood': null }, wayback: { 'https://gone.example/flood': { timestamp: '20190115093000', html: flood } } });
  T(r.code === 0 && /archived[^\n]*gone\.example\/flood[^\n]*2019-01-15[^\n]*web\.archive\.org\/web\/20190115093000\/https:\/\/gone\.example\/flood/.test(r.out) && /1 read from an archived copy/.test(r.out) && r.json.results[0].archived[0].date === '2019-01-15' && r.json.results[0].found.includes('21'), 'a dead page is read from its archived copy, and the dated link to cite is printed', r.out);
  // planted fault: the archived copy does not say it either
  r = run('| 99 people died in Boston in 1919 | https://gone.example/flood | | primary | |\n', { pages: { 'https://gone.example/flood': null }, wayback: { 'https://gone.example/flood': { timestamp: '20190115093000', html: '<p>The harbour was calm that week and the tank on the street stood full of molasses.</p>' } } });
  T(r.code === 2 && /REFUSED/.test(r.out), 'planted fault: an archived copy that does not hold the claim is still refused', r.out);
  // a dead page with no copy anywhere stays "could not open"
  r = run('| 21 people died in Boston in 1919 | https://gone.example/flood | | primary | |\n', { pages: { 'https://gone.example/flood': null }, wayback: {} });
  T(r.code === 1 && /could not open any source/.test(r.json.results[0].note) && /no archived copy/.test(r.json.results[0].note), 'a dead page with no archived copy is checked by hand, never guessed', r.out);
  // a live page that changed: the claim is only in the archived copy
  r = run('| 21 people died in Boston in 1919 | https://changed.example/flood | | primary | |\n', { pages: { 'https://changed.example/flood': '<p>This page has moved. See our new site for the history of the harbour.</p>' }, wayback: { 'https://changed.example/flood': { timestamp: '20200301000000', html: flood } } });
  T(r.code === 0 && /changed[^\n]*2020-03-01/.test(r.out) && !/REFUSED/.test(r.out), 'a page that changed is read from its last archived copy that says it', r.out);
  // --archive no: the off switch
  r = run('| 21 people died in Boston in 1919 | https://gone.example/flood | | primary | |\n', { pages: { 'https://gone.example/flood': null }, wayback: { 'https://gone.example/flood': { timestamp: '20190115093000', html: flood } } }, ['--archive', 'no']);
  T(r.code === 1 && !/archived/.test(r.out), '--archive no leaves a dead page for a check by hand', r.out);
  // planted fault: two sources, one text (a press release printed twice)
  r = run('| 21 people died in Boston in 1919 | https://paper-a.example/flood | https://paper-b.example/news/flood | primary | |\n', { pages: { 'https://paper-a.example/flood': flood, 'https://paper-b.example/news/flood': '<html><body><h1>Daily B</h1>' + flood.replace(/<\/?html>|<\/?body>/g, '') + '<p>Subscribe to Daily B today.</p></body></html>' } });
  T(r.code === 2 && /REFUSED[^\n]*same text[^\n]*one source/.test(r.out) && /1 where two sources are one text/.test(r.out) && r.json.results[0].copies.length === 1, 'planted fault: two links that carry the same text count as one source and the claim is refused', r.out);
  // planted fault: the same on two .co.uk sites (a two-part ending is not a site); two pages of one .co.uk site are still one site
  r = run('| 21 people died in Boston in 1919 | https://www.paper-a.co.uk/flood | https://www.paper-b.co.uk/flood | primary | |\n', { pages: { 'https://www.paper-a.co.uk/flood': flood, 'https://www.paper-b.co.uk/flood': flood } });
  T(r.code === 2 && /REFUSED[^\n]*same text/.test(r.out), 'planted fault: two .co.uk sites with the same text are one source, refused', r.out);
  T(['news.paper-a.com.au|www.paper-a.com.au|1', 'paper-a.com.au|paper-b.com.au|0', 'a.gov.uk|b.gov.uk|0', 'a.co.nz|b.co.nz|0', 'news.a.com|a.com|1', 'x.com|x.co|0', 'm.x.co|x.co|1', 'a.org.uk|b.org.uk|0', 'a.co.jp|b.co.jp|0'].every(t => { const [a, b, same] = t.split('|'); return (site('https://' + a + '/x') === site('https://' + b + '/x')) === (same === '1'); }), 'a site is its name and its whole ending', ['https://paper-a.com.au/x', 'https://m.x.co/x'].map(site));
  // planted fault: the number is on the page, but only in the "most read" box beside the article
  r = run('| 21 people died in Boston in 1919 | https://paper-a.example/other | | primary | |\n', { pages: { 'https://paper-a.example/other': '<body><article><h1>The harbour</h1><p>' + story(8) + '</p></article><aside><p>Most read: how 21 people died in Boston in 1919</p></aside></body>' } });
  T(/check[^\n]*only beside the article/.test(r.out) && r.json.results[0].beside.includes('21'), 'planted fault: a number that stands only in a side box is named, not taken as support', r.out); r = run('| 21 people died in Boston in 1919 | https://paper-a.example/flood | | primary | |\n', { pages: { 'https://paper-a.example/flood': flood } }); T(!/beside the article/.test(r.out), 'a number in the article itself is left alone', r.out);
  // two sources that agree in their own words pass
  r = run('| 21 people died in Boston in 1919 | https://paper-a.example/flood | https://city.example/records | primary | |\n', { pages: { 'https://paper-a.example/flood': flood, 'https://city.example/records': '<p>City death records for 1919 list 21 names for the molasses disaster in Boston.</p><p>' + Array.from({ length: 8 }, (_, i) => 'Record ' + (i + 1) + ' gives the name, the age and the street of one person the clerk wrote down.').join(' ') + '</p>' } });
  T(r.code === 0 && !/same text/.test(r.out) && !(r.json.results[0].copies || []).length, 'two sources in their own words stay two sources', r.out);
  // a page that lifted eight sentences into its own longer article: asked about, not refused
  r = run('| 21 people died in Boston in 1919 | https://paper-a.example/flood | https://blog.example/flood | primary | |\n', { pages: { 'https://paper-a.example/flood': flood + '<p>' + Array.from({ length: 20 }, (_, i) => 'The paper printed its own report number ' + (i + 1) + ' from the docks on the morning after the flood.').join(' ') + '</p>', 'https://blog.example/flood': '<p>In 1919 a flood of molasses left 21 dead in Boston.</p><p>' + story(8) + '</p><p>' + Array.from({ length: 30 }, (_, i) => 'Our own note number ' + (i + 1) + ' on the harbour says something the paper did not print at all.').join(' ') + '</p>' } });
  T(r.code === 0 && /share 8 long sentences word for word/.test(r.out) && !/REFUSED/.test(r.out), 'a page that lifted long passages into its own article is asked about, not refused', r.out);
  // a copy beside a book is one web source and one by-hand source: said, not refused
  r = run('| 21 people died in Boston in 1919 | https://paper-a.example/flood https://paper-b.example/news/flood | Puleo, Dark Tide, 2003 | primary | |\n', { pages: { 'https://paper-a.example/flood': flood, 'https://paper-b.example/news/flood': flood } });
  T(r.code === 0 && /same text/.test(r.out) && !/REFUSED/.test(r.out), 'copies beside a book are named, and the book still makes it two', r.out);
  // a page that only fills in with a browser: a small server here sends an empty page and a script
  const { findBrowser } = await import('./browser.mjs'), { spawn } = await import('node:child_process');
  if (!findBrowser()) console.log('skip  a page that needs a browser (none here)'); else { const srv = spawn(process.execPath, ['-e', "require('http').createServer((q,r)=>{r.setHeader('content-type','text/html');r.end('<body><div id=a></div><script>setTimeout(()=>{a.textContent=\"On 15 January 1919 the tank burst and 21 people died in Boston.\"},300)</script>')}).listen(0,'127.0.0.1',function(){console.log(this.address().port)})"], { stdio: ['ignore', 'pipe', 'inherit'] }), port = await new Promise(r => srv.stdout.once('data', b => r(String(b).trim())));
    const live = (...x) => { const f = path.join(d, 'live.md'); fs.writeFileSync(f, '| Claim | Source 1 |\n|---|---|\n| 21 people died in Boston in 1919 | http://127.0.0.1:' + port + '/flood |\n'); const q = spawnSync(process.execPath, [me, f, '--archive', 'no', ...x], { encoding: 'utf8', env: { ...process.env, ODYSSEUS_SOURCES_FIXTURE: '', ODYSSEUS_CROSSREF_FIXTURE: '' } }); return { code: q.status, out: q.stdout + q.stderr }; };
    r = live(); if (/did not open here/.test(r.out)) { console.log('skip  a page that needs a browser (the browser did not start in time: a busy machine)'); T(r.code === 1 && !/REFUSED/.test(r.out), 'then it is checked by hand, never refused', r.out); } else T(r.code === 0 && /rendered/.test(r.out), 'a page that fills in only in a browser is read in one', r.out); r = live('--browser', 'no'); T(r.code === 2 && !/rendered/.test(r.out), '--browser no: the empty page does not hold the claim', r.out); srv.kill(); }
  // a free copy of a paper
  { const f = path.join(d, 'p.md'), x = path.join(d, 'cr.json'); fs.writeFileSync(f, '| Claim | Source 1 |\n|---|---|\n| Honey keeps for 3000 years | 10.1234/honey |\n'); fs.writeFileSync(x, JSON.stringify({ dois: { '10.1234/honey': { title: 'Honey', year: 2015, oa: 'https://free.example/honey.pdf' } } })); const q = spawnSync(process.execPath, [me, f, '--papers', 'yes'], { encoding: 'utf8', env: { ...process.env, ODYSSEUS_CROSSREF_FIXTURE: x } }); T(/free copy of 10\.1234\/honey: https:\/\/free\.example/.test(q.stdout), 'a paper with a free legal copy has its link printed', q.stdout + q.stderr); }
  // the counter-search
  { const f = path.join(d, 'c.md'), cf = f + '.counter.md', go = (...x) => { const q = spawnSync(process.execPath, [me, 'counter', f, ...x], { encoding: 'utf8' }); return { code: q.status, out: q.stdout + q.stderr }; }; fs.writeFileSync(f, '| Claim | Source 1 |\n|---|---|\n| The wave in Boston moved at 35 miles an hour | a |\n| Napoleon was short | b |\n\n| Picture | Licence |\n|---|---|\n| All pictures | own work |\n'); go(); let t = fs.readFileSync(cf, 'utf8');
    T(/Boston myth/.test(t) && /another number than 35/.test(t) && (t.match(/^## /gm) || []).length === 2, 'each claim gets searches that look for the opposite', t); T(go('--check', 'yes').code === 2, 'a blank counter-search is refused', 0);
    t = t.replace('Against: ', 'Against: one engineer says 25').replace('Where: ', 'Where: searched "molasses speed disputed"').replace('(stands | changed | cut)', 'stands'); t = t.replace(/Against: \n/, 'Against: he was 1.69 m, usual for his time\n').replace(/Where: \n/, 'Where: https://a.example/napoleon\n').replace('(stands | changed | cut)', 'cut'); fs.writeFileSync(cf, t);
    r = go('--check', 'yes'); T(r.code === 2 && /"Napoleon was short" was ruled cut and still stands/.test(r.out) && !/35 miles[^\n]*(where|against)/.test(r.out), 'planted fault: a claim proved wrong is still in the fact sheet', r.out); fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(/\| Napoleon.*\n/, '')); r = go('--check', 'yes'); T(r.code === 0 && /every one tried/.test(r.out), 'with it gone the sheet passes', r.out); go(); T(/one engineer says 25/.test(fs.readFileSync(cf, 'utf8')), 'writing it again keeps what was filled in', 0); }
  fs.rmSync(d, { recursive: true, force: true });
  if (bad) { console.log('sources self-test: ' + bad + ' failed'); process.exit(1); }
  console.log('sources self-test: ok');
}
