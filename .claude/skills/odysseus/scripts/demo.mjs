#!/usr/bin/env node
// A two-minute first look for beginners: a made-up channel with videos, results, a box-office call, a sequel, a trend,
// the board and the universe, built in a demo folder in seconds. Free, no credits, nothing posted, and its own brain,
// so the maker's real brain never sees the made-up numbers.
//   node scripts/demo.mjs [folder]      (default: ./odysseus-demo; delete the folder when done)
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(process.argv[2] || 'odysseus-demo'), ch = path.join(root, 'strange-history');
if (fs.existsSync(ch)) { console.error(`${ch} already exists: open ${path.join(root, 'board.html')}, or delete the folder to make the demo again.`); process.exit(1); }
const env = { ...process.env, ODYSSEUS_BRAIN: path.join(root, '.brain') }; fs.mkdirSync(env.ODYSSEUS_BRAIN, { recursive: true });
const loop = (...a) => { const r = spawnSync(process.execPath, [path.join(here, 'loop.mjs'), ...a], { encoding: 'utf8', env }); if (r.status) { console.error(r.stderr || r.stdout); process.exit(1); } return r.stdout; };
const day = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10), vids = () => fs.readdirSync(path.join(ch, 'videos')).sort().map(f => path.join(ch, 'videos', f));

loop('channel', ch, '--name', 'Strange History (demo, made-up numbers)', '--for', 'shorts', '--look', 'risograph,film-noir');
// four posted videos with invented results: one hit, two near the usual, one flop
const films = [['The Boston molasses flood', 40, { views: 9100, retention: 82, stayed: 71 }], ['The dancing plague of 1518', 33, { views: 2100, retention: 50, stayed: 40 }], ['The great emu war', 26, { views: 2400, retention: 52, stayed: 42 }], ['The exploding whale', 19, { views: 600, retention: 30, stayed: 22 }]];
for (const [t, ago, r] of films) {
  loop('next', ch, '--title', t, '--date', day(ago)); const d = vids().at(-1);
  loop('publish', d, '--approve', '--force', '--date', day(ago));
  loop('result', d, '--at', '7d', ...Object.entries(r).flatMap(([k, v]) => ['--' + k, String(v)]), '--date', day(ago - 7));
}
const flood = vids()[0];
fs.writeFileSync(path.join(flood, 'characters.md'), '# Characters\n\n- Nell Varga, 34, a dock clerk with ink-stained cuffs: the one who saw the tank leak (invented).\n');
fs.writeFileSync(path.join(flood, 'world.md'), '# World\n\nBoston, 1919: brick warehouses, the elevated railway, molasses that moves faster than a man can run.\n');
loop('next', ch, '--from', flood, '--as', 'sequel'); // the hit gets its sequel, carrying the idea, look and characters
const seq = vids().at(-1); loop('publish', seq, '--approve', '--force', '--date', day(12)); loop('result', seq, '--at', '7d', '--views', '8700', '--retention', '80', '--stayed', '69', '--date', day(5));
loop('trend', ch, '--idea', 'The town that burned for 60 years', '--source', 'demo', '--why', 'made up for the demo');
loop('universe', ch); loop('board', root);
const call = loop('result', vids()[3], '--at', '7d', '--views', '600', '--retention', '30', '--stayed', '22').match(/WHAT NEXT FOR THIS IDEA: .*/)?.[0] || '';

console.log(`The demo is ready in ${root} (every number is made up).

1. Open ${path.join(root, 'board.html')}: one page with the channel, each video's score against its usual, the call for each idea, and numbers owed.
2. The hit, "The Boston molasses flood", got a sequel made with one command; it carried the idea, the look and the characters. Two hits on one idea: ${path.join(ch, 'universe.md')} says it is ready for a universe.
3. The flop got this call: ${call}
4. ${path.join(ch, 'formula.md')} says what is proven, being tested and ruled out, and what the next video tests.
5. A saved trend waits to start the next video.

To make a real one, tell the agent what you want to make: it asks a few questions, then runs the whole road and stops only for your two OKs and posting.
Delete ${root} when you are done; the demo has its own brain and never touches yours.`);
