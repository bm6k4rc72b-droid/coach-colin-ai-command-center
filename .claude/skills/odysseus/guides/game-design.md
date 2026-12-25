# Making the game itself: idea, story, rules, build and release

Odysseus is built for films, but most of what makes a film good also makes a game good. This guide is the optional route for a maker who wants a game: it borrows the film road (idea from data, story rules, characters, the style library, gates) and adds what only a game needs. Use it only when the maker asks for a game. `guides/game.md` covers the models (Blender to an engine); this guide covers everything around them.

First used on *The Last Lamplighter* (2026-12), a 3D survivors-like for the browser and phones. Its notes are the examples below. The guide grows with every game: add what worked and what failed, dated.

<!-- contents -->
**Contents:** The road for a game · 1. Pick the genre from data · 2. Camera and feeling · 3. The story bible: the film rules, applied to a game · 4. The look from the style library · 5. Engine and build order · 6. The fun test (free, before any art) · 7. Art, characters and levels · 8. Sound · 9. Release road and money · 10. Keep the notes · Lessons log
<!-- /contents -->

## The road for a game

| Step | What | Gate (nothing moves on without it) |
|---|---|---|
| 1. Pick the genre from data | Where free players are, and what small teams succeed with | Sources written down, DATA or GUESS on every number |
| 2. One feeling and one hero | The mood the game is remembered by, in one line | The maker picks it |
| 3. Story bible | World, rules, hero, cast, bosses, set-ups and payoffs | The maker approves it |
| 4. Build order | How it gets built (options with a pick) | The maker picks one |
| 5. Design doc and plan | Numbers, screens, the build plan | The maker approves it |
| 6. Fun test in plain shapes | The rules only, no art, playable on a phone | The maker plays a full run and says it is fun |
| 7. Lock the look | One key picture beside the style references | The maker says yes before anything else is drawn or paid for |
| 8. One part finished all the way | One hero, one level, one boss with art and sound | It runs smoothly on a mid-range phone |
| 9. The rest, in updates | Levels, heroes, upgrades | Each one played and checked |
| 10. Release and learn | Web, then phones, then a store | Numbers come from the maker or a stats tool, never guessed |

## 1. Pick the genre from data

- Ask what the maker wants from it (players, money one day, a portfolio) and let the data pick the genre, not taste alone.
- Look in three places: what the free web game portals push (Poki says about 100M monthly players, CrazyGames about 50M; the companies' own claims), which small AI-built games won recently (Vibe Jam 2026: tight, readable loops beat big scope), and which Steam genres small teams succeed in. In 2026 data, survivors-likes ("bullet heaven") reached 1,000 reviews about 13% of the time against about 4% across Steam; cozy about 11%; plain roguelikes about 5%. Re-check these numbers before using them: they change.
- Give the maker two or three concepts with what each trades off, and a pick.
- Warn about the trap genres for a first game: endless runners and match-3 are easy to build but owned by huge companies with paid installs ($1 to $5 each); online multiplayer needs servers and a crowd online at once.
- **Original only.** Make games in a genre, never a copy of a named game (its name, characters, art, music, levels or look).

## 2. Camera and feeling

- Decide the camera from what the player must see. A game where enemies come from every side needs third person from above (about 50 to 60 degrees down), not first person. It also shows off the hero and the levels in screenshots and trailers, and works with one thumb on a phone.
- The feeling is one line the whole team can repeat ("a bedtime story told in a storm"). Offer three original moods, each built around one thing it is remembered by, and pick one.

## 3. The story bible: the film rules, applied to a game

Everything in `guides/script.md` ("Story rules") applies. What changes is how the story reaches the player: **a new player must be able to play without reading.** So the story goes into rules, scenery, sound and names.

- **The seven-line story** (Pixar story spine) for the whole game, written first.
- **Want and need** for the hero. The ending pays the need, not the want.
- **One central question**, answered by the last level.
- **The world's rules are the game's rules.** In *Lamplighter*: light wakes shades (the attack), light is life (the health bar), lit lamps hold (safe spots and refills). Show them in play, never in a text box.
- **Sanderson's first law:** a power's limit is shown before it matters. *Lamplighter*: every light upgrade makes the hero's shadow longer, visible from minute one; the final boss is that shadow, and no light beats it.
- **The cast list is the design list.** Every hero, enemy, boss and upgrade gets its name and its trick from the world. Unlockable heroes are story characters first and play styles second.
- **Telling without text:** no cutscenes needed. One short line when the player does something (in *Lamplighter*, a "lamp memory" when a lamp is lit), one painted card per level, the scenery (stopped clocks, washing still out), and a sound motif that builds to the ending.
- **Tone check:** safe for every age where possible (enemies are woken, freed or scattered, not killed with gore) and named in one line.

### Chekhov's gun in three layers

A game is long, so one plant and payoff is not enough. Put them at three sizes so a payoff lands every few minutes:

1. **The whole game (story).** The strongest version: **the first move the game teaches is the last move that wins it.** In *Lamplighter*, lowering the lantern to light a lamp is taught at second 10; lowering it all the way beats the last boss. Others: a background figure that turns out to matter, a fair false clue (a "villain" who was helping), an object carried by common enemies that the hero is handed at the end, a line that means one thing early and another at the end, a sound that is completed only in the finale.
2. **Each level.** The answer to the boss is shown in the level's first minute as scenery that does something small (nets that trap anyone, a bell that stuns, broken glass that bends light).
3. **Each run.** A thing seen early is needed late: a dark lamp passed at minute 1 is the safe spot at minute 7; an upgrade shows its weakness on its card; an elite enemy is seen at the edge before it comes; the boss's shape is on the skyline from the start.

Keep a plants-and-payoffs table in the bible. A detail that never fires is cut; a new one is added only with its payoff written beside it.

## 4. The look from the style library

Pick three library styles with `find.mjs`: one for models and world, one for light, one for atmosphere. *Lamplighter*: `painterly-storybook-3d-storybook-cg`, `oil-lantern-light`, `james-mcneill-whistler-fog-nocturne`. Two colour families only, with a third saved for one moment (there: amber for anything alive or safe, blue-grey for the dark, pink only at dawn). The hero is always the brightest thing on screen. The look gate in `guides/no-slop.md` applies: one key picture approved before anything else is drawn or paid for.

## 5. Engine and build order

- **Engine:** `guides/game.md` defaults to Godot. For a game that must open in a browser and on phones from day one (web portals, no install), use **Three.js** (Vite and TypeScript, no heavy framework): small download, runs everywhere, and wraps later into phone apps (Capacitor) and a desktop store build.
- **Build order, with a pick:** (A) fun test in plain shapes, then lock the look, then one level finished all the way, then the rest as updates (the pick); (B) art first, which looks impressive early but spends money before the rules are known to be fun and hides phone speed problems; (C) everything in plain shapes, then all the art, which proves the design but ships nothing for weeks.
- Keep the game rules apart from the drawing code, so the rules can be tested automatically (damage, experience, wave timing).
- **Feel, in numbers** (starting points, from the openmotion-game skill, Apache-2.0, parts from Higgsfield, MIT; the fun test decides):
  - **Forgiving controls:** a jump still works 80 to 120 ms after leaving the edge, and a jump pressed up to 100 ms early is remembered. Holding longer jumps higher. The box that gets hurt is a little smaller than the drawing. After a hit, at least 0.4 s of safety.
  - **Hits:** freeze only the two who touched, 45 to 70 ms for a normal hit and 80 to 120 ms for a heavy one, while the world, the camera and the buttons keep running. (A film freezes the whole frame; a game that does it feels broken.) The hit shows within 50 ms of the button. Shake grows with the hit and is capped (`guides/camera.md`).
  - **Clean input:** let go of every key when the window loses focus, or the hero runs on alone. A new direction cancels the opposite one.
  - **Restart within 2 s** of losing in a quick game, and no death the player could not avoid in the first 10 s.
  - **Walking legs that do not flicker:** never decide "walking" from how far the hero moved between two drawn frames; blend between clips over about 0.16 s.
- **Balance, before art.** Run the rules with no picture, three times with a fixed random seed: a good player must win, a weak one must struggle, one who does nothing must lose (a cosy or open game skips the last). Then 20 to 50 seeds. A puzzle is made backwards from its solution, so it can always be solved. Never change the pass line to make a test pass.

## 6. The fun test (free, before any art)

Plain shapes only. It has to prove four things: the core loop is fun for a full run, the controls work on keyboard and with one thumb, the rule that makes the game different reads without text, and the phone stays smooth at the busiest moment (hundreds of enemies: draw them in batches, reuse them instead of making new ones, and check collisions with a grid). The maker plays it. If it is not fun, fix the rules before any art.

## 7. Art, characters and levels

- **Hero:** four views (front, side, back, three-quarter) from the approved key picture, then a 3D model (an image-to-3D tool or Blender), cleaned to the phone budgets in `guides/game.md`, rigged, with idle, walk, hit and the story's special moves. Cloth and swing can be done in code. Price stated before any paid step.
- **Levels:** up to 8 concept pictures per level from the approved look, then a Blender kit per level that snaps to a grid, assembled into the level.
- **Many enemies:** build them mostly from shaders and simple shapes so hundreds are cheap.
- `guides/characters.md` keeps the hero the same across every picture.

## 8. Sound

The story's motif (a tune, three notes) becomes the music for every level. Free licensed sounds first; paid sound tools only with a price and a yes. A game can work with no voice acting at all.

## 9. Release road and money

| Where | Cost to the maker | How it earns |
|---|---|---|
| itch.io | Free | Feedback first; optional pay-what-you-want |
| CrazyGames, Poki | Free (they pick games; use their developer kit for ads and saves) | Share of the ads they show |
| Phone apps (wrapped) | Apple $99 a year, Google $25 once | Ads, in-app purchases or a price |
| Steam | $100 per game | The paid full version; put the store page up early for wishlists |

Numbers here were checked in 2026-12: check them again before relying on them. The maker opens every account and pays every fee; never post or publish for them. A first release can ship small (in *Lamplighter*: 2 levels and 3 heroes) and grow by updates. After launch, read where players quit and fix the top three complaints first.

## 10. Keep the notes

Every game project keeps `docs/odysseus-notes.md`: one dated line per lesson. When the game ships, the useful lines move into this guide.

## Lessons log

- 2026-12-10 (*Lamplighter*): the film story rules carried over unchanged; only the delivery changed (rules and scenery instead of narration). The best plant is a mechanic.
- 2026-12-10 (*Lamplighter*): pick the genre from data before writing any story; the maker chose from three concepts with trade-offs.
- 2026-12-10 (*Lamplighter*): Chekhov's gun in three layers (game, level, run) made the story feel designed rather than told.
