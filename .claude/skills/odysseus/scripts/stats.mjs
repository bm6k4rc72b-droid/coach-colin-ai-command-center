#!/usr/bin/env node
// Read the maker's own numbers straight from the platforms. Read-only: it never changes an account. See guides/stats.md.
//   node scripts/stats.mjs youtube [--channel mine] [--days 90] [--sources 10] [--csv out.csv]
//       per-video views, watch time, average % viewed, impressions click-through and top traffic sources
//       (YouTube Analytics + Data API, token in ODYSSEUS_YT_TOKEN). The CSV is what measure.mjs --read takes.
//   node scripts/stats.mjs public <channel id or @handle> [--max 50] [--csv out.csv]
//       public counts only (views, likes, comments) for any channel, with a free Data API key in YT_API_KEY
//   node scripts/stats.mjs instagram [--user me] [--max 25] [--all] [--csv out.csv]
//       Reels insights (views/plays, reach, saves, shares), token in ODYSSEUS_IG_TOKEN
//   node scripts/stats.mjs ga4 --property <id> [--days 28] [--csv out.csv]
//       website sessions by source (what a video sent to the site), token in ODYSSEUS_GA_TOKEN
// Every number is "measured" from the named source; a number the platform did not give says "not available", never a guess.
// Ideas from youtube/api-samples, yutu, youtube-agent, ig-mcp, meta-mcp and the GA4 MCPs, written fresh.
//   node scripts/stats.mjs test
import './oops.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const NA = 'not available';
const YTA = 'https://youtubeanalytics.googleapis.com/v2/reports', YTD = 'https://www.googleapis.com/youtube/v3';
const GA = 'https://analyticsdata.googleapis.com/v1beta';

// a fake fetch from a JSON file: { "url piece": response json, ... }; "url piece": {"status": 403, "body": {...}} for an error
export function fixtureFetch(fx) {
  return async url => {
    const k = Object.keys(fx).filter(k => url.includes(k)).sort((a, b) => b.length - a.length)[0];
    const v = k === undefined ? { status: 404, body: { error: { message: 'no fixture for ' + url.split('?')[0] } } } : fx[k];
    const st = v && v.status && v.body !== undefined ? v.status : 200, body = v && v.status && v.body !== undefined ? v.body : v;
    return { ok: st < 300, status: st, headers: { get: () => null }, json: async () => body, text: async () => JSON.stringify(body) };
  };
}
async function api(ctx, url, { token, method = 'GET', body } = {}) {
  const headers = { accept: 'application/json' };
  if (token) headers.authorization = 'Bearer ' + token;
  if (body) headers['content-type'] = 'application/json';
  const r = await ctx.fetch(url, { method, headers, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(30000) });
  let j = null; try { j = await r.json(); } catch { }
  if (!r.ok) {
    const m = (j && j.error && (j.error.message || j.error.status)) || 'HTTP ' + r.status;
    const e = new Error(r.status === 401 ? 'the token was refused or has expired: make a new one (guides/stats.md)' : r.status === 403 ? 'not allowed: ' + String(m).slice(0, 120) : String(m).slice(0, 160));
    e.status = r.status; throw e;
  }
  return j;
}
export const isoDay = d => d.toISOString().slice(0, 10);
export const isoDur = s => { const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(s || ''); return m ? (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0) : NaN; };
const mmss = s => isNaN(s) ? NA : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const cell = v => { if (typeof v === 'string' && /^[=+\-@\t\r]/.test(v)) v = "'" + v; // text from other channels never runs as a formula
  v = v === undefined || v === null || (typeof v === 'number' && isNaN(v)) ? NA : String(v); return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
export const toCsv = (cols, rows) => [cols.join(','), ...rows.map(r => cols.map(c => cell(r[c])).join(','))].join('\n') + '\n';
export const table = j => (j && j.rows || []).map(r => Object.fromEntries((j.columnHeaders || []).map((h, i) => [h.name, r[i]])));
const r1 = x => typeof x === 'number' && !isNaN(x) ? Math.round(x * 10) / 10 : x;

// the columns measure.mjs --read looks for
export const YT_COLS = ['Video title', 'Video ID', 'Video publish time', 'Duration', 'Views', 'Watch time (hours)', 'Average view duration', 'Average percentage viewed (%)', 'Impressions', 'Impressions click-through rate (%)', 'Subscribers', 'Likes', 'Shares', 'Top traffic sources', 'Source'];

export async function youtube(ctx, o) {
  const token = ctx.env.ODYSSEUS_YT_TOKEN;
  if (!token) return { err: 'No token: set ODYSSEUS_YT_TOKEN (read-only scopes yt-analytics.readonly and youtube.readonly; guides/stats.md says how). Or use the vidIQ connector, which needs no setup.' };
  const days = +(o.days || 90), end = new Date(ctx.now || Date.now()), start = new Date(end - days * 864e5);
  const ch = !o.channel || o.channel === 'mine' ? 'MINE' : o.channel, base = `${YTA}?ids=channel==${encodeURIComponent(ch)}&startDate=${isoDay(start)}&endDate=${isoDay(end)}`;
  const main = table(await api(ctx, `${base}&dimensions=video&metrics=views,estimatedMinutesWatched,averageViewDuration,averageViewPercentage,subscribersGained,likes,shares&sort=-views&maxResults=200`, { token }));
  const notes = [], range = `${isoDay(start)} to ${isoDay(end)}`;
  let imp = {};
  try {
    const t = table(await api(ctx, `${base}&dimensions=video&metrics=videoThumbnailImpressions,videoThumbnailImpressionsClickRate&sort=-videoThumbnailImpressions&maxResults=200`, { token }));
    const frac = t.length && t.every(r => (r.videoThumbnailImpressionsClickRate || 0) <= 1);
    for (const r of t) imp[r.video] = { n: r.videoThumbnailImpressions, ctr: r1(frac ? r.videoThumbnailImpressionsClickRate * 100 : r.videoThumbnailImpressionsClickRate) };
  } catch (e) { notes.push('impressions and click-through: ' + NA + ' from the API (' + e.message + '); Studio > Advanced mode export has them'); }
  const src = {}, nSrc = +(o.sources ?? 10);
  for (const r of main.slice(0, nSrc)) {
    try {
      const t = table(await api(ctx, `${base}&dimensions=insightTrafficSourceType&metrics=views&filters=video==${encodeURIComponent(r.video)}&sort=-views`, { token }));
      const tot = t.reduce((s, x) => s + (x.views || 0), 0);
      src[r.video] = t.slice(0, 3).map(x => `${String(x.insightTrafficSourceType).toLowerCase().replace(/_/g, ' ')} ${tot ? Math.round(100 * x.views / tot) : 0}%`).join('; ');
    } catch (e) { if (!notes.some(n => n.startsWith('traffic'))) notes.push('traffic sources: ' + NA + ' (' + e.message + ')'); }
  }
  if (main.length > nSrc) notes.push(`traffic sources read for the top ${nSrc} videos only (--sources N for more)`);
  const meta = {};
  for (let i = 0; i < main.length; i += 50) {
    const ids = main.slice(i, i + 50).map(r => r.video).join(',');
    const j = await api(ctx, `${YTD}/videos?part=snippet,contentDetails&id=${ids}&maxResults=50`, { token });
    for (const v of j.items || []) meta[v.id] = { title: v.snippet.title, date: v.snippet.publishedAt, dur: isoDur(v.contentDetails.duration) };
  }
  const rows = main.map(r => {
    const m = meta[r.video] || {}, i = imp[r.video] || {};
    return { 'Video title': m.title || '(title ' + NA + ') ' + r.video, 'Video ID': r.video, 'Video publish time': m.date, Duration: m.dur, Views: r.views,
      'Watch time (hours)': r1(r.estimatedMinutesWatched / 60), 'Average view duration': mmss(r.averageViewDuration), 'Average percentage viewed (%)': r1(r.averageViewPercentage),
      Impressions: i.n, 'Impressions click-through rate (%)': i.ctr, Subscribers: r.subscribersGained, Likes: r.likes, Shares: r.shares, 'Top traffic sources': src[r.video],
      Source: `measured: YouTube Analytics API ${range}` };
  });
  return { rows, cols: YT_COLS, notes, label: `${rows.length} videos, measured from YouTube Analytics, ${range}` };
}

export async function publicStats(ctx, who, o) {
  const key = ctx.env.YT_API_KEY;
  if (!key) return { err: 'No key: set YT_API_KEY (a free YouTube Data API key; guides/stats.md says how).' };
  if (!who) return { err: 'Say which channel: node scripts/stats.mjs public @handle (or a UC... channel id).' };
  const q = /^UC[\w-]{22}$/.test(who) ? 'id=' + who : 'forHandle=' + encodeURIComponent(who.startsWith('@') ? who : '@' + who);
  const c = (await api(ctx, `${YTD}/channels?part=snippet,statistics,contentDetails&${q}&key=${key}`)).items?.[0];
  if (!c) return { err: 'No channel found for ' + who + '. Check the handle or id.' };
  const up = c.contentDetails.relatedPlaylists.uploads, max = Math.min(+(o.max || 50), 50);
  const pl = await api(ctx, `${YTD}/playlistItems?part=contentDetails&playlistId=${up}&maxResults=${max}&key=${key}`);
  const ids = (pl.items || []).map(i => i.contentDetails.videoId).join(',');
  const vids = ids ? (await api(ctx, `${YTD}/videos?part=snippet,statistics,contentDetails&id=${ids}&key=${key}`)).items || [] : [];
  const day = isoDay(new Date(ctx.now || Date.now()));
  const rows = vids.map(v => ({ 'Video title': v.snippet.title, 'Video ID': v.id, 'Video publish time': v.snippet.publishedAt, Duration: isoDur(v.contentDetails.duration),
    Views: v.statistics.viewCount, Likes: v.statistics.likeCount, Comments: v.statistics.commentCount, 'Average percentage viewed (%)': NA, 'Impressions click-through rate (%)': NA,
    Source: `measured: public counts, YouTube Data API ${day}` }));
  const s = c.statistics;
  return { rows, cols: ['Video title', 'Video ID', 'Video publish time', 'Duration', 'Views', 'Likes', 'Comments', 'Average percentage viewed (%)', 'Impressions click-through rate (%)', 'Source'],
    notes: ['public numbers only: watch time, retention, click-through and traffic sources are ' + NA + ' without the owner\'s token'],
    label: `${c.snippet.title}: ${s.hiddenSubscriberCount ? 'subscribers ' + NA : s.subscriberCount + ' subscribers'}, ${s.viewCount} views, ${s.videoCount} videos (measured, public); last ${rows.length} uploads below` };
}

const IG_METRICS = ['views', 'plays', 'reach', 'saved', 'shares', 'likes', 'comments'];
export async function instagram(ctx, o) {
  const token = ctx.env.ODYSSEUS_IG_TOKEN;
  if (!token) return { err: 'No token: set ODYSSEUS_IG_TOKEN (Instagram Graph API, read-only insights scope; guides/stats.md says how). Or use the vidIQ connector.' };
  const base = (ctx.env.ODYSSEUS_IG_GRAPH || 'https://graph.instagram.com/v21.0').replace(/\/$/, ''), user = o.user || 'me';
  const media = (await api(ctx, `${base}/${encodeURIComponent(user)}/media?fields=id,caption,media_type,media_product_type,timestamp,permalink&limit=${Math.min(+(o.max || 25), 100)}`, { token })).data || [];
  const reels = o.all ? media : media.filter(m => m.media_product_type === 'REELS' || m.media_type === 'VIDEO');
  const notes = [], rows = [];
  for (const m of reels) {
    const got = {};
    for (const k of IG_METRICS) {   // one at a time: Meta drops and renames metrics, and one bad name fails the whole call
      try { const j = await api(ctx, `${base}/${m.id}/insights?metric=${k}`, { token }); const d = (j.data || [])[0]; if (d) got[k] = d.values ? d.values[0].value : d.total_value?.value; } catch { }
    }
    rows.push({ Caption: (m.caption || '').replace(/\s+/g, ' ').slice(0, 80) || '(no caption)', 'Media ID': m.id, Published: m.timestamp, Link: m.permalink,
      Views: got.views ?? got.plays, Reach: got.reach, Saves: got.saved, Shares: got.shares, Likes: got.likes, Comments: got.comments,
      Source: `measured: Instagram Graph API ${isoDay(new Date(ctx.now || Date.now()))}` });
  }
  if (!rows.length) notes.push('no Reels found in the last ' + media.length + ' posts (--all for every post)');
  if (rows.some(r => r.Views === undefined)) notes.push('views/plays ' + NA + ' for some posts (Meta renamed plays to views in 2025; older posts may lack it)');
  return { rows, cols: ['Caption', 'Media ID', 'Published', 'Link', 'Views', 'Reach', 'Saves', 'Shares', 'Likes', 'Comments', 'Source'], notes, label: `${rows.length} posts, measured from the Instagram Graph API` };
}

const VIDEO_SRC = /youtube|youtu\.be|instagram|tiktok|facebook|fb\.|twitter|t\.co|x\.com|reddit|pinterest|threads/i;
export async function ga4(ctx, o) {
  const token = ctx.env.ODYSSEUS_GA_TOKEN;
  if (!token) return { err: 'No token: set ODYSSEUS_GA_TOKEN (scope analytics.readonly; guides/stats.md says how).' };
  if (!o.property || o.property === true) return { err: 'Say which site: --property <GA4 property id> (Admin > Property details, the number).' };
  const j = await api(ctx, `${GA}/properties/${encodeURIComponent(String(o.property).replace(/^properties\//, ''))}:runReport`, { token, method: 'POST', body: {
    dateRanges: [{ startDate: `${+(o.days || 28)}daysAgo`, endDate: 'today' }], dimensions: [{ name: 'sessionSource' }, { name: 'sessionMedium' }],
    metrics: [{ name: 'sessions' }, { name: 'engagedSessions' }, { name: 'activeUsers' }], orderBys: [{ metric: { metricName: 'sessions' }, desc: true }], limit: 100 } });
  const rows = (j.rows || []).map(r => { const [s, m] = r.dimensionValues.map(d => d.value), [a, b, c] = r.metricValues.map(v => +v.value);
    return { Source: s, Medium: m, Sessions: a, 'Engaged sessions': b, 'Active users': c, 'From video/social': VIDEO_SRC.test(s) ? 'yes' : '', Measured: `GA4 Data API, last ${+(o.days || 28)} days` }; });
  const vid = rows.filter(r => r['From video/social']).reduce((s, r) => s + r.Sessions, 0), all = rows.reduce((s, r) => s + r.Sessions, 0);
  return { rows, cols: ['Source', 'Medium', 'Sessions', 'Engaged sessions', 'Active users', 'From video/social', 'Measured'],
    notes: ['tag the links you put under videos (?utm_source=youtube&utm_medium=video&utm_campaign=<video>) so each video shows as its own row'],
    label: `${all} sessions measured; ${vid} came from video and social sites (${all ? Math.round(100 * vid / all) : 0}%)` };
}

export async function run(args, ctx) {
  const o = {}, pos = [];
  for (let i = 0; i < args.length; i++) if (args[i].startsWith('--')) o[args[i].slice(2)] = args[i + 1] === undefined || args[i + 1].startsWith('--') ? true : args[++i]; else pos.push(args[i]);
  const cmd = pos[0], lines = [];
  for (const k of ['days', 'sources', 'max']) if (o[k] !== undefined && !/^[1-9]\d{0,4}$/.test(String(o[k]))) return { code: 1, lines: [`--${k} takes a whole number, for example --${k} ${k === 'days' ? 28 : 10}.`] };
  const res = cmd === 'youtube' ? await youtube(ctx, o) : cmd === 'public' ? await publicStats(ctx, pos[1], o) : cmd === 'instagram' ? await instagram(ctx, o) : cmd === 'ga4' ? await ga4(ctx, o)
    : { err: 'node scripts/stats.mjs youtube|public <@handle>|instagram|ga4 --property <id> [--csv out.csv]   (guides/stats.md)' };
  if (res.err) return { code: 1, lines: [res.err] };
  lines.push(res.label);
  const show = res.cols.filter(c => !/ID$|Source$|Link|Measured|publish|Published/.test(c)).slice(0, 7);
  for (const r of res.rows.slice(0, 30)) lines.push('  ' + show.map(c => `${c.replace(/ \(.*\)/, '')}: ${r[c] === undefined || (typeof r[c] === 'number' && isNaN(r[c])) ? NA : r[c]}`).join(' | '));
  for (const n of res.notes) lines.push('Note: ' + n);
  if (o.csv) {
    const f = o.csv === true ? cmd + '-stats.csv' : o.csv;
    (ctx.write || fs.writeFileSync)(f, toCsv(res.cols, res.rows), 'utf8');
    lines.push(`Wrote ${f} (${res.rows.length} rows).` + (cmd === 'youtube' || cmd === 'public' ? ` Next: node scripts/measure.mjs --read ${f}` : ''));
  }
  return { code: 0, lines, res };
}

async function selfTest() {
  const T = (c, m) => { if (!c) { console.error('FAIL stats: ' + m); process.exit(1); } };
  const now = Date.UTC(2026, 11, 15), seen = [];
  const fx = {
    'metrics=views,estimatedMinutesWatched': { columnHeaders: ['video', 'views', 'estimatedMinutesWatched', 'averageViewDuration', 'averageViewPercentage', 'subscribersGained', 'likes', 'shares'].map(name => ({ name })),
      rows: [['vid1', 1000, 600, 36, 61.234, 5, 40, 3], ['vid2', 200, 60, 18, 40, 0, 4, 0]] },
    'videoThumbnailImpressions': { status: 400, body: { error: { message: 'Unknown identifier' } } },
    'insightTrafficSourceType': { columnHeaders: [{ name: 'insightTrafficSourceType' }, { name: 'views' }], rows: [['YT_SEARCH', 75], ['SHORTS', 25]] },
    '/videos?part=snippet,contentDetails': { items: [{ id: 'vid1', snippet: { title: 'The Odyssey, explained', publishedAt: '2026-11-01T10:00:00Z' }, contentDetails: { duration: 'PT1M5S' } }] },
  };
  const fake = fixtureFetch(fx), ctx = env => ({ env, now, fetch: (u, x) => { seen.push({ u, x }); return fake(u, x); }, write: (f, t) => { ctx.out = t; } });
  T(isoDur('PT1H2M3S') === 3723 && isoDur('PT45S') === 45, 'ISO durations');
  let r = await run(['youtube'], ctx({}));
  T(r.code === 1 && /ODYSSEUS_YT_TOKEN/.test(r.lines[0]) && !seen.length, 'no token refuses, naming the variable, and calls nothing');
  const c = ctx({ ODYSSEUS_YT_TOKEN: 'secret-yt-123' });
  r = await run(['youtube', '--csv', 'x.csv'], c);
  T(r.code === 0 && r.res.rows.length === 2, 'two videos read');
  T(seen.every(s => s.x.method === 'GET' || !s.x.method), 'read-only: only GET requests');
  T(!r.lines.join('\n').includes('secret-yt-123') && !ctx.out.includes('secret-yt-123'), 'the token is never printed or written');
  const lines = ctx.out.split('\n'), head = lines[0].split(',');
  T(head[0] === 'Video title' && head.includes('Views') && head.includes('Average percentage viewed (%)') && head.includes('Impressions click-through rate (%)') && head.includes('Average view duration'), 'the CSV has the columns measure.mjs --read looks for');
  T(/^"The Odyssey, explained",vid1,/.test(lines[1]) && lines[1].includes(',61.2,') && lines[1].includes('0:36') && lines[1].includes('measured: YouTube Analytics API'), 'numbers labelled measured: ' + lines[1]);
  T(lines[1].includes('not available,not available') && r.lines.some(l => /impressions and click-through: not available/.test(l)), 'impressions the API did not give say "not available"');
  T(lines[2].includes('(title not available) vid2'), 'a missing title says not available');
  T(lines[1].includes('yt search 75%; shorts 25%'), 'traffic sources as shares');
  // measure.mjs parses "not available" as no number, never as zero
  T(isNaN(parseFloat('not available')), 'not available is no number');
  const ig = fixtureFetch({ '/me/media': { data: [{ id: 'm1', caption: 'Bamboo floor', media_product_type: 'REELS', timestamp: '2026-12-01' }, { id: 'm2', media_product_type: 'FEED', media_type: 'IMAGE' }] },
    'metric=views': { data: [{ values: [{ value: 900 }] }] }, 'metric=reach': { data: [{ values: [{ value: 700 }] }] }, 'metric=saved': { status: 400, body: { error: { message: 'bad metric' } } }, 'metric=': { data: [] } });
  r = await run(['instagram'], { env: { ODYSSEUS_IG_TOKEN: 't' }, now, fetch: ig });
  T(r.code === 0 && r.res.rows.length === 1 && r.res.rows[0].Views === 900 && r.res.rows[0].Reach === 700 && r.res.rows[0].Saves === undefined, 'Reels only, a failed metric left empty');
  T(r.lines.join('\n').includes('Saves: not available'), 'missing saves say not available');
  T((await run(['instagram'], { env: {}, fetch: ig })).lines[0].includes('ODYSSEUS_IG_TOKEN'), 'instagram without a token names the variable');
  const ga = fixtureFetch({ ':runReport': { rows: [{ dimensionValues: [{ value: 'youtube.com' }, { value: 'referral' }], metricValues: [{ value: '30' }, { value: '20' }, { value: '25' }] }, { dimensionValues: [{ value: 'google' }, { value: 'organic' }], metricValues: [{ value: '70' }, { value: '40' }, { value: '60' }] }] } });
  r = await run(['ga4', '--property', '123'], { env: { ODYSSEUS_GA_TOKEN: 't' }, fetch: ga });
  T(r.code === 0 && /30 came from video/.test(r.lines[0]), 'GA4 counts sessions from video sites: ' + r.lines[0]);
  T((await run(['ga4'], { env: { ODYSSEUS_GA_TOKEN: 't' }, fetch: ga })).code === 1, 'GA4 needs a property');
  const pub = fixtureFetch({ '/channels?': { items: [{ snippet: { title: 'SuppA' }, statistics: { viewCount: '5000', videoCount: '2', subscriberCount: '100' }, contentDetails: { relatedPlaylists: { uploads: 'UU1' } } }] },
    '/playlistItems?': { items: [{ contentDetails: { videoId: 'a' } }] }, '/videos?': { items: [{ id: 'a', snippet: { title: 'A', publishedAt: '2026-12-01' }, statistics: { viewCount: '50', commentCount: '2' }, contentDetails: { duration: 'PT30S' } }] } });
  r = await run(['public', '@suppa'], { env: { YT_API_KEY: 'k' }, now, fetch: pub });
  T(r.code === 0 && r.res.rows[0].Views === '50' && r.lines.join('\n').includes('Likes: not available'), 'public counts, hidden likes say not available');
  T((await run(['public', '@x'], { env: {}, fetch: pub })).lines[0].includes('YT_API_KEY'), 'public without a key names the variable');
  if (process.env.ODYSSEUS_STATS_FIXTURE) { r = await run(['youtube'], { env: { ODYSSEUS_YT_TOKEN: 't' }, fetch: fixtureFetch(JSON.parse(fs.readFileSync(process.env.ODYSSEUS_STATS_FIXTURE, 'utf8'))) }); T(r.code === 0, 'the fixture file reads'); }
  console.log('stats self-test: ok');
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const a = process.argv.slice(2);
  if (a[0] === 'test') { await selfTest(); process.exit(0); }
  const FX = process.env.ODYSSEUS_STATS_FIXTURE ? fixtureFetch(JSON.parse(fs.readFileSync(process.env.ODYSSEUS_STATS_FIXTURE, 'utf8'))) : null;
  const r = await run(a, { env: process.env, fetch: FX || fetch });
  for (const l of r.lines) (r.code ? console.error : console.log)(l);
  process.exit(r.code);
}
