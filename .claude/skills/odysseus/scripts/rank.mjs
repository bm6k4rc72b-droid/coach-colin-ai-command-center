#!/usr/bin/env node
// Ranks choices for the whole pipeline, from SS (best fit) to F (avoid), for one video idea. See guides/lifecycle.md.
//   node scripts/rank.mjs --idea "why ships vanish in the Bermuda Triangle" --for shorts --goal explain
//     [--face yes|no] [--budget free|low|paid] [--level first|good|pro] [--footage yes|no] [--mood calm|tense|fun|epic|warm] [--top 6] [--json]
// Goals: explain, story, teach, sell, entertain, review, news, vlog.
// The ranks are a starting point made from rules and the style data, not a promise. Read the reason on each line.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { search } from './search.js';
import { suggest, EDITS } from './edit.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..');
const S = JSON.parse(fs.readFileSync(path.join(root, 'styles.json'), 'utf8'));
const P = JSON.parse(fs.readFileSync(path.join(root, 'plans.json'), 'utf8'));
const N = JSON.parse(fs.readFileSync(path.join(here, 'names.json'), 'utf8'));
const M = JSON.parse(fs.readFileSync(path.join(here, 'methods.json'), 'utf8')).methods;

const argv = process.argv.slice(2), a = {};
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) a[argv[i].slice(2)] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : 'yes';
const GOALS = ['explain', 'story', 'teach', 'sell', 'entertain', 'review', 'news', 'vlog'];
const PLATS = { youtube: [480, '16:9'], shorts: [45, '9:16'], reels: [35, '9:16'], tiktok: [40, '9:16'], facebook: [45, '9:16'] };
if (!a.idea) {
  console.log('node scripts/rank.mjs --idea "your idea" --for youtube|shorts|reels|tiktok|facebook --goal ' + GOALS.join('|') + '\n  [--face yes|no] [--budget free|low|paid] [--level first|good|pro] [--footage yes|no] [--mood calm|tense|fun|epic|warm] [--top 6] [--json]');
  process.exit(1);
}
const plat = (a.for || 'youtube').toLowerCase(), goal = (a.goal || 'explain').toLowerCase();
if (!PLATS[plat]) { console.error('Unknown --for. Use: ' + Object.keys(PLATS).join(', ')); process.exit(1); }
if (!GOALS.includes(goal)) { console.error('Unknown --goal. Use: ' + GOALS.join(', ')); process.exit(1); }
const face = a.face === 'yes', footage = a.footage === 'yes' || face, budget = a.budget || 'free', level = a.level || 'first', top = +(a.top || 6);
const [secs, shape] = PLATS[plat], vertical = shape === '9:16', short = secs < 90;
const mood = a.mood || { explain: 'calm', story: 'tense', teach: 'warm', sell: 'warm', entertain: 'fun', review: 'calm', news: 'tense', vlog: 'warm' }[goal];
const STOPW = new Set("why how what when where who which do does did is are was were the a an in on of to and i you my your this that really actually ever vanish happen happens happened work works".split(" "));
const idea = a.idea, topic = idea.toLowerCase().split(/[^a-z0-9]+/).filter(w => w && !STOPW.has(w)).join(" ") || idea;

const TIERS = [['SS', 92], ['S', 84], ['A', 74], ['B', 64], ['C', 52], ['D', 40], ['F', -1e9]];
const tier = s => TIERS.find(([, m]) => s >= m)[0];
const clamp = s => Math.max(0, Math.min(100, Math.round(s)));
const item = (name, score, why, slug) => ({ name, slug, score: clamp(score), tier: tier(clamp(score)), why });

// styles that read as low-effort AI or template content to viewers, and that platforms now refuse to pay for when mass-made
const SLOP = new Set(['faceless-stock-explainer', 'faceless-stock-montage', 'ai-story-reel', 'ai-talking-object', 'ai-fruit-drama', 'early-ai-wobble', 'ai-avatar', 'photo-dump-slideshow', 'ai-art', 'sludge-edit', 'ai-presidents-gaming', 'ai-snow-globe-trend', 'ai-street-interview', 'claymation-ai-sketch']);
const SLOPWHY = 'reads as low-effort AI or template content; viewers call it slop and YouTube does not pay for mass-made versions';

// 1. hook stance
const STANCE = {
  Secret: { explain: 95, story: 90, teach: 70, sell: 65, entertain: 70, review: 70, news: 85, vlog: 65, why: 'reveals what they do not know yet' },
  Against: { explain: 85, story: 60, teach: 82, sell: 80, entertain: 70, review: 90, news: 75, vlog: 55, why: 'says the opposite of what they believe, then proves it' },
  Stun: { explain: 78, story: 86, teach: 62, sell: 76, entertain: 95, review: 60, news: 70, vlog: 80, why: 'a picture or sound that stops the thumb, then another stance' },
  Test: { explain: 70, story: 70, teach: 86, sell: 92, entertain: 90, review: 95, news: 50, vlog: 86, why: 'shows a real test or demo, peer to peer' },
  Future: { explain: 74, story: 55, teach: 50, sell: 76, entertain: 50, review: 65, news: 92, vlog: 50, why: 'now against what is coming' },
  Lesson: { explain: 62, story: 40, teach: 95, sell: 70, entertain: 40, review: 70, news: 50, vlog: 60, why: 'teacher to student: the right way' }
};
const hooks = Object.entries(STANCE).map(([k, v]) => item(k, v[goal] + (vertical && k === 'Stun' ? 8 : 0) + (!face && k === 'Test' ? -8 : 0), v.why + (k === 'Stun' && vertical ? '; strongest in the first second of a vertical feed' : '') + (k === 'Test' && !face ? '; harder without a face or hands on screen' : '')));

// 2. story method
const FIT = {
  explain: { 'explainer-curve': 95, 'modern-arc': 88, 'myth-fact': 84, 'but-therefore': 86, mystery: 78, countdown: 72, essay: 70, simple: 70 },
  story: { 'modern-arc': 86, 'three-act': 88, 'story-circle': 90, mystery: 86, kishotenketsu: 76, 'heros-journey': 78, 'but-therefore': 82, simple: 66 },
  teach: { tutorial: 95, 'before-after': 84, countdown: 78, 'myth-fact': 76, 'explainer-curve': 74, simple: 72 },
  sell: { pas: 95, vsl: 62, 'before-after': 90, 'verdict-first': 70, sparkline: 76, 'story-circle': 74, simple: 66 },
  entertain: { escalation: 94, 'modern-arc': 86, countdown: 74, 'three-act': 72, 'but-therefore': 76, simple: 68 },
  review: { 'verdict-first': 95, countdown: 82, 'myth-fact': 74, 'before-after': 72, simple: 66 },
  news: { 'explainer-curve': 88, 'modern-arc': 86, 'myth-fact': 76, essay: 74, simple: 70 },
  vlog: { journey: 95, 'story-circle': 82, 'before-after': 76, 'modern-arc': 74, simple: 70 }
}[goal];
const methods = Object.entries(M).map(([id, m]) => {
  let s = FIT[id] ?? 46, why = m.for;
  if (short && /heros-journey|essay|sparkline/.test(id)) { s -= 30; why += '; too big for a short'; }
  if (short && id === 'modern-arc') { s += 8; why += '; built for vertical'; }
  if (!short && id === 'modern-arc') { s -= 4; why += '; use one loop per section'; }
  if (level === 'first' && m.level === 'pro') { s -= 14; why += '; hard for a first video'; }
  if (level === 'pro' && m.level === 'first video') s -= 4;
  return item(id, s, why);
});

// 3. visual style: the idea's best matches, then fit for budget, footage, platform and originality
const VISUAL = new Set(['Explainer', 'Animation', 'Film and documentary', 'Painting and illustration', 'History and world art', 'Architecture and interiors', 'Fashion and subcultures', 'Traditional crafts', 'Print and graphic design', 'Data, maps and diagrams', 'Photography', 'Games', '3D and miniature', 'Light, motion and effects', 'Internet and culture', 'Memes', 'Horror']);
const goalWords = { explain: 'explainer diagram', story: 'story cinematic', teach: 'tutorial explainer', sell: 'product commercial', entertain: 'comedy funny', review: 'review comparison', news: 'news explainer', vlog: 'vlog' }[goal];
// words of the idea rarely appear in style names, so the idea's family of subjects brings its looks
const FAMILY = [
  [/ship|sea|ocean|boat|sail|navy|pirate|island|triangle|submarine|harbou?r/, 'nautical chart map engraving sea'],
  [/war|battle|empire|king|queen|ancient|medieval|history|roman|egypt|viking|castle/, 'historical map engraving painting'],
  [/space|planet|star|galaxy|moon|mars|universe|rocket/, 'space cosmic scale'],
  [/science|physics|chemistry|brain|body|cell|atom|biology|blood|virus/, 'scientific diagram cutaway'],
  [/crime|murder|killer|police|heist|case|mystery|disappear|missing|unsolved/, 'noir true crime evidence'],
  [/money|business|stock|economy|rich|price|market|company|invest|interest/, 'infographic data chart'],
  [/food|cook|recipe|kitchen|eat|bake/, 'food tabletop'],
  [/car|bike|engine|motor|restor|repair|fix|tool|workshop|build|wood/, 'workshop handmade craft documentary'],
  [/tech|\bai\b|computer|phone|code|robot|\bapp/, 'tech product screen'],
  [/nature|animal|forest|bird|wild|fish|insect/, 'nature documentary'],
  [/horror|ghost|haunt|creepy|scary|cursed/, 'horror dread'],
  [/myth|legend|\bgods?\b|odyssey|epic|hero/, 'myth legend illustrated'],
  [/city|house|home|room|architecture|interior|design/, 'architecture interior'],
  [/travel|trip|country|walk|journey|route/, 'travel map journey']
];
const family = FAMILY.filter(([re]) => re.test(idea.toLowerCase())).map(([, w]) => w).join(' ');
// with your own footage the look is the film and photo look of what you shoot; without it, a drawn or built world
const filmed = footage && /vlog|review|teach|sell/.test(goal), LOOKS = filmed ? new Set(['Film and documentary', 'Photography', 'Light, motion and effects']) : VISUAL;
const pool = new Map();
for (const q of filmed ? ['documentary natural light film ' + goalWords, (family + ' documentary').trim(), 'handheld film grain natural'] : family ? [family, family + ' ' + goalWords, topic + ' ' + family] : [topic, topic + ' ' + goalWords]) for (const h of search(S.filter(o => LOOKS.has(o.section)), q, N, 50)) if (!pool.has(h.o.slug) || pool.get(h.o.slug).score < h.score) pool.set(h.o.slug, h);
const hits = [...pool.values()].sort((x, y) => y.score - x.score), best = hits[0]?.score || 1;
const way = o => { const st = P.styles[o.slug]; return st ? P.recipes[st[0]]?.way : 'code'; };
const perGroup = {}, visuals = hits.filter(h => (perGroup[h.o.group] = (perGroup[h.o.group] || 0) + 1) <= 2).slice(0, 40).map(h => {
  const o = h.o, w = way(o), notes = [];
  let s = 40 + 45 * (h.score / best);
  if (filmed) { s += 8; notes.push('a look you shoot and grade on your own footage'); }
  else if (w === 'code') { s += budget === 'free' ? 12 : 6; notes.push('free: drawn in code'); }
  else if (w === 'blender') { s += budget === 'free' ? 8 : 4; notes.push('free: built in Blender (needs Blender, slower)'); }
  else if (w === 'edit') { if (footage) { s += 8; notes.push('cut from your own footage'); } else { s -= 12; notes.push('needs footage you have the rights to'); } }
  else if (w === 'model') { if (budget === 'paid') { s += 6; notes.push('a video model, costs credits'); } else { s -= budget === 'free' ? 14 : 6; notes.push('needs a paid video model'); } }
  if (/^Channels:/.test(o.group)) { s -= 10; notes.push('a famous channel\'s look: borrow one idea, not the look, or you read as a copy'); }
  if (SLOP.has(o.slug)) { s = 20; notes.unshift(SLOPWHY); }
  return item(o.name, s, notes.join('; ') || o.look, o.slug);
});

// 4. camera, 5. light, 6. editing: the best matches in each section for the idea, the goal and the mood
const MOODW = { calm: 'slow steady soft eye level', tense: 'low key close up tension shadow', fun: 'bright high key punch zoom', epic: 'wide crane silhouette backlight', warm: 'warm window soft natural' };
function section(sec, extra, boost = {}, slop = {}, useIdea = true) {
  const m = new Map();
  for (const q of useIdea ? [topic, extra, topic + ' ' + extra] : [extra, topic + ' ' + extra]) for (const h of search(S.filter(o => o.section === sec || (sec === 'Video editing' && o.editing)), q, N, 30)) if (!m.has(h.o.slug) || m.get(h.o.slug).score < h.score) m.set(h.o.slug, h);
  for (const k of Object.keys(boost)) if (!m.has(k)) { const o = S.find(x => x.slug === k); if (o) m.set(k, { o, score: 0 }); }
  const L = [...m.values()], hi = Math.max(...L.map(h => h.score), 1);
  return L.map(h => {
    let s = 45 + 35 * (h.score / hi) + (boost[h.o.slug] || 0), why = h.o.look;
    if (slop[h.o.slug] != null) { s = slop[h.o.slug]; why = (slop[h.o.slug] < 40 ? SLOPWHY : 'overused: take only what serves the story') + '. ' + why; }
    return item(h.o.name, s, why, h.o.slug);
  });
}
const EDIT = {
  explain: { 'minimal-motion-graphics': 22, 'typography-edit': 14, 'cutaway-and-insert': 16, 'mixed-media-edit': 12, 'screen-zoom-edit': 8, 'j-cut': 8 },
  story: { 'cross-cutting': 14, 'j-cut': 14, 'l-cut': 14, 'smash-cut': 12, 'true-crime-edit': 10, 'montage-sequence': 10 },
  teach: { 'cutaway-and-insert': 20, 'quick-cut-recipe': 12, 'screen-zoom-edit': 14, 'jump-cut': 10, 'typography-edit': 8 },
  sell: { 'product-ad-edit': 22, 'ugc-ad': 16, 'keynote-product-film': 14, 'beat-sync-edit': 8 },
  entertain: { 'crash-zoom-comedy': 18, 'cutaway-gag': 18, 'deadpan-edit': 14, 'smash-cut': 12, 'jump-cut': 8 },
  review: { 'cutaway-and-insert': 18, 'jump-cut': 12, 'screen-zoom-edit': 10, 'split-screen-podcast': 6 },
  news: { 'cutaway-and-insert': 16, 'typography-edit': 14, 'mixed-media-edit': 12, 'freeze-frame-narration': 10 },
  vlog: { 'jump-cut-vlog': 20, 'travel-film-edit': 14, 'slow-living-edit': 12, 'raw-phone-edit': 10 }
}[goal];
if (vertical) Object.assign(EDIT, { 'seamless-loop-edit': (EDIT['seamless-loop-edit'] || 0) + 10 });
const edits = section('Video editing', goalWords + ' ' + (vertical ? 'short vertical' : 'long'), EDIT, { 'sludge-edit': 15, 'ai-story-reel': 15, 'retention-edit': 55 });
const cams = section('Camera and shots', MOODW[mood] + ' ' + goalWords, {}, {}, false);
const lights = section('Lighting', MOODW[mood], {}, {}, false);

// 7. sound
const sound = [
  item('Your own voice, recorded close in a soft room', face || goal === 'vlog' ? 96 : 88, 'a real voice is the strongest sign of a real maker'),
  item('Music that changes at each turn of the story', 84, 'one song from start to end flattens the story'),
  item('One sound effect per real event, layered', 82, 'points the eye; a whoosh on every cut is a cheap edit'),
  item('Ambience and room tone under every scene', short ? 66 : 80, 'makes code or AI pictures feel like a place'),
  item('An AI voice you direct line by line, with pauses', budget === 'free' ? 60 : 64, 'allowed; say so where asked; your words and point of view must lead'),
  item('A trending sound', plat === 'reels' || plat === 'tiktok' ? 66 : 30, plat === 'reels' || plat === 'tiktok' ? 'can help reach on that app if it fits; not allowed off the app' : 'not allowed outside the app it trends on'),
  item('Epic trailer music on a calm subject', 22, 'the music promises a different video'),
  item('A flat AI voice over stock clips, no point of view', 10, SLOPWHY)
];

// 8. thumbnail or cover
const TH = {
  'yellow-box-thumbnail': [face && !vertical && /explain|teach|review|vlog|sell/.test(goal) ? 88 : face && !vertical ? 72 : 30, face ? 'one strong layout for a face and advice; not the only one, do not use it by habit' : 'needs a face; without one it is a box on nothing'],
  'yellow-box-cover': [face && vertical ? 78 : 28, 'the yellow box made tall, for a talking face'],
  'big-word-thumbnail': [/story|news|entertain/.test(goal) ? 86 : 70, 'one strong word over a strong picture'],
  'number-thumbnail': [/teach|review|explain/.test(goal) ? 80 : 60, 'when a number is the promise'],
  'question-band-thumbnail': [goal === 'explain' ? 86 : goal === 'news' ? 80 : 58, 'when the video answers one question'],
  'quote-card-thumbnail': [/story|news/.test(goal) ? 80 : 56, 'when a person in the video said the line'],
  'clean-picture-thumbnail': [/story|vlog/.test(goal) ? 84 : 66, 'when the picture alone is the promise; calm, original channels'],
  'circle-and-arrow-thumbnail': [goal === 'explain' || goal === 'story' ? 72 : 56, 'only for a real detail; overused when it points at nothing'],
  'map-circle-thumbnail': [/\b(map|where|country|city|sea|island|war|route|triangle|ocean|empire)\b/i.test(idea) ? 90 : 40, 'when a place is the story'],
  'series-badge-thumbnail': [62, 'for parts and episodes'],
  'versus-thumbnail': [/\bvs\b|versus|compare|better|which/i.test(idea) || goal === 'review' ? 90 : 45, 'two things compared, fairly'],
  'before-and-after-thumbnail': [/before|after|fix|makeover|change|transform|restor/i.test(idea) || goal === 'sell' ? 90 : 40, 'when the change is the story'],
  'top-hook-cover': [vertical ? 92 : 30, 'the first frame of a vertical video is its cover: hook at the top, topic visible'],
  'reel-grid-covers': [plat === 'reels' || plat === 'tiktok' ? 76 : 35, 'one layout across the profile grid']
};
const thumbs = Object.entries(TH).map(([slug, [s, why]]) => item(S.find(o => o.slug === slug)?.name || slug, s, why, slug));

// 9. direction: whose way of shaping story, camera, cuts and sound fits this idea (scripts/directors.json)
const DIR = JSON.parse(fs.readFileSync(path.join(here, 'directors.json'), 'utf8')).directors;
const tw = new Set(topic.split(' ').filter(w => w.length > 2));
const directs = DIR.map(d => {
  const notes = [d.vision.split(/(?<=\.)\s/)[0].replace(/\.$/, '')];
  let s = 48 + (d.suits.goals.includes(goal) ? 20 : 0) + (d.suits.moods.includes(mood) ? 10 : 0);
  const hit = d.suits.topics.split(' ').filter(w => tw.has(w) || [...tw].some(t => t.length > 4 && (t.startsWith(w) || w.startsWith(t))));
  if (hit.length) { s += 14 + 5 * Math.min(2, hit.length - 1); notes.push('suits ' + hit.slice(0, 2).join(', ')); }
  if (d.needs === 'footage' && !footage) { s -= 16; notes.push('needs real filmed people; faceless, keep only its structure'); }
  if (d.needs === 'archive') { s -= 4; notes.push('needs archive you have rights to'); }
  if (d.suits.goals.length === 1 && !d.suits.goals.includes(goal)) s -= 6;
  if ((d.structure === 'tell-nonlinear-puzzle' || /hard/.test(d.needs || '')) && level === 'first') { s -= 6; notes.push('hard on a first video: two timelines, clearly labelled'); }
  if (short && /long take|long holds|very long/i.test(d.edit + d.camera)) { s -= 6; notes.push('long takes are hard under a minute: use one'); }
  return item('Directed like ' + d.name, s, notes.join('; '), d.id);
});

// the kind of edit: how the whole video is cut (node scripts/edit.mjs <id> for the plan)
const editKinds = suggest({ forWhere: plat, goal, idea }).map(({ t, s }) => item(t.name, s + (secs < 90 ? (/9:16/.test(t.shape) ? 6 : -8) : (/9:16/.test(t.shape) ? -10 : 4)), t.pace + '; node scripts/edit.mjs ' + t.id, t.id));

if (!/(kids?|children|child|preschool|toddler|nursery)/i.test(idea)) for (const e of editKinds) if (e.slug === 'kids-cartoon') { e.score = clamp(e.score - 25); e.tier = tier(e.score); e.why = 'for small children only; ' + e.why }
editKinds.sort((x, y) => y.score - x.score);
// editing styles follow the kind of edit: a cartoon is not cut like a podcast
{ const top = EDITS.find(t => t.id === editKinds[0].slug), talk = new Set(EDITS.filter(t => t.group === 'Talk').flatMap(t => t.styles));
  for (const e of edits) { if (top.styles.includes(e.slug)) { e.score = clamp(e.score + 20); e.why = 'fits a ' + top.name.toLowerCase() + '; ' + e.why }
    else if (top.group !== 'Talk' && (talk.has(e.slug) || /podcast|talking|audiogram/.test(e.slug + ' ' + e.name.toLowerCase()))) { e.score = clamp(e.score - 30); e.why = 'a talk edit, wrong for a ' + top.name.toLowerCase() } e.tier = tier(e.score) } }

const rank = L => L.sort((x, y) => y.score - x.score);
const out = {
  brief: { idea, platform: plat, shape, seconds: secs, goal, face, footage, budget, level, mood },
  stages: {
    'Hook stance': rank(hooks), Direction: rank(directs), 'Story method': rank(methods), 'Visual style': rank(visuals), 'Camera and shots': rank(cams),
    Lighting: rank(lights), 'Edit recipe': rank(editKinds), 'Editing style': rank(edits), Sound: rank(sound), [vertical ? 'Cover' : 'Thumbnail']: rank(thumbs)
  }
};
if (a.json) { console.log(JSON.stringify(out, null, 2)); process.exit(0); }

console.log(`Ranks for "${idea}"\n${plat}, ${shape}, about ${secs < 120 ? secs + ' s' : Math.round(secs / 60) + ' min'}, goal ${goal}, ${face ? 'with a face' : 'faceless'}, budget ${budget}, level ${level}, mood ${mood}\n`);
for (const [stage, L] of Object.entries(out.stages)) {
  console.log('## ' + stage);
  const show = L.slice(0, top), fl = L.filter(x => x.tier === 'F' && !show.includes(x)).slice(0, 3);
  for (const x of [...show, ...fl]) console.log(`  ${x.tier.padEnd(2)} ${x.name}${x.slug && x.slug !== x.name ? ' (' + x.slug + ')' : ''}: ${x.why}`);
  console.log('');
}
console.log('Pick: ' + Object.entries(out.stages).map(([k, L]) => `${k}: ${L[0].name}`).join(' | '));
console.log('\nThese ranks come from rules and the style data. Choose with your own taste: one original choice the ranks did not expect beats ten safe ones.');
