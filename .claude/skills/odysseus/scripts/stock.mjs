#!/usr/bin/env node
// Free real footage and photos for a script line, with the right to use them written down as they are picked.
//   node scripts/stock.mjs search "<words from the line>" [--project <folder>] [--kind video|image|audio] [--n 6] [--money yes] [--sources commons,archive,nasa,openverse,pexels,pixabay]
//        no key: Wikimedia Commons, the Internet Archive, Prelinger films and Universal Newsreels (licensed items only), NASA,
//        Openverse, The Met and the Cleveland Museum of Art (CC0 works only). Free keys: PEXELS_API_KEY, PIXABAY_API_KEY.
//        Named only: --sources gibs (the Earth from orbit on a day: words pick true colour, night lights or fires; --bbox, --date)
//        and --sources vibegif (1,400 small CC0 animated overlays with transparent backgrounds).
//        --kind audio searches sounds (Openverse: Freesound, Jamendo, ccMixter and more, each with its licence); a take saves the
//        sound's own preview, and sounddesign.mjs find runs this search for every cue that has no file yet.
//        Each result: title, author, licence, page. With --money yes a non-commercial (NC) licence is marked; an archive item that
//        states no licence is left out. With --project the list is saved for take.
//        The project's rights policy (rightspolicy.mjs, project.json "rights") marks every result it does not allow as STOP, and take
//        refuses it: copyright-free keeps only CC0, public domain and NASA (CC BY too when the maker allowed credit). --policy
//        copyright-free|licensed [--credit-ok yes] sets it for a search with no project. A project with no policy stops every result: ask the maker.
//   node scripts/stock.mjs lines script.txt [--project <folder>] [--kind video|image] [--n 3] [--money yes]
//        every spoken line searched for the things a camera could film (names first; a {b-roll: words} note on the line wins),
//        no result offered twice, lines of pure ideas marked "draw it". Saved as stock/lines.md and lines.json; take L<line>.<n>.
//   node scripts/stock.mjs take <project> <number> [--line "the script line it covers"]
//        saves a small preview in assets/stock/, adds the row to rights.md (made if missing) and logs the pick in stock/picks.md.
//        The full file comes from the page link, at the size the edit needs, after the maker has seen the preview.
// Only the search words leave the machine. guides/editing.md, "Documentary montage"; guides/rights.md for the licence ladder.
// Built from: OpenMontageInc/OpenMontage (AGPL-3.0; the idea only, in our own words: a real-footage route that searches open
// archives for each line and keeps the source with every pick).
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { policyOf, policyFrom, allowedBy, describe, pickPolicy } from './rightspolicy.mjs';

const FX = process.env.ODYSSEUS_STOCK_FIXTURES; // tests: canned replies in <dir>/<source>.json, nothing fetched
const strip = s => String(s || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
async function get(src, url, headers = {}) {
  if (FX) { const f = path.join(FX, src + '.json'); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null }
  const r = await fetch(url, { headers: { 'user-agent': 'odysseus-stock/1.0 (open-source film tool)', ...headers }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw Error(`${src} answered ${r.status}`); return r.json();
}
const q = encodeURIComponent;
const SOURCES = {
  async commons(words, kind, n) {
    const ft = kind === 'image' ? 'filetype:bitmap' : kind === 'video' ? 'filetype:video' : '';
    const j = await get('commons', `https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=${n}&gsrsearch=${q(words + ' ' + ft)}&prop=imageinfo&iiprop=url|extmetadata|mime&iiurlwidth=640`);
    return Object.values(j?.query?.pages || {}).map(p => { const i = (p.imageinfo || [])[0] || {}, m = i.extmetadata || {};
      return { source: 'Wikimedia Commons', title: p.title.replace(/^File:/, '').replace(/\.[a-z0-9]+$/i, ''), author: strip(m.Artist?.value) || 'see page', licence: strip(m.LicenseShortName?.value) || '', page: i.descriptionurl, preview: i.thumburl || i.url, kind: /^video/.test(i.mime) ? 'footage' : 'image' } });
  },
  async archive(words, kind, n) {
    const mt = kind === 'image' ? 'image' : 'movies';
    const j = await get('archive', `https://archive.org/advancedsearch.php?q=${q(`(${words}) AND mediatype:${mt}`)}&fl[]=identifier&fl[]=title&fl[]=creator&fl[]=licenseurl&rows=${n}&output=json`);
    return (j?.response?.docs || []).map(d => ({ source: 'Internet Archive', title: strip(d.title), author: strip([].concat(d.creator || 'see page')[0]), licence: d.licenseurl ? licOf(d.licenseurl) : '', page: `https://archive.org/details/${d.identifier}`, preview: `https://archive.org/services/img/${d.identifier}`, kind: mt === 'image' ? 'image' : 'footage' }))
      .map(r => (FX && r.preview.startsWith('https://archive.org/services/img/') ? { ...r, preview: null } : r));
  },
  async nasa(words, kind, n) {
    const j = await get('nasa', `https://images-api.nasa.gov/search?q=${q(words)}&media_type=${kind === 'image' ? 'image' : 'video'}`);
    return (j?.collection?.items || []).slice(0, n).map(it => { const d = (it.data || [])[0] || {};
      return { source: 'NASA', title: strip(d.title), author: `NASA${d.center ? ' ' + d.center : ''}`, licence: 'NASA media (not copyrighted; no NASA logo, no endorsement implied)', page: `https://images.nasa.gov/details/${d.nasa_id}`, preview: (it.links || [])[0]?.href, kind: kind === 'image' ? 'image' : 'footage' } });
  },
  async openverse(words, kind, n) {
    if (kind === 'video') return [];
    const au = kind === 'audio', j = await get('openverse', `https://api.openverse.org/v1/${au ? 'audio' : 'images'}/?q=${q(words)}&page_size=${n}`);
    return (j?.results || []).map(r => ({ source: 'Openverse', title: strip(r.title), author: strip(r.creator) || 'see page', licence: ovLic(r.license, r.license_version), page: r.foreign_landing_url || r.url, preview: au ? r.url : (r.thumbnail || r.url), kind: au ? 'sound' : 'image', ...(au && r.duration ? { seconds: Math.round(r.duration / 100) / 10 } : {}), ...(r.provider || r.source ? { via: r.provider || r.source } : {}) }));
  },
  // Prelinger ephemeral films and Universal Newsreels: only items with a stated licence (ideas from broll-mcp, MIT: the trusted collections first)
  async prelinger(words, kind, n) {
    if (kind !== 'video') return [];
    const j = await get('prelinger', `https://archive.org/advancedsearch.php?q=${q(`(${words}) AND collection:(prelinger OR universal_newsreels OR ephemera) AND mediatype:movies AND licenseurl:*`)}&fl[]=identifier&fl[]=title&fl[]=creator&fl[]=year&fl[]=licenseurl&rows=${n}&output=json`);
    return (j?.response?.docs || []).map(d => ({ source: 'Prelinger / newsreels', title: strip(d.title) + (d.year ? ` (${d.year})` : ''), author: strip([].concat(d.creator || 'see page')[0]), licence: licOf(d.licenseurl), page: `https://archive.org/details/${d.identifier}`, preview: FX ? null : `https://archive.org/services/img/${d.identifier}`, kind: 'footage' }));
  },
  // The Met Open Access: public-domain works only, released as CC0 (v1.1 search; the old v1 search was retired 2026-10-01)
  async met(words, kind, n) {
    if (kind !== 'image') return [];
    const s = await get('met', `https://collectionapi.metmuseum.org/public/collection/v1.1/search?q=${q(words)}&hasImages=true&isPublicDomain=true&limit=${2 * n}&offset=0`), out = [];
    for (const id of (s?.objectIDs || []).slice(0, 2 * n)) { // one object at a time, well under the Met's 80 a second
      if (out.length >= n) break;
      const o = await get('met-object', `https://collectionapi.metmuseum.org/public/collection/v1/objects/${id}`).catch(() => null);
      if (o?.isPublicDomain && o.primaryImageSmall) out.push({ source: 'The Met', title: strip(o.title), author: strip(o.artistDisplayName) || 'unknown maker', licence: 'CC0', page: o.objectURL, preview: FX ? null : o.primaryImageSmall, kind: 'image' });
    }
    return out;
  },
  // Cleveland Museum of Art Open Access, CC0 only
  async cleveland(words, kind, n) {
    if (kind !== 'image') return [];
    const j = await get('cleveland', `https://openaccess-api.clevelandart.org/api/artworks/?q=${q(words)}&cc0=1&has_image=1&limit=${n}`);
    // each work's own status is checked, not only the query filter
    return (j?.data || []).filter(a => /cc0/i.test(a.share_license_status || '')).map(a => ({ source: 'Cleveland Museum of Art', title: strip(a.title), author: strip(a.creators?.[0]?.description) || 'unknown maker', licence: 'CC0', page: a.url, preview: a.images?.web?.url, kind: 'image' }));
  },
  // vibegif: 1,400 small CC0 animated overlays (direct-img/vibegif.direct-img.link), matched to the words on our side
  async vibegif(words, kind, n) {
    if (kind !== 'image') return [];
    const j = await get('vibegif', 'https://vibegif.direct-img.link/catalog.json'), W = words.toLowerCase().split(/\s+/).filter(w => w.length > 2);
    const score = it => W.filter(w => `${it.id} ${it.description} ${(it.tags || []).join(' ')}`.toLowerCase().includes(w)).length;
    return (j?.items || []).map(it => [score(it), it]).filter(([s]) => s).sort((a, b) => b[0] - a[0]).slice(0, n).map(([, it]) => ({ source: 'vibegif', title: strip(it.description || it.id), author: 'vibegif', licence: 'CC0', page: `https://vibegif.direct-img.link/${it.id}.gif`, preview: `https://vibegif.direct-img.link/${it.id}.gif`, kind: 'image', via: 'overlay, transparent' }));
  },
  // NASA GIBS: the Earth from orbit on a day (true colour, night lights, fires); words pick the layer, --bbox and --date narrow it
  async gibs(words, kind, n) {
    if (kind !== 'image') return [];
    const L = [['night|lights|dark', 'VIIRS_Black_Marble', '2016-01-01'], ['fire|flood|burn', 'MODIS_Terra_CorrectedReflectance_Bands721'], ['blue marble|whole earth|globe', 'BlueMarble_NextGeneration', '2004-08-01'], ['', 'VIIRS_SNPP_CorrectedReflectance_TrueColor']];
    const day = GIBS.date || new Date(Date.now() - 2 * 864e5).toISOString().slice(0, 10), box = GIBS.bbox || '-90,-180,90,180';
    const [, layer, fixed] = L.find(([re]) => !re || new RegExp(re, 'i').test(words));
    const t = fixed || day, url = `https://wvs.earthdata.nasa.gov/api/v1/snapshot?REQUEST=GetSnapshot&LAYERS=${layer}&CRS=EPSG:4326&TIME=${t}&BBOX=${box}&FORMAT=image/jpeg&WIDTH=1024&HEIGHT=512`;
    return [{ source: 'NASA GIBS', title: `${layer.replace(/_/g, ' ')}, ${t}`, author: 'NASA EOSDIS GIBS', licence: 'NASA data (not copyrighted; credit NASA)', page: `https://worldview.earthdata.nasa.gov/?l=${layer}&t=${t}`, preview: url, kind: 'image' }];
  },
  async pexels(words, kind, n) {
    const key = process.env.PEXELS_API_KEY; if (!key) return { need: 'PEXELS_API_KEY (free at pexels.com/api)' };
    const img = kind === 'image', j = await get('pexels', img ? `https://api.pexels.com/v1/search?query=${q(words)}&per_page=${n}` : `https://api.pexels.com/videos/search?query=${q(words)}&per_page=${n}`, { Authorization: key });
    return (img ? j?.photos : j?.videos || []).map(v => ({ source: 'Pexels', title: strip(v.alt || v.url?.split('/').filter(Boolean).pop()), author: img ? v.photographer : v.user?.name, licence: 'Pexels License', page: v.url, preview: img ? v.src?.medium : v.image, kind: img ? 'image' : 'footage' }));
  },
  async pixabay(words, kind, n) {
    const key = process.env.PIXABAY_API_KEY; if (!key) return { need: 'PIXABAY_API_KEY (free at pixabay.com/api/docs)' };
    const img = kind === 'image', j = await get('pixabay', `https://pixabay.com/api/${img ? '' : 'videos/'}?key=${q(key)}&q=${q(words)}&per_page=${Math.max(3, n)}`);
    return (j?.hits || []).map(h => ({ source: 'Pixabay', title: strip(h.tags), author: h.user, licence: 'Pixabay Content License', page: h.pageURL, preview: img ? h.webformatURL : h.videos?.tiny?.thumbnail, kind: img ? 'image' : 'footage' }));
  },
};
// Openverse gives the licence as a code ('by-nc', 'cc0', 'pdm') and a version
export function ovLic(l, v) { const L = String(l || '').toLowerCase(); if (!L) return ''; if (L === 'cc0') return 'CC0'; if (L === 'pdm') return 'Public domain'; if (L === 'sampling+') return `CC Sampling+${v ? ' ' + v : ''}`; if (/^(by|sa|nc|nd)/.test(L)) return `CC ${L.toUpperCase()}${v ? ' ' + v : ''}`; return L }
// the Prelinger and newsreel items carry creativecommons.org/licenses/publicdomain/
export function licOf(u) { const m = /creativecommons\.org\/(licenses|publicdomain)\/([a-z-]+)\/?([\d.]+)?/i.exec(u); if (!m) return u; if (m[1] === 'publicdomain' || m[2] === 'publicdomain') return m[2] === 'zero' ? 'CC0' : 'Public domain'; return `CC ${m[2].toUpperCase()}${m[3] ? ' ' + m[3] : ''}` }
// the licence ladder for one pick: ok, a note, or a stop
export function judge(lic, money, policy, hasProject) {
  const L = String(lic || '');
  if (!L) return { stop: 'no licence stated: not usable' };
  if (policy || hasProject) { const why = allowedBy(policy, L); if (why) return { stop: why }; }
  if (/\bNC\b|non-?commercial/i.test(L) && money) return { stop: `${L} is non-commercial (NC): not for a film that makes money` };
  if (/sampling\+/i.test(L) && money) return { stop: `${L} forbids advertising use: not for a film that makes money` };
  const notes = [];
  if (/sampling\+/i.test(L)) notes.push('credit needed; sampled or remixed only, never used whole, and not in an ad');
  if (/\bND\b|no-?deriv/i.test(L)) notes.push('ND: no edits allowed (no crop, grade or cut inside it)');
  if (/\bBY\b/i.test(L)) notes.push('credit needed');
  if (/\bSA\b/i.test(L)) notes.push('share-alike: the film may have to carry the same licence for that part');
  return { note: notes.join('; ') };
}

// a script's spoken lines: blank lines, headings, [YOU: ...] asks and stage notes left out, [PLANT]/[PAYOFF] marks taken off
export function scriptLines(t) {
  return String(t).split(/\r?\n/).map(l => l.replace(/\[(PLANT|PAYOFF)[^\]]*\]/gi, '').trim()).filter(l => l && !/^(#|\[YOU:|\(|>|---)/.test(l) && /[a-z]/i.test(l));
}
// the words a camera could film, from one line (ideas from ShortDeck, cut-as-code and b-roll-finder, MIT, in our own words):
// a {b-roll: words} note wins; names and concrete nouns first; a line of only ideas gets no search (draw it instead)
const STOPW = new Set('a an the and or but so of to in on at by for with from into onto over under about after before then than that this these those it its it\'s is are was were be been being have has had do does did not no yes you your we our they their he his she her i me my mine what which who whom whose why how when where there here very just really also only even more most much many some any every each all one two three can could would should will shall may might must like as if because while still again never always'.split(' '));
const ABSTRACT = new Set('idea ideas truth reason reasons thing things way ways time times question answer problem fact facts story history kind sort lot part point moment people everyone someone something nothing everything feel feeling felt think thought know knew believe mean meant matter happened happen happens wanted want need needed made make makes made say said tell told seem seemed became become called call left went came took gave began started ended stayed kept turned aboard away back down onto across around through later soon once first last next rode ran past'.split(' '));
// things that end like verbs (-ing, -ed) but can be filmed
const THINGS = new Set('king ring wing string spring sling building ceiling painting wedding morning evening clothing ceiling railing landing shed sled bread bed seed reed weed sled'.split(' '));
export function lineWords(line) {
  const note = /\{b-roll:\s*([^}]+)\}/i.exec(line); if (note) return { words: note[1].trim(), why: 'from the line\'s own b-roll note' };
  const toks = String(line).replace(/[“”"’]/g, "'").match(/[A-Za-z][A-Za-z'-]+/g) || [];
  const names = toks.filter((w, i) => i > 0 && /^[A-Z][a-z]/.test(w) && !STOPW.has(w.toLowerCase()));
  const nouns = toks.map(w => w.toLowerCase().replace(/'s$/, '')).filter(w => w.length > 3 && !STOPW.has(w) && !ABSTRACT.has(w) && (THINGS.has(w) || !/(ly|ing|ed)$/.test(w)));
  const words = [...new Set([...names, ...nouns].map(w => w.toLowerCase()))].slice(0, 4);
  if (!words.length) return { words: '', why: 'nothing on this line a camera could film; a diagram, a title or the speaker' };
  return { words: words.join(' '), why: names.length ? 'names first' : '' };
}
const GIBS = {}; // --bbox minLat,minLon,maxLat,maxLon and --date YYYY-MM-DD for the gibs source
export async function search(words, o) {
  const policy = pickPolicy(o.policy, o['credit-ok'], o.project ? policyOf(o.project) : null), hasProject = !!o.project;
  if (o.bbox) GIBS.bbox = String(o.bbox); if (o.date) GIBS.date = String(o.date);
  // gibs (a satellite view) and vibegif (overlays) answer only when named in --sources
  const kind = o.kind || 'video', n = Math.min(20, +o.n || 6), money = /^y/i.test(o.money || ''), want = String(o.sources || (o.kind === 'audio' ? 'openverse' : 'commons,archive,prelinger,nasa,openverse,met,cleveland,pexels,pixabay')).split(',').map(s => s.trim()).filter(s => SOURCES[s]);
  const out = [], needs = [];
  for (const s of want) { if (kind === 'audio' && s !== 'openverse') continue; try { const r = await SOURCES[s](words, kind, n); if (r && r.need) needs.push(r.need); else out.push(...(r || []).filter(x => x.licence && x.title)) } catch (e) { needs.push(`${s}: ${String(e.message || e).slice(0, 80)}`) } }
  return { list: out.map((r, i) => ({ n: i + 1, ...r, ...judge(r.licence, money, policy, hasProject) })), needs, money, policy: describe(policy) };
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  try {
    const a = process.argv.slice(2), o = {}, pos = [];
    for (let i = 0; i < a.length; i++) if (a[i].startsWith('--')) o[a[i].slice(2)] = a[i + 1] === undefined || a[i + 1].startsWith('--') ? true : a[++i]; else pos.push(a[i]);
    const cmd = pos.shift();
    if (cmd === 'search') {
      const words = pos.join(' ').trim(); if (!words) throw Error('node scripts/stock.mjs search "<words from the line>" [--project <folder>] [--kind video|image] [--money yes]');
      const r = await search(words, o);
      console.log(r.list.length ? r.list.map(x => `${String(x.n).padStart(2)}. ${x.title} (${x.source}${x.via ? ', ' + x.via : ''}${x.seconds ? ', ' + x.seconds + ' s' : ''})\n    ${x.licence}, by ${x.author}${x.stop ? `\n    STOP ${x.stop}` : x.note ? `\n    ${x.note}` : ''}\n    ${x.page}`).join('\n') : `Nothing with a stated licence for "${words}". Try fewer, plainer words (the thing seen, not the idea).`);
      if (r.needs.length) console.log(`\nNot searched: ${r.needs.join('; ')}`);
      console.log(`Rights policy: ${r.policy}${r.policy === 'no policy yet' && !o.project ? ' (each result shows its licence; pass --project or --policy to hold them to one)' : ''}`);
      if (o.project) { const d = path.join(o.project, 'stock'); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'search.json'), JSON.stringify({ words, money: r.money, at: new Date().toISOString(), list: r.list }, null, 2)); console.log(`\nSaved. Take one: node scripts/stock.mjs take ${o.project} <number> --line "the script line it covers"`) }
      process.exit(0);
    }
    if (cmd === 'lines') {
      // b-roll for every line of a script in one sheet: the seen words of each line searched, nothing repeated between lines
      const [file] = pos; if (!file || !fs.existsSync(file)) throw Error('node scripts/stock.mjs lines script.txt [--project <folder>] [--kind video|image] [--n 3] [--money yes] [--sources ...]');
      const L = scriptLines(fs.readFileSync(file, 'utf8')), n = Math.min(8, +o.n || 3), seen = new Set(), out = [];
      for (const [i, line] of L.entries()) {
        const w = lineWords(line), row = { n: i + 1, line, words: w.words, why: w.why, list: [] };
        if (w.words) { const r = await search(w.words, { ...o, n: n + 3 }); row.list = r.list.filter(x => !x.stop && !seen.has(x.page)).slice(0, n).map((x, k) => ({ ...x, n: k + 1 })); row.list.forEach(x => seen.add(x.page)); if (r.needs.length) row.needs = r.needs }
        out.push(row);
      }
      const md = out.map(r => `## ${r.n}. ${r.line}\n` + (r.words ? `search: "${r.words}"${r.why ? ` (${r.why})` : ''}\n` + (r.list.length ? r.list.map(x => `- L${r.n}.${x.n} ${x.title} (${x.source}${x.via ? ', ' + x.via : ''}${x.seconds ? ', ' + x.seconds + ' s' : ''}), ${x.licence}${x.note ? '; ' + x.note : ''}\n  ${x.page}`).join('\n') : 'nothing licensed found: try plainer words (`{b-roll: ...}` on the line), or draw it') : `no picture search: ${r.why}`)).join('\n\n');
      console.log(md + `\n\n${out.filter(r => r.list.length).length} of ${out.length} lines have candidates.`);
      if (o.project) { const d = path.join(o.project, 'stock'); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, 'lines.json'), JSON.stringify({ script: path.resolve(file), money: /^y/i.test(o.money || ''), at: new Date().toISOString(), lines: out }, null, 2)); fs.writeFileSync(path.join(d, 'lines.md'), `# B-roll candidates\n\nPick with: node scripts/stock.mjs take ${o.project} L<line>.<n>\n\n${md}\n`); console.log(`Saved ${path.join(d, 'lines.md')}. Take one: node scripts/stock.mjs take ${o.project} L1.1`) }
      process.exit(0);
    }
    if (cmd === 'take') {
      const [proj, num] = pos; if (!proj || !num) throw Error('node scripts/stock.mjs take <project> <number> [--line "..."]');
      let x, S;
      const m = /^L(\d+)\.(\d+)$/i.exec(num);
      if (m) { // a pick from the per-line sheet carries its own line
        const lf = path.join(proj, 'stock', 'lines.json'); if (!fs.existsSync(lf)) throw Error(`no lines sheet in ${proj}: run stock.mjs lines script.txt --project ${proj} first`);
        const row = JSON.parse(fs.readFileSync(lf, 'utf8')).lines.find(r => r.n === +m[1]); x = row && row.list.find(r => r.n === +m[2]);
        if (!x) throw Error(`no candidate ${num} on the lines sheet`); if (!o.line || o.line === true) o.line = row.line;
      } else {
        const sf = path.join(proj, 'stock', 'search.json'); if (!fs.existsSync(sf)) throw Error(`no search saved in ${proj}: run stock.mjs search "<words>" --project ${proj} first`);
        S = JSON.parse(fs.readFileSync(sf, 'utf8')); x = S.list.find(r => r.n === +num); if (!x) throw Error(`no result ${num} in the last search (1 to ${S.list.length})`);
      }
      if (x.stop) { console.error(`Refused: ${x.title}: ${x.stop}. Pick another result.`); process.exit(2) }
      { const why = allowedBy(policyOf(proj), x.licence); if (why) { console.error(`Refused: ${x.title}: ${why}. Pick another result.`); process.exit(2) } } // the policy now, not when the search ran
      const base = (x.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'pick') + '-' + x.source.split(' ').pop().toLowerCase();
      const dir = path.join(proj, 'assets', 'stock'); fs.mkdirSync(dir, { recursive: true });
      let saved = '';
      saved = await savePreview(x, dir, base, proj);
      addRights(proj, base, x);
      fs.mkdirSync(path.join(proj, 'stock'), { recursive: true });
      fs.appendFileSync(path.join(proj, 'stock', 'picks.md'), `- ${base}: ${x.title} (${x.source}, ${x.licence}, ${x.author}) ${x.page}${o.line && o.line !== true ? `\n  for: "${o.line}"` : ''}${x.note ? `\n  ${x.note}` : ''}\n`);
      console.log(`Taken: ${x.title}\n  preview: ${saved || 'none (open the page)'}\n  rights.md: row added (${x.licence}${x.note ? '; ' + x.note : ''})\n  Get the full file from ${x.page} at the size the edit needs; it must add what the words do not (guides/editing.md).`);
      process.exit(0);
    }
    throw Error('node scripts/stock.mjs search "<words>" [--project <folder>] | lines script.txt [--project <folder>] | take <project> <number|L<line>.<n>> [--line "..."]');
  } catch (e) { if (e?.code) throw e; throw Error(String(e?.message || e).trim().split(/\r?\n/).map(s => s.replace(/\.$/, '')).join('; ')) }
}
// shared with sounddesign.mjs find: the preview saved beside the project, and its row on rights.md
export async function savePreview(x, dir, base, proj) {
      if (x.preview) {
        const ext = (/\.(jpe?g|png|webp|gif|mp3|ogg|wav|flac)(\?|$)/i.exec(x.preview) || [, x.kind === 'sound' ? 'mp3' : 'jpg'])[1].toLowerCase(), f = path.join(dir, `${base}-preview.${ext}`);
        if (/^file:/.test(x.preview)) fs.copyFileSync(fileURLToPath(x.preview), f);
        else { const r = await fetch(x.preview, { signal: AbortSignal.timeout(30000) }); if (!r.ok) throw Error(`the preview did not download (${r.status}); open ${x.page}`); fs.writeFileSync(f, Buffer.from(await r.arrayBuffer())) }
        return path.relative(proj, f).replace(/\\/g, '/');
      }
      return '';
}
export function addRights(proj, base, x) {
      const rf = path.join(proj, 'rights.md');
      if (!fs.existsSync(rf)) fs.writeFileSync(rf, `# Rights: ${(() => { try { return JSON.parse(fs.readFileSync(path.join(proj, 'project.json'), 'utf8')).title } catch { return path.basename(path.resolve(proj)) } })()}\n\n| Asset | Kind | Source | Licence | Proof | Credit |\n|---|---|---|---|---|---|\n\n## Labels\n\n**AI made or changed something that looks real:** no\n\n**Paid promotion, free product or affiliate links:** no\n\n**Made for kids:** no\n`);
      const cell = s => String(s).replace(/\|/g, '/').replace(/\n/g, ' ');
      const row = `| ${cell(base)} | ${x.kind} | ${cell(x.page)} | ${cell(x.licence)} | licence on the source page, saved ${new Date().toISOString().slice(0, 10)} | ${cell(/\bBY\b/.test(x.licence) || /^NASA/.test(x.source) ? `${x.title}, ${x.author}, ${x.licence}, ${x.via || x.source}` : '-')} |`;
      let t = fs.readFileSync(rf, 'utf8'); if (t.split('\n').some(l => l.startsWith(`| ${cell(base)} |`))) return; // taken before: one row
      const L = t.split('\n'), h = L.findIndex(l => /^\| Asset/.test(l));
      if (h < 0) t = t.trimEnd() + `\n\n| Asset | Kind | Source | Licence | Proof | Credit |\n|---|---|---|---|---|---|\n${row}\n`;
      else { let e = h + 2; while (e < L.length && /^\|/.test(L[e])) e++; L.splice(e, 0, row); t = L.join('\n') }
      fs.writeFileSync(rf, t);
}
