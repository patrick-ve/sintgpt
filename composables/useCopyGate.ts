import {
  copyGateEnabled,
  experimentTag,
  markCopyGatePaid,
  pickCopyGateGroup,
  readCopyGateState,
  saveCopyGateGroup,
  type CopyGateGroup,
} from '~/utils/copyGate';

/**
 * The A/B test "copy gate" (utils/copyGate.ts). `join()` gives a free visitor
 * with a poem on screen a group, once per browser, and records it with the
 * `Experiment` event. `gated` is true for group B while the test runs, only
 * when the server said this browser has no access and it never had any. The
 * page adds the other conditions (payments work, a tier on sale).
 */
export const useCopyGate = () => {
  const enabled = copyGateEnabled(useRuntimeConfig().public.copyGate);
  const group = useState<CopyGateGroup | null>('copy-gate-group', () => null);
  const paidBefore = useState('copy-gate-paid', () => false);
  const { isPaid, accessKnown } = usePaymentTracking();
  const { track } = useAnalytics();

  const storage = () => {
    try {
      return window.localStorage;
    } catch {
      return undefined;
    }
  };

  if (import.meta.client) {
    const state = readCopyGateState(storage());
    if (!group.value) group.value = state.group;
    if (state.paid) paidBefore.value = true;
    // A buyer, gift or restored payment: out of the lock for good.
    watch(isPaid, (paid) => {
      if (!paid) return;
      paidBefore.value = true;
      markCopyGatePaid(storage());
    }, { immediate: true });
  }

  /** Free, as far as the server knows, and never paid in this browser. */
  const free = () => accessKnown.value && !isPaid.value && !paidBefore.value;

  const join = (): CopyGateGroup | null => {
    if (!enabled || import.meta.server) return null;
    if (group.value) return group.value;
    if (!free()) return null;
    const random = crypto.getRandomValues(new Uint32Array(1))[0]! / 2 ** 32;
    const picked = pickCopyGateGroup(random);
    saveCopyGateGroup(storage(), picked);
    group.value = picked;
    track('Experiment', { detail: experimentTag(picked) });
    return picked;
  };

  const gated = computed(() => enabled && group.value === 'B' && free());

  return { group: readonly(group), gated, join };
};
