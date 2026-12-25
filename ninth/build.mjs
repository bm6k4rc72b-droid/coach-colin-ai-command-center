// node build.mjs: bundles src/ into game.js and copies the two typefaces next to it
import { build } from 'esbuild'; import { copyFileSync, mkdirSync } from 'node:fs'; import { dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
process.chdir(dirname(fileURLToPath(import.meta.url))); mkdirSync('assets', { recursive: true });
await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'esm', target: 'es2022', outfile: 'game.js', legalComments: 'none' });
for (const w of [500, 700]) copyFileSync(`node_modules/@fontsource/chakra-petch/files/chakra-petch-latin-${w}-normal.woff2`, `assets/petch${w}.woff2`); copyFileSync('node_modules/@fontsource/six-caps/files/six-caps-latin-400-normal.woff2', 'assets/sixcaps.woff2'); console.log('built');
