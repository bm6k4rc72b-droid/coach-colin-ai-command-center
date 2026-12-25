// Short output, long logs (guides/production.md): a long log goes to <project>/logs/<name>.log, and the one line to print
// back says where it is and how long it was. Idea from mksglu/context-mode (Elastic-2.0); this code is our own.
//   import { logTo } from './logs.js';  console.log(logTo(project, 'render', ffmpegStderr));
import fs from 'node:fs';
import path from 'node:path';

export function logTo(project, name, text) {
  const dir = path.join(project || '.', 'logs'), safe = String(name || 'log').replace(/[^\w.-]+/g, '-').slice(0, 60) || 'log', f = path.join(dir, safe + '.log');
  fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(f, String(text ?? ''));
  const lines = String(text ?? '').split('\n').filter(l => l.trim()).length;
  return `Full log (${lines} lines): ${f}`;
}
