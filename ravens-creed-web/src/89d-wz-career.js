// ===== Career and progression: 60 ranks and Ascension, medals, weapon commendations, rotating challenges, the Armory
// (mix-and-match armour, colours, visors, attachments, weapons, coatings, abilities, perks), the visor HUD, controls,
// entering and leaving the Arc, and the per-frame update. =====
const WZ_KEY = 'rc-wz-v1';
const WZ_RANKS = ['Recruit', 'Private', 'Corporal', 'Sergeant', 'Staff Sergeant', 'Lieutenant', 'Captain', 'Major', 'Commander', 'Colonel', 'Warlord', 'Einherjar'];
const WZ_MAXLVL = 60;
const wzXpFor = (l) => 600 + l * 220;
const wzRankName = (l) => WZ_RANKS[Math.min(11, (l - 1) / 5 | 0)] + ' ' + ['I', 'II', 'III', 'IV', 'V'][(l - 1) % 5];
const WZ_ABIL = { jetpack: { n: 'Jetpack', d: 'Hold Space in the air to fly. Fuel refills on the ground.', cd: 0 }, thruster: { n: 'Thruster Dash', d: 'X: a burst of speed in any direction.', cd: 4 }, overshield: { n: 'Overshield', d: 'X: +100 shield for 12 seconds.', cd: 32 }, camo: { n: 'Active Camo', d: 'X: enemies lose track of you for 8 seconds.', cd: 30 }, barrier: { n: 'Barrier Dome', d: 'X: a hard-light dome that stops enemy fire for 10 seconds.', cd: 36 } };
const WZ_PERKS = { fasthands: { n: 'Fast Hands', d: 'Reload 30% faster.' }, deepshield: { n: 'Deep Shield', d: '+25% shield strength.' }, quickcharge: { n: 'Quick Charge', d: 'Shields start recharging sooner.' }, bandolier: { n: 'Bandolier', d: '+2 frag and +1 sticky grenade.' }, steady: { n: 'Steady Aim', d: '25% less recoil and spread.' }, brawler: { n: 'Brawler', d: 'Melee hits 35% harder.' }, marathon: { n: 'Marathon', d: 'Run faster and fly 40% longer.' }, scavenger: { n: 'Scavenger', d: 'Kills refill some of your reserve ammo.' } };
const WZ_FX = { none: 'None', lightning: 'Storm crown (rank 30)', embers: 'Ember aura (rank 40)', ravens: 'Raven feathers (rank 50)' };
// what each rank grants
const WZ_RANK_UNLOCKS = {
  2: ['visor:cyan', 'color:4'], 3: ['weapon:blaster', 'perk:quickcharge'], 4: ['weapon:breacher', 'attach:crest'], 5: ['set:hunter', 'weapon:ionlance', 'attach:rangefinder', 'abil:thruster'], 6: ['weapon:boltpistol', 'perk:steady'], 7: ['weapon:bolter', 'visor:black'],
  8: ['weapon:longspear', 'visor:crimson'], 9: ['weapon:chainblade', 'perk:brawler'], 10: ['set:bastion', 'attach:plume', 'abil:overshield', 'color:4'], 11: ['perk:bandolier'], 12: ['weapon:plasma', 'abil:barrier'], 13: ['visor:emerald', 'attach:horns'], 14: ['weapon:fenrir', 'perk:deepshield'],
  15: ['abil:camo', 'perk:marathon', 'color:2'], 16: ['weapon:flamer'], 18: ['weapon:darts', 'perk:scavenger'], 20: ['visor:violet', 'slot:perk3'], 25: ['visor:sunset', 'attach:halo'], 30: ['fx:lightning'], 40: ['fx:embers'], 50: ['fx:ravens'],
};
const WZ_PRICES = { set: { hunter: 1500, bastion: 3000, crimson: 2500, aegis: 0, sovereign: 9000 }, attach: { crest: 400, rangefinder: 400, plume: 600, horns: 800, halo: 2000 }, visor: { cyan: 250, black: 300, crimson: 300, emerald: 350, violet: 500, sunset: 800 }, abil: { thruster: 1200, overshield: 1800, barrier: 2000, camo: 2200 }, perk: { quickcharge: 600, steady: 800, brawler: 800, bandolier: 900, deepshield: 1000, marathon: 1000, scavenger: 1200 }, coat: { raven: 600 } };
const WZ_MEDALS = {
  double: ['Double Kill', 50, 1, '×2'], triple: ['Triple Kill', 100, 2, '×3'], quad: ['Quad Kill', 160, 3, '×4'], massacre: ['Massacre', 260, 4, '×5'],
  spree: ['Killing Spree', 100, 1, '5'], rampage: ['Rampage', 200, 2, '10'], unstoppable: ['Unstoppable', 320, 3, '15'], untouchable: ['Untouchable', 500, 4, '20'], legend: ['Legend of the Arc', 1000, 5, '30'],
  head: ['Headshot', 25, 0, '⌖'], longshot: ['Longshot', 50, 1, '⟶'], pointblank: ['Point Blank', 25, 0, 'PB'], frag: ['Frag Out', 40, 0, '✸'], stuck: ['Stuck!', 50, 1, '◉'], pummel: ['Pummel', 40, 0, '✊'], assassin: ['From the Shadows', 100, 2, '†'],
  splash: ['Splash Damage', 30, 0, '☄'], revenge: ['Revenge', 50, 1, 'R'], savior: ['Guardian', 50, 1, '⛨'], closecall: ['Close Call', 60, 1, '!'], sky: ['Death From Above', 60, 1, '▼'], burn: ['Incinerated', 30, 0, '♨'], biggame: ['Big Game', 100, 2, 'BG'], swat: ['Swatter', 30, 0, '✕'],
  collateral: ['Collateral', 80, 2, '⇉'], assist: ['Assist', 15, 0, '+'], pylon: ['Pylon Breaker', 150, 2, '⚡'], battery: ['Battery Down', 250, 2, '⦿'], kingslayer: ['Kingslayer', 1500, 5, '♛'], mission: ['Mission Complete', 0, 3, '✓'], flawless: ['Flawless', 400, 4, '◆'], shieldbreak: ['Shield Breaker', 20, 0, '◇'],
};
const WZ_CHAL = [
  ['kills', 'Defeat {n} Vharr Dominion troops', [25, 40, 60]], ['heads', 'Land {n} headshot kills', [8, 15, 25]], ['melee', 'Get {n} melee kills', [4, 8]], ['nades', 'Get {n} grenade kills', [4, 8]],
  ['gorrak', 'Defeat {n} Gorrak ravagers', [2, 4]], ['kyth', 'Swat {n} Kyth swarmers', [6, 12]], ['medals', 'Earn {n} medals', [20, 40, 60]], ['spree', 'Get {n} Killing Sprees', [1, 2]], ['missions', 'Complete {n} missions', [1, 2]],
  ['waves', 'Survive {n} Firefight waves', [3, 6, 10]], ['longshot', 'Get {n} Longshots', [3, 6]], ['air', 'Get {n} kills while airborne', [3, 6]], ['fac_Hunter', 'Get {n} kills with Hunter weapons', [10, 20]], ['fac_Bastion', 'Get {n} kills with Bastion weapons', [10, 20]], ['fac_Legion', 'Get {n} kills with Legion weapons', [15, 30]], ['zealot', 'Defeat {n} Vharr zealots', [3, 6]],
];
function wzDefaultProf() {
  return { v: 1, xp: 0, lvl: 1, asc: 0, rc: 300, kills: 0, deaths: 0, shots: 0, heads: 0, medals: {}, wk: {}, best: { streak: 0 },
    owned: { weapon: ['storm', 'carbine', 'magnum'], set: ['legion', 'aegis'], attach: ['none', 'antenna'], visor: ['gold', 'silver', 'black'], abil: ['jetpack'], perk: ['fasthands'], fx: ['none'], coat: [] }, colors: 8, perkSlots: 2,
    equip: { weapons: ['storm', 'magnum'], parts: { helmet: 'aegis', chest: 'aegis', shoulders: 'aegis', arms: 'aegis', legs: 'aegis', back: 'aegis' }, prim: 0x1c1e22, sec: 0x2c2d31, visor: 'black', attach: 'none', coat: {}, ability: 'jetpack', perks: ['fasthands'], fx: 'none' },
    mis: 0, done: [], ch: [], ffBest: 0, ffUnlocked: false, diff: 1, voice: true, sens: 1, view: 'third' };
}
function wzLoad() { let p = null; try { p = JSON.parse(localStorage.getItem(WZ_KEY) || 'null'); } catch (e) { p = null; } const d = wzDefaultProf(); if (!p || p.v !== 1) return d; for (const k in d) if (p[k] === undefined) p[k] = d[k]; for (const k in d.owned) if (!p.owned[k]) p.owned[k] = d.owned[k]; for (const k in d.equip) if (p.equip[k] === undefined) p.equip[k] = d.equip[k]; return p; }
function wzSave() { try { localStorage.setItem(WZ_KEY, JSON.stringify(WZ.prof)); } catch (e) { /* private mode */ } }
const wzOwns = (cat, id) => WZ.prof.owned[cat].includes(id);
const wzPerk = (id) => !!(WZ.prof && WZ.prof.equip.perks.includes(id));
function wzGrant(tag, quiet) { const [cat, id] = tag.split(':'), P = WZ.prof; if (cat === 'color') { P.colors = Math.min(WZ_PALETTE.length, P.colors + +id); return; } if (cat === 'slot') { P.perkSlots = 3; return; } if (!P.owned[cat]) P.owned[cat] = []; if (!P.owned[cat].includes(id)) { P.owned[cat].push(id); if (!quiet) wzHud.unlock(tag); } }
function wzUnlockName(tag) { const [cat, id] = tag.split(':'); return cat === 'weapon' ? WZ_WPN[id].name : cat === 'set' ? WZ_ARMOR_SETS[id] : cat === 'attach' ? WZ_ATTACH[id] : cat === 'visor' ? id[0].toUpperCase() + id.slice(1) + ' visor' : cat === 'abil' ? WZ_ABIL[id].n : cat === 'perk' ? WZ_PERKS[id].n : cat === 'fx' ? WZ_FX[id] : cat === 'coat' ? WZ_COATS[id].name + ' coating' : cat === 'color' ? id + ' new armour colours' : 'Third perk slot'; }
// ---------------------------------------------------------------- XP, credits, medals, commendations, challenges
function wzGain(xp, rc, why) {
  const P = WZ.prof; xp = Math.round(xp); P.xp += xp; P.rc += Math.round(rc); wzHud.xpPop(xp, why);
  while (P.lvl < WZ_MAXLVL && P.xp >= wzXpFor(P.lvl)) { P.xp -= wzXpFor(P.lvl); P.lvl++; wzSound('rankup', 0.7); const u = WZ_RANK_UNLOCKS[P.lvl] || []; u.forEach((t) => wzGrant(t, true)); wzHud.title('RANK UP', wzRankName(P.lvl), u.length ? 'Unlocked: ' + u.map(wzUnlockName).join(', ') : `+${100 + P.lvl * 25} credits`); P.rc += 100 + P.lvl * 25; }
  if (P.lvl >= WZ_MAXLVL) P.xp = Math.min(P.xp, wzXpFor(P.lvl));
  WZ.dirty = true;
}
function wzAward(id, extra) {
  const M = WZ_MEDALS[id]; if (!M) return; const P = WZ.prof; P.medals[id] = (P.medals[id] || 0) + 1; if (WZ.m) WZ.m.medals++;
  wzHud.medal(id, id === 'mission' && extra ? extra.title : null); if (M[1]) wzGain(M[1], M[1] / 4, M[0]); wzChallenge('medals', 1);
}
function wzMedalLater(id, u) { u.pendingMedal = id; }
function wzChallenge(id, n) {
  const P = WZ.prof; if (!P) return; wzFillChallenges();
  for (const c of P.ch) { if (c.id !== id || c.done) continue; c.p = Math.min(c.goal, c.p + n); if (c.p >= c.goal) { c.done = true; wzGain(c.xp, c.rc, 'Challenge: ' + c.text); wzHud.title('CHALLENGE COMPLETE', c.text, `+${c.xp} XP · +${c.rc} credits`); } }
  if (P.ch.some((c) => c.done)) setTimeout(() => { P.ch = P.ch.filter((c) => !c.done); wzFillChallenges(); }, 4000);
}
function wzFillChallenges() { const P = WZ.prof; while (P.ch.length < 3) { const pool = WZ_CHAL.filter((c) => !P.ch.some((q) => q.id === c[0])), c = pool[rand() * pool.length | 0], g = c[2][rand() * c[2].length | 0]; P.ch.push({ id: c[0], text: c[1].replace('{n}', g), goal: g, p: 0, xp: 200 + g * 18, rc: 80 + g * 8 }); } }
function wzCommend(id) { const P = WZ.prof, n = (P.wk[id] = (P.wk[id] || 0) + 1), T = [[25, 'desert', 'Bronze'], [100, 'arctic', 'Silver'], [250, 'gold', 'Gold'], [500, 'onyx', 'Onyx']].find((t) => t[0] === n); if (!T) return; P.owned.coat.push(id + ':' + T[1]); wzHud.title(T[2].toUpperCase() + ' COMMENDATION', WZ_WPN[id].name + ' · ' + n + ' kills', 'Unlocked the ' + WZ_COATS[T[1]].name + ' coating'); wzGain(250 * (WZ_COATS[T[1]] ? 1 : 1) * (['desert', 'arctic', 'gold', 'onyx'].indexOf(T[1]) + 1), 100, 'Commendation'); }
function wzOnKill(u, info) {
  const P = WZ.prof, W = info.wpn || {}, wid = Object.keys(WZ_WPN).find((k) => WZ_WPN[k] === W);
  P.kills++; if (WZ.m) WZ.m.kills++; if (WZ.ff) WZ.ff.kills++;
  WZ.streak++; WZ.multi = WZ.t - WZ.multiT < 4.5 ? WZ.multi + 1 : 1; WZ.multiT = WZ.t; P.best.streak = Math.max(P.best.streak, WZ.streak);
  wzSound('kill', 0.45); wzHud.killFeed(u, info); wzHud.hit(false, false, true);
  wzGain(u.K.xp || 40, (u.K.xp || 40) / 4, null);
  const M = { 2: 'double', 3: 'triple', 4: 'quad' }[WZ.multi] || (WZ.multi >= 5 ? 'massacre' : null); if (M) wzAward(M);
  const S = { 5: 'spree', 10: 'rampage', 15: 'unstoppable', 20: 'untouchable', 30: 'legend' }[WZ.streak]; if (S) { wzAward(S); if (S === 'spree') wzChallenge('spree', 1); }
  const dist = player.pos.distanceTo(u.pos);
  if (info.head) { wzAward('head'); P.heads++; wzChallenge('heads', 1); }
  if (dist > 60 && !info.splash) { wzAward('longshot'); wzChallenge('longshot', 1); }
  if (W.pellets && dist < 4) wzAward('pointblank');
  if (u.stuckBy === 'player' || u.pendingMedal === 'stuck') { wzAward('stuck'); wzChallenge('nades', 1); } else if (W.nade === 'frag') { wzAward('frag'); wzChallenge('nades', 1); } else if (info.splash) wzAward('splash');
  if (info.type === 'melee') { wzAward(info.behind ? 'assassin' : 'pummel'); wzChallenge('melee', 1); }
  if (info.type === 'fire') wzAward('burn');
  if (!player.onGround && player.air > 0.3) { wzAward('sky'); wzChallenge('air', 1); }
  if (WZ.lastKiller && WZ.lastKiller === u) { wzAward('revenge'); WZ.lastKiller = null; }
  if (u.tgt && !u.tgt.isPlayer && u.tgt.team === 'ally' && u.vis) wzAward('savior');
  if (WZ.sh <= 0 && WZ.hp < 35) wzAward('closecall');
  if (u.kind === 'gorrak' || u.kind === 'zealot') wzAward('biggame'); if (u.kind === 'kyth') { wzAward('swat'); wzChallenge('kyth', 1); }
  if (u.kind === 'gorrak') wzChallenge('gorrak', 1); if (u.kind === 'zealot') wzChallenge('zealot', 1);
  if (W.pierce && WZ.t - (WZ.lastPierce || -9) < 0.05) wzAward('collateral'); if (W.pierce) WZ.lastPierce = WZ.t;
  wzChallenge('kills', 1); if (W.fac) wzChallenge('fac_' + W.fac, 1);
  if (wid && !W.ai) wzCommend(wid);
  if (wzPerk('scavenger')) for (const s of WZ.wpn) if (WZ_WPN[s.id].res) s.res = Math.min(WZ_WPN[s.id].res, s.res + Math.ceil(WZ_WPN[s.id].mag * 0.3));
}
function wzOnAssist(u) { wzAward('assist'); }
// ---------------------------------------------------------------- styles and the visor HUD
const WZ_CSS = `
body.wz #hud .crosshair, body.wz #stats, body.wz #quest, body.wz #bossBar, body.wz #ebars, body.wz #comboHud, body.wz #siegeHud, body.wz #hudBL, body.wz #lockMark, body.wz #ravenCool, body.wz #standPrompt, body.wz #stealth, body.wz #tbtns, body.wz #cmdWin, body.wz #magWin, body.wz #gunHud, body.wz #chiBar, body.wz #vehHud, body.wz #wantedHud, body.wz #aimRet, body.wz #sumAim, body.wz #sumCharge, body.wz #speedLines, body.wz #forgeHint, body.wz #spellBanner, body.wz #summonMenu { display: none !important; }
#wzHud { position: fixed; inset: 0; pointer-events: none; z-index: 30; font: 600 13px/1.2 'Segoe UI', system-ui, sans-serif; color: #bff3ff; letter-spacing: .06em; text-transform: uppercase; text-shadow: 0 0 6px rgba(80,200,255,.55); }
#wzHud[hidden], #wzUI[hidden] { display: none !important; }
#wzHud .visor { position: absolute; inset: 0; background: radial-gradient(ellipse 120% 95% at 50% 50%, transparent 62%, rgba(10,30,45,.38) 88%, rgba(0,10,20,.7) 100%); }
#wzHud .visor::before, #wzHud .visor::after { content: ''; position: absolute; top: 9%; bottom: 9%; width: 40px; border: 2px solid rgba(127,227,255,.22); border-radius: 50%; }
#wzHud .visor::before { left: 1.2%; border-right: none; } #wzHud .visor::after { right: 1.2%; border-left: none; }
#wzHud .top { position: absolute; top: 16px; left: 50%; transform: translateX(-50%); width: min(420px, 60vw); text-align: center; }
#wzHud .sh { height: 14px; border: 1.5px solid rgba(127,227,255,.75); clip-path: polygon(3% 0, 97% 0, 100% 100%, 0 100%); background: rgba(0,30,50,.4); position: relative; overflow: hidden; }
#wzHud .sh i { position: absolute; inset: 0; width: 100%; background: linear-gradient(90deg, #4ad8ff, #bff3ff); box-shadow: 0 0 12px #4ad8ff; transform-origin: left; }
#wzHud .sh b { position: absolute; inset: 0; width: 0; background: linear-gradient(90deg, #ffb030, #ffe080); opacity: .9; }
#wzHud .sh.low { border-color: #ff4a3a; animation: wzBlink .5s steps(2) infinite; } @keyframes wzBlink { 50% { background: rgba(255,40,30,.35); } }
#wzHud .hp { display: flex; gap: 3px; justify-content: center; margin-top: 5px; } #wzHud .hp i { width: 26px; height: 5px; background: #7fe3ff; opacity: .85; } #wzHud .hp i.off { background: #ff4a3a; opacity: .5; }
#wzHud .wpn { position: absolute; top: 14px; right: 26px; text-align: right; } #wzHud .wpn .am { font-size: 40px; font-weight: 700; line-height: 1; } #wzHud .wpn .nm { font-size: 12px; opacity: .85; } #wzHud .wpn .res { font-size: 13px; opacity: .75; }
#wzHud .ticks { display: grid; grid-template-columns: repeat(18, 5px); gap: 2px; justify-content: end; margin: 4px 0; } #wzHud .ticks i { width: 5px; height: 11px; background: #bff3ff; } #wzHud .ticks i.e { background: rgba(127,227,255,.18); }
#wzHud .heat { width: 160px; height: 6px; border: 1px solid #7fe3ff; margin: 6px 0 0 auto; } #wzHud .heat i { display: block; height: 100%; background: linear-gradient(90deg, #7fe3ff, #ff7a30, #ff3020); }
#wzHud .nades { margin-top: 6px; font-size: 12px; } #wzHud .nades span { margin-left: 10px; } #wzHud .w2 { font-size: 11px; opacity: .6; margin-top: 4px; }
#wzHud .obj { position: absolute; top: 18px; left: 26px; max-width: 34vw; } #wzHud .obj .mt { font-size: 11px; opacity: .7; } #wzHud .obj .ot { font-size: 14px; color: #fff; margin-top: 3px; text-transform: none; letter-spacing: .02em; }
#wzHud .feed { position: absolute; top: 150px; right: 26px; text-align: right; font-size: 12px; text-transform: none; letter-spacing: .02em; } #wzHud .feed div { margin-top: 3px; animation: wzIn .25s ease-out; } #wzHud .feed .hs { color: #ffd27a; }
#wzHud .medals { position: absolute; left: 30px; top: 42%; display: flex; flex-direction: column; gap: 6px; } #wzHud .medals .md { display: flex; align-items: center; gap: 8px; animation: wzMedal .45s cubic-bezier(.2,1.6,.4,1); } #wzHud .medals img { width: 46px; height: 46px; } #wzHud .medals span { font-size: 13px; color: #fff; }
@keyframes wzMedal { from { transform: scale(2.2); opacity: 0; } to { transform: scale(1); opacity: 1; } } @keyframes wzIn { from { transform: translateX(20px); opacity: 0; } }
#wzHud .xpp { position: absolute; left: 30px; top: calc(42% - 34px); font-size: 14px; color: #ffd27a; }
#wzHud .radio { position: absolute; bottom: 96px; left: 50%; transform: translateX(-50%); width: min(720px, 86vw); text-align: center; text-transform: none; letter-spacing: .01em; font-size: 16px; color: #f2f6f8; text-shadow: 0 1px 3px #000; } #wzHud .radio b { display: block; font-size: 11px; letter-spacing: .12em; text-transform: uppercase; margin-bottom: 3px; }
#wzHud .radar { position: absolute; left: 22px; bottom: 22px; width: 170px; height: 170px; }
#wzHud .abil { position: absolute; left: 200px; bottom: 26px; font-size: 11px; } #wzHud .abil .bar { width: 120px; height: 5px; border: 1px solid #7fe3ff; margin-top: 4px; } #wzHud .abil .bar i { display: block; height: 100%; background: #7fe3ff; }
#wzHud .xp { position: absolute; bottom: 10px; left: 50%; transform: translateX(-50%); width: min(520px, 60vw); font-size: 10px; text-align: center; opacity: .9; } #wzHud .xp .bar { height: 3px; background: rgba(127,227,255,.2); margin-top: 3px; } #wzHud .xp .bar i { display: block; height: 100%; background: #ffd27a; }
#wzHud .ret { position: absolute; left: 50%; top: 50%; width: 64px; height: 64px; margin: -32px 0 0 -32px; } #wzHud .ret svg { width: 100%; height: 100%; overflow: visible; } #wzHud .ret.foe svg * { stroke: #ff4a3a !important; fill-opacity: 0; } #wzHud .ret.foe svg circle.dot { fill: #ff4a3a; fill-opacity: 1; }
#wzHud .hm { position: absolute; left: 50%; top: 50%; width: 30px; height: 30px; margin: -15px 0 0 -15px; opacity: 0; } #wzHud .hm.on { animation: wzHm .22s ease-out; } #wzHud .hm.kill svg path { stroke: #ff4a3a; } #wzHud .hm.head svg path { stroke: #ffd27a; } @keyframes wzHm { from { opacity: 1; transform: scale(1.4); } to { opacity: 0; transform: scale(1); } }
#wzHud .dd { position: absolute; left: 50%; top: 50%; width: 0; height: 0; } #wzHud .dd i { position: absolute; left: -60px; top: -170px; width: 120px; height: 40px; border-top: 5px solid rgba(255,60,40,.9); border-radius: 50%; transform-origin: 60px 170px; opacity: 0; filter: drop-shadow(0 0 6px #f30); }
#wzHud .scope { position: absolute; inset: 0; background: radial-gradient(circle at 50% 50%, transparent 0, transparent 33vmin, rgba(0,0,0,.94) 33.5vmin); } #wzHud .scope::before, #wzHud .scope::after { content: ''; position: absolute; background: rgba(0,0,0,.8); } #wzHud .scope::before { left: 50%; top: 17vh; bottom: 17vh; width: 1px; } #wzHud .scope::after { top: 50%; left: 25vw; right: 25vw; height: 1px; }
#wzHud .mk { position: absolute; transform: translate(-50%, -100%); text-align: center; font-size: 11px; color: #ffd27a; } #wzHud .mk::before { content: ''; display: block; width: 14px; height: 14px; margin: 0 auto 2px; border: 2px solid #ffd27a; transform: rotate(45deg); box-shadow: 0 0 8px #ffb030; }
#wzHud .title { position: absolute; top: 24%; left: 0; right: 0; text-align: center; opacity: 0; transition: opacity .6s; } #wzHud .title.on { opacity: 1; } #wzHud .title .a { font-size: 13px; letter-spacing: .4em; color: #ffd27a; } #wzHud .title .b { font-size: 34px; color: #fff; margin: 6px 0; letter-spacing: .12em; } #wzHud .title .c { font-size: 14px; text-transform: none; letter-spacing: .02em; color: #d8e8f0; }
#wzHud .death { position: absolute; inset: 0; background: radial-gradient(circle, rgba(60,0,0,.2), rgba(30,0,0,.75)); display: grid; place-items: center; text-align: center; } #wzHud .death h2 { font-size: 30px; color: #ff6a5a; margin: 0; } #wzHud .death p { text-transform: none; letter-spacing: .02em; }
#wzHud .sum { position: absolute; right: 26px; bottom: 120px; width: 300px; background: rgba(6,18,28,.82); border: 1px solid rgba(127,227,255,.5); padding: 14px 16px; text-transform: none; letter-spacing: .02em; animation: wzIn .4s ease-out; } #wzHud .sum h3 { margin: 0 0 8px; font-size: 15px; color: #ffd27a; text-transform: uppercase; letter-spacing: .1em; } #wzHud .sum div { display: flex; justify-content: space-between; margin: 3px 0; }
#wzHud .boss { position: absolute; top: 64px; left: 50%; transform: translateX(-50%); width: min(560px, 70vw); text-align: center; } #wzHud .boss .bb { height: 8px; border: 1px solid #ff6af0; margin-top: 4px; } #wzHud .boss .bb i { display: block; height: 100%; background: linear-gradient(90deg, #ff6af0, #ffb0f8); } #wzHud .boss .bs { height: 3px; margin-top: 2px; } #wzHud .boss .bs i { display: block; height: 100%; background: #bff3ff; }
#wzHud .pr { position: absolute; left: 50%; top: 62%; transform: translateX(-50%); font-size: 13px; color: #fff; background: rgba(0,20,30,.55); padding: 5px 10px; border: 1px solid rgba(127,227,255,.4); } #wzHud .pr:empty { display: none; }
#wzHud .unl { position: absolute; right: 26px; top: 46%; font-size: 12px; color: #ffd27a; text-align: right; }
#wzHud .camo { position: absolute; inset: 0; background: rgba(80,160,255,.07); box-shadow: inset 0 0 120px rgba(120,200,255,.35); }
#wzHud .help { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); width: min(620px, 92vw); background: rgba(6,18,28,.92); border: 1px solid rgba(127,227,255,.6); padding: 16px 20px; text-transform: none; letter-spacing: .02em; font-size: 13px; pointer-events: auto; } #wzHud .help h3 { margin: 0 0 8px; color: #ffd27a; letter-spacing: .1em; text-transform: uppercase; } #wzHud .help kbd { display: inline-block; min-width: 18px; padding: 1px 5px; border: 1px solid #7fe3ff; border-radius: 3px; margin-right: 4px; font: inherit; }
#wzTouch { position: absolute; right: 12px; bottom: 120px; display: grid; grid-template-columns: repeat(3, 62px); gap: 8px; pointer-events: auto; } #wzTouch button { height: 62px; border-radius: 50%; border: 2px solid rgba(127,227,255,.7); background: rgba(0,30,50,.45); color: #bff3ff; font: 700 11px system-ui; letter-spacing: .04em; } #wzTouch button.fire { grid-column: 3; grid-row: 2 / span 2; height: 132px; border-radius: 40px; background: rgba(120,20,20,.45); border-color: #ff6a5a; }
#wzUI { position: fixed; inset: 0; z-index: 40; display: flex; justify-content: flex-end; pointer-events: none; font: 14px/1.35 'Segoe UI', system-ui, sans-serif; color: #e8f4f8; }
#wzUI .pane { pointer-events: auto; width: min(560px, 100vw); height: 100%; background: linear-gradient(90deg, rgba(4,12,20,.72), rgba(4,12,20,.94) 18%); border-left: 1px solid rgba(127,227,255,.35); display: flex; flex-direction: column; }
#wzUI .head { padding: 14px 18px 8px; } #wzUI .head h2 { margin: 0; font-size: 18px; letter-spacing: .14em; text-transform: uppercase; color: #bff3ff; } #wzUI .head .rk { font-size: 12px; color: #ffd27a; margin-top: 4px; } #wzUI .head .rk b { color: #fff; }
#wzUI .tabs { display: flex; flex-wrap: wrap; gap: 4px; padding: 0 14px 8px; } #wzUI .tabs button { background: none; border: 1px solid rgba(127,227,255,.3); color: #bff3ff; padding: 6px 10px; font: 600 12px system-ui; letter-spacing: .08em; text-transform: uppercase; cursor: pointer; } #wzUI .tabs button[aria-pressed=true] { background: rgba(127,227,255,.2); border-color: #7fe3ff; color: #fff; }
#wzUI .body { flex: 1; overflow: auto; padding: 4px 18px 18px; } #wzUI h4 { margin: 14px 0 6px; font-size: 12px; letter-spacing: .14em; text-transform: uppercase; color: #7fe3ff; }
#wzUI .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 6px; } #wzUI .it { border: 1px solid rgba(127,227,255,.25); background: rgba(127,227,255,.05); padding: 8px; cursor: pointer; text-align: left; color: inherit; font: inherit; } #wzUI .it:hover { border-color: #7fe3ff; } #wzUI .it.on { border-color: #ffd27a; background: rgba(255,210,122,.12); } #wzUI .it.lock { opacity: .55; } #wzUI .it small { display: block; opacity: .7; font-size: 11px; margin-top: 2px; } #wzUI .it .buy { color: #ffd27a; }
#wzUI .sw { display: flex; flex-wrap: wrap; gap: 6px; } #wzUI .sw button { width: 30px; height: 30px; border: 2px solid rgba(255,255,255,.25); cursor: pointer; } #wzUI .sw button.on { border-color: #ffd27a; transform: scale(1.12); } #wzUI .sw button.lock { opacity: .25; cursor: default; }
#wzUI .row { display: flex; justify-content: space-between; padding: 4px 0; border-bottom: 1px solid rgba(127,227,255,.1); } #wzUI .ch { margin: 6px 0; } #wzUI .ch .bar { height: 4px; background: rgba(127,227,255,.2); margin-top: 3px; } #wzUI .ch .bar i { display: block; height: 100%; background: #ffd27a; }
#wzUI .mg { display: grid; grid-template-columns: repeat(auto-fill, minmax(92px, 1fr)); gap: 8px; } #wzUI .mg div { text-align: center; font-size: 11px; } #wzUI .mg img { width: 54px; height: 54px; display: block; margin: 0 auto 3px; } #wzUI .mg .no { opacity: .3; }
#wzUI .foot { padding: 10px 18px; border-top: 1px solid rgba(127,227,255,.2); display: flex; justify-content: space-between; align-items: center; font-size: 12px; } #wzUI .foot button, #wzUI .act { background: rgba(127,227,255,.15); border: 1px solid #7fe3ff; color: #fff; padding: 7px 14px; font: 600 12px system-ui; letter-spacing: .08em; text-transform: uppercase; cursor: pointer; }
@media (max-width: 700px) { #wzHud .wpn .am { font-size: 30px; } #wzHud .obj { max-width: 52vw; } #wzHud .radar { width: 120px; height: 120px; } #wzHud .abil { left: 150px; } #wzHud .medals img { width: 34px; height: 34px; } #wzHud .radio { bottom: 210px; font-size: 14px; } #wzUI .pane { width: 100vw; } }
`;
const WZ_RETICLES = {
  Assault: '<svg viewBox="-32 -32 64 64"><circle r="14" fill="none" stroke="#bff3ff" stroke-width="1.5" stroke-dasharray="18 4"/><circle class="dot" r="1.5" fill="#bff3ff"/></svg>',
  Precision: '<svg viewBox="-32 -32 64 64"><path d="M-12 0H-4M4 0H12M0 -12V-4M0 4V12" stroke="#bff3ff" stroke-width="1.5"/><circle class="dot" r="1.4" fill="#bff3ff"/></svg>',
  Sidearm: '<svg viewBox="-32 -32 64 64"><path d="M-9 -9L-4 -4M9 -9L4 -4M-9 9L-4 4M9 9L4 4" stroke="#bff3ff" stroke-width="1.6"/><circle class="dot" r="1.4" fill="#bff3ff"/></svg>',
  'Close quarters': '<svg viewBox="-32 -32 64 64"><circle r="22" fill="none" stroke="#bff3ff" stroke-width="1.5"/><circle class="dot" r="2" fill="#bff3ff"/></svg>',
  Sniper: '<svg viewBox="-32 -32 64 64"><circle class="dot" r="1.6" fill="#bff3ff"/></svg>',
  Marksman: '<svg viewBox="-32 -32 64 64"><path d="M-14 0H-5M5 0H14M0 5V14" stroke="#bff3ff" stroke-width="1.5"/><circle class="dot" r="1.4" fill="#bff3ff"/></svg>',
  Heavy: '<svg viewBox="-32 -32 64 64"><path d="M-16 6L0 -10L16 6" fill="none" stroke="#bff3ff" stroke-width="1.8"/><circle r="20" fill="none" stroke="#bff3ff" stroke-width="1" stroke-dasharray="3 6"/></svg>',
  Melee: '<svg viewBox="-32 -32 64 64"><path d="M-8 -8L8 8M8 -8L-8 8" stroke="#bff3ff" stroke-width="1.6"/></svg>',
  Alien: '<svg viewBox="-32 -32 64 64"><path d="M0 -14L12 7L-12 7Z" fill="none" stroke="#bff3ff" stroke-width="1.5"/><circle class="dot" r="1.5" fill="#bff3ff"/></svg>',
};
const WZ_MEDAL_IMG = {};
function wzMedalImg(id) {
  if (WZ_MEDAL_IMG[id]) return WZ_MEDAL_IMG[id]; const M = WZ_MEDALS[id], tier = M[2], c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d');
  const cols = [['#c88a4a', '#6a3a18'], ['#dfe6ec', '#6a7884'], ['#ffd870', '#a8701c'], ['#c890ff', '#4a1a8a'], ['#ff8a6a', '#8a1a1a'], ['#7fe3ff', '#0a1a2a']][tier];
  const gr = g.createLinearGradient(0, 0, 96, 96); gr.addColorStop(0, cols[0]); gr.addColorStop(1, cols[1]); g.fillStyle = gr; g.strokeStyle = '#fff'; g.lineWidth = 3; g.translate(48, 48); g.beginPath();
  const n = [6, 0, 5, 8, 7, 12][tier];
  if (tier === 1) { g.moveTo(0, -40); g.lineTo(34, -26); g.lineTo(30, 14); g.quadraticCurveTo(18, 32, 0, 42); g.quadraticCurveTo(-18, 32, -30, 14); g.lineTo(-34, -26); g.closePath(); }
  else for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * TAU - Math.PI / 2, r = tier === 0 ? 40 : i % 2 ? 26 : 42; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  g.closePath(); g.fill(); g.stroke(); if (tier === 5) { g.shadowColor = '#7fe3ff'; g.shadowBlur = 16; g.stroke(); g.shadowBlur = 0; }
  g.fillStyle = tier === 5 ? '#bff3ff' : '#fff'; g.font = `bold ${M[3].length > 2 ? 20 : 30}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 4; g.fillText(M[3], 0, 2);
  return (WZ_MEDAL_IMG[id] = c.toDataURL());
}
const wzHud = {
  el: null, q: (s) => wzHud.el.querySelector(s),
  build() {
    if (wzHud.el) return; const st = document.createElement('style'); st.textContent = WZ_CSS; document.head.appendChild(st);
    const d = document.createElement('div'); d.id = 'wzHud'; d.hidden = true;
    d.innerHTML = `<div class="visor"></div><div class="camo" hidden></div><div class="scope" hidden></div>
      <div class="top"><div class="sh"><i></i><b></b></div><div class="hp"></div></div>
      <div class="boss" hidden><div class="bn"></div><div class="bb"><i></i></div><div class="bs"><i></i></div></div>
      <div class="obj"><div class="mt"></div><div class="ot"></div></div>
      <div class="wpn"><div class="nm"></div><div class="am"></div><div class="ticks"></div><div class="res"></div><div class="heat" hidden><i></i></div><div class="nades"></div><div class="w2"></div></div>
      <div class="feed"></div><div class="xpp"></div><div class="medals"></div><div class="unl"></div><div class="mks"></div>
      <div class="ret"></div><div class="hm"><svg viewBox="-15 -15 30 30"><path d="M-10 -10L-4 -4M10 -10L4 -4M-10 10L-4 4M10 10L4 4" stroke="#fff" stroke-width="2.4"/></svg></div>
      <div class="dd">${'<i></i>'.repeat(6)}</div>
      <canvas class="radar" width="340" height="340"></canvas><div class="abil"><div class="an"></div><div class="bar"><i></i></div></div>
      <div class="xp"><div class="xt"></div><div class="bar"><i></i></div></div>
      <div class="radio"></div><div class="pr"></div><div class="title"><div class="a"></div><div class="b"></div><div class="c"></div></div>
      <div class="death" hidden><div><h2>Killed in action</h2><p class="dk"></p><p class="dt"></p></div></div><div class="sumw"></div>
      <div class="help" hidden><h3>The Arc of Aurvangr · controls</h3><div><kbd>WASD</kbd>move · <kbd>Shift</kbd>sprint · <kbd>C</kbd>crouch · <kbd>Space</kbd>jump (hold in the air with a jetpack)</div><div style="margin-top:6px"><kbd>Click</kbd>fire · <kbd>Right-click</kbd>aim / zoom · <kbd>R</kbd>reload · <kbd>Q</kbd>/<kbd>1</kbd><kbd>2</kbd>/wheel switch weapon</div><div style="margin-top:6px"><kbd>F</kbd>melee · <kbd>G</kbd>frag grenade · <kbd>T</kbd>sticky plasma · <kbd>X</kbd>armour ability · <kbd>E</kbd>use / pick up weapons</div><div style="margin-top:6px"><kbd>V</kbd>first / third person · <kbd>B</kbd>Armory · <kbd>Tab</kbd>War Room · <kbd>L</kbd>colour grade · <kbd>H</kbd>this help</div></div>
      <div id="wzTouch" hidden><button data-t="view">VIEW</button><button data-t="nade">NADE</button><button data-t="aim">AIM</button><button data-t="swap">SWAP</button><button data-t="reload">RELOAD</button><button data-t="fire" class="fire">FIRE</button><button data-t="abil">ABIL</button><button data-t="melee">MELEE</button><button data-t="jump">JUMP</button><button data-t="menu">ARMORY</button></div>`;
    document.body.appendChild(d); wzHud.el = d; wzHud.radarC = d.querySelector('.radar').getContext('2d');
    for (const b of d.querySelectorAll('#wzTouch button')) { const t = b.dataset.t; const on = (e) => { e.preventDefault(); e.stopPropagation(); wzTouch(t, true); }, off = (e) => { e.preventDefault(); e.stopPropagation(); wzTouch(t, false); }; b.addEventListener('touchstart', on, { passive: false }); b.addEventListener('touchend', off, { passive: false }); b.addEventListener('mousedown', on); b.addEventListener('mouseup', off); }
    const ui = document.createElement('div'); ui.id = 'wzUI'; ui.hidden = true; document.body.appendChild(ui); wzHud.ui = ui;
    for (const ev of ['pointerdown', 'mousedown', 'click', 'wheel', 'touchstart', 'keydown']) ui.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
  },
  show(on) { wzHud.build(); wzHud.el.hidden = !on; document.body.classList.toggle('wz', on); wzHud.q('#wzTouch').hidden = !(on && WZ_TOUCH); if (!on) wzHud.ui.hidden = true; },
  radio(n) { const r = wzHud.q('.radio'); if (!n) { r.innerHTML = ''; return; } const V = WZ_VOICE[n.who] || WZ_VOICE.Legion; r.innerHTML = `<b style="color:${V.col}">${WZ_NAMES[n.who] || n.who}</b>${n.text}`; },
  title(a, b, c) { const t = wzHud.q('.title'); t.querySelector('.a').textContent = a; t.querySelector('.b').textContent = b; t.querySelector('.c').textContent = c || ''; t.classList.add('on'); clearTimeout(wzHud.tT); wzHud.tT = setTimeout(() => t.classList.remove('on'), 4200); },
  objective() { const m = WZ.m; wzHud.q('.obj .mt').textContent = WZ.ff ? `Firefight · wave ${WZ.ff.wave} · best ${WZ.prof.ffBest}` : m ? `Mission ${m.i + 1}: ${m.M.title}` : WZ.prof.ffUnlocked ? 'The Arc holds' : ''; wzHud.q('.obj .ot').textContent = WZ.ff ? `Survive. ${WZ.foes.filter((u) => !u.dead && u.mi === -2).length} hostiles · lives ${WZ.ff.lives}` : m ? m.M.obj(m) : WZ.prof.ffUnlocked ? 'Tab: War Room (Firefight, replay missions)' : ''; },
  hit(head, shield, kill) { const h = wzHud.q('.hm'); h.className = 'hm'; void h.offsetWidth; h.className = 'hm on' + (kill ? ' kill' : head ? ' head' : ''); if (!kill) wzSound('hit', 0.18, head ? 1.4 : 1); },
  shot() { WZ.retK = 1; },
  dmgDir(src) { const I = wzHud.q('.dd').children, i = (wzHud.ddI = ((wzHud.ddI || 0) + 1) % I.length), el = I[i]; const dx = src.x - player.pos.x, dz = src.z - player.pos.z, a = Math.atan2(dx, dz) - (cam.yaw + Math.PI); el.style.transform = `rotate(${-a}rad)`; el.style.transition = 'none'; el.style.opacity = 1; void el.offsetWidth; el.style.transition = 'opacity 1.2s'; el.style.opacity = 0; },
  death(by) { const d = wzHud.q('.death'); d.hidden = false; d.querySelector('.dk').textContent = 'Killed by ' + by; },
  respawn() { wzHud.q('.death').hidden = true; },
  killFeed(u, info) { const f = wzHud.q('.feed'), el = document.createElement('div'); const w = info.wpn && info.wpn.name ? info.wpn.name : 'Melee'; el.innerHTML = `You <span style="opacity:.7">[${w}]</span> ${u.name}${info.head ? ' <span class="hs">· headshot</span>' : ''}`; f.prepend(el); while (f.children.length > 5) f.lastChild.remove(); setTimeout(() => el.remove(), 6000); },
  medal(id, extra) { const M = WZ_MEDALS[id], box = wzHud.q('.medals'), el = document.createElement('div'); el.className = 'md'; el.innerHTML = `<img alt="" src="${wzMedalImg(id)}"><span>${extra || M[0]}</span>`; box.appendChild(el); while (box.children.length > 5) box.firstChild.remove(); setTimeout(() => el.remove(), 3800); wzSound('medal', 0.35, 1 + M[2] * 0.08); },
  xpPop(n, why) { const e = wzHud.q('.xpp'); wzHud.xpAcc = (WZ.t - (wzHud.xpT || -9) < 2.5 ? wzHud.xpAcc || 0 : 0) + n; wzHud.xpT = WZ.t; e.textContent = `+${wzHud.xpAcc} XP${why ? ' · ' + why : ''}`; e.style.opacity = 1; clearTimeout(wzHud.xpTO); wzHud.xpTO = setTimeout(() => (e.style.opacity = 0), 2400); },
  unlock(tag) { const e = wzHud.q('.unl'); e.innerHTML = 'Unlocked: ' + wzUnlockName(tag); clearTimeout(wzHud.uT); wzHud.uT = setTimeout(() => (e.innerHTML = ''), 4000); },
  boss(B) { const b = wzHud.q('.boss'); b.hidden = !B; wzHud.bossU = B; if (B) b.querySelector('.bn').textContent = B.name; },
  summary(m) { const s = wzHud.q('.sumw'), P = WZ.prof; s.innerHTML = `<div class="sum"><h3>Mission complete · ${m.M.title}</h3><div><span>Kills</span><b>${m.kills}</b></div><div><span>Medals</span><b>${m.medals}</b></div><div><span>Deaths</span><b>${m.deaths}</b></div><div><span>Time</span><b>${Math.floor(m.el / 60)}:${String(Math.floor(m.el % 60)).padStart(2, '0')}</b></div><div><span>Rank</span><b>${wzRankName(P.lvl)}${P.asc ? ' ★' + P.asc : ''}</b></div><div><span>Credits</span><b>${P.rc}</b></div></div>`; setTimeout(() => { s.innerHTML = ''; }, 9000); },
  update(dt) {
    if (!wzHud.el || wzHud.el.hidden) return; const P = WZ.prof, S = WZ.wpn[WZ.slot], W = wzCurW();
    const sh = wzHud.q('.sh'); sh.querySelector('i').style.transform = `scaleX(${clamp(WZ.sh / WZ.maxSh, 0, 1)})`; sh.querySelector('b').style.width = (clamp(WZ.abil.os / 100, 0, 1) * 100) + '%'; sh.classList.toggle('low', WZ.sh <= 0 && !WZ.dead);
    const hp = wzHud.q('.hp'), n = Math.round(WZ.maxHp / 20); if (hp.children.length !== n) hp.innerHTML = '<i></i>'.repeat(n); [...hp.children].forEach((e, i) => e.classList.toggle('off', WZ.hp < (i + 1) * 20 - 10));
    wzHud.q('.wpn .nm').textContent = W.name;
    const am = wzHud.q('.wpn .am'), ticks = wzHud.q('.wpn .ticks'), heat = wzHud.q('.wpn .heat');
    if (W.heat) { am.textContent = S.over ? 'VENT' : Math.round(100 - S.heat) + '%'; ticks.innerHTML = ''; heat.hidden = false; heat.querySelector('i').style.width = clamp(S.heat, 0, 100) + '%'; wzHud.q('.wpn .res').textContent = 'Energy'; }
    else if (W.kind === 'melee') { am.textContent = '∞'; ticks.innerHTML = ''; heat.hidden = true; wzHud.q('.wpn .res').textContent = ''; }
    else { heat.hidden = true; am.textContent = WZ.reloadT > 0 ? '··' : S.mag; const k = `${S.mag}/${W.mag}`; if (wzHud.tk !== k) { wzHud.tk = k; const m = Math.min(W.mag, 36); ticks.style.gridTemplateColumns = `repeat(${Math.min(18, m)}, 5px)`; ticks.innerHTML = Array.from({ length: m }, (_, i) => `<i class="${i < Math.round(S.mag / W.mag * m) ? '' : 'e'}"></i>`).join(''); } wzHud.q('.wpn .res').textContent = W.kind === 'flame' ? `Fuel ${S.mag} · ${S.res}` : `${S.res} reserve`; }
    wzHud.q('.wpn .nades').innerHTML = `<span>✸ Frag ${WZ.frag}</span><span>◉ Sticky ${WZ.sticky}</span>`;
    const o = WZ.wpn[(WZ.slot + 1) % WZ.wpn.length]; wzHud.q('.wpn .w2').textContent = o && o !== S ? 'Q · ' + WZ_WPN[o.id].name : '';
    const ret = wzHud.q('.ret'); if (wzHud.rc !== W.cat) { wzHud.rc = W.cat; ret.innerHTML = WZ_RETICLES[W.cat] || WZ_RETICLES.Assault; }
    WZ.retK = Math.max(0, (WZ.retK || 0) - dt * 6); const bloom = 1 + WZ.bloom * 0.6 + (WZ.retK || 0) * 0.15 - WZ.aim * 0.25; ret.style.transform = `scale(${bloom})`;
    const scoped = W.scope && WZ.aim > 0.6; wzHud.q('.scope').hidden = !scoped; ret.style.opacity = scoped && W.cat === 'Sniper' ? 0 : 1;
    ret.classList.toggle('foe', !!WZ.overFoe);
    const A = WZ.abil, AB = WZ_ABIL[P.equip.ability]; wzHud.q('.abil .an').textContent = AB.n + (A.cd > 0 ? ` · ${Math.ceil(A.cd)}s` : P.equip.ability === 'jetpack' ? '' : ' · ready (X)'); wzHud.q('.abil .bar i').style.width = (P.equip.ability === 'jetpack' ? A.fuel * 100 : AB.cd ? (1 - A.cd / AB.cd) * 100 : 100) + '%';
    wzHud.q('.xp .xt').textContent = `${wzRankName(P.lvl)}${P.asc ? ' · Ascension ' + P.asc : ''} · ${P.xp} / ${wzXpFor(P.lvl)} XP · ${P.rc} credits`; wzHud.q('.xp .bar i').style.width = clamp(P.xp / wzXpFor(P.lvl), 0, 1) * 100 + '%';
    wzHud.q('.camo').hidden = !(A.camo > 0);
    const B = wzHud.bossU; if (B) { wzHud.q('.boss .bb i').style.width = clamp(B.hp / B.maxHp, 0, 1) * 100 + '%'; wzHud.q('.boss .bs i').style.width = (WZ.bossShield ? 100 : 0) + '%'; }
    if (WZ.dead) wzHud.q('.dt').textContent = `Respawning in ${Math.max(0, Math.ceil(5 - WZ.deadT))}...`;
    wzHud.objT = (wzHud.objT || 0) - dt; if (wzHud.objT <= 0) { wzHud.objT = 0.25; wzHud.objective(); }
    // objective marker
    const mk = wzHud.q('.mks'), mp = WZ.m && WZ.m.M.marker ? WZ.m.M.marker(WZ.m) : WZ.ff ? wzSite('relay', 3) : null;
    if (mp) { _ra.copy(mp).project(camera); const vis = _ra.z < 1; let x = (_ra.x * 0.5 + 0.5) * innerWidth, y = (-_ra.y * 0.5 + 0.5) * innerHeight; if (!vis) { x = innerWidth - x; y = innerHeight - 30; } x = clamp(x, 30, innerWidth - 30); y = clamp(y, 60, innerHeight - 40); mk.innerHTML = `<div class="mk" style="left:${x}px;top:${y}px">${Math.round(mp.distanceTo(player.pos))} m</div>`; } else mk.innerHTML = '';
    wzHud.radarT = (wzHud.radarT || 0) - dt; if (wzHud.radarT <= 0) { wzHud.radarT = 1 / 15; wzHud.drawRadar(); }
  },
  drawRadar() {
    const g = wzHud.radarC, S = 340, C = S / 2, R = 40, sc = (C - 10) / R; g.clearRect(0, 0, S, S); g.save(); g.translate(C, C);
    g.fillStyle = 'rgba(0,24,40,.55)'; g.beginPath(); g.arc(0, 0, C - 4, 0, TAU); g.fill(); g.strokeStyle = 'rgba(127,227,255,.6)'; g.lineWidth = 3; g.stroke(); g.lineWidth = 1.2; g.strokeStyle = 'rgba(127,227,255,.25)'; for (const r of [0.33, 0.66]) { g.beginPath(); g.arc(0, 0, (C - 10) * r, 0, TAU); g.stroke(); }
    const sw = (WZ.t % 2) / 2; g.strokeStyle = `rgba(127,227,255,${0.5 * (1 - sw)})`; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, (C - 10) * sw, 0, TAU); g.stroke();
    const yaw = cam.yaw + Math.PI, cs = Math.cos(yaw), sn = Math.sin(yaw);
    const dot = (p, col, r) => { const dx = p.x - player.pos.x, dz = p.z - player.pos.z; const x = -(dx * cs - dz * sn), y = -(dx * sn + dz * cs); const L = Math.hypot(x, y); if (L > R) return; g.fillStyle = col; g.beginPath(); g.arc(x * sc, y * sc, r, 0, TAU); g.fill(); };
    for (const u of WZ.allies) if (!u.dead) dot(u.pos, '#ffd27a', 7);
    for (const u of WZ.foes) { if (u.dead) continue; const loud = Math.hypot(u.vel.x, u.vel.z) > 2.2 || u.fireT < 0.15 || u.pos.distanceTo(player.pos) < 8 || u.K.boss; if (loud) dot(u.pos, '#ff4a3a', u.K.boss ? 12 : 8); }
    g.fillStyle = '#bff3ff'; g.beginPath(); g.moveTo(0, -12); g.lineTo(8, 8); g.lineTo(-8, 8); g.closePath(); g.fill(); g.restore();
  },
};
// ---------------------------------------------------------------- the Armory and War Room
const WZ_TABS = [['war', 'War Room'], ['armour', 'Armour'], ['colours', 'Colours'], ['weapons', 'Weapons'], ['abilities', 'Abilities'], ['medals', 'Medals'], ['career', 'Career']];
function wzOpenUI(tab = 'armour') { if (!WZ.on) return; WZ.ui = tab; WZ.trig = false; WZ.aimHeld = false; try { document.exitPointerLock && document.exitPointerLock(); } catch (e) { /* */ } wzRenderUI(); wzHud.ui.hidden = false; }
function wzCloseUI() { WZ.ui = null; wzHud.ui.hidden = true; wzSave(); if (!IS_TOUCH) try { const p = canvasEl.requestPointerLock && canvasEl.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* */ } }
function wzBuy(cat, id, price) { const P = WZ.prof; if (P.rc < price) { wzToast('Not enough credits.'); return false; } P.rc -= price; wzGrant(cat + ':' + id, true); wzSound('medal', 0.4); wzSave(); return true; }
function wzLockText(cat, id) { for (const l in WZ_RANK_UNLOCKS) if (WZ_RANK_UNLOCKS[l].includes(cat + ':' + id)) return 'Rank ' + wzRankName(+l); return ''; }
function wzRenderUI() {
  const P = WZ.prof, E = P.equip, tab = WZ.ui, h = [];
  h.push(`<div class="pane"><div class="head"><h2>${tab === 'war' ? 'War Room' : 'Armory'}</h2><div class="rk"><b>${wzRankName(P.lvl)}</b>${P.asc ? ' · Ascension ★' + P.asc : ''} · ${P.rc} credits · ${P.kills} kills</div></div><div class="tabs">${WZ_TABS.map(([k, n]) => `<button data-tab="${k}" aria-pressed="${k === tab}">${n}</button>`).join('')}</div><div class="body">`);
  const item = (on, lock, title, sub, data) => `<button class="it${on ? ' on' : ''}${lock ? ' lock' : ''}" ${data}>${title}<small>${sub}</small></button>`;
  if (tab === 'war') {
    h.push('<h4>Campaign</h4><div class="grid">'); WZ_MISSIONS.forEach((M, i) => { const open = true; /* every mission can be picked from the start */ h.push(item(WZ.mi === i && !WZ.ff, !open, `${i + 1}. ${M.title}`, open ? (P.done.includes(M.id) ? 'Complete · replay' : 'Play') : 'Locked', open ? `data-mis="${i}"` : '')); }); h.push('</div>');
    h.push(`<h4>Firefight</h4><div class="grid">${item(!!WZ.ff, !P.ffUnlocked && P.mis < 3, 'Endless War', P.ffUnlocked || P.mis >= 3 ? `Best wave ${P.ffBest}` : 'Unlocks after mission 3', P.ffUnlocked || P.mis >= 3 ? 'data-ff="1"' : '')}</div>`);
    h.push(`<h4>Difficulty</h4><div class="grid">${['Recruit', 'Veteran', 'Legendary'].map((n, i) => item(P.diff === i, false, n, ['×0.8 XP · easier', '×1 XP', '×1.5 XP · brutal'][i], `data-diff="${i}"`)).join('')}</div>`);
    h.push('<h4>Challenges</h4>'); wzFillChallenges(); for (const c of P.ch) h.push(`<div class="ch">${c.text} <small style="opacity:.7">· ${c.p}/${c.goal} · +${c.xp} XP +${c.rc} cr</small><div class="bar"><i style="width:${c.p / c.goal * 100}%"></i></div></div>`); h.push(`<button class="act" data-reroll="1">Reroll challenges (50 credits)</button>`);
    h.push(`<h4>Options</h4><div class="grid">${item(P.voice, false, 'Radio voices', P.voice ? 'On (text to speech)' : 'Off', 'data-voice="1"')}${item(WZ.view === 'first', false, 'Camera', WZ.view === 'first' ? 'First person (V)' : 'Third person (V)', 'data-view="1"')}${item(false, false, 'Mouse sensitivity', '×' + P.sens.toFixed(1) + ' (click to cycle)', 'data-sens="1"')}</div>`);
  }
  if (tab === 'armour') {
    const sets = Object.keys(WZ_ARMOR_SETS);
    h.push(wzSheetHTML(sets, E));
    for (const [slot, label] of [['helmet', 'Helmet'], ['chest', 'Chest (sets your class bonus)'], ['shoulders', 'Shoulders'], ['arms', 'Arms'], ['legs', 'Legs'], ['back', 'Back']]) { h.push(`<h4>${label}</h4><div class="grid">`); for (const s of sets) { const own = wzOwns('set', s), pr = WZ_PRICES.set[s]; h.push(item(E.parts[slot] === s, !own, WZ_ARMOR_SETS[s].split(' ').slice(0, 2).join(' '), own ? '' : `${wzLockText('set', s)} or <span class="buy">${pr} cr</span>`, `data-part="${slot}" data-set="${s}"`)); } h.push('</div>'); }
    h.push('<h4>Helmet attachment</h4><div class="grid">'); for (const a in WZ_ATTACH) { const own = wzOwns('attach', a), pr = WZ_PRICES.attach[a]; h.push(item(E.attach === a, !own, WZ_ATTACH[a], own ? '' : `${wzLockText('attach', a)}${pr ? ` or <span class="buy">${pr} cr</span>` : ''}`, `data-attach="${a}"`)); } h.push('</div>');
    h.push(`<h4>Armour effect</h4><div class="grid">${Object.keys(WZ_FX).map((f) => item(E.fx === f, !wzOwns('fx', f), WZ_FX[f].split(' (')[0], wzOwns('fx', f) ? '' : wzLockText('fx', f), `data-fx="${f}"`)).join('')}</div>`);
    h.push(`<h4>Class bonus</h4><div style="font-size:13px;opacity:.85">${{ legion: 'Legion: faster shield recharge, balanced movement.', hunter: 'Hunter: +12% speed and +25% jetpack fuel.', bastion: 'Bastion: +40 health, heavier steps, melee +20%.', crimson: 'Crimson: +25% jetpack fuel and a fast, light frame.', aegis: 'Aegis-C: faster shield recharge and a heavier command frame.', sovereign: 'Sovereign: faster shield recharge; the regalia of the Ivory Court.' }[E.parts.chest]}</div>`);
  }
  if (tab === 'colours') {
    const sw = (key) => `<div class="sw">${WZ_PALETTE.map((c, i) => `<button style="background:#${c.toString(16).padStart(6, '0')}" class="${E[key] === c ? 'on' : ''}${i >= P.colors ? ' lock' : ''}" ${i < P.colors ? `data-col="${key}" data-c="${c}"` : ''} aria-label="colour ${i + 1}"></button>`).join('')}</div>`;
    h.push('<h4>Primary</h4>' + sw('prim') + '<h4>Secondary</h4>' + sw('sec') + `<div style="font-size:12px;opacity:.6;margin-top:4px">${P.colors} of ${WZ_PALETTE.length} colours unlocked; ranks unlock more.</div>`);
    h.push('<h4>Visor</h4><div class="grid">'); for (const v in WZ_VISORS) { const own = wzOwns('visor', v), pr = WZ_PRICES.visor[v]; h.push(item(E.visor === v, !own, `<span style="color:#${WZ_VISORS[v].toString(16).padStart(6, '0')}">■</span> ${v[0].toUpperCase() + v.slice(1)}`, own ? '' : `${wzLockText('visor', v)}${pr ? ` or <span class="buy">${pr} cr</span>` : ''}`, `data-visor="${v}"`)); } h.push('</div>');
  }
  if (tab === 'weapons') {
    for (const [si, label] of [[0, 'Primary'], [1, 'Secondary']]) { h.push(`<h4>${label}</h4><div class="grid">`); for (const id of WZ_PLAYER_WPNS) { const W = WZ_WPN[id]; if (W.pickup) continue; const own = wzOwns('weapon', id); h.push(item(E.weapons[si] === id, !own, W.name, `${W.fac} · ${W.cat}${own ? ` · ${P.wk[id] || 0} kills` : ` · ${wzLockText('weapon', id)} or <span class="buy">${W.cost} cr</span>`}`, `data-wslot="${si}" data-w="${id}"`)); } h.push('</div>'); }
    h.push('<h4>Coatings for your primary</h4><div class="grid">'); const pid = E.weapons[0]; for (const c in WZ_COATS) { const own = c === 'std' || P.owned.coat.includes(pid + ':' + c) || (c === 'raven' && P.owned.coat.includes('raven')); h.push(item((E.coat[pid] || 'std') === c, !own, WZ_COATS[c].name, own ? '' : c === 'raven' ? `<span class="buy">${WZ_PRICES.coat.raven} cr</span> (all weapons)` : `Commendation: ${{ desert: 25, arctic: 100, gold: 250, onyx: 500 }[c]} kills`, `data-coat="${c}"`)); } h.push('</div>');
  }
  if (tab === 'abilities') {
    h.push('<h4>Armour ability</h4><div class="grid">'); for (const a in WZ_ABIL) { const own = wzOwns('abil', a), pr = WZ_PRICES.abil[a]; h.push(item(E.ability === a, !own, WZ_ABIL[a].n, own ? WZ_ABIL[a].d : `${wzLockText('abil', a)}${pr ? ` or <span class="buy">${pr} cr</span>` : ''}`, `data-abil="${a}"`)); } h.push('</div>');
    h.push(`<h4>Perks (${E.perks.length} / ${P.perkSlots} equipped)</h4><div class="grid">`); for (const k in WZ_PERKS) { const own = wzOwns('perk', k), pr = WZ_PRICES.perk[k]; h.push(item(E.perks.includes(k), !own, WZ_PERKS[k].n, own ? WZ_PERKS[k].d : `${wzLockText('perk', k)}${pr ? ` or <span class="buy">${pr} cr</span>` : ''}`, `data-perk="${k}"`)); } h.push('</div>');
  }
  if (tab === 'medals') { const all = Object.keys(WZ_MEDALS); h.push(`<h4>Medal case · ${all.filter((k) => P.medals[k]).length} of ${all.length} earned</h4><div class="mg">${all.map((k) => `<div class="${P.medals[k] ? '' : 'no'}"><img alt="" src="${wzMedalImg(k)}">${WZ_MEDALS[k][0]}<br><b>×${P.medals[k] || 0}</b></div>`).join('')}</div>`); }
  if (tab === 'career') {
    const next = Object.keys(WZ_RANK_UNLOCKS).map(Number).filter((l) => l > P.lvl).slice(0, 4);
    h.push(`<h4>Service record</h4>${[['Rank', wzRankName(P.lvl) + (P.asc ? ' · Ascension ★' + P.asc : '')], ['XP to next rank', `${wzXpFor(P.lvl) - P.xp}`], ['Kills', P.kills], ['Deaths', P.deaths], ['K/D', (P.kills / Math.max(1, P.deaths)).toFixed(2)], ['Headshot kills', P.heads], ['Shots fired', P.shots], ['Best streak', P.best.streak], ['Best Firefight wave', P.ffBest], ['Missions complete', P.done.length + ' / 5']].map(([a, b]) => `<div class="row"><span>${a}</span><b>${b}</b></div>`).join('')}`);
    h.push(`<h4>Coming up</h4>${next.map((l) => `<div class="row"><span>${wzRankName(l)}</span><span style="opacity:.8">${WZ_RANK_UNLOCKS[l].map(wzUnlockName).join(', ')}</span></div>`).join('') || '<div>Everything unlocked.</div>'}`);
    h.push('<h4>Weapon commendations</h4>' + WZ_PLAYER_WPNS.filter((k) => P.wk[k]).map((k) => `<div class="row"><span>${WZ_WPN[k].name}</span><b>${P.wk[k]} kills</b></div>`).join(''));
    if (P.lvl >= WZ_MAXLVL) h.push(`<h4>Ascension</h4><div>Reset to Recruit I and earn an Ascension star. You keep every unlock, and each Ascension grants 2,000 credits and an exclusive coating.</div><button class="act" data-ascend="1">Ascend</button>`);
  }
  h.push(`</div><div class="foot"><span>${tab === 'war' ? 'Tab' : 'B'} or Esc to close</span><button data-close="1">Back to the war</button></div></div>`);
  wzHud.ui.innerHTML = h.join('');
  wzHud.ui.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => wzUIClick(b.dataset)));
}
function wzUIClick(d) {
  const P = WZ.prof, E = P.equip; let rebuild = false;
  if (d.close) return wzCloseUI();
  if (d.tab) { WZ.ui = d.tab; return wzRenderUI(); }
  if (d.mis) { wzCloseUI(); WZ.ff = null; const i = +d.mis; const at = i === 0 ? WZ.spawn : i === 1 || i === 2 ? wzSite('relay').add(new THREE.Vector3(0, 0.3, 40)) : i === 3 ? wzSite('relay').add(new THREE.Vector3(30, 0, 10)) : i === 5 ? wzSite('ivory').add(new THREE.Vector3(0, 0.3, 38)) : wzSite('relay').add(new THREE.Vector3(0, 0, -40)); window.__game.teleport(at.x, at.z); wzStartMission(i, true); return; }
  if (d.ff) { wzCloseUI(); wzStartFirefight(); return; }
  if (d.diff) { P.diff = +d.diff; WZ.diff = P.diff; }
  if (d.reroll) { if (P.rc >= 50) { P.rc -= 50; P.ch = []; wzFillChallenges(); } else wzToast('Not enough credits.'); }
  if (d.voice) P.voice = !P.voice;
  if (d.view) wzToggleView();
  if (d.sens) P.sens = P.sens >= 2 ? 0.5 : Math.round((P.sens + 0.25) * 100) / 100;
  if (d.part) { if (!wzOwns('set', d.set) && !wzBuy('set', d.set, WZ_PRICES.set[d.set])) return; E.parts[d.part] = d.set; rebuild = true; }
  if (d.fullset) { if (!wzOwns('set', d.fullset) && !wzBuy('set', d.fullset, WZ_PRICES.set[d.fullset])) return; for (const k in E.parts) E.parts[k] = d.fullset; rebuild = true; }
  if (d.attach) { if (!wzOwns('attach', d.attach)) { const pr = WZ_PRICES.attach[d.attach]; if (!pr || !wzBuy('attach', d.attach, pr)) return; } E.attach = d.attach; rebuild = true; }
  if (d.fx) { if (!wzOwns('fx', d.fx)) return; E.fx = d.fx; }
  if (d.col) { E[d.col] = +d.c; rebuild = true; }
  if (d.visor) { if (!wzOwns('visor', d.visor)) { const pr = WZ_PRICES.visor[d.visor]; if (!pr || !wzBuy('visor', d.visor, pr)) return; } E.visor = d.visor; rebuild = true; }
  if (d.w) { const id = d.w, si = +d.wslot; if (!wzOwns('weapon', id) && !wzBuy('weapon', id, WZ_WPN[id].cost)) return; const other = E.weapons[1 - si]; if (other === id) E.weapons[1 - si] = E.weapons[si]; E.weapons[si] = id; wzLoadout(false); }
  if (d.coat) { const pid = E.weapons[0], c = d.coat; const own = c === 'std' || P.owned.coat.includes(pid + ':' + c) || (c === 'raven' && P.owned.coat.includes('raven')); if (!own) { if (c !== 'raven' || P.rc < WZ_PRICES.coat.raven) { wzToast(c === 'raven' ? 'Not enough credits.' : 'Earn this with weapon kills.'); return; } P.rc -= WZ_PRICES.coat.raven; P.owned.coat.push('raven'); } E.coat[pid] = c; rebuild = true; }
  if (d.abil) { if (!wzOwns('abil', d.abil)) { const pr = WZ_PRICES.abil[d.abil]; if (!pr || !wzBuy('abil', d.abil, pr)) return; } E.ability = d.abil; WZ.abil.cd = 0; }
  if (d.perk) { const k = d.perk; if (!wzOwns('perk', k)) { const pr = WZ_PRICES.perk[k]; if (!pr || !wzBuy('perk', k, pr)) return; } const i = E.perks.indexOf(k); if (i >= 0) E.perks.splice(i, 1); else { E.perks.push(k); while (E.perks.length > P.perkSlots) E.perks.shift(); } wzStats(); }
  if (d.ascend) { P.asc++; P.lvl = 1; P.xp = 0; P.rc += 2000; P.owned.coat.push('raven'); wzHud.title('ASCENSION', 'Ascension ★' + P.asc, 'You stand again as a Recruit, with every honour you have won.'); wzSound('rankup', 0.9, 0.8); }
  if (rebuild) { wzBuildPlayerModels(); wzStats(); }
  wzSave(); wzRenderUI();
}
function wzStats() { const E = WZ.prof.equip, c = E.parts.chest; WZ.maxSh = 100 * (wzPerk('deepshield') ? 1.25 : 1); WZ.maxHp = c === 'bastion' ? 140 : 100; WZ.sh = Math.min(WZ.sh, WZ.maxSh); WZ.hp = Math.min(WZ.hp, WZ.maxHp); }
// ---------------------------------------------------------------- controls
const WZ_PASS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight', 'KeyC', 'KeyM', 'KeyL', 'KeyU', 'Escape', 'KeyE']);
function wzToggleView() { WZ.view = WZ.view === 'first' ? 'third' : 'first'; WZ.prof.view = WZ.view; wzSave(); wzToast(WZ.view === 'first' ? 'First person' : 'Third person'); }
function wzAbility() {
  const A = WZ.abil, id = WZ.prof.equip.ability, D = WZ_ABIL[id]; if (WZ.dead || id === 'jetpack' || A.cd > 0) return; A.cd = D.cd;
  if (id === 'thruster') { const f = (KEYS.KeyW ? 1 : 0) - (KEYS.KeyS ? 1 : 0), r = (KEYS.KeyD ? 1 : 0) - (KEYS.KeyA ? 1 : 0), fx = -Math.sin(cam.yaw), fz = -Math.cos(cam.yaw); let dx = fx * f - fz * r, dz = fz * f + fx * r; if (Math.hypot(dx, dz) < 0.1) { dx = fx; dz = fz; } const L = Math.hypot(dx, dz); player.vel.x += dx / L * 16; player.vel.z += dz / L * 16; wzSound('jet', 0.6, 1.5); wzEmit('add', _ra.set(player.pos.x, player.pos.y + 1, player.pos.z), _rb.set(-dx, 0, -dz), 0.3, 0.8, [0.8, 1.6, 3]); }
  if (id === 'overshield') { A.os = 100; wzSound('recharge', 0.8, 1.4); }
  if (id === 'camo') { A.camo = 8; wzSound('shieldPop', 0.5, 1.8); for (const u of WZ.foes) if (u.tgt === WZ_PT) u.tgt = null; }
  if (id === 'barrier') { const m = new THREE.Mesh(wg('shellGeo', () => new THREE.SphereGeometry(1, 20, 14)), WZ_SHELL_MAT().clone()); m.scale.setScalar(4.2); m.material.uniforms.uA.value = 0.8; m.position.copy(player.pos); scene.add(m); WZ.barrier = { pos: player.pos.clone().setY(player.pos.y + 1), t: 10, m }; wzSound('recharge', 0.8, 0.8); }
}
function wzTouch(t, down) {
  if (t === 'fire') { WZ.trig = down; if (down) WZ.trigEdge = true; return; }
  if (!down) { if (t === 'jump') WZ.jetHeld = false; return; }
  if (t === 'aim') WZ.aimHeld = !WZ.aimHeld; if (t === 'reload') wzReload(); if (t === 'swap') wzSwap(); if (t === 'nade') wzThrow('frag'); if (t === 'view') wzToggleView(); if (t === 'abil') wzAbility(); if (t === 'melee') wzMelee(); if (t === 'menu') wzOpenUI('armour');
  if (t === 'jump') { WZ.jetHeld = true; if (player.onGround) { player.vy = 9.2; player.onGround = false; sfx('jump'); } }
}
function wzKeyDown(e) {
  if (!WZ.on || !UI_STATE.started) return; if (e.target && e.target.tagName === 'INPUT') return;
  if (WZ.ui) { if (['Escape', 'KeyB', 'Tab'].includes(e.code)) { e.preventDefault(); wzCloseUI(); } e.stopPropagation(); return; }
  if (WZ_PASS.has(e.code)) { if (e.code === 'KeyE' && !e.repeat && wzPickupNear()) { e.stopPropagation(); wzPickup(); } return; }
  e.stopPropagation(); if (e.code === 'Tab' || e.code === 'Space') e.preventDefault(); if (e.repeat) return;
  switch (e.code) {
    case 'Space': WZ.jetHeld = true; if (player.onGround && player.mode !== 'lie') { player.mode = player.mode === 'crouch' ? 'stand' : player.mode; player.vy = 9.2; player.onGround = false; sfx('jump'); } break;
    case 'KeyR': wzReload(); break; case 'KeyQ': wzSwap(); break; case 'Digit1': wzSwap(0); break; case 'Digit2': wzSwap(1); break;
    case 'KeyF': wzMelee(); break; case 'KeyG': wzThrow('frag'); break; case 'KeyT': wzThrow('sticky'); break; case 'KeyV': wzToggleView(); break; case 'KeyX': wzAbility(); break;
    case 'KeyB': wzOpenUI('armour'); break; case 'Tab': wzOpenUI('war'); break; case 'KeyH': { const h = wzHud.q('.help'); h.hidden = !h.hidden; break; }
  }
}
function wzKeyUp(e) { if (!WZ.on) return; if (e.code === 'Space') WZ.jetHeld = false; }
addEventListener('keydown', wzKeyDown, true); addEventListener('keyup', wzKeyUp, true);
addEventListener('mousedown', (e) => { if (!WZ.on || !UI_STATE.started || WZ.ui || (e.target && e.target.closest && e.target.closest('#wzUI, #dialog, #wzTouch'))) return; e.stopPropagation(); cam.drag = true; if (e.button === 0) { WZ.trig = true; WZ.trigEdge = true; } if (e.button === 2) { const W = wzCurW(); if (W.zoom2 && WZ.aimHeld) WZ.zoomLvl = WZ.zoomLvl ? 0 : 1; WZ.aimHeld = true; } }, true);
addEventListener('mouseup', (e) => { if (!WZ.on) return; if (e.button === 0) WZ.trig = false; if (e.button === 2) { if (!wzCurW().zoom2) WZ.aimHeld = false; else if (!WZ.zoomLvl) WZ.aimHeld = false; } }, true);
addEventListener('contextmenu', (e) => { if (WZ.on) e.preventDefault(); }, true);
addEventListener('wheel', (e) => { if (!WZ.on || WZ.ui) return; e.stopPropagation(); e.preventDefault(); if (WZ.aim > 0.5 && wzCurW().zoom2) WZ.zoomLvl = e.deltaY < 0 ? 1 : 0; else wzSwap(); }, { capture: true, passive: false });
addEventListener('mousemove', (e) => {
  if (!WZ.on || !UI_STATE.started || WZ.ui || UI_STATE.map) return; if (!(cam.locked || cam.drag)) return; e.stopPropagation();
  const z = WZ.zoomNow || 1, s = 0.0024 * (WZ.prof ? WZ.prof.sens : 1) / Math.pow(z, 0.85);
  cam.yaw -= e.movementX * s; cam.pitch = clamp(cam.pitch + e.movementY * s, -1.45, 1.45); WZ.sway.x += e.movementX * 0.0006; WZ.sway.y += e.movementY * 0.0006;
}, true);
function wzPickupNear() { let best = null, bd = 2.2; for (const p of WZ.pickups) { const d = p.pos.distanceTo(player.pos); if (d < bd) { bd = d; best = p; } } return best; }
function wzPickup() { const p = wzPickupNear(); if (!p) return; const S = WZ.wpn[WZ.slot], old = S.id; S.id = p.id; S.mag = p.mag; S.res = p.res; S.heat = 0; S.over = false; scene.remove(p.g); WZ.pickups.splice(WZ.pickups.indexOf(p), 1); wzDropWeapon(old, player.pos); wzSound('reload', 0.5); wzBuildPlayerModels(); }
// ---------------------------------------------------------------- hooks into the game
const _useThingWz = useThing;
useThing = function (it) {
  if (it.id === 'wzGate') { fade(1100, 'Through the Ring-Gate… a sky with a world wrapped around it.', () => { window.__game.teleport(WZ.spawn.x, WZ.spawn.z, WZ.spawn.y + 0.05); player.yaw = Math.PI; cam.yaw = 0; cam.pitch = 0.05; }); sfx('rune'); return; }
  if (it.id === 'wzHome') { fade(900, 'Back through the Ring-Gate, home to Valdrheim…', () => { const g = WZ.gate; window.__game.teleport(g.out.x, g.out.z, g.out.y + 0.05); player.yaw = g.yaw; cam.yaw = g.yaw + Math.PI; }); sfx('rune'); return; }
  if (it.id === 'wzAmmo') { for (const s of WZ.wpn) { s.res = WZ_WPN[s.id].res; s.heat = 0; s.over = false; } WZ.frag = 2 + (wzPerk('bandolier') ? 2 : 0); WZ.sticky = 2 + (wzPerk('bandolier') ? 1 : 0); wzSound('reload', 0.6); wzToast('Ammunition and grenades restocked.'); return; }
  if (it.id === 'wzArmory') { wzOpenUI('armour'); return; }
  if (it.id && it.id.startsWith('wzCharge')) { const k = ['batA', 'batB', 'batC'][+it.id.slice(8)], S = WZ.sites[k]; if (!S.alive) { wzToast('Nothing left here but slag.'); return; } if (S.planted > 0) { wzToast('Charge set. Get clear!'); return; } S.planted = 5; wzSound('beep', 0.8); wzToast('Breaching charge planted. Five seconds. Get clear!'); return; }
  return _useThingWz(it);
};
// inside the Arc only its own messages show: Valdrheim's invasion news would make no sense here
const _toastWz = toast; let _wzToastOK = false;
toast = function (msg) { if (WZ.on && !_wzToastOK) return; return _toastWz(msg); };
function wzToast(msg) { _wzToastOK = true; try { toast(msg); } finally { _wzToastOK = false; } }
const _comboHitWz = comboHit; comboHit = function (...a) { if (WZ.on) return; return _comboHitWz(...a); };
const _attackWz = attack; attack = function (k) { if (WZ.on) return; return _attackWz(k); };
const _combatMoveWz = combatMove;
combatMove = function () {
  if (!WZ.on) return _combatMoveWz();
  if (WZ.ui || WZ.dead) return { x: 0, z: 0, speed: 0 };
  const E = WZ.prof.equip.parts.chest, cls = E === 'hunter' ? 1.12 : E === 'bastion' ? 0.92 : 1, run = KEYS.ShiftLeft || KEYS.ShiftRight;
  return { mul: cls * (run ? (wzPerk('marathon') ? 1.15 : 1.0) * (WZ.aim > 0.5 ? 0.6 : 1) : player.mode === 'crouch' ? 1.1 : WZ.aim > 0.5 ? 1.05 : 1.6) };
};
const _updatePlayerWz = updatePlayer;
updatePlayer = function (dt) { _updatePlayerWz(dt); if (WZ.on && player.ch) { player.ch.root.visible = false; player.ch.mesh.visible = false; } };
const _updateCameraWz = updateCamera;
const _wcf = new THREE.Vector3(), _cr = new THREE.Vector3(), _cp = new THREE.Vector3(), _cq = new THREE.Vector3();
updateCamera = function (dt) {
  if (!WZ.on) return _updateCameraWz(dt);
  const W = wzCurW(), crouch = player.mode === 'crouch', E = WZ.prof.equip.parts.chest;
  const eye = (crouch ? 1.12 : 1.64) * (E === 'bastion' ? 1.1 : 1);
  WZ.aim += ((WZ.aimHeld && !WZ.dead && WZ.reloadT <= 0 && W.kind !== 'melee' ? 1 : 0) - WZ.aim) * Math.min(1, dt * 12);
  const zoom = 1 + (((W.zoom2 && WZ.zoomLvl) ? W.zoom2 : W.zoom) - 1) * WZ.aim; WZ.zoomNow = zoom;
  const fov = 70 / zoom; if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix(); }
  _wcf.set(-Math.sin(cam.yaw) * Math.cos(cam.pitch), -Math.sin(cam.pitch), -Math.cos(cam.yaw) * Math.cos(cam.pitch));
  if (WZ.ui) { const R = WZ.rig, f = _cr.set(Math.sin(WZ.yaw), 0, Math.cos(WZ.yaw)); camera.position.set(player.pos.x, player.visY + 1.25, player.pos.z).addScaledVector(f, 3.4).add(_cp.set(f.z, 0, -f.x).multiplyScalar(-0.9)); camera.lookAt(player.pos.x - f.z * 0.6, player.visY + 1.05, player.pos.z + f.x * 0.6); if (camera.fov !== 45) { camera.fov = 45; camera.updateProjectionMatrix(); } return; }
  if (WZ.dead) { const a = WZ.deadT * 0.3; camera.position.set(player.pos.x + Math.sin(a) * 6, player.visY + 3.5, player.pos.z + Math.cos(a) * 6); camera.lookAt(player.pos.x, player.visY + 0.5, player.pos.z); return; }
  const hs = Math.hypot(player.vel.x, player.vel.z); WZ.bob += hs * dt * 1.7; const bob = player.onGround ? Math.sin(WZ.bob * 2) * 0.03 * clamp(hs / 6, 0, 1) * (1 - WZ.aim * 0.8) : 0;
  if (WZ.view === 'first') { camera.position.set(player.pos.x, player.visY + eye + bob, player.pos.z); camera.lookAt(_cp.copy(camera.position).add(_wcf)); }
  else {
    _cr.set(-_wcf.z, 0, _wcf.x).normalize(); const sh = lerp(0.88, 0.62, WZ.aim) * (E === 'bastion' ? 1.15 : 1), dist = lerp(3.3, 1.5, WZ.aim) * (E === 'bastion' ? 1.12 : 1);
    _cq.set(player.pos.x, player.visY + eye + 0.22 + bob, player.pos.z).addScaledVector(_cr, sh);
    let d = dist; for (let s = 0.3; s <= dist; s += 0.2) { const x = _cq.x - _wcf.x * s, y = _cq.y - _wcf.y * s, z = _cq.z - _wcf.z * s; if (pointBlocked(x, y, z)) { d = Math.max(0.35, s - 0.25); break; } }
    WZ.camD = d < (WZ.camD || d) ? d : lerp(WZ.camD || d, d, Math.min(1, dt * 4)); camera.position.copy(_cq).addScaledVector(_wcf, -WZ.camD); camera.lookAt(_cp.copy(camera.position).add(_wcf));
  }
};
// ---------------------------------------------------------------- entering and leaving
function wzEnter() {
  WZ.on = true; if (!WZ.prof) WZ.prof = wzLoad(); WZ.diff = WZ.prof.diff; WZ.view = WZ.prof.view || 'third';
  WZ.saved = { hour: ENV.hour, weather: ENV.weather, fov: camera.fov, force: typeof SONIC !== 'undefined' ? SONIC.forceCombat : undefined };
  wzHud.show(true); setWeather('clear', true); if (WZ.sky) WZ.sky.visible = true; for (const S of WZ.ships) S.g.visible = true; if (WZ.search) WZ.search.intensity = 400;
  wzSoundInit(); wzBed(true); wzLoadYuka(); wzStats(); wzLoadout(true); WZ.hp = WZ.maxHp; WZ.sh = WZ.maxSh; WZ.dead = false;
  if (!WZ.populated) { WZ.populated = true; wzSpawnAllies(); }
  if (!WZ.m && !WZ.ff) { const P = WZ.prof; if (P.mis < WZ_MISSIONS.length) setTimeout(() => { if (WZ.on && !WZ.m && !WZ.ff) wzStartMission(P.mis); }, 600); else wzHud.title('THE ARC OF AURVANGR', 'The war goes on', 'Tab: War Room · Firefight and mission replays'); }
  WZ.checkpoint = WZ.checkpoint || WZ.spawn;
  if (!WZ.prof.seenHelp) { WZ.prof.seenHelp = true; setTimeout(() => { if (WZ.on) { const h = wzHud.q('.help'); h.hidden = false; setTimeout(() => (h.hidden = true), 9000); } }, 4000); }
}
function wzExit() {
  WZ.on = false; wzHud.show(false); WZ.ui = null; if (WZ.sky) WZ.sky.visible = false; for (const S of WZ.ships) S.g.visible = false; if (WZ.search) WZ.search.intensity = 0;
  if (WZ.vm) WZ.vm.visible = false; if (WZ.rig) WZ.rig.root.visible = false; player.ch.root.visible = true; player.ch.mesh.visible = true;
  camera.fov = WZ.saved ? WZ.saved.fov : 60; camera.updateProjectionMatrix(); if (WZ.saved) { ENV.hour = WZ.saved.hour; setWeather(WZ.saved.weather, true); if (typeof SONIC !== 'undefined') SONIC.forceCombat = WZ.saved.force; }
  wzBed(false); WZ.trig = false; WZ.aimHeld = false; wzSave();
  if (WZ.dead) { WZ.dead = false; wzHud.respawn(); }
}
// ---------------------------------------------------------------- the per-frame update
function wzPlayerUpdate(dt) {
  const P = WZ.prof, A = WZ.abil, W = wzCurW(), S = WZ.wpn[WZ.slot];
  if (WZ.dead) { WZ.deadT += dt; if (WZ.deadT > 5) { if (WZ.ff) { WZ.ff.lives--; if (WZ.ff.lives < 0) { wzHud.title('FIREFIGHT OVER', 'You held for ' + (WZ.ff.wave - 1) + ' waves', 'Best: wave ' + P.ffBest); WZ.ff = null; for (const u of WZ.foes.slice()) if (u.mi === -2) u.remove(); } } wzRespawn(); } return; }
  // shields and health
  WZ.shT += dt; const delay = (wzPerk('quickcharge') ? 2.6 : 4) - (P.equip.parts.chest === 'legion' || P.equip.parts.chest === 'aegis' || P.equip.parts.chest === 'sovereign' ? 0.5 : 0);
  if (WZ.shT > delay && WZ.sh < WZ.maxSh) { if (!WZ.rechargeOn) { WZ.rechargeOn = true; wzSound('recharge', 0.4); } WZ.sh = Math.min(WZ.maxSh, WZ.sh + WZ.maxSh * 0.5 * dt); }
  if (WZ.shT > 7 && WZ.hp < WZ.maxHp) WZ.hp = Math.min(WZ.maxHp, WZ.hp + 12 * dt);
  if (WZ.sh <= 0) { WZ.lowT = (WZ.lowT || 0) - dt; if (WZ.lowT <= 0) { WZ.lowT = 0.5; wzSound('shieldLow', 0.25); } }
  A.os = Math.max(0, A.os - dt * 4); A.camo = Math.max(0, A.camo - dt); A.cd = Math.max(0, A.cd - dt);
  if (WZ.barrier) { WZ.barrier.t -= dt; WZ.barrier.m.material.uniforms.uT.value = WZ.t; WZ.barrier.m.material.uniforms.uA.value = Math.min(0.8, WZ.barrier.t); if (WZ.barrier.t <= 0) { scene.remove(WZ.barrier.m); WZ.barrier = null; } }
  // jetpack
  const jet = P.equip.ability === 'jetpack' && WZ.jetHeld && !player.onGround && A.fuel > 0 && player.air > 0.12;
  if (jet) { player.vy = Math.min(player.vy + 34 * dt, 6.5); A.fuel = Math.max(0, A.fuel - dt / ((P.equip.parts.chest === 'hunter' || P.equip.parts.chest === 'crimson' ? 1.25 : 1) * (wzPerk('marathon') ? 1.4 : 1) * 2.6)); WZ.jetSnd = (WZ.jetSnd || 0) - dt; if (WZ.jetSnd <= 0) { WZ.jetSnd = 0.25; wzSound('jet', 0.25, 1.2); } for (let k = 0; k < 2; k++) wzEmit('add', _ra.set(player.pos.x + rr(-0.15, 0.15), player.pos.y + 0.9, player.pos.z + rr(-0.15, 0.15)), _rb.set(rr(-0.5, 0.5), -6, rr(-0.5, 0.5)), 0.25, 0.25, [0.8, 1.6, 3.4], { drag: 2 }); }
  else if (player.onGround) A.fuel = Math.min(1, A.fuel + dt * 0.4);
  WZ.jetOn = jet;
  // weapon timers
  WZ.fireT = Math.max(0, WZ.fireT - dt); WZ.swapT = Math.max(0, WZ.swapT - dt); WZ.meleeT = Math.max(0, WZ.meleeT - dt); WZ.bloom = Math.max(0, WZ.bloom - dt * 2.5); WZ.kick = Math.max(0, WZ.kick - dt * 9); WZ.throwT = Math.max(0, (WZ.throwT || 0) - dt);
  if (WZ.reloadT > 0) { WZ.reloadT -= dt; if (WZ.reloadT <= 0) { WZ.reloadT = 0; wzFinishReload(); } }
  if (W.heat) { if (WZ.t - WZ.lastShotAt > 0.25) S.heat = Math.max(0, S.heat - dt * 38); if (S.over && S.heat < 30) S.over = false; if (S.over && rand() < 0.4) wzEmit('smoke', wzMuzzleWorld(_ra), _rb.set(0, 1, 0), 0.8, 0.12, [0.85, 0.85, 0.9], { grow: 3 }); }
  if (WZ.burst > 0) { WZ.burstT -= dt; if (WZ.burstT <= 0) { if (S.mag > 0) { wzFireOne(S, W); WZ.burst--; WZ.burstT = 60 / W.rpm; if (!WZ.burst) WZ.fireT = W.burstGap; } else WZ.burst = 0; } }
  if (WZ.trig && !WZ.ui) wzFire();
  if (S.mag <= 0 && !W.heat && W.kind !== 'melee' && WZ.reloadT <= 0 && S.res > 0 && WZ.fireT <= 0 && !WZ.burst) wzReload();
  // are we aiming at a Vharr?
  wzAimRay(_fo, _fd); let over = false; for (const u of WZ.foes) { if (u.dead) continue; if (wzRayUnit(_fo, _fd, u, W.range || 120)) { over = true; break; } } WZ.overFoe = over;
  // pickups and prompts
  const pk = wzPickupNear(); if (pk) { const same = WZ.wpn.find((s) => s.id === pk.id); if (same && WZ_WPN[pk.id].res) { same.res = Math.min(WZ_WPN[pk.id].res, same.res + pk.res + pk.mag); scene.remove(pk.g); WZ.pickups.splice(WZ.pickups.indexOf(pk), 1); wzSound('reload', 0.4); } }
  wzHud.q('.pr').textContent = pk && !WZ.wpn.find((s) => s.id === pk.id) ? `E · Swap ${W.name} for ${WZ_WPN[pk.id].name}` : '';
  // my body, shown in third person
  WZ.yaw = cam.yaw + Math.PI; player.yaw = WZ.yaw; const R = WZ.rig;
  if (R) { R.root.position.set(player.pos.x, player.visY, player.pos.z); R.root.rotation.y = WZ.yaw; R.root.visible = WZ.view === 'third' || !!WZ.ui;
    wzAnim(R, dt, { vx: player.vel.x, vz: player.vel.z, yaw: WZ.yaw, pitch: cam.pitch * 0.9, crouch: player.mode === 'crouch', air: !player.onGround && player.air > 0.2, kick: WZ.kick, swing: WZ.meleeT > 0 ? 1 - WZ.meleeT / 0.6 : 0, jet: WZ.jetOn });
    if (P.equip.fx !== 'none' && rand() < 0.4) { const fxc = { lightning: [1, 1.8, 3.4], embers: [3, 1.2, 0.3], ravens: [0.15, 0.15, 0.2] }[P.equip.fx]; wzEmit(P.equip.fx === 'ravens' ? 'smoke' : 'add', _ra.set(player.pos.x + rr(-0.4, 0.4), player.visY + rr(0.3, 1.9), player.pos.z + rr(-0.4, 0.4)), _rb.set(rr(-0.3, 0.3), rr(0.4, 1.4), rr(-0.3, 0.3)), rr(0.5, 1), P.equip.fx === 'ravens' ? 0.12 : 0.06, fxc, { drag: 1 }); } }
  // view model: sway, bob, recoil, reload dip
  const vm = WZ.vm; if (vm) { vm.visible = WZ.view === 'first' && !WZ.ui && !(W.scope && WZ.aim > 0.6);
    WZ.sway.multiplyScalar(Math.pow(0.0005, dt)); const hs = Math.hypot(player.vel.x, player.vel.z), b = WZ.bob, aimK = WZ.aim;
    const rel = WZ.reloadT > 0 ? Math.sin(Math.PI * (1 - WZ.reloadT / (WZ.reloadDur || 1))) : 0, sw = WZ.swapT > 0 ? WZ.swapT / 0.45 : 0, mel = WZ.meleeT > 0 ? Math.sin(Math.PI * (1 - WZ.meleeT / 0.6)) : 0, thr = WZ.throwT > 0 ? Math.sin(Math.PI * (1 - WZ.throwT / 0.35)) : 0;
    const sy = vm.userData.gun.userData.sightY || 0.1;
    vm.position.set(lerp(0.2, 0.07, aimK) - WZ.sway.x * 0.6 + Math.sin(b) * 0.012 * clamp(hs / 6, 0, 1) * (1 - aimK), lerp(-0.235, -0.29 - sy * 0.3, aimK) + WZ.sway.y * 0.5 - Math.abs(Math.cos(b)) * 0.01 * clamp(hs / 6, 0, 1) - rel * 0.12 - sw * 0.3 - thr * 0.15, lerp(-0.44, -0.42, aimK) + WZ.kick * 0.05 - mel * 0.25); vm.position.multiplyScalar(WZ.zoomNow || 1);
    vm.rotation.set(rel * 0.7 + WZ.kick * 0.08 + sw * 0.6 - mel * 0.3 + WZ.sway.y * 1.2, Math.PI + WZ.sway.x * 1.5 + mel * 0.5, rel * 0.4 - WZ.sway.x * 0.8);
    WZ.flash = Math.max(0, WZ.flash - dt * 10); }
}
const WZ_SUBS = [wzPlayerUpdate, wzUnitsUpdate, wzProjUpdate, wzNadeUpdate, wzShipsUpdate, wzAlliesUpdate, wzMortarsUpdate, wzMissionUpdate, wzRadioUpdate, wzAmbientUpdate];
function wzUpdate(dt) {
  if (!WZ.built) return;
  const here = inWarzone(player.pos.x, player.pos.z);
  if (here !== WZ.on) here ? wzEnter() : wzExit();
  if (WZ.gate) WZ.gate.disc.rotation.z -= dt * 1.2; if (WZ.home) WZ.home.disc.rotation.z -= dt * 1.2;
  if (!WZ.on) return;
  WZ.t += dt; ENV.hour = 15.4; if (ENV.weather !== 'clear') setWeather('clear', true);
  if (scene.fog) { scene.fog.color.setRGB(0.6, 0.66, 0.72); scene.fog.density = 0.0021; }
  if (WZ.ring) { WZ.sky.position.set(camera.position.x, 0, camera.position.z); WZ.ring.material.uniforms.uT.value = WZ.t; if (scene.fog) { WZ.ring.material.uniforms.uSky.value.copy(scene.fog.color); WZ.planet.material.uniforms.uSky.value.copy(scene.fog.color); } WZ.planet.material.uniforms.uSun.value.copy(ENV.sunDir || _ra.set(0.5, 0.6, 0.4)); }
  if (WZ.relay) { WZ.relay.rings.children.forEach((r, i) => { if (r.geometry.type === 'TorusGeometry') { r.rotation.z += dt * (0.4 + i * 0.3); r.position.y = 14 + i * 9 + Math.sin(WZ.t + i) * 0.4; } }); WZ.relay.beam.material.opacity = WZ.relay.owner === 'ally' ? 0.45 : 0.12 + (WZ.relay.cap || 0) * 0.3; }
  for (const f of WZ.flags || []) f.rotation.y = Math.sin(WZ.t * 1.3 + f.position.x) * 0.25;
  if (WZ.search) WZ.search.target.position.set(WZ.search.position.x + Math.sin(WZ.t * 0.3) * 40, WZ.search.position.y - 9, WZ.search.position.z - 50 + Math.cos(WZ.t * 0.21) * 20);
  if (typeof SONIC !== 'undefined') { const near = WZ.foes.some((u) => !u.dead && u.pos.distanceTo(player.pos) < 55); WZ.heat = lerp(WZ.heat, near ? 1 : 0, Math.min(1, dt)); SONIC.forceCombat = WZ.heat > 0.35 || (WZ.m && WZ.m.boss) ? (WZ.m && WZ.m.boss ? 1 : 0.8) : 0; }
  if (!WZ.ui) {
    for (const f of WZ_SUBS) f(dt);
  } else if (WZ.rig) { WZ.rig.root.visible = true; wzAnim(WZ.rig, dt, { vx: 0, vz: 0, yaw: WZ.yaw, pitch: 0, jet: false }); }
  wzFxUpdate(dt); WZ.cine = Math.max(0, WZ.cine - dt); wzHud.update(dt);
  if (player.pos.y < -20) { const s = WZ.checkpoint || WZ.spawn; window.__game.teleport(s.x, s.z, s.y + 0.05); }
  if (WZ.dirty) { WZ.dirty = false; WZ.saveT = (WZ.saveT || 0); if (WZ.t - WZ.saveT > 5) { WZ.saveT = WZ.t; wzSave(); } }
}
const _updHudWz = updateCombatHud;
updateCombatHud = function (dt) { try { wzUpdate(dt); } catch (e) { console.warn('Arc', e && e.stack); } _updHudWz(dt); };
setTimeout(() => { if (window.__game) window.__game._wz = () => ({ WZ, WZ_WPN, WZ_MISSIONS, WZ_MEDALS, WzUnit, wzStartMission, wzStartFirefight, wzFire, wzFireOne, wzThrow, wzAward, wzGain, wzOpenUI, wzCloseUI, wzUIClick, wzToggleView, wzLoadout, wzKill, wzDamage, wzHurt, wzSite, wzRayUnit, wzRayWorld, wzAimRay, inWarzone, wzSave, wzLoad, wzDefaultProf, wzRankName, wzExplode, wzRadio, wzAbility, wzSwap, wzReload, wzMelee, WZK, wzKitLoad }); }, 0);
