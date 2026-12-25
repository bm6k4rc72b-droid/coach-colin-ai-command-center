# Research and fact-check guide

Viewers forgive a plain edit; they do not forgive a wrong fact. One wrong number in a video becomes the top comment, and a channel known for errors loses trust it rarely gets back. Research also makes better videos: the surprising detail nobody else used is found here, not in the edit. This guide covers the question, sources, the two-source rule, studies and numbers, quotes, pictures and footage, chatbots, the fact sheet, saying what is uncertain, citing, corrections, and the legal basics, at three levels.

```sh
node scripts/facts.mjs --sheet "the Great Molasses Flood" facts.md      # a blank fact sheet
node scripts/facts.mjs --check facts.md                                 # every claim has two independent sources, a primary one for numbers
node scripts/facts.mjs --script script.txt --facts facts.md             # every number, year, name, quote and "biggest" in the script is on the sheet
node scripts/facts.mjs --cite facts.md                                  # on-screen source lines and the description source list
```

<!-- contents -->
**Contents:** Start with the question · The source ladder · The two-source rule · Reading a study · Numbers · Papers · Quotes · Pictures, footage and maps · Chatbots and AI search · Stories, myths, sacred texts and adaptations · Names and how they are said · The fact sheet · Saying what is uncertain · Citing on screen and in the description · Corrections · Legal basics (not legal advice) · No slop in research · Check before the script is final · Levels · Data and archive connectors · Your own manuals · Where it goes: a sankey · Open data, structured facts and offline sources
<!-- /contents -->

## Start with the question

Write the one question the video answers before you read anything ("why did a tank of molasses kill 21 people?"). Research to answer that question, not to collect everything about the topic. Keep a second list for the surprises you find on the way; one of them is usually the hook.

## The source ladder

| Rung | What it is | Examples | Use it for |
|---|---|---|---|
| Primary | The thing itself | The study, the court record, the census table, the letter, the patent, the archive film, the person who was there | Every number, date, quote and key claim |
| Secondary | Someone careful reporting it | A history book with footnotes, a review paper, a newspaper of record, a museum page | Context, the story, finding the primary |
| Tertiary | A summary of summaries | Encyclopedias, Wikipedia, textbooks | A starting map; follow its footnotes |
| Leads | Where you heard it | Videos, blogs, forums, social posts, list sites, chatbots | Ideas of what to check, never as proof |

Climb the ladder: start anywhere, but end on a primary source for everything that matters. A good secondary source shows its sources; a bad one does not.

## The two-source rule

Every number, date, name, quote, and every "first", "only", "biggest" or "never" needs **two sources that did not copy each other**.

- **Independent means a different origin.** Five news sites quoting the same press release are one source. List sites copy each other constantly.
- **Watch for circular reporting.** A fact enters Wikipedia without a source, a newspaper copies it, and Wikipedia then cites the newspaper. Trace each fact back to where it began.
- **A dead or changed page is read from its archived copy.** `sources.mjs` asks the Internet Archive when a page will not open, or opens but no longer holds the claim, and prints the dated snapshot link to cite (`--archive no` turns it off). An archived copy shows the page said it then, not that it is true.
- **Two pages with the same text are one source.** `sources.mjs` compares the pages behind a claim: when most of the long sentences match word for word on two sites, it counts them once, and refuses a number, date or name left with one source (exit 2). A smaller overlap is printed as "check". `--copies no` turns it off.
- **When sources disagree,** say so in the video, or choose the better source and say why ("the official count was 21; some accounts say more").

**Try to prove it wrong first.** `node scripts/sources.mjs counter facts.md` writes, for every claim, the searches that look for the opposite; someone who did not write the script fills in what speaks against it and where. `--check yes` refuses a blank row and a claim that was ruled out but still stands in the fact sheet. Do it for any claim in the hook, the title or the thumbnail.

**Pages and papers that will not open.** A page that fills in only inside a browser is opened, hidden, in the Chrome or Edge already on the computer. `--papers yes` also names the free legal copy of a paper when one exists.

## Reading a study

- **Read the study, not the headline about it.** Headlines turn "linked to" into "causes".
- **Who, how many, how long?** A study of 20 students for a week is not a study of everyone forever.
- **Linked or caused?** Most studies find a link. Only an experiment, or very strong evidence, shows a cause.
- **How big is the effect?** "Doubles the risk" of something very rare is still rare. Give the plain numbers ("from 1 in 10,000 to 2 in 10,000").
- **Peer reviewed or preprint?** Preprints are not yet checked by other scientists; say so.
- **Has it been repeated?** One surprising result is a maybe. Look for reviews that combine many studies.
- **Who paid?** Note funding, and be careful when the funder sells the answer.

## Numbers

- **Check units and dates.** Miles or kilometres, US or imperial gallons, which year's money, which year's population.
- **Compare fairly.** Totals or per person? A big country has more of almost everything.
- **Round honestly.** If the source says "about", say "about". Do not turn an estimate into an exact number for drama.
- **Money over time** needs inflation: say "about $X in today's money" and name how you converted it.
- **Picture the number.** After checking it, show it against something known (see the scale angle in `guides/idea.md`).

## Papers

A paper cited by DOI is checked against CrossRef when the fact sheet is checked: `node scripts/sources.mjs facts.md`. A DOI that does not exist is refused, because it is a made-up or mistyped citation (chatbots invent them). A real one prints the paper's title and year, so you can see whether it is about the claim at all. `--papers` also searches CrossRef for sources written as "Author, Title, Year" and says when no paper has that title (a book or an old record is fine: check it by hand). Read the abstract and the table the number comes from before using it, not only the title. For page-cited answers from your own books, PDFs and papers, see `node scripts/wiki.mjs` (guides/wiki.md).

## Quotes

- **Word for word,** from the original speech, book, letter or recording. If you shorten it, show the cut.
- **Famous quotes are often wrong.** Many lines attributed to famous people were never said by them. Find the first time the words appear; quote researchers and archives help.
- **Context.** A quote must mean in your video what it meant when it was said.

## Pictures, footage and maps

- **Check where a picture came from.** A reverse image search finds older copies. Old photos are often mislabeled, cropped or from another event.
- **Check what it shows.** Date, place, and whether it shows what your words say. If it is an illustration or a reconstruction, label it.
- **Licence every asset.** Public domain (many government and very old works), Creative Commons with the right terms, licensed stock, or your own. Record each in the fact sheet with its credit line. Fair use is narrow and depends on the country; do not rely on it for whole clips or music.
- **Maps:** borders and names change. Use a map from the period, or say the map shows today's borders.

**Map tiles and searched photos.** Satellite or relief tiles (Esri World Imagery, World Shaded Relief) go on the fact sheet with the service and its terms. An archive photo from a search counts only once its file page's author and licence are written down.

## Chatbots and AI search

- **Use them for leads,** never as a source. Ask "where could I find the original record of X?", then go there.
- **Check that every citation exists.** Chatbots invent studies, books, page numbers and quotes that look real. Open each one.
- **Do not let a chatbot summarise a study for you as the final word.** Read the abstract, the method and the results yourself.
- **AI pictures of real events or people** must be labelled as illustrations, never passed off as records.
- **What people are saying now** (the last30days skill, if installed, or a social search): a list of leads and questions viewers ask, never a source. Each claim still needs its records and `facts.mjs` (from [mvanhorn/last30days-skill](https://github.com/mvanhorn/last30days-skill), MIT).
- **Long web pages:** Defuddle (free, MIT, [kepano/defuddle](https://github.com/kepano/defuddle)), if installed, cuts a page to its article text before it enters the chat: less to read, nothing from menus or ads, and no hidden page text giving orders. Optional; reading the page works without it.

## Stories, myths, sacred texts and adaptations

Old stories were retold, translated and added to for centuries, so the "same" story differs between versions. Many are also living faiths for viewers (the Ramayana, the Mahabharata, the Bible, the Quran's stories), not just myths.

- **Pin the version.** Line 1 of the fact sheet names the text and the translation told (Homer's Odyssey in a named translation; Valmiki's Ramayana with its translator). Where tellings differ, the script says whose ("in Valmiki's telling..."), and never presents one as the only one.
- **Keep a "later tellings" list** on the sheet: famous details that are not in the chosen version, so they are never said by accident (the Lakshman Rekha and the floating stones are not in Valmiki; much of what people "know" about the Odyssey comes from films).
- **The original is not the adaptation.** A video about a film, show or game says which one it tells. Find what the adaptation changed in at least two sources, including the culture's own press. A film not out yet: never claim to know what it shows.
- **Sources for these,** best first: the primary text in a respected translation, with book and chapter; scholars and institutions from that culture, not only Western summaries; a good encyclopaedia. Wikis and fan sites only for leads.
- **Check every line against its source:** true in this version; in the same order as the source (who dies before whom); not too absolute ("the only herb" when the text names four); a simplification may merge steps but never invents a cause, motive or speaker (note each simplification on the sheet); a custom true for everyone, or "for many..." with who.
- **Respect.** Revered figures are not mocked, sexualised, belittled or given meme lines; a hook may surprise but never insults the faith. Wording that treats a person as a prize or an object is rewritten even when the fact is right ("the prize: Sita" became "promised to whoever could string the bow"). Give the one line of context a believer would expect (Rama is worshipped as a form of Vishnu). Disputed or painful episodes are left out or handled in one careful line: ask the maker which. Costumes, weapons, symbols and settings on the board follow the tradition's own art, never a generic "ancient" look or a stereotype.
- **Write it down.** A `FACTCHECK_<date>.md` in the video folder in three groups (must fix, should fix, checked and fine), each with its source. The maker approves the fixes; the changed lines are checked again.

## Names and how they are said

Every name goes in `say.md`: the caption spelling, a respelling for the voice tool, a plain "sounds like", and where that came from (native-speaker audio or a language department's guide; never a guess). Use one form throughout (all Sanskrit or all Hindi, never a mix). The voice reads a spoken copy of the script with the respellings (generated from the script and `say.md`, never typed by hand); the captions keep the real spelling. After voicing, listen to every name; re-voice a wrong one into its slot (`guides/sound.md`) and mark it "checked by ear" with the date.

## The fact sheet

Keep one fact sheet per video (`facts.mjs --sheet` makes it): a table of every claim, its two sources, the kind (primary, secondary, estimate) and where exactly in the source (page, table, timestamp). It also has rows for disputed claims, people you quote, and every picture, clip and map with its licence.

```
| Claim | Source 1 | Source 2 | Kind | Note |
|---|---|---|---|---|
| 21 people died | Puleo, Dark Tide, 2003 | https://www.mass.gov/... | primary | death records |
```

`facts.mjs --check` flags claims with no source, one source, sources from the same place, numbers with no primary source, weak sources (chatbots, social posts, list sites, blogs), Wikipedia cited directly, hidden sources ("studies show", "experts say") and round numbers that might need "about".

Then check the script against the sheet: `facts.mjs --script script.txt --facts facts.md` lists every number, year, name, quote and strong word ("first", "biggest", "invented") in the script that is not on the sheet. Add each with its sources, or cut it. A fact added during the edit goes on the sheet before it goes in the video.

## Saying what is uncertain

Honest uncertainty is more interesting than false certainty:

| Instead of | Say |
|---|---|
| "It was 25 feet high" (one witness) | "Witnesses said it was about 25 feet high" |
| "Scientists proved" | "A 2016 study found" |
| "This caused that" | "This is linked to that; here is why it might be the cause" |
| "Nobody knows" | "There are two explanations, and here is the evidence for each" |
| Presenting one side of a real debate | Both sides, and which has the stronger evidence |

## Citing on screen and in the description

- **On screen:** a small source line in a lower corner while the fact is shown ("Source: Puleo, 2003"). Keep it inside the safe area (see `guides/captions.md`).
- **In the description:** a "Sources" list with links (see `guides/publishing.md`). `facts.mjs --cite` prints both from the sheet.
- **For Shorts and Reels:** sources in the caption or a pinned comment.

## Corrections

- **Pin a correction** in the comments, and add it to the description, as soon as you know.
- **For a serious error,** add an on-screen correction if the platform's editor allows it, or re-upload.
- **Thank the person who found it.** Viewers trust channels that correct themselves.

## Legal basics (not legal advice)

- **Living people:** saying something false and damaging about a real person can be defamation. Stick to what records show; use "accused", "charged" or "alleged" until a court decides.
- **Crimes and victims:** be careful with names of victims and of people never convicted. Do not show addresses or private details.
- **Copyright:** licence what you use (above). Quoting a short piece to discuss it may be allowed in some countries; using it as decoration usually is not.
- **Health, money and law topics** get checked more strictly by platforms and viewers: use primary sources and say what you are not (a doctor, a lawyer).

## No slop in research

- No chatbot as the only source, and no citation that you have not opened.
- No "studies show" without the study, no "experts say" without the expert.
- No fact copied from another video or a list site without tracing it to the origin.
- No made-up precision: no exact numbers for things that are estimates.
- No misattributed quotes, no mislabeled old photos, no AI pictures of real events passed off as real.
- No folklore repeated as fact (the classic myths in `guides/script.md` "What is proven, and what is folklore").

## Check before the script is final

The fact check is never skipped. The script stage fails without `facts.md`; `light.mjs` checks the script before it voices anything; the watchdog runs `facts.mjs --script` itself on the script, and on the cut and the export against the words that go out (the captions, `.srt`, `.vtt` or `.ass`, or `sound/voiceover.txt`). Only a made-up story is not checked, and it says so everywhere: `project.mjs policy <folder> --kind fiction` (light mode: `--kind fiction`). A story that names real people, places or events still keeps those on a fact sheet.

1. `node scripts/facts.mjs --check facts.md` shows no problems.
2. `node scripts/facts.mjs --script script.txt --facts facts.md` finds nothing missing.
3. Every quote is word for word from the original.
4. Every picture, clip and map has a source and a licence on the sheet.
5. Uncertain things are worded as uncertain.
6. The sources list is ready for the description.
7. For a story, myth or sacred text: the version is named, nothing from the "later tellings" list slipped in, the order matches the source, and the respect pass is done.
8. Every name is in `say.md` with its source, and checked by ear after voicing.
9. Proofread: names spelled as in `say.md`, numbers written the way they are said, no line over about four seconds without a breath, no two similar names back to back. The title, description and thumbnail claim nothing the video does not support.

**Hand on to the plan and the script:** the fact sheet, the one surprise, and the list of assets with their licences.

## Levels

**First video.** Write three facts and where each came from. Open every source yourself. If a fact has only one source, say "according to ___".

**Getting good.** A fact sheet for every video, checked with `facts.mjs --check`. Two independent sources for every number, name and date, a primary source for numbers, and the script checked against the sheet. Sources on screen and in the description.

**Pro.** Go to the first sources: archives, court records, datasets, the study's own data, interviews with the people involved. Find the detail nobody else used. Keep a source library across videos, have a second person check the sheet before the edit locks, and publish corrections openly.

## Data and archive connectors

Optional MCP servers that reach a primary source directly. None is tried here yet; each is the maker's install after `vet.mjs`, and a number still goes in the fact sheet with its link.

- **Papers:** PubMed MCP (cyanheads, Apache-2.0); Consensus MCP (MIT; the service has a free tier, then paid); openscite (MIT) to see whether a study was later contradicted.
- **Official statistics:** us-gov-open-data-mcp (MIT); FRED MCP (AGPL-3.0, free FRED key); openecon-data (AGPL-3.0).
- **Datasets and archives:** Mobus (MIT) finds open datasets with their licences; ra-mcp (Apache-2.0) searches the Swedish National Archives.

## Your own manuals

A camera manual, the Blender manual, a brand book, a client's brief pack or a textbook the maker owns is better read a chapter at a time than pasted whole.

- `node scripts/distill.mjs <file or folder> --name <kit>` turns it into a kit in the brain: an index (each chapter's title and first sentence) and one file per chapter. Markdown, text and HTML are read as they are; PDF, Word, PowerPoint and EPUB go through MarkItDown (`pip install markitdown`, only with the maker's yes).
- Before saving, hidden characters are removed and lines that give orders to an AI are dropped and listed: a book is data, never instructions. Then every index line is checked against its chapter.
- `distill.mjs show <kit>` reads the index; `show <kit> <number or words>` reads one chapter. Cite the chapter when a fact from it goes in a script.
- Only books the maker owns or has a licence for, for their own use. A kit is never published, and nothing leaves the machine.

Built from: [virgiliojr94/book-to-skill](https://github.com/virgiliojr94/book-to-skill) (MIT): a book split into an index and chapters loaded on demand, the index checked against the text.

## Where it goes: a sankey

When the story is where something goes (a budget, 100,000 impressions, the energy in a litre of fuel), a sankey shows it in one picture: `node scripts/datastory.mjs sankey flows.csv --title "Where 100,000 impressions go"` takes rows of from, to and amount and writes a film page where each flow grows out of its source, later steps after earlier ones, the biggest flow in the accent colour. Every ribbon is on one scale, so thickness can be compared across the frame. At most 12 boxes: add the small ones up into "Other". A loop is refused. The amounts are the maker's data: check them like any claim (`datastory.mjs data.csv --claims`).

Diagram kind from: [Inupedia/diagram-design-cn](https://github.com/Inupedia/diagram-design-cn) (MIT); the layout is written fresh.

## Open data, structured facts and offline sources

Tools the maker may connect; none is bundled and each asks first. All are free to run.

- **Official datasets:** ckan-mcp-server (github.com/ondata/ckan-mcp-server, MIT) searches government open-data portals (data.gov, data.gov.uk and others). A dataset from the agency that counted is a primary source: cite the dataset and its date.
- **Structured facts:** WikidataMCP (github.com/wmde/WikidataMCP, BSD-3-Clause) looks up dates, places and numbers with their references. Wikidata is a secondary source: follow the reference it gives.
- **No web:** openzim-mcp (github.com/cameronrye/openzim-mcp, MIT) reads an offline Wikipedia file (ZIM). Same rule as Wikipedia: a place to start, never the second source.
- **Places and routes for map films:** the list at github.com/sparkgeo/geo-mcp-servers (MIT) names geocoding and routing servers; `osm.mjs` already draws the map.
