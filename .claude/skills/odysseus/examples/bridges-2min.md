# Worked example: a 2-minute video, directed frame by frame

"Why bridges collapse", 120 s, 16:9, in the stick figure style (24 fps, drawings held 2 frames). Two figures, a Teacher and a Learner, and one prop: a model bridge on a table. Every step below is a command you can run.

```sh
node scripts/find.mjs --video stick-figure --subject "why bridges collapse" --seconds 120
node scripts/sheet.mjs stick-figure --subject "why bridges collapse" --seconds 120 --json sheet.json
node scripts/pace.mjs sheet.json
```

The first command prints the whole plan: the story with a role and an intensity for every shot, and the action sheet. The second saves the action sheet for film.html. The third checks that the plan holds attention.

## 1. The story, one line per shot

The plan gives 41 shots: the triple hook, nine loops of Stakes > Question > Headfake > Rehook, each one step bigger, then the payoff and a tease. The style's own five beats (wrong answer, a question, a better wrong answer, the example that breaks it, the learner says it right) are what the loops are about. Here each shot gets one true line. T = Teacher, L = Learner.

| # | Time | Role [intensity] | Voice line | What we see |
|---|---|---|---|---|
| 1 | 0:00.0 | CONTEXT [70] | "Why do bridges collapse?" | L stands on the model bridge. Label: BRIDGE |
| 2 | 0:01.2 | LEAN [78] | L: "Too many trucks. Obviously." | L stacks toy trucks on it |
| 3 | 0:02.5 | SNAPBACK [90] | T: "Most never break from weight." | T pulls the table cloth: water under the bridge |
| 4 | 0:04.0 | STAKES [70] | "You cross dozens of bridges a week without looking." | L walks over a small bridge, phone in hand |
| 5 | 0:07.5 | QUESTION [80] | "So what actually brings one down?" | L stops mid-span and looks down |
| 6 | 0:10.4 | HEADFAKE [90] | L: "Old age!" T: "This one was four months old." | L points at the bridge, T flips a sign: 1940 |
| 7 | 0:13.9 | REHOOK [84] | "And it fell with no trucks on it at all." | The deck is empty. L's head turns |
| 8 | 0:15.4 | STAKES [71] | "Tacoma Narrows, 1940. A whole highway bridge." | Wide: the long thin deck |
| 9 | 0:20.5 | QUESTION [81] | "What pushed it?" | L looks left, right: nothing |
| 10 | 0:22.8 | HEADFAKE [91] | "Not a storm. A steady wind, about 64 km an hour." | Wind lines; the deck starts to twist |
| 11 | 0:26.3 | REHOOK [85] | "The wind made it twist, and the twisting fed itself." | The twist grows. Label: FLUTTER |
| 12 | 0:29.3 | STAKES [72] | "Now take a bridge you trust because it is made of steel." | L pats a steel chain bridge |
| 13 | 0:31.6 | QUESTION [82] | "How strong is a chain?" | L pulls the chain |
| 14 | 0:33.5 | HEADFAKE [92] | "As strong as one link. Silver Bridge, 1967." | One link cracks, the chain drops |
| 15 | 0:37.8 | REHOOK [86] | "The crack was smaller than a grain of rice." | Close on the link. Label: 2.5 mm |
| 16 | 0:39.7 | STAKES [73] | "Rush hour. Cars bumper to bumper." | Toy cars fill the deck |
| 17 | 0:43.7 | QUESTION [83] | "Was it too many cars?" | L counts the cars |
| 18 | 0:46.9 | HEADFAKE [93] | "Minneapolis, 2007. The plates holding the joints were too thin from day one." | A gusset plate bends like paper |
| 19 | 0:50.8 | REHOOK [87] | "For forty years, nobody caught the mistake." | T holds up a dusty drawing |
| 20 | 0:52.6 | STAKES [74] | "Thousands cross a bridge on its first day." | Crowd of figures on a footbridge |
| 21 | 0:56.3 | QUESTION [84] | "Can walking shake a bridge?" | L marches on the spot |
| 22 | 0:57.8 | HEADFAKE [94] | "London, 2000. Closed two days after it opened." | The footbridge sways; everyone sways with it |
| 23 | 1:00.3 | REHOOK [88] | "It did not fall. People fixed it. But what hides from engineers?" | T shrugs, looks down |
| 24 | 1:02.6 | STAKES [75] | "The part you never see." | Camera stays; the water level rises |
| 25 | 1:05.6 | QUESTION [85] | "What is under the water?" | L peers over the rail |
| 26 | 1:08.0 | HEADFAKE [95] | "Not rot. The river carries the ground away from the feet." | Sand slides out from under a pier |
| 27 | 1:13.4 | REHOOK [89] | "Engineers call it scour: the top cause of bridge failures in the US." | Label: SCOUR, arrow to the hole |
| 28 | 1:15.8 | STAKES [76] | "New York, 1987. A thruway bridge over a creek." | Wide: cars, a swollen creek |
| 29 | 1:19.5 | QUESTION [86] | "The spring floods came. Who saw the hole?" | L looks at the pier, it looks fine |
| 30 | 1:22.6 | HEADFAKE [96] | "Nobody. It was under water." | The pier drops; the span follows |
| 31 | 1:26.2 | REHOOK [90] | "After this, US inspectors had to check under water." | T puts on a diving mask |
| 32 | 1:27.8 | STAKES [77] | "Genoa, 2018. Forty-three people." | A tall cable-stayed bridge, cars on it |
| 33 | 1:31.9 | QUESTION [87] | "Steel cables inside concrete. Safe?" | L knocks on a concrete stay |
| 34 | 1:33.8 | HEADFAKE [97] | "The concrete hid the rust." | The stay splits, rusty wire inside |
| 35 | 1:36.8 | REHOOK [91] | "So what do all of these share?" | All the models side by side |
| 36 | 1:39.2 | STAKES [78] | L: "Wait. None of them broke because of a heavy day." | L walks along the row |
| 37 | 1:42.3 | QUESTION [88] | "Then what?" | T hands L the marker |
| 38 | 1:44.8 | HEADFAKE [98] | L: "Something small, hidden, slowly growing, and no one looking." | L draws a circle round crack, plate, hole, rust |
| 39 | 1:50.4 | REHOOK [92] | T: "And one day it meets an ordinary load." | One more toy truck rolls on |
| 40 | 1:53.0 | PAYOFF [100] | "Bridges do not fall in a second. They fall over years." | The truck crosses safely: L has fixed the pier |
| 41 | 1:57.3 | TEASE [72] | "Next: the bridge that is still standing on a crack." | T points off frame. Cut |

About 300 words: right for 120 s at 2.5 words a second. Facts checked: Tacoma Narrows (1940, wind, flutter), Silver Bridge (1967, one cracked eyebar), I-35W Minneapolis (2007, gusset plates too thin), London Millennium Bridge (2000, closed for wobble), Schoharie Creek (1987, scour), Morandi bridge Genoa (2018, 43 dead).

## 2. The action sheet, written for this film

The plan writes every shot with the general names subject, prop, background, camera, text and sound. Rename them for your film and add any object that moves. Here is shot 06, the first headfake, filled in. Keys are minutes:seconds and [frame] at 24 fps, on even frames because the style holds each drawing 2 frames.

```
SHOT 06  0:10.42 to 0:13.92 (3.5 s, f250 to f334)  HEADFAKE  intensity 90
  learner    0:10.42 [f250] pointing pose from shot 05 | 0:12.42 [f298] anticipation: arm drops 2f | 0:12.50 [f300] release: points hard at the bridge, "Old age!" | 0:12.67 [f304] shock: overshoot 4f | 0:12.92 [f310] settle, blink
  teacher    0:11.50 [f276] reaches for the sign | 0:12.42 [f298] anticipation 2f | 0:12.50 [f300] flips the sign | 0:12.67 [f304] overshoot 4f | 0:12.92 [f310] settle, smug brows
  sign       0:11.92 [f286] already on the table, blank side out | 0:12.50 [f300] flips: "1940", squash 4f | 0:12.67 [f304] settles
  bridge     0:10.42 [f250] holds still
  camera     0:12.50 [f300] punch in to 115 percent on the flip, no ease | 0:12.92 [f310] hold to the cut
  text       0:12.67 [f304] "4 MONTHS OLD" writes on under the sign, arrow to it | 0:13.92 [f334] off on the cut
  sound      0:12.42 [f298] pencil whoosh | 0:12.50 [f300] "four months" lands here, paper flip hit | 0:13.92 [f334] cut on the last word
```

Read it like a music score: every row is one object, and you can see at a glance that nothing is still for long and that the big moment (the flip) has its anticipation, release, shock and settle. The voice word, the hit sound, the camera punch and the reveal are all on frame 300.

## 3. Build it from the sheet

```sh
node scripts/sheet.mjs stick-figure --subject "why bridges collapse" --seconds 120 --json sheet.json
```

Load `sheet.json` in film.html and let kit.js tell each object where it is:

```js
const X = await (await fetch('sheet.json')).json();
const K = kit(document.querySelector('canvas'), { hold: X.hold, fps: X.fps });
// inside the frame function, after K.begin(t, '#fff'):
const s = K.cue(X, 'subject');   // s.act is the key text, s.u goes 0 to 1 until the next key, s.shot is the shot number
```

If you change a shot's times or role in `sheet.json`, run `node scripts/sheet.mjs sheet.json --json sheet.json` and every key moves to fit.

## 4. Check it holds attention

```sh
node scripts/pace.mjs sheet.json     # the plan
node scripts/pace.mjs film.mp4       # the finished film
```

It fails if there is no triple hook in the first 5 seconds, more than 15 seconds between two turns (snapback, rehook or payoff), more than 4 seconds where nothing changes, or five shots in a row of about the same length.
