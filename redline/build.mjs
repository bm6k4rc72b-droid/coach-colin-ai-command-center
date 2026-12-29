// One bundle, tree shaken and minified: the whole game in a single file.
import * as esbuild from 'esbuild';
const out = await esbuild.build({
  entryPoints: ['src/main.js'],
  bundle: true, minify: true, format: 'iife', target: 'es2022',
  outfile: 'game.js', legalComments: 'none', treeShaking: true,
  metafile: true, logLevel: 'info',
});
const bytes = Object.values(out.metafile.outputs)[0].bytes;
console.log('game.js', (bytes / 1024).toFixed(0) + ' kB');
