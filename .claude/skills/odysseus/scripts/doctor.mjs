// node doctor.mjs : what works on this machine, with how to get the rest
import './oops.js'; // plain-English errors
import { spawnSync } from 'child_process'; import fs from 'fs'; import path from 'path'; import { findBrowser, open, fileUrl, temp } from './browser.mjs';
const say = (ok, what, fix) => { console.log((ok ? 'ok   ' : 'MISSING ') + what + (ok ? '' : ': ' + fix)); return ok };
const has = c => !spawnSync(c, ['-version'], { stdio: 'ignore' }).error;
say(+process.versions.node.split('.')[0] >= 18, 'Node ' + process.versions.node, 'needs 18 or newer');
const ff = say(has('ffmpeg') && has('ffprobe'), 'ffmpeg and ffprobe', 'install ffmpeg (winget install ffmpeg, brew install ffmpeg, apt-get install ffmpeg)');
let br = false, cv = false; const { canvasLib, INSTALL } = await import('./canvas.mjs');
// a browser's very first start on a cold machine can take longer than its answer limit: one more try before calling it missing
const probe = async () => { const dir = temp(), f = path.join(dir, 'a.html'); fs.writeFileSync(f, '<canvas></canvas><script>window.film={seconds:1,draw(){}}</script>'); try { const b = await open(fileUrl(f), 320, 180); const ok = (await b.shot()).length > 100; await b.close(); return [b, ok] } finally { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }) } };
try { let r; try { r = await probe() } catch (e) { if (!/did not (answer|start)/.test(e.message)) throw e; console.log('...the browser was slow to start, trying once more'); r = await probe() } const [b, ok] = r; if (b.engine === 'canvas') cv = ok; else br = say(ok, 'browser ' + findBrowser(), '') } catch (e) { say(false, 'browser', e.message) }
// no browser: 2D films drawn with kit.js still render, on a canvas from npm
if (!br) cv = say(cv || !!canvasLib(), 'no-browser renderer (@napi-rs/canvas): films drawn with kit.js', 'run ' + INSTALL);
const mp4 = ff && (br || cv);
console.log(`Search, prompts and plans: yes. film.html pages: yes. MP4 films: ${!mp4 ? 'no, not yet' : br ? 'yes' : 'yes for films drawn with kit.js (2D), not for film.mjs pages, which need WebGL'}.`);
if (!mp4) console.log('Until that is fixed, give the user film.html and say it is not an MP4. Do not draw the film again in other code (Python, Pillow, a new canvas): that loses the style.');
// facts that go out of date: say which ones are due for a check (scripts/fresh.json)
try { const F = JSON.parse(fs.readFileSync(new URL('./fresh.json', import.meta.url), 'utf8')), now = Date.now(), due = F.items.filter(i => (now - Date.parse(i.checked)) / 864e5 > i.days);
  console.log(due.length ? `\nOut of date (${due.length} of ${F.items.length}): check these before trusting them, then update the date in scripts/fresh.json:\n` + due.map(i => `  ${i.what}: last checked ${i.checked}, in ${i.where}. Re-check: ${i.recheck}`).join('\n') : `\nAll ${F.items.length} fast-changing facts were checked within their time (scripts/fresh.json).`) } catch (e) { console.log('fresh.json unreadable: ' + e.message) }
