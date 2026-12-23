// Builds both games into single self-contained pages: node build.mjs [assize|fault]
import { build } from 'esbuild'; import { readFileSync as R, readdirSync, writeFileSync } from 'node:fs';
const here = new URL('.', import.meta.url).pathname, js = d => readdirSync(here + d).filter(f => f.endsWith('.js')).sort().map(f => R(here + d + '/' + f, 'utf8')).join('\n');
const font = (fam, id, w) => `@font-face{font-family:"${fam}";font-weight:${w};font-display:swap;src:url(data:font/woff2;base64,${R(`${here}node_modules/@fontsource/${id}/files/${id}-latin-${w}-normal.woff2`).toString('base64')}) format("woff2")}`;
const GAMES = { assize: { out: 'last-assize.html', fonts: [['Big Shoulders Display', 'big-shoulders-display', 800], ['Spectral', 'spectral', 500], ['Spectral', 'spectral', 700]] }, fault: { out: 'faultborn.html', fonts: [['Unbounded', 'unbounded', 700], ['Hanken Grotesk', 'hanken-grotesk', 500], ['Hanken Grotesk', 'hanken-grotesk', 700]] } };
for (const [k, g] of Object.entries(GAMES)) {
  if (process.argv[2] && process.argv[2] !== k) continue; const out = await build({ stdin: { contents: "import * as THREE from 'three';\nimport RAPIER from '@dimforge/rapier3d-compat';\n" + js('shared') + '\n' + js(k + '/src'), resolveDir: here, loader: 'js' }, bundle: true, minify: true, format: 'esm', target: 'es2022', write: false, legalComments: 'inline', logLevel: 'error' });
  const bins = readdirSync(here + 'assets').filter(f => f.startsWith(k + '-')).sort().map(f => `<script type="application/octet-stream" class="mdl">${R(here + 'assets/' + f).toString('base64')}</script>`).join('\n');
  const html = R(`${here}${k}/template.html`, 'utf8').replace('/*__FONTS__*/', () => g.fonts.map(f => font(...f)).join('')).replace('<!--__MODELS__-->', () => bins).replace('/*__GAME__*/', () => out.outputFiles[0].text.replace(/<\/script/g, '<\\/script')); writeFileSync(`${here}${k}/${g.out}`, html); console.log(g.out, (html.length / 1e6).toFixed(2), 'MB');
}
