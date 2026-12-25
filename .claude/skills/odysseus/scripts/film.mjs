// node film.mjs <style> [folder] [--still a.png,b.png] [--seconds 9] [--draw yes] [--subject "words"] [--scene harbour]
// Writes a film.html you can render at once. Every style works.
// no --still  : the style's own sample picture, built on screen the way that style is made (a look test)
// --still     : your pictures, one per shot, made with the style's image prompt
// --draw yes  : no pictures at all, a rough scene drawn in code for you to redraw
import './oops.js'; // plain-English errors
import fs from 'fs'; import path from 'path'; import { args, need } from './browser.mjs'; import { look, pictureStyle } from './looks.mjs';
import { put, say } from './handkeep.mjs';
const a = args(process.argv.slice(2)), slug = a._[0], l = slug && look(slug);
if (!l) { console.error('node film.mjs <style> [folder] [--still a.png,b.png] [--seconds 9] [--draw yes]\nFind a style first: node find.mjs "words"'); process.exit(1) }
const dir = a._[1] || slug, here = f => new URL(f, import.meta.url), T = +(a.seconds || 9), P = l.plan; fs.mkdirSync(dir, { recursive: true });
// written through handkeep.mjs: what the maker changed by hand in an earlier version stays, and a clash is said instead of overwritten
const keep = (f, t) => { const r = put(path.join(dir, f), t); if (!['new', 'same', 'written'].includes(r.how) || r.old) console.log(say(path.join(dir, f), r)); if (r.how === 'clash' || r.how === 'aside') process.exitCode = 2 };
const use = f => keep(f, fs.readFileSync(here(f), 'utf8')), head = `<!doctype html><meta charset="utf-8"><title>${l.name.replace(/[<&]/g, '')}</title><body style="margin:0;background:#000;overflow:hidden"><canvas id="c"></canvas>`, notes = `// ${l.name} | ${l.fps} fps, each drawing held ${l.hold}
// The move that belongs to this style: ${P.move}
// Must be visible: ${P.own}. Never: ${P.avoid}`;
const music = { ...l.music, to: T - .6 };
if (a.draw) {
  ['engine.js', 'scenes.js'].forEach(use); const scene = a.scene || l.scene, st = { name: l.name, slug, subject: a.subject || 'A new story', palette: l.palette, engine: l.engine, seed: l.seed, seconds: T, camera: l.camera, fit: l.fit, reveal: l.reveal, sounds: [{ t: 0, type: l.bed, gain: .35 }], music };
  keep('film.html', `${head}
<script src="engine.js"></script><script src="scenes.js"></script>
<script>
${notes}
const STYLE = ${JSON.stringify(st, null, 1)};
// Draw the user's subject here, far layers first. S.layer(depth 0..1, c => ...) is 1280 wide and S.h high.
// Use S.role.sky, sky2, sun, far, mid, near, water, skin, a, b, hair, dark, light, accent, wall, roof.
// Parts: scenes.person, scenes.parts.house, tree, boat, hills, sky. Start from a copy of scenes.${scene} in scenes.js.
window.film = engine(document.getElementById('c'), STYLE, S => scenes.${scene}(S));
</script>`);
} else {
  use('picture.js'); let list = (a.still || '').split(',').filter(Boolean), src = [];
  if (!list.length) { const own = here('../../../../docs/img/' + slug + '.jpg'), to = path.join(dir, 'style.jpg'); if (fs.existsSync(own)) fs.copyFileSync(own, to); else { const r = await fetch('https://raw.githubusercontent.com/shihaanhussain/odysseus/main/docs/img/' + slug + '.jpg').catch(() => ({})); if (!r.ok) { console.error((r.status ? 'This style has no sample picture.' : 'The sample picture needs the internet, which is blocked here.') + ' Make one with its prompt and pass --still, or use --draw yes.'); process.exit(1) } fs.writeFileSync(to, Buffer.from(await r.arrayBuffer())) } src = ['style.jpg'] }
  else need(...list), src = list.map((f, i) => { const n = 'shot' + (i + 1) + path.extname(f); fs.copyFileSync(f, path.join(dir, n)); return n });
  const ST = pictureStyle(l, src, T);
  keep('film.html', `${head}
<script src="picture.js"></script>
<script>
${notes}
// build: rack paint wash line tiles inks rake pixel panels tape scan ignite cut glass stop | camera: push pull pan rise hand lock | crop: [x, y, zoom]
window.film = picture(document.getElementById('c'), ${JSON.stringify(ST, null, 1)});
</script>`);
}
console.log(`wrote ${path.join(dir, 'film.html')} | ${a.draw ? 'a rough start drawn in code | material: ' + l.material : (a.still ? 'your pictures' : 'the style sample') + ' | build: ' + l.build}`);
console.log(`next: render.mjs film.html picture.mp4 --fps ${l.fps} --hold ${l.boil ? 1 : l.hold}, then sound.mjs, then finish.mjs --style ${slug} --keepmotion yes`);
