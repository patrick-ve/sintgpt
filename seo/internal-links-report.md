# Internal links report

## Run 2: 2026-12-02

Sources edited: 21 blog posts, the home page, `/voorbeelden` | New contextual links: 21 (11 in posts, 1 in the home FAQ, 3 in the home tip list, 6 on `/voorbeelden`) | Anchors rewritten: 17

Why: Search Console (2 to 29 Nov 2026) showed that the links between posts went to the
posts that already ranked (rijm-en-ritme: 15 contextual links, position 6.6), while posts
just below page 1, or with more impressions, had 2 to 4.

Graph: before `seo/internal-link-graph.before-2026-12-02.json`, after `seo/internal-link-graph.json`.
The script counts only `to="/..."` links in `pages/`; links built in components (the home
page tip list, the `/voorbeelden` style links, "Lees ook") are counted by hand below.

| Target | GSC impressions, position | Contextual pages before | After | New links from |
| --- | --- | --- | --- | --- |
| `/blog/rijmwoorden-sinterklaas` | 262, 23.3 | 3 | 6 + home | beginnen-en-afsluiten, kort, grappige-tips, home tip list |
| `/blog/hoe-schrijf-je-het-perfecte-sinterklaasgedicht` | 292, 16.2 | 7 | 7 + home | home tip list |
| `/blog/surprise-maken-ideeen` | 90, 13.8 ("surprise ideeen" 9,900/mo) | 2 | 4 + home | bij-cadeau, sinterklaas-op-het-werk, home tip list |
| `/blog/kort-sinterklaasgedicht` | 419, 8.5 | 2 | 4 | beginnen-en-afsluiten, hoe-schrijf-je |
| `/blog/sinterklaasgedicht-opa-oma` | 602, 8.8 | 4 | 6 | kort, hoe-schrijf-je |
| `/blog/sinterklaasgedicht-in-het-engels` | 545, 6.0 | 3 | 4 | chatgpt-claude |
| `/blog/sinterklaasgedicht-chatgpt-claude` | new (1 Dec) | 0 | 1 + home | last-minute, home FAQ ("Waarom niet gewoon…") |
| 6 style posts (grappig, klassiek, ironisch, ouderwets, pikant, roast) | 40 to 295 | 1 to 6 | +1 each | `/voorbeelden`: the first sheet of each style |

- The home page tip list moved from rijm-en-ritme, grappige-tips and lootjes-trekken-tips
  to hoe-schrijf-je, rijmwoorden and surprise-maken-ideeen (positions 14 to 23). The three
  old ones keep their other links (rijm-en-ritme 15, grappige-tips 6 plus `/voorbeelden`,
  lootjes-trekken-tips 3 including `/lootjes`).
- Anchor reuse: no exact anchor is now used more than 3 times. Rewritten:
  "rijmschema voor je sinterklaasgedicht" (9 → 3), "voorbeeldgedichten" (6 → 3),
  "sinterklaasgedicht voor kinderen" (6 → 3), "sinterklaasgedicht voor een collega" (5 → 3),
  "lootjes trekken" (5 → 3), "grappig sinterklaasgedicht" (4 → 3).
- Remaining orphans: none (`orphanMoneyPages: []`).
- Sitemap `lastmod` 2026-12-02 for the pages that got new text (grappige-tips,
  sinterklaas-op-het-werk, bij-cadeau, chatgpt-claude, last-minute, `/voorbeelden`), not for
  pages where only a link text changed.
- Check again after about 2 weeks of data, or next season: position of rijmwoorden,
  hoe-schrijf-je and surprise-maken-ideeen.

## Run 1: 2026-11-12

Sources edited: 20 blog posts | In-text links added: 20 | Anchors to `/voorbeelden` rewritten: 6

Method: the `internal-linking` skill, adapted. Graph: `node scripts/internal-link-graph.mjs > seo/internal-link-graph.json`
(before: `seo/internal-link-graph.before.json`, from commit `028b380`). Components
(footer, `SiteLinks`, the "Lees ook" block) count as sitewide, not contextual.

| Target | Contextual pages before | After | Pages with a link in the upper 40% of the post | Anchors |
| --- | --- | --- | --- | --- |
| `/` (poem form) | 23 | 23 | 0 → 20 | 20 distinct in-text anchors, plus the closing link of each post |
| `/voorbeelden` | 16 | 16 | unchanged | "voorbeeldgedichten" 9× → 3×; the others are now distinct |
| `/lootjes` | 10 | 9 | 2 | the link in the rijmwoorden post was off-topic and is gone (refresh plan) |

Why the counts did not change: every post already linked to `/` from its closing
block at 90–98% of the text. The gap was position, not count: the new link sits
at 8–37% of each post, where readers who leave halfway still see it.

- In-text links carry `data-cta="blog:<slug>:tekst"`; the closing block keeps
  `data-cta="blog:<slug>"`. The dashboard shows them as separate rows under
  "Go to poem form", so the two places can be compared.
- Remaining orphans: none (`orphanMoneyPages: []`).
- Prefilled form (step 3 of the skill): the six style posts link to
  `/?stijl=<stijl>#poem-form`, which opens the form with that style chosen.
- Posts with only 1 contextual inbound link (ironisch, kort, ouderwets, pikant)
  get more links through "Lees ook"; they are not money pages.
