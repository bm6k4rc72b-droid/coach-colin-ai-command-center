#!/usr/bin/env node
// Branching stories: a story with choices (a visual novel, a choice-card game, the dialogue of a story game) written as one
// plain text file, checked as a map before anyone plays it, then built into one playable page that play.mjs plays to every ending.
//   node scripts/branch.mjs check <story.md | project>      every fault in the map: a choice that leads nowhere, a passage nothing
//        leads to, a dead end that is not an ending, a loop with no way out, a name used twice. Exit 1 while there is one
//   node scripts/branch.mjs build <project> [--bg "#14131f" --ink "#f3efe6" --accent "#f2b134"] [--force]
//        checks game/story.md, then writes game/index.html (keys 1 to 9 pick a choice, buttons a thumb can hit, nothing loaded
//        from outside) and game/brief.md with one line per ending and its shortest key path. Then: node scripts/play.mjs test <project>
//   node scripts/branch.mjs export <story.md | project> --to ink|yarn [--out file]
//        the same checked story as an Ink or Yarn Spinner file, for a Godot, Unity or Unreal dialogue plug-in to read
// The story file:   # Title            the first heading is the title
//                   :: start           a passage; the first one is where the story opens
//                   IMG: art/gate.png  optional picture for the passage, a file beside the page
//                   Any lines of text.
//                   * Knock -> hall    a choice and the passage it leads to (up to 9)
//                   END: The lamp is lit        an ending, named; a passage has choices or an ending, never both
// Built from (ideas only, our own code): yhdgms1/novely (ISC), monologue-tool/monologue (MIT), Sisyphe42/ReignsAgent (MIT):
// a branching story as data, walked and tested before it is played.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const NAME = /^[\w-]+$/;
// the story file as data: { title, passages: [{ name, img, text: [paragraphs], choices: [{ text, to }], end, line }] }
export function parse(text) {
  const story = { title: '', passages: [] }; let p = null, para = [];
  const flush = () => { if (p && para.length) p.text.push(para.join(' ')); para = [] };
  String(text).split(/\r?\n/).forEach((raw, i) => {
    const l = raw.trim(); let m;
    if (!p && !story.title && (m = /^#\s+(.+)$/.exec(l))) { story.title = m[1].trim(); return }
    if ((m = /^::\s*(.*)$/.exec(l))) { flush(); p = { name: m[1].trim(), img: '', text: [], choices: [], end: '', ends: 0, line: i + 1 }; story.passages.push(p); return }
    if (!p) return;
    if ((m = /^IMG:\s*(.+)$/.exec(l))) p.img = m[1].trim();
    else if ((m = /^END:\s*(.*)$/.exec(l))) { flush(); p.end = m[1].trim(); p.ends++ }
    else if ((m = /^\*\s*(.*?)\s*->\s*(.*)$/.exec(l))) { flush(); p.choices.push({ text: m[1].trim(), to: m[2].trim() }) }
    else if (!l) flush(); else para.push(l);
  });
  flush(); return story;
}

// every passage an ending can be reached from (walking the choices backwards from the endings)
function reachesEnd(story) {
  const by = new Map(story.passages.map(p => [p.name, p])), good = new Set(story.passages.filter(p => p.ends).map(p => p.name));
  for (let grew = true; grew;) { grew = false; for (const p of story.passages) if (!good.has(p.name) && p.choices.some(c => good.has(c.to) && by.has(c.to))) { good.add(p.name); grew = true } }
  return good;
}
// the shortest row of choices from the opening to every passage: Map name -> [choice numbers]
function ways(story) {
  const by = new Map(story.passages.map(p => [p.name, p])), way = new Map(), first = story.passages[0]; if (!first) return way;
  way.set(first.name, []); const q = [first];
  while (q.length) { const p = q.shift(); p.choices.forEach((c, i) => { if (by.has(c.to) && !way.has(c.to)) { way.set(c.to, [...way.get(p.name), i + 1]); q.push(by.get(c.to)) } }) }
  return way;
}

// every fault in the map, as plain lines; an empty list is a story that can be played to every ending
export function check(story) {
  const bad = [], P = story.passages, names = P.map(p => p.name);
  if (!P.length) return ['the story has no passage: start one with a line like ":: start"'];
  if (!story.title) bad.push('the story has no title: make the first line "# Its title"');
  for (const n of new Set(names.filter((n, i) => names.indexOf(n) !== i))) bad.push('"' + n + '" is used for two passages: every passage needs its own name');
  { const seen = new Map(); for (const n of new Set(names)) { const k = n.replace(/-/g, '_'); if (seen.has(k)) bad.push('"' + seen.get(k) + '" and "' + n + '" become one name (' + k + ') in the Ink and Yarn files, which write - as _: rename one'); else seen.set(k, n) } }
  const way = ways(story), out = reachesEnd(story), ends = P.filter(p => p.ends).map(p => p.end);
  for (const p of P) {
    const at = '"' + p.name + '"';
    if (!NAME.test(p.name)) bad.push(at + ' (line ' + p.line + '): a passage name is one word of letters, digits, _ or -');
    if (!p.text.length) bad.push(at + ' has no text: the player would see an empty page');
    if (p.ends > 1) bad.push(at + ' has two END lines: one ending per passage');
    if (p.ends && !p.end) bad.push(at + ' has an ending with no name: write END: and what happened');
    if (/[|"]/.test(p.end)) bad.push('the ending of ' + at + ' has a | or a " in its name, which the playtest cannot read');
    if (p.ends && p.choices.length) bad.push(at + ' has an ending and choices: a passage ends the story or goes on, never both');
    if (!p.ends && !p.choices.length) bad.push(at + ' is a dead end: give it a choice, or END: and the name of the ending');
    if (p.choices.length > 9) bad.push(at + ' has ' + p.choices.length + ' choices: the keys 1 to 9 pick them, so 9 at most (2 to 4 read best)');
    if (/^(https?:)?\/\//i.test(p.img)) bad.push('the picture of ' + at + ' is loaded from outside: keep it as a file beside the page');
    for (const c of p.choices) {
      if (!c.text) bad.push('a choice in ' + at + ' has no words');
      if (!names.includes(c.to)) bad.push('the choice "' + c.text + '" in ' + at + ' leads to "' + c.to + '", which is not a passage');
    }
    if (!way.has(p.name)) bad.push('nothing leads to ' + at + ': no row of choices from "' + P[0].name + '" gets there');
    else if (p.choices.length && p.choices.every(c => names.includes(c.to)) && !out.has(p.name)) bad.push('there is no way out of ' + at + ': no choice from it ever reaches an ending');
  }
  for (const e of new Set(ends.filter((e, i) => e && ends.indexOf(e) !== i))) bad.push('two endings are both called "' + e + '": the playtest could not tell them apart');
  return [...new Set(bad)];
}

// the brief play.mjs test plays: one line per ending with its shortest key path, and one that a choice moves the story on
export function brief(story) {
  const way = ways(story), first = story.passages[0], last = first.choices.length;
  const L = ['# Game brief: ' + story.title, '', 'Genre: branching story', 'Goal: reach an ending', 'Controls: the keys 1 to 9 or a tap pick a choice; Enter starts again at an ending', 'Losing: none; every ending is an ending', '',
    MARK, ''];
  if (last) L.push('- [ ] A choice moves the story on | keys: ' + last + ' | expect: s.at === ' + JSON.stringify(first.choices[last - 1].to) + ' && s.steps === 1');
  for (const p of story.passages) if (p.ends) L.push('- [ ] The ending "' + p.end + '" can be reached | keys: ' + way.get(p.name).join(', ') + ' | expect: s.ended && s.ending === ' + JSON.stringify(p.end));
  return L.join('\n') + '\n';
}
// the brief of a rebuilt story: nothing the maker or the last playtest put there is lost. The lines that still exist keep their
// mark, the maker's own lines and head stay as written, and an ending the new story no longer has stays if it was ever played
// (ticked or broken), so play.mjs test marks it WORSE until the maker deletes that line. -> { text, lost: [what] }
export function rebrief(old, story) {
  const mine = l => { const m = /^- \[([ x!])\]\s+(.*)$/.exec(l); if (!m) return null; const what = m[2].split(' | ')[0].trim(); return /^The ending ".*" can be reached$/.test(what) || what === 'A choice moves the story on' ? { mark: m[1], what } : null };
  const fresh = brief(story).split('\n'), cut = fresh.indexOf(MARK), O = String(old).replace(/\r\n/g, '\n').split('\n'), at = O.findIndex(l => l.includes(MARK));
  const was = new Map(), seen = new Set(), stale = [], rest = [];
  for (const l of O.slice(at + 1)) { const g = mine(l); if (g && !was.has(g.what)) was.set(g.what, { ...g, line: l }); else if (!g) rest.push(l) }
  const made = fresh.slice(cut + 1).filter(l => l.trim()).map(l => { const g = mine(l), w = g && was.get(g.what); if (g) seen.add(g.what); return w ? l.replace(/^- \[ \]/, '- [' + w.mark + ']') : l });
  for (const w of was.values()) if (!seen.has(w.what) && w.mark !== ' ') stale.push(w);
  while (rest.length && !rest[0].trim()) rest.shift(); while (rest.length && !rest[rest.length - 1].trim()) rest.pop();
  const head = O.slice(0, at); if (/^# Game brief:/.test(head[0] || '')) head[0] = fresh[0];
  return { text: [...head, O[at], '', ...made, ...stale.map(w => w.line), ...rest].join('\n') + '\n', lost: stale.map(w => w.what) };
}
const MARK = '<!-- written by branch.mjs from game/story.md: rebuilt with the story, so add your own lines below the last one -->';

// the playable page: one file, no outside loads, the play.mjs contract (window.play.state, window.film.ready)
export function page(story, look = {}) {
  const col = (v, d) => /^#[0-9a-f]{3,8}$/i.test(String(v || '')) ? v : d, bg = col(look.bg, '#14131f'), fg = col(look.ink, '#f3efe6'), ac = col(look.accent, '#f2b134');
  const data = JSON.stringify({ title: story.title, first: story.passages[0].name, p: Object.fromEntries(story.passages.map(p => [p.name, { img: p.img, text: p.text, choices: p.choices, end: p.ends ? p.end : null }])) }).replace(/</g, '\\u003c');
  const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  return '<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(story.title) + '</title>\n<style>\n' +
    'html,body{margin:0;background:' + bg + ';color:' + fg + ';font:19px/1.55 Georgia,"Times New Roman",serif}\n' +
    'main{max-width:640px;margin:0 auto;padding:24px 20px 48px;box-sizing:border-box}\nh1{font-size:15px;letter-spacing:.12em;text-transform:uppercase;color:' + ac + ';margin:0 0 20px;font-weight:normal}\n' +
    'img{display:block;width:100%;max-height:46vh;object-fit:cover;margin:0 0 20px}\np{margin:0 0 16px}\n' +
    'button{display:block;width:100%;min-height:56px;margin:12px 0 0;padding:12px 16px;box-sizing:border-box;text-align:left;font:inherit;color:' + fg + ';background:transparent;border:1px solid ' + ac + ';cursor:pointer}\n' +
    'button:hover,button:focus{background:' + ac + ';color:' + bg + ';outline:none}\nb.n{color:' + ac + ';margin-right:10px;font-weight:normal}\nbutton:hover b.n,button:focus b.n{color:' + bg + '}\n.end{margin:28px 0 8px;color:' + ac + '}\n' +
    '</style></head><body><main id="m"></main>\n<script>\nconst S=' + data + ';\nconst s={at:S.first,steps:0,ended:false,ending:null,path:[]};\n' +
    'const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!==undefined)e.textContent=x;return e};\n' +
    'function go(i){const p=S.p[s.at];if(s.ended||!p.choices[i])return;s.path.push(i+1);s.at=p.choices[i].to;s.steps++;draw()}\n' +
    'function again(){s.at=S.first;s.steps=0;s.ended=false;s.ending=null;s.path=[];draw()}\n' +
    'function draw(){const p=S.p[s.at],m=document.getElementById("m");m.textContent="";m.append(el("h1","",S.title));\n' +
    ' if(p.img){const i=el("img");i.alt="";i.onerror=()=>i.remove();i.src=p.img;m.append(i)}\n for(const t of p.text)m.append(el("p","",t));\n' +
    ' if(p.end!==null){s.ended=true;s.ending=p.end;m.append(el("p","end",p.end));const b=el("button","","Start again");b.onclick=again;m.append(b)}\n' +
    ' else p.choices.forEach((c,i)=>{const b=el("button");b.append(el("b","n",String(i+1)),c.text);b.onclick=()=>go(i);m.append(b)});\n window.scrollTo(0,0)}\n' +
    'document.addEventListener("keydown",e=>{if(/^[1-9]$/.test(e.key))go(+e.key-1);else if(e.key==="Enter"&&s.ended)again()});\n' +
    'window.play={state:()=>({at:s.at,steps:s.steps,ended:s.ended,ending:s.ending,path:s.path.join(",")})};window.film={ready:Promise.resolve()};draw();\n</script></body></html>\n';
}

// the same story for a game engine's dialogue plug-in
const knot = n => n.replace(/-/g, '_');
export function ink(story) {
  return '// ' + story.title + ' (written by branch.mjs from the checked story; + keeps a choice open when a loop comes back to it)\n-> ' + knot(story.passages[0].name) + '\n' +
    story.passages.map(p => '\n=== ' + knot(p.name) + ' ===\n' + p.text.join('\n') + '\n' + (p.ends ? '// ending: ' + p.end + '\n-> END\n' : p.choices.map(c => '+ [' + c.text + '] -> ' + knot(c.to) + '\n').join(''))).join('');
}
export function yarn(story) {
  return story.passages.map(p => 'title: ' + knot(p.name) + '\n---\n' + p.text.join('\n') + '\n' + (p.ends ? '// ending: ' + p.end + '\n' : p.choices.map(c => '-> ' + c.text + '\n    <<jump ' + knot(c.to) + '>>\n').join('')) + '===\n').join('');
}

const GOOD = `# The lamp at the gate

:: start
IMG: art/gate.png
Rain. The gate lamp is out, and someone is knocking.
* Open the gate -> hall
* Light the lamp first -> lamp

:: lamp
The wick takes. A face shows in the glass: your own, older.
* Open the gate -> hall
* Wait -> wait

:: wait
The knocking stops.
END: Nobody came in

:: hall
She shakes the rain off and hands you a second lantern.
END: The lamp is lit
`;

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const a = process.argv.slice(2), o = {}, pos = [];
  for (let i = 0; i < a.length; i++) if (a[i].startsWith('--')) o[a[i].slice(2)] = a[i + 1] === undefined || a[i + 1].startsWith('--') ? true : a[++i]; else pos.push(a[i]);
  if (pos[0] === 'test') {
    let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.error('FAIL ' + t) } }, faults = t => check(parse(t));
    const g = parse(GOOD);
    ok(g.title === 'The lamp at the gate' && g.passages.length === 4 && g.passages[0].name === 'start' && g.passages[0].img === 'art/gate.png' && g.passages[0].choices[1].to === 'lamp' && g.passages[3].end === 'The lamp is lit', 'the story file is read: title, passages, picture, choices, endings');
    ok(check(g).length === 0, 'a sound story passes untouched: ' + check(g).join(' | '));
    // one planted fault each
    ok(faults(GOOD.replace('-> wait', '-> cellar')).some(x => /"Wait" in "lamp" leads to "cellar", which is not a passage/.test(x)), 'a choice that leads nowhere is named with its passage');
    ok(faults(GOOD.replace('-> wait', '-> cellar')).some(x => /nothing leads to "wait"/.test(x)), 'a passage nothing leads to is named');
    ok(faults(GOOD.replace('END: Nobody came in', '')).some(x => /"wait" is a dead end/.test(x)), 'a dead end that is not an ending is named');
    ok(faults(GOOD.replace('END: Nobody came in', '* Keep waiting -> wait')).some(x => /no way out of "wait"/.test(x)), 'a loop with no way to an ending is named');
    ok(faults(GOOD.replace(':: hall', ':: lamp')).some(x => /"lamp" is used for two passages/.test(x)), 'a name used twice is named');
    ok(faults(GOOD.replace('END: The lamp is lit', 'END: The lamp is lit\n* Go back -> start')).some(x => /"hall" has an ending and choices/.test(x)), 'an ending that also has choices is named');
    ok(faults(GOOD.replace('END: Nobody came in', 'END: The lamp is lit')).some(x => /two endings are both called "The lamp is lit"/.test(x)), 'two endings with one name are named (the playtest could not tell them apart)');
    ok(faults(GOOD.replace('IMG: art/gate.png', 'IMG: https://example.com/gate.png')).some(x => /picture of "start" is loaded from outside/.test(x)) && faults(GOOD.replace('IMG: art/gate.png', 'IMG: //example.com/gate.png')).some(x => /loaded from outside/.test(x)), 'a picture loaded from outside is named');
    ok(faults(GOOD.replace(/\bwait\b/g, 'the-lamp').replace(/:: lamp|-> lamp/g, m => m.replace('lamp', 'the_lamp'))).some(x => /"the_lamp" and "the-lamp" become one name \(the_lamp\) in the Ink and Yarn files/.test(x)), 'two passages whose names differ only by - and _ are named (one knot name in the exports): ' + faults(GOOD.replace(/\bwait\b/g, 'the-lamp').replace(/:: lamp|-> lamp/g, m => m.replace('lamp', 'the_lamp'))).join(' | '));
    ok(faults('# Empty\n').some(x => /no passage/.test(x)), 'a file with no passage is refused');
    // the page and the brief
    const h = page(g, { accent: '#ff0000' }), b = brief(g);
    ok(/window\.play\s*=/.test(h) && /window\.film\s*=/.test(h) && h.includes('The wick takes') && h.includes('#ff0000') && !/https?:\/\//.test(h), 'the page holds the story, the play contract and the look, and loads nothing from outside');
    ok(b.includes('- [ ] The ending "The lamp is lit" can be reached | keys: 1 | expect: s.ended && s.ending === "The lamp is lit"') && b.includes('- [ ] The ending "Nobody came in" can be reached | keys: 2, 2 | expect: s.ended && s.ending === "Nobody came in"'), 'the brief has one line per ending with its shortest key path:\n' + b);
    ok(/keys: 2 \| expect: s\.at === "lamp" && s\.steps === 1/.test(b), 'the brief checks that a choice moves the story on');
    // the hand-off to a game engine
    ok(/=== lamp ===/.test(ink(g)) && /\+ \[Wait\] -> wait/.test(ink(g)) && /-> END/.test(ink(g)) && /^-> start/m.test(ink(g)), 'the Ink file has every knot, choice and ending');
    ok(/title: lamp\n---/.test(yarn(g)) && /-> Wait\n {4}<<jump wait>>/.test(yarn(g)) && yarn(g).trim().endsWith('==='), 'the Yarn file has every node, choice and jump');
    // the commands, on files with a space in the path
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'branch test ')), G = path.join(d, 'game'); fs.mkdirSync(G);
    const me = fileURLToPath(import.meta.url), sp = (await import('node:child_process')).spawnSync, run = (...x) => { const q = sp(process.execPath, [me, ...x], { encoding: 'utf8' }); return { s: q.status, t: q.stdout + q.stderr } };
    fs.writeFileSync(path.join(G, 'story.md'), GOOD.replace('-> wait', '-> cellar'));
    let r = run('build', d); ok(r.s === 1 && /cellar/.test(r.t) && !fs.existsSync(path.join(G, 'index.html')) && !/\n\s+at /.test(r.t), 'build refuses a story with a fault and writes no page: ' + r.t);
    fs.writeFileSync(path.join(G, 'story.md'), GOOD);
    r = run('build', d); ok(r.s === 0 && fs.existsSync(path.join(G, 'index.html')) && /can be reached/.test(fs.readFileSync(path.join(G, 'brief.md'), 'utf8')) && /play\.mjs test/.test(r.t), 'build writes the page and the brief and names the next step: ' + r.t);
    fs.writeFileSync(path.join(G, 'brief.md'), 'mine');
    r = run('build', d); ok(r.s === 0 && fs.readFileSync(path.join(G, 'brief.md'), 'utf8') === 'mine' && /brief\.md is kept/.test(r.t), 'a brief the maker already has is kept unless --force: ' + r.t);
    { // a rebuild keeps what the maker and the last playtest put in the brief (the fault: version 2 wiped the ticks, the maker's line and a lost ending)
      const V1 = '# The ferry\n:: dock\nThe horn sounds.\n* Board -> deck\n* Stay -> shore\n:: deck\nWind and salt.\n* Go below -> hold\n* Look up -> sky\n:: hold\nDark crates.\nEND: Found the cat\n:: sky\nClear night.\nEND: Saw the stars\n:: shore\nThe ferry leaves.\nEND: Left behind\n';
      const bf = path.join(G, 'brief.md'), mine = '- [x] The horn is heard | keys: 1 | expect: s.steps === 1', note = 'My note: the cat is grey.';
      fs.writeFileSync(path.join(G, 'story.md'), V1); r = run('build', d, '--force');
      fs.writeFileSync(bf, fs.readFileSync(bf, 'utf8').replace(/^- \[ \]/gm, '- [x]').replace('Genre: branching story', 'Genre: ferry mystery') + mine + '\n' + note + '\n'); // as after a playtest with all built, plus the maker's own lines
      fs.writeFileSync(path.join(G, 'story.md'), V1.replace('* Look up -> sky\n', '').replace(':: sky\nClear night.\nEND: Saw the stars\n', ''));
      r = run('build', d); const b2 = fs.readFileSync(bf, 'utf8');
      ok(r.s === 0 && b2.includes(mine) && b2.includes(note) && b2.includes('Genre: ferry mystery'), 'a rebuild keeps the lines the maker added to the brief: ' + r.t + b2);
      ok(/^- \[x\] The ending "Found the cat" can be reached \| keys: 1, 1 /m.test(b2) && /^- \[x\] The ending "Left behind"/m.test(b2) && /^- \[x\] A choice moves the story on/m.test(b2), 'a rebuild keeps the ticks of the lines that still exist:\n' + b2);
      ok(/^- \[x\] The ending "Saw the stars" can be reached \| keys: 1, 2 /m.test(b2) && /"Saw the stars"/.test(r.t) && /WORSE/.test(r.t), 'a ticked ending the new story no longer has stays in the brief and is named, so the playtest marks it worse: ' + r.t + b2);
      ok(b2.split('\n').filter(l => /Saw the stars/.test(l)).length === 1 && run('build', d).s === 0 && fs.readFileSync(bf, 'utf8') === b2, 'a second rebuild of the same story changes nothing in the brief');
      fs.writeFileSync(bf, b2.replace(/^- \[x\] (The ending "Left behind")/m, '- [ ] $1')); fs.writeFileSync(path.join(G, 'story.md'), V1.replace('* Stay -> shore\n', '').replace(':: shore\nThe ferry leaves.\nEND: Left behind\n', '').replace('* Look up -> sky\n', '').replace(':: sky\nClear night.\nEND: Saw the stars\n', ''));
      r = run('build', d); ok(r.s === 0 && !/Left behind/.test(fs.readFileSync(bf, 'utf8')) && /Saw the stars/.test(fs.readFileSync(bf, 'utf8')), 'an ending that was never played and is gone leaves the brief; a played one stays: ' + r.t);
      fs.writeFileSync(path.join(G, 'story.md'), GOOD); run('build', d, '--force');
    }
    r = run('check', path.join(G, 'story.md')); ok(r.s === 0 && /4 passages, 2 endings/.test(r.t), 'check counts a sound story: ' + r.t);
    r = run('export', d, '--to', 'ink'); ok(r.s === 0 && fs.existsSync(path.join(G, 'story.ink')), 'export writes the Ink file: ' + r.t);
    r = run('export', d, '--to', 'twine'); ok(r.s === 1 && /ink or yarn/.test(r.t), 'an unknown format is refused in plain words: ' + r.t);
    fs.rmSync(d, { recursive: true, force: true });
    console.log(bad ? `branch self-test: ${bad} failed` : 'branch self-test: ok'); process.exit(bad ? 1 : 0);
  }
  try {
    const [cmd, where] = pos; if (!['check', 'build', 'export'].includes(cmd) || !where || !fs.existsSync(where)) throw Error('node scripts/branch.mjs check <story.md | project> | build <project> [--bg --ink --accent] [--force] | export <story.md | project> --to ink|yarn [--out file]');
    const isDir = fs.statSync(where).isDirectory(), G = isDir ? path.join(where, 'game') : path.dirname(where), file = isDir ? path.join(G, 'story.md') : where;
    if (!fs.existsSync(file)) throw Error('no ' + file + ': write the story there first (the format is at the top of scripts/branch.mjs and in guides/game.md, "A story with choices")');
    if (cmd === 'build' && !isDir) throw Error('build takes the project folder: the story is its game/story.md and the page its game/index.html');
    const story = parse(fs.readFileSync(file, 'utf8')), bad = check(story);
    if (bad.length) { console.error(file + ': ' + bad.length + ' fault' + (bad.length === 1 ? '' : 's') + ' in the story map' + (cmd === 'build' ? ', so no page was written' : '') + ':\n' + bad.map(x => '  - ' + x).join('\n')); process.exit(1) }
    const endings = story.passages.filter(p => p.ends), w = ways(story), words = story.passages.map(p => p.text.join(' ').split(/\s+/).filter(Boolean).length);
    const sum = '"' + story.title + '": ' + story.passages.length + ' passages, ' + endings.length + ' ending' + (endings.length === 1 ? '' : 's') + ', ' + Math.min(...endings.map(p => w.get(p.name).length)) + ' to ' + Math.max(...endings.map(p => w.get(p.name).length)) + ' choices to an ending by the shortest way, ' + Math.max(...words) + ' words in the longest passage';
    if (cmd === 'check') { console.log(sum + '. No fault in the map: every passage can be reached and every one leads to an ending'); process.exit(0) }
    if (cmd === 'export') {
      if (o.to !== 'ink' && o.to !== 'yarn') throw Error('--to is ink or yarn');
      const outF = o.out && o.out !== true ? o.out : path.join(G, 'story.' + o.to); fs.writeFileSync(outF, o.to === 'ink' ? ink(story) : yarn(story));
      console.log('Wrote ' + outF + ' (' + sum + '). ' + (o.to === 'ink' ? 'Ink: open it in Inky or compile it with inklecate; godot-ink and the Unity and Unreal Ink plug-ins read the result' : 'Yarn Spinner reads it in Godot and Unity; its start node is "' + knot(story.passages[0].name) + '"') + '. Not yet tried in an engine here: play it there before building on it'); process.exit(0);
    }
    const B = path.join(G, 'brief.md'), old = fs.existsSync(B) && !o.force ? fs.readFileSync(B, 'utf8') : null, keep = old !== null && !old.includes(MARK), re = old !== null && !keep ? rebrief(old, story) : null;
    fs.writeFileSync(path.join(G, 'index.html'), page(story, o)); if (!keep) fs.writeFileSync(B, re ? re.text : brief(story));
    console.log('Wrote ' + path.join(G, 'index.html') + ' (' + sum + ').' + (keep ? ' ' + B + ' is kept as you wrote it (--force rewrites it): check it still has a line for every ending.' : ' ' + B + ' has a line for every ending' + (re ? ', with the ticks and your own lines kept' : '') + '.' + (re && re.lost.length ? ' The new story no longer has ' + re.lost.length + ' line' + (re.lost.length === 1 ? '' : 's') + ' that the playtest had played: ' + re.lost.join('; ') + '. ' + (re.lost.length === 1 ? 'It stays' : 'They stay') + ' in the brief, so the playtest marks ' + (re.lost.length === 1 ? 'it' : 'them') + ' WORSE: put it back in the story, or delete that line from the brief if you meant to cut it.' : '')) + ' Play it to every ending: node scripts/play.mjs test ' + where);
  } catch (e) { if (e?.code) throw e; throw Error(String(e?.message || e).trim().split(/\r?\n/).map(s => s.replace(/\.$/, '')).join('; ')) }
}
