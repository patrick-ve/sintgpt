import { freePoemWindow, type FreePoemState } from '~/utils/freePoem';
import { CARD_TIER_IDS, currentPriceCents, RECOMMENDED_TIER, TIER_IDS, TIERS, type SalesLeft, type Tier, type TierId } from '~/utils/pricingTiers';

export type ClaimStatus = 'granted' | 'pending' | 'denied' | 'expired';

interface AccessResponse {
  hasAccess: boolean;
  tier: TierId | null;
  expiresAt: number | null;
  poemsLeft: number | null;
  /** The Dodo payment behind the cookie; null for a gift or without access. */
  paymentId?: string | null;
}

interface PaymentState extends FreePoemState {
  trialPoem?: string | null;
  trialPoemName?: string | null;
}

const STORAGE_KEY = 'sinterklaas-payment';
const MAX_FREE_POEMS = 1;
const CLAIM_ATTEMPTS = 6;
const CLAIM_RETRY_MS = 2500;

// Shared reactive state across all composable instances
const poemCount = ref(0);
// What this browser bought, from the signed cookie. The server decides; this
// only drives what the page shows.
const tier = ref<TierId | null>(null);
const expiresAt = ref<number | null>(null);
// Poems left for a tier with a fixed number (Drie); null for the others.
const poemsLeft = ref<number | null>(null);
// The payment behind this browser's access, for the link to another device.
const paymentId = ref<string | null>(null);
// The tiers the server can sell now.
// Until the server says otherwise: the three cards. The single poem shows only once the server lists it.
const tiersOnSale = ref<TierId[]>([...CARD_TIER_IDS]);
const isInitialized = ref(false);
const storedTrialPoem = ref<string | null>(null);
const storedTrialPoemName = ref<string | null>(null);
const freeRewriteUsed = ref(false);
const freePoemAt = ref<number | undefined>(undefined);
// True while Dodo refuses checkouts. Then the page does not offer payment and
// only the server's daily limit applies.
const paymentsUnavailable = ref(false);
// True once the server answered what this browser may do (check-access, a
// claim or a gift). Until then, and after a failed check, `isPaid` is false for
// a buyer too: the copy gate (utils/copyGate.ts) waits for this.
const accessKnown = ref(false);
// Counts changes of access in this page (a granted payment or gift, a reset).
// A check-access answer whose request left before the last change is stale:
// it was sent without the cookie the claim set, so it would take the access
// away again ("Gelukt!", then the payment window; seen in the e2e test with a
// fast claim on 22 Nov 2026).
let accessChanges = 0;

export const usePaymentTracking = () => {
  // Places left of each sale: from the server render, then from /api/payment/status.
  const salesLeft = useSalesLeft();

  const loadFromStorage = () => {
    if (import.meta.server) return;

    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const saved: PaymentState = JSON.parse(stored);
        const state = freePoemWindow(saved, Date.now());
        poemCount.value = state.poemCount;
        storedTrialPoem.value = state.trialPoem ?? null;
        storedTrialPoemName.value = state.trialPoemName ?? null;
        freeRewriteUsed.value = state.freeRewriteUsed === true;
        freePoemAt.value = state.freePoemAt;
        if (state !== saved) saveToStorage();
      }
    } catch (error) {
      console.error('Error reading payment state:', error);
    }
  };

  const saveToStorage = () => {
    if (import.meta.server) return;

    try {
      const state: PaymentState = {
        poemCount: poemCount.value,
        trialPoem: storedTrialPoem.value,
        trialPoemName: storedTrialPoemName.value,
        freeRewriteUsed: freeRewriteUsed.value,
        freePoemAt: freePoemAt.value,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      console.error('Error saving payment state:', error);
    }
  };

  // Reads what the access cookie grants, and the poems left for Drie.
  const checkServerAccess = async () => {
    if (import.meta.server) return;

    const changesBefore = accessChanges;
    try {
      const response = await $fetch<AccessResponse>('/api/payment/check-access');
      if (changesBefore !== accessChanges) return;
      tier.value = response.hasAccess ? response.tier : null;
      expiresAt.value = response.expiresAt;
      poemsLeft.value = response.poemsLeft;
      paymentId.value = response.hasAccess ? response.paymentId ?? null : null;
      accessKnown.value = true;
    } catch (error) {
      console.error('Error checking access:', error);
      if (changesBefore === accessChanges) tier.value = null;
    }
  };

  // Initialize on first use (client-side only)
  if (!isInitialized.value && !import.meta.server) {
    loadFromStorage();
    checkServerAccess();
    isInitialized.value = true;
    // Back in this tab after a restore in another one (the "Zo vind je je
    // betalings-ID" link opens /herstel in a new tab): ask again, so this tab
    // sees the new cookie without a reload. At most every 5 seconds.
    let lastVisibleCheck = 0;
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible' || tier.value !== null) return;
      if (Date.now() - lastVisibleCheck < 5000) return;
      lastVisibleCheck = Date.now();
      checkServerAccess();
    });
  }

  // Computed properties for reactivity
  const isPaid = computed(() => tier.value !== null);
  const currentTier = computed<Tier | null>(() => (tier.value ? TIERS[tier.value] : null));

  /** Whether the purchase includes a feature. Free visitors have none of these. */
  const hasFeature = (feature: 'rewrites' | 'extraDesigns' | 'surpriseIdeas') =>
    currentTier.value?.[feature] ?? false;

  /** The lowest price on sale now, for "vanaf €…" in the texts. */
  const lowestPriceCents = computed(() => Math.min(...tiersOnSale.value.map(id => currentPriceCents(id, salesLeft.value))));

  /** Drie with all its poems written. */
  const creditsUsed = computed(() => poemsLeft.value !== null && poemsLeft.value <= 0);

  const canGeneratePoem = computed(() => {
    if (isPaid.value) return !creditsUsed.value;
    return paymentsUnavailable.value || poemCount.value < MAX_FREE_POEMS;
  });

  /** The tier the payment window selects: the recommended one, or the next one up. */
  const suggestedTier = (wanted?: TierId): TierId => {
    const above = tiersOnSale.value.filter(id => TIER_IDS.indexOf(id) > (tier.value ? TIER_IDS.indexOf(tier.value) : -1));
    if (wanted && above.includes(wanted)) return wanted;
    if (above.includes(RECOMMENDED_TIER)) return RECOMMENDED_TIER;
    // Select a card, not the small single-poem option below them.
    return above.find(id => CARD_TIER_IDS.includes(id)) ?? above[0] ?? RECOMMENDED_TIER;
  };

  /** Asks the server whether a checkout can work now. */
  const refreshPaymentsStatus = async (): Promise<boolean> => {
    try {
      const { available, tiers, sales } = await $fetch<{ available: boolean; tiers?: TierId[]; sales?: SalesLeft }>('/api/payment/status');
      paymentsUnavailable.value = !available;
      // An older server sends no list: then only Gezin is on sale.
      tiersOnSale.value = tiers?.length ? tiers : [RECOMMENDED_TIER];
      if (sales) salesLeft.value = sales;
    } catch {
      // Unknown: offer payment, and let the checkout give the answer.
      paymentsUnavailable.value = false;
    }
    return !paymentsUnavailable.value;
  };

  /**
   * A free visitor may rewrite a poem once, with a wish, without paying. The
   * server holds the real count (1 per connection per 7 days).
   */
  const canFreeRewrite = computed(() => !isPaid.value && !freeRewriteUsed.value);
  const markFreeRewriteUsed = () => {
    freeRewriteUsed.value = true;
    freePoemAt.value ??= Date.now();
    saveToStorage();
  };

  const remainingFreePoems = computed(() => {
    if (isPaid.value) return Infinity;
    return Math.max(0, MAX_FREE_POEMS - poemCount.value);
  });

  // After a poem: count the free one, or ask the server how many Drie poems
  // are left (it counted the poem).
  const incrementPoemCount = () => {
    if (isPaid.value) {
      if (poemsLeft.value !== null) {
        poemsLeft.value = Math.max(0, poemsLeft.value - 1);
        checkServerAccess();
      }
      return;
    }

    poemCount.value += 1;
    freePoemAt.value ??= Date.now();
    saveToStorage();
  };

  // The server refused a free poem with `limit` (another device, a private
  // window, cleared site data on the same IP): the page now knows too, so the
  // next poem goes to "write first, then pay" instead of the server again.
  const markFreePoemsUsed = () => {
    if (isPaid.value || poemCount.value >= MAX_FREE_POEMS) return;
    poemCount.value = MAX_FREE_POEMS;
    freePoemAt.value ??= Date.now();
    saveToStorage();
  };

  // Ask the server to verify a payment with Dodo. A payment can take a moment
  // to settle, so keep trying while it is pending or the request fails.
  // `source` tells analytics whether a buyer came back from Dodo or typed
  // their payment ID to restore access.
  const claimPayment = async (
    id: string,
    source: 'return' | 'restore' = 'return',
  ): Promise<ClaimStatus> => {
    for (let attempt = 0; attempt < CLAIM_ATTEMPTS; attempt++) {
      if (attempt > 0) {
        await new Promise(resolve => setTimeout(resolve, CLAIM_RETRY_MS));
      }
      try {
        const claim = await $fetch<{ status: ClaimStatus; tier?: TierId; expiresAt?: number }>(
          '/api/payment/claim-access',
          { method: 'POST', body: { paymentId: id, source } },
        );
        const { status } = claim;
        if (status === 'granted') {
          // The server set the cookie. A payment from before the tiers is Gezin.
          accessChanges += 1;
          tier.value = claim.tier ?? RECOMMENDED_TIER;
          accessKnown.value = true;
          expiresAt.value = claim.expiresAt ?? null;
          poemsLeft.value = TIERS[tier.value].poems;
          paymentId.value = id;
          // A Drie payment may have poems written already; the server knows.
          if (poemsLeft.value !== null) checkServerAccess();
          // Clear trial poem when user upgrades
          storedTrialPoem.value = null;
          storedTrialPoemName.value = null;
          saveToStorage();
        }
        if (status !== 'pending') return status;
      } catch (error) {
        console.error('Error verifying payment:', error);
      }
    }
    return 'pending';
  };

  // Access back by the e-mail address of the purchase: the server looks it up
  // in Dodo (server/utils/emailRestore.ts). `none`: no purchase with that
  // address; `limit`: too many lookups from this connection today.
  const claimByEmail = async (email: string): Promise<'granted' | 'none' | 'expired' | 'limit' | 'failed'> => {
    try {
      const claim = await $fetch<{ status: 'granted' | 'none' | 'expired'; tier?: TierId; expiresAt?: number; paymentId?: string }>(
        '/api/payment/restore-email',
        { method: 'POST', body: { email } },
      );
      if (claim.status !== 'granted' || !claim.tier) return claim.status === 'expired' ? 'expired' : 'none';
      accessChanges += 1;
      tier.value = claim.tier;
      accessKnown.value = true;
      expiresAt.value = claim.expiresAt ?? null;
      poemsLeft.value = TIERS[claim.tier].poems;
      paymentId.value = claim.paymentId ?? null;
      if (poemsLeft.value !== null) checkServerAccess();
      storedTrialPoem.value = null;
      storedTrialPoemName.value = null;
      saveToStorage();
      return 'granted';
    } catch (error: any) {
      if (error?.statusCode === 429 || error?.response?.status === 429) return 'limit';
      console.error('Error restoring by e-mail:', error?.statusCode);
      return 'failed';
    }
  };

  // A gift link (?cadeau=<code>). The server checks the code and sets the
  // same cookie as for a buyer.
  // `full`: a season code that already works in 3 other browsers.
  const claimGift = async (code: string): Promise<'granted' | 'denied' | 'full'> => {
    try {
      const claim = await $fetch<{ status: 'granted' | 'denied' | 'full'; tier?: TierId; expiresAt?: number }>(
        '/api/payment/claim-gift',
        { method: 'POST', body: { code } },
      );
      if (claim.status === 'full') return 'full';
      if (claim.status !== 'granted' || !claim.tier) return 'denied';
      accessChanges += 1;
      tier.value = claim.tier;
      accessKnown.value = true;
      expiresAt.value = claim.expiresAt ?? null;
      poemsLeft.value = TIERS[claim.tier].poems;
      paymentId.value = null;
      storedTrialPoem.value = null;
      storedTrialPoemName.value = null;
      saveToStorage();
      return 'granted';
    } catch (error) {
      console.error('Error claiming gift:', error);
      return 'denied';
    }
  };

  const saveTrialPoem = (poem: string, name: string) => {
    if (import.meta.server) return;
    storedTrialPoem.value = poem;
    storedTrialPoemName.value = name;
    saveToStorage();
  };

  const resetPaymentState = () => {
    if (import.meta.server) return;
    poemCount.value = 0;
    freePoemAt.value = undefined;
    accessChanges += 1;
    tier.value = null;
    poemsLeft.value = null;
    paymentId.value = null;
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (error) {
      console.error('Error resetting payment state:', error);
    }
  };

  return {
    isPaid,
    accessKnown: readonly(accessKnown),
    tier: readonly(tier),
    currentTier,
    expiresAt: readonly(expiresAt),
    poemsLeft: readonly(poemsLeft),
    paymentId: readonly(paymentId),
    creditsUsed,
    hasFeature,
    tiersOnSale: readonly(tiersOnSale),
    salesLeft: readonly(salesLeft),
    lowestPriceCents,
    suggestedTier,
    refreshAccess: checkServerAccess,
    canGeneratePoem,
    remainingFreePoems,
    canFreeRewrite,
    markFreeRewriteUsed,
    incrementPoemCount,
    markFreePoemsUsed,
    claimPayment,
    claimByEmail,
    claimGift,
    resetPaymentState,
    maxFreePoems: MAX_FREE_POEMS,
    paymentsUnavailable,
    refreshPaymentsStatus,
    storedTrialPoem,
    storedTrialPoemName,
    saveTrialPoem,
  };
};
