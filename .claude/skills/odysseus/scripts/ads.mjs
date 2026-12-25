#!/usr/bin/env node
// Client ads, the parts the other ad tools do not do: the client's brand read off their own public site, one promo per car (or
// product) from a stock list, variants that change one thing, the competitors' live ads in Meta's public library, a judged bracket
// for hooks, and the consent gate before a real person's face or voice goes into an ad.
//   node scripts/ads.mjs brand <https://their-site.com> <folder>     one public page the maker named: colours, fonts, logo -> .agents/brand.md (draft)
//   node scripts/ads.mjs catalog <stock.csv> <folder> [--seconds 15]   one ad folder per row: brief.md + shots.md; price and words go on in the edit
//   node scripts/ads.mjs variants <variants.csv> <folder>               refuses a row that changes more than one thing from the control row
//   node scripts/ads.mjs pool <pool folder> <out folder> [--max 12] [--build yes]   every hook with every body and call from the maker's own clips: pool.md says
//                                                                    which pairs change one thing; --build joins each ad (ffmpeg) and measures its length
//   node scripts/ads.mjs library "<advertiser or words>" [--country US] [--out research.md]   the public Meta Ad Library link + a sheet to fill
//   node scripts/ads.mjs bracket <entries.txt> [--out bracket.md]     every pair judged twice, in both orders
//   node scripts/ads.mjs score <bracket.md>                           reads the verdicts: a pair that flips with the order is a tie
//   node scripts/ads.mjs buyer <folder> --product "<what>"            buyer.md: who buys, their own words with sources, the awareness stage
//   node scripts/ads.mjs buyer --check <buyer.md>                   refuses a sheet with no stage, too few sourced quotes or empty pains; prints the opening for the stage
//   node scripts/ads.mjs swap <project> --person "<name>" [--uses face|voice|both] [--client "<client>"] [--on <platform>]
//                                                                    exit 2 unless People and voices in rights.md holds that person's yes, covering ads and that use
//   node scripts/ads.mjs test
// Guide: guides/ads.md. Nothing here posts, pays, logs in or reads past a sign-in.
// Built from: dembrandt/dembrandt (MIT), Manavarya09/design-extract (MIT) and byadityaraj/designmd (MIT), the idea of reading a brand
// off its own site; david-d2c2/motion-promo-reels (MIT), one promo per catalogue row; fendouai/ViralForge (Apache-2.0) and
// iart-ai/ad-video-skills (MIT), variants from one template; DaoyuanLi2816/pairjudge (MIT), judging both orders; Jakeschincariol/arena-skill
// (MIT), the bracket; RoshanGH/mixed_cut (MIT), a pool of hooks, bodies and calls recombined; ishwarjha/claude-marketing-research-skill (Apache-2.0), the buyer and awareness research before the copy; RamsesAguirre777/facebook-ads-library-mcp (MIT), the public Ad Library as the source; riffkit/skill (MIT), the swap.
// The code is our own.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import net from 'node:net';
import https from 'node:https';
import dnsCb from 'node:dns';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { peopleIn, readAnswer, SAYS_NO, WRITE } from './lora.mjs'; // the one strict reader of rights.md, shared with the LoRA, face and voice gates

// ---------- small helpers ----------
export function csv(text) {
  const rows = [], s = String(text).replace(/^﻿/, ''); let row = [], cell = '', q = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '"' && s[i + 1] === '"') { cell += '"'; i++ } else if (c === '"') q = false; else cell += c; continue }
    if (c === '"' && !cell.trim()) { q = true; cell = '' } else if (c === ',') { row.push(cell); cell = '' } else if (c === '\n' || c === '\r') { if (c === '\r' && s[i + 1] === '\n') i++; row.push(cell); cell = ''; if (row.some(x => x.trim())) rows.push(row); row = [] } else cell += c;
  }
  row.push(cell); if (row.some(x => x.trim())) rows.push(row);
  const [head = [], ...body] = rows, keys = head.map(h => h.trim().toLowerCase());
  return body.map(r => Object.fromEntries(keys.map((k, i) => [k, (r[i] || '').trim()])));
}
const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'item';
const today = () => new Date().toISOString().slice(0, 10);
// a file the maker may have filled in is never written over: a rerun names another --out, or moves the old one to Old first
export function writeNew(file, text, how = 'give another --out') { if (fs.existsSync(file)) throw Error(`${file} is already there and is kept (it may hold the maker's notes or results): ${how}, or move it to an Old folder first`); fs.writeFileSync(file, text) }

// ---------- brand from the client's own public site ----------
// an address that is not on the public internet: this machine, a home or office network, a cloud's metadata service, carrier NAT, multicast
export function privateIp(ip) {
  ip = String(ip).replace(/^\[|\]$/g, '').toLowerCase();
  const m4 = /^(?:::ffff:)?(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(ip);
  if (m4) { const [a, b] = [+m4[1], +m4[2]]; return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 192 && b === 0) || (a === 198 && (b === 18 || b === 19)) }
  if (!net.isIPv6(ip)) return false;
  const mapped = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(ip); if (mapped) { const h = parseInt(mapped[1], 16), l = parseInt(mapped[2], 16); return privateIp(`${h >> 8}.${h & 255}.${l >> 8}.${l & 255}`) }
  const six = /^2002:([0-9a-f]{1,4}):([0-9a-f]{1,4})/.exec(ip); if (six) { const h = parseInt(six[1], 16), l = parseInt(six[2], 16); return privateIp(`${h >> 8}.${h & 255}.${l >> 8}.${l & 255}`) }
  return ip === '::' || ip === '::1' || /^f[cd]/.test(ip) || /^fe[89ab]/.test(ip) || /^ff/.test(ip) || /^64:ff9b:/.test(ip) || /^::ffff:/.test(ip) || /^::(\d|[0-9a-f]{1,4}$)/.test(ip);
}
const LOCALNAME = /(^|\.)(localhost|local|internal|intranet|lan|home|corp|home\.arpa)$/i;
// a sign-in, account, cart or admin page: the word as a whole path part, with or without a file ending (wp-login.php, Login.aspx)
const SIGNIN = /\/(wp-login|wp-admin|log-?in|log-?on|sign-?in|sign-?on|sign-?up|register|account|accounts|auth|oauth2?|sso|my-?account|checkout|cart|basket|admin|administrator|members?|dashboard)(\.[a-z0-9]+)?(\/|$)/i;
const pathOf = x => { try { return decodeURIComponent(x.pathname) } catch { return x.pathname } };
export function checkUrl(u, allowLocal = false) {
  let x; try { x = new URL(u) } catch { throw Error(`"${u}" is not a web address. Give the client's site as https://their-site.com`) }
  if (!/^https?:$/.test(x.protocol)) throw Error(`Only a public web page can be read (http or https), not ${x.protocol}`);
  if (x.username || x.password) throw Error('A web address with a name or password in it is not read: brand pulls use public pages only');
  const host = x.hostname.replace(/\.$/, '');
  if (!allowLocal && (LOCALNAME.test(host) || !host.includes('.') && !net.isIP(host.replace(/^\[|\]$/g, '')) || privateIp(host))) throw Error(`${x.hostname} is not a public site. Brand pulls read only public pages the maker names`);
  if (SIGNIN.test(pathOf(x)) || [...x.searchParams.values()].some(v => SIGNIN.test('/' + v.replace(/^\/+/, '')))) throw Error(`${x.pathname}${x.search} looks like a sign-in, account or checkout page. Use the client's public home page instead`);
  return x;
}
async function get(u, allowLocal) {
  let cur = checkUrl(u, allowLocal);
  for (let hop = 0; ; hop++) { // every hop of a redirect is checked before it is asked for
    const r = await getOnce(cur, allowLocal, u);
    if (r.status >= 300 && r.status < 400 && r.location) {
      if (hop >= 4) throw Error(`${u} redirected more than 5 times. Stopped`);
      let next; try { next = new URL(r.location, cur) } catch { throw Error(`${u} redirected to an address that is not one`) }
      try { cur = checkUrl(next.href, allowLocal) } catch (e) { throw Error(`${u} sent us to ${next.href}: ${e.message}. Stopped: brand pulls read public pages only (it looks like a sign-in or private page)`) }
      continue;
    }
    if (r.status === 401 || r.status === 403) throw Error(`${u} needs a sign-in (${r.status}). Stopped: nothing behind a sign-in is read`);
    if (r.status === 429) throw Error(`${u} asked us to slow down (429). Stopped; try again later, once`);
    if (!(r.status >= 200 && r.status < 300)) throw Error(`${u} answered ${r.status}`);
    return { url: cur.href, text: r.text };
  }
}
// one request. The address is checked inside the connection's own lookup, so the name cannot point somewhere else between the check
// and the request (DNS rebinding); at most 3 MB is read
function getOnce(x, allowLocal, asked) {
  const mod = x.protocol === 'https:' ? https : http, MAX = 3_000_000;
  const lookup = (host, opts, cb) => dnsCb.lookup(host, { ...opts, all: true }, (err, all) => {
    if (err) return cb(Object.assign(Error(`${x.hostname} was not found. Check the client's web address`), { plain: true }));
    if (!allowLocal && (!all.length || all.some(a => privateIp(a.address)))) return cb(Object.assign(Error(`${x.hostname} points into a private network. Brand pulls read only public pages the maker names`), { plain: true }));
    opts.all ? cb(null, all) : cb(null, all[0].address, all[0].family);
  });
  return new Promise((ok, no) => {
    const q = mod.get(x, { lookup, timeout: 15000, headers: { 'user-agent': 'Odysseus brand reader (one public page, named by its owner\'s agency)', accept: 'text/html,text/css' } }, res => {
      if (res.statusCode >= 300 && res.statusCode < 400 || res.statusCode < 200 || res.statusCode >= 300) { res.resume(); return ok({ status: res.statusCode, location: res.headers.location }) }
      let size = 0; const parts = [];
      res.on('data', b => { size += b.length; if (size <= MAX) parts.push(b); else { res.destroy(); ok({ status: res.statusCode, text: Buffer.concat(parts).toString('utf8') }) } });
      res.on('end', () => ok({ status: res.statusCode, text: Buffer.concat(parts).toString('utf8') }));
      res.on('error', no);
    });
    q.on('timeout', () => { q.destroy(); no(Error(`${asked} did not answer in 15 s`)) });
    q.on('error', e => no(e.plain ? e : Error(`${asked} could not be read: ${e.code || e.message}`)));
  });
}
const hex6 = h => { h = h.replace('#', '').toLowerCase(); if (h.length === 3 || h.length === 4) h = h.slice(0, 3).split('').map(c => c + c).join(''); return h.length >= 6 ? '#' + h.slice(0, 6) : null };
const rgbHex = (r, g, b) => '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(+v))).toString(16).padStart(2, '0')).join('');
const lum = h => { const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255); return 0.2126 * r + 0.7152 * g + 0.0722 * b };
const sat = h => { const v = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); return (Math.max(...v) - Math.min(...v)) / 255 };
export function readBrand(html, css, base) {
  const all = html + '\n' + css.join('\n'), count = new Map(), add = (h, w = 1) => { if (h) count.set(h, (count.get(h) || 0) + w) };
  for (const m of all.matchAll(/#([0-9a-f]{3,8})\b/gi)) if ([3, 4, 6, 8].includes(m[1].length)) add(hex6(m[1]));
  for (const m of all.matchAll(/rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/gi)) add(rgbHex(m[1], m[2], m[3]));
  const theme = (html.match(/<meta[^>]+name=["']theme-color["'][^>]*content=["']([^"']+)/i) || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]*name=["']theme-color/i) || [])[1];
  const th = theme && (theme.startsWith('#') ? hex6(theme) : null); if (th) add(th, 50);
  const ranked = [...count].sort((a, b) => b[1] - a[1]).map(([h]) => h);
  const light = ranked.filter(h => lum(h) > 0.85), dark = ranked.filter(h => lum(h) < 0.2), mid = ranked.filter(h => lum(h) >= 0.2 && lum(h) <= 0.85 || sat(h) > 0.35);
  const accent = th && sat(th) > 0.2 ? th : mid.find(h => sat(h) > 0.35) || mid[0] || null;
  const colours = { base: light[0] || '#ffffff', ink: dark[0] || '#111111', accent, support: mid.find(h => h !== accent) || null };
  const fonts = new Map(), font = f => { f = f.replace(/["']/g, '').split(',')[0].trim(); if (f && !/^(inherit|initial|unset|var\(|-apple-system|system-ui|sans-serif|serif|monospace|arial|helvetica|times new roman)$/i.test(f) && !f.startsWith('var(')) fonts.set(f, (fonts.get(f) || 0) + 1) };
  for (const m of all.matchAll(/font-family\s*:\s*([^;}{]+)/gi)) font(m[1]);
  for (const m of html.matchAll(/fonts\.googleapis\.com\/css2?\?([^"'>\s]+)/gi)) for (const f of m[1].split('&').filter(p => p.startsWith('family='))) fonts.set(decodeURIComponent(f.slice(7).split(':')[0]).replace(/\+/g, ' '), 99);
  const abs = u => { try { return new URL(u.replace(/&amp;/g, '&'), base).href } catch { return null } };
  const logoImg = [...html.matchAll(/<img\b[^>]*>/gi)].map(m => m[0]).find(t => /logo/i.test(t));
  const logo = abs((logoImg && (logoImg.match(/\bsrc=["']([^"']+)/i) || [])[1]) || (html.match(/<link[^>]+rel=["'][^"']*apple-touch-icon[^"']*["'][^>]*href=["']([^"']+)/i) || [])[1] || (html.match(/<link[^>]+rel=["'][^"']*icon[^"']*["'][^>]*href=["']([^"']+)/i) || [])[1] || '') ;
  const og = abs((html.match(/<meta[^>]+property=["']og:image["'][^>]*content=["']([^"']+)/i) || [])[1] || '');
  const name = ((html.match(/<meta[^>]+property=["']og:site_name["'][^>]*content=["']([^"']+)/i) || [])[1] || (html.match(/<title[^>]*>([^<]+)/i) || [])[1] || '').trim().split(/\s[|–-]\s/)[0].trim();
  return { name, colours, fonts: [...fonts].sort((a, b) => b[1] - a[1]).map(([f]) => f).slice(0, 3), logo, og };
}
async function brand(o) {
  const [, url, dir] = o._; if (!url || !dir) throw Error('node scripts/ads.mjs brand <https://their-site.com> <folder>   (one public page the maker named)');
  const x = checkUrl(url, o.allowLocal), page = await get(x.href, o.allowLocal), css = [];
  const links = [...page.text.matchAll(/<link[^>]+rel=["']stylesheet["'][^>]*>/gi)].map(m => (m[0].match(/href=["']([^"']+)/i) || [])[1]).filter(Boolean)
    .map(h => { try { return new URL(h.replace(/&amp;/g, '&'), page.url) } catch { return null } }).filter(u => u && u.protocol === new URL(page.url).protocol && u.host === new URL(page.url).host).slice(0, 4);
  for (const u of links) { await new Promise(r => setTimeout(r, o.allowLocal ? 0 : 600)); try { css.push((await get(u.href, o.allowLocal)).text) } catch { } } // same site, a pause between, at most four
  for (const m of page.text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)) css.push(m[1]);
  const b = readBrand(page.text, css, page.url), C = b.colours, f = path.join(dir, '.agents', 'brand.md'), exists = fs.existsSync(f);
  let out = f; if (exists) { out = path.join(dir, '.agents', 'brand-site.md'); for (let k = 2; fs.existsSync(out); k++) out = path.join(dir, '.agents', `brand-site-${k}.md`) } // an earlier reading the maker filled in is kept too
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, `# Brand: ${b.name || x.hostname}

Status: draft read from ${page.url} on ${today()} (ads.mjs brand), waiting for the maker's yes. Check it against the client's real logo and signs, change anything, then: node scripts/brand.mjs approve <folder>
Source: ${page.url} (one public page${links.length ? ` and ${links.length} of its own stylesheets` : ''}; nothing behind a sign-in)

## Colours
- Base ${C.base}: backgrounds and space
- Ink ${C.ink}: text and line work
- Accent ${C.accent || '(none found: ask the client)'}: one thing per frame, the call to act
- Support ${C.support || '(none found)'}: second level, charts, small marks

## Type
- Headings: ${b.fonts[0] || '(none found: ask the client)'}
- Text: ${b.fonts[1] || b.fonts[0] || '(none found)'}
${b.fonts.length ? '- A paid font is licensed to the client\'s site, not to the ad: check before using it in a video, or take the free match from guides/design.md.\n' : ''}
## Voice
<!-- Read three lines off their site and their posts; write how they talk here. -->

## Avoid:
<!-- What the client never wants: ask them. -->

## Logo and pictures
- Logo found: ${b.logo || '(none: ask the client for the file)'}
- Share picture: ${b.og || '(none)'}
- Use the client's own logo file and photos of their real lot, shop or product. A logo read off a page is a pointer, never the master.
`);
  console.log(`${exists ? `${f} already exists, so the site's reading went to ${out} beside it` : `Drafted ${out}`}: accent ${C.accent || 'none'}, fonts ${b.fonts.join(', ') || 'none'}, logo ${b.logo ? 'found' : 'not found'}.\nNEXT: show it to the maker${exists ? ', merge what they want into brand.md' : ''}, then node scripts/brand.mjs approve ${dir}`);
  return b;
}

// ---------- one ad per row of a stock list ----------
const NEED = ['name', 'price', 'photos'];
function catalog(o) {
  const [, file, dir] = o._; if (!file || !dir) throw Error('node scripts/ads.mjs catalog <stock.csv> <folder>   (columns: name, price, photos, and any of year, make, model, miles, features, link)');
  const rows = csv(fs.readFileSync(file, 'utf8')), sec = Math.max(6, Math.min(60, Number(o.seconds) || 15)); if (!rows.length) throw Error(`${file} has no rows under its header`);
  const miss = NEED.filter(k => !(k in rows[0])); if (miss.length) throw Error(`${file} needs the column${miss.length > 1 ? 's' : ''} ${miss.join(', ')} (one row per car or product; photos = file names or links split by ;)`);
  let made = 0; const stopped = [], kept = [];
  rows.forEach((r, i) => {
    const gaps = NEED.filter(k => !r[k]); if (gaps.length) { stopped.push(`row ${i + 1} (${r.name || 'no name'}): no ${gaps.join(', ')}`); return }
    const photos = r.photos.split(/\s*;\s*/).filter(Boolean), d = path.join(dir, String(i + 1).padStart(2, '0') + '-' + slug(r.name));
    if (photos.length < 3) { stopped.push(`row ${i + 1} (${r.name}): ${photos.length} photo${photos.length === 1 ? '' : 's'}, an ad needs 3 (the whole thing, two details)`); return }
    fs.mkdirSync(d, { recursive: true });
    const facts = Object.entries(r).filter(([k, v]) => v && !['photos', 'name'].includes(k)).map(([k, v]) => `- ${k}: ${v}`).join('\n');
    if (!fs.existsSync(path.join(d, 'brief.md'))) fs.writeFileSync(path.join(d, 'brief.md'), `# ${r.name}\n\nOne ad, ${sec} s, 9:16 first. Row ${i + 1} of ${path.basename(file)}.\n\n## Facts (from the stock list only; nothing added)\n${facts}\n\n## Real photos (the product is never generated)\n${photos.map(p => `- ${p}`).join('\n')}\n\n## Offer and call to act\n<!-- One line: what the buyer gets and what they do (call, visit, book a test drive). Ask the client. -->\n\n## Rules\n- The price, mileage and every number go on as text in the edit, read off this list, never drawn by a model.\n- Any finance, warranty or "best price" line needs the client's written yes and its small print.\n- A person in the ad: node scripts/ads.mjs swap <folder> --person "<name>" first.\n`);
    const t = n => (n * sec / 15).toFixed(1);
    const sp = path.join(d, 'shots.md'); if (fs.existsSync(sp)) { const old = fs.readFileSync(sp, 'utf8'), diff = ['price', 'miles'].filter(k => r[k] && !old.includes(r[k])); kept.push(`${path.basename(d)}${diff.length ? ` (the list now says ${diff.map(k => k + ' ' + r[k]).join(', ')}, which its shots.md does not: change it there by hand)` : ''}`) }
    else fs.writeFileSync(sp, `# Shots: ${r.name} (${sec} s)\n\n| # | Seconds | Shot | Photo | On screen (added in the edit) |\n|---|---|---|---|---|\n| 1 | ${t(2)} | The whole thing, slow push in | ${photos[0]} | ${r.name} |\n| 2 | ${t(3)} | Detail one, slow pan | ${photos[1]} | ${r.features ? r.features.split(/\s*;\s*/)[0] : '(feature from the list)'} |\n| 3 | ${t(3)} | Detail two, slow pan | ${photos[2]} | ${r.miles ? r.miles + ' miles' : '(a fact from the list)'} |\n| 4 | ${t(3)} | ${photos[3] ? 'Third angle' : 'The whole thing again, wider'} | ${photos[3] || photos[0]} | ${r.price} |\n| 5 | ${t(4)} | End card in the brand colours | logo | the call to act, the address or number |\n\nMove real photos (a slow push or pan in the edit, or a video model fed the photo as the start frame). A model may move the camera, never change the product, its badge or its colour.\n`);
    made++;
  });
  console.log(`${made} ad folder${made === 1 ? '' : 's'} in ${dir}${kept.length ? `\nKEPT ${kept.length} (written before, the maker's edits kept):\n  ${kept.join('\n  ')}` : ''}${stopped.length ? `\nSTOPPED ${stopped.length}:\n  ${stopped.join('\n  ')}` : ''}\nNEXT: the client's yes on the offer line, then make each from its shots.md; the brand file first (node scripts/brand.mjs check ${dir}).`);
  if (stopped.length) process.exitCode = 2;
}

// ---------- variants that change one thing ----------
const FREE = new Set(['name', 'id', 'variant', 'file', 'notes', 'note', 'cost', 'posted', 'link', 'views', 'clicks', 'spent', 'earned', 'result']);
export function variantErrors(rows) {
  if (rows.length < 2) return ['Give the control row first and at least one variant under it'];
  const [ctl, ...rest] = rows, keys = Object.keys(ctl).filter(k => !FREE.has(k)), errs = [];
  rest.forEach((r, i) => { const ch = keys.filter(k => (r[k] || '') !== (ctl[k] || '')); if (ch.length === 0) errs.push(`row ${i + 2} changes nothing from the control row`); if (ch.length > 1) errs.push(`row ${i + 2} changes ${ch.join(' and ')}: change one thing per variant, or you will not know which one worked`) });
  return errs;
}
function variants(o) {
  const [, file, dir] = o._; if (!file || !dir) throw Error('node scripts/ads.mjs variants <variants.csv> <folder>   (first row = the control ad; columns like hook, opening, cta, format)');
  const rows = csv(fs.readFileSync(file, 'utf8')), errs = variantErrors(rows); if (errs.length) { console.error(`Not written:\n  ${errs.join('\n  ')}`); process.exit(2) }
  const [ctl, ...rest] = rows, keys = Object.keys(ctl).filter(k => !FREE.has(k));
  const line = (r, i) => { const ch = i ? keys.find(k => (r[k] || '') !== (ctl[k] || '')) : null; return `| ${r.name || r.variant || (i ? 'v' + i : 'control')} | ${ch ? `${ch}: ${r[ch]}` : 'the control'} | ${r.cost || ''} | ${r.posted || ''} | ${r.link || ''} |  |  |  |` };
  fs.mkdirSync(dir, { recursive: true });
  writeNew(path.join(dir, 'variants.md'), `# Variants of one ad (${today()})\n\nEach changes one thing from the control. Draft all of them low and look at every one before any full render.\nThe results columns are the maker's to fill after posting (guides/measure.md). A difference under about 20% on a few hundred views is noise.\n\n| Variant | What changed | Cost | Posted | Link | Views | Clicks | Result |\n|---|---|---|---|---|---|---|---|\n${[ctl, ...rest].map(line).join('\n')}\n`, 'give another folder');
  console.log(`${rest.length} variant${rest.length === 1 ? '' : 's'} of one ad, each changing one thing: ${path.join(dir, 'variants.md')}`);
}

// ---------- the pool: every hook with every body and every call, from the maker's own clips ----------
const CLIP = /\.(mp4|mov|webm|mkv|m4v)$/i, partSlug = f => path.basename(f).replace(/\.\w+$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) || 'clip';
// parts: [{ name, clips: [file] }] in play order -> every combination; "changes" counts the parts that differ from the first ad (the control)
export function poolPlan(parts, max = 12) {
  if (parts.length < 2) throw Error('A pool needs two parts or more, one folder each, named in play order (1 hooks, 2 body, 3 call)');
  const empty = parts.find(p => !p.clips.length); if (empty) throw Error(`${empty.name} has no clip in it`);
  const n = parts.reduce((k, p) => k * p.clips.length, 1);
  if (n > max) throw Error(`That is ${n} ads (${parts.map(p => p.clips.length).join(' x ')}), more than anyone looks at one by one. Take clips out of the pool, or pass --max ${n} to plan them all`);
  let all = [[]]; for (const p of parts) all = all.flatMap(c => p.clips.map(x => [...c, x]));
  return all.map((clips, i) => ({ name: `${String(i + 1).padStart(2, '0')}-${clips.map(partSlug).join('+')}`, clips, changes: clips.filter((c, j) => c !== all[0][j]).length }));
}
// a phone stores an upright video sideways with a turn flag (a display matrix, or the older rotate tag). Players and ffmpeg turn it, so the shape is read after the turn
export const shownSize = v => { const r = Math.abs(Math.round(+((v.side_data_list || []).find(s => s.rotation !== undefined)?.rotation ?? v.tags?.rotate ?? 0))) % 180; return r === 90 ? { w: v.height, h: v.width } : { w: v.width, h: v.height } };
function pool(o) {
  const [, src, dir] = o._; if (!src || !dir || !fs.existsSync(src) || !fs.statSync(src).isDirectory()) throw Error('node scripts/ads.mjs pool <pool folder> <out folder> [--max 12] [--build yes]   (the pool: one folder per part in play order, like "1 hooks", "2 body", "3 call", with the clips inside)');
  const nat = (a, b) => a.localeCompare(b, undefined, { numeric: true }), max = o.max === undefined ? 12 : Math.round(+o.max); if (!(max >= 1)) throw Error('--max is a number of ads');
  const parts = fs.readdirSync(src, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name).sort(nat).map(name => ({ name, clips: fs.readdirSync(path.join(src, name)).filter(f => CLIP.test(f)).sort(nat).map(f => path.join(src, name, f)) }));
  const ads = poolPlan(parts, max), info = new Map();
  for (const f of parts.flatMap(p => p.clips)) {
    const r = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,width,height,r_frame_rate:stream_tags=rotate:stream_side_data=rotation:format=duration', '-of', 'json', f], { encoding: 'utf8' }); if (r.error) throw Error('ffprobe is needed (it comes with ffmpeg) and was not found');
    let j = {}; try { j = JSON.parse(r.stdout) } catch {} const v = (j.streams || []).find(s => s.codec_type === 'video'); if (!v || !(+j.format?.duration > 0)) throw Error(`${f} has no picture ffprobe can read: it cannot be part of an ad`);
    const [a, b] = String(v.r_frame_rate).split('/').map(Number); info.set(f, { ...shownSize(v), fps: a / (b || 1) || 30, sound: j.streams.some(s => s.codec_type === 'audio'), secs: +j.format.duration });
  }
  const first = info.get(parts[0].clips[0]), shape = i => i.w > i.h ? 'wide' : i.w < i.h ? 'upright' : 'square', base = f => path.basename(f);
  const odd = [...info].filter(([, i]) => shape(i) !== shape(first)); if (odd.length) throw Error(`${odd.map(([f]) => base(f)).join(', ')}: ${shape(odd[0][1])}, and the first clip is ${shape(first)}. One shape per pool: re-frame it first (it is never stretched or cropped here)`);
  const mute = [...info].filter(([, i]) => !i.sound); if (mute.length && mute.length < info.size) throw Error(`${mute.map(([f]) => base(f)).join(', ')}: no sound, and the other clips have it. Give every clip its sound, or none`);
  const len = a => a.clips.reduce((s, c) => s + info.get(c).secs, 0), W = first.w - first.w % 2, H = first.h - first.h % 2, fps = Math.round(first.fps * 100) / 100;
  const versus = a => a.changes === 0 ? 'the control' : a.changes === 1 ? `changes one thing: ${parts[a.clips.findIndex((c, j) => c !== ads[0].clips[j])].name}` : `changes ${a.changes} things: compare it only with an ad one step away from it`;
  fs.mkdirSync(dir, { recursive: true });
  writeNew(path.join(dir, 'pool.md'), `# Ad pool (${today()})\n\n${ads.length} ads from ${parts.map(p => `${p.clips.length} x ${p.name}`).join(', ')}, played in that order. Every clip is the maker's own; nothing is generated.\nA fair test changes one thing: read a pair's numbers against each other only when the table says so. Results are the maker's to fill after posting (guides/measure.md).\n\n| Ad | Parts | Seconds | Against the first ad | Views | Clicks | Verdict |\n|---|---|---|---|---|---|---|\n${ads.map(a => `| ${a.name} | ${a.clips.map(base).join(' > ')} | ${len(a).toFixed(1)} | ${versus(a)} |  |  |  |`).join('\n')}\n`, 'give another folder');
  if (!(o.build !== undefined && /^(yes|true|1)$/i.test(String(o.build)))) { console.log(`${ads.length} ads planned from ${parts.length} parts: ${path.join(dir, 'pool.md')}\nNothing joined yet. Look at the list, then run it again into a new folder with --build yes.`); return }
  const bad = [];
  for (const a of ads) {
    const out = path.join(dir, a.name + '.mp4'), n = a.clips.length, snd = first.sound;
    const chain = a.clips.map((_, i) => `[${i}:v]scale=${W}:${H}:force_original_aspect_ratio=decrease,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=${fps},format=yuv420p[v${i}]` + (snd ? `;[${i}:a]aresample=48000,aformat=channel_layouts=stereo[a${i}]` : '')).join(';');
    const r = spawnSync('ffmpeg', ['-v', 'error', '-n', ...a.clips.flatMap(c => ['-i', c]), '-filter_complex', `${chain};${a.clips.map((_, i) => `[v${i}]` + (snd ? `[a${i}]` : '')).join('')}concat=n=${n}:v=1:a=${snd ? 1 : 0}[v]${snd ? '[a]' : ''}`, '-map', '[v]', ...(snd ? ['-map', '[a]', '-c:a', 'aac', '-b:a', '192k'] : []), '-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p', out], { encoding: 'utf8' });
    if (r.error) throw Error('ffmpeg is needed and was not found'); if (r.status) { bad.push(`${a.name}: ffmpeg stopped: ${(r.stderr || '').trim().split('\n').pop()}`); continue }
    const p = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', out], { encoding: 'utf8' }), got = +p.stdout || 0; if (Math.abs(got - len(a)) > 0.25) bad.push(`${a.name}: it is ${got.toFixed(2)} s and its parts add up to ${len(a).toFixed(2)} s`);
  }
  if (bad.length) { console.log(`Joined ${ads.length - bad.length} of ${ads.length}. Not right:\n  ${bad.join('\n  ')}`); process.exitCode = 2; return }
  console.log(`Joined ${ads.length} ads at ${W}x${H}, ${fps} fps${first.sound ? ', with their sound' : ', silent'}: ${dir}\nEach is as long as its parts (measured). Watch every one before any goes out; pool.md says which pairs are a fair test.`);
}

// ---------- the competitors' live ads, from Meta's public library ----------
function library(o) {
  const q = o._[1]; if (!q) throw Error('node scripts/ads.mjs library "<advertiser or words>" [--country US]');
  const c = String(o.country || 'US').toUpperCase(); if (!/^[A-Z]{2}$|^ALL$/.test(c)) throw Error('--country takes a two-letter code like US or GB, or ALL');
  const u = `https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=${c}&q=${encodeURIComponent(q)}&search_type=keyword_unordered&media_type=video`;
  let out = o.out && o.out !== true ? o.out : 'ad-research.md';
  if (fs.existsSync(out) && !fs.readFileSync(out, 'utf8').includes(u)) { const p = path.parse(out); out = path.join(p.dir, `${p.name}-${slug(q)}-${c.toLowerCase()}${p.ext || '.md'}`) } // another search's sheet is kept
  if (!fs.existsSync(out)) fs.writeFileSync(out, `# Live ads: ${q} (${c}), read ${today()}\n\nSource: ${u}\nMeta's public Ad Library, opened in a browser with no sign-in. Nothing is scraped behind a login; read by eye, a few at a time.\n\n| Advertiser | Running since | First line | First second on screen | How the product shows | Call to act | Landing page |\n|---|---|---|---|---|---|---|\n|  |  |  |  |  |  |  |\n\nWhat to take: the structure (the order of hook, proof and offer). Never their words, footage, music or brand.\nAn ad running for weeks is likely paying its way; one started yesterday says nothing yet.\n`);
  console.log(`${u}\nOpen it in the browser (no sign-in needed), read 5 to 10 ads that have run longest, fill ${out}.`);
}

// ---------- a judged bracket, every pair in both orders ----------
function bracket(o) {
  const f = o._[1]; if (!f) throw Error('node scripts/ads.mjs bracket <entries.txt>   (one hook, script or idea per line)');
  const e = fs.readFileSync(f, 'utf8').split(/\r?\n/).map(s => s.trim()).filter(Boolean), dup = e.find((x, i) => e.indexOf(x) !== i); if (dup) throw Error(`"${dup}" is in ${f} twice: each entry once`); if (e.length < 2 || e.length > 12) throw Error(`A bracket takes 2 to 12 entries, one per line; ${f} has ${e.length}`);
  const pairs = []; for (let i = 0; i < e.length; i++) for (let j = i + 1; j < e.length; j++) pairs.push([i, j], [j, i]);
  const pf = path.parse(f), out = o.out && o.out !== true ? o.out : path.join(pf.dir, pf.name + '.bracket.md');
  writeNew(out, `# Bracket (${today()})\n\nEach pair is asked twice, once in each order, so a judge who favours the first one shown cannot pick the winner.\nWrite A or B after each "Better:". Judge blind: a person, or a fresh chat that has not seen the project.\n\n## Entries\n${e.map((x, i) => `${i + 1}. ${x}`).join('\n')}\n\n## Pairs\n${pairs.map(([a, b], k) => `### ${k + 1}\nA: ${e[a]}\nB: ${e[b]}\nBetter: \n`).join('\n')}`);
  console.log(`${pairs.length} pairs (${e.length} entries, both orders): ${out}\nNEXT: fill every "Better:", then node scripts/ads.mjs score ${out}`);
}
export function score(text) {
  const sec = (/^## Entries[^\n]*\n([\s\S]*?)(?=^## |(?![\s\S]))/m.exec(text) || [])[1] ?? text; // only the Entries list, not a numbered note elsewhere
  const entries = [...sec.matchAll(/^(\d+)\. (.+)$/gm)].map(m => m[2].trim()), idx = new Map(entries.map((e, i) => [e, i]));
  const blocks = [...text.matchAll(/^A: (.+)\r?\nB: (.+)\r?\nBetter:(.*)$/gim)].map((m, k) => ({ k: k + 1, a: idx.get(m[1].trim()), b: idx.get(m[2].trim()), v: m[3].trim().toUpperCase() }));
  if (!blocks.length) throw Error('No pairs found: score reads a file written by ads.mjs bracket');
  const edited = blocks.find(x => x.a === undefined || x.b === undefined || x.a === x.b); if (edited) throw Error(`Pair ${edited.k}: its A or B line no longer matches an entry. Put the entry back as it was written`);
  const odd = blocks.find(x => x.v && x.v !== 'A' && x.v !== 'B'); if (odd) throw Error(`Pair ${odd.k}: "Better:" says "${odd.v}"; write A or B only (a pair you cannot split is judged by picking one; the reversed order catches it)`);
  const open = blocks.filter(x => !x.v).length; if (open) return { open };
  const win = new Map(), key = (a, b) => a < b ? `${a},${b}` : `${b},${a}`;
  for (const x of blocks) { const w = x.v === 'A' ? x.a : x.b; (win.get(key(x.a, x.b)) || win.set(key(x.a, x.b), []).get(key(x.a, x.b))).push(w) }
  const pts = entries.map(() => 0); let ties = 0;
  for (const [k, w] of win) { if (w.length === 2 && w[0] === w[1]) pts[w[0]] += 1; else { ties++; for (const i of k.split(',').map(Number)) pts[i] += 0.5 } }
  return { open: 0, ties, table: entries.map((e, i) => ({ e, p: pts[i] })).sort((a, b) => b.p - a.p) };
}
function scoreCmd(o) {
  const f = o._[1]; if (!f) throw Error('node scripts/ads.mjs score <bracket.md>');
  const r = score(fs.readFileSync(f, 'utf8')); if (r.open) { console.error(`${r.open} pair${r.open === 1 ? '' : 's'} still without a verdict: write A or B after each "Better:"`); process.exit(2) }
  console.log(r.table.map((x, i) => `${i + 1}. ${x.p} pts  ${x.e}`).join('\n') + `\n${r.ties} pair${r.ties === 1 ? '' : 's'} flipped with the order (counted as a tie): the judge could not tell them apart.${r.table[0].p === r.table[1]?.p ? '\nNo single winner: test the top ones for real.' : ''}`);
}

// ---------- the buyer and their awareness stage, before any copy ----------
// the five stages a buyer can be at (Eugene Schwartz), and what the first seconds of the ad must do for each
export const STAGES = {
  unaware: 'they do not know they have the problem: open on a moment from their day they recognise, name no product',
  problem: 'they feel the problem but know no answer: open on the problem in their own words, then show that an answer exists',
  solution: 'they know answers exist but not this one: open on why the usual answers fail them, then the one mechanism that is different',
  product: 'they know this product but have not bought: open on proof (a number, a review, a before and after) and answer the top objection',
  most: 'they want it and wait for the reason: open on the offer itself, the price, the deadline, the button',
};
const stageOf = v => { const k = String(v || '').toLowerCase().replace(/[^a-z ]/g, ' ').trim(); return Object.keys(STAGES).find(x => k === x || k.startsWith(x + ' ') || k === x + ' aware' || (x === 'most' && /^most\b/.test(k))) };
const part = (text, h) => { const m = new RegExp(`^## ${h}[^\\n]*\\n([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, 'mi').exec(text); return m ? m[1] : '' };
const items = t => t.split(/\r?\n/).map(l => l.trim()).filter(l => /^[-*] +\S/.test(l)).map(l => l.replace(/^[-*] +/, '')).filter(l => !/^\(.*\)$/.test(l));
export function buyerErrors(text) {
  const errs = [], stage = stageOf((/^Stage:[ \t]*(.*)$/mi.exec(text) || [])[1]);
  if (!stage) errs.push('Stage: is not one of unaware, problem, solution, product, most (write the one the buyer is at)');
  const quotes = part(text, 'Their words').split(/\r?\n/).filter(l => /^\|/.test(l.trim()) && !/^\|[\s|:-]+\|?$/.test(l.trim())).slice(1).map(l => l.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim())).filter(c => c.some(Boolean));
  const unsourced = quotes.filter(c => c[0] && !c[1]).length, sourced = quotes.filter(c => c[0] && c[1]).length;
  if (unsourced) errs.push(`${unsourced} quote${unsourced === 1 ? ' has' : 's have'} no source: every line in their words says where it was read (a review, a forum post, a comment, a call)`);
  if (sourced < 3) errs.push(`${sourced} sourced quote${sourced === 1 ? '' : 's'}: read at least 3 real buyers in their own words before writing the hook`);
  for (const h of ['Who buys', 'Pains', 'Wants', 'What they tried', 'Objections']) if (!items(part(text, h)).length) errs.push(`"${h}" is empty`);
  return { errs, stage };
}
function buyer(o) {
  if (o.check) { const f = o.check === true ? o._[1] : o.check; if (!f) throw Error('node scripts/ads.mjs buyer --check <buyer.md>');
    const { errs, stage } = buyerErrors(fs.readFileSync(f, 'utf8')); if (errs.length) { console.error(`Not ready for copy:\n  ${errs.join('\n  ')}`); process.exit(2) }
    console.log(`Buyer sheet ready. Stage: ${stage}. The first seconds: ${STAGES[stage]}.\nThe hook uses their words from the quotes, not ours; then ads.mjs bracket on 5 or more hooks.`); return }
  const [, dir] = o._, what = o.product; if (!dir || !what || what === true) throw Error('node scripts/ads.mjs buyer <folder> --product "<what is sold>"');
  fs.mkdirSync(dir, { recursive: true }); const out = path.join(dir, 'buyer.md');
  if (fs.existsSync(out)) { console.log(`${out} is already there and is kept. Check it: node scripts/ads.mjs buyer --check ${out}`); return }
  fs.writeFileSync(out, `# Buyer: ${what} (${today()})\n\nFilled before any hook or script. From real buyers only: the client's reviews and calls, reviews of rivals, forums, comments, the questions people ask the client. Never invented, never scraped behind a sign-in.\n\n## Who buys\n- (one real kind of person: their situation, the moment they start looking, who else decides)\n\n## Their words\n| What they said | Where it was read |\n|---|---|\n|  |  |\n\n## Pains\n- (what is wrong for them now, in their words)\n\n## Wants\n- (what better looks like to them)\n\n## What they tried\n- (the usual answers, and why each let them down)\n\n## Objections\n- (why they would not buy: price, trust, effort, timing)\n\n## Stage\nStage: \n\nOne of the five:\n${Object.entries(STAGES).map(([k, v]) => `- **${k}**: ${v}`).join('\n')}\n\nA cold audience is rarely past problem; people who visited the site or the lot are product or most. One ad, one stage: an ad for two stages talks to neither.\n`);
  console.log(`${out}\nNEXT: fill it from real buyers, then node scripts/ads.mjs buyer --check ${out}`);
}

// ---------- a real person's face or voice in an ad ----------
// what a yes covers, read the strict way. Only the People and voices section of rights.md counts (a table under any other heading,
// a code block or a comment never does), only a table with a header row, and only the row whose name is exactly the person. Every
// Consent column that applies to the use (a "Consent (voice)" column for the voice, a plain "Consent" for both) must read yes through
// the shared reader (readAnswer in lora.mjs). What is covered comes from the Covers, Use or Scope column (else the Consent cell): it must
// name ads, carry no no-word, condition or date, not narrow the yes to something else, and name the client when --client is given
const ADWORD = /\b(ads?|adverts?|advertising|advertisements?|commercials?|marketing|promos?|promotions?|campaigns?|paid social|sponsored)\b/;
const COND = /\b(but|except|excluding|excluded|other than|apart from|besides|ask|asks|asked|unless|if|until|till|from|after|before|expires?|expiring|pending|later)\b|\d{4}|\b\d{1,2}[/.]\d{1,2}\b/;
const FACEW = /\b(face|faces|image|images|likeness|photos?|pictures?|portraits?|video|on camera|appearance|look)\b/, VOICEW = /\b(voice|voices|audio|radio|sound|speech|voice-?over|vo|podcast)\b/;
const PLATFORM = /\b(instagram|facebook|meta|tiktok|youtube|google|snapchat|twitter|x|linkedin|pinterest|radio|tv|television|print|billboards?|website|web)\b/;
const esc = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export function scopeOf(text, uses = 'both', client = '', on = '') {
  const t = String(text || '').toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ').trim();
  if (SAYS_NO.test(t)) return `says "${t}", which holds a no or a not yet`;
  if (COND.test(t)) return `says "${t}", which holds a condition or a date (dates go in the Consent cell; Covers names only what is covered)`;
  if (!ADWORD.test(t)) return `says "${t || '(nothing)'}", which does not say ads (write the client's ads in the Covers column)`;
  // a Covers cell that names one half of the person covers that half only
  const f = FACEW.test(t), v = VOICEW.test(t);
  if (f && !v && uses !== 'face') return `says "${t}": it names the face and not the voice, and this ad uses the voice`;
  if (v && !f && uses !== 'voice') return `says "${t}": it names the voice and not the face, and this ad uses the face`;
  // every "only": "only on Instagram", "Instagram only", "only for the channel". Each is read on its own, so one cannot hide another
  const limits = [...t.matchAll(/\bonly (?:for |in |on |to |as )?([^,;.|)]{1,50})/g)].map(m => m[1]).concat([...t.matchAll(/(?:^|[,;(]\s*|\bon |\bin |\bfor )([a-z][a-z' -]{0,30}?) only\b/g)].map(m => m[1]));
  for (const raw of limits) {
    const c = raw.replace(/\bonly\b.*$/, '').trim(), u = c.replace(/\b(the |her |his |their |my )/g, '').trim();
    if (/^(face|voice)( and (face|voice))?$/.test(u)) continue;
    const plat = PLATFORM.exec(c); if (plat && !(on && new RegExp(`\\b${esc(String(on).toLowerCase())}\\b`).test(c))) return `limits the yes to "${c}" (when the ad runs there, say so with --on ${plat[1]})`;
    if (!plat && !ADWORD.test(c)) return `limits the yes to "${c}"`;
  }
  if (client && !new RegExp(`(?<![\\p{L}\\p{N}])${esc(String(client).toLowerCase().replace(/\s+/g, ' ').trim())}(?![\\p{L}\\p{N}])`, 'u').test(t)) return `does not name the client ${client} ("${t}")`;
  return '';
}
const keyName = x => String(x || '').normalize('NFC').replace(/[*_`]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
// the People and voices tables of a rights sheet, each row with its header: [{ head, rows: [{ name, cells }] }]
export function peopleTables(text) {
  const out = [], lines = String(text).replace(/<!--[\s\S]*?(-->|$)/g, '').replace(/^ {0,3}(```|~~~)[\s\S]*?(^ {0,3}\1|(?![\s\S]))/gm, '').split(/\r?\n/);
  let inPeople = false, block = [];
  const flush = () => {
    if (inPeople && block.length >= 3 && /^\|[\s|:-]+\|?$/.test(block[1].trim()) && block[1].includes('-')) {
      const head = peopleIn(`## People and voices\n${block[0]}\n${block[1]}\n${block[0]}\n`)[0]?.cells || [];
      out.push({ head, rows: peopleIn(`## People and voices\n${block.join('\n')}\n`) });
    }
    block = [];
  };
  for (const l of lines) {
    if (/^( {4}|\t)/.test(l)) { flush(); continue } // an indented code block is never a table
    const t = l.trim();
    if (t.startsWith('|')) { block.push(t); continue }
    flush(); if (/^#{1,6}\s/.test(t)) inPeople = /^#{1,6}\s+people and voices\b/i.test(t);
  }
  flush(); return out;
}
export function adConsent(rightsText, who, uses = 'both', client = '', on = '') {
  const n = keyName(who), rows = [];
  for (const tb of peopleTables(rightsText)) {
    const h = tb.head, consent = h.map((c, i) => /consent|permission|agreed/i.test(c) ? i : -1).filter(i => i >= 0), scope = h.map((c, i) => /^(covers?|uses?|used for|scope|usage|what it covers|allowed|for)\b/i.test(c) ? i : -1).filter(i => i >= 0);
    for (const r of tb.rows) if (keyName(r.name) === n) rows.push({ cells: r.cells, name: r.name, consent, scope, head: h });
  }
  if (!rows.length) return { ok: false, why: 'has no row under a People and voices heading (with a header row)' };
  const need = uses === 'both' ? ['face', 'voice'] : [uses]; let firstWhy = '';
  for (const r of rows) { // a no anywhere wins
    if (!r.consent.length) return { ok: false, why: 'has a row in a table with no Consent column' };
    for (const i of r.consent) if (readAnswer(r.cells[i], r.name) === 'no') return { ok: false, why: `has a ${r.head[i]} cell that says no, not yet, or a yes that has run out ("${r.cells[i]}")` };
  }
  for (const r of rows) {
    const applies = i => { const c = r.head[i].toLowerCase(), f = /face|image|likeness|photo/.test(c), v = /voice|audio|sound/.test(c); return (!f && !v) || need.some(x => x === 'face' ? f : v) };
    const bad = r.consent.filter(applies).find(i => readAnswer(r.cells[i], r.name) !== 'yes');
    if (bad !== undefined) { firstWhy ||= `has a ${r.head[bad]} cell that is empty or unclear ("${r.cells[bad] || ''}"); write it like ${WRITE}`; continue }
    if (!need.every(x => r.consent.some(i => applies(i) && (/face|image|likeness|photo/i.test(r.head[i]) ? x === 'face' : /voice|audio|sound/i.test(r.head[i]) ? x === 'voice' : true)))) { firstWhy ||= `has no Consent column for the ${need.join(' and ')}`; continue }
    const scope = scopeOf((r.scope.length ? r.scope : r.consent).map(i => r.cells[i]).join('; '), uses, client, on);
    if (scope) { firstWhy ||= `has a yes, but its row ${scope}`; continue }
    return { ok: true, covers: r.scope.map(i => r.cells[i]).join('; ') };
  }
  return { ok: false, why: firstWhy };
}
function swap(o) {
  const project = o._[1], who = o.person; if (!project || !who || who === true) throw Error('node scripts/ads.mjs swap <project> --person "<their name>" [--uses face|voice|both] [--client "<name>"] [--on <platform>]');
  const uses = o.uses && o.uses !== true ? String(o.uses).toLowerCase() : 'both'; if (!['face', 'voice', 'both'].includes(uses)) throw Error('--uses is face, voice or both (what of the person goes into the ad)');
  const client = o.client && o.client !== true ? String(o.client) : '', on = o.on && o.on !== true ? String(o.on) : '', f = path.join(project, 'rights.md');
  const a = adConsent(fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '', who, uses, client, on);
  if (!a.ok) { console.error(`${who} has no yes on file for this ad: ${who} ${a.why} in ${f}.\nA real person's face or voice goes into an ad only with their written yes for ads, for this client. Under "## People and voices", a row like:\n| ${who} | ${WRITE} | ${client || '<client>'} ads, ${uses === 'both' ? 'face and voice' : uses} |\nwith the header | Name | Consent | Covers |. Swapping in a stranger's or a celebrity's face is never done.`); process.exit(2) }
  console.log(`${who}: yes on file in ${f}, covering: ${a.covers || '(the Consent cell)'}.${client ? '' : ' Check that it names this client.'} Swap only what it covers; label the ad as AI where the platform asks (node scripts/rights.mjs --disclose --for <platform>).`);
}

// ---------- self-test, offline: a page served on this machine ----------
async function test() {
  let bad = 0; const T = (t, f) => { let ok = false; try { ok = !!f() } catch { } if (!ok) bad++; console.log((ok ? 'ok  ' : 'FAIL') + ' ' + t) };
  const D = fs.mkdtempSync(path.join(os.tmpdir(), 'ads test ')), log = [];
  const site = http.createServer((q, r) => { log.push(q.url); if (q.url === '/') { r.writeHead(200, { 'content-type': 'text/html' }); r.end(`<html><head><title>Rossi Motors | Used cars</title><meta name="theme-color" content="#c8102e"><link rel="stylesheet" href="/s.css"><link rel="stylesheet" href="https://elsewhere.example/x.css"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@700&family=Inter"><meta property="og:image" content="/share.jpg"></head><body style="background:#fff;color:#121212"><img class="site-logo" src="/img/logo.svg" alt="Rossi Motors"></body></html>`) } else if (q.url === '/s.css') { r.writeHead(200, { 'content-type': 'text/css' }); r.end('h1{font-family:"Barlow Condensed",sans-serif;color:#121212}.btn{background:#c8102e}.muted{color:rgb(90,90,100)}body{background:#ffffff}') } else if (q.url === '/login') { r.writeHead(200); r.end('sign in') } else if (q.url === '/members') { r.writeHead(302, { location: '/login' }); r.end() } else { r.writeHead(403); r.end() } });
  await new Promise(r => site.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${site.address().port}`;
  try {
    const b = await brand({ _: ['brand', base + '/', D], allowLocal: true }), md = fs.readFileSync(path.join(D, '.agents', 'brand.md'), 'utf8');
    T('brand: the accent, ink, fonts and logo come off the page', () => b.colours.accent === '#c8102e' && b.colours.ink === '#121212' && b.fonts[0] === 'Barlow Condensed' && /\/img\/logo\.svg$/.test(b.logo) && b.name === 'Rossi Motors');
    T('brand: written as a draft that names its source and waits for the yes', () => /^Status: draft read from/m.test(md) && /Source: http/.test(md));
    T('brand: only the site\'s own stylesheets are read', () => !log.some(u => /elsewhere/.test(u)) && log.includes('/s.css'));
    await brand({ _: ['brand', base + '/', D], allowLocal: true }); T('brand: the maker\'s own brand file is never overwritten', () => fs.existsSync(path.join(D, '.agents', 'brand-site.md')) && fs.readFileSync(path.join(D, '.agents', 'brand.md'), 'utf8') === md);
    fs.writeFileSync(path.join(D, '.agents', 'brand-site.md'), 'MY NOTES'); await brand({ _: ['brand', base + '/', D], allowLocal: true }); T('brand: a second site reading goes beside the first, which is kept', () => fs.readFileSync(path.join(D, '.agents', 'brand-site.md'), 'utf8') === 'MY NOTES' && fs.existsSync(path.join(D, '.agents', 'brand-site-2.md')));
    { let e5 = ''; try { checkUrl('https://shop.example/index.php?route=account/login') } catch (x) { e5 = x.message } T('brand: a sign-in named in the query is refused', () => /sign-in/.test(e5)) }
    T('brand: a 6to4 address around a private one is private', () => privateIp('2002:7f00:1::') && privateIp('2002:a00:1::5') && !privateIp('2002:808:808::'));
    let e = ''; try { await brand({ _: ['brand', base + '/members', D], allowLocal: true }) } catch (x) { e = x.message } T('brand: a page that sends us to a sign-in is stopped', () => /sign-in/.test(e));
    e = ''; try { await brand({ _: ['brand', base + '/private', D], allowLocal: true }) } catch (x) { e = x.message } T('brand: a page that needs a sign-in is stopped', () => /sign-in \(403\)/.test(e));
    for (const [u, w] of [['http://localhost/', /not a public site/], ['http://192.168.1.4/', /not a public site/], ['https://shop.example/account/', /sign-in, account/], ['ftp://x.example/', /public web page/], ['https://a:b@x.example/', /name or password/]]) { e = ''; try { checkUrl(u) } catch (x) { e = x.message } T(`brand: ${u} is refused`, () => w.test(e)) }
    for (const u of ['http://[::ffff:127.0.0.1]/', 'http://[fd00::1]/', 'http://[fe80::1]/', 'http://[::]/', 'http://100.64.0.1/', 'http://metadata.google.internal./', 'http://intranet/', 'http://169.254.169.254/latest/']) { e = ''; try { checkUrl(u) } catch (x) { e = x.message } T(`brand: ${u} is refused as not public`, () => /not a public site/.test(e)) }
    for (const u of ['https://10.example.com/', 'https://localhostfoo.com/', 'https://shop.example/blog/how-to-log-in-to-your-car']) { e = ''; try { checkUrl(u) } catch (x) { e = x.message } T(`brand: ${u} is a public page`, () => !e) }
    for (const u of ['https://x.example/wp-login.php', 'https://x.example/Login.aspx', 'https://x.example/signin.html', 'https://x.example/%6Cogin']) { e = ''; try { checkUrl(u) } catch (x) { e = x.message } T(`brand: ${u} is refused as a sign-in`, () => /sign-in/.test(e)) }
    T('brand: private addresses in every form are spotted', () => ['10.1.2.3', '127.0.0.1', '::1', '::ffff:7f00:1', '::ffff:10.0.0.1', 'fc00::5', '192.168.0.9', '224.0.0.1'].every(privateIp) && !['8.8.8.8', '2606:4700::1111', '100.128.0.1'].some(privateIp));
  } finally { site.close() }
  T('csv: a bare inch mark inside a cell is a character, not a quote', () => { const c = csv('name,price,photos\n55" TV,$300,a;b;c\nLamp,$20,a;b;c\n'); return c.length === 2 && c[0].name === '55" TV' && c[1].name === 'Lamp' });
  T('csv: a quoted cell with a comma and doubled quotes still reads', () => csv('a,b\n"x, ""y""",2\n')[0].a === 'x, "y"');
  const ok = (cmd, ...a) => { const r = { code: 0, out: '' }, o0 = console.log, e0 = console.error, x0 = process.exit; console.log = console.error = s => { r.out += s + '\n' }; process.exit = c => { throw { exit: c } }; try { cmd({ _: [null, ...a.filter(x => !String(x).startsWith('--'))], ...Object.fromEntries(a.filter(x => String(x).startsWith('--')).map(x => x.slice(2).split('='))) }) } catch (x) { r.code = x.exit ?? 1; r.out += x.message || '' } finally { console.log = o0; console.error = e0; process.exit = x0 } r.code ||= process.exitCode || 0; process.exitCode = 0; return r };
  fs.writeFileSync(path.join(D, 'stock.csv'), 'name,year,price,miles,features,photos\n"2021 Honda Civic EX",2021,"$19,995",31200,Sunroof; heated seats,a.jpg;b.jpg;c.jpg;d.jpg\nTruck,2019,,50000,,a.jpg;b.jpg;c.jpg\n2018 Kia Rio,2018,"$9,995",80000,,a.jpg\n');
  let r = ok(catalog, path.join(D, 'stock.csv'), path.join(D, 'ads')); const f1 = path.join(D, 'ads', '01-2021-honda-civic-ex');
  T('catalog: one folder per complete row, the price from the list as edit text', () => r.code === 2 && /1 ad folder/.test(r.out) && /\$19,995/.test(fs.readFileSync(path.join(f1, 'shots.md'), 'utf8')) && /never drawn by a model/.test(fs.readFileSync(path.join(f1, 'brief.md'), 'utf8')));
  T('catalog: a row with no price, or too few photos, stops only itself', () => /row 2 \(Truck\): no price/.test(r.out) && /row 3[\s\S]*1 photo, an ad needs 3/.test(r.out) && !fs.existsSync(path.join(D, 'ads', '02-truck')));
  fs.writeFileSync(path.join(f1, 'brief.md'), 'MAKER NOTES'); ok(catalog, path.join(D, 'stock.csv'), path.join(D, 'ads')); T('catalog: a brief the maker changed is kept on a rerun', () => fs.readFileSync(path.join(f1, 'brief.md'), 'utf8') === 'MAKER NOTES');
  fs.writeFileSync(path.join(D, 'stock.csv'), fs.readFileSync(path.join(D, 'stock.csv'), 'utf8').replace('$19,995', '$18,495')); r = ok(catalog, path.join(D, 'stock.csv'), path.join(D, 'ads')); T('catalog: a rerun names the kept folders and a price that changed in the list', () => /KEPT 1[\s\S]*price \$18,495/.test(r.out));
  fs.writeFileSync(path.join(D, 'v.csv'), 'name,hook,opening,cta\ncontrol,This Civic sold twice,Wide lot,Call now\nv1,Why this one sold twice,Wide lot,Call now\nv2,This Civic sold twice,Wide lot,Book a test drive\n');
  r = ok(variants, path.join(D, 'v.csv'), path.join(D, 'var')); T('variants: one change each is written with results columns', () => r.code === 0 && /\| v1 \| hook: Why this one/.test(fs.readFileSync(path.join(D, 'var', 'variants.md'), 'utf8')));
  T('variants: two changes in one row, or none, are refused', () => variantErrors(csv('name,hook,cta\nc,a,b\nv1,x,y\nv2,a,b\n')).join('|').match(/row 2 changes hook and cta[\s\S]*row 3 changes nothing/));
  r = ok(library, 'Rossi Motors', '--country=gb', `--out=${path.join(D, 'lib.md')}`); T('library: the public Ad Library link, no sign-in, a sheet to fill', () => /facebook\.com\/ads\/library\/\?active_status=active[^\s]*country=GB[^\s]*q=Rossi%20Motors/.test(r.out) && /no sign-in/.test(fs.readFileSync(path.join(D, 'lib.md'), 'utf8')));
  fs.writeFileSync(path.join(D, 'h.txt'), 'Sold twice in a week\nThe car nobody looked at\nHeated seats, $19k\n'); r = ok(bracket, path.join(D, 'h.txt')); const bf = path.join(D, 'h.bracket.md');
  T('bracket: every pair asked in both orders', () => r.code === 0 && (fs.readFileSync(bf, 'utf8').match(/^Better:/gm) || []).length === 6);
  { let e2 = ''; try { bracket({ _: ['bracket', ...[0].map(() => (fs.writeFileSync(path.join(D, 'dup.txt'), 'one\ntwo\none\n'), path.join(D, 'dup.txt')))] }) } catch (x) { e2 = x.message } T('bracket: an entry written twice is refused', () => /twice/.test(e2)) }
    T('bracket: an unjudged pair is refused', () => score(fs.readFileSync(bf, 'utf8')).open === 6);
  let k = 0; const fill = v => fs.readFileSync(bf, 'utf8').replace(/^A: (.+)\r?\nB: (.+)\r?\nBetter: $/gm, (m, a, b) => m + v(a, b, k++));
  const s = score(fill((a, b) => (a.startsWith('Sold') ? 'A' : b.startsWith('Sold') ? 'B' : 'A')));
  T('bracket: a pair that flips with the order is a tie, the steady winner is first', () => s.table[0].e === 'Sold twice in a week' && s.table[0].p === 2 && s.ties === 1);
  const P = path.join(D, 'proj'); fs.mkdirSync(P); r = ok(swap, P, '--person=Dana Ruiz'); T('swap: no yes on file, no face or voice', () => r.code === 2 && /no yes on file/.test(r.out));
  fs.writeFileSync(path.join(P, 'rights.md'), '## People and voices\n| Name | Consent | Covers |\n|---|---|---|\n| Dana Ruiz | pending | ads |\n'); r = ok(swap, P, '--person=Dana Ruiz'); T('swap: a pending yes is still a no', () => r.code === 2);
  fs.writeFileSync(path.join(P, 'rights.md'), '## People and voices\n| Name | Consent | Covers |\n|---|---|---|\n| Dana Ruiz | yes, by email, 3 Dec | face and voice in Rossi Motors ads |\n'); r = ok(swap, P, '--person=Dana Ruiz'); T('swap: a date with no year is unclear, so no (the strict reader the LoRA and lipsync gates use)', () => r.code === 2 && /empty or unclear/.test(r.out));
  fs.writeFileSync(path.join(P, 'rights.md'), '## People and voices\n| Name | Consent | Covers |\n|---|---|---|\n| Dana Ruiz | yes, by email, until 2025-06-01 | face and voice in Rossi Motors ads |\n'); r = ok(swap, P, '--person=Dana Ruiz'); T('swap: a yes that has run out is a no', () => r.code === 2 && /run out/.test(r.out));
  fs.writeFileSync(path.join(P, 'rights.md'), '## People and voices\n| Name | Consent | Covers |\n|---|---|---|\n| Dana Ruiz | yes, maybe for ads | face and voice in Rossi Motors ads |\n'); r = ok(swap, P, '--person=Dana Ruiz'); T('swap: a yes with a doubt in it is a no', () => r.code === 2);
  fs.writeFileSync(path.join(P, 'rights.md'), '## People and voices\n| Name | Consent | Covers |\n|---|---|---|\n| Dana Ruiz | yes, by email, 2026-12-03 | face and voice in Rossi Motors ads |\n' + '| Dana Ruiz | withdrawn | all |\n'); r = ok(swap, P, '--person=Dana Ruiz'); T('swap: a second row saying no wins over a yes', () => r.code === 2);
  fs.writeFileSync(path.join(P, 'rights.md'), '## People and voices\n| Name | Consent | Covers |\n|---|---|---|\n| Dana Ruiz | yes, by email, 2026-12-03 | face and voice in Rossi Motors ads |\n'); r = ok(swap, P, '--person=Dana Ruiz'); T('swap: with the yes on file it goes ahead, with the AI label reminder', () => r.code === 0 && /disclose/.test(r.out));
  r = ok(swap, P, '--person=Dana'); T('swap: a part of the name is not the person', () => r.code === 2);
  const one = (c, cov) => fs.writeFileSync(path.join(P, 'rights.md'), `## People and voices\n| Name | Consent | Covers |\n|---|---|---|\n| Dana Ruiz | ${c} | ${cov} |\n`);
  one('yes, signed 2026-12-01, only for the channel', 'YouTube channel, not ads'); r = ok(swap, P, '--person=Dana Ruiz'); T('swap: a yes for the channel, not ads, is refused', () => r.code === 2 && /a no or a not yet/.test(r.out));
  one('yes, signed 2026-12-01', 'voice only, Rossi Motors ads'); r = ok(swap, P, '--person=Dana Ruiz'); T('swap: a voice-only yes does not clear a face', () => r.code === 2 && /voice only/.test(r.out));
  r = ok(swap, P, '--person=Dana Ruiz', '--uses=voice'); T('swap: the same voice-only yes clears a voice', () => r.code === 0);
  one('yes, signed 2026-12-01', 'her photos on the website'); r = ok(swap, P, '--person=Dana Ruiz'); T('swap: a yes that never says ads is refused', () => r.code === 2 && /does not say ads/.test(r.out));
  one('yes, signed 2026-12-01', 'only for Rossi Motors ads'); r = ok(swap, P, '--person=Dana Ruiz'); T('swap: "only for Rossi Motors ads" is a yes for ads', () => r.code === 0);
  { const Y = 'yes, signed 2026-12-01', tab = (h, rows, head = '## People and voices') => `${head}\n| ${h.join(' | ')} |\n|${h.map(() => '---').join('|')}|\n${rows.map(r => '| ' + r.join(' | ') + ' |').join('\n')}\n`;
    const no = (t, why, ...x) => T('swap: no yes when ' + why, () => !adConsent(t, 'Dana Ruiz', ...x).ok);
    for (const cov of ['Rossi Motors ads but no face', 'everything but ads', 'not to be used in ads', 'channel; never in paid ads', 'website; ads excluded', 'website; ads pending', 'ads: ask her first', 'Rossi Motors ads until 2025-01-01', 'Rossi Motors ads from 2027-03-01']) no(tab(['Name', 'Consent', 'Covers'], [['Dana Ruiz', Y, cov]]), `Covers says "${cov}"`);
    no(tab(['Name', 'Consent', 'Covers'], [['Dana Ruiz', Y, 'ads for Smith Bakery']]), 'the yes names another client', 'both', 'Rossi Motors');
    no(tab(['Name', 'Shot', 'Consent', 'Covers'], [['Dana Ruiz', 'ad 3 opening', Y, 'her photos on the website']]), 'the ad word is in the Shot column, not Covers');
    no(tab(['Name', 'Consent (face)', 'Consent (voice)', 'Covers'], [['Dana Ruiz', Y, 'no', 'Rossi Motors ads']]), 'the voice column says no and the ad uses both');
    T('swap: a no in any Consent column stops even a face-only ad (a no anywhere wins)', () => adConsent(tab(['Name', 'Consent (face)', 'Consent (voice)', 'Covers'], [['Dana Ruiz', Y, 'no', 'Rossi Motors ads']]), 'Dana Ruiz', 'face').ok === false);
    no(tab(['Name', 'Consent', 'Covers'], [['Dana Ruiz', Y, 'Rossi Motors ads']], '## Locations'), 'the table is under another heading');
    no(tab(['Name', 'Consent', 'Covers'], [['Dana Ruiz', Y, 'Rossi Motors ads']], '## People we did not ask'), 'the heading only contains "people"');
    no('## People and voices\n| Dana Ruiz | Rossi Motors ads | ' + Y + ' |\n', 'the table has no header row');
    no('## People and voices\n| Name | Consent | Covers |\n|---|---|---|\n\n    | Dana Ruiz | ' + Y + ' | Rossi Motors ads |\n', 'the row is in an indented code block');
    no(tab(['Name', 'Consent', 'Covers'], [['Dana Ruiz', Y, 'Rossi Motors ads'], ['Dana Ruiz', 'withdrawn', 'all']]), 'a second row says no');
    for (const [cov, use, why] of [['her face in Rossi Motors ads', 'voice', 'a face-only Covers cell is used for the voice'], ['her face in Rossi Motors ads', 'both', 'a face-only Covers cell is used for face and voice'], ['photos for Rossi Motors ads', 'voice', 'photos are used for the voice'], ['radio ads for Rossi', 'face', 'radio ads are used for the face'], ['ads for Rossi Motors only on Instagram', 'both', 'the yes is for Instagram and no --on is given']]) no(tab(['Name', 'Consent', 'Covers'], [['Dana Ruiz', Y, cov]]), why, use);
    T('swap: an Instagram-only yes clears an ad that runs there (--on instagram)', () => adConsent(tab(['Name', 'Consent', 'Covers'], [['Dana Ruiz', Y, 'ads for Rossi Motors only on Instagram']]), 'Dana Ruiz', 'both', '', 'instagram').ok);
    T('swap: a face-only yes clears a face-only ad', () => adConsent(tab(['Name', 'Consent', 'Covers'], [['Dana Ruiz', Y, 'her face in Rossi Motors ads']]), 'Dana Ruiz', 'face').ok);
    no(tab(['Name', 'Consent', 'Covers'], [['Dana Ruiz', Y, 'Rossi Motors ads']]), 'the client name is only part of a word in the row (--client Ross)', 'both', 'Ross');
    T('swap: a plain yes for paid social, naming the client, clears both', () => adConsent(tab(['Name', 'Consent', 'Covers'], [['Dana Ruiz', Y, 'paid social for Rossi Motors, face and voice']]), 'Dana Ruiz', 'both', 'Rossi Motors').ok);
    T('swap: a voice column yes and a face column yes clear both', () => adConsent(tab(['Name', 'Consent (face)', 'Consent (voice)', 'Covers'], [['Dana Ruiz', Y, Y, 'Rossi Motors ads']]), 'Dana Ruiz').ok) }
  r = ok(buyer, path.join(D, 'buy'), '--product=used cars'); const bf2 = path.join(D, 'buy', 'buyer.md'); T('buyer: the sheet is written with the five stages', () => r.code === 0 && Object.keys(STAGES).every(k => fs.readFileSync(bf2, 'utf8').includes('**' + k + '**')));
  T('buyer: the empty sheet is not ready (no stage, no quotes, empty pains)', () => { const x = buyerErrors(fs.readFileSync(bf2, 'utf8')).errs.join(' '); return /Stage:/.test(x) && /0 sourced quotes/.test(x) && /"Pains" is empty/.test(x) });
  const full = q => `## Who buys\n- a nurse on nights, first car, buys alone\n\n## Their words\n| What they said | Where |\n|---|---|\n${q}\n\n## Pains\n- dealers talk down to her\n\n## Wants\n- a straight price\n\n## What they tried\n- big lots, hours of haggling\n\n## Objections\n- hidden fees\n\n## Stage\nStage: problem aware\n`;
  T('buyer: a quote with no source is refused', () => /1 quote has no source/.test(buyerErrors(full('| a | r1 |\n| b | r2 |\n| c | r3 |\n| d |  |')).errs.join(' ')));
  T('buyer: three sourced quotes, pains, objections and a stage pass, and the stage is read', () => { const x = buyerErrors(full('| a | Google review |\n| b | Reddit |\n| c | call |')); return !x.errs.length && x.stage === 'problem' });
  fs.writeFileSync(bf2, 'MINE'); ok(buyer, path.join(D, 'buy'), '--product=used cars'); T('buyer: the maker\'s sheet is kept on a rerun', () => fs.readFileSync(bf2, 'utf8') === 'MINE');
  { const bt = '## Entries\n1. Alpha\n2. Beta\n\n## Pairs\n### 1\nA: Alpha\nB: Beta\nBetter: Both\n### 2\nA: Beta\nB: Alpha\nBetter: A\n'; let e3 = ''; try { score(bt) } catch (x) { e3 = x.message } T('score: "Better: Both" is refused, not read as B', () => /write A or B only/.test(e3));
    T('score: a numbered note outside Entries is not an entry', () => score(bt.replace('Better: Both', 'Better: B') + '\n## Notes\n1. judged by Sam\n').table.length === 2);
    e3 = ''; try { score(bt.replace('Better: Both', 'Better: B').replace('A: Beta', 'A: Beta (edited)')) } catch (x) { e3 = x.message } T('score: an edited A or B line is refused, not scored as nothing', () => /no longer matches/.test(e3)) }
  { const P = (...n) => n.map((k, i) => ({ name: 'p' + i, clips: Array.from({ length: k }, (_, j) => `c${i}${j}.mp4`) })), four = poolPlan(P(2, 2, 1));
    T('pool: every hook with every body and call, the first ad the control', () => four.length === 4 && four[0].changes === 0 && four.filter(x => x.changes === 1).length === 2 && four.filter(x => x.changes === 2).length === 1 && new Set(four.map(x => x.name)).size === 4 && four[3].clips.join() === 'c01.mp4,c11.mp4,c20.mp4');
    let pe = ''; try { poolPlan(P(3, 3, 2)) } catch (x) { pe = x.message } T('pool: more ads than --max is refused with the count', () => /18 ads/.test(pe) && /--max 18/.test(pe) && poolPlan(P(3, 3, 2), 18).length === 18);
    pe = ''; try { poolPlan(P(3)) } catch (x) { pe = x.message } T('pool: one part alone is refused', () => /two parts/.test(pe));
    pe = ''; try { poolPlan(P(2, 0)) } catch (x) { pe = x.message } T('pool: an empty part is refused by name', () => /p1 has no clip/.test(pe)) }
  T('pool: a clip stored sideways with a turn flag is read by the shape it plays in', () => { const s = v => { const x = shownSize(v); return x.w + 'x' + x.h }; return s({ width: 1920, height: 1080, side_data_list: [{ rotation: -90 }] }) === '1080x1920' && s({ width: 1920, height: 1080, side_data_list: [{ side_data_type: 'x' }, { rotation: 90 }] }) === '1080x1920' && s({ width: 1920, height: 1080, tags: { rotate: '270' } }) === '1080x1920' && s({ width: 1920, height: 1080, side_data_list: [{ rotation: 180 }] }) === '1920x1080' && s({ width: 1920, height: 1080 }) === '1920x1080' });
  { const vf = path.join(D, 'vv'); fs.mkdirSync(vf); fs.writeFileSync(path.join(vf, 'variants.md'), 'RESULTS'); fs.writeFileSync(path.join(D, 'v.csv'), 'hook,cta\nA,Call\nB,Call\n'); const rr = ok(variants, path.join(D, 'v.csv'), vf); T('variants: a variants.md with the maker\'s results is never written over', () => rr.code !== 0 && fs.readFileSync(path.join(vf, 'variants.md'), 'utf8') === 'RESULTS') }
  fs.rmSync(D, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  console.log(bad ? `ads self-test: ${bad} failed` : 'ads self-test: ok'); process.exit(bad ? 1 : 0);
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const a = process.argv.slice(2), o = { _: [] };
  for (let i = 0; i < a.length; i++) if (a[i].startsWith('--')) o[a[i].slice(2)] = a[i + 1] === undefined || a[i + 1].startsWith('--') ? true : a[++i]; else o._.push(a[i]);
  const C = { brand, catalog, variants, pool, library, bracket, score: scoreCmd, buyer, swap, test }[o._[0]];
  const KNOWN = { brand: [], catalog: ['seconds'], variants: [], pool: ['max', 'build'], library: ['country', 'out'], bracket: ['out'], score: [], buyer: ['product', 'check'], swap: ['person', 'uses', 'client', 'on'], test: [] }[o._[0]] || [];
  const extra = Object.keys(o).filter(k => k !== '_' && !KNOWN.includes(k));
  if (!C) { console.error('node scripts/ads.mjs brand <url> <folder> | catalog <stock.csv> <folder> | variants <variants.csv> <folder> | pool <pool folder> <out folder> | library "<words>" | bracket <entries.txt> | score <bracket.md> | buyer <folder> --product "<what>" | buyer --check <buyer.md> | swap <project> --person "<name>" | test'); process.exit(1) }
  if (extra.length) { console.error(`ads.mjs ${o._[0]} does not take --${extra.join(', --')}`); process.exit(1) }
  await C(o);
}
