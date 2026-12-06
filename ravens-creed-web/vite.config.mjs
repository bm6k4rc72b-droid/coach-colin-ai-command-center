// Vite dev server for Raven's Creed: `npm run dev` rebuilds the single-file game whenever src/*.js or template.html
// changes and reloads the browser. Bare imports resolve to the pinned packages in node_modules, so development works
// offline; the shipped ravens-creed.html keeps its CDN importmap.
import { defineConfig } from 'vite';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const here = dirname(fileURLToPath(import.meta.url));
const nm = (p) => join(here, 'node_modules', p);
const rebuild = () => execFileSync(process.execPath, [join(here, 'build.mjs')], { stdio: 'inherit' });
function gameBuild() {
  return {
    name: 'ravens-creed-build',
    configureServer(server) {
      rebuild();
      server.watcher.add([join(here, 'src'), join(here, 'template.html')]);
      server.watcher.on('change', (f) => {
        if (!/[\\/]src[\\/].*\.js$|template\.html$/.test(f)) return;
        try { rebuild(); server.ws.send({ type: 'full-reload' }); } catch (e) { server.config.logger.error(String(e)); }
      });
    },
    // drop the CDN importmap in dev so Vite's resolver serves the local packages instead
    transformIndexHtml(html) { return html.replace(/<script type="importmap">[\s\S]*?<\/script>/, ''); },
  };
}
export default defineConfig({
  root: here,
  plugins: [gameBuild()],
  resolve: {
    alias: [
      { find: /^three\/addons\//, replacement: nm('three/examples/jsm/') },
      { find: /^rapier$/, replacement: nm('@dimforge/rapier3d-compat/rapier.es.js') },
      { find: /^meshopt$/, replacement: nm('meshoptimizer/meshopt_simplifier.js') },
    ],
    dedupe: ['three'],
  },
  optimizeDeps: { exclude: ['@dimforge/rapier3d-compat'] },
  server: { open: '/ravens-creed.html', watch: { ignored: ['**/index.html', '**/ravens-creed.html'] } },
});
