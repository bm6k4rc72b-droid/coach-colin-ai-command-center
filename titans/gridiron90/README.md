# Gridiron '90

A personal browser football exhibition: the 1990 San Francisco 49ers and the 1990 Denver Broncos. The sim follows a Madden-style down-and-distance game. The hits are arcade-sized, closer to early-2000s NFL Blitz, and a big tackle hands the ball carrier to Jolt Physics.

This build is a playable vertical slice. It is not a full season mode.

## Play

```
cd titans
npm install
node build.mjs gridiron90
```

Open `titans/gridiron90/gridiron90.html` in Chrome. The published copy is meant to live at `/gridiron90/` on the same GitHub Pages site as Ombra, once this branch is on `main`.

## What works

- Title, team select, opening kickoff, play-call sheet, snap, clock and quarters.
- 11-on-11. You call the play when your team has the ball, and the defensive call when it does not.
- Passing with receiver keys 1–5, running, juke, dive, and switching the defender with Tab.
- Keyboard and a standard gamepad.
- Downs, first downs, turnover on downs, touchdowns, safeties, and a kickoff after a score.
- Position roles: quarterback drop, line pass-set, receivers on routes, backs on the hole, defensive line rush, linebackers filling, defensive backs in man or zone.
- Jolt ragdoll on a big hit, slow-motion beat, camera shake, crowd swell.
- Candlestick Park and Mile High Stadium, 1990 uniform colors, instanced crowd, ACES tone mapping, bloom and a replay depth-of-field pass when the browser can run them.
- Procedural stadium audio: crowd bed, whistle, pad hit, kick.

## What is stubbed

- Extra point after a touchdown is automatic.
- Punts, field goals and penalties are on the play list in data, but the slice does not yet call a full kicking down or flag a hold.
- Motion is a procedural stance and run cycle, not the Ombra motion-matching database. Football-specific mocap is the next animation pass.
- The shared titans renderer is not included. That renderer turns tone mapping off, and this game needs ACES, bloom and glossy helmets.
- Logos are painted marks (SF, DEN, the Broncos orange D colors), not official logo files.
- Quarters default to 5:00 so a sitting can finish. The clock runs while the ball is live.

## Rosters

Every name and number in `src/00-data.js` was checked against the 1990 roster pages on [Football Database](https://www.footballdb.com/teams/nfl/san-francisco-49ers/roster/1990) and [Football Database, Denver](https://www.footballdb.com/teams/nfl/denver-broncos/roster/1990), then compared with the 1990 starter tables on Pro-Football-Reference.

Records and coaches come from Pro-Football-Reference: San Francisco 14-2, George Seifert; Denver 5-11, Dan Reeves. Football Database's 1990 Denver page currently shows the wrong coach and should not be used for that line.

Position labels differ between those sources. The depth chart follows the Pro-Football-Reference 1990 starters:

- Harris Barton is listed as OT on the roster page and as the starting RG on Pro-Football-Reference. He starts at RG here.
- Jim Juriga is listed as OT on the roster page and as the starting RG on Pro-Football-Reference. He starts at RG here.
- Charles Haley is DE on the roster page and LOLB on the starters table. He is on the edge in the linebacker group.
- Pierce Holt is DT on the roster page and LDE on the starters table. He starts at end.
- Shannon Sharpe wore 81 in 1990, not the number he wore later.

Ratings are game attributes based on the 1990 role and the season lines on Pro-Football-Reference. They are not official ratings.

Bruce Plummer appears on both roster pages in 1990 (one game for San Francisco, seven for Denver). Both rows are kept.

## Test

```
cd titans
node tests/gridiron90.mjs
```

`SHOT=/opt/cursor/artifacts node tests/gridiron90.mjs` writes the smoke-test pictures.
