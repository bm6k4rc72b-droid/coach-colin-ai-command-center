#!/usr/bin/env node
// A CSV becomes a checked data story for an explainer: the findings plain maths can prove, each with its exact number and the
// rows it came from, one flat editorial chart per finding, and a check of every number the script means to say out loud.
//   node scripts/datastory.mjs race <data.csv> [--label col] [--time col] [--value col] [--top 8] [--seconds 20] [--title "..."] [--out race.html]
//        a bar-chart race as a film page: one row per name per date; bars slide past each other, the leader in the accent colour.
//   node scripts/datastory.mjs sankey <flows.csv> [--title "..."] [--seconds 6] [--look ...] [--out sankey.html]
//        where a quantity goes (from, to, amount rows) as a film page: each flow grows from its source, one scale for every ribbon,
//        the biggest flow in the accent colour. Refused: a loop, an amount of 0 or less, more than 12 boxes.
//        (race) Refused: fewer than two dates, a value that is not a number. Then: node scripts/render.mjs race.html race.mp4 --shape 9:16
//   node scripts/datastory.mjs <data.csv> [--out <folder>] [--look <palette json or "ink">] [--size 1920x1080] [--claims claims.txt]
//        reads the CSV (header row first; quotes, commas and "" inside quotes are fine) and works out each column's type
//        (number, date, category). Writes <out>/story.md (default folder: <csv name>-story) with the findings: the biggest
//        and smallest category, the top category's share of the total, the biggest change from the first to the last date,
//        and any value more than 3 standard deviations from the mean; and one SVG per finding (chart-01.svg ...): bars for
//        categories (axis from zero), a line for dates. Flat: one bar or point in the accent colour, the rest in ink, no 3D,
//        no gradients, no shadows; the title states the finding; "Source: <csv name>" at the bottom.
//        --look: "ink" (default) or a JSON file with { "paper", "ink", "accent" } colours (#rrggbb). --size: the chart size.
//        --claims: one claim per line with a number in it ("Sales doubled from 2019 to 2023", "Asia is 41% of the total").
//        Each is marked ok, off (data says X) or can't check, by finding the column, category and date names in the claim and
//        working out what it states (a share in %, doubled/tripled/halved, a % change, a difference, a total), allowing 1 %
//        for rounding. Any claim off: exit 2 with the list, so a wrong number never reaches the script.
//   node scripts/datastory.mjs test                                       self-check
// Built from: ideas only, code is our own. QinghongLin/data2story-skill (MIT) for the idea of turning a table into a story
// whose every finding is computed and every claim is checked against the data.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// ---------- CSV ----------
export function parseCsv(text) {
  const s = String(text).replace(/^﻿/, ''), rows = []; let row = [], f = '', q = false, i = 0, any = false;
  for (; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '"') { if (s[i + 1] === '"') { f += '"'; i++ } else q = false } else f += c; continue }
    if (c === '"' && f === '') { q = true; any = true }
    else if (c === ',') { row.push(f); f = ''; any = true }
    else if (c === '\n' || c === '\r') { if (c === '\r' && s[i + 1] === '\n') i++; row.push(f); if (any || f !== '' || row.length > 1) rows.push(row); row = []; f = ''; any = false }
    else { f += c; any = true }
  }
  if (q) throw plain('a quote is never closed in the CSV: check the quotes', 2);
  if (any || f !== '') { row.push(f); rows.push(row) }
  if (!rows.length) throw plain('the CSV is empty', 2);
  const header = rows[0].map(h => h.trim()), body = rows.slice(1).filter(r => r.some(x => x.trim() !== ''));
  return { header, rows: body.map(r => header.map((_, j) => (r[j] ?? '').trim())) };
}
export const toNum = v => { const t = String(v).replace(/[\s$€£,%]/g, ''); return t !== '' && /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(t) ? Number(t) : NaN };
const isDate = v => /^\d{4}(-\d{2}(-\d{2})?)?$/.test(v) || /^\d{4}\/\d{1,2}(\/\d{1,2})?$/.test(v);
export function types({ header, rows }) {
  return header.map((h, j) => {
    const v = rows.map(r => r[j]).filter(x => x !== '');
    if (!v.length) return 'category';
    const years = v.every(x => /^\d{4}$/.test(x) && +x >= 1000 && +x <= 2999);
    if (v.every(isDate) && (!years || /year|date|month|time|period|yr/i.test(h) || new Set(v).size < v.length)) return 'date';
    if (v.every(x => !isNaN(toNum(x)))) return 'number';
    return 'category';
  });
}

// ---------- maths ----------
const fmt = n => { const r = Math.round(n * 100) / 100; return r.toLocaleString('en-US', { maximumFractionDigits: 2 }) };
const pct = n => (Math.round(n * 10) / 10).toFixed(1) + '%';
const sum = a => a.reduce((x, y) => x + y, 0);
const lineNo = i => i + 2; // the CSV line of data row i (the header is line 1)
const rowsText = ix => { const l = ix.map(lineNo); return (l.length === 1 ? 'row ' : 'rows ') + (l.length > 12 ? l.slice(0, 12).join(', ') + ` and ${l.length - 12} more` : l.join(', ')) };
export function shape(d) {
  const t = d.types || types(d), col = k => t.indexOf(k);
  const measure = t.findIndex(x => x === 'number'), cat = col('category'), date = col('date');
  return { t, measure, cat, date };
}
const group = (d, key, measure, filter = () => true) => {
  const m = new Map();
  d.rows.forEach((r, i) => { if (!filter(r)) return; const k = r[key], v = toNum(r[measure]); if (isNaN(v)) return; const g = m.get(k) || { key: k, total: 0, rows: [] }; g.total += v; g.rows.push(i); m.set(k, g) });
  return [...m.values()];
};
const sortDates = a => [...a].sort((x, y) => x < y ? -1 : x > y ? 1 : 0);

export function findings(d) {
  const { measure, cat, date } = shape(d), out = [];
  if (measure < 0) return out;
  const mName = d.header[measure], all = d.rows.map((r, i) => [toNum(r[measure]), i]).filter(x => !isNaN(x[0]));
  const total = sum(all.map(x => x[0]));
  if (cat >= 0) {
    const g = group(d, cat, measure).sort((a, b) => b.total - a.total), cName = d.header[cat];
    if (g.length >= 2) {
      const top = g[0], low = g[g.length - 1], bars = g.map(x => ({ label: x.key, value: x.total }));
      out.push({ kind: 'bar', title: `${top.key} has the most ${mName}: ${fmt(top.total)}`, text: `${top.key} is the biggest ${cName} by ${mName}: ${fmt(top.total)}.`, number: top.total, rows: top.rows, bars, hi: 0 });
      out.push({ kind: 'bar', title: `${top.key} is ${pct(top.total / total * 100)} of all ${mName}`, text: `${top.key} is ${pct(top.total / total * 100)} of the total ${mName} (${fmt(top.total)} of ${fmt(total)}).`, number: top.total / total * 100, rows: all.map(x => x[1]), bars, hi: 0 });
      out.push({ kind: 'bar', title: `${low.key} has the least ${mName}: ${fmt(low.total)}`, text: `${low.key} is the smallest ${cName} by ${mName}: ${fmt(low.total)}.`, number: low.total, rows: low.rows, bars, hi: g.length - 1 });
    }
  } else if (all.length >= 2) {
    const s = [...all].sort((a, b) => b[0] - a[0]), lab = i => date >= 0 ? d.rows[i][date] : `row ${lineNo(i)}`, bars = s.slice(0, 20).map(x => ({ label: lab(x[1]), value: x[0] }));
    out.push({ kind: 'bar', title: `The biggest ${mName} is ${fmt(s[0][0])}`, text: `The biggest ${mName} is ${fmt(s[0][0])}.`, number: s[0][0], rows: [s[0][1]], bars, hi: 0 });
    out.push({ kind: 'bar', title: `The smallest ${mName} is ${fmt(s[s.length - 1][0])}`, text: `The smallest ${mName} is ${fmt(s[s.length - 1][0])}.`, number: s[s.length - 1][0], rows: [s[s.length - 1][1]], bars: s.slice(-20).map(x => ({ label: lab(x[1]), value: x[0] })), hi: Math.min(20, s.length) - 1 });
  }
  if (date >= 0) {
    const dates = sortDates([...new Set(d.rows.map(r => r[date]).filter(Boolean))]);
    if (dates.length >= 2) {
      const first = dates[0], last = dates[dates.length - 1], series = [];
      const cats = cat >= 0 ? [...new Set(d.rows.map(r => r[cat]))] : [null];
      for (const c of cats) {
        const pts = group(d, date, measure, r => c === null || r[cat] === c), at = k => pts.find(p => p.key === k);
        const a = at(first), b = at(last); if (!a || !b) continue;
        series.push({ c, a, b, change: b.total - a.total, rel: a.total ? (b.total - a.total) / Math.abs(a.total) : Infinity, pts: sortDates(pts.map(p => p.key)).map(k => ({ label: k, value: at(k).total })) });
      }
      series.sort((x, y) => Math.abs(y.rel) - Math.abs(x.rel) || Math.abs(y.change) - Math.abs(x.change));
      const s = series[0];
      if (s) {
        const who = s.c === null ? mName : `${s.c} ${mName}`, how = s.change >= 0 ? 'rose' : 'fell', p = isFinite(s.rel) ? ` (${s.rel >= 0 ? '+' : ''}${pct(s.rel * 100)})` : '';
        out.push({ kind: 'line', title: `${who} ${how} from ${fmt(s.a.total)} in ${first} to ${fmt(s.b.total)} in ${last}`, text: `The biggest change from ${first} to ${last}: ${who} ${how} from ${fmt(s.a.total)} to ${fmt(s.b.total)}${p}.`, number: s.change, rows: [...s.a.rows, ...s.b.rows], points: s.pts, hi: s.pts.length - 1 });
      }
    }
  }
  if (all.length >= 3) {
    const mean = total / all.length, sd = Math.sqrt(sum(all.map(x => (x[0] - mean) ** 2)) / all.length);
    for (const [v, i] of all) if (sd > 0 && Math.abs(v - mean) > 3 * sd) {
      const s = [...all].sort((a, b) => b[0] - a[0]).slice(0, 20), lab = k => cat >= 0 ? `${d.rows[k][cat]} (${lineNo(k)})` : `row ${lineNo(k)}`;
      out.push({ kind: 'bar', title: `${fmt(v)} is far outside the rest`, text: `${mName} ${fmt(v)} is more than 3 standard deviations from the mean (${fmt(mean)}, sd ${fmt(sd)}).`, number: v, rows: [i], bars: s.map(x => ({ label: lab(x[1]), value: x[0] })), hi: Math.max(0, s.findIndex(x => x[1] === i)) });
    }
  }
  return out;
}

// ---------- charts ----------
export const INK = { paper: '#f4efe6', ink: '#1d1d1b', accent: '#c8102e', soft: '#8a857c' };
const x = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const nice = m => { if (m <= 0) return 1; const p = 10 ** Math.floor(Math.log10(m)), f = m / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p };
const frame = (W, H, look, title, source, inner, extra = '') => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" data-accent="${look.accent}"${extra}>
<rect width="${W}" height="${H}" fill="${look.paper}"/>
<text x="${W * 0.06}" y="${H * 0.12}" font-family="Georgia, serif" font-size="${Math.round(H * 0.05)}" font-weight="bold" fill="${look.ink}">${x(title)}</text>
${inner}
<text x="${W * 0.06}" y="${H * 0.95}" font-family="Georgia, serif" font-size="${Math.round(H * 0.022)}" fill="${look.soft || look.ink}">Source: ${x(source)}</text>
</svg>
`;
export function barSvg({ title, bars, hi = 0, source = 'data', W = 1920, H = 1080, look = INK }) {
  const L = W * 0.08, R = W * 0.94, T = H * 0.2, B = H * 0.8, max = nice(Math.max(...bars.map(b => b.value), 0)), min = Math.min(0, ...bars.map(b => b.value));
  const lo = min < 0 ? -nice(-min) : 0, y = v => B - (v - lo) / (max - lo) * (B - T), slot = (R - L) / bars.length, bw = slot * 0.62, fs = Math.round(H * 0.024);
  let g = `<g class="axis" data-min="${lo}">`;
  for (let k = 0; k <= 4; k++) { const v = lo + (max - lo) * k / 4; g += `<line x1="${L}" x2="${R}" y1="${y(v)}" y2="${y(v)}" stroke="${look.ink}" stroke-opacity="${v === 0 ? 1 : 0.15}" stroke-width="${v === 0 ? 2 : 1}"/><text x="${L - 12}" y="${y(v) + fs * 0.35}" text-anchor="end" font-family="Georgia, serif" font-size="${fs}" fill="${look.ink}">${fmt(v)}</text>` }
  g += '</g>';
  bars.forEach((b, i) => {
    const cx = L + slot * i + slot / 2, top = y(Math.max(0, b.value)), h = Math.abs(y(b.value) - y(0)), c = i === hi ? look.accent : look.ink;
    g += `<rect class="bar" x="${(cx - bw / 2).toFixed(1)}" y="${top.toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" fill="${c}"/>`;
    g += `<text x="${cx.toFixed(1)}" y="${(top - 10).toFixed(1)}" text-anchor="middle" font-family="Georgia, serif" font-size="${fs}" fill="${c}">${fmt(b.value)}</text>`;
    g += `<text x="${cx.toFixed(1)}" y="${(y(lo) + fs * 1.5).toFixed(1)}" text-anchor="middle" font-family="Georgia, serif" font-size="${fs}" fill="${look.ink}">${x(b.label)}</text>`;
  });
  return frame(W, H, look, title, source, g);
}
export function lineSvg({ title, points, hi, source = 'data', W = 1920, H = 1080, look = INK }) {
  const L = W * 0.08, R = W * 0.94, T = H * 0.2, B = H * 0.8, vs = points.map(p => p.value), fs = Math.round(H * 0.024);
  let lo = Math.min(...vs), top = Math.max(...vs); if (lo >= 0 && lo < top * 0.5) lo = 0; const pad = (top - lo) * 0.1 || 1; if (lo !== 0) lo -= pad; top += pad;
  const y = v => B - (v - lo) / (top - lo) * (B - T), xx = i => points.length === 1 ? (L + R) / 2 : L + (R - L) * i / (points.length - 1), h = hi ?? points.length - 1;
  let g = `<g class="axis" data-min="${fmt(lo)}">`;
  for (let k = 0; k <= 4; k++) { const v = lo + (top - lo) * k / 4; g += `<line x1="${L}" x2="${R}" y1="${y(v)}" y2="${y(v)}" stroke="${look.ink}" stroke-opacity="${k === 0 ? 1 : 0.15}" stroke-width="${k === 0 ? 2 : 1}"/><text x="${L - 12}" y="${y(v) + fs * 0.35}" text-anchor="end" font-family="Georgia, serif" font-size="${fs}" fill="${look.ink}">${fmt(v)}</text>` }
  g += '</g>';
  g += `<polyline fill="none" stroke="${look.ink}" stroke-width="4" points="${points.map((p, i) => `${xx(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ')}"/>`;
  points.forEach((p, i) => {
    const c = i === h ? look.accent : look.ink;
    g += `<circle class="point" cx="${xx(i).toFixed(1)}" cy="${y(p.value).toFixed(1)}" r="${i === h ? 12 : 6}" fill="${c}"/>`;
    if (i === h || i === 0) g += `<text x="${xx(i).toFixed(1)}" y="${(y(p.value) - 20).toFixed(1)}" text-anchor="middle" font-family="Georgia, serif" font-size="${fs}" fill="${c}">${fmt(p.value)}</text>`;
    g += `<text x="${xx(i).toFixed(1)}" y="${(B + fs * 1.5).toFixed(1)}" text-anchor="middle" font-family="Georgia, serif" font-size="${fs}" fill="${look.ink}">${x(p.label)}</text>`;
  });
  return frame(W, H, look, title, source, g);
}

// ---------- claims ----------
const WORDS = { doubled: 2, double: 2, twice: 2, tripled: 3, triple: 3, quadrupled: 4, halved: 0.5, half: 0.5 };
const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const mentions = (claim, name) => new RegExp(`(^|[^\\w])${escRe(name)}([^\\w]|$)`, 'i').test(claim);
export function checkClaim(claim, d) {
  const { t } = shape(d), c = String(claim);
  const nums = t.map((k, j) => k === 'number' ? j : -1).filter(j => j >= 0);
  const measure = nums.find(j => mentions(c, d.header[j])) ?? nums[0];
  if (measure === undefined) return { status: 'cant', why: 'no number column' };
  const cat = t.indexOf('category'), date = t.indexOf('date');
  const catVals = cat >= 0 ? [...new Set(d.rows.map(r => r[cat]))].filter(Boolean).sort((a, b) => b.length - a.length) : [];
  const cats = []; let rest = c;
  for (const v of catVals) if (mentions(rest, v)) { cats.push([rest.search(new RegExp(escRe(v), 'i')), v]); rest = rest.replace(new RegExp(escRe(v), 'ig'), ' ') }
  cats.sort((a, b) => a[0] - b[0]);
  const dateVals = date >= 0 ? [...new Set(d.rows.map(r => r[date]))] : [];
  const dates = [];
  for (const m of c.matchAll(/\b\d{4}(?:[-/]\d{1,2}(?:[-/]\d{1,2})?)?\b/g)) if (dateVals.some(v => v === m[0] || v.startsWith(m[0]))) dates.push(m[0]);
  let stripped = c; for (const v of dates) stripped = stripped.replace(v, ' ');
  for (const [, v] of cats) stripped = stripped.replace(new RegExp(escRe(v), 'ig'), ' ');
  const pm = /(-?\d[\d,]*(?:\.\d+)?)\s*(%|percent|per cent)/i.exec(stripped);
  const nm = [...stripped.matchAll(/(-?\d[\d,]*(?:\.\d+)?)\s*(k|thousand|m|million|bn|billion)?\b/gi)];
  const word = Object.keys(WORDS).find(w => new RegExp(`\\b${w}\\b`, 'i').test(c)), timesM = /(\d+(?:\.\d+)?)\s*(x|times)\b/i.exec(stripped);
  const ratio = word ? WORDS[word] : timesM ? +timesM[1] : null;
  const scale = s => ({ k: 1e3, thousand: 1e3, m: 1e6, million: 1e6, bn: 1e9, billion: 1e9 }[String(s || '').toLowerCase()] || 1);
  const tot = (cv, dv) => sum(d.rows.filter(r => (cv == null || r[cat] === cv) && (dv == null || r[date] === dv || r[date].startsWith(dv))).map(r => toNum(r[measure])).filter(v => !isNaN(v)));
  const cv = cats[0] ? cats[0][1] : null, within = (said, real, pts) => pts ? Math.abs(said - real) <= 1 : Math.abs(said - real) <= Math.max(Math.abs(real) * 0.01, 1e-9);
  const res = (said, real, kind, unit = '') => ({ status: within(said, real, unit === '%') ? 'ok' : 'off', says: unit === '%' ? pct(real) : unit === 'x' ? fmt(real) + 'x' : fmt(real), kind });
  if (dates.length >= 2 && (ratio || pm || /\b(rose|grew|fell|dropped|increased|decreased|up|down|more|less|change)\b/i.test(c))) {
    const a = tot(cv, dates[0]), b = tot(cv, dates[dates.length - 1]);
    if (ratio) return a ? res(ratio, b / a, 'ratio', 'x') : { status: 'cant', why: 'the first value is zero' };
    const down = /\b(fell|dropped|decreased|down|less|shrank)\b/i.test(c);
    if (pm) { const said = +pm[1].replace(/,/g, '') * (down ? -1 : 1); return a ? res(said, (b - a) / Math.abs(a) * 100, 'change', '%') : { status: 'cant', why: 'the first value is zero' } }
    if (nm.length) { const said = +nm[0][1].replace(/,/g, '') * scale(nm[0][2]) * (down ? -1 : 1); return res(said, b - a, 'difference') }
  }
  if (cats.length >= 2 && dates.length <= 1) {
    const a = tot(cats[0][1], dates[0]), b = tot(cats[1][1], dates[0]);
    if (ratio) return b ? res(ratio, a / b, 'ratio', 'x') : { status: 'cant', why: 'divides by zero' };
    if (pm && /\b(more|less|bigger|smaller|higher|lower)\b/i.test(c)) return b ? res(+pm[1].replace(/,/g, '') * (/\b(less|smaller|lower)\b/i.test(c) ? -1 : 1), (a - b) / Math.abs(b) * 100, 'change', '%') : { status: 'cant' };
    if (nm.length && /\b(more|less|bigger|smaller|higher|lower|than)\b/i.test(c)) return res(+nm[0][1].replace(/,/g, '') * scale(nm[0][2]), Math.abs(a - b), 'difference');
  }
  if (pm && cv != null && dates.length <= 1) return res(+pm[1].replace(/,/g, ''), tot(cv, dates[0]) / tot(null, dates[0]) * 100, 'share', '%');
  if (!pm && !ratio && nm.length && (cv != null || dates.length === 1 || /\b(total|sum|all|in all|altogether)\b/i.test(c))) return res(+nm[0][1].replace(/,/g, '') * scale(nm[0][2]), tot(cv, dates[0]), 'total');
  return { status: 'cant', why: 'no column, category or date it names, or no number to check' };
}

// ---------- the story ----------
const plain = (m, code = 1) => Object.assign(Error(m), { plain: true, code });
const fail = (m, code = 1) => { console.error(m); process.exit(code) };
function flags(a) { const o = { _: [] }; for (let i = 0; i < a.length; i++) { const k = a[i]; if (k.startsWith('--')) o[k.slice(2)] = a[++i]; else o._.push(k) } return o }
function readLook(v) {
  if (!v || v === 'ink') return INK;
  if (!fs.existsSync(v)) throw plain(`--look: not found: ${v} (use "ink" or a JSON file with paper, ink and accent colours)`);
  const j = JSON.parse(fs.readFileSync(v, 'utf8')), hex = s => /^#[0-9a-f]{6}$/i.test(s || '');
  if (!hex(j.ink) || !hex(j.accent) || !hex(j.paper)) throw plain('--look: the JSON needs "paper", "ink" and "accent" as #rrggbb colours');
  return { ...INK, ...j };
}
export function story(csvFile, { out, look = INK, W = 1920, H = 1080, claims = [] } = {}) {
  const d = parseCsv(fs.readFileSync(csvFile, 'utf8')); d.types = types(d);
  if (!d.rows.length) throw plain('the CSV has a header but no rows', 2);
  const src = path.basename(csvFile), f = findings(d);
  fs.mkdirSync(out, { recursive: true });
  const md = [`# Data story: ${src}`, '', `${d.rows.length} rows. Columns: ${d.header.map((h, j) => `${h} (${d.types[j]})`).join(', ')}.`, '', '## Findings', ''];
  if (!f.length) md.push('No findings: the CSV needs a number column.');
  f.forEach((x, i) => {
    const name = `chart-${String(i + 1).padStart(2, '0')}.svg`;
    fs.writeFileSync(path.join(out, name), x.kind === 'line' ? lineSvg({ title: x.title, points: x.points, hi: x.hi, source: src, W, H, look }) : barSvg({ title: x.title, bars: x.bars, hi: x.hi, source: src, W, H, look }));
    md.push(`${i + 1}. ${x.text} From ${rowsText(x.rows)} of ${src}. Chart: ${name}`);
  });
  const checked = claims.map(c => ({ claim: c, ...checkClaim(c, d) }));
  if (checked.length) { md.push('', '## Claims', ''); for (const c of checked) md.push(`- ${mark(c)}: ${c.claim}`) }
  fs.writeFileSync(path.join(out, 'story.md'), md.join('\n') + '\n');
  return { findings: f, checked, d };
}
const mark = c => c.status === 'ok' ? 'ok' : c.status === 'off' ? `off (data says ${c.says})` : "can't check";

// ---- A bar-chart race: a CSV of name, date and value becomes a film page (render.mjs records it). Free, drawn in code. ----
// The CSV is long: one row per name per date. A name with no row at a date is filled between its neighbours (0 before its first).
export function raceData(d, { label, time, value } = {}) {
  const col = (want, type, what) => { const j = want != null ? d.header.indexOf(want) : d.types.indexOf(type); if (j < 0) throw plain(want != null ? `no column "${want}" (columns: ${d.header.join(', ')})` : `a race needs a ${what} column and none was found (columns: ${d.header.map((h, i) => `${h} (${d.types[i]})`).join(', ')}); name it with --${what === 'date' ? 'time' : what === 'name' ? 'label' : 'value'}`, 2); return j };
  const tj = col(time, 'date', 'date'), lj = col(label, 'category', 'name'), vj = col(value, 'number', 'number');
  let times = []; const names = [], seen = new Map();
  d.rows.forEach((r, i) => {
    const raw = String(r[vj] ?? '').trim(); if (raw === '') return;
    const n = toNum(raw); if (Number.isNaN(n)) throw plain(`row ${i + 2}: "${r[vj]}" in ${d.header[vj]} is not a number`, 2);
    if (!times.includes(r[tj])) times.push(r[tj]); if (!names.includes(r[lj])) names.push(r[lj]); seen.set(r[tj] + '\u0000' + r[lj], n);
  });
  if (times.length < 2) throw plain(`a race needs at least two dates in ${d.header[tj]}; this CSV has ${times.length}`, 2);
  const key = times.every(t => !Number.isNaN(toNum(t))) ? toNum : times.every(t => !Number.isNaN(Date.parse(t))) ? Date.parse : null;
  if (key) times = times.map((t, i) => [key(t), i, t]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]);
  const v = times.map(() => names.map(() => 0));
  names.forEach((nm, j) => {
    const known = times.map((t, i) => seen.has(t + '\u0000' + nm) ? i : -1).filter(i => i >= 0), at = i => seen.get(times[i] + '\u0000' + nm);
    times.forEach((t, i) => {
      if (seen.has(t + '\u0000' + nm)) { v[i][j] = at(i); return }
      const a = known.filter(k => k < i).pop(), b = known.find(k => k > i);
      v[i][j] = a == null ? 0 : b == null ? at(a) : at(a) + (at(b) - at(a)) * (i - a) / (b - a);
    });
  });
  return { names, times, v, label: d.header[lj], value: d.header[vj], time: d.header[tj] };
}
// the bars at one moment, u from 0 (first date) to 1 (last): each value part-way between its two dates; two bars change
// places around the moment their values cross, sliding, never jumping. Worked out from u alone: any frame can be drawn by itself.
// This same function is written into the film page, so what is tested is what is filmed.
export function raceAt(R, u, top) {
  const n = R.times.length - 1, x = Math.min(1, Math.max(0, u)) * n, i = Math.min(n - 1, Math.floor(x)), f = x - i, A = R.v[i], B = R.v[i + 1], W = 0.3;
  const over = (V, k, j) => V[k] > V[j] || (V[k] === V[j] && k < j);   // is bar k above bar j at this date (a tie goes to the earlier name)
  return R.names.map((name, j) => {
    let rank = 0;
    for (let k = 0; k < R.names.length; k++) if (k !== j) {
      const a = over(A, k, j), b = over(B, k, j);
      if (a === b) { rank += a ? 1 : 0; continue }
      // the two swap around the moment their values cross, over 0.3 of the step between the dates
      const den = (A[j] - A[k]) - (B[j] - B[k]), c = Math.min(1 - W / 2, Math.max(W / 2, den ? (A[j] - A[k]) / den : 0.5)), g = Math.min(1, Math.max(0, (f - c) / W + 0.5)), s = g * g * (3 - 2 * g);
      rank += a ? 1 - s : s;
    }
    return { name, value: A[j] + (B[j] - A[j]) * f, rank };
  }).filter(b => b.rank < top).sort((a, b) => a.rank - b.rank);
}
export function racePage(R, { top = 8, seconds, title, look = INK, source = 'data' } = {}) {
  top = Math.max(1, Math.min(top, R.names.length)); seconds = seconds || Math.min(60, Math.max(8, 1.2 * (R.times.length - 1) + 1.5));
  const esc = s => JSON.stringify(String(s)).replace(/</g, '\\u003c');
  return `<!DOCTYPE html><meta charset="utf-8"><style>html,body{margin:0;overflow:hidden;background:${look.paper}}canvas{display:block}</style><canvas></canvas><script>
// A bar-chart race, written by datastory.mjs race. Record it: node scripts/render.mjs <this page> race.mp4 --shape 9:16
const R = ${JSON.stringify(R).replace(/</g, '\\u003c')}, TOP = ${top}, SECS = ${+seconds}, HOLD = Math.min(1.5, SECS * 0.15), L = ${JSON.stringify(look)}, TITLE = ${esc(title || `${R.value} by ${R.label}`)}, SRC = ${esc('Source: ' + source)};
${raceAt.toString()}
const cv = document.querySelector('canvas'), c = cv.getContext('2d'), F = '"Segoe UI","Helvetica Neue",Arial,sans-serif';
const fmt = v => Math.abs(v) >= 100 ? Math.round(v).toLocaleString('en-US') : (Math.round(v * 10) / 10).toLocaleString('en-US');
window.film = { seconds: ${+seconds}, draw(t) {
  const W = cv.width = innerWidth, H = cv.height = innerHeight, s = Math.min(W, H) / 1080, n = R.times.length - 1, NUM = R.times.every(x => String(x).trim() !== '' && isFinite(+x));
  const u = Math.min(1, Math.max(0, t / (SECS - HOLD))), rows = raceAt(R, u, TOP), max = Math.max(1e-9, ...rows.map(b => b.value)), i0 = Math.min(n - 1, Math.floor(u * n));
  const mx = 70 * s, y0 = 240 * s, y1 = H - 130 * s, slot = (y1 - y0) / TOP, bh = slot * 0.7, gut = (W - 2 * mx) * 0.28, room = W - 2 * mx - gut - 210 * s;
  c.globalAlpha = 1; c.fillStyle = L.paper; c.fillRect(0, 0, W, H); c.textBaseline = 'middle';
  c.textAlign = 'right'; c.fillStyle = L.soft; c.globalAlpha = 0.3; c.font = '700 ' + 170 * s + 'px ' + F; c.fillText(NUM ? String(Math.floor(+R.times[i0] + (+R.times[i0 + 1] - +R.times[i0]) * (u * n - i0) + 1e-9)) : String(R.times[Math.min(n, Math.round(u * n))]), W - mx, y1 - 100 * s, W - 2 * mx);
  c.globalAlpha = 1; c.textAlign = 'left'; c.fillStyle = L.ink; c.font = '700 ' + 58 * s + 'px ' + F; c.fillText(TITLE, mx, 110 * s, W - 2 * mx);
  c.fillStyle = L.soft; c.font = '400 ' + 28 * s + 'px ' + F; c.fillText(SRC, mx, H - 60 * s, W - 2 * mx);
  for (const b of rows.slice().reverse()) {   // the leader is drawn last, on top of a bar it is passing; a bar leaving the chart sinks a little and fades
    const y = y0 + (b.rank > TOP - 1 ? TOP - 1 + (b.rank - TOP + 1) * 0.3 : b.rank) * slot, w = Math.max(2 * s, room * Math.max(0, b.value) / max); c.globalAlpha = Math.min(1, TOP - b.rank);
    c.fillStyle = b.rank < 0.5 ? L.accent : L.ink; c.fillRect(mx + gut, y, w, bh);
    c.fillStyle = L.ink; c.textAlign = 'right'; c.font = '600 ' + Math.min(40 * s, bh * 0.5) + 'px ' + F; c.fillText(b.name, mx + gut - 16 * s, y + bh / 2, gut - 16 * s);
    c.textAlign = 'left'; c.font = '700 ' + Math.min(40 * s, bh * 0.5) + 'px ' + F; c.fillText(fmt(b.value), mx + gut + w + 14 * s, y + bh / 2);
  }
  c.globalAlpha = 1;
} };
</script>
`;
}

// ---- A sankey: a CSV of from, to and amount becomes a film page where each flow grows from its source to its target. Free, drawn in code. ----
// The diagram kind is from Inupedia/diagram-design-cn (MIT); the layout and the page are written fresh.
export function sankeyData(d) {
  const tx = d.types.map((t, j) => t !== 'number' ? j : -1).filter(j => j >= 0), vj = d.types.indexOf('number');
  if (tx.length < 2 || vj < 0) throw plain(`a sankey needs three columns: from, to and an amount (columns here: ${d.header.join(', ')})`, 2);
  const flows = d.rows.map((r, i) => { const v = +String(r[vj]).replace(/[, ]/g, ''); if (!(v > 0)) throw plain(`row ${i + 2}: the amount "${r[vj]}" must be a number above 0`, 2); if (r[tx[0]] === r[tx[1]]) throw plain(`row ${i + 2}: "${r[tx[0]]}" flows into itself`, 2); return { from: String(r[tx[0]]), to: String(r[tx[1]]), value: v }; });
  const names = [...new Set(flows.flatMap(f => [f.from, f.to]))]; if (names.length > 12) throw plain(`${names.length} boxes: a frame reads at most 12; add the small ones up into "Other"`, 2);
  const level = Object.fromEntries(names.map(n => [n, 0]));
  for (let pass = 0; pass <= names.length; pass++) { let moved = false; for (const f of flows) if (level[f.to] < level[f.from] + 1) { level[f.to] = level[f.from] + 1; moved = true; } if (!moved) break; if (pass === names.length) throw plain('the flows go round in a loop (A to B and back to A): a sankey runs one way', 2); }
  const sum = (k, n) => flows.filter(f => f[k] === n).reduce((a, f) => a + f.value, 0);
  return { unit: d.header[vj], nodes: names.map(n => ({ name: n, level: level[n], total: Math.max(sum('from', n), sum('to', n)) })), flows };
}
export function sankeyLayout(S, W, H) {
  const s = Math.min(W, H) / 1080, top = 220 * s, bot = H - 110 * s, mx = 90 * s, nw = 34 * s, gap = 64 * s, levels = Math.max(...S.nodes.map(n => n.level)) + 1, by = [...Array(levels)].map((_, l) => S.nodes.filter(n => n.level === l));
  const k = Math.min(...by.map(c => (bot - top - gap * (c.length - 1)) / c.reduce((a, n) => a + n.total, 0))), nodes = [];
  by.forEach((c, l) => { let y = top + (bot - top - (c.reduce((a, n) => a + n.total, 0) * k + gap * (c.length - 1))) / 2; for (const n of c) { nodes.push({ ...n, x: levels > 1 ? mx + (W - 2 * mx - nw) * l / (levels - 1) : mx, y, w: nw, h: n.total * k, out: 0, in: 0 }); y += n.total * k + gap; } });
  const at = n => nodes.find(x => x.name === n), big = Math.max(...S.flows.map(f => f.value));
  const flows = S.flows.slice().sort((a, b) => at(a.from).y - at(b.from).y || at(a.to).y - at(b.to).y).map(f => { const A = at(f.from), B = at(f.to), th = f.value * k, r = { ...f, th, x0: A.x + A.w, y0: A.y + A.out, x1: B.x, y1: B.y + B.in, level: A.level, big: f.value === big }; A.out += th; B.in += th; return r; });
  return { nodes: nodes.map(({ out, in: i, ...n }) => n), flows, k };
}
export function sankeyGrow(level, t) { return Math.min(1, Math.max(0, (t - 1.2 * level) / 1.2)) }
export function sankeyPage(S, { seconds, title, look = INK, source = 'data' } = {}) {
  const levels = Math.max(...S.nodes.map(n => n.level)) + 1; seconds = seconds || Math.max(5, Math.ceil(1.2 * levels + 2.5));
  const esc = s => JSON.stringify(String(s)).replace(/</g, '\\u003c');
  return `<!DOCTYPE html><meta charset="utf-8"><style>html,body{margin:0;overflow:hidden;background:${look.paper}}canvas{display:block}</style><canvas></canvas><script>
// A sankey, written by datastory.mjs sankey. Record it: node scripts/render.mjs <this page> sankey.mp4
const S = ${JSON.stringify(S).replace(/</g, '\\u003c')}, L = ${JSON.stringify(look)}, TITLE = ${esc(title || `Where the ${S.unit} goes`)}, SRC = ${esc('Source: ' + source)};
${sankeyLayout.toString()}
${sankeyGrow.toString()}
const cv = document.querySelector('canvas'), c = cv.getContext('2d'), F = '"Segoe UI","Helvetica Neue",Arial,sans-serif';
const fmt = v => Math.abs(v) >= 100 ? Math.round(v).toLocaleString('en-US') : (Math.round(v * 10) / 10).toLocaleString('en-US');
window.film = { seconds: ${+seconds}, draw(t) {
  const W = cv.width = innerWidth, H = cv.height = innerHeight, s = Math.min(W, H) / 1080, P = sankeyLayout(S, W, H), last = Math.max(...P.nodes.map(n => n.level));
  c.globalAlpha = 1; c.fillStyle = L.paper; c.fillRect(0, 0, W, H); c.textBaseline = 'middle'; c.textAlign = 'left';
  c.fillStyle = L.ink; c.font = '700 ' + 58 * s + 'px ' + F; c.fillText(TITLE, 90 * s, 110 * s, W - 180 * s); c.fillStyle = L.soft; c.font = '400 ' + 28 * s + 'px ' + F; c.fillText(SRC, 90 * s, H - 55 * s, W - 180 * s);
  for (const f of P.flows) { const u = sankeyGrow(f.level, t); if (u <= 0) continue; const mid = (f.x0 + f.x1) / 2;
    c.save(); c.beginPath(); c.rect(f.x0, 0, (f.x1 - f.x0) * u, H); c.clip(); c.beginPath(); c.moveTo(f.x0, f.y0); c.bezierCurveTo(mid, f.y0, mid, f.y1, f.x1, f.y1); const th = Math.max(f.th, 3 * s); c.lineTo(f.x1, f.y1 + th); c.bezierCurveTo(mid, f.y1 + th, mid, f.y0 + th, f.x0, f.y0 + th); c.closePath();
    c.globalAlpha = f.big ? 0.85 : 0.32; c.fillStyle = f.big ? L.accent : L.ink; c.fill(); c.restore(); }
  for (const n of P.nodes) { const u = n.level ? Math.min(1, Math.max(0, (t - 1.2 * n.level + 0.25) / 0.25)) : 1; if (u <= 0) continue; c.globalAlpha = u; c.fillStyle = L.ink; c.fillRect(n.x, n.y, n.w, Math.max(n.h, 3 * s));
    const right = n.level === last && last > 0; c.textAlign = right ? 'right' : 'left'; const x = right ? n.x - 14 * s : n.x + n.w + 14 * s, big = Math.min(38 * s, Math.max(28 * s, n.h * 0.5));
    c.font = '600 ' + big + 'px ' + F; const tw = Math.max(c.measureText(n.name).width, c.measureText(fmt(n.total)).width * 0.75), pad = 8 * s; c.globalAlpha = u * 0.82; c.fillStyle = L.paper; c.fillRect((right ? x - tw : x) - pad, n.y + n.h / 2 - big * 1.05, tw + 2 * pad, big * 2.1);
    c.globalAlpha = u; c.fillStyle = L.ink; c.fillText(n.name, x, n.y + n.h / 2 - big * 0.45); c.font = '400 ' + big * 0.75 + 'px ' + F; c.fillText(fmt(n.total), x, n.y + n.h / 2 + big * 0.55); }
  c.globalAlpha = 1;
} };
</script>
`;
}

function selfTest() {
  const r = [], t = (n, f) => { let ok = false; try { ok = !!f() } catch {} r.push([n, ok]) };
  const d = parseCsv('year,region,sales\r\n2019,Asia,100\n2019,"Euro, pe",80\n2023,Asia,200\n2023,"Euro, pe",""\n2023,"He said ""hi""",5\n');
  t('the CSV parser keeps quoted commas and "" quotes', () => d.rows[1][1] === 'Euro, pe' && d.rows[4][1] === 'He said "hi"' && d.rows.length === 5 && d.rows[3][2] === '');
  d.types = types(d);
  t('column types: date, category, number', () => d.types.join() === 'date,category,number');
  const f = findings(d);
  t('findings: biggest, share, smallest, change', () => f[0].number === 300 && Math.abs(f[1].number - 300 / 385 * 100) < 1e-9 && f[2].number === 5 && f.some(x => x.kind === 'line' && x.number === 100));
  // sankey: where a quantity goes
  const sk = (csv = 'from,to,amount\nSales,Costs,60\nSales,Profit,40\nCosts,Wages,45\nCosts,Rent,15\n') => { const x = parseCsv(csv); x.types = types(x); return sankeyData(x) };
  const has = () => typeof sankeyData === 'function' && typeof sankeyLayout === 'function' && typeof sankeyPage === 'function';
  t('sankey: nodes are put in columns by how far they are from a source', () => { if (!has()) return false; const S = sk(), lv = n => S.nodes.find(x => x.name === n).level; return lv('Sales') === 0 && lv('Costs') === 1 && lv('Profit') === 1 && lv('Wages') === 2 && S.nodes.find(x => x.name === 'Costs').total === 60 });
  t('sankey: one scale for the whole picture: a flow of 60 is drawn four times as thick as one of 15, and a box is as tall as what passes through it', () => { if (!has()) return false; const L = sankeyLayout(sk(), 1920, 1080), fl = (a, b) => L.flows.find(x => x.from === a && x.to === b), nd = n => L.nodes.find(x => x.name === n); return Math.abs(fl('Sales', 'Costs').th / fl('Costs', 'Rent').th - 4) < 1e-9 && Math.abs(nd('Sales').h - fl('Sales', 'Costs').th - fl('Sales', 'Profit').th) < 1e-6 && Math.abs(nd('Costs').h - fl('Sales', 'Costs').th) < 1e-6 });
  t('sankey: ribbons leaving a box sit one under the other, never on top of each other, and none leaves the frame', () => { if (!has()) return false; const L = sankeyLayout(sk(), 1920, 1080), out = L.flows.filter(x => x.from === 'Sales').sort((a, b) => a.y0 - b.y0); return Math.abs(out[0].y0 + out[0].th - out[1].y0) < 1e-6 && L.nodes.every(n => n.y >= 0 && n.y + n.h <= 1080 && n.x >= 0 && n.x + n.w <= 1920) });
  t('sankey: a flow grows from its source to its target, later columns a beat after earlier ones, and ends whole', () => { if (!has()) return false; return sankeyGrow(0, 0) === 0 && sankeyGrow(0, 0.6) === 0.5 && sankeyGrow(1, 0.6) === 0 && sankeyGrow(1, 99) === 1 && sankeyGrow(0, 1.2) === 1 });
  t('sankey: no flow leaves a box before the flow into it has arrived (found by looking: ribbons left a box that was not there yet)', () => has() && sankeyGrow(1, 1.2) === 0 && Math.abs(sankeyGrow(1, 1.8) - 0.5) < 1e-9 && sankeyGrow(2, 2.4) === 0);
  t('sankey: boxes in a column are far enough apart for a name and a number each, however thin they are (found by looking: the labels of two thin boxes sat on each other)', () => { if (!has()) return false; const L = sankeyLayout(sk('from,to,amount\nA,B,1000\nA,C,1\nA,D,1\n'), 1920, 1080), c = L.nodes.filter(n => n.level === 1).sort((a, b) => a.y - b.y); return c.every((n, i) => !i || (n.y + n.h / 2) - (c[i - 1].y + c[i - 1].h / 2) >= 60) });
  t('sankey: planted fault, a loop, a value of zero and too many boxes are each refused in plain words', () => { if (!has()) return false; const bad = csv => { try { sk(csv); return '' } catch (e) { return e.plain ? e.message : 'crash: ' + e.message } }; return /loop/.test(bad('from,to,amount\nA,B,5\nB,A,5\n')) && /above 0/.test(bad('from,to,amount\nA,B,0\n')) && /12/.test(bad('from,to,amount\n' + [...Array(13)].map((_, i) => 'A,N' + i + ',1').join('\n') + '\n')) });
  t('sankey: the page is a film page that carries the same code that was tested', () => { if (!has()) return false; const h = sankeyPage(sk(), { title: 'Where the money goes' }); return /window\.film = \{ seconds: /.test(h) && h.includes(sankeyGrow.toString()) && h.includes(sankeyLayout.toString()) && /Where the money goes/.test(h) });
  const ck = s => checkClaim(s, d);
  t('a true ratio claim is ok', () => ck('Asia sales doubled from 2019 to 2023').status === 'ok');
  t('a wrong ratio claim is off', () => { const c = ck('Asia sales tripled from 2019 to 2023'); return c.status === 'off' && c.says === '2x' });
  t('a share within 1 point is ok, beyond it off', () => ck('Asia is 78% of the total').status === 'ok' && ck('Asia is 70% of the total').says === '77.9%');
  t('a % change and a total', () => ck('Asia grew 100% from 2019 to 2023').status === 'ok' && ck('Asia sales were 300 in all').status === 'ok' && ck('Asia sales were 310 in all').status === 'off');
  t("a claim it cannot place is can't check", () => ck('The moon is 4 km away').status === 'cant');
  const b = barSvg({ title: 'T', bars: [{ label: 'a', value: 3 }, { label: 'b', value: 5 }], hi: 1, source: 'x.csv' });
  t('a bar chart: accent on one bar, axis from zero, flat, source', () => (b.match(/class="bar"[^>]*fill="#c8102e"/g) || []).length === 1 && /data-min="0"/.test(b) && !/gradient|filter|shadow/i.test(b) && /Source: x\.csv/.test(b));
  const l = lineSvg({ title: 'T', points: [{ label: '2019', value: 1 }, { label: '2023', value: 2 }], source: 'x.csv' });
  t('a line chart: a polyline and one accent point', () => /<polyline/.test(l) && (l.match(/class="point"[^>]*fill="#c8102e"/g) || []).length === 1);
  // bar-chart race
  const rc = () => { const x = parseCsv('year,team,points\n2020,Ajax,10\n2020,Bern,30\n2020,Cork,20\n2021,Ajax,40\n2021,Bern,30\n2022,Ajax,50\n2022,Bern,35\n2022,Cork,60\n'); x.types = types(x); return raceData(x) };
  t('race: names, dates in order, and a missing value filled between its neighbours', () => { const R = rc(); return R.times.join() === '2020,2021,2022' && R.names.join() === 'Ajax,Bern,Cork' && R.v[1][2] === 40 && R.label === 'team' && R.value === 'points' });
  t('race: at a date the bars are in order of value, ranks 0, 1, 2', () => { const a = raceAt(rc(), 0, 3); return a.map(x => x.name).join() === 'Bern,Cork,Ajax' && a.map(x => x.rank).join() === '0,1,2' && a[0].value === 30 });
  t('race: between two dates the value is in between and the bar slides, never jumps', () => { const R = rc(); let worst = 0, prev = null; for (let i = 0; i <= 600; i++) { const a = raceAt(R, i / 600, 3).find(x => x.name === 'Ajax'); if (prev != null) worst = Math.max(worst, Math.abs(a.rank - prev)); prev = a.rank } const m = raceAt(R, 0.25, 3).find(x => x.name === 'Ajax'); return m.value === 25 && worst < 0.05 && prev === 1 });   // a jump would be a step of 1; two swaps can overlap, each at most 0.017 a step here
  t('race: a bar passes another when its value does, not before (found by looking: the old half-way swap put a smaller bar first)', () => { const a = raceAt(rc(), 0.25, 3), r = n => a.find(x => x.name === n); return r('Ajax').value < r('Bern').value && r('Ajax').rank > r('Bern').rank + 0.9 && raceAt(rc(), 0.45, 3)[0].name === 'Ajax' });
  t('race: only the top rows are kept, and the same moment twice is the same', () => { const R = rc(); return raceAt(R, 1, 2).map(x => x.name).join() === 'Cork,Ajax' && JSON.stringify(raceAt(R, 0.37, 3)) === JSON.stringify(raceAt(R, 0.37, 3)) });
  t('race: planted fault, one date only is refused, and so is a value that is not a number', () => { const one = parseCsv('year,team,points\n2020,Ajax,10\n2020,Bern,30\n'); one.types = types(one); let a = false, b = false; try { raceData(one) } catch (e) { a = e.plain && /two/.test(e.message) } const nn = parseCsv('year,team,points\n2020,Ajax,10\n2021,Ajax,lots\n2021,Bern,3\n2020,Bern,1\n'); nn.types = ['date', 'category', 'number']; try { raceData(nn) } catch (e) { b = e.plain && /row 3/.test(e.message) } return a && b });
  t('race: the page is a film page that carries the same code that was tested', () => { const h = racePage(rc(), { top: 3, seconds: 9, title: 'Points' }); return /window\.film = \{ seconds: 9/.test(h) && h.includes(raceAt.toString()) && !/<script src/.test(h) && /Source: /.test(h) });
  t('an unclosed quote is refused', () => { try { parseCsv('a,b\n"x,1\n'); return false } catch (e) { return e.plain } });
  return r;
}

const USE = 'use: node scripts/datastory.mjs <data.csv> [--out <folder>] [--look <palette json or "ink">] [--size 1920x1080] [--claims claims.txt] | race <data.csv> [--label col] [--time col] [--value col] [--top 8] [--seconds 20] [--title "..."] [--look ...] [--out race.html] | sankey <flows.csv> [--title "..."] [--seconds 6] [--out sankey.html] | test';

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const o = flags(process.argv.slice(2));
  try {
    if (o._[0] === 'test' && o._.length === 1) {
      const r = selfTest(); for (const [t, ok] of r) console.log((ok ? 'ok   ' : 'FAIL ') + t);
      const n = r.filter(x => !x[1]).length; console.log(n ? `${n} failed` : 'all passed'); process.exit(n ? 1 : 0);
    }
    if (o._[0] === 'race') {
      const csv = o._[1]; if (!csv) fail(USE); if (!fs.existsSync(csv) || !fs.statSync(csv).isFile()) fail(`not found: ${csv}`);
      const d = parseCsv(fs.readFileSync(csv, 'utf8')); d.types = types(d);
      const R = raceData(d, { label: o.label, time: o.time, value: o.value }), top = Math.max(1, Math.min(+(o.top || 8), R.names.length)), out = path.resolve(o.out || path.parse(csv).name + '-race.html');
      if (o.seconds != null && !(+o.seconds >= 3)) fail('--seconds must be 3 or more');
      fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, racePage(R, { top, seconds: +o.seconds || 0, title: o.title, look: readLook(o.look), source: path.basename(csv) }));
      console.log(`Race: ${R.names.length} ${R.label} over ${R.times.length} ${R.time} (${R.times[0]} to ${R.times[R.times.length - 1]}), the top ${top} shown; ends with ${raceAt(R, 1, 1)[0].name} first -> ${out}\nRecord it: node scripts/render.mjs "${out}" race.mp4 --shape 9:16`);
      process.exit(0);
    }
    if (o._[0] === 'sankey') {
      const csv = o._[1]; if (!csv) fail(USE); if (!fs.existsSync(csv) || !fs.statSync(csv).isFile()) fail(`not found: ${csv}`);
      const d = parseCsv(fs.readFileSync(csv, 'utf8')); d.types = types(d);
      const S = sankeyData(d), out = path.resolve(o.out || path.parse(csv).name + '-sankey.html'); if (o.seconds != null && !(+o.seconds >= 3)) fail('--seconds must be 3 or more');
      fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, sankeyPage(S, { seconds: +o.seconds || 0, title: o.title, look: readLook(o.look), source: path.basename(csv) }));
      const big = S.flows.slice().sort((a, b) => b.value - a.value)[0];
      console.log(`Sankey: ${S.nodes.length} boxes, ${S.flows.length} flows; the biggest is ${big.from} to ${big.to} (${big.value}), drawn in the accent colour -> ${out}\nRecord it: node scripts/render.mjs "${out}" sankey.mp4`);
      process.exit(0);
    }
    const csv = o._[0]; if (!csv) fail(USE);
    if (!fs.existsSync(csv) || !fs.statSync(csv).isFile()) fail(`not found: ${csv}`);
    const m = /^(\d{2,5})x(\d{2,5})$/i.exec(o.size || '1920x1080'); if (!m) fail('--size must look like 1920x1080');
    let claims = [];
    if (o.claims) { if (!fs.existsSync(o.claims)) fail(`--claims: not found: ${o.claims}`); claims = fs.readFileSync(o.claims, 'utf8').split(/\r?\n/).map(s => s.trim()).filter(s => s && !s.startsWith('#')) }
    const out = path.resolve(o.out || path.parse(csv).name + '-story');
    const { findings: f, checked } = story(csv, { out, look: readLook(o.look), W: +m[1], H: +m[2], claims });
    console.log(`${f.length} findings and ${f.length} charts -> ${path.join(out, 'story.md')}`);
    for (const c of checked) console.log(`  ${mark(c)}: ${c.claim}`);
    const off = checked.filter(c => c.status === 'off').length;
    if (off) fail(`${off} claim${off > 1 ? 's are' : ' is'} off: fix the number${off > 1 ? 's' : ''} before it reaches the script`, 2);
  } catch (e) {
    if (e && e.plain) fail(e.message, e.code || 1);
    throw e;
  }
}
