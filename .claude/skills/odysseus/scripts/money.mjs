#!/usr/bin/env node
// Make money: how far from each platform's programme, rough ad money, a sponsor price, and what to set up at each level. See guides/money.md.
//   node scripts/money.mjs --check --for youtube --subs 800 --hours 2500 --shorts-views 1200000 [--uploads 3]
//   node scripts/money.mjs --check --for tiktok --followers 6000 --views30 40000
//   node scripts/money.mjs --estimate --views 50000 --niche education [--for shorts]
//   node scripts/money.mjs --sponsor --views 8000 [--for youtube|shorts|tiktok|instagram] [--cpm 25]
//   node scripts/money.mjs --plan [--level first|good|pro]
//   node scripts/money.mjs --deal <project> --brand "Acme" [--price 800]   a deal sheet in money.md; --deal <project> alone lists what is not settled
// Every number is a rough range creators reported up to late 2026. Programmes change: read the platform's own page.
import './oops.js'; // plain-English errors
import fs from 'node:fs';

const argv = process.argv.slice(2), o = {};
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[++i];
const N = k => +String(o[k] ?? 0).replace(/[,_]/g, '') || 0;
const $ = n => n >= 10 ? '$' + Math.round(n).toLocaleString('en-US') : '$' + n.toFixed(2);
const plat = String(o.for || 'youtube').toLowerCase();
const RPM = { finance: [8, 20], business: [8, 20], software: [8, 20], tech: [4, 10], education: [4, 10], health: [4, 10], history: [3, 8], science: [3, 8], explainer: [3, 8], entertainment: [1, 4], vlog: [1, 4], comedy: [1, 4], gaming: [0.5, 3], kids: [0.5, 3] };
const SHORTS_RPM = [0.03, 0.1];

export function youtube({ subs, hours, shorts, uploads }) {
  const tiers = [
    { name: 'first tier (memberships, Super Thanks, shopping)', need: [['subscribers', subs, 500], ['public uploads in 90 days', uploads, 3]], or: [['watch hours in 12 months', hours, 3000], ['Shorts views in 90 days', shorts, 3e6]] },
    { name: 'ad share', need: [['subscribers', subs, 1000]], or: [['watch hours in 12 months', hours, 4000], ['Shorts views in 90 days', shorts, 10e6]] },
  ];
  return tiers.map(t => {
    const miss = t.need.filter(([, v, n]) => v < n).map(([k, v, n]) => `${(n - v).toLocaleString('en-US')} more ${k}`);
    const best = t.or.map(([k, v, n]) => ({ k, v, n, p: v / n })).sort((a, b) => b.p - a.p)[0];
    if (best.v < best.n) miss.push(`${(best.n - best.v).toLocaleString('en-US')} more ${best.k} (${Math.round(best.p * 100)}% there)`);
    return { name: t.name, ok: !miss.length, miss };
  });
}

// a sponsor or client deal, written down before any work starts, so nothing agreed in a message is lost
const DEAL = ['Brand and contact', 'What we deliver (videos, length, posts, links)', 'Dates (draft, their review, post)', 'Rounds of changes included', 'Where and how long they may use it', 'Exclusivity (no rival brands until)', 'Price and when it is paid', 'Paid-promotion label on every post', 'Signed by both (PdfCraft or any PDF tool)', 'Invoice sent and paid'];
export const dealGaps = md => (md.split(/^## Deal:/m).slice(1)).flatMap(b => { const name = b.split('\n')[0].trim(); return DEAL.filter(k => { const m = b.match(new RegExp(`\\*\\*${k.replace(/[()]/g, '\\$&')}:\\*\\*\\s*(.*)`)); return !m || !m[1].trim() || /_{3,}/.test(m[1]); }).map(k => `${name}: ${k}`); });
if (o.deal) {
  const path = await import('node:path'), d = String(o.deal), f = path.join(d, 'money.md'), md = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '# Money\n';
  if (o.brand && o.brand !== true) { fs.writeFileSync(f, md.replace(/\s*$/, '\n\n') + `## Deal: ${o.brand}\n\n` + DEAL.map(k => `- **${k}:** ${k === 'Price and when it is paid' && o.price ? o.price + ', paid ______' : '______'}`).join('\n') + '\n');
    console.log(`Added the deal sheet for ${o.brand} to ${f}. Fill every line with the brand before starting work; the money stage waits for it.`); process.exit(0); }
  const g = dealGaps(md); console.log(g.length ? 'Not settled yet:\n' + g.map(x => '  ' + x).join('\n') : 'Every deal is written down in full.'); process.exit(g.length ? 2 : 0);
}
if (o.test) {
  const ok = (c, t) => { if (!c) { console.error('FAIL ' + t); process.exit(1); } };
  const full = '## Deal: Acme\n' + DEAL.map(k => `- **${k}:** yes`).join('\n');
  ok(dealGaps(full).length === 0 && dealGaps(full.replace('**Rounds of changes included:** yes', '**Rounds of changes included:** ______')).length === 1, 'finds an unsettled line');
  console.log('money self-test: ok'); process.exit(0);
}
if (o.check) {
  let res;
  if (/tiktok/.test(plat)) {
    const f = N('followers'), v = N('views30'), miss = [];
    if (f < 10000) miss.push(`${(10000 - f).toLocaleString('en-US')} more followers`);
    if (v < 100000) miss.push(`${(100000 - v).toLocaleString('en-US')} more views in the last 30 days`);
    res = [{ name: 'Creator Rewards (18+, videos over 1 minute, original only)', ok: !miss.length, miss }];
  } else if (/insta|facebook|meta/.test(plat)) {
    console.log(`${plat}: there is no fixed public threshold. Open the Professional dashboard, Monetisation, to see what your account is offered. Gifts and subscriptions usually come first; bonuses are by invite.`); process.exit(0);
  } else res = youtube({ subs: N('subs'), hours: N('hours'), shorts: N('shorts-views'), uploads: o.uploads === undefined ? 3 : N('uploads') });
  for (const r of res) console.log(`${r.ok ? 'IN REACH' : 'NOT YET '}  ${r.name}${r.ok ? ': you meet the numbers. Apply, and keep videos original.' : ': ' + r.miss.join(', ')}`);
  console.log('Checked against the rules as of late 2026. Every programme also refuses reused and mass-made content.');
} else if (o.estimate) {
  const v = N('views'), k = String(o.niche || 'explainer').toLowerCase(), shorts = /short|tiktok|reel/.test(plat);
  const r = shorts ? SHORTS_RPM : RPM[k]; if (!r) { console.error('Niches: ' + Object.keys(RPM).join(', ')); process.exit(1); }
  console.log(`${v.toLocaleString('en-US')} ${shorts ? 'Shorts' : k} views: about ${$(v / 1000 * r[0])} to ${$(v / 1000 * r[1])} in ad share (RPM ${$(r[0])} to ${$(r[1])}).`);
  console.log('A rough range, never a promise. Your own RPM in your analytics replaces it after a month. Viewers in the US, UK, Canada and Australia pay more; long videos over 8 minutes can carry mid-rolls.');
} else if (o.sponsor) {
  const v = N('views'); if (!v) { console.error('--views: your median views over the last 10 videos (not your best one)'); process.exit(1); }
  const short = /short|tiktok|insta|reel/.test(plat), cpm = o.cpm ? [N('cpm'), N('cpm')] : short ? [5, 25] : [10, 50];
  console.log(`One ${short ? 'short-form' : '60-90 s integrated'} spot at ${v.toLocaleString('en-US')} expected views: ${$(v / 1000 * cpm[0])} to ${$(v / 1000 * cpm[1])} (${$(cpm[0])}-${$(cpm[1])} per 1,000 views).`);
  console.log(`A whole video about the product: about 2 to 3 times that. Extra: usage rights in their ads (per month), exclusivity (per week), more than one revision.
Put in writing: what you deliver and when, revisions, what they may do with it, when you get paid, your editorial control, and the paid-promotion label.`);
} else if (o.plan) {
  const lv = String(o.level || 'first');
  const P = {
    first: ['Do not plan around ad money yet.', 'One honest affiliate link when you show a tool you use, marked as affiliate.', 'A line in your profile: what you make and for whom, for client work.', 'Log what each video earned with project.mjs log --earned, even if it is 0.'],
    good: ['A one-page media kit: who watches, median views, three best videos, prices (money.mjs --sponsor).', 'One affiliate programme that fits the niche.', 'A list of 10 brands your viewers already use; contact the ones that fit.', 'Check how far the programme is: money.mjs --check.'],
    pro: ['A sponsor calendar planned with the content calendar.', 'Your own product from your most-asked question.', 'Rates raised with your median views every quarter.', 'Earnings per video logged so project.mjs learn shows which kinds of video pay.'],
  }[lv]; if (!P) { console.error('--level first|good|pro'); process.exit(1); }
  console.log(`Money, ${lv === 'good' ? 'getting good' : lv === 'pro' ? 'pro' : 'first video'}:\n` + P.map(x => '  - ' + x).join('\n'));
} else {
  console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').filter(l => l.startsWith('//')).map(l => l.slice(3)).join('\n'));
}
