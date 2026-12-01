<script setup lang="ts">
// How to add the public MCP server (server/routes/mcp.ts) to an AI assistant.
// A browser that opens https://sintgpt.com/mcp lands here too. The steps per
// app (menu names, plans) are in the locales (`assistant`); check them again
// when ChatGPT or Claude change their settings.

const MCP_URL = 'https://sintgpt.com/mcp';
const CLAUDE_CODE_COMMAND = `claude mcp add --transport http sintgpt ${MCP_URL}`;

const { t } = useI18n();

// Search engines see the Dutch text, like on every other page.
useSeoMeta({
  title: () => t('assistant.seoTitle'),
  description: () => t('assistant.description'),
  ogTitle: () => t('assistant.title'),
  ogDescription: () => t('assistant.description'),
});
useOgImage('home', 'SintGPT schrijft een persoonlijk sinterklaasgedicht');
useHead({
  link: [{ rel: 'canonical', href: 'https://sintgpt.com/ai-assistent' }],
});

const apps = computed(() => (['claude', 'chatgpt'] as const).map(id => ({
  id,
  heading: t(`assistant.${id}.heading`),
  steps: t(`assistant.${id}.steps`) as unknown as string[],
  note: t(`assistant.${id}.note`),
})));

const copied = ref<'url' | 'command' | null>(null);
let copiedTimer: ReturnType<typeof setTimeout> | undefined;
const copy = async (what: 'url' | 'command') => {
  try {
    await navigator.clipboard.writeText(what === 'url' ? MCP_URL : CLAUDE_CODE_COMMAND);
    copied.value = what;
    clearTimeout(copiedTimer);
    copiedTimer = setTimeout(() => (copied.value = null), 2000);
  } catch {
    // No clipboard (an old browser or a blocked permission): the text is on screen to select.
  }
};
onBeforeUnmount(() => clearTimeout(copiedTimer));
</script>

<template>
  <div class="min-h-screen bg-[#fdf6e3]">
    <header class="bg-[#3d0716] border-t-[6px] border-[#d4a853]">
      <div class="mx-auto max-w-[1240px] px-4 sm:px-6 py-5">
        <NuxtLink to="/" class="font-display font-bold text-3xl md:text-[2rem] leading-none text-[#f4cd60]">
          {{ t('header.title') }}
        </NuxtLink>
      </div>
    </header>

    <main class="mx-auto max-w-[40rem] px-4 sm:px-6 py-10 md:py-14 text-[#3b2a1f]">
      <NuxtLink to="/" class="back-link">← {{ t('legal.back') }}</NuxtLink>

      <h1 class="mt-6 font-display font-bold text-4xl md:text-5xl leading-tight text-[#8b1538] text-balance">
        {{ t('assistant.title') }}
      </h1>
      <p class="mt-6 font-text text-lg leading-relaxed">{{ t('assistant.intro') }}</p>

      <div class="mt-8 rounded-xl border-2 border-[#d4a853] bg-white/70 p-5">
        <p id="mcp-url-label" class="font-bold">{{ t('assistant.urlLabel') }}</p>
        <div class="mt-2 flex flex-wrap items-center gap-3">
          <code aria-labelledby="mcp-url-label" class="code-box">{{ MCP_URL }}</code>
          <button type="button" class="copy-button" @click="copy('url')">
            {{ copied === 'url' ? t('assistant.copied') : t('assistant.copy') }}
          </button>
        </div>
      </div>

      <section v-for="app in apps" :key="app.id" class="mt-10">
        <h2 class="font-display font-bold text-2xl text-[#8b1538]">{{ app.heading }}</h2>
        <ol class="mt-4 list-decimal space-y-2 pl-6 font-text text-lg leading-relaxed">
          <li v-for="step in app.steps" :key="step">{{ step }}</li>
        </ol>
        <p class="mt-3 text-base">{{ app.note }}</p>
      </section>
      <p class="mt-4 text-base text-[#6b5a4a]">{{ t('assistant.labelsNote') }}</p>

      <section class="mt-10">
        <h2 class="font-display font-bold text-2xl text-[#8b1538]">{{ t('assistant.code.heading') }}</h2>
        <p class="mt-3 font-text text-lg">{{ t('assistant.code.text') }}</p>
        <div class="mt-3 flex flex-wrap items-center gap-3">
          <code class="code-box">{{ CLAUDE_CODE_COMMAND }}</code>
          <button type="button" class="copy-button" @click="copy('command')">
            {{ copied === 'command' ? t('assistant.copied') : t('assistant.copy') }}
          </button>
        </div>
      </section>

      <section class="mt-10">
        <h2 class="font-display font-bold text-2xl text-[#8b1538]">{{ t('assistant.other.heading') }}</h2>
        <p class="mt-3 font-text text-lg leading-relaxed">{{ t('assistant.other.text') }}</p>
      </section>

      <section class="mt-10">
        <h2 class="font-display font-bold text-2xl text-[#8b1538]">{{ t('assistant.ask.heading') }}</h2>
        <blockquote class="mt-4 border-l-4 border-[#d4a853] pl-4 font-text text-lg italic leading-relaxed">
          {{ t('assistant.ask.example') }}
        </blockquote>
        <p class="mt-4 font-text text-lg leading-relaxed">{{ t('assistant.ask.text') }}</p>
        <p class="mt-4 text-base">
          {{ t('assistant.privacy') }}
          <NuxtLink to="/privacy" class="inline-link">{{ t('assistant.privacyLink') }}</NuxtLink>.
        </p>
      </section>

      <div class="mt-12">
        <NuxtLink to="/#poem-form" data-cta="ai-assistent" class="btn-festive inline-flex items-center min-h-12 px-6 text-lg">
          {{ t('assistant.cta') }}
        </NuxtLink>
      </div>
    </main>
    <SiteLinks />
  </div>
</template>

<style scoped>
.back-link {
  display: inline-flex;
  align-items: center;
  min-height: 2.75rem;
  font-weight: 700;
  color: #8b1538;
  text-decoration: underline;
  text-underline-offset: 3px;
}

.inline-link {
  font-weight: 700;
  color: #8b1538;
  text-decoration: underline;
  text-underline-offset: 3px;
}

.code-box {
  max-width: 100%;
  overflow-wrap: anywhere;
  border-radius: 8px;
  background: #3d0716;
  color: #f7dfc0;
  padding: 0.5rem 0.75rem;
  font-size: 0.95rem;
}

.copy-button {
  min-height: 2.75rem;
  border: 2px solid #8b1538;
  border-radius: 10px;
  padding: 0 1rem;
  font-weight: 700;
  color: #8b1538;
  background: white;
}

.copy-button:focus-visible,
.back-link:focus-visible,
.inline-link:focus-visible {
  outline: 3px solid #8b1538;
  outline-offset: 2px;
}
</style>
