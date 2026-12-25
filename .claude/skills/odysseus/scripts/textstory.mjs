#!/usr/bin/env node
// A story told in phone messages: bubbles arrive one by one, dots while they type, your own reply typed out in the box, the chat
// scrolling up, "Read" landing at the wrong moment. A chat written as plain lines becomes a film page, timed to be read. No credits.
//   node scripts/textstory.mjs new <folder>                        chat.txt, a short example to write over
//   node scripts/textstory.mjs make chat.txt [--out <folder>] [--size 1080x1920] [--look light|dark] [--pace 1] [--said voice]
//        writes film.html (window.film, for render.mjs), chat.json (every message with its times) and cues.json (one sound cue per
//        message sent, received and per phone buzz). --pace 1.2 is slower. --said voice: a voice reads it, so waits are speech length
//        exit 2 on: a bubble nobody can read in time, a message too long for a phone, a real-looking phone number, email or link,
//        a first message later than 1.2 s, an ending that leaves before it is read, one side talking 6 times in a row
//   node scripts/textstory.mjs test
// chat.txt, one line each:
//   CHAT: Mum                    the name at the top (then "CHAT: Dad" again later: a cut to another chat)
//   TIME: 23:41                  a small time in the middle of the chat
//   THEM: are you home?          a bubble from them; ME: a bubble from you
//   THEM (typing 3): no          the dots show for 3 s first: the longest wait is the scariest line
//   THEM (typing 2, gone 1.5):   the dots start and stop, and nothing comes
//   ME (deletes): I'm fine       typed out, then deleted, never sent
//   READ: 23:42                  "Read 23:42" under your last bubble
//   WAIT: 1.5                    nothing happens for 1.5 s
//   BUZZ                         the phone shakes (a call, a knock)
// The look is a plain phone of our own: no real app's name, logo, colours or sounds (guides/rights.md). Made-up names only.
// Idea from iart-ai/text-message-video-skills (MIT); written fresh.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const wordsOf = s => (s.match(/[\p{L}\p{N}'’]+/gu) || []).length, r2 = x => Math.round(x * 100) / 100;
// how long a bubble needs on a phone: people read about 3.5 words a second here, and need 0.7 s to find it
export const readTime = (s, said) => said ? Math.max(.8, wordsOf(s) / 2.5 + .3) : Math.max(.9, .7 + wordsOf(s) / 3.5);
export function parse(text) {
  const out = [], bad = [];
  text.split(/\r?\n/).forEach((l, i) => { if (!l.trim() || /^\s*#/.test(l)) return;
    if (/^\s*BUZZ\s*$/i.test(l)) return out.push({ k: 'buzz', line: i + 1 });
    const m = /^\s*(CHAT|TIME|THEM|ME|READ|WAIT)\s*(?:\(([^)]*)\))?\s*:\s*(.*?)\s*$/i.exec(l); if (!m) return bad.push(`line ${i + 1}: "${l.trim().slice(0, 40)}" is not understood; start it with CHAT:, TIME:, THEM:, ME:, READ:, WAIT: or BUZZ`);
    const k = m[1].toLowerCase(), o = (m[2] || '').toLowerCase(), num = w => { const x = new RegExp(w + '\\s+([\\d.]+)').exec(o); return x ? +x[1] : null };
    if ((k === 'them' || k === 'me') && !m[3] && num('gone') === null) return bad.push(`line ${i + 1}: an empty message`);
    out.push({ k, text: m[3], typing: num('typing'), gone: num('gone'), deletes: /delete/.test(o), line: i + 1 }) });
  return { items: out, bad };
}
export function plan(items, { pace = 1, said = false } = {}) {
  let t = .3; const ev = [], cues = [], bad = [], msgs = []; let run = 0, who = '', first = null;
  items.forEach((x, i) => { const next = items.slice(i + 1).find(y => /them|me/.test(y.k));
    if (x.k === 'chat') { ev.push({ ...x, t: r2(t) }); if (i) t += .4 } else if (x.k === 'time') ev.push({ ...x, t: r2(t) });
    else if (x.k === 'read') { if (who !== 'me') bad.push(`line ${x.line}: READ belongs under your own bubble; put it after a ME: line`); t += .3; ev.push({ ...x, t: r2(t) }); t += .8 * pace } else if (x.k === 'wait') t += Math.max(0, +x.text || 1);
    else if (x.k === 'buzz') { ev.push({ ...x, t: r2(t) }); cues.push({ t: r2(t), what: 'phone buzz', loud: .8 }); t += .7 }
    else if (x.k === 'them') { const dots = x.typing ?? (first === null ? 0 : Math.min(1.4, .5 + wordsOf(x.text) * .06) * pace); if (dots) ev.push({ k: 'dots', t: r2(t), to: r2(t + dots) }); t += dots;
      if (x.gone !== null) { t += x.gone; return }
      ev.push({ ...x, t: r2(t) }); cues.push({ t: r2(t), what: 'message received', loud: .5 }); t = after(x, t) }
    else { const n = [...x.text].length, dur = Math.min(2.6, Math.max(.4, n / 22)) * pace; ev.push({ k: x.deletes ? 'deleted' : 'typed', text: x.text, t: r2(t), to: r2(t + dur) });
      cues.push({ t: r2(t), what: 'keys tapping', loud: .2, to: r2(t + dur) }); t += dur + (x.deletes ? .8 : .15); if (x.deletes) { ev.at(-1).hold = r2(t); t += Math.min(1, dur * .5); ev.at(-1).clear = r2(t); t += .5; if (first === null) first = r2(t); return }
      ev.push({ ...x, t: r2(t) }); cues.push({ t: r2(t), what: 'message sent', loud: .4 }); t = after(x, t) }
    function after(x, at) { if (first === null) first = at; const need = readTime(x.text, said) * pace; msgs.push({ who: x.k, text: x.text, t: r2(at), need: r2(need), line: x.line }); run = x.k === who ? run + 1 : 1; who = x.k;
      if (run === 6) bad.push(`line ${x.line}: ${x.k === 'me' ? 'ME' : 'THEM'} sends 6 in a row; the other side answers, or two become one`);
      if ([...x.text].length > 120) bad.push(`line ${x.line}: ${[...x.text].length} characters in one bubble; nobody texts that. Split it, 120 at most`);
      if (/\+?\d[\d ()-]{7,}\d/.test(x.text) || /\S+@\S+\.\w{2,}/.test(x.text) || /\b(?:https?:\/\/|www\.)\S+/i.test(x.text)) bad.push(`line ${x.line}: a phone number, email or link that could be somebody's real one; use a made-up one the story explains, or leave it out`);
      return at + need * (next ? .8 : 1.6) } });
  if (!msgs.length) bad.push('no messages: write at least one THEM: or ME: line');
  if (first > 1.2) bad.push(`the first message comes at ${first.toFixed(1)} s; the feed has moved on by then. Under 1.2 s: open on their message, or shorten what comes before`);
  const seconds = r2(t + .4); msgs.forEach((m, i) => { const till = (msgs[i + 1]?.t ?? seconds) - m.t; if (till < m.need * .6) bad.push(`line ${m.line}: on screen ${till.toFixed(1)} s before the next one, and it needs ${m.need} s`) });
  return { events: ev, msgs, cues, seconds, bad };
}
const LOOKS = { light: { bg: '#f3f1ec', bar: '#fbfaf7', ink: '#23211d', them: '#ffffff', me: '#2f6f62', meInk: '#ffffff', soft: '#8d887d', line: '#dcd8ce' }, dark: { bg: '#131417', bar: '#1b1d21', ink: '#eceae5', them: '#282b31', me: '#c9643f', meInk: '#ffffff', soft: '#7e8189', line: '#2c2f35' } };
export const page = (P, look = 'light') => `<!DOCTYPE html><meta charset="utf-8"><title>text story</title><style>html,body{margin:0;overflow:hidden}canvas{display:block}</style><canvas></canvas><script>
// made by scripts/textstory.mjs: times come from chat.json; restyle L, never the times
const P = ${JSON.stringify({ events: P.events, seconds: P.seconds }).replace(/</g, '\\u003c')}, L = ${JSON.stringify(LOOKS[look])};
const cv = document.querySelector('canvas'), c = cv.getContext('2d'), clamp = x => Math.min(1, Math.max(0, x)), out = u => 1 - (1 - u) ** 3, FONT = 'px "Segoe UI", "Helvetica Neue", Roboto, Arial, "Segoe UI Emoji", sans-serif';
const wrap = (s, w) => { const L = []; let l = ''; for (const x of s.split(/\\s+/)) { if (l && c.measureText(l + ' ' + x).width > w) { L.push(l); l = x } else l = l ? l + ' ' + x : x } while (c.measureText(l).width > w && [...l].length > 1) { let n = [...l].length; while (c.measureText([...l].slice(0, n).join('')).width > w) n--; L.push([...l].slice(0, n).join('')); l = [...l].slice(n).join('') } return [...L, l] };
const round = (x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r) };
const draw = t => { const W = cv.width = innerWidth, H = cv.height = innerHeight, S = Math.min(W / 1080, H / 1500), px = 52 * S, lh = px * 1.28, pad = 34 * S, side = Math.max(40 * S, (W - 1080 * S) / 2 + 40 * S), top = H * .15, box = 128 * S, bottom = H - H * .16;
  c.fillStyle = L.bg; c.fillRect(0, 0, W, H); const E = P.events, chat = E.filter(e => e.k === 'chat' && e.t <= t).at(-1) || E.find(e => e.k === 'chat'), from = chat ? E.indexOf(chat) : 0, till = E.findIndex((e, i) => i > from && e.k === 'chat'), mine = E.slice(from, till < 0 ? undefined : till);
  const buzz = E.find(e => e.k === 'buzz' && t >= e.t && t < e.t + .5); c.save(); if (buzz) c.translate(Math.sin((t - buzz.t) * 90) * 12 * S * (1 - (t - buzz.t) / .5), 0);
  // the list, laid out from the top, then pushed up so the newest sits above the box; the push eases as each one lands
  c.font = '400 ' + px + FONT; const max = (W - side * 2) * .76, rows = []; let y = 0, last = '';
  for (const e of mine) { const dots = e.k === 'dots', live = dots ? t >= e.t && t < e.to : t >= e.t; if (!live || !/^(them|me|time|read|dots)$/.test(e.k)) continue; const u = out(clamp((t - e.t) / .26)); let h, r = { e, u };
    if (e.k === 'time' || e.k === 'read') { h = px * 1.15; r.gap = e.k === 'read' ? 4 * S : 26 * S } else if (dots) { h = lh * .8 + pad * 1.4; r.w = px * 2.6; r.gap = 26 * S } else { r.lines = wrap(e.text, max); r.w = Math.max(...r.lines.map(l => c.measureText(l).width)) + pad * 2; h = r.lines.length * lh + pad * 1.5; r.gap = last === e.k ? 10 * S : 30 * S }
    r.h = h; r.y = y + r.gap; y += (h + r.gap) * u; last = e.k; rows.push(r) }
  const room = bottom - box - top - 30 * S, up = Math.max(0, y - room); c.save(); c.beginPath(); c.rect(0, top, W, bottom - box - top); c.clip(); c.textBaseline = 'middle';
  for (const { e, u, w, h, y: yy, lines } of rows) { const Y = top + 10 * S + yy - up, me = e.k === 'me'; c.globalAlpha = u;
    if (e.k === 'time' || e.k === 'read') { c.font = '500 ' + px * .62 + FONT; c.fillStyle = L.soft; c.textAlign = e.k === 'read' ? 'right' : 'center'; c.fillText(e.k === 'read' ? 'Read ' + e.text : e.text, e.k === 'read' ? W - side - 8 * S : W / 2, Y + h / 2); c.font = '400 ' + px + FONT; continue }
    const X = me ? W - side - w : side; c.save(); c.translate(me ? X + w : X, Y + h); c.scale(.7 + .3 * u, .7 + .3 * u); c.translate(me ? -w : 0, -h); c.fillStyle = me ? L.me : L.them; round(0, 0, w, h, [38 * S, 38 * S, me ? 10 * S : 38 * S, me ? 38 * S : 10 * S]); c.fill();
    if (e.k === 'dots') for (let i = 0; i < 3; i++) { c.fillStyle = L.soft; c.beginPath(); c.arc(w / 2 + (i - 1) * px * .55, h / 2 - Math.max(0, Math.sin((t - e.t) * 7 - i * .9)) * 10 * S, px * .16, 0, 7); c.fill() }
    else { c.fillStyle = me ? L.meInk : L.ink; c.textAlign = 'left'; lines.forEach((l, i) => c.fillText(l, pad, pad * .75 + lh * (i + .5))) } c.restore() }
  c.restore(); c.globalAlpha = 1;
  // the name bar and the box you type in
  c.fillStyle = L.bar; c.fillRect(0, 0, W, top - 20 * S); c.fillStyle = L.line; c.fillRect(0, top - 20 * S, W, 2 * S); const nm = chat ? chat.text : ''; if (nm) { const cy = top - 20 * S - 74 * S; c.fillStyle = L.soft; c.beginPath(); c.arc(side + 46 * S, cy, 46 * S, 0, 7); c.fill(); c.fillStyle = L.bar; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 ' + px * .9 + FONT; c.fillText([...nm][0].toUpperCase(), side + 46 * S, cy + 2 * S); c.fillStyle = L.ink; c.textAlign = 'left'; c.font = '700 ' + px * 1.05 + FONT; c.fillText(nm, side + 116 * S, cy) }
  const by = bottom - box + 20 * S; c.fillStyle = L.bar; c.fillRect(0, bottom - box, W, H - bottom + box); c.fillStyle = L.bg; round(side, by, W - side * 2, box - 34 * S, 46 * S); c.fill(); c.strokeStyle = L.line; c.lineWidth = 2 * S; c.stroke();
  const ty = E.find(e => /^(typed|deleted)$/.test(e.k) && t >= e.t && t < (e.clear || e.to + .15)); let s = ''; if (ty) { const g = [...ty.text], u = t < ty.to || !ty.hold ? clamp((t - ty.t) / (ty.to - ty.t)) : t < ty.hold ? 1 : 1 - clamp((t - ty.hold) / (ty.clear - ty.hold)); s = g.slice(0, Math.ceil(g.length * u)).join('') }
  c.font = '400 ' + px * .92 + FONT; c.textBaseline = 'middle'; c.textAlign = 'left'; const roomX = W - side * 2 - 60 * S, tw = c.measureText(s).width; c.save(); c.beginPath(); c.rect(side + 24 * S, by, roomX + 12 * S, box); c.clip(); const x0 = side + 30 * S - Math.max(0, tw - roomX); c.fillStyle = L.ink; if (s) c.fillText(s, x0, by + (box - 34 * S) / 2); if (t % 1 < .55 || s) { c.fillStyle = L.me; c.fillRect(x0 + tw + 4 * S, by + 20 * S, 4 * S, box - 74 * S) } c.restore(); c.restore() };
window.film = { seconds: P.seconds, ready: document.fonts.ready, draw }; draw(0);
</script>
`;
const EXAMPLE = `# one line each; see the top of scripts/textstory.mjs
CHAT: Mum
TIME: 23:41
THEM: Is that you in the kitchen?
ME: No, I'm still on the bus
THEM (typing 2.5): Then who just said goodnight to me
ME (deletes): don't go down
ME: Mum. Lock your door.
READ: 23:42
WAIT: 0.8
THEM (typing 3, gone 1):
THEM: She's fine. Come home.
`;
function selfTest() {
  let bad = 0; const T = (ok, n, got) => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : '\n     ' + JSON.stringify(got).slice(0, 500))) }, go = (s, o) => { const q = parse(s), r = plan(q.items, o); return { ...r, bad: [...q.bad, ...r.bad] } };
  let r = go(EXAMPLE); T(!r.bad.length && r.msgs.length === 5 && r.msgs[0].t <= 1.2 && r.seconds > 12 && r.seconds < 40, 'the example passes and opens on a message', r);
  T(r.events.some(e => e.k === 'deleted') && !r.msgs.some(m => /go down/.test(m.text)), 'a deleted reply is typed and never sent', r.events);
  T(r.msgs.every((m, i) => ((r.msgs[i + 1]?.t ?? r.seconds) - m.t) >= m.need * .6), 'every bubble stays long enough to read', r.msgs);
  T(r.cues.filter(c => c.what === 'message received').length === 3 && r.cues.filter(c => c.what === 'message sent').length === 2, 'a sound cue for each message', r.cues);
  T(go(EXAMPLE, { pace: 1.4 }).seconds > r.seconds + 2, '--pace slows it down', 0);
  r = go('CHAT: A\nWAIT: 3\nTHEM: hi'); T(r.bad.some(b => /first message comes at/.test(b)), 'planted fault: a slow start is refused', r.bad);
  r = go('CHAT: A\nTHEM: call me on +44 7700 900123'); T(r.bad.some(b => /line 2: a phone number/.test(b)), 'planted fault: a phone number is refused', r.bad);
  r = go('CHAT: A\nTHEM: ' + 'word '.repeat(30)); T(r.bad.some(b => /characters in one bubble/.test(b)), 'planted fault: a bubble too long to be a text is refused', r.bad);
  r = go('CHAT: A\n' + 'THEM: hey\n'.repeat(6)); T(r.bad.some(b => /6 in a row/.test(b)), 'planted fault: one side only is refused', r.bad);
  r = go('CHAT: A\nTHEM: hey\nREAD: 9:00'); T(r.bad.some(b => /READ belongs under your own/.test(b)), 'planted fault: Read under their bubble is refused', r.bad);
  r = go('CHAT: A\nHIM: hey\nTHEM: hey'); T(r.bad.some(b => /line 2: "HIM: hey" is not understood/.test(b)), 'a line it cannot read is named', r.bad);
  const evil = page(go('CHAT: A\nTHEM: </script><script>alert(1)</script>')); T(!/<\/script><script>alert/.test(evil), 'a message cannot break the page', 0);
  if (bad) { console.log(`textstory self-test: ${bad} failed`); process.exit(1) } console.log('textstory self-test: ok');
}
if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf('--' + k); return i < 0 ? null : a.splice(i, 2)[1] }, out = opt('out'), size = opt('size') || '1080x1920', look = opt('look') || 'light', pace = +(opt('pace') || 1), said = opt('said') === 'voice', cmd = a[0];
  if (cmd === 'test') selfTest();
  else if (cmd === 'new' && a[1]) { fs.mkdirSync(a[1], { recursive: true }); const f = path.join(a[1], 'chat.txt'); if (fs.existsSync(f)) { console.error(f + ' is already there; not overwritten.'); process.exit(1) } fs.writeFileSync(f, EXAMPLE); console.log(`Wrote ${f}. Write your chat over it, then: node scripts/textstory.mjs make ${f}`) }
  else if (cmd === 'make' && a[1] && fs.existsSync(a[1])) {
    if (!LOOKS[look]) { console.error('--look is light or dark.'); process.exit(1) } if (!(pace > 0)) { console.error('--pace is a number: 1 is usual, 1.2 is slower.'); process.exit(1) }
    const q = parse(fs.readFileSync(a[1], 'utf8')), P = plan(q.items, { pace, said }), bad = [...q.bad, ...P.bad], d = path.resolve(out || path.dirname(a[1])); fs.mkdirSync(d, { recursive: true });
    fs.writeFileSync(path.join(d, 'chat.json'), JSON.stringify({ seconds: P.seconds, messages: P.msgs, events: P.events }, null, 1)); fs.writeFileSync(path.join(d, 'cues.json'), JSON.stringify(P.cues, null, 1)); fs.writeFileSync(path.join(d, 'film.html'), page(P, look));
    for (const b of bad) console.log('REFUSED ' + b);
    console.log(`Text story: ${P.msgs.length} messages, ${P.seconds} s, first at ${P.msgs[0]?.t ?? '?'} s, ${P.cues.length} sound cues. Wrote film.html, chat.json and cues.json in ${d}. Render: node scripts/render.mjs ${path.join(d, 'film.html')} story.mp4 --fps 30 --shape ${size}`);
    process.exit(bad.length ? 2 : 0);
  } else { console.log('node scripts/textstory.mjs new <folder> | make chat.txt [--out <folder>] [--size 1080x1920] [--look light|dark] [--pace 1] [--said voice] | test'); process.exit(1) }
}
