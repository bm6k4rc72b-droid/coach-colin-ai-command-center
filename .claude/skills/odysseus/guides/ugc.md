# AI UGC ads: one person, one take, and every format built from it

An AI UGC ad looks like someone filmed it on their phone, and nobody did: the words are written, the person is made, and a video model performs it. `guides/kits.md` (UGC ad) is the road: brief, presenter bible, start frame, script, realism check. This page adds the prompts, the reference tricks and the formats that make it look filmed. From the AI UGC guide by @maxxmalist (read 2026-12-15), in our own words; its referral links and one site's prices are left out.

<!-- contents -->
**Contents:** The rules that come first · 1. Find what already sells · 2. The script, like a voice note · 3. A person who looks filmed, not rendered · 4. Lock the face and the product before anything moves · 5. A short prompt, strong references · 6. Let a real video drive the performance · 7. The product in the frame, the same every time · 8. A real screen, never a generated one · 9. Formats beyond the selfie · 10. The same person across clips · 11. Draft low, pay once · 12. Make it look like it came off a phone · 13. Check every clip before anyone sees it · 14. One ad into ten
<!-- /contents -->

## The rules that come first

- **Facts only.** Only what the maker gave: no invented results, numbers, prices, reviews or scarcity. A missing fact is `[NEEDS FACT]`.
- **An AI presenter shows; it does not testify** (`guides/kits.md`). "Here's how it fits a morning routine", never "it fixed my sleep". A real customer's words only as a supplied, approved quote.
- **Never copy a real person:** no face, voice or words from a reference video. Take its structure and its rhythm, write your own lines, build your own person.
- **Label it as AI** wherever the platform or the client asks.
- **Price first.** Say what a run costs before any paid generation, draft cheap, render full quality once.

## 1. Find what already sells

Save five to ten ads or organic clips for the product type and rank them by how far they beat the creator's usual views, not by raw views (`ideas.mjs --formats`). For each, write three things: the first line, what is on screen in the first second, and how the product shows up. Keep one as the **performance reference** (section 6). Take the structure; never the words.

## 2. The script, like a voice note

About **3 spoken words a second** for a fast UGC read (30 words for 10 s, 45 for 15 s), a little less with pauses and fillers; the calmer 45 to 60 words for 20 to 30 s in `guides/kits.md` stays right for a slower demo. A script too long for its seconds is the first reason a model cuts the last word.

```
Write a {10/15/20} second UGC script for this product, spoken to a phone camera.
Product: {name and what it does}
Who it is for: {one specific person}
The moment they feel the problem: {situation}
What can be shown on screen: {the product in hand / the app screen / nothing}
About 3 spoken words a second, so {30/45/60} words. It must sound like a voice note to a friend: short sentences,
a filler word or two, no ad talk, no superlatives. The presenter shows and explains; they do not claim to have used it.
Only the facts above: no results, numbers or reviews I did not give.
Return 3 versions with different first lines, as plain text.
```

The maker picks one. Read it aloud: if it sounds like an ad, it will look like one.

## 3. A person who looks filmed, not rendered

What makes a face read as real is everything a beauty filter takes away: pores, uneven skin, flyaway hair, a tired look, lint on a sweatshirt, a room someone lives in. Ask for those by name and leave out beautiful, flawless, cinematic and 8K.

```
A frame from a real phone video, front camera, vertical. An ordinary {man/woman}, about {age}, {hair}, {one detail
such as a small scar or freckles}, uneven skin tone, visible pores, {plain everyday top} with a little lint on it.
{A lived-in room: what is on the counter, the shelves, the fridge}, {window light from one side}, everything in focus,
no background blur. Framed from mid-chest up, slightly off-centre, relaxed neutral face, mouth closed, looking into the lens.
Phone-camera look: mild compression, auto exposure, flat everyday colours. No beauty filter, no studio light, no text, no logos.
```

A selfie clip needs a **selfie photo** (the arm reaching toward the lens); a propped-phone photo plus the word handheld gives a mess. Borrowing the look of a real frame works well: have a model describe that frame's camera, light, room and imperfections in one paragraph, then **replace the person** with your own invented adult. Generate a few, keep **one master photo** per character: two good ones become two slightly different people.

## 4. Lock the face and the product before anything moves

One photo is not a character yet. Make a sheet from it (`guides/characters.md`) and attach it whenever the person turns, walks or appears somewhere new:

```
Character reference sheet of the exact person in the attached photo. Six separate panels on plain light grey:
full body front, side and back; face front, profile and three-quarter. Same face, hairline, build and outfit in
every panel. Soft even light, relaxed neutral face, real skin texture, no retouching. No text, no labels.
```

The product needs it more: a model that sees one side of a jar invents the others. Start from a **real product photo**, never a description of the label:

```
Product reference sheet of the exact product in the attached photo. Four separate views in one row on plain white:
front, three-quarter, side, top-down. Same shape, colours, label, text and proportions in every view.
Soft even light. No extra text, no captions, no arrows, no hands.
```

## 5. A short prompt, strong references

Long prompts give the model more to get wrong and bury the one line that matters, the script. Let the references carry the detail; the prompt says four things:

1. **What each reference is for:** `@Image 1` is the person, the room and the light; `@Image 2` is the product; `@Video 1` is the performance.
2. **The shot:** selfie at arm's length or a propped phone, one continuous take, no cuts, no zoom, vertical 9:16.
3. **The exact words**, in quotes, with "says exactly this, every word, nothing added".
4. **What to leave out:** no music, no on-screen text, no subtitles, no logos.

Timing notes only where they matter (when the product comes up, tied to a word). The base clip, one person and one take:

```
@Image 1 is the exact {person}, {their top}, the {room} and the light. Open on the same framing as @Image 1 and keep it.
Realistic front-camera selfie video, vertical 9:16, one continuous shot at arm's length: {she/he} holds the phone in one
hand, slight natural shake. No cuts, no zoom. Phone look: mild compression, flat colours, sharp background.
{She/He} talks to the lens like a voice note to a friend: casual, small pauses, a few small gestures with the free hand,
glancing away once while thinking.
{She/He} says exactly this, every word, nothing added: "{script}"
{One or two timed beats, e.g. 0-3 s: eyebrows up on "{word}".} Then holds still for half a second.
Audio: {her/his} own voice on the phone mic, quiet room tone. No music, no sound effects, no text, no subtitles, no logos.
```

- Keep "holds the phone in one hand": without it the hand lets go.
- Ask for half a second of stillness at the end, so there is room to cut.
- On Seedance 2.5 the character photo sent **as a reference** held the face, while the same photo as a locked first frame was rejected before it started: try reference mode first.

## 6. Let a real video drive the performance

The biggest step up in realism: attach a short real clip and take only its **performance** (how the person talks to the camera, the rhythm, the pauses, the head and face movement, the handheld feel). Your character stays yours.

```
@Image 1 is the exact {person}, {top}, {room} and light. @Video 1 is only a performance reference: copy how that
person talks to the camera, the rhythm, the small pauses, the head and face movement and the handheld selfie feel.
Do not copy their face, their voice, their room or their words.
{The shot, the exact words, what to leave out, as in section 5.}
```

- Say what the video is for and what it is not for; one reference controls one thing.
- Trim it to the 5 to 15 seconds of behaviour wanted, and **mute it** so its voice cannot leak into the clip.
- Uploaded reference seconds are usually billed: draft without it first when money is tight.

## 7. The product in the frame, the same every time

Attach the product sheet as its own reference and give **one action**: pick it up, hold it label to the camera, talk. Name when it appears (tied to a word) and add one line that it stays **a single unchanged object**: "The jar stays one single jar, same size, same label, it never changes." That line cuts jars that multiply or relabel themselves. If the label must be readable in the final ad, check it frame by frame; if it drifts, film a real close-up and cut to it, or lay the approved artwork on in the edit.

## 8. A real screen, never a generated one

Models invent interfaces badly. Record the real app doing **one feature** (notifications and personal data hidden first) and attach the recording:

```
@Image 1 is the exact person and room. @Video 1 is a real screen recording of the app: use it for what is on the phone
screen, in the same order. @Video 2 is only a performance reference.
{She/He} holds a phone in the left hand with the screen to the camera, taps through the feature in @Video 1 with the
right thumb, then looks back up at the lens. Says exactly this, nothing added: "{script}"
The interface matches @Video 1 exactly: do not redesign it, do not invent screens or buttons.
```

If the screen still comes out wrong, generate the clip with a dark phone screen and lay the real recording over it in the edit (`guides/editing.md`).

## 9. Formats beyond the selfie

The same four-part prompt makes every other format; what changes is the reference video the setup comes from.

| Format | What the model gets |
|---|---|
| Podcast clip | A podcast clip for the setup and the listening behaviour, two character photos, the lines labelled by speaker |
| Street interview | A street interview for the camera and the mic, an interviewer photo, a guest photo, who walks up to whom |
| Whiteboard | A static camera, what is already on the board, what gets written on which word |
| Stage talk | A stage talk for movement and light, the speaker, the moment the product comes out |
| Call-in show | A host photo at a desk, a few seconds of phone-line sound as a reference, the caller's lines and the host's |
| Day-in-the-life vlog | One character, five short beats each with its place, filmed as if a friend holds the phone |

Any two-person format:

```
@Video 1 is the format reference: copy the camera setup, framing, light and how the people in it behave. Do not copy
the people, their voices or their words. @Image 1 is {person A}. @Image 2 is {person B}. @Image 3 is the exact product.
{One sentence: where we are and what kind of video this is.} One continuous shot, {static/handheld}, vertical 9:16.
{Speaker A} says exactly: "{line}"  {Speaker B} says exactly: "{line}"
On "{trigger words}", {speaker} picks up the product and holds it label to the camera.
No on-screen text, no subtitles, no music.
```

## 10. The same person across clips

- One master photo and one sheet per character, attached every time; the person is never made again for a new clip.
- The same outfit and room for clips that will be cut together; change them on purpose, not by accident.
- **Voice:** once a clip has the right voice, cut 5 to 10 clean seconds of it and attach that as `@Audio 1` (the voice) in the next prompt.
- Name files after the character and keep the prompt that made each approved clip beside it.

## 11. Draft low, pay once

Try everything at the lowest resolution the model offers (480p), until the performance, the words and the product are right; render the winner once at full quality, or upscale the draft already liked. Quote the tool's own current price before each run. Check the frame rate of the file that comes back: phone footage is 30 or 60 fps, so a 24 fps clip is interpolated before it goes out.

## 12. Make it look like it came off a phone

- **Trim the ends:** the first and last frames of a generated clip are where odd things happen.
- **Grade down, not up:** a little less saturation and contrast, highlights pulled back; phone footage is flat (`real.mjs` measures the phone look).
- **Captions** that match the spoken words exactly, inside the safe area, clear of the buttons (`captions.mjs`).
- **Export** 1080 x 1920 MP4 and judge that file on a phone, on its speaker: sound gives AI away before the picture does.

## 13. Check every clip before anyone sees it

Run `transcript.mjs clip.mp4 script.txt` on every clip: models add a line, drop the last word or swap one. Then:

| What went wrong | What to change |
|---|---|
| Extra words at the start or end | Shorter script, keep "nothing added", run again (often random) |
| Last word cut off | The script is too long for the seconds: cut words or add a second |
| The hand lets go of the phone | "holds the phone in one hand for the whole clip" |
| The product changes shape or label | The product sheet, one action, "a single unchanged object" |
| The face drifts from the photo | Attach the character sheet as well as the photo |
| It looks like a commercial | Remove style words; flat colours, sharp background, a phone camera |
| Rejected before it starts | The photo as a reference, not a first frame; check the file sizes |

A blind watch, with the clip and the script: report with timecodes any word added, dropped or changed; realism breaks (hands, teeth, eyes, skin, the product's shape or label, the background); anything that reads as an ad instead of a person; then the one smallest prompt change that fixes the worst problem. Fix with that change, never a longer prompt.

## 14. One ad into ten

What was built is a folder: the script, the character photo and sheet, the product sheet and the prompt that worked. Write `PIPELINE.md` in it (the exact steps, models, settings and prompts of the approved ad), then make variants that each change **one thing**: the first line, the opening action or the format. Draft every variant low and look at all of them before any full render. Keep a table beside them: variant, what changed, cost, date posted, link, and the results columns left for the maker (`guides/measure.md`). Ask before changing the character or the offer.
