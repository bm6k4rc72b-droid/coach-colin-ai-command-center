#!/usr/bin/env node
// Planned moments need evidence. A gate's exception list (a flash on a strike word, a light change, a checker misread) is read
// here by framegate, motioncheck, pathcheck, wobblecheck, rigidcheck and fit ghosts. Every entry must say what was checked:
// a bare time is refused, and so is a reason that only waves the flag through ("noise", "threshold edge", "sub-pixel").
// Learned on Ramayana Part 1 (2026-12-10): hand-listed times with no note hid real faults, and nobody could tell a checked
// misread from a guess. The pattern that worked: every time carries its source (a scene window or a frame-by-frame check).
//   Inline:   --planned "12.3=lightning flash on 'strike', frame strip checked; 45.1-45.6=lamp light dissolve, camera holds"
//   A file:   planned.json  [{ "t": 12.3, "why": "..." }, { "from": 45.1, "to": 45.6, "why": "..." }, [70.47, "..."]]
//             planned.txt   one per line: "12.3 why" or "45.1-45.6 why"
//             planned.json of bare numbers is read only with planned.why.txt beside it (lines "t why" or "a-b why")
//             covering every number: what a generator such as mkplanned.mjs writes.
//   node scripts/planned.mjs check <list>   prints every window and its reason, or what is missing (exit 1)
//   node scripts/planned.mjs test
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const VAGUE = /^(it'?s\s+)?(just\s+)?(looks?\s+(fine|ok|good|right)|seems?\s+(fine|ok)|noise|threshold( edge)?|sub-?pixel|fine|ok(ay)?|planned|on purpose|wanted|known|ignore|n\/a|tbd|misread|checker|false positive)[.!]?$/i;
// a reason a scene file writes in one word names a planned event of the edit itself
const EVENT = /\b(cut|flash|punch|shake|dissolve|fade|strike|caption|title|card|whip|hold|transition)\b/i;
const words = s => (String(s).match(/[A-Za-z0-9][\w'.-]*/g) || []).length;
const num = s => { const v = Number(String(s).trim()); return Number.isFinite(v) ? v : null; };

// one "t" or "a-b" span
const span = s => { const m = String(s).trim().match(/^(-?\d+(?:\.\d+)?)(?:\s*-\s*(-?\d+(?:\.\d+)?))?$/); return m ? { from: +m[1], to: m[2] !== undefined ? +m[2] : +m[1] } : null; };

function needWhy(e, where) {
  const why = String(e.why || '').trim();
  const at = e.from === e.to ? `${e.from} s` : `${e.from}-${e.to} s`;
  if (!why) throw new Error(`${where}: the planned time ${at} has no reason. Say what was checked, e.g. "${at.replace(' s', '')}=strike flash, frame strip checked" (a bare time is refused).`);
  if (VAGUE.test(why) || (words(why) < 3 && !EVENT.test(why))) throw new Error(`${where}: the reason for ${at} ("${why}") does not say what was checked. Name the check and what it showed (three words or more, or the edit event it is: cut, flash, fade, title; "noise" or "threshold edge" is never a reason: a jitter is fixed, not listed).`);
  if (e.to < e.from) throw new Error(`${where}: ${at} ends before it starts.`);
  return { from: e.from, to: e.to, why };
}

function readWhyTxt(file) {
  const out = [];
  for (const [i, line] of fs.readFileSync(file, 'utf8').split(/\r?\n/).entries()) {
    const l = line.trim(); if (!l || l.startsWith('#')) continue;
    const m = l.match(/^(\S+)\s+(.*)$/), s = m && span(m[1]);
    if (!s) throw new Error(`${path.basename(file)} line ${i + 1}: "${l}" does not start with a time ("12.3 why" or "45.1-45.6 why").`);
    out.push(needWhy({ ...s, why: m[2] }, `${path.basename(file)} line ${i + 1}`));
  }
  return out;
}

// spec: inline text, a file path, or nothing. Returns [{ from, to, why }]; throws a plain-English Error on a missing reason.
export function readPlanned(spec) {
  if (spec === undefined || spec === null || spec === true || String(spec).trim() === '') return [];
  spec = String(spec);
  if (/\.(json|txt)$/i.test(spec) || fs.existsSync(spec)) {
    if (!fs.existsSync(spec)) throw new Error(`No planned list at ${spec}.`);
    const name = path.basename(spec);
    if (/\.txt$/i.test(spec)) return readWhyTxt(spec);
    let data; try { data = JSON.parse(fs.readFileSync(spec, 'utf8')); } catch (e) { throw new Error(`${name} is not valid JSON: ${e.message}`); }
    if (!Array.isArray(data)) throw new Error(`${name} must be a list.`);
    if (data.every(x => typeof x === 'number')) {
      const wf = spec.replace(/\.json$/i, '.why.txt');
      if (!data.length) return [];
      if (!fs.existsSync(wf)) throw new Error(`${name} lists bare times with no reasons. Give each a reason ({ "t": 12.3, "why": "what was checked" }) or write ${path.basename(wf)} beside it with one "t why" or "a-b why" line per window (a bare time is refused).`);
      const why = readWhyTxt(wf), loose = data.filter(t => !why.some(w => t >= w.from - 0.051 && t <= w.to + 0.051));
      if (loose.length) throw new Error(`${name}: ${loose.length} time(s) have no line in ${path.basename(wf)}: ${loose.slice(0, 8).join(', ')}${loose.length > 8 ? ' ...' : ''}. Add what was checked for each, or take them out.`);
      return data.map(t => ({ from: t, to: t, why: why.find(w => t >= w.from - 0.051 && t <= w.to + 0.051).why }));
    }
    return data.map((x, i) => {
      const where = `${name} entry ${i + 1}`;
      if (typeof x === 'number') return needWhy({ from: x, to: x }, where);
      if (Array.isArray(x)) { const s = span(x[0]); if (!s) throw new Error(`${where}: [time, "why"] expected.`); return needWhy({ ...s, why: x[1] }, where); }
      if (x && typeof x === 'object') {
        const a = num(x.t ?? x.at ?? x.from), b = num(x.to ?? x.t ?? x.at ?? x.from);
        if (a === null || b === null) throw new Error(`${where}: needs "t" (or "from" and "to") in seconds.`);
        return needWhy({ from: a, to: b, why: x.why ?? x.checked ?? x.note }, where);
      }
      throw new Error(`${where}: not a time.`);
    });
  }
  // inline: entries split on ";" or on a "," that starts a new "t=" entry, so a reason may hold commas
  return spec.split(/;|,(?=\s*\d+(?:\.\d+)?(?:\s*-\s*\d+(?:\.\d+)?)?\s*(?:=|$|,))/).map(x => x.trim()).filter(Boolean).map(x => {
    const m = x.match(/^([\d.\s-]+?)\s*(?:=\s*(.*))?$/), s = m && span(m[1]);
    if (!s) throw new Error(`--planned: "${x}" is not "seconds=what was checked".`);
    return needWhy({ ...s, why: m[2] }, '--planned');
  });
}

// the entry that covers a flag from a to b (seconds), within tol; or null
export const plannedFor = (list, a, b = a, tol = 0.15) => list.find(p => p.to >= a - tol && p.from <= b + tol) || null;

// for command-line tools: read or say what is wrong and stop (exit 1, no stack)
export function plannedOrExit(spec) {
  try { return readPlanned(spec); } catch (e) { console.error(e.message); process.exit(1); }
}

function selfTest() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'planned test ')), w = (f, s) => { fs.writeFileSync(path.join(d, f), typeof s === 'string' ? s : JSON.stringify(s)); return path.join(d, f); };
  const bad = [], t = (name, got, want) => { if (got !== want) bad.push(`${name}: got ${got}, want ${want}`); };
  const refuses = (name, spec, re) => { let m = ''; try { readPlanned(spec); } catch (e) { m = e.message; } t(name, re.test(m), true); };
  try {
    refuses('a bare inline time is refused', '12.3', /no reason/);
    refuses('a bare inline list is refused', '12.3,45.1', /no reason/);
    refuses('"noise" is not a reason', '12.3=noise', /does not say what was checked/);
    refuses('"threshold edge" is not a reason', '12.3=threshold edge', /does not say what was checked/);
    refuses('"looks fine" is not a reason', '12.3=looks fine', /does not say/);
    refuses('two vague words are too few', '12.3=probably ok', /does not say/);
    t('a scene event is its own reason', readPlanned('4.2=cut').length, 1);
    const il = readPlanned('12.3=strike flash, frame strip checked; 45.1-45.6=lamp dissolve, camera holds, 70=title fade checked frame by frame');
    t('inline entries with commas in reasons', il.length, 3); t('an inline window', il[1].to, 45.6);
    t('a flag inside a window is planned', !!plannedFor(il, 45.3), true); t('a flag outside is not', plannedFor(il, 50), null);
    refuses('a JSON of bare numbers with no why.txt is refused', w('a.json', [1, 2]), /bare times/);
    w('b.json', [-0.1, 1, 1.1, 1.2, 5]); w('b.why.txt', '-0.10-0.10 cut\n1.00-1.20 hit shake from the scene camera file\n');
    refuses('a number the why.txt does not cover is refused', path.join(d, 'b.json'), /have no line.*5/);
    w('c.json', [1, 1.1, 1.2, 5]); w('c.why.txt', '1.00-1.20 hit shake from the scene camera file\n5 end card still, grain held, checked by eye\n');
    t('numbers covered by a why.txt are read', readPlanned(path.join(d, 'c.json')).length, 4);
    t('objects and pairs are read', readPlanned(w('d.json', [{ t: 3, why: 'title fade, strip checked' }, [7.5, 'lightning flash on strike word'], { from: 9, to: 9.5, why: 'light change, camera holds still' }])).length, 3);
    refuses('an object with no why is refused', w('e.json', [{ t: 3 }]), /no reason/);
    t('a txt list is read', readPlanned(w('f.txt', '# planned\n2.5 checker misread: source clean, drift 0.04 px a frame\n')).length, 1);
    refuses('a missing file is refused', path.join(d, 'nope.json'), /No planned list/);
    t('nothing is an empty list', readPlanned(undefined).length, 0);
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
  if (bad.length) { console.log('planned self-test: FAILED\n' + bad.join('\n')); process.exit(2); }
  console.log('planned self-test: ok (bare times refused, vague reasons refused, inline, JSON, why.txt, txt)');
}

const main = !!process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b); } catch { return path.resolve(a) === b; } })(process.argv[1], fileURLToPath(import.meta.url));
if (main) {
  const [cmd, spec] = process.argv.slice(2);
  if (cmd === 'test') selfTest();
  else if (cmd === 'check' && spec) { const l = plannedOrExit(spec); for (const p of l) console.log(`${p.from === p.to ? p.from : p.from + '-' + p.to} s  ${p.why}`); console.log(`${l.length} planned moment(s), each with what was checked.`); }
  else { console.log('node scripts/planned.mjs check <planned.json|planned.txt|"12.3=what was checked">   |   node scripts/planned.mjs test'); process.exit(1); }
}
