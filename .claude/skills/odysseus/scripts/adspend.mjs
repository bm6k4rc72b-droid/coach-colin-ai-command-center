#!/usr/bin/env node
// Paid ads, read and planned, never run: what an ad account's export says (what to cut, what is tired, what wins), whether two
// variants really differ, and a campaign plan the maker launches themself. Nothing here logs in, spends, posts or changes an account.
//   node scripts/adspend.mjs audit <export.csv> [--min 1000]     a Meta, Google or TikTok Ads export: cut, tired, keep, too early
//   node scripts/adspend.mjs compare --a 12/400 --b 17/410        clicks/views (or results/clicks) of two variants: a winner, or how many more views
//   node scripts/adspend.mjs plan --budget 300 --days 10 --goal calls --ads 3 [--platform meta] [--area "..."] [--finance yes] [--out plan.md]
//   node scripts/adspend.mjs test
// A connector that can act on an ad account (a Meta, Google or TikTok Ads tool) is a plug-in: it is used only after the maker says
// yes to that exact action at run time, with the amount stated, and never to raise a budget, launch or pause on its own.
// Guide: guides/ads.md, "Paid ads: read, plan, never run".
// Built from: AgriciDaniel/claude-ads (MIT), nowork-studio/notfair-plugin (MIT), thatrebeccarae/claude-marketing (MIT), logly/mureo
// (Apache-2.0) and Ryze-AI-Adgent/marketing-engineering-skills, the audit questions; Yuzzyuk/marketing-os (MIT), ad fatigue;
// ianarawjo/evalstats and dolev31/lasagna (Apache-2.0), an interval before calling a winner; adkit/ads-skills (MIT), kLOsk/adloop
// (MIT), fourteenwm/ppc-ai-skills (MIT), XuHo-IT/Content-Agent-Kit (MIT) and ProjectDXAI/labrat (MIT), the plan with a spend preview.
// The code is our own.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { csv, writeNew } from './ads.mjs';

// ---------- reading an export from any of the three ad managers ----------
const COLS = {
  // the finest level wins: an ad, else an ad set or ad group, else a campaign (an ad export also has a campaign column)
  ad: [/^(ad name|ad|ad_name|creative name|ad creative)$/, /^(ad set name|ad set|adset name|adgroup name|ad group name|ad group)$/, /^(campaign name|campaign)$/],
  day: /^(day|date|reporting starts|date start|stat_time_day|by day)$/,
  spend: /^(amount spent.*|cost|spend|total cost|cost \(.*\))$/,
  impr: /^(impressions|impr\.?|impression)$/,
  clicks: [/^(link clicks|clicks \(destination\)|clicks)$/, /^clicks \(all\)$/],
  results: /^(results|conversions|conv\.?|leads|calls|purchases|website purchases)$/,
  freq: /^(frequency)$/,
};
// a number as ad managers write it: $1,200.50, 1.234,56 (Europe), 12.000 views, (12.50) for a minus, 3% . whole says the column holds counts
export function num(v, whole = false) {
  let t = String(v ?? '').trim(); const neg = /^\(.*\)$/.test(t) || /^-|-$/.test(t.replace(/[^0-9.,-]/g, '')); t = t.replace(/[^0-9.,]/g, ''); if (!t) return 0;
  const lc = t.lastIndexOf(','), ld = t.lastIndexOf('.');
  if (lc >= 0 && ld >= 0) t = lc > ld ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '');
  else if (lc >= 0) t = /^\d{1,3}(,\d{3})+$/.test(t) ? t.replace(/,/g, '') : t.replace(/,/g, '.').replace(/\.(?=.*\.)/g, '');
  else if (ld >= 0 && (/^\d{1,3}(\.\d{3}){2,}$/.test(t) || whole && /^\d{1,3}(\.\d{3})+$/.test(t))) t = t.replace(/\./g, '');
  const n = Number(t); return Number.isFinite(n) ? (neg ? -n : n) : 0;
}
// a day as a number to sort by: 2026-12-08, 12/8/2026 (as US exports write it), 8.12.2026, Dec 8, 2026. NaN when it cannot be read
export function dayNum(d) {
  const t = String(d || '').trim(); let m;
  if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(t))) return Date.UTC(+m[1], m[2] - 1, +m[3]);
  if ((m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(t))) return Date.UTC(+m[3], m[1] - 1, +m[2]);
  if ((m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})/.exec(t))) return Date.UTC(+m[3], m[2] - 1, +m[1]);
  const p = Date.parse(t); return Number.isFinite(p) ? p : NaN;
}
// the decimal mark of a whole column, read once, so 1.234 and € 1.234,00 in one export are read the same way
export function colStyle(values) {
  const v = values.map(x => String(x ?? '').replace(/[^0-9.,]/g, '')).filter(Boolean);
  if (v.some(x => /,\d{1,2}$/.test(x) || /\.\d{3},/.test(x))) return 'eu';
  if (v.some(x => /\.\d{1,2}$/.test(x) || /,\d{3}\./.test(x))) return 'us';
  return null;
}
const styled = (v, style, whole) => { if (!style) return num(v, whole); let t = String(v ?? '').trim(); const neg = /^\(.*\)$/.test(t) || /^-/.test(t.replace(/[^0-9.,-]/g, '')); t = t.replace(/[^0-9.,]/g, ''); t = style === 'eu' ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, ''); const n = Number(t); return Number.isFinite(n) && t ? (neg ? -n : n) : 0 };
// days in one export are all written the same way: a first part over 12 means day/month, a second part over 12 means month/day.
// When every day could be either, the file's own order is kept rather than a guess
export function dayOrder(days) {
  const sl = days.map(d => /^(\d{1,2})[/.](\d{1,2})[/.](\d{4})/.exec(String(d).trim())); let dm = null;
  if (sl.every(Boolean)) { const as = f => sl.map(m => f ? Date.UTC(+m[3], m[2] - 1, +m[1]) : Date.UTC(+m[3], m[1] - 1, +m[2])), span = a => Math.max(...a) - Math.min(...a);
    if (sl.some(m => +m[1] > 12)) dm = true; else if (sl.some(m => +m[2] > 12)) dm = false; else { const x = span(as(true)), y = span(as(false)); if (x === y) return null; dm = x < y } // both readable: the reading that puts the days closest together
    return as(dm) }
  const n = days.map(d => /^\d{4}-\d{1,2}-\d{1,2}/.test(String(d).trim()) || /[a-z]/i.test(d) ? dayNum(d) : NaN); return n.every(Number.isFinite) ? n : null;
}
// a totals row is named only that (Total, Total: Account, Grand total) or has no name at all; an ad called Total Clearance Sale is an ad
const TOTAL = /^\s*(total|totals|grand total|summary|all|overall)\s*(:.*)?$|^[\s\-–—]*$/i;
export function readExport(text) {
  const lines = String(text).replace(/^\uFEFF/, '').split(/\r?\n/); let rows = [], c = {}, first = null;
  for (let skip = 0; skip <= 5 && skip < lines.length; skip++) { // Google puts a title line or two above the header
    rows = csv(lines.slice(skip).join('\n')); if (!rows.length) continue;
    const keys = Object.keys(rows[0]), pick = re => { for (const r of [].concat(re)) { const k = keys.find(x => r.test(x)); if (k) return k } };
    c = Object.fromEntries(Object.entries(COLS).map(([k, re]) => [k, pick(re)]));
    c.campaign = pick(/^(campaign name|campaign)$/); c.set = pick(/^(ad set name|ad set|adset name|adgroup name|ad group name|ad group)$/);
    first ||= { rows, c }; if (c.ad && c.spend && c.impr) break;
  }
  if (!(c.ad && c.spend && c.impr) && first) ({ rows, c } = first);
  if (!rows.length) throw Error('The export has no rows under its header');
  const miss = ['ad', 'spend', 'impr'].filter(k => !c[k]); if (miss.length) throw Error(`This export has no ${miss.map(k => ({ ad: 'ad or campaign name', spend: 'amount spent / cost', impr: 'impressions' }[k])).join(', ')} column. Export by ad with spend, impressions, clicks and results (by day, to see tired ads)`);
  const keep = rows.filter(r => ![c.ad, c.set, c.campaign].filter(Boolean).some(k => r[k] && TOTAL.test(r[k]) && /\S/.test(r[k])) && !TOTAL.test(r[c.ad] || ''));
  const st = Object.fromEntries(['spend', 'impr', 'clicks', 'results', 'freq'].map(k => [k, c[k] ? colStyle(keep.map(r => r[c[k]])) : null]));
  const val = (r, k, whole) => c[k] ? styled(r[c[k]], st[k], whole) : 0;
  return keep.map((r, i) => ({ ad: r[c.ad], where: [c.campaign && c.campaign !== c.ad ? r[c.campaign] : '', c.set && c.set !== c.ad ? r[c.set] : ''].filter(Boolean).join(' / '), day: c.day ? r[c.day] : '', spend: val(r, 'spend'), impr: val(r, 'impr', true), clicks: val(r, 'clicks', true), results: val(r, 'results', true), freq: val(r, 'freq'), order: i }));
}
export function auditRows(rows, min = 1000) {
  const by = new Map(); for (const r of rows) { const k = r.ad + '\u0000' + (r.where || ''); (by.get(k) || by.set(k, []).get(k)).push(r) } // an ad name reused in another campaign is another ad
  const names = new Map(); for (const k of by.keys()) { const n = k.split('\u0000')[0]; names.set(n, (names.get(n) || 0) + 1) }
  const ads = [...by].map(([k, d]) => { const s = key => d.reduce((a, r) => a + r[key], 0), [n, w] = k.split('\u0000'); return { ad: names.get(n) > 1 && w ? `${n} (${w})` : n, days: d, spend: s('spend'), impr: s('impr'), clicks: s('clicks'), results: s('results') } });
  const total = ads.reduce((a, x) => a + x.spend, 0), done = ads.filter(x => x.results > 0), cpa = done.length ? done.reduce((a, x) => a + x.spend, 0) / done.reduce((a, x) => a + x.results, 0) : null;
  for (const x of ads) {
    x.ctr = x.impr ? x.clicks / x.impr : 0; x.cpa = x.results ? x.spend / x.results : null;
    const d = x.days.filter(r => r.day), dn = dayOrder(d.map(r => r.day)); if (dn) d.forEach((r, i) => { r.t = dn[i] }); d.sort((a, b) => dn ? a.t - b.t : a.order - b.order); const h = Math.floor(d.length / 2); // unreadable or two-way days keep the file's order
    if (d.length >= 4) { const ctr = p => { const i = p.reduce((a, r) => a + r.impr, 0); return i ? p.reduce((a, r) => a + r.clicks, 0) / i : 0 }, a = ctr(d.slice(0, h)), b = ctr(d.slice(h)); x.drop = a ? 1 - b / a : 0; x.freqUp = d[d.length - 1].freq > d[0].freq }
    // money first: spend with nothing to show is cut however few views it had
    if (x.spend > 0 && !x.impr) x.call = 'cut', x.why = `spent ${x.spend.toFixed(2)} and was shown to nobody: check the ad is approved and running`;
    else if (!x.results && cpa && x.spend >= 2 * cpa) x.call = 'cut', x.why = `spent ${x.spend.toFixed(2)} with no result, twice what a result costs elsewhere (${cpa.toFixed(2)})`;
    else if (x.impr < min) x.call = 'too early', x.why = `${x.impr} views; judge it after ${min}`;
    else if (x.cpa && cpa && x.cpa > 2 * cpa) x.call = 'cut', x.why = `a result costs ${x.cpa.toFixed(2)}, over twice the account's ${cpa.toFixed(2)}`;
    else if (x.drop >= 0.3) x.call = 'tired', x.why = `clicks per view fell ${Math.round(x.drop * 100)}% from the first half of its days to the second${x.freqUp ? ', as the same people saw it more often' : ''}: make a new version, same offer`;
    else if (!x.results && !cpa) x.call = 'no results yet', x.why = 'nothing in the account has a result yet: check the goal and tracking before judging ads';
    else x.call = 'keep', x.why = x.cpa ? `a result costs ${x.cpa.toFixed(2)}` : 'within the account\'s range';
  }
  const wasted = ads.filter(x => x.call === 'cut').reduce((a, x) => a + x.spend, 0);
  return { ads: ads.sort((a, b) => b.spend - a.spend), total, cpa, wasted };
}
function audit(o) {
  const f = o._[1]; if (!f) throw Error('node scripts/adspend.mjs audit <export.csv>   (exported from the ad manager by ad, ideally by day)');
  const r = auditRows(readExport(fs.readFileSync(f, 'utf8')), Number(o.min) || 1000);
  console.log(`${r.ads.length} ads, ${r.total.toFixed(2)} spent${r.cpa ? `, ${r.cpa.toFixed(2)} per result across the account` : ''}${r.wasted ? `; ${r.wasted.toFixed(2)} (${Math.round(100 * r.wasted / r.total)}%) on ads to cut` : ''}.`);
  for (const x of r.ads) console.log(`  ${x.call.toUpperCase().padEnd(14)} ${x.ad}: ${x.why}`);
  console.log('Nothing was changed in the account. The maker pauses or edits ads themself; a new version of a tired ad changes one thing (guides/ads.md).');
}

// ---------- did the variant really win ----------
// Wilson's interval for one rate, and Newcombe's for the gap between two: it stays honest at zero and on small counts, where the
// plain (Wald) interval calls winners that are not there. A winner also needs at least 10 successes between the two and 30 trials each
const wilson = (x, n, z = 1.96) => { const p = x / n, d = 1 + z * z / n, c = (p + z * z / (2 * n)) / d, h = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d; return [Math.max(0, c - h), Math.min(1, c + h)] };
export function compareRates(a, b) {
  const [x1, n1] = a, [x2, n2] = b; if (a.length !== 2 || b.length !== 2 || ![x1, n1, x2, n2].every(Number.isInteger) || !(n1 > 0 && n2 > 0) || x1 > n1 || x2 > n2 || x1 < 0 || x2 < 0) throw Error('Give each as successes/trials, like 12/400 (clicks out of views)');
  const p1 = x1 / n1, p2 = x2 / n2, d = p2 - p1, [l1, u1] = wilson(x1, n1), [l2, u2] = wilson(x2, n2);
  const lo = d - Math.sqrt((p2 - l2) ** 2 + (u1 - p1) ** 2), hi = d + Math.sqrt((u2 - p2) ** 2 + (p1 - l1) ** 2);
  const enough = x1 + x2 >= 10 && Math.min(n1, n2) >= 30, sure = enough && (lo > 0 || hi < 0);
  const gap = Math.abs(d), need = gap ? Math.ceil(7.84 * (p1 * (1 - p1) + p2 * (1 - p2)) / gap ** 2) : Infinity;
  return { p1, p2, d, lo, hi, enough, winner: sure ? (d > 0 ? 'B' : 'A') : null, need: sure ? 0 : Number.isFinite(need) ? Math.max(0, need - Math.min(n1, n2)) : null };
}
function compare(o) {
  const parse = s => String(s || '').split('/').map(x => x.trim() === '' ? NaN : Number(x.replace(/,/g, ''))); if (!o.a || !o.b) throw Error('node scripts/adspend.mjs compare --a 12/400 --b 17/410');
  const r = compareRates(parse(o.a), parse(o.b)), pc = v => (100 * v).toFixed(2) + '%';
  const why = r.winner ? `${r.winner} wins: the range does not cross zero.` : !r.enough ? 'No winner yet: too few to judge (a winner needs at least 10 clicks between the two and 30 views each).' : 'No winner yet: the range crosses zero.';
  const more = r.winner ? '' : r.need === null ? ' The two are level so far; let both run.' : r.need > 0 ? ` About ${r.need} more views each would show a gap this size, if it is real.` : '';
  console.log(`A ${pc(r.p1)}, B ${pc(r.p2)}; B minus A is ${pc(r.d)} (95% sure it lies between ${pc(r.lo)} and ${pc(r.hi)}).\n${why}${more}`);
}

// ---------- a campaign plan, run by the maker ----------
function plan(o) {
  const budget = Number(o.budget), days = Number(o.days), ads = o.ads === undefined ? 2 : Number(o.ads), plat = String(o.platform || 'meta').toLowerCase();
  if (!(budget > 0) || !Number.isInteger(days) || days < 1) throw Error('node scripts/adspend.mjs plan --budget 300 --days 10 --goal calls --ads 3   (the whole budget, in the account\'s currency, over a whole number of days)');
  if (!Number.isInteger(ads) || ads < 1 || ads > 6) throw Error('--ads is how many ads in the test, a whole number from 1 to 6');
  if (!['meta', 'google', 'tiktok', 'youtube'].includes(plat)) throw Error('--platform is meta, google, tiktok or youtube');
  const goal = o.goal && o.goal !== true ? o.goal : 'leads', daily = budget / days, perAd = daily / ads, out = o.out && o.out !== true ? o.out : 'campaign-plan.md';
  const thin = perAd < 5 ? `\n- **The budget is thin:** ${perAd.toFixed(2)} a day per ad. Fewer ads (${Math.max(1, Math.floor(daily / 5))}) or more days give each enough views to judge.` : '';
  const fin = /^(yes|y|true|1)$/i.test(String(o.finance || '')) ? `\n- **Finance in the ad** ("$0 down", monthly payments, credit approval): on Meta this is a Special Ad Category (credit), which narrows who it can reach; the small print (APR, terms) goes in the ad. The client signs off the exact wording.` : '';
  writeNew(out, `# Campaign plan (DRY RUN, ${new Date().toISOString().slice(0, 10)})

Nothing has been launched or paid for. The maker sets this up in their own ${plat} ad account; the agent never logs in, spends or changes an account.

| | |
|---|---|
| Platform | ${plat} |
| Goal | ${goal} (one goal per campaign) |
| Whole budget | ${budget.toFixed(2)} over ${days} days, a cap, never raised without the maker's yes |
| Each day | ${daily.toFixed(2)} (${perAd.toFixed(2)} per ad) |
| Ads | ${ads}, each one change from the control (ads.mjs variants) |
| Area | ${o.area && o.area !== true ? o.area : '(where the buyers are: ask the client)'} |

## Structure
- One campaign, one ad set with the area and goal, ${ads} ads in it. Let the platform share the money between the ads.
- Do not edit the ads for the first 3 days: each edit restarts the platform's learning.

## Check-ins
- Day 3: is every ad being shown? Export by ad and day, then: node scripts/adspend.mjs audit <export.csv>
- Day ${Math.max(4, Math.round(days / 2))}: cut what the audit says to cut; a tired ad gets a new version.
- Day ${days}: compare the best two (adspend.mjs compare), log what it cost and earned (loop.mjs result --spent --earned).${thin}${fin}

## Before it goes live
- Every claim in the ad is true and provable; the price and offer match the client's own listing.
- The AI parts are labelled where the platform asks (rights.mjs --disclose --for ${plat}).
- The maker presses the button.
`);
  console.log(`DRY RUN: ${out} written (${budget.toFixed(2)} over ${days} days, ${daily.toFixed(2)} a day, ${ads} ads). Nothing launched, nothing spent.`);
}

// ---------- self-test ----------
function test() {
  let bad = 0; const T = (t, f) => { let ok = false; try { ok = !!f() } catch { } if (!ok) bad++; console.log((ok ? 'ok  ' : 'FAIL') + ' ' + t) };
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'adspend test ')), days = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'];
  const meta = 'Ad name,Day,Amount spent (USD),Impressions,Link clicks,Results,Frequency\n' + [
    ...days.map((d, i) => `Civic hook A,${d},10,2000,${[60, 58, 30, 25][i]},${[2, 2, 1, 1][i]},${1 + i * 0.4}`),
    ...days.map(d => `Truck lot,${d},20,1500,10,0,1.1`),
    ...days.map(d => `Rio steady,${d},8,1800,40,2,1.2`),
    'New one,2026-12-04,2,300,4,0,1', 'Total,,,,,,'].join('\n');
  const r = auditRows(readExport(meta)), get = n => r.ads.find(x => x.ad === n);
  T('audit: an ad that spends with no result is cut', () => get('Truck lot').call === 'cut' && r.wasted === 80);
  T('audit: clicks per view falling by half marks an ad tired', () => get('Civic hook A').call === 'tired' && /fell \d+%[\s\S]*more often/.test(get('Civic hook A').why));
  T('audit: a steady ad is kept, a new one is too early, the total row ignored', () => get('Rio steady').call === 'keep' && get('New one').call === 'too early' && r.ads.length === 4);
  const google = 'Campaign,Day,Cost,Impr.,Clicks,Conversions\nSpring,2026-12-01,"$1,200.50","12,000",300,10\n';
  T('audit: a Google export with its own column names is read', () => { const g = readExport(google)[0]; return g.spend === 1200.5 && g.impr === 12000 && g.results === 10 });
  const lvl = readExport('Campaign name,Ad set name,Ad name,Day,Amount spent (USD),Impressions,Link clicks,Results\nSpring,Set,Hook A,2026-12-01,10,2000,40,5\nSpring,Set,Hook B,2026-12-01,10,2000,40,0\n');
  T('audit: an ad-level export is judged by ad, not merged by its campaign', () => lvl.length === 2 && lvl[0].ad === 'Hook A' && lvl[1].ad === 'Hook B');
  T('audit: European, US, bracketed and dotted-thousand numbers are read', () => num('1.234,56') === 1234.56 && num('$1,200.50') === 1200.5 && num('(12.50)') === -12.5 && num('12.000', true) === 12000 && num('12,5') === 12.5 && num('1.234.567') === 1234567);
  const us = ['12/8/2026', '12/9/2026', '12/10/2026', '12/11/2026'], ux = auditRows(readExport('Ad name,Day,Amount spent,Impressions,Link clicks,Results\n' + [2, 3, 0, 1].map(i => `Hook,${us[i]},10,2000,${[60, 58, 30, 25][i]},1`).join('\n')))
  T('audit: US dates are put in day order before looking for a tired ad', () => ux.ads[0].call === 'tired');
  T('audit: a TikTok "Clicks (destination)" column is read', () => readExport('Ad name,Cost,Impressions,Clicks (destination)\nx,5,1000,12\n')[0].clicks === 12);
  const burn = auditRows(readExport('Ad name,Amount spent,Impressions,Link clicks,Results\nGood,100,20000,400,10\nBurner,450,900,3,0\nGhost,300,0,0,0\n')), bz = n => burn.ads.find(x => x.ad === n).call;
  T('audit: big spend with no result is cut even on few views, and spend shown to nobody is cut', () => bz('Burner') === 'cut' && bz('Ghost') === 'cut' && bz('Good') === 'keep');
  const gg = auditRows(readExport('Ad performance report\n"All time"\nCampaign,Ad group,Cost,Impr.,Clicks,Conversions\nBrand,Ad group 1,100,20000,400,10\nGeneric,Ad group 1,400,20000,300,0\nGeneric,Ad group 2,50,5000,80,5\nTotal: Account,--,550,45000,780,15\n'));
  T('audit: Google title lines are skipped, a reused ad group name stays two ads, the total row is dropped', () => gg.ads.length === 3 && gg.total === 550 && gg.ads.find(x => /Generic/.test(x.ad) && /Ad group 1/.test(x.ad)).call === 'cut');
  T('audit: ads named All-wheel drive promo or Total Clearance Sale are ads, not totals', () => { const r = auditRows(readExport('Ad name,Amount spent,Impressions,Link clicks,Results\nGood,100,20000,400,10\nAll-wheel drive promo,500,20000,100,0\nTotal Clearance Sale,300,20000,90,0\nTotal,900,60000,590,10\n')); return r.ads.length === 3 && r.total === 900 && r.ads.filter(x => x.call === 'cut').length === 2 })
  T('audit: a TikTok "-" summary row is dropped', () => readExport('Ad name,Cost,Impressions,Clicks (destination)\nx,5,1000,12\n-,5,1000,12\n').length === 1);
  const uk = ['29/11/2026', '30/11/2026', '01/12/2026', '02/12/2026'], ukr = auditRows(readExport('Ad name,Day,Amount spent,Impressions,Link clicks,Results\n' + [2, 3, 0, 1].map(i => `Hook,${uk[i]},10,2000,${[60, 58, 30, 25][i]},1`).join('\n')));
  T('audit: UK dates (day first) are put in day order', () => ukr.ads[0].call === 'tired');
  T('audit: one column is read one way: 1.234 next to 1.234,00 is a thousand and more', () => { const r = readExport('Ad name,Amount spent,Impressions\na,"€ 1.234,00",1000\nb,1.234,1000\n'); return r[0].spend === 1234 && r[1].spend === 1234 });
  T('compare: zero against three of three is too few to call', () => !compareRates([0, 3], [3, 3]).winner && !compareRates([0, 50], [4, 50]).winner && !compareRates([1, 20], [6, 20]).winner);
  T('compare: nothing on either side says to let both run', () => compareRates([0, 1000], [0, 1000]).need === null);
    let e = ''; try { readExport('Name,Views\nx,1\n') } catch (x) { e = x.message } T('audit: an export missing spend is refused with what to export', () => /amount spent[\s\S]*Export by ad/.test(e));
  const a = compareRates([12, 400], [17, 410]), b = compareRates([40, 2000], [80, 2000]);
  T('compare: a small sample is not a winner and says how many more views', () => !a.winner && a.need > 0);
  T('compare: a clear gap on enough views is a winner', () => b.winner === 'B' && b.lo > 0);
  e = ''; try { compareRates([5, 3], [1, 10]) } catch (x) { e = x.message } T('compare: more clicks than views is refused', () => /successes\/trials/.test(e));
  e = ''; try { compareRates([NaN, 400], [17, 410]) } catch (x) { e = x.message } T('compare: a word where a number goes is refused', () => /successes\/trials/.test(e));
  const out = path.join(D, 'plan.md'); plan({ _: ['plan'], budget: '100', days: '10', ads: '3', goal: 'calls', finance: 'yes', out });
  const p = fs.readFileSync(out, 'utf8');
  T('plan: a dry run with the daily cap, nothing launched', () => /DRY RUN/.test(p) && /10\.00 \(3\.33 per ad\)/.test(p) && /never logs in, spends or changes/.test(p));
  T('plan: a thin budget and finance wording are flagged', () => /budget is thin/.test(p) && /Special Ad Category \(credit\)/.test(p));
  e = ''; try { plan({ _: ['plan'], budget: '100', days: '10', out }) } catch (x) { e = x.message } T('plan: an earlier plan is kept, never written over', () => /already there and is kept/.test(e) && fs.readFileSync(out, 'utf8') === p);
  plan({ _: ['plan'], budget: '100', days: '10', finance: 'Yes', out: path.join(D, 'p2.md') }); T('plan: --finance Yes counts as yes', () => /Special Ad Category/.test(fs.readFileSync(path.join(D, 'p2.md'), 'utf8')));
  e = ''; try { plan({ _: ['plan'], budget: '100', days: '0.3', out: path.join(D, 'p3.md') }) } catch (x) { e = x.message } T('plan: part of a day is refused', () => /whole number of days/.test(e));
  e = ''; try { plan({ _: ['plan'], budget: '100', days: '10', ads: '0', out: path.join(D, 'p4.md') }) } catch (x) { e = x.message } T('plan: --ads 0 is refused, not quietly made 2', () => /--ads/.test(e));
  e = ''; try { plan({ _: ['plan'], budget: '0', days: '5' }) } catch (x) { e = x.message } T('plan: no budget, no plan', () => /--budget/.test(e));
  const src = fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').replace(/\/\/[^\n]*/g, '');
  T('nothing here can reach an ad account: no network call in the code', () => !/\bfetch\(|https?\.request|node:https?'/.test(src));
  fs.rmSync(D, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  console.log(bad ? `adspend self-test: ${bad} failed` : 'adspend self-test: ok'); process.exit(bad ? 1 : 0);
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const a = process.argv.slice(2), o = { _: [] };
  for (let i = 0; i < a.length; i++) if (a[i].startsWith('--')) o[a[i].slice(2)] = a[i + 1] === undefined || a[i + 1].startsWith('--') ? true : a[++i]; else o._.push(a[i]);
  const C = { audit, compare, plan, test }[o._[0]], KNOWN = { audit: ['min'], compare: ['a', 'b'], plan: ['budget', 'days', 'goal', 'ads', 'platform', 'area', 'finance', 'out'], test: [] }[o._[0]] || [];
  const extra = Object.keys(o).filter(k => k !== '_' && !KNOWN.includes(k));
  if (!C) { console.error('node scripts/adspend.mjs audit <export.csv> | compare --a 12/400 --b 17/410 | plan --budget 300 --days 10 --goal calls --ads 3 | test'); process.exit(1) }
  if (extra.length) { console.error(`adspend.mjs ${o._[0]} does not take --${extra.join(', --')}`); process.exit(1) }
  C(o);
}
