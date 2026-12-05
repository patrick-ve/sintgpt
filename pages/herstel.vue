<script setup lang="ts">
import { extractPaymentId, RECEIPT_SENDER, RECEIPT_SUBJECT } from '~/utils/accessRestore';

// "Al betaald?": a buyer whose browser lost the access (another device, a
// private window, cleared cookies) gets it back with the e-mail address of the
// purchase or the payment ID (components/RestoreAccessForm.vue, the same form
// as the restore window and the payment window). A buyer with access gets a
// link for another device. Footer, contact page and that link lead here.
const { t } = useI18n();
const { isPaid, accessKnown, paymentId } = usePaymentTracking();

useSeoMeta({
  title: () => t('restore.seoTitle'),
  description: () => t('restore.description'),
  ogTitle: () => t('restore.title'),
  ogDescription: () => t('restore.description'),
  robots: 'noindex, follow',
});
useOgImage('home', 'SintGPT');
useHead({ link: [{ rel: 'canonical', href: 'https://sintgpt.com/herstel' }] });

const mounted = ref(false);
// A try on this page: the access that follows is its success, not access the
// browser already had. The form may be gone before it can say "granted".
const attempted = ref(false);
const done = computed(() => attempted.value && isPaid.value);
const linkId = ref<string | null>(null);
const formKey = ref(0);

onMounted(() => {
  mounted.value = true;
  // A link from another device: /herstel#pay_… The ID sits after the #, so
  // it never reached the server with the page. Take it out of the address
  // bar; the form then checks it once.
  const fromLink = extractPaymentId(window.location.hash);
  if (fromLink) {
    history.replaceState(history.state, '', window.location.pathname);
    linkId.value = fromLink;
    formKey.value += 1;
  }
});

watch(done, (now) => {
  if (now) nextTick(() => document.getElementById('restore-done')?.focus());
});

// The "already" box shows only once the server answered, so a buyer never
// sees the form flash away.
const alreadyPaid = computed(() => mounted.value && accessKnown.value && isPaid.value && !attempted.value && !linkId.value);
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
        {{ t('restore.title') }}
      </h1>
      <p class="mt-4 font-text text-lg leading-relaxed text-pretty">{{ t('restore.intro') }}</p>

      <div v-if="done || alreadyPaid" class="done mt-8">
        <p id="restore-done" tabindex="-1" class="font-display font-bold text-2xl text-[#2f6b3a]" role="status">
          {{ done ? t('restore.successTitle') : t('restore.alreadyTitle') }}
        </p>
        <p class="font-text text-lg">{{ done ? t('restore.successText') : t('restore.alreadyText') }}</p>
        <NuxtLink to="/#poem-form" class="btn-festive inline-flex items-center justify-center min-h-12 px-8 text-xl self-start">
          {{ t('restore.write') }}
        </NuxtLink>
        <AccessLink v-if="paymentId" :payment-id="paymentId" class="mt-2" />
      </div>

      <template v-if="!alreadyPaid && !done">
        <section aria-labelledby="restore-form-title" class="mt-10">
          <h2 id="restore-form-title" class="font-display font-bold text-2xl text-[#8b1538]">{{ t('restore.formTitle') }}</h2>
          <div class="mt-4">
            <RestoreAccessForm
              :key="formKey"
              :where="linkId ? 'link' : 'page'"
              :initial="linkId ?? ''"
              :auto-submit="Boolean(linkId)"
              @attempt="attempted = true"
            />
          </div>
        </section>

        <section aria-labelledby="restore-id-title" class="mt-12">
          <h2 id="restore-id-title" class="font-display font-bold text-2xl text-[#8b1538]">{{ t('restore.idTitle') }}</h2>
          <p class="mt-3 font-text text-lg leading-relaxed text-pretty">
            {{ t('restore.findText', { sender: RECEIPT_SENDER, subject: RECEIPT_SUBJECT }) }}
          </p>
        </section>

        <section aria-labelledby="restore-stuck" class="mt-12">
          <h2 id="restore-stuck" class="font-display font-bold text-2xl text-[#8b1538]">{{ t('restore.stuckTitle') }}</h2>
          <p class="mt-3 font-text text-lg leading-relaxed text-pretty">{{ t('restore.stuckText') }}</p>
          <NuxtLink to="/contact" class="inline-link mt-2 inline-flex min-h-11 items-center">{{ t('restore.stuckLink') }} →</NuxtLink>
        </section>
      </template>
    </main>
    <SiteLinks />
  </div>
</template>

<style scoped>
.back-link,
.inline-link {
  font-weight: 700;
  color: #8b1538;
  text-decoration: underline;
  text-underline-offset: 3px;
}
.back-link {
  display: inline-flex;
  align-items: center;
  min-height: 2.75rem;
}
.back-link:focus-visible,
.inline-link:focus-visible {
  outline: 3px solid #8b1538;
  outline-offset: 2px;
}
.done {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 1.25rem;
  border: 2px solid #2f6b3a;
  border-radius: 12px;
  background: #f1f8ef;
}
.done p:focus-visible {
  outline: 3px solid #2f6b3a;
  outline-offset: 2px;
}
</style>
