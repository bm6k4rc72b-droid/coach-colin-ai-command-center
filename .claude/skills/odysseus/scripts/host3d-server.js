// The live side of host3d.mjs, on this computer: a small web server for the page (127.0.0.1 only) and a UDP ear (127.0.0.1
// only) for a face tracker that is already running, VMC (OSC messages) or OpenSeeFace. The packets are read here, with no
// package. A packet that is broken, cut short or of another kind is counted and dropped, never trusted.
// The idea of a host for streams is lipku/LiveTalking's, of a tracker that drives an avatar erodozer/open-vt's: no code of theirs.
import http from 'node:http';
import dgram from 'node:dgram';
import fs from 'node:fs';
import path from 'node:path';

const fin = Number.isFinite, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const ARKIT_NAMES = ('eyeBlink+ eyeLookDown+ eyeLookIn+ eyeLookOut+ eyeLookUp+ eyeSquint+ eyeWide+ jawForward jawLeft jawRight jawOpen mouthClose mouthFunnel mouthPucker mouthLeft mouthRight mouthSmile+ mouthFrown+ mouthDimple+ mouthStretch+ mouthRollLower mouthRollUpper ' +
  'mouthShrugLower mouthShrugUpper mouthPress+ mouthLowerDown+ mouthUpperUp+ browDown+ browInnerUp browOuterUp+ cheekPuff cheekSquint+ noseSneer+ tongueOut').split(' ').flatMap(n => /\+$/.test(n) ? [n.slice(0, -1) + 'Left', n.slice(0, -1) + 'Right'] : [n]);
const BY = new Map(ARKIT_NAMES.map(n => [n.toLowerCase(), n])), arkit = s => BY.get(s.replace(/[_\s.-]([LR])$/i, (_, c) => /l/i.test(c) ? 'left' : 'right').replace(/[_\s.-]/g, '').toLowerCase());
const both = (n, w) => ({ [n + 'Left']: w, [n + 'Right']: w });
// a VRM's own expression names (0.x and 1.0) as face values
const PRESET = { a: { jawOpen: 0.65 }, i: { ...both('mouthStretch', 0.5), jawOpen: 0.12 }, u: { mouthPucker: 0.8, jawOpen: 0.14 }, e: { ...both('mouthStretch', 0.35), jawOpen: 0.3 }, o: { mouthFunnel: 0.7, jawOpen: 0.38 }, blink: both('eyeBlink', 1), blinkl: { eyeBlinkLeft: 1 }, blinkr: { eyeBlinkRight: 1 }, joy: both('mouthSmile', 0.8), fun: both('mouthSmile', 0.5), angry: both('browDown', 0.9), sorrow: { ...both('mouthFrown', 0.7), browInnerUp: 0.7 }, surprised: { ...both('eyeWide', 0.8), ...both('browOuterUp', 0.8), browInnerUp: 0.8 } };
Object.assign(PRESET, { aa: PRESET.a, ih: PRESET.i, ou: PRESET.u, ee: PRESET.e, oh: PRESET.o, blinkleft: PRESET.blinkl, blinkright: PRESET.blinkr, happy: PRESET.joy, relaxed: PRESET.fun, sad: PRESET.sorrow });

// ---------- OSC ----------
// one packet to a list of { a: address, v: values }; null when it is not OSC
export function readOsc(b, depth = 0) {
  const str = at => { let e = at; while (e < b.length && b[e]) e++; if (e >= b.length) return null; return [b.toString('utf8', at, e), (e + 4) & ~3] };
  if (b.length < 4 || depth > 4) return null; if (b.length >= 16 && b.toString('latin1', 0, 8) === '#bundle\0') { const out = []; let i = 16; while (i + 4 <= b.length) { const n = b.readInt32BE(i); i += 4; if (n < 4 || n % 4 || i + n > b.length) return out.length ? out : null; const m = readOsc(b.subarray(i, i + n), depth + 1); if (m) out.push(...m); if (out.length > 2000) break; i += n } return out }
  if (b[0] !== 47) return null; const a = str(0), t = a && a[1] < b.length ? str(a[1]) : null; if (!a || (t && t[0][0] !== ',')) return null; if (!t) return [{ a: a[0], v: [] }]; let i = t[1]; const v = [];
  for (const k of t[0].slice(1)) { const need = { i: 4, f: 4, s: 1, S: 1, b: 4, d: 8, h: 8, t: 8, T: 0, F: 0, N: 0, I: 0 }[k]; if (need === undefined || i + need > b.length) return null;
    if (k === 'i') { v.push(b.readInt32BE(i)); i += 4 } else if (k === 'f') { v.push(b.readFloatBE(i)); i += 4 } else if (k === 'd') { v.push(b.readDoubleBE(i)); i += 8 } else if (k === 'h' || k === 't') { v.push(Number(b.readBigInt64BE(i))); i += 8 } else if (k === 's' || k === 'S') { const q = str(i); if (!q) return null; v.push(q[0]); i = q[1] } else if (k === 'b') { const n = b.readInt32BE(i); if (n < 0 || i + 4 + n > b.length) return null; v.push(null); i += 4 + ((n + 3) & ~3) } else v.push(k === 'T' ? true : k === 'F' ? false : null) }
  return [{ a: a[0], v }];
}
// Unity's left-handed turn as ours (the host faces you, x to the right of the picture), then as yaw, pitch and roll
const turn = ([x, y, z, w]) => { const n = Math.hypot(x, y, z, w); if (!fin(n) || n < 0.5) return null; return [x / n, -y / n, -z / n, w / n] }, times = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const angles = ([x, y, z, w]) => ({ yaw: Math.atan2(2 * (w * y + x * z), 1 - 2 * (x * x + y * y)), pitch: Math.asin(clamp(2 * (w * x - y * z), -1, 1)), roll: Math.atan2(2 * (w * z + x * y), 1 - 2 * (x * x + z * z)) });
// VMC: values and bones, then "Apply" closes a picture. Gives the face or null for each packet; wrong = not VMC at all
export function makeVmc() {
  const raw = new Map(), bones = {}; let applies = false;
  return b => { const M = readOsc(b); if (!M || !M.some(m => m.a.startsWith('/VMC/'))) return { wrong: true }; let done = false, any = false;
    for (const { a, v } of M) { if (a === '/VMC/Ext/Blend/Val' && typeof v[0] === 'string' && fin(v[1]) && v[0].length < 80 && (raw.has(v[0]) || raw.size < 400)) { raw.set(v[0], clamp(v[1])); any = true } else if (a === '/VMC/Ext/Blend/Apply') { applies = done = true } else if (a === '/VMC/Ext/Bone/Pos' && /^(Neck|Head|LeftEye|RightEye)$/.test(v[0]) && v.length >= 8 && v.slice(4, 8).every(fin)) { const q = turn(v.slice(4, 8)); if (q) { bones[v[0]] = q; any = true } } }
    if (!done && (applies || !any)) return {}; const f = {};
    for (const [n, x] of raw) { const k = arkit(n); if (k) f[k] = x; else { const p = PRESET[n.toLowerCase().replace(/[^a-z]/g, '')]; if (p) for (const q in p) f[q] = clamp((f[q] || 0) + p[q] * x) } }
    if (bones.Head || bones.Neck) { const h = angles(times(bones.Neck || [0, 0, 0, 1], bones.Head || [0, 0, 0, 1])); Object.assign(f, { headYaw: h.yaw, headPitch: h.pitch, headRoll: h.roll }) }
    if (bones.LeftEye && bones.RightEye && f.eyeLookInLeft === undefined) { const l = angles(bones.LeftEye), r = angles(bones.RightEye), x = (l.yaw + r.yaw) / 2 / 0.5, y = -(l.pitch + r.pitch) / 2 / 0.4; Object.assign(f, { eyeLookOutLeft: clamp(x), eyeLookInRight: clamp(x), eyeLookInLeft: clamp(-x), eyeLookOutRight: clamp(-x), ...both('eyeLookUp', clamp(y)), ...both('eyeLookDown', clamp(-y)) }) }
    return Object.keys(f).length ? { face: f } : {} };
}
// ---------- OpenSeeFace ----------
// one packet holds 1785 bytes for each face: time, id, size, eyes, success, the head, 68 points flat and 70 in depth, 14 features
export const SEE = 1785, SEE_FEATURES = 1729;
export function readSee(b) {
  if (!b.length || b.length % SEE) return { wrong: true }; for (let at = 0; at < b.length; at += SEE) { const f = k => b.readFloatLE(at + k), id = b.readInt32LE(at + 8), w = f(12), h = f(16); if (!(fin(b.readDoubleLE(at)) && w > 0 && w < 20000 && h > 0 && h < 20000 && id >= 0 && id < 1000)) return { wrong: true }; if (id !== 0) continue; if (b[at + 28] !== 1) return {};
    const ft = Array.from({ length: 14 }, (_, i) => f(SEE_FEATURES + i * 4)), e = [49, 53, 57].map(f), eyes = [f(24), f(20)]; if (![...ft, ...e, ...eyes].every(fin)) return { wrong: true }; const up = clamp, dn = v => clamp(-v), wrap = d => ((d + 180) % 360 + 360) % 360 - 180, R = Math.PI / 180;
    // 0 1 eyes; 2 3 4 left brow steepness, height, quirk; 5 6 7 right; 8 9 left corner height, in or out; 10 11 right; 12 mouth open; 13 wide
    const o = { eyeBlinkLeft: clamp(1.1 - 1.1 * eyes[0]), eyeBlinkRight: clamp(1.1 - 1.1 * eyes[1]), eyeWideLeft: up(ft[0]), eyeWideRight: up(ft[1]), jawOpen: up(ft[12]), mouthPucker: dn(ft[13]), ...both('mouthStretch', 0.5 * up(ft[13])), mouthSmileLeft: dn(ft[8]), mouthFrownLeft: up(ft[8]), mouthSmileRight: dn(ft[10]), mouthFrownRight: up(ft[10]), browOuterUpLeft: up(ft[3]), browDownLeft: dn(ft[3]), browOuterUpRight: up(ft[6]), browDownRight: dn(ft[6]), browInnerUp: (up(ft[3]) + up(ft[6])) / 2 };
    return { face: { ...o, headYaw: wrap(e[1]) * R, headPitch: -wrap(e[0] + 180) * R, headRoll: wrap(e[2] - 90) * R } } } return {};
}
export const TRACKERS = { vmc: { port: 39539, name: 'VMC', make: makeVmc, rest: false }, openseeface: { port: 11573, name: 'OpenSeeFace', make: () => readSee, rest: true } };
// packets in, faces out: the head counted from its rest, kept inside what a neck can do, and the state told in plain words
export function makeTracker(kind, port, clock = () => Date.now() / 1000) {
  const T = TRACKERS[kind], read = T.make(), n = { good: 0, bad: 0 }; let rest = null, sum = T.rest ? [0, 0, 0, 0] : null, born = clock(), seen = -1e9, came = -1e9, start = 0; const H = ['headYaw', 'headPitch', 'headRoll'], lim = [0.9, 0.55, 0.5], short = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b)), other = kind === 'vmc' ? 'openseeface' : 'vmc';
  return { counts: n, centre() { sum = [0, 0, 0, 0]; rest = null },
    feed(b) { let r; try { r = read(b) } catch { r = { wrong: true } } came = clock(); if (r.wrong) { n.bad++; return null } n.good++; if (!r.face) return null; seen = came; const f = r.face;
      if (f.headYaw !== undefined) { const a = H.map(k => f[k]); if (sum) { if (!sum[3]) start = came; if (!rest) rest = a.slice(); for (let i = 0; i < 3; i++) { sum[i] += short(a[i], rest[i]); } sum[3]++; if (came - start > 1) { rest = rest.map((v, i) => v + sum[i] / sum[3]); sum = null } } H.forEach((k, i) => { f[k] = clamp(short(a[i], rest ? rest[i] : 0), -lim[i], lim[i]) }) } for (const k in f) f[k] = Math.round(f[k] * 1000) / 1000; return f },
    status() { const t = clock(), at = `127.0.0.1, UDP port ${port}`; if (t - seen < 1.5) return { state: 'live', text: `Face from ${T.name} on ${at}` }; if (t - came < 3) return n.good ? { state: 'silent', text: `${T.name} is sending on ${at}, but no face in it: is the tracker seeing you? The host acts by itself meanwhile` } : { state: 'wrong', text: `Something arrives on ${at}, but it is not ${T.name}: check the sender, or try --track ${other}` }; if (seen > 0) return { state: 'silent', text: `The tracker went silent on ${at}: the host acts by itself until it is back` }; if (t - born > 3) return { state: 'silent', text: `No data from a tracker yet on ${at}: start ${T.name} on this computer and let it send there (--port changes the number)` }; return { state: 'waiting', text: `Waiting for ${T.name} on ${at}` } } };
}

// ---------- the server ----------
// o: { page(kind), files: { '/three/': folder, ... }, model, pagePort, tracker: { kind, port }, say(line) }
export async function serve(o) {
  const own = new Set(), TYPE = { '.js': 'text/javascript', '.vrm': 'application/octet-stream', '.glb': 'application/octet-stream' }; let tracker = null, udp = null, last = '', sent = 0, port = 0;
  const push = (name, data) => { const t = `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`; for (const r of own) if (r.writableLength < 65536) r.write(t) };
  const srv = http.createServer((q, r) => {
    const no = (code, text) => { r.writeHead(code, { 'content-type': 'text/plain; charset=utf-8' }); r.end(text) }, send = (type, body) => { r.writeHead(200, { 'content-type': type + (/^text/.test(type) ? '; charset=utf-8' : ''), 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'cross-origin-resource-policy': 'same-origin', 'content-security-policy': "frame-ancestors 'none'" }); r.end(body) };
    if (!new Set([`127.0.0.1:${port}`, `localhost:${port}`]).has(q.headers.host)) return no(403, 'only for this computer'); const u = (q.url || '/').split('?')[0];
    if (q.method === 'POST') { if (q.headers.origin !== undefined && q.headers.origin !== 'http://' + q.headers.host) return no(403, 'only for this page'); let t = ''; q.on('data', d => { t += d; if (t.length > 4096) q.destroy() }); q.on('error', () => { }); q.on('end', () => { let j = null; if (t) try { j = JSON.parse(t) } catch { return no(400, 'not JSON') }
        if (u === '/mouth') { if (!j || !Array.isArray(j.w) || j.w.length !== 9 || ![...j.w, j.level].every(v => typeof v === 'number' && v >= 0 && v <= 1)) return no(400, 'not a mouth'); push('mouth', { w: j.w, level: j.level }) } else if (u === '/centre') { if (tracker) tracker.centre() } else if (u === '/say') { if (!j || !o.emotions.includes(j.emotion)) return no(400, 'not a mood'); push('say', { emotion: j.emotion }) } else return no(404, 'not here'); r.writeHead(204); r.end() }); return }
    if (q.method !== 'GET') return no(405, 'not that'); if (u === '/' || u === '/obs') return send('text/html', o.page(u === '/obs'));
    if (u === '/events') { r.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }); own.add(r); r.on('close', () => own.delete(r)); r.on('error', () => own.delete(r)); r.write(`event: status\ndata: ${JSON.stringify(tracker ? tracker.status() : { state: 'off', text: 'No face tracker: the microphone and the host\'s own acting' })}\n\n`); return }
    let file = o.model && u === o.model.url ? o.model.file : null; for (const k in o.files) if (u.startsWith(k) && /^(?:[\w-]+\/)*[\w-]+(?:\.[\w-]+)*\.js$/.test(u.slice(k.length))) file = path.join(o.files[k], u.slice(k.length)); if (!file || !fs.existsSync(file) || !fs.statSync(file).isFile()) return no(404, 'not here'); send(TYPE[path.extname(file).toLowerCase()] || 'application/octet-stream', fs.readFileSync(file));
  });
  srv.on('clientError', (e, s) => { if (s.writable) s.end('HTTP/1.1 400 Bad Request\r\n\r\n') });
  const open = (s, go, what) => new Promise((ok, bad) => { s.once('error', e => bad(Error(e.code === 'EADDRINUSE' ? `${what} is already in use by another program` : `${what} cannot be opened (${e.code || e.message})`))); go(ok) });
  let watch = null; const close = () => new Promise(ok => { clearInterval(watch); if (udp) { try { udp.close() } catch { } udp = null } for (const r of own) r.end(); srv.close(() => ok()); if (srv.closeAllConnections) srv.closeAllConnections() });
  await open(srv, ok => srv.listen(o.pagePort, '127.0.0.1', ok), `page port ${o.pagePort}`); port = srv.address().port;
  if (o.tracker) { const s = dgram.createSocket('udp4'); try { await open(s, ok => s.bind(o.tracker.port, '127.0.0.1', ok), `UDP port ${o.tracker.port}`) } catch (e) { await close(); throw e } udp = s; o.tracker.port = s.address().port; tracker = makeTracker(o.tracker.kind, o.tracker.port); udp.on('error', () => { }); udp.on('message', b => { const f = tracker.feed(b), t = Date.now(); if (f && t - sent > 11) { sent = t; push('face', f) } });
    const tell = () => { const m = tracker.status(), k = m.state + m.text; if (k === last) return; last = k; push('status', m); if (o.say) o.say(m.text) }; tell(); watch = setInterval(tell, 250) } else watch = setInterval(() => { for (const r of own) r.write(': here\n\n') }, 15000);
  return { port, udpPort: o.tracker ? o.tracker.port : null, close, get status() { return tracker && tracker.status() }, get counts() { return tracker && tracker.counts } };
}