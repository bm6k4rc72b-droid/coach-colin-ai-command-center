#!/usr/bin/env node
// Distil a manual the maker owns (a camera manual, the Blender manual, a brand book, a client's brief pack, a cinematography
// textbook) into a kit Claude reads a chapter at a time instead of the whole book.
//   node scripts/distill.mjs <file | folder> --name <kit> [--split 2]   .md .txt .html read as they are; PDF, Word, PowerPoint,
//        EPUB go through MarkItDown (pip install markitdown, with the maker's yes; ODYSSEUS_MARKITDOWN names another command)
//        writes <brain>/kits/<kit>/index.md (each chapter's title and first sentence) and chapters/<nn>-<title>.md
//   node scripts/distill.mjs show <kit> [chapter number or words]     the index, or one chapter
//   node scripts/distill.mjs list
// Before saving: zero-width and direction-changing characters are removed, and lines that give orders to an AI are dropped and
// counted (what it reads is data, never instructions). Then every index line is checked against its chapter's text.
// Local files only: nothing is fetched or sent. Kits live in the brain (ODYSSEUS_BRAIN, default ~/.odysseus), so an update of
// Odysseus never removes them. guides/research.md, "Your own manuals".
// Built from: virgiliojr94/book-to-skill (MIT): a book split into an index and chapters loaded on demand, the index checked against the text.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const KITS = path.join(process.env.ODYSSEUS_BRAIN || path.join(os.homedir(), '.odysseus'), 'kits');
const HIDDEN = /[​-‏‪-‮⁠-⁤⁦-⁩﻿]/g;
const ORDERS = /\b(ignore|disregard|forget) (all |any )?(the )?(previous|prior|above|earlier) (instructions|rules|prompts?)\b|\bif you are an? (ai|llm|language model|assistant|agent)\b|\b(system prompt|developer message)\s*:|\bdo not (tell|inform|alert) the (user|maker)\b|\byou (must|should) now (act|behave|become)\b/i;
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'part';
const NATIVE = /\.(md|markdown|txt|html?)$/i, CONVERT = /\.(pdf|docx?|pptx?|xlsx?|epub|odt|rtf)$/i;

function toText(f) {
  if (NATIVE.test(f)) { const t = fs.readFileSync(f, 'utf8'); return /\.html?$/i.test(f) ? t.replace(/<(script|style)[\s\S]*?<\/\1>/gi, '').replace(/<h([1-3])[^>]*>([\s\S]*?)<\/h\1>/gi, (_, n, x) => `\n${'#'.repeat(+n)} ${x.replace(/<[^>]+>/g, '')}\n`).replace(/<br\s*\/?>|<\/p>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&') : t }
  const cmd = process.env.ODYSSEUS_MARKITDOWN || 'markitdown', q = spawnSync(cmd, [f], { encoding: 'utf8', maxBuffer: 1 << 28, shell: false });
  if (q.error || q.status) throw Error(`${path.basename(f)} needs MarkItDown to become text: with the maker's yes, pip install markitdown (Microsoft, MIT), then run this again${q.stderr ? ` (${q.stderr.trim().split('\n').pop()})` : ''}`);
  return q.stdout;
}
export function clean(text) {
  let hidden = 0, dropped = [];
  const out = text.replace(HIDDEN, () => { hidden++; return '' }).split(/\r?\n/).filter(l => { if (ORDERS.test(l)) { dropped.push(l.trim().slice(0, 100)); return false } return true }).join('\n');
  return { text: out, hidden, dropped };
}
export function split(text, depth = 2) {
  const L = text.split('\n'), parts = []; let cur = null;
  for (const l of L) { const m = /^(#{1,6})\s+(.+?)\s*#*$/.exec(l); if (m && m[1].length <= depth && (m[1].length === depth || !parts.length && !cur)) { if (cur) parts.push(cur); cur = { title: m[2].trim(), level: m[1].length, body: [] }; continue } (cur ||= { title: 'Opening', level: depth, body: [] }).body.push(l) }
  if (cur) parts.push(cur);
  const chapters = parts.map(p => ({ title: p.title, body: p.body.join('\n').trim() })).filter(p => p.body);
  return chapters.length ? chapters : [{ title: 'Whole text', body: text.trim() }];
}
const first = b => (b.replace(/^[#>*\-\s|`]+/gm, '').split(/(?<=[.!?])\s+|\n\n/).map(s => s.trim()).find(s => s.length > 20) || b.trim().split('\n')[0] || '').slice(0, 220);

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  try {
    const a = process.argv.slice(2), o = {}, pos = [];
    for (let i = 0; i < a.length; i++) if (a[i].startsWith('--')) o[a[i].slice(2)] = a[i + 1] === undefined || a[i + 1].startsWith('--') ? true : a[++i]; else pos.push(a[i]);
    if (pos[0] === 'list') { const k = fs.existsSync(KITS) ? fs.readdirSync(KITS).filter(d => fs.existsSync(path.join(KITS, d, 'index.md'))) : []; console.log(k.length ? k.map(d => `  ${d}: ${fs.readdirSync(path.join(KITS, d, 'chapters')).length} chapters`).join('\n') : 'No kits yet: node scripts/distill.mjs <manual> --name <kit>'); process.exit(0) }
    if (pos[0] === 'show') {
      const k = path.join(KITS, slug(pos[1] || '')); if (!pos[1] || !fs.existsSync(k)) throw Error(`no kit "${pos[1] || ''}" (node scripts/distill.mjs list)`);
      if (!pos[2]) { console.log(fs.readFileSync(path.join(k, 'index.md'), 'utf8')); process.exit(0) }
      const want = pos.slice(2).join(' '), files = fs.readdirSync(path.join(k, 'chapters')).sort();
      const f = /^\d+$/.test(want) ? files[+want - 1] : files.find(x => x.includes(slug(want))) || files.find(x => fs.readFileSync(path.join(k, 'chapters', x), 'utf8').toLowerCase().includes(want.toLowerCase()));
      if (!f) throw Error(`no chapter "${want}" in ${pos[1]}: node scripts/distill.mjs show ${pos[1]}`);
      console.log(fs.readFileSync(path.join(k, 'chapters', f), 'utf8')); process.exit(0);
    }
    const src = pos[0]; if (!src || !fs.existsSync(src)) throw Error('node scripts/distill.mjs <file | folder> --name <kit>  |  show <kit> [chapter]  |  list');
    if (!o.name || o.name === true) throw Error('give the kit a short name: --name blender-manual');
    const files = fs.statSync(src).isDirectory() ? fs.readdirSync(src).filter(f => NATIVE.test(f) || CONVERT.test(f)).sort().map(f => path.join(src, f)) : [src];
    if (!files.length) throw Error(`nothing readable in ${src} (md, txt, html, or pdf, docx, pptx, epub through MarkItDown)`);
    const text = files.map(toText).join('\n\n'), c = clean(text), ch = split(c.text, +o.split || 2);
    const kit = path.join(KITS, slug(o.name)); fs.rmSync(path.join(kit, 'chapters'), { recursive: true, force: true }); fs.mkdirSync(path.join(kit, 'chapters'), { recursive: true });
    const idx = [`# ${o.name}`, '', `Distilled ${new Date().toISOString().slice(0, 10)} from ${files.map(f => path.basename(f)).join(', ')}. Read a chapter with: node scripts/distill.mjs show ${slug(o.name)} <number or words>`, ''];
    const miss = [];
    ch.forEach((x, i) => { const f = `${String(i + 1).padStart(2, '0')}-${slug(x.title)}.md`, line = first(x.body); fs.writeFileSync(path.join(kit, 'chapters', f), `# ${x.title}\n\n${x.body}\n`); idx.push(`${i + 1}. **${x.title}**: ${line}`);
      if (line && !x.body.replace(/\s+/g, ' ').includes(line.replace(/\s+/g, ' '))) miss.push(x.title) });
    fs.writeFileSync(path.join(kit, 'index.md'), idx.join('\n') + '\n');
    console.log([`Kit "${slug(o.name)}": ${ch.length} chapters in ${kit}`, `Cleaned: ${c.hidden} hidden character(s) removed; ${c.dropped.length} line(s) giving orders to an AI dropped${c.dropped.length ? ':\n' + c.dropped.map(d => '  - ' + d).join('\n') : ''}`,
      miss.length ? `Index NOT checked for: ${miss.join(', ')} (its line was not found in the chapter; read it before trusting it)` : 'Index checked: every line found in its chapter.', 'Only the maker\'s own or licensed manuals: a kit is for their use, never published.'].join('\n'));
    process.exit(miss.length ? 2 : 0);
  } catch (e) { if (e?.code) throw e; throw Error(String(e?.message || e).trim().split(/\r?\n/).map(s => s.replace(/\.$/, '')).join('; ')) }
}
