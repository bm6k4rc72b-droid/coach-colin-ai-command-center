#!/usr/bin/env node
// Making the shots: prompts for video models, a prompt check, and a shooting order for filmed shots.
// See guides/ai-video.md and guides/shooting.md.
//   node scripts/make.mjs --video script.txt --style <slug> [--character card.txt] [--light "late sun from the left window, warm"]
//        [--shape 9:16] [--clip 5] [--cost 140] [--tries 3] [--out prompts.md]
//        For each shot of a board script: a start-still prompt, a motion prompt, how many clips, and the credits.
//   node scripts/make.mjs --lint "the motion prompt"      (or --lint prompts.txt, one prompt per line)
//   node scripts/make.mjs --lint "the still prompt" --still   checks a realistic start still (gear words, hype, golden light, the edge-to-edge ending)
//   node scripts/make.mjs --code script.txt --style <slug> [--shape 9:16] [--bpm 120] [--fps 30] [--tech canvas|svg|threejs|webgl2] [--out code-prompt.md]
//        One prompt for a model that writes the whole film as code: one HTML file, render(t), scenes timed (to the bar with --bpm). guides/code-film.md
//   node scripts/make.mjs --shoot script.txt [--out shoot.md]
//        Filming order grouped by place (AT: field) and camera set-up, widest first, with a checklist.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const argv = process.argv.slice(2), o = {};
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[++i];
const num = i => String(i + 1).padStart(2, '0');

// ---- read a board script (same format as board.mjs, plus AT: for the place)
const KEYS = ['SEE', 'HEAR', 'TEXT', 'SOUND', 'SHOT', 'CUT', 'AT', 'WHO'];
function readScript(f) {
  if (!fs.existsSync(f)) { console.error('No file ' + f); process.exit(1); }
  const shots = []; let cur = null;
  for (let line of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
    line = line.trim(); if (!line || line.startsWith('#')) continue;
    if (/^\[/.test(line) || !cur || (/^SEE:/i.test(line) && cur.see)) shots.push(cur = { see: '', hear: '', shot: '', at: '', who: '', text: '' });
    line = line.replace(/^(\[[^\]]*\]\s*)+/, '');
    const re = new RegExp(`\\b(${KEYS.join('|')}):`, 'gi'), marks = [...line.matchAll(re)];
    if (!marks.length) { cur.hear += (cur.hear ? ' ' : '') + line; continue; }
    if (marks[0].index > 0) cur.hear += (cur.hear ? ' ' : '') + line.slice(0, marks[0].index).trim();
    marks.forEach((m, j) => { const k = m[1].toLowerCase(), v = line.slice(m.index + m[0].length, marks[j + 1]?.index ?? line.length).trim(); cur[k] = cur[k] ? cur[k] + ' ' + v : v; });
  }
  return shots;
}
const words = s => (s.match(/[\p{L}\p{N}']+/gu) || []).length;

// ---- prompt check
const HYPE = ['cinematic', 'epic', 'masterpiece', 'best quality', 'ultra realistic', 'hyper realistic', 'hyperrealistic', '8k', '4k', 'trending on artstation', 'award winning', 'stunning', 'breathtaking', 'beautiful', 'highly detailed', 'insane detail', 'dramatic', 'dynamic', 'professional', 'octane render', 'unreal engine'];
const MOVES = [/\bpan(s|ning)?\b/, /\btilt(s|ing)?\b/, /\bpush(es|ing)? in\b|\bdolly in\b/, /\bpull(s|ing)? (back|out)\b|\bdolly out\b/, /\borbit(s|ing)?\b|\barc(s|ing)?\b/, /\bzoom(s|ing)?\b/, /\bcrane\b|\brises?\b|\bpedestal\b/, /\btrack(s|ing)?\b|\bfollow(s|ing)?\b/, /\bhandheld\b/, /\bdrone\b/, /\bwhip\b/];
const REAL_END = 'Real unedited photo, plain light, ordinary colours, mild noise. Fills the entire frame edge to edge, no border.';
function lintStill(p) {
  const w = [], t = ' ' + p.toLowerCase() + ' ';
  // the five camera fields the maker asked for in every picture prompt; a focal length like "35mm" names the lens without drawing one
  const fields = { 'lens (say 35mm or 85mm)': /\b\d{2,3}\s?mm\b|wide.angle|telephoto|macro/, light: /\b(light|lit|bulb|window|overcast|daylight|sun|lamp|tungsten|fluorescent)\b/, 'film stock (Kodak Portra 400, Fuji, or a digital sensor)': /\b(kodak|portra|ektar|ektachrome|fuji\w*|cinestill|ilford|tri-x|hp5|vision3|film stock|sensor|iso \d+)\b/, 'digital or film': /\b(digital|on film|film photo|analog|35mm film|16mm|super 8)\b/, 'aspect ratio (9:16)': /\b\d{1,2}:\d{1,2}\b|\b\d\.\d{1,2}:1\b/ };
  const miss = Object.keys(fields).filter(k => !fields[k].test(t)); if (miss.length) w.push(`camera fields missing: ${miss.join(', ')}. Every picture prompt names the lens, the light, the film stock, digital or film, and the aspect ratio.`);
  const gear = (t.match(/\b(phone|smartphone|iphone|camera|tripod|selfie|gimbal|ring light)\b/g) || []); if (gear.length) w.push(`names the filming gear (${[...new Set(gear)].join(', ')}): image models draw it into the picture. Describe what is seen, not what films it.`);
  const h = HYPE.filter(x => t.includes(' ' + x + ' ') || t.includes(' ' + x + ',') || t.includes(' ' + x + '.')); if (h.length) w.push(`hype words (${h.join(', ')}): they pull the still toward the glossy AI average.`);
  if (/golden (hour|light|glow)|cinematic light|volumetric|god rays|teal and orange|bokeh|moody light/.test(t)) w.push('movie light (golden glow, volumetric, bokeh): a real job is lit by a ceiling bulb, an overcast window or a work light.');
  if (/\b(posing|poses|smiling at|looks? at the viewer|looking at the camera|model pose)\b/.test(t)) w.push('posing or looking at the viewer: the person works, with a focused or tired face.');
  if (!/edge to edge/.test(t)) w.push('no edge-to-edge ending: finish a realistic still with "' + REAL_END + '"');
  return w;
}
// each open model reads prompts its own way: --model picks the profile
const PROFILES = {
  h3: p => ['Subject', 'Action', 'Camera'].filter(k => !new RegExp('(^|\\n|\\.\\s*)' + k + '\\s*:', 'i').test(p)).map(k => `no ${k}: block: H3 reads structured fields (Subject: who and what they look like. Action: the one thing that happens. Camera: the one move).`),
  ltx: p => words(p) < 40 ? [`${words(p)} words: LTX follows one long flowing paragraph in the present tense (about 50 to 200 words): the action first, then the look, the camera and the light.`] : [],
  wan: p => /\n/.test(p.trim()) ? ['line breaks: Wan reads one paragraph; join the lines.'] : [],
  zimage: p => words(p) < 20 ? [`${words(p)} words: Z-Image draws what it is told in plain sentences; describe the subject, the setting and the light (about 30 to 80 words).`] : []
};
// music models read a style line and, for a song, lyrics with section tags; checked on their own rules, not the video ones
const MUSIC_WORDS = /\b(electronic|electro|dubstep|drum and bass|dnb|garage|grime|drill|afro\w*|latin|reggaeton|k-?pop|j-?pop|gospel|opera|choral|acoustic|808|synthwave|disco|dance|trance|ska|bluegrass|world|score|soundtrack|ballad|lullaby|pop|rock|jazz|folk|lo-?fi|hip-?hop|rap|trap|edm|house|techno|ambient|orchestral|cinematic score|classical|metal|punk|soul|r&b|funk|country|blues|reggae|indie|synth\w*|chiptune|piano|guitar|drums?|bass|strings|violin|cello|choir|brass|horns?|flute|organ|pads?|vocals?|voice|beat)\b/i;
function lintMusic(p, model) {
  const w = [], lines = p.split(/\r?\n/).map(s => s.trim()).filter(Boolean), style = lines[0] || '', lyric = lines.slice(1).filter(l => !/^\[.*\]$/.test(l));
  if (lyric.length > 2 && !lines.some(l => /^\[(intro|verse|pre-?chorus|chorus|bridge|hook|outro|drop|break|instrumental)[^\]]*\]$/i.test(l))) w.push('lyrics with no section tags: mark them [Verse], [Chorus], [Bridge] so the song has a shape and the chorus comes back.');
  const art = style.match(/\bin the style of\s+([\w'. -]{2,40}?)(?:,|$)/i) || style.match(/\b(?:sounds? like|by)\s+((?:[A-Z][\w'.-]+\s?){1,3})/); if (art) w.push(`names an artist (${art[1].trim()}): music models refuse or copy a named artist; describe the sound instead (genre, era, instruments, voice).`);
  if (!/\b\d{2,3}\s*bpm\b|\b(slow|fast|mid-?tempo|uptempo|upbeat|ballad|driving|laid-?back)\b/i.test(style)) w.push('no tempo on the style line: give the bpm (or slow, mid-tempo, fast) so the song fits the cut.');
  if (!MUSIC_WORDS.test(style)) w.push('no genre or instruments on the style line: name the genre and two or three instruments.');
  if (model === 'acestep' && !style.includes(',')) w.push('ACE-Step reads the style as comma-separated tags (genre, instruments, mood, bpm, voice): split the sentence into tags.');
  if (model === 'suno' && /\b(no|without|avoid)\s+\w+/i.test(style)) w.push('a "no ..." in the style line: put what to leave out in Suno\'s Exclude styles box instead; in the prompt the word pulls it in.');
  return w;
}
function lint(p) {
  if (/^(suno|acestep)$/i.test(String(o.model || ''))) return lintMusic(p, String(o.model).toLowerCase());
  const w = [], t = ' ' + p.toLowerCase() + ' ', n = words(p);
  if (o.model) { const f = PROFILES[String(o.model).toLowerCase()]; if (!f) throw Error(`No prompt profile for ${o.model}: there are ${Object.keys(PROFILES).join(', ')}, suno, acestep`); w.push(...f(p)) }
  if (n > 90) w.push(`${n} words: video models follow short prompts better. Keep the motion prompt under about 60 words; put the look in the start still.`);
  const h = HYPE.filter(x => t.includes(' ' + x + ' ') || t.includes(' ' + x + ',') || t.includes(' ' + x + '.')); if (h.length) w.push(`hype words (${h.join(', ')}): they pull every shot toward the same glossy average. Describe what is seen instead.`);
  const mv = MOVES.filter(r => r.test(t)).length; if (mv > 1 && !/does not move|doesn't move|locked/.test(t)) w.push(`${mv} camera moves named: one move per shot.`);
  if (/\b(static|locked|still camera|does not move)\b/.test(t) && mv && !/does not move/.test(t)) w.push('says the camera is still and also names a move: choose one.');
  const acts = (t.match(/\b(then|after that|and then|while also|before)\b/g) || []).length; if (acts > 1) w.push(`${acts + 1} actions in sequence: one simple action per clip; split the rest into more shots.`);
  if (/\b(no|not|without|never|don't|avoid)\b/.test(t.replace(/does not move|do not move|doesn't move|no cuts|camera does not|nothing else moves/g, ''))) w.push('negatives in the prompt ("no", "without"): many video models read the word and draw it. Say what you want, and put the rest in the negative prompt if the model has one.');
  if (/\b(text|words?|sign that says|caption|logo|letters?|title)\b/.test(t) && !/no text/.test(t)) w.push('asks for words or a logo: models garble text. Add text in the edit.');
  if (/\b360\b|\bfull (circle|orbit)\b|\bspin(s|ning)? around\b|\bwhip pan\b|\bdolly zoom\b|\bvertigo\b/.test(t)) w.push('a move models fake badly (360, whip pan, dolly zoom): faces and backgrounds warp. Make it in the edit or in code.');
  const people = (t.match(/\b(man|woman|men|women|boy|girl|people|person|crowd|child|children|soldiers?|kids?)\b/g) || []).length; if (people > 2) w.push('several people: each extra character is a chance for faces to drift. One or two per shot.');
  if (/\b(hands?|fingers?)\b.*\b(writ|typ|play|sew|tie|count)/.test(t)) w.push('detailed hand work: models often break fingers. Frame wider, or film your own hands.');
  if (/\bin the style of [A-Z]|by [A-Z][a-z]+ [A-Z][a-z]+\b/.test(p)) w.push('names an artist: describe the look in plain words instead.');
  const gloss = (t.match(/\b(sharp|crisp|pristine|flawless|perfect skin|smooth skin|high definition|ultra hd|hd quality|clean look|polished|glossy|vibrant|saturated|vivid)\b/g) || []); if (gloss.length) w.push(`asks for the clean look (${[...new Set(gloss)].join(', ')}): a phone shot has mild noise, soft edges and ordinary colours; those words pull it to the AI gloss that platforms and viewers flag. Say "ordinary phone footage, mild noise" instead, and real.mjs measures it after.`);
  if (/\b(fast|quickly|rapid|suddenly|explod|crash|smash)\w*/.test(t) && n < 15) w.push('fast action with little description: say exactly what moves, how far, and what stays still.');
  return w;
}
if (o.lint) {
  const md = /\.md$/i.test(String(o.lint)), list = fs.existsSync(String(o.lint)) && /^(suno|acestep)$/i.test(String(o.model || '')) ? [fs.readFileSync(o.lint, 'utf8').trim()] : fs.existsSync(String(o.lint)) ? fs.readFileSync(o.lint, 'utf8').split(/\r?\n/).map(s => s.trim()).map(s => md ? ((s.match(o.still ? /^\*\*Start still:\*\*\s*(.+)/ : /^\*\*Motion:\*\*\s*(.+)/) || [])[1] || '') : s).filter(s => s && !s.startsWith('#')) : [String(o.lint)];
  let bad = 0;
  list.forEach((p, i) => { const w = (o.still ? lintStill : lint)(p); if (w.length) bad++; console.log(`${list.length > 1 ? `${i + 1}. ` : ''}${p.slice(0, 100)}${p.length > 100 ? '...' : ''}\n${w.length ? w.map(x => '   - ' + x).join('\n') : '   ok'}\n`); });
  process.exit(bad ? 2 : 0);
}

// ---- prompts for video models
if (o.video) {
  if (!o.style) { console.error('Add --style <slug> (find one with node scripts/find.mjs "words")'); process.exit(1); }
  const { S } = await (await import('./brain-store.js')).withBrain(JSON.parse(fs.readFileSync(path.join(here, '..', 'styles.json'), 'utf8')));
  if (!S.some(x => x.slug === o.style)) { console.error(`No style "${o.style}". Find one with node scripts/find.mjs`); process.exit(1); }
  const shots = readScript(o.video), shape = o.shape || '16:9', clip = +(o.clip || 5), cost = +(o.cost || 0), tries = +(o.tries || 3);
  const card = o.character && fs.existsSync(o.character) ? fs.readFileSync(o.character, 'utf8').replace(/\s+/g, ' ').trim() : (o.character && o.character !== true ? String(o.character) : '');
  const light = o.light && o.light !== true ? String(o.light) : '';
  let md = `# Video prompts\n\nStyle: ${o.style}. Shape: ${shape}. Clip length: ${clip} s.\n\nMake every start still first and approve it; then animate. Same character card and light card in every shot.\n\n`;
  if (card) md += `**Character card (paste into every still):** ${card}\n\n`;
  if (light) md += `**Light card:** ${light}\n\n`;
  let clipsTotal = 0; const lints = [];
  const PERSON = /\b(he|she|his|her|him|they|man|woman|boy|girl|person|people|worker|host|character|hand|hands|face|eyes)\b/i;
  shots.forEach((s, i) => {
    s.person = !!card && (!!s.who || PERSON.test(s.see));
    const framing = (s.shot || '').split(/[,;]/).map(x => x.trim()).filter(x => x && !/push|pull|pan|tilt|track|follow|orbit|arc|crane|rise|zoom|dolly|handheld|drone|whip|still|static|lock/i.test(x)).join(', ');
    const subj = [s.see || s.hear, s.person && 'Character: ' + card, light && 'Light: ' + light].filter(Boolean).join('. ').replace(/[.\s]+$/, '');
    const r = spawnSync(process.execPath, [path.join(here, 'find.mjs'), '--prompt', o.style, '--subject', (framing ? framing + ' shot: ' : '') + subj, '--shape', shape, '--short', 'yes'], { encoding: 'utf8' });
    const still = (r.stdout || '').trim().replace(/\b16:9\b/g, shape) || subj;
    const cam = spawnSync(process.execPath, [path.join(here, 'camera.mjs'), '--say', s.shot || 'MS still'], { encoding: 'utf8' }).stdout.trim();
    const act = (s.see || '').replace(/[.\s]+$/, '');
    const motion = `${cam} ${act ? 'In the shot: ' + act + '. ' : ''}Keep the style${s.person ? ', the face, the clothes' : ''} and the light of the start frame.`.replace(/\s+/g, ' ');
    const secs = Math.max(2, Math.round(words(s.hear) / 2.5 + 0.5));
    const clips = Math.max(1, Math.ceil(secs / clip)); clipsTotal += clips;
    const lw = lint(motion); if (lw.length) lints.push(`Shot ${num(i)}: ${lw.join(' ')}`);
    md += `## Shot ${num(i)}${s.shot ? ' · ' + s.shot : ''} · about ${secs} s · ${clips} clip${clips > 1 ? 's' : ''}\n\n**Start still:** ${still}\n\n**Motion:** ${motion}\n\n`;
  });
  const credits = cost ? `\n## Credits\n\n${clipsTotal} clips × ${cost} × ${tries} tries = ${(clipsTotal * cost * tries).toLocaleString('en')} (${(clipsTotal * cost).toLocaleString('en')} if every first try works). Put this in budget.txt and run brief.mjs --budget.\n` : `\n${clipsTotal} clips in all. Add --cost <credits per clip> for the total.\n`;
  md += credits + (lints.length ? `\n## Prompt checks\n\n- ${lints.join('\n- ')}\n` : '');
  if (o.out && o.out !== true) { fs.writeFileSync(o.out, md); console.log(`Wrote ${o.out}: ${shots.length} shots, ${clipsTotal} clips.${cost ? ' ' + (clipsTotal * cost * tries).toLocaleString('en') + ' credits with tries.' : ''}${lints.length ? ' ' + lints.length + ' prompt checks to read.' : ''}`); }
  else console.log(md);
  process.exit(0);
}

// ---- shooting order
// ---- one prompt for a model that writes the whole film as code (guides/code-film.md)
if (o.code) {
  if (!o.style) { console.error('Add --style <slug> (find one with node scripts/find.mjs "words")'); process.exit(1); }
  const { S } = await (await import('./brain-store.js')).withBrain(JSON.parse(fs.readFileSync(path.join(here, '..', 'styles.json'), 'utf8')));
  const st = S.find(x => x.slug === o.style); if (!st) { console.error(`No style "${o.style}". Find one with node scripts/find.mjs`); process.exit(1); }
  const shots = readScript(o.code), shape = o.shape || '16:9', fps = +(o.fps || 30), bpm = +(o.bpm || 0);
  const tech = { canvas: 'Canvas 2D', svg: 'SVG', threejs: 'three.js (one import from a CDN is allowed)', webgl2: 'WebGL2 and plain JavaScript' }[o.tech || 'canvas'] || String(o.tech);
  const r = spawnSync(process.execPath, [path.join(here, 'find.mjs'), '--prompt', o.style, '--subject', 'x', '--shape', shape, '--short', 'yes'], { encoding: 'utf8' });
  let design = ((r.stdout || '').match(/Visual style:[^]*?(?=Make the style|$)/) || [st.look])[0].trim();
  // the film settings know more than a thin library line: the palette measured from the style's own picture, its signature move and what it avoids
  try { const L = (await import('./looks.mjs')).look(o.style); if (L) { const pl = L.plan || {}; design += `${pl.move ? ` Signature move: ${pl.move}${pl.own ? ' (' + pl.own + ')' : ''}.` : ''}${!/Palette:/.test(design) && L.palette?.length ? ` Palette, measured from the style's own picture: ${L.palette.slice(0, 5).join(', ')}.` : ''}${pl.avoid && !/Avoid:/.test(design) ? ` Avoid: ${pl.avoid}.` : ''}`; } } catch { /* the library line alone */ }
  const unmark = x => String(x || '').replace(/\s*\[(PLANT|PAYOFF):[^\]]*\]/gi, '').trim();
  shots.forEach(s => { s.hear = unmark(s.hear); s.see = unmark(s.see); s.text = unmark(s.text).replace(/[.\s]+$/, ''); });
  let t = 0; const beat = bpm ? 60 / bpm : 0;
  const rows = shots.map((s, i) => { let secs = Math.max(2, Math.round(words(s.hear) / 2.5 + 0.5)); if (beat) secs = Math.max(beat * 4, Math.round(secs / (beat * 4)) * beat * 4); const a = t; t += secs; return `${i + 1}. ${a.toFixed(1)}–${t.toFixed(1)} s. Shows: ${(s.see || s.hear || '').replace(/[.\s]+$/, '')}.${s.text ? ` On-screen text, exactly: "${s.text}".` : ''}${s.hear ? ` Voice line: "${s.hear}"` : ''}\n   The one idea of this scene: [YOU: one visual idea${i ? "" : ", e.g. the numbers stack into the glass"}].${i ? ' It is built out of the last frame of scene ' + i + ' (a shape grows, a mask wipes, a mark becomes the next object), never a crossfade or a cut to black.' : ''}`; });
  const md = `# Prompt: a ${Math.round(t)}-second film written as code

Paste everything below into a model that writes code (one go, no questions). Fill every [YOU: ...] first.

---

Make a ${Math.round(t)}-second ${shape} film as one self-contained HTML file, drawn with ${tech}. No other files: no images, fonts, video or libraries except what is named here. Every frame comes from one function of time, render(t), with seeded random numbers, so the film looks the same every time and can be recorded frame by frame at ${fps} fps. Add a play/pause key and a ?t= link to jump to any second.

**Design system, kept in every scene.** ${design} At most two typefaces (a system stack or one embedded), one palette of 3 to 5 colours, one grid and one margin. [YOU: the one material everything is made of, e.g. paper cut-outs, gold mosaic tiles, ink on wet paper; figures and text are made of it too.] A thing the viewer must recognise (a gun, a face, a glass) keeps a solid, readable silhouette; the material marks it and builds around it, it does not replace the shape.

**One continuous film.** Each scene is made out of the one before: shapes change into the next thing. One strong visual idea per scene, never a pile of effects. Motion has weight: things ease in and settle, a few overshoot, nothing floats at constant speed, and nothing freezes: something moves on every beat, and a held moment still breathes (a swing that settles, a slow drift).

**Scenes, in order:**
${rows.join('\n')}

${bpm ? `**Music: ${bpm} BPM.** One beat is ${(beat * 1000).toFixed(0)} ms; every scene above is a whole number of bars. Big changes land on a downbeat, the biggest on the drop at [YOU: second of the drop]. Small movements follow the beats in between.\n\n` : ''}**Text and numbers** are typed exactly as written above, never invented. Keep them inside the safe area of a ${shape} frame.

**Avoid** the marks of a generic AI film: soft gradient blobs, glassy cards for no reason, emoji, random particles that mean nothing, a logo spinning in space, everything fading in at once, text that is hard to read.

**When done,** say in a short list which choices you made (timing, typefaces, colours, the idea per scene), and render a strip of one frame every 2 seconds so the whole film can be checked at a glance.
`;
  if (o.out && o.out !== true) { fs.writeFileSync(o.out, md); console.log(`Wrote ${o.out}: ${shots.length} scenes, ${Math.round(t)} s.`); } else console.log(md);
  process.exit(0);
}

if (o.shoot) {
  const shots = readScript(o.shoot);
  const size = s => { const w = ' ' + s.toLowerCase().replace(/[,;]/g, ' ') + ' '; return /\b(ews|extreme wide|establishing)\b/.test(w) ? 0 : /\b(ws|wide)\b/.test(w) ? 1 : /\b(fs|full)\b/.test(w) ? 2 : /\b(ecu|extreme close|insert|ins|macro)\b/.test(w) ? 6 : /\b(mcu|medium close)\b/.test(w) ? 4 : /\b(cu|close|bcu)\b/.test(w) ? 5 : /\b(ms|medium|mid)\b/.test(w) ? 3 : 3; };
  const angle = s => { const w = s.toLowerCase(); return /overhead|top|bird/.test(w) ? 'overhead' : /\blow\b|worm|ground/.test(w) ? 'low' : /\bhigh\b/.test(w) ? 'high' : /ots|over the shoulder/.test(w) ? 'over the shoulder' : /pov/.test(w) ? 'point of view' : 'eye level'; };
  const LENS = ['16 to 24 mm (main camera, step back)', '24 to 35 mm (main camera)', '35 mm (main camera)', '35 to 50 mm (main or 2x)', '50 to 85 mm (2x camera)', '85 mm (2x or 3x camera), step back', 'macro or 2x close'];
  const NAMES = ['extreme wide', 'wide', 'full', 'medium', 'medium close-up', 'close-up', 'insert'];
  const groups = {};
  shots.forEach((s, i) => { const k = (s.at || 'main place') + ' | ' + angle(s.shot); (groups[k] = groups[k] || []).push({ i, s, z: size(s.shot) }); });
  const places = {}; for (const k in groups) { const p = k.split(' | ')[0]; (places[p] = places[p] || []).push(k); }
  let md = `# Shooting order\n\n${shots.length} shots in ${Object.keys(groups).length} camera set-ups at ${Object.keys(places).length} place${Object.keys(places).length > 1 ? 's' : ''}. Film by set-up, not in story order: every set-up means moving the camera and the light once.\n\n`;
  let n = 0;
  for (const p of Object.keys(places)) {
    md += `## ${p}\n\n`;
    for (const k of places[p].sort((a, b) => Math.min(...groups[a].map(x => x.z)) - Math.min(...groups[b].map(x => x.z)))) {
      n++;
      md += `### Set-up ${n}: ${k.split(' | ')[1]}\n\n`;
      for (const g of groups[k].sort((a, b) => a.z - b.z)) md += `- [ ] Shot ${num(g.i)}: ${NAMES[g.z]}, lens ${LENS[g.z]}. ${g.s.see || g.s.hear}${g.s.who ? ' (' + g.s.who + ')' : ''}\n`;
      md += '\n';
    }
  }
  md += `## Before each set-up\n\n- [ ] Lens clean, battery and storage checked\n- [ ] Frame rate and resolution as planned (the same for every shot)\n- [ ] Focus and exposure locked on the subject\n- [ ] Horizon level, phone or camera on a tripod or steadied\n- [ ] Light from the same side as the light card\n- [ ] Clap or slate on camera if sound is recorded separately\n\n## Before you leave each place\n\n- [ ] 30 seconds of room sound with nobody talking\n- [ ] Cutaways: hands, objects, the place, details (2 to 3 more than you think)\n- [ ] Every shot ticked, and the best take marked\n- [ ] Files copied to a second drive\n`;
  if (o.out && o.out !== true) { fs.writeFileSync(o.out, md); console.log(`Wrote ${o.out}: ${shots.length} shots, ${n} set-ups.`); } else console.log(md);
  process.exit(0);
}

console.log(`node scripts/make.mjs --video script.txt --style <slug> [--character card.txt] [--light "..."] [--shape 9:16] [--clip 5] [--cost 140] [--tries 3] [--out prompts.md]
node scripts/make.mjs --lint "motion prompt"
node scripts/make.mjs --shoot script.txt [--out shoot.md]`);
