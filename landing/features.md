# Features: SintGPT

Based on: the code (`CLAUDE.md`, `utils/pricingTiers.ts`, `utils/poemLimits.ts`, `utils/pdfDesigns.ts`), `public/llms.txt` and the owner (29 Nov 2026). The code and the site agree on prices and limits. Left out on purpose: the blog, gift links and the contact form.

| Feature | What it does | Plan | Status | Source |
|---|---|---|---|---|
| Persoonlijk gedicht | You fill in the name and what makes the person special; the Sint writes a rhyming poem in about a minute. | all (first poem free, 1 per 24 hours) | live | `pages/index.vue`, `server/api/poem/generate.post.ts` |
| Zes stijlen | Grappig, Klassiek, Ironisch, Ouderwets, Pikant or Roast. | all | live | `utils/sintStyles.ts`, `public/llms.txt` |
| Rijmschema en lengte | AABB, ABAB, ABBA or a limerick (always 5 lines); length 8 to 40 lines in steps of 4. | all | live | `utils/poemLimits.ts` |
| Nederlands of Engels | The poem and the site are in Dutch or English. | all | live | `public/llms.txt`, `pages/sinterklaas-poem.vue` |
| Aanhef en ondertekening | "Lieve <name>," above the poem and "Van Sint & Piet" below it; a switch turns it off. | all | live | `utils/poemFrame.ts` |
| Herschrijf met een wens | You say what must change (free text up to 200 characters, or chips such as Korter, Grappiger) and the Sint writes the poem again. | Free: 1 time, with a wish. Gezin and Hele familie: included. Not in 1 gedicht and 3 gedichten | live | `server/utils/freeRewrite.ts`, `utils/pricingTiers.ts` |
| Pas het gedicht zelf aan | You change words in the poem yourself. | all | live | `server/utils/poemEdit.ts` |
| Kopieer gedicht | Copies the poem with its layout, so Word and Google Docs keep the title and stanzas. | all | live | `utils/poemHtml.ts` |
| Opslaan als PDF | Saves the poem as a PDF in one of 4 designs (perkament, pakjesavond, cadeaupapier, schoolschrift); the PDF does not name the site. Hele familie adds 2 designs (goudfolie, stoomboot). | all (2 extra designs: Hele familie) | live | `utils/pdfDesigns.ts`, `utils/poemPdf.ts` |
| Deel gedicht | A short link (valid 90 days), WhatsApp, e-mail, Facebook, or the share sheet on a phone; the reader sees the poem on its own page. | all | live | `server/utils/poemShortLink.ts`, `components/SharedPoemView.vue` |
| Mijn gedichten | Keeps your last 50 poems on your own device; no account. | all | live | `composables/usePoemHistory.ts` |
| Eerst lezen, dan betalen | When the free poem is used, the Sint still writes the new poem; you read the first stanza and pay to read the rest (kept 2 hours). | Free | live | `server/utils/poemPreview.ts` |
| Surprise-ideeën | 3 ideas for a surprise that fits the poem. | Gezin, Hele familie | live | `server/utils/surprise.ts` |
| Lootjes trekken | Draws names on one phone; nobody draws their own name; nothing goes to the server. | all (free) | live | `pages/lootjes.vue`, `utils/lootjes.ts` |
| Voorbeelden | Example poems in the six styles, each next to the input it came from (the people are made up). | all | live | `pages/voorbeelden.vue`, `utils/examplePoems.ts` |
| Betaalde gedichten | 1 gedicht €1,99 and 3 gedichten €3,99 (until pakjesavond); Gezin €4,99 (365 days, at most 100 poems a day); Hele familie €12,99 (until pakjesavond next year). One payment, no subscription. | paid | live | `utils/pricingTiers.ts` |
| Toegang herstellen | A buyer gets access back in another browser with the payment ID. | paid | live | `components/PaymentModal.vue` |

## Integrations

- Dodo Payments: the checkout, with iDEAL and credit card (`server/api/payment/create-checkout.post.ts`)

## Limits

- Free: 1 poem per 24 hours per internet connection (`server/utils/rateLimit.ts`)
- Gezin and Hele familie: at most 100 poems per 24 hours (`utils/pricingTiers.ts`)
- 1 gedicht and 3 gedichten have no rewrites (`utils/pricingTiers.ts`)
- No account: poems and access stay in one browser (`CLAUDE.md`)
- Short links stop after 90 days (`server/utils/poemShortLink.ts`)
- No refund after the purchase: the right of withdrawal ends at once (`/voorwaarden`)
