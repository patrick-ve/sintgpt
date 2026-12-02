<script setup lang="ts">
// Says sorry for an hour in which the Sint could not write poems, above the
// poem form, until the end date of NUXT_PUBLIC_OUTAGE_NOTICE (utils/outageNotice.ts).
// Shown only in the browser: the visitor may have closed it before.
import { outageDay, parseOutageNotice, type OutageNotice } from '~/utils/outageNotice';

const STORAGE_KEY = 'sintgpt-outage-notice';

const { t, locale } = useI18n();
const config = useRuntimeConfig();
const notice = ref<OutageNotice | null>(null);

onMounted(() => {
  const parsed = parseOutageNotice(config.public.outageNotice);
  if (!parsed) return;
  try {
    if (localStorage.getItem(STORAGE_KEY) === parsed.id) return;
  } catch {
    // Storage blocked: show it; closing then lasts for this page only.
  }
  notice.value = parsed;
});

function close() {
  if (!notice.value) return;
  try {
    localStorage.setItem(STORAGE_KEY, notice.value.id);
  } catch {
    // Storage blocked: closed for this page only.
  }
  notice.value = null;
}
</script>

<template>
  <aside
    v-if="notice"
    :aria-label="t('outage.label')"
    class="flex items-start gap-3 rounded-2xl border-2 border-[#d4a853] bg-[#fff3c9] py-3 pl-4 pr-2 text-[#3d0716]"
  >
    <p class="m-0 flex-1 pt-1 text-[1rem] leading-normal">
      {{ t('outage.text', { date: outageDay(notice.date, locale), from: notice.from, to: notice.to }) }}
      {{ t('outage.help') }}
      <NuxtLink
        to="/contact"
        class="font-bold text-[#8b1538] underline decoration-[#d4a853] underline-offset-4"
      >{{ t('outage.link') }}</NuxtLink>
    </p>
    <button
      type="button"
      class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#5c0f26] hover:bg-[#f3e2b0] focus-visible:outline-2 focus-visible:outline-[#8b1538]"
      :aria-label="t('outage.close')"
      @click="close"
    >
      <svg viewBox="0 0 12 12" width="14" height="14" aria-hidden="true"><path d="M3 3l6 6M9 3 3 9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" /></svg>
    </button>
  </aside>
</template>
