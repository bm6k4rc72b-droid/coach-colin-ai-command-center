#!/usr/bin/env node
// Planning a video: the brief, the budget and the schedule. See guides/plan.md.
//   node scripts/brief.mjs --brief brief.md                 a one-page brief to fill in
//   node scripts/brief.mjs --check brief.md                 every line answered, no vague answers
//   node scripts/brief.mjs --budget new > budget.txt        a budget file to fill in
//   node scripts/brief.mjs --budget budget.txt [--have 5000]   totals with retries, what it costs per finished second, and whether it fits
//   node scripts/brief.mjs --schedule --post 2026-12-20 --for shorts --seconds 60 --way code|ai|film|footage|mixed
//       [--level first|good|pro] [--hours 2] [--days mon-fri|all]   stages worked back from the post date
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';

const argv = process.argv.slice(2), o = {};
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[++i];

// ---- the brief
const FIELDS = [
  ['Who', 'One kind of person, e.g. "people who just bought their first car"'],
  ['Where', 'YouTube long, Shorts, Reels, TikTok, Facebook, a site, a client'],
  ['After watching they will', 'Feel, learn, do, buy, follow, share: one thing'],
  ['Length and shape', 'e.g. 55 seconds, 9:16'],
  ['The idea in one sentence', 'From guides/idea.md'],
  ['The promise', 'What the title and thumbnail promise, and how the end keeps it'],
  ['Three titles', 'Written before the script'],
  ['The surprise', 'The one fact from the fact sheet that is the hook'],
  ['The vision', 'What it means, not what it is about'],
  ['Direction', 'A director from find.mjs --director list, or none'],
  ['Look', 'One style slug from find.mjs, plus what makes it yours'],
  ['Way of making', 'Filmed, drawn in code, video model, footage, or a mix; per part'],
  ['Voice', 'Yours, a voice tool (which voice), text only, or none'],
  ['Music and sound', 'Your track, a made score, licensed, or none'],
  ['What we already have', 'Face, voice, footage, brand, music, money, time'],
  ['Budget', 'Total, from brief.mjs --budget, and the money or credits you have'],
  ['Test first', 'The one shot or second you make before the rest'],
  ['Backup', 'What you do if the paid or risky step fails'],
  ['Post date', 'The maker\'s own date and words (project.json), or "as soon as it is good"; never one you pick'],
  ['Done means', 'The checks it must pass before it goes out'],
];
if (o.brief) {
  const md = `# Brief: ______\n\nThis is for ______ who want ______; after watching they will ______.\n\n` + FIELDS.map(([k, hint]) => `**${k}:** \n<!-- ${hint} -->\n`).join('\n');
  if (o.brief === true) console.log(md); else { fs.mkdirSync(path.dirname(path.resolve(o.brief)), { recursive: true }); fs.writeFileSync(o.brief, md); console.log('Wrote ' + o.brief); }
  process.exit(0);
}
if (o.check) {
  if (!fs.existsSync(o.check)) { console.error('No file ' + o.check); process.exit(1); }
  const txt = fs.readFileSync(o.check, 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  const warn = [];
  const VAGUE = [[/\b(everyone|everybody|anyone|all ages|general audience|the public)\b/i, 'name one kind of person'], [/\b(go viral|viral|get views|blow up)\b/i, 'say what the viewer will feel or do'], [/\b(cinematic|epic|engaging|high quality|professional|modern|aesthetic|amazing|stunning)\b/i, 'describe it; these words describe every video'], [/\b(tbd|todo|later|not sure|\?\?|idk|maybe)\b/i, 'not decided yet']];
  const get = k => { const m = txt.match(new RegExp(`\\*\\*${k.replace(/[()]/g, '\\$&')}:\\*\\*([^\\n]*(?:\\n(?!\\*\\*)[^\\n]*)*)`)); return m ? m[1].trim() : null; };
  let filled = 0;
  for (const [k] of FIELDS) {
    const v = get(k);
    if (v === null) { warn.push(`${k}: missing line.`); continue; }
    if (!v || /^_+$/.test(v)) { warn.push(`${k}: empty.`); continue; }
    filled++;
    for (const [re, why] of VAGUE) { const m = v.match(re); if (m) warn.push(`${k}: "${m[0]}": ${why}.`); }
  }
  const t3 = get('Three titles'); if (t3 && t3.split(/\n|;|\|/).filter(s => s.trim().length > 3).length < 3) warn.push('Three titles: write three, one per line or separated by ";".');
  if (/This is for _+/.test(txt)) warn.push('The first sentence ("This is for ___ who want ___") is not filled in.');
  console.log(`${filled} of ${FIELDS.length} lines answered.`);
  if (warn.length) { console.log('\nTo fix:\n- ' + warn.join('\n- ')); process.exit(2); }
  console.log('The brief is complete. Keep it beside you; check every later choice against the first sentence.');
  process.exit(0);
}

// ---- budget
if (o.budget === 'new' || o.budget === true) {
  console.log(`# Budget. One line per paid step:  item | how many | cost each | tries
# "tries" is how many attempts one usable result takes (start with 2 for pictures, 3 for video).
# Costs are in your unit: credits, dollars, minutes of a plan. Free steps can stay as a reminder with cost 0.
unit: credits
video clips, 5 s, 720p     | 12 | 140 | 3
start stills               | 12 | 30  | 2
voice-over, per 1,000 characters | 1 | 50 | 2
music                      | 1  | 0   | 1
upscale finished film      | 1  | 200 | 1
seconds: 60`);
  process.exit(0);
}
if (o.budget) {
  if (!fs.existsSync(o.budget)) { console.error('No file ' + o.budget + '. Start one with: node scripts/brief.mjs --budget new > budget.txt'); process.exit(1); }
  let unit = 'credits', secs = 0;
  const rows = [];
  for (const line of fs.readFileSync(o.budget, 'utf8').split(/\r?\n/)) {
    const l = line.trim(); if (!l || l.startsWith('#')) continue;
    let m = l.match(/^unit:\s*(.+)$/i); if (m) { unit = m[1].trim(); continue; }
    m = l.match(/^seconds:\s*([\d.]+)/i); if (m) { secs = +m[1]; continue; }
    const c = l.split('|').map(x => x.trim());
    if (c.length < 3) { console.error('Cannot read: ' + l + '\n  Write: item | how many | cost each | tries'); process.exit(1); }
    const n = +c[1].replace(/,/g, ''), cost = +c[2].replace(/[^\d.]/g, ''), tries = c[3] ? +c[3] : 1;
    if ([n, cost, tries].some(x => !isFinite(x))) { console.error('Numbers needed in: ' + l); process.exit(1); }
    rows.push({ item: c[0], n, cost, tries, once: n * cost, total: n * cost * tries });
  }
  const once = rows.reduce((a, r) => a + r.once, 0), total = rows.reduce((a, r) => a + r.total, 0), f = x => Math.round(x).toLocaleString('en');
  const w = Math.max(10, ...rows.map(r => r.item.length));
  console.log(`${'Item'.padEnd(w)}  How many  Each  Tries  If first try works  With tries`);
  rows.forEach(r => console.log(`${r.item.padEnd(w)}  ${String(r.n).padStart(8)}  ${String(r.cost).padStart(4)}  ${String(r.tries).padStart(5)}  ${f(r.once).padStart(18)}  ${f(r.total).padStart(10)}`));
  console.log(`${'Total'.padEnd(w)}  ${''.padStart(8)}  ${''.padStart(4)}  ${''.padStart(5)}  ${f(once).padStart(18)}  ${f(total).padStart(10)}  ${unit}`);
  const big = [...rows].sort((a, b) => b.total - a.total)[0];
  if (big && total) console.log(`\nThe biggest cost is "${big.item}" (${Math.round(100 * big.total / total)}%). Test one of it before you make the rest.`);
  if (secs) console.log(`Per finished second: ${f(total / secs)} ${unit}.`);
  if (o.have) {
    const have = +String(o.have).replace(/,/g, '');
    if (total <= have * 0.8) console.log(`Fits: ${f(total)} of ${f(have)} ${unit}, with ${f(have - total)} left for fixes.`);
    else if (total <= have) console.log(`Tight: ${f(total)} of ${f(have)} ${unit}. Less than 20% is left for fixes; cut a paid step or make one part in code or with footage.`);
    else console.log(`Does not fit: ${f(total)} needed, ${f(have)} ${unit} available (short by ${f(total - have)}). Cut shots, lower the resolution for drafts, or make parts for free.`);
  }
  process.exit(0);
}

// ---- schedule
if (o.schedule) {
  if (!o.post) { console.error('Add --post YYYY-MM-DD'); process.exit(1); }
  const post = new Date(o.post + 'T12:00:00'), today = new Date((o.today || new Date().toISOString().slice(0, 10)) + 'T12:00:00');
  if (isNaN(post) || post.toISOString().slice(0, 10) !== String(o.post)) { console.error('Cannot read the date ' + o.post + ' (YYYY-MM-DD, a real day)'); process.exit(1); }
  const plat = String(o.for || 'shorts').toLowerCase(), long = /youtube|long/.test(plat) && !/short/.test(plat);
  const secs = +(o.seconds || (long ? 600 : 60)), way = String(o.way || 'mixed').toLowerCase(), level = String(o.level || 'good').toLowerCase();
  const perDay = +(o.hours || 2), weekdays = String(o.days || 'all').toLowerCase() !== 'all';
  const L = Math.pow(Math.max(1, secs / 60), 0.85);
  const MAKE = { code: 7, ai: 6, film: 4, footage: 3, mixed: 6 }[way] ?? 6;
  const lv = { first: 1.6, good: 1, pro: 1.25 }[level] ?? 1;
  // hours for a 60 s video at "good"; [name, hours, scales with length]
  const ST = [['Idea and titles', 1, 0.3], ['Research and fact sheet', 2, 1], ['Brief, budget, look test', 1, 0.3], ['Script', 2, 1], ['Storyboard', 1.5, 1], ['Make', MAKE, 1], ['Edit', 3, 1], ['Sound', 1.5, 1], ['Colour, captions, export', 1.5, 0.8], ['Thumbnail, title, description', 1.5, 0.2], ['Watch on a phone, fix', 1, 0.6]];
  const stages = ST.map(([name, h, s]) => ({ name, h: Math.round(h * lv * (1 + (L - 1) * s) * 2) / 2 }));
  const buffer = Math.round(stages.reduce((a, s) => a + s.h, 0) * 0.2 * 2) / 2;
  stages.push({ name: 'Buffer for problems', h: buffer });
  const work = d => !weekdays || (d.getDay() !== 0 && d.getDay() !== 6);
  // walk backwards from the day before the post date, filling days
  let day = new Date(post); day.setDate(day.getDate() - 1); while (!work(day)) day.setDate(day.getDate() - 1);
  let left = perDay;
  const plan = [];
  for (const s of [...stages].reverse()) {
    let need = s.h; const end = new Date(day);
    while (need > 0) {
      const take = Math.min(need, left); need -= take; left -= take;
      if (left <= 0 && need > 0) { do day.setDate(day.getDate() - 1); while (!work(day)); left = perDay; }
    }
    plan.unshift({ ...s, start: new Date(day), end });
    if (left <= 0) { do day.setDate(day.getDate() - 1); while (!work(day)); left = perDay; }
  }
  const total = stages.reduce((a, s) => a + s.h, 0);
  const fmt = d => d.toISOString().slice(0, 10) + ' ' + ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()];
  const pname = long ? 'YouTube video' : ({ shorts: 'Short', short: 'Short', reels: 'Reel', reel: 'Reel', tiktok: 'TikTok', facebook: 'Facebook video' }[plat] || plat + ' video');
  console.log(`Schedule for a ${secs >= 120 ? Math.round(secs / 60) + ' minute' : secs + ' second'} ${pname} made by ${way === 'ai' ? 'a video model' : way}, level ${level}, ${perDay} hours a ${weekdays ? 'weekday' : 'day'}. About ${total} hours.\n`);
  plan.forEach(s => console.log(`${s.name.padEnd(32)} ${String(s.h).padStart(5)} h   ${fmt(s.start)}${+s.start !== +s.end ? ' to ' + fmt(s.end) : ''}`));
  console.log(`${'Post'.padEnd(32)} ${''.padStart(5)}     ${fmt(post)}`);
  const first = plan[0].start;
  if (first < today) {
    let days = 0; const d = new Date(today); while (d < post) { if (work(d)) days++; d.setDate(d.getDate() + 1); }
    const need = days ? Math.ceil(total / days * 2) / 2 : total;
    let n = Math.ceil(total / perDay); const e = new Date(today); while (n > 0) { if (work(e)) n--; e.setDate(e.getDate() + 1); } while (!work(e)) e.setDate(e.getDate() + 1);
    const fix = need <= 6 ? `work ${need} hours a ${weekdays ? 'weekday' : 'day'}, or ` : '';
    const have = days * perDay, sum = (sec, make, buf) => { const l = Math.pow(Math.max(1, sec / 60), 0.85); const t = ST.reduce((a, [nm, h, s]) => a + Math.round((nm === 'Make' ? make : h) * lv * (1 + (l - 1) * s) * 2) / 2, 0); return t + (buf ? Math.round(t * 0.2 * 2) / 2 : 0); };
    let short = 0; for (let sec = secs - 5; sec >= 5; sec -= 5) if (sum(sec, MAKE, true) <= have && sum(sec, MAKE, true) < total) { short = sec; break; }
    const stills = sum(secs, Math.min(MAKE, 2), true), fewer = sum(secs, MAKE, false), bsec = Math.min(secs, Math.max(5, Math.round(secs * 0.6 / 5) * 5)), both = sum(bsec, Math.min(MAKE, 2), false), bshorter = sum(bsec, Math.min(MAKE, 2), false) < sum(secs, Math.min(MAKE, 2), false);
    const offers = [short && `a shorter cut: ${short} s instead of ${secs} s (about ${sum(short, MAKE, true)} h)`, stills <= have && `stills with camera moves instead of full animation (about ${stills} h)`, fewer <= have && `one review round, no spare time for problems (about ${fewer} h)`, !short && stills > have && fewer > have && both <= have && `${bshorter ? `all three: about ${bsec} s, stills` : 'stills'} and one review round (about ${both} h)`].filter(Boolean);
    console.log(`\nThis does not fit the maker's date: about ${total} hours of work, ${have} hours left before ${fmt(post)} at ${perDay} hours a ${weekdays ? 'weekday' : 'day'}. Keep the date and make a smaller version:\n${offers.length ? offers.map((x, i) => `  ${i + 1}. ${x}`).join('\n') : '  nothing smaller fits: say so to the maker'}${fix ? `\nOr ${fix.replace(/, or $/, '')}.` : ''}\nThe date is the maker's: never move it yourself. (At ${perDay} hours a ${weekdays ? 'weekday' : 'day'} the whole plan would need until ${fmt(e)}; only the maker can choose that.)`);
    process.exit(2);
  }
  console.log(`\nStart on ${fmt(first)}. The estimates are for someone at "${level}" level; your first two videos will show your real hours. Write them down and pass --hours to match.`);
  process.exit(0);
}

console.log(`node scripts/brief.mjs --brief brief.md
node scripts/brief.mjs --check brief.md
node scripts/brief.mjs --budget new > budget.txt
node scripts/brief.mjs --budget budget.txt --have 5000
node scripts/brief.mjs --schedule --post 2026-12-20 --for shorts --seconds 60 --way code --level first --hours 2`);
