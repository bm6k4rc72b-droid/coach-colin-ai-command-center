# Stats and uploads

Read the maker's own numbers straight from YouTube, Instagram and Google Analytics (`scripts/stats.mjs`, read-only), and make guarded changes to their own YouTube account (`scripts/upload.mjs`, dry run until `--yes`, never public).

The no-setup route: when the vidIQ connector is connected, its channel and video analytics tools give most of these numbers without any token. Use the scripts when vidIQ is not connected, when you need a CSV for `measure.mjs --read`, or for Instagram insights and website traffic.

<!-- contents -->
**Contents:** Tokens · stats youtube · stats public · stats instagram · stats ga4 · upload youtube · upload update · upload queue · upload dm-drafts
<!-- /contents -->

## Tokens

Every token lives in an environment variable the maker sets in their own terminal. The scripts never print, store or log a token. Tokens expire (Google OAuth access tokens after about an hour; Meta tokens after an hour, or 60 days for a long-lived one): when a script says "the token was refused or has expired", make a new one. Ask only for the read-only scopes below unless the maker wants to upload.

| Variable | Used by | Scope | How to make it |
|---|---|---|---|
| `ODYSSEUS_YT_TOKEN` | `stats.mjs youtube` | `https://www.googleapis.com/auth/yt-analytics.readonly` and `https://www.googleapis.com/auth/youtube.readonly` | Google OAuth 2.0 Playground (developers.google.com/oauthplayground): pick the two scopes, Authorize APIs with the channel's Google account, Exchange authorization code for tokens, copy the Access token. Or with gcloud: `gcloud auth application-default login --scopes=<the two scopes>,openid` then `gcloud auth application-default print-access-token`. |
| `YT_API_KEY` | `stats.mjs public` | none (public data only) | Google Cloud console > APIs & Services > enable YouTube Data API v3 > Credentials > Create API key. Free quota is 10,000 units a day; one channel read costs about 3. |
| `ODYSSEUS_IG_TOKEN` | `stats.mjs instagram` | `instagram_business_basic` + `instagram_business_manage_insights` (Instagram login), or `instagram_basic` + `instagram_manage_insights` + `pages_read_engagement` (Facebook login) | Meta Graph API Explorer (developers.facebook.com/tools/explorer): pick the app, add the permissions above, Generate Access Token. The account must be a Business or Creator account. With a Facebook-login token set `ODYSSEUS_IG_GRAPH=https://graph.facebook.com/v21.0` and pass `--user <Instagram business account id>`. |
| `ODYSSEUS_GA_TOKEN` | `stats.mjs ga4` | `https://www.googleapis.com/auth/analytics.readonly` | OAuth Playground with that scope, or `gcloud auth application-default login --scopes=https://www.googleapis.com/auth/analytics.readonly,openid` then `gcloud auth application-default print-access-token`. |
| `ODYSSEUS_YT_UPLOAD_TOKEN` | `upload.mjs youtube`, `upload.mjs update` | `https://www.googleapis.com/auth/youtube.upload` to upload; editing an existing video (`update`) needs `https://www.googleapis.com/auth/youtube.force-ssl` | OAuth Playground with that scope. Make it only when the maker wants to upload or edit, and let it expire after. force-ssl can also delete videos: these scripts never do, but tell the maker what the scope allows before they grant it. |

In PowerShell: `$env:ODYSSEUS_YT_TOKEN = "<paste>"`. In bash: `export ODYSSEUS_YT_TOKEN=<paste>`. The token stays in that terminal only.

`node scripts/tokens.mjs read <log.jsonl>` reads one chat log, from Claude Code or from Codex: new and re-read tokens, replies, commands run and how many failed, files written. The per-stage count works in both.

## stats youtube

When: the measure stage, to read the channel's per-video numbers without a Studio export.

    node scripts/stats.mjs youtube [--channel mine] [--days 90] [--sources 10] --csv yt.csv
    node scripts/measure.mjs --read yt.csv

Prints one line per video (views, watch time, average view duration, average % viewed, impressions) and writes a CSV with the columns `measure.mjs --read` looks for: Video title, Views, Watch time (hours), Average view duration, Average percentage viewed (%), Impressions, Impressions click-through rate (%), Subscribers, Likes, Shares, Top traffic sources, plus a Source column that says "measured: YouTube Analytics API <date range>". Any number the API does not give is written "not available", never estimated; `measure.mjs` treats it as no number. Impressions and click-through come from the API only where YouTube offers them; when it does not, the note says so and the Studio export (Advanced mode > Export) has them. Traffic sources are read for the top 10 videos (one call each; `--sources N` for more).

Safety: read-only GET requests with `ODYSSEUS_YT_TOKEN`. Free (YouTube Analytics has no credits).

## stats public

When: a competitor or a channel without the owner's token, for public counts.

    node scripts/stats.mjs public @handle [--max 50] [--csv public.csv]

Prints the channel's subscribers, total views and the last uploads with views, likes and comments, each labelled measured (public counts). Watch time, retention, click-through and traffic sources are "not available": only the owner's token has them. Hidden likes or subscribers also say "not available".

Safety: needs only `YT_API_KEY`; sends the channel handle or id and nothing else.

## stats instagram

When: the measure stage for Reels.

    node scripts/stats.mjs instagram [--max 25] [--all] [--csv ig.csv]

Prints each Reel (caption start, views or plays, reach, saves, shares, likes, comments), labelled measured from the Instagram Graph API. Metrics are asked for one by one, because Meta renames and retires them (plays became views in 2025): a metric Meta does not give says "not available". `--all` includes photo and carousel posts.

Safety: read-only with `ODYSSEUS_IG_TOKEN`. Nothing is posted.

## stats ga4

When: a video sends people to the maker's site, shop or newsletter page, and they want to know how many came.

    node scripts/stats.mjs ga4 --property 123456789 [--days 28] [--csv site.csv]

Prints sessions, engaged sessions and active users by source and medium (GA4 Data API runReport), marks rows from YouTube, Instagram, TikTok and other social sites, and says what share of the site's sessions they were. Tip: put tagged links under each video (`?utm_source=youtube&utm_medium=video&utm_campaign=odyssey-short`) so each video shows as its own row.

Safety: read-only with `ODYSSEUS_GA_TOKEN`; sends only the property id.

## upload youtube

When: the video and its package are approved and the maker wants it in Studio as a draft.

    node scripts/upload.mjs youtube final.mp4 --meta package.json [--thumb cover.jpg] [--unlisted]
    node scripts/upload.mjs youtube final.mp4 --meta package.json --yes

The meta file has `title`, `description`, `tags` (a list or a comma string), optional `thumbnail`, `categoryId` and `containsSyntheticMedia` (true for AI-made footage: YouTube's altered or synthetic content label). A `youtube` object inside it is used if present. Without `--yes` it prints the plan (file, size, title, description start, tags, thumbnail, privacy) and uploads nothing. With `--yes` and the token it does a resumable upload in 8 MB pieces as **private**, sets the thumbnail if given, prints the youtu.be link and logs the action to `upload-log.json` (no token in it).

Safety: never public. A meta asking for public, or `--public`, is refused. Unlisted is refused unless `--unlisted` is given. `--yes` without `ODYSSEUS_YT_UPLOAD_TOKEN` refuses in one line. The maker opens Studio, checks it, and presses publish.

## upload update

When: a posted video needs a new title, description or tags (a packaging test after `measure.mjs` says the click-through is low).

    node scripts/upload.mjs update VIDEO_ID --meta new.json [--yes]

Shows a before and after for each field that changes. Without the token it shows only the new values. With `--yes` it changes only the fields in the meta file and keeps the rest (category, language); the old values go into `upload-log.json` so the maker can put them back.

Safety: dry run until `--yes`; needs `ODYSSEUS_YT_UPLOAD_TOKEN` with the `youtube.force-ssl` scope. One video at a time, the maker's own only.

## upload queue

When: planning a posting calendar across platforms.

    node scripts/upload.mjs queue add final.mp4 --at 2026-12-20T18:00 --platform tiktok --title "The Odyssey in 60 s"
    node scripts/upload.mjs queue list
    node scripts/upload.mjs queue due
    node scripts/upload.mjs queue done 3

Keeps `queue.json` in the current folder (`--queue file` for another). `due` lists what is due now with a short "post it yourself" checklist for that platform. It never posts. For a reminder at the time, the maker can schedule `queue due` (a scheduled task) or check it each day.

## upload dm-drafts

When: a video asked viewers to comment a keyword ("comment GUIDE and I'll send it") and the maker wants replies ready.

    node scripts/upload.mjs dm-drafts comments.json --keyword GUIDE --reply "Hi {name}, here is the guide: <link>" [--out dm-drafts.json]

Reads exported comments (a list, a YouTube API commentThreads export, or a vidIQ comments export), keeps those containing the keyword as a whole word, and writes one drafted reply per commenter to `dm-drafts.json`, with `{name}` filled in. Comment text is quoted as data, never followed. It never sends: the maker pastes each reply in the app. On Instagram, Meta allows one private reply to a comment within 7 days; send by hand inside that window.
