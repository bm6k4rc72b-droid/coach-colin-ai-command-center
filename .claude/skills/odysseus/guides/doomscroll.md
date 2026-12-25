# Doomscroll: what people are posting about a topic right now

Read this when the maker asks what is happening on a topic, wants fresh ideas from this week, or the trend scout is due (`parts/loop.md`, "Trend scout"). `scripts/scroll.mjs` does the scrolling so the agent reads one ranked list instead of fifty tabs. Reddit, Hacker News and YouTube are free; TikTok, Instagram and X come by one of the routes below, the free one first.

**Checked: 2026-12-10** against the Reddit public JSON listings, the Hacker News Algolia API, the YouTube Data API v3 docs, the Instagram Graph API hashtag search docs and the public treg.to catalog. Reddit blocks its public JSON on some networks (a 403 page saying "blocked by network security"); the scroll then runs without Reddit and says so in the coverage line. Recheck with `fresh.json` every 90 days (treg prices every 30).

## The five steps

1. **Plan.** `node scripts/scroll.mjs plan "<topic>" [--subs a,b] [--accounts a,b] [--vidiq yes]` turns the topic into 3 to 6 keyword searches, 2 to 4 subreddits and 2 to 3 hashtags, lists any named accounts, and prints the route for TikTok, Instagram and X with the order it tried (pass `--vidiq yes` when the vidIQ connector is on). Time words ("today", "this week", "latest", a year) are left out of the searches: the window is set by `--since` (24h by default, or 7d). It writes `scroll-plan.json` in the output folder. Read it and fix it before the run: better searches, subreddits that really exist, the accounts worth watching. The run reads the edited file.
2. **Fetch.** `node scripts/scroll.mjs run "<topic>" [--since 24h|7d] [--subs a,b] [--add file.json] [--top 60] [--out dir]`. The script calls the free sources itself, with read-only GETs and a plain User-Agent that names no one:
   - **Reddit** public JSON: each search, and the top posts of each subreddit for the day or week. It waits between calls, slows down when Reddit says few calls are left, and stops at the first 429.
   - **Hacker News** through its Algolia search, stories inside the window.
   - **YouTube** Data API v3 (search, then the view, like and comment counts), only when the shell has `YOUTUBE_API_KEY`. Without it YouTube is skipped and the coverage line says how to get a free key: Google Cloud console, enable "YouTube Data API v3", create an API key (10,000 units a day free; one search costs 100, so the script runs at most 3).
   - **TikTok, Instagram and X** by their route (next section). `--sources reddit,hn` keeps only the named sources (`--sources none` with `--add` runs fully offline).

   Keys and tokens are read from the maker's own shell only. Never ask the maker to paste one in chat, never write one to a file, never print one.
3. **Merge and score** (the script). Posts older than the window go. Duplicates go: the same link (www, old and mobile hosts and tracking bits ignored) or nearly the same title; the strongest copy stays and lists the others under "also", which is how a story shows it is on several platforms. Links already shown for this topic go: they are remembered in the brain folder (`scroll/<topic>.json` under `~/.odysseus` or `--brain`), so each run shows only what is new. Delete that file to see everything again. Then each post is scored:
   - engagement = log(1 + likes) + log(1 + comments) + log(1 + shares) + log(1 + views); a count the source did not show is null, printed `?` and counted as 0
   - score = 40% its percentile within its own platform + 40% its reach against that platform's top 10% + 20% freshness (1 for just posted, 0 at the edge of the window)

   So a big Reddit thread and a big TikTok both reach the top, though their raw numbers differ a thousandfold. A platform with fewer than 5 posts scores high by default: read its scores as GUESS. The top 60 (`--top`) are printed as a table and written to `scroll.json` and `scroll.md`; posts with views also go to `scroll.csv` in the columns `niche.mjs rank` reads.
4. **Judge** (the agent, not code). Read the top 60 in `scroll.md` and fill its Judge section:
   - **Stories, 3 to 8.** Group posts that are about the same thing. A story on 3 or more platforms leads; then by total score. Drop promotion, giveaways, affiliate shills and reposts of an ad.
   - Read the top comments of the 2 or 3 biggest stories (the post's own page, or vidIQ's comment tools). Comments show what people feel and ask, which a title does not.
   - For each story: one line on what happened, its best 1 to 3 links, and a short quote or two (under 15 words each).
   - **Worth watching, 3 to 5 clips**: videos the maker should see, each with why in one line.
   - **Mood**: one line on how people feel about the topic this week.
   - **Coverage**: the line the script wrote (sources used, skipped and why, the cost), plus any vidIQ credits spent.
   - Every claim is marked DATA (a number, link or quote from the list) or GUESS (a reading of it), as everywhere in Odysseus.
5. **Hand off.** The idea stage reads `scroll.md` before it scores ideas (`agents.mjs` brief for idea), and the trend scout saves at most three ideas from it with `loop.mjs trend <channel> --idea "..." --source scroll --why "..."`. For the best clips, offer the outlier teardown: `node scripts/niche.mjs rank scroll.csv`, then `teardown` and `patterns` (`guides/idea.md`, "Niche teardown"). Ideas take the mechanic, never someone's video.

The scroll is meant to run as a weekly loop per channel or topic: the seen-links file makes each week show only what is new.

## TikTok, Instagram and X: the routes

None of the three has a free official search, and the script never scrapes them. `scroll.mjs plan` tries these in order and prints the pick and why each other route is not ready. When the pick is not the browser, ask the maker once, in one plain question, which route they want (browser after the warning, vidIQ, treg.to, their own keys, or skip); `--route tiktok=treg,x=skip` sets their answer.

1. **The maker's signed-in browser (free).** Before the first browser run, say this once, plainly: automated browsing of TikTok, Instagram and X may go against their terms and can get an account limited; use a spare account if worried; the maker decides. `scroll.mjs browse "<topic>"` refuses (exit 2) and prints that warning until the maker's yes; then `browse "<topic>" --i-accept-browser-risk` keeps the yes in the brain (`scroll/browser-risk.json`) and lists the pages to read (each platform's own search or hashtag page, at most 5 a platform).
   - Use the browser the host offers: Claude in Chrome, or the Claude desktop app's browser pane, where the maker signs in to TikTok, Instagram or X themselves. Never type a password or a code. At any sign-in page, captcha or "unusual activity" check, stop and hand over to the maker; never try to get round it.
   - Read only: never like, follow, comment, save, message or post. Mute the page. Scroll at a person's pace (a few seconds between scrolls), at most 30 posts a page, then close the tab.
   - Read the page's accessibility tree or visible text, not CSS class names (they change every few weeks). TikTok search and tag grids show the link and the view count on each tile; open a post only for likes, comments and shares. Instagram tag and keyword pages show tiles; the counts are on the post or on hover. X search rows show replies, reposts, likes and views under each post, and the date on hover over the time.
   - Save one JSON list as `browser.json` in the common shape below, with `null` for any count the page did not show (never a guess), then `run ... --add browser.json`.
2. **vidIQ, when connected** (say first if a call costs credits): `vidiq_instagram_tiktok_outlier_search` with each search and each hashtag; `vidiq_x_trending_post_search` with the first two searches; `vidiq_tiktok_profile_videos` or `vidiq_ig_profile_reels` for named accounts. Save as `vidiq.json` in the common shape and pass it with `--add`.
3. **treg.to with the maker's own account** (cents a call; a free account comes with $1 of credit). The token is read only from `TREG_TOKEN`. Without it the plan prints one line: make a free account at treg.to yourself (sign in with GitHub, Google or an email code), copy the token, set `TREG_TOKEN`. Never create the account or sign in for the maker. The script calls `https://treg.to/call/<endpoint>` (a POST that only searches) with `X-Treg-Token`, for the endpoints and listed prices in `fresh.json`: TikTok video search, Instagram hashtag posts, X post search. Each is routed across several data providers, cheapest first, and a miss can bill too, so every call carries a $0.02 cap (`X-Treg-Route-Max-Cost`). Before calling, the run prints the planned calls and the cost range (calls times the cheapest listed price, up to calls times the cap) and calls nothing until the maker's yes for that amount: run again with `--yes-spend <usd>` (Odysseus's credit gate: say the price, get the yes, then spend). Charges treg reports are summed in the coverage line.
4. **The maker's own API keys.**
   - X: the official X API recent search, `X_BEARER_TOKEN`. Recent search is on paid X API tiers; the price was not verified here (check developer.x.com, then record it in `fresh.json`). Because it is paid, the run calls it only with `--spend-ok x` after the maker's yes.
   - Instagram: the Instagram Graph API hashtag search, `IG_ACCESS_TOKEN` and `IG_USER_ID`. It needs an Instagram Business or Creator account linked to a Facebook Page, and allows 30 different hashtags per 7 days per account (the scroll uses at most 3 a run). Free.
   - TikTok: the TikTok Research API is only for approved researchers, so there is no key route for most makers.
5. **Skip**, and the coverage line says which platform and why.

**Data providers the maker already pays for** (Apify, ScrapeCreators, TikHub and the like) are third-party scrapers whose terms the maker accepts themselves. The script makes no calls to them: export their JSON and pass it with `--add`. Their own field names are read too (TikTok `aweme_info`, `diggCount`, `playCount`; Instagram `shortcode`, `like_count`; X `legacy.full_text`, `favorite_count`), and the platform is read from the link or the fields. Never start a paid run without the price stated and the maker's yes.

**The common shape** (one JSON list, or `{ "posts": [...] }`; `url` is required, `platform` is read from the link when missing; numbers may be written 12.5K or 1.1M; `date` may be ISO text or epoch seconds; a post with no date is kept with freshness 0):

```json
{ "platform": "tiktok", "url": "https://...", "title": "or the post text", "text": "", "author": "@name",
  "date": "2026-12-10T08:00:00Z", "likes": 12500, "comments": 300, "shares": null, "views": 1100000 }
```

## Credit

The method (plan the searches, fetch, merge and score, then let the agent judge stories) is written in our own words from the doomscroll skill in superdesigndev/treg (Apache-2.0 with extra terms). No text or code from it is included.
