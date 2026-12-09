// Headless render: starts the Motion Canvas editor, presses Render in Chromium and waits for output/project.mp4.
// Usage: npm run render   (needs Playwright + Chromium; the preinstalled ones in cloud sessions work)
const { spawn } = require('node:child_process');
const { existsSync, statSync, rmSync } = require('node:fs');
const { join } = require('node:path');
const { chromium } = require('playwright');
const out = join(__dirname, 'output', 'project.mp4'), port = 9123;
(async () => {
  rmSync(out, { force: true });
  const vite = spawn(process.execPath, [join(__dirname, 'node_modules', 'vite', 'bin', 'vite.js'), '--port', String(port), '--strictPort'], { cwd: __dirname, stdio: 'ignore' });
  try {
    for (let i = 0; i < 60; i++) { try { await fetch(`http://localhost:${port}/`); break; } catch { await new Promise((r) => setTimeout(r, 500)); } }
    const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1400, height: 900 } });
    await p.goto(`http://localhost:${port}/`); await p.getByRole('button', { name: /^render$/i }).first().click({ timeout: 60000 });
    let last = -1;
    for (let i = 0; i < 600; i++) { await new Promise((r) => setTimeout(r, 1000)); if (existsSync(out)) { const s = statSync(out).size; if (s > 0 && s === last) break; last = s; } }
    await b.close();
    console.log(existsSync(out) ? `Rendered ${out}` : 'Render did not finish'); process.exitCode = existsSync(out) ? 0 : 1;
  } finally { vite.kill(); }
})();
