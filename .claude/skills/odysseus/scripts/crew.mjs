// node crew.mjs list                                 every kind of crew card and how many
// node crew.mjs --<kind> list | --<kind> <id>         e.g. --dp fraser, --composer zimmer, --writer chekhov, --editor murch
// kinds: dp (cinematographers), composer, writer, editor, designer (production), decorator (set), costume, makeup,
//        sound, colourist, stunts, effects, casting, producer, secondunit
// Methods only. Never copy their shots, scenes, melodies, lines, designs or titles, and never say a film was made by them.
// A writer's rules run against a script with: node scripts/script.mjs --check script.txt --writer <id>
import fs from 'node:fs';
const C = JSON.parse(fs.readFileSync(new URL('./crew.json', import.meta.url), 'utf8'));
const KINDS = Object.keys(C).filter(k => Array.isArray(C[k]));
const ALIAS = { dp: 'cinematographers', cinematographer: 'cinematographers', composer: 'composers', writer: 'writers', editor: 'editors', designer: 'designers', decorator: 'decorators', colourist: 'colourists', colorist: 'colourists', producer: 'producers', stunt: 'stunts', effect: 'effects' };
const a = process.argv.slice(2);
const flag = a.find(x => x.startsWith('--')), kind = flag && (ALIAS[flag.slice(2)] || flag.slice(2)), q = flag ? (a[a.indexOf(flag) + 1] || 'list') : null;
if (!flag || a[0] === 'list') { console.log(C.note + '\n'); for (const k of KINDS) console.log(('--' + k).padEnd(20) + String(C[k].length).padStart(3) + '  ' + C[k].map(x => x.name).slice(0, 4).join(', ') + (C[k].length > 4 ? ', ...' : '')); console.log('\nUse: node scripts/crew.mjs --<kind> list'); process.exit(0) }
if (!KINDS.includes(kind)) { console.error('No crew kind "' + flag.slice(2) + '". Kinds: ' + KINDS.join(', ')); process.exit(1) }
const L = C[kind];
if (q === 'list') { for (const x of L) console.log(x.id.padEnd(14) + x.name.padEnd(34) + (x.look || x.suits || x.known || '')); console.log('\nUse: node scripts/crew.mjs --' + flag.slice(2) + ' <id>'); process.exit(0) }
const x = L.find(o => o.id === q.toLowerCase()) || L.find(o => o.name.toLowerCase().includes(q.toLowerCase()));
if (!x) { console.error('No "' + q + '" in ' + kind + '. See: node scripts/crew.mjs --' + flag.slice(2) + ' list'); process.exit(1) }
const moves = m => m ? 'Moves:\n' + m.map(v => '  - ' + v).join('\n') + '\n' : '';
if (kind === 'cinematographers') console.log(x.name + '\n' + x.look + '\n\nCamera: ' + x.camera + '\nLight: ' + x.light + '\nColour: ' + x.colour + '\nPalette: ' + x.palette + '\n' + moves(x.moves) + 'Avoid: ' + x.avoid + '\nStyle card: ' + x.slug + ' (node scripts/find.mjs ' + x.slug + ')');
else if (kind === 'composers') console.log(x.name + '\nSound: ' + x.sound + '\n\nMethods: ' + x.methods + '\n' + moves(x.moves) + 'Suits: ' + x.suits + '\nAvoid: ' + x.avoid + '\n\nBrief a music tool or composer with the sound and moves, never the name: "in the style of <composer>" copies a person.');
else if (kind === 'writers') console.log(x.name + ': ' + x.known + '\n\nRules:\n' + x.rules.map(r => '  - ' + r.rule + (r.test ? '  [measured: ' + r.test + ']' : '  [eye]')).join('\n') + '\nAvoid: ' + x.avoid + '\n\nCheck a script: node scripts/script.mjs --check script.txt --writer ' + x.id + '\nMeasured rules can fail the check; eye rules are listed for you or the script editor to read against.');
else console.log(x.name + ': ' + x.known + '\n\nMethods: ' + x.methods + '\n' + moves(x.moves) + 'Avoid: ' + x.avoid);
