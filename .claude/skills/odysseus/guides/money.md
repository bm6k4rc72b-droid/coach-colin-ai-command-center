# Make money guide

Most makers earn from five places: the platform's ad share, sponsors, affiliate links, their own product, and work for clients that their videos win them. The ad share is the one everyone talks about and usually the smallest. This guide covers when each one starts paying, how to price a sponsor, what kills earnings, and how to plan money for a channel from the first video, at three levels.

```sh
node scripts/money.mjs --check --for youtube --subs 800 --hours 2500 --shorts-views 1200000   # how far from each platform's programme
node scripts/money.mjs --estimate --views 50000 --niche education --for youtube               # a rough range for ad money, never a promise
node scripts/money.mjs --sponsor --views 8000 --for youtube                                   # a price range for one sponsor spot
node scripts/money.mjs --plan --level first                                                   # what to set up now, and what can wait
```

The numbers in this guide and in `money.mjs` are ranges creators reported up to late 2026. Platforms change their programmes every year: check the platform's own page before you plan around one.

<!-- contents -->
**Contents:** The five money streams · Platform programmes (check before relying on them) · Ad money in numbers · Pricing a sponsor · Selling the production system · Sell it: when the maker sells something of their own · What kills earnings · Three levels · No slop · Clipping campaigns
<!-- /contents -->

## The five money streams

| Stream | Starts working | What it needs |
|---|---|---|
| **Ad share** | After the platform's programme accepts you | Watch time or views over the threshold, original videos, advertiser-friendly topics |
| **Affiliate links** | From the first video | Videos that review, teach or compare things people buy; honest picks; "affiliate link" said |
| **Sponsors** | From a few thousand steady views per video in a clear niche | A viewer a brand wants, a media kit, a price, the paid-promotion label |
| **Your own product** | Once viewers ask for more of what you teach | Templates, courses, presets, prints, a paid community; the video is the free part |
| **Client work** | From the first good video | Your videos are your portfolio: link them, say what you make, name your price |

A small channel with a clear niche often earns more from one product or one client than from a year of ad share.

## Platform programmes (check before relying on them)

- **YouTube Partner Program:** a first tier opens memberships, Super Thanks and shopping at 500 subscribers, 3 public uploads in 90 days and either 3,000 watch hours in a year or 3 million Shorts views in 90 days. Ad share opens at 1,000 subscribers and either 4,000 watch hours in 12 months or 10 million Shorts views in 90 days. Makers keep 55% of long-video ad money and 45% of their Shorts share.
- **TikTok Creator Rewards:** 18 or older, 10,000 followers, 100,000 views in the last 30 days, and pays only for original videos over one minute.
- **Facebook:** the content monetisation programme is by eligibility in the Professional dashboard; the rules and invites change often.
- **Instagram:** no general ad share; bonuses are by invite, plus gifts and subscriptions.

All of them refuse reposted, mass-made and near-identical content. YouTube calls it "inauthentic content" and stopped paying for it in July 2025.

## Ad money in numbers

RPM is what you earn per 1,000 views after the platform's cut. It depends mostly on who watches and what advertisers pay to reach them:

| Niche | Long video RPM, rough |
|---|---|
| Finance, business, software | $8 to $20 |
| Tech, education, health | $4 to $10 |
| History, science, explainers | $3 to $8 |
| Entertainment, vlogs | $1 to $4 |
| Gaming, kids | $0.5 to $3 |

Shorts pay far less: commonly $0.03 to $0.10 per 1,000 views. Viewers in the US, UK, Canada and Australia pay more; videos over 8 minutes can carry mid-roll ads. Your own RPM in YouTube Studio replaces this table after your first month.

## Pricing a sponsor

The common way: a price per 1,000 expected views of that video, usually $10 to $50 per 1,000 for a 60 to 90 second spot in a long video, less for Shorts and a mention, more for a whole video about the product or a rich niche. Expected views = your median views over the last 10 videos, not your best one.

- Charge extra for: the brand using your clip in its own ads (usage rights, priced per month), exclusivity (no rival brands for N weeks), a whole dedicated video, scripts they must approve.
- Put in writing: what you deliver, when, how many revisions, what the brand may do with it, when you get paid, and that you keep editorial control and will label it as paid.
- Say no to products you would not use. One bad sponsor costs more trust than its fee.

## Selling the production system

Once a channel's look is built (characters, sets, templates, sounds, the skill that runs it), the kit itself can be a product for other makers. The channel is the shop window: every video shows what the kit makes.

**What can be sold**, smallest first: a free sample (one character, one scene file), a script and storyboard pack, a sound library, a character pack (poses, expressions, walks), a set or asset pack, a Claude skill for the look, and the whole starter kit with its source, setup guide and a demo project.

**Only sell what you may sell.** Everything in the kit must be the maker's own work or under a licence that allows reselling it: CC0 assets (Poly Haven, Kenney) are fine, credited assets only with their credit, and never assets from a paid library (BlenderKit, stock sites), a game, a film or another creator's kit. Read the terms of any AI tool used to make pieces. Write the kit's own licence (personal use, or commercial use for videos) into the download, and say plainly what it does not include.

**Price by what it saves**, and test: a small pack, a creator bundle and the full kit at three price points, plus a dearer commercial licence. Treat any "usual price" as a guess until the first sales.

**Getting buyers:** the demo channel and a "how I made this" video for each kit; the free sample as the way in; an affiliate cut for creators with the same audience; later, a monthly pack (new characters, sets or scripts) as a subscription.

**The store:** any digital-product store that delivers the files after payment and handles sales tax as the seller of record (for example Gumroad, Lemon Squeezy or Pocketsflow; some connect to Claude). Check each one's fees on its own pricing page. Claude may draft the product page and the files, but creating products, changing prices, issuing codes or refunds, and publishing happen only after the maker's yes, every time.

## Sell it: when the maker sells something of their own

A course, a preset or brush pack, merch, a client service: one product file first, then the words that sell it.

1. `node scripts/sell.mjs start <project>` writes `sell/product.md`. Fill it with the maker, in their words: who it is for, their problem, the proof (real buyers, reviews, a free sample's numbers), the offer, the price and what it was checked against (three similar products and their prices), the guarantee. A guess is not an answer.
2. Draft `sell/page.md` from it: the problem in the buyer's words first, then what changes, the proof, the offer, the price, the guarantee, one button.
3. Draft 3 to 5 launch emails in `sell/emails.md` (one `## Email n:` heading each): a free sample or story first, how it was made, the launch with the price, a last call. One idea and one link per email.
4. `node scripts/sell.mjs check <project>` refuses blanks, an unchecked price, fewer than 3 or more than 5 emails, copy that reads as AI-written, and any number of buyers, users, reviews or results the product file does not hold as proof.
5. Claude drafts; the maker publishes the page and sends the emails. Paid promotion and affiliate links are labelled (`rights.mjs --disclose`).

Built from: [coreyhaines31/marketingskills](https://github.com/coreyhaines31/marketingskills) (MIT): its product-marketing context file and its launch, copywriting, email and pricing skills, rewritten here as one file and one check.

## What kills earnings

- Topics advertisers avoid (graphic violence, strong swearing early, adult themes) get limited ads: the yellow icon in YouTube Studio. You can still post them; plan the money from other streams.
- Reused clips and AI slop: refused by every programme.
- Claimed music: the claimant takes the ad money (`guides/rights.md`).
- Buying views or followers: removed from the programme.

## Three levels

- **First video:** don't plan around ad money. Add one honest affiliate link if you show a tool, and put "I make videos like this for ..." in your profile.
- **Getting good:** a one-page media kit (who watches, median views, three best videos, prices), one affiliate programme that fits, and a list of brands your viewers already use.
- **Pro:** a sponsor calendar planned with the content calendar, your own product made from your most-asked question, rates raised with your median views, and the money logged per video with `project.mjs log --earned` so `project.mjs learn` can show which kinds of video pay.

## No slop

- Engagement bait to pass a threshold faster ("comment 1 if ...") gets videos pushed down.
- A sponsor read that pretends not to be one breaks the law and the viewer's trust.
- A channel built only for ad money in the highest-RPM niche, with nothing to say, is exactly what the programmes now refuse.

**Hand on:** `money.md`: the streams this video uses (programme, links, sponsor, product, client), the labels set, and what it earned, logged after a month.

## Clipping campaigns

Some creators and brands pay per view for clips cut from their long videos. A clip is paid only when it keeps the campaign's rules, so check before posting: `node scripts/campaign.mjs rules brief.txt --out rules.json` turns the brief into rules code can measure (length, shape, least size, sound, tags and words the caption must or must not carry) and a "by eye" list for the rest; `node scripts/campaign.mjs check clip1.mp4 clip2.mp4 --rules rules.json` names every broken rule with what was measured. Cut the clips with `clips.mjs`.

- Read the rule list against the brief once: a rule read wrong is fixed in rules.json by hand.
- Only footage the campaign gives the right to clip (`guides/rights.md`); the paid-partnership label where the platform asks for it.
- Joining, posting and the payout are the maker's own steps. The pay rate is the campaign's claim: count it as income only when it arrives.

Idea: [social-media-skills/ai-clipping-skill](https://github.com/social-media-skills/ai-clipping-skill) (MIT); written fresh.
