<script setup lang="ts">
// "Al betaald?": a small window over the page with the restore field, opened
// by the button in the header and under the preview and the limit message. The
// page stays, so a poem written before (the preview) opens as soon as the
// access is back.
const isOpen = defineModel<boolean>({ default: false });
const props = defineProps<{ where: 'header' | 'preview' | 'limit' }>();
const emit = defineEmits<{ restored: [] }>();

const { t } = useI18n();
const dialogRef = ref<HTMLDialogElement | null>(null);
// A new form each time the window opens: no old error or text.
const formKey = ref(0);

watch(isOpen, (open) => {
  if (open) {
    formKey.value += 1;
    dialogRef.value?.showModal();
    nextTick(() => dialogRef.value?.querySelector<HTMLInputElement>('input')?.focus());
  } else {
    dialogRef.value?.close();
  }
});

function granted() {
  isOpen.value = false;
  emit('restored');
}

function backdrop(event: MouseEvent) {
  if (event.target === dialogRef.value) isOpen.value = false;
}
</script>

<template>
  <dialog
    ref="dialogRef"
    class="restore-dialog"
    aria-labelledby="restore-dialog-title"
    @close="isOpen = false"
    @click="backdrop"
  >
    <div class="restore-dialog-body">
      <div class="flex items-start justify-between gap-3">
        <h2 id="restore-dialog-title" class="m-0 font-display font-bold text-2xl text-[#8b1538] text-balance">
          {{ t('restore.dialogTitle') }}
        </h2>
        <button type="button" class="restore-dialog-close" :aria-label="t('restore.close')" @click="isOpen = false">
          <UIcon name="i-heroicons-x-mark" class="size-6" />
        </button>
      </div>
      <p class="m-0 text-[#3b2a1f] text-pretty">{{ t('restore.dialogText') }}</p>
      <RestoreAccessForm :key="formKey" :where="props.where" @granted="granted" />
      <p class="m-0 text-[0.9375rem] text-[#5c0f26]">
        {{ t('restore.stuckShort') }}
        <NuxtLink to="/contact" class="restore-dialog-link">{{ t('restore.stuckLink') }}</NuxtLink>
      </p>
    </div>
  </dialog>
</template>

<style scoped>
.restore-dialog {
  width: min(30rem, calc(100vw - 2rem));
  max-height: calc(100dvh - 2rem);
  margin: auto;
  padding: 0;
  border: 3px solid #d4a853;
  border-radius: 16px;
  background: #fffaf0;
  color: #3d2914;
}
.restore-dialog::backdrop {
  background: rgb(61 7 22 / 0.55);
}
.restore-dialog-body {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  padding: 1.25rem;
}
.restore-dialog-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 2.75rem;
  height: 2.75rem;
  border-radius: 999px;
  color: #5c0f26;
  cursor: pointer;
}
.restore-dialog-close:hover {
  background: #f6e8c8;
}
.restore-dialog-close:focus-visible,
.restore-dialog-link:focus-visible {
  outline: 3px solid #8b1538;
  outline-offset: 2px;
}
.restore-dialog-link {
  font-weight: 700;
  color: #8b1538;
  text-decoration: underline;
  text-underline-offset: 3px;
}
</style>
