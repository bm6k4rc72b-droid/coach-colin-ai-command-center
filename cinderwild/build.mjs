// Joins src/*.js in order, bundles three.js, and writes one self-contained page: cinderwild.html
import { build } from 'esbuild'; import { readFileSync as R, readdirSync, writeFileSync } from 'node:fs';
const here = new URL('.', import.meta.url).pathname, src = readdirSync(here + 'src').filter(f => f.endsWith('.js')).sort().map(f => R(here + 'src/' + f, 'utf8')).join('\n');
const out = await build({ stdin: { contents: "import * as THREE from 'three';\nimport { flipbooks } from '../tools/mantaflow/flip.js';\n" + src, resolveDir: here, loader: 'js' }, bundle: true, minify: true, format: 'esm', target: 'es2022', write: false, legalComments: 'inline' });
const font = (fam, file, w) => `@font-face{font-family:"${fam}";font-weight:${w};font-display:swap;src:url(data:font/woff2;base64,${R(here + 'node_modules/@fontsource/' + file).toString('base64')}) format("woff2")}`;
const fonts = [font('Grenze Gotisch', 'grenze-gotisch/files/grenze-gotisch-latin-700-normal.woff2', 700), ...[500, 700].map(w => font('Alegreya Sans', `alegreya-sans/files/alegreya-sans-latin-${w}-normal.woff2`, w))].join('');
const html = R(here + 'template.html', 'utf8').replace('/*__FONTS__*/', () => fonts).replace('/*__MODELS__*/', () => R(here + 'assets/models.bin').toString('base64')).replace('/*__COLIN__*/', () => R(here + 'assets/colin.bin').toString('base64')).replace('/*__GAME__*/', () => out.outputFiles[0].text.replace(/<\/script/g, '<\\/script'));
writeFileSync(here + 'cinderwild.html', html); console.log('cinderwild.html', (html.length / 1e6).toFixed(2), 'MB');
