// The garage. Thirty-six categories of parts, every one of them wired into the simulation: pick a bigger
// turbo and the spool, the heat, the knock margin and the top speed all move, and the graph on the right
// is the dyno pull that engine would actually make.
import { el, $, clamp, fmt, mph, SET, SAVE, keep, TOUCH, PI, max, min } from './core.js';
import { CATS, PARTS, STOCK, find, assemble } from './parts.js';
import { Car, strip } from './car.js';
import { SHELLS } from './shape.js';
import { beep } from './audio.js';

export const Garage = { root: null, open: 0, cat: 'block', onApply: null, choices: null, shell: 'coupe' };
let listEl, partsEl, sheetEl, graphEl, gctx, headEl, footEl, cmp = null;

const price = (choices) => assemble(choices).price;

export function build() {
  const r = el('div', 'garage');
  Garage.root = r;
  r.innerHTML = `
    <div class="g-top">
      <div class="g-title">THE LOCKUP <i></i></div>
      <div class="g-cash">$<b>0</b></div>
      <button class="g-close">Back to the street</button>
    </div>
    <div class="g-body">
      <nav class="g-cats"></nav>
      <section class="g-parts"></section>
      <aside class="g-sheet">
        <canvas class="g-graph" width="520" height="300"></canvas>
        <div class="g-numbers"></div>
      </aside>
    </div>
    <div class="g-foot"></div>`;
  listEl = r.querySelector('.g-cats'); partsEl = r.querySelector('.g-parts');
  sheetEl = r.querySelector('.g-numbers'); graphEl = r.querySelector('.g-graph'); gctx = graphEl.getContext('2d');
  headEl = r.querySelector('.g-title i'); footEl = r.querySelector('.g-foot');
  r.querySelector('.g-close').onclick = () => close();
  r.querySelector('.g-cash b').textContent = SAVE.cash.toLocaleString();
  cats();
  r.style.display = 'none';
  return r;
}

function cats() {
  const groups = {};
  for (const c of CATS) (groups[c.group] ||= []).push(c);
  listEl.innerHTML = Object.entries(groups).map(([g, list]) =>
    `<div class="g-group">${g}</div>` + list.map(c => `<button data-c="${c.id}">${c.name}</button>`).join('')).join('');
  for (const b of listEl.querySelectorAll('button')) b.onclick = () => { Garage.cat = b.dataset.c; paintCat(); };
}

/** Show the parts in one category, with what each one actually does to the car. */
function paintCat() {
  const cat = CATS.find(c => c.id === Garage.cat) || CATS[0];
  for (const b of listEl.querySelectorAll('button')) b.classList.toggle('on', b.dataset.c === cat.id);
  const list = PARTS[cat.id] || [];
  const chosen = Garage.choices[cat.id] ?? STOCK[cat.id];
  partsEl.innerHTML = `<h2>${cat.name}</h2><p class="g-help">${cat.help}</p>` + list.map(p => {
    const on = p.id === chosen;
    const spec = Object.entries(p.set || {}).filter(([, v]) => v !== undefined && v !== 0)
      .map(([k, v]) => `<span>${k} <b>${typeof v === 'number' ? (Math.abs(v) < 10 ? fmt(v, 2) : fmt(v, 0)) : v}</b></span>`).join('');
    return `<button class="g-part${on ? ' on' : ''}" data-p="${p.id}">
      <div class="p-name">${p.name}${on ? ' <em>fitted</em>' : ''}</div>
      <div class="p-note">${p.note || ''}</div>
      <div class="p-spec">${spec}</div>
      <div class="p-price">${p.price ? '$' + p.price.toLocaleString() : 'included'}</div>
    </button>`;
  }).join('');
  for (const b of partsEl.querySelectorAll('.g-part')) b.onclick = () => fit(cat.id, b.dataset.p);
}

/** Try a part on. The whole car is rebuilt from the catalogue, so nothing is ever half-fitted. */
function fit(catId, partId) {
  const was = { ...Garage.choices };
  Garage.choices[catId] = partId;
  const cost = price(Garage.choices) - price(was);
  if (cost > SAVE.cash) { Garage.choices = was; note(`That is $${(cost - SAVE.cash).toLocaleString()} more than you have.`, 1); beep(180, .18, 'square', .2); return; }
  SAVE.cash -= max(0, cost);
  Garage.root.querySelector('.g-cash b').textContent = SAVE.cash.toLocaleString();
  SAVE.builds[Garage.shell] = { ...Garage.choices };
  keep(); beep(760, .07, 'sine', .15);
  paintCat(); refresh(was);
}

function note(text, bad = 0) { footEl.textContent = text; footEl.className = 'g-foot on' + (bad ? ' bad' : ''); }

/** Rebuild the car from the choices and show what it does now, next to what it did before. */
export function refresh(was = null) {
  const spec = assemble(Garage.choices);
  const s = new Car(spec).sheet();
  const q = strip(new Car(spec), 402.336);
  const half = strip(new Car(spec), 804.672);
  const prev = cmp; cmp = { s, q };
  const d = (now, before, n = 0, unit = '') => {
    if (!prev || before === undefined) return '';
    const diff = now - before;
    if (Math.abs(diff) < (n ? .005 : .5)) return '';
    return `<i class="${diff > 0 ? 'up' : 'down'}">${diff > 0 ? '+' : ''}${fmt(diff, n)}${unit}</i>`;
  };
  const tyre = find('tyre', Garage.choices.tyre);
  headEl.textContent = SHELLS[Garage.shell].name;
  sheetEl.innerHTML = `
    <div class="n-row"><label>Peak power</label><b>${fmt(s.hp, 0)} hp</b><small>at ${s.hpRpm} rpm</small>${d(s.hp, prev && prev.s.hp)}</div>
    <div class="n-row"><label>Peak torque</label><b>${fmt(s.nm, 0)} Nm</b><small>at ${s.nmRpm} rpm</small>${d(s.nm, prev && prev.s.nm)}</div>
    <div class="n-row"><label>Weight</label><b>${fmt(s.weight, 0)} kg</b><small>${fmt(s.weight / s.hp, 2)} kg per hp</small>${d(s.weight, prev && prev.s.weight)}</div>
    <div class="n-row"><label>0-60 mph</label><b>${q.sixty ? fmt(q.sixty, 2) + ' s' : '-'}</b>${d(q.sixty, prev && prev.q.sixty, 2, ' s')}</div>
    <div class="n-row"><label>Quarter mile</label><b>${fmt(q.et, 2)} s</b><small>at ${fmt(q.trap, 0)} mph</small>${d(q.et, prev && prev.q.et, 2, ' s')}</div>
    <div class="n-row"><label>Half mile</label><b>${fmt(half.et, 2)} s</b><small>at ${fmt(half.trap, 0)} mph</small></div>
    <div class="n-row"><label>Top speed</label><b>${fmt(mph(s.top), 0)} mph</b><small>${s.topLimit === 'air' ? 'air limited' : 'out of gearing'}</small>${d(mph(s.top), prev && mph(prev.s.top))}</div>
    <div class="n-row"><label>Drag</label><b>Cd ${fmt(s.cd, 3)}</b><small>${fmt(s.area, 2)} m&sup2; frontal, ${fmt(s.drag55, 0)} N at 200 km/h</small></div>
    <div class="n-row"><label>Downforce</label><b>${fmt(s.down55, 0)} N</b><small>at 200 km/h, ${fmt(s.balance * 100, 0)}% on the front</small>${d(s.down55, prev && prev.s.down55)}</div>
    <div class="n-row"><label>Grip off the line</label><b>${fmt(s.grip / (s.weight * 9.80665), 2)} g</b><small>${tyre.name}, ${fmt(tyre.set.width, 0)} mm</small></div>
    <div class="n-row"><label>Weight on the nose</label><b>${fmt(s.front / (s.front + s.rear) * 100, 0)}%</b><small>${fmt(s.front, 0)} N front, ${fmt(s.rear, 0)} N rear</small></div>
    <div class="n-row"><label>Build cost</label><b>$${spec.price.toLocaleString()}</b></div>`;
  drawGraph(s.curve);
  if (was) {
    const before = new Car(assemble(was)).sheet();
    const dh = s.hp - before.hp;
    note(dh > .5 ? `That is ${fmt(dh, 0)} hp more at the peak.` : dh < -.5 ? `That costs ${fmt(-dh, 0)} hp at the peak, but peak power is not the whole story.` : 'Fitted. Same peak, different car to drive.');
  }
  return s;
}

/** The dyno pull, drawn as it comes off the engine model. */
function drawGraph(dyno) {
  const c = gctx, W = 520, H = 300, pad = 34;
  c.clearRect(0, 0, W, H);
  const maxHp = max(...dyno.map(p => p.hp)) * 1.12, maxTq = max(...dyno.map(p => p.torque)) * 1.12;
  const r0 = dyno[0].rpm, r1 = dyno[dyno.length - 1].rpm;
  const X = r => pad + (r - r0) / (r1 - r0) * (W - pad * 2);
  c.strokeStyle = 'rgba(255,255,255,.08)'; c.lineWidth = 1;
  for (let i = 0; i <= 4; i++) { const y = pad + (H - pad * 2) * i / 4; c.beginPath(); c.moveTo(pad, y); c.lineTo(W - pad, y); c.stroke(); }
  const line = (key, maxV, col) => {
    c.strokeStyle = col; c.lineWidth = 2.4; c.beginPath();
    dyno.forEach((p, i) => { const x = X(p.rpm), y = H - pad - p[key] / maxV * (H - pad * 2); i ? c.lineTo(x, y) : c.moveTo(x, y); });
    c.stroke();
  };
  line('torque', maxTq, '#39d6ff'); line('hp', maxHp, '#ff8a3d');
  c.fillStyle = 'rgba(255,255,255,.45)'; c.font = '500 10px ui-sans-serif,system-ui'; c.textAlign = 'center';
  for (let r = Math.ceil(r0 / 1000) * 1000; r <= r1; r += 1000) c.fillText((r / 1000) + 'k', X(r), H - 12);
  c.textAlign = 'left'; c.fillStyle = '#ff8a3d'; c.fillText('horsepower', pad, 18);
  c.fillStyle = '#39d6ff'; c.fillText('torque (Nm)', pad + 86, 18);
}

export function openGarage(shell, onApply) {
  Garage.shell = shell || SAVE.car || 'coupe';
  Garage.choices = { ...STOCK, ...(SAVE.builds[Garage.shell] || {}) };
  Garage.onApply = onApply; Garage.open = 1;
  Garage.root.style.display = '';
  Garage.root.querySelector('.g-cash b').textContent = SAVE.cash.toLocaleString();
  cmp = null; paintCat(); refresh();
  note('Everything in here is wired to the simulation. Change a part and watch the graph.');
}

export function close() {
  Garage.open = 0; Garage.root.style.display = 'none';
  SAVE.builds[Garage.shell] = { ...Garage.choices }; keep();
  Garage.onApply?.(assemble(Garage.choices));
}
