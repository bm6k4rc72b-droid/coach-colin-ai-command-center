# Script guide

How to write the words of a video: the hook, the shape, the lines, the dialogue, and the check. It works for a 15 second reel and a 20 minute film. Names in `code` are styles in this library.

The tool does the counting for you:

```sh
node scripts/script.mjs --list
node scripts/script.mjs --method modern-arc --seconds 60
node scripts/script.mjs --check script.txt --seconds 60 --topic "Odyssey"
```

The first lists the methods. The second prints the beats with their times and how many words fit in each. The third checks a finished script: length, hook, sentence length, reading level, chatbot phrases, open `[YOU: ...]` questions and how much of it is the maker's own words.

<!-- contents -->
**Contents:** Before you write: five answers · The maker writes, the model edits · Step 1. The opening: triple hook · Step 2. Pick a shape · Step 3. Write the lines · Step 4. Dialogue · Step 5. The ending · Step 6. Check · No slop in scripts · Levels
<!-- /contents -->

## Before you write: five answers

1. **The promise.** What will the viewer get? One sentence. The title and thumbnail make this promise; the script must keep it.
2. **The viewer.** Who exactly, and what do they already know?
3. **The feeling.** One word: wonder, fear, laughter, anger, calm, hope.
4. **The surprise.** The one fact or turn they will not expect. Without one, find one before writing.
5. **The length.** From the platform (see `guides/lifecycle.md`). Then words: about 2.5 spoken words per second, so 60 seconds is about 150 words. Fast shorts reach 3 per second; calm documentaries 2.

**For a video that teaches: the objective and the check.** Write what the viewer can do after it, as a doing word they could be tested on ("can tell a stalactite from a stalagmite", never "understands caves"). One objective per Short, three at most in a long video. Before the end, check it: ask the question on screen, hold a beat of silence, then answer it. A line that serves no objective is cut. Ideas from id-skills-for-claude (CC-BY-4.0), written fresh.

## The maker writes, the model edits

No model writes an enjoyable script on its own: it writes a clean, forgettable average. What makes a script worth watching is the maker's: what they saw, what they think, how they talk, what makes them laugh. So the order is fixed:

1. **Raw material first.** Before any draft, ask the maker for it in one message: a two-minute voice memo or rough notes telling it as they would to a friend, the one thing only they know or saw, their opinion, and any line they would really say. Save it as `raw.md` beside the script (a voice memo goes through `captions.mjs` or any transcriber first).
2. **The model shapes, never invents.** It finds the hook in their material, orders it on the method, cuts, tightens and times it, and keeps their words and phrasing wherever they work. It never makes up their experiences, opinions, results or jokes. Where only the maker can answer, it writes `[YOU: the question]` ("[YOU: what did you think when the door opened?]") and leaves it open.
3. **Rounds led by the maker, at least two.** They read it aloud and mark lines `cut`, `flat`, `not me` or `love`; the model rewrites only the marked lines and keeps the loved ones untouched. A script nobody has read aloud is not ready.
4. **The checker holds it to this.** `script.mjs --check` flags any `[YOU: ...]` left open and says how much of the script is the maker's own words (from `raw.md`); under about 15% it reads as the model's voice, not theirs.
5. **No line sounds AI-written.** Last, every line goes through `guides/humanize.md`: `humanize.mjs check script.txt` finds the 23 patterns of the humanizer (a contrast nobody claimed, a closer that repeats, a staged "here's the catch", stock words) and the writer rewrites the passage around its point, keeping every fact. The maker's `voice.md` overrides it, and a labelled snapback, headfake or rehook may keep its contrast.

A maker with no material yet still gets a draft, marked as a draft, full of `[YOU: ...]` questions instead of invented colour. A handwritten script from the maker skips step 1 and 2: the model only checks, times and labels it, and suggests cuts.

### Voice DNA

Before writing for a channel, read the maker's last five videos (transcripts) or, with no channel yet, one paragraph they write the way they talk. Write `voice.md`: eight rules they can edit (how they open, their average sentence length, words they repeat, how they joke, how they explain, how they close, what they never say, how they address the viewer). Every script is checked against those rules before it is shown, and a line that breaks one is rewritten.

## Step 1. The opening: triple hook

Every video opens with three moves, before any method:

1. **Context.** Say what the video is about in the first half of the first sentence. Show it and write it on screen at the same moment. The later the topic arrives, the more people leave.
2. **Lean.** One or two sentences that tip the viewer one way: a number, a pain, a benefit, a shock.
3. **Snapback.** Tip them the other way. "But the wall is not the strange part." Change the picture hard at the same moment.

Test it: read only the first two sentences. Is the topic clear? Do you want to know more? If not, rewrite before going on.

Weak: "So today I wanted to talk about something really interesting that happened a long time ago."
Strong: "The Odyssey took ten years. The war before it took ten too. But the ten years at sea were mostly spent in one place."

### Kinds of hook

| Hook | Shape | Example opening |
|---|---|---|
| Flip a belief | "You think X. It is Y." | "Goldfish do not have a three second memory." |
| Exact number | A number too big or too small | "This bridge moved 40 centimetres and nobody died." |
| Result first | Show the end, then go back | "This room cost 80 dollars." |
| Stakes | Someone could lose something | "She had nine minutes of air left." |
| Question with a gap | Ask what they cannot answer | "Why do all pirate maps have an X?" |
| Odd picture | Show something that should not be | A boat on a roof, then: "This is in Iceland." |
| Pain | Their problem, in their words | "Your phone dies by lunch." |
| Warning | A mistake they are making | "Stop rinsing rice like this." |
| Challenge | A test or a bet | "I tried to live on one dollar a day." |
| In the middle | Start inside the action, explain later | See `in-medias-res`. |

Never open with a greeting, your name, "in this video", or a long build-up. Say who you are later, if at all.

### Find the key picture first

Before writing a word of the hook, find the picture for the first three to five seconds. The hook is written to that picture, not the other way round. If you cannot show the idea (only abstract words like "the future of storytelling"), make a picture that shows it, or choose another idea. A hit and a flop by the same maker differed mostly here: "life-size floor plans" showed exactly what was said; "generative world models" showed rooms that did not match the words.

### Hooks that are pictures

Six openings that work with the sound off, because the picture is the hook:

1. **Price against cost.** The price tag next to what it really costs (a 5 dollar coffee beside the 1,800 dollars it adds up to in a year).
2. **Two lines that split.** Two paths, people or graphs start together and part, and the gap is the story.
3. **The myth struck out.** The belief is written or shown, then crossed out, and the true version takes its place.
4. **Scale shock.** Something placed beside a thing we know, so its size lands at once (a container ship beside a city block).
5. **The narrow point.** Everything funnels to one small thing: a single valve, a single signature, one person.
6. **Break the dull frame.** A boring, ordinary frame (a slide, an office, a spreadsheet) is torn, smashed or folded away to reveal the real subject. Once per film at most.

From explainer-video and stickman-video-director (MIT).

### Four layers say one thing

A hook has four layers, and they must agree:

| Layer | What it is | Rule |
|---|---|---|
| Picture | The first frame and its motion | Enough motion to catch the eye, not so much it confuses |
| Words on screen | Three to five big words | The spoken hook boiled down, placed on the thing they name |
| Spoken | The first one to three sentences | Short, plain, staccato |
| Sound | Music and effects | Fits the mood; one hit on the turn |

People look, then hear, then look back to check. If the picture says one thing and the voice another, they get lost and leave.

### Six stances for the same idea

Any topic can open from any of these. Pick the one that gives the biggest contrast with the key picture:

| Stance | The contrast | Example (a new backpack) |
|---|---|---|
| Future | Now versus what is coming | "This backpack changes how people travel." |
| Test | I tried it, here is what happened | "I carried it 7,000 miles. It has three flaws." |
| Lesson | Here is how to do it right | "Pack for a summer abroad like this." |
| Stun | A picture or sound that stops the thumb, then any other stance | Fast match cuts of ten backpacks: "Which one is best?" |
| Secret | You do not know this yet | "The company is not telling you about this flaw." |
| Against | Everyone believes X, I say Y | "Everyone loves this bag. Daily, it is overrated." |

### Order of the opening

Lead with **what is happening and why it matters**, then **who and how we know**, then **where and when** as colour. "The future of film is changing. A studio head is worried. He said it on stage last week." Not "Last week, at a conference, ..."

### Common ground

Start where the viewer already is: their pain or the benefit ("If you want better sleep..."), or wrap the strange thing in something they know (a famous place, film or object as a comparison). New words with no anchor make people feel lost, and they leave.

### Curiosity, not bait

A good hook opens a gap the video really closes, early. Bait is a promise the video does not keep. Viewers leave, and platforms measure whether people were satisfied, not only whether they clicked. The test: would the viewer say "that was worth it" at the end?

### What is proven, and what is folklore

| Claim you will hear | What is true |
|---|---|
| "Curiosity is a gap between what you know and want to know" | Yes, a well-tested idea in psychology since 1994. Curious brains also remember more |
| "Pictures are 100 times stronger than words" | The number is invented. Pictures are understood before speech, so lead with them |
| "Attention spans are now shorter than a goldfish's" | A myth from a marketing report. People switch screens more often; they can still watch an hour if it is good |
| "The classic story arc is dead online" | Too strong. The opening must be strong; the middle can still be a classic shape |
| "Half your viewers leave in 30 seconds" | Often true on YouTube, but read your own retention graph |
| "Each step releases more dopamine" | A teaching picture. Anticipation and reward are real; the exact ladder is not measured |

Use the rules; do not repeat the folklore to your audience.

For a story Short, `guides/flight.md` has the four measured shapes of a first sentence, the eight-step skeleton most studied Shorts follow, and the rule that the first frame shows the hook already happening.

## Step 2. Pick a shape

Choose one method for the body. Run `--method <id>` to get its beats and word counts for your length.

| Method (id) | Level | Best for |
|---|---|---|
| Hook, middle, payoff (simple) | First video | Anything short when starting out |
| Three acts (three-act) | First video | Stories with a person who wants something. See `three-act-structure`. |
| Problem, agitate, solve (pas) | First video | Adverts, offers |
| Before, after, bridge (before-after) | First video | Transformations |
| Ranked list, best last (countdown) | First video | Top fives, tools, places |
| Myth, then fact (myth-fact) | First video | Busting a belief |
| Tutorial (tutorial) | First video | How to make or fix something |
| Sales video (vsl) | Getting good | One offer sold in 2 to 12 minutes |
| Verdict first (verdict-first) | First video | Reviews, comparisons |
| Day or journey (journey) | First video | Vlogs, travel, routes |
| Modern story arc, in loops (modern-arc) | Getting good | Shorts that must hold every second; long videos, a loop per section |
| Open and close loops (open-close) | Getting good | Shorts told in short lines: every answer opens the next "wait, what?" |
| Explainer curve (explainer-curve) | Getting good | How and why videos |
| But and therefore (but-therefore) | Getting good | Anything that feels like a list |
| Story circle (story-circle) | Getting good | Character stories. See `story-circle`. |
| Kishotenketsu (kishotenketsu) | Getting good | Calm, surprising stories with no villain. See `kishotenketsu`. |
| Mystery (mystery) | Getting good | True crime, unsolved history. See `mystery-clue-chain`. |
| Comedy escalation (escalation) | Getting good | Sketches, skits. See `comedy-of-escalation`. |
| Eight-beat comedy (optional) | Getting good | A crazy-but-smart act, stakes, doubter, rival, escalation, disaster, "wait, what?" with an everyday object, callback. `rigcheck.mjs story`. See `guides/rig.md`. |
| Hero's journey (heros-journey) | Pro | Epics, myths, long docs. See `hero-s-journey`. |
| Video essay (essay) | Pro | Arguments and analysis |
| What is, what could be (sparkline) | Pro | Talks, pitches, causes. See `sparkline-what-is-what-could-be`. |

Not sure? For a short, use **modern-arc**. For a how or why video, **explainer-curve**. For a story with a person, **three-act**. For an advert, **pas**.

### Odysseus picks the techniques

Nobody has to remember which technique fits. `node scripts/script.mjs --pick "<the idea>" --seconds <length>` reads the idea and the length and prints:
- **the shape**, with the reason (a crime story gets **mystery**, a makeover **before-after**, a top-five list **countdown**, an epic told short **modern-arc**), and the command for its timed beats;
- **the kind of hook** inside the triple hook (stakes for a crime, flip a belief for a myth, result first for a makeover, a warning for a how-to);
- **the extras** the length calls for: rehooks every 10 to 15 s on any shape of 30 s or more, open and close loops on a short, the dopamine ladder at 60 s or less, callbacks across episodes in a series;
- **what is always on**, whatever was picked: the triple hook, Chekhov's gun, the always story rules, but and therefore, rhythm, value inside 5 seconds, and no AI-sounding lines.

The writer agent runs it before writing and puts the picks in the notes. The maker can swap any pick; the writer says why in one line.

### The modern story arc, in more detail

Old stories climb slowly to one climax. Short videos cannot wait. Start at 70 out of 100, jump to 90 fast, then peak and release every 10 to 15 seconds. Each peak is a loop:

1. **Stakes:** someone to root for, something at risk, a clock.
2. **Question:** the one thing the viewer now needs to know.
3. **Headfake:** the answer they expect, then the opposite.
4. **Rehook:** answer part of it and open the next question straight away.

Put the biggest change of picture, camera or sound on each headfake. Several loops make the video; the last one closes with the payoff.

### A life told in four steps (legacy)

For a real person's story in 60 to 90 s, write 170 to 200 words: a little under 2.5 words a second, so the pictures have room to breathe. Ask first who the story is about. Then write only what the narrator says, in four steps:

1. **Spark.** Where it began: the moment or place that started them.
2. **Vision.** What they set out to do.
3. **Struggle.** What stood in the way: betrayal, failure, poverty, people against them. This is the longest step.
4. **End and legacy.** How it ended, and what still remains of it.

The triple hook still goes on top. Keep every fact on the fact sheet (`guides/research.md`); a guess about a real person is never said as fact. The nearest plan is `bio` in plans.json. Offer five titles with the script, and pick one at the package stage.

### Viral styles: the menu

When the maker asks which viral style to use, or how to make a video hold, show this menu: every style with what it does and what it is best for, then recommend one for their topic. The opening (triple hook) goes on top of any body style.

| Viral style (id) | What it does to the viewer | Best for |
|---|---|---|
| Triple hook (opening, always) | Context, lean, snapback in the first 3 seconds: they know what it is, feel pushed one way, then get pulled the other way and stay. | The first 3 s of every video |
| Modern story arc (modern-arc) | Starts at 70 out of 100 and peaks every 10 to 15 s: stakes, question, headfake, rehook, in loops. | Shorts and long videos with a story |
| Open and close loops (open-close) | Every line answers the last question and opens a new one, every 3 seconds or so: they "physically can't leave". | Talking heads, podcasts, stories in short lines |
| Dopamine ladder (no id: a pace rule on top of any shape) | A small new reward every few seconds: a picture change, a sound hit, a reveal, the next answer. A teaching picture, not measured science (see "What is proven" above). | Fast Shorts that must never go flat |
| But and therefore (but-therefore) | Every beat is joined by "but" or "therefore", never "and then", so each line causes the next. | Anything that feels like a list |
| Mystery (mystery) | An odd fact, clues, a false answer, then the real one. | True crime, unsolved history |
| Comedy escalation (escalation) | Each beat bigger and stranger than the last. | Sketches, skits |

When the maker picks a style, `script.mjs --method <id>` gives its beats for their length, and `--check` holds the script to it. A style that came from a studied video (open-close below) is copied exactly: its story shape, its timing and its look. Only the subject and the words become the maker's.

### Open and close loops

Studied frame by frame on 2026-12-10 (a 54.6 s TikTok podcast clip teaching the method by using it on the viewer; brain study #9). The idea: say something that makes people go "wait, what?", so they stay to find out; answer it, and that answer makes them go "wait, what?" again; over and over.

**The story, exactly as measured:**
- 0-3.6 s: the question and the name of the method ("How do you make a video go viral?" "Open and close loops.").
- 3.6-20 s: the explanation in one-line turns between two people.
- 20-22.8 s: one person admits they are lost and asks for an example. This is the only full-frame shot.
- 22.8-43 s: a live demo. A chain of statement, question, answer that opens the next question: missing for two days, car at the airport, a one-way ticket to Vegas, to marry a girl. A new loop about every 3 s.
- 43-52.6 s: the payoff turned on the viewer ("See, you're still hooked"; "if you stay to the end, it worked on you too").
- 52.6 s: the call to follow.
- 212 words a minute, no pauses, 23 shots, a cut on almost every speaker change (24 cuts a minute).

**The look, to copy when this style is chosen:**
- Off-white paper background for the whole frame.
- The speakers in a rounded-corner card in the upper half, cutting between the two on every line.
- Under the card, the line as a big bold black caption with one key word in red.
- Under the caption, a minimal black ink pictogram on one thin ground line, drawn new for each line. Examples: two rings labelled CLOSED (black) and OPEN (red, broken); silhouettes with a thought bubble, a "?" or a "!"; then a person, a car, a plane and a ring travelling along the line, with a small caps label (2 DAYS, AIRPORT, VEGAS, THE GIRL).
- A red broken ring at the right edge: the open loop still waiting. It becomes a fishhook on "still hooked".
- At the end, a phone screen showing YOUR SHORT, LINE 1, LINE 2, each line tagged QUESTION.
- One accent colour (red) and nothing else.

**Script rules (checked):** mark every question `[OPEN: x]` and its answer `[CLOSE: x]`. `script.mjs --check --story` fails on:
- a loop opened and never closed;
- a close with nothing opened before it;
- a close that does not open the next loop on the same or the next line, except on the last line.

Each line is one short sentence, about 2.5 s. Use the maker's own true chain of facts, never an invented one about a real person.

### Five things every story needs online

1. **A villain.** Not always a person: a rule, a myth, the sea, the old way. Hero against nothing is dull.
2. **Someone to root for.** Make the viewer see themselves in the hero or the cause.
3. **Rehooks.** Close one question and open the next before the energy drops.
4. **One line people can repeat.** The whole story in a sentence a viewer could tell a friend. Say a hard point twice: once plainly, once as to a child.
5. **Pictures for every point.** If you have to describe a picture in words, show it instead.

### The attention ladder

Check every video climbs these steps: **catch** the eye (colour, motion, light, in your own look, not the same as everyone), **ask** a question in the viewer's head, let them **guess** (and headfake), **answer** with something they did not expect, then earn **liking** (a real person, a voice, taste) and **trust** (useful again and again). Faceless channels find the last two hard: give them a recognisable voice, style and point of view.

### But and therefore

Read your beats with "and then" between them. If that sounds right, the story is a list. Rewrite so each beat joins the last with "but" (something goes wrong) or "therefore" (so they do something). Lists bore; causes pull.

### Chekhov's gun: plant it, then fire it

"If a gun hangs on the wall in the first act, it must go off by the last." Every detail the viewer is asked to notice must matter later, and everything that matters at the end must have been shown earlier.

- **No loose guns.** A name, an object, a number or a strange picture that never comes back is padding. Pay it off, or cut it.
- **No guns from nowhere.** If the twist, the answer or the ending needs something, show it early, small and in passing, so the payoff feels earned, not random.
- **Hide it in plain sight.** The plant should look like scenery the first time and like the key the second time. Plant early, pay late: never in the same line.
- **Mark them in the script.** Put `[PLANT: rope]` on the line that sets it up and `[PAYOFF: rope]` on the line where it matters. The marks are not spoken. `script.mjs --check` flags a plant that never pays off and a payoff that was never planted.

Most scripts need two or three: one for the hook's question, one for the headfake, one for the ending.

### Story logic marks

A story falls apart when its order is wrong, even if every line is good. Four more marks, each checked only when the script uses it (`script.mjs --check --story`):

- **Nobody knows what they could not know yet.** `[LEARNS: mia / the code]` where she finds it out, `[USES: mia / the code]` where she acts on it. Acting on it first fails.
- **No claim before its proof.** `[PROOF: x]` where the viewer sees it, `[CLAIM: x]` where it is said. Said before it is shown fails: show it, or drop the claim.
- **The cause comes first.** `[EVENT: x]` where it happens, `[BECAUSE: x]` on what it causes. A cause shown after its effect, or never shown, fails. An event nothing follows from is flagged as leading nowhere: let something follow, or cut it.
- **Every beat changes something.** Once any line has `[TURN: from > to]` (calm > afraid, locked > open), every beat (a block between blank lines) needs one. A beat that changes nothing fails: give it a turn, or cut it.

Idea from raea's story check (Shane Murphy), written again for our marks.

### Story rules: the full list

Every script, whatever its shape (triple hook, modern arc, a director's beats, a 15-second Short), goes through this list before it is handed in. **Always** rules hold for every script. **Pick** rules are tools: use the ones the story needs and say which in the notes. Rules marked *checked* are tested by `script.mjs --check`.

#### 1. Set-up and payoff (always)

| Rule | What it does | In a video |
|---|---|---|
| **Chekhov's gun** *checked* | Anything the viewer is asked to notice must matter later. | `[PLANT: x]` early, `[PAYOFF: x]` later; cut what never returns. |
| **Chekhov's gunman** | A person shown early, in passing, who turns out to matter. | The bystander in shot 3 is the one who saves the day. |
| **Chekhov's skill** | A skill shown early, used to win at the end. | Show the knot she ties in the hook; it holds in the climax. Mark it as a plant. |
| **Foreshadowing** | A hint of what is coming, felt more than noticed. | A crack in the wall before the collapse; a line said lightly that comes true. |
| **No deus ex machina** *checked* | The ending never comes from something unseen. Luck may get the hero into trouble, never out of it. | A payoff with no plant is flagged. |
| **Fair play** | Every clue to the twist is on screen before the reveal, so the viewer could have guessed. | Freeze-frame test: pause before the reveal; the clue is there. |
| **Twist on rewatch** | The clues look like scenery the first time and obvious the second. | Hide the plant in a wide shot or a throwaway line. |
| **Red herring** | A fair false clue that points the wrong way, then is explained. | Mark it `[PLANT: x]` and resolve it with `[PAYOFF: x]` when you show why it was wrong. |
| **Callback / bookend** *checked* | The ending echoes the opening, changed. The story feels closed and people loop back. | Same object, place, word or question in the first and last line, now changed. |
| **Conservation of detail** | Only show what matters. Too many guns (Chekhov's armoury) blurs the one that fires. | Two or three plants in a Short, not ten. |
| **Sanderson's first law** | A power, tool or trick can only solve the problem if its limits were shown first. | Show what the gadget cannot do before it saves them. |
| **MacGuffin** | The thing everyone chases. What it is matters less than the chase it causes. | The treasure, the file, the key: name it early, keep everyone after it. |
| **Motif** | An image, sound or word that comes back and gains meaning each time. | The same red thread in three shots; by the third the viewer feels it. |
| **Running gag** | A joke set up once, then repeated with a twist; the funny callback. | Same line, worse situation each time; the last one pays it off. |

#### 2. Shape (pick one, always have one)

| Rule | What it does | In a video |
|---|---|---|
| **Modern story arc + triple hook** | Odysseus's default for online video: hook, then loops of stakes, question, headfake, rehook. | `script.mjs --method modern-arc` |
| **Three acts** | Set-up, confrontation, resolution, about 25 / 50 / 25. | Long form and stories with one big problem. |
| **Freytag's pyramid** | Exposition, rising action, climax, falling action, ending. | Tragedies, history, true crime. |
| **Fichtean curve** | Start in a crisis and climb through many small peaks to the big one. | Best for Shorts: no slow set-up. |
| **In medias res** | Start in the middle of the action, explain later. | The payoff picture first, then "how did we get here?" |
| **Hero's journey** | Ordinary world, call, refusal, mentor, threshold, tests, ordeal, reward, return changed. | Long journeys (The Odyssey, LOTR). |
| **Story circle (Dan Harmon)** | You, need, go, search, find, take, return, change: eight steps in a loop. | Any character story; fits 60 s with one line per step. |
| **Save the Cat beats** | Opening image, theme stated, catalyst, debate, break into two, fun and games, midpoint, bad guys close in, all is lost, dark night, finale, final image. | Long form; the opening and final image make a bookend. |
| **Pixar story spine** | Once upon a time... Every day... Until one day... Because of that... Because of that... Until finally... And ever since... | The fastest way to draft any story in seven lines. |
| **Kishōtenketsu** | Introduce, develop, twist, reconcile: a story without a fight. | Calm, wonder and "how it works" videos. |
| **Inciting incident** | The moment the ordinary world breaks and the story starts. | Inside the first 10% of the video. |
| **Midpoint reversal** | Halfway, the situation flips: a win becomes a loss, or the goal changes. | The biggest rehook of a long video. |
| **All is lost / dark night** | The lowest point just before the climax. | Make the viewer believe it fails. |
| **Climax** | The hero faces the main problem with everything set up. | Where the plants pay off. |
| **Denouement** | A short calm after the climax: what changed. | One or two lines, then the tease. Never a long goodbye. |
| **Cold open** | A short scene before the title or intro that grabs the viewer, often the most intense moment. | The first 3 seconds of a Short; the pre-title scene of a long video. |
| **Central dramatic question** | The one yes-or-no question the whole story answers: will they get home? | Ask it in the hook; the climax answers it. |
| **Framing device** | A story told inside another story (someone telling it, a letter, a found tape). | An old sailor tells it; we return to him at the end (a bookend). |
| **Non-linear: flashback and flash-forward** | Jump back to explain, or forward to tease. | Flash-forward to the crash in the hook, then "three hours earlier". Label every jump. |
| **Scene and sequel** | Action, then reaction: a scene where something happens, a short beat where the character feels it and decides. | Fast beat, then a breath; the breath is where the viewer cares. |

#### 3. Tension and curiosity (always: stakes, open loops; pick the rest)

| Rule | What it does | In a video |
|---|---|---|
| **Stakes** | What is lost if they fail. Personal beats global. | Say it in the first 10 s. |
| **Raising the stakes / escalation** | Each problem is bigger than the last. | Every loop costs more than the one before. |
| **Ticking clock** *noted* | A deadline the viewer can count. | "He had 40 minutes of air." Say it early, remind once. |
| **But and therefore** | Beats join by cause, never "and then". | See above. |
| **Try-fail cycles (yes-but, no-and)** | Each attempt fails or wins at a cost. | "He made it to shore, but the boat was gone." |
| **Open loops (Zeigarnik effect)** | An unanswered question keeps people watching. | Open the next question before closing the last. |
| **Mystery box** | Show something without explaining it. | A locked box, a strange sound; answer it late. |
| **Dramatic irony (Hitchcock's bomb)** | The viewer knows what the character does not. Suspense beats surprise. | Show the bomb under the table, then let them chat. |
| **Cliffhanger** | Stop at the moment of highest tension. | End of Part 1; a mid-video rehook. |
| **Rule of three** | Show a pattern twice, break it the third time. | "The first ship sank, the second sank, the third sailed home." Two sets the rhythm, the third surprises; never a fourth. |
| **Reversal (peripeteia)** | Fortune turns the other way. | Each headfake is a small reversal. |
| **Recognition (anagnorisis)** | A character, or the viewer, suddenly sees the truth. | The reveal shot. |
| **The gap (McKee)** | The result differs from what the character expected. | Every beat: they act, the world answers differently. |
| **Value shift** | Every beat turns something from good to bad, or bad to good. | A beat where nothing changes gets cut. |
| **Dilemma (the crisis choice)** | The hero must choose between two goods or two evils, and the choice shows who they are. | Put it just before the climax: "save the crew or the ship". |
| **Parallel action (cross-cutting)** | Cut between two things happening at once so each raises the other's tension. | The rope fraying, cut with the rescue boat rowing. |
| **Unreliable narrator** | The teller is wrong or lying, and the viewer finds out late. | Only with fair play: the clues that he lies are on screen. |

#### 4. Character (always: want, agency; pick the rest)

| Rule | What it does | In a video |
|---|---|---|
| **Want vs need** | The hero chases one thing (gold, home, the record) but needs another (to trust, to let go, to ask for help). The want drives the plot; getting the need is the emotional payoff. | Write both in one line each before the script. Even a 60-second story lands harder when the ending gives the need, not only the want. |
| **Everyone wants something (Vonnegut)** | Every character wants something, even a glass of water. | Give even a side character one want. |
| **Goal, motivation, conflict** | What they want, why, and what stops them. | Three lines for the hero before writing. |
| **The lie they believe** | The false belief the story breaks. | "He thought the sea could be beaten." |
| **Flaw** | The weakness that causes trouble. | Pride, fear, greed: show it early, pay it off. |
| **Agency** | The hero's own choices cause the ending, not luck. | No rescue from nowhere. |
| **Save the cat** | An early kind act makes us root for the hero. | A small good deed in the first loop. |
| **Character arc** | They are different at the end. | Show the change in the bookend shot. |
| **Foil** | A second character who shows the hero by contrast. | The reckless crewman beside the careful captain. |
| **The villain** | A force to push against: a person, a rule, the sea. | See "Five things every story needs online". |
| **Character introduction** | The first moment we see a character shows who they are, in one action. | Introduce the captain mid-decision, not standing still. |
| **Point of view** | Whose eyes we see the story through. One clear point of view per Short. | Decide it before the script; the camera and the words follow it. |
| **Status** | Who has the upper hand in a moment, and how it shifts. Shifts make scenes alive. | The servant who ends the scene in charge. |
| **Subtext** | People rarely say what they mean; the real meaning sits under the words. | See Step 4, Dialogue. Write what they say, show what they mean. |

#### 5. Telling (always)

| Rule | What it does | In a video |
|---|---|---|
| **Show, don't tell** *noted* | Let pictures and actions carry feeling; don't name it. | Not "he was scared": his hand shakes on the rope. |
| **Iceberg theory (Hemingway)** | Leave out what the viewer can feel without words. | Cut the line the picture already says. |
| **Enter late, leave early** | Start each scene as late as possible, end it as soon as the point lands. | Trim the first and last second of every beat. |
| **Start close to the end (Vonnegut)** | Begin as near to the climax as you can. | The hook is the best moment, not the first one. |
| **Every line earns its place (Vonnegut)** | Each sentence reveals character or moves the story. | Cut anything that does neither. |
| **Kill your darlings** | Cut the line you love if the story does not need it. | Read it aloud without it; if nothing is lost, it goes. |
| **No info-dumps ("As you know, Bob")** *checked* | Characters never tell each other what both know, for the viewer's sake. | Give facts in a picture, or through conflict. |
| **Promise of the premise** | Deliver what the hook and title promised. | The payoff answers the hook's question. |
| **Theme stated** | Say the deeper point once, early and lightly. | One line in the first third; the ending proves it. |
| **Contrast** | Put opposites side by side so both show more. | Calm before chaos; tiny beside huge. |
| **Unity of action** | One main line. No subplots in a Short. | If a beat serves another story, cut it. |
| **Catharsis** | Release the tension the story built. | The bookend shot gets time to breathe. |
| **Kuleshov effect** | Two shots in a row make a meaning neither has alone. | Face, then the object: the viewer reads the feeling. Plan it on the board. |
| **Comic relief** | A light moment after a heavy one lets the viewer breathe and feel the next blow harder. | One small joke after the darkest beat, never during it. |
| **Pathetic fallacy** | Weather and setting mirror the mood. | Storm at the low point, clear sky at the ending; use it lightly, not every time. |
| **Direct address** | The narrator or a character speaks to the viewer. | Works for faceless narrators and hooks ("you've seen this ship"); keep it consistent. |

#### 6. Never

| Trap | Why it fails |
|---|---|
| **Deus ex machina** | The ending comes from nowhere, so it feels cheap. |
| **Coincidence that saves the hero** | Luck may cause trouble, never solve it. |
| **Shaggy-dog story** | A long build to no payoff. |
| **Idiot plot** | It only works because everyone acts stupid. |
| **False ending** | It sounds over, then keeps going. Bridges in long form must not sound like endings. |
| **Info-dump** | A wall of facts before the viewer cares. |
| **Chekhov's armoury** | So many set-ups that none of them matters. |
| **Plot armour / Mary Sue** | The hero cannot lose or has no flaw, so nothing is at stake. |
| **"It was all a dream"** | The ending cancels everything that happened, so nothing mattered. |

Before handing in, the writer adds one line to the notes: the shape used, the plants and their payoffs, the want and the need, the stakes, and which pick rules the script uses.

## Step 3. Write the lines

### Rules for every line

- **One idea per sentence.** Mostly short sentences, with a longer one now and then for rhythm.
- **Words a 12 year old knows.** Say a hard word once, then say it simply: "the keel, the spine of the boat".
- **Active voice.** "The wave hit the ship", not "the ship was hit by a wave".
- **Exact beats vague.** "40 centimetres", not "a lot". "A rusted Ford", not "an old car".
- **Say the key point twice,** once in its own words and once in the plainest way.
- **Cut what they do not need.** Then cut a third more.
- **Write for the ear.** Read it aloud. Where you stumble, rewrite.
- **Show it, then stop talking.** If the picture says it, delete the words.
- **Tease, then pay.** Promise a reveal ("the third one is the strange one"), and deliver it later.
- **Value inside 5 seconds.** By the end of the first 12 or so words the viewer knows what they get for staying (the promise, a number, the question). Context waits until after.
- **Explain with what they know.** Each new idea lands through one example the viewer already has in their head ("a keel is the boat's spine"), then one small step they could take.

### Rhythm

Lines that are all the same length sound flat, however good each one is. Put a short line, 5 words or fewer, between the long ones: long, short, long, short. The short line is a turn ("But there was a problem."), a promise ("Let's find out."), or a punch ("It worked."). Vary it: four short lines in a row sound choppy too.

```
Flat:   Is it possible to study for 24 hours in a public library? I first have to find a local
        library that opens for 24 hours. So I searched Google Maps for one near my house.   (L L L)
Rhythm: Is it possible to study for 24 hours in a public library? Let's find out. I first have
        to find a local library that opens for 24 hours. But there was a problem.          (L S L S)
```

`script.mjs --check` prints the shape (S = 5 words or fewer, M = 6 to 9, L = 10 or more), flags 4 or more sentences in a row with no short one, and 4 or more short ones in a row. The cut keeps the rhythm too: a short line gets its own short shot (`pace.mjs`). After a lesson by @ginyboi on TikTok, who credits Kallaway.

### The seven checks, and where each one lives

| Check | Where |
|---|---|
| Contrast (a broken expectation opens each question) | the triple hook's Snapback, Headfake and Rehook; "But and therefore" |
| Speed to value | "Value inside 5 seconds" above; the hook under 14 words (`--check`) |
| Density | "Cut what they do not need. Then cut a third more."; the time against `--seconds` |
| Clarity | the reading level (`--check`), words a 12 year old knows, say the key point twice |
| Anticipation | open and close loops; "Tease, then pay"; Chekhov's gun (`--story`) |
| Emotion | the one feeling in "Before you write" |
| Rhythm | "Rhythm" above (`--check`) |

### Two columns: what we see, what we hear

Write every script as two columns, or as pairs of lines. It is the storyboard's first draft.

```
[0:00] SEE: a boat on a house roof, wide.  TEXT: "Iceland, 1973"
       HEAR: "This boat has sat on a roof for fifty years."
[0:03] SEE: close on the rusted hull.
       HEAR: "Nobody put it there."
```

Each SEE must add something the HEAR does not say. If they say the same thing, change the picture.

### Labels

Label each line with its beat (Context, Lean, Snapback, Stakes, Headfake...). A `[Snapback]`, `[Headfake]` or `[Rehook]` label also tells `humanize.mjs` that the contrast in that line is meant (guides/humanize.md). The checker reads lines that start with `[Beat]` or `[0:12]` and checks the timing against your method.

## Step 4. Dialogue

When people speak to each other on screen.

### What dialogue is for

Every line must do at least one of: move the story, show who the speaker is, raise the tension, or get a laugh. A line that only passes on facts is usually better as a picture.

### Rules

- **People rarely say what they mean.** They talk around it. "Your coffee is cold" can mean "you have been gone too long". This is subtext. Let the viewer work it out.
- **Say it straight only at the turn.** One plain, true line at the biggest moment hits hard because the rest was hidden.
- **Each person sounds different.** Different word length, different rhythm, a word only they use. Test: cover the names. Can you still tell who speaks?
- **Cut the hellos and goodbyes.** Enter late, leave early. Start the scene in the middle of the talk.
- **Do not explain what both know.** "As you know, we have been married ten years" is for the audience and sounds false.
- **Interrupt.** Real people cut in, trail off, answer the wrong question.
- **Short lines.** Most lines under 12 words. A speech is a special event.
- **Actions speak too.** A look, a door closing, a cup put down hard can replace a line.
- **Read it aloud with other people** (a table read). Lines that make readers trip or laugh by accident get rewritten.

### Format

For a scene with several speakers, use screenplay order: the place, what we see, then each name and line.

```
KITCHEN, NIGHT
Rain on the window. MARA (60s) dries one plate, over and over.

MARA
Your coffee's cold.

TEO
I was at the harbour.

MARA
Till two?
```

### Narration and voice-over

- Talk to one person, not "you guys".
- Do not describe the picture. Add to it: the why, the feeling, the number.
- Leave gaps. Two seconds of only picture and sound after a big line lets it land.
- Write the stress you want. If one word must hit, put it at the end of the sentence.
- **Numbers twice.** A number the voice says is written twice in the script: in caption form (11:58 PM, 3.2 m) and in spoken form (eleven fifty-eight P M, three point two metres). The voice reads the second and the captions show the first.

### Dialogue for AI video and lip-sync

- Keep one line to the length of one clip: about 2.5 words per second, so a 6 second clip holds about 15 words.
- One speaker per clip. Say who speaks and how ("she says quietly, without looking up").
- Write numbers and odd names the way they sound, or the voice will misread them.
- Keep the same voice and the same words in every take; change only the direction.

### A script with scenes: episodes, short films, features

Anything over about five minutes with people in rooms is written as a screenplay, in the plain Fountain layout every screenwriting app opens. `node scripts/fountain.mjs check episode.fountain --minutes 22` reads it as a reader's desk would: no place or time in a heading, a thought nobody can film ("she realises"), someone who speaks before we are shown them, walls of action, camera orders, a length far from the one asked. Then `fountain.mjs board episode.fountain` writes one card a scene, and `--check yes` refuses a scene where nothing changes and a story dropped for five scenes.

- **Every scene turns.** Who wants what, what stands in the way, what is different at the end. No difference: cut it, or fold it into the next.
- **Acts end on a question,** not a rest: the last line before the break is what brings them back.
- **Enter late, leave early.** Start on the first line that matters; leave before the goodbye.
- **A, B and C stories** take turns, and meet in the last act.

## Step 5. The ending

- **Pay the promise.** The best line of the video goes here, not in the middle.
- **Stop soon after.** Once the promise is kept, viewers leave. One more line at most.
- **Send them on.** Name the next video, or ask one question that is easy to answer in a comment.
- **Echo the hook.** A phrase planted early pays off word for word at the end (a curse that comes true, the opening line said again with new weight). It makes the ending feel earned.
- **Loop (shorts).** Make the last line run into the first, so a replay feels natural.

Never end with a summary of what they just watched, or with "thanks for watching, see you next time".

## Step 6. Check

Run `node scripts/script.mjs --check script.txt --seconds <length>`. It prints:

- the word count and the time it takes to say at your pace, against your length
- whether the topic is in the first sentence (`--topic`)
- sentences over 20 words
- the rhythm shape, and runs of 4 or more sentences with no short one (flat) or with only short ones (choppy)
- the reading level (aim for school year 6 to 8)
- chatbot phrases and how many "and then" joins

### Check its taste with a blind critic

The checks above catch rule-breaking and the cold read catches confusion. Neither can tell a good script from a dull one: that takes a reader. `node scripts/taste.mjs brief script.txt` writes a brief for a critic who has seen nothing else (a fresh subagent, another model, or a person who has not read it). They score six qualities from 1 to 5 and quote the line behind each score:

- **HOOK:** would you keep watching after the first line?
- **SPECIFIC:** exact, picturable detail rather than general talk.
- **SURPRISE:** a turn you did not see coming.
- **VOICE:** one real person talking, not a template.
- **EARNED:** the ending pays off the start without explaining itself.
- **TIGHT:** nothing could be cut without loss.

They also name the line where they would swipe away, the best line, the weakest line with a rewrite, and SHIP or REWRITE. `node scripts/taste.mjs check script.txt` refuses a quality under 3, an average under 3.5, a swipe in the first fifth, a REWRITE, and any score whose quoted line is not really in the script (a review written without reading is caught like a weak script). The watchdog runs it at the script stage.

For a rewrite, judge the new draft against the old one blind: `taste.mjs brief script.txt --against old.txt` shows them as A and B in a shuffled order, and the check passes only if the new draft wins the hook and at least four of the six. If the rewrite keeps the opening (the same first two sentences), the hook is a tie and the new draft needs three of the other five. Critics are far better at "which is better" than at a score out of 5, so this is the strongest test of whether a rewrite helped.

Readers favour one side of a pair whatever is in it. `--both yes` writes a second brief with the two scripts swapped, for a second fresh critic, and a quality counts as won only when the new draft wins it both ways round. Use it when the choice matters: the pilot, a paid ad, a script that was close the first time.

Is the critic any good? After it has scored a script, the maker scores the same six themselves: `taste.mjs mine script.txt HOOK=4 SPECIFIC=3 SURPRISE=2 VOICE=4 EARNED=3 TIGHT=3`. From 12 scores on it says how often the critic agrees, which way it leans with a 95 % range, and how much it passed that the maker failed: TRUSTED, GENEROUS, HARSH or NOT TRUSTED (`taste.mjs agree` repeats it). A proven generous lean is taken off the average in the check (`ODYSSEUS_TASTE_LEAN=off` turns that off); a harsh critic is said, the gate is never loosened.

### Check it against a writer

Add `--writer <id>` to hold the script to one writer's working rules: `node scripts/script.mjs --check script.txt --writer chekhov`. `node scripts/crew.mjs --writer list` shows the 18 (Chekhov, Hemingway, Vonnegut, Orwell, Elmore Leonard, Twain, Carver, Le Guin, Saunders, Didion, Ephron, Billy Wilder, Sorkin, McKee, the Pixar story rules, Poe, Aristotle, Rod Serling). Each rule is either measured (it can fail the check) or an eye rule (listed for you to read against). Examples:

- **Chekhov:** on top of the set-up and payoff check every script gets, it fails a warm-up opening, feelings named instead of shown, and an ending that explains its moral.
- **Hemingway:** sentences averaging over 15 words, too many adverbs, named feelings.
- **Orwell:** worn phrases, long words, filler words, the passive.
- **Elmore Leonard:** opening on the weather, exclamation marks, "suddenly", adverbs.

Borrow the rules, never the writer's lines, plots or characters, and do not say a script is "by" them.

Then ask yourself:

1. Read only the first two sentences. Clear topic? Curious?
2. Where is the surprise? Is it in the first third?
3. Is there a change (question, turn, reveal) at least every 15 seconds in a short, every minute in a long video?
4. Does every SEE add to its HEAR?
5. Cover the speaker names. Can you tell who speaks?
6. Is the best line at the end?
7. Read it aloud at the real pace with a timer. Does it fit?

## No slop in scripts

A chatbot first draft is easy to spot. Leave these out:

- **Stock phrases:** "let's dive in", "in today's fast-paced world", "buckle up", "game-changer", "unlock the secrets", "a testament to", "rich tapestry", "embark on a journey", "without further ado". The checker lists them all.
- **The "not just X, it's Y" pattern** in every paragraph.
- **Lists of three adjectives** ("bold, vibrant and timeless").
- **Questions it answers at once,** again and again ("The answer? Simple.").
- **Fake drama:** "you won't believe", "mind-blowing", "everything changed".
- **Vague size words** where a number should be: "massive", "countless", "a huge amount".
- **Same rhythm every sentence.** Real speech changes speed.
- **No point of view.** A script that never says what you think is a summary, not a video.

What to bring instead: one thing only you know or saw, exact numbers with sources, your own opinion, and words you would say to a friend.

## Levels

- **First video:** triple hook, one method from the "First video" rows, 150 words a minute, read it aloud once.
- **Getting good:** two-column script, labelled beats, a rehook every 10 to 15 seconds, the checker clean, a second draft a third shorter.
- **Pro:** an outline approved before writing, a table read, an animatic with a scratch voice to test the timing, and a retention graph from the last video used to decide where this one must turn.
