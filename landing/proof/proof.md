# Proof library: SintGPT

Based on: analytics (Workers Analytics Engine, 9–29 Nov 2026, read 29 Nov 2026, counts only); the live site (4 screenshots, 29 Nov 2026); `competitors.md`; `icp.md`; `ISSUES.md` and `utils/chatgptPoems.ts` (how the comparison was made); the founder's answers. No survey answers yet (the survey runs until 5 Dec 2026). No reviews of SintGPT exist. No testimonials.

## Claims

| # | Claim | Proof | Status |
|---|---|---|---|
| 1 | Same request, two poems: ChatGPT's and SintGPT's. Judge for yourself. | screenshot chatgpt-vs-sintgpt.png (6 pairs, one per style); founder story; the competitors' own words; 2 outside sources about ChatGPT's rhyme (ai/blik test, University of Twente) | weak (one judge chose the pairs; each ChatGPT poem is the weakest of five runs, and the source note must say so) |
| 2 | A whole poem with no account, no e-mail address and no request to write | screenshot poem-form.png; competitors ask an e-mail address or an account (`competitors.md`, 29 Nov 2026) | found |
| 3 | The poem is about this person, because it uses your details | screenshot example-poem-and-input.png; number 1 | found |
| 4 | Ready in about a minute | numbers 2, 3, 4 | found |
| 5 | The first poem is free, and you read the first stanza of the next poem before you pay | risk reversal; poem-form.png ("1 gratis gedicht over") | found |
| 6 | You can change each line yourself, or ask for a rewrite with a wish | the features exist (`features.md`); numbers 5, 6 show low use; no screenshot yet | weak |
| 7 | Six styles, from Grappig to Roast; the example poems show the humour | poem-form.png; example-poem-and-input.png; `/voorbeelden` | found |

Toned down: "Better than ChatGPT because each line rhymes and still makes sense in Dutch" → claim 1 (the only blind judge was the founder, with no record; each ChatGPT poem on the page is 1 of 5 runs, chosen by hand)
Toned down: "You make the poem your own, nobody notices" → claim 6 (no proof that readers do not notice)
Toned down: "Funny with a wink" → claim 7 (10 up against 6 down: too few ratings)
Cut: "Other people already use it" (260+ poems since 9 Nov 2026 is small as social proof; look again next season)

Rules for the copy:
- Claim 1 needs a source note under the comparison: where ChatGPT's poems come from, the date (10 Nov 2026), "not edited", and that the poem shown is the weakest of five versions ("de zwakste van de vijf": the founder's decision, 29 Nov 2026). The page may name ChatGPT in the comparison (the founder's decision, 29 Nov 2026).
- Claim 4: write "ongeveer een minuut", never "binnen een minuut".

## Testimonials

None. Quotes about ChatGPT and other tools in `research/data/` are not testimonials for SintGPT.

## Numbers

| # | Number | What it counts | Source | Date |
|---|---|---|---|---|
| 1 | 63% | poems with long fun facts (141 of 224) | analytics | 9–29 Nov 2026 |
| 2 | 54 s | median time from request to finished poem (89 new poems) | analytics | 24–29 Nov 2026 |
| 3 | 59% / 89% | new poems ready within 60 s / within 90 s | analytics | 24–29 Nov 2026 |
| 4 | 1 in 10 | new poems that take more than 99 s | analytics | 24–29 Nov 2026 |
| 5 | 4 | saved edits with "Pas aan" (3 more were too different for a link) | analytics | 9–29 Nov 2026 |
| 6 | 23 | rewrites with a wish (19 free, 4 paid) | analytics | 9–29 Nov 2026 |
| 7 | 260+ | poems written, previews included (not used: claim cut) | analytics | 9–29 Nov 2026 |
| 8 | 10 up, 6 down | ratings (too few to use) | analytics | 9–29 Nov 2026 |

## Founder story

- **Why I built it:** "I built SintGPT to enable everyone to save time and come up with good Dutch poems" (founder, 29 Nov 2026)
- **My own result:** "I noticed that I finally was able to come up with poems that didnt start with the usual (and boring) "Sint zat te denken, wat hij [naam] zou schenken"" (founder, 29 Nov 2026)
- **Background:** "I am an AI engineer with 10 years of experience" (founder, 29 Nov 2026)
- **About the quality:** "ChatGPT resulted in poems that rhymed, but made no sense in Dutch as a Dutch native speaker." (founder, 29 Nov 2026). Basis: a number of spikes with the founder as the only blind judge. No record, no numbers.

## The competitors' own words (support for claim 1, not testimonials)

- "AI maakt niet altijd een perfect rijmend gedicht. Lees de regels daarom na" (Sinterklaasgedichten.com, FAQ, https://sinterklaasgedichten.com/sinterklaas-gedicht-ai, 29 Nov 2026)
- "Canva's Magic Write™ gedichtgenerator is een tekstschrijftool die is ontwikkeld met OpenAI's ChatGPT API." (Canva, FAQ, https://www.canva.com/nl_nl/maken/sinterklaas-gedicht/, 29 Nov 2026)

## Outside sources about ChatGPT's rhyme (support for claim 1, not testimonials)

Looked up on 29 Nov 2026 at the founder's request. No source was found in which a professor (hoogleraar) judges the rhyme of ChatGPT in Dutch. Two sources were read and support the claim that ChatGPT's Dutch rhyme often fails. They say nothing about SintGPT.

- **ai/blik, test of 11 Nov 2026** (published 12 Nov 2026, by the editors): six free chatbots got the same request one time. "In onze test van 11 november 2026 met zes gratis versies rijmden Claude en Manus alle acht regelparen zuiver. Bij ChatGPT waren het er vijf en bij Loes geen enkel." About ChatGPT's poem: "De tweede regel is ook geen lopende zin." (https://www.aiblik.nl/nieuws/sinterklaasgedicht-maken-met-ai, read 29 Nov 2026). Limits: one try per chatbot; other chatbots rhymed all pairs; the test had no poem makers in it ("in onze test zaten alleen chatbots").
- **University of Twente, 28 Nov 2025:** the article "Why does ChatGPT write terrible Secret Santa poems?" says: "Why are AI models such as ChatGPT often unable to rhyme properly? Thijs van Ede, AI researcher at the University of Twente, knows why and explains AI and rhyming." (https://www.utwente.nl/en/about-us/news-events-ceremonies/news/2025/11/747904/why-does-chatgpt-write-terrible-secret-santa-poems, read 29 Nov 2026). He is an Assistant Professor (universitair docent), not a hoogleraar. Limits: his explanation itself could not be read (the page shows only the introduction); the article is a year older than the model on the page.

Read and not used: Hart van Nederland quotes AI-hoogleraar Pim Haselager, but about ownership, not quality: "Maar het is niet meer van jou." (https://www.hartvannederland.nl/tech/ai/artikelen/chatgpt-verdringt-rijmpiet-haalt-het-hart-uit-het-dichten, read 29 Nov 2026).

## Numbers about the problem

- A Radar poll asked "Gebruik jij AI voor het maken van je sinterklaasgedicht?" (1,479 people, published 5 Dec 2025): 45% write the poem fully themselves, 21% use a rhyme dictionary or ask family for help, 17% ask AI for help, 12% let AI write the whole poem, 5% write no poem. (https://radar.avrotros.nl/artikel/meeste-mensen-schrijven-sinterklaasgedicht-zelf-maar-beetje-hulp-kan-geen-kwaad-62189, read 29 Nov 2026). It is an online poll of people who chose to answer, not a sample of the Netherlands. It proves that the problem and the use of AI are real, not that SintGPT solves it.

## Risk reversal

1 free poem per 24 hours, no account, with 1 free rewrite with a wish. A visitor reads the first stanza of a new poem before payment. No money-back guarantee: the right of withdrawal ends at once.

## Logos

None. The customers are private people.

## Screenshots

| File | What it shows | Claim |
|---|---|---|
| screenshots/chatgpt-vs-sintgpt.png | ChatGPT's poem with marked lines next to SintGPT's poem, same request (Grappig) | 1 |
| screenshots/poem-form.png | the form in three steps, six styles, "1 gratis gedicht over. Klaar in ongeveer een minuut." | 2, 4, 5, 7 |
| screenshots/example-poem-and-input.png | an example poem as PDF sheet, and "Dit wist de Sint" with the input | 3, 7 |
| screenshots/pdf-designs.png | the four PDF designs | feature "Opslaan als PDF" |

## Missing

- Testimonials (all claims): copy the survey answers with a quote tick after 5 Dec 2026; save praise from the contact form and ask the sender.
- Claim 1, to make it "found": show the 6 pairs without labels to 5 or more Dutch speakers and count the choices. Keep the record.
- Claim 1: the source note under the comparison is not on the live page.
- Claim 5: a screenshot of the blurred preview with "Lees het hele gedicht" (the student takes it).
- Claim 6: screenshots of "Pas aan" and of the wish field (the student takes them).
