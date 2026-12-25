// Studio data is kept in the project. Only the opt-in belongs in the maker's brain.
import fs from 'node:fs';
import { lensRequest } from './studio-lens.js';
import path from 'node:path';
import { BRAIN } from './brain-store.js';
import { randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const offer = 'Want to switch on Odysseus Studio? It is a page on your own computer where you see every picture, try and timing as it is made.';
export function launch(folder) {
  spawn(process.execPath, [fileURLToPath(new URL('./studio.mjs', import.meta.url)), 'open', folder],
    { detached: true, stdio: 'ignore', windowsHide: true }).unref();
}
export function preference(value) {
  const home = process.env.ODYSSEUS_BRAIN || BRAIN;
  const file = path.join(home, 'config.json');
  if (value === undefined) {
    const value = read(file, {}).studio;
    return typeof value === 'boolean' ? value : undefined;
  }
  if (!['yes', 'no'].includes(value)) throw Error('Use yes or no for Studio.');
  fs.mkdirSync(home, { recursive: true });
  return change(file, {}, p => p.studio = value === 'yes');
}
export function read(file, fallback) {
  try {
    if (fs.lstatSync(file).isSymbolicLink()) throw Error('Linked file refused.');
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) { if (e.code === 'ENOENT') return fallback; throw e }
}
export function atomic(file, data) {
  const tmp = file + '.' + randomUUID();
  try {
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
    fs.renameSync(tmp, file);
  } finally { fs.rmSync(tmp, { force: true }) }
}
export function change(file, initial, fn) {
  const lock = file + '.lock', start = Date.now();
  for (;;) {
    try { fs.mkdirSync(lock); break } catch (e) { if (e.code !== 'EEXIST') throw e }
    if (Date.now() - start > 10000) throw Error('Studio is busy. If it stopped during a save, check ' + lock);
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20);
  }
  try {
    const data = read(file, initial), result = fn(data);
    if (result !== undefined) atomic(file, data);
    return result;
  } finally { fs.rmdirSync(lock) }
}
export function studio(root) {
  const dir = path.join(root, 'studio');
  fs.mkdirSync(dir, { recursive: true });
  if (fs.lstatSync(dir).isSymbolicLink() || path.relative(fs.realpathSync(root), fs.realpathSync(dir)) !== 'studio') throw Error('Linked Studio folder refused.');
  return dir;
}
export const empty = () => ({ messages: [], history: [], cards: {}, notes: [], timing: null });
export const inbox = root => path.join(studio(root), 'inbox.json');
export function add(data, who, kind, text, extra = {}) {
  if (typeof text !== 'string' || !text.trim() || text.length > 16000) throw Error('Write between 1 and 16,000 characters.');
  const m = { id: randomUUID(), at: new Date().toISOString(), who, kind, text, ...extra };
  data.messages.push(m);
  return m;
}
export function take(root) {
  return change(inbox(root), empty(), data => {
    const m = data.messages.find(x => x.who === 'maker' && !x.received && !x.undone);
    if (m) { m.received = true; return m }
  });
}
// Moving an existing note does not make its words the mover's.
function noteCredit(old,text) {
  if (!old || old.text !== text) return {who:'maker'};
  return {who:old.who,author:old.author,by:old.by};
}
export function revise(root, action, files, tree) {
  return change(inbox(root), empty(), d => {
    const { kind, card, text, parent, state, time, x, y, id, timing } = action;
    const has = name => files.some(f => f.name === name && ['image', 'video', 'html'].includes(f.kind));
    if (kind === 'undo') {
      const h = d.history.pop();
      if (!h) throw Error('Nothing left to undo.');
      if (h.layout) {
        d[h.layout] = h.before;
        return true;
      }
      const m = d.messages.find(m => m.id === h.id);
      m.undone = true;
      if (h.card) d.cards[h.card] = h.before;
      if (h.notes) d.notes = h.notes;
      if (h.marks) d.marks = h.marks;
      if ('timing' in h) d.timing = h.timing;
      if (m.received) add(d, 'maker', 'undo', 'Withdrawn: ' + m.text, { withdraw: m.id });
      return true;
    }
    const h = {};
    let m;
    // Layout edits are local to Studio. They never enter the agent's queue.
    if (['positions','rough','labels'].includes(kind)) {
      const before = d[kind] || (kind === 'rough' ? [] : {});
      if (kind === 'rough') {
        const order = action.order;
        if (!Array.isArray(order) || order.length > 2000 ||
            !order.every(n => files.some(f => f.name === n && f.kind === 'image'))) throw Error('Choose listed stills.');
        d.rough = order;
      } else if (kind === 'labels') {
        if (!has(card) || typeof text !== 'string' || text.length > 120) throw Error('Choose a card and a short name.');
        d.labels = { ...before, [card]: text.trim() };
      } else {
        if (!d.messages.some(m => m.id === id && (m.who === 'agent' || m.kind === 'timing' || m.kind === 'message') && !m.undone) ||
            ![x,y].every(v => Number.isFinite(v) && Math.abs(v) <= 1e7)) throw Error('Choose a board message and position.');
        d.positions = { ...before, [id]: { x,y } };
      }
      d.history.push({ layout:kind, before });
      return true;
    }
    if (kind === 'lens') {
      const { shot, lens } = action;
      const text = lensRequest(tree, shot, lens, d.messages);
      m = add(d, 'maker', kind, text, { shot, lens });
    } else if (kind === 'mark') {
      const { tool, points } = action;
      if (!['Pen','Shape','Arrow','Note'].includes(tool) || !Array.isArray(points) || !points.length || points.length > 4096 ||
          !points.every(p => Array.isArray(p) && p.length === 2 && p.every(v => Number.isFinite(v) && Math.abs(v) <= 1e7))) throw Error('Invalid board mark.');
      const before = d.marks || [];
      if (id && !before.some(a => a.id === id && a.tool === 'Note')) throw Error('Note missing.');
      const mark = { ...noteCredit(before.find(a=>a.id===id),text), id:id || randomUUID(), tool, points, ...(tool === 'Note' ? {text} : {}) };
      h.marks = before;
      d.marks = [...before.filter(a => a.id !== id),mark];
      m = add(d,'maker',kind,tool === 'Note' ? text : tool,{mark});
    } else if (kind === 'message') {
      const cards = action.cards || [];
      if (!Array.isArray(cards) || !cards.every(has)) throw Error('Choose listed cards.');
      if (id && !d.messages.some(m => m.kind === 'question' && m.id === id)) throw Error('Question missing.');
      m = add(d, 'maker', kind, text, { cards, reply: id, review: cards.includes(action.review)?action.review:undefined });
    } else if (kind === 'state' || kind === 'parent') {
      if (!has(card)) throw Error('Choose a card.');
      h.card = card;
      h.before = d.cards[card] || {};
      if (kind === 'state') {
        if (!['Picked', 'Rejected', 'Open'].includes(state)) throw Error('Unknown choice.');
        const reason = state === 'Rejected' && typeof text === 'string' ? text.trim().slice(0,4000) : '';
        d.cards[card] = { ...h.before, who:'maker', author:'', state, reason };
      } else {
        if (parent && !has(parent)) throw Error('Choose a listed try.');
        const seen = new Set([card]);
        for (let p = parent; p; p = d.cards[p]?.parent) {
          if (seen.has(p)) throw Error('A try cannot come from itself.');
          seen.add(p);
        }
        d.cards[card] = { ...h.before, parent: parent || '' };
      }
      m = add(d, 'maker', kind, card + ' \u00b7 ' + (state || (parent ? 'from ' + parent : 'first try')) + (kind === 'state' && d.cards[card].reason ? ' / ' + d.cards[card].reason : ''), { cards: [card] });
    } else if (kind === 'pin') {
      if (time === undefined ? !has(card) || ![x,y].every(v => Number.isFinite(v) && v >= 0 && v <= 1) : !Number.isFinite(time) || time < 0) throw Error('Choose a picture or a time.');
      h.notes = d.notes;
      if (id && !d.notes.some(n => n.id === id)) throw Error('Note missing.');
      const n = { ...noteCredit(d.notes.find(a=>a.id===id),text), id: id || randomUUID(), text, card, time, x, y };
      d.notes = [...d.notes.filter(old => old.id !== id), n];
      m = add(d, 'maker', kind, text, { pin: n, cards: card ? [card] : [] });
    } else if (kind === 'timing') {
      const { source, fps, duration, phases, frames } = timing;
      const positive = v => Number.isFinite(v) && v > 0 && v <= 86400;
      if (!has(source) || !positive(fps) || fps > 240 || !positive(duration) ||
          (frames && (!Array.isArray(frames) || !frames.every(has))) ||
          !Array.isArray(phases) || !phases.length || phases.length > 100 ||
          !phases.every(p => typeof p.name === 'string' && p.name.trim() && positive(p.seconds) && positive(p.span) &&
            ['linear','in','out','smooth'].includes(p.ease)) ||
          Math.abs(phases.reduce((n,p) => n + p.span, 0) - duration) > 0.0001) throw Error('Check phase names, lengths and frame rate.');
      h.timing = d.timing;
      d.timing = timing;
      m = add(d, 'maker', kind, source + ' · ' + phases.map(p => p.name + ' ' + p.seconds + 's (' + p.ease + ')').join(' → '), { cards: [source], timing });
    } else throw Error('Unknown board change.');
    d.history.push({ ...h, id: m.id });
    return true;
  });
}
