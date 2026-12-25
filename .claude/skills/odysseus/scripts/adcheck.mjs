#!/usr/bin/env node
// A playable ad (a small game that is the ad) checked before it is uploaded: the size, the files, the store button's call and what the
// network refuses. Every network differs; the same build is checked once per network it goes to.
//   node scripts/adcheck.mjs <ad.html or the folder you will zip> --network applovin|google|tiktok|unity|meta|mintegral|chartboost [--json yes]
//        exit 2 on anything refused. "look" lines are for a person: a big library may hold the word and never use it
//   node scripts/adcheck.mjs list     every network's rules, where each comes from and when it was read
//   node scripts/adcheck.mjs test
// How to design one: guides/game.md, "A playable ad". Limits change: a row that is not "official" is confirmed with the network first.
// Built from: the openmotion-game skill (Apache-2.0), its playable-ad table, checked against the networks' own pages where they opened (2026-12-11).
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const MB = 1024 * 1024, MRAID = [/mraid\.open\s*\(/, 'mraid.open(url)'];
// form: one = a single html file; zip = a folder to zip. src "official" = the network's own page was read; "claimed" = second hand
export const NETWORKS = {
  applovin: { name: 'AppLovin', form: 'one', mb: 5, call: MRAID, need: [[/mraid\.(getState|addEventListener)\s*\(/, 'wait for mraid to be ready (getState or the ready event) before starting']], both: true, sdk: true, src: 'official', url: 'https://support.applovin.com/en/growth/promoting-your-apps/welcome-to-applovin/creative-specs-and-guidelines' },
  google: { name: 'Google App campaigns', form: 'zip', mb: 5, files: 512, call: [/ExitApi\.exit\s*\(/, 'ExitApi.exit()'], need: [[/exitapi\.js/i, 'the exitapi.js script in the head'], [/<meta[^>]+ad\.orientation/i, '<meta name="ad.orientation" content="portrait"> (or landscape, or both)'], [/^\s*<!doctype html/i, '<!DOCTYPE html> on the first line']], hosts: /^https?:\/\/(fonts\.(googleapis|gstatic)\.com|ajax\.googleapis\.com|tpc\.googlesyndication\.com|s0\.2mdn\.net)\//, src: 'official', url: 'https://support.google.com/google-ads/answer/9981650' },
  tiktok: { name: 'TikTok', form: 'zip', mb: 5, call: [/openAppStore\s*\(/, 'window.openAppStore()'], config: true, ban: [[/mraid/i, 'mraid is not allowed here']], sdkHost: /tiktok/i, src: 'official', url: 'https://ads.tiktok.com/help/article/playable-ads' },
  unity: { name: 'Unity Ads', form: 'one', mb: 5, call: MRAID, need: [[/viewableChange/, 'start on the viewableChange event']], both: true, sdk: true, src: 'official, an old page', url: 'https://docs.unity3d.com/Packages/com.unity.ads@3.5/manual/AdvertisingResourcesCreativeSpecs.html' },
  meta: { name: 'Meta', form: 'one', mb: 2, zipMb: 5, call: [/FbPlayableAd\.onCTAClick\s*\(/, 'FbPlayableAd.onCTAClick()'], ban: [[/mraid/i, 'mraid is not allowed here']], src: 'claimed', url: 'https://www.facebook.com/business/help/412951382532338' },
  mintegral: { name: 'Mintegral', form: 'one', mb: 5, call: [/\binstall\s*\(/, 'install()'], need: [[/gameReady\s*\(/, 'gameReady() once loaded'], [/gameEnd\s*\(/, 'gameEnd() at the end card']], src: 'claimed' },
  chartboost: { name: 'Chartboost', form: 'one', mb: 3, call: MRAID, ban: [[/mraid\.(close|resize)\s*\(/, 'mraid.close and resize are not allowed']], sdk: true, src: 'claimed' },
};
const REFUSED = [[/window\.open\s*\(/, 'window.open: only the network\'s own store call may leave the ad'], [/\blocation(\.href)?\s*=[^=]|\blocation\.(assign|replace|reload)\s*\(/, 'a page redirect or reload'], [/(?:window\.)?\b(mraid|FbPlayableAd|ExitApi)\s*=[^=]|window\.(openAppStore|install)\s*=[^=]/, 'a stand-in for the network\'s own code was left in: real taps would go nowhere']];
const LOOK = [[/\b(localStorage|sessionStorage)\b|document\.cookie/, 'storage or cookies (many networks block them)'], [/\b(alert|confirm|prompt)\s*\(/, 'a browser pop-up box'], [/\bfetch\s*\(|XMLHttpRequest|WebSocket\s*\(/, 'a network request: everything must be inside the file'], [/<script[^>]+type=["']module/i, 'a module script: a plain script is safer in old ad players']];

export function check(target, network) {
  const n = NETWORKS[network]; if (!n) throw Error(`--network is one of ${Object.keys(NETWORKS).join(', ')}`);
  const dir = fs.statSync(target).isDirectory(), walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
  const files = dir ? walk(target) : [target], size = files.reduce((s, f) => s + fs.statSync(f).size, 0), bad = [], look = [], rel = f => dir ? path.relative(target, f).replace(/\\/g, '/') : path.basename(f);
  const main = dir ? path.join(target, 'index.html') : target; if (!fs.existsSync(main)) return { n, bad: ['no index.html at the top of the folder'], look, size, files: files.length };
  if (n.form === 'one' && files.length > 1 && !n.zipMb) bad.push(`${files.length} files: ${n.name} takes one HTML file with everything inside it`);
  if (n.form === 'zip' && !dir) bad.push(`${n.name} takes a zip: give the folder you will zip, with index.html at its top`);
  const cap = files.length > 1 && n.zipMb ? n.zipMb : n.mb; if (size > cap * MB) bad.push(`${(size / MB).toFixed(2)} MB: at most ${cap} MB`);
  if (n.files && files.length > n.files) bad.push(`${files.length} files: at most ${n.files}`);
  const text = files.filter(f => /\.(html?|js|css|json)$/i.test(f)).map(f => fs.readFileSync(f, 'utf8')).join('\n').replace(/<!--[\s\S]*?-->/g, ''), html = fs.readFileSync(main, 'utf8');
  if (!n.call[0].test(text)) bad.push(`the store button never calls ${n.call[1]}`);
  for (const [re, t] of n.need || []) if (!re.test(re.source.startsWith('^') ? html : text)) bad.push('missing: ' + t);
  for (const [re, t] of [...REFUSED, ...(n.ban || [])]) if (re.test(text)) bad.push(t);
  // anything loaded from outside: src, link href, @import, url()
  for (const m of text.matchAll(/(?:<(?:script|img|audio|video|source|iframe)\b[^>]*?\bsrc|<link\b[^>]*?\bhref|@import)\s*=?\s*(?:url\()?["']?((?:https?:)?\/\/[^"')\s>]+)/gi)) { const u = m[1]; if (!(n.hosts && n.hosts.test(u)) && !(n.sdkHost && n.sdkHost.test(u))) bad.push(`loaded from outside: ${u.slice(0, 80)}`); }
  if (n.config) { const c = path.join(dir ? target : path.dirname(target), 'config.json'); let j = null; try { j = JSON.parse(fs.readFileSync(c, 'utf8')); } catch { } const k = j && Object.keys(j).find(x => /^playable_orientation$/i.test(x)); if (!k || ![0, 1, 2].includes(+j[k])) bad.push('missing: config.json at the top with "playable_orientation": 0 (either), 1 (portrait) or 2 (landscape)'); }
  for (const [re, t] of LOOK) if (re.test(text)) look.push(t);
  if (n.both) look.push('it must play both upright and sideways: try both');
  look.push('silent until the first touch, no store visit on the first tap, the two top corners empty (the network puts its close button there)');
  if (!n.src.startsWith('official') || /old/.test(n.src)) look.push(`these limits are ${n.src}: confirm them with ${n.name} before paying for the ad`);
  return { n, bad: [...new Set(bad)], look, size, files: files.map(rel).length };
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf('--' + k); return i < 0 ? null : a[i + 1]; };
  if (a[0] === 'list') { for (const [k, n] of Object.entries(NETWORKS)) console.log(`${k.padEnd(11)} ${n.form === 'one' ? 'one HTML file' : 'a zip'}, ${n.mb} MB${n.zipMb ? ` (zip ${n.zipMb} MB)` : ''}; the button calls ${n.call[1]}; ${n.src}${n.url ? ', ' + n.url : ''}`); console.log('Read 2026-12-11.'); process.exit(0); }
  if (a[0] === 'test') {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'adcheck-')), f = path.join(d, 'ad.html'), ok = (c, t) => { if (!c) { console.error('FAIL ' + t); process.exitCode = 1; } }, put = s => (fs.writeFileSync(f, s), f);
    const good = '<!DOCTYPE html><script>if(mraid.getState()==="loading")mraid.addEventListener("ready",go);function go(){b.onclick=()=>mraid.open("https://apps.example.com")}</script><button id=b>Play</button>';
    ok(check(put(good), 'applovin').bad.length === 0, 'a clean AppLovin ad passes: ' + check(f, 'applovin').bad);
    ok(check(f, 'meta').bad.some(x => /FbPlayableAd/.test(x)) && check(f, 'meta').bad.some(x => /mraid is not allowed/.test(x)), 'the same file is refused for Meta');
    ok(check(put(good + '<script>window.mraid={open(){}}</script>'), 'applovin').bad.some(x => /stand-in/.test(x)), 'a left-over stand-in is refused');
    ok(check(put(good + '<script src="https://cdn.example.com/x.js"></script>'), 'applovin').bad.some(x => /outside/.test(x)), 'an outside script is refused');
    ok(check(put(good + ' '.repeat(6 * MB)), 'applovin').bad.some(x => /at most 5 MB/.test(x)), 'too big is refused');
    const z = path.join(d, 'tt'); fs.mkdirSync(z); fs.writeFileSync(path.join(z, 'index.html'), '<!doctype html><button onclick="window.openAppStore()">Play</button>'); ok(check(z, 'tiktok').bad.some(x => /config\.json/.test(x)), 'TikTok without config.json is refused');
    fs.writeFileSync(path.join(z, 'config.json'), '{"playable_orientation":1}'); ok(check(z, 'tiktok').bad.length === 0, 'and passes with it: ' + check(z, 'tiktok').bad);
    fs.rmSync(d, { recursive: true, force: true }); if (!process.exitCode) console.log('ok'); process.exit();
  }
  const t = a.find((x, i) => !x.startsWith('--') && !(a[i - 1] || '').startsWith('--')), net = opt('network'); if (!t || !net || !fs.existsSync(t)) { console.error(`node scripts/adcheck.mjs <ad.html or folder> --network ${Object.keys(NETWORKS).join('|')}`); process.exit(1); }
  const r = check(t, net); if (opt('json')) console.log(JSON.stringify({ network: net, refused: r.bad, look: r.look, bytes: r.size, files: r.files }, null, 1));
  else { r.bad.forEach(x => console.log('REFUSED ' + x)); r.look.forEach(x => console.log('look    ' + x)); console.log(`${r.n.name}: ${(r.size / MB).toFixed(2)} MB, ${r.files} file${r.files === 1 ? '' : 's'}, ${r.bad.length} to fix.`); } process.exit(r.bad.length ? 2 : 0);
}
