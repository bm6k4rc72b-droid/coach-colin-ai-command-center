// The one key finder: what looks like a key, token or password written out in a text. The guard, upkeep.mjs leaks and --redact, tokens.mjs
// trace and vet.mjs --lock all use it. Two ways: a known start or shape (SECRETS), or a name that holds key, token, secret, password, pat, auth
// or bearer with a value beside it that is not proven ordinary (ordinary, below). guides/permissions.md says what it cannot see.
export const SECRETS = [
  ['an Anthropic key', /\bsk-ant-[A-Za-z0-9_-]{20,}/g], ['an API key (sk-)', /\bsk-(?!ant-)(?:proj-)?[A-Za-z0-9_-]{24,}/g],
  ['a GitHub token', /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{30,})/g], ['an AWS key id', /\bAKIA[0-9A-Z]{16}\b/g],
  ['a Google API key', /\bAIza[0-9A-Za-z_-]{35}\b/g], ['a Slack token', /\bxox[abprs]-[A-Za-z0-9-]{10,}/g], ['a Stripe live key', /\b[rs]k_live_[A-Za-z0-9]{16,}/g],
  ['a private key', /-----BEGIN [A-Z ]*PRIVATE KEY-----(?:(?:\\n|\s)*[A-Za-z0-9+/=]{16,})*/g],
  ['a password inside a link', /\b[a-z][a-z0-9+.-]*:\/\/[^\s:/@"']+:([^\s@/"']{3,})@/gi],
  // a key with no prefix of its own (Fish, ElevenLabs, Magnific give plain letters and digits) is told by the name or word beside it:
  // FISH_API_KEY=, $env:FISH_API_KEY =, fishApiKey:, "password":"...", setx NAME value, --api-key value, Authorization: Bearer value.
  // A value read from somewhere ($KEY, %KEY%, process.env.KEY) or a "your_..." placeholder is not a key.
  ...[
    /passw(?:or)?d(?:\\*["']?\s*[:=]\s*\\*["']|=)(?!NOTKEY|[$<{])(?=[^\s"'\\]*[0-9!@#%^&*?])([^\s"'\\]{6,})/gi,
    /(?:api[_-]?key|secret(?:[_-]?(?:access[_-]?)?key)?|access[_-]?(?:token|key)|auth[_-]?token|passw(?:or)?d|(?<![a-z0-9])pwd)\\*["']?\s*[:=]\s*\\*["']?(?!NOTKEY)([A-Za-z0-9_\-+/=.]{12,})/gi,
    /\bsetx\s+["']?\w{0,60}(?:key|token|secret|passw(?:or)?d|pwd)\w{0,60}["']?\s+["']?(?!NOTKEY)([A-Za-z0-9_\-+/=.]{12,})/gi,
    /SetEnvironmentVariable\(\s*["']\w{0,60}(?:key|token|secret|passw(?:or)?d|pwd)\w{0,60}["']\s*,\s*["'](?!NOTKEY)([^"'\s]{12,})/gi,
  ].map(re => ['a key or password written out', new RegExp(re.source.replace(/NOTKEY/g, '=*(?:process\\.env|os\\.environ|import\\.meta|env\\.|your[_-])'), re.flags)]),
  ['a login token (Bearer)', /\bBearer\s+(?=[\w\-+/=.~]*\d)([\w\-+/=.~]{12,})/gi], ['a login written out', /\bAuthorization\\*["']?\s*[:=]\s*\\*["']?(?:(?:Basic|Key|Token|ApiKey)\s+)?(?=[\w\-+/=.~:]*\d)([\w\-+/=.~:]{12,})/gi],
  ['a login token (JWT)', /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g],
];

const NAME = /^(?:.*(?:token|secret|password|passwd|passphrase|bearer).*|pwd|pat|apikey.*|authori[sz]ation|.*(?:key|auth)s?)$/, NO_KEY = /^(?:monkey|donkey|turkey|jockey|hockey|whiskey)s?$/;
// names that hold the word and are never a secret: a place in a list, the way it is sorted, the name of a stored file
const LIST = /(?:page|next|sync|continuation|resume|cursor)[_-]?tokens?|(?:sort|file|object|cache|idempotency)[_-]?keys?/gi;
const parts = n => n.replace(/([a-z\d])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2').toLowerCase().split(/[^a-z\d]+/).map(x => x.replace(/^\d+|\d+$/g, ''));
export const secretName = n => parts(n.replace(LIST, ' ')).some(p => NAME.test(p) && !NO_KEY.test(p));
const FILE = /\.(?:mp4|mov|webm|mkv|wav|mp3|m4a|ogg|png|jpe?g|webp|gif|svg|avif|jsonl?|[cm]?js|tsx?|jsx|md|txt|html?|css|pem|key|crt|env|ya?ml|toml|csv|srt|vtt|log|blend|glb|gltf|fbx|zip|pdf|py|sh|ps1|sqlite)$/i;
// a value that is plainly something else: too short, no digit or no letter, read from somewhere, a placeholder, a date, a version, a path, an
// address, or words with a few numbers between them. Anything else beside such a name is taken for a key
export function ordinary(v) {
  v = v.replace(/[.,:;!?]+$/, ''); if (v.length < 16 || !/\d/.test(v) || !/[a-z]/i.test(v)) return true;
  if (/^[$%@!#]|^=*(?:process\.env|os\.environ|import\.meta|secrets\.|env\.|your[_-])|\*|\.\.\.|\u2026/i.test(v) || /^(.)\1{5}|^(?:x{4}|example|sample|dummy|placeholder|changeme|redacted|insert)/i.test(v)) return true;
  if (/^\d{4}-?\d\d-?\d\d(?:[T_-]?[\d:.-]+(?:Z|[+-][\d:]+)?)?$/i.test(v) || /^v?\d+\.\d+(?:\.\d+)*(?:[-+.][a-z]+[\d.]*)*$/i.test(v)) return true;
  if (/^\w+:\/\/|^~?\.{0,2}\/|^[a-z]:[\\/]/i.test(v) || FILE.test(v) || /^[a-z]{3,}\/[\w.-]+(?:\/|$)/.test(v) || /^(?:[\w.+-]+@)?[a-z\d-]+(?:\.[a-z\d-]+)*\.(?:com|org|net|io|dev|app|ai|co)(?::\d+)?$/i.test(v)) return true;
  const bits = v.split(/[^A-Za-z\d]+/).filter(Boolean).flatMap(b => { const w = b.match(/[A-Z][a-z]{2,}|[a-z]{3,}|[A-Z]{2,}(?![a-z])|\d+/g) || []; return w.length > 3 && w.join('') === b && w.join('').length / w.length > 4 ? w : [b] }); // KeyboardShortcut2ForThePanel
  const mixed = bits.filter(b => !/^(?:[a-z]+|[A-Z][a-z]*|[A-Z]+|\d{1,13}|[a-z]{4,}\d{1,2}|[A-Z][a-z]{2,}(?:[A-Z][a-z]{2,})*\d{0,2}|[a-z]{3,}(?:[A-Z][a-z]{2,})+\d{0,2})$/.test(b));
  return bits.some(b => /^[a-z]{3,}$|^[A-Z][a-z]{2,}|^[A-Z]{3,}$|^[a-z]{3,}[A-Z]/.test(b)) && mixed.length <= 2 && mixed.every(b => b.length <= 6);
}
// NAME=value, "name": "value", --name value, $env:NAME = "value", ?name=value, Name: Bearer value, "name":"X_KEY","value":"..." (the counts are bounded so an odd text cannot make it slow)
const VALUE = /(?:[\\"'`\]>]|[^\S\n]){0,16}(?:[:=,]|=>|:=){0,3}(?:[\\"'`(]|[^\S\n]){0,16}(?:(?:--?)?(?:value|val|body|b)[\\"'`:=\s]{1,16})?(?:(?:Bearer|Basic|Token|ApiKey|Key)[^\S\n]{1,16})?([^\s"'`<>,;&|()[\]{}\\]+)/iy;
function* named(t) {
  for (const m of t.matchAll(/[A-Za-z_][\w-]*/g)) {
    if (!secretName(m[0])) continue; const end = VALUE.lastIndex = m.index + m[0].length, x = VALUE.exec(t); if (!x) continue;
    const v = x[1].replace(/[.,:;!?]+$/, ''), a = end + x[0].length - x[1].length; if (a === end || /^[([]/.test(t.slice(a + x[1].length)) || ordinary(v)) continue;
    yield { a, b: a + v.length, kind: /[?&]$/.test(t.slice(0, m.index)) && /^(?:token|key)$/i.test(m[0]) ? 'a key in a web address' : 'a key or password written out' }; // a signed media link looks the same: the guard lets it through to a connector
  }
}
// where the secrets are in a text, in order, none over another
export function secretSpans(t) {
  t = String(t); const all = []; for (const [kind, re] of SECRETS) for (const m of t.matchAll(re)) { const v = m[1] || m[0], a = m.index + m[0].lastIndexOf(v); if (kind === 'a key or password written out' && /^(.)\1{5}/.test(v)) continue; /* xxxxxxxx */ all.push({ a, b: a + v.length, kind }) }
  const out = []; for (const s of [...all, ...named(t)].map((s, i) => ({ ...s, i })).sort((x, y) => x.a - y.a || x.i - y.i)) { const l = out.at(-1); if (l && s.a < l.b) { l.b = Math.max(l.b, s.b); if (s.i < l.i) { l.i = s.i; l.kind = s.kind } } else out.push(s) }
  return out;
}
export function hideSecrets(t, show) { t = String(t); let out = '', at = 0; for (const s of secretSpans(t)) { out += t.slice(at, s.a) + show(t.slice(s.a, s.b), s.kind); at = s.b } return out + t.slice(at) }

// ---- personal details, and one mask for both: a mail address, a phone number, a home folder (upkeep.mjs leaks, tokens.mjs, evidence.mjs)
const PERSONAL = [
  ['an email address', /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.(?!png|jpe?g|gif|webp|svg|m?js|json|md)[A-Za-z]{2,}\b/g],
  ['a phone number', /(?<![\w.:/-])(?:\(\d{2,4}\)[ .-]?|\d{3,4}[ .-])\d{3,4}[ .-]\d{3,4}(?![\w.:/-])|(?<![\w.+])\+\d[\d ().-]{8,16}\d(?![\w.])/g],
  ['a home folder path (names the maker)', /\b[A-Za-z]:[\\/]Users[\\/][^\\/\s"']+|\/(?:Users|home)\/[^/\s"']+/g],
];
const SAFE_MAIL = /^(git|noreply|no-reply)@|@(example\.(com|org|net)|users\.noreply\.github\.com|anthropic\.com)$/i;
export function mask(v, kind = '') {
  v = String(v);
  if (/email/.test(kind)) { const [u, d = ''] = v.split('@'), dot = d.lastIndexOf('.'); return u[0] + '***@' + d[0] + '***' + (dot > 0 ? d.slice(dot) : '') }
  if (/phone/.test(kind)) return '***' + v.replace(/\D/g, '').slice(-2);
  if (/home folder/.test(kind)) return v.replace(/(Users|home)([\\/])[^\\/]+/, '$1$2***');
  return v[0] + '*** (' + v.length + ' characters)'; // never enough of a secret to guess it
}
export function findLeaks(line) {
  const out = secretSpans(line).map(s => ({ kind: s.kind, type: 'secret', masked: mask(line.slice(s.a, s.b), s.kind) }));
  for (const [kind, re] of PERSONAL) for (const m of line.matchAll(re)) if (!(/email/.test(kind) && SAFE_MAIL.test(m[0]))) out.push({ kind, type: 'personal', masked: mask(m[0], kind) });
  return out.filter((h, i) => out.findIndex(x => x.kind === h.kind && x.masked === h.masked) === i); // two rules reading one key report it once
}
export const maskAll = s => { let t = hideSecrets(s, mask); for (const [kind, re] of PERSONAL) t = t.replace(re, m => /email/.test(kind) && SAFE_MAIL.test(m) ? m : mask(m, kind)); return t };
