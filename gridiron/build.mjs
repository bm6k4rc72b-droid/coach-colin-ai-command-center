// One bundle, tree shaken and minified: the whole game in a single file.
import * as esbuild from 'esbuild';
const view = process.argv[2] === 'view', out = await esbuild.build({ absWorkingDir: new URL(".", import.meta.url).pathname, entryPoints: [view ? 'tests/viewer.js' : 'src/main.js'], bundle: true, minify: !view, format: 'iife', target: 'es2022', outfile: view ? process.argv[3] : 'game.js', legalComments: 'none', metafile: true, logLevel: 'error', external: ['node:module', 'module', 'fs', 'path', 'url'], alias: { three: new URL('node_modules/three', import.meta.url).pathname }, define: { 'import.meta.url': '""' } });
console.log(Object.keys(out.metafile.outputs)[0], (Object.values(out.metafile.outputs)[0].bytes / 1024).toFixed(0) + ' kB');
