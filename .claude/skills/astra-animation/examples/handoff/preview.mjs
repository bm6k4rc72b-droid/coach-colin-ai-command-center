// Serve just the lesson and its dependencies on loopback.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
const root = dirname(fileURLToPath(import.meta.url))
const three = process.env.THREE_ROOT || join(root, 'node_modules/three')
const files = new Map([
  ['/', join(root,'index.html')],
  ['/shot.mjs', join(root,'shot.mjs')],
  ['/motion.mjs', join(root,'../../scripts/motion.mjs')],
  ['/three.module.js', join(three,'build/three.module.js')],
  ['/three.core.js', join(three,'build/three.core.js')],
  ['/RoundedBoxGeometry.js', join(three,'examples/jsm/geometries/RoundedBoxGeometry.js')]
])
for (const f of files.values()) await readFile(f)
const server = createServer(async (req, res) => {
  const path = req.url.split('?')[0]
  if (!files.has(path)) return res.writeHead(404).end()
  try {
    const contents = await readFile(files.get(path))
    res.writeHead(200, { 'content-type': path === '/' ? 'text/html; charset=utf-8' : 'text/javascript', 'cache-control': 'no-store' })
    res.end(contents)
  } catch { res.writeHead(500).end() }
})
server.listen(Number(process.env.PORT || 4178),'127.0.0.1', () =>
  console.log('Mote study   http://127.0.0.1:' + server.address().port + '/'))