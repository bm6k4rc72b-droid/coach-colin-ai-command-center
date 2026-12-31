// Gridiron '90 smoke test. SHOT=dir saves pictures.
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
await page.goto(new URL('../gridiron90/gridiron90.html', import.meta.url).href + '?test');
await page.waitForFunction(() => window.G90 && G90.ready, null, { timeout: 60000 });
const shot = async name => { if (SH) await page.screenshot({ path: `${SH}/${name}.png` }); };
await shot('gridiron90-title');
await page.click('#playbtn');
await page.waitForSelector('#select.on');
await page.click('[data-team=sf]');
await page.waitForFunction(() => G90.G.phase === 'presnap' || document.querySelector('#call.on'));
await shot('gridiron90-kickoff');
await page.evaluate(() => { if (document.querySelector('#call.on')) document.querySelector('#plays button').click(); else G90.kickNow(); });
await page.waitForTimeout(400);
// Put the ball in play and run a few snaps.
await page.evaluate(() => {
  const G = G90.G;
  G.poss = 'sf'; G.dir = 1; G.ballOn = 35; G.down = 1; G.toGo = 10; G.phase = 'call';
  G90.beginCall();
});
await page.waitForSelector('#call.on');
await shot('gridiron90-playcall');
await page.evaluate(() => { document.querySelector('#plays button').click(); G90.snapBall(); for (let n = 0; n < 18; n++) G90.step(1 / 30); G90.render(); });
await shot('gridiron90-gameplay');
for (let i = 0; i < 3; i++) {
  await page.evaluate(() => {
    const G = G90.G;
    if (G.phase === 'call' || document.querySelector('#call.on')) document.querySelector('#plays button')?.click();
    if (G.phase !== 'live') G90.snapBall();
    for (let n = 0; n < 50; n++) G90.step(1 / 30);
  });
  await page.waitForTimeout(80);
}
await page.evaluate(() => {
  G90.G.holdDead = 1;
  G90.G.poss = 'sf'; G90.G.dir = 1; G90.G.ballOn = 35; G90.G.down = 1; G90.G.toGo = 10;
  G90.beginCall();
  document.querySelector('#plays button').click();
  G90.snapBall();
  G90.forceBigHit();
  G90.step(0.03);
  G90.render();
});
await shot('gridiron90-hit');
await page.evaluate(() => { document.querySelector('#call').classList.remove('on'); G90.viewCrowd(); });
await shot('gridiron90-crowd');
const state = await page.evaluate(() => ({ phase: G90.G.phase, plays: G90.G.plays, jolt: G90.jolt(), players: G90.G.players.length, flat: G90.G.players.filter(p => p.flat > 0 || p.rag).length, montana: G90.ROSTER.sf.some(p => p[2] === 'Joe Montana' && p[1] === 16), elway: G90.ROSTER.den.some(p => p[2] === 'John Elway' && p[1] === 7) }));
const bad = errs.filter(e => !/SwiftShader|GPU stall|Automatic fallback/.test(e));
console.log(JSON.stringify({ state, errors: bad }, null, 2));
await browser.close();
if (!state.montana || !state.elway || state.players < 20 || !state.jolt || bad.length) {
  console.error('FAIL');
  process.exit(1);
}
console.log('ALL PASS');
