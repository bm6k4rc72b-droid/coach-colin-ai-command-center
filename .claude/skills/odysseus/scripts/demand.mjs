#!/usr/bin/env node
// Is anyone looking for this? Free search demand for video ideas, no key and no credits. See guides/idea.md, "Demand".
//   node scripts/demand.mjs "the odyssey" "ramayana" "how bamboo floors are made" [--lang en] [--json]
//   node scripts/demand.mjs --file ideas.txt          one topic per line (text after a | is ignored, so an ideas.mjs file works)
// For each topic:
//   searched: what YouTube's search box completes it to (people type these), and how many completions keep the topic's words;
//   interest: the topic's Wikipedia article, its daily readers over the last 30 days against the same 30 days a year before
//             (rising, steady, falling) and its busiest day in the last 90 (a film, an anniversary, a news story);
//   verdict:  ASKED (many completions), NICHE (some), QUIET (none). It says where the number came from; it never guesses one.
// Only the topic words are sent. Ideas from google-trends-for-agent, trendspyg, trend-pulse and pytrendy, written fresh.
// vidIQ (keyword_research) gives volume and competition when it is connected and the maker says yes to the credits; this is the free first look.
//   node scripts/demand.mjs test
import './oops.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const UA = { 'user-agent': 'odysseus-demand/1.0 (idea research)' };
const FIX = process.env.ODYSSEUS_DEMAND_FIXTURE ? JSON.parse(fs.readFileSync(process.env.ODYSSEUS_DEMAND_FIXTURE, 'utf8')) : null;
const getJson = async (u, t = 15000) => { const r = await fetch(u, { signal: AbortSignal.timeout(t), headers: UA }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); };
const day = d => d.toISOString().slice(0, 10).replace(/-/g, '');
const words = s => String(s).toLowerCase().replace(/[^\p{L}\p{N} ]/gu, ' ').split(/\s+/).filter(w => w.length > 2 && !['the', 'and', 'how', 'what', 'why', 'for', 'are', 'was'].includes(w));

export async function completions(topic, lang = 'en') {
  if (FIX) return (FIX.yt || {})[topic] || [];
  const j = await getJson(`https://suggestqueries.google.com/complete/search?client=firefox&ds=yt&hl=${lang}&q=${encodeURIComponent(topic)}`);
  return Array.isArray(j) && Array.isArray(j[1]) ? j[1].map(String) : [];
}
export async function readers(topic, lang = 'en') {
  if (FIX) return (FIX.wiki || {})[topic] || null;
  const s = await getJson(`https://${lang}.wikipedia.org/w/api.php?action=opensearch&limit=1&namespace=0&format=json&search=${encodeURIComponent(topic)}`);
  const title = s && s[1] && s[1][0]; if (!title) return null;
  const end = new Date(Date.now() - 864e5), start = new Date(end - 455 * 864e5);
  const j = await getJson(`https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/${lang}.wikipedia/all-access/user/${encodeURIComponent(title.replace(/ /g, '_'))}/daily/${day(start)}/${day(end)}`);
  return { title, days: (j.items || []).map(i => ({ d: i.timestamp.slice(0, 8), v: i.views })) };
}
// the numbers from a daily series: last 30 days against the same 30 a year before, and the busiest day of the last 90
export function interest(days) {
  if (!days || days.length < 30) return null;
  const last = days.slice(-30), avg = a => a.reduce((s, x) => s + x.v, 0) / Math.max(1, a.length);
  const yearAgo = days.length >= 395 ? days.slice(-395, -365) : null, now = avg(last), then = yearAgo ? avg(yearAgo) : null;
  const peak = days.slice(-90).reduce((m, x) => x.v > m.v ? x : m, { v: -1 });
  const change = then ? (now - then) / Math.max(1, then) : null;
  return { perDay: Math.round(now), yearAgo: then === null ? null : Math.round(then), change, trend: change === null ? 'too new to compare' : change > 0.25 ? 'rising' : change < -0.25 ? 'falling' : 'steady', peak: { day: `${peak.d.slice(0, 4)}-${peak.d.slice(4, 6)}-${peak.d.slice(6, 8)}`, views: peak.v, times: +(peak.v / Math.max(1, now)).toFixed(1) } };
}
export function verdict(topic, comps) {
  const need = words(topic), keep = comps.filter(c => need.every(w => c.toLowerCase().includes(w)));
  return { keep, label: keep.length >= 6 ? 'ASKED' : keep.length >= 2 ? 'NICHE' : 'QUIET' };
}
export async function demand(topic, lang = 'en') {
  const out = { topic, notes: [] };
  try { out.comps = await completions(topic, lang); Object.assign(out, verdict(topic, out.comps)); } catch (e) { out.notes.push('YouTube search could not be reached (' + String(e.message || e).slice(0, 40) + ')'); }
  try { const r = await readers(topic, lang); if (r) { out.article = r.title; out.interest = interest(r.days); } else out.notes.push('no Wikipedia article for it'); } catch (e) { out.notes.push('Wikipedia could not be reached (' + String(e.message || e).slice(0, 40) + ')'); }
  return out;
}
const show = r => [`${r.topic}: ${r.label || 'not checked'}` + (r.keep ? ` (${r.keep.length} of ${r.comps.length} YouTube completions keep its words)` : ''),
  ...(r.keep && r.keep.length ? ['  people type: ' + r.keep.slice(0, 6).join(' | ')] : []),
  ...(r.interest ? [`  Wikipedia "${r.article}": ${r.interest.perDay}/day now` + (r.interest.yearAgo !== null ? `, ${r.interest.yearAgo}/day a year ago (${r.interest.trend}, ${r.interest.change > 0 ? '+' : ''}${Math.round(r.interest.change * 100)}%)` : ` (${r.interest.trend})`) + (r.interest.peak.times >= 3 ? `; peak ${r.interest.peak.views} on ${r.interest.peak.day} (${r.interest.peak.times}x a normal day: what happened then?)` : '')] : []),
  ...r.notes.map(n => '  ' + n)].join('\n');

function selfTest() {
  const T = (c, m) => { if (!c) { console.error('FAIL demand: ' + m); process.exit(1); } };
  const series = (n, f) => Array.from({ length: n }, (_, i) => ({ d: day(new Date(Date.UTC(2025, 0, 1) + i * 864e5)), v: f(i) }));
  const up = interest(series(420, i => i < 390 ? 100 : 300)); T(up.trend === 'rising' && up.perDay === 300 && up.yearAgo === 100, 'a topic read three times as much as a year ago is rising: ' + JSON.stringify(up));
  T(interest(series(420, () => 100)).trend === 'steady', 'the same readers as a year ago is steady');
  T(interest(series(420, i => i < 390 ? 400 : 100)).trend === 'falling', 'a quarter of last year is falling');
  T(interest(series(60, () => 50)).trend === 'too new to compare', 'under a year of numbers is not compared');
  const sp = interest(series(420, i => i === 370 ? 2000 : 100)); T(sp.peak.views === 2000 && sp.peak.times === 20, 'the busiest day is found: ' + JSON.stringify(sp.peak));
  T(interest(series(10, () => 1)) === null, 'too few days gives nothing, not a guess');
  T(verdict('the odyssey', ['the odyssey explained', 'the odyssey summary', 'odyssey movie', 'the odyssey trailer', 'the odyssey book', 'the odyssey 2026', 'the odyssey cast']).label === 'ASKED', 'six completions with the words is ASKED');
  T(verdict('bamboo floor install', ['bamboo floor install diy', 'bamboo floor install cost']).label === 'NICHE', 'two is NICHE');
  T(verdict('glass horse pickles', []).label === 'QUIET', 'none is QUIET');
  console.log('demand self-test: ok');
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const a = process.argv.slice(2); if (a[0] === 'test') { selfTest(); process.exit(0); }
  const opt = k => { const i = a.indexOf(k); return i < 0 ? null : a.splice(i, 2)[1]; }, flag = k => { const i = a.indexOf(k); return i < 0 ? false : (a.splice(i, 1), true); };
  const lang = opt('--lang') || 'en', file = opt('--file'), json = flag('--json');
  const topics = [...a, ...(file ? fs.readFileSync(file, 'utf8').split(/\r?\n/).map(l => l.split('|')[0].trim()).filter(Boolean) : [])].slice(0, 40);
  if (!topics.length) { console.log('node scripts/demand.mjs "topic" ["topic" ...] [--file ideas.txt] [--lang en] [--json]'); process.exit(1); }
  const res = []; for (const t of topics) res.push(await demand(t, lang));
  console.log(json ? JSON.stringify(res, null, 1) : res.map(show).join('\n\n'));
  process.exit(res.every(r => !r.comps && !r.interest) ? 1 : 0);
}
