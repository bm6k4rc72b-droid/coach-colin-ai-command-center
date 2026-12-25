# QA checklist: every problem we actually hit (Dune 1, Dune 2, The Odyssey)

Run this list shot by shot, on top of the number checks in `guides/audit.md`. Every line below is a real flaw found while making three inked explainers (Dune Part One, Dune Part Two, The Odyssey); the film examples show what each looks like. Skip a line only when it cannot apply to this film. Write the result as a table, one row per shot: time | line | what is on screen | OK / WEAK / WRONG | fix. Mark WRONG when the picture contradicts the line; WEAK when it works but undersells it. Then sort the fixes into tiers: A re-cut only (minutes), B a camera or light change on one shot, C a new beat in Blender. 

## A. Before any render (cheapest)
- [ ] Script: triple hook in lines 1-3, a peak every 10-15 s, every line labelled, and the ending echoes the hook.
- [ ] No skipped story step: every cause is shown before its effect. Odyssey: we had to add the walk into the cave, and the crew stuck and starving on the island before they eat the cattle.
- [ ] Words to be fixed are fixed in the script before voicing. Odyssey: "Then a witch, Circe" needed its "Then".
- [ ] Name list: every name and how it is said. The voice text uses the spoken spelling ("Sir-see"), the captions the real one. Dune 2: the voice said "Chaeni".
- [ ] Test stills of the hardest shots first. Fix a bad still in this order: composition > light > materials > atmosphere > finish, one change at a time; after two failed rounds, simplify.
- [ ] Framing check on test stills before the full render: no cast or label cut off at a shot's start, middle or end.
- [ ] Every cutout has been defringed: no white hair pockets or fringe (Dune 2: five cast folders were never fixed).

## B. Picture against line (every shot)
- [ ] The picture shows what the line says, at that moment of the story.
  - Odyssey: Ithaca under "leaves Troy"; Calypso under "exile"; the bow in the hall under "and his son"; the beggar in armour beside the goddess.
- [ ] Who is there, and who is not. A character who is away is not in the shot (Odysseus in the hall while Penelope waits). The dead never come back. "Alone" means alone.
- [ ] State matches the line: "while he sleeps" means the Cyclops is lying asleep; "tied to the mast" means tied and centred.
- [ ] The thing named is shown: the lotus at "bite", the wine at "drunk", the glowing bag from the wind god, the 12 ships at Troy.
- [ ] The key character is in every shot of the beat, with no empty set shots: the Cyclops in every cave shot, not two crewmen beside a boulder.
- [ ] The key character is visible, not hidden. Giants were hidden behind cliffs and foreground rocks, with only an arm and a boulder showing. They must stand clear, chest up.
- [ ] Payoff and title lines get the hero's face, never a tiny far ship. This covers "I am Odysseus" (shout and ending), "Three words did", and the bookends matching.
- [ ] No dead picture: no empty ship at sea for 1-2 s, no empty doorway for 1.3 s, and no hold over 2.5 s without movement or a cut.
- [ ] One character, one face: a disguise still has the hero's face, every picture of a character uses the same face reference, and each face is checked against it.
- [ ] Scale and identity read right: a raft that reads as a full ship is wrong.

## C. Look (every shot)
- [ ] Not too dark: lift shadows on dark sets and no black mass filling half the frame (Odyssey harbour giants, dark red sets).
- [ ] No flat, boring light: the cave read flat brown and was redone with real firelight.
- [ ] No light flicker: stepped fire brightness flickered.
- [ ] No black strip at the frame edge: a camera shake showed the edge.
- [ ] No empty, black or flat-gradient backgrounds and no primitive box sets (Dune 2 cave void, box pillars).
- [ ] Nothing covering the lens: a grass blade filled the foreground.
- [ ] Framing varies, not the same centred shot every time.
- [ ] Each island or place looks different (sky colour, props), not one beach set for seven places.
- [ ] Effects used sparingly: god-ray streaks in every shot read as scratches, so keep them to one or two shots.
- [ ] No see-through actors: haze washed out a far Cyclops.

## D. Maps
- [ ] The hook starts at once: the globe hands straight to the route map, with no flash of the whole world map and no delay before line 1.
- [ ] Gold border on the place named only, not the whole country, and at the moment it is named.
- [ ] Red line only for travel, a constant on-screen width at any zoom, never thick and messy. A push-back shows the ship on the route plus an arrowhead.
- [ ] The map fills the frame; it is never small and flat on a tiled sea.
- [ ] The map is held for the whole line that names a place ("Strangers finally sail him to Ithaca").

- [ ] No tile edge, seam or black sky at the steepest tilt of any cut.
- [ ] Every pin sits on its place on every frame (check the first and last frame of each move).
- [ ] A size comparison is drawn at true area: east–west scaled by cos(source latitude) ÷ cos(target latitude).
- [ ] No map is held flat for 8 s or more; cuts come every 2.5 to 5.5 s.
- [ ] Satellite and relief tiles carry their attribution.

## E. Edit (frame level)
- [ ] `frames.mjs` on the frames AND the final mp4, with every flag looked at.
  - Stray frames inside a shot: the sheep in the blinding; "Three words did" showed a wrong picture for about a frame.
  - A piece crossing an old cut: a 3-frame map before the land of the dead.
  - The cast popping in late.
  - A tiny tail at a shot's end.
  - A pop on the last frame.
  - Frozen frames.
- [ ] After a killed render, make sure no stale or half-written frames are left (stopping a task leaves Blender running; kill it by PID).
- [ ] The Short and the long form are both checked for every note.

## F. Sound
- [ ] No awkward pause: no air, breath and music dip together ("Monsters didn't slow him down. … Three words did" had 0.46 s of air plus a breath). No silence over 0.3 s, and no music dip in a gap.
- [ ] The music intensity matches the beat (the whirlpool-or-monster choice needs intense music).
- [ ] Every big beat has its sound under the voice: Zeus's thunder before the arrow, roars, splashes, crunch.
- [ ] Every name is said right, checked by ear. A wrong one is re-voiced and spliced, and the voice length is unchanged.
- [ ] Loudness about -14 LUFS, true peak about -1 dBFS.
- [ ] Every cue name resolves to a real file (`sounddesign.mjs bind`, then `check`): no cue left on "no match", no silent default, no one stamp standing in for many cues; `sounddesign.mjs verify` hears every bound hit on its time.

## G. Captions and finish
- [ ] Caption spelling checked against lines.txt (Whisper mishears names).
- [ ] Caption line breaks follow the sense: "So he walks in / dressed as a beggar", never "walks / in dressed".
- [ ] Captions are synced, big enough and outlined. Any channel mark sits where it always does. No pop-up text cards unless the style uses them.
- [ ] Flashes stay under 3 a second (qc.mjs).
- [ ] The frame count matches the edit; the size and fps are right; the ending lands with the last line finished.
- [ ] The no-slop check (`guides/no-slop.md`).
- [ ] The final export never overwrites an older one: move the old one to `old/` first.

## H. Inked and 3D explainer finds (when the style fits)
- [ ] Explosions, fire and smoke are inked 2D cel cards on billboards (fire, boom and smoke sequences; a boom plays once from the blast frame), with debris falling under gravity. 3D sphere puffs and cones read as rocks and traffic cones.
- [ ] Skies are painted, never flat gradients. Sets are real rock or architecture, never box pillars or a black void (Dune 2 long cut).
- [ ] A weak built shot gets dream-loop rounds (`guides/references.md`, "Build to a target picture"): a locked target picture; a blind judge scores 0 to 10 (framing 3, light 3, surfaces 3, detail 1); 8 passes; the stall rule; three rounds, then the maker.
- [ ] A long cut warped from a short one gets checked frame by frame: the warp stretched Jessica out of shot into an empty black frame.
- [ ] Characters match their reference look (for an inked style: ink lines, cel shading), checked against the no-slop guide.
- [ ] Part 2 continues straight from Part 1 (the same template, cast and map); the end teases the next part ("Next, Dune Messiah").

## I. Package: title, thumbnail, description, posting
- [ ] For a story recap, the title formula that won: "<Film> Recap: How <hero> <outcome>" plus 2 hashtags, with 2-3 A/B backups (a map/explained one, a contrarian one).
- [ ] Cover 1080x1920 from a real frame of the film. Short, punchy text with a twist ("HIS FAMILY WAS SET UP", "HE BECAME THE VILLAIN"). Check it at phone size.
- [ ] Description: the hook line first, the story in one line, a link to the earlier part, a "next part" tease, and 3 hashtags. Tags are comma-separated, about 20.
- [ ] Posting time from the audience's countries (for example Fri/Sat 12-2 PM EST covers the US and India).
- [ ] After posting: set the Related video to the previous part and pin a comment linking it; in the previous part, pin a comment linking forward.
- [ ] `package.txt` lists the file to upload (size, length, resolution) and the checks passed, and the old version is kept in `old/`. Never post it yourself: the maker posts.

## J. Hand-over
- [ ] Every maker note is on a numbered list with its status. A round is done only when every note is marked fixed.
- [ ] The maker gets a plain list: what was found, what was fixed, the numbers, and any judgement call as one question.
- [ ] Ask the maker to listen to any re-voiced name.
