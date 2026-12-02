<template>
  <BlogPost
    slug="sinterklaasgedicht-chatgpt-claude"
    lead="Gebruik je ChatGPT of Claude al voor van alles? Dan kun je daar nu ook een sinterklaasgedicht van SintGPT aanvragen. Je voegt SintGPT één keer toe als MCP-server, vertelt de assistent voor wie het gedicht is, en krijgt een link naar het ingevulde formulier. Daar schrijft de Sint het gedicht in ongeveer een minuut."
    seo-title="Sinterklaasgedicht met ChatGPT of Claude | SintGPT"
    seo-description="Vraag een sinterklaasgedicht aan in ChatGPT of Claude. Zo voeg je SintGPT toe als MCP-server, en zo schrijft de Sint in een minuut een gedicht dat rijmt."
    og-image="blog-sinterklaasgedicht-chatgpt-claude"
    :toc="[
      { id: 'een-sinterklaasgedicht-aanvragen-in-chatgpt-of-claude', label: 'Een sinterklaasgedicht aanvragen in ChatGPT of Claude' },
      { id: 'waarom-niet-gewoon-de-assistent-zelf', label: 'Waarom niet gewoon de assistent zelf?' },
      { id: 'sintgpt-toevoegen-aan-claude', label: 'SintGPT toevoegen aan Claude' },
      { id: 'sintgpt-toevoegen-aan-chatgpt', label: 'SintGPT toevoegen aan ChatGPT' },
      { id: 'claude-code-en-andere-apps', label: 'Claude Code en andere apps' },
      { id: 'zo-vraag-je-om-een-gedicht', label: 'Zo vraag je om een gedicht' },
      { id: 'wat-gebeurt-er-met-wat-je-vertelt', label: 'Wat gebeurt er met wat je vertelt?' },
    ]"
  >
    <h2 id="een-sinterklaasgedicht-aanvragen-in-chatgpt-of-claude" class="text-3xl font-bold mt-8 mb-4">Een sinterklaasgedicht aanvragen in ChatGPT of Claude</h2>
    <p class="leading-relaxed mb-4">
      AI-assistenten zoals ChatGPT en Claude kunnen samenwerken met andere diensten. Dat gaat via <strong>MCP</strong>, het Model Context Protocol: een open standaard waarmee een assistent een dienst op internet kan gebruiken. SintGPT heeft zo'n koppeling, een MCP-server op het adres <code class="rounded bg-red-50 px-1.5 py-0.5 text-red-900">https://sintgpt.com/mcp</code>.
    </p>
    <p class="leading-relaxed mb-4">
      Heb je SintGPT toegevoegd, dan gaat het zo:
    </p>
    <ol class="list-decimal pl-6 text-gray-800 space-y-2 mb-4 marker:text-red-600">
      <li>Je vertelt de assistent voor wie het gedicht is en wat die persoon bijzonder maakt.</li>
      <li>De assistent vult daarmee het formulier van SintGPT in: de naam, de weetjes, het cadeau, de stijl en de lengte.</li>
      <li>Je krijgt een link naar dat ingevulde formulier.</li>
      <li>Je opent de link, kijkt alles na en drukt op de knop. De Sint schrijft het gedicht in ongeveer een minuut.</li>
    </ol>
    <p class="leading-relaxed mb-4">
      Het gedicht ontstaat dus op SintGPT zelf. Daar kun je het delen met een link, kopiëren of opslaan als PDF. Je eerste gedicht is gratis. Wil je niet eerst iets toevoegen? Dan kun je ook <NuxtLink to="/#poem-form" data-cta="blog:sinterklaasgedicht-chatgpt-claude:tekst" class="text-red-700 underline underline-offset-2 hover:text-red-900">meteen op SintGPT een gedicht laten schrijven</NuxtLink>.
    </p>

    <h2 id="waarom-niet-gewoon-de-assistent-zelf" class="text-3xl font-bold mt-8 mb-4">Waarom niet gewoon de assistent zelf?</h2>
    <p class="leading-relaxed mb-4">
      Een algemene assistent kan zelf ook een gedicht schrijven. Maar een sinterklaasgedicht vraagt om een paar dingen tegelijk: regels die even lang zijn, echt rijm, grappen over de ontvanger en een slot dat raak is. Daar gaat het bij een algemeen antwoord makkelijk mis. Op de homepage zie je per stijl <NuxtLink to="/#examples-title" class="text-red-700 underline underline-offset-2 hover:text-red-900">een gedicht van ChatGPT naast een gedicht van SintGPT</NuxtLink>, voor dezelfde vraag.
    </p>
    <p class="leading-relaxed mb-4">
      SintGPT doet maar één ding: sinterklaasgedichten. Je kiest uit zes stijlen (Grappig, Klassiek, Ironisch, Ouderwets, Pikant en Roast), vier rijmschema's (AABB, ABAB, ABBA en de limerick) en een lengte van 8 tot 40 regels. Lees meer over die keuzes in <NuxtLink to="/blog/sinterklaasgedicht-stijlen" class="text-red-700 underline underline-offset-2 hover:text-red-900">de zes stijlen van een sinterklaasgedicht</NuxtLink>.
    </p>
    <p class="leading-relaxed mb-4">
      Met de koppeling hoef je niet te kiezen. Je praat met de assistent die je al gebruikt, en de Sint schrijft het gedicht.
    </p>

    <h2 id="sintgpt-toevoegen-aan-claude" class="text-3xl font-bold mt-8 mb-4">SintGPT toevoegen aan Claude</h2>
    <p class="leading-relaxed mb-4">
      In Claude heet een koppeling een connector. Dit werkt op de website en in de app:
    </p>
    <ol class="list-decimal pl-6 text-gray-800 space-y-2 mb-4 marker:text-red-600">
      <li>Ga naar Customize &gt; Connectors (claude.ai/customize/connectors).</li>
      <li>Kies Add en dan "Add custom connector".</li>
      <li>Vul als naam SintGPT in, en als URL https://sintgpt.com/mcp.</li>
      <li>Kies bij Authentication "No sign-in" en sla op.</li>
    </ol>
    <p class="leading-relaxed mb-4">
      Met een gratis account kun je 1 eigen connector toevoegen. De knoppen kunnen in je app ook Nederlandse namen hebben.
    </p>

    <h2 id="sintgpt-toevoegen-aan-chatgpt" class="text-3xl font-bold mt-8 mb-4">SintGPT toevoegen aan ChatGPT</h2>
    <ol class="list-decimal pl-6 text-gray-800 space-y-2 mb-4 marker:text-red-600">
      <li>Ga naar Plugins (chatgpt.com/plugins) en kies de plusknop.</li>
      <li>Kies "Add custom MCP server". Vul als naam SintGPT in, en als Server URL https://sintgpt.com/mcp.</li>
      <li>Kies "No authentication", vink "I understand and want to continue" aan en kies "Create as a plugin".</li>
      <li>Installeer de plugin en noem @SintGPT in je vraag.</li>
    </ol>
    <div class="bg-[#fff3c9] p-6 rounded-lg my-6 border border-[#F4CD60]">
      <h3 class="text-xl font-bold text-red-900 mb-3 font-display">Let op je abonnement</h3>
      <p class="text-red-800">Op 1 december 2026 stond ChatGPT eigen MCP-servers alleen toe bij de zakelijke abonnementen: Business, Enterprise en Edu. Zie je de knop niet, gebruik dan Claude of schrijf het gedicht direct op SintGPT.</p>
    </div>

    <h2 id="claude-code-en-andere-apps" class="text-3xl font-bold mt-8 mb-4">Claude Code en andere apps</h2>
    <p class="leading-relaxed mb-4">
      Werk je met Claude Code? Voer dan dit commando uit in je terminal:
    </p>
    <p class="mb-4">
      <code class="block overflow-x-auto rounded-lg bg-[#3d0716] px-4 py-3 text-[#f7dfc0]">claude mcp add --transport http sintgpt https://sintgpt.com/mcp</code>
    </p>
    <p class="leading-relaxed mb-4">
      Elke andere app die externe MCP-servers met Streamable HTTP ondersteunt, werkt met hetzelfde adres. Je hebt geen account en geen sleutel nodig. Alle stappen staan ook op de pagina <NuxtLink to="/ai-assistent" class="text-red-700 underline underline-offset-2 hover:text-red-900">SintGPT in ChatGPT en Claude</NuxtLink>.
    </p>

    <h2 id="zo-vraag-je-om-een-gedicht" class="text-3xl font-bold mt-8 mb-4">Zo vraag je om een gedicht</h2>
    <p class="leading-relaxed mb-4">
      Je hoeft geen vaste woorden te gebruiken. Zeg voor wie het gedicht is en geef een paar weetjes. Bijvoorbeeld:
    </p>
    <div class="bg-red-50 border-l-4 border-red-600 p-6 my-6 rounded-r-lg">
      <p class="font-bold text-red-900 mb-2">Voorbeeldvraag</p>
      <p class="font-text text-lg text-red-900 leading-relaxed mb-3 last:mb-0">
        Schrijf met SintGPT een grappig sinterklaasgedicht voor mijn collega Sanne. Ze fietst elke dag 30 kilometer naar kantoor en vergeet altijd haar lunch. Ze krijgt een fietstas.
      </p>
    </div>
    <p class="leading-relaxed mb-4">
      Mist de assistent iets, dan vraagt die door. Je kunt ook meer meegeven:
    </p>
    <ul class="list-disc pl-6 text-gray-800 space-y-2 mb-4 marker:text-red-600">
      <li><strong>De stijl</strong>: Grappig, Klassiek, Ironisch, Ouderwets, Pikant of Roast.</li>
      <li><strong>Het cadeau</strong>, en of het gedicht dat mag noemen of er alleen naar mag hinten.</li>
      <li><strong>De lengte</strong> in regels, en het rijmschema.</li>
      <li><strong>De taal</strong>: Nederlands of Engels. Voor een Engels gedicht helpen de <NuxtLink to="/blog/sinterklaasgedicht-in-het-engels" class="text-red-700 underline underline-offset-2 hover:text-red-900">tips voor een Engelstalig sinterklaasgedicht</NuxtLink>.</li>
      <li><strong>Wie er meeluistert</strong>, bijvoorbeeld de hele familie met jonge kinderen.</li>
    </ul>
    <p class="leading-relaxed mb-4">
      Hoe meer de Sint weet, hoe persoonlijker het gedicht. Welke weetjes goed werken, lees je in <NuxtLink to="/blog/hoe-schrijf-je-het-perfecte-sinterklaasgedicht" class="text-red-700 underline underline-offset-2 hover:text-red-900">zelf een sinterklaasgedicht schrijven</NuxtLink>.
    </p>
    <div class="bg-[#fff3c9] p-6 rounded-lg my-6 border border-[#F4CD60]">
      <h3 class="text-xl font-bold text-red-900 mb-3 font-display">Kijk het formulier even na</h3>
      <p class="text-red-800">De assistent vat samen wat je vertelde. Open je de link, kijk dan de naam en de weetjes na voordat je op de knop drukt. Een tikfout in een naam staat anders ook in het gedicht.</p>
    </div>

    <h2 id="wat-gebeurt-er-met-wat-je-vertelt" class="text-3xl font-bold mt-8 mb-4">Wat gebeurt er met wat je vertelt?</h2>
    <p class="leading-relaxed mb-4">
      De assistent stuurt wat je vertelt naar de MCP-server van SintGPT. Die maakt er alleen de link van en bewaart niets. De gegevens staan in de link na het #-teken. Dat deel stuurt je browser niet naar de server van SintGPT.
    </p>
    <p class="leading-relaxed mb-4">
      Wat de assistent zelf met je gesprek doet, regelt de privacyverklaring van die assistent. Hoe SintGPT met je gegevens omgaat, lees je in de <NuxtLink to="/privacy" class="text-red-700 underline underline-offset-2 hover:text-red-900">privacyverklaring van SintGPT</NuxtLink>.
    </p>

    <div class="bg-red-50 border-2 border-red-600 rounded-xl p-8 my-8 text-center shadow-lg">
      <h3 class="text-2xl font-bold text-red-900 mb-4 font-display">Liever meteen zelf invullen?</h3>
      <p class="text-red-800 mb-6 font-medium">
        Op SintGPT vul je de naam, het cadeau en een paar weetjes in. In ongeveer een minuut schrijft de Sint een gedicht dat echt rijmt. Je eerste gedicht is gratis.
      </p>
      <NuxtLink
        to="/"
        data-cta="blog:sinterklaasgedicht-chatgpt-claude"
        class="inline-block px-8 py-3 bg-red-600 text-white rounded-lg font-bold hover:bg-red-700 transition-transform transform hover:scale-105 text-lg border border-[#F4CD60]"
      >
        Laat de Sint je gedicht schrijven →
      </NuxtLink>
    </div>
  </BlogPost>
</template>
