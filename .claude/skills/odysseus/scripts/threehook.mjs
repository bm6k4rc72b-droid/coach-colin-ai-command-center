import './oops.js'; // plain-English errors
// A small hook that finds the three.js renderer, scenes and cameras inside any film page, so a checker
// (worldcheck.mjs) or an extra render pass (pathtrace.mjs) can work on a film it did not make. Used as a library:
//   import { hookScript, findFrame } from './threehook.mjs'
//   hookScript(imports)  the browser script (a string) to run before the page's own: it sets window.__THREE_DEVTOOLS__,
//                        which three.js (r170 and later) tells about every WebGLRenderer and Scene it makes, wraps each
//                        renderer's render() to remember the last scenes and cameras drawn, and gives the same hook to
//                        every srcdoc iframe the page makes (the scene pages of livefilm.js and scene.mjs), adding
//                        `imports` (name -> URL) to their import maps.
//   rewriteHtml(html, imports)  the same rewrite done in Node: the hook first in <head>, the imports in the import map.
//   FIND                 a browser expression: the window (top page or an iframe) whose renderer drew last, or null.
// Nothing here changes a picture: render() is passed straight through unless window.__ody3.hold is set (a pass that
// has drawn the frame itself holds the page's own renders off until the next film.draw).
// No commands: node scripts/threehook.mjs test runs its self-test.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// runs in the page: SRC is this function's own text (to hand on to iframes), IMPORTS the import map additions
function HOOK(SRC, IMPORTS) {
  if (window.__ody3) return;
  var reg = window.__ody3 = { renderers: [], scenes: [], calls: [], n: 0, hold: false, rev: null };
  var dt = window.__THREE_DEVTOOLS__;
  if (!dt) { try { dt = window.__THREE_DEVTOOLS__ = new EventTarget(); } catch (e) { return; } }
  dt.addEventListener('register', function (e) { reg.rev = e.detail && e.detail.revision; });
  dt.addEventListener('observe', function (e) {
    var o = e.detail; if (!o) return;
    if (o.isScene) { reg.scenes.push(o); return; }
    if (typeof o.render !== 'function' || !o.domElement || o.__odyRender) return;
    reg.renderers.push(o); var r0 = o.render; o.__odyRender = r0;
    o.render = function (s, c) {
      if (reg.hold) return;
      reg.n++;
      if (s && s.isObject3D && c && c.isCamera && !reg.quiet) {
        // the part of the canvas drawn: a page may draw a second view into a corner with setViewport / setScissor
        var vp = { copy: function (a) { this.z = a.z; this.w = a.w; return this; } }, el = o.domElement, cw = (el && el.width) || 1, ch = (el && el.height) || 1;
        try { o.getViewport(vp); } catch (e) { vp.z = cw; vp.w = ch; }
        // a render into a target (a post pass, or a second view shown elsewhere) counts by the target's size
        var pr = (o.getPixelRatio && o.getPixelRatio()) || 1, rt = o.getRenderTarget();
        var part = rt ? Math.min(1, (rt.width * rt.height) / (cw * ch)) : Math.min(1, (vp.z * pr * vp.w * pr) / (cw * ch));
        reg.calls.push({ s: s, c: c, r: o, screen: rt === null, part: part || 1, n: reg.n, at: Date.now() }); if (reg.calls.length > 64) reg.calls.shift();
      }
      return r0.call(o, s, c);
    };
    // a held frame must not be wiped either (post passes clear before they draw)
    if (typeof o.clear === 'function') { var c0 = o.clear; o.__odyClear = c0; o.clear = function () { if (reg.hold) return; return c0.apply(o, arguments); }; }
  });
  // the scene the film shows: the renderer with the biggest canvas on screen (a film may have a small second view),
  // then of its last renders the one with the most meshes (a post pass draws a single quad)
  reg.main = function () {
    var best = null, bestN = -1, seen = new Map();
    for (var i = reg.calls.length - 1; i >= 0 && i >= reg.calls.length - 32; i--) {
      var k = reg.calls[i], m = seen.get(k.s), el = k.r.domElement, area = el && el.getBoundingClientRect ? (function (b) { return b.width * b.height; })(el.getBoundingClientRect()) : 0;
      if (m === undefined) { m = 0; k.s.traverseVisible(function (x) { if (x.isMesh || x.isPoints || x.isLine) m++; }); seen.set(k.s, m); }
      var score = area * (k.part || 1) * 1e4 + Math.min(m, 9999) + (k.c.isPerspectiveCamera ? 0.5 : 0);
      if (score > bestN) { bestN = score; best = k; }
    }
    return best && { renderer: best.r, scene: best.s, camera: best.c, meshes: seen.get(best.s) };
  };
  // run fn with the whole canvas as the viewport and no scissor, then put the page's own state back
  reg.full = function (r, V4, fn) {
    var vp = new V4(), sc = new V4(), st = r.getScissorTest(), sz = r.domElement, pr = r.getPixelRatio();
    r.getViewport(vp); r.getScissor(sc);
    r.setScissorTest(false); r.setViewport(0, 0, sz.width / pr, sz.height / pr);
    var q = reg.quiet; reg.quiet = true; // the checker's and the path tracer's own renders are not the film's
    try { return fn(); } finally { reg.quiet = q; r.setViewport(vp); r.setScissor(sc); r.setScissorTest(st); }
  };
  var esc = function (s) { return s.replace(/<\//g, '<\\/'); };
  window.__odyRewrite = function (html) {
    var tag = '<script>(' + SRC + ')(' + esc(JSON.stringify(SRC)) + ',' + esc(JSON.stringify(IMPORTS)) + ')<\/script>';
    var keys = Object.keys(IMPORTS || {}), map = /<script\b[^>]*type\s*=\s*["']?importmap["']?[^>]*>([\s\S]*?)<\/script>/i.exec(html), extra = '';
    if (keys.length) {
      if (map) { try { var j = JSON.parse(map[1]); j.imports = j.imports || {}; keys.forEach(function (k) { if (!j.imports[k]) j.imports[k] = IMPORTS[k]; }); html = html.slice(0, map.index) + '<script type="importmap">' + esc(JSON.stringify(j)) + '<\/script>' + html.slice(map.index + map[0].length); } catch (e) { } }
      else extra = '<script type="importmap">' + esc(JSON.stringify({ imports: IMPORTS })) + '<\/script>';
    }
    var at = /<head\b[^>]*>/i.exec(html);
    return at ? html.slice(0, at.index + at[0].length) + tag + extra + html.slice(at.index + at[0].length) : tag + extra + html;
  };
  try {
    var P = HTMLIFrameElement.prototype, d = Object.getOwnPropertyDescriptor(P, 'srcdoc');
    if (d && d.set && !P.__odySrcdoc) {
      Object.defineProperty(P, 'srcdoc', { configurable: true, enumerable: d.enumerable, get: d.get, set: function (v) { d.set.call(this, window.__odyRewrite(String(v))); } });
      P.__odySrcdoc = 1;
    }
  } catch (e) { }
}

const SRC = HOOK.toString();
const esc = s => s.replace(/<\//g, '<\\/');
export function hookScript(imports = {}) { return `(${SRC})(${esc(JSON.stringify(SRC))},${esc(JSON.stringify(imports))});`; }

// the same rewrite in Node, for a film page written to disk (the top page of a film; its iframes get it at run time)
export function rewriteHtml(html, imports = {}) {
  const tag = `<script>${hookScript(imports)}</script>`, keys = Object.keys(imports);
  const map = /<script\b[^>]*type\s*=\s*["']?importmap["']?[^>]*>([\s\S]*?)<\/script>/i.exec(html);
  let extra = '';
  if (keys.length) {
    if (map) {
      let j; try { j = JSON.parse(map[1]); } catch { throw Error('the film page\'s import map is not readable JSON'); }
      j.imports = j.imports || {}; for (const k of keys) if (!j.imports[k]) j.imports[k] = imports[k];
      html = html.slice(0, map.index) + `<script type="importmap">${esc(JSON.stringify(j))}</script>` + html.slice(map.index + map[0].length);
    } else extra = `<script type="importmap">${esc(JSON.stringify({ imports }))}</script>`;
  }
  const at = /<head\b[^>]*>/i.exec(html);
  return at ? html.slice(0, at.index + at[0].length) + tag + extra + html.slice(at.index + at[0].length) : tag + extra + html;
}

// browser expression: the hooked window whose renderer drew most recently (the top page or an iframe), else null
export const FIND = `(function(){var all=[];(function walk(w){try{if(w.__ody3&&w.__ody3.calls.length)all.push(w);for(var i=0;i<w.frames.length;i++)walk(w.frames[i])}catch(e){}})(window);all.sort(function(a,b){return b.__ody3.calls[b.__ody3.calls.length-1].at-a.__ody3.calls[a.__ody3.calls.length-1].at});return all[0]||null})()`;

function selfTest() {
  let n = 0; const ok = (c, m) => { if (!c) throw Error('threehook self-test failed: ' + m); n++; };
  const h = rewriteHtml('<!doctype html><html><head><script type="importmap">{"imports":{"three":"x.js"}}</script></head><body></body></html>', { 'three-mesh-bvh': 'b.js', three: 'other.js' });
  ok(/<head><script>\(function HOOK/.test(h), 'the hook goes first in <head>');
  ok(h.includes('"three":"x.js"') && h.includes('"three-mesh-bvh":"b.js"'), 'imports are added and the page\'s own are kept');
  ok(!/<\/script>[^<]*<\/script>/.test(h.replace(/<script[\s\S]*?<\/script>/g, '')), 'no stray script end');
  const h2 = rewriteHtml('<p>no head</p>', { a: 'a.js' });
  ok(h2.startsWith('<script>') && h2.includes('<script type="importmap">{"imports":{"a":"a.js"}}</script><p>'), 'a page without <head> or import map gets both in front');
  ok(!/<\/script/i.test(hookScript({ x: '</script>' }).replace(/<\\\//g, '')), 'the hook text never closes a script tag early');
  // the hook itself, in a fake window: renders are recorded, held, and the busiest scene is the main one
  const listeners = {}, fakeWin = { EventTarget: class { addEventListener(k, f) { listeners[k] = f; } } };
  const run = new Function('window', 'EventTarget', 'HTMLIFrameElement', 'Map', hookScript({}));
  run(fakeWin, fakeWin.EventTarget, function () { }, Map);
  const mk = k => ({ isObject3D: true, isScene: true, traverseVisible: f => { for (let i = 0; i < k; i++) f({ isMesh: true }); } });
  let drawn = 0; const r = { render: () => drawn++, domElement: {}, getRenderTarget: () => null };
  const big = mk(40), quad = mk(1), cam = { isCamera: true, isPerspectiveCamera: true };
  listeners.observe({ detail: r }); listeners.observe({ detail: big });
  r.render(big, cam); r.render(quad, { isCamera: true });
  ok(drawn === 2 && fakeWin.__ody3.calls.length === 2, 'renders pass through and are recorded');
  ok(fakeWin.__ody3.main().scene === big && fakeWin.__ody3.main().meshes === 40, 'the scene with the most meshes is the main one');
  fakeWin.__ody3.hold = true; r.render(big, cam); ok(drawn === 2, 'hold stops the page\'s own renders');
  ok(fakeWin.__ody3.scenes.length === 1, 'scenes are seen as three.js makes them');
  console.log(`threehook self-test: ${n} passed`);
}
if (((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b); } catch { return path.resolve(a) === b; } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const cmd = process.argv[2];
  if (cmd === 'test') selfTest();
  else { console.error('node scripts/threehook.mjs test   (a library for worldcheck.mjs and pathtrace.mjs; it has no other commands)'); process.exit(1); }
}
