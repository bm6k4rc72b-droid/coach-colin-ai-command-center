#!/usr/bin/env node
// The kit: every code-made scene Odysseus has (planets, flocks, glaciers, oceans, typed titles, battle maps, voyages...),
// found from a plain request, run, and delivered as a film or as an interactive page. The catalogue is data/kit.json.
//   node scripts/kit.mjs find "<request>" [--json]
//        ranks the catalogue against the request (its words and phrases, name and what it makes; words are stemmed, so
//        "spinning" finds "spin") and prints the best three: why each matched, its command with sensible defaults filled
//        in, and whether it can be interactive. Below the threshold it says plainly that nothing fits and points to advise.mjs.
//   node scripts/kit.mjs list [--outputs film|interactive|data|sound|picture]
//        the whole catalogue in a table: id, what comes out, interactive, needs, and whether the tool is here yet.
//   node scripts/kit.mjs make <id> --out <folder> [--<input> <value>] [-- <tool flags>]
//        runs that entry's command with {out} = <folder>; inputs the command names ({picture}, {spec}, {page}...) are given
//        as --picture <file> and so on, and inputs with a default ({kind=earth}) can be changed the same way. Flags after
//        -- go to the tool's last step, replacing the same flag if the command already has it.
//   node scripts/kit.mjs interactive <film folder> [--title "..."] [--size 1080x1920] [--export yes] [--serve yes [--port 8080]]
//        writes <folder>/index.html: a player for the folder's film.html (shown in a frame, inlined with srcdoc):
//        play/pause, a scrubber, loop, speed 0.25x to 4x, fullscreen and a time readout, and a panel built from
//        window.film.params (sliders, selects, colour pickers, toggles; live ones call film.set, the others show as fixed,
//        set when made). Keys: space plays or pauses, left/right step a second (shift: five), up/down change speed,
//        L toggles loop. The player calls draw(t) from requestAnimationFrame at the chosen speed.
//        A 2D page plays from file:// as it is. A page that imports modules from disk (three.js from a file:// path, as
//        planet and osm flyover do) is blocked by a normal browser opened by double-click, so:
//        --serve yes starts a tiny local server (node http, nothing to install) on 127.0.0.1 and prints its URL; it serves
//        the player, the film folder and only the files the page names.
//        --export yes writes <folder>/share.html, one self-contained file: <script src> files inlined, every module the
//        page imports (and what those import) as data: URLs, other file:// links as data: URLs. It is refused, and not
//        written, if anything in it would still load from disk.
//   node scripts/kit.mjs check
//        every catalogued script exists, and every subcommand and flag in every command appears in that script's header or
//        usage text; one line per entry (ok, MISMATCH with the reason, or PENDING when a tool is not in this copy yet).
//   node scripts/kit.mjs test
//        self-test, no network, no browser, no ffmpeg: routing, the player page for a fake film with three params, check on
//        the real catalogue, and the refusals.
// The film contract every scene page keeps: window.film = { seconds, ready, draw(t) }, optionally window.film.params
// ([{ name, label, type: number|choice|color|bool|text, min, max, step, options, value, live }]) and window.film.set({...}).
// Our own code. The player follows guides/no-slop.md: plain type, one accent, no gradients, no glow, no shadows.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), SKILL = path.dirname(HERE);
const KIT_FILE = path.join(SKILL, 'data', 'kit.json');
// tools that arrive with a later version live on another branch for now; check reads them there when it can
const ELSEWHERE = path.join(SKILL, '..', '..', '..', '..', 'ody-clean', 'plugin', 'skills', 'odysseus', 'scripts');

class Refuse extends Error { }
const fail = m => { throw new Refuse(m) };
export const loadKit = () => JSON.parse(fs.readFileSync(KIT_FILE, 'utf8')).entries;

// ---------- words: stemming and ranking ----------
const GENERIC = new Set('a an the of to in on at by for with from and or is are be it its this that these those my me i we you your our us please want need make makes made making create show showing video videos film films clip clips animation animated animate interactive page pages scene scenes shot shots something some like look looks thing things about into over under as how what where when which who can could would should do does get one two'.split(' ').map(w => stem(w)));
export function stem(w) {
  w = String(w).toLowerCase().replace(/['’]s$/, '').replace(/[^a-z0-9]/g, '');
  if (w.length <= 3) return w;
  if (/ies$/.test(w)) w = w.slice(0, -3) + 'y';
  else if (/(ss|sh|ch|x)es$/.test(w)) w = w.slice(0, -2);
  else if (/s$/.test(w) && !/(ss|us|is)$/.test(w)) w = w.slice(0, -1);
  if (w.length > 5 && /ing$/.test(w)) { w = w.slice(0, -3); if (/([^aeiouls])\1$/.test(w)) w = w.slice(0, -1) }
  else if (w.length > 4 && /ed$/.test(w)) { w = w.slice(0, -2); if (/([^aeiouls])\1$/.test(w)) w = w.slice(0, -1) }
  else if (w.length > 4 && /ly$/.test(w)) w = w.slice(0, -2);
  if (w.length > 3 && /e$/.test(w)) w = w.slice(0, -1);
  return w;
}
const toks = s => String(s).split(/[^A-Za-z0-9'’]+/).map(stem).filter(Boolean);
const content = ts => ts.filter(t => !GENERIC.has(t));
const contains = (hay, needle) => { for (let i = 0; i + needle.length <= hay.length; i++) if (needle.every((n, k) => hay[i + k] === n)) return true; return false };
export const THRESHOLD = 2;

// score one entry: phrases (2+ words) found in order count 3 per content word, single words 2, a name word 1, a word of
// what it makes 0.5. Only the words list and the name can carry it over the threshold.
export function score(entry, request) {
  const all = toks(request), seen = new Set(content(all)), why = [];
  let s = 0, strong = 0;
  for (const w of entry.words || []) {
    const t = toks(w), c = content(t);
    if (!c.length) continue;
    if (t.length > 1) { if (contains(all, t)) { s += 3 * c.length; strong += 3 * c.length; why.push(`"${w}"`) } }
    else if (seen.has(t[0])) { s += 2; strong += 2; why.push(`"${w}"`) }
  }
  for (const t of new Set(content(toks(entry.name)))) if (seen.has(t)) { s += 1; strong += 1; why.push(`name: ${t}`) }
  const mk = new Set(content(toks(entry.makes)).filter(t => t.length > 2));
  for (const t of mk) if (seen.has(t)) s += 0.5;
  return { score: Math.round(s * 10) / 10, strong, why: [...new Set(why)] };
}
export function rank(request, entries = loadKit()) {
  return entries.map(e => ({ e, ...score(e, request) })).filter(r => r.strong >= THRESHOLD).sort((a, b) => b.score - a.score || a.e.id.localeCompare(b.e.id));
}

// ---------- commands: templates, placeholders and steps ----------
// split a template into words, honouring "double quotes"
export function words(s) {
  const out = []; let cur = '', q = false, any = false;
  for (const ch of String(s)) {
    if (ch === '"') { q = !q; any = true; continue }
    if (!q && /\s/.test(ch)) { if (any) out.push(cur); cur = ''; any = false; continue }
    cur += ch; any = true;
  }
  if (any) out.push(cur);
  return out;
}
const PH = /\{([a-z][a-z0-9_-]*)(?:=([^}]*))?\}/gi;
export const placeholders = cmd => { const m = new Map(); for (const [, n, d] of String(cmd || '').matchAll(PH)) if (!m.has(n) || d !== undefined) m.set(n, d); return m };
// the steps of a command, each [script, ...args], with placeholders filled from vals (a Map/object), default or <name>
export function steps(cmd, vals = {}, { strict = false } = {}) {
  const get = (n, d) => { if (vals[n] != null) return String(vals[n]); if (d !== undefined) return d; if (strict) fail(`this one needs --${n} <value> (it fills {${n}} in the command)`); return `<${n}>` };
  const ws = words(cmd).map(w => w.replace(PH, (_, n, d) => get(n, d))), out = [[]];
  for (const w of ws) w === '&&' ? out.push([]) : out[out.length - 1].push(w);
  return out.map(s => { if (s[0] !== 'node' || !/^scripts\/[\w-]+\.mjs$/.test(s[1] || '')) fail(`a kit command must be "node scripts/<tool>.mjs ...", not: ${s.join(' ')}`); return s.slice(1) });
}
const shown = a => /[\s"'&|<>;]/.test(a) || a === '' ? `"${a.replace(/"/g, '\\"')}"` : a;
export const filled = (cmd, vals) => steps(cmd, vals).map(s => ['node', ...s].map(shown).join(' ')).join(' && ');
// flags after -- into the last step: replace a flag the step has, add one it lacks
export function passThrough(step, extra) {
  const s = [...step];
  for (let i = 0; i < extra.length; i++) {
    const f = extra[i]; if (!f.startsWith('--')) fail(`after -- give tool flags as --name value, not "${f}"`);
    const v = extra[i + 1] != null && !extra[i + 1].startsWith('--') ? extra[++i] : null, k = s.indexOf(f);
    if (k >= 0) { if (v != null) { if (s[k + 1] != null && !s[k + 1].startsWith('--')) s[k + 1] = v; else s.splice(k + 1, 0, v) } }
    else s.push(...(v != null ? [f, v] : [f]));
  }
  return s;
}
const scriptFor = e => { const here = path.join(HERE, e.tool); if (fs.existsSync(here)) return here; const there = path.join(ELSEWHERE, e.tool); return e.arrives && fs.existsSync(there) ? there : null };
const status = e => e.bundled ? 'bundled skill' : !e.command ? 'pending (being written)' : fs.existsSync(path.join(HERE, e.tool)) ? 'ready' : e.arrives ? `arrives with ${e.arrives}` : 'pending (script not here yet)';

// ---------- check: the catalogue against the tools' own headers ----------
export function headerText(src) { return src.split(/\r?\n/).filter(l => /^\s*\/\//.test(l) || /node scripts\/[\w-]+\.mjs/.test(l)).join('\n') }
export function checkEntry(e) {
  if (e.bundled) { const d = path.join(SKILL, 'vendor', e.bundled); return fs.existsSync(path.join(d, 'SKILL.md')) || fs.existsSync(path.join(d, 'README.md')) ? { id: e.id, ok: true, line: `vendor/${e.bundled} is here` } : { id: e.id, ok: false, kind: 'MISMATCH', line: `vendor/${e.bundled} is missing` } }
  if (!e.command) return { id: e.id, ok: false, kind: 'PENDING', line: `${e.tool}: ${e.pending || 'no command yet'}` };
  const file = scriptFor(e);
  if (!file) return { id: e.id, ok: false, kind: 'PENDING', line: e.arrives ? `${e.tool} arrives with ${e.arrives} and was not found here or on the clean branch` : `scripts/${e.tool} is not in this copy yet` };
  const head = headerText(fs.readFileSync(file, 'utf8')), bad = [];
  let st; try { st = steps(e.command) } catch (x) { return { id: e.id, ok: false, kind: 'MISMATCH', line: x.message } }
  for (const s of st) {
    const tool = s[0].replace(/^scripts\//, '');
    if (tool !== e.tool) { bad.push(`a step runs ${tool}, not ${e.tool}`); continue }
    const sub = s[1];
    if (sub && !sub.startsWith('--') && !new RegExp(`${tool.replace('.', '\\.')}\\s+${sub.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(head)) bad.push(`subcommand "${sub}" is not in its header`);
    for (const f of s.slice(1).filter(a => /^--[a-z]/i.test(a))) if (!new RegExp(`${f}(?![\\w-])`).test(head)) bad.push(`${f} is not in its header or usage`);
  }
  const where = file.startsWith(HERE) ? '' : ' (read on the clean branch)';
  return bad.length ? { id: e.id, ok: false, kind: 'MISMATCH', line: `${e.tool}${where}: ${[...new Set(bad)].join('; ')}` } : { id: e.id, ok: true, line: `${e.tool}${where}` };
}
export const checkAll = (entries = loadKit()) => {
  const ids = new Set(), r = [];
  for (const e of entries) { if (ids.has(e.id)) r.push({ id: e.id, ok: false, kind: 'MISMATCH', line: 'the id is used twice' }); ids.add(e.id); r.push(checkEntry(e)) }
  return r;
};

// ---------- the player page ----------
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
// the panel for window.film.params, as HTML (runs in Node for the test and in the player page, the same source)
export function controlsFor(params) {
  const e = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  if (!Array.isArray(params) || !params.length) return '<p class="none">This film has no settings to change.</p>';
  return params.map((p, i) => {
    const id = 'p' + i, dis = p.live ? '' : ' disabled', v = p.value, t = p.type === 'range' ? 'number' : p.type;
    let ctl;
    if (t === 'number') {
      const lim = p.min != null && p.max != null, st = p.step != null ? ` step="${e(p.step)}"` : ' step="any"', mm = `${p.min != null ? ` min="${e(p.min)}"` : ''}${p.max != null ? ` max="${e(p.max)}"` : ''}`;
      ctl = (lim ? `<input type="range" id="${id}" data-i="${i}"${mm}${st} value="${e(v)}"${dis}>` : '') + `<input type="number" class="num" ${lim ? '' : `id="${id}" `}data-i="${i}"${mm}${st} value="${e(v)}"${dis}>`;
    } else if (t === 'choice') ctl = `<select id="${id}" data-i="${i}"${dis}>${(p.options || []).map(o => `<option${String(o) === String(v) ? ' selected' : ''}>${e(o)}</option>`).join('')}</select>`;
    else if (t === 'color') ctl = `<input type="color" id="${id}" data-i="${i}" value="${e(v)}"${dis}><code>${e(v)}</code>`;
    else if (t === 'bool') ctl = `<input type="checkbox" id="${id}" data-i="${i}"${v ? ' checked' : ''}${dis}>`;
    else if (t === 'date') ctl = `<input type="date" id="${id}" data-i="${i}"${p.min ? ` min="${e(p.min)}"` : ''}${p.max ? ` max="${e(p.max)}"` : ''} value="${e(v)}"${dis}>`;
    else ctl = `<input type="text" id="${id}" data-i="${i}" value="${e(v)}"${dis}>`;
    const note = p.live ? '' : '<span class="fixed">Set when made: make the film again to change it.</span>';
    return `<div class="param${t === 'bool' ? ' bool' : ''}${p.live ? '' : ' is-fixed'}"><label for="${id}">${e(p.label || p.name)}</label><div class="ctl">${ctl}</div>${note}</div>`;
  }).join('');
}
// runs in the player page (stringified into it)
function playerMain(FILM, NATIVE, controlsFor) {
  const $ = id => document.getElementById(id), frame = $('frame'), stage = $('stage'), box = $('box'), scrub = $('scrub'), say = m => { $('status').textContent = m || '' };
  let F = null, W = null, t = 0, dur = 10, playing = true, loop = true, speed = 1, busy = false, dirty = true, last = null, w = NATIVE[0], h = NATIVE[1];
  const SPEEDS = [0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4];
  const fmt = x => x.toFixed(2).padStart(5, ' ');
  const layout = () => { const r = stage.getBoundingClientRect(), s = Math.min(r.width / w, r.height / h) || 1; frame.style.width = w + 'px'; frame.style.height = h + 'px'; frame.style.transform = `scale(${s})`; box.style.width = w * s + 'px'; box.style.height = h * s + 'px' };
  const ui = () => { $('time').textContent = `${fmt(t)} / ${dur.toFixed(2)} s`; if (document.activeElement !== scrub) scrub.value = t; $('play').textContent = playing ? 'Pause' : 'Play'; $('play').setAttribute('aria-pressed', playing); $('loop').setAttribute('aria-pressed', loop); $('speed').value = String(speed) };
  const draw = () => {
    if (!F) return; if (busy) { dirty = true; return } dirty = false; busy = true; let r;
    try { r = F.draw(t) } catch (e) { busy = false; playing = false; say('The film stopped at ' + t.toFixed(2) + ' s: ' + e.message); return }
    if (r && r.then) r.then(() => { busy = false }, e => { busy = false; say(e.message) }); else busy = false;
  };
  const seek = x => { t = Math.max(0, Math.min(dur, x)); dirty = true; ui() };
  const tick = now => {
    requestAnimationFrame(tick); const dt = last == null ? 0 : Math.min(0.25, (now - last) / 1000); last = now;
    if (F && playing) { t += dt * speed; if (t >= dur) { if (loop) t %= dur; else { t = dur; playing = false } } dirty = true }
    if (dirty) { draw(); ui() }
  };
  const toggle = () => { if (!playing && t >= dur) t = 0; playing = !playing; ui() };
  const setSpeed = k => { const i = Math.max(0, Math.min(SPEEDS.length - 1, SPEEDS.indexOf(speed) + k)); speed = SPEEDS[i]; ui() };
  const full = () => document.fullscreenElement ? document.exitFullscreen() : stage.requestFullscreen && stage.requestFullscreen();
  const key = ev => {
    const tag = (ev.target && ev.target.tagName) || ''; if (/INPUT|SELECT|TEXTAREA/.test(tag) && ev.key !== 'Escape') return;
    if (ev.key === ' ') { toggle(); ev.preventDefault() }
    else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') { seek(t + (ev.key === 'ArrowLeft' ? -1 : 1) * (ev.shiftKey ? 5 : 1)); ev.preventDefault() }
    else if (ev.key === 'ArrowUp' || ev.key === 'ArrowDown') { setSpeed(ev.key === 'ArrowUp' ? 1 : -1); ev.preventDefault() }
    else if (ev.key === 'l' || ev.key === 'L') { loop = !loop; ui() }
    else if (ev.key === 'f' || ev.key === 'F') full();
  };
  const panel = () => {
    const P = Array.isArray(F.params) ? F.params : []; $('params').innerHTML = controlsFor(P);
    $('params').querySelectorAll('[data-i]').forEach(el => {
      const p = P[+el.dataset.i], ev = el.type === 'text' || el.type === 'number' || el.type === 'date' ? 'change' : 'input';
      el.addEventListener(ev, async () => {
        const v = el.type === 'checkbox' ? el.checked : (p.type === 'number' || p.type === 'range') ? +el.value : el.value;
        let ok; try { ok = await Promise.resolve(F.set({ [p.name]: v })) } catch (e) { say(p.label + ': ' + e.message); ok = false }
        if (ok === false) say((F.error || 'The film did not take that value') + ' (' + (p.label || p.name) + ')'); else say('');
        panel(); dirty = true; draw(); ui();
      });
    });
  };
  addEventListener('keydown', key); addEventListener('resize', layout); document.addEventListener('fullscreenchange', layout);
  $('play').onclick = toggle; $('loop').onclick = () => { loop = !loop; ui() }; $('full').onclick = full;
  $('speed').onchange = () => { speed = +$('speed').value; ui() };
  scrub.oninput = () => { playing = false; seek(+scrub.value) };
  frame.addEventListener('load', async () => {
    W = frame.contentWindow;
    for (let i = 0; i < 300 && !(W.film && W.document.readyState === 'complete'); i++) await new Promise(r => setTimeout(r, 50));
    if (!W.film) { say(location.protocol === 'file:' && /type=["']?module|importmap/.test(FILM) ? 'The film did not load: a browser blocks its modules (three.js) when the page is opened from disk. Open share.html, or run kit.mjs interactive <folder> --serve yes.' : 'This page has no window.film, so the player cannot drive it.'); return }
    try { await W.film.ready } catch (e) { say('The film did not get ready: ' + e.message) }
    W.addEventListener('keydown', key);
    // a page drawn at a fixed size shows that size; a page that fills its window takes the size given
    const c = [...W.document.querySelectorAll('canvas')].sort((a, b) => b.width * b.height - a.width * a.height)[0];
    if (!NATIVE[2] && c && c.width > 64 && c.height > 64 && (c.width !== w || c.height !== h) && c.width / c.height !== w / h) { w = c.width; h = c.height }
    layout(); F = W.film; dur = +F.seconds || 10; scrub.max = dur; $('size').textContent = `${w} x ${h}, ${dur} s`;
    if (F.set) panel(); else $('params').innerHTML = controlsFor([]);
    window.playerReady = true; dirty = true;
  });
  layout(); ui(); frame.srcdoc = FILM; requestAnimationFrame(tick);
}
const CSS = `*{box-sizing:border-box}
html,body{margin:0;height:100%}
body{font:14px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;background:#e2e5e9;color:#1b1e22}
header{display:flex;align-items:baseline;gap:14px;padding:12px 20px 10px}
h1{font-size:16px;font-weight:600;margin:0}
#size{color:#555c64;font-variant-numeric:tabular-nums}
main{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:16px;padding:0 20px 18px;height:calc(100% - 46px)}
.left{display:flex;flex-direction:column;min-height:0}
#stage{flex:1;min-height:220px;background:#3b3f45;position:relative;display:flex;align-items:center;justify-content:center;overflow:hidden;border-radius:3px}
#box{position:relative;overflow:hidden}
#frame{border:0;position:absolute;left:0;top:0;transform-origin:0 0;background:#fff}
.bar{display:flex;align-items:center;gap:10px;padding:10px 0 4px}
button,select{font:inherit;color:#1b1e22;background:#fff;border:1px solid #aeb4bb;border-radius:3px;padding:4px 10px;cursor:pointer}
button[aria-pressed=true]{background:#1b1e22;color:#fff;border-color:#1b1e22}
#play{min-width:64px}
#scrub{flex:1;min-width:80px}
input[type=range]{accent-color:#2b5d99}
#time{font-variant-numeric:tabular-nums;white-space:pre;min-width:120px;text-align:right}
#status{min-height:20px;color:#8c2a1b;font-size:13px}
.keys{color:#5d646c;font-size:12px}
aside{background:#fff;border:1px solid #c6cbd1;border-radius:3px;padding:12px 14px;overflow:auto}
aside h2{font-size:14px;font-weight:600;margin:0 0 10px}
.param{padding:8px 0;border-top:1px solid #e3e6e9}
.param:first-child{border-top:0}
.param label{display:block;font-weight:500;margin-bottom:4px}
.param .ctl{display:flex;align-items:center;gap:8px}
.param.bool{display:flex;align-items:center;justify-content:space-between}
.param.bool label{margin:0}
.param input[type=range]{flex:1;min-width:0}
.param input.num{width:84px}
.param input[type=text],.param input[type=date],.param select{width:100%;font:inherit;padding:3px 6px;border:1px solid #aeb4bb;border-radius:3px}
.param input[type=color]{width:44px;height:28px;padding:0 2px;border:1px solid #aeb4bb;border-radius:3px;background:#fff}
.param code{font-size:12px;color:#555c64}
.is-fixed label{color:#5d646c}
.fixed{display:block;font-size:12px;color:#6b727a;margin-top:3px}
.none{color:#5d646c;margin:0}
@media (max-width:820px){main{grid-template-columns:1fr;height:auto}#stage{height:60vh}}`;
export function playerHtml({ title, film, size }) {
  const native = size ? [...size, 1] : [1920, 1080, 0];
  const data = JSON.stringify(film).replace(/<\//g, '<\\/').replace(/<!--/g, '<\\!--');
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<!-- kit.mjs interactive: a player for a film page (window.film = { seconds, ready, draw(t), params, set }). Our own code. -->
<style>${CSS}</style></head>
<body>
<header><h1>${esc(title)}</h1><span id="size"></span></header>
<main>
<div class="left">
<div id="stage"><div id="box"><iframe id="frame" title="${esc(title)}"></iframe></div></div>
<div class="bar">
<button id="play" aria-pressed="true">Pause</button>
<input id="scrub" type="range" min="0" max="10" step="0.01" value="0" aria-label="Time">
<span id="time"></span>
<button id="loop" aria-pressed="true" title="Loop (L)">Loop</button>
<select id="speed" aria-label="Speed">${[0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4].map(s => `<option value="${s}"${s === 1 ? ' selected' : ''}>${s}x</option>`).join('')}</select>
<button id="full" title="Fullscreen (F)">Fullscreen</button>
</div>
<div id="status" role="status"></div>
<div class="keys">Space play or pause, left and right a second (shift five), up and down speed, L loop, F fullscreen.</div>
</div>
<aside><h2>Settings</h2><div id="params"><p class="none">Loading the film...</p></div></aside>
</main>
<script>
${controlsFor.toString()}
(${playerMain.toString()})(${data}, ${JSON.stringify(native)}, controlsFor);
</script>
</body></html>
`;
}
// ---------- export: one file with nothing left on disk ----------
// A normal browser blocks module imports over file:// (render.mjs's browser allows them), so a page that imports three.js
// from an absolute file:// path shows nothing when opened by hand. --export turns every module it imports (and what those
// import, relative paths included) into data: URLs, inlines <script src> files, and turns other file:// links into data: URLs.
const MIME = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.css': 'text/css', '.html': 'text/html', '.glb': 'model/gltf-binary', '.bin': 'application/octet-stream', '.woff2': 'font/woff2' };
const mimeOf = f => MIME[path.extname(f).toLowerCase()] || 'application/octet-stream';
const SPEC = /((?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)["'])([^"'\n]+)(["'])/g;
const isAbs = s => /^[A-Za-z]:[\\/]/.test(s) || s.startsWith('/');
function resolveSpec(spec, base) {
  if (/^file:\/\//i.test(spec)) { try { return fileURLToPath(spec) } catch { return null } }
  if (/^\.{1,2}\//.test(spec)) return base ? path.resolve(base, spec) : null;
  if (isAbs(spec)) return spec;
  return null; // a bare name, http(s) or data: is left as it is
}
function rewriteImports(code, base, ctx, stack = []) {
  return code.replace(SPEC, (m, a, spec, b) => { const f = resolveSpec(spec, base); if (!f) return m; const d = moduleData(f, ctx, stack); return d ? a + d + b : m });
}
function moduleData(file, ctx, stack) {
  if (ctx.memo.has(file)) return ctx.memo.get(file);
  if (stack.includes(file)) { ctx.notes.push('two modules import each other, left as a link: ' + path.basename(file)); return null }
  if (!fs.existsSync(file)) { ctx.notes.push('not found, left as a link: ' + file); return null }
  const src = rewriteImports(fs.readFileSync(file, 'utf8'), path.dirname(file), ctx, [...stack, file]);
  const d = 'data:text/javascript;base64,' + Buffer.from(src).toString('base64'); ctx.memo.set(file, d); return d;
}
export function inlineLocal(html, dir) {
  const ctx = { notes: [], memo: new Map() };
  html = html.replace(/<script([^>]*?)\ssrc=["']([^"']+)["']([^>]*)><\/script>/gi, (m, a, src, b) => {
    const f = resolveSpec(src, dir) || (/^[\w.-][^:]*$/.test(src) ? path.resolve(dir, src) : null); if (!f) return m;
    if (!fs.existsSync(f)) { ctx.notes.push('not found, left as a link: ' + src); return m }
    let code = fs.readFileSync(f, 'utf8'); if (/type=["']module/i.test(a + b)) code = rewriteImports(code, path.dirname(f), ctx);
    return `<script${a}${b}>${code.replace(/<\/script/gi, '<\\/script')}</script>`;
  });
  html = rewriteImports(html, dir, ctx);
  html = html.replace(/(["'])(file:\/\/\/[^"']+)\1/gi, (m, q, url) => { // import maps and any other file:// link
    let f; try { f = fileURLToPath(url) } catch { return m }
    if (!fs.existsSync(f)) { ctx.notes.push('not found, left as a link: ' + url); return m }
    return q + (/\.m?js$/i.test(f) ? moduleData(f, ctx, []) : `data:${mimeOf(f)};base64,` + fs.readFileSync(f).toString('base64')) + q;
  });
  return { html, notes: ctx.notes };
}
// what in a page still points at a file on disk (an exported page must have none)
export function diskLinks(html) {
  const out = new Set();
  for (const m of html.matchAll(/["'`](file:\/\/[^"'`\s]{0,120})/gi)) out.add(m[1]);
  for (const m of html.matchAll(SPEC)) if (isAbs(m[2]) || /^\.{1,2}\//.test(m[2])) out.add(m[2]);
  for (const m of html.matchAll(/<script[^>]*\ssrc=["']([^"']+)["']/gi)) if (!/^(data:|https?:)/i.test(m[1])) out.add(m[1]);
  return [...out];
}

// ---------- serve: the plain way to open a player by hand ----------
// a tiny static server on 127.0.0.1: the player at /, the film folder's own files, and each file:// file the page names
// at /__file/<n>/<name> (plus files beside it, for relative imports). Nothing else on the disk is reachable.
export function servePlayer(dir, { title, size, port = 0 } = {}) {
  const film = fs.readFileSync(path.join(dir, 'film.html'), 'utf8'), roots = [];
  const rewritten = film.replace(/(["'])(file:\/\/\/[^"']+)\1/gi, (m, q, url) => { let f; try { f = fileURLToPath(url) } catch { return m } roots.push(f); return `${q}/__file/${roots.length - 1}/${encodeURIComponent(path.basename(f))}${q}` });
  const page = playerHtml({ title, film: rewritten, size }), base = path.resolve(dir);
  const inside = (root, f) => { const r = path.relative(root, f); return r && !r.startsWith('..') && !path.isAbsolute(r) };
  return new Promise(async (ok, no) => {
    const http = await import('node:http');
    const srv = http.createServer((req, res) => {
      const u = decodeURIComponent(new URL(req.url, 'http://x').pathname); let f = null;
      if (u === '/' || u === '/index.html') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }); return res.end(page) }
      const m = /^\/__file\/(\d+)\/(.+)$/.exec(u);
      if (m && roots[+m[1]]) { const r = roots[+m[1]], c = path.resolve(path.dirname(r), m[2]); f = c === r || inside(path.dirname(r), c) ? c : null }
      else { const c = path.resolve(base, '.' + u); f = inside(base, c) ? c : null }
      if (!f || !fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404); return res.end('not here') }
      res.writeHead(200, { 'content-type': mimeOf(f), 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(res);
    });
    srv.once('error', no); srv.listen(port, '127.0.0.1', () => ok({ server: srv, url: `http://127.0.0.1:${srv.address().port}/` }));
  });
}

// ---------- commands ----------
function opts(list) {
  const a = { _: [], rest: [] }; const dd = list.indexOf('--');
  const head = dd >= 0 ? list.slice(0, dd) : list; if (dd >= 0) a.rest = list.slice(dd + 1);
  for (let i = 0; i < head.length; i++) {
    if (head[i].startsWith('--')) { const k = head[i].slice(2); if (head[i + 1] == null || head[i + 1].startsWith('--')) a[k] = 'yes'; else a[k] = head[++i] }
    else a._.push(head[i]);
  }
  return a;
}
const only = (a, allowed, cmd) => { for (const k of Object.keys(a)) if (!['_', 'rest', ...allowed].includes(k)) fail(`kit.mjs ${cmd} does not take --${k} (it takes ${allowed.map(x => '--' + x).join(', ') || 'no options'})`) };
const pad = (s, n) => String(s).length >= n ? String(s) + ' ' : String(s).padEnd(n);

function find(a) {
  only(a, ['json'], 'find');
  const req = a._.join(' ').trim(); if (!req) fail('say what you want, for example: node scripts/kit.mjs find "a flock of starlings"');
  const top = rank(req).slice(0, 3);
  if (a.json === 'yes') { console.log(JSON.stringify({ request: req, matches: top.map(r => ({ id: r.e.id, tool: r.e.tool, score: r.score, why: r.why, command: r.e.command ? filled(r.e.command, { out: `out/${r.e.id}` }) : null, interactive: !!r.e.interactive, status: status(r.e) })) }, null, 1)); return }
  if (!top.length) { console.log(`Nothing in the kit fits "${req}". The kit holds code-made scenes (planets, flocks, glaciers, oceans, typed titles, maps...).\nFor any other tool or skill: node scripts/advise.mjs`); return }
  top.forEach((r, i) => {
    const e = r.e;
    console.log(`${i + 1}. ${e.id}: ${e.name} (score ${r.score}, ${status(e)})`);
    console.log(`   makes: ${e.makes}`);
    console.log(`   why: ${r.why.join(', ')}`);
    if (e.command) console.log(`   run: ${filled(e.command, { out: `out/${e.id}` })}\n   or:  node scripts/kit.mjs make ${e.id} --out out/${e.id}`);
    else if (e.bundled) console.log(`   read: vendor/${e.bundled}/ (a bundled skill, not one command)`);
    else console.log(`   run: not yet (${e.pending})`);
    console.log(`   interactive: ${e.interactive ? (e.params ? 'yes, with live settings' : 'yes (play, scrub, speed)') + (e.command ? `: node scripts/kit.mjs interactive out/${e.id}` : '') : 'no, it makes ' + e.outputs.join(', ')}`);
    if (e.notes) console.log(`   limits: ${e.notes}`);
  });
}
function list(a) {
  only(a, ['outputs'], 'list');
  const OUT = ['film', 'interactive', 'data', 'sound', 'picture'];
  if (a.outputs && !OUT.includes(a.outputs)) fail(`--outputs is one of ${OUT.join(', ')}`);
  const rows = loadKit().filter(e => !a.outputs || e.outputs.includes(a.outputs));
  console.log(pad('id', 20) + pad('outputs', 30) + pad('interactive', 13) + pad('needs', 10) + 'status');
  for (const e of rows) console.log(pad(e.id, 20) + pad(e.outputs.join(','), 30) + pad(e.interactive ? (e.params ? 'yes+params' : 'yes') : 'no', 13) + pad(e.needs.join(','), 10) + status(e));
  console.log(`${rows.length} entries${a.outputs ? ' that make ' + a.outputs : ''}. Details: node scripts/kit.mjs find "<what you want>"`);
}
function make(a) {
  const [id] = a._; if (!id) fail('which one? node scripts/kit.mjs make <id> --out <folder> (ids: node scripts/kit.mjs list)');
  const e = loadKit().find(x => x.id === id); if (!e) fail(`no kit entry "${id}"; see node scripts/kit.mjs list, or find one: node scripts/kit.mjs find "${id}"`);
  if (e.bundled) fail(`${id} is a bundled skill, not one command: read vendor/${e.bundled}/`);
  if (!e.command) fail(`${id} is not ready yet: ${e.pending}`);
  const file = scriptFor(e); if (!file) fail(`${id} needs scripts/${e.tool}, which is not in this copy yet${e.arrives ? ` (it arrives with ${e.arrives})` : ''}`);
  const names = [...placeholders(e.command).keys()]; only(a, names, `make ${id}`);
  if (!a.out || a.out === 'yes') fail(`give a folder: node scripts/kit.mjs make ${id} --out <folder>`);
  const vals = { ...a, out: path.resolve(a.out) };
  const st = steps(e.command, vals, { strict: true }); st[st.length - 1] = passThrough(st[st.length - 1], a.rest);
  fs.mkdirSync(vals.out, { recursive: true });
  for (const s of st) {
    const script = s[0] === `scripts/${e.tool}` ? file : path.join(SKILL, s[0]);
    console.log('> node ' + [s[0], ...s.slice(1)].map(shown).join(' '));
    const q = spawnSync(process.execPath, [script, ...s.slice(1)], { stdio: 'inherit' });
    if (q.status !== 0) { process.exitCode = q.status || 1; return }
  }
  if (fs.existsSync(path.join(vals.out, 'film.html'))) console.log(`Interactive page: node scripts/kit.mjs interactive ${shown(a.out)}`);
}
async function interactive(a) {
  only(a, ['title', 'size', 'export', 'serve', 'port'], 'interactive');
  const [dir] = a._; if (!dir) fail('which folder? node scripts/kit.mjs interactive <film folder> [--title "..."]');
  const page = path.join(dir, 'film.html'); if (!fs.existsSync(page)) fail(`no film.html in ${path.resolve(dir)}: make the film first (node scripts/kit.mjs make <id> --out ${dir})`);
  let size = null; if (a.size) { const m = /^(\d{2,5})x(\d{2,5})$/.exec(a.size); if (!m) fail('--size is WIDTHxHEIGHT, like 1080x1920'); size = [+m[1], +m[2]] }
  const film = fs.readFileSync(page, 'utf8'); if (!/window\.film\s*=/.test(film)) fail(`${page} does not set window.film, so the player cannot drive it`);
  const title = a.title && a.title !== 'yes' ? a.title : path.basename(path.resolve(dir));
  if (a.port && !/^\d{1,5}$/.test(a.port)) fail('--port is a number, like 8080');
  let shared = null;
  if (a.export === 'yes') { // checked first, so a refused export writes nothing at all
    const r = inlineLocal(film, dir), left = diskLinks(r.html);
    if (left.length) fail(`share.html not written: it would still load from disk: ${left.slice(0, 3).join(', ')}${left.length > 3 ? ` and ${left.length - 3} more` : ''}${r.notes.length ? ' (' + r.notes[0] + ')' : ''}`);
    shared = r.html;
  }
  const out = path.join(dir, 'index.html'); fs.writeFileSync(out, playerHtml({ title, film, size }));
  const fromDisk = [...film.matchAll(SPEC)].some(m => /^file:/i.test(m[2]) || isAbs(m[2])) || /<script[^>]*type=["']importmap[\s\S]*?file:\/\//i.test(film);
  console.log(`wrote ${path.resolve(out)} (play, scrub, loop, speed, fullscreen, and any settings the film has)`);
  if (fromDisk && a.serve !== 'yes' && a.export !== 'yes') console.log(`  This film imports modules from disk (three.js), which a browser blocks when the page is opened by double-click.\n  Open it with: node scripts/kit.mjs interactive ${shown(dir)} --serve yes   or send the one-file copy: --export yes`);
  if (shared != null) {
    const share = path.join(dir, 'share.html');
    fs.writeFileSync(share, playerHtml({ title, film: shared, size }));
    console.log(`wrote ${path.resolve(share)} (${(fs.statSync(share).size / 1e6).toFixed(1)} MB, one file to send; nothing in it loads from disk)`);
  }
  if (a.serve === 'yes') {
    const { url } = await servePlayer(dir, { title, size, port: +(a.port || 0) });
    console.log(`serving the player at ${url}  (open it in Chrome or Edge; only this film's files are reachable; Ctrl+C stops it)`);
  }
}
function check() {
  const r = checkAll(); let bad = 0, wait = 0;
  for (const x of r) { if (!x.ok) x.kind === 'PENDING' ? wait++ : bad++; console.log(`${pad(x.ok ? 'ok' : x.kind, 9)}${pad(x.id, 20)}${x.line}`) }
  console.log(`kit check: ${r.length - bad - wait} ok, ${bad} mismatched, ${wait} pending`);
  if (bad || wait) process.exitCode = 1;
}

// ---------- self-test ----------
export const ROUTES = [
  ['an interactive glacier', 'glacier'], ['an interactive video of a glacier', 'glacier'], ['starlings murmuration', 'flock'], ['a flock of starlings', 'flock'],
  ['typewriter title', 'typewriter'], ['a typed title', 'typewriter'], ['the Odyssey route by sea', 'route'], ["Troy's voyage by sea", 'route'],
  ['how big is Betelgeuse compared to the sun', 'scale'], ['earthquakes this week on a globe', 'earthdata'], ['a black hole bending text', 'ascii-lens'],
  ['voxel city flyover', 'osm'], ['battle map with troop arrows', 'battle'], ['where is the sun at 5pm in Colombo', 'sun'], ['button click sounds', 'foley'],
  ['ocean waves underwater', 'ocean'], ['airliner taking off', 'airliner'], ['evolving creatures', 'tidepool'], ['rivers carve mountains', 'terrain-rivers'],
  ['planet spinning', 'planet'], ['logo reveal from dots', 'blinkreveal'], ['ascii portrait', 'ascii'], ['koi pond', 'scene'], ['how big is a size comparison', 'scale'],
  ['a looping silk background', 'bgloop'], ['a pop-up paper diorama of a village', 'papercraft'], ['a flowchart of how a bill becomes law', 'diagram'],
  ['visuals that pulse with my track', 'audioviz'], ['a heart beating on a medical monitor', 'heart'], ['a fantasy realm whose history plays out', 'kingdom'],
  ['what happens inside chatgpt when I type', 'llmatlas'], ['adam and sgd racing down a loss valley', 'losslands'], ['what colour is the moon behind smoke', 'mie-moon'],
  ['a drone shot flying over endless mountains', 'terrainviewer'], ['a little island made of wool', 'yarn'],
];
export const NOTHING = ['bake a chocolate cake', 'file my tax return', 'translate my email into French', 'a love song with guitar', 'fix my car brakes'];
const pick = (req, want) => { const top = rank(req)[0]; if (!top) return null; const e = top.e; return e.id === want || e.tool === want + '.mjs' || e.bundled === want ? want : e.id };
async function test() {
  let pass = 0, failed = 0; const ok = (name, c) => { let v = false; try { v = typeof c === 'function' ? c() : c } catch (e) { name += ' (' + e.message + ')' } v ? pass++ : failed++; console.log((v ? 'ok   ' : 'FAIL ') + name) };
  const me = fileURLToPath(import.meta.url), one = (name, re, ...args) => { const q = spawnSync(process.execPath, [me, ...args], { encoding: 'utf8' }), t = (q.stdout + q.stderr).trim(); ok('refuse: ' + name + (q.status !== 0 && re.test(t) && !t.includes('\n') ? '' : ` (got: ${t.slice(0, 300)})`), q.status !== 0 && re.test(t) && !t.includes('\n')) };
  const K = loadKit();
  ok('catalogue: every entry has id, name, makes, words, outputs, interactive, source, needs, notes', K.every(e => e.id && e.name && e.makes && Array.isArray(e.words) && e.words.length >= 4 && e.outputs.length && typeof e.interactive === 'boolean' && e.source && e.needs.length && typeof e.notes === 'string' && ('command' in e)));
  ok('catalogue: outputs and needs use the agreed words', K.every(e => e.outputs.every(o => ['film', 'interactive', 'data', 'sound', 'picture'].includes(o)) && e.needs.every(n => ['browser', 'network', 'ffmpeg', 'nothing'].includes(n))));
  ok('catalogue: every command has {out} or says it writes no file', K.filter(e => e.command).every(e => /\{out\}/.test(e.command) || /writes no file|not used/.test(e.notes)));
  ok('stemming: spinning/spin, typed/typing/type, waves/wave, compared/compare', stem('spinning') === stem('spin') && stem('typed') === stem('typing') && stem('typing') === stem('type') && stem('waves') === stem('wave') && stem('compared') === stem('compare'));
  for (const [req, want] of ROUTES) ok(`route: "${req}" -> ${want}`, () => { const got = pick(req, want); if (got !== want) throw Error('got ' + got); return true });
  for (const req of NOTHING) ok(`route: "${req}" -> nothing`, () => { const r = rank(req); if (r.length) throw Error('got ' + r[0].e.id); return true });
  ok('find: a phrase hit outranks a single word ("route by sea" beats "sea")', () => { const r = rank('the Odyssey route by sea'); return r[0].e.id === 'route' && r.find(x => x.e.id === 'ocean') && r[0].score > r.find(x => x.e.id === 'ocean').score });
  // commands
  ok('commands: placeholders fill with defaults, quoted words stay whole', () => { const s = steps(K.find(e => e.id === 'sun-at').command, { out: 'x' }); return s[0][3] === '2026-06-21 17:00' && s[0][2] === '6.9271,79.8612' });
  ok('commands: a required input is refused in one line when missing', () => { try { steps('node scripts/ascii.mjs make {picture} --out {out}', { out: 'x' }, { strict: true }) } catch (e) { return /--picture/.test(e.message) && !e.message.includes('\n') } });
  ok('commands: flags after -- replace or add on the last step', () => { const s = passThrough(['scripts/flock.mjs', 'make', 'fish', '--count', '300'], ['--count', '80', '--seed', '4']); return s.join(' ') === 'scripts/flock.mjs make fish --count 80 --seed 4' });
  ok('commands: two steps split at &&', () => steps(K.find(e => e.id === 'osm-flyover').command, { out: 'o' }).length === 2);
  // the player
  const FP = [{ name: 'speed', label: 'Speed', type: 'number', min: 0, max: 3, step: 0.1, value: 1, live: true }, { name: 'shape', label: 'Shape', type: 'choice', options: ['disc', 'square'], value: 'disc', live: true }, { name: 'ink', label: 'Ink', type: 'color', value: '#204060', live: false }];
  const fake = `<!doctype html><canvas width="320" height="180"></canvas><script>const c=document.querySelector('canvas').getContext('2d');let S={speed:1,shape:'disc',ink:'#204060'};
window.film={seconds:4,ready:Promise.resolve(),params:${JSON.stringify(FP)},
set(p){if('ink' in p)return false;Object.assign(S,p);for(const q of this.params)if(q.name in p)q.value=p[q.name];return true},draw(t){c.fillStyle='#fff';c.fillRect(0,0,320,180);c.fillStyle=S.ink;const x=20+t*S.speed*60;S.shape==='disc'?(c.beginPath(),c.arc(x,90,20,0,7),c.fill()):c.fillRect(x-20,70,40,40)}};</script>`;
  const html = playerHtml({ title: 'Fake film', film: fake, size: null }), panelHtml = controlsFor(FP);
  ok('player: has play, scrubber, loop, speed 0.25x to 4x, fullscreen and the time readout', ['id="play"', 'id="scrub"', 'id="loop"', 'value="0.25"', 'value="4"', 'id="full"', 'id="time"'].every(s => html.includes(s)));
  ok('player: keyboard (space, arrows, L) and requestAnimationFrame at the chosen speed', /ev\.key === ' '/.test(html) && /ArrowLeft/.test(html) && /ArrowUp/.test(html) && /'l'/.test(html) && /requestAnimationFrame\(tick\)/.test(html) && /dt \* speed/.test(html));
  ok('player: the film goes in by srcdoc (works from file://), and a </script> in it cannot end the player', /frame\.srcdoc = FILM/.test(html) && html.split('</script>').length === 2);
  ok('player: three params give a slider, a select and a fixed colour picker', /type="range"[^>]*min="0"[^>]*max="3"/.test(panelHtml) && /<select[^>]*><option selected>disc<\/option><option>square<\/option>/.test(panelHtml) && /type="color"[^>]*disabled/.test(panelHtml) && /Set when made/.test(panelHtml));
  ok('player: live params are enabled and call film.set', !/id="p0"[^>]*disabled/.test(panelHtml) && /F\.set\(\{ \[p\.name\]: v \}\)/.test(html));
  ok('player: plain look (no gradient, glow, shadow or purple)', !/gradient|box-shadow|text-shadow|glow|#8b5cf6|#7c3aed|purple|violet/i.test(html.replace(fake, '').replace(JSON.stringify(fake), '')));
  ok('player: a film with no params says so', /no settings/.test(controlsFor([])));
  { const dir = fs.mkdtempSync(path.join(process.env.TEMP || process.env.TMPDIR || '/tmp', 'kit test ')); fs.writeFileSync(path.join(dir, 'film.html'), fake.replace('<canvas', '<script src="extra.js"></script><canvas')); fs.writeFileSync(path.join(dir, 'extra.js'), 'window.extra=1;');
    const q = spawnSync(process.execPath, [fileURLToPath(import.meta.url), 'interactive', dir, '--title', 'Fake film', '--export', 'yes'], { encoding: 'utf8' });
    ok('interactive: writes index.html and share.html with the local script inlined', q.status === 0 && fs.existsSync(path.join(dir, 'index.html')) && fs.readFileSync(path.join(dir, 'share.html'), 'utf8').includes('window.extra=1;'));
    // a page that imports a module from disk by an absolute file:// path, and that module imports a neighbour relatively
    const lib = path.join(dir, 'lib dir'); fs.mkdirSync(lib); fs.writeFileSync(path.join(lib, 'helper.js'), 'export const two = 2;\n');
    fs.writeFileSync(path.join(lib, 'main.js'), "import { two } from './helper.js';\nexport const four = two * 2;\n");
    const url = 'file:///' + path.join(lib, 'main.js').replace(/\\/g, '/').replace(/^\//, '').split('/').map(encodeURIComponent).join('/').replace(/^([A-Za-z])%3A/, '$1:');
    const modPage = fake.replace('<script>', `<script type="module">import { four } from '${url}'; window.four = four;</script><script>`);
    const md = path.join(dir, 'modfilm'); fs.mkdirSync(md); fs.writeFileSync(path.join(md, 'film.html'), modPage);
    ok('export: the fake page links to disk before (so the check would catch it)', diskLinks(modPage).some(l => /^file:/.test(l)));
    const r = inlineLocal(modPage, md);
    ok('export: no file:// or absolute-path import is left, the module and its relative import are data: URLs', () => { if (diskLinks(r.html).length) throw Error(diskLinks(r.html).join()); const d = /from '(data:text\/javascript;base64,[^']+)'/.exec(r.html); const inner = Buffer.from(d[1].split(',')[1], 'base64').toString(); return /from 'data:text\/javascript;base64,/.test(inner) && Buffer.from(/'data:text\/javascript;base64,([^']+)'/.exec(inner)[1], 'base64').toString().includes('export const two = 2') });
    { const q = spawnSync(process.execPath, [fileURLToPath(import.meta.url), 'interactive', md, '--export', 'yes'], { encoding: 'utf8' }), sh = path.join(md, 'share.html');
      ok('export: kit.mjs interactive --export yes writes share.html with nothing loading from disk', q.status === 0 && fs.existsSync(sh) && !diskLinks(JSON.parse(/\}\)\((".*?"), \[/s.exec(fs.readFileSync(sh, 'utf8'))[1].replace(/<\\\//g, '</').replace(/<\\!--/g, '<!--'))).length && /nothing in it loads from disk/.test(q.stdout)) }
    { const q = spawnSync(process.execPath, [fileURLToPath(import.meta.url), 'interactive', md], { encoding: 'utf8' });
      ok('interactive: a page that imports from disk gets told how to open it (--serve yes or --export yes)', q.status === 0 && /--serve yes/.test(q.stdout) && /--export yes/.test(q.stdout)) }
    fs.writeFileSync(path.join(md, 'film.html'), modPage.replace('main.js', 'gone.js'));
    one('export refuses a page whose module is missing, and writes nothing', /share\.html not written/, 'interactive', md, '--export', 'yes');
    // the local server: the player, the film folder, the named file, and nothing else (127.0.0.1 only)
    fs.writeFileSync(path.join(md, 'film.html'), modPage); fs.writeFileSync(path.join(dir, 'secret.txt'), 'no');
    const { server, url: base } = await servePlayer(md, { title: 'Fake film' }), http = await import('node:http');
    const get = u => new Promise(res => http.get(base.replace(/\/$/, '') + u, r2 => { let b = ''; r2.on('data', c => b += c); r2.on('end', () => res({ code: r2.statusCode, body: b })) }).on('error', e => res({ code: 0, body: e.message })));
    const home = await get('/'), m = /\/__file\/0\/main\.js/.test(home.body), mod = await get('/__file/0/main.js'), rel = await get('/__file/0/helper.js'), out1 = await get('/../secret.txt'), out2 = await get('/__file/0/../../secret.txt'), own = await get('/film.html');
    server.close();
    ok('serve: the player is at /, file:// imports point at /__file/, the module and its neighbour are served', home.code === 200 && m && mod.code === 200 && /four/.test(mod.body) && rel.code === 200 && own.code === 200);
    ok('serve: nothing outside the film folder or beside the named files is reachable', out1.code === 404 && out2.code === 404);
    fs.rmSync(dir, { recursive: true, force: true }); }
  // check on the real catalogue
  const C = checkAll(), mism = C.filter(x => !x.ok && x.kind === 'MISMATCH'), pend = C.filter(x => x.kind === 'PENDING');
  ok(`check: no catalogued flag or subcommand is missing from its tool (${C.length - mism.length - pend.length} ok)` + (mism.length ? ': ' + mism.map(x => x.id + ' ' + x.line).join(' | ') : ''), !mism.length);
  if (pend.length) console.log(`note  check: waiting for builders: ${pend.map(x => x.id).join(', ')} (run kit.mjs check again when they land)`);
  ok('check: a made-up flag is caught', () => { const e = { id: 'x', tool: 'flock.mjs', command: 'node scripts/flock.mjs make fish --out {out} --wings 4' }; const r = checkEntry(e); return !r.ok && /--wings/.test(r.line) });
  ok('check: a made-up subcommand is caught', () => { const r = checkEntry({ id: 'x', tool: 'flock.mjs', command: 'node scripts/flock.mjs fly --out {out}' }); return !r.ok && /fly/.test(r.line) });
  // refusals, each one line
  one('an unknown id', /no kit entry "dragons"/, 'make', 'dragons', '--out', 'x');
  one('make without --out', /--out <folder>/, 'make', 'flock');
  one('a bundled skill has no command', /bundled skill/, 'make', 'papercraft', '--out', 'x');
  one('an option the entry does not take', /does not take --wings/, 'make', 'flock', '--out', 'x', '--wings', '3');
  one('interactive on a folder with no film.html', /no film\.html/, 'interactive', path.join(SKILL, 'data'));
  one('an empty find', /say what you want/, 'find');
  one('an unknown command', /unknown command "fly"/, 'fly');
  console.log(`kit self-test: ${pass} passed, ${failed} failed`);
  if (failed) process.exitCode = 1;
}

const isMain = process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url));
if (isMain) {
  const [cmd, ...rest] = process.argv.slice(2), a = opts(rest);
  try {
    if (cmd === 'find') find(a);
    else if (cmd === 'list') list(a);
    else if (cmd === 'make') make(a);
    else if (cmd === 'interactive') await interactive(a);
    else if (cmd === 'check') check();
    else if (cmd === 'test') await test();
    else fail(cmd ? `unknown command "${cmd}": use find, list, make, interactive, check or test` : 'node scripts/kit.mjs find "<request>" | list | make <id> --out <folder> | interactive <folder> | check | test');
  } catch (e) { if (e instanceof Refuse) { console.error(e.message); process.exit(1) } throw e }
}
