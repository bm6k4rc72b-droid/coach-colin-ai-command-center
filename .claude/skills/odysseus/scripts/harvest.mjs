#!/usr/bin/env node
// Harvest: what the maker said outside the gates ("no, slower", "use the Fish voice, not Kokoro", "never a whoosh on every
// cut") read from a chat log and proposed as lessons. Nothing is used until the maker says yes (brain.mjs status, approve), and until
// then only they can read the lines, in a terminal: an assistant sees a count (brain-store.js shown).
//   node scripts/harvest.mjs <session.jsonl> [--propose]   list the corrections and decisions; --propose adds them as proposed lessons
//   node scripts/harvest.mjs repeats <folder of chat logs> [--min 2] [--projects <folder of videos>] [--propose]
//        across the chats the maker names: what was said again in --min chats or more (worded differently counts), the same
//        scripts run in the same order (a candidate for one command), and with --projects the stage sent back in video after
//        video. Counts only; keys and personal details are masked; --propose adds each repeated saying as one proposed lesson.
//   node scripts/harvest.mjs --hook                        the plugin's Stop hook: reads {transcript_path} from stdin, only the part
//        that is new since the last run, only in a chat that worked on Odysseus; proposes quietly, prints nothing, never blocks.
//        Off unless the maker sets ODYSSEUS_HARVEST=on: it saves their own words, so they ask for it first.
// Pattern pick-out only: no model, no tokens, nothing leaves the machine. Chat logs: ~/.claude/projects/<folder>/<session>.jsonl.
// Built from: thedotmack/claude-mem (Apache-2.0, a hook that turns a session into memory) and zhayujie/CowAgent (MIT, the
// maker's corrections harvested from a finished job into proposed lessons). Repeats, ideas only: globalmpc/nomore (MIT) and
// Eigenwise/eigenwise-toolshed (MIT), a correction counted across chats; ATaC-team/ATaC (MIT) and n8n-io/automation-mining-skill
// (Apache-2.0), repeated step runs as candidate commands; ratel-ai/ratel (MIT), the stage that keeps failing.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BRAIN = process.env.ODYSSEUS_BRAIN || path.join(os.homedir(), '.odysseus');
// what a correction or a decision sounds like
const SAYS = [/^(no|nope|not that|wrong)\b[,.!:\s]/i, /\b(don'?t|do not|never|always|stop|avoid)\b/i, /\buse\b[^.]{1,60}\b(not|instead of|rather than)\b/i, /\btoo (fast|slow|loud|quiet|long|short|dark|bright|big|small|busy|much|many|chubby|skinny|thin|generic|glossy|ai|stiff)\b/i,
  /\b(slower|faster|louder|quieter|darker|brighter|bigger|smaller|shorter|longer)\b/i, /\bfrom now on\b/i, /\bi (love|loved|hate|hated|like|liked|don'?t like|prefer)\b/i, /\b(approved?|that's it|perfect, keep)\b/i, /\binstead\b/i, /\bmust (look|be|sound|stay)\b/i];
const ODY = /odysseus/i; // every Odysseus chat runs the skill's own scripts by their path, which names it; "project.json" alone is any Node repo
const clean = s => s.replace(/<(system-reminder|command-[\w-]+|local-command-stdout)>[\s\S]*?<\/\1>/g, '').replace(/\s+/g, ' ').trim();
// one log entry: the maker's correction or decision in it, or nothing
const heard = e => {
  if (e.type !== 'user' || e.isMeta || e.toolUseResult) return null;
  const c = e.message?.content, text = clean(typeof c === 'string' ? c : Array.isArray(c) ? c.filter(p => p.type === 'text').map(p => p.text).join(' ') : '');
  return text && text.length <= 400 && text.length >= 6 && SAYS.some(r => r.test(text)) ? text : null;
};
export function said(jsonl) {
  const out = [];
  for (const line of jsonl.split('\n')) { let e; try { e = JSON.parse(line) } catch { continue } const t = heard(e); if (t) out.push(t) }
  return [...new Set(out)];
}

// ---- repeats: counted across chats and videos, never one chat's noise
const SMALL = new Set('the a an and or but of to in on at for with from by is are was were be it its this that these those as so not no you your we our i me my please again make made just very really too more can could would should do does did have has had them they he she his her there here now then one use put'.split(' '));
const stem = w => { const t = w.replace(/(ing|ers?|ed|ly|es|s)$/, ''); return t.length >= 3 ? t : w };
export const keyWords = t => new Set(t.toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').split(/\s+/).filter(w => w.length > 1 && !SMALL.has(w)).map(stem));
// one saying when two key words are shared and they are half of all the key words; a correction with one key word ("no, slower") is one saying only with another that has that word and no other
const alike = (a, b) => { let n = 0; for (const w of a) if (b.has(w)) n++; return n > 0 && (n >= 2 || (n === a.size && n === b.size)) && n / (a.size + b.size - n) >= 0.5 };
// chats: [{ name, said: [text], steps: [script] }] -> sayings and step runs seen in min chats or more, most chats first
export function repeats(chats, min = 2) {
  const groups = [], runs = new Map();
  for (const c of chats) {
    for (const t of new Set(c.said)) { const w = keyWords(t); let g = groups.find(g => alike(g.words, w)); if (!g) groups.push(g = { words: w, chats: new Set(), text: t }); g.chats.add(c.name); if (t.length < g.text.length) g.text = t }
    const st = c.steps.filter((x, i) => x !== c.steps[i - 1]);
    for (let n = 3; n <= 6; n++) for (let i = 0; i + n <= st.length; i++) { const k = st.slice(i, i + n).join(' > '); if (!runs.has(k)) runs.set(k, new Set()); runs.get(k).add(c.name) }
  }
  const sayings = groups.filter(g => g.chats.size >= min).map(g => ({ chats: g.chats.size, text: g.text })).sort((a, b) => b.chats - a.chats);
  const steps = []; // the longest run first; a shorter run inside it is the same habit, not a second one
  for (const [k, s] of [...runs].filter(([, s]) => s.size >= min).sort((a, b) => b[0].split(' > ').length - a[0].split(' > ').length || b[1].size - a[1].size)) if (!steps.some(x => x.run.includes(k) && x.chats >= s.size)) steps.push({ chats: s.size, run: k });
  return { sayings, steps: steps.sort((a, b) => b.chats - a.chats) };
}
// every video folder under dir: the stage sent back in min videos or more, with the reason given most
export function stuckStages(dir, min = 2) {
  const by = new Map(); let videos = 0;
  for (const d of fs.existsSync(dir) ? fs.readdirSync(dir) : []) {
    let p; try { p = JSON.parse(fs.readFileSync(path.join(dir, d, 'project.json'), 'utf8')) } catch { continue } videos++;
    for (const b of Array.isArray(p.sentBack) ? p.sentBack : []) { if (!b?.k) continue; const s = by.get(b.k) || { videos: new Set(), times: 0, why: new Map() }; by.set(b.k, s); s.videos.add(d); s.times++; const w = String(b.why || '').trim().toLowerCase(); if (w) s.why.set(w, (s.why.get(w) || 0) + 1) }
  }
  return { videos, stages: [...by].filter(([, s]) => s.videos.size >= min).map(([k, s]) => ({ stage: k, videos: s.videos.size, times: s.times, why: [...s.why].sort((a, b) => b[1] - a[1])[0]?.[0] || '' })).sort((a, b) => b.videos - a.videos || b.times - a.times) };
}
const SCRIPT = /scripts[\\/]([\w-]+\.mjs)/g;
async function readChats(dir) {
  const { maskAll } = await import('./upkeep.mjs'), readline = await import('node:readline'), files = [], chats = []; let skipped = 0;
  const walk = d => { for (const n of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, n.name); if (n.isDirectory()) walk(f); else if (/\.jsonl$/i.test(n.name)) files.push(f) } }; walk(dir);
  for (const f of files) {
    const c = { name: f, said: [], steps: [] }; let ody = false;
    for await (const line of readline.createInterface({ input: fs.createReadStream(f, { encoding: 'utf8' }), crlfDelay: Infinity })) {
      if (!ody && ODY.test(line)) ody = true;
      let e; try { e = JSON.parse(line) } catch { continue }
      const t = heard(e); if (t) c.said.push(maskAll(t));
      if (e.type === 'assistant' && Array.isArray(e.message?.content)) for (const p of e.message.content) if (p.type === 'tool_use' && typeof p.input?.command === 'string') for (const m of p.input.command.matchAll(SCRIPT)) c.steps.push(m[1]);
    }
    if (ody) chats.push(c); else skipped++;
  }
  return { chats, skipped };
}
async function propose(list, source) {
  const B = await import('./brain-store.js'), d = await B.open(); let n = 0;
  for (const t of list) { const text = `The maker said: "${t}"`.replace(/\s+/g, ' ').trim(); if (!d.prepare('SELECT 1 FROM lessons WHERE text = ?').get(text)) { B.propose(d, text, source); n++ } }
  return n;
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  const a = process.argv.slice(2);
  if (a[0] === '--hook') {
    // never stops the chat: any fault is swallowed and the exit is 0
    try {
      if (String(process.env.ODYSSEUS_HARVEST || '').toLowerCase() === 'on') {
        const inp = JSON.parse(fs.readFileSync(0, 'utf8')), f = inp.transcript_path;
        if (f && fs.existsSync(f)) {
          const sf = path.join(BRAIN, 'harvest.json'); let st = {}; try { st = JSON.parse(fs.readFileSync(sf, 'utf8')) } catch {}
          const seen = st[f] || { at: 0, ody: false }, size = fs.statSync(f).size;
          if (size > seen.at) {
            // the place is saved first, so a failure never makes the next run read the whole log again
            const save = ody => { st[f] = { at: size, ody }; fs.mkdirSync(BRAIN, { recursive: true }); fs.writeFileSync(sf, JSON.stringify(st)) };
            const MAX = +process.env.ODYSSEUS_HARVEST_MAX || 4e6, fd = fs.openSync(f, 'r');
            try {
              // did this chat touch Odysseus? read in 1 MB pieces, never the whole log as one string
              let ody = seen.ody; for (let p = seen.at, b = Buffer.alloc(1 << 20); !ody && p < size; p += b.length - 256) { const n = fs.readSync(fd, b, 0, b.length, p); ody = ODY.test(b.toString('utf8', 0, n)); if (n < b.length) break }
              save(ody);
              if (ody) { const from = Math.max(seen.at, size - MAX), buf = Buffer.alloc(size - from); fs.readSync(fd, buf, 0, buf.length, from); await propose(said(buf.toString('utf8')), 'harvest ' + path.basename(f)) } // only the newest MAX bytes
            } finally { fs.closeSync(fd) }
          }
        }
      }
    } catch {}
    process.exit(0);
  }
  if (a[0] === 'repeats') {
    try {
      const val = k => { const i = a.indexOf(k); return i < 0 ? undefined : a[i + 1] }, dir = a[1], min = Math.max(1, Math.round(+val('--min') || 2)), pro = val('--projects');
      if (!dir || dir.startsWith('--') || !fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) throw Error('node scripts/harvest.mjs repeats <folder of chat logs> [--min 2] [--projects <folder of videos>] [--propose]   (the chat logs: ~/.claude/projects/<folder>)');
      if (pro && !fs.existsSync(pro)) throw Error(`--projects ${pro} is not a folder`);
      const { chats, skipped } = await readChats(dir), r = repeats(chats, min), st = pro ? stuckStages(pro, min) : null, n = x => `${String(x).padStart(3)} chat${x === 1 ? ' ' : 's'}  `;
      console.log(`Read ${chats.length} Odysseus chat${chats.length === 1 ? '' : 's'} in ${dir}${skipped ? ` (${skipped} left out: never ran Odysseus)` : ''}. Nothing left this computer; keys and personal details are masked.`);
      if (!r.sayings.length && !r.steps.length && !st?.stages.length) console.log(`Nothing repeated in ${min} chats or more.`);
      if (r.sayings.length) console.log(`\nSaid again and again (each a rule Odysseus should already hold):\n${r.sayings.map(g => `${n(g.chats)}"${g.text}"`).join('\n')}`);
      if (r.steps.length) console.log(`\nThe same scripts run in the same order (a candidate for one command; the maker decides):\n${r.steps.map(g => n(g.chats) + g.run).join('\n')}`);
      if (st?.stages.length) console.log(`\nStages sent back in video after video (fix the brief or the check, not one video):\n${st.stages.map(g => `  ${g.stage}: sent back in ${g.videos} of ${st.videos} videos (${g.times} times)${g.why ? `; most often "${g.why}"` : ''}`).join('\n')}`);
      if (a.includes('--propose')) { const k = await propose(r.sayings.map(g => `in ${g.chats} chats: ${g.text}`), 'harvest repeats'); console.log(`\n${k} proposed as new lessons (the rest were already in the brain). The maker reads and approves or drops each in a terminal: node scripts/brain.mjs status`) }
    } catch (e) { console.error(String(e?.message || e).replace(/\.$/, '')); process.exit(1) }
    process.exit(0);
  }
  try {
    const f = a.find(x => !x.startsWith('--')); if (!f || !fs.existsSync(f)) throw Error('node scripts/harvest.mjs <session.jsonl> [--propose]  |  --hook');
    const list = said(fs.readFileSync(f, 'utf8'));
    console.log(list.length ? `${list.length} correction(s) or decision(s):\n${list.map(t => '  - ' + t).join('\n')}` : 'Nothing that reads as a correction or a decision.');
    if (a.includes('--propose')) { const n = await propose(list, 'harvest ' + path.basename(f)); console.log(`${n} proposed as new lessons (the rest were already in the brain). The maker reads and approves or drops each in a terminal: node scripts/brain.mjs status`) }
  } catch (e) { console.error(String(e?.message || e).replace(/\.$/, '')); process.exit(1) }
}
