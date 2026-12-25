// A tiny driver for an installed Chrome or Edge. No packages to install.
import './oops.js'; // plain-English errors
import { spawn, spawnSync } from 'child_process'; import fs from 'fs'; import os from 'os'; import path from 'path'; import { pathToFileURL } from 'url';
const env = process.env, home = os.homedir(), win = process.platform === 'win32';
const ls = d => { try { return fs.readdirSync(d).sort().reverse().map(x => path.join(d, x)) } catch { return [] } };
// a launcher script can point at a browser that was never installed (as /usr/bin/chromium does in some containers): such a script must answer --version
const runs = p => { if (win) return true; try { const fd = fs.openSync(p, 'r'), h = Buffer.alloc(2); fs.readSync(fd, h, 0, 2, 0); fs.closeSync(fd); if (h.toString() !== '#!') return true } catch { return true } return spawnSync(p, ['--version'], { stdio: 'ignore', timeout: 15000 }).status === 0 };
// the first Chrome, Edge or Chromium found: CHROME, the usual places, PATH, then Playwright and Puppeteer downloads
export function findBrowser({ requireChrome = false } = {}) {
  if (requireChrome) {
    if (!env.CHROME || !fs.statSync(env.CHROME, { throwIfNoEntry: false })?.isFile())
      throw Error('Set CHROME to the headless browser executable before running Studio tests.');
    return env.CHROME;
  }
  const spots = [env.CHROME, ...[env.PROGRAMFILES, env['PROGRAMFILES(X86)'], env.LOCALAPPDATA].filter(Boolean).flatMap(p => [p + '/Google/Chrome/Application/chrome.exe', p + '/Microsoft/Edge/Application/msedge.exe', p + '/Chromium/Application/chrome.exe']),
    ...['/Applications', home + '/Applications'].flatMap(p => [p + '/Google Chrome.app/Contents/MacOS/Google Chrome', p + '/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', p + '/Chromium.app/Contents/MacOS/Chromium']),
    ...(env.PATH || env.Path || '').split(path.delimiter).filter(Boolean).flatMap(p => ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge', 'chrome', 'msedge'].map(n => path.join(p, n + (win ? '.exe' : ''))))];
  const exe = spots.find(p => p && fs.existsSync(p) && runs(p)); if (exe) return exe;
  for (const d of [env.PLAYWRIGHT_BROWSERS_PATH, home + '/.cache/ms-playwright', home + '/Library/Caches/ms-playwright', env.LOCALAPPDATA && env.LOCALAPPDATA + '/ms-playwright', home + '/.cache/puppeteer/chrome', home + '/.cache/puppeteer/chrome-headless-shell'].filter(Boolean))
    for (const v of ls(d)) for (const k of ls(v)) for (const n of ['chrome', 'chrome.exe', 'headless_shell', 'chrome-headless-shell', 'chrome-headless-shell.exe', 'Chromium.app/Contents/MacOS/Chromium', 'Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing']) if (fs.existsSync(path.join(k, n))) return path.join(k, n);
}
const HELP = 'It needs Chrome, Edge or Chromium. Set CHROME to its path, or run: npx playwright install chromium';
// talks to the browser over a pipe, so it also works where the network is blocked
async function start(exe, w, h, extra, listen) {
  const dir = temp();
  const proc = spawn(exe, ['--headless=new', '--remote-debugging-pipe', '--user-data-dir=' + dir, '--hide-scrollbars', '--mute-audio', '--disable-dev-shm-usage', '--disable-accelerated-2d-canvas', ...(env.FILM_GPU === '1' ? [] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']), '--no-first-run', '--no-default-browser-check', '--disable-background-networking', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--allow-file-access-from-files', '--force-device-scale-factor=1', `--window-size=${w},${h}`, ...extra, 'about:blank'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
  const [tx, rx] = [proc.stdio[3], proc.stdio[4]]; tx.on('error', () => { }); rx.on('error', () => { });
  const gone = new Promise(r => { proc.once('exit', r); proc.once('error', r) });
  const close = async () => { proc.kill(); await Promise.race([gone, new Promise(r => setTimeout(r, 5000))]); try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }) } catch { } };
  let id = 0, sid, parts = []; const wait = new Map(), errors = [];
  const got = m => { if (m.id) { const p = wait.get(m.id); wait.delete(m.id); if (p) m.error ? p[1](Error(m.error.message)) : p[0](m.result) } else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); else if (m.method === 'Inspector.targetCrashed') fail('the page crashed'); if (!m.id && listen) listen(m) };
  rx.on('data', d => { for (let k; (k = d.indexOf(0)) >= 0; d = d.subarray(k + 1)) { parts.push(d.subarray(0, k)); const t = Buffer.concat(parts).toString(); parts = []; got(JSON.parse(t)) } if (d.length) parts.push(d) });
  const fail = t => { for (const p of wait.values()) p[1](Error(t)); wait.clear() };
  let dead = false; gone.then(() => { dead = true; fail('browser closed') });
  const LIMIT = 1000 * +(env.FILM_CDP_TIMEOUT || 180);
  const capture = async params => { for (let i = 0; ; i++) { try { return await send('Page.captureScreenshot', params, Math.min(LIMIT, 30000)) } catch (e) { if (i >= 2 || !/did not answer/.test(e.message)) throw e; await send('Runtime.evaluate', { expression: 'new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(1))))', awaitPromise: true }).catch(() => { }); } } };
  const send = (method, params = {}, limit = LIMIT) => new Promise((a, b) => { if (dead) return b(Error('browser closed')); const n = ++id, tm = setTimeout(() => { if (wait.delete(n)) b(Error(`the browser did not answer ${method} in ${limit / 1000} s (a busy machine, or a page that never finishes a frame). FILM_CDP_TIMEOUT raises the limit`)) }, limit); tm.unref?.(); wait.set(n, [v => { clearTimeout(tm); a(v) }, e => { clearTimeout(tm); b(e) }]); tx.write(JSON.stringify({ id: n, method, params, ...(sid ? { sessionId: sid } : {}) }) + '\0') });
  const limit = (p, t) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(Error('browser did not answer')), t).unref())]);
  try {
    const { targetId } = await limit(send('Target.createTarget', { url: 'about:blank' }), 20000);
    sid = (await limit(send('Target.attachToTarget', { targetId, flatten: true }), 10000)).sessionId;
    await limit(send('Runtime.evaluate', { expression: '1' }), 10000);
  } catch (e) { await close(); throw e }
  return { send, capture, errors, close };
}
export async function open(url, w, h) {
  // no working browser: play 2D pages with @napi-rs/canvas instead (FILM_ENGINE=canvas forces it)
  const exe = env.FILM_ENGINE === 'canvas' ? null : findBrowser();
  if (!exe) { const { openCanvas, canvasLib, INSTALL } = await import('./canvas.mjs'); if (canvasLib() || env.FILM_ENGINE === 'canvas') return openCanvas(url, w, h); throw Error('No browser found. ' + HELP + '. Or, for films drawn with kit.js, run: ' + INSTALL) }
  // inside a container or another program's sandbox the browser cannot start its own; it only opens the local film page
  const st = await start(exe, w, h, []).catch(() => start(exe, w, h, ['--no-sandbox'])).catch(async e => { const { openCanvas, canvasLib } = await import('./canvas.mjs'); if (canvasLib()) return { canvas: await openCanvas(url, w, h) }; throw Error(`${exe} did not start (${e.message}). If this tool runs commands in a sandbox, allow this command to run outside it. ${HELP}`) });
  if (st.canvas) return st.canvas; const { send, capture, errors, close } = st;
  const run = async expression => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value };
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url });
  for (let i = 0; ; i++) { if (errors.length) { await close(); throw Error(errors[0]) } if (await run('!!(window.film&&document.readyState==="complete")').catch(() => false)) break; if (i > 150) { await close(); throw Error('the page never set window.film') } await new Promise(r => setTimeout(r, 100)) }
  await run('Promise.all([document.fonts.ready, window.film.ready]).then(()=>1)');
  // wait until the drawing has reached the screen, otherwise the shot can be the frame before
  await run('window.paint=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(1)))),1');
  return { run, errors, close, shot: async format => Buffer.from((await capture(format === 'png' ? { format } : { format: 'jpeg', quality: 95 })).data, 'base64') };
}
// any web page (not a film page): init scripts run before the page's own, busy() counts requests still loading,
// shot(clip) takes a PNG of part of the page. Used by framestudy.mjs capture.
export async function openPage(url, w, h, { init = [], args: extra = [], features = [], requireChrome = false } = {}) {
  const exe = findBrowser({ requireChrome }); if (!exe) throw Error('No browser found. ' + HELP);
  const loading = new Set(), listen = m => { const id = m.params?.requestId; if (m.method === 'Network.requestWillBeSent') loading.add(id); else if (m.method === 'Network.loadingFinished' || m.method === 'Network.loadingFailed') loading.delete(id) };
  const st = await start(exe, w, h, extra, listen).catch(() => start(exe, w, h, [...extra, '--no-sandbox'], listen)).catch(e => { throw Error(`${exe} did not start (${e.message}). If this tool runs commands in a sandbox, allow this command to run outside it. ${HELP}`) });
  const { send, capture, errors, close } = st;
  const run = async expression => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value };
  try {
    await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    if (features.length) await send('Emulation.setEmulatedMedia', { features });
    for (const source of init) await send('Page.addScriptToEvaluateOnNewDocument', { source });
    await send('Page.navigate', { url });
    for (let i = 0; ; i++) { if (await run('document.readyState==="complete"').catch(() => false)) break; if (i > 300) throw Error('the page did not finish loading in 30 s: ' + url); await new Promise(r => setTimeout(r, 100)) }
    await run('document.fonts.ready.then(()=>1)');
  } catch (e) { await close(); throw e }
  return { run, send, errors, close, busy: () => loading.size, shot: async clip => Buffer.from((await capture({ format: 'png', ...(clip ? { clip: { ...clip, scale: 1 } } : {}), captureBeyondViewport: false })).data, 'base64') };
}
export const sizes = { '16:9': [1920, 1080], '9:16': [1080, 1920], '1:1': [1080, 1080], '4:5': [1080, 1350], '4:3': [1440, 1080] };
export function args(list) { const a = { _: [] }; for (let i = 0; i < list.length; i++) list[i].startsWith('--') ? a[list[i].slice(2)] = list[++i] : a._.push(list[i]); return a }
// the system's temporary folder, or the current one where a sandbox blocks it
export function temp() { for (const d of [os.tmpdir(), '.']) try { return path.resolve(fs.mkdtempSync(path.join(d, 'film-'))) } catch { } throw Error('This command may not write files. If commands run in a sandbox, allow this one to run outside it.') }
// stops in plain words when a file is missing, or a tool is
export function need(...files) { for (const f of files) if (f && !fs.existsSync(f)) throw Error('File not found: ' + path.resolve(f)) }
for (const e of ['uncaughtException', 'unhandledRejection']) process.on(e, x => { console.error(x?.code === 'ENOENT' && /^spawn/.test(x.syscall || '') ? x.path + ' is not installed. Run doctor.mjs to see how to get it.' : x?.message || String(x)); process.exit(1) });
export const fileUrl = f => { need(f); return pathToFileURL(path.resolve(f)).href };
