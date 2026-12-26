// Copies shared/03-wicked.js into the two games that are built from modules: node tools/wickedkit.mjs
import { readFileSync, writeFileSync } from 'node:fs'; const here = new URL('.', import.meta.url).pathname, s = readFileSync(here + '../shared/03-wicked.js', 'utf8');
for (const g of ['ninth', 'gutterlight']) writeFileSync(`${here}../../${g}/src/wicked.js`, `// made by titans/tools/wickedkit.mjs from titans/shared/03-wicked.js: change it there\nimport { THREE } from './core.js';\n${s}export { wkSee, wkFrame, wkGust, wkMeadow, WKG, WKFIELDS, WKB, WKC };\n`);
