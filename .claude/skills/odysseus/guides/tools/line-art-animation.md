# line-art-animation: ink figures that walk, ride and react

**Use it for** ink-on-paper line drawings that move: people who walk, run and ride, small street scenes with a day-to-night cycle, figures that react when clicked, and loops for a calm explainer or a channel intro. **Not for** colour-heavy cartoons or 3D.

**Licence and install.** Free and open source (MIT): https://github.com/JDhruv14/line-art-animation. It is a Claude plugin and a small TypeScript library: drawing primitives, a walk and run solver, springs, pendulums and wind, and a time-of-day palette, all drawn live in SVG. It needs Node 22.18 or newer. It installs as a plugin (`claude plugin marketplace add <the cloned folder>`, then `claude plugin install line-art-animation@line-art-animation-kit`): ask the maker first, like any install.

**How Claude drives it.** Through its own skill: describe the scene ("a bakery at dawn with a baker carrying trays"), or give it a reference clip to match a walk. Its scripts capture frames in a repeatable way and render video.

## Method

1. **One still first:** the scene at one time of day, approved, before anything moves.
2. **One figure walking** across the frame, checked for feet that slide, before the crowd.
3. **Time the day:** set where in the day-night cycle each line of the voice falls, so light changes land on a beat.
4. **Render** with its frame capture at the film's size and rate, then add sound and finish here (`sound.mjs`, `finish.mjs`).

## Pitfalls

Feet that skate (the gait must match the walking speed); a cast so busy that the subject is lost; very thin lines that vanish when a phone shrinks the video (thicken lines for 9:16).

## Styles it makes best

`line-art-continuous-line`, `one-line`, `takehiko-inoue-brush-ink`, `stick-figure`.
