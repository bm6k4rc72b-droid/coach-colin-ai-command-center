// The two 1990 squads: jersey number, name, position, height in inches, weight in pounds, and who started. Facts from the public record (Pro-Football-Reference, Wikipedia).
// The last four figures are this game's own guesses at speed, power, hands and nerve, out of 99. No faces, team marks or league marks are used.
import { CARD } from './looks.js';   // speed, power and hands for the men on the team sheets
const P = s => s.trim().split('\n').map(l => { const [n, name, pos, ht, wt, sp, pw, hd, iq] = l.split(',').map(x => x.trim()), [f, i] = ht.split('-'); return { n: +n, name, last: name.split(' ').slice(1).join(' '), pos, ht: +f * 12 + +i, wt: +wt, sp: +sp, pw: +pw, hd: +hd, iq: +iq }; });
export const TEAMS = { sf: { key: 'sf', city: 'San Francisco', yr: '1990', rec: '14-2', ab: 'SF', col: '#a81c24', col2: '#b99a5b', home: 'The Point', coach: 'George Seifert', qb: 98, squad: P(`
16,Joe Montana,QB,6-2,200,74,58,60,99
8,Steve Young,QB,6-2,215,88,66,60,90
33,Roger Craig,RB,6-0,222,86,84,88,92
35,Dexter Carter,RB,5-9,170,95,58,74,70
44,Tom Rathman,FB,6-1,230,76,93,84,88
24,Harry Sydney,FB,6-0,217,78,82,70,78
80,Jerry Rice,WR,6-2,200,94,78,99,99
82,John Taylor,WR,6-1,185,93,74,93,90
85,Mike Wilson,WR,6-3,213,84,72,86,86
83,Ron Lewis,WR,5-11,185,90,60,76,68
84,Brent Jones,TE,6-4,230,80,82,92,88
81,Jamie Williams,TE,6-4,240,72,90,72,80
89,Wesley Walls,TE,6-5,240,76,80,80,68
77,Bubba Paris,LT,6-6,300,54,93,20,82
62,Guy McIntyre,LG,6-3,275,62,94,20,90
61,Jesse Sapolu,C,6-4,271,62,93,20,92
79,Harris Barton,RG,6-4,286,62,94,20,90
74,Steve Wallace,RT,6-4,285,60,95,20,86
78,Pierce Holt,DE,6-4,275,70,95,40,86
95,Michael Carter,NT,6-2,285,62,96,30,90
75,Kevin Fagan,DE,6-3,260,72,92,40,87
94,Charles Haley,OLB,6-5,252,86,95,50,94
54,Matt Millen,ILB,6-2,250,66,92,56,94
59,Keith DeLong,ILB,6-2,245,74,86,58,80
53,Bill Romanowski,OLB,6-4,245,80,90,64,88
26,Darryl Pollard,CB,5-11,187,88,70,68,80
29,Don Griffin,CB,6-0,176,92,68,82,88
31,Chet Brooks,SS,5-11,191,87,90,68,82
42,Ronnie Lott,FS,6-0,203,88,99,86,99
43,Dave Waymer,DB,6-1,195,84,78,82,86
25,Eric Davis,DB,5-11,185,92,72,76,72
6,Mike Cofer,K,6-1,195,60,40,40,78
9,Barry Helton,P,6-3,205,60,40,40,80`) },
den: { key: 'den', city: 'Denver', yr: '1990', rec: '5-11', ab: 'DEN', col: '#e8641b', col2: '#1d3f8c', home: 'The Mile', coach: 'Dan Reeves', qb: 94, squad: P(`
7,John Elway,QB,6-3,215,85,72,60,95
8,Gary Kubiak,QB,6-0,192,70,54,55,84
26,Bobby Humphrey,RB,6-1,201,91,82,74,84
23,Sammy Winder,RB,5-11,203,80,82,72,86
30,Steve Sewell,FB,6-3,210,84,74,86,84
32,Mel Bratton,FB,6-1,225,80,82,80,76
80,Mark Jackson,WR,5-9,180,94,62,87,86
82,Vance Johnson,WR,5-11,185,95,62,87,85
83,Mike Young,WR,6-1,187,86,62,86,82
84,Ricky Nattiel,WR,5-9,180,93,58,80,76
88,Clarence Kay,TE,6-2,237,72,90,76,82
89,Orson Mobley,TE,6-5,256,72,86,76,74
81,Shannon Sharpe,TE,6-2,228,86,76,84,72
60,Gerald Perry,LT,6-6,290,58,90,20,78
67,Doug Widell,LG,6-4,289,58,87,20,74
72,Keith Kartz,C,6-4,270,58,87,20,82
66,Jim Juriga,RG,6-6,269,58,86,20,78
76,Ken Lanier,RT,6-3,281,58,90,20,86
91,Warren Powers,DE,6-6,287,66,89,36,76
71,Greg Kragen,NT,6-3,263,66,91,36,88
90,Ron Holmes,DE,6-4,261,70,90,40,82
73,Simon Fletcher,OLB,6-5,240,84,91,50,90
77,Karl Mecklenburg,ILB,6-3,240,80,93,62,95
51,Marc Munford,ILB,6-2,231,74,84,56,80
56,Michael Brooks,OLB,6-1,236,80,92,54,85
48,Randy Robbins,CB,6-2,189,85,72,74,82
24,Wymon Henderson,CB,5-10,190,90,68,76,80
49,Dennis Smith,SS,6-3,200,86,96,76,93
27,Steve Atwater,FS,6-3,218,87,99,74,90
22,Alton Montgomery,DB,6-0,205,88,80,72,68
25,Kip Corrington,DB,6-0,175,85,66,74,78
9,David Treadwell,K,6-1,180,60,38,40,86
2,Mike Horan,P,5-11,192,60,38,40,90`) } };
for (const t of Object.values(TEAMS)) for (const p of t.squad) { p.team = t.key; const c = CARD[t.key][p.n]; if (c) { p.sp = c[0]; p.pw = c[1]; if (/WR|TE|RB|FB/.test(p.pos)) p.hd = c[3]; } p.build = p.wt >= 256 ? 'line' : p.wt >= 212 ? 'power' : 'skill'; p.vmax = lerpv(6.4, 10.1, (p.sp - 50) / 49); p.acc = lerpv(5.6, 9.4, (p.sp - 50) / 49); }   // yards a second: linemen near 15 mph, the quickest a little over 20
function lerpv(a, b, t) { return a + (b - a) * Math.min(1, Math.max(0, t)); }
// What each side wears, light or dark. Colours and stripes as worn in 1990. The helmet marks are this game's own: a cracked fault line, and three peaks.
//          jersey    number    trim      sleeveA   sleeveB   pants     legA      legB      helmet    ridgeA    ridgeB    cage      sock      sockband  mark
export const KITS = { sfD: ['#a3141f', '#f4f0e8', '#a3141f', '#f4f0e8', '#a3141f', '#b0904e', '#a3141f', '#f4f0e8', '#b3924c', '#a3141f', '#f4f0e8', '#8f9294', '#a3141f', '#f4f0e8', 1], sfL: ['#f1efe9', '#a3141f', '#f1efe9', '#a3141f', '#f1efe9', '#b0904e', '#a3141f', '#f4f0e8', '#b3924c', '#a3141f', '#f4f0e8', '#8f9294', '#a3141f', '#f4f0e8', 1],
  denD: ['#e2560e', '#f4f1ea', '#16357e', '#16357e', '#f4f1ea', '#f1efe9', '#e2560e', '#16357e', '#173f98', '#e2560e', '#f4f1ea', '#d9dadb', '#e2560e', '#16357e', 2], denL: ['#f1efe9', '#e2560e', '#16357e', '#e2560e', '#16357e', '#f1efe9', '#e2560e', '#16357e', '#173f98', '#e2560e', '#f4f1ea', '#d9dadb', '#e2560e', '#16357e', 2], ref: ['#f3f3f0', '#111111', '#111111', '#111111', '#f3f3f0', '#eceae4', '#111111', '#111111', '#f3f3f0', '#111111', '#111111', '#111111', '#111111', '#f3f3f0', 9] };
const by = (t, n) => TEAMS[t].squad.find(p => p.n === n);
export const DEPTH = { sf: { QB: 16, HB: 33, FB: 44, X: 80, Z: 82, SL: 85, TE: 84, T2: 81, LT: 77, LG: 62, C: 61, RG: 79, RT: 74, LE: 78, NT: 95, RE: 75, LO: 94, LI: 54, RI: 59, RO: 53, LC: 26, RC: 29, SS: 31, FS: 42, NB: 43, DB: 25, K: 6, P: 9, QB2: 8, HB2: 35 }, den: { QB: 7, HB: 26, FB: 30, X: 80, Z: 82, SL: 83, TE: 88, T2: 89, LT: 60, LG: 67, C: 72, RG: 66, RT: 76, LE: 91, NT: 71, RE: 90, LO: 73, LI: 77, RI: 51, RO: 56, LC: 48, RC: 24, SS: 49, FS: 27, NB: 22, DB: 25, K: 9, P: 2, QB2: 8, HB2: 23 } };
export const who = (t, slot) => by(t, DEPTH[t][slot]);
