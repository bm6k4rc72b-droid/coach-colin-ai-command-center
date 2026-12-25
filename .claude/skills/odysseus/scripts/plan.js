// Writes the detailed image prompt and the full video plan for one style.
// o = a style from styles.json, P = plans.json { recipes, structures, images, finishes, styles }
const dot = s => s.replace(/[.\s]+$/, '') + '.';
const up = s => s[0].toUpperCase() + s.slice(1);

export function parts(o, P) {
  const [recipe, story, move, hand, own, not] = P.styles[o.slug];
  return { recipe, r: P.recipes[recipe], story, beats: P.structures[story].beats, move, hand: !!hand, own, not, grp: P.groups[o.section + '/' + o.group] || P.groups[o.group], img: P.images[recipe] };
}

// A still has no sound or time: those words are left out of picture prompts.
const TIMED = /\b(songs?|music|musical|sound|sounds|audio|timeline|easing|transitions?|loop|loops|looping|loud|beats?|fps|frame rate|seconds?|voice ?over|narration|hiss|soundtrack|tempo|rhythm|muted|frames? of|playback|subtitles?)\b/i;
const still = s => (s || '').split(/,\s*/).filter(x => !TIMED.test(x)).join(', ');
// Near-duplicate negatives ("jump face", "jump face cliche", "cheap red eyes", "red eyes by default") count once.
const MOD = /\b(fake|random|made-up|made up|cheap|generic|many|real|known|obvious|cliche|cliché|default|by default|unless the style asks|unless asked|all|too many|excessive|invented|stock)\b/g;
const keyOf = x => x.replace(/-/g, ' ').replace(MOD, ' ').replace(/\billegible\b/g, 'unreadable').replace(/\b(\w{3,}?)(es|s)\b/g, '$1').replace(/\s+/g, ' ').trim();
function cleanNeg(list) { const seen = new Map(); for (let x of list) { if (TIMED.test(x)) continue; x = x.replace(/^invented (logos?|brands?)$/, 'brand logos'); const k = keyOf(x) || x; if (!seen.has(k)) seen.set(k, x) } return [...seen.values()] }
// A sentence said once is enough.
function once(lines) { const seen = new Set(); return lines.map(l => { const i = l.indexOf(': '); if (i < 0) return l; const parts = l.slice(i + 2).split(/(?<=\.)\s+/).filter(p => { const k = p.toLowerCase().replace(/[^a-z ]/g, '').trim(); if (k.length < 18) return true; if (seen.has(k)) return false; seen.add(k); return true }); return parts.length ? l.slice(0, i + 2) + parts.join(' ') : '' }) }

// Lens, light, film stock, digital or film, aspect ratio: named in every picture prompt, filled by what the style is made with.
export function cameraLine(o, shape) {
  const photo = /^(Photography|Film and documentary|Camera and shots|Lighting|Direction)$/.test(o.section) || /\b(photo|film still|35mm|polaroid|cctv|footage)\b/i.test(o.look);
  const cg = /^(3D and miniature|Games)$/.test(o.section) || /\b(3d|render|cgi|voxel|low.poly)\b/i.test(o.look);
  const stock = (o.look.match(/\b(kodak \w+|portra \d+|ektachrome|kodachrome|cinestill \w+|fuji\w* \w+|ilford \w+|tri-x|hp5|vision3 \w+|technicolor|polaroid( \w+)?|instax)\b/i) || [])[0];
  return photo ? `Lens: 35mm at eye level (24mm for a place, 85mm for a face). Light: one named source (the scene's own window, lamp or sun). Film stock: ${stock || 'Kodak Portra 400, unless the style names another'}. Digital or film: ${/\b(digital|cctv|phone|webcam)\b/i.test(o.look) ? 'digital' : 'shot on film'}. Aspect ratio: ${shape}.`
    : cg ? `Lens: a 35mm view for the render (no fisheye unless the style has it). Light: one named key light. Film stock: none, a 3D render${stock ? ' graded like ' + stock : ''}. Digital or film: digital render. Aspect ratio: ${shape}.`
    : `Lens: the view of a 35mm lens, no wide-angle bend unless the style draws one. Light: one named source, as the medium paints it. Film stock: none, made by hand in the medium below${stock ? ' (colours like ' + stock + ')' : ''}. Digital or film: neither a photo nor a render, the medium itself. Aspect ratio: ${shape}.`;
}

// Everything a picture needs: subject, look, medium, colour, light, frame, surface, and what to keep out.
export function detail(o, P, subject, shape = '16:9', D = null) {
  const { img, grp, own, not, r, move, hand } = parts(o, P), sec = P.sections[o.section], look = o.look.replace(/[.]$/, '');
  const name = look.toLowerCase().startsWith(o.name.toLowerCase()) ? look : o.name + ': ' + look;
  const view = { '16:9': 'wide frame, read left to right', '9:16': 'tall frame, subject in the middle third, top and bottom kept calm', '1:1': 'square frame, subject centred or on one diagonal' }[shape] || shape;
  const era = /^(History|Arch|Fashion|Film)/.test(o.section), place = era && /^(Ancient Near East|Egypt|Mediterranean|Medieval Europe|Islamic|South|China|Japan|Himalaya|Americas|Pacific|East Asia|Indian)/.test(o.group);
  const prompt = [
    'SUBJECT: ' + dot(up(subject)) + ' Show one clear moment of it: who or what, doing what, where, and at what time of day. The main subject is recognisable at thumbnail size.',
    'STYLE: ' + dot(name) + ' Filed under ' + o.section + ', ' + o.group + '. This is the rule every other line serves.',
    still(own) ? 'WHAT MAKES IT THIS STYLE' + (o.section === 'Direction' ? ' (one example; keep the subject above and borrow only its approach)' : '') + ': ' + dot(up(still(own))) : '',
    o.scene ? 'LAYOUT IDEA, adapted to the subject: ' + dot(o.scene) : '',
    'KEY MOMENT: choose the single instant that suggests this, frozen: ' + dot(still(move) || move) + ' Show what just happened and what is about to happen.',
    // A director (scripts/directors.json) decides framing, lens, format, light and what the frame reveals; the style still decides how it is drawn.
    D ? 'DIRECTION: ' + dot(D.camera) + (D.crew ? ' Format and lens: ' + dot(D.crew.camera.methods) : '') : '',
    D ? 'STORY IN ONE FRAME: ' + dot(D.moves[0]) + ' Make it a visible clue in this single picture' + (o.section === 'Direction' ? '.' : ', adapted to the subject, as in: ' + dot(D.picture)) : '',
    // a style the maker saved from a tweak keeps its own medium: the borrowed recipe's medium only fills what the tweak leaves open
    'MEDIUM AND MARKS: ' + (o.brain ? 'as the style line says first (' + look + '); where it says nothing, ' + img.medium.replace(/[.]$/, '') + '.' : dot(up(img.medium))) + ' Every mark looks made by this medium, including in the background.',
    'SHAPES, FIGURES AND STAGING (where the style line says nothing else): ' + dot(up(grp.staging)),
    'SHAPE LANGUAGE: ' + dot(up(sec.shape)),
    'LINE AND EDGES (as far as this style has them): ' + dot(up(sec.line)),
    'PALETTE: ' + (o.palette ? dot(up(o.palette)) + ' ' : '') + dot(up(grp.palette)) + ' ' + dot(up(sec.colour)),
    'LIGHT AND TONE: ' + (D ? dot(D.light) + ' ' : '') + dot(up(img.light)) + ' One light logic for the whole picture, and a clear light, middle and dark.',
    'VIEWPOINT: ' + (D ? 'as the DIRECTION line frames it.' : dot(up(sec.camera))),
    // every picture prompt names the five camera fields (the maker's rule, guides/characters.md "The sheet rules")
    'CAMERA: ' + cameraLine(o, shape),
    'COMPOSITION: ' + dot(up(img.frame)) + ' ' + up(view) + ', ' + shape + ', artwork edge to edge, nothing important touching the border, one focal point with the strongest contrast.',
    'DEPTH: foreground, subject and background are separated by scale, overlap and value, only as far as this style allows depth.',
    'SURFACE: ' + dot(up(img.surface)) + ' ' + dot(up(sec.material)),
    'LEVEL OF DETAIL: most at the focal point, half as much on the rest of the subject, least in the background. Small things are drawn by the same rules as large ones.',
    'DETAILS THAT PROVE IT: ' + dot(up(grp.proof)),
    'BACKGROUND: only what explains the subject or the style, quieter than the subject, made in the same medium.',
    'PEOPLE: invented people and characters only, with correct hands, joints and eyes as far as the style draws them.' + (place ? ' Dress, objects, buildings and ornament belong to ' + o.group + ' and nowhere else.' : era ? ' Dress, objects and buildings fit one time and place, the one this style comes from unless the subject names another.' : ''),
    'TEXT IN THE PICTURE: ' + (o.meme ? 'only the few caption words the format needs, spelled correctly.' : 'none, unless the subject asks for an exact word. Do not write the style name.'),
    'MOOD: carried by light, spacing and gesture rather than by decoration; one clear feeling, readable without words.',
    'KEEP TRUE: correct objects, tools, anatomy, physics and number of things for the subject; left and right, inside and outside, near and far all make sense.',
    'FINISH: one finished piece with a single consistent style. Where a detail is uncertain, simplify it in the style instead of adding more.',
    'CHECK BEFORE ACCEPTING: ' + (TIMED.test(r.check) || /\b(cuts?|clip|whole film|every shot|shots?)\b/i.test(r.check) ? '' : dot(up(r.check)) + ' ') + 'A stranger could name the style without being told.',
  ];
  // Image tools refuse prompts that name a real director, so a still prompt describes the manner, never the person.
  const who = D ? D.name : o.section === 'Direction' ? o.name.replace(/^Directed like /, '') : null;
  let promptText = once(prompt.filter(Boolean)).filter(Boolean).join('\n');
  if (who) promptText = promptText.replace(new RegExp('directed like ' + reEsc(who), 'gi'), "In one film director's manner")
    .replace(new RegExp('\\b(' + reEsc(who) + '|' + reEsc(who.split(' ').pop()) + ")('s)?\\b", 'gi'), (m, n, s) => 'the director' + (s || ''));
  // Naming a director's films or famous shots in the negative also gets the prompt refused; "copy of an existing artwork" and "real person" stay.
  const filmRef = /\bfilms?'?s?\b|famous|copied|copies|copying|likeness/;
  const negative = [...new Set([not, o.avoid && o.avoid.replace(/[.]$/, ''), grp.negative, img.negative, r.avoid, sec.negative, 'mixed styles, generic AI illustration look, style applied as a filter or texture overlay, plastic skin, extra or fused fingers, broken anatomy, warped perspective, floating objects, muddy colour, noisy clutter, empty filler background, garbled text, watermark, signature, frame border, style name as text, real person, trademarked character or logo, copy of an existing artwork, extra limbs, missing limbs, crossed eyes, asymmetrical pupils, broken hands, object passing through object, wrong scale, inconsistent light direction, double horizon, duplicate subject, cropped subject, low resolution, blur, compression artefacts'].filter(Boolean).join(', ').replace(who ? /\s*\([^)]*\)/g : /$^/, '').split(/,\s*/).map(x => x.trim().replace(/[.]$/, '').toLowerCase()).filter(x => x && !(who && filmRef.test(x))))];
  return { prompt: promptText, negative: cleanNeg(negative).filter(n => !wants(o.look + ', ' + (own || ''), n)).join(', ') };
}

// A shared negative is dropped when the style's own line asks for that very thing ("floating objects" for Magritte).
const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function wants(look, n) {
  if (n.length < 5 || n.split(' ').length > 3) return false;
  const re = new RegExp('(^|.{0,9})\\b' + reEsc(n.toLowerCase()) + '\\b(-free)?', 'g');
  for (const m of look.toLowerCase().matchAll(re)) if (!m[2] && !/\b(no|not|without|never)\s*$/.test(m[1])) return true;
  return false;
}

const SHARE = [0.12, 0.18, 0.25, 0.28, 0.17];
// Under 8 s: one shot per style beat. 8 to 20 s: the short arc (hook in 3 s, one question and headfake, payoff, tease).
// From 20 s: the retention arc below, with the style's beats as the content.
// Triple hook first (Context > Lean > Snapback), then loops of Stakes > Question > Headfake > Rehook,
// each loop 10 to 15 s with a peak and a release, each loop one step bigger, then the payoff and a tease.
const HOOK = [['CONTEXT', .3, 70, 'say and show the subject in the first half-sentence, picture and words at the same moment'], ['LEAN', .32, 78, 'tip the viewer one way: a number, a pain or a shock they already half believe'], ['SNAPBACK', .38, 90, 'tip them the other way; the picture changes hard on the turn word']];
const LOOP = [['STAKES', .3, -14, 'what is at risk and who loses'], ['QUESTION', .2, -4, 'open one question the viewer now needs answered'], ['HEADFAKE', .32, 6, 'show the answer they expect, then the opposite; the biggest picture change of the loop'], ['REHOOK', .18, 0, 'answer part of it and open the next question at once']];
const END = [['PAYOFF', .62, 100, 'close the first question with the full answer; the biggest image of the film'], ['TEASE', .38, 72, 'one line that opens the next video or asks for the follow, then cut on it']];
const ESC = ['the everyday case', 'bigger: more at stake', 'closer: it could happen to the viewer', 'faster: less time, more pressure', 'stranger: the case nobody expects', 'a hidden cause: what nobody saw', 'the one that changed the rules', 'the worst case so far', 'all of it at once: the full picture'];
const LOOPLEN = [12, 14.5, 11, 13.5, 10.5, 14, 12.5];
export function shots(o, P, seconds = 30, beats) {
  const p = parts(o, P), B = beats || p.beats, out = []; let t = 0;
  // Five beats would leave too few frames for three whole poses in the shortest shots.
  if (o.slug === inked && seconds < 2) return [{ beat: 1, n: 1, from: 0, to: seconds, role: 'BEAT', intensity: 70, what: B.join(' ') }];
  if (seconds < 8) { B.forEach((b, i) => { const d = seconds * SHARE[i]; out.push({ beat: i + 1, n: out.length + 1, from: t, to: t + d, role: 'BEAT', intensity: 70 + i * 5, what: b }); t += d }); return out }
  const unit = Math.max(1, p.r.hold) / p.r.fps, snap = x => Math.round(x / unit) * unit;
  const beatAt = m => { let a = 0; for (let i = 0; i < B.length; i++) { a += SHARE[i] * seconds; if (m < a) return i } return B.length - 1 };
  const add = (role, d, inten, hint, esc) => { const from = snap(t), to = snap(t + d), i = beatAt((from + to) / 2); out.push({ beat: i + 1, n: out.length + 1, from, to, role, intensity: inten, what: role + ': ' + hint + ' | beat: ' + B[i] + (esc ? ', raised: ' + esc : '') }); t += d };
  if (seconds < 20) { // short arc: every second counts, so one loop without the rehook and a payoff that lands by the last 30 percent
    const hk = Math.min(3, seconds * .2), en = seconds * .3, mid = seconds - hk - en, L = seconds >= 12 ? [LOOP[0], LOOP[1], LOOP[2]] : [LOOP[1], LOOP[2]], sw = L.reduce((a, x) => a + x[1], 0);
    HOOK.forEach(([role, sh, inten, hint]) => add(role, hk * sh, inten, hint)); L.forEach(([role, sh, dv, hint]) => add(role, mid * sh / sw, 88 + dv, hint)); END.forEach(([role, sh, inten, hint]) => add(role, en * sh, inten, hint));
    out[out.length - 1].to = seconds; return out;
  }
  const hook = Math.min(4, seconds * .13), end = Math.min(7, seconds * .1), mid = seconds - hook - end, n = Math.max(1, Math.round(mid / 12.6));
  const lens = [...Array(n)].map((_, k) => LOOPLEN[k % LOOPLEN.length]), k0 = mid / lens.reduce((a, b) => a + b, 0);
  HOOK.forEach(([role, sh, inten, hint]) => add(role, hook * sh, inten, hint));
  lens.forEach((L, k) => {
    const peak = Math.min(92, 84 + Math.floor(k * 9 / n)), w = LOOP.map(([, sh], i) => sh * (1 + .28 * Math.sin(k * 2.1 + i * 1.7))), sw = w.reduce((a, b) => a + b, 0);
    LOOP.forEach(([role, , dv, hint], i) => add(role, L * k0 * w[i] / sw, peak + dv, hint, ESC[k] || 'one step bigger than loop ' + k));
  });
  END.forEach(([role, sh, inten, hint]) => add(role, end * sh, inten, hint));
  out[out.length - 1].to = seconds;
  return out;
}

// The same arc for a fixed number of shots (one per recorded voice line): hook, loops of four, payoff, tease. Times come later from the voice.
export function arc(o, P, n, beats) {
  const B = beats || parts(o, P).beats, out = [], add = (role, inten, hint, esc) => { const i = Math.min(B.length - 1, Math.floor(out.length / n * B.length)); out.push({ beat: i + 1, n: out.length + 1, from: 0, to: 0, role, intensity: inten, what: role + ': ' + hint + ' | beat: ' + B[i] + (esc ? ', raised: ' + esc : '') }) };
  if (n < 5) { ['CONTEXT', 'SNAPBACK', 'PAYOFF', 'TEASE'].slice(4 - n).forEach((r, i) => { const h = [...HOOK, ...END].find(x => x[0] === r); add(r, h[2], h[3]) }); return out }
  HOOK.forEach(([role, , inten, hint]) => add(role, inten, hint)); const m = n - 5, loops = Math.ceil(m / 4);
  for (let j = 0; j < m; j++) { const k = Math.floor(j / 4), [role, , dv, hint] = LOOP[j % 4]; add(role, Math.min(92, 84 + Math.floor(k * 9 / Math.max(1, loops))) + dv, hint, ESC[k] || 'one step bigger than loop ' + k) }
  END.forEach(([role, , inten, hint]) => add(role, inten, hint)); return out;
}

// Action sheet: every object in every shot as timed keys on one clock, in frames at the style's fps.
// subject = the main character or thing, prop = the object that carries the idea.
const STRIKE = { CONTEXT: .35, LEAN: .45, SNAPBACK: .3, STAKES: .5, QUESTION: .55, HEADFAKE: .6, REHOOK: .4, PAYOFF: .45, TEASE: .5, BEAT: .5 };
const DOES = { CONTEXT: 'shows the subject plainly', LEAN: 'leans into the obvious belief', SNAPBACK: 'snaps the other way', STAKES: 'reaches for what is at risk', QUESTION: 'stops and looks at the problem', HEADFAKE: 'does the expected thing and it fails', REHOOK: 'turns toward the next problem', PAYOFF: 'does it right and it works', TEASE: 'points off frame to what comes next', BEAT: 'does the one action of this beat' };
const PEAK = new Set(['SNAPBACK', 'HEADFAKE', 'PAYOFF']), OPEN = new Set(['CONTEXT', 'STAKES', 'PAYOFF', 'BEAT']), WORDS = new Set(['CONTEXT', 'QUESTION', 'HEADFAKE', 'PAYOFF', 'BEAT']);
const inked = 'inked-stop-motion';
function inkedKeys(key, f0, f1, strike, role) {
  const hit = Math.max(f0 + 2, Math.min(f1 - 4, strike)), reaction = hit + 2;
  // Divide each beat evenly so a final frame never becomes a one-frame pose.
  function poses(start, end, action) {
    const count = Math.ceil((end - start) / 8);
    for (let i = 0; i < count; i++) {
      const at = n => start + Math.round(n * (end - start) / count);
      key('subject', at(i), (i ? 'next whole pose' : action) + ', hard swap and hold ' + (at(i + 1) - at(i)) + 'f');
    }
  }
  poses(f0, hit, 'anticipation: match body scale, face size and planted feet');
  poses(hit, reaction, 'release: hit');
  poses(reaction, f1, 'reaction: ' + DOES[role]);
  key('background', f0, 'separate flat-cut planes at depth', false);
  key('light', f0, 'warm firelight on the set, even light on the figure. Ease glowing lines in and out on separate layers');
  key('camera', f0, 'glide through the planes with ease in and out. Keep artwork at or below 100%');
  key('prop', f0, 'intact', false);
  key('prop', hit, 'crack on impact');
  key('prop', reaction, 'swap to split pieces, then falling debris in steps');
  key('text', f0, WORDS.has(role) ? 'hand-inked words clear of faces and hands' : 'none', false);
  key('sound', hit, 'Foley: strike on the stressed word, then silence');
  key('sound', reaction, 'Foley: falling debris');
}
export function sheet(o, P, S, D) {
  const first = x => String(x || '').split(/(?<=.)s/)[0].replace(/[.]$/, '');
  const { r, move, img } = parts(o, P), flat = /no light source|no shading|unlit|flat (colour|color|light)/i.test(img.light), fps = r.fps, h = Math.max(1, r.hold), sn = f => Math.max(h, Math.round(f / h) * h);
  const A = sn(+((r.moves.match(/(\d+)[ -]frames? anticipation/) || [])[1] || 3)), O = sn(+((r.moves.match(/(\d+)[ -]frames? overshoot/) || [])[1] || 4)), SET = sn(6);
  return { style: o.slug, ...(D ? { director: D.id } : {}), fps, hold: h, anticipation: o.slug === inked ? 2 : A, overshoot: o.slug === inked ? 0 : O, seconds: S.length ? S[S.length - 1].to : 0, shots: S.map((s, i) => {
    const f0 = Math.round(s.from * fps), f1 = Math.round(s.to * fps), L = f1 - f0, k = s.strike != null ? Math.max(f0 + h, Math.min(f1 - h, Math.round(s.strike * fps / h) * h)) : f0 + Math.round(L * (STRIKE[s.role] ?? .5) / h) * h, x = Math.min(f1 - h, k + O), y = Math.min(f1 - h, x + SET), side = i % 2 ? 'right' : 'left', peak = PEAK.has(s.role), keys = [];
    const key = (obj, f, act, live = true) => keys.push({ obj, f: Math.max(f0, Math.min(f1, f)), act, live });
    if (o.slug === inked) {
      if (L < 6) throw new RangeError(`Inked stop motion needs at least 6 frames per shot for anticipation, hit and reaction. Lengthen shot ${i + 1} (${L} frames) to at least ${6 / fps} seconds`);
      inkedKeys(key, f0, f1, k, s.role);
      return { ...s, f0, f1, keys: keys.sort((a, b) => a.f - b.f) };
    }
    key('subject', f0, OPEN.has(s.role) ? 'enters from the ' + side + ', in its starting pose' : 'starts in the pose the last shot ended on (match the cut)', OPEN.has(s.role));
    if (OPEN.has(s.role)) key('sound', f0, 'Foley: footsteps, slide or whoosh as it enters');
    key('subject', k - A, 'anticipation: small move the opposite way, ' + A + 'f');
    key('subject', k, 'release: ' + DOES[s.role] + ', on an arc, fast out and slow in' + (peak ? '; the style\'s move: ' + move.replace(/[.]$/, '') : ''));
    key('subject', x, 'shock: overshoot ' + O + 'f past the pose');
    key('subject', x + h, 'follow-through: loose parts (hair, cloth, tail, cable) trail 2 to 4f behind; secondary action: eyes or a hand move 2f after the body');
    key('subject', y, 'settle and hold' + (s.role === 'TEASE' ? '' : ' (a small breath or blink keeps it alive)'));
    if (f1 - y > 3 * fps) { const m2 = y + Math.round((f1 - y) / 2 / h) * h; key('subject', m2, 'second beat: a smaller move or reveal on the next stressed word, so a long shot never sits still'); key('sound', m2, 'Foley: small tick or pop on the second beat') }
    if (s.role === 'TEASE' || s.role === 'REHOOK') { key('subject', f1 - h * 2, s.role === 'TEASE' ? 'exits toward the next video' : 'head turns to the next question as we cut'); key('sound', f1 - h * 2, s.role === 'TEASE' ? 'Foley: footsteps going away' : 'Foley: small cloth rustle on the turn') }
    key('prop', k - A - SET * 2, s.role === 'CONTEXT' || s.role === 'STAKES' ? 'draws on or slides in before it is used' : 'already in place from the last shot', s.role === 'CONTEXT' || s.role === 'STAKES');
    if (s.role === 'CONTEXT' || s.role === 'STAKES') key('sound', k - A - SET * 2, 'Foley: pencil scratch, slide or whoosh as the prop arrives');
    key('prop', k, peak ? 'takes the hit: squash ' + h * 2 + 'f, then breaks, flips or lights up' : 'reacts to the action: small squash ' + h + 'f');
    key('prop', x, 'overshoot, then settles');
    key('background', f0, 'holds still, quieter than the subject', false);
    key('light', f0, flat ? 'the style has no light: focus by contrast instead; the subject has the darkest line and the only accent, everything else lighter and thinner; a ground line or shadow blob under anything standing, so nothing floats' : 'one focal spot on the subject, the rest at least two stops darker; contact shadow under everything that touches the ground; haze or dust between near, middle and far', false);
    if (D) { key('camera', f0, 'as ' + D.name + ': ' + first(D.camera), false); key('light', f0, 'as ' + D.name + ': ' + first(D.light), false); if (peak) key('sound', k, 'as ' + D.name + ': ' + first(D.sound)) }
    if (peak) key('light', k, flat ? 'the accent lands on the thing that changed, on the release frame' : 'the focal spot snaps brighter, or the rest drops darker, on the release frame');
    if (peak) key('background', k, 'changes on the same frame: new information appears (the reveal)');
    if (peak) { key('camera', k, 'punch in 100 to 115 percent on the strike frame, no ease (as far as the style\'s camera allows)'); key('camera', y, 'hold the punch to the cut') }
    else key('camera', f0, s.role === 'QUESTION' ? 'locked, a little wider: room for the question' : 'locked', false);
    if (WORDS.has(s.role)) { key('text', x, 'writes on: 1 to 4 words naming the thing, drawn into the picture with an arrow, never a pop-up card'); key('text', f1, 'off on the cut') }
    else key('text', f0, 'none', false);
    if (s.role === 'REHOOK' || s.role === 'SNAPBACK') key('sound', k - A - SET, 'silence ' + SET + 'f before the line');
    if (peak) key('sound', k - A, 'whoosh starts with the anticipation');
    key('sound', k, 'voice: the key word of this line lands here; Foley ' + (peak ? 'hit matched to the prop material on this frame' : 'pop or tick on this frame'));
    if (s.role === 'QUESTION') key('sound', f0, 'music drops to half');
    if (s.role === 'PAYOFF') key('sound', f0, 'music back to full');
    keys.sort((a, b) => a.f - b.f);
    return { ...s, f0, f1, keys }; // keeps your own fields (line, strike in seconds = the stressed word) through a rebuild
  }) };
}
const tc = (f, fps) => { const s = f / fps; return Math.floor(s / 60) + ':' + (s % 60).toFixed(2).padStart(5, '0') };
export function sheetText(X) {
  const out = ['Each line is one object. Keys are minutes:seconds [frame] at ' + X.fps + ' fps' + (X.hold > 1 ? ', drawings held ' + X.hold + ' frames, so keys land on every ' + X.hold + ' frames' : '') + '. subject = the main character or thing, prop = the object that carries the idea. Move each strike to the stressed word of the voice line and keep the gaps around it.'];
  for (const s of X.shots) {
    out.push('', 'SHOT ' + String(s.n).padStart(2, '0') + '  ' + tc(s.f0, X.fps) + ' to ' + tc(s.f1, X.fps) + ' (' + ((s.f1 - s.f0) / X.fps).toFixed(1) + ' s, f' + s.f0 + ' to f' + s.f1 + ')  ' + s.role + '  intensity ' + s.intensity);
    for (const obj of ['subject', 'prop', 'background', 'light', 'camera', 'text', 'sound']) { const ks = s.keys.filter(k => k.obj === obj); if (ks.length) out.push('  ' + obj.padEnd(11) + ks.map(k => tc(k.f, X.fps) + ' [f' + k.f + '] ' + k.act).join(' | ')) }
  }
  return out.join('\n');
}

// Retention check on a sheet: the hook in time, a rehook at least every 15 s, nothing dead for over 4 s, shot lengths that vary.
export function pace(X) {
  const bad = [], fps = X.fps, S = X.shots; if (!S || !S.length) return ['no shots'];
  const live = S.flatMap(s => s.keys.filter(k => k.live !== false).map(k => k.f)).concat(S.map(s => s.f0), [Math.round(X.seconds * fps)]).sort((a, b) => a - b);
  for (let i = 1; i < live.length; i++) if (live[i] - live[i - 1] > 4 * fps) bad.push('dead stretch: nothing changes from ' + tc(live[i - 1], fps) + ' to ' + tc(live[i], fps));
  if (X.seconds >= 8) {
    const hk = X.seconds >= 20 ? 5 : 3; if (!S.some(s => s.role === 'SNAPBACK' && s.f0 <= hk * fps)) bad.push('no triple hook (Context, Lean, Snapback) landing in the first ' + hk + ' s');
    if (S[0].intensity < 70) bad.push('starts below intensity 70');
    const turns = S.filter(s => ['SNAPBACK', 'REHOOK', 'PAYOFF'].includes(s.role)).map(s => (s.keys.find(k => /^release/.test(k.act)) || { f: s.f0 }).f);
    for (let i = 1; i < turns.length; i++) if (turns[i] - turns[i - 1] > 15 * fps) bad.push('no rehook from ' + tc(turns[i - 1], fps) + ' to ' + tc(turns[i], fps) + ' (over 15 s)');
    if (!turns.length || X.seconds * fps - turns[turns.length - 1] > 15 * fps) bad.push('no rehook in the last 15 s');
  }
  // cheap against directed: constant-speed motion, flat even light, silent motion
  const lin = [], flatL = [], mute = [], h = X.hold || 1;
  for (const s of S) {
    const sub = s.keys.filter(k => k.obj === 'subject').map(k => k.act).join(' ');
    if (X.style === inked) {
      const poses = s.keys.filter(k => k.obj === 'subject');
      if (!/release: hit.*reaction/.test(sub) || poses.some((k, i) => {
        const frames = (poses[i + 1]?.f ?? s.f1) - k.f;
        return frames < 2 || frames > 8;
      })) bad.push('shot ' + s.n + ': hold each whole pose 2 to 8 frames through hit, hold and reaction');
    } else if (!/anticipation/.test(sub) || !/overshoot/.test(sub) || !/follow-through/.test(sub) || !/settle/.test(sub)) lin.push(s.n);
    if (!s.keys.some(k => k.obj === 'light')) flatL.push(s.n);
    const snd = s.keys.filter(k => k.obj === 'sound').map(k => k.f);
    for (const k of s.keys) if (k.live !== false && k.obj !== 'sound' && k.obj !== 'text' && /^(enters|release|takes the hit|reacts|punch|changes|exits|head turns|draws on)/.test(k.act) && !snd.some(f => Math.abs(f - k.f) <= 2 * h)) { mute.push(s.n + ' (' + k.obj + ' at f' + k.f + ')'); break }
  }
  const few = a => a.slice(0, 4).join(', ') + (a.length > 4 ? ' and ' + (a.length - 4) + ' more' : '');
  if (lin.length) bad.push('cheap motion in shots ' + few(lin) + ': every move needs anticipation, an arc with ease, overshoot, follow-through and settle, never constant speed');
  if (flatL.length) bad.push('flat light in shots ' + few(flatL) + ': give each shot one focal spot (or focus by contrast) and contact shadows');
  if (mute.length) bad.push('silent motion in shots ' + few(mute) + ': put a Foley sound on every hit, whoosh and arrival');
  const d = S.map(s => s.f1 - s.f0);
  for (let i = 0; i + 5 <= d.length; i++) { const w = d.slice(i, i + 5); if (Math.max(...w) / Math.min(...w) < 1.15) { bad.push('shots ' + S[i].n + ' to ' + S[i + 4].n + ' are all about the same length: vary the rhythm'); break } }
  return bad;
}
export function clip(o, P) {
  const { r, move, img } = parts(o, P);
  return 'Animate this exact picture and keep its drawing, faces, objects and materials unchanged. Style in motion: ' + o.name + '. The move this style is known for: ' + dot(move) +
    ' Movement: ' + dot(r.moves) + ' Camera: ' + dot(r.camera) + ' Timing: ' + (r.hold > 1 ? 'each drawing or pose is held for ' + r.hold + ' frames at ' + r.fps + ' frames per second' : r.fps < 20 ? 'stepped at ' + r.fps + ' frames per second' : r.fps + ' frames per second, natural weight') +
    '. One action from start to finish, then hold. Do not show: ' + r.avoid + ', ' + img.negative.split(', ').slice(0, 5).join(', ') + ', new objects, changing faces, cuts inside the clip, text, watermark.';
}

const mmss = t => { const s = Math.round(t * 10) / 10; return s.toFixed(1) + 's' };
// A director (scripts/directors.json) changes what is shown, in what order, from where, for how long and how it sounds.
// The style still decides how every frame looks.
export function direction(D, { seconds = 30, shape = '16:9' } = {}) {
  const vertical = shape === '9:16' || seconds <= 60;
  return [
    '## Directed like ' + D.name,
    'The style decides how each frame looks. The director decides what is shown, in what order, from where, for how long and how it sounds. Follow both.',
    'Vision: ' + dot(D.vision),
    'Story shape: ' + dot(D.story) + ' The story beats below are this director\'s, not the style\'s.',
    'Camera: ' + dot(D.camera), 'Light and colour: ' + dot(D.light), 'Editing: ' + dot(D.edit), 'Sound and music: ' + dot(D.sound), 'Words: ' + dot(D.words), 'People on screen: ' + dot(D.actors),
    ...(D.crew ? ['Crew methods (methods only, never their scenes, music or titles): camera and light as ' + D.crew.camera.who + ': ' + dot(D.crew.camera.methods) + ' Music as ' + D.crew.music.who + ': ' + dot(D.crew.music.methods) + ' Cutting as ' + D.crew.cut.who + ': ' + dot(D.crew.cut.methods) + ' Design as ' + D.crew.design.who + ': ' + dot(D.crew.design.methods) + ' Every shot, department by department: node scripts/treat.mjs --director ' + D.id + ' --idea "..."'] : []),
    'Signature moves (use at least two): ' + D.moves.map(m => m.replace(/[.]$/, '')).join('; ') + '.',
    (vertical ? 'For a Short: ' + dot(D.short) + ' For a longer version: ' + dot(D.explainer) : 'For an explainer: ' + dot(D.explainer) + ' For a Short: ' + dot(D.short)),
    D.needs === 'footage' ? 'Needs: real filmed people and places. With pictures only, keep the structure and the sound and say plainly that it is a reconstruction.' : D.needs === 'archive' ? 'Needs: archive you have the rights to. Never make fake archive look real; label anything reconstructed.' : '',
    'Avoid: ' + dot(D.avoid) + ' Direct in their spirit with your own subject, invented people and your own pictures and music.'
  ].filter(Boolean).join('\n');
}

// free tools that make each recipe well; each has a method guide in guides/tools/ (guides/engines.md compares them)
const TOOLS_FOR = {"cg":["blender","mpfb","mixamo","rhubarb"],"toon3d":["blender","godot","mpfb","mixamo","rhubarb"],"blendershot":["blender"],"exploded":["blender"],"medical":["blender"],"shockcg":["blender"],"spacecg":["blender","unreal"],"miniature":["blender"],"simulation":["blender","unreal","bevy"],"sizes":["blender"],"clay":["blender"],"stopobj":["blender"],"toys":["blender"],"cgfilm":["blender","unreal","metahuman","mpfb","mixamo"],"lowpolygame":["blender","godot","threejs","unity"],"buildup":["blender"],"building":["blender"],"cinema":["unreal","metahuman","resolve"],"gameplay":["unreal","godot","unity","mixamo"],"photolive":["unreal","resolve"],"aiscene":["unreal"],"avatar":["metahuman"],"pixel":["godot","threejs"],"iso":["godot","threejs"],"cardgame":["godot"],"generative":["bevy","threejs"],"abstract":["bevy"],"algo":["bevy","motion-canvas","manim"],"network":["bevy","motion-canvas"],"stick":["threejs","pencil2d","rhubarb"],"crude":["threejs","pencil2d"],"marker":["threejs"],"chalk":["threejs"],"flat":["threejs","motion-canvas","synfig"],"icons":["threejs","motion-canvas"],"kinetic":["threejs","remotion","hyperframes"],"ascii":["threejs"],"hud":["threejs"],"line":["threejs"],"papercut":["threejs","synfig"],"collage":["threejs","remotion"],"captions":["remotion","hyperframes"],"chart":["remotion","motion-canvas","manim"],"race":["remotion","motion-canvas"],"map":["remotion"],"mapfly":["remotion"],"borders":["remotion"],"document":["remotion"],"slides":["remotion","hyperframes","motion-canvas"],"scrolly":["remotion","hyperframes"],"broadcast":["remotion","hyperframes"],"credits":["remotion","hyperframes"],"evidence":["remotion"],"interface":["hyperframes"],"retroui":["hyperframes"],"schematic":["motion-canvas","manim"],"lightboard":["motion-canvas","manim"],"math":["manim","motion-canvas","threejs"],"puppet":["synfig","rhubarb"],"silhouette":["synfig"],"toon":["synfig","opentoonz","rhubarb"],"limited":["synfig","opentoonz","rhubarb"],"corporate":["synfig","rhubarb"],"anime":["opentoonz","rhubarb"],"animefilm":["opentoonz"],"goldenage":["opentoonz"],"rubber":["opentoonz"],"chibi":["opentoonz"],"webtoon":["opentoonz"],"donghua":["opentoonz"],"rotoscope":["opentoonz","natron"],"oil":["krita"],"watercolor":["krita"],"inkwash":["krita"],"pastel":["krita"],"storybook":["krita","grease-pencil"],"sketch":["krita","pencil2d","grease-pencil"],"gnovel":["krita","grease-pencil"],"storytime":["krita"],"flipbook":["pencil2d"],"pencil":["pencil2d"],"hybrid":["grease-pencil"],"edit":["resolve","kdenlive-shotcut"],"host":["resolve","kdenlive-shotcut"],"walkhost":["resolve"],"field":["resolve"],"noirfilm":["resolve"],"handheld":["resolve"],"tv":["resolve"],"archive":["resolve"],"memeclip":["kdenlive-shotcut"],"brainrot":["kdenlive-shotcut"],"phone":["kdenlive-shotcut"],"vfxhost":["natron"],"fxlight":["natron"],"fxmatter":["natron"],"wojak":["rhubarb"],"memechar":["rhubarb"],"battlemap":["threejs"],"ball":["threejs"],"screen":["threejs"],"comic":["threejs","krita"],"page":["threejs","krita","remotion"],"morph":["threejs","blender"],"geometric":["threejs"],"optical":["threejs"],"surreal":["threejs","krita"],"folkart":["threejs","krita"],"mural":["threejs","krita"],"manuscript":["threejs","krita"],"scroll":["threejs","krita"],"woodblock":["threejs"],"mosaic":["threejs"],"print":["threejs"],"poster":["threejs"],"swiss":["threejs"],"wave":["threejs"],"punk":["threejs"],"cute":["threejs"],"memelayout":["threejs"],"fxtrans":["threejs"],"audioviz":["threejs","remotion"],"spray":["threejs","krita"],"action":["threejs","krita"],"dream":["threejs","krita"],"aesthetic":["threejs"],"eduretro":["threejs"],"symmetry":["threejs"],"performance":["threejs"],"photo":["resolve"],"timelapse":["resolve"],"highspeed":["resolve"],"macro":["resolve"],"micro":["resolve"],"bench":["resolve"],"sensor":["resolve"],"photoold":["resolve"],"phototime":["resolve"],"abstractphoto":["resolve"],"analog":["resolve"],"liminal":["resolve"],"foundfoot":["resolve"],"fashion":["resolve"],"garden":["resolve"],"subculture":["resolve"],"silentfilm":["resolve"],"animalmeme":["resolve"],"folkhorror":["resolve"],"bodyhorror":["resolve"],"pagehorror":["resolve"],"puppetstop":["blender"],"fiber":["blender"],"sand":["blender"],"pupmech":["blender"],"toyoptic":["blender"],"relief":["blender"],"glass":["blender"],"vase":["blender"],"ceramic":["blender"],"textile":["blender"],"metalglass":["blender"],"woodpaper":["blender"],"ephemeral":["blender"],"aimorph":["natron"]}, TOOL_NAME = {"blender":"Blender","unreal":"Unreal Engine","metahuman":"MetaHuman","godot":"Godot","bevy":"Bevy (Rust)","threejs":"the built-in kit (canvas, three.js)","unity":"Unity","remotion":"Remotion","hyperframes":"HyperFrames","motion-canvas":"Motion Canvas","manim":"Manim","synfig":"Synfig","opentoonz":"OpenToonz","krita":"Krita","pencil2d":"Pencil2D","grease-pencil":"Blender Grease Pencil","resolve":"DaVinci Resolve","kdenlive-shotcut":"Kdenlive or Shotcut","natron":"Natron","mpfb":"MPFB","mixamo":"Mixamo","rhubarb":"Rhubarb Lip Sync"};
export const toolsFor = rid => (TOOLS_FOR[rid] || []).map(k => TOOL_NAME[k] + ' (guides/' + (k === 'remotion' ? 'remotion.md' : 'tools/' + k + '.md') + ')');
export function video(o, P, subject, { seconds = 30, shape = '16:9', director: D } = {}) {
  const { r, recipe, move, hand, img } = parts(o, P), d = detail(o, P, subject, shape), S = shots(o, P, seconds, D && D.beats), X = sheet(o, P, S, D); X.pace = pace(X);
  if (D) d.prompt = d.prompt.replace(/^(STYLE: .*)$/m, '$1\nDIRECTION (as far as the style allows): framed and lit in this director\'s manner: ' + dot(D.look) + ' ' + dot(D.light) + ' Invented people and an invented scene, never a frame from their films.');
  const way = { code: 'Drawn in code. No video model and no credits.', model: 'A video model animates one approved still per shot. This may cost credits: quote the price and wait for a yes. Free way: cut the still into layers and move them in code, see step 3.', edit: 'Cut together from stills, documents or footage the user may use. Animated in code where needed. No video model is required.', blender: 'Built and rendered in Blender (Cycles), free on this computer. No video model and no credits. Read guides/blender.md first.' }[r.way];
  return [
    '# ' + o.name + ': ' + subject + (D && !o.name.startsWith('Directed like') ? ', directed like ' + D.name : ''),
    'Recipe: ' + recipe + ' | ' + seconds + ' s, ' + shape + ', ' + r.fps + ' fps' + (r.hold > 1 ? ', drawings held ' + r.hold + ' frames' : '') + ' | finish: ' + r.finish,
    '', '## How it is made', way, dot(r.make), ...(toolsFor(recipe).length ? ['Free tools that make it well (offer two or three, the maker picks; guides/engines.md): ' + toolsFor(recipe).join(', ') + '.'] : []), '',
    '## What makes it this style', dot(move) + (hand ? '' : ' Read the look again before drawing and add anything the style is known for that this line misses.'), 'Look: ' + dot(o.look),
    ...(D ? ['', direction(D, { seconds, shape })] : []),
    '', '## From the maker (before any line is written)', 'Ask for the raw material in one message: a voice memo or notes telling it as to a friend, the one thing only they know or saw, what they think about it, and a line they would really say. The model shapes, cuts and times it; it never invents their experiences, opinions or jokes. Where only the maker can answer, write [YOU: the question] instead of making it up.', 'Then at least two rounds led by the maker: they read it aloud and mark lines cut, flat or not me, and only marked lines are rewritten. Stills the same way: 3 or 4 versions, they pick one and say in one line what is wrong.',
    '', '## Story', ...(seconds >= 8 && seconds < 20 ? ['Short arc: the triple hook in the first ' + mmss(S[2].to) + ', one question and one headfake, then the payoff by ' + mmss(S[S.length - 2].from) + ' and a tease. No time for loops: every shot is a turn.'] : []), ...(seconds >= 20 ? ['Retention arc: triple hook in the first ' + mmss(S[2].to) + ', then a loop every 10 to 15 s (Stakes > Question > Headfake > Rehook), each loop one step bigger, then the payoff and a tease. Intensity (in brackets, out of 100) starts at 70 and climbs. The style\'s own beats are what the loops are about.'] : []), ...S.map(s => s.n + '. ' + mmss(s.from) + ' to ' + mmss(s.to) + '  ' + (s.role === 'BEAT' ? s.what : '[' + s.intensity + '] ' + s.what)),
    'Write one spoken line per shot (about ' + Math.round(seconds * 2.4) + ' words in total if there is a voice), starting with its label in brackets, e.g. [HEADFAKE]. Replace each beat with something true about the subject. Check facts, names, dates and shapes before drawing.',
    '', '## Action sheet (what every object does, frame by frame)', sheetText(X), '', 'Pace check: ' + (X.pace.length ? 'FIX: ' + X.pace.join('; ') : 'passes (hook in time, a rehook at least every 15 s, nothing dead for 4 s, shot lengths vary)') + '. To use the sheet in film.html and check it again after edits: node scripts/sheet.mjs ' + o.slug + ' --subject "..." --seconds ' + seconds + ' --json sheet.json, then node scripts/pace.mjs sheet.json',
    '', '## Rules of motion', 'Moves: ' + dot(r.moves), 'Camera: ' + dot(r.camera) + (D ? ' Directed: ' + dot(D.camera) : ''), 'Cuts: ' + dot(r.cuts) + (D ? ' Directed: ' + dot(D.edit) : ''), 'Words on screen: ' + dot(r.type), 'Sound: ' + dot(r.sound) + (D ? ' Directed: ' + dot(D.sound) : ''), 'Keep out: ' + dot(r.avoid),
    '', '## Key still prompt (make one, get it approved, then the rest)', d.prompt, 'NEGATIVE: ' + d.negative,
    '', '## Motion prompt for each clip (only when a video model is used)', clip(o, P), 'Use the approved still as the first frame. 4 to 6 seconds. One action per clip.',
    '', '## Steps',
    '1. Write the shot list above from the maker\'s raw material, with no [YOU: ...] left open, and show it to them.',
    '2. Make the key still or draw one finished frame. Compare it with the style page picture.',
    ...(r.way === 'blender' ? ['3. Write the shot brief (guides/blender.md), build it in Blender, and render one 4K still at the hero moment. Fix it against the key still before showing it.', '4. Time one frame, then render the frames in the background under node scripts/watch.mjs (under three hours in all).', '5. ffmpeg -framerate 30 -i frames/frame_%04d.png -c:v libx264 -pix_fmt yuv420p -crf 14 picture.mp4, then add the voice and music the user wants.', '6. node scripts/finish.mjs picture.mp4 film.mp4 --style ' + o.slug + ' --audio sound.wav'] : [
      '3. ' + (r.way === 'code' ? 'Build film.html with scripts/kit.js. Every frame is a pure function of time.' : 'Animate each approved still (model), or build film.html that moves its cut layers (free). Join the shots in story order.'),
      '4. node scripts/render.mjs film.html picture.mp4 --fps ' + r.fps + ' --hold ' + r.hold + ' --shape ' + shape,
      '5. node scripts/sound.mjs film.html sound.wav   (add the voice and music the user wants)',
      '6. node scripts/finish.mjs picture.mp4 film.mp4 --style ' + o.slug + ' --audio sound.wav'
    ]),
    '7. node scripts/review.mjs film.mp4   then node scripts/pace.mjs film.mp4 (dead stretches and even cuts in the real film), then look at the contact sheet.',
    '', '## Accept it only if', '- ' + dot(r.check), '- ' + up(move.split(/[;,]/)[0].trim()) + ' is visible.', '- ' + dot(up(img.medium)), '- A stranger could name the style from three random frames.', '- It makes sense muted, and every word stays up long enough to read twice.',
    ...(D ? D.check.map(c => '- ' + dot(c) + ' (direction)') : []),
  ].join('\n');
}

export const MAKER = "FROM THE MAKER (fill these in before the prompt is used; without them it is a well-dressed generic draft):\n- The detail only you would put in: a real object, place, gesture or mistake you have seen. It goes in SUBJECT.\n- The feeling or the joke in one line, in your own words.\n- One picture you love for this, and one thing it must never look like.\nThen make 3 or 4, pick one, say in one line what is wrong with it, change only that, and stop when you would post it.";

// Two styles in one picture: a gives the drawing and the layout, b gives colour, light and surface.
export function mix(a, b, P, subject, shape = '16:9') {
  const A = detail(a, P, subject, shape), B = detail(b, P, subject, shape), key = l => l.split(':')[0], from = new Set(['PALETTE', 'LIGHT AND TONE', 'SURFACE']);
  const lines = B.prompt.split('\n'), pick = k => lines.find(l => key(l) === k);
  const prompt = A.prompt.split('\n').map(l => key(l) === 'STYLE' ? l.replace(/ This is the rule.*/, '') + ' Combined with ' + b.name + ': ' + dot(b.look) + (parts(b, P).own ? ' ' + dot(up(parts(b, P).own)) : '') + ' The first style owns the drawing, figures and layout. The second owns the colour, light and surface. One picture, not two halves.' : from.has(key(l)) ? pick(key(l)) || l : l).join('\n');
  const gone = B.negative.split(', '), out = new Set(A.negative.split(', ').filter(x => !/(colou?r|shading|fill|palette|monochrome|texture|grain|mixed styles)/.test(x)));
  ['two separate pictures', 'split screen', 'style changing halfway across the frame', ...gone.filter(x => A.negative.includes(x))].forEach(x => { if (x !== 'mixed styles') out.add(x) });
  return { prompt, negative: [...out].join(', ') };
}
