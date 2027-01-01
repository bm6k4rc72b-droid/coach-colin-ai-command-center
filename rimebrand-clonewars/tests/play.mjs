// Headless play of Clone Wars: The Outer Rim. SHOT=dir saves pictures.
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
const SH = process.env.SHOT || '';
const url = pathToFileURL(new URL('../index.html', import.meta.url).pathname).href + '?test&hold';
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 960, height: 540 } })).newPage();
const errs = [];
p.on('pageerror', e => errs.push(e.message));
p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
await p.goto(url, { timeout: 120000 });
await p.waitForFunction(() => window.RB || /could not start/.test(document.body.innerText), null, { timeout: 90000 });
const fail = await p.evaluate(() => /This page could not start.*/.exec(document.body.innerText));
if (fail) throw Error(fail[0]);
await p.addStyleTag({ content: '#load{display:none!important}' });
const shot = async n => { if (!SH) return; await p.evaluate(() => { document.querySelector('#load')?.classList.add('off'); for (let i = 0; i < 4; i++) RB.renderAll(); }); await p.screenshot({ path: SH + '/' + n + '.png', timeout: 60000 }); };
const ev = (f, a) => p.evaluate(f, a);
let bad = 0;
const ok = (n, v, x = '') => { console.log((v ? 'ok   ' : 'FAIL ') + n + (x !== '' ? '  ' + x : '')); if (!v) bad++; };

const title = await ev(() => ({ title: document.title, h1: document.querySelector('h1').textContent, mode: RB.G.mode }));
ok('title screen', title.title.includes('Clone Wars') && title.h1 === 'Clone Wars' && title.mode === 'title', JSON.stringify(title));
await shot('clonewars-title');

await ev(() => { RB.store.coat = 'anakin'; RB.dress('anakin'); RB.store.view = 'out'; RB.begin(0); RB.view(true); RB.igniteToggle(true); for (let i = 0; i < 24; i++) RB.step(1 / 30); });
const anakin = await ev(() => ({ coat: RB.store.coat, saber: RB.saber.on, obj: RB.story.obj()[0], look: !!RB.bodyA.cwRoot }));
ok('Anakin starts the span', anakin.coat === 'anakin' && anakin.saber && anakin.look && /cave-in|span|Ignite/i.test(anakin.obj), JSON.stringify(anakin));
await shot('clonewars-anakin');

await ev(() => { RB.dress('obiwan'); RB.view(true); for (let i = 0; i < 12; i++) RB.step(1 / 30); });
const obi = await ev(() => ({ coat: RB.store.coat, look: !!RB.bodyA.cwRoot }));
ok('Obi-Wan is playable', obi.coat === 'obiwan' && obi.look, JSON.stringify(obi));
await shot('clonewars-obiwan');

await ev(() => {
  RB.dress('anakin'); RB.view(true); RB.me.pos.set(0, .1, 20); RB.me.inv = 99;
  RB.FOES.slice().forEach(f => f.drop && f.drop()); RB.FOES.length = 0;
  new RB.Foe('guard', 0, 23, { ry: Math.PI, wake: 1 });
  new RB.Foe('berserker', 2.2, 24, { ry: Math.PI, wake: 1 });
  RB.cam.yaw = 0; RB.cam.pitch = .05;
  for (let i = 0; i < 20; i++) RB.step(1 / 30);
  RB.press('M0'); for (let i = 0; i < 10; i++) RB.step(1 / 30); RB.release('M0');
});
const fight = await ev(() => ({ n: RB.FOES.filter(f => f.alive()).length, names: RB.FOES.map(f => f.n), hp: RB.FOES.map(f => f.hp) }));
ok('droids take saber hits', fight.n >= 1 && fight.names.every(n => /droid|B1|B2/i.test(n)) && fight.hp.some(h => h < 200), JSON.stringify(fight));
await shot('clonewars-combat');

await ev(() => { RB.begin(0); RB.store.run = { cp: 6, lv: 4, xp: 0, pts: 0, perks: {}, pot: 2, gold: 0, wreck: 0, rune: 0 }; RB.begin(1); RB.view(true); RB.me.pos.set(0, .1, 123); for (let i = 0; i < 8; i++) RB.step(1 / 30); });
const late = await ev(() => { const n = (() => { for (let i = 0; i < 280; i++) { RB.step(1 / 30); if (RB.drake && RB.drake.st === 'stand') return i; } return 0; })(); return { n, name: RB.drake && RB.drake.n, story: RB.story.s }; });
ok('Grievous lands in the court', late.n > 0 && /Grievous/.test(late.name || ''), JSON.stringify(late));
await shot('clonewars-grievous');

await ev(() => { RB.warBegin(0); RB.view(true); for (let i = 0; i < 30; i++) RB.step(1 / 30); });
const war = await ev(() => ({ id: RB.W && RB.W.id, name: RB.W && RB.W.n, allies: RB.ALLIES.map(a => a.n), foes: RB.FOES.filter(f => f.alive()).map(f => f.n).slice(0, 4), folk: RB.CWOPEN ? RB.CWOPEN.folk.length : 0, splat: !!(RB.CWOPEN && RB.CWOPEN.splat) }));
ok('Geonosis battle starts with clones and droids', war.id === 0 && war.name === 'Geonosis' && war.allies.includes('Captain Rex') && war.foes.some(n => /droid/i.test(n)), JSON.stringify(war));
ok('civilians and a splat backdrop are in the war', war.folk >= 3 && war.splat, JSON.stringify(war));
await shot('clonewars-geonosis');

await ev(() => { RB.warBegin(1); RB.view(true); RB.me.pos.set(RB.W.ox, RB.H(RB.W.ox, 10) + .1, 10); for (let i = 0; i < 16; i++) RB.step(1 / 30); });
const fel = await ev(() => ({ id: RB.W && RB.W.id, flora: !!(RB.CWOPEN && RB.CWOPEN.flora && RB.CWOPEN.flora.children.length) }));
ok('Felucia grows WeedsJS cover', fel.id === 1 && fel.flora, JSON.stringify(fel));
await shot('clonewars-felucia');

ok('no page errors', !errs.length, errs.slice(0, 4).join(' | '));
await b.close();
console.log(bad ? bad + ' FAILED' : 'ALL PASS');
process.exit(bad ? 1 : 0);
