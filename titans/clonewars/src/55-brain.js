// Squad minds and order words, adapted from Ombra's brain. Names and lines are Clone Wars for this personal build.
const CREW = {
  rex: { n: 'Rex', role: 'Captain', hue: '#4d7cff', al: ['rex', 'captain'], sk: { aim: 78, stealth: 52, demo: 48, hack: 30, nerve: 82 }, tr: { bold: .8, care: .6 }, like: ['flank', 'rocket'], hate: [] },
  cody: { n: 'Cody', role: 'Marshal', hue: '#e0a040', al: ['cody', 'marshal'], sk: { aim: 74, stealth: 44, demo: 40, hack: 28, nerve: 80 }, tr: { bold: .75, care: .7 }, like: ['hold', 'cover'], hate: [] },
  echo: { n: 'Echo', role: 'Hack and recon', hue: '#8fd0a0', al: ['echo', 'hacker'], sk: { aim: 62, stealth: 76, demo: 28, hack: 86, nerve: 64 }, tr: { bold: .4, care: .8 }, like: ['hack', 'quiet'], hate: ['loud'] },
  fives: { n: 'Fives', role: 'Heavy', hue: '#5aa0e0', al: ['fives', 'five'], sk: { aim: 70, stealth: 36, demo: 80, hack: 22, nerve: 84 }, tr: { bold: .9, care: .4 }, like: ['rocket', 'loud'], hate: ['hold'] }
};
const ACTS = [
  ['rocket', /\b(rocket|rpg|launcher|blow (up|down)|take (down|out) the (tower|bunker)|breach( the)? tower|destroy|collapse|bring down)\b/],
  ['hack', /\b(hack|override|terminal|console|slice)\b/],
  ['flank', /\b(flank|go around|swing (left|right))\b/],
  ['suppress', /\b(suppress|cover me|covering fire|lay down fire)\b/],
  ['snipe', /\b(snipe|shoot|take (him|them|out)|kill|drop)\b/],
  ['follow', /\b(follow|on me|with me|regroup)\b/],
  ['hold', /\b(hold|stay|wait|cover)\b/],
  ['move', /\b(move|go|advance|push)\b/],
  ['quietmode', /\b(hold (your )?fire|weapons hold)\b/],
  ['loudmode', /\b(weapons free|open fire|go loud)\b/]
];
const clean = t => ' ' + String(t).toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ') + ' ';
function hear(text) {
  const s = clean(text), team = Object.keys(CREW), who = [];
  for (const id of team) if (CREW[id].al.some(a => s.includes(' ' + a + ' '))) who.push(id);
  let act = null; for (const [k, re] of ACTS) if (re.test(s)) { act = k; break; }
  return { who, act, text, all: /\b(everyone|squad|team)\b/.test(s) };
}
const MINDS = {};
const mindOf = id => MINDS[id] ||= { id, trust: 58, mem: [], sk: { ...CREW[id].sk } };
function remember(m, what) { m.mem.push(what); if (m.mem.length > 16) m.mem.shift(); }
function train(m, k, v) { m.sk[k] = Math.min(100, m.sk[k] + v); }
function trust(m, v, why) { m.trust = clamp(m.trust + v, 0, 100); if (why) remember(m, why); }
const LINES = {
  rex: { ack: 'Copy that.', rocket: 'Rocket on the tower. Clear the backblast.', hold: 'Holding.', flank: 'Moving wide.', hack: 'Echo has the spike.', nack: 'Say again, General?' },
  cody: { ack: 'On it.', rocket: 'Fives, put a rocket on that tower.', hold: 'Holding this rock.', flank: 'Cody, flanking.', hack: 'Terminal is Echo\'s.', nack: 'Need a clearer order.' },
  echo: { ack: 'Understood.', rocket: 'I can spike it quieter than a rocket.', hold: 'Echo holding.', flank: 'Slipping around.', hack: 'On the console.', nack: 'That order does not parse.' },
  fives: { ack: 'Yes sir!', rocket: 'Rocket out. Breach that tower!', hold: 'Holding, but I hate holding.', flank: 'Fives, going around.', hack: 'Not my job. Echo!', nack: 'Come again?' }
};
function say(id, k) { const t = (LINES[id] && LINES[id][k]) || 'Copy.'; caption(id, t); return t; }
function caption(who, text) { const e = $('#cap'); if (!e) return; e.innerHTML = `<p><b>${who === 'me' ? 'You' : (CREW[who] ? CREW[who].n : who)}</b> ${text}</p>`; CAPT = 3.2; }
let CAPT = 0;
const STAT = { kills: 0, orders: 0 };
const ALARM = { lv: 0, t: 0 };
const RULE = { fire: 'hold' };
function raiseAlarm(p) { ALARM.lv = Math.max(ALARM.lv, 1); ALARM.t = 28; G.hot = 7; if (ALARM.lv < 2 && FOES.filter(f => f.fight).length > 2) ALARM.lv = 2; }
