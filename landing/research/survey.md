# Customer survey: SintGPT

Decided with the owner on 29 Nov 2026.

- **Who gets it:** visitors who just copied a poem on the home page (the moment they got what they came for). One time per browser, easy to skip.
- **Where:** a line next to "Gekopieerd! Hoe vind je dit gedicht?" with a link to `/vragen` (opens in a new tab, so the poem stays on screen).
- **How the answers arrive:** `POST /api/survey` sends each answer to the owner's Telegram chat (the chat of the alerts and the contact form). Nothing is stored on the site. Not by e-mail: there are few buyers, and last season's buyers get one mail only.
- **Reward:** "Hele familie cadeau tot en met pakjesavond". The visitor leaves an e-mail address; the owner sends a season gift link by hand (`NUXT_GIFT_CODES_SEASON`). The reward is named before the questions and given after the answers.
- **Target:** 15 or more answers before 5 December 2026. Then run `/lp-research` again.
- **Signed by:** Patrick.

## The questions

All open text, none required on its own (the visitor must answer at least one). Each covers one part of SPICED.

1. Voor wie schreef je dit gedicht, en voor welke gelegenheid? *(Situation)*
2. Wat maakte dat je juist nu hulp zocht bij je sinterklaasgedicht? *(Critical Event)*
3. Wat lukte er niet voordat je SintGPT probeerde? *(Pain)*
4. Wat heb je met het gedicht gedaan, en hoe hielp het je? *(Impact)*
5. Waarom koos je SintGPT, en niet iets anders (zoals ChatGPT of zelf dichten)? *(Decision)*
6. Wat hadden we beter kunnen doen?

Then:

- E-mailadres (optional): "Vul het in als je het cadeau wilt. We gebruiken het alleen om je de cadeaulink te sturen."
- One checkbox: "Mogen we je antwoord op onze site citeren? (zonder je naam)"

## The texts

Line after a copy:

> Help de Sint: 6 korte vragen, en je krijgt Hele familie cadeau →

Top of `/vragen`:

> **Help de Sint een handje**
>
> Ik ben Patrick en ik maak SintGPT. Ik wil graag begrijpen waarom mensen zoals jij het gebruiken, zodat ik het beter kan uitleggen aan anderen.
>
> Beantwoord 6 korte vragen (ongeveer 3 minuten) en je krijgt Hele familie cadeau tot en met pakjesavond: zoveel gedichten als je wilt, herschrijven, 2 extra PDF-ontwerpen en surprise-ideeën.

After sending:

> Dank je wel! Liet je een e-mailadres achter? Dan stuur ik je de cadeaulink zo snel mogelijk. — Patrick

## When the answers are in

Copy the answers from Telegram into `landing/research/data/survey-2026-12.md`, one block per answer, without the e-mail addresses. Keep the line "Citeren: ja/nee" with each answer: only "ja" may go on a page as a quote.
