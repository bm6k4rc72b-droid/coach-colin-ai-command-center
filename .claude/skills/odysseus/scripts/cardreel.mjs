#!/usr/bin/env node
// The card reel: a true story as 25 to 35 s of photo cards, lines and real photos in, the video, cover and caption out.
// guides/card-reel.md. Rewritten for Odysseus from a reel engine the maker used on a channel (seven looks, Commons photos,
// word-by-word captions, CC0 sound); the rules are the ones that held up there.
//   node scripts/cardreel.mjs new <reel> [--look journal] [--template <template.json>] [--channel "Name"] [--mood warm]
//   node scripts/cardreel.mjs photos <reel>       every card's photo from Wikimedia Commons, licence checked, a rights row each
//   node scripts/cardreel.mjs check <reel>        the rules, exit 2 on any break (build runs it too)
//   node scripts/cardreel.mjs preview <reel>      a sheet of stills, free and not counted as a render: what the maker says yes to
//   node scripts/cardreel.mjs lock <reel> --to <template.json> --yes "<the maker's words>"   the look, locked once, reused after
//   node scripts/cardreel.mjs new <reel> --points 5 --seconds 20 [--look journal]   a tips or list reel: one card a point, the asked
//        length within 10 %, photos optional (a card with none shows its number), a source for every claim
//   node scripts/cardreel.mjs build <reel> [--voice computer] [--words words.json] [--keep-picture]   time to the voice, render, sound,
//        cover, caption; then qc.mjs, delivercheck.mjs and the build record (provenance.mjs), all run here
//   node scripts/cardreel.mjs test
// A reel folder: reel.json (the cards), photos/, sound/voice.(mp3|wav), rights.md, project.json ("format": "card-reel", so the
// send check uses its card-reel mode), out/. At most two renders a reel; stills and --keep-picture are not renders.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { say } from './ways.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), SFX = path.join(HERE, '..', 'vendor', 'sound-effects', 'sfx');
export const LOOKS = ['journal', 'newspaper', 'scrapbook', 'film', 'letter', 'museum', 'ledger'], MOODS = ['warm', 'bittersweet', 'hopeful', 'mystery'];
export const RULES = { total: [25, 35], card: [3, 4], wps: 2.6, gap: 0.35, renders: 2, fit: 0.1, pointMin: 2, tail: 1.0 };
// a line that states a fact needs a source: numbers, percentages, studies, experts, "most people" (guides/card-reel.md, points)
export const CLAIM = /\d|%|\bper ?cent\b|\b(stud(y|ies)|research|scientists?|doctors?|experts?|proven|statistics?|survey|according to|most people|on average|times (more|less|higher|lower))\b/i;
const LOCKED = ['look', 'mood', 'accent', 'channel']; // what a template fixes for every reel after it
// CC BY and BY-SA only: "(?![-\w])" so BY-NC, BY-ND and BY-NC-SA never pass
export const OK_LICENCE = /^(cc0|cc[ -]by(-sa)?(?![-\w])|public domain|pd\b|no restrictions)/i;
const rd = f => JSON.parse(fs.readFileSync(f, 'utf8').replace(/^﻿/, '')), wr = (f, o) => fs.writeFileSync(f, JSON.stringify(o, null, 1) + '\n');
const reelOf = dir => { const f = path.join(dir, 'reel.json'); if (!fs.existsSync(f)) throw Error(`No reel.json in ${dir}: node scripts/cardreel.mjs new ${dir}`); return rd(f) };
const ff = (...a) => { const r = spawnSync('ffmpeg', ['-hide_banner', '-v', 'error', '-y', ...a], { encoding: 'utf8', maxBuffer: 1 << 26 }); if (r.status) throw Error('ffmpeg: ' + (r.stderr || '').trim().split('\n').slice(-2).join(' ')); return r.stderr || '' };
const ffLog = (...a) => spawnSync('ffmpeg', ['-hide_banner', '-y', ...a], { encoding: 'utf8', maxBuffer: 1 << 26 }).stderr || '';
const dur = f => +spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { encoding: 'utf8' }).stdout;
// words a second: the computer voice is slower than a person, and varies with the lines (Windows, 2026-12: 1.85 on long lines,
// 2.2 on short ones); the estimate takes 2.0 and the check before the voice allows for either, the voice is then fitted
export const wpsOf = R => R && R.voice === 'computer' ? 2.0 : RULES.wps;
const spoken = c => String(c.say || '').split(/\s+/).filter(w => /\w/.test(w)).length;
const norm = w => String(w).toLowerCase().replace(/[^a-z0-9]/g, '');

export function newReel(dir, o = {}) {
  if (fs.existsSync(path.join(dir, 'reel.json'))) throw Error(`${dir} already has a reel`);
  const T = o.template ? rd(o.template) : null; if (T && !T.locked) throw Error(`${o.template} is not locked: lock it with the maker's yes first`);
  const look = T ? T.look : (o.look || 'journal'); if (!LOOKS.includes(look)) throw Error(`--look is one of ${LOOKS.join(', ')}`);
  fs.mkdirSync(path.join(dir, 'photos'), { recursive: true }); fs.mkdirSync(path.join(dir, 'sound'), { recursive: true });
  const R = { look, mood: T ? T.mood : (o.mood || 'warm'), accent: T ? T.accent || null : null, channel: T ? T.channel : (o.channel || ''), template: o.template ? path.resolve(o.template) : null, renders: [], caption: '', sources: '',
    ...(+o.seconds > 0 && !o.points ? { asked: +o.seconds } : {}), // the length the maker asked for: the story reel is held to it (±10 %) instead of 25 to 35 s
    photos: { face: 'File:<the Commons file of the person, face visible>.jpg' },
    cards: [{ say: '<the hook, a question, about 3 s spoken>', big: '<the question on the card>?', img: 'face', face: true, fx: 0.5, fy: 0.35 },
      { say: '<one line, 8 to 10 words>', big: '<the line on the card>', img: '<photo key>' },
      { say: '<the payoff, on its own card>', big: '<the payoff>', img: '<photo key>', payoff: true }] };
  if (o.points) { const n = Math.round(+o.points), sec = +o.seconds || 30; if (!(n >= 2 && n <= 12)) throw Error('--points is how many points the reel makes: 2 to 12');
    if (!(sec >= 8 && sec <= 90)) throw Error('--seconds is the asked length: 8 to 90 seconds');
    Object.assign(R, { kind: 'points', points: n, seconds: sec, title: '<the hook on every card, e.g. 5 money mistakes>', ...(o.voice === 'computer' ? { voice: 'computer' } : {}), photos: {}, cards: Array.from({ length: n }, (_, i) => ({ say: `<point ${i + 1}, spoken, about ${Math.max(4, Math.round(((sec - RULES.tail) / n - RULES.gap) * (R.voice === 'computer' ? 1.85 : RULES.wps)))} words>`, big: `<point ${i + 1} on the card, a few words>` })) }) }
  wr(path.join(dir, 'reel.json'), R);
  const pf = path.join(dir, 'project.json'), P = fs.existsSync(pf) ? rd(pf) : { name: path.basename(dir), for: 'shorts', shape: '9:16' };
  wr(pf, { ...P, format: 'card-reel', pipeline: P.pipeline || 'code', seconds: R.seconds || R.asked || P.seconds || 30 });
  const rf = path.join(dir, 'rights.md'); if (!fs.existsSync(rf)) fs.writeFileSync(rf, `# Rights: ${path.basename(dir)}\n\n| Asset | Kind | Source | Licence | Proof | Credit |\n|---|---|---|---|---|---|\n| sound/voice | voice | the maker's voice tool | the maker's own | - | - |\n`);
  return R;
}

// seconds each card speaks: measured (from the voice) or estimated at 2.6 words a second plus a breath
export function seconds(R) { if (R.timing && R.timing.starts.length !== R.cards.length + 1) delete R.timing; // the cards changed since the voice was timed
  return R.timing ? R.cards.map((_, i) => +(R.timing.starts[i + 1] - R.timing.starts[i]).toFixed(2)) : R.cards.map(c => +(spoken(c) / wpsOf(R) + RULES.gap).toFixed(2)) }
// the lines that state a fact (a number, a study, "most people"): each needs a source before the voice is made
export const claims = R => (R.cards || []).map((c, i) => CLAIM.test(c.say || '') && !/^</.test(c.say || '') ? i : -1).filter(i => i >= 0);
// a tips or list reel: one card a point, the asked length within 10 %, at least 2 s a card, a source for every claim
function checkPoints(R, dir) {
  const bad = [], C = R.cards || [], S = seconds(R), est = !R.timing, want = +R.seconds || 30;
  if (!LOOKS.includes(R.look)) bad.push(`look "${R.look}" is not one of ${LOOKS.join(', ')}`);
  if (!R.title || /^</.test(R.title)) bad.push('the reel has no title: the hook shown on every card and the cover ("title", e.g. "5 money mistakes")');
  if (C.length !== R.points) bad.push(`${C.length} cards, but the reel makes ${R.points} points: one card a point`);
  C.forEach((c, i) => { if (!c.say || /^</.test(c.say)) bad.push(`card ${i + 1} has no spoken line yet`); if (!c.big || /^</.test(c.big)) bad.push(`card ${i + 1} has no line on it`);
    else if (S[i] < RULES.pointMin - (est ? 0.3 : 0)) bad.push(`card ${i + 1} speaks ${S[i].toFixed(1)} s${est ? ' (estimated)' : ''}: a card needs at least ${RULES.pointMin} s to be read (add a few words)`) });
  // the asked length: estimated before the voice (the voice is then fitted to it), measured after
  // the asked length: before the voice, the words at the voice's pace must fit with the pauses and pace the build may use (fitPlan);
  // after it, the measured reel within 10 % of the ask
  if (est) { const raw = C.map(c => spoken(c) / wpsOf(R)), P = fitPlan(raw, want, true), aim = want - C.length * RULES.gap - RULES.tail;
    if (!P.fits) bad.push(`the lines take about ${P.sum.toFixed(1)} s to say (at ${wpsOf(R)} words a second), asked ${want} s: write about ${Math.round(Math.abs(P.sum - aim) * wpsOf(R))} words ${P.sum > aim ? 'fewer' : 'more'}`) }
  else { const total = R.timing.starts[R.timing.starts.length - 1]; if (Math.abs(total - want) / want > RULES.fit) bad.push(`the reel runs ${total.toFixed(1)} s, asked ${want} s: more than 10 % off`) }
  const cl = claims(R); if (cl.length && !String(R.sources || '').trim()) bad.push(`card${cl.length > 1 ? 's' : ''} ${cl.map(i => i + 1).join(', ')} state${cl.length > 1 ? '' : 's'} a fact or a number ("${C[cl[0]].say.slice(0, 60)}"): ask the maker where it comes from and put the link or book in "sources" (or reword it as plain advice)`);
  const imgs = C.map(c => c.img).filter(Boolean), dup = imgs.filter((k, i) => imgs.indexOf(k) !== i); if (dup.length) bad.push(`photo ${[...new Set(dup)].join(', ')} is on more than one card`);
  rightsAndTemplate(R, dir, imgs, bad); return bad;
}
export function check(R, dir) {
  if (R.kind === 'points') return checkPoints(R, dir);
  const bad = [], C = R.cards || [], S = seconds(R), est = !R.timing, slack = est ? 0.3 : 0;
  if (!LOOKS.includes(R.look)) bad.push(`look "${R.look}" is not one of ${LOOKS.join(', ')}`);
  const total = R.timing ? R.timing.speechEnd : S.reduce((a, b) => a + b, 0);
  const win = R.asked ? [R.asked * .9, R.asked * 1.1] : RULES.total;
  if (total < win[0] - slack || total > win[1] + slack) bad.push(`the reel speaks ${total.toFixed(1)} s${est ? ' (estimated at 2.6 words a second)' : ''}; ${R.asked ? `the maker asked for ${R.asked} s (${win[0].toFixed(0)} to ${win[1].toFixed(0)}): ${total > win[1] ? 'cut' : 'add'} a few words` : 'a card reel is 25 to 35 s'}`);
  C.forEach((c, i) => { const s = i === C.length - 1 && R.timing ? R.timing.speechEnd - R.timing.starts[i] : S[i];
    if (s < RULES.card[0] - slack || s > RULES.card[1] + slack) bad.push(`card ${i + 1} speaks ${s.toFixed(1)} s${est ? ' (estimated)' : ''}: each card is 3 to 4 s (${s < 3 ? 'add a few words or merge it' : 'split it'})`);
    if (!c.img || /^</.test(c.img)) bad.push(`card ${i + 1} has no photo: every card is its own real photo`);
    if (!c.big || /^</.test(c.big)) bad.push(`card ${i + 1} has no line on it`); });
  const imgs = C.map(c => c.img).filter(Boolean), dup = imgs.filter((k, i) => imgs.indexOf(k) !== i); if (dup.length) bad.push(`photo ${[...new Set(dup)].join(', ')} is on more than one card: every card its own photo`);
  const first = C[0] || {}; if (!first.face || first.fx === undefined || first.fy === undefined) bad.push('card 1 opens on a face: set "face": true and where it is ("fx", "fy", 0 to 1 of the photo)');
  if (!/\?\s*$/.test(first.big || '')) bad.push('card 1 asks a question: its line ends with "?"');
  const pay = C.map((c, i) => c.payoff ? i : -1).filter(i => i >= 0);
  if (pay.length !== 1) bad.push(`${pay.length} payoff cards: exactly one card carries the payoff, on its own`); else if (pay[0] === 0) bad.push('the payoff is on card 1: the first card asks, the payoff answers later');
  rightsAndTemplate(R, dir, imgs, bad);
  return bad;
}
function rightsAndTemplate(R, dir, imgs, bad) {
  for (const k of new Set(imgs)) if (!/^</.test(k) && !(R.photos || {})[k]) bad.push(`photo "${k}" is not in "photos" (its Commons file name)`);
  if (dir) { const rights = fs.existsSync(path.join(dir, 'rights.md')) ? fs.readFileSync(path.join(dir, 'rights.md'), 'utf8') : '';
    for (const k of new Set(imgs)) { if (/^</.test(k)) continue; if (!fs.existsSync(path.join(dir, 'photos', k + '.jpg'))) bad.push(`photos/${k}.jpg is missing: node scripts/cardreel.mjs photos ${dir}`); else { const row = rights.split(/\r?\n/).find(l => l.startsWith(`| photos/${k}.jpg |`)), cols = row ? row.split('|').map(x => x.trim()) : [];
        if (!row) bad.push(`photos/${k}.jpg has no licence row in rights.md`);
        else if (!/commons\.wikimedia\.org/i.test(cols[3] || '') || !OK_LICENCE.test(cols[4] || '')) bad.push(`photos/${k}.jpg: its rights row needs a Wikimedia Commons source and a CC0, public domain, CC BY or CC BY-SA licence (has "${cols[3]}", "${cols[4]}")`) } } }
  if (R.template) { if (!fs.existsSync(R.template)) bad.push(`the template ${R.template} is gone`); else { const T = rd(R.template); for (const k of LOCKED) if ((T[k] || null) !== (R[k] || null)) bad.push(`${k} is "${R[k] || ''}", the locked template says "${T[k] || ''}": the template is changed only with the maker's yes (lock again)`) } }
}

async function photos(dir) {
  const R = reelOf(dir), rf = path.join(dir, 'rights.md'); let rights = fs.existsSync(rf) ? fs.readFileSync(rf, 'utf8') : '';
  R.credits = R.credits || {}; const strip = s => String(s || '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/\s+/g, ' ').trim(), UA = { 'User-Agent': 'OdysseusCardReel/1.0 (video tool; photos credited as licensed)' };
  for (const [key, file] of Object.entries(R.photos || {})) {
    const out = path.join(dir, 'photos', key + '.jpg'); if (/^</.test(key) || /^File:</.test(file)) continue; if (fs.existsSync(out) && R.credits[key]) { console.log('have', key); continue }
    const u = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&redirects=1&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=1600&titles=' + encodeURIComponent(/^File:/.test(file) ? file : 'File:' + file);
    let j = null; for (let tr = 0; tr < 4 && !j; tr++) { await new Promise(r => setTimeout(r, 1000 + tr * 3000)); try { const res = await fetch(u, { headers: UA }); j = res.ok ? await res.json() : null; if (j?.error) j = null; if (!j) console.log('Commons busy, waiting') } catch { console.log('Commons busy, waiting') } }
    const ii = j && Object.values(j.query?.pages || {})[0]?.imageinfo?.[0]; if (!ii) { console.log(`NOT FOUND ${key}: ${file}`); continue }
    const m = ii.extmetadata || {}, lic = strip(m.LicenseShortName?.value), who = strip(m.Artist?.value).split(/ from | \/ |, uploaded/)[0].slice(0, 60) || 'unknown';
    if (!OK_LICENCE.test(lic)) { console.log(`REFUSED ${key}: "${lic}" (only CC0, public domain, CC BY and CC BY-SA)`); continue }
    const img = await fetch(ii.thumburl || ii.url, { headers: UA });
    if (!img.ok || !/^image\//.test(img.headers.get('content-type') || '')) { console.log(`NOT FETCHED ${key}: ${img.status} ${img.headers.get('content-type') || ''} (try again later)`); continue }
    fs.writeFileSync(out, Buffer.from(await img.arrayBuffer()));
    R.credits[key] = { file, author: who, licence: lic, page: ii.descriptionurl };
    const row = `| photos/${key}.jpg | image | ${ii.descriptionurl} | ${lic} | ${ii.descriptionurl} | ${/^unknown/i.test(who) ? '-' : who} |`;
    rights = rights.includes(`photos/${key}.jpg`) ? rights.replace(new RegExp(`^\\| photos/${key}\\.jpg .*$`, 'm'), row) : rights.trimEnd() + '\n' + row + '\n';
    console.log(`got ${key}: ${who}, ${lic}`);
  }
  fs.writeFileSync(rf, rights); wr(path.join(dir, 'reel.json'), R);
}

// the words heard in the voice, from whisper.cpp (transcript.mjs), whisperX or a plain list
export function readWords(f) {
  const J = rd(f), toS = t => { const m = String(t).match(/(\d+):(\d\d):(\d\d)[.,](\d+)/); return m ? +m[1] * 3600 + +m[2] * 60 + +m[3] + +('0.' + m[4]) : +t };
  if (J.transcription) return J.transcription.map(x => ({ w: x.text.trim(), s: toS(x.timestamps.from), e: toS(x.timestamps.to) })).filter(x => /\w/.test(x.w));
  const L = Array.isArray(J) ? J : J.words || J.segments?.flatMap(s => s.words || []) || [];
  return L.map(x => ({ w: String(x.word ?? x.w ?? x.text).trim(), s: +(x.start ?? x.s), e: +(x.end ?? x.e) })).filter(x => /\w/.test(x.w) && Number.isFinite(x.s));
}
// each card starts just before its first words are heard; captions in chunks of up to three, broken at a cut, punctuation or a pause
export function timeCards(R, W, tail = 2.0, lead = 0.15) {
  const starts = [0]; let at = 0, found = 0;
  for (let k = 1; k < R.cards.length; k++) { const want = R.cards[k].say.split(/\s+/).map(norm).filter(Boolean).slice(0, 3);
    // all of the first words heard in order first; two of three only when the voice misheard one (repeated phrases match the wrong card otherwise)
    const hits = i => { const got = W.slice(i, i + want.length).map(x => norm(x.w)); return want.filter((x, n) => got[n] === x).length };
    let i = -1; for (let j = at; j < W.length && i < 0; j++) if (hits(j) === want.length) i = j;
    for (let j = at; j < W.length && i < 0; j++) if (hits(j) >= Math.min(2, want.length)) i = j;
    if (i >= 0) { starts[k] = +(W[i].s - 0.12 + lead).toFixed(3); at = i + 1; found++ }
    if (starts[k] === undefined) throw Error(`card ${k + 1}'s first words ("${want.join(' ')}") were not heard in the voice: the voice and reel.json differ`) }
  const speechEnd = +(W[W.length - 1].e + lead).toFixed(3); starts.push(+(speechEnd + tail).toFixed(3));
  const words = []; let g = 0, c = 0, k = 1;
  W.forEach((x, i) => { const s = +(x.s + lead).toFixed(3); let cut = false; while (k < starts.length - 1 && s >= starts[k] - 0.05) { k++; cut = true }
    if (i && (c >= 3 || cut || /[.,;:?!]$/.test(W[i - 1].w) || x.s - W[i - 1].e > 0.35)) { g++; c = 0 }
    words.push({ w: x.w.replace(/[.,;:]+$/, ''), s, e: +(x.e + lead).toFixed(3), g, c: c++ }) });
  return { starts, speechEnd, words, found };
}

function pageData(dir, R, timing) {
  const starts = timing ? timing.starts : (() => { const a = [0]; seconds(R).forEach(s => a.push(+(a[a.length - 1] + s).toFixed(2))); a[a.length - 1] += 2; return a })();
  const cards = R.cards.map((c, i) => ({ ...c, ...(R.kind === 'points' ? { num: i + 1, of: R.cards.length } : {}), credit: R.credits?.[c.img] ? `Photo: ${/^unknown/i.test(R.credits[c.img].author) ? '' : R.credits[c.img].author + ', '}${R.credits[c.img].licence}` : '' }));
  fs.copyFileSync(path.join(HERE, 'cardreel.html'), path.join(dir, 'film.html'));
  fs.writeFileSync(path.join(dir, 'cardreel.data.js'), 'window.REEL = ' + JSON.stringify({ title: R.kind === 'points' ? R.title : '', look: R.look, accent: R.accent, channel: R.channel, cards, starts, words: timing ? timing.words : [] }) + ';\n');
  return starts;
}

// an original piano bed, written in code: a chord on every card, the key by mood, home at the end
function score(file, starts, mood) {
  const SR = 48000, END = starts[starts.length - 1], N = Math.round(SR * END), mus = new Float32Array(N), hz = n => 440 * 2 ** ((n - 69) / 12);
  const add = (t0, len, f) => { const a = Math.round(t0 * SR), b = Math.min(N, a + Math.round(len * SR)); for (let i = Math.max(0, a); i < b; i++) mus[i] += f((i - a) / SR) };
  const note = (t0, m, v, dec) => add(t0, dec * 2.4, t => { const e = Math.min(1, t / 0.008) * Math.exp(-t / dec * 1.5), f = hz(m); return v * e * (Math.sin(2 * Math.PI * f * t) + 0.35 * Math.sin(4 * Math.PI * f * t) * Math.exp(-t * 1.8)) });
  const K = { warm: [[53, 60, 65, 69], [50, 57, 62, 65], [46, 58, 62, 65], [48, 55, 60, 64]], bittersweet: [[45, 57, 60, 64], [41, 57, 60, 65], [48, 55, 60, 64], [43, 55, 59, 62]], hopeful: [[41, 57, 60, 65], [48, 55, 60, 64], [43, 55, 59, 62], [45, 57, 60, 64]], mystery: [[50, 57, 62, 65], [46, 58, 62, 65], [43, 55, 58, 62], [45, 57, 61, 64]] }[mood] || [[53, 60, 65, 69]];
  starts.slice(0, -1).forEach((t, i) => { const ch = K[i % K.length]; note(t, ch[0] - 12, 0.07, 3.2); ch.slice(1).forEach((m, j) => note(t + 0.05 * j, m, 0.045, 2.6)) });
  K[0].forEach((m, j) => note(END - 4 + 0.12 * j, m, 0.05, 3.6));
  for (let i = 0; i < N; i++) { const left = END - 0.2 - i / SR; if (left < 2) mus[i] *= Math.max(0, left / 2) }
  const d = Buffer.alloc(44 + N * 2); d.write('RIFF', 0); d.writeUInt32LE(36 + N * 2, 4); d.write('WAVEfmt ', 8); d.writeUInt32LE(16, 16); d.writeUInt16LE(1, 20); d.writeUInt16LE(1, 22); d.writeUInt32LE(SR, 24); d.writeUInt32LE(SR * 2, 28); d.writeUInt16LE(2, 32); d.writeUInt16LE(16, 34); d.write('data', 36); d.writeUInt32LE(N * 2, 40);
  for (let i = 0; i < N; i++) d.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(mus[i] * 32767))), 44 + i * 2); fs.writeFileSync(file, d);
}
const CUT_SOUND = { journal: ['tick/fs528561.ogg', 0.5], newspaper: ['transition/fs-702773-swipe-wav.ogg', 0.35], scrapbook: ['transition/fs-786514-swoosh-v2.ogg', 0.3], film: ['whoosh/fs393811.ogg', 0.4], letter: ['transition/fs-816262-broomstick-whoosh-3-quiet-okm1.ogg', 0.5], museum: ['whoosh/fs-683101-quick-woosh.ogg', 0.3], ledger: ['transition/fs-702773-swipe-wav.ogg', 0.3] };

// the free computer voice, one card at a time, fitted to the asked length: the pauses between cards first (0.2 to 0.9 s, the end
// 0.6 to 2 s), then the pace (0.85 to 1.2 times) when pauses alone cannot; past that it stops and says how many words to change.
// Returns the words heard with their times, as a transcript would (the voice is written to sound/voice.wav).
export function fitPlan(raw, want, est = false) {
  // est: words counted, not heard; the voice's pace varies about 10 % either way, so the check before it allows that much more
  const n = raw.length, sum = raw.reduce((a, b) => a + b, 0), room = s => want - s, ok = s => room(s) >= n * 0.2 + 0.6 && room(s) <= n * 1.2 + 1.5, lo = est ? 0.75 : 0.85, hi = est ? 1.33 : 1.2;
  let f = 1; if (!ok(sum)) { f = sum / (want - n * RULES.gap - RULES.tail); if (!(f >= lo && f <= hi)) return { f, fits: false, sum } }
  const d = raw.map(x => x / f), left = room(d.reduce((a, b) => a + b, 0)), gap = Math.max(0.2, Math.min(1.2, (left - RULES.tail) / n)), tail = Math.max(0.6, Math.min(1.5, left - gap * n));
  const at = [0]; d.forEach((x, i) => at.push(+(at[i] + x + (i < n - 1 ? gap : tail)).toFixed(3)));
  return { f, fits: true, sum, d, gap, tail, at };
}
function voiceComputer(dir, R) {
  const SND = path.join(dir, 'sound'), want = +R.seconds || 30, cw = i => path.join(SND, `card${i + 1}`);
  console.log(`Voicing ${R.cards.length} cards with the computer voice...`);
  R.cards.forEach((c, i) => { fs.writeFileSync(cw(i) + '.txt', c.say); say(cw(i) + '.txt', cw(i) + '.raw.wav') });
  const raw = R.cards.map((_, i) => dur(cw(i) + '.raw.wav')), P = fitPlan(raw, want);
  if (!P.fits) { const words = R.cards.reduce((a, c) => a + spoken(c), 0), aim = want - R.cards.length * RULES.gap - RULES.tail, k = Math.round(Math.abs(P.sum - aim) * words / P.sum);
    throw Error(`The lines take ${P.sum.toFixed(1)} s to say, and the reel is asked at ${want} s: write about ${k} words ${P.sum > aim ? 'fewer' : 'more'} across the cards, then build again`) }
  R.cards.forEach((_, i) => ff('-i', cw(i) + '.raw.wav', '-af', `${P.f === 1 ? 'anull' : 'atempo=' + P.f.toFixed(4)},aformat=sample_rates=48000:channel_layouts=mono`, cw(i) + '.wav'));
  const voice = path.join(SND, 'voice.wav'), n = R.cards.length;
  ff(...R.cards.flatMap((_, i) => ['-i', cw(i) + '.wav']), '-filter_complex', R.cards.map((_, i) => `[${i}:a]adelay=${Math.round(P.at[i] * 1000)}:all=1[a${i}]`).join(';') + ';' + R.cards.map((_, i) => `[a${i}]`).join('') + `amix=inputs=${n}:normalize=0,apad=whole_dur=${P.at[n]}`, '-t', String(P.at[n]), '-ar', '48000', voice);
  // each card's words, spread over its own voice by their share of the letters
  const W = []; R.cards.forEach((c, i) => { const ws = c.say.split(/\s+/).filter(w => /\w/.test(w)), L = ws.reduce((a, w) => a + w.length + 1, 0); let t = P.at[i];
    ws.forEach(w => { const len = P.d[i] * (w.length + 1) / L; W.push({ w, s: +t.toFixed(3), e: +(t + len * 0.92).toFixed(3) }); t += len }) });
  if (P.f !== 1) console.log(`The voice was set ${P.f > 1 ? 'a little faster' : 'a little slower'} (${Math.round(Math.abs(P.f - 1) * 100)} %) to fit ${want} s.`);
  return { W, voice, tail: +(P.at[n] - W[W.length - 1].e - 0.15).toFixed(3) };
}

function build(dir, o) {
  const R = reelOf(dir), keep = o['keep-picture'] && fs.existsSync(path.join(dir, 'out', 'picture.mp4')), pts = R.kind === 'points';
  // a one-off tips reel needs no locked look; a channel's reels lock it once (cardreel.mjs lock) and keep it
  if (!pts && (!R.template || !fs.existsSync(R.template) || !rd(R.template).locked)) throw Error(`The look is not locked. Show the maker the preview (node scripts/cardreel.mjs preview ${dir}), then lock it with their yes: node scripts/cardreel.mjs lock ${dir} --to <template.json> --yes "<their words>"`);
  if (!keep && (R.renders || []).length >= RULES.renders) throw Error(`${R.renders.length} renders already (the most a card reel gets is ${RULES.renders}). Fix the sound or caption with --keep-picture; a new picture needs the maker's yes to start a new reel version`);
  // the rules on the written lines first, so nothing is voiced that would be refused (a claim with no source, the wrong count)
  { const pre = check({ ...R, timing: undefined }, dir); if (pre.length) { console.log('Before the voice:\n- ' + pre.join('\n- ')); throw Error(`The reel breaks ${pre.length} of its rules (listed above); nothing was voiced or made`) } }
  fs.writeFileSync(path.join(dir, 'sound', 'script.txt'), R.cards.map(c => 'HEAR: ' + c.say).join('\n') + '\n');
  if (o.voice && o.voice !== true) R.voice = o.voice; const comp = R.voice === 'computer';
  if (R.voice && !comp) throw Error(`--voice is "computer" (the free voice built into the computer), or leave it out and put the maker's own voice file in ${path.join(dir, 'sound')}`);
  let voice, W, tail = pts ? RULES.tail : 2.0;
  // 1. the words heard, the cards timed to them, the rules checked on the real timing
  if (comp) ({ voice, W, tail } = voiceComputer(dir, R));
  else { voice = ['voice.wav', 'voice.mp3', 'voice.m4a'].map(f => path.join(dir, 'sound', f)).find(f => fs.existsSync(f)); if (!voice) throw Error(`No voice in ${path.join(dir, 'sound')}: the maker's voice tool reads sound/script.txt (written now), or build with --voice computer for the free one`);
    let wf = o.words; if (!wf) { const t = spawnSync(process.execPath, [path.join(HERE, 'transcript.mjs'), voice, path.join(dir, 'sound', 'script.txt'), '--reuse'], { encoding: 'utf8' }); wf = voice + '.transcript.json'; if (!fs.existsSync(wf)) throw Error('The voice could not be heard (transcript.mjs): ' + ((t.stdout || '') + (t.stderr || '')).trim().split('\n').slice(-2).join(' ') + '. Or give the word times with --words') }
    W = readWords(wf) }
  const T = timeCards(R, W, tail); R.timing = { starts: T.starts, speechEnd: T.speechEnd };
  const bad = check(R, dir); if (bad.length) { console.log("On the voice's real timing:\n- " + bad.join('\n- ')); throw Error(`The reel breaks ${bad.length} of its rules on the voice's real timing (listed above); nothing was rendered`) }
  // the kept picture has the old cuts and captions burned in: it only fits a voice timed the same, to the frame
  if (keep) { const P = R.pictureTiming; if (!P || P.length !== T.starts.length || P.some((t, i) => Math.abs(t - T.starts[i]) > 1 / 24)) throw Error('The voice is timed differently from the kept picture (its cards and captions would be out of step): a new picture needs a render, or the old voice back') }
  pageData(dir, R, T); const OUT = path.join(dir, 'out'); fs.mkdirSync(OUT, { recursive: true });
  // 2. the picture (one of two), counted the moment it is made
  const pic = path.join(OUT, 'picture.mp4');
  if (!keep) { R.renders = [...(R.renders || []), new Date().toISOString()]; wr(path.join(dir, 'reel.json'), R);
    const n = Math.max(1, Math.ceil((T.starts[T.starts.length - 1] || 30) * 2.5 / 60)), t0 = Date.now(); console.log(`Working on the pictures, about ${n} minute${n > 1 ? 's' : ''}.`);
    const r = spawnSync(process.execPath, [path.join(HERE, 'render.mjs'), path.join(dir, 'film.html'), pic, '--shape', '9:16', '--fps', '24'], { encoding: 'utf8', maxBuffer: 1 << 26 }); if (r.status) throw Error('render.mjs failed (it still counts as a render): ' + ((r.stderr || r.stdout || '').trim().split('\n').slice(-1)[0] || ''));
    console.log(`  the pictures: done (${Math.round((Date.now() - t0) / 1000)} s).`);
    R.pictureTiming = T.starts; wr(path.join(dir, 'reel.json'), R) }
  // 3. sound: the voice on top, an original piano bed ducked under it, room tone, a CC0 sound on each cut and on the payoff
  const END = T.starts[T.starts.length - 1], SND = path.join(dir, 'sound'), A = 'aformat=sample_rates=48000:channel_layouts=mono';
  score(path.join(SND, 'music.wav'), T.starts, R.mood);
  const fx = [['impact/kenney-impact-impactsoft-heavy-000.ogg', 0, 0.45], ...T.starts.slice(1, -1).map(t => [CUT_SOUND[R.look][0], Math.max(0, t - 0.06), CUT_SOUND[R.look][1]])];
  const pi = R.cards.findIndex(c => c.payoff); if (pi >= 0) fx.push(['pop/kenney-interface-pluck-001.ogg', T.starts[pi] + 0.4, 0.4]);
  const ins = ['-i', voice, '-i', path.join(SND, 'music.wav'), '-stream_loop', '-1', '-i', path.join(SFX, 'ambience', 'fs-329533-room-tone-in-an-apartment-livi.ogg'), ...fx.flatMap(f => ['-i', path.join(SFX, f[0])])];
  let fg = `[0:a]${A},adelay=150:all=1,apad=whole_dur=${END}[v];[v]asplit=2[v1][vs];[1:a]${A},volume=0.9[m0];[m0][vs]sidechaincompress=threshold=0.04:ratio=5:attack=30:release=400[m];[2:a]${A},atrim=0:${END},volume=0.5[r];`;
  const labs = ['[v1]', '[m]', '[r]']; fx.forEach((f, k) => { fg += `[${k + 3}:a]${A},adelay=${Math.round(f[1] * 1000)}:all=1,volume=${f[2]}[s${k}];`; labs.push(`[s${k}]`) });
  fg += `${labs.join('')}amix=inputs=${labs.length}:normalize=0:duration=first,atrim=0:${END}[out]`;
  const raw = path.join(SND, 'mixraw.wav'), mix = path.join(SND, 'mix.wav'); ff(...ins, '-filter_complex', fg, '-map', '[out]', '-ar', '48000', raw);
  const mI = +((ffLog('-i', raw, '-af', 'ebur128', '-f', 'null', '-').match(/I:\s+(-?[\d.]+) LUFS/g) || ['I: -20']).pop().split(/\s+/)[1]);
  // the loudness phones expect (-14): the gain, the peaks held under -1.5 by a limiter, measured again and the shortfall added, up
  // to four times (one gain then the limiter left speech-heavy mixes near -17; loudnorm on a 20 s clip landed near -18)
  const lufs = f => +((ffLog('-i', f, '-af', 'ebur128', '-f', 'null', '-').match(/I:\s+(-?[\d.]+) LUFS/g) || ['I: -70']).pop().split(/\s+/)[1]);
  for (let k = 0, gain = -14 - mI; k < 4; k++) { ff('-i', raw, '-af', `volume=${gain.toFixed(2)}dB,alimiter=limit=0.84:attack=2:release=60:level=disabled`, '-ar', '48000', mix); const m = lufs(mix); if (Math.abs(m + 14) < 0.4) break; gain += -14 - m }
  // 4. the reel, its cover (the first card: a face and a question) and the caption with every photo credited
  const name = path.basename(path.resolve(dir)), fin = path.join(OUT, name + '.mp4');
  ff('-i', pic, '-i', mix, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-t', String(END), '-movflags', '+faststart', fin);
  ff('-ss', '0.1', '-i', fin, '-frames:v', '1', '-q:v', '2', path.join(OUT, 'cover.jpg'));
  const used = [...new Set(R.cards.map(c => c.img))].map(k => R.credits?.[k]).filter(Boolean), who = [...new Set(used.map(c => c.author).filter(a => a && !/^unknown/i.test(a)))].join(', '), lics = [...new Set(used.map(c => c.licence))].join(', ');
  fs.writeFileSync(path.join(OUT, 'caption.txt'), `${(R.caption || '').trim()}${!used.length ? '' : who ? `\n\nPhotos: ${who} (${lics}, Wikimedia Commons).` : `\n\nPhotos: Wikimedia Commons (${lics}).`}${R.sources ? `\n\n${pts ? 'Sources' : 'Story'}: ${R.sources}.` : ''}\n`.replace(/^\n+/, ''));
  if (pts) { // a tips reel goes out with the same package as light mode: a title, a description with a removable credit line
    const capt = (R.caption || '').trim() || `${R.title}\n\n${R.cards.map((c, i) => `${i + 1}. ${c.big}`).join('\n')}`;
    if (!(R.caption || '').trim()) fs.writeFileSync(path.join(OUT, 'caption.txt'), capt + (R.sources ? `\n\nSources: ${R.sources}.` : '') + '\n');
    fs.writeFileSync(path.join(OUT, 'title.txt'), R.title + '\n');
    fs.writeFileSync(path.join(OUT, 'description.txt'), capt + (R.sources ? `\n\nSources: ${R.sources}.` : '') + (/^(no|off|false)$/i.test(o.credit || '') ? '' : '\n\nMade with Odysseus, free: https://github.com/shihaanhussain/odysseus') + '\n') }
  wr(path.join(dir, 'reel.json'), R);
  // 5. the checks, run here and not left to anyone: qc (flashing, frames), the delivered file measured (it plays to the end, the
  // length, the size, the sound level), and the build record that shows the file comes from its sources and was not patched after
  const run = (s, a) => spawnSync(process.execPath, [path.join(HERE, s), ...a], { encoding: 'utf8' }), last = r => ((r.stdout || '') + (r.stderr || '')).trim().split('\n').filter(Boolean).slice(-1)[0] || '';
  const qc = run('qc.mjs', [fin, '--project', dir]), dc = run('delivercheck.mjs', [fin, '--seconds', END.toFixed(3), '--fps', '24', '--lufs', '-14']);
  const pv = run('provenance.mjs', ['record', fin, '--from', ['reel.json', 'film.html', 'cardreel.data.js', path.join('sound', 'mix.wav'), 'photos'].map(f => path.join(dir, f)).join(','), '--by', 'cardreel.mjs']);
  // R2: the hand-over gate runs here, on this exact file, after qc and the build record: "ready" is printed only when it passes
  const fa = run('framegate.mjs', ['audit', fin]), ho = run('framegate.mjs', ['handover', fin, '--project', dir]);
  const want = +R.seconds || +R.asked, lenOk = !want || Math.abs(END - want) / want <= RULES.fit;
  fs.writeFileSync(path.join(OUT, 'checks.txt'), [`qc exit ${qc.status}`, qc.stdout, `delivercheck exit ${dc.status}`, dc.stdout, dc.stderr, `provenance exit ${pv.status}`, pv.stdout, `framegate audit exit ${fa.status}`, fa.stdout, `handover exit ${ho.status}`, ho.stdout].join('\n'));
  console.log(`Card reel ${name}: ${END.toFixed(1)} s${pts ? ` (asked ${want} s)` : ''}, ${R.cards.length} cards, look ${R.look}, picture ${R.renders.length} of ${RULES.renders}. qc ${qc.status === 0 ? 'PASS' : 'FAIL'}, delivered file ${dc.status === 0 ? 'PASS' : 'FAIL'}, build record ${pv.status === 0 ? 'written' : 'FAILED'}, hand-over ${ho.status === 0 ? 'PASS' : 'FAIL'}.\n  ${fin}\n  ${path.join(OUT, 'cover.jpg')}\n  ${path.join(OUT, 'caption.txt')}\n  checks: ${path.join(OUT, 'checks.txt')}`);
  if (qc.status || dc.status || pv.status || ho.status || !lenOk) { console.log(`REFUSED, not to be sent: ${[qc.status && 'qc: ' + last(qc), dc.status && 'delivered file: ' + last(dc), pv.status && 'build record: ' + last(pv), ho.status && 'hand-over: ' + ((ho.stdout.match(/NOT READY TO SEND: (.*)/) || [])[1] || last(ho)), !lenOk && `${END.toFixed(1)} s is more than 10 % from the asked ${want} s`].filter(Boolean).join('; ')}`); process.exitCode = 2; return }
  console.log(`For the maker: your reel is ready, ${END.toFixed(0)} seconds, ${R.cards.length} cards, upright for phones. It was checked before showing you: it plays clean to the end, the length${pts ? ' matches what you asked' : ' is right'}, the sound level suits phones and nothing flashes. Free: nothing was paid for or uploaded.${pts ? ` Next to it: the title, a description (its last line is a "Made with Odysseus" credit, yours to keep or delete), the caption and a cover picture.` : ' The caption to post with it is next to it.'} Nothing was posted; you post it.`);
}

function selfTest() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'cardreel test ')), fail = [], ok = (c, m) => { if (!c) fail.push(m) };
  try {
    const dir = path.join(d, 'reel'); newReel(dir, { look: 'ledger', channel: 'Test' });
    ok(rd(path.join(dir, 'project.json')).format === 'card-reel', 'a new reel declares format card-reel');
    const line = n => Array.from({ length: n }, (_, i) => ['the', 'farmer', 'walked', 'north', 'for', 'nine', 'days', 'without', 'rest', 'again'][i % 10]).join(' ');
    const R = reelOf(dir); R.photos = {}; R.cards = Array.from({ length: 9 }, (_, i) => ({ say: `w${i} ` + line(7), big: i ? `Line ${i}` : 'Who walked nine days?', img: 'p' + i, ...(i ? {} : { face: true, fx: 0.5, fy: 0.3 }), ...(i === 8 ? { payoff: true } : {}) }));
    R.cards.forEach(c => { R.photos[c.img] = 'File:x.jpg' });
    ok(check(R).length === 0, 'nine cards of 8 words, a face and a question first, one payoff: within the rules: ' + check(R).join('; '));
    ok(check({ ...R, cards: R.cards.map((c, i) => i ? c : { ...c, big: 'Who walked nine days.' }) }).some(b => /asks a question/.test(b)), 'card 1 without a question is refused');
    ok(check({ ...R, cards: R.cards.map((c, i) => i ? c : { ...c, face: false }) }).some(b => /opens on a face/.test(b)), 'card 1 without a face is refused');
    ok(check({ ...R, cards: R.cards.map(c => ({ ...c, payoff: false })) }).some(b => /0 payoff cards/.test(b)), 'no payoff card is refused');
    ok(check({ ...R, cards: R.cards.map((c, i) => i === 3 ? { ...c, img: 'p2' } : c) }).some(b => /on more than one card/.test(b)), 'a photo used twice is refused');
    ok(check({ ...R, cards: R.cards.map((c, i) => i === 4 ? { ...c, say: line(20) } : c) }).some(b => /card 5 speaks/.test(b)), 'a card of 20 words is refused (over 4 s)');
    ok(check({ ...R, cards: R.cards.slice(0, 5).concat([{ ...R.cards[8] }]) }).some(b => /a card reel is 25 to 35 s/.test(b)), 'a reel of 6 cards is too short');
    ok(check(R, dir).some(b => /photos\/p0\.jpg is missing/.test(b)), 'a photo not fetched is refused');
    fs.writeFileSync(path.join(dir, 'photos', 'p0.jpg'), 'x'); ok(check(R, dir).some(b => /photos\/p0\.jpg has no licence row/.test(b)), 'a photo with no licence row is refused');
    ok(!['CC BY-NC 4.0', 'CC BY-ND 2.0', 'CC BY-NC-SA 3.0', 'All rights reserved'].some(l => OK_LICENCE.test(l)) && ['CC0', 'CC BY 4.0', 'CC BY-SA 4.0', 'Public domain'].every(l => OK_LICENCE.test(l)), 'only CC0, public domain, CC BY and CC BY-SA licences pass');
    fs.appendFileSync(path.join(dir, 'rights.md'), '| photos/p0.jpg | image | my own scan | All rights reserved | - | - |\n'); ok(check(R, dir).some(b => /p0\.jpg: its rights row needs a Wikimedia Commons source/.test(b)), 'a hand-typed row with no Commons source or open licence is refused');
    ok(check({ ...R, cards: R.cards.map((c, i) => i === 8 ? { ...c, say: 'Yes.' } : c) }).some(b => /card 9 speaks/.test(b)), 'a one-word payoff is refused (the tail does not count as speaking)');
    // timing: each card starts just before its first words; captions in chunks of up to three
    const W = []; let t = 0.2; R.cards.forEach(c => { c.say.split(' ').forEach(w => { W.push({ w, s: t, e: t + 0.3 }); t += 0.36 }); t += 0.3 });
    const TT = timeCards(R, W); ok(TT.found === 8 && Math.abs(TT.starts[1] - (W[8].s + 0.03)) < 1e-6 && TT.words.every(x => x.c < 3), 'cards timed to their first words, captions three at a time');
    R.timing = { starts: TT.starts, speechEnd: TT.speechEnd };
    ok(check({ ...R, asked: 20 }, dir).some(b => /asked for 20 s/.test(b)) && !check({ ...R, asked: Math.round(TT.speechEnd) }, dir).some(b => /asked for/.test(b)), 'the length the maker asked for holds a story reel');
    ok(seconds(R).slice(0, -1).every(s => s > 2.9 && s < 3.5), 'measured card lengths come from the voice: ' + seconds(R).join(', '));
    const R4 = { ...R, timing: { ...R.timing }, cards: [...R.cards, { ...R.cards[3], img: 'p9' }] }; ok(seconds(R4).every(Number.isFinite) && !R4.timing, 'a card added after the voice was timed drops the old timing');
    let threw = false; try { timeCards({ cards: [R.cards[0], { say: 'nothing like this at all' }] }, W) } catch (e) { threw = /were not heard/.test(e.message) } ok(threw, 'a card whose words are not in the voice is refused');
    fs.writeFileSync(path.join(d, 'w1.json'), JSON.stringify({ transcription: [{ text: ' Hello', timestamps: { from: '00:00:01,200', to: '00:00:01,500' } }] }));
    fs.writeFileSync(path.join(d, 'w2.json'), JSON.stringify([{ word: 'Hello', start: 1.2, end: 1.5 }]));
    ok(readWords(path.join(d, 'w1.json'))[0].s === 1.2 && readWords(path.join(d, 'w2.json'))[0].e === 1.5, 'whisper.cpp and whisperX word times are both read');
    // the template: locked once, then every reel from it keeps its look
    threw = false; try { build(dir, {}) } catch (e) { threw = /not locked/.test(e.message) } ok(threw, 'no build before the look is locked');
    const tpl = path.join(d, 'template.json'); lock(dir, tpl, 'yes, keep this look'); const R2 = newReel(path.join(d, 'reel2'), { template: tpl });
    ok(R2.look === 'ledger' && R2.channel === 'Test', 'a new reel from the template takes its look');
    ok(check({ ...R2, look: 'film' }).some(b => /locked template says "ledger"/.test(b)), 'a reel that drifts from its locked template is refused');
    threw = false; try { lock(path.join(d, 'reel2'), tpl, '') } catch (e) { threw = /maker's own words/.test(e.message) } ok(threw, 'a lock without the maker\'s words is refused');
    // a tips or list reel: one card a point, the asked length, a source for every claim, no locked look needed
    const pd = path.join(d, 'tips'), P = newReel(pd, { points: 5, seconds: 20, voice: 'computer' });
    ok(P.kind === 'points' && P.cards.length === 5 && rd(path.join(pd, 'project.json')).seconds === 20, 'a 5-point reel of 20 s starts with 5 cards');
    P.title = '5 money mistakes'; P.cards = ['No emergency fund at all.', 'Paying only the minimum.', 'Subscriptions you forgot about.', 'Buying things to feel better.', 'Saving only what is left.'].map((s, i) => ({ say: `${['One', 'Two', 'Three', 'Four', 'Five'][i]}. ${s}`, big: s }));
    ok(check(P, pd).length === 0, 'five short points fit 20 s: ' + check(P, pd).join('; '));
    ok(check({ ...P, cards: P.cards.slice(0, 4) }).some(b => /4 cards, but the reel makes 5 points/.test(b)), 'four cards for five points is refused');
    ok(check({ ...P, cards: P.cards.map(c => ({ ...c, say: c.say + ' ' + line(14) })) }).some(b => /words fewer/.test(b)), 'lines far too long for 20 s are refused with how many words to cut');
    const C2 = { ...P, cards: P.cards.map((c, i) => i === 1 ? { ...c, say: 'Two. Paying only the minimum on a 24% card.' } : c) };
    ok(check(C2).some(b => /card 2 states a fact or a number/.test(b)), 'a line with a number and no source is refused (ask the maker)');
    ok(check({ ...C2, sources: 'https://www.consumerfinance.gov/' }).length === 0, 'the same line with a source passes');
    ok(check({ ...P, title: '' }).some(b => /no title/.test(b)), 'a points reel with no title is refused');
    const F = fitPlan([3, 3, 3, 3, 3], 20); ok(F.fits && F.f === 1 && Math.abs(F.at[5] - 20) / 20 <= 0.1, 'fifteen seconds of speech fits 20 s with pauses alone: ' + F.at.join(','));
    const F2 = fitPlan([4, 4, 4, 4, 4], 20); ok(F2.fits && F2.f > 1 && F2.f <= 1.2 && Math.abs(F2.at[5] - 20) / 20 <= 0.1, 'twenty seconds of speech fits 20 s a little faster');
    ok(!fitPlan([6, 6, 6, 6, 6], 20).fits && !fitPlan([1, 1, 1, 1, 1], 20).fits, 'speech far from the asked length is not stretched: it asks for fewer or more words');
    threw = false; try { build(pd, {}) } catch (e) { threw = /not locked/.test(e.message) } ok(!threw, 'a one-off tips reel builds without a locked look');
    const R3 = reelOf(dir); R3.renders = ['a', 'b']; wr(path.join(dir, 'reel.json'), R3); threw = false; try { build(dir, {}) } catch (e) { threw = /2 renders already/.test(e.message) } ok(threw, 'a third render is refused');
  } finally { fs.rmSync(d, { recursive: true, force: true }) }
  if (fail.filter(Boolean).length) { console.log('cardreel self-test: FAILED\n' + fail.join('\n')); process.exit(2) }
  console.log('cardreel self-test: ok (the rules, face and question first, one payoff, a photo and a licence row a card, timing to the voice, the locked template, two renders at most; tips reels: one card a point, the asked length, a source for every fact)');
}

export function lock(dir, to, yes) {
  if (!yes || String(yes).trim().split(/\s+/).length < 2) throw Error("--yes takes the maker's own words agreeing to this look (at least two words), after they saw the preview");
  const R = reelOf(dir), T = { look: R.look, mood: R.mood, accent: R.accent || null, channel: R.channel || '', locked: { yes: String(yes).trim(), on: new Date().toISOString().slice(0, 10), from: path.resolve(dir) } };
  wr(to, T); R.template = path.resolve(to); wr(path.join(dir, 'reel.json'), R); return T;
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) {
  const a = process.argv.slice(2), o = {}, pos = []; for (let i = 0; i < a.length; i++) if (a[i].startsWith('--')) { const k = a[i].slice(2); o[k] = a[i + 1] === undefined || a[i + 1].startsWith('--') ? true : a[++i] } else pos.push(a[i]);
  const [cmd, dir] = pos, use = 'node scripts/cardreel.mjs new|photos|check|preview|lock|build <reel> | test   (see the top of this file)';
  if (cmd === 'test') selfTest();
  else if (!dir) { console.error(use); process.exit(1) }
  else if (cmd === 'new') { const R = newReel(dir, o); if (R.kind === 'points') console.log(`New ${R.points}-point reel of ${R.seconds} s in ${dir}: fill reel.json, one card a point ("say": the spoken line, about ${R.cards[0].say.match(/about (\d+)/)[1]} words; "big": the few words on the card); a fact or a number needs "sources". Then: node scripts/cardreel.mjs build ${dir} --voice computer (or the maker's own voice file in sound/)`); else console.log(`New card reel in ${dir}: fill reel.json (8 to 11 cards, 8 to 10 words each, a face and a question first, the payoff on its own card), then: node scripts/cardreel.mjs photos ${dir}`) }
  else if (cmd === 'photos') await photos(dir);
  else if (cmd === 'check') { const bad = check(reelOf(dir), dir); console.log(bad.length ? 'Card reel: ' + bad.length + ' to fix\n- ' + bad.join('\n- ') : 'Card reel: within the rules (' + (seconds(reelOf(dir)).reduce((x, y) => x + y, 0) + (reelOf(dir).kind === 'points' ? RULES.tail : 0)).toFixed(1) + ' s, estimated)'); process.exitCode = bad.length ? 2 : 0 }
  else if (cmd === 'preview') { const R = reelOf(dir), st = pageData(dir, R, null), at = st.slice(0, -1).map((t, i) => (t + Math.min(1.5, (st[i + 1] - t) / 2)).toFixed(2)).join(','); const r = spawnSync(process.execPath, [path.join(HERE, 'render.mjs'), path.join(dir, 'film.html'), path.join(dir, 'preview.jpg'), '--shape', '9:16', '--still', at], { stdio: 'inherit' }); if (!r.status) console.log(`Preview: ${path.join(dir, 'preview.jpg')} (free, not a render). Show it to the maker; on their yes: node scripts/cardreel.mjs lock ${dir} --to <template.json> --yes "<their words>"`); process.exitCode = r.status }
  else if (cmd === 'lock') { if (!o.to) { console.error(use); process.exit(1) } const T = lock(dir, o.to, o.yes); console.log(`Locked: look ${T.look}, mood ${T.mood}${T.channel ? ', channel ' + T.channel : ''} in ${o.to}. Every reel made with --template ${o.to} keeps it.`) }
  else if (cmd === 'build') build(dir, o);
  else { console.error(use); process.exit(1) }
}
