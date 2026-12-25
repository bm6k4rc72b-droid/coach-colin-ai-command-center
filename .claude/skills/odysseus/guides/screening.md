# Test screening guide

You can't see your own video fresh. You know every word, so you never get lost, never get bored and never miss the point. A test screening shows the finished cut to a few people who have never seen it, before it is published, and watches where they drift, where they get confused and what they think it was about. Film studios, ad agencies and the biggest YouTube channels all do it. It costs an evening and catches the problems the numbers would show you a week too late.

```sh
node scripts/screen.mjs --sheet screening.md --seconds 45 --script script.txt   # how to run it, the questions, and a table to fill in
node scripts/screen.mjs --read screening.md --script script.txt --promise "why bridges fall"   # where viewers drifted, the line at that second, and what to fix
```

## Who to show it to

- **3 to 5 people.** One opinion is noise; by the fifth, the same problems repeat.
- **People like your viewer**, not people who love you. A friend who never watches your kind of video is a weak test; a stranger from your niche is a strong one.
- **Not other makers only.** They watch the craft, not the story.
- **New eyes every time.** Someone who saw the last cut knows too much.

## How to run it

1. Play it **on a phone**, at the size and sound level it will really be watched at. For a Short, hold the phone upright.
2. **Say nothing first.** Not what it is about, not "it's rough", not "wait for the end". The real viewer gets no introduction either.
3. **Watch their face, not the screen.** Write down the second they look away, reach for their own phone, smile, frown or lean in. A timer on your own phone, started with the video, makes this easy.
4. **Don't explain during it.** If you have to, that moment fails.
5. **Ask after, in this order**, and write down their words, not your summary:
   - What was it about, in one sentence?
   - Was there a moment you got bored or lost? Where?
   - What was confusing?
   - What will you remember tomorrow?
   - Would you send it to someone? Who?
6. **Don't argue.** "You missed it, it was at 0:20" teaches you that 0:20 didn't land.

Follow-up questions by an AI interviewer: [linxule/openinterviewer](https://github.com/linxule/openinterviewer) (MIT, free to self-host, the model calls cost; not tried here) asks each test viewer follow-ups after the fixed five. The maker runs it; viewers must be told an AI is asking.

Online: share an unlisted link with people who will watch while you are on a call, or ask them to note the second they would have swiped. Platforms' own private test tools (YouTube's test and compare for thumbnails, Instagram's trial reels shown to non-followers) test packaging and the first seconds on real strangers; use them as well, not instead.

**Notes on the words, before there is a film.** `node scripts/notes.mjs <project> page script.txt` makes one page to send to a client or a friend: they click a line, write what should change, cut it or keep it, and press "Copy my notes". Put what they send back in a file, and `notes.mjs <project> import notes.txt --by client` turns it into open notes, each tied to its line even after the script moved. The page works offline and sends nothing.

## Reading it

`screen.mjs --read` does the counting:

- **Drift points:** two or more people drifting within the same three seconds is a real problem, not taste. It prints the script line at that second.
- **Confusion:** the same, for "lost" or "confused".
- **The summary test:** if their one-sentence summary doesn't match your promise, the promise is not landing. It compares their words with `--promise`.
- **Would share:** fewer than half saying yes means the payoff is weak.

What to change, by what you find:

| Found | Usual fix |
|---|---|
| Drift in the first 3 seconds | The hook: show the payoff picture first, cut the warm-up (`guides/script.md`) |
| Drift in the middle | A stretch with no change: cut it, add a rehook, or show instead of tell (`pace.mjs`) |
| Confused at one line | One idea too many, or a word they don't know. Simplify or show it |
| Wrong summary | The promise is said too late or not at all. Say it in the first line and the last |
| Nobody would share | The ending explains instead of paying off. End on the surprise |

Change what two or more people agree on. Leave what only one said, unless it is a fact error.

## Three levels

- **First video:** show it to two people on your phone and ask the five questions. Fix the worst moment only.
- **Getting good:** 3 to 5 people from your niche, the sheet filled in, and one re-cut before posting.
- **Pro:** a screening before every video, a pool of fresh viewers, the drift points compared with the retention line after posting (`measure.mjs --retention`) to learn which predictions held.

## No slop

- Showing it only to people who will say "it's great" is not a screening.
- Asking "did you like it?" gets politeness. Ask where they drifted.
- Fixing everything anyone said makes a committee video. Fix what repeats.

**Hand on:** `screening.md` with at least three viewers, read by `screen.mjs --read`, and the changes made or decided against.
