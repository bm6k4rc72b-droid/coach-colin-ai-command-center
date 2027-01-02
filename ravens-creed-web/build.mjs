// Builds index.html (artifact fragment) and ravens-creed.html (standalone page): concatenates src/*.js into one module
// and inlines the Drowned Oath dialogue graphs from the Unreal package, so the browser game runs the same JSON.
import { existsSync, readFileSync, readdirSync, writeFileSync, mkdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const dlgDir = join(here, '..', 'ravens-creed', 'Content', 'Data', 'Dialogue');
const dlg = {};
for (const f of readdirSync(dlgDir).filter((f) => f.endsWith('.json'))) { const g = JSON.parse(readFileSync(join(dlgDir, f), 'utf8')); dlg[g.Id] = g; }
const code = readdirSync(join(here, 'src')).filter((f) => f.endsWith('.js')).sort().map((f) => `// ---- ${f} ----\n` + readFileSync(join(here, 'src', f), 'utf8')).join('\n')
  .replace('/*__FLIP__*/ null', () => '(() => { ' + ['sheets', 'flip'].map((f) => readFileSync(join(here, '..', 'tools', 'mantaflow', f + '.js'), 'utf8')).join('\n').replace(/^import .*$/gm, '').replace(/^export /gm, '') + '\nreturn flipbooks; })()')
  .replace('/*__DLG__*/ {}', () => JSON.stringify(dlg))
  ;
const tpl = readFileSync(join(here, 'template.html'), 'utf8');
const glb = (inline) => code.replace(/\/\*__([A-Z]+)_GLB__\*\/ ''/g, (m, name) => { const n = name.toLowerCase(), f = join(here, 'assets', n + '.glb'); return !existsSync(f) ? "''" : inline ? JSON.stringify(readFileSync(f).toString('base64')) : JSON.stringify('url:assets/' + n + '.glb.txt'); });
// standalone page: one file with the models inlined as base64; artifact page: models published as files beside it
// Effekseer runtime and effects (vendor/effekseer): one JSON pack of base64 files, inline in the standalone page and
// published as build/fxpack.txt beside the artifact page
const fxDir = join(here, 'vendor', 'effekseer'), fx = {};
const walk = (d, pre) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p, pre + f + '/'); else if (!/\.(md)$|^LICENSE$/.test(f)) fx[pre + f] = readFileSync(p).toString('base64'); } };
if (existsSync(fxDir)) walk(fxDir, '');
const fxJson = JSON.stringify(fx); mkdirSync(join(here, 'build'), { recursive: true }); writeFileSync(join(here, 'build', 'fxpack.txt'), fxJson);
const fxp = (s, inline) => s.replace("/*__FXPACK__*/ ''", () => (inline ? JSON.stringify(fxJson) : JSON.stringify('url:fxpack.txt')));
// the Saber Lab's recorded sound font (vendor/saber-audio, lossless FLAC): same scheme, build/saberpack.txt beside the artifact
const sbDir = join(here, 'vendor', 'saber-audio'), sb = {};
if (existsSync(sbDir)) for (const f of readdirSync(sbDir).filter((f) => f.endsWith('.flac')).sort()) sb[f.replace(/\.flac$/, '')] = readFileSync(join(sbDir, f)).toString('base64');
const sbJson = JSON.stringify(sb); writeFileSync(join(here, 'build', 'saberpack.txt'), sbJson);
const sbp = (s, inline) => s.replace("/*__SABERPACK__*/ ''", () => (inline ? JSON.stringify(sbJson) : JSON.stringify('url:saberpack.txt')));
// the recorded world one-shots Howler.js plays (vendor/game-audio: Lumina SFX renders, FLAC): build/sfxpack.txt
const gaDir = join(here, 'vendor', 'game-audio'), ga = {};
if (existsSync(gaDir)) for (const f of readdirSync(gaDir).filter((f) => /\.(flac|mp3)$/.test(f)).sort()) ga[f.replace(/\.(flac|mp3)$/, '')] = readFileSync(join(gaDir, f)).toString('base64');
const gaJson = JSON.stringify(ga); writeFileSync(join(here, 'build', 'sfxpack.txt'), gaJson);
const gap = (s, inline) => s.replace("/*__SFXPACK__*/ ''", () => (inline ? JSON.stringify(gaJson) : JSON.stringify('url:sfxpack.txt')));
// the Arc of Aurvangr's Poly Haven CC0 textures (vendor/polyhaven, JPEG): build/wzpack.txt
const phDir = join(here, 'vendor', 'polyhaven'), ph = {};
if (existsSync(phDir)) for (const f of readdirSync(phDir).filter((f) => f.endsWith('.jpg')).sort()) ph[f.replace(/\.jpg$/, '')] = readFileSync(join(phDir, f)).toString('base64');
const phJson = JSON.stringify(ph); writeFileSync(join(here, 'build', 'wzpack.txt'), phJson);
const php = (s, inline) => s.replace("/*__WZPACK__*/ ''", () => (inline ? JSON.stringify(phJson) : JSON.stringify('url:wzpack.txt')));
const html = php(gap(sbp(fxp(tpl.replace('/*__GAME__*/', () => glb(true)), true), true), true), true), lite = php(gap(sbp(fxp(tpl.replace('/*__GAME__*/', () => glb(false)), false), false), false), false);
writeFileSync(join(here, 'index.html'), lite);
writeFileSync(join(here, 'ravens-creed.html'), '<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"></head><body>\n' + html + '\n</body></html>\n');
console.log('index.html', (lite.length / 1024).toFixed(0), 'KB; ravens-creed.html', (html.length / 1024).toFixed(0), 'KB;', Object.keys(dlg).length, 'dialogue graphs');
