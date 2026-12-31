// Clone Wars smoke test. SHOT=dir saves pictures.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = (() => { try { return createRequire('/')('playwright'); } catch { return createRequire(import.meta.url)('playwright'); } })();
const SH = process.env.SHOT;
if (SH) mkdirSync(SH, { recursive: true });
const errs = [];
const browser = await chromium.launch({ channel: 'chrome', args: ['--ignore-gpu-blocklist', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }).catch(() => chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }));
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
page.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
page.on('pageerror', e => errs.push(e.message));
await page.goto(new URL('../clonewars/clonewars.html', import.meta.url).href + '?test');
await page.waitForFunction(() => window.CW && CW.ready && document.querySelector('#load.off'), null, { timeout: 60000 });
await page.waitForTimeout(400);
const shot = async name => { if (SH) await page.screenshot({ path: `${SH}/${name}.png` }); };
await shot('clonewars-title');
await page.evaluate(() => CW.startDesert({ jedi: true }));
await page.waitForFunction(() => CW.G.mode === 'play');
await page.waitForTimeout(300);
await page.evaluate(() => CW.wheel(true));
await shot('clonewars-order-wheel');
await page.evaluate(() => { CW.wheel(false); CW.command('Rex, hold here', 'text'); });
const ordered = await page.evaluate(() => CW.MATES.some(m => m.id === 'rex' && m.order && m.order.act === 'hold'));
await page.evaluate(() => { CW.shotCombat(); });
await page.waitForTimeout(120);
await shot('clonewars-combat');
await page.evaluate(() => { CW.collapseTower(); for (let i = 0; i < 10; i++) CW.step(1 / 30); });
await page.waitForTimeout(150);
await shot('clonewars-tower');
const state = await page.evaluate(() => ({ mode: CW.G.mode, tower: CW.TOWER.down, order: CW.MATES.find(m => m.id === 'rex')?.order?.act || '', mates: CW.MATES.length, foes: CW.FOES.length, aces: CW.tone, n8: CW.n8(), path: CW.MISSION.path }));
const bad = errs.filter(e => !/SwiftShader|GPU stall|Automatic fallback|motion pack/i.test(e));
console.log(JSON.stringify({ state, ordered, errors: bad }, null, 2));
await browser.close();
if (!ordered || !state.tower || state.mates < 4 || state.foes < 4 || !state.aces || bad.length) {
  console.error('FAIL');
  process.exit(1);
}
console.log('ALL PASS');
