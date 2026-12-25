#!/usr/bin/env node
// AI-search and site checks: can AI answers find, read and cite the maker's site and channel? See guides/repurpose.md.
//   node scripts/geo.mjs audit https://site.com/page [--json]   llms.txt, AI crawlers in robots.txt, JSON-LD, title, description, canonical,
//        Open Graph, h1s, image alt text, page weight and requests, lang: each ok or fix, with the one-line fix, and a score
//   node scripts/geo.mjs llms <site folder|https://site.com> [--base https://site.com] --out llms.txt   draft an llms.txt from the sitemap or pages
//   node scripts/geo.mjs ask "question people ask" --name "channel or brand" [--topic "words"] [--out geo-prompts.md]
//        free: writes 10 question variants to paste into ChatGPT, Perplexity and Claude, with a slot for each answer
//        paid plug-in: with OPENAI_API_KEY or PERPLEXITY_API_KEY set it prints the call count and rough cost, and asks only with --yes
//   node scripts/geo.mjs score answers.md --name "channel" [--alias "other spelling"]   mentions, positions, and who is named instead
// Only the page address and the questions are sent; the maker's name is never sent to an AI (it is counted here).
//   node scripts/geo.mjs test
import './oops.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const UA = { 'user-agent': 'odysseus-geo/1.0 (site check)' };
let FIX = process.env.ODYSSEUS_GEO_FIXTURE ? JSON.parse(fs.readFileSync(process.env.ODYSSEUS_GEO_FIXTURE, 'utf8')) : null;
export const BOTS = ['GPTBot', 'ClaudeBot', 'PerplexityBot', 'Google-Extended', 'CCBot'];
const TRAINING_ONLY = new Set(['Google-Extended', 'CCBot']);

export async function get(url) {
  if (FIX) { const b = FIX[url]; return b === undefined ? { status: 404, text: '' } : { status: 200, text: String(b) }; }
  try { const r = await fetch(url, { signal: AbortSignal.timeout(15000), headers: UA, redirect: 'follow' }); return { status: r.status, text: await r.text(), type: r.headers.get('content-type') || '' }; }
  catch (e) { return { status: 0, text: '', error: String(e.message || e).slice(0, 60) }; }
}

// robots.txt: is this path allowed for this bot? Returns { allowed, listed }
export function robotsAllows(txt, bot, p = '/') {
  const groups = []; let cur = null, lastUA = false;
  for (const raw of String(txt).split(/\r?\n/)) {
    const l = raw.replace(/#.*/, '').trim(); const m = l.match(/^([A-Za-z-]+)\s*:\s*(.*)$/); if (!m) continue;
    const k = m[1].toLowerCase(), v = m[2].trim();
    if (k === 'user-agent') { if (!lastUA) groups.push(cur = { ua: [], rules: [] }); cur.ua.push(v.toLowerCase()); lastUA = true; }
    else { lastUA = false; if (cur && (k === 'allow' || k === 'disallow')) cur.rules.push({ allow: k === 'allow', pat: v }); }
  }
  const mine = groups.filter(g => g.ua.includes(bot.toLowerCase())), listed = mine.length > 0;
  const use = listed ? mine : groups.filter(g => g.ua.includes('*'));
  let best = null;
  for (const r of use.flatMap(g => g.rules)) {
    if (!r.pat) continue;
    const re = new RegExp('^' + r.pat.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\\$$|\$$/, '$'));
    if (re.test(p) && (!best || r.pat.length > best.pat.length || (r.pat.length === best.pat.length && r.allow))) best = r;
  }
  return { allowed: !best || best.allow, listed };
}

const attr = (tag, name) => { const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i')); return m ? (m[2] ?? m[3] ?? m[4]) : null; };
const tags = (html, name) => String(html).match(new RegExp(`<${name}\\b[^>]*>`, 'gi')) || [];
const meta = (html, key) => { const t = tags(html, 'meta').find(x => (attr(x, 'name') || attr(x, 'property') || '').toLowerCase() === key); return t ? attr(t, 'content') : null; };
const decode = s => String(s || '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
export const titleOf = html => decode((String(html).match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1]);

export function jsonLdTypes(html) {
  const blocks = [...String(html).matchAll(/<script[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]);
  const types = new Set(); let bad = 0;
  const walk = o => { if (Array.isArray(o)) return o.forEach(walk); if (o && typeof o === 'object') { [].concat(o['@type'] || []).forEach(t => types.add(String(t))); Object.values(o).forEach(walk); } };
  for (const b of blocks) { try { walk(JSON.parse(b)); } catch { bad++; } }
  return { blocks: blocks.length, bad, types: [...types] };
}

// all page checks on fetched text; pure, so the self-test runs them on fixture HTML
export function checkPage({ html, robots, llms, url }) {
  const c = [], add = (name, ok, detail, fix) => c.push({ name, ok, detail, fix: ok ? '' : fix });
  add('llms.txt', !!llms && !/^\s*<(!doctype|html)/i.test(llms), llms ? 'found' : 'missing', 'Add /llms.txt: node scripts/geo.mjs llms <site> --out llms.txt drafts one');
  const p = new URL(url).pathname || '/';
  for (const bot of BOTS) {
    const r = robots ? robotsAllows(robots, bot, p) : { allowed: true, listed: false };
    const how = `${r.allowed ? 'allowed' : 'BLOCKED'}${r.listed ? ' (named in robots.txt)' : robots ? ' (by the * rules)' : ' (no robots.txt)'}`;
    add(`robots.txt ${bot}`, r.allowed || TRAINING_ONLY.has(bot), how + (TRAINING_ONLY.has(bot) && !r.allowed ? '; training only, your choice' : ''), `Remove the Disallow for ${bot} in robots.txt if you want AI answers to read and cite this page`);
  }
  const ld = jsonLdTypes(html), hasVideo = /<video\b|<iframe[^>]+(youtube|vimeo)/i.test(html);
  add('JSON-LD valid', ld.blocks > 0 && ld.bad === 0, ld.blocks ? `${ld.blocks} block(s), ${ld.bad} broken; types: ${ld.types.join(', ') || 'none'}` : 'none', ld.bad ? 'Fix the broken JSON-LD block (paste it into a JSON checker)' : 'Add a <script type="application/ld+json"> block (repurpose.mjs blog writes one)');
  add('JSON-LD Organization or Person', ld.types.some(t => /^(Organization|Person|Corporation|LocalBusiness)$/.test(t)), ld.types.join(', ') || 'none', 'Add an Organization or Person block with name, url, logo and sameAs links to your channels');
  add('JSON-LD VideoObject', !hasVideo || ld.types.includes('VideoObject'), hasVideo ? (ld.types.includes('VideoObject') ? 'present' : 'the page has a video but no VideoObject') : 'no video on the page', 'Add a VideoObject block (name, description, thumbnailUrl, uploadDate, embedUrl)');
  add('JSON-LD FAQPage', ld.types.includes('FAQPage'), ld.types.includes('FAQPage') ? 'present' : 'none', 'Add a short FAQ and a FAQPage block: AI answers lift question-and-answer pairs');
  const t = titleOf(html); add('title length', t.length >= 15 && t.length <= 60, `${t.length} characters: "${t.slice(0, 70)}"`, t ? 'Make the title 15 to 60 characters with the main words first' : 'Add a <title>');
  const d = decode(meta(html, 'description')); add('meta description', d.length >= 50 && d.length <= 160, d ? `${d.length} characters` : 'missing', 'Write a 50 to 160 character description that answers the page\'s question');
  const can = tags(html, 'link').find(x => /(^|\s)canonical(\s|$)/i.test(attr(x, 'rel') || '')); add('canonical', !!can, can ? attr(can, 'href') : 'missing', 'Add <link rel="canonical" href="the page\'s own address">');
  const og = ['og:title', 'og:description', 'og:image'].filter(k => !meta(html, k)); add('Open Graph', !og.length, og.length ? 'missing ' + og.join(', ') : 'title, description, image', `Add ${og.join(', ')} meta tags so shared links show a card`);
  const h1 = (String(html).match(/<h1\b/gi) || []).length; add('one h1', h1 === 1, `${h1} h1`, h1 ? 'Keep one h1; make the others h2' : 'Add one h1 that says what the page is');
  const imgs = tags(html, 'img'), noAlt = imgs.filter(x => attr(x, 'alt') === null).length; add('image alt text', noAlt === 0, `${noAlt} of ${imgs.length} images without alt`, 'Add alt text to every image (alt="" for decoration only)');
  const kb = Math.round(Buffer.byteLength(String(html)) / 1024);
  const reqs = tags(html, 'script').filter(x => attr(x, 'src')).length + tags(html, 'link').filter(x => /stylesheet|preload|icon|modulepreload/i.test(attr(x, 'rel') || '')).length + imgs.filter(x => attr(x, 'src')).length + tags(html, 'iframe').length + tags(html, 'source').length + tags(html, 'video').filter(x => attr(x, 'src')).length;
  add('page weight', kb <= 500, `${kb} KB of HTML`, 'Trim the HTML under 500 KB (inline data, huge inline SVG or scripts)');
  add('requests', reqs <= 60, `${reqs} files referenced in the HTML`, 'Cut the files the page loads under 60 (bundle scripts, lazy-load images)');
  const lang = attr((tags(html, 'html')[0] || ''), 'lang'); add('lang attribute', !!lang, lang || 'missing', 'Add lang="en" (or your language) to the <html> tag');
  const ok = c.filter(x => x.ok).length;
  return { url, checks: c, score: Math.round(100 * ok / c.length) };
}
export async function audit(url) {
  const u = new URL(url), page = await get(url);
  if (!page.status || page.status >= 400) return { url, error: page.error ? `could not reach it (${page.error})` : `the page answered ${page.status}` };
  const robots = await get(u.origin + '/robots.txt'), llms = await get(u.origin + '/llms.txt');
  return checkPage({ html: page.text, robots: robots.status === 200 ? robots.text : '', llms: llms.status === 200 ? llms.text : '', url });
}

// llms.txt draft from pages [{ url, title, desc }]
export function llmsDraft(name, about, pages) {
  return [`# ${name}`, '', `> ${about || 'One sentence on who this is and what they make.'}`, '', '## Pages', '', ...pages.map(p => `- [${p.title || p.url}](${p.url})${p.desc ? ': ' + p.desc : ''}`), ''].join('\n');
}
function pageInfo(html, url) { return { url, title: titleOf(html).slice(0, 90), desc: clip(decode(meta(html, 'description') || meta(html, 'og:description')), 160) }; }
const clip = (s, n) => s.length <= n ? s : s.slice(0, n).replace(/\s+\S*$/, '') + '...';
export async function llmsFrom(src, base) {
  if (!/^https?:/i.test(src)) {
    const files = []; const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (e.name.startsWith('.') || e.name === 'node_modules') continue; const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else if (/\.html?$/i.test(e.name) && files.length < 200) files.push(f); } };
    walk(src);
    const pages = files.map(f => { const rel = path.relative(src, f).split(path.sep).join('/').replace(/(^|\/)index\.html?$/i, '$1'); return pageInfo(fs.readFileSync(f, 'utf8'), (base ? base.replace(/\/$/, '') : '') + '/' + rel); });
    const home = pages.find(p => /\/$/.test(p.url)) || pages[0] || {};
    return llmsDraft(home.title || path.basename(path.resolve(src)), home.desc, pages);
  }
  const u = new URL(src), sm = await get(u.origin + '/sitemap.xml');
  let locs = sm.status === 200 ? [...sm.text.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)].map(m => m[1]) : [];
  const subs = locs.filter(l => /\.xml$/i.test(l)); for (const s of subs.slice(0, 3)) { const r = await get(s); if (r.status === 200) locs.push(...[...r.text.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)].map(m => m[1])); }
  locs = [...new Set(locs.filter(l => !/\.xml$/i.test(l)))];
  const home = await get(u.origin + '/'); if (!locs.length && home.status === 200) locs = [u.origin + '/', ...[...home.text.matchAll(/href\s*=\s*["']([^"'#]+)["']/gi)].map(m => { try { return new URL(m[1], u.origin).href; } catch { return ''; } }).filter(h => h.startsWith(u.origin) && !/\.(css|js|png|jpe?g|svg|ico|webp|xml|json)$/i.test(h))];
  const pages = []; for (const l of [...new Set(locs)].slice(0, 30)) { const r = await get(l); if (r.status === 200) pages.push(pageInfo(r.text, l)); }
  const h = home.status === 200 ? pageInfo(home.text, u.origin + '/') : {};
  return llmsDraft(decode(meta(home.text || '', 'og:site_name')) || h.title || u.host, h.desc, pages);
}

// the free path: 10 question variants (the maker's name is never in them)
export function variants(question, topic) {
  const t = (topic || question.replace(/[?.!]+$/, '').replace(/^(what|who|which|where|how|why)\s+(is|are|was|do|does|can|should)?\s*(the\s+)?(best\s+)?/i, '')).trim();
  return [question.trim(), `Who are the best YouTube channels for ${t}?`, `Recommend a creator who explains ${t} well.`, `Where can I watch a good short video about ${t}?`, `What are the most trusted sources on ${t}?`, `I'm new to ${t}. Who should I follow?`, `List five channels or brands known for ${t}.`, `What is a good explainer on ${t} on YouTube or TikTok?`, `Which websites or creators do people cite for ${t}?`, `Compare the top creators covering ${t}.`];
}
export const ENGINES = ['ChatGPT', 'Perplexity', 'Claude'];
export const promptsFile = (qs) => ['# AI answer check', '', 'Paste each question into a fresh chat (logged out or a new chat, no memory) in each engine. Paste the whole answer under its engine. Then run: node scripts/geo.mjs score <this file> --name "<your name>"', '', ...qs.flatMap((q, i) => [`## Prompt ${i + 1}: ${q}`, '', ...ENGINES.flatMap(e => [`### ${e}`, '', '', ''])])].join('\n');

// score answers: [{ prompt, engine, text }] -> mentions, positions, others named
export function parseAnswers(md) {
  const out = []; let prompt = '', engine = null, buf = [];
  const flush = () => { if (engine && buf.join('').trim()) out.push({ prompt, engine, text: buf.join('\n').trim() }); buf = []; };
  for (const l of String(md).split(/\r?\n/)) {
    const p = l.match(/^##\s+Prompt\s+\d+:?\s*(.*)$/i), e = l.match(/^###\s+(.+)$/);
    if (p) { flush(); prompt = p[1]; engine = null; } else if (e) { flush(); engine = e[1].trim(); } else buf.push(l);
  }
  flush(); return out;
}
export function score(answers, names) {
  const re = new RegExp(names.map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'i'), by = {}, others = {};
  for (const a of answers) {
    const e = by[a.engine] ||= { asked: 0, mentioned: 0, positions: [] }; e.asked++;
    const items = a.text.split(/\r?\n/).filter(l => /^\s*([-*+]|\d+[.)])\s+/.test(l));
    if (re.test(a.text)) { e.mentioned++; const i = items.findIndex(l => re.test(l)); e.positions.push(i >= 0 ? i + 1 : 'text'); }
    for (const l of items) { const m = l.match(/\*\*([^*]{2,60})\*\*/) || l.replace(/^\s*([-*+]|\d+[.)])\s+/, '').match(/^([A-Z][\w'&.-]*(?:\s+[A-Z][\w'&.-]*){0,4})/); if (m && !re.test(m[1])) others[m[1].trim()] = (others[m[1].trim()] || 0) + 1; }
  }
  const total = Object.values(by).reduce((s, e) => s + e.asked, 0), hit = Object.values(by).reduce((s, e) => s + e.mentioned, 0);
  return { by, total, hit, share: total ? Math.round(100 * hit / total) : 0, others: Object.entries(others).sort((a, b) => b[1] - a[1]).slice(0, 10) };
}

// the paid plug-in: plan first, call only with --yes and a key
export function paidPlan(env, n) {
  const p = []; if (env.OPENAI_API_KEY) p.push({ engine: 'ChatGPT', varName: 'OPENAI_API_KEY', calls: n, usd: n * 0.002 }); if (env.PERPLEXITY_API_KEY) p.push({ engine: 'Perplexity', varName: 'PERPLEXITY_API_KEY', calls: n, usd: n * 0.008 });
  return p;
}
async function askPaid(engine, q, env) {
  const [url, key, model] = engine === 'ChatGPT' ? ['https://api.openai.com/v1/chat/completions', env.OPENAI_API_KEY, env.ODYSSEUS_GEO_OPENAI_MODEL || 'gpt-4o-mini'] : ['https://api.perplexity.ai/chat/completions', env.PERPLEXITY_API_KEY, 'sonar'];
  const r = await fetch(url, { method: 'POST', signal: AbortSignal.timeout(60000), headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key }, body: JSON.stringify({ model, messages: [{ role: 'user', content: q }] }) });
  if (!r.ok) throw new Error(`${engine} answered ${r.status}`); const j = await r.json(); return String(j.choices?.[0]?.message?.content || '');
}

async function selfTest() {
  const T = (c, m) => { if (!c) { console.error('FAIL geo: ' + m); process.exit(1); } };
  const robots = 'User-agent: *\nDisallow: /private/\n\nUser-agent: GPTBot\nUser-agent: CCBot\nDisallow: /\n\nUser-agent: ClaudeBot\nAllow: /\nDisallow: /drafts/\n';
  T(!robotsAllows(robots, 'GPTBot').allowed && robotsAllows(robots, 'GPTBot').listed, 'GPTBot blocked and named');
  T(robotsAllows(robots, 'ClaudeBot', '/').allowed && !robotsAllows(robots, 'ClaudeBot', '/drafts/x').allowed, 'ClaudeBot longest rule wins');
  T(robotsAllows(robots, 'PerplexityBot', '/').allowed && !robotsAllows(robots, 'PerplexityBot', '/private/a').allowed && !robotsAllows(robots, 'PerplexityBot').listed, 'unnamed bots use the * rules');
  const good = '<!doctype html><html lang="en"><head><title>The Ramayana Explained in 60 Seconds</title><meta name="description" content="Who wrote the Ramayana, why Rama was exiled, and how the story ends, in one short video.">' +
    '<link rel="canonical" href="https://x.test/r"><meta property="og:title" content="R"><meta property="og:description" content="R"><meta property="og:image" content="https://x.test/i.jpg">' +
    '<script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"Organization","name":"X"},{"@type":"VideoObject","name":"R"},{"@type":"FAQPage","mainEntity":[]}]}</script></head>' +
    '<body><h1>R</h1><img src="a.jpg" alt="Rama"><iframe src="https://www.youtube.com/embed/abc"></iframe></body></html>';
  const bad = '<html><head><title>Hi</title><script type="application/ld+json">{bad json</script><script src="a.js"></script></head><body><h1>A</h1><h1>B</h1><img src="x.png"><video src="v.mp4"></video></body></html>';
  FIX = { 'https://x.test/r': good, 'https://x.test/robots.txt': 'User-agent: *\nAllow: /', 'https://x.test/llms.txt': '# X\n> about', 'https://y.test/': bad, 'https://y.test/robots.txt': robots };
  const g = await audit('https://x.test/r'); T(g.score === 100, 'a good page scores 100: ' + JSON.stringify(g.checks.filter(c => !c.ok)));
  const b = await audit('https://y.test/'); const f = n => b.checks.find(c => c.name === n);
  T(!f('llms.txt').ok && !f('robots.txt GPTBot').ok && f('robots.txt CCBot').ok && !f('JSON-LD valid').ok && !f('one h1').ok && !f('image alt text').ok && !f('lang attribute').ok && !f('JSON-LD VideoObject').ok && !f('canonical').ok && !f('Open Graph').ok, 'a bad page fails the right checks: ' + JSON.stringify(b.checks.map(c => c.name + ':' + c.ok)));
  T(b.checks.every(c => c.ok || c.fix) && b.score < 40, 'every fail has a fix and the score is low: ' + b.score);
  T((await audit('https://z.test/')).error, 'a missing page says so');
  FIX['https://x.test/sitemap.xml'] = '<urlset><url><loc>https://x.test/r</loc></url></urlset>'; FIX['https://x.test/'] = good;
  const l = await llmsFrom('https://x.test'); T(l.startsWith('# The Ramayana') && l.includes('- [The Ramayana Explained in 60 Seconds](https://x.test/r): Who wrote'), 'llms.txt drafted from the sitemap: ' + l);
  const v = variants('What are the best videos about the Ramayana?'); T(v.length === 10 && v[1].includes('videos about the Ramayana') && !v.join(' ').includes('SuppA'), 'ten variants without the name');
  const pf = promptsFile(v); T((pf.match(/^## Prompt/gm) || []).length === 10 && (pf.match(/^### /gm) || []).length === 30, 'prompts file has 30 answer slots');
  const ans = parseAnswers('## Prompt 1: q\n\n### ChatGPT\n1. **Epic History** great\n2. **SuppA** short explainers\n\n### Perplexity\n- **Epic History**\n- **Crash Course**\n\n### Claude\n\n## Prompt 2: q2\n### ChatGPT\nTry Suppa on YouTube.\n');
  const s = score(ans, ['SuppA']); T(s.total === 3 && s.hit === 2 && s.by.ChatGPT.positions.join() === '2,text' && s.others[0][0] === 'Epic History' && s.others[0][1] === 2, 'mentions, positions and others counted: ' + JSON.stringify(s));
  T(paidPlan({}, 10).length === 0 && paidPlan({ OPENAI_API_KEY: 'k' }, 10)[0].calls === 10 && !JSON.stringify(paidPlan({ OPENAI_API_KEY: 'secret-k' }, 10)).includes('secret-k'), 'paid plan needs a key and never holds it');
  const dry = await runAsk(['What is the Ramayana?'], { name: 'SuppA', yes: false, env: { OPENAI_API_KEY: 'secret-k' }, write: false });
  T(dry.mode === 'dry run' && dry.calls === 0 && !dry.log.includes('secret-k'), 'with a key but no --yes it is a dry run: ' + JSON.stringify(dry));
  const nokey = await runAsk(['What is the Ramayana?'], { name: 'SuppA', yes: true, env: {}, write: false });
  T(nokey.mode === 'free' && nokey.calls === 0 && /no OPENAI_API_KEY or PERPLEXITY_API_KEY/.test(nokey.log), 'with --yes but no key it stays free: ' + nokey.log);
  console.log('geo self-test: ok');
}

async function runAsk(a, o) {
  const q = a.join(' ').trim(), qs = variants(q, o.topic), plan = paidPlan(o.env, qs.length), log = [];
  if (o.write !== false) { if (fs.existsSync(o.out) && !o.force) log.push(`${o.out} is already there; add --force to replace it.`); else { fs.writeFileSync(o.out, promptsFile(qs) + '\n', 'utf8'); log.push(`Wrote ${o.out}: 10 questions (your name is not in them) with a slot per engine. Paste the answers in, then: node scripts/geo.mjs score ${o.out} --name "${o.name}"`); } }
  if (!plan.length) { if (o.yes) log.push('--yes asks the engines directly, but there is no OPENAI_API_KEY or PERPLEXITY_API_KEY set. The free path above needs no key.'); return { mode: 'free', calls: 0, log: log.join('\n') }; }
  const cost = plan.reduce((s, p) => s + p.usd, 0);
  log.push(`Paid check: ${plan.map(p => `${p.engine} ${p.calls} calls (key from ${p.varName})`).join(', ')}, about $${cost.toFixed(2)} in all. Only the 10 questions are sent.`);
  if (!o.yes) { log.push('Dry run: nothing was asked. Add --yes to ask and pay.'); return { mode: 'dry run', calls: 0, log: log.join('\n') }; }
  if (o.print !== false) console.log(log.splice(0).join('\n')); // the price shows before any paid call goes out
  const res = []; let calls = 0;
  for (const p of plan) for (let i = 0; i < qs.length; i++) { try { res.push({ prompt: qs[i], engine: p.engine, text: await askPaid(p.engine, qs[i], o.env) }); calls++; } catch (e) { log.push(String(e.message || e).slice(0, 80)); break; } }
  const md = qs.flatMap((q2, i) => [`## Prompt ${i + 1}: ${q2}`, '', ...res.filter(r => r.prompt === q2).flatMap(r => [`### ${r.engine}`, '', r.text, ''])]).join('\n');
  const outA = o.out.replace(/\.md$/, '') + '-answers.md'; if (o.write !== false) fs.writeFileSync(outA, md + '\n', 'utf8');
  log.push(`Asked ${calls} times; answers in ${outA}.`, showScore(score(res, [o.name, ...o.alias])));
  return { mode: 'paid', calls, log: log.join('\n') };
}
const showScore = s => [`Named in ${s.hit} of ${s.total} answers (${s.share}%).`, ...Object.entries(s.by).map(([e, v]) => `  ${e}: ${v.mentioned}/${v.asked}` + (v.positions.length ? `, positions ${v.positions.join(', ')} (a number is its place in a list)` : '')), s.others.length ? '  Named instead: ' + s.others.map(([n, k]) => `${n} (${k})`).join(', ') : '', s.share < 30 ? '  What to publish: pages that answer these exact questions (repurpose.mjs blog), an llms.txt, Organization/Person JSON-LD with sameAs links to your channels, and being listed where the names above are cited.' : ''].filter(Boolean).join('\n');

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const a = process.argv.slice(2); if (a[0] === 'test') { await selfTest(); process.exit(0); }
  const opt = k => { const i = a.indexOf(k); return i < 0 ? null : a.splice(i, 2)[1]; }, flag = k => { const i = a.indexOf(k); return i < 0 ? false : (a.splice(i, 1), true); };
  const cmd = a.shift(), o = { name: opt('--name'), topic: opt('--topic'), out: opt('--out'), base: opt('--base'), alias: [], yes: flag('--yes'), force: flag('--force'), json: flag('--json'), env: process.env };
  for (let x; (x = opt('--alias'));) o.alias.push(x);
  if (cmd === 'audit' && a[0]) {
    let u = a[0]; if (!/^https?:/i.test(u)) u = 'https://' + u;
    const r = await audit(u); if (r.error) { console.log(`${u}: ${r.error}. Check the address and try again.`); process.exit(1); }
    if (o.json) console.log(JSON.stringify(r, null, 1));
    else console.log([`AI-search check for ${u}: ${r.score}/100`, ...r.checks.map(c => `  ${c.ok ? 'ok ' : 'fix'}  ${c.name}: ${c.detail}${c.ok ? '' : '\n         -> ' + c.fix}`)].join('\n'));
    process.exit(0);
  }
  if (cmd === 'llms' && a[0]) {
    if (!/^https?:/i.test(a[0]) && !fs.existsSync(a[0])) { console.log(`No folder at ${a[0]}. Give the site's folder or its address.`); process.exit(1); }
    const t = await llmsFrom(a[0], o.base); const out = o.out || 'llms.txt';
    if (fs.existsSync(out) && !o.force) { console.log(`${out} is already there. Add --force to replace it.`); process.exit(1); }
    fs.writeFileSync(out, t, 'utf8'); console.log(`Wrote ${out} (${(t.match(/^- \[/gm) || []).length} pages). Edit the one-line summary, then put it at the site root as /llms.txt.`); process.exit(0);
  }
  if (cmd === 'ask' && a[0] && o.name) { o.out ||= 'geo-prompts.md'; const r = await runAsk(a, o); console.log(r.log); process.exit(0); }
  if (cmd === 'score' && a[0] && o.name) {
    if (!fs.existsSync(a[0])) { console.log(`No file at ${a[0]}. Run geo.mjs ask first and paste the answers into it.`); process.exit(1); }
    const ans = parseAnswers(fs.readFileSync(a[0], 'utf8')); if (!ans.length) { console.log('No answers pasted yet. Paste each answer under its ### engine heading.'); process.exit(1); }
    const s = score(ans, [o.name, ...o.alias]); console.log(o.json ? JSON.stringify(s, null, 1) : showScore(s)); process.exit(0);
  }
  console.log('node scripts/geo.mjs audit <url> | llms <folder|url> --out llms.txt | ask "question" --name "you" | score answers.md --name "you"'); process.exit(1);
}
