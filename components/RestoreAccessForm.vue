<script setup lang="ts">
import { parseRestoreInput } from '~/utils/accessRestore';

// One field to get paid access back: the e-mail address of the purchase, or a
// payment ID (also a pasted line of Dodo's receipt). Used in the restore
// window (RestoreAccessDialog), the payment window and /herstel, so all three
// behave the same. `where` goes to analytics with how it worked.
const props = defineProps<{ where: 'header' | 'preview' | 'limit' | 'modal' | 'page' | 'link'; initial?: string; autoSubmit?: boolean }>();
// `attempt` fires before the request: a page that hides the form once the
// access is there (/herstel) knows that the access came from this try.
const emit = defineEmits<{ attempt: []; granted: [] }>();

const { t } = useI18n();
const { track } = useAnalytics();
const { claimPayment, claimByEmail } = usePaymentTracking();

type Problem = 'invalid' | 'none' | 'denied' | 'pending' | 'expired' | 'limit' | 'failed';
const id = useId();
const value = ref(props.initial ?? '');
const busy = ref(false);
const problem = ref<Problem | null>(null);

async function submit() {
  if (busy.value) return;
  problem.value = null;
  const input = parseRestoreInput(value.value);
  if (!input) {
    problem.value = 'invalid';
    track('Restore failed', { detail: 'invalid' });
    nextTick(() => document.getElementById(`${id}-input`)?.focus());
    return;
  }
  busy.value = true;
  emit('attempt');
  let result: 'granted' | Problem;
  if (input.kind === 'email') {
    result = await claimByEmail(input.email);
  } else {
    value.value = input.paymentId;
    const status = await claimPayment(input.paymentId, 'restore');
    result = status;
  }
  busy.value = false;
  if (result === 'granted') {
    track('Access restored', { detail: `${props.where}:${input.kind}` });
    emit('granted');
    return;
  }
  problem.value = result;
  track('Restore failed', { detail: `${input.kind}:${result}` });
  nextTick(() => document.getElementById(`${id}-input`)?.focus());
}

onMounted(() => {
  if (props.autoSubmit && value.value) submit();
});
</script>

<template>
  <form novalidate class="restore-form" @submit.prevent="submit">
    <label :for="`${id}-input`" class="restore-form-label">{{ t('restore.label') }}</label>
    <input
      :id="`${id}-input`"
      v-model="value"
      type="text"
      inputmode="email"
      name="email"
      class="restore-form-input"
      :placeholder="t('restore.placeholder')"
      autocomplete="email"
      autocapitalize="off"
      spellcheck="false"
      :aria-invalid="problem ? true : undefined"
      :aria-describedby="`${id}-help`"
      @input="problem = null"
    >
    <p
      :id="`${id}-help`"
      class="restore-form-help"
      :class="{ 'restore-form-error': problem }"
      :role="problem ? 'alert' : undefined"
    >
      {{ problem ? t(`restore.errors.${problem}`) : t('restore.help') }}
    </p>
    <button type="submit" class="btn-festive restore-form-submit" :disabled="busy" :aria-busy="busy">
      {{ busy ? t('restore.checking') : t('restore.submit') }}
    </button>
  </form>
</template>

<style scoped>
.restore-form {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  text-align: start;
}
.restore-form-label {
  font-weight: 700;
  color: #5c0f26;
}
.restore-form-input {
  width: 100%;
  min-height: 3rem;
  padding: 0.625rem 1rem;
  background: #fff;
  border: 2px solid #a08850;
  border-radius: 10px;
  font-size: 1rem;
  line-height: 1.5;
  color: #3d0716;
}
.restore-form-input:focus-visible {
  outline: 3px solid #8b1538;
  outline-offset: 1px;
  border-color: #8b1538;
}
.restore-form-input[aria-invalid='true'] {
  border-color: #a3123f;
}
.restore-form-help {
  margin: 0;
  font-size: 0.9375rem;
  color: #5c0f26;
  text-wrap: pretty;
}
.restore-form-error {
  font-weight: 700;
  color: #a3123f;
}
.restore-form-submit {
  align-self: flex-start;
  min-height: 3rem;
  padding: 0 1.5rem;
  font-size: 1.125rem;
}
</style>
