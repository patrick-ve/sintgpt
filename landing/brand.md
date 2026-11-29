---
version: alpha
name: SintGPT brand
description: "Warm and plain, with a wink. The Sint's big book in deep wine red, gold, cream paper and a storybook serif."
colors:
  primary: "#8b1538"
  main-action: "#f4cd60"
  on-main-action: "#3d0716"
  ink: "#3d0716"
  muted: "#5c4a3d"
  background: "#fbf3e2"
  surface: "#fffbee"
  line: "#d9c596"
  accent: "#d4a853"
  dark: "#3d0716"
  on-dark: "#fbf1dc"
  primary-deep: "#5c0f26"
  gold-text: "#7a5c16"
typography:
  display:
    fontFamily: Texturina
    fontSize: 52px
    fontWeight: 700
    lineHeight: 1.08
    letterSpacing: -0.01em
  h2:
    fontFamily: Texturina
    fontSize: 40px
    fontWeight: 700
    lineHeight: 1.15
  h3:
    fontFamily: Texturina
    fontSize: 24px
    fontWeight: 700
    lineHeight: 1.25
  lede:
    fontFamily: Alegreya Sans
    fontSize: 20px
    fontWeight: 400
    lineHeight: 1.5
  body:
    fontFamily: Alegreya Sans
    fontSize: 18px
    fontWeight: 400
    lineHeight: 1.55
  poem:
    fontFamily: Alegreya
    fontSize: 19px
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: Alegreya Sans
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.4
rounded:
  sm: 6px
  md: 12px
  lg: 16px
  full: 9999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 48px
  section: 80px
components:
  button-main:
    backgroundColor: "{colors.main-action}"
    textColor: "{colors.on-main-action}"
    rounded: "{rounded.md}"
    typography: "{typography.h3}"
  button-main-on-light:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-dark}"
    rounded: "{rounded.md}"
    typography: "{typography.h3}"
  button-secondary:
    backgroundColor: "{colors.dark}"
    textColor: "{colors.main-action}"
    rounded: "{rounded.md}"
    typography: "{typography.label}"
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
  badge:
    backgroundColor: "{colors.dark}"
    textColor: "{colors.main-action}"
    rounded: "{rounded.md}"
  band-dark:
    backgroundColor: "{colors.dark}"
    textColor: "{colors.on-dark}"
  page:
    backgroundColor: "{colors.background}"
    textColor: "{colors.ink}"
  caption:
    backgroundColor: "{colors.background}"
    textColor: "{colors.muted}"
  heading-on-light:
    backgroundColor: "{colors.background}"
    textColor: "{colors.primary}"
  form-label:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary-deep}"
  gold-on-light:
    backgroundColor: "{colors.background}"
    textColor: "{colors.gold-text}"
---

# SintGPT brand

Source: the existing look, kept by the founder on 29 Nov 2026. Read from the code (`assets/css/main.css`, the classes in `pages/index.vue` and `components/`), from the live site https://sintgpt.com (screenshots at desktop and phone width, and a dembrandt extraction in `landing/brand/extract/`, 29 Nov 2026), and from `CLAUDE.md` (Typography, Blog design "Het Grote Boek"). Where they differ, the code wins. Confirmed on the hero of `landing/pages/homepage/wireframe.html`, rendered in `landing/brand/hero.html`.

## Overview

SintGPT talks to a Dutch adult who must hand over a poem within days and feels that they cannot rhyme. They want to be the one whose poem got the laugh this year. So the brand feels like the Sint's own big book: warm, a little old-fashioned, festive, and never loud or technical. The voice is warm and plain, with a wink, and the look does the same: one deep red, real gold, cream paper, and a storybook serif that still reads fast. When no token applies, ask "would this sit in the Sint's book?" and choose the calmer option.

## Colors

- **dark `#3d0716`** (deep wine): the hero band, the header and the final band. Also the text on gold buttons.
- **primary `#8b1538`** (Sint red): headings on cream, the main button on cream, links, number badges.
- **primary-deep `#5c0f26`**: form labels and small headings inside cards.
- **main-action `#f4cd60`** (light gold): the main button on a dark band, and the emphasised half of a headline on a dark band. Hover: `#ffe08a`.
- **accent `#d4a853`** (gold): rules, borders, the 6px line at the top of the page, the frame of a photo. Never text on cream.
- **gold-text `#7a5c16`**: gold-coloured text on cream (small labels). It is dark enough to read.
- **background `#fbf3e2`** (cream paper): the page.
- **surface `#fffbee`**: cards, form panels and poem sheets.
- **line `#d9c596`**: card borders and dividers on cream.
- **ink `#3d0716`**: body text on cream. **muted `#5c4a3d`**: captions and help text on cream.
- **on-dark `#fbf1dc`**: body text and headlines on a dark band.

Hard rules:
- Gold is for the Sint's things (the button, rules, frames). Red is for words. Do not use gold for body text.
- Gold `#d4a853` or `#f4cd60` on cream does not have enough contrast for text. Use `gold-text` there.
- The brand has no orange, no green and no blue. The orange and green tokens in `main.css` are not used on the site and are not part of the brand.
- Changed from the live site (invisible clean-up): the live code holds about 40 loose colour values. Five near-equal browns become `ink` and `muted`; five near-equal creams become `background`, `surface` and `on-dark`.

## Typography

Three families, all on Google Fonts and self-hosted by the site (`@nuxt/fonts`):

- **Texturina** (display, h2, h3, main buttons): a blackletter-inspired serif that recalls the Sint's big book and stays readable. Weight 700. Headlines use `text-wrap: balance`.
- **Alegreya Sans** (lede, body, label): labels, inputs, help text and all interface text.
- **Alegreya** (poem): poems and long reading text. A poem is always in Alegreya, with a red Texturina drop cap on its first letter and the signature in italics, right-aligned.

Levels: `display` is only the hero headline (52px on desktop, about 34px on a phone). `h2` opens a section. `h3` is a card or step title, and the text of the main button (20 to 22px). `lede` is the line under a headline. `label` is for form labels and small caps labels such as "VOORBEELD" (uppercase, letter-spacing 0.06em).

Long Dutch compounds ("sinterklaasgedicht") may break with a hyphen on a phone.

## Layout

- Content width: 1200px at most, with 16px side space on a phone and 24px from 640px.
- Sections: 80px top and bottom on desktop, 48px on a phone. The page alternates one dark band (hero, final call) with cream sections. Never two dark bands next to each other.
- A split is text left and visual right (about 7 to 5 columns in the hero). On a phone it becomes one column: text first, then the visual, and buttons take the full width.
- Card rows: 2 or 3 columns with a 24px gap on desktop, 1 column on a phone.

## Elevation & Depth

Mostly flat, like paper on a table. Cards have a 1px `line` border and no shadow. Only a poem sheet lifts off the page: `0 10px 30px rgba(61, 7, 22, 0.12)`. Buttons have no shadow; the main button on cream has a 2px gold border.

## Shapes

- Buttons, inputs and pills: 12px (`md`). Small chips and inputs inside a card: 6px (`sm`).
- Cards and panels: 16px (`lg`).
- Round: number badges, the Sint avatar and icon circles (`full`).
- The arch: a photo of the Sint sits in an arch, `border-radius: 260px 260px 24px 24px` with a 4px gold border. It is the one special shape of the brand. Use it only for a photo of the Sint.
- Changed from the live site (invisible clean-up): the live code uses 6, 8, 10 and 12px side by side. The brand keeps 6, 12 and 16.

## Components

- **Main button (`button-main`), on a dark band:** light gold with dark wine text, Texturina 700 at 20px, at least 56px high, 12px corners. Hover: a lighter gold.
- **Main button on cream (`button-main-on-light`):** Sint red with cream text and a 2px gold border. Same type and size. These are the only two forms of the main button.
- **Secondary:** on a dark band, a 2px gold outline with light gold text. On cream, an underlined red text link with a gold underline. The brief's secondary link ("Bekijk alle voorbeelden") is always the text link.
- **The line next to the button:** Alegreya Sans 16px, `on-dark` at 85% on a dark band, `muted` on cream.
- **Cards:** `surface` with a 1px `line` border, 16px corners, 24px padding. A step card has a round red number badge with a gold numeral.
- **Poem sheet:** `surface`, a hair of border, the lifted shadow, the label "VOORBEELD" in small caps, the title in red Texturina, the poem in Alegreya with a drop cap.
- **Badges and pills:** a 2px gold outline, gold text, 12px corners, on a dark band only.
- **Section labels:** small caps Alegreya Sans 700 in `primary` or `gold-text`.
- **Icons:** thin line icons (Heroicons, already in the code), in gold on dark and in red on cream. Proposed change from the live site: emoji only on the six style buttons, where they are part of the product; no emoji in headlines, pills or cards.
- **Images:** photos of the Sint (one per poem style, in the arch) and real poem sheets (the four PDF designs). No stock photos, no illustrations of other people, no AI-looking robots.
- **Rotating hero headline:** only the cream part of the headline changes; the gold part stays. A calm fade with a small rise (0.3 s), never a typewriter effect. The first lead stays 4.5 s, each next lead 3.8 s. One round, then it rests on the first lead. It pauses on hover and focus and does not run with "reduced motion". The headline keeps the height of its longest lead, so the page never jumps. The first lead is the real h1 text in the HTML.
- **Decoration:** the 6px gold line at the top of the page, thin gold rules, and light snow or sparkle on a dark band only. Motion stops with "reduced motion".

### Landing page sections

- **Nav:** on the dark band, the name "SintGPT" in gold Texturina as the logo, quiet cream links, the main button in gold.
- **Hero (split):** dark band. The headline in cream, with its second half in light gold. The lede in cream. The checklist with gold ticks. The gold main button, the text link next to it, the risk line under it. The visual on the right.
- **Poem form (added section):** cream page, three `surface` cards with numbered badges, the red main button below.
- **Trust line:** one centred line on cream between two thin gold rules.
- **How it works (timeline):** cream. Each step has a round red number badge, an h3 and a screen in a `surface` frame.
- **Promise strip (cards):** small `surface` cards with a gold line icon.
- **Features (chapters):** cream. The chapter number and feature name as a small caps label in `gold-text`, the headline in red, the screen large in a `surface` frame. Text left and right in turn.
- **Showcase (before-after):** two sheets side by side. The other poem on plain white with a system font; the SintGPT poem as a poem sheet.
- **Comparison (table):** a `surface` table with gold rules. The "Met SintGPT" column has a light gold tint.
- **Pricing (tiers):** `surface` cards. The recommended plan has a 2px red border and the label "Aanbevolen". No struck-through prices.
- **FAQ (accordion):** `surface` rows with a round red chevron badge.
- **Final CTA (banner):** the second dark band, with the gold main button.
- **Footer:** dark wine, quiet cream links.

### CSS starter

```css
:root {
  --color-primary: #8b1538;
  --color-primary-deep: #5c0f26;
  --color-main-action: #f4cd60;
  --color-main-action-hover: #ffe08a;
  --color-on-main-action: #3d0716;
  --color-ink: #3d0716;
  --color-muted: #5c4a3d;
  --color-background: #fbf3e2;
  --color-surface: #fffbee;
  --color-line: #d9c596;
  --color-accent: #d4a853;
  --color-gold-text: #7a5c16;
  --color-dark: #3d0716;
  --color-on-dark: #fbf1dc;

  --font-display: 'Texturina', Georgia, serif;
  --font-text: 'Alegreya', Georgia, serif;
  --font-sans: 'Alegreya Sans', 'Segoe UI', system-ui, sans-serif;

  --text-display: 52px;
  --text-h2: 40px;
  --text-h3: 24px;
  --text-lede: 20px;
  --text-body: 18px;
  --text-poem: 19px;
  --text-label: 14px;

  --radius-sm: 6px;
  --radius-md: 12px;
  --radius-lg: 16px;
  --radius-full: 9999px;
  --radius-arch: 260px 260px 24px 24px;

  --space-xs: 4px;
  --space-sm: 8px;
  --space-md: 16px;
  --space-lg: 24px;
  --space-xl: 48px;
  --space-section: 80px;

  --shadow-sheet: 0 10px 30px rgba(61, 7, 22, 0.12);
}

body {
  background: var(--color-background);
  color: var(--color-ink);
  font-family: var(--font-sans);
  font-size: var(--text-body);
  line-height: 1.55;
}

h1, h2, h3 {
  font-family: var(--font-display);
  font-weight: 700;
  text-wrap: balance;
}
```

## Do's and Don'ts

- Do use warm, plain Dutch: "schrijven", never "genereren", "tool" or "AI-gegenereerd".
- Do keep one dark band at the top and one at the end, with cream paper between them.
- Do show real poems on paper and the real form. The product is the picture.
- Do keep the main button in one of its two forms: gold on dark, red on cream.
- Don't use gold for body text, and don't put gold text on cream (use `gold-text`).
- Don't add a colour: no orange, green, blue or grey panels.
- Don't use emoji as icons outside the six style buttons.
- Don't show a struck-through price, a ticking timer on an offer, or "meest gekozen" (the persuasion rules in `CLAUDE.md`).
- Don't name the AI model, and don't draw robots, chips or sparkles that say "AI".
- Don't use the arch for anything but a photo of the Sint.

### Prompt for any agent

> Design this page in the SintGPT brand: the Sint's big book, warm and plain with a wink. Use a deep wine band (#3d0716) for the hero and the final call, and cream paper (#fbf3e2) with lighter cream cards (#fffbee) between them. Headings and main buttons are in Texturina 700; interface text is in Alegreya Sans; poems are in Alegreya with a red drop cap. Sint red (#8b1538) is for headings and links on cream; gold (#f4cd60 for the button, #d4a853 for rules and frames) is for the Sint's things and never for body text. Corners are 12px on buttons and 16px on cards, shadows only under a poem sheet, and a photo of the Sint sits in an arch with a gold frame. The three most important rules: one main button in two forms only (gold on dark, red on cream); show real poems and the real form, never stock art or robots; no new colours and no emoji outside the six style buttons.
