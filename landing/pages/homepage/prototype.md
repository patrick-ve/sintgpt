# Prototype: homepage

Based on: `brief.md`, `product.md`, `features.md`, `story.md`, `research/icp.md`, `seo-brief.md`, `proof/proof.md`, `competitors.md`, `openings/product.md` (29 Nov 2026). Missing: testimonials (none exist), survey answers (the survey runs until 5 Dec 2026), 3 screens (the finished poem, "Pas aan", the wish field), and one fact for the FAQ (what the server does with the form input).

- **Title tag:** Sinterklaasgedicht maken in ongeveer een minuut | SintGPT
- **Meta description:** Sinterklaasgedicht maken en niet kunnen dichten? Vertel wat je weet en de Sint schrijft met AI een gedicht over die ene persoon. Eerste gedicht gratis.
- **URL:** /

## Page strategy

- **For:** all customers. A Dutch adult who must hand over a sinterklaasgedicht within days and feels that they cannot write one.
- **Want:** a poem that lands on pakjesavond: the person laughs, and it is clearly about them.
- **Main action:** write the free poem, button "Begin met rijmen" → #poem-form, then "Schrijf mijn gedicht". Secondary link: "Bekijk alle voorbeelden" → /voorbeelden
- **Visitors know:** solution-aware (search: Google first, then Bing)
- **Primary keyword:** sinterklaasgedicht maken
- **Lead:** product-led

## Page plan

- **Chapters:** 01 Persoonlijk gedicht → example-poem-and-input.png; 02 Zes stijlen, Rijmschema en lengte, Aanhef en ondertekening, Nederlands of Engels → poem-form.png (crop); 03 Pas het gedicht zelf aan, Herschrijf met een wens → TODO (2 screens); 04 Kopieer gedicht, Opslaan als PDF, Deel gedicht → pdf-designs.png
- **Promises:** no account and no e-mail address (proof.md: claim 2); the first poem is free (proof.md: claim 5); read the first stanza before you pay (proof.md: claim 5; features.md: Eerst lezen, dan betalen); your poems stay on your own device (features.md: Mijn gedichten)
- **Left out:** Numbers: proof.md has fewer than 3 dated numbers that give authority (the three time numbers are one fact and sit in the Trust line and the FAQ; the counts of edits, poems and ratings are marked "not used" or "too few")
- **Left out:** Testimonials: proof.md has no customer quotes
- **Added:** Poem form, after Hero
- **Named competitor (the founder's decision, 29 Nov 2026):** the Showcase names ChatGPT. No other section names a competitor.
- **Story elements kept (the student's note):** the customer's "niet kunnen dichten" in the hero; the empathy line as the headline of the Comparison; the pains as rows of the Comparison; the philosophical line in the FAQ; "Sint zat te denken" in the FAQ; three pillars as chapters 01 to 03

## 1. Nav

**Body:** "SintGPT · Hoe werkt het · Prijzen · Vragen"

**CTA Primary:** `Begin met rijmen` → #poem-form

---

## 2. Hero
<!-- Layout: split -->

**Headline:** "Een grappig sinterklaasgedicht maken, ook als je niet kunt dichten"
**Rotating lead:**
<!-- The founder's idea, 29 Nov 2026. The part before the comma changes; ", ook als je niet kunt dichten" stays. The first lead is in the HTML as the h1, because it holds the primary keyword. Rules: landing/brand.md, Components. -->
- "Een grappig sinterklaasgedicht maken,"
- "Je collega roasten met Sinterklaas,"
- "Je schoonmoeder liefdevol plagen,"
- "Opa laten lachen op pakjesavond,"
- "Je geliefde een pikant gedicht geven,"
- "Vanavond nog een gedicht af hebben,"

**Subhead:** "Vertel de Sint wat je weet: de hobby, de vaste gewoonte, dat ene verhaal van vorig jaar. Na ongeveer een minuut lees je een gedicht op rijm dat over die ene persoon gaat."
**Checklist:**
- ✓ Zes stijlen, van Grappig tot Roast
- ✓ Elke regel kun je zelf nog veranderen
- ✓ Kopiëren, delen of printen als PDF

**CTA Primary:** `Begin met rijmen` → #poem-form
**Next to the button:** "Je eerste gedicht is gratis. Geen account nodig."
**CTA Secondary:** `Bekijk alle voorbeelden` → /voorbeelden

> **Visual:** An example poem as a sheet, large (file: screenshots/example-poem-and-input.png, crop: the poem)

---

## 17. Poem form
<!-- Layout: how it works · cards -->
<!-- This is the live form (id poem-form). The texts below are the on-screen strings of the form on 29 Nov 2026, not new copy. -->

**Headline:** "Schrijf je sinterklaasgedicht in drie stappen"

### Step 1: Voor wie is het?
**Body:** "Naam ontvanger (verplicht) · Sinterklaascadeau · 'Noem het cadeau' of 'Houd het geheim'"

> **Visual:** Form card 1: name and present (file: screenshots/poem-form.png, crop)

### Step 2: Wat maakt hen bijzonder?
**Body:** "Leuke weetjes over de ontvanger · 'Hoe meer je vertelt, hoe persoonlijker het gedicht.'"

> **Visual:** Form card 2: the weetjes field (file: screenshots/poem-form.png, crop)

### Step 3: Hoe moet het klinken?
**Body:** "Gedichtstijl: Grappig, Roast, Pikant, Klassiek, Ironisch, Ouderwets · Rijmschema: AABB, ABAB, ABBA, Limerick · Taal: Nederlands, Engels · Aantal regels: 8 tot 40 · Aanhef en ondertekening · Knop: 'Schrijf mijn gedicht' · Naast de knop: '1 gratis gedicht over. Klaar in ongeveer een minuut.'"

> **Visual:** Form card 3: styles, rhyme scheme, length, the button (file: screenshots/poem-form.png, crop)

<!-- Design (step 10, 29 Nov 2026): the founder picked "one open book". The form is drawn as the real form, so the three Body lines above show as fields. The written poem then appears under the form, not next to it (a change to the app on desktop). The language buttons have no flags (brand: emoji only on the six style buttons). -->

**On-screen strings of the live form** (word for word from `screenshots/poem-form.png` and `locales/nl.ts`; not new copy):
- "Naam ontvanger" · "(verplicht)" · placeholder "Bijvoorbeeld: Marieke"
- "Sinterklaascadeau" · placeholder "Een boek, speelgoed, kookgerei, etc." · "Noem het cadeau" · "Houd het geheim" · screen-reader label "Cadeau vermelden?"
- "Leuke weetjes over de ontvanger" · placeholder "Vertel zo uitgebreid mogelijk over hobby's, werk, sport, interesses of andere anekdotes. Bijvoorbeeld: Sinterklaas is een echte paardenliefhebber en brengt uren door met zijn trouwe schimmel Amerigo. Hij houdt van pepernoten en speculaas, maar heeft een hekel aan dropjes. In zijn vrije tijd leest hij graag brieven van kinderen en hij vergeet vaak waar hij zijn mijter heeft neergelegd..." · "Hoe meer je vertelt, hoe persoonlijker het gedicht."
- "Gedichtstijl" · "😄 Grappig" · "🔥 Roast" · "🌶️ Pikant" · "📜 Klassiek" · "😏 Ironisch" · "🎩 Ouderwets"
- "Rijmschema" · "AABB" · "ABAB" · "ABBA" · "Limerick" · "Taal" · "Nederlands" · "Engels"
- "Aantal regels: 12" · "8 regels" · "40 regels"
- "Aanhef en ondertekening" · "Lieve [naam], … Van Sint & Piet" · "Staat boven en onder het gedicht en telt niet mee in het aantal regels."
- "Meer opties: wie schrijft het en voor welk publiek?" · "Geschreven door" · placeholder "Bijvoorbeeld: een 8-jarig kind, een collega, een familielid..." · "Het gedicht klinkt alsof deze persoon het schreef." · "Voor welk publiek" · placeholder "Bijvoorbeeld: groep 5/6 van de basisschool, volwassen werkplek, familie..." · "Het gedicht past bij de mensen die het horen."
- "Schrijf mijn gedicht" · "1 gratis gedicht over. Klaar in ongeveer een minuut."

---

## 3. Trust line
<!-- Layout: strip -->

**Body:** "De helft van de gedichten stond er binnen 54 seconden. Gemeten van 24 tot en met 29 november 2026."

---

## 6. How it works
<!-- Layout: timeline -->

**Headline:** "Van lootje tot pakjesavond"

### Step 1: Jij vertelt wat je weet
**Body:** "De naam, het cadeau en je weetjes. Dat opa elke merel in de tuin Henk noemt, bijvoorbeeld. Rijmen hoeft niet, dat doet de Sint."

> **Visual:** The weetjes field, filled in (file: screenshots/poem-form.png, crop)

### Step 2: De Sint schrijft, jij leest mee
**Body:** "Na ongeveer een minuut staat het gedicht er. Zit een regel niet lekker? Verander hem zelf, of zeg wat er anders moet."

> **Visual:** The finished poem with its buttons
<!-- TODO: needs screen: the finished poem on the page, with "Kopieer gedicht", "Pas aan" and "Zeg wat er anders moet" -->

### Step 3: Het gedicht gaat mee met het cadeau
**Body:** "Kopieer het, print het als PDF of stuur het door. Op pakjesavond hoeft alleen nog iemand het voor te lezen."
**Captions under the four sheets:** "Perkament" · "Pakjesavond" · "Cadeaupapier" · "Schoolschrift"
<!-- The captions are the names of the designs in features.md; added in step 10 with the picked design. -->

> **Visual:** The four PDF designs side by side (file: screenshots/pdf-designs.png)

---

## 7. Promise strip
<!-- Layout: cards -->

### Geen account, geen e-mailadres
Je vult het formulier in en leest je gedicht. Meer vragen we niet.

### Je eerste gedicht is gratis
Elke 24 uur schrijft de Sint er één voor niets.

### Eerst lezen, dan betalen
Van een volgend gedicht lees je de eerste strofe voordat je iets betaalt.

### Je gedichten blijven bij jou
Ze staan op je eigen apparaat, de laatste 50. Niet in een account.

---

## 8. Features
<!-- Layout: chapters -->

**Headline:** "Wat er in het gedicht komt, en wat je ermee doet"

### 01 · Dit wist de Sint. En dit maakte hij ervan.
**Feature:** Persoonlijk gedicht
**Subhead:** "Elk voorbeeld staat naast de weetjes waar het uit kwam. Zo zie je wat er met jouw zinnen gebeurt voordat je er één typt."
**Points:**
- Hobby's, gewoontes en anekdotes: wat jij invult, komt terug in de regels.
- Schrijf gerust veel: bij 63% van de gedichten in november 2026 kreeg de Sint een flinke lap tekst mee.

> **Visual:** "Dit wist de Sint" next to the poem (file: screenshots/example-poem-and-input.png)

### 02 · Lief voor oma, lekker venijn voor je zwager
**Feature:** Zes stijlen
**Subhead:** "Grappig, Klassiek, Ironisch, Ouderwets, Pikant of Roast. Jij kent de familie, dus jij bepaalt hoe ver de Sint mag gaan."
**Points:**
- Rijmschema en lengte: AABB, ABAB, ABBA of een limerick, van 8 tot 40 regels.
- Aanhef en ondertekening: 'Lieve' met de naam erboven en 'Van Sint & Piet' eronder. Of zet ze uit.
- Nederlands of Engels, voor de schoonfamilie uit het buitenland.

> **Visual:** The six style buttons, Grappig chosen (file: screenshots/poem-form.png, crop)

### 03 · Daarna maak je hem zelf nóg leuker
**Feature:** Pas het gedicht zelf aan
**Subhead:** "De Sint schrijft een eerste versie, en jij maakt hem af."
**Points:**
- Pas het gedicht zelf aan: verander een woord of een hele regel, direct in het gedicht.
- Herschrijf met een wens: zeg wat er anders moet, bijvoorbeeld korter of grappiger, en de Sint schrijft het opnieuw.

> **Visual:** A poem line being changed with "Pas aan"
<!-- TODO: needs screen: a poem with "Pas aan" open (proof.md: Missing, claim 6) -->
<!-- TODO: needs screen: the wish field "Zeg wat er anders moet" with the chips (proof.md: Missing, claim 6) -->

### 04 · Op het papier staat alleen jouw gedicht
**Feature:** Opslaan als PDF
**Subhead:** "Geen logo, geen sitenaam. Kies perkament, pakjesavond, cadeaupapier of een schoolschrift en leg het bij het cadeau."
**Points:**
- Kopieer gedicht: de titel en de strofen blijven heel in Word en Google Docs.
- Deel gedicht: met een korte link, via WhatsApp of per e-mail.

> **Visual:** The four PDF designs, one poem each (file: screenshots/pdf-designs.png)

**CTA Primary:** `Begin met rijmen` → #poem-form
**Next to the button:** "Je eerste gedicht is gratis. Geen account nodig."

---

## 9. Showcase
<!-- Layout: before-after -->

**Headline:** "ChatGPT of de Sint: welke zou jij voorlezen?"
**Subhead:** "Links het gedicht van ChatGPT, rechts dat van de Sint. Ze kregen precies hetzelfde verzoek, in zes stijlen."
**Body:** "Het verzoek: een grappig gedicht voor Opa Kees. Hij krijgt een verrekijker, kijkt elke ochtend naar de vogels en noemt elke merel Henk. Opa Kees is verzonnen, de gedichten zijn echt.

Waar het gedicht van ChatGPT vandaan komt: we vroegen het op 10 november 2026 aan het model achter de gratis versie van ChatGPT, met alleen het verzoek dat erboven staat. Aan het antwoord veranderden we niets. Per stijl vroegen we het vijf keer. Hier staat de zwakste van de vijf.

Wij zijn niet de enigen die het zien. In een test van ai/blik (11 november 2026, zes gratis chatbots, één poging elk) rijmden bij ChatGPT vijf van de acht regelparen. En een AI-onderzoeker van de Universiteit Twente legde in november 2025 uit waarom ChatGPT vaak niet goed rijmt."

**CTA Secondary:** `Bekijk alle voorbeelden` → /voorbeelden

**Labels in the pair:** "ChatGPT" · "SintGPT" · "Grappig" · "Gedicht voor Opa Kees"
**Style tabs:** "Grappig" · "Klassiek" · "Ironisch" · "Ouderwets" · "Pikant" · "Roast"
<!-- The labels and the six style tabs are those of the live section; added in step 10 with the picked design (B: one request, two answers). The two poems are the real texts of utils/chatgptPoems.ts and utils/examplePoems.ts, word for word. -->

> **Visual:** ChatGPT's poem and SintGPT's poem, side by side (file: screenshots/chatgpt-vs-sintgpt.png)
<!-- The founder decided on 29 Nov 2026 to name ChatGPT here. The course rule is that a page names no competitor, so the fact check reports this section. -->
<!-- The source note says "de zwakste van de vijf" (the founder's decision, 29 Nov 2026; ISSUES.md: each ChatGPT poem is the worst of five runs). Keep this sentence when the copy changes. -->

---

## 11. Comparison
<!-- Layout: table -->

**Headline:** "Je weet precies wat je wilt zeggen, maar het wil niet rijmen."
**Body:** "Kolomkoppen: 'Met SintGPT' · 'Zonder'"

**Row:** Beginnen
**With SintGPT:** Je vult in wat je weet. De eerste regel is niet jouw probleem.
**Without:** Een leeg vel, en dan toch maar "Sint zat te denken".

**Row:** De avond ervoor
**With SintGPT:** Ongeveer een minuut wachten, en het ligt bij het cadeau.
**Without:** Zelf schrijven, met een rijmwoordenboek open en de klok in beeld.

**Row:** Over wie het gaat
**With SintGPT:** Over opa en zijn merel Henk.
**Without:** Een standaardgedicht van internet, waar je alleen de naam in verandert.

**Row:** Een chatbot vragen
**With SintGPT:** Eén formulier met drie vragen.
**Without:** Je moet zelf bedenken hoe je het vraagt, en het nog eens vragen als het niet lukt.

**Row:** Een gedichtenmaker op internet
**With SintGPT:** Geen account en geen e-mailadres.
**Without:** Vaak eerst je e-mailadres of een account.

---

## 13. Pricing
<!-- Layout: tiers -->

**Headline:** "Het eerste gedicht krijg je van de Sint"
**Subhead:** "Meer nodig? Dan betaal je één keer, zonder abonnement. Alle prijzen zijn inclusief btw."

### Gratis
**Price:** €0
- 1 gedicht per 24 uur
- 1 keer herschrijven met een wens
- Kopiëren, delen en opslaan als PDF

**CTA Primary:** `Begin met rijmen` → #poem-form
**Next to the button:** "Geen account nodig."

**Label above the paid plans:** "Na je gratis gedicht"
<!-- Added in step 10 with the picked design (A: free plan first, then four prices). -->

### 1 gedicht
**Price:** €1,99, één keer
- 1 gedicht, te gebruiken tot pakjesavond
- Zonder herschrijven

### 3 gedichten
**Price:** €3,99, één keer
- 3 gedichten, te gebruiken tot pakjesavond
- Zonder herschrijven

### Gezin
**Price:** €4,99, één keer
- Gedichten voor het hele gezin, 365 dagen lang
- Herschrijven met een wens hoort erbij
- Maximaal 100 gedichten per dag

**Body:** "Aanbevolen. Voor €1 meer dan 3 gedichten schrijf je voor het hele gezin."

### Hele familie
**Price:** €12,99, één keer
- Geldig tot en met pakjesavond volgend jaar
- Herschrijven met een wens hoort erbij
- 2 extra PDF-ontwerpen (goudfolie en stoomboot) en surprise-ideeën
- Maximaal 100 gedichten per dag

**Body:** "Betalen doe je pas na je gratis gedicht, met iDEAL of creditcard. Van een nieuw gedicht lees je eerst de eerste strofe.

Goed om vooraf te weten: je krijgt geen geld terug, want het herroepingsrecht vervalt direct na de aankoop. En er is geen account: je toegang hoort bij de browser waarin je betaalt. Op een ander apparaat zet je hem terug met je betalings-ID."

**CTA Secondary:** `Bekijk alle voorbeelden` → /voorbeelden

---

## 14. FAQ
<!-- Layout: accordion -->

**Headline:** "Vragen voor je begint"
**Group labels:** "Het gedicht" · "Eigen werk" · "Betalen" · "Privacy"
<!-- Added in step 10 with the picked design (B: grouped by worry). The groups: Het gedicht = Hoe maak ik…, Kan AI…, Hoe lang duurt het, Hoe lang moet…, Hoe begin je…; Eigen werk = Merkt iemand…, Is het dan nog wel…; Betalen = Is het gratis, Ik heb betaald…; Privacy = Heb ik een account…, Wat gebeurt er…. The order inside a group is the order below. -->

### Hoe maak ik een sinterklaasgedicht?
1. Schrijf op wat je over de persoon weet: een hobby, een vaste gewoonte, een verhaal dat de hele familie kent.
2. Kies de toon. Lief, grappig of met venijn?
3. Rijm het zelf, of laat het de Sint doen: vul het formulier in en lees na ongeveer een minuut je gedicht.

### Kan AI een goed sinterklaasgedicht schrijven?
Ja, als je iets te vertellen hebt. De Sint op deze site is AI, en hij weet alleen wat jij invult. Hoe meer je vertelt, hoe meer regels over die ene persoon gaan. Bekijk de voorbeelden, met ernaast wat de schrijver invulde, en oordeel zelf.

### Is het gratis?
Het eerste gedicht wel: 1 gedicht per 24 uur, zonder account. Wil je er meer, dan betaal je één keer, vanaf €1,99.

### Merkt iemand dat ik het niet zelf heb geschreven?
Dat kunnen we je niet beloven. Wat helpt: het gedicht gaat over jouw weetjes, dus over dingen die alleen iemand uit de familie weet. Verander daarna een paar regels in je eigen woorden. En print de PDF, want daar staat geen sitenaam op. Een gedeelde link opent wel op sintgpt.com.

### Is het dan nog wel mijn eigen gedicht?
Daar denkt niet iedereen hetzelfde over. In een peiling van Radar (1.479 mensen, december 2025) schreef 45% het gedicht helemaal zelf, gebruikte 21% een rijmwoordenboek of hulp van familie, vroeg 17% AI om hulp en liet 12% AI het hele gedicht schrijven. Wij vinden dat een goed gedicht voortkomt uit hoe goed je iemand kent, niet uit hoe goed je kunt rijmen. De weetjes zijn van jou, en het laatste woord ook.

### Hoe lang duurt het?
Ongeveer een minuut. Van 24 tot en met 29 november 2026 stond de helft van de gedichten er binnen 54 seconden en 89% binnen anderhalve minuut. 1 op de 10 duurde langer dan 99 seconden.

### Hoe lang moet een sinterklaasgedicht zijn?
Lang genoeg voor twee of drie rake weetjes, kort genoeg om voor te lezen. Hier kies je zelf, van 8 tot 40 regels. Meer tips staan in [Een kort sinterklaasgedicht schrijven](/blog/kort-sinterklaasgedicht).

### Hoe begin je een sinterklaasgedicht?
Niet met "Sint zat te denken". Begin met iets wat alleen over deze persoon gaat. Voorbeelden staan bij de [openingszinnen en slotzinnen](/blog/sinterklaasgedicht-beginnen-en-afsluiten).

### Heb ik een account of e-mailadres nodig?
Nee. Je vult het formulier in en leest je gedicht. Je gedichten blijven op je eigen apparaat staan, de laatste 50.

### Wat gebeurt er met wat ik invul?
Je gedichten staan alleen op je eigen apparaat. Deel je een gedicht met een korte link, dan werkt die link 90 dagen. Is je gratis gedicht op, dan bewaart de Sint een nieuw gedicht 2 uur, zodat je het na het betalen kunt lezen. De rest staat in de [privacyverklaring](/privacy).
<!-- TODO: needs fact: what the server does with the name and the weetjes after the poem is written. It is not in features.md or product.md. -->

### Ik heb betaald en zit nu op een ander apparaat. Wat nu?
Je toegang hoort bij de browser waarin je betaalde. Met je betalings-ID zet je hem terug in een andere browser.

---

## 15. Final CTA
<!-- Layout: banner -->

**Headline:** "Jij de weetjes, de Sint het rijm"

**CTA Primary:** `Begin met rijmen` → #poem-form
**Next to the button:** "Je eerste gedicht is gratis. Geen account nodig."

> **Visual:** A finished poem on perkament paper (file: screenshots/pdf-designs.png, crop)

---

## 16. Footer

**Body:** "Bekijk alle voorbeelden · Lootjes trekken · Blog · Sinterklaas poem (English) · Contact · Privacy · Voorwaarden"
