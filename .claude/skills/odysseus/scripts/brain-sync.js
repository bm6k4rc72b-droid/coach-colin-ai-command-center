// One brain on two machines: brain.mjs pack writes this machine's brain into one file, brain.mjs merge takes another machine's in. Rows are
// added, never doubled and never deleted; where both sides decided on the same thing, the newer decision stays and the older one is said.
// A live brain in a synced folder (Dropbox, OneDrive) breaks SQLite, so it goes across as a finished file, by USB, a shared folder or a drive.
// Ideas only, our own code: projectmentor/hive-mind (AGPL-3.0, idea only) and kitfunso/hippo-memory (MIT), one memory for every machine and app.
import fs from 'node:fs';
import path from 'node:path';

const has = (d, db, t) => d.prepare(`SELECT 1 FROM ${db}.sqlite_master WHERE type = 'table' AND name = ?`).get(t);
const quote = f => `'${String(f).replace(/'/g, "''")}'`;
export function pack(d, file) {
  if (fs.existsSync(file)) throw Error(`There is already a file at ${file}: name a new one`);
  fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true }); d.exec(`VACUUM INTO ${quote(path.resolve(file))}`);
  return { memory: d.prepare('SELECT COUNT(*) c FROM memory').get().c, lessons: d.prepare('SELECT COUNT(*) c FROM lessons').get().c, bytes: fs.statSync(file).size };
}
// go = false only counts. Everything happens in one transaction: it is all in, or nothing changed
export function merge(d, file, { go = false } = {}) {
  if (!fs.existsSync(file)) throw Error(`There is no file at ${file}`);
  if (fs.readFileSync(file).subarray(0, 15).toString() !== 'SQLite format 3') throw Error(`${file} is not a brain: make one on the other machine with brain.mjs pack`);
  const n = { memory: 0, lessons: 0, decided: [], studies: 0, styles: 0, taste: 0, nodes: 0, edges: 0, ratings: 0 };
  d.exec(`ATTACH DATABASE ${quote(path.resolve(file))} AS other`);
  try {
    if (!has(d, 'other', 'memory') || !has(d, 'other', 'lessons')) throw Error(`${file} holds no Odysseus brain`);
    d.exec('BEGIN');
    n.memory = Number(d.prepare(`INSERT INTO main.memory(type, about, text, source, at) SELECT type, about, text, source, at FROM other.memory o WHERE NOT EXISTS (SELECT 1 FROM main.memory m WHERE m.type = o.type AND m.text = o.text AND m.about IS o.about AND m.at = o.at)`).run().changes);
    // a lesson only waiting here takes the maker's decision from there; two different decisions keep the newer
    for (const o of d.prepare('SELECT * FROM other.lessons').all()) {
      const m = d.prepare('SELECT * FROM main.lessons WHERE text = ?').get(o.text);
      if (!m) { d.prepare('INSERT INTO main.lessons(text, source, status, at) VALUES (?,?,?,?)').run(o.text, o.source, o.status, o.at); n.lessons++; continue }
      if (m.status === o.status || o.status === 'proposed') continue;
      const take = m.status === 'proposed' || o.at > m.at; if (m.status !== 'proposed') n.decided.push({ text: o.text, here: m.status, there: o.status, kept: take ? o.status : m.status });
      if (take) { d.prepare('UPDATE main.lessons SET status = ?, at = ? WHERE id = ?').run(o.status, o.at, m.id); if (m.status === 'proposed') n.lessons++ }
    }
    if (has(d, 'other', 'studies')) for (const o of d.prepare('SELECT * FROM other.studies').all()) {
      if (d.prepare('SELECT 1 FROM main.studies WHERE title IS ? AND source IS ? AND at = ?').get(o.title, o.source, o.at)) continue;
      const cols = Object.keys(o).filter(k => k !== 'id' && d.prepare('SELECT 1 FROM pragma_table_info(?) WHERE name = ?').get('studies', k)), id = Number(d.prepare(`INSERT INTO main.studies(${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`).run(...cols.map(k => o[k])).lastInsertRowid); n.studies++;
      if (has(d, 'other', 'shots')) d.prepare('INSERT OR IGNORE INTO main.shots(study, n, start, "end", colour, frame, note) SELECT ?, n, start, "end", colour, frame, note FROM other.shots WHERE study = ?').run(id, o.id);
    }
    if (has(d, 'other', 'styles')) n.styles = Number(d.prepare('INSERT INTO main.styles(slug, like, fields, why, status, at) SELECT slug, like, fields, why, status, at FROM other.styles WHERE true ON CONFLICT(slug) DO UPDATE SET like = excluded.like, fields = excluded.fields, why = excluded.why, status = excluded.status, at = excluded.at WHERE excluded.at > main.styles.at').run().changes);
    if (has(d, 'other', 'taste')) n.taste = Number(d.prepare('INSERT INTO main.taste(key, yes, no, updated) SELECT key, yes, no, updated FROM other.taste WHERE true ON CONFLICT(key) DO UPDATE SET yes = excluded.yes, no = excluded.no, updated = excluded.updated WHERE excluded.updated > main.taste.updated').run().changes);
    if (has(d, 'other', 'nodes')) { // Megamind: a node or link is known by what it is, so the same one on both sides is one
      n.nodes = Number(d.prepare('INSERT OR IGNORE INTO main.nodes(id, kind, key, label, data, n, first, last) SELECT id, kind, key, label, data, n, first, last FROM other.nodes').run().changes);
      n.edges = Number(d.prepare('INSERT OR IGNORE INTO main.edges(src, rel, dst, n, first, last, how, score, source, superseded_by) SELECT src, rel, dst, n, first, last, how, score, source, superseded_by FROM other.edges o WHERE EXISTS (SELECT 1 FROM main.nodes WHERE id = o.src) AND EXISTS (SELECT 1 FROM main.nodes WHERE id = o.dst)').run().changes);
      d.exec('UPDATE main.nodes SET n = MAX(n, (SELECT o.n FROM other.nodes o WHERE o.id = main.nodes.id)), last = MAX(last, (SELECT o.last FROM other.nodes o WHERE o.id = main.nodes.id)) WHERE id IN (SELECT id FROM other.nodes WHERE last IS NOT NULL)');
      d.exec('INSERT OR IGNORE INTO main.aliases(alias, id) SELECT alias, id FROM other.aliases');
      n.ratings = Number(d.prepare('INSERT INTO main.ratings(node, rating, correction, at) SELECT node, rating, correction, at FROM other.ratings o WHERE NOT EXISTS (SELECT 1 FROM main.ratings m WHERE m.node = o.node AND m.at = o.at AND m.rating = o.rating)').run().changes);
    }
    d.exec(go ? 'COMMIT' : 'ROLLBACK');
  } catch (e) { try { d.exec('ROLLBACK') } catch {} throw e } finally { d.exec('DETACH DATABASE other') }
  return n;
}
export const report = (n, go) => [`${go ? 'Added' : 'Would add'}: ${n.memory} memories, ${n.lessons} lessons, ${n.studies} studies, ${n.styles} styles, ${n.taste} newer tastes, ${n.nodes} Megamind nodes and ${n.edges} links, ${n.ratings} ratings.`,
  ...n.decided.map(x => `  Decided both ways: "${x.text}" (${x.here} here, ${x.there} there): the newer one stays, ${x.kept}`), go ? '' : 'Nothing was changed. To do it: the same command with --yes (a copy of this brain is kept first).'].filter(Boolean).join('\n');
