// node find.mjs <words> [--section Games] [--limit 8]      search in plain words, misspelled is fine
// node find.mjs --list yes   or   --list Games             the sections, or one section's groups and styles
// node find.mjs --like warli      close neighbours         node find.mjs --surprise 5   styles from different sections
// node find.mjs --prompt <slug> --subject "..." [--shape 16:9] [--mix <slug>] [--short yes]
// node find.mjs --video <slug> --subject "..." [--seconds 30] [--shape 16:9] [--director nolan]
// node find.mjs --director list      node find.mjs --director nolan      directors who decide story, camera, cuts and sound
import './oops.js'; // plain-English errors
import fs from 'fs';
import { detail, video, mix, MAKER, cameraLine } from './plan.js';
import { search } from './search.js';
import { withBrain, exists } from './brain-store.js';
const SITE = 'https://shihaanhussain.github.io/odysseus/';
const N = JSON.parse(fs.readFileSync(new URL('./names.json', import.meta.url), 'utf8'));
const readPlans = () => JSON.parse(fs.readFileSync(new URL('../plans.json', import.meta.url), 'utf8'));
// styles the maker approved in the brain (scripts/brain.mjs) join the library here
const BR = exists() ? await withBrain(JSON.parse(fs.readFileSync(new URL('../styles.json', import.meta.url), 'utf8')), readPlans()) : null;
const S = BR ? BR.S : JSON.parse(fs.readFileSync(new URL('../styles.json', import.meta.url), 'utf8'));
const a =process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i < 0 ? null : a.splice(i, 2)[1] };
const DIR = JSON.parse(fs.readFileSync(new URL('./directors.json', import.meta.url), 'utf8')).directors;
const flat = s => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, ' ').trim();
const findDir = q => { const f = flat(q).replace(/^directed like /, ''); return DIR.find(d => d.id === f.replace(/ /g, '-') || flat(d.name) === f) || DIR.find(d => flat(d.name).split(' ').includes(f) || flat(d.name).includes(f)) };
const dq = opt('--director');
let director = null;
if (dq) {
  if (dq === 'list' || dq === 'yes') { let g = ''; for (const d of DIR) { if (d.group !== g) console.log('\n' + (g = d.group)); console.log('  ' + d.id.padEnd(15) + d.name + ': ' + d.vision.split(/(?<=\.)\s/)[0]) } console.log('\nUse: node scripts/find.mjs --video <style> --subject "..." --director <id>'); process.exit(0) }
  director = findDir(dq);
  if (!director) { console.error('No director "' + dq + '". See: node scripts/find.mjs --director list'); process.exit(1) }
}
const limit = +(opt('--limit') || 8), vid = opt('--video'), slug = vid || opt('--prompt'), subject = opt('--subject'), seconds = +(opt('--seconds') || 30), shape = opt('--shape') || '16:9', short = opt('--short'), blend = opt('--mix'), section = opt('--section'), like = opt('--like'), surprise = opt('--surprise'), list = opt('--list');
const line = o => `${o.slug} | ${o.name} | ${o.section}, ${o.group} | ${o.look} | ${SITE}styles/${o.slug}/`;
const get = x => { const o = S.find(y => y.slug === x); if (o) return o; const near = search(S, x.replace(/-/g, ' '), N, 3).map(h => h.o.slug); console.error('No style with slug ' + x + '.' + (near.length ? ' Closest: ' + near.join(', ') : '')); process.exit(1) };
const inSection = o => !section || o.section.toLowerCase().includes(section.toLowerCase());
const plans = () => BR ? BR.P : readPlans();
// same wording as mine() in docs/lib.js
const mine = (o, s) => {
  const t = o.look.replace(/\.$/, ''), cap = s[0].toUpperCase() + s.slice(1);
  if (o.meme) return 'A 16:9 internet meme about ' + s + '. Meme style: ' + t + '. Use an invented character in the spirit of the format, no real person and no trademarked character. Keep the layout instantly readable. Only short caption words the format needs. Edge to edge, no watermark.';
  if (o.scene) return cap + ', shown as an explainer picture in the "' + o.name + '" format: ' + t[0].toLowerCase() + t.slice(1) + '. Layout idea, adapted to the subject: ' + o.scene + '. Clear, readable, 16:9, artwork edge to edge, invented people only, no watermark.';
    const bare = o.bare || t.toLowerCase().startsWith(o.name.toLowerCase());
  const ctx = o.context ? ' (' + o.group + ')' : '';
  return cap + '. Visual style: ' + (bare ? '' : o.name + ', ') + t + ctx + '.' + (o.palette ? ' Palette: ' + o.palette + '.' : '') + (o.avoid ? ' Avoid: ' + o.avoid + '.' : '') + " Make the style's materials, marks and layout obvious. Keep the subject readable. 16:9, artwork edge to edge, invented people only, no watermark or frame, and do not write the style name.";
};
if (director && !slug) {
  const D = director, L = (k, v) => console.log(k + ': ' + v);
  console.log('# Directed like ' + D.name + '  (' + D.group + ')\n'); L('Vision', D.vision); console.log('\nStory beats:'); D.beats.forEach((b, i) => console.log('  ' + (i + 1) + '. ' + b)); console.log('');
  for (const [k, v] of [['Story shape', D.story], ['Camera', D.camera], ['Light and colour', D.light], ['Editing', D.edit], ['Sound and music', D.sound], ['Words', D.words], ['People', D.actors], ['Signature moves', D.moves.join('; ')], ['For an explainer', D.explainer], ['For a Short', D.short], ['Avoid', D.avoid], ['Accept it only if', D.check.join('; ')]]) L(k, v);
  if (D.crew) { console.log('\nCrew (their methods only):'); for (const [k, c] of [['Camera and light', D.crew.camera], ['Music', D.crew.music], ['Cutting', D.crew.cut], ['Design', D.crew.design]]) console.log('  ' + k + ': ' + c.who + '. ' + c.methods) }
  const st = S.find(o => o.name === 'Directed like ' + D.name); if (st) console.log('\nPage: ' + SITE + 'styles/' + st.slug + '/');
  console.log('\nUse it on any style: node scripts/find.mjs --video <style> --subject "..." --director ' + D.id);
  console.log('The whole film, every department, every shot: node scripts/treat.mjs --director ' + D.id + ' --idea "..." --seconds 120');
} else if (slug) {
  const o = get(slug);
  if (!director && o.section === 'Direction') director = DIR.find(d => 'Directed like ' + d.name === o.name) || null;
  if (vid) { if (!subject) { console.error('Add --subject "what the video is about".'); process.exit(1) } console.log(video(o, plans(), subject, { seconds, shape, director })) }
  else if (short) console.log(subject ? mine(o, subject).replace(/\b16:9\b/g, shape || '16:9') + ' ' + cameraLine(o, shape || '16:9') : o.prompt);
  else { const u = subject || 'the user\'s subject', d = blend ? mix(o, get(blend), plans(), u, shape) : detail(o, plans(), u, shape, director); console.log(d.prompt + '\n\nNEGATIVE: ' + d.negative + '\n\n' + MAKER) }
} else if (like) {
  const o = get(like), near = S.filter(x => x !== o && x.section === o.section && x.group === o.group), far = search(S, o.look, N, 30).map(h => h.o).filter(x => x !== o && !near.includes(x));
  [...near.slice(0, Math.ceil(limit / 2)), ...far].slice(0, limit).forEach(x => console.log(line(x)));
} else if (surprise) {
  const by = [...new Set(S.filter(inSection).map(o => o.section))].sort(() => Math.random() - .5), n = Math.max(1, +surprise || 5);
  for (let i = 0; i < n; i++) { const p = S.filter(o => o.section === by[i % by.length]); console.log(line(p[Math.floor(Math.random() * p.length)])) }
} else if (list) {
  const pool = S.filter(o => o.section.toLowerCase() === list.toLowerCase() || o.group.toLowerCase() === list.toLowerCase());
  const t = (A, k) => { const m = new Map(); A.forEach(o => m.set(o[k], (m.get(o[k]) || 0) + 1)); return [...m] };
  if (!pool.length) t(S, 'section').forEach(([k, n]) => console.log(k + ' | ' + n));
  else if (t(pool, 'group').length > 1) t(pool, 'group').forEach(([k, n]) => console.log(k + ' | ' + n + ' | for example ' + pool.filter(o => o.group === k).slice(0, 4).map(o => o.name).join(', ')));
  else pool.forEach(o => console.log(line(o)));
} else {
  const q = a.join(' ');
  if (!q.trim()) { console.error('Give some words to search for, or --list yes.'); process.exit(1) }
  const hits = search(S.filter(inSection), q, N, limit);
  if (!hits.length) console.log('No match. Try the material, the era or the feeling, or --list yes.');
  else if (!hits.some(h => h.all)) console.log('No style has all of those words. Closest:');
  for (const { o, why } of hits) console.log(line(o) + (why ? ' | closest to "' + why + '"' : ''));
}
