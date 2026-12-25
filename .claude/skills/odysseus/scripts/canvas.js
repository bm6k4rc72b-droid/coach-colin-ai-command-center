// JSON Canvas (an open spec, jsoncanvas.org; Obsidian reads it): nodes and links laid out on a board, so a maker who keeps notes
// in Obsidian can browse Odysseus's lessons, faults and shots beside their own. Idea from kepano/obsidian-skills (MIT).
//   canvas(nodes, edges) -> the .canvas JSON text. nodes: {id, text | file, x, y, w, h, color}; edges: {from, to, label}
export function canvas(nodes, edges = []) {
  const ids = new Set(), safe = s => String(s).replace(/[^\w-]/g, '_');
  const N = nodes.map(n => { let id = safe(n.id), k = 1; while (ids.has(id)) id = safe(n.id) + '_' + k++; ids.add(id); n._id = id;
    return { id, type: n.file ? 'file' : 'text', ...(n.file ? { file: n.file.replace(/\\/g, '/') } : { text: String(n.text ?? '') }), x: Math.round(n.x), y: Math.round(n.y), width: Math.round(n.w || 280), height: Math.round(n.h || 120), ...(n.color ? { color: String(n.color) } : {}) } });
  const byId = new Map(nodes.map(n => [n.id, n._id]));
  const E = edges.filter(e => byId.has(e.from) && byId.has(e.to)).map((e, i) => ({ id: 'e' + i, fromNode: byId.get(e.from), toNode: byId.get(e.to), ...(e.label ? { label: String(e.label) } : {}) }));
  return JSON.stringify({ nodes: N, edges: E }, null, 2) + '\n';
}
