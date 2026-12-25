// Character sheets, required: one sheet for every main character, every side character and every model (a prop, vehicle, creature
// or building) that appears in more than one shot. Each has a fixed name and ID that the script (WHO:), the storyboard and the pins
// (Cast:) use, so every shot points at the same sheet and the same pictures. This is what keeps a face, a coat or a car the same.
//   node scripts/cast.mjs new <project> "Mara Vell" --role main|side|model [--id M1]   write cast/<id>-<name>.md and its picture folder
//   node scripts/cast.mjs scan <project> [--write]   names used in script.txt (WHO:) and pins.md (Cast:), how many shots each is in,
//                                                    and which have no sheet; --write makes the missing sheets as blanks to fill
//   node scripts/cast.mjs check <project>            refuses (exit 2): a name used in the script or pins with no sheet, a sheet with
//                                                    blanks, a missing picture for its role, two sheets with one ID, an ID not used
// Pictures, in cast/<id>-<name>/: main: sheet (close-up, front, back on grey), face (three-quarter and profile), expressions
//   (unless the Expressions line says none), mouths (a voiced character); side: sheet, expressions; model: sheet, states;
//   place: wide, reverse, details. A sheet on white is refused: white kills the light (guides/characters.md, "The sheet rules").
//   Older projects' front.png and three-quarter.png still count for sheet and face.
// The sheet's Look line is pasted word for word into every prompt the character is in (guides/characters.md).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

// the four corners of a sheet, 4 px each, averaged; near white (every channel over 225) means a white background
function whiteCorners(pic) {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', pic, '-vf', 'scale=64:64,format=rgb24', '-frames:v', '1', '-f', 'rawvideo', '-'], { maxBuffer: 1 << 20 });
  if (r.error || r.status || !r.stdout || r.stdout.length < 64 * 64 * 3) return false;   // no ffmpeg or an unreadable file: not judged here
  const px = (x, y) => [0, 1, 2].map(c => r.stdout[(y * 64 + x) * 3 + c]);
  let n = 0, sum = [0, 0, 0];
  for (const [cx, cy] of [[0, 0], [60, 0], [0, 60], [60, 60]]) for (let y = cy; y < cy + 4; y++) for (let x = cx; x < cx + 4; x++) { px(x, y).forEach((v, c) => sum[c] += v); n++; }
  return sum.every(v => v / n > 225);
}

const [cmd, proj, ...rest] = process.argv.slice(2);
const opt = k => { const i = rest.indexOf('--' + k); return i >= 0 ? rest[i + 1] : undefined; };
const usage = 'node scripts/cast.mjs new <project> "Name" --role main|side|model [--id M1] | scan <project> [--write] | check <project>';
if (!cmd || !proj) { console.log(usage); process.exit(1); }
const dir = path.join(proj, 'cast');
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const PICS = { main: ['sheet', 'face', 'expressions', 'mouths'], side: ['sheet', 'expressions'], model: ['sheet', 'states'], place: ['wide', 'reverse', 'details'] };
const ALSO = { sheet: ['front'], face: ['three-quarter', 'profile'] };   // older projects' names
const SHEETS = { sheet: 'three panels side by side: a close-up of the face, the full body from the front, the full body from the back', face: 'two panels: the face at three-quarter and in profile', wide: 'the whole place, two walls in view, plain light', reverse: 'the place from the opposite side', details: 'the fixtures, the window and where each prop lives' };
const FIELDS = {
  main: ['Name', 'ID', 'Role', 'Also called', 'Look', 'Build and height', 'Face', 'Hair', 'Colours', 'Outfit', 'Carries', 'Walk', 'Idle', 'Expressions', 'Mouth shapes', 'Voice', 'Never changes'],
  side: ['Name', 'ID', 'Role', 'Also called', 'Look', 'Build and height', 'Face', 'Hair', 'Colours', 'Outfit', 'Walk', 'Expressions', 'Never changes'],
  model: ['Name', 'ID', 'Role', 'Also called', 'Look', 'Size', 'Colours and materials', 'Moving parts', 'States', 'Never changes'],
  place: ['Name', 'ID', 'Role', 'Also called', 'Look', 'Walls and floor', 'Fixtures', 'Window and light', 'Props and their homes', 'Never changes'],
};
const HINT = {
  'Also called': 'other names the script uses for them, comma separated, or none', Look: 'ONE fixed paragraph pasted word for word into every prompt',
  'Build and height': 'in heads tall, and next to the others (a head taller than Tom)', Face: 'shape, eyes, brows, nose, mouth, one detail that never changes',
  Colours: 'hex codes: skin, hair, each piece of clothing', Outfit: 'every piece; changes only with a Note in continuity.md', Walk: 'how they move: stride, speed, arms, weight',
  Idle: 'what they do standing still (fidget, sway, blink rate)', Expressions: 'the set the film needs, each drawn on the expressions sheet', 'Mouth shapes': 'the shapes for lip sync: rest, A, E, O, M-B-P, F-V, L, U (none if they never speak)',
  Voice: 'voice tool and voice ID, or none', 'Never changes': 'what must be identical in every shot', Size: 'real size and next to the cast', 'Walls and floor': 'materials and colours', Fixtures: 'what is fixed in place and where', 'Window and light': 'where the light comes from, its colour, the time of day', 'Props and their homes': 'each prop and where it lives when not in use', States: 'every state it is seen in (closed, open, broken, lit)', 'Moving parts': 'what moves and how',
};
const sheets = () => fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith('.md')).map(f => {
  const t = fs.readFileSync(path.join(dir, f), 'utf8'); const v = {};
  for (const m of t.matchAll(/^- \*\*([^*]+)\*\*:\s*(.*)$/gm)) v[m[1].trim()] = m[2].trim();
  return { file: f, folder: path.join(dir, f.replace(/\.md$/, '')), v };
}) : [];
const blank = s => !s || /^\[|^_+$|^TODO/i.test(s);
function uses() {   // name -> shots it is in, from the script's WHO: lines and the pins' Cast: lines
  const u = new Map(); const addUse = (n, where) => { n = n.replace(/@.*$/, '').replace(/\(.*?\)/g, '').trim(); if (!n || /^(none|nobody|-)$/i.test(n)) return; if (!u.has(n)) u.set(n, new Set()); u.get(n).add(where); };
  const sf = path.join(proj, 'script.txt');
  if (fs.existsSync(sf)) { let shot = 0; for (const line of fs.readFileSync(sf, 'utf8').split(/\r?\n/)) { if (/^\s*\[/.test(line)) shot++; const m = line.match(/\bWHO:\s*([^]*?)(?=\b[A-Z]{2,5}:|$)/); if (m) m[1].split(/,|\band\b/).forEach(n => addUse(n, 'shot ' + shot)); } }
  const pf = path.join(proj, 'pins.md');
  if (fs.existsSync(pf)) { let shot = ''; for (const line of fs.readFileSync(pf, 'utf8').split(/\r?\n/)) { const h = line.match(/^## Shot (\S+)/); if (h) shot = h[1]; const m = line.match(/^- \*\*Cast\*\*:\s*(.*)$/); if (m) m[1].split(/;/).forEach(n => addUse(n, 'shot ' + (+shot || shot))); } }
  return u;
}
const find = (S, n) => S.find(s => [s.v.Name, ...(s.v['Also called'] || '').split(',')].map(x => (x || '').trim().toLowerCase()).filter(Boolean).includes(n.toLowerCase()) || s.v.ID?.toLowerCase() === n.toLowerCase());

function write(name, role, id) {
  fs.mkdirSync(dir, { recursive: true });
  const base = `${id}-${slug(name)}`, f = path.join(dir, base + '.md');
  if (fs.existsSync(f)) { console.log('Already there: ' + f); return; }
  fs.mkdirSync(path.join(dir, base), { recursive: true });
  const lines = FIELDS[role].map(k => `- **${k}**: ${k === 'Name' ? name : k === 'ID' ? id : k === 'Role' ? role : `[${HINT[k] || 'fill in'}]`}`);
  fs.writeFileSync(f, `# ${name} (${id}, ${role})\n\nUse the name "${name}" or the ID ${id} in WHO: lines, in the storyboard and in every pin's Cast: line.\n\n${lines.join('\n')}\n\n## Pictures (in ${base}/)\n\n${PICS[role].map(p => `- ${p}.png${SHEETS[p] ? ': ' + SHEETS[p] : ''}`).join('\n')}\n\nDraw them from one reference, same style and light, on flat mid-grey (or muted blue, green or purple), never white: white kills the light. Name the lens, the light, the film stock, digital or film, and the aspect ratio in every prompt. Show them to the maker first.\n`);
  console.log(`Wrote ${f} and the folder ${base}/ for: ${PICS[role].join(', ')}.`);
}

if (cmd === 'new') {
  const name = rest.find(a => !a.startsWith('--') && rest[rest.indexOf(a) - 1] !== '--role' && rest[rest.indexOf(a) - 1] !== '--id');
  const role = opt('role') || 'main'; if (!PICS[role] || !name) { console.log(usage); process.exit(1); }
  if (role === 'place' && !opt('id')) { write(name, role, `L${sheets().filter(s => s.v.Role === 'place').length + 1}`); process.exit(0); }
  const n = sheets().filter(s => s.v.Role === role).length + 1;
  write(name, role, opt('id') || `${{ main: 'M', side: 'S', model: 'P' }[role]}${n}`);
} else if (cmd === 'scan') {
  const S = sheets(), u = uses();
  if (!u.size) { console.log('No names found: write WHO: lines in script.txt, or Cast: lines in pins.md.'); process.exit(0); }
  let made = 0;
  for (const [n, where] of [...u].sort((a, b) => b[1].size - a[1].size)) {
    const s = find(S, n);
    console.log(`${s ? 'sheet ' + s.v.ID : where.size > 1 ? 'NEEDS A SHEET' : 'one shot only'}  ${n}  (${where.size} shot${where.size > 1 ? 's' : ''})`);
    if (!s && rest.includes('--write')) { write(n, where.size >= Math.max(3, u.size > 2 ? 3 : 2) ? 'main' : 'side', `${where.size >= 3 ? 'M' : 'S'}${sheets().length + 1}`); made++; }
  }
  if (made) console.log(`Wrote ${made} blank sheet(s). Set the role (models: --role model) and fill every line.`);
} else if (cmd === 'check') {
  const S = sheets(), u = uses(), bad = [];
  const ids = new Map(); S.forEach(s => { const id = s.v.ID; if (!id) bad.push(`${s.file}: no ID`); else if (ids.has(id)) bad.push(`${s.file}: ID ${id} is also ${ids.get(id)}`); else ids.set(id, s.file); });
  for (const s of S) {
    const role = s.v.Role; if (!PICS[role]) { bad.push(`${s.file}: Role must be main, side, model or place`); continue; }
    for (const k of FIELDS[role]) if (blank(s.v[k])) bad.push(`${s.file}: ${k} is blank`);
    for (const p of PICS[role]) {
      if (p === 'mouths' && /^none/i.test(s.v['Mouth shapes'] || '')) continue;
      if (p === 'expressions' && /^none/i.test(s.v.Expressions || '')) continue;
      const pic = [p, ...(ALSO[p] || [])].flatMap(n => ['png', 'jpg', 'jpeg', 'webp'].map(e => path.join(s.folder, `${n}.${e}`))).find(x => fs.existsSync(x));
      if (!pic) { bad.push(`${s.file}: no ${p} picture in ${path.basename(s.folder)}/`); continue; }
      if ((p === 'sheet' || p === 'face') && whiteCorners(pic)) bad.push(`${s.file}: ${path.basename(pic)} is on white; redraw it on flat mid-grey (white kills the light)`);
    }
  }
  for (const [n, where] of u) if (!find(S, n)) bad.push(`"${n}" is used (${[...where].slice(0, 3).join(', ')}) but has no sheet${where.size > 1 ? ' and appears in more than one shot' : ''}: cast.mjs new ${proj} "${n}" --role ${where.size > 1 ? 'main' : 'side'}`);
  for (const s of S) if (u.size && s.v.Role !== 'place' && ![...u.keys()].some(n => find([s], n))) bad.push(`${s.file}: ${s.v.Name} is never used in the script or the pins (a name the script does not use breaks the link)`);
  console.log(`${S.length} sheet(s), ${u.size} name(s) used.`);
  if (bad.length) { bad.forEach(b => console.log('  - ' + b)); console.log('Not ready: every recurring character and model needs a full sheet and its pictures before the board is made.'); process.exit(2); }
  console.log('Every name has a full sheet and its pictures.');
} else { console.log(usage); process.exit(1); }
