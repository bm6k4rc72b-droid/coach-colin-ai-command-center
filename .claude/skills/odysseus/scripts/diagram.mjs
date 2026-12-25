#!/usr/bin/env node
// Diagrams as frames: a small spec becomes an editorial SVG in the film's palette, checked before render, then built up
// node by node on the words of the voice.
//   node scripts/diagram.mjs draw spec.json --out frame.svg [--size 1920x1080] [--hand yes]
//        --hand yes: a hand-drawn look (each line and box edge drawn as two slightly wobbly, seeded strokes, the way
//        Excalidraw and rough.js look; labels unchanged). The default stays flat.
//   node scripts/diagram.mjs dots spec.json|flow.mmd --out film.html [--seconds 8] [--size 1920x1080] [--hand yes]
//        the diagram as a film page with a dot travelling along every link, each link a beat after the one before; the film
//        loops with no jump (seconds in steps of 1.6). Then: node scripts/render.mjs film.html flow.mp4
//        Any command takes a Mermaid flowchart (.mmd or .mermaid) in place of spec.json: see mermaid() below.
//   node scripts/diagram.mjs excalidraw spec.json --out diagram.excalidraw [--size 1920x1080]
//        the same layout as an editable Excalidraw file: a shape per node with its label inside, a bound arrow per link
//        (its label on the arrow), the title as free text, the highlight filled with the accent, the paper as background.
//        Ids and seeds come from a hash of the spec, so the same spec writes the same file.
//   node scripts/diagram.mjs reveal spec.json --words words.json --out <folder> [--size 1920x1080] [--hand yes]
//        words.json: [{ w, s, e }] (captime.mjs or whisper word times). Each node appears on the first word that names it;
//        writes step-01.svg... (one per node) and reveal.json with each step's time, for the edit list.
//   node scripts/diagram.mjs test      checks the Excalidraw file and the hand look end to end
// A whiteboard film: write the .excalidraw, open it at excalidraw.com (free, no account) to adjust, export a PNG, then
// `drawon.mjs render` draws it on stroke by stroke.
// spec.json: { "type": "flow" | "tree" | "cycle", "title": "...", "nodes": [{ "id", "label" }], "links": [["from", "to", "label?"]],
//              "highlight": "<one node id>", "palette": { "ink", "paper", "accent" } }  (palette: the chosen style's colours)
// Refused before anything is drawn: boxes that overlap or leave the frame, a link label behind a box, two arrows that cross, an arrow
// through a box that is not its own ("cross": "ok" in the spec lets a meant crossing through).
// The rules (guides/vfx.md, "Diagrams"): one highlighted node, flat ink lines, no shadows or gradients, every label fits its
// box, no box overlaps another or leaves the frame. A spec that breaks one is refused with the reason before anything is drawn.
// Built from: cathrynlavery/diagram-design (MIT), its editorial diagram rules (one focal node, flat marks, a check before render);
// excalidraw/excalidraw (MIT), its .excalidraw file format and its hand-drawn look.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { open, findBrowser } from './browser.mjs';

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const FS = 34, CH = FS * 0.56, BW = 340, LINES = 3; // font size, average glyph width, box width, most lines a label may take
function wrap(label) { const words = String(label).split(/\s+/), max = Math.floor((BW - 40) / CH), out = []; let l = '';
  for (const w of words) { if (w.length > max) return null; if ((l + ' ' + w).trim().length > max) { out.push(l); l = w } else l = (l + ' ' + w).trim() }
  if (l) out.push(l); return out.length > LINES ? null : out }

export function check(spec) {
  const probs = [], ids = new Set((spec.nodes || []).map(n => n.id));
  if (new Set([...ids].map(String)).size !== (spec.nodes || []).length) probs.push('duplicate node id: give each node a unique id');
  if (!['flow', 'tree', 'cycle'].includes(spec.type)) probs.push(`type "${spec.type}" is not flow, tree or cycle`);
  if (!(spec.nodes || []).length) probs.push('no nodes');
  if ((spec.nodes || []).length > 9) probs.push(`${spec.nodes.length} nodes: a frame reads at most 9; split it into two frames`);
  for (const n of spec.nodes || []) { if (!n.id) probs.push('a node has no id'); if (!wrap(n.label ?? n.id)) probs.push(`"${String(n.label).slice(0, 40)}..." is too long: it does not fit its box in ${LINES} lines; shorten it`) }
  for (const l of spec.links || []) for (const e of l.slice(0, 2)) if (!ids.has(e)) probs.push(`a link goes to "${e}", which is not a node`);
  const h = [].concat(spec.highlight || []); if (h.length !== 1) probs.push(`one highlight, not ${h.length}: the eye needs one place to land`); else if (!ids.has(h[0])) probs.push(`the highlight "${h[0]}" is not a node`);
  return probs;
}
function layout(spec, W, H) {
  const N = spec.nodes, top = spec.title ? 200 : 90, pos = {};
  const bh = n => 40 + wrap(n.label ?? n.id).length * FS * 1.2;
  if (spec.type === 'cycle') { const r = Math.min(W, H - top) / 2 - 140, cx = W / 2, cy = top + (H - top) / 2; N.forEach((n, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / N.length; pos[n.id] = { x: cx + r * Math.cos(a) - BW / 2, y: cy + r * Math.sin(a) - bh(n) / 2 } }) }
  else if (spec.type === 'tree') {
    const kids = {}, has = new Set(); for (const [a, b] of spec.links || []) { (kids[a] ||= []).push(b); has.add(b) }
    const lv = {}, q = N.filter(n => !has.has(n.id)).map(n => [n.id, 0]); for (const n of N) if (!q.length) q.push([n.id, 0]);
    while (q.length) { const [id, d] = q.shift(); if (lv[id] !== undefined) continue; lv[id] = d; for (const k of kids[id] || []) q.push([k, d + 1]) }
    for (const n of N) if (lv[n.id] === undefined) lv[n.id] = 0;
    const rows = Math.max(...Object.values(lv)) + 1, byLv = {}; for (const n of N) (byLv[lv[n.id]] ||= []).push(n);
    for (const [d, ns] of Object.entries(byLv)) ns.forEach((n, i) => { pos[n.id] = { x: (W / (ns.length + 1)) * (i + 1) - BW / 2, y: top + (H - top - 60) / rows * (+d + .5) - bh(n) / 2 } });
  } else { const per = Math.max(1, Math.floor((W - 80) / (BW + 90))), rows = Math.ceil(N.length / per);
    N.forEach((n, i) => { const r = Math.floor(i / per), c = i % per, inRow = Math.min(per, N.length - r * per), gap = (W - inRow * BW) / (inRow + 1); pos[n.id] = { x: gap + c * (BW + gap), y: top + (H - top - 60) / rows * (r + .5) - bh(n) / 2 } }) }
  for (const n of N) { pos[n.id].w = BW; pos[n.id].h = bh(n) }
  return pos;
}
async function labelProblems(spec) {
  const lines = spec.nodes.flatMap(n => wrap(n.label ?? n.id));
  const page = `<svg><text font-family="Georgia, serif" font-size="${FS}"></text></svg><script>window.film={}</script>`;
  const browser = await open('data:text/html;charset=utf-8,' + encodeURIComponent(page), BW, 200);
  try {
    const widths = await browser.run(`(() => {
      const text = document.querySelector('text');
      return ${JSON.stringify(lines)}.map(line => {
        text.textContent = line;
        return text.getComputedTextLength();
      });
    })()`);
    return lines.flatMap((line, i) => widths[i] > BW - 40 ? [`"${line}" does not fit its box at ${Math.ceil(widths[i])} px. Shorten the label`] : []);
  } finally { await browser.close() }
}
function overlaps(pos, W, H) {
  const p = [], v = Object.entries(pos);
  for (const [id, b] of v) if (b.x < 0 || b.y < 0 || b.x + b.w > W || b.y + b.h > H) p.push(`"${id}" leaves the frame`);
  for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) { const [a, A] = v[i], [b, B] = v[j]; if (A.x < B.x + B.w + 20 && B.x < A.x + A.w + 20 && A.y < B.y + B.h + 20 && B.y < A.y + A.h + 20) p.push(`"${a}" and "${b}" overlap`) }
  return p;
}
// where a link's line starts and ends: on the line between the two box centres, GAP px outside each box
const GAP = 8;
// a link label sits above the middle of its line (28 px italic): it may not run into a box, where it would be drawn behind it.
// Its width is an estimate (half its size per letter), so the first 10 px into a box are let through.
function labelClash(spec, pos) {
  const p = [];
  for (const [a, b, lab] of spec.links || []) { if (!lab) continue; const [s, e] = ends(pos, a, b), w = String(lab).length * 28 * 0.5, x = (s.x + e.x) / 2 - w / 2, y = (s.y + e.y) / 2 - 14 - 26;
    const hit = Object.entries(pos).find(([, B]) => x + 10 < B.x + B.w && B.x < x + w - 10 && y < B.y + B.h && B.y < y + 30);
    if (hit) p.push(`the link label "${lab}" (${a} to ${b}) runs into the box "${hit[0]}" and would be drawn behind it: shorten it to about ${Math.max(1, Math.floor(Math.hypot(e.x - s.x, e.y - s.y) / 14))} letters, or say it in the voice`) }
  return p;
}
// two arrows that cross, or an arrow drawn through a third box, make the eye lose the path. Both are refused with the fix.
// The lint idea is Sunwood-ai-labs/draw-io-skill (MIT); written fresh for our own layout.
function crossings(spec, pos) {
  if (spec.cross === 'ok') return [];
  const p = [], L = (spec.links || []).filter(([a, b]) => pos[a] && pos[b] && a !== b).map(([a, b]) => ({ a, b, seg: ends(pos, a, b) }));
  const side = (P, Q, R) => Math.sign((Q.x - P.x) * (R.y - P.y) - (Q.y - P.y) * (R.x - P.x)), cut = ([A, B], [C, D]) => side(A, B, C) * side(A, B, D) < 0 && side(C, D, A) * side(C, D, B) < 0;
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const x = L[i], y = L[j]; if (x.a === y.a || x.a === y.b || x.b === y.a || x.b === y.b) continue;
    if (cut(x.seg, y.seg)) p.push(`the arrows ${x.a} to ${x.b} and ${y.a} to ${y.b} cross: change the order of the nodes so they do not, split the frame in two, or put "cross": "ok" in the spec if the crossing is the point`) }
  for (const l of L) for (const [id, B] of Object.entries(pos)) { if (id === l.a || id === l.b) continue; const [S, E] = l.seg;
    let lo = 0, hi = 1; // the visible line clipped to the box on each axis: a shared stretch, a touch included, is a hit
    for (const k of ['x', 'y']) { const d = E[k] - S[k], m = B[k] - S[k], n = m + (k === 'x' ? B.w : B.h); if (!d) { if (m > 0 || n < 0) hi = -1; continue } lo = Math.max(lo, Math.min(m / d, n / d)); hi = Math.min(hi, Math.max(m / d, n / d)) }
    if (lo <= hi) p.push(`the arrow ${l.a} to ${l.b} is drawn through the box "${id}" (it crosses "${id}"): move "${id}" out of its way in the node list, or link ${l.a} to ${id} and ${id} to ${l.b}, or put "cross": "ok" in the spec if the arrow is meant to pass it`) }
  return p;
}
function ends(pos, a, b) { const c = id => ({ x: pos[id].x + pos[id].w / 2, y: pos[id].y + pos[id].h / 2 });
  const A = c(a), B = c(b), dx = B.x - A.x, dy = B.y - A.y, cut = (bx, t) => { const s = Math.min(Math.abs((bx.w / 2 + GAP) / (dx || 1e-9)), Math.abs((bx.h / 2 + GAP) / (dy || 1e-9))); return t ? { x: B.x - dx * s, y: B.y - dy * s } : { x: A.x + dx * s, y: A.y + dy * s } }; return [cut(pos[a], 0), cut(pos[b], 1)] }
// seeded randomness, so the same spec always gives the same wobble, ids and seeds (FNV-1a hash, mulberry32 generator)
function hash(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) } return h >>> 0 }
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
const f1 = v => v.toFixed(1);
// one edge as two slightly different wobbly strokes, the way rough.js (Excalidraw's renderer) draws a line: ends nudged,
// the middle bowed a little to one side, the second pass a touch off the first
function rough(x1, y1, x2, y2, r, ink, sw) {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / len, uy = (y2 - y1) / len, nx = -uy, ny = ux, j = m => (r() * 2 - 1) * m, out = [];
  for (let k = 0; k < 2; k++) { const bow = j(Math.min(len / 60, 7)), at = t => [x1 + (x2 - x1) * t + nx * bow + j(2), y1 + (y2 - y1) * t + ny * bow + j(2)], [ax, ay] = at(0.3 + j(0.05)), [bx, by] = at(0.7 + j(0.05)), e = k ? 2.5 : 3.2;
    const o1 = len > 60 ? r() * 5 : 0, o2 = len > 60 ? r() * 5 : 0; // a slight overshoot past the corners, as a quick hand does
    out.push(`<path d="M${f1(x1 - ux * o1 + j(e))} ${f1(y1 - uy * o1 + j(e))}C${f1(ax)} ${f1(ay)} ${f1(bx)} ${f1(by)} ${f1(x2 + ux * o2 + j(e))} ${f1(y2 + uy * o2 + j(e))}" fill="none" stroke="${ink}" stroke-width="${(sw * (k ? 0.6 : 0.8)).toFixed(1)}" stroke-linecap="round"/>`) }
  return out.join('');
}
function svg(spec, pos, W, H, show, hand) {
  const P = { ink: '#1f1a14', paper: '#f2ede2', accent: '#c0392b', ...(spec.palette || {}) }, h = [].concat(spec.highlight)[0], on = id => !show || show.has(id);
  const edge = (a, b) => ends(pos, a, b), key = JSON.stringify(spec), R = k => rng(hash(key + '|' + k));
  if (hand) return handSvg(spec, pos, W, H, on, h, P, edge, R);
  const L = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">`, `<defs><marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${P.ink}"/></marker></defs>`, `<rect width="${W}" height="${H}" fill="${P.paper}"/>`];
  if (spec.title) L.push(`<text x="${W / 2}" y="120" text-anchor="middle" font-family="Georgia, serif" font-size="54" fill="${P.ink}">${esc(spec.title)}</text>`);
  for (const [a, b, lab] of spec.links || []) { if (!on(a) || !on(b)) continue; const [s, e] = edge(a, b); L.push(`<line x1="${s.x.toFixed(1)}" y1="${s.y.toFixed(1)}" x2="${e.x.toFixed(1)}" y2="${e.y.toFixed(1)}" stroke="${P.ink}" stroke-width="3" marker-end="url(#arr)"/>`); if (lab) L.push(`<text x="${((s.x + e.x) / 2).toFixed(1)}" y="${((s.y + e.y) / 2 - 14).toFixed(1)}" text-anchor="middle" font-family="Georgia, serif" font-style="italic" font-size="28" fill="${P.ink}">${esc(lab)}</text>`) }
  for (const n of spec.nodes) { if (!on(n.id)) continue; const b = pos[n.id], hi = n.id === h, lines = wrap(n.label ?? n.id);
    L.push(`<rect x="${b.x.toFixed(1)}" y="${b.y.toFixed(1)}" width="${b.w}" height="${b.h.toFixed(1)}" fill="${hi ? P.accent : P.paper}" stroke="${P.ink}" stroke-width="${hi ? 4 : 3}"/>`);
    lines.forEach((t, i) => L.push(`<text x="${(b.x + b.w / 2).toFixed(1)}" y="${(b.y + 20 + FS * 1.2 * (i + .8)).toFixed(1)}" text-anchor="middle" font-family="Georgia, serif" font-size="${FS}" fill="${hi ? P.paper : P.ink}">${esc(t)}</text>`)) }
  return L.concat('</svg>').join('\n') + '\n';
}
// the hand-drawn look: the same layout and labels, every line and box edge drawn twice with a seeded wobble, the arrowhead as
// two short strokes; each node in its own <g data-node> group
function handSvg(spec, pos, W, H, on, h, P, edge, R) {
  const L = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">`, `<rect width="${W}" height="${H}" fill="${P.paper}"/>`];
  if (spec.title) L.push(`<text x="${W / 2}" y="120" text-anchor="middle" font-family="Georgia, serif" font-size="54" fill="${P.ink}">${esc(spec.title)}</text>`);
  for (const [a, b, lab] of spec.links || []) { if (!on(a) || !on(b)) continue; const [s, e] = edge(a, b), r = R(`link:${a}>${b}`), ang = Math.atan2(e.y - s.y, e.x - s.x);
    L.push(`<g data-link="${esc(a)}>${esc(b)}">` + rough(s.x, s.y, e.x, e.y, r, P.ink, 3) + [-1, 1].map(sd => rough(e.x, e.y, e.x - 22 * Math.cos(ang + sd * 0.45), e.y - 22 * Math.sin(ang + sd * 0.45), r, P.ink, 3)).join('') + '</g>');
    if (lab) L.push(`<text x="${((s.x + e.x) / 2).toFixed(1)}" y="${((s.y + e.y) / 2 - 14).toFixed(1)}" text-anchor="middle" font-family="Georgia, serif" font-style="italic" font-size="28" fill="${P.ink}">${esc(lab)}</text>`) }
  for (const n of spec.nodes) { if (!on(n.id)) continue; const b = pos[n.id], hi = n.id === h, lines = wrap(n.label ?? n.id), r = R(`node:${n.id}`), sw = hi ? 4 : 3, x2 = b.x + b.w, y2 = b.y + b.h;
    L.push(`<g data-node="${esc(n.id)}">`, `<rect x="${b.x.toFixed(1)}" y="${b.y.toFixed(1)}" width="${b.w}" height="${b.h.toFixed(1)}" fill="${hi ? P.accent : P.paper}"/>`,
      rough(b.x, b.y, x2, b.y, r, P.ink, sw) + rough(x2, b.y, x2, y2, r, P.ink, sw) + rough(x2, y2, b.x, y2, r, P.ink, sw) + rough(b.x, y2, b.x, b.y, r, P.ink, sw));
    lines.forEach((t, i) => L.push(`<text x="${(b.x + b.w / 2).toFixed(1)}" y="${(b.y + 20 + FS * 1.2 * (i + .8)).toFixed(1)}" text-anchor="middle" font-family="Georgia, serif" font-size="${FS}" fill="${hi ? P.paper : P.ink}">${esc(t)}</text>`));
    L.push('</g>') }
  return L.concat('</svg>').join('\n') + '\n';
}
// the same layout as an editable Excalidraw file (excalidraw/excalidraw, MIT): a rectangle per node with its label bound
// inside, a bound arrow per link with its label bound to the arrow, the title as free text. Ids and seeds come from a hash of
// the spec, so the same spec writes the same file. Bindings use the long-standing { elementId, focus, gap } form, which
// current Excalidraw migrates on load.
export function excalidraw(spec, pos, W, H) {
  const P = { ink: '#1f1a14', paper: '#f2ede2', accent: '#c0392b', ...(spec.palette || {}) }, hi = [].concat(spec.highlight)[0], key = JSON.stringify(spec);
  const r2 = v => Math.round(v * 100) / 100, hk = k => hash(key + '|' + k); let n = 0;
  const base = (k, type, x, y, w, h, extra) => ({ id: hk(k).toString(36) + (n++).toString(36).padStart(2, '0'), type, x: r2(x), y: r2(y), width: r2(w), height: r2(h), angle: 0,
    strokeColor: P.ink, backgroundColor: 'transparent', fillStyle: 'solid', strokeWidth: 2, strokeStyle: 'solid', roughness: 1, opacity: 100, groupIds: [], frameId: null, roundness: null,
    seed: hk(k + ':seed') % 2147483646 + 1, version: 1, versionNonce: hk(k + ':nonce') % 2147483646 + 1, isDeleted: false, boundElements: [], updated: 1, link: null, locked: false, ...extra });
  const text = (k, str, lines, cx, cy, fs, color, containerId) => { const w = Math.max(...lines.map(l => l.length)) * fs * 0.6, h = lines.length * fs * 1.25;
    return base(k, 'text', cx - w / 2, cy - h / 2, w, h, { strokeColor: color, text: lines.join('\n'), fontSize: fs, fontFamily: 1, textAlign: 'center', verticalAlign: 'middle', containerId, originalText: str, autoResize: true, lineHeight: 1.25 }) };
  const els = [], shape = {}, shapeEls = [];
  for (const nd of spec.nodes) { const b = pos[nd.id], on = nd.id === hi, label = String(nd.label ?? nd.id);
    const s = base(`node:${nd.id}`, 'rectangle', b.x, b.y, b.w, b.h, { backgroundColor: on ? P.accent : P.paper, strokeWidth: on ? 4 : 2 });
    const t = text(`label:${nd.id}`, label, wrap(label), b.x + b.w / 2, b.y + b.h / 2, 28, on ? P.paper : P.ink, s.id);
    s.boundElements.push({ id: t.id, type: 'text' }); shape[nd.id] = s; shapeEls.push(s, t) }
  if (spec.title) els.push(text('title', String(spec.title), [String(spec.title)], W / 2, 100, 54, P.ink, null));
  for (const [a, b, lab] of spec.links || []) { const [s, e] = ends(pos, a, b), dx = r2(e.x - s.x), dy = r2(e.y - s.y);
    const ar = base(`link:${a}>${b}`, 'arrow', s.x, s.y, Math.abs(dx), Math.abs(dy), { backgroundColor: 'transparent', roundness: { type: 2 }, points: [[0, 0], [dx, dy]], lastCommittedPoint: null,
      startBinding: { elementId: shape[a].id, focus: 0, gap: GAP }, endBinding: { elementId: shape[b].id, focus: 0, gap: GAP }, startArrowhead: null, endArrowhead: 'arrow', elbowed: false });
    shape[a].boundElements.push({ id: ar.id, type: 'arrow' }); shape[b].boundElements.push({ id: ar.id, type: 'arrow' }); els.push(ar);
    if (lab) { const t = text(`linklabel:${a}>${b}`, String(lab), [String(lab)], (s.x + e.x) / 2, (s.y + e.y) / 2, 24, P.ink, ar.id); ar.boundElements.push({ id: t.id, type: 'text' }); els.push(t) } }
  return { type: 'excalidraw', version: 2, source: 'odysseus diagram.mjs', elements: [...els, ...shapeEls], appState: { viewBackgroundColor: P.paper, gridSize: null }, files: {} };
}
const norm = s => String(s).toLowerCase().replace(/[^a-z0-9']+/g, ' ').trim();
export function times(spec, words) {
  const ws = words.map(w => ({ t: norm(w.w ?? w.word ?? w.text), s: +(w.s ?? w.start) })).filter(w => w.t);
  return spec.nodes.map(n => { const want = norm(n.label ?? n.id).split(' ');
    for (let i = 0; i + want.length <= ws.length; i++) if (want.every((x, k) => ws[i + k].t.replace(/'s$/, '') === x || ws[i + k].t === x + 's')) return { id: n.id, label: n.label ?? n.id, t: ws[i].s };
    return { id: n.id, label: n.label ?? n.id, t: null } });
}

// A Mermaid flowchart as the spec (the part of Mermaid a frame can hold): `A[Label] --> B(Label)`, `A -->|label| B`,
// `A -- label --> B`, chains, `;` between statements. Two comment lines carry what Mermaid has no word for:
// `%% title: ...`, `%% highlight: <node id>` and `%% cross: ok` (the off switch of the crossing rule). A ring becomes a cycle, a branching one a tree, the rest a flow.
// Written fresh from the public Mermaid syntax (mermaid-js/mermaid, MIT); the idea of dots on a flow from csthink/dashmotion (MIT).
export function mermaid(text) {
  const nodes = [], seen = new Map(), links = []; let title, highlight, cross;
  const unq = s => s == null ? s : s.trim().replace(/^"(.*)"$/, '$1'), node = (id, label) => { if (!seen.has(id)) { const n = { id, label: unq(label) ?? id }; seen.set(id, n); nodes.push(n) } else if (label != null) seen.get(id).label = unq(label); return id };
  const NODE = /^([A-Za-z0-9_]+)\s*(?:\(\[(.+?)\]\)|\(\((.+?)\)\)|\[\[(.+?)\]\]|\[(.+?)\]|\((.+?)\)|\{(.+?)\})?\s*/, ARROW = /^(?:--\s*([^-|>\s][^|>]*?)\s*-->|-->\s*\|([^|]*)\||-\.->|==>|-->|---)\s*/;
  String(text).split(/\r?\n/).forEach((line, i) => {
    const c = /^\s*%%\s*(title|highlight|cross)\s*:\s*(.+?)\s*$/i.exec(line); if (c) { const k = c[1].toLowerCase(); if (k === 'title') title = c[2]; else if (k === 'highlight') highlight = c[2]; else cross = c[2].toLowerCase(); return }
    for (const stmt of line.replace(/%%.*$/, '').split(';').map(s => s.trim()).filter(Boolean)) {
      if (/^(flowchart|graph|classDef|class|style|linkStyle|click|direction|subgraph|end)\b/.test(stmt)) continue;
      const no = () => Error(`line ${i + 1}: cannot read "${stmt}" (a node is A, A[Label], A(Label) or A{Label}; a link is -->, -->|label| or -- label -->)`);
      let s = stmt, m = NODE.exec(s); if (!m) throw no();
      let cur = node(m[1], m.slice(2).find(x => x != null)); s = s.slice(m[0].length);
      while (s) { const a = ARROW.exec(s); if (!a) throw no(); s = s.slice(a[0].length); m = NODE.exec(s); if (!m) throw no(); const nxt = node(m[1], m.slice(2).find(x => x != null)), lab = unq(a[1] ?? a[2]); links.push(lab ? [cur, nxt, lab] : [cur, nxt]); cur = nxt; s = s.slice(m[0].length) }
    }
  });
  const out = {}, inn = {}; for (const [a, b] of links) { out[a] = (out[a] || 0) + 1; inn[b] = (inn[b] || 0) + 1 }
  const ring = nodes.length >= 3 && links.length === nodes.length && nodes.every(n => out[n.id] === 1 && inn[n.id] === 1), tree = nodes.every(n => (inn[n.id] || 0) <= 1) && nodes.some(n => out[n.id] >= 2);
  return { type: ring ? 'cycle' : tree ? 'tree' : 'flow', ...(title ? { title } : {}), nodes, links, ...(highlight ? { highlight } : {}), ...(cross ? { cross } : {}) };
}
// where the dot of link k is at time t, from 0 (leaving its box) to 1 (arriving): one trip takes 1.6 s, and each link starts
// 0.4 s after the one before it, so the eye follows the flow. From time alone: any frame can be drawn by itself.
export function dotAt(k, t) { const f = ((t - 0.4 * k) / 1.6) % 1; return f < 0 ? f + 1 : f }
// the diagram as a film page with a dot travelling along every link (render.mjs records it)
function dotsPage(spec, pos, W, H, seconds, hand) {
  const P = { ink: '#1f1a14', paper: '#f2ede2', accent: '#c0392b', ...(spec.palette || {}) }, E = (spec.links || []).map(([a, b]) => { const [s, e] = ends(pos, a, b); return [s.x, s.y, e.x, e.y].map(v => +v.toFixed(1)) });
  const pic = svg(spec, pos, W, H, null, hand).replace(/<\/svg>\s*$/, E.map(() => `<circle class="dot" r="11" fill="${P.accent}" stroke="${P.paper}" stroke-width="3"/>`).join('\n') + '\n</svg>');
  return `<!DOCTYPE html><meta charset="utf-8"><style>html,body{margin:0;height:100%;overflow:hidden;background:${P.paper}}svg{display:block;width:100vw;height:100vh}</style>
${pic}<script>
// A diagram with travelling dots, written by diagram.mjs dots. Record it: node scripts/render.mjs <this page> flow.mp4
const E = ${JSON.stringify(E)}, dots = [...document.querySelectorAll('.dot')];
${dotAt.toString()}
window.film = { seconds: ${seconds}, draw(t) { dots.forEach((d, k) => { const f = dotAt(k, t), e = E[k]; d.setAttribute('cx', e[0] + (e[2] - e[0]) * f); d.setAttribute('cy', e[1] + (e[3] - e[1]) * f) }) } };
film.draw(0);
</script>
`;
}

// node scripts/diagram.mjs test: the Excalidraw file and the hand look checked end to end in a throwaway folder
function selfTest() {
  const me = fileURLToPath(import.meta.url), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'diagram-test-')), f = n => path.join(dir, n), read = n => { try { return fs.readFileSync(f(n), 'utf8') } catch { return '' } };
  const go = (...a) => spawnSync(process.execPath, [me, ...a], { encoding: 'utf8' }); let fails = 0; const T = (name, ok) => { if (!ok) fails++; console.log((ok ? 'ok   ' : 'FAIL ') + name) };
  const spec = { type: 'flow', title: 'How a letter crossed the sea', nodes: [{ id: 'w', label: 'Writer' }, { id: 'p', label: 'Port office' }, { id: 's', label: 'Ship' }, { id: 'r', label: 'Reader' }], links: [['w', 'p'], ['p', 's', 'six weeks'], ['s', 'r']], highlight: 's', palette: { ink: '#2b2118', paper: '#efe6d2', accent: '#b3341f' } };
  try {
    fs.writeFileSync(f('spec.json'), JSON.stringify(spec)); fs.writeFileSync(f('bad.json'), JSON.stringify({ ...spec, highlight: ['w', 's'] }));
    fs.writeFileSync(f('cross.json'), JSON.stringify({ ...spec, links: [['s', 'w']] }));
    const cross = go('draw', f('cross.json'), '--out', f('cross.svg'));
    T('reverse arrow through the port office stops before drawing', cross.status === 2 && /crosses "p"/.test(cross.stderr) && !fs.existsSync(f('cross.svg')));
    const a = go('excalidraw', f('spec.json'), '--out', f('a.excalidraw')), b = go('excalidraw', f('spec.json'), '--out', f('b.excalidraw'));
    let X = null; try { X = JSON.parse(read('a.excalidraw')) } catch { }
    const els = X?.elements || [], ids = new Map(els.map(e => [e.id, e])), of = t => els.filter(e => e.type === t), shapes = of('rectangle'), arrows = of('arrow'), texts = of('text');
    T('excalidraw: the file parses, paper as background', a.status === 0 && X?.type === 'excalidraw' && X.appState?.viewBackgroundColor === '#efe6d2');
    T('excalidraw: 4 shapes, 3 arrows, 4 node labels, 1 link label, 1 title', shapes.length === 4 && arrows.length === 3 && texts.filter(t => ids.get(t.containerId)?.type === 'rectangle').length === 4 && texts.filter(t => ids.get(t.containerId)?.type === 'arrow').length === 1 && texts.filter(t => !t.containerId).length === 1);
    T('excalidraw: arrows bind to shapes that list them back, bound texts are listed by their container', arrows.every(ar => [ar.startBinding, ar.endBinding].every(bd => (ids.get(bd?.elementId)?.boundElements || []).some(x => x.id === ar.id))) && texts.filter(t => t.containerId).every(t => (ids.get(t.containerId)?.boundElements || []).some(x => x.id === t.id)) && shapes.every(s => s.boundElements.every(x => ids.has(x.id))));
    T('excalidraw: the same spec writes the same bytes', b.status === 0 && read('a.excalidraw') !== '' && read('a.excalidraw') === read('b.excalidraw'));
    const r = go('excalidraw', f('bad.json'), '--out', f('bad.excalidraw')); T('excalidraw: a refused spec exits 2 and writes nothing', r.status === 2 && !fs.existsSync(f('bad.excalidraw')));
    go('draw', f('spec.json'), '--out', f('flat.svg')); go('draw', f('spec.json'), '--out', f('hand.svg'), '--hand', 'yes'); const h = read('hand.svg'), fl = read('flat.svg');
    T('hand: one group per node, balanced groups, differs from flat', (h.match(/<g data-node=/g) || []).length === 4 && (h.match(/<g[\s>]/g) || []).length === (h.match(/<\/g>/g) || []).length && h !== fl && h.trim().endsWith('</svg>'));
    T('hand: the flat default is unchanged byte for byte', crypto.createHash('sha1').update(fl).digest('hex') === '4750c3f5b1e352bbe0ad8a408e44105a50f53271');
    // a Mermaid flow as the spec, and dots that travel along the links
    const mm = 'flowchart LR\n  %% title: How a letter crossed the sea\n  %% highlight: s\n  w[Writer] --> p(Port office)\n  p -->|six weeks| s{Ship}\n  s -- by hand --> r((Reader)); r --> x[Reply]\n  classDef big fill:#f00\n';
    let M = null; try { M = mermaid(mm) } catch { }
    T('mermaid: boxes, round and diamond nodes, both ways of writing a link label, two statements on a line, style lines ignored', !!M && M.nodes.map(n => n.id + ':' + n.label).join() === 'w:Writer,p:Port office,s:Ship,r:Reader,x:Reply' && JSON.stringify(M.links) === JSON.stringify([['w', 'p'], ['p', 's', 'six weeks'], ['s', 'r', 'by hand'], ['r', 'x']]) && M.title === 'How a letter crossed the sea' && M.highlight === 's' && M.type === 'flow');
    T('mermaid: a ring is drawn as a cycle, a branching one as a tree', (() => { try { return mermaid('graph TD\n a --> b --> c --> a\n %% highlight: a').type === 'cycle' && mermaid('graph TD\n a --> b\n a --> c\n %% highlight: a').type === 'tree' } catch { return false } })());
    T('mermaid: planted fault, a line it cannot read is refused with its line number', (() => { try { mermaid('flowchart LR\n a --> b\n a ~~> c\n'); return false } catch (e) { return /line 3/.test(e.message) } })());
    fs.writeFileSync(f('flow.mmd'), mm); const dm = go('draw', f('flow.mmd'), '--out', f('mm.svg')); T('mermaid: a .mmd file is drawn like a spec', dm.status === 0 && (read('mm.svg').match(/<rect /g) || []).length === 6 && /six weeks/.test(read('mm.svg')));
    fs.writeFileSync(f('nohi.mmd'), 'flowchart LR\n a --> b\n'); const nh = go('draw', f('nohi.mmd'), '--out', f('nohi.svg')); T('mermaid: no highlight is refused, and the message says how to give one', nh.status === 2 && /%% highlight/.test(nh.stderr) && !fs.existsSync(f('nohi.svg')));
    fs.writeFileSync(f('long.json'), JSON.stringify({ ...spec, links: [['w', 'p'], ['p', 's', 'six long weeks at sea'], ['s', 'r']] })); const ll = go('draw', f('long.json'), '--out', f('long.svg'));
    T('a link label too long for the gap between its boxes is refused (found by looking: it was drawn behind the boxes)', ll.status === 2 && /six long weeks at sea.*(covers|behind|runs into)/.test(ll.stderr) && !fs.existsSync(f('long.svg')));
    // arrows that cross, and an arrow drawn through a box that is not its own
    const tr = (links, extra = {}) => ({ type: 'tree', nodes: ['a', 'b', 'c', 'd'].map(id => ({ id, label: id.toUpperCase() })), links, highlight: 'a', ...extra });
    fs.writeFileSync(f('x.json'), JSON.stringify(tr([['a', 'd'], ['b', 'c']]))); fs.writeFileSync(f('nox.json'), JSON.stringify(tr([['a', 'c'], ['b', 'd']]))); fs.writeFileSync(f('xok.json'), JSON.stringify(tr([['a', 'd'], ['b', 'c']], { cross: 'ok' })));
    const cx = go('draw', f('x.json'), '--out', f('x.svg')), cn = go('draw', f('nox.json'), '--out', f('nox.svg')), co = go('draw', f('xok.json'), '--out', f('xok.svg'));
    T('planted fault: two arrows that cross are refused, both named, nothing drawn', cx.status === 2 && /a to d.*b to c.*cross/.test(cx.stderr) && !fs.existsSync(f('x.svg')));
    T('the same boxes with arrows that do not cross are drawn', cn.status === 0 && fs.existsSync(f('nox.svg')));
    T('"cross": "ok" in the spec lets a crossing through when it is meant', co.status === 0 && fs.existsSync(f('xok.svg')));
    fs.writeFileSync(f('thru.json'), JSON.stringify({ ...spec, links: [['w', 'p'], ['w', 's'], ['s', 'r']] })); const th = go('draw', f('thru.json'), '--out', f('thru.svg'));
    T('planted fault: an arrow drawn through a box that is not its own is refused with the box named', th.status === 2 && /w to s.*through the box "p"/.test(th.stderr) && !fs.existsSync(f('thru.svg')));
    T('the through-a-box refusal names the switch, "cross": "ok"', /"cross": "ok"/.test(th.stderr));
    const mmT = 'flowchart LR\n  %% highlight: b\n  a[Idea] --> b[Script]\n  b --> c[Voice]\n  a --> c\n'; fs.writeFileSync(f('mt.mmd'), mmT); fs.writeFileSync(f('mtok.mmd'), mmT.replace('%% highlight: b', '%% highlight: b\n  %% cross: ok'));
    const mt = go('draw', f('mt.mmd'), '--out', f('mt.svg')), mo = go('draw', f('mtok.mmd'), '--out', f('mtok.svg'));
    T('mermaid: a skip-ahead arrow in a row is refused, and the refusal names the Mermaid switch, %% cross: ok', mt.status === 2 && /%% cross: ok/.test(mt.stderr) && !fs.existsSync(f('mt.svg')));
    T('mermaid: the same file with the line %% cross: ok is drawn', mo.status === 0 && fs.existsSync(f('mtok.svg')));
    fs.writeFileSync(f('ring.json'), JSON.stringify({ type: 'cycle', nodes: ['a', 'b', 'c', 'd', 'e'].map(id => ({ id, label: id })), links: [['a', 'b'], ['b', 'c'], ['c', 'd'], ['d', 'e'], ['e', 'a']], highlight: 'a' })); T('a plain ring has no crossing', go('draw', f('ring.json'), '--out', f('ring.svg')).status === 0);
    const dd = go('dots', f('flow.mmd'), '--out', f('dots.html'), '--seconds', '8'), page = read('dots.html');
    T('dots: a film page with one travelling dot per link, moved by the same code that is tested', dd.status === 0 && /window\.film = \{ seconds: 8/.test(page) && (page.match(/<circle class="dot"/g) || []).length === 4 && page.includes(dotAt.toString()));
    T('dots: a dot runs from 0 to 1 along its link, each link a beat after the one before, and the film loops with no jump', dotAt(0, 0) === 0 && dotAt(0, 0.8) === 0.5 && Math.abs(dotAt(1, 0.4)) < 1e-9 && Math.abs(dotAt(0, 8) - dotAt(0, 0)) < 1e-9 && dotAt(2, 3.3) >= 0 && dotAt(2, 3.3) < 1);
    const d7 = go('dots', f('flow.mmd'), '--out', f('d7.html'), '--seconds', '7'); T('dots: a length that would make the loop jump is refused', d7.status === 2 && /1\.6/.test(d7.stderr) && !fs.existsSync(f('d7.html')));
  } finally { fs.rmSync(dir, { recursive: true, force: true }) }
  console.log(fails ? `${fails} failed` : 'all passed'); return fails ? 1 : 0;
}

if (process.argv[1] &&((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  try {
    const a = process.argv.slice(2), o = {}, pos = [];
    for (let i = 0; i < a.length; i++) if (a[i].startsWith('--')) o[a[i].slice(2)] = a[i + 1] === undefined || a[i + 1].startsWith('--') ? true : a[++i]; else pos.push(a[i]);
    const [cmd, file] = pos; if (cmd === 'test') process.exit(selfTest());
    if (!['draw', 'reveal', 'excalidraw', 'dots'].includes(cmd) || !file || !o.out) throw Error('node scripts/diagram.mjs draw spec.json|flow.mmd --out frame.svg [--hand yes] | dots spec.json|flow.mmd --out film.html [--seconds 8] | excalidraw spec.json --out diagram.excalidraw | reveal spec.json --words words.json --out <folder> | test');
    const size = String(o.size ?? '1920x1080'), [W, H] = size.split('x').map(Number);
    if (!/^\d+x\d+$/.test(size) || ![W, H].every(n => Number.isSafeInteger(n) && n > 0)) throw Error('Give --size two positive whole numbers such as 1920x1080');
    const mmd = /\.(mmd|mermaid)$/i.test(file), spec = mmd ? mermaid(fs.readFileSync(file, 'utf8')) : JSON.parse(fs.readFileSync(file, 'utf8')), hand = /^(yes|true|1)$/i.test(String(o.hand ?? 'no'));
    const probs = check(spec); let P = null; if (!probs.length) { P = layout(spec, W, H); probs.push(...overlaps(P, W, H), ...labelClash(spec, P), ...crossings(spec, P)) }
    if (mmd) probs.forEach((p, i) => { if (/^one highlight/.test(p)) probs[i] = p + ' (in a Mermaid file add a line: %% highlight: <node id>)'; else if (/"cross": "ok"/.test(p)) probs[i] = p + ' (in a Mermaid file add a line: %% cross: ok)' });
    if (cmd === 'dots' && !probs.length) { const sec = o.seconds === undefined ? 8 : +o.seconds; if (!(sec >= 1.6) || Math.abs(sec / 1.6 - Math.round(sec / 1.6)) > 1e-6) probs.push(`--seconds ${o.seconds}: a dot's trip takes 1.6 s, so the film loops with no jump only at 1.6, 3.2, 4.8, 6.4, 8 ... seconds`) }
    const measure = !probs.length && cmd !== 'excalidraw' && process.env.FILM_ENGINE !== 'canvas' && findBrowser();
    if (measure) probs.push(...await labelProblems(spec));
    if (probs.length) { console.error(`Not drawn: ${probs.length} problem(s)\n${probs.map(p => '  - ' + p).join('\n')}`); process.exit(2) }
    console.log(measure
      ? 'Diagram checked for label fit, box overlap and arrows crossing other nodes'
      : 'Diagram checked for line count, box overlap and arrows crossing other nodes. Label widths were not measured. Check the labels in the finished diagram.');
    if (cmd === 'excalidraw') { const X = excalidraw(spec, P, W, H), k = t => X.elements.filter(e => e.type === t).length; fs.mkdirSync(path.dirname(path.resolve(o.out)), { recursive: true }); fs.writeFileSync(o.out, JSON.stringify(X, null, 2) + '\n');
      console.log(`Wrote ${o.out}: ${k('rectangle')} shapes, ${k('arrow')} arrows, ${k('text')} texts. Open it at excalidraw.com (free, no account) to adjust, export a PNG, then drawon.mjs render draws it on.`); process.exit(0) }
    if (cmd === 'dots') { const sec = o.seconds === undefined ? 8 : +o.seconds; fs.mkdirSync(path.dirname(path.resolve(o.out)), { recursive: true }); fs.writeFileSync(o.out, dotsPage(spec, P, W, H, sec, hand)); console.log(`Wrote ${o.out}: ${spec.nodes.length} nodes, a dot travelling along each of ${(spec.links || []).length} links, ${sec} s, loops with no jump.\nRecord it: node scripts/render.mjs "${o.out}" flow.mp4 --shape ${W >= H ? '16:9' : '9:16'}`); process.exit(0) }
    if (cmd === 'draw') { fs.mkdirSync(path.dirname(path.resolve(o.out)), { recursive: true }); fs.writeFileSync(o.out, svg(spec, P, W, H, null, hand)); console.log(`Drew ${o.out}${hand ? ' (hand-drawn)' : ''}: ${spec.nodes.length} nodes, ${(spec.links || []).length} links, highlight "${[].concat(spec.highlight)[0]}". Look at it at the size it will play before it goes in the edit.`); process.exit(0) }
    if (!o.words) throw Error('reveal needs --words words.json (captime.mjs or whisper word times)');
    const T = times(spec, JSON.parse(fs.readFileSync(o.words, 'utf8'))), last = Math.max(0, ...T.map(x => x.t ?? 0));
    const order = T.map((x, i) => ({ ...x, t: x.t ?? last, named: x.t !== null, i })).sort((p, q) => p.t - q.t || p.i - q.i);
    fs.mkdirSync(o.out, { recursive: true }); const shown = new Set(), steps = [];
    order.forEach((x, k) => { shown.add(x.id); const f = `step-${String(k + 1).padStart(2, '0')}.svg`; fs.writeFileSync(path.join(o.out, f), svg(spec, P, W, H, new Set(shown), hand)); steps.push({ step: k + 1, node: x.id, label: x.label, at: +x.t.toFixed(2), file: f, named: x.named }) });
    fs.writeFileSync(path.join(o.out, 'reveal.json'), JSON.stringify({ size: [W, H], steps }, null, 2));
    console.log(steps.map(s => `${s.label.toLowerCase()} ${s.at.toFixed(2)}${s.named ? '' : '  (never named in the voice: shown with the last one; name it or cut it)'}`).join('\n') + `\nWrote ${steps.length} steps and reveal.json in ${o.out}. Each step holds until the next; render them as one shot (render.mjs) or cut them in the edit list.`);
  } catch (e) { if (e?.code) throw e; throw Error(String(e?.message || e).trim().split(/\r?\n/).map(s => s.replace(/\.$/, '')).join('; ')) }
}
