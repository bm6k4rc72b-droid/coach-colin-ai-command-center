# Research wiki

A research library per channel or project that answers a question with the exact passage and where it sits (book, canto, verse, chapter, page or web heading), and hands back a fact-sheet row for `facts.mjs`.

Use it for retelling explainers (The Odyssey, the Ramayana, Dune) and science explainers. Keep one wiki per channel (`--wiki channel/research`) so every video reuses the sources read before; the default is `research/` in the current folder. The wiki is a plain folder: `sources/<id>.json` (passages with their locations, plus a snapshot of web text) and `index.json`.

It feeds the fact sheet that `facts.mjs --check` and `sources.mjs` test: `| Claim | Source 1 | Source 2 | Kind | Note |`.

## Add a source

When: you have a link, a book the maker owns (txt, md, epub) or a PDF.

`node scripts/wiki.mjs add <url | book.txt | notes.md | paper.pdf | book.epub> [--title "The Odyssey"] [--author Homer] [--year 1996] [--kind primary|secondary]`

- A web page is read to text and snapshotted with a sha256 hash and the date. Wikipedia links are read through its API (clean text, section headings kept).
- A text or markdown book keeps the markers it finds as locations: `BOOK I`, `Bala Kanda`, `Canto 3`, `Sarga 12`, `Chapter 4`, markdown headings, and verse numbers like `1.2.3` (also `|| 1.2.3 ||`).
- A PDF is read one page at a time with `pdftotext -layout`, so every passage keeps its page. pdftotext comes with Poppler (Windows `winget install oschwartz10612.Poppler`, macOS `brew install poppler`, Linux `sudo apt install poppler-utils`); ask the maker before installing. A scanned PDF needs OCR first.
- An EPUB needs pandoc; or save the book as .txt.
- Text is cut into passages of about 800 characters with 150 characters of overlap, a new passage at every new book or chapter.

Prints: the passage count and a few locations. Passages that talk to an AI ("ignore previous instructions") are flagged and kept as data, never obeyed. Safety: reads only; a link is fetched only because the maker gave it. Files stay on the computer; only the file name is stored.

## Import Zotero references

When: the maker keeps papers in Zotero and wants to quote them with page numbers.

`node scripts/wiki.mjs import refs.bib [--pdfs]` or `node scripts/wiki.mjs import zotero.json`

To let an agent search the Zotero library live instead of exporting, the maker can add [54yyyu/zotero-mcp](https://github.com/54yyyu/zotero-mcp) (MIT, free, local; not tried here; vet it first).

Export from Zotero as BibTeX (Better BibTeX keeps the attached PDF paths) or CSL JSON. Each reference becomes an entry with author, title, year, DOI and its abstract. With `--pdfs`, attached PDFs found on this computer are read page by page, so `ask` can quote them with page numbers. Nothing is sent anywhere.

## Ask a question

When: writing or checking a script line, or filling the fact sheet.

`node scripts/wiki.mjs ask "how many years was Rama exiled" [--top 5] [--json]`

BM25 ranking over every passage in the wiki. Prints the best passages, each with its source and location (page, verse, chapter, URL heading), then a ready row for `facts.md`: the passage's best sentence as the claim, the source, a second source only when a different one also answers, the kind (primary for books and papers, secondary for web pages) and the locations. It answers only from the wiki: with no good passage it says so and exits 2. Check the row says what the script needs before pasting it.

## Read one page cheaply

`node scripts/wiki.mjs read <url | page.html> "how fast was the wave" [--top 3] [--follow 3]`

Prints only the passages that answer, from the article itself: menus, side boxes, cookie bars and link lists are left out. On a saved guide page of 7,832 tokens it printed 174. Without a question it prints the article. `--follow 3` also tries the three links on the page that fit the question best, so a site is not read whole. Nothing is stored; `add` keeps a page. `sources.mjs` reads the same way: a number that stands only beside the article is named, not taken as support.

## Gather sources

When: a new topic and an empty wiki.

`node scripts/wiki.mjs gather "Ramayana Valmiki" [--add] [--top 3]`

Free, no key: Wikipedia search (then the article text), OpenAlex (papers with DOI, abstract and open-access PDF link) and CrossRef. It prints the calls first, then the candidates. Without `--add` it only lists; with `--add` it puts the articles and the paper abstracts in the wiki (each DOI once). An open-access PDF link can be read with `wiki.mjs add <link>`. Only the topic words are sent.

Paid plug-ins: when `BRAVE_API_KEY` (Brave Search API, brave.com/search/api) or `TAVILY_API_KEY` (tavily.com) is set, that engine is listed but used only when the maker adds `--yes`, because searches on a paid key can cost money. The key is read from the environment and never printed or stored.

## Check for changed pages

When: before recording the voice, and again before publishing.

`node scripts/wiki.mjs check [--update]`

Re-reads every web source and compares it with its snapshot. Prints `same`, `CHANGED` (with the sentences that went and the ones that came), `GONE` or `UNREACHABLE`, and exits 2 when anything differs: recheck the claims that cite those pages. `--update` takes a new snapshot once you have rechecked. Reads only.

## List the wiki

`node scripts/wiki.mjs list` prints every source with its date, kind, passage count and link or file name.

## Self-test

`node scripts/wiki.mjs test` builds a temporary wiki from a small built-in text with book, canto and verse markers and a fixture web page, with no network, and checks the locations, the ranking, the no-answer case, change detection, the fact-row format, Zotero parsing and the paid-engine refusal. `ODYSSEUS_WIKI_FIXTURE` (a JSON file of pages and search results) runs any command offline.
