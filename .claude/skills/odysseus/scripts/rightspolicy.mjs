#!/usr/bin/env node
// The rights policy the maker picks for each project, and the one test every finder and check uses. guides/rights.md, "The policy".
//   copyright-free  only the maker's own work, CC0, public domain (with the year or the reason), and things made in Blender or
//                   three.js from those. CC BY (credit required) only when the maker also said yes to credit-required licences.
//   licensed        copyrighted material too, with a licence and proof (rights.mjs --check, the licence ladder).
// It lives in project.json as "rights" (and "creditOk"), asked at purpose (project.mjs new --rights, or project.mjs policy).
// Nothing is assumed: a project with no policy fails the check and the maker is asked.
//   node scripts/rightspolicy.mjs test
import './oops.js'; // plain-English errors
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const POLICIES = ['copyright-free', 'licensed'];
export const ASK = 'no rights policy for this project: ask the maker which it is, copyright-free (only their own work, CC0 and public domain) or licensed (copyrighted material with a licence and proof), and record it: node scripts/project.mjs policy <folder> --rights copyright-free|licensed [--credit-ok yes]';

// the project's policy, or null when it was never chosen. A folder holding project.json, or a file inside one.
export function policyOf(dir) {
  if (!dir) return null;
  let d = path.resolve(dir); try { if (fs.statSync(d).isFile()) d = path.dirname(d); } catch { return null; }
  let p; try { p = JSON.parse(fs.readFileSync(path.join(d, 'project.json'), 'utf8')); } catch { return null; }
  return POLICIES.includes(p.rights) ? { rights: p.rights, creditOk: p.creditOk === true } : null;
}
// the policy a check uses: the project's own (the maker's) always wins; a flag only stands in where no project says one,
// and a flag that disagrees with the project is refused, never quietly obeyed
export function pickPolicy(flag, creditOk, project) {
  const f = policyFrom(flag, creditOk);
  if (project && f && (f.rights !== project.rights || (creditOk !== undefined && f.creditOk !== project.creditOk))) throw Error(`this project's rights policy is ${describe(project)}, the maker's choice (project.mjs policy). --policy cannot change it: ask the maker`);
  return project || f;
}
// a policy given on the command line (--policy copyright-free --credit-ok yes); throws on anything else
export function policyFrom(name, creditOk) {
  if (name == null || name === true) return null;
  const r = String(name).trim().toLowerCase();
  if (!POLICIES.includes(r)) throw Error(`the rights policy is copyright-free or licensed, not "${name}"`);
  return { rights: r, creditOk: /^(y|yes|true)$/i.test(String(creditOk || '')) };
}

// what kind of permission a licence line gives
export function licenceClass(lic) {
  const L = String(lic || '').trim().toLowerCase();
  if (!L || L === '-') return 'none';
  // a few public-domain phrases contain "no" or "not"; anything else that negates, hedges or names a paid licence is never copyright-free
  const N = L.replace(/not copyrighted|no known copyright( restrictions)?|no [a-z ]*logos?\b|no endorsement( implied)?/g, ' ');
  if (/\b(not|non|no|maybe|unknown|unclear|unsure|probably|possibly|perhaps|pending|tbd)\b|\?|©|\(c\)|\bcopyright\s+(©\s*)?\d{4}|all rights reserved|subscription|royalty[- ]free|\b(getty|shutterstock|adobe stock|artlist|epidemic|envato|pond5|storyblocks|istock|pexels|pixabay|unsplash|motion ?array|audiojungle|alamy|depositphotos)\b/.test(N)) return 'other';
  // "Own work" next to a licence (as on Wikimedia Commons) is the uploader's own work under that licence, not the maker's
  if (/\bcc\b|\bby\b|licen[cs]e/.test(L) && /^(my own|own|mine)\b/.test(L)) { /* falls through to the licence it names */ } else
  if (/^(my own|own|mine)\b|^made (it )?(myself|by me|in blender|in three\.?js)/.test(L)) return 'own';
  if (/\bcc ?0\b|cc-?zero|publicdomain\/zero|public domain dedication/.test(L)) return 'cc0';
  if (/\bnc\b|non-?commercial|\bnd\b|no-?deriv|\bsa\b|share-?alike|sampling/.test(L)) return 'other';
  if (/public domain|\bpdm\b|not copyrighted|no known copyright/.test(L)) return 'pd';
  if (/\bcc[- ]?by\b|creative commons attribution\b/.test(L)) return 'by';
  return 'other';
}

// '' when the policy allows this licence, else why not
export function allowedBy(policy, lic) {
  if (!policy) return ASK;
  if (policy.rights === 'licensed') return '';
  const c = licenceClass(lic);
  if (c === 'own' || c === 'cc0' || c === 'pd') return '';
  if (c === 'by') return policy.creditOk ? '' : `${lic} needs a credit line, and this project said no to credit-required licences (copyright-free; the maker can allow CC BY: project.mjs policy <folder> --credit-ok yes)`;
  return `${lic || 'no licence'} is not copyright-free: this project allows only the maker's own work, CC0 and public domain${policy.creditOk ? ', and CC BY with its credit' : ''}`;
}
export const describe = p => !p ? 'no policy yet' : p.rights === 'licensed' ? 'licensed (copyrighted material with a licence and proof)' : `copyright-free (own work, CC0, public domain${p.creditOk ? ', CC BY with credit' : ''})`;

function selfTest() {
  const T = (c, m) => { if (!c) { console.error('FAIL rightspolicy: ' + m); process.exit(1); } };
  const cf = { rights: 'copyright-free', creditOk: false }, cfc = { rights: 'copyright-free', creditOk: true }, li = { rights: 'licensed', creditOk: false };
  for (const ok of ['my own', 'My own (made in Blender)', 'CC0', 'CC0 1.0', 'Public domain (1898)', 'NASA media (not copyrighted; no NASA logo, no endorsement implied)', 'made in three.js']) T(allowedBy(cf, ok) === '', `copyright-free allows ${ok}`);
  for (const no of ['CC BY-SA 4.0', 'CC BY-NC 3.0', 'Pexels License', 'Pixabay Content License', 'YouTube Audio Library', 'licensed from Artlist', 'CC Sampling+ 1.0', 'CC BY-ND 4.0', '']) T(allowedBy(cf, no) !== '', `copyright-free refuses "${no}"`);
  T(/credit/.test(allowedBy(cf, 'CC BY 4.0')) && allowedBy(cfc, 'CC BY 4.0') === '' && allowedBy(cfc, 'CC BY-SA 4.0') !== '', 'CC BY only with the credit yes; never BY-SA');
  T(allowedBy(li, 'licensed from Artlist') === '' && allowedBy(li, 'Pexels License') === '', 'licensed leaves the ladder to rights.mjs');
  T(allowedBy(null, 'CC0') === ASK, 'no policy means ask the maker');
  T(policyFrom('Copyright-Free', 'yes').creditOk === true && policyFrom(undefined) === null, 'a policy from the command line');
  let bad = ''; try { policyFrom('free') } catch (e) { bad = e.message } T(/copyright-free or licensed/.test(bad), 'an unknown policy is refused');
  for (const l of ['Not public domain (Getty licence)', 'not CC0, Getty', 'Copyright 2024 Getty, licensed, see public domain notice', 'Unknown, maybe public domain', 'Own licence via Artlist subscription', 'Own work, CC BY-SA 4.0', 'public domain?']) T(allowedBy(cf, l) !== '', 'a negated, hedged or paid licence is never copyright-free: ' + l);
  T(allowedBy(cf, 'No known copyright restrictions') === '' && allowedBy(cf, 'NASA media (not copyrighted; no NASA logo, no endorsement implied)') === '', 'public-domain wording with "no" or "not" in it still counts');
  { const pr = { rights: 'copyright-free', creditOk: false }; let e = ''; try { pickPolicy('licensed', undefined, pr) } catch (x) { e = x.message } T(/cannot change it/.test(e) && pickPolicy(undefined, undefined, pr) === pr && pickPolicy('licensed', undefined, null).rights === 'licensed', "the project's policy wins; a flag only stands in where there is none"); }
  console.log('rightspolicy self-test: ok');
}

if (process.argv[1] && ((a, b) => { try { return fs.realpathSync(path.resolve(a)) === fs.realpathSync(b) } catch { return path.resolve(a) === b } })(process.argv[1], fileURLToPath(import.meta.url))) {
  if (process.argv[2] === 'test') selfTest(); else console.log('node scripts/rightspolicy.mjs test   (the policy is set with project.mjs policy and enforced by rights.mjs --check)');
}
