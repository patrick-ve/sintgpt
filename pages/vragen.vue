<script setup lang="ts">
import { CONTACT_EMAIL, looksLikeEmail } from '~/utils/contactForm';
import {
  SURVEY_LIMITS,
  SURVEY_QUESTION_IDS,
  SURVEY_STORAGE_KEY,
  surveyOpen,
  type SurveyErrorReason,
  type SurveyQuestionId,
} from '~/utils/surveyForm';

const { t, locale } = useI18n();

// Not a page to find through search: visitors come from the line after a copy.
useSeoMeta({
  title: () => t('survey.seoTitle'),
  robots: 'noindex, follow',
});
useHead({
  link: [{ rel: 'canonical', href: 'https://sintgpt.com/vragen' }],
});

const answers = reactive<Record<SurveyQuestionId, string>>({
  situation: '',
  event: '',
  pain: '',
  impact: '',
  decision: '',
  better: '',
});
const email = ref('');
const quote = ref(false);
/** The honeypot: hidden from people. */
const website = ref('');

const emailInvalid = ref(false);
const tooShort = ref(false);
const status = ref<'idle' | 'sending' | 'sent'>('idle');
const error = ref<SurveyErrorReason | null>(null);
const sentWithEmail = ref(false);
// After pakjesavond the reward is over, so the questions are too.
const closed = ref(false);
let openedAt = 0;

const totalLength = computed(() => SURVEY_QUESTION_IDS.reduce((sum, id) => sum + answers[id].trim().length, 0));

onMounted(() => {
  openedAt = Date.now();
  closed.value = !surveyOpen();
});

function fail(reason: SurveyErrorReason) {
  status.value = 'idle';
  error.value = reason;
  nextTick(() => document.getElementById('survey-error')?.focus());
}

async function submit() {
  if (status.value === 'sending') return;
  error.value = null;
  tooShort.value = totalLength.value < SURVEY_LIMITS.totalMin;
  emailInvalid.value = email.value.trim() !== '' && !looksLikeEmail(email.value);
  if (tooShort.value || emailInvalid.value) {
    nextTick(() => document.getElementById(tooShort.value ? 'survey-situation' : 'survey-email')?.focus());
    return;
  }
  status.value = 'sending';
  try {
    await $fetch('/api/survey', {
      method: 'POST',
      body: {
        answers: Object.fromEntries(SURVEY_QUESTION_IDS.map((id) => [id, answers[id].trim()])),
        email: email.value.trim(),
        quote: quote.value,
        locale: locale.value,
        website: website.value,
        elapsed: Math.round((Date.now() - openedAt) / 1000),
      },
    });
    sentWithEmail.value = email.value.trim() !== '';
    status.value = 'sent';
    try {
      localStorage.setItem(SURVEY_STORAGE_KEY, 'sent');
    } catch {
      // Private mode: the home page may offer the survey once more.
    }
    nextTick(() => document.getElementById('survey-sent')?.focus());
  } catch (err: any) {
    const reason = err?.data?.data?.reason;
    fail(reason === 'debounce' || reason === 'limit' || reason === 'closed' ? reason : 'unavailable');
  }
}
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
        {{ t('survey.title') }}
      </h1>

      <p v-if="closed" class="mt-4 font-text text-lg leading-relaxed text-pretty">{{ t('survey.closed') }}</p>

      <div v-else-if="status === 'sent'" class="sent mt-6" role="status">
        <p id="survey-sent" tabindex="-1" class="font-display font-bold text-2xl text-[#2f6b3a]">
          {{ t('survey.sentTitle') }}
        </p>
        <p class="font-text text-lg">{{ sentWithEmail ? t('survey.sentWithEmail') : t('survey.sentNoEmail') }}</p>
        <NuxtLink to="/" class="inline-link">{{ t('survey.backToPoem') }}</NuxtLink>
      </div>

      <template v-else>
        <p class="mt-4 font-text text-lg leading-relaxed text-pretty">{{ t('survey.intro') }}</p>
        <p class="reward mt-4 font-text text-lg leading-relaxed text-pretty">{{ t('survey.reward') }}</p>

        <form novalidate class="mt-8 flex flex-col gap-6" @submit.prevent="submit">
          <div v-for="(id, index) in SURVEY_QUESTION_IDS" :key="id" class="flex flex-col gap-2">
            <label :for="`survey-${id}`" class="font-bold text-[#5c0f26]">
              {{ index + 1 }}. {{ t(`survey.questions.${id}`) }}
            </label>
            <textarea
              :id="`survey-${id}`"
              v-model="answers[id]"
              :name="id"
              rows="3"
              class="field"
              :maxlength="SURVEY_LIMITS.answerMax"
              :aria-invalid="tooShort && index === 0 ? true : undefined"
              :aria-describedby="index === 0 ? 'survey-help' : undefined"
              @input="tooShort = false"
            />
            <p
              v-if="index === 0"
              id="survey-help"
              class="text-[0.9375rem]"
              :class="tooShort ? 'font-bold text-[#a3123f]' : 'text-[#5c0f26]'"
            >
              {{ tooShort ? t('survey.tooShort') : t('survey.help') }}
            </p>
          </div>

          <div class="flex flex-col gap-2">
            <label for="survey-email" class="font-bold text-[#5c0f26]">{{ t('survey.emailLabel') }}</label>
            <input
              id="survey-email"
              v-model="email"
              type="email"
              name="email"
              class="field"
              autocomplete="email"
              inputmode="email"
              :maxlength="SURVEY_LIMITS.email"
              :aria-invalid="emailInvalid ? true : undefined"
              aria-describedby="survey-email-help"
              @input="emailInvalid = false"
            >
            <p
              id="survey-email-help"
              class="text-[0.9375rem]"
              :class="emailInvalid ? 'font-bold text-[#a3123f]' : 'text-[#5c0f26]'"
            >
              {{ emailInvalid ? t('contact.emailInvalid') : t('survey.emailHelp') }}
            </p>
          </div>

          <label class="quote">
            <input v-model="quote" type="checkbox" name="quote" class="quote-box">
            <span>{{ t('survey.quoteLabel') }}</span>
          </label>

          <!-- Bots fill every field; people never see this one. -->
          <div class="honeypot" aria-hidden="true">
            <label for="survey-website">{{ t('contact.honeypot') }}</label>
            <input id="survey-website" v-model="website" type="text" name="website" tabindex="-1" autocomplete="off">
          </div>

          <p
            v-if="error"
            id="survey-error"
            tabindex="-1"
            role="alert"
            class="rounded-lg border-2 border-[#a3123f] bg-white p-4 font-bold text-[#a3123f]"
          >
            {{ t(`survey.errors.${error}`, { email: CONTACT_EMAIL }) }}
          </p>

          <div class="flex flex-col items-start gap-2">
            <button
              type="submit"
              class="btn-festive min-h-12 px-8 text-xl"
              :disabled="status === 'sending'"
              :aria-busy="status === 'sending'"
            >
              {{ status === 'sending' ? t('contact.sending') : t('survey.submit') }}
            </button>
          </div>

          <p class="text-sm text-[#6b5545]">
            {{ t('survey.privacy') }}
            <NuxtLink to="/privacy" class="inline-link">{{ t('contact.privacyLink') }}</NuxtLink>.
          </p>
        </form>
      </template>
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
.reward {
  padding: 1rem 1.25rem;
  border: 2px solid #d4a853;
  border-radius: 12px;
  background: #fffaf0;
  color: #5c0f26;
  font-weight: 600;
}
.field {
  width: 100%;
  padding: 0.75rem 1rem;
  background: #fff;
  border: 2px solid #a08850;
  border-radius: 10px;
  font-size: 1rem;
  line-height: 1.5;
  color: #3d0716;
}
.field:focus-visible {
  outline: 3px solid #8b1538;
  outline-offset: 1px;
  border-color: #8b1538;
}
.field[aria-invalid='true'] {
  border-color: #a3123f;
}
.quote {
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
  min-height: 2.75rem;
  font-weight: 700;
  color: #5c0f26;
  cursor: pointer;
}
.quote-box {
  flex: none;
  width: 1.5rem;
  height: 1.5rem;
  margin-top: 0.125rem;
  accent-color: #8b1538;
}
.quote-box:focus-visible {
  outline: 3px solid #8b1538;
  outline-offset: 2px;
}
.honeypot {
  position: absolute;
  left: -10000px;
  width: 1px;
  height: 1px;
  overflow: hidden;
}
.sent {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 1rem;
  padding: 1.5rem;
  border: 2px solid #d4a853;
  border-radius: 12px;
  background: #fffaf0;
}
.sent p:focus,
#survey-error:focus {
  outline: none;
}
</style>
