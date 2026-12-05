<script setup lang="ts">
import { restoreLink } from '~/utils/accessRestore';

// For a buyer with access in this browser: a link that restores the access on
// another device (/herstel#pay_…). Most "lost" access is a second device: the
// cookie lives in one browser. Shown only with a payment ID (not for a gift,
// whose gift link already does this).
const props = defineProps<{ paymentId: string; open?: boolean }>();
const { t } = useI18n();
const { track } = useAnalytics();

const link = computed(() => (import.meta.client ? restoreLink(window.location.origin, props.paymentId) : ''));
const mailHref = computed(() => {
  const subject = encodeURIComponent(t('restore.device.mailSubject'));
  const body = encodeURIComponent(`${t('restore.device.mailBody')}\n\n${link.value}`);
  return `mailto:?subject=${subject}&body=${body}`;
});
const copyState = ref<'idle' | 'copied' | 'failed'>('idle');

async function copy() {
  try {
    await navigator.clipboard.writeText(link.value);
    copyState.value = 'copied';
    track('Restore link', { detail: 'copy' });
  } catch {
    copyState.value = 'failed';
    track('Restore link', { detail: 'copy failed' });
  }
}

function toggled(event: Event) {
  if ((event.target as HTMLDetailsElement).open) track('Restore link', { detail: 'open' });
}
</script>

<template>
  <details class="access-link" :open="open" @toggle="toggled">
    <summary>{{ t('restore.device.title') }}</summary>
    <div class="access-link-body">
      <p class="m-0">{{ t('restore.device.text') }}</p>
      <input class="access-link-url" :value="link" readonly :aria-label="t('restore.device.title')" @focus="($event.target as HTMLInputElement).select()">
      <div class="access-link-actions">
        <button type="button" class="btn-festive px-5 min-h-11" @click="copy">
          {{ copyState === 'copied' ? t('restore.device.copied') : t('restore.device.copy') }}
        </button>
        <a :href="mailHref" class="access-link-mail" @click="track('Restore link', { detail: 'mail' })">{{ t('restore.device.mail') }}</a>
      </div>
      <p v-if="copyState === 'failed'" class="m-0 font-bold text-[#a3123f]" role="alert">{{ t('restore.device.copyFailed') }}</p>
      <p v-else-if="copyState === 'copied'" class="sr-only" role="status">{{ t('restore.device.copied') }}</p>
      <p class="access-link-id">{{ t('restore.device.id', { id: paymentId }) }}</p>
    </div>
  </details>
</template>

<style scoped>
.access-link {
  text-align: start;
  border: 2px solid #d4a853;
  border-radius: 12px;
  background: #fffaf0;
  padding: 0.25rem 1rem;
  color: #3d2914;
}
.access-link summary {
  min-height: 2.75rem;
  display: flex;
  align-items: center;
  font-weight: 700;
  color: #5c0f26;
  cursor: pointer;
}
.access-link summary:focus-visible {
  outline: 3px solid #8b1538;
  outline-offset: 2px;
}
.access-link-body {
  display: grid;
  gap: 0.625rem;
  padding-bottom: 0.875rem;
  text-wrap: pretty;
}
.access-link-url {
  width: 100%;
  min-height: 2.75rem;
  padding: 0.5rem 0.75rem;
  background: #fff;
  border: 2px solid #a08850;
  border-radius: 10px;
  font-size: 0.9375rem;
  color: #3d0716;
}
.access-link-url:focus-visible {
  outline: 3px solid #8b1538;
  outline-offset: 1px;
}
.access-link-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.25rem 1rem;
}
.access-link-mail {
  display: inline-flex;
  align-items: center;
  min-height: 2.75rem;
  font-weight: 700;
  color: #8b1538;
  text-decoration: underline;
  text-underline-offset: 3px;
}
.access-link-mail:focus-visible {
  outline: 3px solid #8b1538;
  outline-offset: 2px;
}
.access-link-id {
  margin: 0;
  font-size: 0.875rem;
  color: #6b5545;
  overflow-wrap: anywhere;
}
</style>
