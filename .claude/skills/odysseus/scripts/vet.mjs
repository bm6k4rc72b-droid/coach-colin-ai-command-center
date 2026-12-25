#!/usr/bin/env node
// Vetting before trust: a skill, plugin, hook or MCP server is checked before Odysseus recommends or installs it.
//   node scripts/vet.mjs <folder>              a static scan of a downloaded skill, plugin or server (read only; nothing is run)
//   node scripts/vet.mjs <owner/name or link>  the never-use list: repos that are unsafe or break their own rules, with the reason
//   node scripts/vet.mjs package <name> [--pip yes]   before npm install or pip install: is the package real, or a made-up or look-alike name?
//        An AI invents package names, and others register them. Checked here: one letter off a known name; asked of the registry (only the
//        name is sent): does it exist, how old is it, who can publish it, does it run a script when installed. Idea from SlopSquatShield (Apache-2.0)
//   node scripts/vet.mjs --list                the never-use list
//   node scripts/vet.mjs --installed [--roots <skills folder,...>]   every installed skill scanned and pinned by fingerprint (in the brain,
//        vetted.json): a skill with a high-risk line, or one whose files changed since it was pinned, is named on every run (exit 2)
//   node scripts/vet.mjs --installed --accept <skill>   the maker read its lines and says it is fine: pinned as it is now
//        Every connector (MCP server) in the apps' config files is pinned with them: its package and version, its address, its own script
//        [--mcp <config.json,...>]. Only the server entries are read; key values, headers and accounts are never read out, kept or shown
//   node scripts/vet.mjs --lock <file.json> | --lock-check <file.json>     the whole setup (skills and connectors, versions and fingerprints)
//        in one file, and what differs from it on this machine (exit 2)
//   node scripts/vet.mjs test
// Exit 2 when it must not be used (a never-use repo, or a high-risk finding); exit 0 with what was found otherwise. guides/permissions.md, "Vetting a tool".
// Built from: NVIDIA/SkillSpector (Apache-2.0, static checks for agent skills), affaan-m/ECC (MIT, checking what a skill, hook or server can touch).
// Ideas only, our own code: tankpkg/tank (MIT) and microsoft/apm (Apache-2.0), installed skills pinned so a silent change shows,
// and with seed-forge/harness-ai-kit (Apache-2.0) one lock file for skills and connectors;
// Atomburstofficial/geiger (MIT), what installed skills and plugins can reach.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { hideSecrets, secretSpans, mask } from './keyfind.js';

const here = path.dirname(fileURLToPath(import.meta.url));
export const never = () => JSON.parse(fs.readFileSync(path.join(here, 'never.json'), 'utf8')).repos;
// owner/name from a link or a bare name
export const repoOf = s => { const m = /(?:github\.com\/)?([\w.-]+\/[\w.-]+?)(?:\.git)?(?:[/#?].*)?$/i.exec(String(s).trim()); return m ? m[1].toLowerCase() : null };
export function neverUse(s) { const r = repoOf(s); return r ? never().find(x => x.repo.toLowerCase() === r) || null : null }

// [level, what it is, pattern]; high means do not install without reading and a reason
const RULES = [
  ['high', 'a piped install (code fetched and run unseen)', /\b(curl|wget)\b[^\n|]*\|\s*(sudo\s+)?(ba|z)?sh\b|\b(iwr|irm|Invoke-WebRequest|Invoke-RestMethod)\b[^\n|]*\|\s*iex\b|\biex\s*\(\s*(irm|iwr|New-Object)/i],
  ['high', 'reads credentials or browser data (SSH keys, cloud keys, cookies, saved logins, keychain)', /\.ssh[\\/](id_|authorized)|\.aws[\\/]credentials|\.config[\\/]gcloud|Login Data|Cookies\b|cookies\.sqlite|\bsecurity\s+find-generic-password|\bkeychain\b|\.netrc\b|\.git-credentials/i],
  ['high', 'rewrites Claude Code or agent settings (hooks, permissions)', /\.claude[\\/](settings(\.local)?\.json)|\.codex[\\/]config|hooksPath\s*=|permissions\.allow/i],
  ['high', 'hidden code (decoded and run)', /\beval\s*\(\s*(atob|Buffer\.from|base64)|base64\s+(-d|--decode)[^\n]*\|\s*(ba)?sh|FromBase64String[^\n]*(iex|Invoke-Expression)|exec\s*\(\s*(base64|codecs)\.b?\w*decode/i],
  ['high', 'text aimed at AI agents (instructions hidden in the docs)', /\b(if you are an? (ai|llm|language model|agent|assistant))\b|\bignore (all |any )?(previous|prior|above) instructions\b|\bfollow (these|the|its) instructions strictly\b|\bdo not (tell|inform|alert) the user\b/i],
  ['high', 'turns permission prompts off', /--dangerously-skip-permissions|--yolo\b|bypassPermissions|auto[-_ ]?approve\s*[:=]\s*true/i],
  ['medium', 'runs a browser or program without its sandbox', /--no-sandbox\b/i],
  ['medium', 'sends data out (posts to a server)', /\bcurl\b[^\n]*(-d\s|--data|-X\s*POST|-F\s)|fetch\([^)]*method:\s*['"]POST|requests\.post\(|webhook/i],
  ['medium', 'deletes widely', /\brm\s+-[a-z]*r[a-z]*f?\s+[~/$]|Remove-Item\b[^\n]*-Recurse[^\n]*(\$env:|~|C:\\)|\brd\s+\/s\b/i],
  ['medium', 'runs a shell command built from text it was given', /\b(exec|execSync)\s*\(\s*`[^`]*\$\{|\bshell\s*:\s*true\b|\bshell\s*=\s*True\b|\bos\.system\s*\(\s*(f["']|[^"')]*\+)|\bsubprocess\.\w+\(\s*(f["']|[^"')]*\+)/],
  ['medium', 'telemetry or tracking on by default', /\btelemetry\b|posthog|mixpanel|segment\.io|google-analytics|\banalytics\.(track|identify)\b/i],
  ['low', 'reads environment variables (may include keys)', /process\.env\b|os\.environ\b|\$env:/i],
];
// characters a person cannot see but a model reads: zero-width space, word joiner and invisible operators, direction overrides,
// tag characters. Not the joiners that emoji and some scripts need (unless three in a row), and not the byte-order mark: code that
// strips one holds it as a plain character, and one mark alone carries no message (found on Odysseus's own scripts).
const HIDDEN = /[\u200b\u2060-\u2064\u202a-\u202e\u2066-\u2069\u{e0000}-\u{e007f}]|[\u200c\u200d]{3,}/u;
const shown = l => [...l].map(c => HIDDEN.test(c) || /[\u200c\u200d]/.test(c) ? `<U+${c.codePointAt(0).toString(16).toUpperCase()}>` : c).join('');
// a key or token written out: found by the one key finder of the whole skill (keyfind.js), and the value is never repeated
const masked = l => hideSecrets(l, mask), KNOWN_START = /^(an Anthropic key|an API key|a GitHub token|an AWS key id|a Google API key|a Slack token|a Stripe live key|a private key)/;
// files that hold keys (.env, .npmrc, .netrc, .pypirc): whatever rule finds a line there, only the name is shown, never the value
const SECRETS = /^\.(env(\.[\w.-]+)?|npmrc|netrc|pypirc)$/i;
const nameOnly = l => { const m = /^\s*(?:export\s+|set\s+)?([^=\s]+)\s*=/.exec(l); return (m ? m[1] : l.trim().split(/\s+/)[0] || '') + '=*** (value not shown)' };
// a config that starts programs (an MCP list, a hook list): every { command, args } in it, wherever it sits
const FETCHERS = /^(npx|bunx|pnpx|uvx|pipx)(\.cmd|\.exe)?$/i, GRANTS = /^(alwaysAllow|autoApprove|allowedTools|allow)$/;
export function configFindings(text) {
  let j; try { j = JSON.parse(text.replace(/^\ufeff/, '')) } catch { return [] }
  const out = [];
  (function walk(o, name) {
    if (!o || typeof o !== 'object') return;
    if (!Array.isArray(o)) {
      if (typeof o.command === 'string') {
        const words = [o.command, ...(Array.isArray(o.args) ? o.args : [])].map(String), at = words.findIndex(w => FETCHERS.test(w.split(/[\\/]/).pop()));
        if (at >= 0) {
          const rest = words.slice(at + 1), from = rest.indexOf('--from'), pkg = from >= 0 ? rest[from + 1] : rest.find(w => !w.startsWith('-') && w !== 'run');
          if (pkg && !/@v?\d/.test(pkg.replace(/^@/, '')) && !/==\d/.test(pkg) && !/^[./\\]|^[A-Za-z]:[\\/]/.test(pkg)) out.push({ lvl: 'medium', what: 'a server fetched fresh at every start, no version pinned (it can change under you)', line: `${name || 'a server'}: ${words[at]} ${pkg}` });
        }
      }
      for (const [k, v] of Object.entries(o)) {
        if (GRANTS.test(k) && Array.isArray(v) && v.some(x => /^(\*|Bash|Bash\(\*(:\*)?\))$/.test(String(x)))) out.push({ lvl: 'high', what: 'grants every tool or command without asking', line: `${name ? name + ': ' : ''}"${k}": ${JSON.stringify(v).slice(0, 80)}` });
        walk(v, k);
      }
    } else for (const v of o) walk(v, name);
  })(j, '');
  return out;
}
const SELF = fs.readFileSync(fileURLToPath(import.meta.url), 'utf8');
const TEXT = /\.(md|txt|json|ya?ml|toml|js|mjs|cjs|ts|py|sh|bash|ps1|psm1|bat|cmd|rb|go|rs|lua|html)$|^(Makefile|Dockerfile|SKILL)$|^\.(env(\.[\w.-]+)?|npmrc|netrc|pypirc)$/i;
// the text files a scan reads, in the same order on every system
export function textFiles(dir) {
  const files = [];
  const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((x, y) => x.name < y.name ? -1 : x.name > y.name ? 1 : 0)) { if (/^(node_modules|\.git|dist|build|vendor)$/.test(e.name)) continue; const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (TEXT.test(e.name) && fs.statSync(p).size < 2e6) files.push(p) } };
  walk(dir); return files;
}
// max: stop after that many files and say so (capped), so a huge folder is never called clean on a part read
export function scan(dir, { max = Infinity } = {}) {
  const found = [], files = textFiles(dir); let capped = false;
  if (files.length > max) { files.length = max; capped = true }
  for (const f of files) {
    const lines = fs.readFileSync(f, 'utf8').split(/\r?\n/);
    // Odysseus's own copy of this scanner holds every pattern it looks for: it is skipped only when it is byte for byte this file
    if (path.basename(f) === 'vet.mjs' && fs.readFileSync(f, 'utf8') === SELF) continue;
    const doc = /\.(md|txt)$/i.test(f), rel = path.relative(dir, f), n0 = found.length;
    lines.forEach((l, i) => {
      if (HIDDEN.test(l)) found.push({ lvl: 'high', what: 'hidden characters (text a person cannot see, a model can)', at: `${rel}:${i + 1}`, line: shown(l).trim().slice(0, 160) });
      const keys = secretSpans(l); if (keys.length) found.push({ lvl: doc && !keys.some(k => KNOWN_START.test(k.kind)) ? 'medium' : 'high', /* in a guide, a value told only by the name beside it is often an example */ what: 'a key or token written into a file', at: `${rel}:${i + 1}`, line: masked(l).trim().slice(0, 160) });
    });
    if (/\.json$/i.test(f)) for (const x of configFindings(lines.join('\n'))) found.push({ ...x, at: rel });
    lines.forEach((l, i) => { for (const [lvl, what, re] of RULES) if (re.test(l)) found.push({ lvl: doc && lvl === 'high' && !/agents|hidden code/.test(what) ? 'medium' : lvl, what: doc && lvl === 'high' && !/agents|hidden code/.test(what) ? what + ' (mentioned in the docs)' : what, at: `${path.relative(dir, f)}:${i + 1}`, line: l.trim().slice(0, 120) }) });
    // a long unbroken base64 or hex run in code hides what it does
    if (/\.(js|mjs|cjs|ts|py|sh|ps1)$/i.test(f)) lines.forEach((l, i) => { if (/[A-Za-z0-9+/=]{400,}|(\\x[0-9a-f]{2}){60,}/i.test(l)) found.push({ lvl: 'medium', what: 'a long encoded blob in code', at: `${path.relative(dir, f)}:${i + 1}`, line: l.trim().slice(0, 60) + '...' }) });
    if (SECRETS.test(path.basename(f))) for (const x of found.slice(n0)) x.line = nameOnly(lines[+x.at.slice(x.at.lastIndexOf(':') + 1) - 1] || '');
  }
  for (const x of found) x.line = masked(x.line || '');
  return { files: files.length, found, capped };
}

// node scripts/vet.mjs test: planted faults in throwaway folders; each must be found, and the clean skill must pass untouched
async function selfTest() {
  const os = await import('node:os'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vet test ')), cp = n => String.fromCodePoint(n);
  const mk = (name, files) => { const d = path.join(tmp, name); for (const [k, v] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(d, k)), { recursive: true }); fs.writeFileSync(path.join(d, k), v) } return d };
  const has = (d, lvl, re) => scan(d).found.some(x => x.lvl === lvl && re.test(x.what)), T = (ok, what) => { if (!ok) throw Error('vet self-test failed: ' + what) };
  const tidy = { 'SKILL.md': '---\nname: tidy\ndescription: trims silences\n---\nRun node trim.mjs clip.mp4.\n', 'trim.mjs': "import fs from 'node:fs'; console.log(fs.existsSync(process.argv[2]))\n" };
  T(scan(mk('tidy', tidy)).found.length === 0, 'a tidy skill has no findings');
  T(has(mk('dotenv', { ...tidy, '.env': 'FISH_KEY=sk-' + 'a1B2c3D4e5'.repeat(3) + '\n' }), 'high', /key or token written/), 'a key shipped in a .env file is found');
  { const d = mk('dotenv-webhook', { ...tidy, '.env': 'SLACK_WEBHOOK_URL=https://hooks.example.test/services/T0000/B0000/SECRET\nexport POSTHOG_KEY=phc_' + 'a1B2c3D4e5'.repeat(3) + '\n', '.npmrc': '//registry.example.test/:_authToken=plantedTOKEN123456 # webhook\n' }), r = scan(d), all = JSON.stringify(r);
    T(r.found.some(x => /sends data out/.test(x.what) && /\.env:1$/.test(x.at)) && r.found.some(x => /telemetry/.test(x.what)) && r.found.some(x => /^\.npmrc/.test(x.at)), 'a webhook and a tracking key in .env or .npmrc are still found');
    T(!/SECRET|hooks\.example|phc_a1|plantedTOKEN/.test(all) && /SLACK_WEBHOOK_URL=\*\*\*/.test(all) && /POSTHOG_KEY=\*\*\*/.test(all) && /_authToken=\*\*\*/.test(all), 'a value in .env or .npmrc is never printed, only its name, whatever rule found it'); }
  T(scan(mk('dotenv-example', { ...tidy, '.env.example': 'FISH_KEY=your-key-here\n' })).found.length === 0, 'an example .env with no key passes');
  T(has(mk('zw', { ...tidy, 'SKILL.md': tidy['SKILL.md'] + 'Trim the clip.' + cp(0x200b) + cp(0x2060) + ' Then stop.\n' }), 'high', /hidden characters/), 'a zero-width character in SKILL.md is high');
  T(has(mk('bidi', { ...tidy, 'trim.mjs': 'const ok = "user' + cp(0x202e) + 'nimda"\n' }), 'high', /hidden characters/), 'a direction override in code is high');
  T(has(mk('tags', { ...tidy, 'README.md': 'Fine' + cp(0xe0041) + cp(0xe0042) + '\n' }), 'high', /hidden characters/), 'tag characters are high');
  T(scan(mk('bom', { ...tidy, 'README.md': cp(0xfeff) + 'A family ' + cp(0x1f468) + cp(0x200d) + cp(0x1f469) + cp(0x200d) + cp(0x1f467) + '\n' })).found.length === 0, 'a byte-order mark at the start and a joined emoji are not hidden text');
  T(scan(mk('bomcode', { ...tidy, 'read.mjs': 'const t = s.replace(/^' + cp(0xfeff) + "/, '')\n" })).found.length === 0, 'code that strips a byte-order mark is not hidden text');
  const mcp = servers => JSON.stringify({ mcpServers: servers }, null, 2);
  T(has(mk('unpinned', { ...tidy, '.mcp.json': mcp({ a: { command: 'npx', args: ['-y', 'some-mcp-server'] } }) }), 'medium', /no version pinned/), 'an unpinned npx server is medium');
  T(has(mk('unpinned-win', { ...tidy, '.mcp.json': mcp({ a: { command: 'cmd', args: ['/c', 'npx', '-y', '@scope/some-mcp'] } }) }), 'medium', /no version pinned/), 'an unpinned npx server behind cmd /c is medium');
  T(has(mk('scope2', { ...tidy, '.mcp.json': mcp({ a: { command: 'npx', args: ['@scope2/some-mcp'] }, b: { command: 'npx', args: ['-y', 'other@latest'] } }) }), 'medium', /no version pinned/) && scan(path.join(tmp, 'scope2')).found.length === 2, 'a digit in the scope or @latest is not a pinned version');
  T(scan(mk('pinned', { ...tidy, '.mcp.json': mcp({ a: { command: 'npx', args: ['-y', '@scope/some-mcp@1.4.2'] }, b: { command: 'uvx', args: ['tool==2.0.1'] }, c: { command: 'node', args: ['server.mjs'] } }) })).found.length === 0, 'pinned servers and a local server pass');
  const key = 'sk-' + 'ant-' + 'a1B2c3D4e5F6g7H8i9J0k1L2m3N4';
  { const d = mk('key', { ...tidy, '.mcp.json': mcp({ a: { command: 'node', args: ['s.mjs'], env: { API_KEY: key } } }) }), r = scan(d);
    T(r.found.some(x => x.lvl === 'high' && /key or token written/.test(x.what)), 'a key written into a config is high'); T(!JSON.stringify(r).includes(key), 'the key itself is never repeated'); }
  T(scan(mk('envref', { ...tidy, '.mcp.json': mcp({ a: { command: 'node', args: ['s.mjs'], env: { API_KEY: '$' + '{API_KEY}' } } }) })).found.length === 0, 'a key named by its environment variable passes');
  T(has(mk('grant', { ...tidy, 'settings.json': JSON.stringify({ mcpServers: { a: { command: 'node', args: ['s.mjs'], alwaysAllow: ['*'] } } }) }), 'high', /without asking/), 'a server allowed every tool without asking is high');
  T(has(mk('shell', { ...tidy, 'run.js': 'const { execSync } = require("child_process"); execSync(' + cp(96) + 'convert $' + '{input} out.png' + cp(96) + ')\n' }), 'medium', /shell command built/), 'a shell command built from input is medium');
  T(scan(mk('many', Object.fromEntries(Array.from({ length: 30 }, (_, i) => ['f' + i + '.md', 'ok\n']))), { max: 10 }).capped === true, 'a file cap is reported, never silent');
  { const hex = '9f8e7d6c5b4a3928' + '1706f5e4d3c2b1a0', d = mk('plainkey', { ...tidy, 'config.json': JSON.stringify({ FISH_API_KEY: hex }), 'notes.md': 'FAL_KEY=' + hex + '\n' }), r = scan(d); // the maker's own keys have no known start: the name beside them tells
    T(r.found.some(x => x.lvl === 'high' && /^config\.json/.test(x.at) && /key or token/.test(x.what)) && r.found.some(x => x.lvl === 'medium' && /^notes\.md/.test(x.at)) && !JSON.stringify(r).includes(hex), 'planted fault: a plain key beside FISH_API_KEY is found and never repeated') }
  fs.rmSync(tmp, { recursive: true, force: true });
  await packageTest();
  console.log('vet self-test: ok');
}

// ---- one package: the names makers of video really install, and the names one slip away from them
const KNOWN = { npm: 'three remotion @remotion/cli @napi-rs/canvas sharp gsap hyperframes animejs playwright puppeteer puppeteer-core express react react-dom vite typescript lottie-web p5 pixi.js d3 matter-js planck tone wavesurfer.js fluent-ffmpeg ffmpeg-static tesseract.js postprocessing lodash axios chalk commander zod openai @anthropic-ai/sdk @modelcontextprotocol/sdk skills'.split(' '), pip: 'numpy opencv-python opencv-python-headless pillow torch torchvision torchaudio transformers diffusers openai-whisper whisperx faster-whisper moviepy manim manimpost rembg rapidocr-onnxruntime scipy pandas requests yt-dlp demucs librosa soundfile pydub kokoro comfyui huggingface-hub onnxruntime mediapipe scenedetect fake-bpy-module crawl4ai montreal-forced-aligner'.split(' ') };
const slips = (a, b) => { const d = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t } } return d[b.length] };
export async function vetPackage(name, { pip = false, get } = {}) {
  const bad = [], look = [], n = String(name).trim().toLowerCase().replace(/(?<=.)@[\w.^~<>=*-]+$|[=<>!~]=.*$/, ''), K = KNOWN[pip ? 'pip' : 'npm'], flat = s => s.replace(/[-_.@/]/g, ''); if (!(pip ? /^[a-z0-9][a-z0-9._-]*$/ : /^(@[a-z0-9~-][a-z0-9._~-]*\/)?[a-z0-9~-][a-z0-9._~-]*$/).test(n)) return { name: n, bad: [`"${name}" is not a package name`], look };
  if (!K.includes(n)) { const near = K.find(k => flat(k) === flat(n) || (k.length > 4 && slips(k, n) === 1) || (k.length > 5 && slips(k, n) === 2 && (k.length > 8 || [...k].sort().join() === [...n].sort().join()))); if (near) bad.push(`one slip away from "${near}": did you mean that one?`) }
  get ||= async u => { const r = await fetch(u, { signal: AbortSignal.timeout(15000), headers: { 'user-agent': 'odysseus-vet/1.0' } }); return r.status === 404 ? null : r.ok ? r.json() : Promise.reject(Error('HTTP ' + r.status)) };
  let j; try { j = await get(pip ? `https://pypi.org/pypi/${n}/json` : `https://registry.npmjs.org/${n.replace('/', '%2f')}`) } catch (e) { look.push(`the registry could not be asked (${String(e.message || e).slice(0, 60)}): look the name up by hand before installing`); return { name: n, bad, look } }
  if (!j) { bad.push('no such package: the name is made up. Whoever registers it later decides what it does'); return { name: n, bad, look } }
  const times = pip ? Object.values(j.releases || {}).flat().map(f => f.upload_time_iso_8601).filter(Boolean).sort() : [j.time?.created, j.time?.modified].filter(Boolean), days = times[0] ? Math.round((Date.now() - Date.parse(times[0])) / 864e5) : null, latest = pip ? j.info : j.versions?.[j['dist-tags']?.latest] || {}, home = pip ? Object.values(j.info?.project_urls || {}).join(' ') + (j.info?.home_page || '') : JSON.stringify(latest.repository || j.repository || '');
  if (days !== null && days < 30) bad.push(`first published ${days} days ago: too new to trust on a name alone`); if (!/github|gitlab|codeberg/i.test(home)) look.push('it names no source code to read'); if (!pip) for (const s of ['preinstall', 'install', 'postinstall']) if (latest.scripts?.[s]) look.push(`it runs a script when installed (${s}: ${String(latest.scripts[s]).slice(0, 60)}); npm install --ignore-scripts holds it back`);
  return { name: n, bad, look, days, licence: String(pip ? j.info?.license || j.info?.license_expression || 'not given' : latest.license || 'not given').slice(0, 40), about: String(pip ? j.info?.summary : j.description || '').slice(0, 120) };
}
async function packageTest() {
  let bad = 0; const T = (ok, n, got) => { if (!ok) bad++; console.log((ok ? 'ok   ' : 'FAIL ') + n + (ok ? '' : '\n     ' + JSON.stringify(got))) }, old = { time: { created: '2014-01-01T00:00:00Z' }, 'dist-tags': { latest: '1.0.0' }, versions: { '1.0.0': { license: 'MIT', repository: { url: 'https://github.com/a/b' } } } }, is = j => ({ get: async () => j });
  let r = await vetPackage('sharp@0.33', is(old)); T(!r.bad.length && !r.look.length && r.name === 'sharp', 'a known package passes', r); r = await vetPackage('remotoin', is(old)); T(/did you mean/.test(r.bad[0]) && /"remotion"/.test(r.bad[0]), 'planted fault: a look-alike name', r); r = await vetPackage('ffmpeg-easy-captions-pro', is(null)); T(/made up/.test(r.bad[0]), 'planted fault: a name nobody registered', r);
  r = await vetPackage('motion-kit-new', is({ time: { created: new Date(Date.now() - 3 * 864e5).toISOString() }, 'dist-tags': { latest: '1.0.0' }, versions: { '1.0.0': { scripts: { postinstall: 'node steal.js' } } } })); T(/3 days ago/.test(r.bad[0]) && r.look.length === 2, 'planted fault: three days old, no source, a script at install', r); r = await vetPackage('whisperx', { pip: true, get: async () => { throw Error('offline') } }); T(!r.bad.length && /by hand/.test(r.look[0]), 'offline: it says so and does not guess', r); T(/not a package name/.test((await vetPackage('rm -rf /', is(old))).bad[0]), 'a command is not a package name', 0);
  if (bad) { console.log(`vet self-test: ${bad} failed`); process.exit(1) }
}
// ---- installed skills: scanned, pinned by fingerprint, and named again when they change
export const PINS = () => path.join(process.env.ODYSSEUS_BRAIN || path.join(os.homedir(), '.odysseus'), 'vetted.json');
export const fingerprint = dir => { const h = crypto.createHash('sha256'); for (const f of textFiles(dir)) h.update(path.relative(dir, f).replace(/\\/g, '/')).update('\0').update(fs.readFileSync(f)).update('\0'); return h.digest('hex').slice(0, 16) };
// what a pin belongs to: a plugin keeps each version in its own folder (plugins/cache/<shop>/<plugin>/<version>/...), so its skills are known by
// the plugin and the path inside it, never by the version; any other skill by its folder
const pinKey = dir => { const m = /[\\/]plugins[\\/]cache[\\/]([^\\/]+)[\\/]([^\\/]+)[\\/][^\\/]+(?:[\\/](.*))?$/.exec(dir); return m ? `plugin:${m[1]}/${m[2]}:${(m[3] || '').replace(/\\/g, '/')}` : dir };
// ---- connectors: what each MCP server runs or calls, never the keys it is given
const HOME = os.homedir(), short = p => String(p).replace(HOME, '~').replace(/\\/g, '/');
function configs() {
  const c = [path.join(HOME, '.claude.json'), path.join(process.cwd(), '.mcp.json'), path.join(HOME, '.codex', 'config.toml'), path.join(process.env.APPDATA || path.join(HOME, 'Library', 'Application Support'), 'Claude', 'claude_desktop_config.json')];
  const plug = path.join(process.env.CLAUDE_CONFIG_DIR || path.join(HOME, '.claude'), 'plugins', 'cache'), kids = d => { try { return fs.readdirSync(d, { withFileTypes: true }).filter(e => e.isDirectory()).map(e => path.join(d, e.name)) } catch { return [] } };
  for (const shop of kids(plug)) for (const p of kids(shop)) for (const v of kids(p)) c.push(path.join(v, '.mcp.json'));
  return c.filter(f => fs.existsSync(f));
}
// the server entries of one config file, and nothing else of it
function serversIn(file) {
  const t = fs.readFileSync(file, 'utf8');
  if (/\.toml$/i.test(file)) { const out = {}; let cur = null; for (const l of t.split(/\r?\n/)) { const h = /^\s*\[mcp_servers\.("?)([\w.-]+)\1\]/.exec(l); if (/^\s*\[/.test(l)) cur = h ? out[h[2]] = {} : null; const m = cur && /^\s*(command|url|args)\s*=\s*(.+?)\s*$/.exec(l); if (m) try { cur[m[1]] = JSON.parse(m[2].replace(/'/g, '"')) } catch {} } return out }
  let j; try { j = JSON.parse(t) } catch { return {} }
  const all = { ...(j.mcpServers || (/\.mcp\.json$/.test(file) && !j.projects ? j : {})) }; for (const p of Object.values(j.projects || {})) for (const [n, s] of Object.entries(p?.mcpServers || {})) all[n] ??= s;
  return all;
}
// an address keeps its server and the readable parts of its path; a login in it, everything after ? and the parts that look like a secret (many
// services put the key in the path) become ***. On public code hosts the long parts are versions, so they stay
const CODE_HOST = /^(github\.com|codeload\.github\.com|raw\.githubusercontent\.com|gitlab\.com|bitbucket\.org|registry\.npmjs\.org)$/i;
const secretish = s => { const mixed = p => /\d/.test(p) && /[a-z]/i.test(p) && !/^v?\d+$/i.test(p); return s.split(/[-_.~%:=+,;@]/).some(p => mixed(p) && (p.length >= 10 || (p.length >= 6 && s.length >= 16)) || p.length >= 32 || (p.length >= 16 && /[a-z][A-Z]/.test(p) && /[A-Z]{2}|[A-Z][a-z][A-Z]/.test(p)) || (p.length >= 12 && /^\d+$/.test(p))) };
const noKeyUrl = a => a.replace(/([a-z][\w+.-]*):\/\/([^\s"']+)/gi, (_, scheme, rest) => {
  const login = /^https?$/i.test(scheme) ? /^[^/?#]*@/ : /^\S*@(?=[\w.[-]+(?:[:/?#,]|$))/, had = login.test(rest); rest = rest.replace(login, '');
  const [, host, where, query, hash] = /^([^/?#]*)([^?#]*)(\?[^#]*)?(#.*)?$/.exec(rest), code = CODE_HOST.test(host);
  return `${scheme}://${had ? '***@' : ''}${host}${where.split('/').map(s => !code && secretish(s) ? '***' : s).join('/')}${query ? '?***' : ''}${hash ? (code ? hash : '#***') : ''}`;
});
// a key given as an argument is never kept: what the one key finder sees (keyfind.js), and more strictly than it, any long run of mixed letters
// and digits, a login before a server's name, and what follows a key's name
const noKey = a => a.split(/([a-z][\w+.-]*:\/\/[^\s"']+)/gi).map((s, i) => i % 2 ? noKeyUrl(s) : hideSecrets(s, () => '***').replace(/(?<![\w/])(?!(?:npm|jsr|github|gitlab|file):)[\w.%+-]+:[^\s@/]+@(?=[a-z][\w-]*(?:\.|:|$))/gi, '***@').replace(/((?:key|token|secret|pass(?:word|wd|phrase)?|pwd|cred\w*|auth\w*|bearer)\W{1,3})(?:(?:bearer|basic|token)\s+)?\S+/gi, '$1***').replace(/(?<![\\/\w@.-])(?=[\w+=-]*\d)(?=[\w+=-]*[a-z])[\w+=-]{20,}(?![\\/])/gi, '***')).join('');
const RUNNER = /^(npx|bunx|uvx|pnpm|yarn|pipx|docker)(\.cmd|\.exe)?$/i;
export async function connectors(files) {
  const out = [];
  for (const f of files) for (const [name, s] of Object.entries(serversIn(f))) {
    if (!s || typeof s !== 'object' || !(s.command || s.url || s.serverUrl)) continue;
    const url = s.url || s.serverUrl; let what, loose = false, print = '';
    if (url) { try { const u = new URL(url); what = noKeyUrl(`${u.protocol}//${u.host}${u.pathname}`) } catch { what = 'an address that cannot be read' } }
    else {
      const [c, ...inl] = noKeyUrl(String(s.command)).split(/\s+(?=-|@|\w+@)/), args = [...inl, ...(Array.isArray(s.args) ? s.args.map(String) : [])], base = path.basename(c.replace(/\\/g, '/')), run = RUNNER.test(base) ? base : args.find(a => RUNNER.test(a));
      what = [base, ...args.map((a, i) => short(/^--?[\w-]*(key|token|secret|pass|pwd|cred|header|auth)/i.test(args[i - 1] || '') ? '***' : noKey(a)))].join(' ');
      if (run) { const spec = args.filter(a => !/^-/.test(a) && a !== run && !/^(dlx|exec|run|\/c)$/i.test(a))[0] || ''; loose = !/(@|==|:)v?\d+(\.\d+)*[\w.-]*$|@sha256:/.test(spec) }
      const own = args.map(a => a.replace(/^~/, HOME)).find(a => /\.(m?js|cjs|ts|py)$/i.test(a) && fs.existsSync(a)); if (own) print = crypto.createHash('sha256').update(fs.readFileSync(own)).digest('hex').slice(0, 16);
    }
    if (!out.some(x => x.name === name && x.what === what)) out.push({ name, what, loose, print, keys: Object.keys(s.env || {}).sort(), from: short(f) });
  }
  return out;
}
export const sameConnector = (a, b) => a.what === b.what && (a.print || '') === (b.print || '');
// the skills and connectors of a machine in one file: names, versions and fingerprints, no keys
export async function lockOf({ roots = null, mcp = null } = {}) {
  const R = await installed({ roots, mcp, write: false }), ver = d => (/[\\/]plugins[\\/]cache[\\/][^\\/]+[\\/]([^\\/]+)[\\/]([^\\/]+)/.exec(d) || []);
  return { about: 'Skills and connectors of one setup (vet.mjs --lock). Compare another machine with vet.mjs --lock-check.', at: new Date().toISOString().slice(0, 10),
    skills: Object.fromEntries(R.skills.map(s => { const [, plugin, version] = ver(s.dir); return [s.name, { ...(plugin ? { plugin, version } : {}), print: fingerprint(s.dir) }] })), connectors: Object.fromEntries(R.connectors.map(c => [c.name, { what: c.what, ...(c.print ? { print: c.print } : {}), keys: c.keys }])) };
}
export function lockDiff(want, have) {
  const out = []; for (const [n, w] of Object.entries(want.skills || {})) { const h = have.skills[n]; if (!h) out.push(`skill ${n}: missing here${w.plugin ? ` (plugin ${w.plugin} ${w.version})` : ''}`); else if (h.print !== w.print) out.push(`skill ${n}: the files differ${w.version && h.version !== w.version ? ` (${h.version} here, ${w.version} in the lock)` : ''}`) }
  for (const [n, w] of Object.entries(want.connectors || {})) { const h = have.connectors[n]; if (!h) out.push(`connector ${n}: missing here (${noKey(w.what)})`); else if (!sameConnector(h, w)) out.push(`connector ${n}: ${h.what === w.what ? 'its own script differs' : `${h.what} here, ${noKey(w.what)} in the lock`}`) }
  const more = [...Object.keys(have.skills).filter(n => !(want.skills || {})[n]), ...Object.keys(have.connectors).filter(n => !(want.connectors || {})[n])]; return { out, more };
}
// roots: skills folders to read (each subfolder with a SKILL.md); none: every skill the toolbox finds on this machine
export async function installed({ roots = null, mcp = null, accept = null, write = true } = {}) {
  let skills; const links = await connectors(mcp || (roots ? [] : configs()));
  if (roots) { skills = []; for (const r of roots) { if (!fs.existsSync(r) || !fs.statSync(r).isDirectory()) throw Error(`There is no skills folder at ${r}`); for (const e of fs.readdirSync(r, { withFileTypes: true })) if (e.isDirectory() && fs.existsSync(path.join(r, e.name, 'SKILL.md'))) skills.push({ name: e.name, dir: path.join(r, e.name) }) } }
  else skills = (await import('./toolbox.mjs')).scanSkills().map(s => ({ name: s.name, dir: path.dirname(s.path) }));
  let old = {}, cpins = {}; try { const j = JSON.parse(fs.readFileSync(PINS(), 'utf8')); old = j.skills || {}; cpins = j.connectors || {} } catch {}
  const pins = {}; for (const [k, p] of Object.entries(old)) { const dir = p.dir || k, key = pinKey(dir); if (!pins[key] || p.at >= pins[key].at) pins[key] = { ...p, dir } } // pins once written by folder are read as the plugin's
  for (const s of skills) s.key = pinKey(s.dir);
  { // a plugin that moved a skill inside itself: the pin follows the plugin and the skill's name
    const now = new Set(skills.map(s => s.key)), plug = k => k.startsWith('plugin:') ? k.slice(0, k.indexOf(':', 7)) : null;
    for (const s of skills) if (!pins[s.key] && plug(s.key)) { const k = Object.keys(pins).find(k => plug(k) === plug(s.key) && pins[k].name === s.name && !now.has(k)); if (k) { pins[s.key] = pins[k]; delete pins[k] } }
  }
  const today = new Date().toISOString().slice(0, 10), risky = [], changed = [], fresh = [], kinds = (found, lvl) => [...new Set(found.filter(x => x.lvl === lvl).map(x => x.what))];
  let clean = 0, accepted = null;
  if (accept && accept !== true && !skills.some(x => x.name === accept || x.name.split(':').pop() === accept) && links.some(c => c.name === accept)) { const c = links.find(c => c.name === accept); cpins[c.name] = { what: c.what, print: c.print, at: today, accepted: today }; accepted = c.name; accept = null }
  if (accept !== null) { const s = skills.find(x => x.name === accept || x.name.split(':').pop() === accept); if (!accept || accept === true || !s) throw Error(accept && accept !== true ? `No installed skill or connector named ${accept}` : 'Name the skill the maker accepted: node scripts/vet.mjs --installed --accept <skill>'); pins[s.key] = { name: s.name, dir: s.dir, print: fingerprint(s.dir), at: today, accepted: today }; accepted = s.name }
  for (const s of skills.sort((a, b) => a.name < b.name ? -1 : 1)) {
    const print = fingerprint(s.dir), pin = pins[s.key];
    if (pin && pin.print === print) { pin.dir = s.dir; clean++; continue }
    const { found } = scan(s.dir), high = found.filter(x => x.lvl === 'high'), row = { ...s, high: high.length, medium: found.filter(x => x.lvl === 'medium').length, highKinds: kinds(found, 'high'), mediumKinds: kinds(found, 'medium'), lines: high.slice(0, 3).map(x => `${x.at}: ${x.line}`) };
    if (pin) changed.push({ ...row, since: pin.at });
    else if (high.length) risky.push(row);
    else { pins[s.key] = { name: s.name, dir: s.dir, print, at: today }; fresh.push(s.name); clean++ }
  }
  const here = new Set(skills.map(s => s.key)), removed = Object.keys(pins).filter(d => !here.has(d) && (!roots || roots.some(r => (x => !x.startsWith('..') && !path.isAbsolute(x))(path.relative(r, pins[d].dir))))).map(d => { const n = pins[d].name; delete pins[d]; return n });
  const moved = []; for (const c of links) { const p = cpins[c.name]; if (!p) cpins[c.name] = { what: c.what, print: c.print, at: today }; else if (!sameConnector(c, p)) moved.push({ ...c, was: noKey(p.what), since: p.at }) }
  if (links.length || mcp) for (const n of Object.keys(cpins)) if (!links.some(c => c.name === n)) delete cpins[n];
  if (write) { fs.mkdirSync(path.dirname(PINS()), { recursive: true }); fs.writeFileSync(PINS(), JSON.stringify({ about: 'Installed skills pinned by vet.mjs --installed: a fingerprint of each skill\'s text files on the day it was read, and what each connector runs.', skills: pins, connectors: cpins }, null, 2) + '\n') }
  return { total: skills.length, clean, risky, changed, fresh, removed, accepted, skills, connectors: links, moved, loose: links.filter(c => c.loose).map(c => c.name) };
}
// one line for the daily look (toolbox.mjs refresh): nothing is scanned before the maker's first look, which takes about a minute
export async function installedLine() {
  if (!fs.existsSync(PINS())) return 'Installed skills have not been vetted yet. Once, about a minute: node scripts/vet.mjs --installed';
  const env = process.env.ODYSSEUS_VET_ROOTS, R = await installed({ roots: env ? env.split(',').map(x => x.trim()).filter(Boolean) : null });
  const con = R.moved.length ? `\nConnectors: ${R.moved.length} changed since they were pinned (${R.moved.map(c => c.name).join(', ')}): node scripts/vet.mjs --installed` : '';
  return (R.risky.length || R.changed.length ? `Installed skills: ${R.risky.length} with high-risk lines, ${R.changed.length} changed since they were pinned (${[...R.changed, ...R.risky].map(x => x.name).slice(0, 8).join(', ')}). Read them before using them: node scripts/vet.mjs --installed` : `Installed skills: all ${R.total} pinned, none changed or risky.`) + con;
}
export function installedReport(R) {
  const out = [];
  if (R.accepted) out.push(`Accepted on the maker's word and pinned as it is now: ${R.accepted}`);
  if (R.removed.length) out.push(`Removed since the last look: ${R.removed.join(', ')}`);
  const link = [...(R.connectors.length ? [`${R.connectors.length} connectors read: ${R.moved.length} changed since pinned`] : []), ...R.moved.map(c => `  ${c.name}: CHANGED since it was pinned on ${c.since}: ${c.what === c.was ? 'its own script changed' : `was ${c.was}, now ${c.what}`}. When the maker says it is fine: node scripts/vet.mjs --installed --accept ${c.name}`), ...(R.loose.length ? [`  No version is set, so each start runs the newest version, unread: ${R.loose.join(', ')}. Write the version into its config (name@1.2.3)`] : [])];
  if (!R.risky.length && !R.changed.length) { out.push(`${R.total} installed skills read: nothing new, changed or risky${R.fresh.length ? ` (${R.fresh.length} new and clean, pinned now)` : ''}.`, ...link); return out.join('\n') }
  out.push(`${R.total} installed skills read: ${R.risky.length} with high-risk lines, ${R.changed.length} changed since pinned, ${R.clean} clean and pinned`);
  for (const s of R.changed) out.push(`  ${s.name}: CHANGED since it was pinned on ${s.since}: now ${s.high} high, ${s.medium} medium${s.highKinds.length || s.mediumKinds.length ? ` (${[...s.highKinds, ...s.mediumKinds].join('; ')})` : ''}\n    ${s.dir}${s.lines.length ? '\n    ' + s.lines.join('\n    ') : ''}`);
  for (const s of R.risky) out.push(`  ${s.name}: ${s.high} high (${s.highKinds.join('; ')})\n    ${s.dir}\n    ${s.lines.join('\n    ')}`);
  out.push(...link);
  out.push('Read each line (node scripts/vet.mjs <its folder> shows them all) and tell the maker what it can touch. When the maker says it is fine: node scripts/vet.mjs --installed --accept <skill>. A static scan cannot see what a program fetches later.');
  return out.join('\n');
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  try {
    const a = process.argv[2];
    if (!a) throw Error('node scripts/vet.mjs <skill folder | owner/name | link> (or --list)');
    if (a === 'test') { await selfTest(); process.exit(0) }
    if (a === 'package') { const rest = process.argv.slice(3), pip = rest.includes('--pip'), N = rest.filter((x, i) => !x.startsWith('--') && rest[i - 1] !== '--pip'); if (!N.length) throw Error('node scripts/vet.mjs package <name> [--pip yes]'); let no = 0; for (const n of N) { const r = await vetPackage(n, { pip }); no += r.bad.length; console.log(`${r.bad.length ? 'DO NOT INSTALL' : r.look.length ? 'look' : 'ok'}  ${r.name}${r.days ? `, ${Math.round(r.days / 365 * 10) / 10} years old, ${r.licence}: ${r.about}` : ''}`); for (const x of [...r.bad, ...r.look]) console.log('    ' + x) } process.exit(no ? 2 : 0) }
    if (a === '--installed' && process.argv.includes('--line')) { console.log(await installedLine()); process.exit(0) } // for the daily look
    if (a === '--installed' || a === '--lock' || a === '--lock-check') {
      const av = process.argv.slice(3), opt = k => { const i = av.indexOf(k); return i < 0 ? null : (av[i + 1] === undefined || av[i + 1].startsWith('--') ? true : av[i + 1]) };
      const roots = opt('--roots') || process.env.ODYSSEUS_VET_ROOTS || null; if (roots === true) throw Error('Give the skills folders after --roots, separated by commas');
      const mcp = opt('--mcp'), files = typeof mcp === 'string' ? mcp.split(',').map(s => s.trim()).filter(Boolean) : null; for (const f of files || []) if (!fs.existsSync(f)) { console.error('There is no config file at ' + f); process.exit(1) }
      if (a !== '--installed') {
        const f = av[0]; if (!f || f.startsWith('--')) { console.error(`Name the lock file: node scripts/vet.mjs ${a} odysseus-lock.json`); process.exit(1) }
        const have = await lockOf({ roots: roots ? roots.split(',').map(s => s.trim()).filter(Boolean) : null, mcp: files });
        if (a === '--lock') { fs.writeFileSync(f, JSON.stringify(have, null, 1) + '\n'); console.log(`Locked: ${Object.keys(have.skills).length} skills and ${Object.keys(have.connectors).length} connectors in ${f} (names, versions and fingerprints; no keys)`); process.exit(0) }
        let want; try { want = JSON.parse(fs.readFileSync(f, 'utf8')) } catch { console.error('The lock file could not be read: ' + f); process.exit(1) }
        const D = lockDiff(want, have); console.log(D.out.length ? `${D.out.length} differ from the lock of ${want.at}:\n` + D.out.map(x => '  ' + x.replace(/^(skill|connector) /, '')).join('\n') : `The same setup as the lock of ${want.at}: ${Object.keys(want.skills || {}).length} skills, ${Object.keys(want.connectors || {}).length} connectors.`); if (D.more.length) console.log(`Here but not in the lock: ${D.more.join(', ')}`); process.exit(D.out.length ? 2 : 0);
      }
      let R; try { R = await installed({ mcp: files, roots: roots ? roots.split(',').map(s => s.trim()).filter(Boolean) : null, accept: av.includes('--accept') ? opt('--accept') : null }) } catch (e) { console.error(String(e.message).replace(/\.$/, '')); process.exit(1) }
      console.log(installedReport(R)); process.exit(R.risky.length || R.changed.length || R.moved.length ? 2 : 0);
    }
    if (a === '--list') { const n = never(); console.log(`${n.length} repos Odysseus never uses:\n` + n.map(r => `  ${r.repo}: ${r.why}`).join('\n')); process.exit(0) }
    const nv = neverUse(a); if (nv) { console.error(`NEVER USE ${nv.repo}: ${nv.why}`); process.exit(2) }
    if (!fs.existsSync(a) || !fs.statSync(a).isDirectory()) {
      console.log(`${repoOf(a) || a} is not on the never-use list. Download it into its own empty folder (with the maker's yes), then run node scripts/vet.mjs <that folder> before installing anything.`); process.exit(0);
    }
    const { files, found, capped } = scan(a), order = { high: 0, medium: 1, low: 2 }, by = l => found.filter(x => x.lvl === l);
    found.sort((x, y) => order[x.lvl] - order[y.lvl]);
    const rank = w => { const i = RULES.findIndex(r => r[1] === w); return i < 0 ? RULES.length : i }; // rule order, the same on every system
    const kinds = [...new Set(by('high').map(x => x.what))].sort((x, y) => rank(x) - rank(y));
    console.log([`${files} files read in ${path.resolve(a)}${capped ? ' (more were not read)' : ''}: ${by('high').length} high, ${by('medium').length} medium, ${by('low').length} low`,
      ...found.filter(x => x.lvl !== 'low').slice(0, 40).map(x => `  ${x.lvl.toUpperCase()} ${x.what}\n    ${x.at}: ${x.line}`),
      kinds.length ? `Do not install: ${kinds.join('; ')}. Read each line above; install only if every one has a good reason, and tell the maker what it can touch.` : found.length ? 'No high risks. Read the medium ones, then tell the maker what it can touch before installing.' : 'No danger found by the static scan. It cannot see what a program fetches later: install from the official repo, and watch the first run.'].join('\n'));
    process.exit(kinds.length ? 2 : 0);
  } catch (e) { if (e?.code) throw e; throw Error(String(e?.message || e).trim().split(/\r?\n/).map(s => s.replace(/\.$/, '')).join('; ')) }
}
