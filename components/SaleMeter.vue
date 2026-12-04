<script setup lang="ts">
// The places left at a sale price as a bar: the part that is gone is red, the
// rest is gold. A real count from the server (utils/pricingTiers.ts); the text
// next to it says the number, so the bar is hidden from screen readers.
const props = defineProps<{ left: number; limit: number; sold: number }>();
const taken = computed(() => `${Math.min(100, Math.max(0, (props.sold / props.limit) * 100))}%`);
</script>

<template>
  <span class="sale-meter" aria-hidden="true" :data-left="left">
    <span class="sale-meter-taken" :style="{ width: taken }" />
  </span>
</template>

<style scoped>
.sale-meter {
  display: block;
  width: 100%;
  height: 0.375rem;
  overflow: hidden;
  background: #f4cd60;
  border-radius: 999px;
}

.sale-meter-taken {
  display: block;
  height: 100%;
  background: #8b1538;
  border-radius: 999px;
}
</style>
