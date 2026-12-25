// Plays a film.html with no browser: the page's own code draws on a canvas from @napi-rs/canvas.
// For places with no working browser (ChatGPT's workspace, bare containers). Only 2D pages work here:
// films drawn with kit.js. Pages built on engine.js or picture.js need WebGL, so they need a real browser.
// Install once: npm install --prefix ~/.odysseus @napi-rs/canvas   (or in this skill's folder)
import './oops.js'; // plain-English errors
import fs from 'fs'; import os from 'os'; import path from 'path'; import vm from 'vm'; import { createRequire } from 'module'; import { fileURLToPath } from 'url';

export const INSTALL = 'npm install --prefix ' + path.join(os.homedir(), '.odysseus') + ' @napi-rs/canvas';
// the canvas package from the user's folder, this skill's folder or ~/.odysseus
export function canvasLib() {
  for (const d of [process.cwd(), fileURLToPath(new URL('..', import.meta.url)), path.join(os.homedir(), '.odysseus')])
    try { return createRequire(path.join(d, 'noop.js'))('@napi-rs/canvas') } catch { }
}

// A browser takes the first font in a list that is installed. Skia does not see "Arial Black" as a family
// (it is Arial at weight 900), and a Linux box has Liberation or DejaVu where Windows has Arial.
const LIKE = { arial: ['Liberation Sans', 'Arimo', 'DejaVu Sans'], helvetica: ['Liberation Sans', 'Arimo', 'DejaVu Sans'], 'times new roman': ['Liberation Serif', 'Tinos', 'DejaVu Serif'], georgia: ['Liberation Serif', 'DejaVu Serif'], 'courier new': ['Liberation Mono', 'Cousine', 'DejaVu Sans Mono'], consolas: ['Liberation Mono', 'DejaVu Sans Mono'], impact: ['Anton', 'Oswald', 'DejaVu Sans Condensed'], 'comic sans ms': ['Comic Neue', 'DejaVu Sans'] };
const WEIGHT = { thin: 100, light: 300, medium: 500, semibold: 600, bold: 700, extrabold: 800, black: 900, heavy: 900 };
const GENERIC = /^(serif|sans-serif|monospace|cursive|fantasy|system-ui|ui-\w+)$/i;
function fixFont(F, v) {
  const m = /^(.*?)(\d*\.?\d+(?:px|pt|em|rem|%))(\/\S+)?\s+(.+)$/.exec(String(v)); if (!m) return v;
  let pre = m[1], fams = m[4].split(',').map(s => s.trim().replace(/^["']|["']$/g, ''));
  const has = f => F.has(f), weigh = n => pre = /\b(\d00|bold|bolder|normal)\b/i.test(pre) ? pre.replace(/\b(\d00|bold|bolder|normal)\b/i, n) : n + ' ' + pre;
  for (const f of fams) {
    if (GENERIC.test(f)) return `${pre}${m[2]}${m[3] || ''} ${f}`;
    const q = /^(.+?)\s+(thin|light|medium|semibold|bold|extrabold|black|heavy)$/i.exec(f), cands = [f, ...(LIKE[f.toLowerCase()] || [])];
    if (q) cands.push(q[1], ...(LIKE[q[1].toLowerCase()] || []));
    for (const c of cands) if (has(c)) { if (q && c !== f) weigh(WEIGHT[q[2].toLowerCase()]); return `${pre}${m[2]}${m[3] || ''} "${c}", sans-serif` }
  }
  return v;
}

export async function openCanvas(url, w, h) {
  const C = canvasLib(); if (!C) throw Error('No browser and no @napi-rs/canvas. Run: ' + INSTALL);
  const proto = Object.getPrototypeOf(C.createCanvas(1, 1).getContext('2d')), fd = Object.getOwnPropertyDescriptor(proto, 'font');
  if (fd?.set && !proto.__odysseusFont) Object.defineProperty(proto, 'font', { configurable: true, get: fd.get, set(v) { fd.set.call(this, fixFont(C.GlobalFonts, v)) } }), proto.__odysseusFont = 1;
  const file = url.startsWith('file:') ? fileURLToPath(url) : url, dir = path.dirname(file), html = fs.readFileSync(file, 'utf8');
  if (/\b(engine|picture)\.js\b/.test(html)) throw Error('This page draws with WebGL (engine.js or picture.js), which needs a real browser. With no browser, draw the film in 2D with kit.js (see examples/).');
  const errors = [], noop = () => { }, style = () => ({ cssText: '', setProperty: noop }), byId = {}, canvases = [];
  const element = tag => ({ tagName: tag.toUpperCase(), style: style(), children: [], appendChild(e) { this.children.push(e); return e }, removeChild: noop, remove: noop, setAttribute: noop, getAttribute: () => null, addEventListener: noop, removeEventListener: noop, classList: { add: noop, remove: noop, toggle: noop, contains: () => false }, getBoundingClientRect: () => ({ x: 0, y: 0, left: 0, top: 0, width: w, height: h, right: w, bottom: h }), set textContent(v) { }, set innerHTML(v) { } });
  const canvas = (cw = 300, ch = 150) => {
    const c = C.createCanvas(cw, ch), get = c.getContext.bind(c);
    Object.assign(c, { tagName: 'CANVAS', style: style(), addEventListener: noop, removeEventListener: noop, setAttribute: noop, getAttribute: () => null, getBoundingClientRect: () => ({ x: 0, y: 0, left: 0, top: 0, width: c.width, height: c.height, right: c.width, bottom: c.height }) });
    c.getContext = (k, o) => k === '2d' ? get('2d', o) : null; // no WebGL here
    return c;
  };
  // the canvases written in the page, in order; the first one is the screen
  for (const m of html.matchAll(/<canvas\b([^>]*)>/gi)) { const c = canvas(w, h), id = /\bid\s*=\s*["']?([\w-]+)/i.exec(m[1])?.[1]; if (id) { c.id = id; byId[id] = c } canvases.push(c) }
  if (!canvases.length) canvases.push(canvas(w, h));
  const screen = canvases[0], body = element('body'), find = sel => { sel = sel.trim(); const id = /#([\w-]+)/.exec(sel)?.[1]; if (id) return byId[id] || null; if (/^canvas\b/i.test(sel)) return screen; if (sel === 'body') return body; return null };
  const fonts = { ready: Promise.resolve(), load: async () => [], add: noop, check: () => true, forEach: noop, status: 'loaded' };
  const document = { readyState: 'complete', body, documentElement: element('html'), head: element('head'), fonts, querySelector: find, querySelectorAll: s => { const e = find(s); return /^canvas\b/i.test(s.trim()) ? canvases : e ? [e] : [] }, getElementById: id => byId[id] || null, getElementsByTagName: t => /canvas/i.test(t) ? canvases : [], createElement: t => /^canvas$/i.test(t) ? canvas() : element(t), createElementNS: (_, t) => element(t), addEventListener: noop, removeEventListener: noop, title: '' };
  class Image extends C.Image { set src(v) { try { super.src = fs.readFileSync(/^data:/.test(v) ? v : path.resolve(dir, decodeURI(String(v).replace(/^file:\/\/\/?/, '').replace(/[?#].*$/, '')))) } catch (e) { errors.push('image ' + v + ': ' + e.message) } } get src() { return '' } }
  const t0 = performance.now(), g = {
    document, innerWidth: w, innerHeight: h, devicePixelRatio: 1, console, performance, setTimeout, clearTimeout, setInterval, clearInterval, queueMicrotask, structuredClone, Promise,
    requestAnimationFrame: cb => setTimeout(() => cb(performance.now() - t0), 0), cancelAnimationFrame: clearTimeout,
    Path2D: C.Path2D, DOMMatrix: C.DOMMatrix, DOMPoint: C.DOMPoint, ImageData: C.ImageData, Image, OffscreenCanvas: function (a, b) { return canvas(a, b) },
    addEventListener: noop, removeEventListener: noop, matchMedia: () => ({ matches: false, addEventListener: noop }), getComputedStyle: () => ({ getPropertyValue: () => '' }),
    location: { href: url, search: '', hash: '' }, navigator: { userAgent: 'odysseus-canvas', language: 'en' }, fetch: undefined,
  };
  const ctx = vm.createContext(g); g.window = g.self = g.globalThis = vm.runInContext('this', ctx);
  vm.runInContext('window.paint = () => Promise.resolve(1)', ctx);
  // the page's scripts, in order, the way a browser runs them
  for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    const src = /\bsrc\s*=\s*["']([^"']+)["']/i.exec(m[1])?.[1], code = src ? fs.readFileSync(path.resolve(dir, src), 'utf8') : m[2];
    try { vm.runInContext(code, ctx, { filename: src || path.basename(file) }) } catch (e) { errors.push(e?.stack?.split('\n').slice(0, 2).join(' ') || String(e)) }
  }
  const run = async expression => { const r = vm.runInContext(expression, ctx); return await r };
  if (errors.length) throw Error(errors[0]);
  if (!(await run('!!window.film'))) throw Error('the page never set window.film');
  await run('Promise.all([document.fonts.ready, window.film.ready]).then(()=>1)');
  return { run, errors, close: async () => { }, shot: async format => format === 'png' ? screen.encode('png') : screen.encode('jpeg', 95), engine: 'canvas' };
}
