// Builds rimebrand-clonewars/index.html. Reads shared engine and assets; does not write outside this folder.
import { build } from 'esbuild';
import { readFileSync as R, readdirSync, writeFileSync } from 'node:fs';
const here = new URL('.', import.meta.url).pathname, titans = new URL('../titans/', import.meta.url).pathname;
const js = d => readdirSync(d).filter(f => f.endsWith('.js')).sort().map(f => R(d.replace(/\/?$/, '/') + f, 'utf8')).join('\n');
const font = (fam, id, w) => `@font-face{font-family:"${fam}";font-weight:${w};font-display:swap;src:url(data:font/woff2;base64,${R(`${titans}node_modules/@fontsource/${id}/files/${id}-latin-${w}-normal.woff2`).toString('base64')}) format("woff2")}`;
const SCRIPT = (cls, dir, f, n = f.replace(/\.\w+$/, '')) => `<script type="application/octet-stream" class="${cls}" data-n="${n}">${R(dir + f).toString('base64')}</script>`;
const A = titans + 'rime/assets/';
const bins = readdirSync(titans + 'assets').filter(f => f.startsWith('rime-')).sort().map(f => `<script type="application/octet-stream" class="mdl">${R(titans + 'assets/' + f).toString('base64')}</script>`).join('\n');
const bodies = 'berserker bjorn cutthroat eirik grani hild paladin pilgrim ranger shogun shroud sigrid sumelder sumskadi sumsurtr thorvald ulfhild wolfhead wraith'.split(' ').map(n => SCRIPT('rvn', titans + 'assets/raven/', n + '.bin')).join('\n') + '\n' + readdirSync(titans + 'assets/faces').map(f => SCRIPT('face', titans + 'assets/faces/', f)).join('\n');
const humans = 'corin maud bastian hettie'.split(' ').map(n => SCRIPT('rvn', titans + 'assets/human/', n + '.bin', 'h_' + n)).join('\n');
const packed = [...readdirSync(A + 'tex').map(f => SCRIPT('tex', A + 'tex/', f)), ...readdirSync(A + 'sfx').map(f => SCRIPT('snd', A + 'sfx/', f)), SCRIPT('moves', A, 'moves.bin'), SCRIPT('stride', A, 'stride.bin'), SCRIPT('cast', here + 'assets/', 'cast.bin')].join('\n');
const src = "import * as THREE from 'three';\nimport RAPIER from '@dimforge/rapier3d-compat';\nimport { MeshoptSimplifier as SIMPLE } from 'meshoptimizer/simplifier';\nimport WARLINES from './lines.json';\nconst WINDON = 0;\n" + js(titans + 'shared') + '\n' + js(here + 'src');
const out = await build({ stdin: { contents: src, resolveDir: here, loader: 'js' }, nodePaths: [titans + 'node_modules'], loader: { '.json': 'json' }, bundle: true, minify: true, format: 'esm', target: 'es2022', write: false, legalComments: 'inline', logLevel: 'error' });
const seaw = '\n<script type="text/plain" id="seaw">' + (await build({ entryPoints: [titans + 'shared/gpu/sea.js'], bundle: true, minify: true, format: 'iife', target: 'es2022', write: false, legalComments: 'inline', logLevel: 'error' })).outputFiles[0].text.replace(/<\/script/g, '<\\/script') + '</script>';
const fonts = [['Saira Condensed', 'saira-condensed', 600], ['Saira Condensed', 'saira-condensed', 700], ['Saira', 'saira', 500]].map(f => font(...f)).join('');
const html = R(here + 'template.html', 'utf8').replace('/*__FONTS__*/', () => fonts).replace('<!--__MODELS__-->', () => bins + '\n' + packed + '\n' + bodies + '\n' + humans + seaw).replace('/*__GAME__*/', () => out.outputFiles[0].text.replace(/<\/script/g, '<\\/script'));
writeFileSync(here + 'index.html', html);
console.log('index.html', (html.length / 1e6).toFixed(2), 'MB');
