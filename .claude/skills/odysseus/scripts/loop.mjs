#!/usr/bin/env node
// The content loop: make a video, post it, read its numbers, change one thing, make the next, until a formula wins.
// One folder per channel holds every video, the formula (what is proven, tested, ruled out) and the script rules
// learned from retention. See guides/loop.md.
//   node scripts/loop.mjs channel <dir> --name "Strange History" --for shorts [--kind video|ad|campaign|film|series] [--seconds 30] [--hook "question,shock number"] [--look "risograph,film-noir"] [--thumb ...] [--title ...]
//   node scripts/loop.mjs next <channel> --title "The molasses flood"   the next video, with the one thing it tests already picked
//   node scripts/loop.mjs next <channel> --trend 1                      the next one from a saved trend (see trend)
//   node scripts/loop.mjs next <channel> --from <video> [--as sequel|keep|repackage|retell|reboot]   the follow-up the after-release call asked for (default: that call)
//   node scripts/loop.mjs result <video> --at 48h|7d|28d --views 4800 --retention 71 [--stayed 64] [--ctr 5.2] [--likes 300] [--conv 2.1] [--spent 40] [--earned 120]  [--url <the post link>]
//   node scripts/loop.mjs bet <video> --beats yes|no --sure 70 [--why "..."]   before posting: will it beat the channel's usual, and how sure (50 to 99)
//   node scripts/loop.mjs bets <channel> [--json]            the bets scored: of the calls made 80 % sure, how many came true; over-sure, under-sure or honest
//   node scripts/loop.mjs retention <video> curve.csv     where people left, matched to script lines, turned into script rules
//   node scripts/loop.mjs check <video>                    the script against the channel's rules, the picks against the plan
//   node scripts/loop.mjs publish <video> [--approve] [--date 2027-01-15]   the gate: checks the package; nothing is posted without --approve
//   node scripts/loop.mjs due <channel or folder of channels> [--json]      check-ins due (2, 7 and 28 days after posting)
//   node scripts/loop.mjs formula <channel>                 rebuild and print formula.md
//   node scripts/loop.mjs money <channel>                   what each one cost and earned, profit and return
//   node scripts/loop.mjs trend <channel> [--idea "..." --source vidiq --why "..."]   save a trend, or list the fresh ones
//   node scripts/loop.mjs universe <channel>                universe.md: every idea family (original, sequels, retellings), its hits, characters and world
//   node scripts/loop.mjs board <channel or folder of channels>   board.html: one page with every channel, score, call, money, due check-in and trend
//   node scripts/loop.mjs test                           self-test of the after-release call (sequel, keep, repackage, retell, reboot, scrap)
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2), o = {}, pos = [];
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[++i]; else pos.push(argv[i]);
const [cmd, ...rest] = pos, str = k => (o[k] && o[k] !== true ? String(o[k]) : '');
const J = f => JSON.parse(fs.readFileSync(f, 'utf8')), W = (f, x) => fs.writeFileSync(f, JSON.stringify(x, null, 2) + '\n');
const today = () => str('date') || new Date().toISOString().slice(0, 10), days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const med = a => { const b = [...a].sort((x, y) => x - y), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
const band = n => !n ? '' : n <= 30 ? 'up to 30 s' : n <= 60 ? '31-60 s' : n <= 180 ? '1-3 min' : n <= 600 ? '3-10 min' : 'over 10 min';
const SECS = { 'up to 30 s': 30, '31-60 s': 50, '1-3 min': 120, '3-10 min': 480, 'over 10 min': 900 };
const SHORT = p => /short|reel|tiktok|facebook|square|feed/.test(p), list = s => s ? s.split(',').map(x => x.trim()).filter(Boolean) : [];
const run = (n, args) => spawnSync(process.execPath, [path.join(here, n), ...args], { encoding: 'utf8' });
const die = m => { console.error(m); process.exit(1); };
const CHECKINS = [['48h', 2], ['7d', 7], ['28d', 28]];

// ---- folders
const chan = d => { d = path.resolve(d || '.'); for (let i = 0; i < 4; i++) { if (fs.existsSync(path.join(d, 'channel.json'))) return d; d = path.dirname(d); } die('No channel.json here or above. Start one: node scripts/loop.mjs channel <dir> --name "..." --for shorts'); };
const vid = d => { d = path.resolve(d || '.'); if (!fs.existsSync(path.join(d, 'project.json'))) die(`No project.json in ${d}`); return d; };
const videos = c => { const v = path.join(c, 'videos'); return fs.existsSync(v) ? fs.readdirSync(v).sort().map(f => path.join(v, f)).filter(f => fs.existsSync(path.join(f, 'project.json'))) : []; };
const picks = d => { const p = J(path.join(d, 'project.json')); return { length: band(p.seconds), ...(p.picks || {}) }; };

// ---- the score of one video: its main numbers against the channel's usual (1 = usual)
const metricsFor = ch => ch.metrics || (SHORT(ch.for) ? ['retention', 'stayed'] : ['ctr', 'retention']);
// ---- what a follow-up keeps and changes, per call
const FOLLOW = {
  sequel: { keep: true, suffix: ' 2', why: 'a sequel to a hit: same characters, look and hook type, the story goes on', brief: 'Continue it. Same characters, world, look and hook type; a new chapter that pays off what the first one set up. Do not change what won.' },
  keep: { keep: true, suffix: ' (next)', why: 'the formula works: same picks, new subject', brief: 'Same picks as the last one, a new subject in the same world.' },
  repackage: { keep: true, suffix: ' (repackaged)', why: 'the film held people but few came: only the package changes', brief: 'Reuse the edit. Change only the title, the thumbnail and the first 3 seconds, then post again.' },
  retell: { keep: false, suffix: ' (retold)', why: 'the idea pulled people in, the telling lost them', brief: 'Same idea and promise. Rewrite the script tighter, pace it faster, or move it to another style (find.mjs). Keep the facts.' },
  reboot: { keep: false, suffix: ' (reboot)', why: 'below the usual but not dead: a new angle', brief: 'Same subject, a new angle and hook. Start the script fresh; carry over only the characters and facts that still fit.' },
};
// ---- what a project is: each kind scores on its own numbers and tests its own parts (guides/kits.md)
const OFFERS = ['discount', 'free trial', 'bundle', 'guarantee', 'limited time'];
const KINDS = {
  video: { hit: '' },
  ad: { metrics: ['ctr', 'conv'], test: ['hook', 'offer', 'look', 'length', 'thumb'], offer: OFFERS, hit: 'For an ad: scale it (more budget) and make variants of the winning hook and offer.' },
  campaign: { metrics: ['ctr', 'conv'], test: ['hook', 'offer', 'look', 'title'], offer: OFFERS, hit: 'For a campaign: run the next wave on the same idea, in new places.' },
  film: { metrics: ['views', 'watch'], test: ['hook', 'look', 'length', 'thumb', 'title'], hit: 'For a film: a sequel, or grow it into a series or a universe (loop.mjs universe).' },
  series: { metrics: ['retention', 'views'], test: ['hook', 'look', 'length', 'thumb', 'title'], hit: 'For a series: renew it for the next season, and spin off the favourite characters.' },
};
const moneyOf = d => { const R = J(path.join(d, 'project.json')).results || [], mx = k => Math.max(0, ...R.map(r => +r[k] || 0)); return { spent: mx('spent'), earned: mx('earned') }; }; // totals so far, so the biggest logged is the latest
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const chansIn = root => fs.existsSync(path.join(root, 'channel.json')) ? [root] : fs.readdirSync(root).map(f => path.join(root, f)).filter(f => fs.existsSync(path.join(f, 'channel.json')));
// only the newest check-in reached is owed: older ones can no longer be read the same way, and one already logged is never asked again
export const owed = (posted, results = [], now = today()) => { if (!posted) return []; const last = CHECKINS.filter(([, n]) => days(posted, now) >= n).pop(); return !last || results.some(r => r.at === last[0]) ? [] : [last[0]]; };
const dueOf = (c, d) => { const p = J(path.join(d, 'project.json')); return owed(p.posted, p.results); };
const fresh = ch => (ch.trends || []).filter(t => !t.used && days(t.date, today()) <= 14);
// ---- what happens to the idea after release: the box-office call. reach = views against the usual, hold = how long people stayed against the usual
export function fate(r, usual, metrics, money) {
  const c = fate0(r, usual, metrics); // something that pays for itself is never scrapped
  return c?.[0] === 'scrap' && money && money.earned > money.spent ? ['reboot', 'Below the usual, but it earns more than it costs. Keep it running and reboot the idea: a new angle, hook or offer, and test that one change.'] : c;
}
function fate0(r, usual, metrics) {
  const ratio = m => typeof r?.[m] === 'number' && r[m] > 0 && usual[m] ? r[m] / usual[m] : null;
  let ms = metrics.map(ratio).filter(x => x !== null); if (!ms.length) ms = [ratio('views')].filter(x => x !== null); if (!ms.length) return null; // views alone: a first call on reach, firmed up when the rest come in
  const s = Math.exp(ms.reduce((a, x) => a + Math.log(x), 0) / ms.length), reach = ratio('views') ?? ratio('ctr') ?? s, hold = ratio('retention') ?? ratio('stayed') ?? ratio('conv') ?? ratio('watch') ?? s;
  if (s >= 1.5) return ['sequel', 'A hit. Make the sequel or a series on the same idea while it is warm; when two on one idea win, build a universe (spin-offs, the same characters, a fixed format).'];
  if (s <= 0.6 && reach < 0.8 && hold < 0.8) return ['scrap', 'Dead: few came and few stayed. Do not fix it. Scrap the idea and start a new one (ideas.mjs --score).'];
  if (hold >= 1 && reach < 0.8) return ['repackage', 'People who came stayed, but few came. Keep the film, remake the package: new title, thumbnail and first 3 seconds, then post it again.'];
  if (reach >= 1 && hold < 0.8) return ['retell', 'The idea pulls people in, the telling loses them. Retell it: tighter script, faster pace, or another style (find.mjs).'];
  if (s >= 1) return ['keep', 'Above the usual. Keep the formula and make the next one.'];
  return ['reboot', 'Below the usual but not dead. Reboot it: same idea, a new angle, hook or style, and test that one change.'];
}
const resultOf = d => { const r = J(path.join(d, 'project.json')).results || []; return r.find(x => x.at === '7d') || r.find(x => x.at === '28d') || r[r.length - 1] || null; };
function scores(c, ch) {
  const vs = videos(c).map(d => ({ d, name: path.basename(d), picks: picks(d), r: resultOf(d), exp: J(path.join(d, 'project.json')).experiment })), usual = {};
  for (const m of [...metricsFor(ch), 'views']) { const xs = vs.map(v => v.r?.[m]).filter(x => typeof x === 'number' && x > 0); if (xs.length) usual[m] = med(xs); }
  for (const v of vs) { const ms = metricsFor(ch).filter(m => typeof v.r?.[m] === 'number' && v.r[m] > 0 && usual[m]); v.score = ms.length ? Math.exp(ms.reduce((s, m) => s + Math.log(v.r[m] / usual[m]), 0) / ms.length) : null; }
  return { vs, usual };
}

// ---- bets: the call made BEFORE posting ("this one beats the usual, 80 % sure"), scored once the numbers are in. Sorted by how sure
// the maker said they were, the share that came true should match: 80 % calls right about 8 times in 10. The gap is how much to trust
// the next call. Brier score: the mean squared miss (0 perfect, 0.25 a coin toss). The idea is Anbu-00001/Anamnesis (MIT); written fresh.
export function calibration(bets) {
  const B = bets.filter(b => typeof b.beat === 'boolean').map(b => ({ p: b.sure / 100, hit: b.beat === b.beats })), n = B.length;
  const bands = [50, 60, 70, 80, 90].map(from => { const xs = B.filter(b => Math.min(90, Math.floor(b.p * 10 + 1e-9) * 10) === from); return xs.length ? { from, n: xs.length, said: Math.round(xs.reduce((a, b) => a + b.p, 0) / xs.length * 100), right: Math.round(xs.filter(b => b.hit).length / xs.length * 100) } : null; }).filter(Boolean);
  if (!n) return { n, waiting: bets.length, bands, verdict: 'too few' };
  const said = Math.round(B.reduce((a, b) => a + b.p, 0) / n * 100), right = Math.round(B.filter(b => b.hit).length / n * 100), brier = B.reduce((a, b) => a + (b.p - (b.hit ? 1 : 0)) ** 2, 0) / n;
  return { n, waiting: bets.length - n, said, right, gap: right - said, brier, bands, verdict: n < 5 ? 'too few' : right - said <= -10 ? 'over-sure' : right - said >= 10 ? 'under-sure' : 'honest' };
}

// ---- the formula. Each pick's own effect is separated from the others' (an additive model on log scores, fitted by
// backfitting), so a hook that wins does not make the look tested beside it look good. A value is proven when 3+ videos
// with it each beat the best other option, by 10% or more at the median; ruled out when it trails the best by 10%.
function formula(c) {
  const ch = J(path.join(c, 'channel.json')), { vs, usual } = scores(c, ch), scored = vs.filter(v => v.score !== null), dims = {}, E = {}, T = ch.test;
  for (const dim of T) E[dim] = {};
  const y = scored.map(v => Math.log(v.score)), eff = (v, dim) => E[dim][v.picks[dim]] || 0; let mu = 0;
  for (let it = 0; it < 50; it++) {
    for (const dim of T) {
      const sum = {}, n = {}; scored.forEach((v, i) => { const k = v.picks[dim]; if (!k) return; const r = y[i] - mu - T.filter(x => x !== dim).reduce((s, x) => s + eff(v, x), 0); sum[k] = (sum[k] || 0) + r; n[k] = (n[k] || 0) + 1; });
      for (const k in sum) E[dim][k] = sum[k] / n[k];
      const ks = Object.keys(E[dim]), w = ks.reduce((s, k) => s + (n[k] || 0), 0); if (w) { const m = ks.reduce((s, k) => s + E[dim][k] * (n[k] || 0), 0) / w; for (const k of ks) E[dim][k] -= m; }
    }
    mu = scored.length ? y.reduce((s, yi, i) => s + yi - T.reduce((t, x) => t + eff(scored[i], x), 0), 0) / scored.length : 0;
  }
  for (const dim of T) {
    const vals = [...new Set([...(ch.options[dim] || []), ...vs.map(v => v.picks[dim]).filter(Boolean)])], tried = vals.filter(val => E[dim][val] !== undefined);
    dims[dim] = vals.map(val => {
      const mine = scored.map((v, i) => [v, i]).filter(([v]) => v.picks[dim] === val), n = mine.length, others = tried.filter(x => x !== val), ref = others.length ? Math.max(...others.map(x => E[dim][x])) : null;
      const adv = ref === null ? [] : mine.map(([v, i]) => y[i] - mu - T.filter(x => x !== dim).reduce((s, x) => s + eff(v, x), 0) - ref), m = adv.length ? med(adv) : 0;
      const state = n >= 3 && ref !== null && adv.every(a => a > 0) && m >= Math.log(1.1) ? 'proven' : n >= 3 && ref !== null && (E[dim][val] - ref) <= -Math.log(1.1) ? 'ruled out' : n ? 'testing' : 'untested';
      return { val, n, lift: ref === null ? 0 : +(Math.exp((E[dim][val] ?? 0) - ref) - 1).toFixed(2), state, tried: vs.filter(v => v.picks[dim] === val).length, effect: E[dim][val] };
    });
  }
  const best = Object.fromEntries(T.map(dim => { const a = dims[dim], p = a.find(x => x.state === 'proven'), t = a.filter(x => x.n && x.state !== 'ruled out').sort((x, y) => y.effect - x.effect)[0]; return [dim, (p || t || a.find(x => x.state !== 'ruled out') || a[0] || {}).val]; }));
  const locked = ch.test.every(dim => dims[dim].some(x => x.state === 'proven'));
  return { ch, vs, scored, usual, dims, best, locked };
}
function plan(F) { // the next video: a baseline first, then one change at a time, and every fourth video repeats the best
  const k = F.vs.length, base = { ...F.best };
  if (F.scored.length < 3) return { kind: 'baseline', why: `${F.scored.length} of 3 videos have results: keep everything the same until the channel has a usual to compare with`, picks: base };
  if (k % 4 === 3 || F.locked && k % 4 !== 0) return { kind: 'repeat', why: F.locked ? 'every part of the formula is proven: repeat it, and test one thing every fourth video so it does not go stale' : 'every fourth video repeats the best picks, to check they still win', picks: base };
  const open = F.ch.test.filter(dim => !F.dims[dim].some(x => x.state === 'proven')).map(dim => ({ dim, alts: F.dims[dim].filter(x => x.val !== base[dim] && x.state !== 'ruled out') })).filter(x => x.alts.length);
  const pool = open.length ? open : F.ch.test.map(dim => ({ dim, alts: F.dims[dim].filter(x => x.val !== base[dim] && x.state !== 'ruled out') })).filter(x => x.alts.length);
  if (!pool.length) return { kind: 'repeat', why: 'no untried options left: add some to channel.json options', picks: base };
  pool.sort((a, b) => Math.min(...a.alts.map(x => x.tried)) - Math.min(...b.alts.map(x => x.tried)) || F.ch.test.indexOf(a.dim) - F.ch.test.indexOf(b.dim));
  const { dim, alts } = pool[0], to = alts.sort((a, b) => a.tried - b.tried)[0].val;
  return { kind: 'test', dim, from: base[dim], to, why: `${dim} is not proven yet; "${to}" has been tried least`, picks: { ...base, [dim]: to } };
}
const pct = x => (x > 0 ? '+' : '') + Math.round(x * 100) + '%';
function writeFormula(c) {
  const F = formula(c), P = plan(F), ch = F.ch, L = [];
  L.push(`# Formula: ${ch.name}`, '', `${ch.for}, ${F.vs.length} videos, ${F.scored.length} with results. Scored on ${metricsFor(ch).join(' and ')} against the channel's usual (${Object.entries(F.usual).map(([k, v]) => `${k} ${+v.toFixed(1)}`).join(', ') || 'none yet'}). Updated ${today()} by loop.mjs; edit channel.json, not this file.`, '');
  L.push(F.locked ? '**A winning formula is in place:** every part below is proven. Keep making it; every fourth video tests one change so it does not go stale.' : `**No winning formula yet.** ${F.scored.length < 10 ? `Expect 10 to 20 videos with results before the picks settle.` : 'Keep testing the parts that are not proven.'}`, '');
  const row = (s, f) => { const xs = ch.test.flatMap(dim => F.dims[dim].filter(f).map(x => `- ${dim}: **${x.val}** (${x.n} video${x.n === 1 ? '' : 's'}${x.n ? ', ' + pct(x.lift) + ' against the best other ' + dim : ''})`)); L.push(`## ${s}`, '', ...(xs.length ? xs : ['- none yet']), ''); };
  row('Proven: keep', x => x.state === 'proven'); row('Testing', x => x.state === 'testing'); row('Ruled out: stop', x => x.state === 'ruled out'); row('Not tried yet', x => x.state === 'untested');
  L.push('## The best picks now', '', ...ch.test.map(dim => `- ${dim}: ${F.best[dim] || '-'}`), '');
  L.push('## Script rules (from retention)', '', ...((ch.rules || []).length ? ch.rules.map(r => `- ${r.say} (from ${r.from}, ${r.date})`) : ['- none yet: run loop.mjs retention <video> curve.csv after each video']), '');
  L.push('## Next video', '', P.kind === 'test' ? `Test **${P.dim}**: "${P.from}" becomes "${P.to}". Everything else stays the same. ${P.why}.` : `${P.kind === 'baseline' ? 'Baseline' : 'Repeat'}: ${P.why}.`, '', `Picks: ${Object.entries(P.picks).map(([k, v]) => `${k} ${v}`).join(', ')}`, '', 'Start it: `node scripts/loop.mjs next ' + path.basename(c) + ' --title "..."`', '');
  L.push('## Every video so far', '', '| Video | Changed | Score | Numbers |', '|---|---|---|---|', ...F.vs.map(v => `| ${v.name} | ${v.exp?.kind === 'test' ? `${v.exp.dim}: ${v.exp.to}` : v.exp?.kind || '-'} | ${v.score === null ? 'waiting' : pct(v.score - 1)} | ${v.r ? Object.entries(v.r).filter(([k]) => !['date', 'note'].includes(k)).map(([k, x]) => `${k} ${x}`).join(', ') : '-'} |`), '');
  fs.writeFileSync(path.join(c, 'formula.md'), L.join('\n'));
  return { F, P };
}

// ---- the script: blocks with a start time and the spoken words
function script(d) {
  const f = path.join(d, 'script.txt'), p = J(path.join(d, 'project.json')); if (!fs.existsSync(f)) return [];
  const B = []; for (const line of fs.readFileSync(f, 'utf8').split(/\r?\n/)) { const m = line.match(/^\[(\d+):(\d+(?:\.\d+)?)\]/); if (m) B.push({ t: +m[1] * 60 + +m[2], say: '' }); else if (B.length && /^HEAR:/i.test(line)) B[B.length - 1].say += line.replace(/^HEAR:\s*/i, '') + ' '; }
  B.forEach((b, i) => { b.end = B[i + 1]?.t ?? p.seconds; b.say = b.say.trim(); b.words = b.say ? b.say.split(/\s+/).length : 0; }); return B;
}
const lineAt = (B, t) => B.find(b => t >= b.t && t < b.end) || B[B.length - 1];
function addRule(c, r) { const p = path.join(c, 'channel.json'), ch = J(p); ch.rules = (ch.rules || []).filter(x => x.type !== r.type); ch.rules.push(r); W(p, ch); }

// ---- commands
if (cmd === 'test') {
  const u = { views: 1000, retention: 50 }, m = ['views', 'retention'], k = x => fate(x, u, m)?.[0], ok = (c, t) => { if (!c) die('FAIL ' + t) };
  ok(k({ views: 3000, retention: 80 }) === 'sequel', 'a big hit gets a sequel'); ok(k({ views: 300, retention: 20 }) === 'scrap', 'a flop is scrapped');
  ok(k({ views: 500, retention: 70 }) === 'repackage', 'kept but not found: new package'); ok(k({ views: 1500, retention: 30 }) === 'retell', 'found but lost: retell');
  ok(k({ views: 1100, retention: 55 }) === 'keep', 'above usual: keep'); ok(k({ views: 850, retention: 42 }) === 'reboot', 'a little below: reboot'); ok(fate({}, u, m) === null, 'no numbers, no call');
  const a = x => fate(x, { ctr: 1, conv: 2 }, KINDS.ad.metrics)?.[0];
  ok(a({ ctr: 2, conv: 4 }) === 'sequel', 'an ad that clicks and sells is scaled'); ok(a({ ctr: 0.5, conv: 3 }) === 'repackage', 'an ad that sells but few click: new package');
  ok(fate({ ctr: 0.3, conv: 0.5 }, { ctr: 1, conv: 2 }, KINDS.ad.metrics, { spent: 10, earned: 30 })?.[0] === 'reboot', 'what pays for itself is not scrapped');
  ok(k({ views: 300 }) === 'scrap' && k({ views: 3000 }) === 'sequel', 'views alone still gets a call');
  ok(owed('2026-01-01', [], '2026-01-10').join() === '7d' && !owed('2026-01-01', [{ at: '7d' }], '2026-01-10').length && !owed('2026-01-01', [], '2026-01-02').length, 'only the newest check-in reached is owed');
  ok(esc('<a "b">') === '&lt;a &quot;b&quot;&gt;', 'the board escapes text');
  // bets: a call made before posting, scored after
  const cal = typeof calibration === 'function' ? calibration : () => ({ verdict: 'calibration() is not built', bands: [] }), mk = (sure, n, right, beats = true) => [...Array(n)].map((_, i) => ({ sure, beats, beat: i < right ? beats : !beats }));
  const over = cal(mk(80, 10, 5)), under = cal(mk(60, 10, 9)), fair = cal(mk(70, 10, 7)), few = cal(mk(80, 3, 1));
  ok(over.verdict === 'over-sure' && over.said === 80 && over.right === 50 && over.n === 10, 'bets: sure 80 % and right half the time is over-sure: ' + JSON.stringify(over));
  ok(under.verdict === 'under-sure' && fair.verdict === 'honest', 'bets: right more often than said is under-sure, right as often as said is honest: ' + under.verdict + ', ' + fair.verdict);
  ok(few.verdict === 'too few' && few.n === 3, 'bets: under 5 scored bets are not judged');
  ok(cal(mk(70, 10, 7, false)).right === 70, 'bets: a bet that it will NOT beat the usual is right when it does not');
  ok(Math.abs(cal(mk(99, 10, 10)).brier - 0.0001) < 1e-9 && Math.abs(over.brier - (5 * 0.04 + 5 * 0.64) / 10) < 1e-9, 'bets: the Brier score is the mean squared miss (0 is perfect, 0.25 is a coin)');
  ok(over.bands.length === 1 && over.bands[0].from === 80 && cal([...mk(60, 5, 3), ...mk(90, 5, 5)]).bands.length === 2, 'bets: grouped in bands of ten');
  { const os = await import('node:os'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'loop test ')), c = path.join(tmp, 'ch'), v = n => path.join(c, 'videos', n), me = fileURLToPath(import.meta.url);
    const go = (...a) => { const r = spawnSync(process.execPath, [me, ...a], { encoding: 'utf8', env: { ...process.env, ODYSSEUS_BRAIN: path.join(tmp, 'brain') } }); return { status: r.status, out: (r.stdout + r.stderr).trim() }; };
    fs.mkdirSync(v('one'), { recursive: true }); fs.mkdirSync(v('two'), { recursive: true }); W(path.join(c, 'channel.json'), { name: 'Bets test', for: 'shorts' });
    W(path.join(v('one'), 'project.json'), { title: 'One', channel: '../..', for: 'shorts' }); W(path.join(v('two'), 'project.json'), { title: 'Two', channel: '../..', for: 'shorts', results: [{ at: '7d', views: 900, retention: 40 }] });
    let r = go('bet', v('one'), '--beats', 'yes', '--sure', '80', '--why', 'a number in the hook'); ok(r.status === 0 && J(path.join(v('one'), 'project.json')).bet?.sure === 80 && /80 %/.test(r.out), 'bet: saved in the project before posting: ' + r.out);
    r = go('bet', v('one'), '--beats', 'yes', '--sure', '120'); ok(r.status === 1 && /50 to 99/.test(r.out), 'bet: a sureness of 120 % is refused: ' + r.out);
    r = go('bet', v('one'), '--beats', 'maybe', '--sure', '70'); ok(r.status === 1 && /yes or no/.test(r.out), 'bet: it is yes or no: ' + r.out);
    r = go('bet', v('two'), '--beats', 'yes', '--sure', '90'); ok(r.status === 1 && /already has (its )?numbers/.test(r.out) && !J(path.join(v('two'), 'project.json')).bet, 'bet: planted fault, a bet made after the numbers are in is refused: ' + r.out);
    r = go('bets', c); ok(r.status === 0 && /1 bet waiting/.test(r.out) && /too few/i.test(r.out), 'bets: the table says what is waiting and that one bet is too few: ' + r.out);
    fs.rmSync(tmp, { recursive: true, force: true }); }
  console.log('loop self-test: ok'); process.exit(0);
}
if (cmd === 'channel') {
  const d = path.resolve(rest[0] || die('loop.mjs channel <dir> --name "..." --for shorts')); const plat = (str('for') || 'shorts').toLowerCase(), short = SHORT(plat), kind = str('kind') || 'video', K = KINDS[kind] || die('--kind must be one of: ' + Object.keys(KINDS).join(', '));
  if (fs.existsSync(path.join(d, 'channel.json'))) die(`${d} already has a channel.json`);
  fs.mkdirSync(path.join(d, 'videos'), { recursive: true });
  const ch = { name: str('name') || path.basename(d), for: plat, seconds: +(str('seconds') || (short ? 30 : 600)), created: today(), test: ['hook', 'length', 'look', 'thumb', 'title'],
    options: { hook: list(str('hook')).length ? list(str('hook')) : ['question', 'shock number', 'contrarian', 'cold open in the middle of the action', 'direct promise'],
      // the channel's own length goes first, so the first video (no results yet) keeps the length the maker set
      length: list(str('length')).length ? list(str('length')) : (l => [...new Set([band(+(str('seconds') || 0)), ...l].filter(Boolean))])(short ? ['up to 30 s', '31-60 s'] : ['3-10 min', 'over 10 min']),
      look: list(str('look')), thumb: list(str('thumb')).length ? list(str('thumb')) : ['yellow-box', 'big-word', 'number'], title: list(str('title')).length ? list(str('title')) : ['how', 'why', 'number', 'story'] },
    metrics: short ? ['retention', 'stayed'] : ['ctr', 'retention'], rules: [] };
  if (kind !== 'video') Object.assign(ch, { kind, metrics: K.metrics, test: K.test }), K.offer && (ch.options.offer = list(str('offer')).length ? list(str('offer')) : K.offer);
  if (!ch.options.look.length) ch.test = ch.test.filter(x => x !== 'look');
  W(path.join(d, 'channel.json'), ch); writeFormula(d);
  if (kind === 'series') for (const [f, t] of [['bible.md', '# Series bible: ' + ch.name + '\n\n- **Premise** (one line):\n- **Who it is for, and what they feel after each episode:**\n- **Format** (length, how an episode opens, how it ends):\n- **Season arc** (episode by episode, one line each):\n- **The look** (one style for every episode):\n\nCharacters are in characters.md and the world and its rules in world.md. The words every prompt pastes (the style prompt, each character and location card), the approved pictures, the price of a clip and the shot list of every episode live in series.json (node scripts/series.mjs check, budget, episode). Fill them all before episode 1; every episode is one project made with loop.mjs next --from the last one, so they carry over.\n'], ['characters.md', '# Characters\n\n(name, look, voice, what they want; the same in every episode)\n'], ['world.md', '# World\n\n(places, rules, what never changes)\n']]) if (!fs.existsSync(path.join(d, f))) fs.writeFileSync(path.join(d, f), t);
  if (kind === 'series' && !fs.existsSync(path.join(d, 'series.json'))) { const { template } = await import('./series.mjs'); fs.mkdirSync(path.join(d, 'refs'), { recursive: true }); fs.writeFileSync(path.join(d, 'series.json'), JSON.stringify(template(ch.name, +(str('episodes') || 8)), null, 2) + '\n') }
  console.log(`Made ${d}\n  channel.json  the options to test (edit them: your own hooks, looks, thumbnail styles, title types)\n  formula.md    proven, testing, ruled out, script rules, next video\n  videos/       one project folder per video\n\nNext: node scripts/loop.mjs next "${d}" --title "your first video"`); process.exit(0);
}
if (cmd === 'next') {
  const c = chan(rest[0]), { F, P: P0 } = writeFormula(c), ch = F.ch;
  // --from <video> [--as sequel|retell|reboot|repackage|keep]: the after-release call starts the follow-up project
  const from = str('from') ? vid(str('from')) : null, fp = from ? J(path.join(from, 'project.json')) : null, fv = from && F.vs.find(x => x.d === from);
  const call = str('as') || (fv && fv.r ? (fate(fv.r, F.usual, metricsFor(ch), moneyOf(from)) || [])[0] : '') || (from ? 'reboot' : '');
  if (call === 'scrap') die('This idea was scrapped: it gets no follow-up. Start a new idea: node scripts/ideas.mjs --score');
  if (from && !FOLLOW[call]) die('--as must be one of: ' + Object.keys(FOLLOW).join(', '));
  const old = fp ? (fp.title || '').replace(/^\d+\s+/, '') : '', P = from && FOLLOW[call].keep ? { kind: call, picks: { ...P0.picks, ...(fp.picks || {}) }, why: FOLLOW[call].why } : from ? { ...P0, picks: { ...P0.picks, ...(fp.picks || {}), ...(P0.kind === 'test' ? { [P0.dim]: P0.to } : {}) } } : P0;
  const tr = str('trend') ? fresh(ch)[+str('trend') - 1] || die('No fresh trend ' + str('trend') + ': loop.mjs trend ' + path.basename(c) + ' lists them') : null;
  const title = `${String(F.vs.length + 1).padStart(3, '0')} ${str('title') || tr?.idea || (from ? old + FOLLOW[call].suffix : 'video')}`; // numbered, so folders sort in order
  if (tr) { tr.used = today(); W(path.join(c, 'channel.json'), ch); }
  const secs = SECS[P.picks.length] && band(ch.seconds) !== P.picks.length ? SECS[P.picks.length] : ch.seconds;
  const r = run('project.mjs', ['new', title, '--for', ch.for, '--seconds', String(secs), '--in', path.join(c, 'videos'), ...['who', 'where', 'after', 'have', 'want', 'post', 'level'].flatMap(k => str(k) ? ['--' + k, str(k)] : [])]);
  if (r.status) die(r.stderr || r.stdout); const d = (r.stdout.match(/^Made (.+)$/m) || [])[1].trim(), p = J(path.join(d, 'project.json'));
  p.picks = Object.fromEntries(Object.entries(P.picks).filter(([k, v]) => v && k !== 'length')); p.picks.length = band(secs); p.planned = { ...p.picks }; p.experiment = { kind: P.kind, ...(P.kind === 'test' ? { dim: P.dim, from: P.from, to: P.to } : {}), why: P.why }; p.channel = path.relative(d, c);
  if (from) p.from = { video: path.relative(d, from), call, title: old };
  W(path.join(d, 'project.json'), p);
  if (from) {
    const ob = fs.existsSync(path.join(from, 'brief.md')) ? fs.readFileSync(path.join(from, 'brief.md'), 'utf8') : '', fld = k => { const L = ob.split(/\r?\n/), clean = x => (x || '').replace(/<!--[\s\S]*?-->/g, '').trim(); let v = ''; L.forEach((l, n) => { const m = l.match(new RegExp('^[-*\\s]*\\**' + k + '\\**:?\\**[ \\t]*(.*)$', 'i')); if (m) { const x = clean(m[1]) || clean(L[n + 1]).replace(/^#.*/, ''); if (x) v = x; } }); return v; };
    for (const f of ['characters.md', 'world.md', 'lights.md']) if (fs.existsSync(path.join(from, f))) fs.copyFileSync(path.join(from, f), path.join(d, f));
    const hits = (fp.from?.call === 'sequel' && fv?.score >= 1.5) ? '\n**Two hits on one idea:** plan the universe now (spin-offs, the same characters, a fixed format) in world.md.' : '';
    fs.appendFileSync(path.join(d, 'brief.md'), `\n## Follow-up of "${old}" (${call.toUpperCase()})\n\n**What to do:** ${FOLLOW[call].brief}\n\n**The old idea:** ${fld('The idea in one sentence') || old}\n\n**The old promise:** ${fld('The promise') || 'see the old brief'}\n\n**Look:** ${fld('Look') || 'same as before'}\n\n**Carried over:** ${['characters.md', 'world.md', 'lights.md'].filter(f => fs.existsSync(path.join(d, f))).join(', ') || 'nothing on file yet'}; the old folder is ${from}${hits}\n`);
  }
  const rules = (ch.rules || []).map(x => '- ' + x.say).join('\n') || '- none yet';
  fs.appendFileSync(path.join(d, 'brief.md'), `\n## This video in the loop\n\n**Experiment:** ${P.kind === 'test' ? `${P.dim} "${P.to}" instead of "${P.from}". Change nothing else.` : P.kind + ': ' + P.why}\n\n**Picks:** ${Object.entries(p.picks).map(([k, v]) => `${k} ${v}`).join(', ')}\n\n**Script rules from earlier videos:**\n${rules}\n`);
  console.log(`Made ${d}${from ? `\n\n${call.toUpperCase()} of "${old}": ${FOLLOW[call].why}.` : ''}\n\n${P.kind === 'test' ? `This video tests ${P.dim}: "${P.from}" becomes "${P.to}". Everything else stays as the formula says.` : `${P.kind}: ${P.why}.`}\nPicks: ${Object.entries(p.picks).map(([k, v]) => `${k} ${v}`).join(', ')}\n\nMake it stage by stage: node scripts/project.mjs next "${d}"\nCheck the script against the rules: node scripts/loop.mjs check "${d}"\nWhen it is ready: node scripts/loop.mjs publish "${d}"`); process.exit(0);
}
if (cmd === 'bet') {
  const d = vid(rest[0]), p = J(path.join(d, 'project.json')), beats = str('beats').toLowerCase(), sure = +str('sure');
  if ((p.results || []).length) die(`${path.basename(d)} already has its numbers: a bet is made before posting, or it is not a bet.`);
  if (!['yes', 'no'].includes(beats)) die('Say which way: --beats yes or no (will it beat the channel\'s usual?), and --sure 50 to 99.');
  if (!(sure >= 50 && sure <= 99)) die(`--sure goes from 50 to 99 (percent), not "${str('sure')}". Under 50 means you believe the other way: bet that.`);
  p.bet = { beats: beats === 'yes', sure, date: today(), ...(str('why') ? { why: str('why') } : {}) }; W(path.join(d, 'project.json'), p);
  console.log(`Bet saved for ${path.basename(d)}: it will${p.bet.beats ? '' : ' NOT'} beat the channel's usual, ${sure} % sure${p.bet.why ? ' (' + p.bet.why + ')' : ''}. Scored when its numbers are logged: node scripts/loop.mjs bets <channel>`); process.exit(0);
}
if (cmd === 'bets') {
  const c = chan(rest[0]), ch = J(path.join(c, 'channel.json')), { vs } = scores(c, ch), rows = vs.map(v => ({ v, bet: J(path.join(v.d, 'project.json')).bet })).filter(x => x.bet);
  const all = rows.map(({ v, bet }) => ({ ...bet, name: v.name, beat: v.score == null ? null : v.score > 1 })), k = calibration(all);
  if (o.json) { console.log(JSON.stringify({ ...k, bets: all }, null, 2)); process.exit(0); }
  console.log(`Bets on ${ch.name}: ${k.n} scored, ${k.waiting} bet${k.waiting === 1 ? '' : 's'} waiting for numbers.`);
  for (const b of all.filter(b => b.beat !== null)) console.log(`  ${b.beat === b.beats ? 'right' : 'wrong'}  ${b.name}: said it would${b.beats ? '' : ' not'} beat the usual, ${b.sure} % sure`);
  for (const b of k.bands) console.log(`  ${b.from}-${b.from === 90 ? 99 : b.from + 9} % sure: ${b.n} bet${b.n === 1 ? '' : 's'}, said ${b.said} %, right ${b.right} %`);
  console.log(k.verdict === 'too few' ? `Too few to judge (${k.n} of 5 scored). Bet on every video before it is posted: node scripts/loop.mjs bet <video> --beats yes|no --sure 70`
    : `Said ${k.said} % on average, right ${k.right} % (Brier ${k.brier.toFixed(2)}; 0 is perfect, 0.25 is a coin toss). ` + (k.verdict === 'over-sure' ? `OVER-SURE by ${-k.gap} points: take that much off the next call, and do not skip a check because a video "will do well".` : k.verdict === 'under-sure' ? `UNDER-SURE by ${k.gap} points: the calls are better than they are trusted.` : 'HONEST: the calls come true about as often as said.'));
  process.exit(0);
}
if (cmd === 'result') {
  const d = vid(rest[0]), p = J(path.join(d, 'project.json')), at = str('at') || (p.posted ? (days(p.posted, today()) >= 28 ? '28d' : days(p.posted, today()) >= 7 ? '7d' : '48h') : '');
  const r = { date: today(), ...(at ? { at } : {}) }; for (const k of ['views', 'retention', 'stayed', 'ctr', 'likes', 'comments', 'shares', 'subs', 'watch', 'conv', 'spent', 'earned']) if (str(k)) r[k] = +str(k).replace(/[,%$£€]/g, '');
  if (str('note')) r.note = str('note'); if (str('url')) p.url = str('url'); if (Object.keys(r).length < 3 && str('url')) { W(path.join(d, 'project.json'), p); console.log(`Saved the post link for ${path.basename(d)}: a stats tool can now fetch its numbers.`); process.exit(0); } if (Object.keys(r).length < 3) die('Add numbers: --views 4800 --retention 71 [--stayed 64] [--ctr 5.2]');
  p.results = [...(p.results || []).filter(x => !at || x.at !== at), r]; W(path.join(d, 'project.json'), p);
  console.log(`Logged ${at || 'a result'} for ${path.basename(d)}: ${Object.entries(r).filter(([k]) => !['date', 'at'].includes(k)).map(([k, v]) => k + ' ' + v).join(', ')}`);
  if (p.channel) { const c = path.resolve(d, p.channel), { F, P } = writeFormula(c), v = F.vs.find(x => x.d === d);
    const fz = fate(r, F.usual, metricsFor(F.ch), moneyOf(d)); // views alone still get a first call on reach
    console.log(`Score: ${v?.score == null ? (fz && r.views && F.usual.views ? `views only so far, ${pct(r.views / F.usual.views - 1)} against the channel's usual views; still waiting for ` : 'waiting for the main numbers (') + metricsFor(F.ch).join(', ') + (fz && r.views && F.usual.views ? '' : ')') : pct(v.score - 1) + ' against the channel usual'}.${fz ? `
WHAT NEXT FOR THIS IDEA: ${fz[0].toUpperCase()}. ${fz[1]}${fz[0] === 'sequel' && KINDS[F.ch.kind]?.hit ? ' ' + KINDS[F.ch.kind].hit : ''}${at === '28d' ? '' : ' (early call; the 28-day numbers decide)'}` : ''}${(() => { const m = moneyOf(d); return m.spent || m.earned ? `\nMoney so far: spent ${m.spent}, earned ${m.earned}${m.spent ? `, ${(m.earned / m.spent).toFixed(1)} back for every 1 spent${m.earned < m.spent && at !== '48h' ? ': losing money, cut its budget or fix the offer' : ''}` : ''}.` : ''; })()}\nformula.md updated. Next video: ${P.kind === 'test' ? `test ${P.dim} "${P.to}"` : P.kind}.${F.locked ? ' A winning formula is in place.' : ''}`);
    // the brain hears every result, so what wins on one channel steers the next suggestion everywhere
    if (v && v.score != null) { const B = await import('./brain-store.js'); if (B.sqliteOk()) B.learnResult(await B.open(), { title: p.title || path.basename(d), channel: F.ch.name, at, score: v.score, picks: p.picks || {}, result: r }); }
    // Megamind: the result joins the graph, linked to the project and its style, with the call it printed (guides/megamind.md)
    try { const B = await import('./brain-store.js'); if (B.sqliteOk()) { const db = await B.open(), pn = path.basename(d), res = B.node(db, 'result', `${pn} ${at || r.date}`, `${pn}, ${at || r.date}: ${Object.entries(r).filter(([k]) => !['date', 'at', 'note'].includes(k)).map(([k, x]) => k + ' ' + x).join(', ')}`, { ...r, score: v?.score ?? null, call: fz ? fz[0] : null });
      B.link(db, B.ensure(db, 'project', pn), 'scored', res, { source: 'loop.mjs result' }); const sty = (p.picks || {}).look || (p.picks || {}).style; if (sty) B.link(db, res, 'for', B.ensure(db, 'style', sty), { source: 'loop.mjs result (project.json picks)' }); } } catch (e) { console.error('(Megamind not updated: ' + e.message + ')'); } }
  process.exit(0);
}
if (cmd === 'retention') {
  const d = vid(rest[0]), f = rest[1] || die('loop.mjs retention <video> curve.csv'), p = J(path.join(d, 'project.json')), sec = +(str('seconds') || p.seconds), short = SHORT(p.for || '');
  const pts = fs.readFileSync(f, 'utf8').split(/\r?\n/).map(l => l.split(/[,;\t]/).map(x => parseFloat(x))).filter(r => r.length >= 2 && r.every(x => !isNaN(x)));
  if (pts.length < 5) die('Need a curve: one row per point, position and audience left (percent).');
  const asPct = /%|percent|position/i.test(fs.readFileSync(f, 'utf8').split(/\r?\n/)[0]) || pts[pts.length - 1][0] === 100, T = pts.map(([x, y]) => ({ t: asPct ? x / 100 * sec : x, y }));
  const B = script(d), at = s => { const i = T.findIndex(q => q.t >= s); return i < 0 ? T[T.length - 1].y : T[i].y; }, out = [], c = p.channel ? path.resolve(d, p.channel) : null;
  const hookT = short ? 3 : 30, open = 100 - at(hookT), first = B[0];
  out.push(`Opening: ${Math.round(open)} points gone by ${hookT} s${first ? ` (first line ${first.end - first.t} s, ${first.words} words: "${first.say.slice(0, 70)}")` : ''}.`);
  if (open > (short ? 30 : 25) && first) { const r = { type: 'hook', max: Math.max(1.5, (first.end - first.t) - 1), say: `The first line ends by ${Math.max(1.5, (first.end - first.t) - 1)} s and names the topic: ${Math.round(open)} points left in the first ${hookT} s when it ran ${first.end - first.t} s`, from: path.basename(d), date: today() }; out.push('Rule: ' + r.say); c && addRule(c, r); }
  const seg = []; for (let i = 1; i < T.length; i++) if (T[i].t > hookT) seg.push({ t: T[i - 1].t, drop: (T[i - 1].y - T[i].y) / Math.max(.001, T[i].t - T[i - 1].t) });
  const avg = seg.length ? seg.reduce((s, x) => s + Math.max(0, x.drop), 0) / seg.length : 0, dips = seg.filter(x => x.drop > avg * 2 && x.drop > 0).sort((a, b) => b.drop - a.drop).slice(0, 3);
  for (const x of dips) { const b = lineAt(B, x.t); out.push(`Dip at ${x.t.toFixed(1)} s: ${(x.drop / Math.max(avg, .001)).toFixed(1)} times the usual drop${b ? `, on "${b.say.slice(0, 70)}" (${b.words} words in ${(b.end - b.t).toFixed(1)} s)` : ''}.`); }
  const wordy = dips.map(x => lineAt(B, x.t)).filter(b => b && b.words >= 10);
  if (wordy.length && c) { const m = Math.max(6, Math.min(...wordy.map(b => b.words)) - 2), r = { type: 'words', max: m, say: `No spoken line over ${m} words: viewers left on lines of ${wordy.map(b => b.words).join(' and ')} words`, from: path.basename(d), date: today() }; out.push('Rule: ' + r.say); addRule(c, r); }
  const tail = at(sec * .85) - T[T.length - 1].y; out.push(`The end: ${Math.round(tail)} points left in the last 15%.`);
  if (tail >= 8 && B.length && c) { const last = B[B.length - 1], hold = Math.max(1, Math.round((last.end - last.t) - last.words / 2.6)), r = { type: 'end', max: 2, say: `End within 2 s of the last word: ${Math.round(tail)} points left in the last 15% when the picture held ${hold} s after it`, from: path.basename(d), date: today() }; out.push('Rule: ' + r.say); addRule(c, r); }
  console.log(out.join('\n')); if (c) { writeFormula(c); console.log('\nRules saved in channel.json and formula.md. The next scripts are checked against them: loop.mjs check <video>'); }
  process.exit(0);
}
if (cmd === 'check') {
  const d = vid(rest[0]), p = J(path.join(d, 'project.json')), c = p.channel ? path.resolve(d, p.channel) : null, ch = c ? J(path.join(c, 'channel.json')) : { rules: [] }, B = script(d), bad = [], ok = [];
  if (!B.length) die('No timed blocks in script.txt yet ([0:00] SEE: ... HEAR: ...).');
  for (const r of ch.rules || []) {
    if (r.type === 'hook') (B[0].end - B[0].t <= r.max ? ok : bad).push(`hook: first line ${B[0].end - B[0].t} s (rule: by ${r.max} s)`);
    if (r.type === 'words') { const long = B.filter(b => b.words > r.max); (long.length ? bad : ok).push(long.length ? `words: ${long.map(b => `"${b.say.slice(0, 40)}..." ${b.words}`).join('; ')} (rule: ${r.max} at most)` : `words: every line ${r.max} words or fewer`); }
    if (r.type === 'end') { const l = B[B.length - 1], hold = (l.end - l.t) - l.words / 2.6; (hold <= r.max ? ok : bad).push(`end: about ${hold.toFixed(1)} s after the last word (rule: ${r.max} s at most)`); }
  }
  if (p.planned) { const want = p.planned, have = picks(d);
    for (const [k, v] of Object.entries(want)) if (v && have[k] && have[k] !== v) bad.push(`pick ${k} is "${have[k]}" but the plan says "${v}": change one thing per video`); }
  console.log([...ok.map(x => 'ok    ' + x), ...bad.map(x => 'FIX   ' + x)].join('\n') || 'No rules yet: they come from loop.mjs retention after the first videos.');
  process.exit(bad.length ? 2 : 0);
}
if (cmd === 'publish') {
  const d = vid(rest[0]), p = J(path.join(d, 'project.json')), out = path.join(d, 'out'), fl = fs.existsSync(out) ? fs.readdirSync(out) : [], miss = [], ok = [];
  const video = fl.find(f => /\.(mp4|mov|webm)$/i.test(f)), thumb = fl.find(f => /thumb|cover/i.test(f)), pkg = fl.includes('package.txt');
  (video ? ok : miss).push(video ? 'video: out/' + video : 'video: export it into out/ (export.mjs)'); (thumb ? ok : miss).push(thumb ? 'cover: out/' + thumb : 'cover: thumb.mjs into out/');
  if (!pkg) miss.push('package: out/package.txt with TITLE, DESCRIPTION, CAPTION, TAGS, HASHTAGS'); else { const r = run('publish.mjs', ['--check', path.join(out, 'package.txt'), '--for', p.for]); (r.status ? miss : ok).push(r.status ? 'package: ' + r.stdout.trim().split('\n').filter(l => l.startsWith('!')).join('; ') : 'package passes publish.mjs --check'); }
  const ck = run('loop.mjs', ['check', d]); (ck.status === 2 ? miss : ok).push(ck.status === 2 ? 'script rules: ' + ck.stdout.split('\n').filter(l => l.startsWith('FIX')).map(l => l.slice(6)).join('; ') : 'script rules pass');
  console.log([...ok.map(x => 'ok    ' + x), ...miss.map(x => 'FIX   ' + x)].join('\n'));
  if (!o.approve) { console.log(miss.length ? '\nFix these, then run publish again.' : `\nReady. Nothing has been posted. Post it yourself (or schedule it), then record it:\n  node scripts/loop.mjs publish "${d}" --approve --date YYYY-MM-DD`); process.exit(miss.length ? 2 : 0); }
  if (miss.length && !o.force) die('\nNot marked as posted: fix the items above, or add --force if you posted it anyway.');
  p.posted = today(); if (str('url')) p.url = str('url'); p.done = { ...(p.done || {}), publish: p.posted }; W(path.join(d, 'project.json'), p);
  console.log(`\nMarked as posted on ${p.posted}. Check-ins: ${CHECKINS.map(([k, n]) => `${k} on ${new Date(Date.parse(p.posted) + n * 864e5).toISOString().slice(0, 10)}`).join(', ')}.\nloop.mjs due lists them when they come round; log each with loop.mjs result --at 48h|7d|28d.`); process.exit(0);
}
if (cmd === 'due') {
  const root = path.resolve(rest[0] || '.'), chans = chansIn(root).filter(c => c === root || !/\(demo/.test(J(path.join(c, 'channel.json')).name || '')), due = []; // the demo's made-up numbers are never owed
  for (const c of chans) { const ch = J(path.join(c, 'channel.json')), ask = [...new Set(['views', ...metricsFor(ch)])].map(m => `--${m} <${m === 'views' ? 'n' : 'percent'}>`).join(' ') + (ch.kind === 'ad' || ch.kind === 'campaign' ? ' --spent <n> --earned <n>' : ''); for (const d of videos(c)) { const p = J(path.join(d, 'project.json')), last = (p.results || []).filter(r => r.views).pop(); for (const k of dueOf(c, d)) due.push({ ask, last: last ? `${last.at || last.date} ${last.views} views` : '', channel: ch.name, video: d, title: p.title, for: p.for, posted: p.posted, at: k, ...(p.url ? { url: p.url } : {}) }); } }
  if (o.json) console.log(JSON.stringify(due, null, 2)); else console.log(due.length ? due.map(x => `${x.channel}: "${x.title}" (${x.for}, posted ${x.posted}${x.url ? ', ' + x.url : ''}) needs its ${x.at} numbers${x.last ? ` (already logged: ${x.last})` : ''}\n  node scripts/loop.mjs result "${x.video}" --at ${x.at} ${x.ask}${x.url ? '' : '\n  (no post link saved: ask the maker for the numbers, and save the link with --url so a stats tool can fetch them next time)'}`).join('\n') : 'Nothing due.');
  process.exit(0);
}
if (cmd === 'formula') { const c = chan(rest[0]); writeFormula(c); console.log(fs.readFileSync(path.join(c, 'formula.md'), 'utf8')); process.exit(0); }
if (cmd === 'money') {
  const c = chan(rest[0]), rows = videos(c).map(d => ({ t: J(path.join(d, 'project.json')).title || path.basename(d), ...moneyOf(d) })).filter(r => r.spent || r.earned);
  if (!rows.length) die('No money logged yet: loop.mjs result <video> --spent 40 --earned 120 (totals so far; any day)');
  const S = rows.reduce((a, r) => ({ spent: a.spent + r.spent, earned: a.earned + r.earned }), { spent: 0, earned: 0 }), best = [...rows].sort((a, b) => (b.earned - b.spent) - (a.earned - a.spent))[0];
  console.log(rows.map(r => `${r.t}: spent ${r.spent}, earned ${r.earned}, ${r.earned - r.spent >= 0 ? 'profit' : 'loss'} ${Math.abs(r.earned - r.spent)}`).join('\n') + `\n\nTotal: spent ${S.spent}, earned ${S.earned}, ${S.earned >= S.spent ? 'profit' : 'loss'} ${Math.abs(S.earned - S.spent)}${S.spent ? `, ${(S.earned / S.spent).toFixed(1)} back for every 1 spent` : ''}.\nBest earner: ${best.t}.`); process.exit(0);
}
if (cmd === 'trend') {
  const c = chan(rest[0]), p = path.join(c, 'channel.json'), ch = J(p);
  if (str('idea')) { ch.trends = [{ idea: str('idea'), source: str('source') || 'by hand', why: str('why'), date: today() }, ...(ch.trends || [])].slice(0, 40); W(p, ch); console.log(`Saved trend: ${str('idea')}`); }
  const F = fresh(ch); console.log(F.length ? 'Fresh trends (14 days or newer, not used yet):\n' + F.map((t, i) => `${i + 1}. ${t.idea} (${t.source}, ${t.date})${t.why ? ': ' + t.why : ''}`).join('\n') + `\n\nMake one: node scripts/loop.mjs next "${c}" --trend <number>` : 'No fresh trends. Scout some (SKILL.md, "Trend scout") and save each with --idea.'); process.exit(0);
}
if (cmd === 'universe') {
  const c = chan(rest[0]), { F } = writeFormula(c), fam = new Map();
  const rootOf = d => { for (let i = 0; i < 50; i++) { const f = J(path.join(d, 'project.json')).from; if (!f) return d; const n = path.resolve(d, f.video); if (!fs.existsSync(path.join(n, 'project.json'))) return d; d = n; } return d; };
  for (const v of F.vs) { const r = rootOf(v.d); fam.set(r, [...(fam.get(r) || []), v]); }
  const read = (vs, f) => { for (const v of [...vs].reverse()) if (fs.existsSync(path.join(v.d, f))) return fs.readFileSync(path.join(v.d, f), 'utf8').replace(/^#.*\n/, '').trim(); return ''; }; // the newest copy carries every change
  const fams = [...fam.entries()].map(([r, vs]) => ({ r, vs, hits: vs.filter(v => v.score >= 1.5).length })).sort((a, b) => b.hits - a.hits || b.vs.length - a.vs.length);
  const L = [`# Universe: ${F.ch.name}`, '', `Every idea family on this channel: the original and every sequel, retelling, reboot and repackage made from it. Updated ${today()} by loop.mjs universe; edit characters.md and world.md in the newest project, not this file.`, ''];
  for (const f of fams) {
    const first = J(path.join(f.r, 'project.json')).title || path.basename(f.r);
    L.push(`## ${first}`, '', `${f.vs.length} project${f.vs.length === 1 ? '' : 's'}, ${f.hits} hit${f.hits === 1 ? '' : 's'}. ${f.hits >= 2 ? '**Ready for a universe:** a fixed format, spin-offs for the favourite characters, one world bible (below) every new story obeys.' : f.hits ? 'One hit: make the sequel before building a universe.' : 'No hit yet.'}`, '');
    L.push(...f.vs.map(v => { const p = J(path.join(v.d, 'project.json')); return `- ${p.title || v.name}${p.from ? ` (${p.from.call} of "${p.from.title}")` : ' (original)'}: ${v.score == null ? 'waiting for numbers' : pct(v.score - 1) + ' against the usual'}`; }), '');
    for (const [h, f2] of [['Characters', 'characters.md'], ['World', 'world.md']]) { const t = read(f.vs, f2); if (t) L.push(`### ${h}`, '', t, ''); }
  }
  fs.writeFileSync(path.join(c, 'universe.md'), L.join('\n'));
  console.log(`Wrote ${path.join(c, 'universe.md')}: ${fams.length} idea famil${fams.length === 1 ? 'y' : 'ies'}${fams[0]?.hits >= 2 ? `; "${J(path.join(fams[0].r, 'project.json')).title}" is ready for a universe` : ''}.`); process.exit(0);
}
if (cmd === 'board') {
  const root = path.resolve(rest[0] || '.'), chans = chansIn(root); if (!chans.length) die('No channels here: loop.mjs channel <dir> --name "..." starts one.');
  const H = chans.map(c => {
    const F = formula(c), ch = F.ch, money = F.vs.map(v => moneyOf(v.d)), S = money.reduce((a, m) => ({ spent: a.spent + m.spent, earned: a.earned + m.earned }), { spent: 0, earned: 0 });
    const rows = F.vs.map((v, i) => { const p = J(path.join(v.d, 'project.json')), fz = v.r && v.score != null ? fate(v.r, F.usual, metricsFor(ch), money[i]) : null, due = dueOf(c, v.d);
      return `<tr><td>${esc(p.title || v.name)}</td><td>${esc(p.posted || 'not posted')}</td><td>${v.score == null ? '-' : esc(pct(v.score - 1))}</td><td>${fz ? `<b>${esc(fz[0].toUpperCase())}</b>` : '-'}</td><td>${money[i].spent || money[i].earned ? esc(money[i].earned - money[i].spent) : '-'}</td><td class="due">${esc(due.join(', '))}</td></tr>`; }).join('');
    const tr = fresh(ch).map(t => `<li>${esc(t.idea)} <small>(${esc(t.source)}, ${esc(t.date)})</small></li>`).join('');
    return `<section><h2>${esc(ch.name)} <small>${esc(ch.kind || 'video')}, ${esc(ch.for)}</small></h2><p>${F.locked ? 'A winning formula is in place.' : `No winning formula yet: ${F.scored.length} of ${F.vs.length} with results.`} Best picks: ${esc(ch.test.map(k => `${k} ${F.best[k] || '-'}`).join(', '))}.${S.spent || S.earned ? ` Money: spent ${S.spent}, earned ${S.earned}.` : ''}</p><table><tr><th>Project</th><th>Posted</th><th>Score</th><th>What next</th><th>Profit</th><th>Numbers owed</th></tr>${rows || '<tr><td colspan="6">Nothing made yet.</td></tr>'}</table>${tr ? `<h3>Fresh trends</h3><ul>${tr}</ul>` : ''}</section>`; }).join('');
  const f = path.join(root, 'board.html');
  fs.writeFileSync(f, `<!DOCTYPE html><meta charset="utf-8"><title>Odysseus board</title><style>body{font:15px/1.5 system-ui,sans-serif;max-width:1000px;margin:2em auto;padding:0 1em;color:#222}h1{color:#C9300F}small{color:#777;font-weight:normal}table{border-collapse:collapse;width:100%}th,td{text-align:left;padding:.35em .6em;border-bottom:1px solid #ddd}th{background:#f4f1ec}.due{color:#C9300F;font-weight:bold}section{margin-bottom:2.5em}</style><h1>Odysseus board</h1><p>Updated ${esc(today())}. Run <code>loop.mjs board</code> again to refresh.</p>${H}`);
  console.log(`Wrote ${f}: ${chans.length} channel${chans.length === 1 ? '' : 's'}. Open it in a browser.`); process.exit(0);
}
console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').filter(l => l.startsWith('//   node')).map(l => l.slice(3)).join('\n'));
