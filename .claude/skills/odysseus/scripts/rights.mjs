#!/usr/bin/env node
// Rights and safety: a sheet for every asset, and checks for licences, consent, AI labels and paid promotion. See guides/rights.md.
//   node scripts/rights.mjs --sheet rights.md
//   node scripts/rights.mjs --scan <project folder>            files in assets/ make/ sound/ the sheet does not list
//   node scripts/rights.mjs --check rights.md [--money yes] [--policy copyright-free|licensed --credit-ok yes]    exit 0 passes, 2 has problems
//        every asset is also held to the project's rights policy (project.json "rights", next to rights.md; rightspolicy.mjs):
//        copyright-free allows only the maker's own work, CC0 and public domain (CC BY too with --credit-ok); no policy fails and asks
//   node scripts/rights.mjs --disclose --for youtube|tiktok|instagram|facebook
//   node scripts/rights.mjs --risk script.txt [--sheet-file rights.md] [--for douyin,...]   the Safety lines of guides/rights.md as a
//        word check on what the video says: health claims, promised money, things a viewer could copy and get hurt, proof words
//        with no proof, and (only when --for names a China platform) sending viewers to another app. It names lines to read, with
//        their numbers; it holds no platform's rule text, and a clean result is not a platform's yes. exit 0 clean, 2 lines to read.
//        --check runs it by itself on the script.txt beside the sheet. To keep a line on purpose, with the maker's reason, add
//        "## Risky lines kept" to the sheet: | the whole line | why it is fine |
//   node scripts/rights.mjs test                              self-check
//   node scripts/rights.mjs --credits rights.md [--out out/credits.md]   ready-to-paste credit lines for every CC BY or
//        credit-required asset (and every bound cue in sound/spots.json with a credit), with the edit notice CC BY asks for
// An optional last column, Decision, says what happened to each asset: cleared, rejected, unresolved or not used.
// Unresolved fails --check (and so the rights and publish stages); rejected and not used are out of the film.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';
import { peopleIn, readAnswer, WRITE } from './lora.mjs';
import { policyOf, policyFrom, allowedBy, describe, ASK, pickPolicy } from './rightspolicy.mjs'; // the maker's per-project policy: one test for every check and finder // the one reader of the People table and its Consent cell, the same one the face and voice gates use

const argv = process.argv.slice(2), o = {};
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) o[argv[i].slice(2)] = argv[i + 1] === undefined || argv[i + 1].startsWith('--') ? true : argv[++i];
const KINDS = ['music', 'sound', 'footage', 'image', 'font', 'voice', 'person', 'brand', 'ai', 'code', 'data'];
const DECISIONS = ['cleared', 'rejected', 'unresolved', 'not used'];

const SHEET = `# Rights: ______

Every thing in the video you did not make yourself, and everything made with a tool whose terms matter. See guides/rights.md.
Kinds: ${KINDS.join(', ')}.

| Asset | Kind | Source | Licence | Proof | Credit |
|---|---|---|---|---|---|
| voice.wav | voice | my own recording | my own | - | - |

## People and voices

<!-- Everyone recognisable, and every cloned voice or face. Consent, for a real person who said yes: yes, 2026-12-01 (the day they did). For a made-up one: invented. -->
| Who | In which shot | Consent | Where it is kept |
|---|---|---|---|

## Labels

**AI made or changed something that looks real:** no
<!-- yes / no. If yes, set the platform's AI label: rights.mjs --disclose --for youtube -->

**Paid promotion, free product or affiliate links:** no
<!-- yes / no. If yes: said in the video, the platform's paid box ticked, links marked -->

**Made for kids:** no
`;

const DISCLOSE = {
  youtube: ['AI: tick "altered or synthetic content" when realistic people, places or events were made or changed by AI (a real person saying what they did not, a real place changed, a made-up real-looking event). Not needed for clearly unreal, animated or stylised work, colour, captions or script help.', 'Paid promotion: tick "includes paid promotion" in Details for any sponsor, free product or paid mention, and say it in the video.', 'Made for kids: answer truthfully in Audience; it turns off comments and personalised ads.', 'Music: use YouTube Audio Library or a licence you can prove; Content ID claims can take the ad money.'],
  tiktok: ['AI: turn on "AI-generated content" for realistic AI pictures, video or voices; TikTok may also add the label itself from content credentials.', 'Paid promotion: turn on the "branded content" or "your brand" switch, and say it.', 'Music: TikTok\'s Commercial Music Library for business accounts and branded posts; the full sound library is for personal, non-commercial posts.'],
  instagram: ['AI: Meta adds "AI info" labels and asks you to label realistic AI video and audio yourself.', 'Paid promotion: use the "paid partnership" label and tag the brand.', 'Music: in-app music is licensed for use inside Instagram only.'],
  facebook: ['AI: Meta adds "AI info" labels and asks you to label realistic AI video and audio yourself.', 'Paid promotion: use the "paid partnership" label and tag the brand.', 'Music: in-app music is licensed for use inside Facebook only; Rights Manager claims block or take earnings.'],
};

// What a video says, read against the Safety lines of guides/rights.md. Odysseus's own word lists (written 2026-12-21; no platform page
// was read for them: scripts/fresh.json). Idea from liuxingqitd/content-risk-detector (MIT): a script is checked before it is posted.
const ILL = 'cancer|diabetes|depression|anxiety|adhd|autism|arthritis|acne|eczema|alzheimer\'?s|dementia|asthma|covid|hiv|aids|obesity|baldness|hair loss|high blood pressure|heart disease|tumou?rs?|infections?|diseases?|illness(?:es)?';
const RISK = [
  ['health', 'a health claim. Platforms remove medical claims that go against health authorities: say what one named study found, with its source in facts.md, or cut it', [
    new RegExp(`\\b(?:cures?|cured|heals?|healed|reverses?|reversed|eliminates?|gets? rid of)\\s+(?:your\\s+|the\\s+|all\\s+|any\\s+)?(?:${ILL})\\b`, 'i'),
    /\b(?:doctors?|big pharma) hate\b|\b(?:doctors?|big pharma|they)\s+(?:don'?t want you to know|won'?t tell you)\b/i,
    /\b(?:stop|quit|throw away|ditch|you don'?t need)\s+(?:taking\s+)?(?:your\s+)?(?:medication|medicine|meds|insulin|antidepressants|chemo(?:therapy)?|vaccines?)\b/i,
    /\binstead of (?:seeing |going to )?(?:a |your |the )?(?:doctor|chemo(?:therapy)?|medication|medicine|vaccine|surgery)\b/i,
    /\b(?:miracle|secret) (?:cure|pill|remedy|treatment)\b/i, /\blose \d+ ?(?:kg|kilos?|lbs?|pounds?|stone) in \d+ (?:days?|weeks?)\b/i, /\bno side effects\b/i]],
  ['money', 'a promised result with money. Say what happened in one named case, with its number, or cut it', [
    /\bguaranteed (?:income|returns?|profits?|results?|approval|wins?|money)\b/i, /\b(?:risk[- ]free|zero risk|you (?:can'?t|cannot) lose)\b/i, /\bget rich (?:quick|fast|overnight)\b/i,
    /\b(?:make|earn) \$?\d[\d,.]*k? (?:a|per|every) (?:day|week|month|hour)\b/i, /\bdouble your (?:money|income|investment)\b/i]],
  ['danger', 'something a viewer could copy and get hurt. Show the safe way, or say plainly not to copy it', [
    /\btry this at home\b/i, /\b(?:mix|mixing|combine|combining) (?:bleach|ammonia) (?:and|with) (?:ammonia|bleach|vinegar|alcohol)\b/i,
    /\b(?:without|no need for|no need to wear|(?:you )?don'?t need|skip the|skip your) (?:a |an |any |the |your )?(?:mask|respirator|gloves|goggles|safety glasses|helmet|harness|seat ?belt|life ?jacket|eye protection|hearing protection|electrician|permit)\b/i,
    /\b(?:with|while|leave|leaving) the (?:power|mains|breaker|gas) (?:still )?on\b/i, /\bwithout (?:turning|switching|shutting) off the (?:power|mains|breaker|gas|water)\b/i]],
  ['proof', 'a proof word with no proof beside it. Name the study or the body that said so (facts.md), or cut the word', [
    /\b(?:clinically|scientifically|medically) proven\b/i, /\bdoctor[- ]recommended\b/i, /\bfda[- ]approved\b/i, /(?:^|[^\d.])100 ?% (?:safe|guaranteed|effective)\b/i]],
  ['off-platform', 'sending viewers to another app or a phone number. Chinese platforms limit this (not read on their own pages here: read the platform\'s rule before posting)', [
    /\b(?:wechat|weixin|whatsapp|telegram|qq)\b|微信|加我|私信/i, /\b(?:dm|text|message|call) me (?:on|at)\b/i, /(?<![\d-])\+?\d(?:[ -]?\d){9,13}(?![\d-])/]]
];
const CHINA = ['douyin', 'xiaohongshu', 'bilibili', 'kuaishou', 'channels'];
// a safe-way line ("never work with the power on", "do not try this at home") is the opposite of the fault
const NOT = /\b(?:don'?t|do not|never|not|nobody should|no one should)\b[^.!?]{0,60}$/i;
function riskLines(text, { china = false } = {}) {
  const out = [];
  String(text || '').split(/\r?\n/).forEach((line, i) => {
    if (!line.trim() || line.trim().startsWith('#')) return;
    for (const [kind, why, res] of RISK) {
      if (kind === 'off-platform' && !china) continue;
      for (const re of res) { const m = re.exec(line); if (!m) continue; if (kind === 'danger' && !/^\W*(?:you )?don'?t need|^\W*no need/i.test(m[0]) && NOT.test(line.slice(0, m.index))) continue; out.push({ n: i + 1, kind, quote: m[0].trim(), line: line.trim(), why }); break }
    }
  });
  return out;
}
const flat = l => String(l).toLowerCase().replace(/\s+/g, ' ').replace(/^[\s"'“”]+|[\s"'“”.!?]+$/g, '');
// the risky lines of the script that the sheet does not keep with a reason ("## Risky lines kept": | the whole line | why it is fine |)
function riskOpen(sheetText, script, opt) {
  const kept = table(sheetText || '', '| Line').filter(r => r[0] && r[1] && !/^[-?\s]*$/.test(r[1])).map(r => flat(r[0]));
  return riskLines(script, opt).filter(h => !kept.includes(flat(h.line)));
}
const riskSay = (h, file) => `${file} line ${h.n}: "${h.quote}": ${h.why}. To keep it on purpose, in the maker's words: add "## Risky lines kept" to the sheet with | ${h.line} | why it is fine |`;

const rows = t => t.split(/\r?\n/).filter(l => /^\|/.test(l) && !/^\|\s*-/.test(l)).map(l => l.split('|').slice(1, -1).map(c => c.trim()));
function table(t, head) { const i = t.indexOf(head); if (i < 0) return []; const after = t.slice(i); const end = after.slice(1).search(/\n## /); return rows(end < 0 ? after : after.slice(0, end + 1)).slice(1); }
const label = (t, k) => { const m = t.replace(/<!--[\s\S]*?-->/g, '').match(new RegExp(`\\*\\*${k}[^*]*:\\*\\*\\s*([^\\n]*)`, 'i')); return m ? m[1].trim().toLowerCase() : ''; };

function check(t, money, policy, script, opt) {
  const probs = [], ok = [];
  if (!policy) probs.push(ASK);
  if (script) { const open = riskOpen(t, script, opt), kept = riskLines(script, opt).length - open.length; for (const h of open) probs.push(riskSay(h, 'script.txt')); if (kept) ok.push(`${kept} risky line(s) of the script kept with a reason (Risky lines kept): read the reasons again before posting`); }
  const assets = table(t, '| Asset').filter(r => r[0] && r[0] !== '-');
  if (!assets.length) probs.push('no assets listed: list every file you did not make from nothing (even "my own" ones that use a tool)');
  for (const [a, kind = '', src = '', lic = '', proof = '', credit = '', decision = ''] of assets) {
    const L = lic.toLowerCase(), K = kind.toLowerCase(), own = /^(my own|own|mine)\b/.test(L), D = decision.toLowerCase();
    if (D && D !== '-' && !DECISIONS.includes(D)) probs.push(`${a}: decision "${decision}" is not one of ${DECISIONS.join(', ')}`);
    if (D === 'unresolved') { probs.push(`${a}: unresolved: clear it (licence and proof) or replace it before publishing`); continue; }
    if (D === 'rejected' || D === 'not used') continue; // out of the film: nothing to clear
    if (K && !KINDS.includes(K)) probs.push(`${a}: kind "${kind}" is not one of ${KINDS.join(', ')}`);
    if (!L || L === '-') { probs.push(`${a}: no licence`); continue; }
    if (policy) { const why = allowedBy(policy, lic); if (why) probs.push(`${a}: ${why}`); }
    if (/google|no copyright intended|credit to|found (it )?online|unknown|not sure|\?/.test(L)) probs.push(`${a}: "${lic}" is not a permission. Replace it with something you can prove (guides/rights.md, the licence ladder)`);
    else if (/fair use|fair dealing/.test(L) && !/comment|critic|teach|review|parod|news/.test((L + ' ' + credit + ' ' + src).toLowerCase())) probs.push(`${a}: fair use is a defence, not a licence. Write the reason (commentary, criticism, teaching) and keep the clip short and transformed`);
    if (money && /\bnc\b|non-?commercial/.test(L)) probs.push(`${a}: ${lic} forbids commercial use, and this video earns money`);
    if (/\bnd\b|no-?deriv/.test(L)) probs.push(`${a}: ${lic} forbids changes: no cutting, cropping, grading or remixing`);
    if (!own && /public domain/.test(L) && !/\d{4}|nasa|government|cc0|expired|before/.test(L + ' ' + proof)) probs.push(`${a}: public domain, but why? Add the year or the reason`);
    if (!own && (!proof || proof === '-')) probs.push(`${a}: no proof (link, dated screenshot, invoice or email)`);
    if (!own && /\bby\b/.test(L) && /cc/.test(L) && (!credit || credit === '-')) probs.push(`${a}: ${lic} needs a credit line`);
    if (K === 'brand' && /thumb|title|sponsor/.test((src + ' ' + credit).toLowerCase()) && !/permission|licen/.test(L)) probs.push(`${a}: a brand used to sell the video needs written permission`);
  }
  const persons = peopleIn(t).filter(r => r.name && r.name !== '-');
  for (const r of persons) {
    const says = readAnswer(r.answer, r.name), who = `${r.name}${r.shot ? ' (' + r.shot + ')' : ''}`;
    if (says === 'no') probs.push(`${who}: the Consent cell says no, not yet or no longer ("${r.answer}"). Take them out of the film, or get their yes first`);
    if (says === 'none') probs.push(`${who}: ${r.answer ? `the Consent cell is unclear ("${r.answer}")` : 'the Consent cell is empty'}. If they said yes, write it like this: ${WRITE}. For a made-up person: invented`);
  }
  // a person on screen, or a voice cloned from a real person, needs consent; a stock voice from a tool's library is covered by its licence row
  const needsPeople = assets.filter(r => !/^(my own|own|mine)/i.test(r[3] || '') && (/^person$/i.test(r[1] || '') || (/^voice$/i.test(r[1] || '') && /clon|real person|likeness/i.test(r.join(' ')))));
  for (const r of needsPeople) if (!persons.some(p => r[0].toLowerCase().includes(p.name.toLowerCase()) || p.shot.toLowerCase().includes(r[0].toLowerCase()))) probs.push(`${r[0]}: a ${r[1]} that is not yours needs a row under People and voices with consent`);
  const ai = label(t, 'AI made'), paid = label(t, 'Paid promotion');
  if (!/^(yes|no)/.test(ai)) probs.push('Labels: answer "AI made or changed something that looks real" with yes or no');
  if (!/^(yes|no)/.test(paid)) probs.push('Labels: answer "Paid promotion" with yes or no');
  if (assets.some(r => /^ai$/i.test(r[1] || '')) && /^no/.test(ai)) ok.push('AI assets listed and labelled "no": fine only if nothing looks like a real person, place or event');
  if (/^yes/.test(paid)) ok.push('Paid promotion: say it in the video, tick the platform box, mark affiliate links');
  return { probs, ok, n: assets.length };
}

const walk = d => fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.name.startsWith('.') ? [] : e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]) : [];

if (argv[0] === 'test') { // node scripts/rights.mjs test: the risk check and the sheet check, one planted fault each
  let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.error('FAIL ' + m) } }, one = (t, kind, re, opt) => { const r = riskLines(t, opt); return r.length === 1 && r[0].kind === kind && re.test(r[0].quote) };
  const good = 'In 1919 a tank of molasses burst in Boston.\nDoctors once thought leeches could cure a fever.\nHe earned three dollars a day.\nDo not try this at home.\nNever work with the power on.\nWear a mask and gloves for this part.\nThe study found no risk to the fish.';
  ok(riskLines(good).length === 0, 'risk: a plain script, history and safe-way lines included, has no line to read (got ' + JSON.stringify(riskLines(good)[0]) + ')');
  ok(one('Hello.\nThis tea cures diabetes in a week.', 'health', /cures diabetes/) && riskLines('Hello.\nThis tea cures diabetes in a week.')[0].n === 2, 'risk: "cures diabetes" is a health claim, named with its line number');
  ok(one('You can stop taking your medication.', 'health', /stop taking your medication/) && one('This is what doctors don\'t want you to know.', 'health', /doctors don't want you to know/) && one('Lose 10 kg in 7 days.', 'health', /lose 10 kg in 7 days/i), 'risk: stopping medicine, "doctors don\'t want you to know" and a weight promise are health claims');
  ok(one('Guaranteed approval for every driver.', 'money', /guaranteed approval/i) && one('You can make $500 a day with this.', 'money', /make \$500 a day/) && one('It is risk-free.', 'money', /risk-free/), 'risk: guaranteed approval, a daily income and "risk-free" are money promises');
  ok(one('Go on, try this at home.', 'danger', /try this at home/) && one('You don\'t need a mask for this.', 'danger', /don't need a mask/) && one('I changed the socket with the power on.', 'danger', /with the power on/) && one('Mix bleach with ammonia for a stronger cleaner.', 'danger', /mix bleach with ammonia/i), 'risk: copying a stunt, skipping safety gear, live power and a toxic mix are danger lines');
  ok(one('It is clinically proven.', 'proof', /clinically proven/) && one('100% safe for children.', 'proof', /100% safe/), 'risk: "clinically proven" and "100% safe" are proof words');
  ok(riskLines('Add me on WeChat for the list.').length === 0 && one('Add me on WeChat for the list.', 'off-platform', /wechat/i, { china: true }), 'risk: sending viewers to another app is looked for only when a China platform is named');
  ok(riskLines('They hate the cold.\nOn 2026-06-21 the tank burst, 2 300 000 gallons of it.', { china: true }).length === 0 && one('Call 138 0013 8000 for the list.', 'off-platform', /138 0013 8000/, { china: true }), 'risk: "they hate", a date and a big number are not faults; a phone number is, on a China platform: ' + JSON.stringify(riskLines('They hate the cold.\nOn 2026-06-21 the tank burst, 2 300 000 gallons of it.', { china: true }).map(h => h.quote)));
  ok(riskLines('This tea cures diabetes. It is risk-free.').length === 2, 'risk: two kinds in one line are both named');
  const sheet = (rows) => '# Rights\n\n| Asset | Kind | Source | Licence | Proof | Credit |\n|---|---|---|---|---|---|\n| voice.wav | voice | my own recording | my own | - | - |\n\n## Labels\n\n**AI made or changed something that looks real:** no\n\n**Paid promotion, free product or affiliate links:** no\n' + (rows ? '\n## Risky lines kept\n\n| Line | Why it is fine |\n|---|---|\n' + rows + '\n' : '');
  const scr = 'A calm opening.\nIn 1850 a salesman said his tonic cures cancer.\nIt did not.';
  const P = { rights: 'copyright-free', creditOk: false }; // the maker's policy: main's rule, checked beside the script
  ok(check(sheet(), false, P).probs.length === 0, 'sheet: a sound sheet with no script passes untouched');
  ok(check(sheet(), false, P, good).probs.length === 0, 'sheet: a sound sheet beside a plain script passes untouched');
  { const p = check(sheet(), false, P, scr).probs; ok(p.length === 1 && /script\.txt line 2/.test(p[0]) && /cures cancer/.test(p[0]) && /Risky lines kept/.test(p[0]), 'sheet: a risky line in the script beside the sheet is a problem, with its line, its words and the way to keep it: ' + JSON.stringify(p)); }
  ok(check(sheet('| In 1850 a salesman said his tonic cures cancer. | a quoted false claim from 1850, said to be false in the next line; source in facts.md |'), false, P, scr).probs.length === 0 && check(sheet('| In 1850 a salesman said his tonic cures cancer. | a quoted false claim from 1850 |'), false, P, scr).ok.some(x => /1 risky line\(s\) of the script kept/.test(x)), 'sheet: a line kept with its reason passes, and the sheet says one was kept');
  ok(check(sheet('| In 1850 a salesman said his tonic cures cancer. | - |'), false, P, scr).probs.length === 1 && check(sheet('| In 1850 a salesman said his tonic cures cancer. |  |'), false, P, scr).probs.length === 1, 'sheet: a kept line with no reason is still a problem');
  ok(check(sheet('| a calm opening | fine |'), false, P, scr).probs.length === 1, 'sheet: a reason given for another line keeps nothing');
  ok(check(sheet('| In 1850 a salesman said his tonic cures cancer. | a quoted false claim from 1850 |'), false, P, scr + '\nThis new tea cures cancer too.').probs.length === 1, 'sheet: keeping one line does not keep a second line with the same words');
  { const p = check(sheet(), false, null, scr).probs; ok(p.length === 2 && p[0] === ASK && /script\.txt line 2/.test(p[1]), 'sheet: a project with no rights policy and a risky line is told both, neither hides the other: ' + JSON.stringify(p)); }
  console.log(bad ? 'rights self-test: ' + bad + ' failed' : 'rights self-test: ok'); process.exit(bad ? 1 : 0);
}
if (o.sheet) {
  const f = o.sheet === true ? 'rights.md' : o.sheet;
  if (fs.existsSync(f)) { console.error(`${f} already exists.`); process.exit(1); }
  fs.writeFileSync(f, SHEET); console.log(`wrote ${f}: one row per asset, then rights.mjs --check ${f}`);
} else if (o.scan) {
  const d = o.scan === true ? '.' : o.scan, sheet = path.join(d, 'rights.md'), t = fs.existsSync(sheet) ? fs.readFileSync(sheet, 'utf8').toLowerCase() : '';
  const fl = ['assets', 'make', 'sound'].flatMap(s => walk(path.join(d, s))).map(f => path.relative(d, f));
  const missing = fl.filter(f => !t.includes(path.basename(f).toLowerCase()));
  if (!fs.existsSync(sheet)) console.log(`No rights.md yet: rights.mjs --sheet ${path.join(d, 'rights.md')}`);
  console.log(missing.length ? `${missing.length} of ${fl.length} files are not on the rights sheet:\n${missing.map(f => '  ' + f).join('\n')}` : `All ${fl.length} files are on the rights sheet.`);
  process.exit(missing.length ? 2 : 0);
} else if (o.check) {
  const f = o.check; if (!fs.existsSync(f)) { console.error(`No ${f}. Start one: rights.mjs --sheet ${f}`); process.exit(1); }
  const sf = path.join(path.dirname(f), 'script.txt'), china = String(o.for || '').toLowerCase().split(',').some(k => CHINA.includes(k.trim())); // the script beside the sheet is read by itself
  const policy = pickPolicy(o.policy, o['credit-ok'], policyOf(path.dirname(path.resolve(f))));
  const r = check(fs.readFileSync(f, 'utf8'), /^(y|yes|true)$/i.test(String(o.money || '')), policy, fs.existsSync(sf) ? fs.readFileSync(sf, 'utf8') : '', { china });
  console.log(`${r.n} assets, ${r.probs.length} problems`);
  console.log(`Rights policy: ${describe(policy)}`);
  if (fs.existsSync(sf)) console.log(`  READ script.txt against the Safety lines (rights.mjs --risk): ${r.probs.filter(p => p.startsWith('script.txt line')).length} line(s) to read`);
  for (const p of r.probs) console.log('  FIX  ' + p);
  for (const p of r.ok) console.log('  NOTE ' + p);
  console.log(r.probs.length ? 'Fix these before publishing. guides/rights.md has the licence ladder.' : 'Passes. Check it again the day before posting: licences and platform rules change.');
  process.exit(r.probs.length ? 2 : 0);
} else if (o.risk) {
  const f = o.risk; if (f === true || !fs.existsSync(f)) { console.error(`No ${f === true ? 'file given' : f}. Use: rights.mjs --risk script.txt [--sheet-file rights.md] [--for douyin]`); process.exit(1); }
  const sh = o['sheet-file'] && o['sheet-file'] !== true ? o['sheet-file'] : path.join(path.dirname(f), 'rights.md'), china = String(o.for || '').toLowerCase().split(',').some(k => CHINA.includes(k.trim()));
  const text = fs.readFileSync(f, 'utf8'), all = riskLines(text, { china }), open = riskOpen(fs.existsSync(sh) ? fs.readFileSync(sh, 'utf8') : '', text, { china }), n = text.split(/\r?\n/).filter(l => l.trim() && !l.trim().startsWith('#')).length;
  for (const h of open) console.log('  READ ' + riskSay(h, path.basename(f)));
  if (all.length > open.length) console.log(`  NOTE ${all.length - open.length} line(s) kept with a reason in ${sh}`);
  console.log(`${n} lines read, ${open.length} to read against the platform's rules${china ? '' : ' (sending viewers to another app is only looked for with --for a China platform)'}. This is a word check from guides/rights.md, "Safety lines": it holds no platform's rule text, and a clean result is not a platform's yes.`);
  process.exit(open.length ? 2 : 0);
} else if (o.credits) {
  const f = o.credits === true ? 'rights.md' : o.credits; if (!fs.existsSync(f)) { console.error(`No ${f}. Start one: rights.mjs --sheet ${f}`); process.exit(1); }
  const t = fs.readFileSync(f, 'utf8'), lines = [], seen = new Set();
  for (const [a, kind = '', src = '', lic = '', , credit = '', decision = ''] of table(t, '| Asset').filter(r => r[0] && r[0] !== '-')) {
    if (/^(rejected|not used)$/i.test(decision)) continue;
    const needs = (/\bby\b|attribution/i.test(lic) && /cc|creative commons|attribution/i.test(lic)) || (credit && credit !== '-');
    if (!needs || /^(my own|own|mine)\b/i.test(lic)) continue;
    const line = `- ${credit && credit !== '-' ? credit : a + ' (credit line missing: write it from the licence page)'}. ${lic}${src && src !== '-' ? ', ' + src : ''}.`; if (!seen.has(line)) { seen.add(line); lines.push(line); }
  }
  const sj = path.join(path.dirname(f), 'sound', 'spots.json');
  if (fs.existsSync(sj)) for (const s of (JSON.parse(fs.readFileSync(sj, 'utf8')).spots || []).filter(s => s.asset && s.credit)) { const line = `- ${s.credit}${s.licence ? '. ' + s.licence : ''}.`; if (!seen.has(line)) { seen.add(line); lines.push(line); } }
  const out = o.out && o.out !== true ? o.out : path.join(path.dirname(f), 'out', 'credits.md');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, ['# Credits', '', 'Paste into the description (or the end card).', '', ...(lines.length ? lines : ['- Nothing here needs a credit line.']), '', lines.length ? 'Changes: cut to length, faded, levels changed and timed to the picture. (Say any other change you made: pitch, speed, layering, remix.)' : '', ''].join('\n'));
  console.log(`Wrote ${out}: ${lines.length} credit line(s).${lines.some(l => /credit line missing/.test(l)) ? ' Some need their credit written: see the lines marked.' : ''}`);
} else if (o.disclose) {
  const p = String(o.for || 'youtube').toLowerCase().replace(/shorts?|long/, 'youtube').replace(/reels?/, 'instagram');
  const L = DISCLOSE[p]; if (!L) { console.error('Platforms: ' + Object.keys(DISCLOSE).join(', ')); process.exit(1); }
  console.log(`${p}: what to label (checked 2026-12; read the platform's help page before each upload)\n` + L.map(l => '  - ' + l).join('\n'));
} else {
  console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').filter(l => l.startsWith('//')).map(l => l.slice(3)).join('\n'));
}
