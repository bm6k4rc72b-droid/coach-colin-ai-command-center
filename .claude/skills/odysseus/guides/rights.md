# Rights and safety guide

Every picture, sound, face, voice, logo and claim in a video either belongs to you or has permission to be there. A video that breaks this gets muted, blocked, demonetised or struck, sometimes months after it is posted, and three strikes on YouTube close the channel. This guide is the checklist that stops that: a rights sheet for every asset, consent for every person and voice, brands, AI labels, paid promotion, and the safety lines platforms enforce. It is done once at the plan stage and checked again before publishing.

This is practical guidance, not legal advice. For a big client, a lawsuit risk or a takedown you want to fight, ask a lawyer.

```sh
node scripts/rights.mjs --sheet rights.md                 # the rights sheet to fill in: one row per asset
node scripts/rights.mjs --scan project-folder             # files in assets/, make/ and sound/ that the sheet does not list yet
node scripts/rights.mjs --check rights.md --money yes     # every row has a licence and proof; consent, AI labels and ads disclosed
node scripts/rights.mjs --disclose --for youtube          # what this platform asks you to label: AI, paid promotion, made for kids
```

<!-- contents -->
**Contents:** The policy · The rights sheet · The licence ladder · People and voices · Brands, logos and characters · AI labels · Paid promotion · Safety lines · Three levels · No slop
<!-- /contents -->

## The policy

Every project has one rights policy, the maker's choice, asked at the purpose stage (never guessed: a project without one stops at purpose, and `rights.mjs --check` fails until it is set):

```sh
node scripts/project.mjs policy <folder> --rights copyright-free              # own work, CC0 and public domain only
node scripts/project.mjs policy <folder> --rights copyright-free --credit-ok yes   # the same, plus CC BY with its credit line
node scripts/project.mjs policy <folder> --rights licensed                    # copyrighted material too, with a licence and proof
```

- **copyright-free** allows only the maker's own work, CC0, public domain (with the year or the reason, such as a US government work), and what is made in Blender or three.js from those. CC BY (credit required) only after the maker also says yes to credit-required licences. Share-alike, non-commercial, no-derivatives, Sampling+, stock-site licences (Pexels, Pixabay) and anything bought or licensed are refused.
- **licensed** allows copyrighted material with a licence and proof, held to the licence ladder below.

The same test (`rightspolicy.mjs`) runs everywhere: `rights.mjs --check` holds every asset on rights.md to it (the rights and publish stages, and the watchdog at both), `stock.mjs` and `sounddesign.mjs find` mark every result the policy refuses as STOP and `take` refuses it, and `music.mjs find --project` leaves those tracks out.

## The rights sheet

One row for every thing you did not make yourself, and for everything you made with a tool whose terms matter (AI pictures, AI voices, stock).

| Asset | Kind | Source | Licence | Proof | Credit |
|---|---|---|---|---|---|
| music.mp3 | music | YouTube Audio Library | free, no credit needed | screenshot 2026-12-04 | - |
| harbour.jpg | image | Wikimedia Commons | CC BY 4.0 | file page link | "Photo: J. Smith, CC BY 4.0" |
| voice.wav | voice | Fish Audio, my own account | paid plan, commercial use | invoice | - |

Kinds: music, sound, footage, image, font, voice, person, brand, ai, code, data.

- **Licence** is the exact name: CC BY 4.0, CC0, public domain (with why: US work before 1930, a NASA picture), the stock site's standard licence, "my own", "written permission from ...".
- **Proof** is something you could show a platform in a dispute: the page link, a screenshot with the date, the invoice, the email. Licences change; the proof shows what it was when you took it.
- **Credit** is the line the licence asks for. CC BY needs the author, the licence and a link, in the description or on screen.

## The licence ladder

From safest to riskiest:

1. **Your own:** you shot, drew, recorded, wrote or generated it on a plan whose terms give you the rights.
2. **Public domain:** check why it is free. "Old" is not a reason; the year and the country are.
3. **CC0 and CC BY:** free with credit (BY). Read the version and the credit rule. Openverse (openverse.org, with a public API) searches millions of openly licensed images and sounds at once and gives the credit line for each.
4. **Libraries made for creators:** YouTube Audio Library, the platform's own sounds (only on that platform), stock sites with a licence you paid for or that allows your use.
5. **CC BY-NC (non-commercial):** not for a channel that earns money, sponsored videos or client work.
6. **CC BY-ND (no derivatives):** you may not cut, crop, colour or remix it.
7. **Fair use or fair dealing:** a defence a court weighs, not a permission. Short clips used to comment, criticise or teach, transformed by your work, and never the heart of the original. Platforms' automated systems do not weigh it; you dispute after the claim.
8. **"Found it on Google", "no copyright intended", "credit to the owner":** no permission at all. Saying it does not protect you.

**Music is the most claimed thing.** A few seconds of a commercial song is enough for an automatic claim. Platform sound libraries in TikTok and Instagram are licensed for use inside that app only; the same track in a YouTube upload is not covered.

## People and voices

- **Anyone you can recognise** in your footage, filmed for your video, signs a release: their name, what they agreed to, where it may be shown, the date. A phone note with their written "yes" is better than nothing; a signed form is better.
- **The Consent cell** is read by `rights.mjs --check` and by every tool that uses a face or a voice, all in the same way. Write `yes, 2026-12-01`, the day they agreed, or `invented` for a made-up person.
  - You may add how (signed release, email, by phone, on file), a link, what it covers (face only, this film only) and an end (until 30 June 2027).
  - "Email", "written" and "release" need a date, or a yes, with them.
  - A yes that names what it covers covers only that. "yes, face", "yes, photo" or "signed release, face and photo" is no yes for their voice; "yes, voice" is no yes for their face. A plain yes, one that names both, or a bare "all uses" or "everything" covers both; "all" next to a face word ("all photos", "face, all ads") stays with the face.
  - A face and a voice made together by one model (the voice is not their recording) need a yes that names "voice" itself: `yes, face and voice, 2026-12-01`. A plain yes or "all uses" is not enough there.
  - Dates: the day they agreed, or a span with its end (2026-12-01 - 2027-06-30, or until 2027-06-30). A span that has ended is a no. Two dates that are not a span, or a date still ahead, make the answer unclear.
  - An unknown word, a condition ("yes if", "once") or an end date it cannot read makes the answer unclear, and that is never a yes. Notes go in another column.
  - A yes past its end date counts as no.
- **Crowds in public** are usually fine to film in many countries; a person who is the subject of a shot is not a crowd.
- **Children:** a parent or guardian signs. YouTube asks whether a video is made for kids; answer it truthfully (`--disclose`).
- **Cloned voices and faces:** only your own, or a person's who agreed in writing to that use. Never a real person's voice or face made to say what they did not say, even as a joke, unless it is plain parody that no one could take as real, and the platform labels allow it.
- **Real people in AI pictures:** do not make a real, living person appear to do or say something they did not.

## Brands, logos and characters

- A logo or product that happens to be in a real scene is usually fine. A brand used to sell your video (in the thumbnail, the title, as if they sponsored you) is not.
- Characters, game assets, film stills and anime frames belong to their owners. A style is free to use; their characters, logos, scenes and music are not. The library's prompts describe styles without the owner's characters; keep it that way (`guides/no-slop.md`).
- Your own channel name and logo: search that no one in your field already uses it.
- **Made-up things stay made up.** Newspaper mastheads, agency seals and stamps, banknotes and coins, trading-card frames and phone designs in a picture are invented, never a real one. Money is never a real currency design.
- **Quotes** go only to the person who said them, with a source; never put words in a real person's mouth on a quote card.
- **Borders and coastlines** come from data the maker supplies or a cited source, never drawn from memory.
- **A logo** is used only by its owner or with written permission; an invented brand otherwise.
- **Brand kits** (from scenario-labs/skills, MIT): 4 to 6 colours with a job each, one recurring accent, 2 type families, one line on the voice, the logo's clear space and smallest size, and three things never to do. Make the logo once as a vector and reuse it; change its colour by editing the fill. Try three ways of building it before choosing.

## AI labels

Platforms ask you to label realistic content made or changed by AI, so viewers are not fooled. The rule of thumb across platforms: label it when a viewer could take it as a real event, a real person or a real place. Clearly fantastic, animated or stylised work, colour correction, captions and help with the script usually need no label. Run `rights.mjs --disclose --for <platform>` for the current list per platform.

These rules change several times a year. Read the platform's own help page before each upload; the sheet records what you chose and why.


A shot made on the maker's own graphics card carries its model's licence, not a tool's terms: read the model names in the shot's `local-run.json` and check each against `guides/local-ai.md` ("Licences"). Some open models forbid commercial use above a revenue line or in whole countries (MiniMax H3: not in the EU, the UK, South Korea or the USA).

## Paid promotion

If anyone gave you money, free products, a discount or a commission for the video, say so:

- in the video, near the start, in plain words ("This video is sponsored by ...");
- in the platform's paid-promotion box (YouTube: "includes paid promotion"; TikTok and Instagram: the branded content switch);
- affiliate links marked as affiliate links in the description.

In the US the FTC, in the UK the ASA and CMA, and similar bodies elsewhere enforce this against creators, not just brands.

## Safety lines

Things platforms remove or stop showing, whoever made them: dangerous stunts that viewers could copy, medical claims that go against health authorities, election and voting misinformation, real violence shown for shock, harassment of a private person, sexual content involving minors in any form, and reuploaded content with nothing new added. Shocking history (crime, war, disasters) is allowed when it informs; keep it factual, add context, and blur what is gratuitous.

**The script, read for these lines.** `node scripts/rights.mjs --risk script.txt` names, with its line number, every line that makes a health claim, promises money, shows something a viewer could copy and get hurt, or uses a proof word ("clinically proven") with no proof; with `--for douyin` (or another China platform) also a line that sends viewers to another app. `rights.mjs --check` reads the `script.txt` beside the sheet by itself, so the rights stage stays open while a line is unread. A line the maker keeps on purpose (a false claim quoted to debunk it) goes in the sheet under `## Risky lines kept`: `| the whole line | why it is fine |`; reword the line and the reason no longer covers it. It is a word check written here on 2026-12-21, not any platform's rule text: a clean result is not a platform's yes, so read the platform's own community guidelines before posting. Idea from liuxingqitd/content-risk-detector (MIT).

## Three levels

- **First video:** use only your own work, YouTube Audio Library music and CC0 pictures. Write the rights sheet anyway; it takes five minutes.
- **Getting good:** keep one rights sheet per video and a list of sources you trust. Get releases from anyone you film. Learn the licence ladder by heart.
- **Pro:** licences and releases filed with every project (`archive.mjs --pack` keeps them), a contract for every collaborator that says who owns what, the paid-promotion and AI labels set before upload every time, and a lawyer's template for client work.

## No slop

- Reposted clips with a voice on top are "reused content" and do not earn; they also get claimed.
- "No copyright intended" in a description is a sign the maker did not check.
- Fake AI news clips, fake celebrity endorsements and fake real-event footage cost channels; label or don't make them.

**Hand on:** `rights.md` where `rights.mjs --check` passes, checked again the day before posting.
