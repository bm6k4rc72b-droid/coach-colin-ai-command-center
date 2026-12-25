#!/usr/bin/env node
// Is there a newer Odysseus, and a clean way to move to it.
//   node scripts/update.mjs            this version and the newest release (reads only; needs git and the internet)
//   node scripts/update.mjs --yes      after the maker's yes: replaces this skill folder with the newest release, removing
//                                      files the new version no longer has. The brain (~/.odysseus) and projects are not touched.
//   node scripts/update.mjs test
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const REPO = 'https://github.com/shihaanhussain/odysseus', SKILL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const newer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
const RAW_VERSION = 'https://raw.githubusercontent.com/shihaanhussain/odysseus/main/plugin/skills/odysseus/VERSION';
// the newest of the last release tag and main; main is used when it is ahead (it was 11 versions ahead of v3.55.0)
export const pickSource = (tag, main) => main && (!tag || newer(main, tag)) ? { version: main, ref: 'main' } : { version: tag, ref: 'v' + tag };
// a copy the plugin manager installed lives in .../plugins/cache/...: overwriting it in place leaves the manager's record wrong
export const managed = dir => /[\\/]plugins[\\/]cache[\\/]/.test(dir);
export const newest = tags =>tags.map(t => (t.match(/refs\/tags\/v(\d+\.\d+\.\d+)$/) || [])[1]).filter(Boolean).reduce((m, v) => !m || newer(v, m) ? v : m, '');

if (process.argv[2] === 'test') {
  const ok = (c, t) => { if (!c) { console.error('FAIL ' + t); process.exit(1); } };
  ok(newer('3.10.0', '3.9.9') && !newer('3.9.9', '3.10.0') && !newer('3.2.0', '3.2.0'), 'compares versions as numbers');
  ok(newest(['a\trefs/tags/v3.9.0', 'b\trefs/tags/v3.20.1', 'c\trefs/tags/v3.19.0']) === '3.20.1', 'finds the newest tag');
  ok(pickSource('3.55.0', '3.66.0').ref === 'main' && pickSource('3.66.0', '3.55.0').ref === 'v3.66.0' && pickSource('', '3.66.0').ref === 'main', 'main counts when it is ahead of the last tag');
  ok(managed('/home/a/.claude/plugins/cache/odysseus/odysseus/3.55.0/skills/odysseus') && !managed('/home/a/skills/odysseus'), 'knows a plugin-manager install');
  console.log('update self-test: ok'); process.exit(0);
}
const here = (fs.existsSync(path.join(SKILL, 'VERSION')) ? fs.readFileSync(path.join(SKILL, 'VERSION'), 'utf8').trim() : '') || 'unknown';
const r = spawnSync('git', ['ls-remote', '--tags', '--refs', REPO], { encoding: 'utf8', timeout: 15000 });
if (r.status) { console.log(`This is Odysseus ${here}. Could not reach ${REPO} to check for a newer one (no internet or no git); nothing changed.`); process.exit(0); }
// releases are tagged now and then, but main moves every version: read main's VERSION too, or a maker hears "newest" while 11 versions behind
let onMain = ''; try { const res = await fetch(RAW_VERSION, { signal: AbortSignal.timeout(15000) }); if (res.ok) onMain = (await res.text()).trim().match(/^\d+\.\d+\.\d+$/)?.[0] || ''; } catch { }
const { version: top, ref } = pickSource(newest(r.stdout.split(/\r?\n/)), onMain);
if (here !== 'unknown' && !newer(top, here)) { console.log(`Odysseus ${here} is the newest.`); process.exit(0); }
if (managed(SKILL)) { console.log(`Odysseus ${top} is out (this is ${here}). What changed: ${REPO}/blob/main/CHANGELOG.md\nThis copy was installed by Claude Code's plugin manager, so update it there (never by overwriting this folder): with the maker's yes, run\n  claude plugin marketplace update odysseus\n  claude plugin update odysseus@odysseus\nthen restart. The brain and projects are kept.`); process.exit(0); }
if (!process.argv.includes('--yes')) { console.log(`Odysseus ${top} is out (this is ${here}). What changed: ${REPO}/blob/main/CHANGELOG.md\nAsk the maker once; with their yes: node scripts/update.mjs --yes (the brain and projects are kept).`); process.exit(0); }
if (!fs.existsSync(path.join(SKILL, 'SKILL.md'))) { console.error(`${SKILL} does not look like the Odysseus folder; nothing changed.`); process.exit(1); }
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sb-update-'));
const c = spawnSync('git', ['-c', 'advice.detachedHead=false', 'clone', '--quiet', '--depth', '1', '--branch', ref, REPO, tmp], { stdio: 'inherit' });
const src = ['odysseus', 'style-bible', 'style-prompts'].map(n => path.join(tmp, 'plugin', 'skills', n)).find(d => fs.existsSync(path.join(d, 'SKILL.md'))) || path.join(tmp, 'plugin', 'skills', 'odysseus'); // the folder was style-prompts before 3.23.0, style-bible before 3.24.0
if (c.status || !fs.existsSync(path.join(src, 'SKILL.md'))) { fs.rmSync(tmp, { recursive: true, force: true }); console.error('The download failed; nothing changed.'); process.exit(1); }
// copy the new version over, then remove what it no longer has (only inside this skill folder)
const list = d => fs.readdirSync(d, { recursive: true }).map(String).filter(f => fs.statSync(path.join(d, f)).isFile());
const keep = new Set(list(src).map(f => path.normalize(f)));
fs.cpSync(src, SKILL, { recursive: true });
const gone = list(SKILL).filter(f => !keep.has(path.normalize(f)) && !/^node_modules/.test(f));
gone.forEach(f => fs.rmSync(path.join(SKILL, f)));
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`Updated to Odysseus ${top}${gone.length ? `; removed ${gone.length} old file(s)` : ''}. Start a new chat so it loads.`);
