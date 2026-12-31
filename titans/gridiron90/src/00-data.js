// Gridiron '90 data. Names, numbers and positions are the 1990 regular-season rosters.
// Sources: Football Database 1990 roster pages, cross-checked against Pro-Football-Reference 1990 starters.
// Ratings are game attributes derived from the 1990 role and production, not official NFL ratings.
const YD = 0.9144, FIELD_W = 53.333 * YD, HALF_W = FIELD_W / 2, EZ = 10 * YD, GOAL = 50 * YD;
const TEAMS = {
  sf: {
    id: 'sf', city: 'San Francisco', name: '49ers', abbr: 'SF', coach: 'George Seifert', record: '14-2',
    home: 'Candlestick Park',
    colors: { pri: '#AA0000', sec: '#B3995D', helm: '#C5A572', num: '#F4F1EA', road: '#F4F1EA', roadNum: '#AA0000', pants: '#C6B48A', sock: '#AA0000' }
  },
  den: {
    id: 'den', city: 'Denver', name: 'Broncos', abbr: 'DEN', coach: 'Dan Reeves', record: '5-11',
    home: 'Mile High Stadium',
    colors: { pri: '#FB4F14', sec: '#002244', helm: '#0A3161', num: '#F4F1EA', road: '#F4F1EA', roadNum: '#FB4F14', pants: '#F2F2F2', sock: '#0A3161' }
  }
};
// pos, number, name, spd, acc, str, agi, awr, thp/catch/block/tackle/cover as relevant packed into r[]
// r = [spd, acc, agi, str, awr, skill] skill is throw for QB, catch for skill, block for OL, tackle for front, cover for DB
const ROSTER = {
  sf: [
    ['QB', 16, 'Joe Montana', 62, 70, 68, 60, 99, 97],
    ['QB', 8, 'Steve Young', 86, 88, 74, 82, 84, 88],
    ['RB', 33, 'Roger Craig', 84, 82, 86, 80, 90, 84],
    ['RB', 35, 'Dexter Carter', 92, 90, 94, 70, 74, 78],
    ['RB', 23, 'Spencer Tillman', 86, 84, 84, 74, 76, 76],
    ['RB', 24, 'Harry Sydney', 74, 72, 70, 82, 80, 74],
    ['FB', 44, 'Tom Rathman', 72, 70, 68, 90, 90, 86],
    ['FB', 30, 'Keith Henderson', 76, 74, 72, 84, 70, 72],
    ['WR', 80, 'Jerry Rice', 94, 93, 92, 78, 98, 99],
    ['WR', 82, 'John Taylor', 93, 92, 90, 72, 90, 92],
    ['WR', 88, 'Mike Sherrard', 88, 86, 84, 74, 78, 80],
    ['WR', 85, 'Mike Wilson', 82, 80, 78, 76, 80, 78],
    ['WR', 83, 'Ron Lewis', 84, 82, 80, 70, 70, 72],
    ['TE', 84, 'Brent Jones', 78, 76, 74, 82, 90, 90],
    ['TE', 81, 'Jamie Williams', 70, 68, 66, 84, 78, 76],
    ['TE', 89, 'Wesley Walls', 74, 72, 70, 82, 74, 74],
    ['OT', 77, 'Bubba Paris', 52, 50, 48, 92, 86, 88],
    ['OT', 74, 'Steve Wallace', 58, 56, 54, 88, 86, 88],
    ['OT', 79, 'Harris Barton', 56, 54, 52, 90, 88, 90],
    ['OT', 72, 'Frank Pollack', 54, 52, 50, 86, 72, 74],
    ['OT', 63, 'Ricky Siglar', 52, 50, 48, 88, 70, 72],
    ['OG', 62, 'Guy McIntyre', 54, 52, 50, 94, 92, 93],
    ['C', 61, 'Jesse Sapolu', 52, 50, 48, 90, 90, 90],
    ['C', 60, 'Chuck Thomas', 50, 48, 46, 88, 78, 78],
    ['DE', 94, 'Charles Haley', 86, 88, 84, 86, 94, 96],
    ['DE', 78, 'Pierce Holt', 68, 70, 64, 90, 86, 84],
    ['DE', 75, 'Kevin Fagan', 70, 72, 66, 86, 86, 86],
    ['DE', 96, 'Dennis Brown', 72, 70, 66, 84, 72, 72],
    ['DE', 91, 'Larry Roberts', 70, 68, 64, 84, 74, 74],
    ['DE', 57, 'Martin Harrison', 66, 64, 60, 86, 66, 66],
    ['DT', 95, 'Michael Carter', 58, 56, 52, 92, 86, 84],
    ['DT', 64, 'Jim Burt', 54, 52, 48, 90, 82, 80],
    ['DT', 67, 'Pete Kugler', 56, 54, 50, 86, 76, 74],
    ['DT', 76, 'Fred Smerlas', 50, 48, 44, 90, 84, 80],
    ['LB', 53, 'Bill Romanowski', 78, 76, 74, 86, 88, 86],
    ['LB', 54, 'Matt Millen', 64, 62, 58, 90, 88, 84],
    ['LB', 59, 'Keith DeLong', 74, 72, 70, 84, 82, 82],
    ['LB', 58, 'Keena Turner', 80, 78, 76, 78, 86, 82],
    ['LB', 50, 'LeRoy Etienne', 74, 72, 70, 82, 72, 72],
    ['LB', 55, 'Jim Fahnhorst', 68, 66, 62, 82, 74, 72],
    ['LB', 99, 'Michael Walter', 70, 68, 64, 84, 80, 78],
    ['CB', 26, 'Darryl Pollard', 88, 86, 86, 70, 84, 84],
    ['CB', 29, 'Don Griffin', 90, 88, 88, 68, 86, 86],
    ['CB', 21, 'Eric Wright', 84, 82, 82, 70, 86, 82],
    ['CB', 25, 'Eric Davis', 90, 88, 86, 68, 74, 76],
    ['CB', 45, 'Kevin Lewis', 86, 84, 84, 66, 70, 72],
    ['S', 42, 'Ronnie Lott', 84, 82, 80, 88, 98, 94],
    ['S', 31, 'Chet Brooks', 82, 80, 78, 80, 80, 80],
    ['S', 43, 'Dave Waymer', 80, 78, 76, 78, 84, 82],
    ['S', 40, 'Johnnie Jackson', 82, 80, 78, 78, 76, 76],
    ['S', 38, 'Greg Cox', 76, 74, 72, 80, 72, 72],
    ['S', 28, 'Bruce Plummer', 80, 78, 76, 74, 66, 66],
    ['K', 6, 'Mike Cofer', 60, 58, 56, 70, 84, 86],
    ['P', 9, 'Barry Helton', 62, 60, 58, 68, 80, 80]
  ],
  den: [
    ['QB', 7, 'John Elway', 78, 80, 76, 82, 94, 98],
    ['QB', 8, 'Gary Kubiak', 58, 56, 54, 60, 78, 74],
    ['RB', 26, 'Bobby Humphrey', 90, 90, 88, 80, 86, 88],
    ['RB', 32, 'Melvin Bratton', 78, 76, 74, 82, 76, 76],
    ['RB', 31, 'Kerry Porter', 84, 82, 80, 78, 74, 74],
    ['RB', 35, 'Blake Ezor', 86, 84, 82, 74, 70, 72],
    ['RB', 23, 'Sammy Winder', 76, 74, 72, 80, 80, 76],
    ['FB', 30, 'Steve Sewell', 78, 76, 74, 82, 82, 80],
    ['WR', 80, 'Mark Jackson', 86, 84, 82, 76, 86, 86],
    ['WR', 82, 'Vance Johnson', 90, 88, 86, 74, 86, 86],
    ['WR', 84, 'Ricky Nattiel', 91, 90, 88, 72, 80, 82],
    ['WR', 83, 'Mike Young', 84, 82, 80, 74, 76, 76],
    ['WR', 85, 'Tim Stallworth', 84, 82, 80, 70, 64, 66],
    ['TE', 88, 'Clarence Kay', 70, 68, 64, 86, 82, 78],
    ['TE', 89, 'Orson Mobley', 68, 66, 62, 86, 78, 74],
    ['TE', 81, 'Shannon Sharpe', 82, 80, 80, 76, 78, 80],
    ['TE', 93, 'Ronnie Haliburton', 72, 70, 68, 80, 68, 68],
    ['TE', 86, 'Chris Verhulst', 70, 68, 64, 80, 70, 70],
    ['OT', 60, 'Gerald Perry', 54, 52, 50, 90, 84, 84],
    ['OT', 76, 'Ken Lanier', 52, 50, 48, 90, 86, 86],
    ['OT', 69, 'Darrell Hamilton', 54, 52, 50, 86, 78, 78],
    ['OT', 66, 'Jim Juriga', 52, 50, 48, 88, 80, 80],
    ['OG', 67, 'Doug Widell', 52, 50, 48, 90, 84, 84],
    ['OG', 62, 'Jeff Davidson', 54, 52, 50, 86, 74, 74],
    ['OG', 63, 'Sean Farrell', 50, 48, 46, 86, 78, 76],
    ['OG', 64, 'Scott Beavers', 52, 50, 48, 84, 66, 66],
    ['C', 72, 'Keith Kartz', 50, 48, 46, 88, 84, 84],
    ['C', 79, 'Dave Widell', 50, 48, 46, 86, 76, 76],
    ['DE', 73, 'Simon Fletcher', 80, 82, 76, 84, 90, 92],
    ['DE', 91, 'Warren Powers', 72, 70, 66, 86, 80, 80],
    ['DE', 90, 'Ron Holmes', 70, 68, 64, 86, 82, 80],
    ['DE', 94, 'Jim Szymanski', 70, 68, 64, 84, 74, 74],
    ['DE', 61, 'Andre Townsend', 68, 66, 62, 86, 78, 76],
    ['DE', 96, 'Jake McCullough', 70, 68, 64, 82, 68, 68],
    ['DT', 71, 'Greg Kragen', 58, 56, 52, 90, 86, 84],
    ['DT', 99, 'David Galloway', 56, 54, 50, 88, 76, 74],
    ['LB', 77, 'Karl Mecklenburg', 74, 72, 70, 88, 94, 90],
    ['LB', 56, 'Michael Brooks', 76, 74, 72, 84, 84, 82],
    ['LB', 51, 'Marc Munford', 74, 72, 70, 82, 80, 78],
    ['LB', 59, 'Tim Lucas', 72, 70, 68, 82, 76, 76],
    ['LB', 55, 'Rick Dennison', 66, 64, 60, 82, 80, 76],
    ['LB', 57, 'Ty Allert', 70, 68, 64, 80, 72, 70],
    ['LB', 58, 'Scott Curtis', 72, 70, 66, 80, 72, 70],
    ['LB', 52, 'Jeff Mills', 74, 72, 70, 78, 66, 66],
    ['LB', 53, 'Anthony Thompson', 72, 70, 66, 80, 70, 70],
    ['LB', 95, 'Jeroy Robinson', 74, 72, 68, 78, 66, 66],
    ['CB', 48, 'Randy Robbins', 86, 84, 84, 72, 82, 80],
    ['CB', 24, 'Wymon Henderson', 86, 84, 82, 70, 82, 82],
    ['CB', 28, 'Elliot Smith', 88, 86, 84, 68, 74, 74],
    ['CB', 20, 'Kevin Clark', 84, 82, 80, 68, 70, 70],
    ['CB', 21, 'Le-Lo Lang', 88, 86, 86, 66, 68, 70],
    ['S', 27, 'Steve Atwater', 86, 84, 80, 92, 90, 92],
    ['S', 49, 'Dennis Smith', 82, 80, 78, 86, 92, 90],
    ['S', 34, 'Tyrone Braxton', 84, 82, 80, 76, 76, 76],
    ['S', 22, 'Alton Montgomery', 84, 82, 80, 76, 74, 74],
    ['S', 25, 'Kip Corrington', 82, 80, 78, 74, 74, 74],
    ['S', 38, 'Bruce Plummer', 80, 78, 76, 74, 66, 66],
    ['K', 9, 'David Treadwell', 58, 56, 54, 68, 86, 88],
    ['P', 2, 'Mike Horan', 60, 58, 56, 66, 84, 84]
  ]
};
const STARTERS = {
  sf: { QB: 16, RB: 33, FB: 44, WR: [80, 82], TE: 84, OL: [77, 62, 61, 79, 74], DL: [78, 95, 75], LB: [94, 54, 59, 53], DB: [26, 29, 31, 42], K: 6, P: 9 },
  den: { QB: 7, RB: 26, FB: 30, WR: [80, 82], TE: 88, OL: [60, 67, 72, 66, 76], DL: [91, 71, 90], LB: [73, 77, 51, 56], DB: [48, 24, 49, 27], K: 9, P: 2 }
};
function playerOf(team, num) { return ROSTER[team].find(p => p[1] === num); }
function ratingLine(p) { return p[3]; }

const OFF_PLAYS = [
  { id: 'dive', name: 'HB Dive', form: 'I-Form', kind: 'run', hole: 0, drop: 0 },
  { id: 'toss', name: 'Toss Sweep', form: 'I-Form', kind: 'run', hole: 1, drop: 0 },
  { id: 'counter', name: 'FB Counter', form: 'I-Form', kind: 'run', hole: -1, drop: 0 },
  { id: 'slants', name: 'Quick Slants', form: 'Shotgun', kind: 'pass', drop: 3, routes: ['slant', 'slant', 'flat', 'hitch'] },
  { id: 'verts', name: 'Four Verticals', form: 'Shotgun', kind: 'pass', drop: 5, routes: ['go', 'go', 'seam', 'go'] },
  { id: 'curl', name: 'Curl Flat', form: 'I-Form', kind: 'pass', drop: 5, routes: ['curl', 'flat', 'out', 'curl'] },
  { id: 'post', name: 'Post Corner', form: 'Shotgun', kind: 'pass', drop: 7, routes: ['post', 'corner', 'drag', 'seam'] },
  { id: 'pa', name: 'Play Action Boot', form: 'I-Form', kind: 'pass', drop: 5, pa: 1, routes: ['corner', 'flat', 'drag', 'out'] }
];
const DEF_PLAYS = [
  { id: 'c3', name: 'Cover 3', form: '4-3', cover: 3, blitz: 0 },
  { id: 'c2', name: 'Cover 2', form: '4-3', cover: 2, blitz: 0 },
  { id: 'nick', name: 'Nickel Zone', form: 'Nickel', cover: 3, blitz: 0 },
  { id: 'blz', name: 'Zone Blitz', form: '4-3', cover: 2, blitz: 1 },
  { id: 'man', name: 'Man Press', form: 'Nickel', cover: 1, blitz: 0 },
  { id: 'gl', name: 'Goal Line', form: 'Goal Line', cover: 1, blitz: 1 }
];
const KICK_PLAYS = [
  { id: 'ko', name: 'Kickoff', kind: 'kickoff' },
  { id: 'punt', name: 'Punt', kind: 'punt' },
  { id: 'fg', name: 'Field Goal', kind: 'fg' },
  { id: 'pat', name: 'Extra Point', kind: 'pat' }
];
