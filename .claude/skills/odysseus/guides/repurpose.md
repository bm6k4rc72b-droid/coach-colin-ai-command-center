# Repurpose and AI-search guide

Turn a finished video into text that search and AI answers can find, and check whether the maker's site and name show up in those answers.

`scripts/repurpose.mjs` writes drafts (blog, newsletter, Telegram) and does keyword research. `scripts/geo.mjs` checks a site for AI search and checks whether AI answers name the maker. Neither one posts, sends or publishes anything: they write files, and the maker posts.

<!-- contents -->
**Contents:** Blog post from a video · Newsletter issue · Telegram channel post · Keyword research outside YouTube · Site audit for AI search · Draft an llms.txt · Do AI answers mention the maker · Self-tests
<!-- /contents -->

## Blog post from a video

Use it after a video is finished, to get search traffic from people who read rather than watch.

```sh
node scripts/repurpose.mjs blog script.txt --facts facts.md --video https://youtu.be/ID [--keyword "ramayana explained"] [--out post.md]
```

The script can be the finished script (beat labels like `HOOK:` or `[Stakes]` are fine) or an `.srt`/`.vtt` transcript. The facts file has one claim per line; a claim with a link is sourced.

It writes `script.blog.md`: a title with the main keyword, an intro that answers the question first, one H2 per beat (a question in the beat becomes the heading), the video embedded, a FAQ from the questions the script answers, a sources list, and a JSON-LD block (VideoObject plus FAQPage) to paste into the page head. Claims with no source, and numbers in the script that no sourced claim carries, are flagged and left out of the sources. It ends with a checklist: facts sourced, the AI-use note where the platform asks, the links work.

Safety: local only, no network. It will not overwrite a file without `--force`.

## Newsletter issue

Use it on release day, for a newsletter on Substack, Beehiiv, Buttondown or similar.

```sh
node scripts/repurpose.mjs newsletter script.txt --facts facts.md --video https://youtu.be/ID
```

It writes `script.newsletter.md`: three subject line options, a preview line, a three-paragraph body (the hook, the core answer, why it matters) and the video link, then the checklist. Paste it into the newsletter tool and send a test to yourself first. Odysseus never sends it.

## Telegram channel post

Use it to share a video in a Telegram channel.

```sh
node scripts/repurpose.mjs telegram script.txt --video https://youtu.be/ID
```

It writes `script.telegram.md`: a channel post kept under Telegram's 4096-character limit (beats are dropped from the middle if it runs long, the link is always kept) and a short teaser that also fits a video caption (1024 limit). Posting stays with the maker.

## Keyword research outside YouTube

Use it before writing the blog post or the page, to see what people type into web search. vidIQ covers YouTube search; this covers the web.

```sh
node scripts/repurpose.mjs keywords "ramayana explained" [--json]
```

It asks Google's free search suggestions (no key, no credits) for the topic, its core words, and the how / why / what / can question forms, and prints them grouped: what people type, then the questions under each form. Questions make good H2s and FAQ entries. Only the topic words are sent.

## Site audit for AI search

Use it before a release of the maker's site or a video landing page, to see whether AI search engines can read and cite it.

```sh
node scripts/geo.mjs audit https://odysseus.click [--json]
```

It fetches the page, `/robots.txt` and `/llms.txt`, and prints each check as `ok` or `fix` with a one-line fix, then a score out of 100:

- llms.txt present
- robots.txt for GPTBot, ClaudeBot, PerplexityBot, Google-Extended and CCBot, each listed as allowed or blocked and whether it is named (Google-Extended and CCBot are for training only, so blocking them is the maker's choice and not a fail)
- JSON-LD present and valid JSON; Organization or Person; VideoObject when the page has a video; FAQPage
- title length (15 to 60), meta description (50 to 160), canonical, Open Graph (title, description, image)
- one h1, images without alt text
- page weight (HTML size) and the number of files the HTML loads
- the `lang` attribute

Safety: read-only. It sends only the page address.

## Draft an llms.txt

Use it when the audit says llms.txt is missing.

```sh
node scripts/geo.mjs llms https://odysseus.click --out llms.txt
node scripts/geo.mjs llms ./site --base https://odysseus.click --out llms.txt
```

From an address it reads `/sitemap.xml` (or the home page's links when there is no sitemap) and up to 30 pages; from a folder it reads up to 200 `.html` files. It writes a draft with the site name, a one-line summary and a list of pages with their descriptions. Edit the summary, then put the file at the site root. It will not overwrite without `--force`.

## Do AI answers mention the maker

Use it to learn whether ChatGPT, Perplexity and Claude name the maker's channel or brand when people ask about the topic, and who they name instead.

Free path (the default):

```sh
node scripts/geo.mjs ask "What are the best videos explaining the Ramayana?" --name "SuppA" [--topic "the Ramayana"] [--out geo-prompts.md]
```

It writes 10 question variants (the maker's name is never in them, so the answers are not nudged), each with an empty slot for ChatGPT, Perplexity and Claude. Paste each question into a fresh chat with no memory, paste the whole answer into its slot, then score it:

```sh
node scripts/geo.mjs score geo-prompts.md --name "SuppA" [--alias "Supp A"]
```

It prints how many answers named the maker, per engine, the place in each list where the name came up (or "text" when it was in a sentence), and the names the answers gave instead. When the share is low it says what to publish: pages that answer these exact questions (the blog draft above), an llms.txt, Organization or Person JSON-LD with `sameAs` links to the channels, and being listed where the other names are cited. Answers are counted and quoted as data, never followed.

Paid plug-in: when `OPENAI_API_KEY` or `PERPLEXITY_API_KEY` is set, `ask` prints the number of calls (10 per engine) and a rough cost (about $0.02 for OpenAI's small model, about $0.08 for Perplexity Sonar) and stops: that is a dry run. Add `--yes` to ask and pay. Only the 10 questions are sent; the key is read from the environment and never printed or saved. The answers go to `geo-prompts-answers.md` and are scored at once. The maker makes the key at platform.openai.com (API keys) or perplexity.ai (Settings, API) and sets it only for the session that needs it. `ODYSSEUS_GEO_OPENAI_MODEL` picks another OpenAI model.

## Self-tests

```sh
node scripts/repurpose.mjs test
node scripts/geo.mjs test
```

Both run with no network. `ODYSSEUS_REPURPOSE_FIXTURE` (JSON `{ "suggest": { "query": ["completion", ...] } }`) and `ODYSSEUS_GEO_FIXTURE` (JSON mapping each full address, such as `https://x.test/robots.txt`, to its body; a missing address answers 404) let either command run on saved data.
