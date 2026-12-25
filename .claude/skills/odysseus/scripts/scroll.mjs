#!/usr/bin/env node
// The doomscroll: what people are posting and talking about on a topic right now. See guides/doomscroll.md.
//   node scripts/scroll.mjs plan <topic> [--subs a,b] [--accounts a,b] [--vidiq yes] [--out dir]
//       3-6 searches (time words left out), 2-4 subreddits, 2-3 hashtags, named accounts, and the route for TikTok,
//       Instagram and X: signed-in browser > vidIQ > treg.to > the maker's API keys > skip. Writes scroll-plan.json to edit.
//   node scripts/scroll.mjs browse <topic> [--i-accept-browser-risk] [--out dir]
//       the signed-in browser route: refuses (exit 2) until the maker's one-time yes to the risk, then lists the pages to read
//   node scripts/scroll.mjs run <topic> [--since 24h|7d] [--subs a,b] [--add file.json] [--top 60] [--sources reddit,hn,youtube,tiktok,instagram,x]
//                                [--vidiq yes] [--route tiktok=treg,x=keys] [--yes-spend <usd>] [--spend-ok x] [--brain dir] [--out dir]
//       fetches Reddit (public JSON), Hacker News (Algolia), YouTube (YOUTUBE_API_KEY), and TikTok, Instagram and X by their route;
//       merges --add files (browser, vidIQ or a data provider's export), drops old posts, duplicates and links already shown for
//       this topic, scores every post and writes scroll.json, scroll.md (and scroll.csv for niche.mjs when posts have views)
//   node scripts/scroll.mjs --test   offline self-test with fixture data, no network
// Free sources are read-only GETs. treg.to calls are POSTs that only search (paid, cents): they run only with --yes-spend.
// The X API is paid: it runs only with --spend-ok x. Nothing here scrapes; the browser route is the maker's own browser.
import './oops.js'; // plain-English errors, --brain <folder>
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const argv = process.argv.slice(2), cmd = argv[0];
const args = argv.slice(1);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i < 0 ? d : String(args[i + 1] ?? d); };
const opts = k => args.flatMap((a, i) => a === '--' + k && args[i + 1] ? [args[i + 1]] : []);
const FLAGS = new Set(['--i-accept-browser-risk', '--test']);
const pos = args.filter((a, i) => !a.startsWith('--') && !(i && args[i - 1].startsWith('--') && !FLAGS.has(args[i - 1])));
const list = s => String(s || '').split(',').map(x => x.trim()).filter(Boolean);
const UA = 'odysseus-scroll/1.0 (open-source content finder; read-only; github.com/shihaanhussain/odysseus)';
const STOP = new Set('a an and are as at be but by can for from how i in into is it its of on or so the their this to was what when where which who why will with you your vs about'.split(' '));
const TIME = /\b(today|tonight|yesterday|right now|latest|recent(ly)?|(this|last|past) (week|month|year|day|24 hours|7 days)|in 20\d\d|20\d\d)\b/gi;
export const SOCIAL = ['tiktok', 'instagram', 'x'];

export const clean = t => String(t || '').replace(TIME, ' ').replace(/\s+/g, ' ').trim();
export const slug = t => clean(t).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'topic';
const words = t => (clean(t).toLowerCase().match(/[a-z0-9']+/g) || []).filter(w => w.length > 2 && !STOP.has(w));
export const num = v => { if (v == null || v === '') return 0; if (typeof v === 'number') return v; const t = String(v).trim(), n = +t.replace(/[^\d.]/g, '') || 0; return /k$/i.test(t) ? n * 1e3 : /m$/i.test(t) ? n * 1e6 : /b$/i.test(t) ? n * 1e9 : n; };
export const sinceMs = s => { const m = String(s || '24h').match(/^(\d+)\s*([hd])$/i); if (!m) throw new Error(`--since takes hours or days, like 24h or 7d (not "${s}")`); return +m[1] * (m[2].toLowerCase() === 'h' ? 36e5 : 864e5); };
const brainDir = () => process.env.ODYSSEUS_BRAIN || path.join(os.homedir(), '.odysseus');

// 1. Plan: searches, subreddits, hashtags, accounts. Time words stay out of searches; --since handles time.
export function plan(topic, o = {}) {
  const base = clean(topic), w = words(base);
  if (!base) throw new Error('Give a topic, like: scroll.mjs plan "blender animation"');
  const s = [base];
  if (w.length > 1) s.push(`"${base}"`);
  for (const add of ['tips', 'help', 'vs']) s.push(`${base} ${add}`);
  const searches = [...new Set(s)].slice(0, 6);
  const subs = o.subs?.length ? o.subs : [...new Set([w.join(''), ...w].filter(x => x.length >= 4))].slice(0, 4);
  const tags = [...new Set([w.join(''), ...w])].filter(Boolean).slice(0, 3).map(x => '#' + x);
  return { topic: base, slug: slug(base), searches, subreddits: subs, hashtags: tags, accounts: o.accounts || [], note: 'Edit this file before run: better searches, real subreddits (check each exists), the accounts worth watching.' };
}

// Routes for TikTok, Instagram and X, best first: the maker's signed-in browser (free, after their one-time yes to the risk),
// vidIQ when connected, treg.to with TREG_TOKEN (cents a call), the maker's own API keys, or skip and say so.
export const KEYS = { x: ['X_BEARER_TOKEN'], instagram: ['IG_ACCESS_TOKEN', 'IG_USER_ID'], tiktok: [] };
export const KEY_HOW = {
  x: 'no X_BEARER_TOKEN: the official X API recent search is on paid X API tiers (price not verified; see developer.x.com), set X_BEARER_TOKEN in your own shell',
  instagram: 'no IG_ACCESS_TOKEN and IG_USER_ID: the Instagram Graph API hashtag search needs a Business or Creator account linked to a Facebook Page (30 hashtags per 7 days)',
  tiktok: 'no key route: the TikTok Research API is only for approved researchers',
};
// treg.to endpoint ids and listed prices, read from its public catalog on 2026-12-10 (fresh.json). Each is "routed": treg tries
// providers cheapest first and a miss can bill too, so every call carries X-Treg-Route-Max-Cost.
export const TREG = {
  tiktok: { id: 'treg.tiktok.search.videos', list: 'videos', usd: [0.001, 0.01476], uses: 'searches', body: q => ({ q, limit: 20 }) },
  instagram: { id: 'treg.instagram.hashtag.posts', list: 'posts', usd: [0.00188, 0.01476], uses: 'hashtags', body: t => ({ hashtag: t.replace(/^#/, '') }) },
  x: { id: 'treg.x.search.posts', list: 'posts', usd: [0.00075, 0.01476], uses: 'searches', body: q => ({ q }) },
};
export const TREG_CAP = 0.02; // the most one call may cost, sent as X-Treg-Route-Max-Cost
export const TREG_HOW = 'no TREG_TOKEN: make a free account at treg.to yourself (sign in with GitHub, Google or an email code; it comes with $1 of credit), copy your token and set TREG_TOKEN in your own shell';
export const RISK = 'Before the browser route: automated browsing of TikTok, Instagram and X may go against their terms and can get an account limited. Use a spare account if you are worried. You decide. The agent only reads (never likes, follows, comments, saves, messages or posts), goes at a person\'s pace, never types a password or code, and hands back to you at any sign-in, captcha or "unusual activity" page.';

const riskFile = () => path.join(brainDir(), 'scroll', 'browser-risk.json');
export const riskYes = () => { try { return !!JSON.parse(fs.readFileSync(riskFile(), 'utf8')).yes; } catch { return false; } };
export const recordRisk = () => { fs.mkdirSync(path.dirname(riskFile()), { recursive: true }); fs.writeFileSync(riskFile(), JSON.stringify({ yes: new Date().toISOString().slice(0, 10), said: RISK }, null, 1) + '\n'); };

export function routes({ env = process.env, vidiq = false, browserYes = false, force = {} } = {}) {
  const out = {};
  for (const p of SOCIAL) {
    const keys = KEYS[p].length > 0 && KEYS[p].every(k => env[k]);
    const order = [
      ['browser', browserYes, browserYes ? 'your signed-in browser, free (risk accepted)' : 'free; needs your one-time yes to the risk (scroll.mjs browse)'],
      ['vidiq', vidiq, vidiq ? 'the vidIQ connector' : 'vidIQ not connected'],
      ['treg', !!env.TREG_TOKEN, env.TREG_TOKEN ? `treg.to, $${TREG[p].usd[0]} to $${TREG_CAP} a call` : TREG_HOW],
      ['keys', keys, keys ? `your ${KEYS[p].join(' and ')}` : KEY_HOW[p]],
      ['skip', true, 'left out, and the coverage line says so']];
    const f = force[p], forced = f && order.find(o => o[0] === f && o[1]);
    out[p] = { pick: forced ? f : order.find(o => o[1])[0], order, note: f && !forced ? `--route ${p}=${f} is not available` : '' };
  }
  return out;
}

// 2. Fetch. Free sources are GETs with a polite pause; a source stops at its first 429.
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function call(url, init = {}) {
  const r = await fetch(url, { ...init, headers: { 'User-Agent': UA, Accept: 'application/json', ...(init.headers || {}) }, signal: AbortSignal.timeout(30000) });
  let body = null; if (r.ok) try { body = await r.json(); } catch { body = null; } // a redirect to an HTML page is not data
  return { status: r.ok && !body ? 'not JSON' : r.status, headers: r.headers, body };
}
const get = (url, headers = {}) => call(url, { headers });

async function reddit(p, since, cov, gap = 2500) {
  const t = since <= 864e5 ? 'day' : since <= 7 * 864e5 ? 'week' : 'month', out = [], urls = [];
  for (const q of p.searches) urls.push(`https://www.reddit.com/search.json?q=${encodeURIComponent(q)}&sort=top&t=${t}&limit=25&raw_json=1`);
  for (const s of p.subreddits) urls.push(`https://www.reddit.com/r/${encodeURIComponent(s.replace(/^r\//, ''))}/top.json?t=${t}&limit=25&raw_json=1`);
  let calls = 0;
  for (const u of urls) {
    if (calls++) await sleep(gap);
    let r; try { r = await get(u); } catch (e) { cov.errors.push(`reddit: ${e.message}`); continue; }
    if (r.status === 429) { cov.errors.push(`reddit: rate limited (429) after ${calls} calls, stopped; run again later`); break; }
    if (r.status === 403) { cov.errors.push('reddit: refused (403, "blocked by network security"): Reddit blocks its public JSON on some networks; the scroll ran without it'); break; }
    if (!r.body) { cov.errors.push(`reddit: ${r.status} for ${u.includes('/r/') ? 'r/' + u.split('/r/')[1].split('/')[0] : 'a search'}`); continue; }
    const left = +r.headers.get('x-ratelimit-remaining'), reset = +r.headers.get('x-ratelimit-reset');
    if (left >= 0 && left < 2 && reset > 0) await sleep(Math.min(reset, 120) * 1000);
    for (const { data: d } of r.body?.data?.children || []) {
      if (!d || d.stickied || d.over_18 || d.promoted) continue;
      out.push({ platform: 'reddit', url: 'https://www.reddit.com' + d.permalink, title: d.title, text: String(d.selftext || '').slice(0, 280), author: d.author, where: d.subreddit_name_prefixed, date: new Date(d.created_utc * 1000).toISOString(), likes: d.score, comments: d.num_comments, shares: d.num_crossposts || 0, views: null, link: d.url_overridden_by_dest || '' });
    }
  }
  cov.calls.reddit = calls; return out;
}

async function hn(p, since, cov, gap = 500) {
  const after = Math.floor((Date.now() - since) / 1000), out = []; let calls = 0;
  for (const q of p.searches.slice(0, 4)) {
    if (calls++) await sleep(gap);
    let r; try { r = await get(`https://hn.algolia.com/api/v1/search_by_date?query=${encodeURIComponent(q.replace(/"/g, ''))}&tags=story&numericFilters=${encodeURIComponent('created_at_i>' + after)}&hitsPerPage=50`); } catch (e) { cov.errors.push(`hn: ${e.message}`); continue; }
    if (r.status === 429) { cov.errors.push('hn: rate limited (429), stopped'); break; }
    for (const h of r.body?.hits || []) out.push({ platform: 'hn', url: `https://news.ycombinator.com/item?id=${h.objectID}`, title: h.title || '', text: '', author: h.author, where: 'Hacker News', date: new Date(h.created_at_i * 1000).toISOString(), likes: h.points || 0, comments: h.num_comments || 0, shares: null, views: null, link: h.url || '' });
  }
  cov.calls.hn = calls; return out;
}

export const YT_SKIP = 'no YOUTUBE_API_KEY set: get a free key (Google Cloud console, enable "YouTube Data API v3", create an API key, 10,000 units a day free) and set it as YOUTUBE_API_KEY in your own shell';
async function youtube(p, since, cov) {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) { cov.skipped.youtube = YT_SKIP; return []; }
  const hide = s => String(s).split(key).join('***'), after = new Date(Date.now() - since).toISOString(), out = []; let calls = 0;
  try {
    for (const q of p.searches.slice(0, 3)) { // a search costs 100 of the 10,000 free daily units
      calls++;
      const s = await get(`https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&order=viewCount&maxResults=25&publishedAfter=${after}&q=${encodeURIComponent(q)}&key=${key}`);
      if (!s.body) { cov.errors.push(`youtube: search answered ${s.status} (quota used up or key not allowed)`); break; }
      const ids = (s.body.items || []).map(i => i.id.videoId).filter(Boolean);
      if (!ids.length) continue;
      calls++;
      const v = await get(`https://www.googleapis.com/youtube/v3/videos?part=statistics,snippet&id=${ids.join(',')}&key=${key}`);
      for (const i of v.body?.items || []) out.push({ platform: 'youtube', url: `https://www.youtube.com/watch?v=${i.id}`, title: i.snippet.title, text: String(i.snippet.description || '').slice(0, 200), author: i.snippet.channelTitle, where: 'YouTube', date: i.snippet.publishedAt, likes: n0(i.statistics.likeCount), comments: n0(i.statistics.commentCount), shares: null, views: n0(i.statistics.viewCount) });
    }
  } catch (e) { cov.errors.push('youtube: ' + hide(e.message)); }
  cov.calls.youtube = calls; return out;
}

// One mapper for every outside row: the common shape, vidIQ, the browser route, treg answers and data-provider exports
// (Apify, ScrapeCreators, TikHub...). A count the row does not hold is null, never guessed.
const at = (o, p) => p.split('.').reduce((a, k) => a == null ? a : a[k], o);
const first = (o, ps, ok = v => v != null && v !== '') => { for (const p of ps) { const v = at(o, p); if (ok(v)) return v; } return null; };
const n0 = v => v == null || v === '' || typeof v === 'object' ? null : num(v);
const isNum = v => (typeof v === 'number' || (typeof v === 'string' && /\d/.test(v)));
export const platformOf = u => { const h = String(u || '').toLowerCase(); return /tiktok\.com/.test(h) ? 'tiktok' : /instagram\.com/.test(h) ? 'instagram' : /(^|\/\/|\.)(x|twitter)\.com/.test(h) ? 'x' : /youtube\.com|youtu\.be/.test(h) ? 'youtube' : /reddit\.com/.test(h) ? 'reddit' : ''; };
const F = {
  url: ['url', 'webVideoUrl', 'postUrl', 'permalink', 'share_url', 'shareUrl', 'tweet_url', 'link'],
  id: ['aweme_id', 'rest_id', 'id_str', 'code', 'shortcode', 'id', 'pk'],
  text: ['title', 'text', 'desc', 'caption.text', 'caption', 'full_text', 'legacy.full_text', 'description'],
  author: ['author.unique_id', 'author.uniqueId', 'authorMeta.name', 'author.username', 'author.screen_name', 'user.username', 'user.screen_name', 'core.user_results.result.legacy.screen_name', 'owner.username', 'ownerUsername', 'username', 'screen_name', 'author'],
  date: ['date', 'createTimeISO', 'create_time', 'createTime', 'taken_at', 'taken_at_timestamp', 'timestamp', 'created_at', 'legacy.created_at', 'published'],
  likes: ['likes', 'diggCount', 'statistics.digg_count', 'stats.diggCount', 'like_count', 'likeCount', 'likesCount', 'favorite_count', 'legacy.favorite_count', 'public_metrics.like_count', 'edge_liked_by.count'],
  comments: ['comments', 'commentCount', 'statistics.comment_count', 'stats.commentCount', 'comment_count', 'comments_count', 'commentsCount', 'reply_count', 'legacy.reply_count', 'public_metrics.reply_count', 'edge_media_to_comment.count'],
  shares: ['shares', 'shareCount', 'statistics.share_count', 'stats.shareCount', 'share_count', 'retweet_count', 'legacy.retweet_count', 'public_metrics.retweet_count'],
  views: ['views', 'views.count', 'playCount', 'statistics.play_count', 'stats.playCount', 'play_count', 'view_count', 'videoViewCount', 'video_view_count', 'videoPlayCount', 'impression_count', 'public_metrics.impression_count'],
};
export function fromRow(row, platform, from = '') {
  const r = row?.aweme_info || row?.item || row?.node || row?.media || row?.tweet || row;
  if (!r || typeof r !== 'object') return null;
  let url = first(r, F.url, v => typeof v === 'string' && /^https?:/.test(v));
  const guess = r.aweme_id || r.statistics?.digg_count != null || r.diggCount != null ? 'tiktok' : r.shortcode || r.taken_at || r.edge_liked_by ? 'instagram' : r.rest_id || r.legacy?.full_text || r.favorite_count != null ? 'x' : '';
  const pl = String(platform || platformOf(url) || guess).toLowerCase().replace(/^twitter$/, 'x');
  const author = String(first(r, F.author, v => typeof v === 'string' && v) || '').replace(/^@/, ''), id = first(r, F.id, v => isNum(v) || (typeof v === 'string' && v));
  if (!url && id) url = pl === 'tiktok' && author ? `https://www.tiktok.com/@${author}/video/${id}` : pl === 'instagram' && /[a-z_-]/i.test(String(id)) ? `https://www.instagram.com/p/${id}/` : pl === 'x' ? `https://x.com/${author || 'i'}/status/${id}` : null;
  if (!url || !pl) return null;
  const d = first(r, F.date), t = d == null ? null : isNum(d) && !/[-:T ]/.test(String(d)) ? new Date(+d < 1e12 ? +d * 1000 : +d) : new Date(d);
  const text = first(r, F.text, v => typeof v === 'string' && v.trim()) || '';
  const c = k => n0(first(r, F[k], isNum));
  return { platform: pl, url, title: String(text).replace(/\s+/g, ' ').slice(0, 300), text: String(row.text || text).slice(0, 280), author: author ? (pl === 'reddit' ? author : '@' + author) : '', where: row.where || pl, date: t && !isNaN(t) ? t.toISOString() : null, likes: c('likes'), comments: c('comments'), shares: c('shares'), views: c('views'), link: typeof row.link === 'string' && row.link !== url ? row.link : '', from };
}

// --add: posts the agent fetched (browser, vidIQ) or a data provider exported, in the common shape or the provider's own
export function readAdd(data, file = 'add') {
  const rows = Array.isArray(data) ? data : Array.isArray(data?.posts) ? data.posts : Array.isArray(data?.items) ? data.items : null;
  if (!rows) throw new Error(`${file}: expected a JSON list of posts, or { "posts": [...] }`);
  return rows.map(r => fromRow(r, r && r.platform, path.basename(file))).filter(Boolean);
}

// treg.to: cents a call, so it runs only with the maker's yes to the estimate (--yes-spend <usd>)
export function tregEstimate(p, platforms) {
  const per = platforms.map(k => ({ k, inputs: (TREG[k].uses === 'hashtags' ? p.hashtags : p.searches.filter(s => !s.startsWith('"'))).slice(0, 3) }));
  const calls = per.reduce((a, x) => a + x.inputs.length, 0);
  const low = per.reduce((a, x) => a + x.inputs.length * TREG[x.k].usd[0], 0), high = calls * TREG_CAP;
  return { per, calls, low: Math.round(low * 1e4) / 1e4, high: Math.round(high * 100) / 100 };
}
const chargeOf = t => { if (!t || typeof t !== 'object') return null; for (const [k, v] of Object.entries(t)) if (/charge|cost|usd|billed/i.test(k) && typeof v === 'number') return v; for (const v of Object.values(t)) if (v && typeof v === 'object' && !Array.isArray(v)) { const c = chargeOf(v); if (c != null) return c; } return null; };
export async function treg(p, platforms, cov, yes, env = process.env) {
  if (!platforms.length) return [];
  const est = tregEstimate(p, platforms); cov.treg = { calls: est.calls, low: est.low, high: est.high, charged: 0, reported: 0 };
  if (!(+yes >= est.high - 1e-9)) { for (const k of platforms) cov.skipped[k] = `treg: ${est.calls} calls planned, about $${est.low} to $${est.high}; nothing spent. Ask the maker, then run again with --yes-spend ${est.high}`; return []; }
  const out = [], token = env.TREG_TOKEN;
  for (const { k, inputs } of est.per) {
    for (const q of inputs) {
      let r; try { r = await call(`https://treg.to/call/${TREG[k].id}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Treg-Token': token, 'X-Treg-Route-Max-Cost': String(TREG_CAP) }, body: JSON.stringify(TREG[k].body(q)) }); }
      catch (e) { cov.errors.push(`treg ${k}: ${String(e.message).split(token).join('***')}`); continue; }
      if (r.status === 401 || r.status === 403) { cov.errors.push('treg: the token was refused; copy it again from your treg.to account'); return out; }
      if (r.status === 402) { cov.errors.push('treg: out of credit; nothing more was called'); return out; }
      if (r.status === 429) { cov.errors.push('treg: rate limited (429), stopped'); return out; }
      if (!r.body) { cov.errors.push(`treg ${k}: ${r.status}`); continue; }
      const c = chargeOf(r.body._treg); if (c != null) { cov.treg.charged += c; cov.treg.reported++; }
      for (const row of at(r.body, 'output.' + TREG[k].list) || []) { const x = fromRow(row, k, 'treg'); if (x) out.push(x); }
    }
    cov.calls['treg ' + k] = inputs.length;
  }
  cov.treg.charged = Math.round(cov.treg.charged * 1e5) / 1e5;
  return out;
}

// The maker's own API keys: Instagram Graph API (free), X API (paid: only with --spend-ok x)
async function instagramKeys(p, since, cov, env = process.env) {
  const tok = env.IG_ACCESS_TOKEN, uid = env.IG_USER_ID, hide = s => String(s).split(tok).join('***'), out = []; let calls = 0;
  try {
    for (const tag of p.hashtags.slice(0, 3)) { // Instagram allows 30 different hashtags per 7 days per account
      calls++; const h = await get(`https://graph.facebook.com/ig_hashtag_search?user_id=${uid}&q=${encodeURIComponent(tag.replace(/^#/, ''))}&access_token=${tok}`);
      const id = h.body?.data?.[0]?.id; if (!id) { cov.errors.push(`instagram: no hashtag id for ${tag} (${h.status})`); continue; }
      calls++; const m = await get(`https://graph.facebook.com/${id}/${since <= 864e5 ? 'recent_media' : 'top_media'}?user_id=${uid}&fields=id,caption,like_count,comments_count,permalink,timestamp&limit=50&access_token=${tok}`);
      for (const row of m.body?.data || []) { const x = fromRow(row, 'instagram', 'graph api'); if (x) out.push(x); }
    }
  } catch (e) { cov.errors.push('instagram: ' + hide(e.message)); }
  cov.calls.instagram = calls; return out;
}
async function xKeys(p, since, cov, env = process.env) {
  const tok = env.X_BEARER_TOKEN, out = []; let calls = 0;
  const start = new Date(Math.max(Date.now() - since, Date.now() - 7 * 864e5 + 6e4)).toISOString(); // recent search reaches back 7 days
  try {
    for (const q of p.searches.slice(0, 2)) {
      calls++; const r = await get(`https://api.x.com/2/tweets/search/recent?query=${encodeURIComponent(q + ' -is:retweet')}&max_results=50&start_time=${start}&tweet.fields=created_at,public_metrics&expansions=author_id&user.fields=username`, { Authorization: 'Bearer ' + tok });
      if (!r.body) { cov.errors.push(`x: search answered ${r.status} (tier, credit or token)`); break; }
      const users = Object.fromEntries((r.body.includes?.users || []).map(u => [u.id, u.username]));
      for (const t of r.body.data || []) { const x = fromRow({ ...t, screen_name: users[t.author_id] || '' }, 'x', 'x api'); if (x) out.push(x); }
    }
  } catch (e) { cov.errors.push('x: ' + String(e.message).split(tok).join('***')); }
  cov.calls.x = calls; return out;
}

// 3. Merge: window, duplicates, seen links, score
export const normUrl = u => { try { const x = new URL(u); const keep = ['v', 'id'].filter(k => x.searchParams.has(k)).map(k => k + '=' + x.searchParams.get(k)); return (x.hostname.replace(/^(www|old|m|mobile)\./, '') + x.pathname.replace(/\/+$/, '') + (keep.length ? '?' + keep.join('&') : '')).toLowerCase(); } catch { return String(u).toLowerCase(); } };
const tw = t => new Set((String(t).toLowerCase().match(/[a-z0-9]+/g) || []).filter(w => !STOP.has(w)));
const same = (a, b) => { if (a.size < 3 || b.size < 3) return a.size && [...a].join(' ') === [...b].join(' '); let n = 0; for (const w of a) if (b.has(w)) n++; return n / (a.size + b.size - n) >= 0.8; };
export const eng = p => Math.log1p(p.likes || 0) + Math.log1p(p.comments || 0) + Math.log1p(p.shares || 0) + Math.log1p(p.views || 0);

export function merge(posts, { since, now = Date.now(), seen = {} }) {
  const stat = { in: posts.length, old: 0, dupe: 0, seen: 0, undated: 0 };
  let keep = posts.filter(p => { if (!p.date) { stat.undated++; return true; } if (now - Date.parse(p.date) > since) { stat.old++; return false; } return true; });
  keep = keep.filter(p => { if (seen[normUrl(p.url)]) { stat.seen++; return false; } return true; });
  keep.forEach(p => { p.eng = eng(p); p._w = tw(p.title); });
  keep.sort((a, b) => b.eng - a.eng);
  const out = [], byUrl = new Map();
  for (const p of keep) {
    const u = normUrl(p.url), twin = byUrl.get(u) || (p._w.size ? out.find(q => same(q._w, p._w)) : null);
    if (twin) { stat.dupe++; (twin.also = twin.also || []).push(`${p.platform} ${p.url}`); continue; }
    byUrl.set(u, p); out.push(p);
  }
  // score = 40% percentile within its platform + 40% reach against the platform's top 10% + 20% freshness
  const by = {}; out.forEach(p => (by[p.platform] = by[p.platform] || []).push(p.eng));
  for (const k in by) by[k].sort((a, b) => a - b);
  for (const p of out) {
    const a = by[p.platform], below = a.filter(e => e <= p.eng).length;
    const p90 = a[Math.min(a.length - 1, Math.floor(a.length * 0.9))] || 0;
    p.pct = a.length > 1 ? (below - 1) / (a.length - 1) : 1;
    p.reach = p90 > 0 ? Math.min(1, p.eng / p90) : 0;
    p.fresh = p.date ? Math.max(0, Math.min(1, 1 - (now - Date.parse(p.date)) / since)) : 0;
    p.score = Math.round(100 * (0.4 * p.pct + 0.4 * p.reach + 0.2 * p.fresh) * 10) / 10;
    delete p._w;
  }
  out.sort((a, b) => b.score - a.score);
  stat.out = out.length; stat.platforms = Object.fromEntries(Object.entries(by).map(([k, a]) => [k, a.length]));
  return { posts: out, stat };
}

const short = n => n == null ? '?' : n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'K' : String(Math.round(n));
const age = (d, now) => { if (!d) return 'no date'; const h = (now - Date.parse(d)) / 36e5; return h < 48 ? Math.max(0, Math.round(h)) + 'h' : Math.round(h / 24) + 'd'; };
const cell = s => String(s || '').replace(/\|/g, '/').replace(/\s+/g, ' ').trim();

export function costLine(cov) {
  const t = cov.treg;
  if (!t || !t.charged && !t.reported && !cov.calls['treg tiktok'] && !cov.calls['treg instagram'] && !cov.calls['treg x']) return 'Cost: 0.';
  return t.reported ? `Cost: $${t.charged} on treg.to (reported by treg for ${t.reported} calls).` : `Cost: treg.to did not report its charge; the estimate was $${t.low} to $${t.high} (check your treg.to balance).`;
}

export function write(dir, res, meta, now = Date.now()) {
  fs.mkdirSync(dir, { recursive: true });
  const top = res.posts.slice(0, meta.top), cov = meta.cov;
  const used = Object.entries(res.stat.platforms).map(([k, n]) => `${k} ${n}`).join(', ') || 'none';
  const skipped = Object.entries(cov.skipped).map(([k, v]) => `${k} (${v})`).join('; ') || 'none';
  const coverage = `Sources used: ${used}. Skipped: ${skipped}.${cov.errors.length ? ' Problems: ' + cov.errors.join('; ') + '.' : ''} ${costLine(cov)}`;
  fs.writeFileSync(path.join(dir, 'scroll.json'), JSON.stringify({ topic: meta.plan.topic, slug: meta.plan.slug, since: meta.since, made: new Date(now).toISOString(), plan: meta.plan, counts: res.stat, coverage: { ...cov, line: coverage }, posts: top }, null, 2) + '\n');
  const L = [`# Doomscroll: ${meta.plan.topic}`, '', `Made ${new Date(now).toISOString().slice(0, 16).replace('T', ' ')} UTC, window ${meta.since}. ${res.stat.in} posts fetched; ${res.stat.old} too old, ${res.stat.dupe} duplicates, ${res.stat.seen} already shown for this topic${res.stat.undated ? `, ${res.stat.undated} with no date (kept, freshness 0)` : ''}. Top ${top.length} of ${res.stat.out}.`, '', `**Coverage (DATA):** ${coverage}`, '', 'Score = 40% percentile within its platform + 40% reach against that platform\'s top 10% + 20% freshness (engagement = log of likes, comments, shares and views; ? = not shown by the source, counted as 0). A platform with fewer than 5 posts scores high by default: read it as GUESS.', '',
    '| # | score | platform | where | likes | comments | views | age | title | link |', '|---|---|---|---|---|---|---|---|---|---|'];
  top.forEach((p, i) => L.push(`| ${i + 1} | ${p.score} | ${p.platform} | ${cell(p.where)} | ${short(p.likes)} | ${short(p.comments)} | ${short(p.views)} | ${age(p.date, now)} | ${cell(p.title).slice(0, 90)}${p.also ? ` (also: ${p.also.length} more)` : ''} | ${p.url} |`));
  L.push('', '## Judge (the agent writes this; guides/doomscroll.md, step 4)', '', 'Mark every claim DATA (a number or quote from the table or a comment) or GUESS.', '', '### Stories (3-8; a story on 3 or more platforms leads)', '', '1. ', '', '### Worth watching (3-5 clips)', '', '1. ', '', '### Mood (one line)', '', '', '### Coverage', '', coverage, '');
  fs.writeFileSync(path.join(dir, 'scroll.md'), L.join('\n'));
  const vids = top.filter(p => p.views > 0);
  if (vids.length) fs.writeFileSync(path.join(dir, 'scroll.csv'), 'title,channel,views,published,likes,comments,link\n' + vids.map(p => [p.title, p.author, p.views, (p.date || '').slice(0, 10), p.likes ?? '', p.comments ?? '', p.url].map(x => `"${String(x).replace(/"/g, "'")}"`).join(',')).join('\n') + '\n');
  return { top, coverage, csv: vids.length };
}

const seenFile = (brain, s) => path.join(brain, 'scroll', s + '.json');
export const readSeen = (brain, s) => { try { return JSON.parse(fs.readFileSync(seenFile(brain, s), 'utf8')).links || {}; } catch { return {}; } };
export function addSeen(brain, s, topic, posts, now = Date.now()) {
  const f = seenFile(brain, s), links = readSeen(brain, s), d = new Date(now).toISOString().slice(0, 10);
  for (const p of posts) links[normUrl(p.url)] = links[normUrl(p.url)] || d;
  fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify({ topic, links }, null, 1) + '\n');
}

function table(top, now) {
  console.log(' #  score  platform  likes  cmts  views  age   title');
  top.forEach((p, i) => console.log(`${String(i + 1).padStart(2)}  ${p.score.toFixed(1).padStart(5)}  ${p.platform.padEnd(9)} ${short(p.likes).padStart(6)} ${short(p.comments).padStart(5)} ${short(p.views).padStart(6)}  ${age(p.date, now).padEnd(5)} ${cell(p.title).slice(0, 70)}`));
}
const forceOf = s => Object.fromEntries(list(s).map(x => x.split('=')).filter(x => x.length === 2).map(([k, v]) => [k.trim().replace(/^twitter$/, 'x'), v.trim()]));
const NAMES = { tiktok: 'TikTok', instagram: 'Instagram', x: 'X' };
export function routeText(R) {
  const L = [];
  for (const p of SOCIAL) { L.push(`  ${NAMES[p]}: ${R[p].pick}${R[p].note ? ' (' + R[p].note + ')' : ''}`); R[p].order.forEach(([k, ok, why], i) => L.push(`     ${i + 1}. ${k.padEnd(7)} ${ok ? 'ready' : 'no   '}  ${why}`)); }
  return L.join('\n');
}

async function run() {
  const topic = pos.join(' '); if (!clean(topic)) { console.error('Usage: scroll.mjs run <topic> [--since 24h|7d] [--subs a,b] [--add file.json] [--top 60] [--out dir]'); process.exit(1); }
  const since = sinceMs(opt('since', '24h')), top = Math.max(1, +opt('top', 60) || 60);
  const out = path.resolve(opt('out', 'scroll-' + slug(topic))), brain = brainDir();
  const pf = path.join(out, 'scroll-plan.json');
  let p = plan(topic, { subs: list(opt('subs')), accounts: list(opt('accounts')) });
  if (fs.existsSync(pf)) { const saved = JSON.parse(fs.readFileSync(pf, 'utf8')); if (saved.slug === p.slug) p = { ...p, ...saved, subreddits: opt('subs') ? p.subreddits : saved.subreddits || p.subreddits }; }
  const named = opt('sources') != null, want = list(opt('sources', 'reddit,hn,youtube,' + SOCIAL.join(',')));
  const R = routes({ vidiq: /^y/i.test(opt('vidiq', 'no')), browserYes: riskYes(), force: forceOf(opt('route')) });
  const cov = { calls: {}, skipped: {}, errors: [] };
  const posts = [], added = new Set();
  for (const f of opts('add').flatMap(list)) { const rows = readAdd(JSON.parse(fs.readFileSync(f, 'utf8')), f); posts.push(...rows); rows.forEach(r => added.add(r.platform)); }
  for (const [k, fn] of [['reddit', reddit], ['hn', hn], ['youtube', youtube]]) {
    if (!want.includes(k)) { cov.skipped[k] = 'left out with --sources'; continue; }
    process.stdout.write(`Fetching ${k}... `); const got = await fn(p, since, cov); posts.push(...got); console.log(cov.skipped[k] ? 'skipped' : got.length + ' posts');
  }
  const viaTreg = [];
  for (const k of SOCIAL) {
    if (added.has(k)) continue;
    if (!want.includes(k)) { cov.skipped[k] = 'left out with --sources'; continue; }
    const pick = R[k].pick;
    if (pick === 'treg') viaTreg.push(k);
    else if (pick === 'keys' && k === 'instagram') { process.stdout.write('Fetching instagram (your Graph API keys)... '); const got = await instagramKeys(p, since, cov); posts.push(...got); console.log(got.length + ' posts'); }
    else if (pick === 'keys' && k === 'x') {
      if (!list(opt('spend-ok')).includes('x')) cov.skipped.x = 'the X API is paid: state its price to the maker, and after their yes run again with --spend-ok x';
      else { process.stdout.write('Fetching x (your X API key)... '); const got = await xKeys(p, since, cov); posts.push(...got); console.log(got.length + ' posts'); }
    } else if (pick === 'browser' || pick === 'vidiq') cov.skipped[k] = `route ${pick}: fetch it (guides/doomscroll.md) and pass the JSON with --add`;
    else cov.skipped[k] = 'no route: ' + R[k].order.slice(0, 4).filter(o => !o[1]).map(o => o[0]).join(', ') + ' not available (scroll.mjs plan says how to get each)';
  }
  if (viaTreg.length) {
    const est = tregEstimate(p, viaTreg); console.log(`treg.to for ${viaTreg.join(', ')}: ${est.calls} calls, about $${est.low} to $${est.high} (each call capped at $${TREG_CAP}).`);
    const got = await treg(p, viaTreg, cov, opt('yes-spend', 0)); posts.push(...got);
    console.log(cov.skipped[viaTreg[0]] && !got.length ? 'Not run: ' + cov.skipped[viaTreg[0]] : `treg: ${got.length} posts`);
  }
  const res = merge(posts, { since, seen: readSeen(brain, p.slug) });
  const w = write(out, res, { plan: p, since: opt('since', '24h'), top, cov });
  addSeen(brain, p.slug, p.topic, w.top);
  console.log(`\n${res.stat.in} posts in: ${res.stat.old} too old, ${res.stat.dupe} duplicates, ${res.stat.seen} already shown for this topic; top ${w.top.length} of ${res.stat.out}.\n`); table(w.top, Date.now());
  console.log(`\n${w.coverage}\nWrote ${path.join(out, 'scroll.md')} and scroll.json${w.csv ? ' and scroll.csv (' + w.csv + ' posts with views, for niche.mjs rank)' : ''}. The ${w.top.length} links shown are remembered for "${p.topic}" and left out next time.`);
  console.log('Next: judge it (guides/doomscroll.md, step 4): stories, worth watching, mood, coverage; every claim DATA or GUESS.');
}

export function browsePages(p, since = 864e5, now = Date.now()) {
  const kws = p.searches.filter(s => !s.startsWith('"')).slice(0, 5), tags = p.hashtags.map(t => t.replace(/^#/, '')), day = new Date(now - since).toISOString().slice(0, 10), e = encodeURIComponent;
  return {
    tiktok: [...kws.map(q => `https://www.tiktok.com/search/video?q=${e(q)}`), ...tags.map(t => `https://www.tiktok.com/tag/${e(t)}`)].slice(0, 5),
    instagram: [...tags.map(t => `https://www.instagram.com/explore/tags/${e(t)}/`), ...kws.map(q => `https://www.instagram.com/explore/search/keyword/?q=${e(q)}`)].slice(0, 5),
    x: kws.map(q => `https://x.com/search?q=${e(q + ' since:' + day)}&f=top`).slice(0, 5),
  };
}

async function test() {
  const ok = [], fail = (m) => { console.error('scroll self-test FAILED: ' + m); process.exit(1); }, eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) fail(`${m}: got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`); ok.push(m); };
  globalThis.fetch = () => { throw new Error('network used in --test'); };
  const now = Date.parse('2026-12-10T12:00:00Z'), h = 36e5, at2 = x => new Date(now - x * h).toISOString();
  eq(sinceMs('24h'), 864e5, 'since 24h'); eq(sinceMs('7d'), 7 * 864e5, 'since 7d');
  try { sinceMs('soon'); fail('bad --since accepted'); } catch (e) { if (!/24h or 7d/.test(e.message)) fail('bad --since message'); }
  const pl = plan('latest blender animation this week 2026');
  eq(pl.topic, 'blender animation', 'time words left out');
  if (pl.searches.length < 3 || pl.searches.length > 6 || pl.searches.some(s => /week|latest|2026/.test(s))) fail('plan searches'); ok.push('plan 3-6 searches');
  if (pl.hashtags.length < 2 || pl.hashtags.length > 3 || pl.subreddits.length < 2 || pl.subreddits.length > 4) fail('plan subs/tags'); ok.push('plan subs and tags');
  // --add: the common shape, a browser read with null counts, and data-provider exports in their own shapes
  const add = readAdd({ posts: [{ platform: 'TikTok', url: 'https://www.tiktok.com/@a/video/1', text: 'rig in 60 seconds', author: '@a', date: at2(3), likes: '12.5K', comments: '300', shares: '1.2k', views: '1.1M' }, { platform: 'twitter', url: 'https://x.com/b/status/2', text: 'blender 5 is out', date: Math.floor((now - 2 * h) / 1000), likes: 900 }, { url: 'no platform' }] }, 'vidiq.json');
  eq(add.length, 2, 'add drops rows without a platform'); eq([add[0].platform, add[0].likes, add[0].views, add[0].shares], ['tiktok', 12500, 1100000, 1200], 'add numbers with K/M'); eq(add[1].platform, 'x', 'twitter is x'); eq(add[1].date, at2(2), 'add epoch seconds'); eq([add[1].comments, add[1].views], [null, null], 'a missing count is null, not 0');
  const browser = readAdd([{ platform: 'instagram', url: 'https://www.instagram.com/reel/abc/', text: 'rain in geometry nodes', author: 'c', date: null, likes: 4100, comments: null, shares: null, views: null }], 'browser.json');
  eq([browser[0].likes, browser[0].comments, browser[0].views, browser[0].date], [4100, null, null, null], 'browser JSON keeps nulls');
  const prov = readAdd([{ aweme_info: { aweme_id: '7301', desc: 'walk cycle', author: { unique_id: 'anim8' }, create_time: Math.floor((now - 4 * h) / 1000), statistics: { digg_count: 5000, comment_count: 40, share_count: 7, play_count: 90000 } } }, { webVideoUrl: 'https://www.tiktok.com/@z/video/9', text: 'apify row', diggCount: 10, playCount: 100, createTimeISO: at2(1) }], 'export.json');
  eq([prov[0].platform, prov[0].url, prov[0].likes, prov[0].views, prov[0].date], ['tiktok', 'https://www.tiktok.com/@anim8/video/7301', 5000, 90000, at2(4)], 'provider export mapped (nested row, link built)');
  eq([prov[1].platform, prov[1].likes, prov[1].comments], ['tiktok', 10, null], 'platform read from the link');
  const P = (platform, url, title, hrs, likes, comments = 0, views = 0) => ({ platform, url, title, date: hrs == null ? null : at2(hrs), likes, comments, shares: 0, views });
  const posts = [
    P('reddit', 'https://www.reddit.com/r/blender/comments/aa/', 'My first walk cycle took 40 hours', 2, 1000, 100),
    P('reddit', 'https://old.reddit.com/r/blender/comments/aa', 'My first walk cycle took 40 hours', 2, 10, 1), // same URL
    P('reddit', 'https://www.reddit.com/r/animation/comments/bb', 'my first walk cycle took 40 hours!', 5, 50, 5), // near-same title
    P('reddit', 'https://www.reddit.com/r/blender/comments/cc', 'Geometry nodes rain in five minutes', 10, 100, 10),
    P('reddit', 'https://www.reddit.com/r/blender/comments/dd', 'Old news from last month', 24 * 30, 9999, 999), // too old
    P('hn', 'https://news.ycombinator.com/item?id=1', 'Blender 5.2 released', 1, 400, 200),
    P('hn', 'https://news.ycombinator.com/item?id=2', 'Show HN: a rigging tool', 20, 10, 2),
    P('reddit', 'https://www.reddit.com/r/blender/comments/ee', 'Seen before, should go', 3, 500, 50),
    ...add];
  const seen = { [normUrl('https://reddit.com/r/blender/comments/ee/')]: '2026-12-09' };
  const r = merge(posts, { since: 864e5, now, seen });
  eq([r.stat.old, r.stat.seen, r.stat.dupe, r.stat.out], [1, 1, 2, 6], 'window, seen links, duplicates');
  eq(r.posts.find(p => /walk cycle/.test(p.title)).also.length, 2, 'duplicates folded into also');
  eq(r.posts.some(p => /Old news|Seen before/.test(p.title)), false, 'old and seen posts gone');
  // the 40/40/20 score, worked by hand for the two HN posts: top has pct 1, reach 1, fresh 23/24
  const top = r.posts.find(p => p.url.endsWith('id=1')), low = r.posts.find(p => p.url.endsWith('id=2'));
  eq(top.score, Math.round(100 * (0.4 + 0.4 + 0.2 * (23 / 24)) * 10) / 10, 'score 40/40/20 (top of platform)');
  eq(low.score, Math.round(100 * (0.4 * 0 + 0.4 * (eng(low) / eng(top)) + 0.2 * (4 / 24)) * 10) / 10, 'score 40/40/20 (bottom of platform)');
  eq(r.posts.map(p => p.score).every((s, i, a) => !i || a[i - 1] >= s), true, 'sorted by score');
  eq(merge(browser, { since: 864e5, now }).posts[0].score > 0, true, 'a post with null counts still scores');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'scroll-test-')), brain = path.join(tmp, 'brain'), brainWas = process.env.ODYSSEUS_BRAIN;
  process.env.ODYSSEUS_BRAIN = brain;
  addSeen(brain, 'blender-animation', 'blender animation', r.posts.slice(0, 2), now);
  eq(Object.keys(readSeen(brain, 'blender-animation')).length, 2, 'seen links saved in the brain folder');
  eq(merge(r.posts.map(p => ({ ...p, also: undefined })), { since: 864e5, now, seen: readSeen(brain, 'blender-animation') }).stat.seen, 2, 'second run leaves shown links out');
  // routes: signed-in browser > vidIQ > treg > the maker's keys > skip
  const pick = o => SOCIAL.map(k => routes(o)[k].pick).join(',');
  eq(pick({ env: {} }), 'skip,skip,skip', 'routes: nothing available, every platform skipped');
  eq(pick({ env: { X_BEARER_TOKEN: 't', IG_ACCESS_TOKEN: 'a', IG_USER_ID: '1' } }), 'skip,keys,keys', 'routes: keys for X and Instagram, none for TikTok');
  eq(pick({ env: { TREG_TOKEN: 't', X_BEARER_TOKEN: 't' } }), 'treg,treg,treg', 'routes: treg before keys');
  eq(pick({ env: { TREG_TOKEN: 't' }, vidiq: true }), 'vidiq,vidiq,vidiq', 'routes: vidIQ before treg');
  eq(pick({ env: { TREG_TOKEN: 't' }, vidiq: true, browserYes: true }), 'browser,browser,browser', 'routes: the signed-in browser first');
  eq(routes({ env: {}, browserYes: true, force: { x: 'treg' } }).x.note, '--route x=treg is not available', 'routes: an unavailable --route is named');
  eq(routes({ env: { TREG_TOKEN: 't' }, browserYes: true, force: { tiktok: 'treg' } }).tiktok.pick, 'treg', 'routes: --route picks another ready route');
  if (!/treg\.to yourself/.test(routes({ env: {} }).tiktok.order[2][2]) || !/approved researchers/.test(routes({ env: {} }).tiktok.order[3][2])) fail('route reasons'); ok.push('routes say how to get each');
  // the browser risk gate
  eq(riskYes(), false, 'no browser yes at first'); recordRisk(); eq(riskYes(), true, 'the yes is recorded in the brain');
  const pages = browsePages(pl, 864e5, now); eq([pages.tiktok.length <= 5, /since%3A2026-12-09/.test(pages.x[0]), pages.instagram[0]], [true, true, 'https://www.instagram.com/explore/tags/blenderanimation/'], 'browser pages per platform, capped');
  // treg: estimate, the spend gate, and a fixture answer mapped
  const est = tregEstimate(pl, SOCIAL);
  eq([est.calls, est.high, est.low], [9, 0.18, Math.round((3 * 0.001 + 3 * 0.00188 + 3 * 0.00075) * 1e4) / 1e4], 'treg estimate: calls x listed price, capped per call');
  const cv = { calls: {}, skipped: {}, errors: [] };
  eq(await treg(pl, SOCIAL, cv, 0, { TREG_TOKEN: 'secret' }), [], 'treg without a yes calls nothing');
  if (!/--yes-spend 0\.18/.test(cv.skipped.tiktok)) fail('treg gate message'); ok.push('treg gate says the amount');
  eq((await treg(pl, ['x'], { calls: {}, skipped: {}, errors: [] }, 0.05, { TREG_TOKEN: 'secret' })).length, 0, 'treg with too small a yes calls nothing');
  const sent = []; globalThis.fetch = async (u, init) => { sent.push([u, init.method, init.headers['X-Treg-Token'], init.headers['X-Treg-Route-Max-Cost']]); return { ok: true, status: 200, headers: new Map(), json: async () => ({ output: { posts: [{ rest_id: '55', legacy: { full_text: 'blender rigging thread', favorite_count: 300, reply_count: 12, retweet_count: 4, created_at: new Date(now - h).toUTCString() }, core: { user_results: { result: { legacy: { screen_name: 'rigger' } } } } }] }, _treg: { charged_usd: 0.00075 } }) }; };
  const cv2 = { calls: {}, skipped: {}, errors: [] }, got = await treg(pl, ['x'], cv2, 0.06, { TREG_TOKEN: 'secret' });
  globalThis.fetch = () => { throw new Error('network used in --test'); };
  eq([sent.length, sent[0][0], sent[0][1], sent[0][2], sent[0][3]], [3, 'https://treg.to/call/treg.x.search.posts', 'POST', 'secret', '0.02'], 'treg calls: endpoint, token header, cost cap');
  eq([got[0].url, got[0].likes, got[0].comments, got[0].shares, got[0].views], ['https://x.com/rigger/status/55', 300, 12, 4, null], 'treg answer mapped to the common shape');
  eq([cv2.treg.charged, /\$0\.00225 on treg/.test(costLine(cv2))], [0.00225, true], 'treg charges summed in the coverage line');
  const cov = { calls: {}, skipped: {}, errors: [] }, keyWas = process.env.YOUTUBE_API_KEY; delete process.env.YOUTUBE_API_KEY;
  eq(await youtube(pl, 864e5, cov), [], 'youtube without key fetches nothing'); if (!/YOUTUBE_API_KEY/.test(cov.skipped.youtube)) fail('youtube skip reason'); ok.push('youtube skip says how');
  if (keyWas) process.env.YOUTUBE_API_KEY = keyWas;
  const w = write(path.join(tmp, 'out'), r, { plan: pl, since: '24h', top: 60, cov }, now);
  const md = fs.readFileSync(path.join(tmp, 'out', 'scroll.md'), 'utf8');
  if (!/Coverage \(DATA\)/.test(md) || !/Cost: 0/.test(md) || !/Stories/.test(md) || !fs.existsSync(path.join(tmp, 'out', 'scroll.json'))) fail('scroll.md / scroll.json'); ok.push('writes scroll.md and scroll.json');
  eq(w.csv, 1, 'scroll.csv holds posts with views');
  if (brainWas) process.env.ODYSSEUS_BRAIN = brainWas; else delete process.env.ODYSSEUS_BRAIN;
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`scroll self-test: ok (${ok.length} checks, no network)`);
}

if (argv.includes('--test')) await test();
else if (cmd === 'plan') {
  const p = plan(pos.join(' '), { subs: list(opt('subs')), accounts: list(opt('accounts')) }), out = path.resolve(opt('out', 'scroll-' + p.slug));
  const R = routes({ vidiq: /^y/i.test(opt('vidiq', 'no')), browserYes: riskYes(), force: forceOf(opt('route')) });
  fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, 'scroll-plan.json'), JSON.stringify({ ...p, routes: Object.fromEntries(SOCIAL.map(k => [k, R[k].pick])) }, null, 2) + '\n');
  console.log(`Plan for "${p.topic}" (time is set by --since, not the searches):\n  searches:   ${p.searches.join(' | ')}\n  subreddits: ${p.subreddits.map(s => 'r/' + s).join(', ')}\n  hashtags:   ${p.hashtags.join(' ')}\n  accounts:   ${p.accounts.join(', ') || 'none named (add --accounts a,b)'}\nTikTok, Instagram and X, route picked and the order tried (pass --vidiq yes when the vidIQ connector is on):\n${routeText(R)}`);
  if (SOCIAL.some(k => R[k].pick !== 'browser')) console.log('\nAsk the maker once, in one plain question, which route they want for these (browser after the risk warning, vidIQ, treg.to, their own keys, or skip); --route tiktok=treg,x=skip sets it.');
  console.log(`\nWrote ${path.join(out, 'scroll-plan.json')}. Edit it, then: node scripts/scroll.mjs run "${p.topic}" --out "${out}"`);
} else if (cmd === 'browse') {
  const p = plan(pos.join(' ')), out = path.resolve(opt('out', 'scroll-' + p.slug));
  if (args.includes('--i-accept-browser-risk')) recordRisk();
  if (!riskYes()) { console.error(RISK + '\n\nAsk the maker once. Only after their yes: node scripts/scroll.mjs browse "' + p.topic + '" --i-accept-browser-risk (the yes is kept in the brain).'); process.exit(2); }
  const pages = browsePages(p, sinceMs(opt('since', '24h')));
  console.log(`Browser route for "${p.topic}": the maker's own signed-in browser (Claude in Chrome, or the desktop app's browser pane, where the maker signs in themselves). Read only.\n`);
  for (const k of SOCIAL) console.log(`${NAMES[k]}:\n` + pages[k].map(u => '  ' + u).join('\n'));
  console.log(`\nRules: mute the page; at most 5 pages a platform and 30 posts a page; a few seconds between scrolls; never like, follow, comment, save, message or post; never type a password or code; at any sign-in, captcha or "unusual activity" page stop and hand over to the maker; close each tab when done.\nSave the posts as one JSON list in ${path.join(out, 'browser.json')} (platform, url, text, author, date, likes, comments, shares, views; null for a count not shown), then:\n  node scripts/scroll.mjs run "${p.topic}" --add "${path.join(out, 'browser.json')}" --out "${out}"`);
} else if (cmd === 'run') await run();
else console.log('node scripts/scroll.mjs plan <topic> | browse <topic> [--i-accept-browser-risk] | run <topic> [--since 24h|7d] [--subs a,b] [--add file.json] [--top 60] [--sources ...] [--vidiq yes] [--route p=r] [--yes-spend usd] [--spend-ok x] [--brain dir] [--out dir] | --test');
