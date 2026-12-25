#!/usr/bin/env node
// Sell it: when the maker sells something (a course, a preset or brush pack, merch, a client service), one product file
// first, then the page, the launch emails and the offer, each checked before the maker sends a word. Claude drafts; the
// maker publishes and sends.
//   node scripts/sell.mjs start <project>     writes sell/product.md (who, problem, proof, offer, price, guarantee) and
//                                             empty sell/page.md and sell/emails.md
//   node scripts/sell.mjs check <project>     exit 2 until: no blank in product.md; the price says what it was checked
//        against; a page; 3 to 5 launch emails; no copy that reads as AI-written (humanize.mjs); no number of buyers, users,
//        reviews, sales or a percentage on the page or in the emails that product.md does not hold as proof
// guides/money.md, "Sell it".
// Built from: coreyhaines31/marketingskills (MIT), its product-marketing context file and launch, copy, email and pricing
// skills, rewritten here as one file and one check.
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const FIELDS = ['Who it is for', 'Their problem', 'Proof', 'The offer', 'Price', 'Guarantee'];
const PRODUCT = `# Product

<!-- One line each, in the maker's words. Every number on the page or in an email must be here as proof. -->
${FIELDS.map(f => `**${f}:** ______`).join('\n')}
<!-- Proof: real numbers and words from buyers, reviews, a free sample. Price: what it was checked against (three similar products and their prices). -->
`;
const field = (t, f) => { const m = t.replace(/<!--[\s\S]*?-->/g, '').match(new RegExp(`\\*\\*${f}:\\*\\*\\s*([^\\n]*)`, 'i')); return m ? m[1].trim() : '' };
const blank = v => !v || /^_+$|^-$|^\(?(guess|tbd|todo)\)?$/i.test(v);
// numbers that claim something about other people or results: they need proof in product.md
const CLAIMS = /(\d[\d,.]*\s*(%|percent)|\d[\d,.]*\s*\+?\s*(\w+\s)?(users|studios|customers|buyers|people|creators|artists|reviews|stars|sold|sales|downloads|students|clients|companies|teams|subscribers|members))/gi;
const nums = s => (s.match(/\d[\d,.]*/g) || []).map(n => n.replace(/[,.]$/, '').replace(/,/g, ''));

export function check(dir) {
  const S = path.join(dir, 'sell'), rd = f => { try { return fs.readFileSync(path.join(S, f), 'utf8') } catch { return null } };
  const probs = [], P = rd('product.md');
  if (P === null) return [`no sell/product.md: node scripts/sell.mjs start ${dir}`];
  for (const f of FIELDS) if (blank(field(P, f))) probs.push(`product.md: "${f}" is blank: the maker's own answer, not a guess`);
  const price = field(P, 'Price'); if (!blank(price) && !(/\d/.test(price) && /check|compar|against|vs\b/i.test(price))) probs.push('product.md: the price says nothing about what it was checked against (three similar products and their prices)');
  const page = rd('page.md'), mails = rd('emails.md');
  if (!page || !page.replace(/^#.*$/gm, '').trim()) probs.push('sell/page.md is empty: the page that sells it');
  const n = mails ? (mails.match(/^##\s+email/gim) || []).length : 0;
  if (n < 3 || n > 5) probs.push(`emails.md: 3 to 5 emails for a launch (one "## Email n: ..." heading each), found ${n}`);
  const proof = new Set(nums(P));
  for (const [f, t] of [['page.md', page], ['emails.md', mails]]) {
    if (!t) continue;
    for (const m of t.matchAll(CLAIMS)) if (nums(m[0]).some(x => !proof.has(x))) probs.push(`${f}: "${m[0].trim()}" is not in product.md's proof: a number about buyers, users or results needs its proof there, or it comes out`);
    const h = spawnSync(process.execPath, [path.join(here, 'humanize.mjs'), 'check', path.join(S, f), '--kind', 'description'], { encoding: 'utf8' });
    if (h.status === 2) probs.push(`${f} reads as AI-written (humanize.mjs):\n${(h.stdout + h.stderr).trim().split('\n').slice(0, 8).map(l => '      ' + l).join('\n')}`);
  }
  return probs;
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  try {
    const [cmd, dir] = process.argv.slice(2);
    if (!['start', 'check'].includes(cmd) || !dir || !fs.existsSync(dir)) throw Error('node scripts/sell.mjs start <project> | check <project>');
    const S = path.join(dir, 'sell');
    if (cmd === 'start') {
      fs.mkdirSync(S, { recursive: true });
      for (const [f, t] of [['product.md', PRODUCT], ['page.md', '# \n\n'], ['emails.md', '## Email 1: \n\n## Email 2: \n\n## Email 3: \n']]) if (!fs.existsSync(path.join(S, f))) fs.writeFileSync(path.join(S, f), t);
      console.log(`Wrote ${path.join(S, 'product.md')}, page.md and emails.md. Fill product.md with the maker first (who, problem, proof, offer, price, guarantee), then draft the page and 3 to 5 launch emails from it, then: node scripts/sell.mjs check ${dir}`);
      process.exit(0);
    }
    const probs = check(dir);
    if (probs.length) { console.error(`Not ready: ${probs.length} problem(s)\n${probs.map(p => '  - ' + p).join('\n')}`); process.exit(2) }
    console.log(`Ready: product file, page and launch emails pass. Show them to the maker: the maker sends and publishes them, never Claude.`);
  } catch (e) { if (e?.code) throw e; throw Error(String(e?.message || e).trim().split(/\r?\n/).map(s => s.replace(/\.$/, '')).join('; ')) }
}
