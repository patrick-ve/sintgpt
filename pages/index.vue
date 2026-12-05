<script setup lang="ts">
import { buildShareUrl, type PoemShare } from '~/utils/poemLink';
import { poemHtml } from '~/utils/poemHtml';
import { LIMERICK_LINES, POEM_INPUT_LIMITS, POEM_LINES } from '~/utils/poemLimits';
import { saveFormDraft, takeFormDraft } from '~/utils/formDraft';
import { pakjesavondCountdown } from '~/utils/pakjesavond';
import { PDF_DESIGNS, type PdfDesignId } from '~/utils/pdfDesigns';
import { activeSale, currentPriceCents, fillSeasons, formatPrice, gezinPriceText, pakjesavondEnd, TIERS, type TierId } from '~/utils/pricingTiers';
import { findBlogPost } from '~/utils/blogPosts';
import { STYLE_PARAM, styleFromQuery } from '~/utils/stylePreset';
import { RECIPIENT_PARAM, recipientFromQuery } from '~/utils/recipientPreset';
import { PREFILL_ANCHOR, parsePrefillHash } from '~/utils/formPrefill';
import { hasOwnPhoto, sintStyleAvatar, sintStylePhoto, type SintStyle } from '~/utils/sintStyles';
import { isSignatureLine, poemFrame, salutation } from '~/utils/poemFrame';
import { SURVEY_STORAGE_KEY, surveyOpen } from '~/utils/surveyForm';
import type { PoemHistoryEntry } from '~/composables/usePoemHistory';
import type { SurpriseIdea, SurpriseIdeaShape } from '~/composables/useSurpriseTeaser';
import type { PaymentTrigger } from '~/components/PaymentModal.vue';

const { generatePoem, isLoading, error, poem, isRateLimitError, rateLimitReason, retrying, share: generatedShare } =
  usePoemGenerator();
const { t, locale, setLocale } = useI18n();
const {
  canGeneratePoem,
  incrementPoemCount,
  markFreePoemsUsed,
  remainingFreePoems,
  isPaid,
  claimPayment,
  claimGift,
  storedTrialPoem,
  storedTrialPoemName,
  saveTrialPoem,
  paymentsUnavailable,
  tiersOnSale,
  refreshPaymentsStatus,
  salesLeft,
  tier: ownedTier,
  expiresAt: accessExpiresAt,
  poemsLeft,
  paymentId: accessPaymentId,
  creditsUsed,
  hasFeature,
  canFreeRewrite,
  markFreeRewriteUsed,
  lowestPriceCents,
} = usePaymentTracking();

// The poems a tier with a fixed number includes (1 or 3), for the texts that count them.
const boughtPoems = computed(() => (ownedTier.value ? TIERS[ownedTier.value].poems : null) ?? 3);

// The lowest price on sale now, for "Vanaf €… schrijf je verder" and the preview button.
const fromPrice = computed(() => formatPrice(lowestPriceCents.value, locale.value));
const poemPreview = usePoemPreview();
const surpriseTeaser = useSurpriseTeaser();

// A/B test copy gate (utils/copyGate.ts, #48): in group B a free visitor reads
// and shares the poem for free, but copy and PDF open the payment window.
// Only the free poem itself is ever locked: the page keeps it as the trial
// poem (`saveTrialPoem`, only without access), and never a poem written with
// access. So a bought poem from the history stays free to copy, also after
// the access ended and the cookie is gone.
const copyGate = useCopyGate();
const copyGateApplies = () => !isPaid.value && !paymentsUnavailable.value && tiersOnSale.value.length > 0;
const freePoemOnScreen = computed(() => !!poem.value && poem.value === storedTrialPoem.value);
// Back from the checkout or with a gift link: no lock while that claim runs,
// and none for the rest of the page when the payment is still pending, so
// nobody who just paid sees the payment window again.
const claimOnLoad = ref(['payment_id', 'cadeau'].some(key => typeof useRoute().query[key] === 'string'));
const copyLocked = computed(() => mounted.value && !claimOnLoad.value && copyGate.gated.value && copyGateApplies() && freePoemOnScreen.value);
/** A free visitor with a poem on screen joins the test (once per browser). */
const joinCopyGate = () => {
  if (copyGateApplies()) copyGate.join();
};
/** Group B: open the payment window instead of copy or PDF. True when it did. */
const stopAtCopyGate = (action: 'copy' | 'pdf') => {
  if (!freePoemOnScreen.value || claimOnLoad.value) return false;
  joinCopyGate();
  if (!copyLocked.value) return false;
  track('Copy gate', { detail: action });
  openPaymentModal('copy');
  return true;
};
const { writing: teaserWriting } = surpriseTeaser;
const { preview: previewState, writing: previewWriting, unlocking: previewUnlocking } = poemPreview;

// The free-poem counter reads localStorage, which the server cannot: until the
// page is mounted it shows what the server rendered, so hydration matches.
const mounted = ref(false);
// When the lock shows, ask which tiers are on sale and whether payments work:
// the note names the lowest real price, and the lock goes away while Dodo is down.
watch(copyLocked, (locked) => {
  if (locked) refreshPaymentsStatus();
});
onMounted(() => {
  mounted.value = true;
});
const shownFreePoems = computed(() => (mounted.value ? remainingFreePoems.value : 1));
const poemHistory = usePoemHistory();
const { track } = useAnalytics();

// Three posts linked under the FAQ, so the home page passes links to the blog.
// Pick posts that rank just below page 1 (Search Console, 2 Dec 2026: positions
// 14 to 23), not posts that already have many links.
const tipPosts = ['hoe-schrijf-je-het-perfecte-sinterklaasgedicht', 'rijmwoorden-sinterklaas', 'surprise-maken-ideeen']
  .map(slug => findBlogPost(slug)!);
const historyEntries = poemHistory.entries;
const route = useRoute();

// Poem history drawer. `displayedRecipient` is who the poem on screen is
// for, so the title stays right while the form is edited or an older poem
// is opened.
const showHistory = ref(false);
const activeHistoryId = ref<string | null>(null);
const displayedRecipient = ref('');
const router = useRouter();

// Payment status from redirect
const paymentStatus = ref<'success' | 'pending' | 'failed' | 'cancelled' | 'giftFailed' | 'giftFull' | null>(null);
// True when access came from a gift link, not a payment.
const giftReceived = ref(false);

// True when the visitor came back from the payment page and the form they
// filled in before paying is back in place.
const restoredDraft = ref(false);

// Handle payment redirect query params and restore trial poem
onMounted(async () => {
  // Restore persisted trial poem for unpaid users. Before the payment check,
  // because a successful payment clears it, and the poem should stay on screen.
  if (storedTrialPoem.value && !isPaid.value) {
    poem.value = storedTrialPoem.value;
    if (storedTrialPoemName.value) {
      formData.value.name = storedTrialPoemName.value;
      displayedRecipient.value = storedTrialPoemName.value;
    }
    joinCopyGate();
  }
  // A poem written before payment (the visitor came back without paying, or
  // reloaded): show its start again. After payment, the watch on isPaid opens it.
  if (poemPreview.preview.value && !isPaid.value) {
    showingPreview.value = true;
    poem.value = null;
    displayedRecipient.value = poemPreview.preview.value.recipient;
    track('Preview shown', { detail: 'restored' });
  }
  // Surprise ideas from before a payment, for a buyer of Gezin or above whose
  // access is known already. Otherwise the watch below opens them.
  openTeaserIdeas();

  // Always take the draft, so an old one does not linger; use it only when
  // the visitor comes back from the payment page.
  const draft = takeFormDraft<Partial<PoemFormData>>(localStorage);
  const paymentId = route.query.payment_id;
  if (draft && (typeof paymentId === 'string' || route.query.payment === 'cancelled')) {
    restoreForm(draft);
  }

  // A link from an AI assistant (the MCP server) fills in the form from the
  // part after the # (/#poem-form?name=…, utils/formPrefill.ts). Read it once;
  // then the address keeps only #poem-form, so a reload or a copied link does
  // not carry the name and the fun facts.
  const prefill = restoredDraft.value ? null : parsePrefillHash(route.hash);
  // The replaces below must not bring the fields back: route.hash still has
  // them until the router has finished this replace.
  const shownHash = prefill ? `#${PREFILL_ANCHOR}` : route.hash;
  if (prefill) {
    copyIntoForm(prefill);
    prefilled = true;
    router.replace({ query: route.query, hash: shownHash });
    nextTick(scrollToForm);
  }

  // A link from a blog post about one style (/?stijl=roast#poem-form) chooses
  // that style, unless a restored draft already holds one.
  if (STYLE_PARAM in route.query) {
    const presetStyle = styleFromQuery(route.query[STYLE_PARAM]);
    if (presetStyle && !restoredDraft.value && !prefilled) formData.value.style = presetStyle;
    const { [STYLE_PARAM]: _stijl, ...rest } = route.query;
    router.replace({ query: rest, hash: shownHash });
  }

  // A link from a blog post about one kind of recipient (/?voor=partner#poem-form)
  // starts the fun facts with the relation, unless the visitor already has some.
  if (RECIPIENT_PARAM in route.query) {
    const start = recipientFromQuery(route.query[RECIPIENT_PARAM]);
    if (start && !formData.value.funFacts.trim()) formData.value.funFacts = start;
    // Also without ?stijl=: the replace above has not reached route.query yet.
    const { [RECIPIENT_PARAM]: _voor, [STYLE_PARAM]: _stijl, ...rest } = route.query;
    router.replace({ query: rest, hash: shownHash });
  }

  // The English page (/sinterklaas-poem) links to /?lang=en#poem-form: English
  // labels and an English poem, unless a restored draft already has a language.
  if (route.query.lang === 'en') {
    setLocale('en');
    if (!restoredDraft.value && !prefilled) formData.value.language = 'english';
    const { lang: _lang, [RECIPIENT_PARAM]: _voor, [STYLE_PARAM]: _stijl, ...rest } = route.query;
    router.replace({ query: rest, hash: shownHash });
  }

  // A gift link: claim it, then take the code out of the address bar. Other
  // parameters (the utm tags of the gift mail) stay for the page view.
  const giftCode = route.query.cadeau;
  if (typeof giftCode === 'string') {
    const { cadeau: _cadeau, ...rest } = route.query;
    router.replace({ query: rest, hash: shownHash });
    const gift = await claimGift(giftCode);
    claimOnLoad.value = false;
    if (gift === 'granted') {
      giftReceived.value = true;
      paymentStatus.value = 'success';
    } else {
      paymentStatus.value = gift === 'full' ? 'giftFull' : 'giftFailed';
    }
    return;
  }

  if (typeof paymentId === 'string') {
    paymentStatus.value = 'pending';
    const claim = await claimPayment(paymentId);
    if (claim !== 'pending') claimOnLoad.value = false;
    if (claim === 'granted') {
      paymentStatus.value = 'success';
      track('Payment succeeded');
    } else {
      paymentStatus.value = claim === 'pending' ? 'pending' : 'failed';
      track('Payment returned', { detail: claim });
    }
    // While pending, keep the ID in the URL so a reload checks again.
    if (claim !== 'pending') {
      router.replace({ query: {} });
    }
  } else if (route.query.payment === 'cancelled') {
    paymentStatus.value = 'cancelled';
    track('Payment returned', { detail: 'cancelled' });
    router.replace({ query: {} });
  }
});

// Dismiss payment status notification
const dismissPaymentStatus = () => {
  paymentStatus.value = null;
};

// Keeps the form while the visitor pays, so they continue where they were.
// The style is left out: every visit starts with Grappig.
const saveFormForCheckout = () => {
  const { style: _style, ...draft } = formData.value;
  saveFormDraft(localStorage, draft);
};

// Copies only fields the form knows, with the right type.
const copyIntoForm = (fields: Partial<PoemFormData>) => {
  const form = formData.value as Record<string, unknown>;
  for (const [key, value] of Object.entries(fields)) {
    if (key in form && typeof value === typeof form[key]) form[key] = value;
  }
};

const restoreForm = (draft: Partial<PoemFormData>) => {
  copyIntoForm(draft);
  restoredDraft.value = true;
};

// True when a link from an AI assistant filled in the form (utils/formPrefill.ts).
let prefilled = false;

// The next step after paying: write the poem from the restored form.
const continueAfterPayment = async () => {
  track('Continue after payment');
  dismissPaymentStatus();
  scrollToForm();
  await handleSubmit();
};

// Days until pakjesavond. Worked out on the server too, so the hero does not
// jump when the page loads; the browser updates it for its own date.
const countdown = useState('pakjesavond-countdown', () => pakjesavondCountdown(new Date()));
onMounted(() => {
  countdown.value = pakjesavondCountdown(new Date());
});
const countdownText = computed(() => {
  if (!countdown.value) return '';
  if (countdown.value.days === 0) return t('countdown.today');
  if (countdown.value.days === 1) return t('countdown.tomorrow');
  return t('countdown.days', { count: countdown.value.days });
});

// Default language is Dutch
const getDefaultLanguage = (): 'dutch' | 'english' => {
  return 'dutch';
};

// Form state
const formData = ref({
  name: '',
  present: '',
  funFacts: '',
  revealPresent: true,
  writtenBy: '',
  writtenForAudience: '',
  style: 'funny' as 'funny' | 'classic' | 'ironic' | 'old-fashioned' | 'spicy' | 'roast',
  rhymeScheme: 'AABB' as 'AABB' | 'ABAB' | 'ABBA' | 'Limerick',
  lines: 12,
  language: getDefaultLanguage(),
  // "Aanhef en ondertekening": the server adds "Lieve <name>," and "Van Sint
  // & Piet" around the poem (utils/poemFrame.ts).
  greeting: true,
});

// What the switch adds, in the language of the poem, with the name as typed.
const greetingPreview = computed(() => {
  const { name, language } = formData.value;
  const frame = poemFrame(name, language);
  return {
    greeting: name.trim()
      ? frame.greeting
      : `${salutation(language)} ${t('form.greeting.namePlaceholder')},`,
    signature: frame.signature,
  };
});

// The hero photo shows the Sint in the style the visitor picked (also through
// a ?stijl= link or a restored draft). Until then it shows the usual photo.
const heroStyle = ref<SintStyle | null>(null);
watch(() => formData.value.style, (style) => {
  heroStyle.value = style;
});
const heroPhoto = computed(() => sintStylePhoto(heroStyle.value));

// Two rows of three: the lively styles first, the calmer ones below. Roast
// right after Grappig: it is the second most chosen style (11% of the poems, Nov 2026).
const styleOptions = computed(() => [
  { value: 'funny', label: t('form.style.funny') },
  { value: 'roast', label: t('form.style.roast') },
  { value: 'spicy', label: t('form.style.spicy') },
  { value: 'classic', label: t('form.style.classic') },
  { value: 'ironic', label: t('form.style.ironic') },
  { value: 'old-fashioned', label: t('form.style.oldFashioned') },
]);

// "😄 Grappig" → emoji and text, so the button's gap puts a clear space
// between them (a space in this font is very narrow). The emoji is hidden from
// screen readers: the radio is called "Grappig", not "smiling face Grappig".
const splitEmoji = (label: string) => {
  const match = /^([^\p{L}\p{N}\s]+)\s+(.+)$/u.exec(label);
  return match ? { icon: match[1], text: match[2] } : { icon: '', text: label };
};

const rhymeSchemeOptions = computed(() => [
  { value: 'AABB', label: t('form.rhymeScheme.aabb') },
  { value: 'ABAB', label: t('form.rhymeScheme.abab') },
  { value: 'ABBA', label: t('form.rhymeScheme.abba') },
  { value: 'Limerick', label: t('form.rhymeScheme.limerick') },
]);

const languageOptions = computed(() => [
  { value: 'dutch', label: t('form.language.dutch') },
  { value: 'english', label: t('form.language.english') },
]);

const revealPresentOptions = computed(() => [
  { value: true, label: t('form.revealPresent.yes') },
  {
    value: false,
    label: t('form.revealPresent.no'),
  },
]);

const uiLanguageItems = [
  { value: 'nl', label: '🇳🇱 Nederlands' },
  { value: 'en', label: '🇬🇧 English' },
];

// The phone header has one button that switches to the other language.
const otherLocale = computed(() => (locale.value === 'nl'
  ? { value: 'en' as const, short: 'EN', name: 'EN: English' }
  : { value: 'nl' as const, short: 'NL', name: 'NL: Nederlands' }));

// Shared looks for Nuxt UI controls on this page.
const languageSelectUi = {
  base: 'h-11 bg-transparent border-[#d4a853] border-2 text-[#f4cd60] font-bold rounded-[10px]',
  value: 'text-[#f4cd60]',
  trailingIcon: 'text-[#f4cd60]',
};
const inputUi = {
  base: 'bg-white border-2 border-[#a08850] focus:border-[#8b1538] rounded-[10px]',
};

const selectedLocale = computed({
  get: () => locale.value,
  set: (value) => {
    setLocale(value);
    track('Switch language', { detail: value });
  },
});

const copySuccess = ref(false);
const showPaymentModal = ref(false);
const poemSectionRef = ref<HTMLElement | null>(null);

// Respect the visitor's motion preference for scripted scrolling too.
const scrollBehavior = (): ScrollBehavior =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';

const startFromHero = () => {
  track('Scroll to poem form', { detail: 'hero' });
  scrollToForm();
};

const scrollToForm = () => {
  const el = document.getElementById('poem-form');
  el?.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
};

const scrollToFaq = () => {
  track('Scroll to FAQ');
  const el = document.getElementById('faq-section');
  el?.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
};

// The form as it was sent for the poem on screen. "Herschrijf dit gedicht"
// sends it again, so edits to the form after that do not change the rewrite.
// Poems opened from the history have none, because the history does not keep
// the details people typed.
type PoemFormData = typeof formData.value;
const lastRequest = ref<PoemFormData | null>(null);

// "Zeg wat er anders moet": an optional wish for the rewrite, such as "korter".
// With a wish the rewrite also sends the poem on screen, so the model changes
// that poem instead of starting over. Without one it writes a new version.
const rewriteHint = ref('');
const hintOpen = ref(false);
const hintInputRef = ref<HTMLInputElement | null>(null);
const openHint = () => {
  hintOpen.value = true;
  nextTick(() => hintInputRef.value?.focus());
};
const closeHint = () => {
  hintOpen.value = false;
  rewriteHint.value = '';
};
const hintParts = () => rewriteHint.value.split(',').map(part => part.trim()).filter(Boolean);
const hasChip = (chip: string) => hintParts().some(part => part.toLowerCase() === chip.toLowerCase());
// A chip adds its wish to the text, or takes it out again.
const toggleChip = (chip: string) => {
  const parts = hintParts();
  const next = hasChip(chip)
    ? parts.filter(part => part.toLowerCase() !== chip.toLowerCase())
    : [...parts, parts.length ? chip.toLowerCase() : chip];
  const text = next.join(', ');
  if (text.length > POEM_INPUT_LIMITS.rewriteHint) return;
  rewriteHint.value = text;
  // Typing after a chip goes on at the end of the text.
  nextTick(() => {
    const input = hintInputRef.value;
    input?.setSelectionRange(text.length, text.length);
  });
};

// 👍/👎 for the poem on screen. Only an analytics event, with the style, so we
// see which styles disappoint. A 👎 opens the wish for a rewrite.
const poemRating = ref<'up' | 'down' | null>(null);
// After "Kopieer" the visitor is done with the poem: ask for the 👍/👎 there,
// next to the button. Before 27 Nov 2026 only 6% of the poems got a rating.
const askRatingAfterCopy = ref(false);
// The customer survey (pages/vragen.vue): offered after a copy, when the
// visitor has what they came for. Once per browser, until pakjesavond.
const surveyOffer = ref(false);

function surveyState(): string | null {
  try {
    return localStorage.getItem(SURVEY_STORAGE_KEY);
  } catch {
    return 'unknown';
  }
}

// The Sinterklaasprijs of Gezin (TIER_SALES): a free visitor sees it under
// each finished poem, also one that came back after a reload, until they open
// or dismiss it. Only 7 of 50 poems were copied (29 Nov 2026), so it does not
// wait for a copy. The survey offer never shows next to it.
const SALE_OFFER_KEY = 'sintgpt-sale-offer';
const saleOffer = ref(false);
const gezinSale = computed(() => (mounted.value && !isPaid.value && !paymentsUnavailable.value && tiersOnSale.value.includes('gezin') ? activeSale('gezin', salesLeft.value) : null));
const salePrices = computed(() => ({
  price: formatPrice(currentPriceCents('gezin', salesLeft.value), locale.value),
  regular: formatPrice(TIERS.gezin.priceCents, locale.value),
}));
// The places left at the Sinterklaasprijs: a real count, shown only when the server knows it.
const gezinSaleLeft = computed(() => {
  const left = salesLeft.value.gezin;
  return gezinSale.value && left !== undefined ? { left, limit: gezinSale.value.limit, sold: gezinSale.value.limit - left } : null;
});

function offerSale(): boolean {
  if (saleOffer.value) return true;
  if (!gezinSale.value) return false;
  try {
    if (localStorage.getItem(SALE_OFFER_KEY)) return false;
  } catch {
    return false;
  }
  saleOffer.value = true;
  track('Sale offer', { detail: 'shown' });
  return true;
}

// A poem that was on screen before the sale was known: the stored free poem
// after a reload, or the answer of /api/payment/status after the poem.
watch(gezinSale, (sale) => {
  if (sale && poem.value && !isLoading.value) offerSale();
});

// `write`: the main button. It starts the next poem, which a visitor without
// poems left gets as a preview ("write first, then pay"): the card opened the
// payment window 4 times in 465 shows, while about 9 in 10 payments followed a
// preview (4 Dec 2026). `opened`: "Bekijk Gezin", the payment window as before.
function closeSaleOffer(how: 'write' | 'opened' | 'dismissed') {
  saleOffer.value = false;
  track('Sale offer', { detail: how });
  try {
    localStorage.setItem(SALE_OFFER_KEY, how);
  } catch {
    // Private mode: the offer may show once more.
  }
  if (how === 'opened') openPaymentModal('sale', 'gezin');
  if (how === 'write') emptyRecipient();
}

// A clean form for the next recipient, with the name field in focus.
function emptyRecipient() {
  formData.value = {
    ...formData.value,
    name: '',
    present: '',
    funFacts: '',
    revealPresent: true,
    writtenBy: '',
    writtenForAudience: '',
  };
  showNameError.value = false;
  scrollToForm();
  nextTick(() => document.getElementById('poem-name')?.focus({ preventScroll: true }));
}

function offerSurvey() {
  if (surveyOffer.value || !surveyOpen() || surveyState()) return;
  surveyOffer.value = true;
  track('Survey offer', { detail: 'shown' });
}

/** The link opens in a new tab, so the poem stays on screen. */
function closeSurveyOffer(how: 'opened' | 'dismissed') {
  surveyOffer.value = false;
  track('Survey offer', { detail: how });
  try {
    localStorage.setItem(SURVEY_STORAGE_KEY, how);
  } catch {
    // Private mode: the offer may show once more.
  }
}

// Why the payment window opened (for analytics and its first line), and the
// tier it selects.
const paymentTrigger = ref<PaymentTrigger>('submit');
const paymentTier = ref<TierId | undefined>();
// "Al betaald?": the restore window (components/RestoreAccessDialog.vue), from
// the header, the preview and the limit message.
const restoreOpen = ref(false);
const restoreWhere = ref<'header' | 'preview' | 'limit'>('header');
const openRestore = (where: 'header' | 'preview' | 'limit') => {
  restoreWhere.value = where;
  restoreOpen.value = true;
  track('Restore help', { detail: where });
};

const openPaymentModal = (trigger: PaymentTrigger, tier?: TierId) => {
  paymentTrigger.value = trigger;
  paymentTier.value = tier;
  showPaymentModal.value = true;
};

// The free limit applies to a rewrite as well. While payments do not work,
// the page does not ask for one: only the server's daily limit applies.
// Drie includes no rewrites and ends after 3 poems; the server checks both.
const canStartGeneration = async (trigger: 'submit' | 'rewrite'): Promise<boolean> => {
  if (isPaid.value && trigger === 'rewrite' && !hasFeature('rewrites')) {
    openPaymentModal('rewrite');
    return false;
  }
  // A free visitor's one free rewrite: only with a wish, of a poem SintGPT
  // signed (server/utils/freeRewrite.ts). Without a wish, ask for one first.
  if (trigger === 'rewrite' && freeRewriteOffered.value) {
    if (rewriteHint.value.trim()) return true;
    openHint();
    return false;
  }
  if (import.meta.dev || canGeneratePoem.value) return true;
  if (!isPaid.value && !(await refreshPaymentsStatus())) return true;
  // No poems left: the free poem is used, or Drie's 3 poems are. The event
  // counts the attempt; the window that follows has its own event.
  track('No poems left', { detail: `${creditsUsed.value ? 'credits' : 'free'}:${trigger}` });
  // A free visitor's new poem is written anyway; the page shows its start and
  // the payment window opens the rest ("write first, then pay").
  if (trigger === 'submit' && !isPaid.value) {
    await startPreview();
    return false;
  }
  openPaymentModal(creditsUsed.value ? 'credits' : trigger);
  return false;
};

// The signed share of the poem on screen, if SintGPT signed it.
const currentShare = () => historyEntries.value.find(entry => entry.poem === poem.value)?.share ?? null;

// The free rewrite is on offer for a free visitor who has not used it, for a
// poem with a signature.
const freeRewriteOffered = computed(() => canFreeRewrite.value && !!poem.value && !!currentShare());

// "Write first, then pay". `showingPreview`: the poem area shows the start of
// that poem instead of a poem. `previewUnlocked`: the success notice says the
// poem is ready, instead of offering to write it.
const showingPreview = ref(false);
const previewUnlocked = ref(false);
const previewError = ref('');

// `afterServerLimit`: the server just refused this poem with `limit`. Without a
// preview the page then shows that limit, as before, instead of the window.
const startPreview = async (request: PoemFormData = { ...formData.value }, afterServerLimit = false) => {
  if (window.innerWidth < 1024 && poemSectionRef.value) {
    poemSectionRef.value.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
  }
  poemAnnouncement.value = t('poem.loading');
  writingRewrite.value = false;
  displayedRecipient.value = request.name.trim();
  stopEditing();
  resetSurprise();
  closeHint();
  poemRating.value = null;
  askRatingAfterCopy.value = false;
  previewError.value = '';
  error.value = null;
  isRateLimitError.value = false;
  showingPreview.value = true;
  poem.value = null;
  const result = await poemPreview.write(request);
  if (result === 'ok') {
    poemAnnouncement.value = t('poem.preview.ready');
    // The server counts every preview it writes; this counts the ones that
    // reached a page, and whether the tab was in view after the minute of waiting.
    track('Preview shown', { detail: document.visibilityState === 'visible' ? 'visible' : 'hidden' });
    return;
  }
  // No preview (KV off, the limit, an error): the payment window as before,
  // with the poem that was on screen back.
  showingPreview.value = false;
  poemAnnouncement.value = '';
  if (afterServerLimit) {
    isRateLimitError.value = true;
    rateLimitReason.value = 'limit';
    return;
  }
  restoreTrialPoem();
  openPaymentModal('submit');
};

const restoreTrialPoem = () => {
  if (!storedTrialPoem.value) return;
  poem.value = storedTrialPoem.value;
  displayedRecipient.value = storedTrialPoemName.value ?? '';
};

// After payment (or a gift, or a restored payment): open the poem that was
// written before.
const unlockPreview = async () => {
  if (!poemPreview.preview.value || poemPreview.unlocking.value) return;
  const recipient = poemPreview.preview.value.recipient;
  showingPreview.value = true;
  poem.value = null;
  const result = await poemPreview.unlock();
  showingPreview.value = false;
  if (typeof result === 'string') {
    previewError.value = result === 'expired'
      ? t('poem.preview.expired')
      : result === 'credits' ? t('payment.creditsUsedMessage')
        : result === 'fair-use' ? t('poem.fairUse') : t('poem.preview.failed');
    return;
  }
  poem.value = result.poem;
  generatedShare.value = result.share;
  displayedRecipient.value = recipient;
  activeHistoryId.value = null;
  // The form from before the payment, when it is the one this poem came from.
  lastRequest.value = formData.value.name.trim() === recipient ? { ...formData.value } : null;
  incrementPoemCount();
  const saved = poemHistory.add({
    recipient,
    poem: result.poem,
    style: result.style as PoemFormData['style'],
    rhymeScheme: result.rhymeScheme as PoemFormData['rhymeScheme'],
    language: result.language,
    lines: result.lines,
    share: result.share,
  });
  activeHistoryId.value = saved.id;
  previewUnlocked.value = true;
  poemAnnouncement.value = t('poem.ready');
  track('Poem ready', { detail: 'preview', value: historyEntries.value.length });
  nextTick(() => {
    poemSectionRef.value?.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
  });
};
watch(isPaid, (paid) => {
  if (paid && poemPreview.preview.value) unlockPreview();
});

// The first time the visitor types or picks something in the form.
let formStarted = false;
const formTouched = ref(false);
const onFormActivity = () => {
  formTouched.value = true;
  if (formStarted) return;
  formStarted = true;
  track('Form started');
};

// 3 of the 7 writers on 26 Nov 2026 filled in the form, pressed the button and
// only then saw that the name (step 1) was empty. Once the visitor has typed or
// picked anything, a line above the button says so while the name is empty.
const showNameHint = computed(() =>
  mounted.value && formTouched.value && !formData.value.name.trim() && !isLoading.value && !previewWriting.value,
);
const goToNameField = () => {
  const field = document.getElementById('poem-name');
  field?.scrollIntoView({ behavior: scrollBehavior(), block: 'center' });
  field?.focus({ preventScroll: true });
};

const startFromShowcase = () => {
  track('Scroll to poem form', { detail: 'pdf designs' });
  scrollToForm();
};

const startFromExamples = () => {
  track('Scroll to poem form', { detail: 'examples' });
  scrollToForm();
};

watch(showHistory, (open) => {
  if (open) track('Open history');
});

// A rewrite uses a slower model, so the writing animation shows other steps.
const writingRewrite = ref(false);

const runGeneration = async (request: PoemFormData, regenerate = false, hint?: string) => {
  // Scroll to poem section on mobile immediately so user sees loading state
  if (window.innerWidth < 1024 && poemSectionRef.value) {
    poemSectionRef.value.scrollIntoView({
      behavior: scrollBehavior(),
      block: 'start',
    });
  }

  // The free rewrite uses the poem model, so it takes as long as a poem.
  const freeRewrite = regenerate && !!hint && freeRewriteOffered.value;
  poemAnnouncement.value = t('poem.loading');
  writingRewrite.value = regenerate && !freeRewrite;
  showingPreview.value = false;
  previewError.value = '';

  displayedRecipient.value = request.name.trim();
  // The wish needs the poem it changes; read it before the new one replaces it.
  // Its signature shows the server that SintGPT wrote it (the free rewrite).
  const previousPoem = hint ? (poem.value ?? '').slice(0, POEM_INPUT_LIMITS.previousPoem) : '';
  const previousShare = hint ? currentShare() ?? undefined : undefined;
  activeHistoryId.value = null;
  lastRequest.value = { ...request };
  poemRating.value = null;
  askRatingAfterCopy.value = false;
  stopEditing();
  editStatus.value = '';
  resetSurprise();
  await generatePoem({ ...request, regenerate, ...(hint ? { rewriteHint: hint, previousPoem, previousShare } : {}) });
  if (rateLimitReason.value === 'rewrite') markFreeRewriteUsed();

  // Only the server knew the free poem was used (another device, a private
  // window): write this poem as the preview right away, like a visitor whose
  // page knew. Before 22 Nov 2026 every try went to the server again and got
  // the limit again (8 refusals in 2 minutes for one visitor).
  if (!regenerate && isRateLimitError.value && rateLimitReason.value === 'limit' && !isPaid.value) {
    markFreePoemsUsed();
    if (!paymentsUnavailable.value) {
      await startPreview(request, true);
      return;
    }
  }

  // A rate limit shows the upgrade offer in the poem area.
  poemAnnouncement.value = poem.value ? t('poem.ready') : '';

  if (!error.value && !isRateLimitError.value && poem.value) {
    // The free rewrite is not one of the free poems.
    if (freeRewrite) markFreeRewriteUsed();
    else incrementPoemCount();

    // The server records "Generate poem" and "Regenerate poem", with the cost.

    // Keep it in the on-device history drawer
    const saved = poemHistory.add({
      recipient: displayedRecipient.value,
      poem: poem.value,
      style: request.style,
      rhymeScheme: request.rhymeScheme,
      language: request.language,
      lines: request.lines,
      share: generatedShare.value,
    });
    activeHistoryId.value = saved.id;
    // Before the event, so it carries the test group.
    joinCopyGate();
    // How many poems this device has (the history keeps up to 50).
    track('Poem ready', {
      detail: freeRewrite ? 'free rewrite' : regenerate ? (hint ? 'rewrite hint' : 'rewrite') : 'new',
      value: historyEntries.value.length,
    });
    offerSale();
    writeSurpriseTeaser(request);
    if (hint) closeHint();

    // Save trial poem for unpaid users so it persists across page refreshes
    if (!isPaid.value) {
      saveTrialPoem(poem.value, request.name);
    }
  }
};

const handleSubmit = async () => {
  if (!isFormValid.value) {
    showNameError.value = true;
    track('Form refused', { detail: 'no name' });
    document.getElementById('poem-name')?.focus();
    return;
  }
  if (!(await canStartGeneration('submit'))) return;
  await runGeneration(formData.value);
};

const regeneratePoem = async () => {
  if (!lastRequest.value || isLoading.value) return;
  if (!(await canStartGeneration('rewrite'))) return;
  await runGeneration(lastRequest.value, true, rewriteHint.value.trim() || undefined);
};

// "Nieuw gedicht": empties what the visitor typed about the recipient, so the
// next poem starts from a clean form. The style, rhyme scheme, length and
// language stay, because people often keep them for the whole family. The
// poem on screen stays too (it is in the history), and so does its rewrite.
const startNewPoem = () => {
  emptyRecipient();
  track('New poem');
};

const ratePoem = (vote: 'up' | 'down') => {
  if (poemRating.value) return;
  poemRating.value = vote;
  const style = historyEntries.value.find(entry => entry.id === activeHistoryId.value)?.style
    ?? lastRequest.value?.style;
  track('Rate poem', { detail: style ? `${vote}:${style}` : vote });
  if (vote === 'down' && lastRequest.value) openHint();
};

// "Pas aan": the visitor edits the poem on the paper. The history keeps the
// poem SintGPT wrote (`original`) and its signature, so "Terug naar origineel"
// works and the server always compares an edit with the poem it signed. Small
// edits get a new signature and keep their share link; large ones lose it.
const editing = ref(false);
const editText = ref('');
const editSaving = ref(false);
const editError = ref('');
const editStatus = ref('');
const editRef = ref<HTMLTextAreaElement | null>(null);
const editButtonRef = ref<HTMLButtonElement | null>(null);
const activeEntry = computed(() => historyEntries.value.find(entry => entry.id === activeHistoryId.value));
const originalPoem = computed(() => activeEntry.value?.original ?? null);
// The poem was edited too much to sign again, so it has no share link.
const editNoLink = computed(() => !!activeEntry.value?.original && !activeEntry.value.share && !!activeEntry.value.originalShare);
const editRows = computed(() => Math.min(40, editText.value.split('\n').length + 2));

const startEdit = () => {
  if (!poem.value || isLoading.value) return;
  editText.value = poem.value;
  editError.value = '';
  editStatus.value = '';
  editing.value = true;
  closeHint();
  nextTick(() => editRef.value?.focus());
};
// The payment window for a rewrite also offers to change the poem by hand,
// which is free. The dialog gives focus back when it closes, so the editor
// opens after that.
const canEditInstead = computed(() =>
  paymentTrigger.value === 'rewrite' && !!poem.value && !isLoading.value && !error.value,
);
const editInstead = () => {
  nextTick(() => startEdit());
};
const stopEditing = () => {
  editing.value = false;
  editError.value = '';
};
const cancelEdit = () => {
  stopEditing();
  nextTick(() => editButtonRef.value?.focus());
};
const revertEdit = () => {
  if (originalPoem.value) editText.value = originalPoem.value;
  editRef.value?.focus();
};

const saveEdit = async () => {
  const text = editText.value.trim();
  if (!text) {
    editError.value = t('poem.edit.empty');
    editRef.value?.focus();
    return;
  }
  if (text === poem.value?.trim()) {
    cancelEdit();
    return;
  }
  const entry = activeEntry.value;
  const original = (entry?.original ?? entry?.poem ?? poem.value ?? '').trim();
  const originalShare = (entry?.original ? entry.originalShare : entry?.share) ?? null;
  const reverted = text === original;
  let share: PoemShare | null = null;
  let detail = reverted ? 'reverted' : 'saved';
  if (reverted) {
    share = originalShare;
  } else if (originalShare) {
    editSaving.value = true;
    try {
      const result = await $fetch<{ share: PoemShare | null; reason?: string }>('/api/share/edit', {
        method: 'POST',
        body: { share: originalShare, original, text },
        timeout: 6000,
      });
      share = result.share;
      if (!share) detail = result.reason === 'too-different' ? 'too different' : 'no link';
    } catch {
      detail = 'no link';
    } finally {
      editSaving.value = false;
    }
  } else {
    detail = 'no link';
  }

  // Only the free poem stays the trial poem after an edit; an edited poem from
  // the history (maybe one bought earlier) never becomes one (copy gate, #48).
  const editedTrialPoem = storedTrialPoem.value !== null && poem.value === storedTrialPoem.value;
  poem.value = text;
  if (entry) {
    poemHistory.update(entry.id, reverted
      ? { poem: text, share: originalShare, original: undefined, originalShare: undefined }
      : { poem: text, share, original, originalShare });
  }
  if (!isPaid.value && editedTrialPoem) saveTrialPoem(text, displayedRecipient.value);
  track('Edit poem', { detail });
  stopEditing();
  editStatus.value = t('poem.edit.saved');
  nextTick(() => editButtonRef.value?.focus());
};

// Plain text for chat apps, and HTML so Word and Google Docs keep the title
// and the stanzas. Browsers without ClipboardItem get the plain text only.
const copyToClipboard = async () => {
  if (!poem.value) return;
  if (stopAtCopyGate('copy')) return;
  const text = poem.value;

  try {
    try {
      await navigator.clipboard.write([
        new ClipboardItem({
          'text/plain': new Blob([text], { type: 'text/plain' }),
          'text/html': new Blob([poemHtml(poemTitle.value, text)], { type: 'text/html' }),
        }),
      ]);
    } catch {
      await navigator.clipboard.writeText(text);
    }
    copySuccess.value = true;
    track('Copy to clipboard');
    if (!poemRating.value) askRatingAfterCopy.value = true;
    if (!offerSale()) offerSurvey();
    setTimeout(() => {
      copySuccess.value = false;
    }, 2000);
  } catch (err) {
    console.error('Failed to copy:', err);
    track('Copy failed');
  }
};

// The signed link for the poem on screen. Older poems have none, and fall back
// to sharing the text. Built ahead of time, because browsers block pop-ups that
// open after waiting for something.
const shareUrl = ref<string | null>(null);
const linkCopied = ref(false);

watchEffect(async () => {
  const text = poem.value;
  const signed = historyEntries.value.find(entry => entry.poem === text)?.share;
  shareUrl.value = text && signed && !isLoading.value
    ? await buildShareUrl(window.location.origin, signed, text)
    : null;
});

// Stores the poem only now that someone shares it. The long link needs no
// storage, so it takes over when the short link is not available.
const shortLinks = new Map<string, string>();

const resolveShareLink = async (): Promise<string | null> => {
  const text = poem.value;
  const longLink = shareUrl.value;
  const signed = historyEntries.value.find(entry => entry.poem === text)?.share;
  if (!text || !longLink || !signed) return longLink;

  const known = shortLinks.get(text);
  if (known) return known;
  try {
    const { id } = await $fetch<{ id: string }>('/api/share/links', {
      method: 'POST',
      body: { share: signed, poem: text },
      timeout: 4000,
    });
    const link = `${window.location.origin}/g/${id}`;
    shortLinks.set(text, link);
    return link;
  } catch {
    return longLink;
  }
};

// Browsers block a new window that opens after waiting, so open it first.
const openWithShareLink = async (buildTarget: (link: string | null) => string) => {
  const opened = window.open('', '_blank');
  if (opened) opened.opener = null;
  const target = buildTarget(await resolveShareLink());
  if (opened) opened.location.href = target;
  else window.location.href = target;
};

const copyShareLink = async () => {
  if (!shareUrl.value) return;
  const link = resolveShareLink();
  try {
    // Safari only allows copying during the click, so hand it a pending value.
    await navigator.clipboard.write([
      new ClipboardItem({
        'text/plain': link.then(url => new Blob([url ?? ''], { type: 'text/plain' })),
      }),
    ]);
  } catch {
    await navigator.clipboard.writeText((await link) ?? '');
  }
  linkCopied.value = true;
  track('Copy share link');
  setTimeout(() => {
    linkCopied.value = false;
  }, 2000);
};

// Surprise ideas for the poem on screen: part of Gezin and Hele familie. A
// visitor without them gets the ideas written after each poem ("write first, then pay",
// server/utils/surpriseTeaser.ts): the page shows the first one, and the other
// two as blurred shapes that open the payment window with that tier selected.
// Without a teaser (the limit, an error, the kill switch) they see the button
// with a lock, as before.
const surpriseIdeas = ref<SurpriseIdea[] | null>(null);
// Whose ideas they are: ideas opened after a payment can be on screen without
// the poem (the page reloaded on the way back).
const surpriseRecipient = ref('');
const surpriseLoading = ref(false);
const surpriseError = ref(false);
const surpriseRef = ref<HTMLElement | null>(null);
const resetSurprise = () => {
  surpriseIdeas.value = null;
  surpriseRecipient.value = '';
  surpriseError.value = false;
  // Ideas opened after a payment stay in the browser until the next poem.
  if (surpriseTeaser.teaser.value?.ideas) surpriseTeaser.clear();
};

const askSurpriseIdeas = async () => {
  if (!lastRequest.value || surpriseLoading.value) return;
  if (!hasFeature('surpriseIdeas')) {
    track('Show surprise ideas', { detail: 'locked' });
    openPaymentModal('surprise', 'gezin');
    return;
  }
  track('Show surprise ideas', { detail: 'open' });
  surpriseLoading.value = true;
  surpriseError.value = false;
  try {
    const { name, present, revealPresent, funFacts, language } = lastRequest.value;
    const { ideas } = await $fetch<{ ideas: SurpriseIdea[] }>('/api/poem/surprise', {
      method: 'POST',
      body: { name, present, revealPresent, funFacts, language },
    });
    surpriseIdeas.value = ideas;
    surpriseRecipient.value = name.trim();
  } catch {
    surpriseError.value = true;
  } finally {
    surpriseLoading.value = false;
  }
};

// Ideas show under the poem they are for, or without a poem on screen.
const showSurpriseIdeas = computed(() =>
  !!surpriseIdeas.value && (!poem.value || !surpriseRecipient.value || surpriseRecipient.value === displayedRecipient.value));

// The teaser of the poem on screen.
const shownTeaser = computed(() => {
  const teaser = surpriseTeaser.teaser.value;
  return teaser && !teaser.ideas && poem.value && teaser.recipient === displayedRecipient.value && !hasFeature('surpriseIdeas')
    ? teaser
    : null;
});
const gezinPrice = computed(() => formatPrice(currentPriceCents('gezin', salesLeft.value), locale.value));

// After a finished poem. The server refuses when it has no ideas to give (the
// limit of 3 a day, payments that do not work, the kill switch).
const writeSurpriseTeaser = (request: PoemFormData) => {
  if (hasFeature('surpriseIdeas') || paymentsUnavailable.value || !tiersOnSale.value.includes('gezin')) return;
  // A rewrite for the same person keeps the ideas.
  if (surpriseTeaser.teaser.value?.recipient === request.name.trim()) return;
  const { name, present, revealPresent, funFacts, language } = request;
  void surpriseTeaser.write({ name, present, revealPresent, funFacts, language });
};

// The shape of a hidden idea: the lines of its text, then what you need.
// Widths in percent.
const lockedBars = (shape: SurpriseIdeaShape): number[] => {
  const lines = Math.min(4, Math.max(1, Math.ceil(shape.steps / 70)));
  return [
    ...Array.from({ length: lines }, (_, index) => (index === lines - 1 && lines > 1 ? 62 : 100)),
    Math.min(80, Math.max(30, Math.round(shape.materials * 0.9))),
  ];
};

const openSurpriseOffer = () => {
  track('Show surprise ideas', { detail: 'teaser' });
  openPaymentModal('surprise', 'gezin');
};

// With Gezin or above (a payment, a gift or a restore): open the ideas that
// were written before. Expired or an error: the buyer asks for new ideas with
// the button.
const openTeaserIdeas = async () => {
  const teaser = surpriseTeaser.teaser.value;
  if (!teaser || !hasFeature('surpriseIdeas') || surpriseIdeas.value) return;
  const openedBefore = !!teaser.ideas;
  const result = await surpriseTeaser.unlock();
  if (typeof result === 'string') return;
  surpriseIdeas.value = result;
  surpriseRecipient.value = teaser.recipient;
  if (!openedBefore) {
    nextTick(() => surpriseRef.value?.scrollIntoView({ behavior: scrollBehavior(), block: 'center' }));
  }
};
watch(() => hasFeature('surpriseIdeas'), (has) => {
  if (has) openTeaserIdeas();
});

// The text under the submit button.
const accessHint = computed(() => {
  if (isPaid.value && poemsLeft.value !== null) return t('payment.poemsLeft', { count: poemsLeft.value });
  if (isPaid.value) return t('payment.unlimitedUnlocked');
  return '';
});

const successMessage = computed(() => {
  if (previewUnlocked.value) return t('payment.successPreview');
  if (restoredDraft.value) return t('payment.successDraft');
  if (ownedTier.value && TIERS[ownedTier.value].poems) return t('payment.successMessageCredits', { count: TIERS[ownedTier.value].poems! });
  // A season gift ends at this pakjesavond, so "ook volgend jaar" is not true for it.
  if (ownedTier.value === 'familie' && giftReceived.value && accessExpiresAt.value && accessExpiresAt.value <= pakjesavondEnd(new Date()).getTime()) {
    return t('payment.successMessageFamilieSeason');
  }
  if (ownedTier.value === 'familie') return t('payment.successMessageFamilie');
  return t('payment.successMessage');
});

const isSavingPdf = ref(false);
const pdfFailed = ref(false);
const pdfDialogOpen = ref(false);

// A locked design in the PDF window: offer Hele familie instead.
const upgradeForDesign = () => {
  pdfDialogOpen.value = false;
  openPaymentModal('design', 'familie');
};

const openPdfDialog = () => {
  if (stopAtCopyGate('pdf')) return;
  pdfFailed.value = false;
  pdfDialogOpen.value = true;
};

const fetchBytes = async (path: string) => {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Could not load ${path}`);
  return new Uint8Array(await response.arrayBuffer());
};

// Phones and tablets that can share files get "Deel PDF" in the PDF window.
// The browser builds the PDF, so it costs no Worker CPU.
const canSharePdf = ref(false);
onMounted(() => {
  try {
    canSharePdf.value = typeof navigator.share === 'function'
      && typeof navigator.canShare === 'function'
      && window.matchMedia('(pointer: coarse)').matches
      && navigator.canShare({ files: [new File([''], 'test.pdf', { type: 'application/pdf' })] });
  } catch {
    canSharePdf.value = false;
  }
});

// Like the link: when the PDF was not ready and the browser refuses the sheet
// after the wait, the button asks for a second tap, which shares at once.
const pdfShareRetry = ref(false);

// Built PDFs for the poem on screen, per design. The share sheet opens only
// right after a tap, so the page builds the chosen design before the tap.
const pdfBuilds = new Map<string, Promise<File>>();
const pdfFiles = new Map<string, File>();
watch(poem, () => {
  pdfBuilds.clear();
  pdfFiles.clear();
  pdfShareRetry.value = false;
});
const pdfKey = (designId: PdfDesignId) => `${designId}\n${poemTitle.value}\n${poem.value}`;

// The PDF never names the site; only the file name does.
const buildPdfFile = (designId: PdfDesignId): Promise<File> => {
  const key = pdfKey(designId);
  const known = pdfBuilds.get(key);
  if (known) return known;
  const text = poem.value ?? '';
  const title = poemTitle.value;
  const recipient = displayedRecipient.value;
  const build: Promise<File> = (async () => {
    const design = PDF_DESIGNS[designId];
    const [{ buildPoemPdf, poemPdfFileName }, background, textFont, capFont] = await Promise.all([
      import('~/utils/poemPdf'),
      fetchBytes(design.background),
      fetchBytes(design.textFont),
      design.capFont ? fetchBytes(design.capFont) : Promise.resolve(undefined),
    ]);
    const bytes = await buildPoemPdf({ poem: text, title, design, background, textFont, capFont });
    const file = new File([bytes as BlobPart], poemPdfFileName(recipient), { type: 'application/pdf' });
    return file;
  })();
  build.then((file) => {
    if (pdfBuilds.get(key) === build) pdfFiles.set(key, file);
  }, () => {
    if (pdfBuilds.get(key) === build) pdfBuilds.delete(key);
  });
  pdfBuilds.set(key, build);
  return build;
};

// The PDF window asks for this when it opens and when the visitor picks a
// design, so "Deel PDF" can open the share sheet at once.
const preparePdf = (designId: PdfDesignId) => {
  pdfShareRetry.value = false;
  if (!canSharePdf.value || !poem.value) return;
  buildPdfFile(designId).catch(() => {
    // The tap builds it again and reports a failure.
  });
};

const savePoemPdf = async (designId: PdfDesignId) => {
  if (!import.meta.client || !poem.value || isSavingPdf.value) return;
  isSavingPdf.value = true;
  pdfFailed.value = false;
  try {
    const file = await buildPdfFile(designId);
    const href = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = href;
    link.download = file.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(href), 60_000);
    track('Save as PDF', { detail: designId });
    pdfDialogOpen.value = false;
  } catch (error) {
    console.error('Failed to save PDF:', error);
    track('PDF failed', { detail: designId });
    pdfFailed.value = true;
  } finally {
    isSavingPdf.value = false;
  }
};

const sharePoemPdf = async (designId: PdfDesignId) => {
  if (!import.meta.client || !poem.value || isSavingPdf.value) return;
  pdfFailed.value = false;
  let file = pdfFiles.get(pdfKey(designId));
  const waited = !file;
  if (!file) {
    isSavingPdf.value = true;
    try {
      file = await buildPdfFile(designId);
    } catch (error) {
      console.error('Failed to build PDF:', error);
      track('PDF failed', { detail: designId });
      pdfFailed.value = true;
      return;
    } finally {
      isSavingPdf.value = false;
    }
  }
  try {
    await navigator.share({ files: [file], title: poemTitle.value });
    pdfShareRetry.value = false;
    track('Share PDF', { detail: `${designId}:done` });
    pdfDialogOpen.value = false;
  } catch (error) {
    const name = (error as DOMException)?.name;
    if (name === 'AbortError') {
      track('Share PDF', { detail: `${designId}:cancelled` });
    } else if (name === 'NotAllowedError' && waited) {
      pdfShareRetry.value = true;
      track('Share PDF', { detail: `${designId}:refused` });
    } else {
      console.error('PDF share failed:', error);
      track('Share PDF', { detail: `${designId}:failed` });
      pdfFailed.value = true;
    }
  }
};

const getPoemWithAttribution = () => {
  if (!poem.value) return '';
  const attribution =
    locale.value === 'nl'
      ? 'Geschreven met www.sintgpt.com'
      : 'Written using www.sintgpt.com';
  return `${poem.value}\n\n${attribution}`;
};

const shareViaWhatsApp = () => {
  track('Shared via WhatsApp');
  openWithShareLink((link) => {
    const text = link ? `${poemTitle.value}\n${link}` : getPoemWithAttribution();
    return `https://wa.me/?text=${encodeURIComponent(text)}`;
  });
};

const shareViaEmail = () => {
  const subject = encodeURIComponent(poemTitle.value);
  const body = encodeURIComponent(getPoemWithAttribution());
  track('Shared via Email');
  window.location.href = `mailto:?subject=${subject}&body=${body}`;
};

const shareViaFacebook = () => {
  track('Shared via Facebook');
  openWithShareLink(link =>
    `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link ?? window.location.origin)}`,
  );
};

// Phones and tablets get the system share sheet (WhatsApp, Signal, Mail, ...)
// instead of the three buttons. Only the browser knows, so the server renders
// the buttons and the page switches after it loads.
const canNativeShare = ref(false);
onMounted(() => {
  canNativeShare.value = typeof navigator.share === 'function'
    && window.matchMedia('(pointer: coarse)').matches;
});

// The browser allows the sheet only right after the tap, so the short link
// gets at most 1 s; after that the long link goes. If Safari still refuses
// after the wait, the short link is ready by then and a second tap shares it
// at once.
const SHORT_LINK_WAIT_MS = 1000;
const shareRetry = ref(false);
watch(poem, () => {
  shareRetry.value = false;
});

const shareNative = async () => {
  const text = poem.value;
  if (!text) return;
  let link: string | null = shortLinks.get(text) ?? null;
  let waited = false;
  if (!link && shareUrl.value) {
    waited = true;
    const longLink = shareUrl.value;
    link = await Promise.race([
      resolveShareLink(),
      new Promise<string>(resolve => setTimeout(() => resolve(longLink), SHORT_LINK_WAIT_MS)),
    ]);
  }
  const data: ShareData = link
    ? { title: poemTitle.value, text: poemTitle.value, url: link }
    : { title: poemTitle.value, text: getPoemWithAttribution() };
  try {
    await navigator.share(data);
    shareRetry.value = false;
    track('Shared via share sheet', { detail: 'done' });
  } catch (error) {
    const name = (error as DOMException)?.name;
    if (name === 'AbortError') {
      track('Shared via share sheet', { detail: 'cancelled' });
    } else if (name === 'NotAllowedError' && waited) {
      shareRetry.value = true;
      track('Shared via share sheet', { detail: 'refused' });
    } else {
      console.error('Share failed:', error);
      track('Shared via share sheet', { detail: 'failed' });
    }
  }
};

const isFormValid = computed(() => {
  return formData.value.name.trim() !== '';
});

// Screen readers hear the start and the end, not every word of the stream.
const poemAnnouncement = ref('');

const showNameError = ref(false);
watch(() => formData.value.name, () => {
  showNameError.value = false;
});

const poemTitle = computed(() => {
  const name = (poem.value || isLoading.value || showingPreview.value)
    ? displayedRecipient.value
    : formData.value.name.trim();
  return name ? t('poem.title', { name }) : t('poem.defaultTitle');
});

const openPoemFromHistory = (entry: PoemHistoryEntry) => {
  // The poem being written would overwrite the chosen one.
  if (isLoading.value) return;

  poem.value = entry.poem;
  error.value = null;
  isRateLimitError.value = false;
  showingPreview.value = false;
  previewError.value = '';
  displayedRecipient.value = entry.recipient;
  activeHistoryId.value = entry.id;
  lastRequest.value = null;
  poemRating.value = null;
  askRatingAfterCopy.value = false;
  closeHint();
  stopEditing();
  editStatus.value = '';
  track('Open poem from history');
  nextTick(() => {
    poemSectionRef.value?.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
  });
};

// One element per verse line, so a wrapped line hangs under its verse.
const poemLines = computed(() => (poem.value ?? '').split('\n'));
// "Van Sint & Piet" under the poem stands apart from the verses.
const isPoemSignature = (index: number) =>
  index === poemLines.value.length - 1 && isSignatureLine(poemLines.value[index]!);

const isLimerick = computed(
  () => formData.value.rhymeScheme === 'Limerick'
);

// A limerick is always one verse of 5 lines: the slider is off and shows 5.
// Its thumb sits at the start, so the minimum moves to 5 while it is off.
const sliderMin = computed(() => (isLimerick.value ? LIMERICK_LINES : POEM_LINES.min));

// The length chosen for the other schemes comes back after a limerick.
// `flush: 'post'`: the slider must have its new minimum before it gets 5,
// or the browser keeps it at 8.
let linesBeforeLimerick: number = POEM_LINES.default;
watch(
  () => formData.value.rhymeScheme,
  (newScheme, oldScheme) => {
    if (newScheme === 'Limerick') {
      if (oldScheme !== 'Limerick') linesBeforeLimerick = formData.value.lines;
      formData.value.lines = LIMERICK_LINES;
    } else if (oldScheme === 'Limerick') {
      const lines = Math.round(linesBeforeLimerick / POEM_LINES.step) * POEM_LINES.step;
      formData.value.lines = Math.min(POEM_LINES.max, Math.max(POEM_LINES.min, lines));
    }
  },
  { flush: 'post' }
);

useSeoMeta({
  title: computed(() => t('seo.title')),
  description: computed(() => t('seo.description')),
  ogTitle: computed(() => t('seo.ogTitle')),
  ogDescription: computed(() => t('seo.ogDescription')),
  ogLocale: computed(() =>
    locale.value === 'nl' ? 'nl_NL' : 'en_US'
  ),
  ogType: 'website',
  ogSiteName: 'SintGPT',
});

useOgImage('home', () => t('seo.ogImageAlt'));

useHead({
  link: [{ rel: 'canonical', href: 'https://sintgpt.com/' }],
});

// Structured data for SEO
const structuredData = computed(() => ({
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebApplication',
      name: 'SintGPT',
      url: 'https://sintgpt.com',
      description: t('seo.description'),
      applicationCategory: 'UtilitiesApplication',
      operatingSystem: 'Web Browser',
      // The free poem, then the real tiers and prices.
      offers: [
        {
          '@type': 'Offer',
          name: locale.value === 'nl' ? 'Eerste gedicht' : 'First poem',
          price: '0',
          priceCurrency: 'EUR',
          description: locale.value === 'nl' ? '1 gedicht gratis' : '1 free poem',
        },
        ...(['een', 'drie', 'gezin', 'familie'] as const).map(id => ({
        '@type': 'Offer',
        name: t(`payment.tiers.${id}.name`),
        price: (currentPriceCents(id, salesLeft.value) / 100).toFixed(2),
        priceCurrency: 'EUR',
        description:
          locale.value === 'nl'
            ? `${fillSeasons(t(`payment.tiers.${id}.features`).join(', '))}; na 1 gratis gedicht`
            : `${fillSeasons(t(`payment.tiers.${id}.features`).join(', '))}; after 1 free poem`,
        })),
      ],
      featureList:
        locale.value === 'nl'
          ? "Persoonlijke sinterklaasgedichten, Zes stijlen (grappig, klassiek, ironisch, ouderwets, pikant, roast), Nederlands en Engels, Verschillende rijmschema's"
          : 'Personal Sinterklaas poems, Six styles (funny, classic, ironic, old-fashioned, spicy, roast), Dutch and English, Various rhyme schemes',
    },
    {
      '@type': 'FAQPage',
      mainEntity: t('faq.questions').map(
        (faq: { question: string; answer: string }) => ({
          '@type': 'Question',
          name: faq.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: faq.answer,
          },
        })
      ),
    },
    {
      '@type': 'Organization',
      name: 'SintGPT',
      url: 'https://sintgpt.com',
      logo: 'https://sintgpt.com/favicon-192x192.png',
      description: t('seo.description'),
    },
  ],
}));

useHead({
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify(structuredData.value),
    },
  ],
});
</script>

<template>
  <div
    class="min-h-screen bg-festive-pattern relative overflow-hidden"
  >
    <!-- Animated Snowflakes -->
    <ClientOnly>
      <Snowflakes />
    </ClientOnly>

    <!-- Header -->
    <header class="site-header relative z-20 bg-[#3d0716] border-t-[6px] border-[#d4a853]">
      <div class="mx-auto max-w-[1240px] px-4 sm:px-6 py-5 md:py-3.5 flex items-center justify-between gap-3">
        <p class="font-display font-bold text-3xl md:text-[2rem] leading-none text-[#f4cd60]">
          {{ t('header.title') }}
        </p>

        <!-- Mobile: icon-only history button and short language names -->
        <div class="flex md:hidden items-center gap-2 flex-shrink-0">
          <button
            v-if="mounted && !isPaid"
            type="button"
            class="history-trigger h-11 min-w-11 justify-center px-3 max-[359px]:px-0"
            :aria-label="t('restore.headerButton')"
            @click="openRestore('header')"
          >
            <UIcon name="i-heroicons-key" class="size-5 min-[360px]:hidden" />
            <span class="max-[359px]:hidden whitespace-nowrap">{{ t('restore.headerButton') }}</span>
          </button>
          <button
            type="button"
            class="history-trigger size-11 justify-center"
            :aria-label="t('history.open')"
            @click="showHistory = true"
          >
            <UIcon name="i-heroicons-book-open" class="size-5" />
            <span
              v-if="historyEntries.length"
              class="history-badge"
            >{{ historyEntries.length }}</span>
          </button>
          <!-- Two languages: one button that switches, not a select. It names the language it switches to. -->
          <button
            type="button"
            class="history-trigger size-11 justify-center language-toggle"
            :lang="otherLocale.value"
            :aria-label="otherLocale.name"
            @click="selectedLocale = otherLocale.value"
          >
            {{ otherLocale.short }}
          </button>
        </div>

        <!-- Desktop -->
        <div class="hidden md:flex items-center gap-2">
          <button
            v-if="mounted && !isPaid"
            type="button"
            class="history-trigger h-11 px-4"
            @click="openRestore('header')"
          >
            <UIcon name="i-heroicons-key" class="size-5" />
            <span>{{ t('restore.headerButton') }}</span>
          </button>
          <button
            type="button"
            class="history-trigger h-11 px-4"
            @click="showHistory = true"
          >
            <UIcon name="i-heroicons-book-open" class="size-5" />
            <span>{{ t('history.open') }}</span>
            <span
              v-if="historyEntries.length"
              class="history-badge"
            >{{ historyEntries.length }}</span>
          </button>
          <USelect
            v-model="selectedLocale"
            :items="uiLanguageItems"
            :aria-label="'Taal / Language'"
            class="w-44"
            size="lg"
            :ui="languageSelectUi"
          />
        </div>
      </div>
    </header>

    <!-- Payment Status Notifications -->
    <div
      v-if="paymentStatus"
      role="status"
      class="fixed top-4 left-1/2 transform -translate-x-1/2 z-50 w-full max-w-md px-4"
    >
      <!-- Success Notification -->
      <div
        v-if="paymentStatus === 'success'"
        class="bg-gradient-to-r from-green-50 to-emerald-50 border-3 border-green-500 rounded-2xl p-5 shadow-2xl"
      >
        <div class="flex items-start">
          <div
            class="flex-shrink-0 w-10 h-10 bg-green-500 rounded-full flex items-center justify-center"
          >
            <svg
              class="w-6 h-6 text-white"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M5 13l4 4L19 7"
              />
            </svg>
          </div>
          <div class="ml-4 flex-1">
            <h3
              class="text-base font-bold text-green-800 font-display"
            >
              {{ giftReceived ? t('payment.giftTitle') : t('payment.successTitle') }}
            </h3>
            <p class="text-sm text-green-700 mt-1">
              {{ successMessage }}
            </p>
            <AccessLink v-if="accessPaymentId" :payment-id="accessPaymentId" class="mt-3" />
            <button
              v-if="restoredDraft && formData.name.trim() && !previewUnlocked && !previewState"
              type="button"
              class="btn-festive mt-3 min-h-11 px-5 text-base"
              @click="continueAfterPayment"
            >
              {{ t('payment.successNext') }}
            </button>
          </div>
          <button
            type="button"
            :aria-label="t('payment.dismiss')"
            @click="dismissPaymentStatus"
            class="ml-3 text-green-500 hover:text-green-700 transition-colors"
          >
            <svg
              class="w-5 h-5"
              fill="currentColor"
              viewBox="0 0 20 20"
            >
              <path
                fill-rule="evenodd"
                d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                clip-rule="evenodd"
              />
            </svg>
          </button>
        </div>
      </div>

      <!-- Pending, Failed and Cancelled Notification -->
      <div
        v-else
        class="bg-gradient-to-r from-amber-50 to-yellow-50 border-3 border-amber-500 rounded-2xl p-5 shadow-2xl"
      >
        <div class="flex items-start">
          <div
            class="flex-shrink-0 w-10 h-10 bg-amber-500 rounded-full flex items-center justify-center"
          >
            <svg
              class="w-6 h-6 text-white"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                stroke-width="2"
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
              />
            </svg>
          </div>
          <div class="ml-4 flex-1">
            <h3
              class="text-base font-bold text-amber-800 font-display"
            >
              {{ t(`payment.${paymentStatus}Title`) }}
            </h3>
            <p class="text-sm text-amber-700 mt-1">
              {{ t(`payment.${paymentStatus}Message`) }}
            </p>
          </div>
          <button
            type="button"
            :aria-label="t('payment.dismiss')"
            @click="dismissPaymentStatus"
            class="ml-3 text-amber-500 hover:text-amber-700 transition-colors"
          >
            <svg
              class="w-5 h-5"
              fill="currentColor"
              viewBox="0 0 20 20"
            >
              <path
                fill-rule="evenodd"
                d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                clip-rule="evenodd"
              />
            </svg>
          </button>
        </div>
      </div>
    </div>

    <main>
    <!-- Hero -->
    <section aria-labelledby="hero-title" class="relative z-10 bg-[#3d0716] text-[#fbf1dc]">
      <div class="mx-auto max-w-[1240px] px-4 sm:px-6 pt-4 pb-16 md:pt-2 md:pb-10 flex flex-wrap lg:flex-nowrap items-center gap-10 lg:gap-12">
        <div class="flex-[1_1_520px] lg:flex-[1_1_0%] min-w-0 flex flex-col gap-6 lg:gap-5">
          <p v-if="countdown" class="countdown self-start">
            <span class="countdown-days"><span class="countdown-gift" aria-hidden="true">🎁</span>{{ countdownText }}</span>
            <span v-if="countdown.hurry" class="block text-[#f7e6c0] font-normal">{{ t('countdown.hint') }}</span>
          </p>
          <h1
            id="hero-title"
            class="font-display font-bold text-[clamp(1.75rem,9.5vw,2.25rem)] sm:text-5xl lg:text-[clamp(2.5rem,3.6vw,3.25rem)] leading-[1.08] tracking-[-0.01em] text-balance"
          >
            <span class="block">{{ t('hero.question') }}</span>{{ ' ' }}<span class="block mt-3 lg:mt-2 text-[#f4cd60]">{{ t('hero.answer') }}</span>
          </h1>

          <p class="text-lg md:text-xl leading-normal text-[#f7e6c0] max-w-[32em] text-pretty">
            {{ t('hero.subtitle') }}
          </p>

          <div class="flex flex-col sm:flex-row sm:flex-wrap gap-3">
            <button
              type="button"
              class="hero-action min-h-14 px-8 bg-[#f4cd60] text-[#3d0716] font-display text-xl hover:bg-[#ffe08a]"
              @click="startFromHero"
            >
              {{ t('hero.cta') }}
            </button>
            <button
              type="button"
              class="hero-action min-h-14 px-6 border-2 border-[#d4a853] text-[#f4cd60] text-lg hover:bg-[#d4a853]/15"
              @click="scrollToFaq"
            >
              {{ t('hero.moreInfo') }}
            </button>
          </div>

          <!-- Real poem count (design A, 28 Nov 2026). Below both buttons, also on phones. -->
          <PoemCounter />
        </div>

        <figure class="flex-[1_1_400px] lg:flex-none min-w-0 max-w-[300px] sm:max-w-[500px] lg:max-w-none mx-auto flex flex-col gap-3 lg:gap-2">
          <img
            :key="heroPhoto.src"
            :src="heroPhoto.src"
            :srcset="heroPhoto.srcset"
            sizes="(min-width: 640px) 500px, 300px"
            width="800"
            height="1000"
            fetchpriority="high"
            :alt="hasOwnPhoto(heroStyle) ? t(`hero.photoAlts.${heroStyle}`) : t('hero.photoAlt')"
            :class="{ 'photo-swap': hasOwnPhoto(heroStyle) }"
            class="block w-full h-auto lg:w-auto lg:h-[clamp(360px,calc(100svh-300px),520px)] aspect-[4/5] object-cover rounded-[260px_260px_24px_24px] border-4 border-[#d4a853] bg-[#5c0f26]"
          />
          <figcaption class="text-center text-[0.9375rem] text-[#f7e6c0]">
            {{ t('hero.photoCaption') }}
          </figcaption>
        </figure>
      </div>
    </section>

    <!-- Form and poem -->
    <section
      id="poem-form"
      aria-labelledby="form-title"
      class="relative z-10 bg-[#fbf3e2] text-[#3d0716] pt-12 pb-16 md:pt-10 md:pb-20"
    >
      <div class="mx-auto max-w-[1240px] px-4 sm:px-6 flex flex-col gap-9">
        <OutageNotice />
        <h2
          id="form-title"
          class="font-display font-bold text-[1.75rem] md:text-[2.5rem] leading-tight text-[#8b1538]"
        >
          {{ t('form.title') }}
        </h2>

        <div class="flex flex-wrap items-start gap-10">
          <form
            novalidate
            class="flex-[1_1_560px] min-w-0 flex flex-col gap-7"
            @submit.prevent="handleSubmit"
            @input="onFormActivity"
            @change="onFormActivity"
          >
            <!-- Step 1: who -->
            <fieldset class="form-step">
              <legend class="form-step-legend">
                <span class="step-number" aria-hidden="true">1</span>
                <span>{{ t('form.steps.who') }}</span>
              </legend>

              <div class="flex flex-wrap gap-4">
                <div class="flex-[1_1_200px] min-w-0">
                  <label for="poem-name" class="field-label">
                    {{ t('form.name.label') }}<span class="ms-1.5 text-sm font-semibold text-[#8b1538]">({{ t('form.name.requiredMark') }})</span>
                  </label>
                  <UInput
                    id="poem-name"
                    :maxlength="POEM_INPUT_LIMITS.name"
                    v-model="formData.name"
                    required
                    autocomplete="off"
                    :aria-invalid="showNameError || undefined"
                    :aria-describedby="showNameError ? 'poem-name-error' : undefined"
                    :placeholder="t('form.name.placeholder')"
                    size="xl"
                    :disabled="isLoading"
                    class="w-full input-festive"
                    :ui="inputUi"
                  />
                  <p
                    v-if="showNameError"
                    id="poem-name-error"
                    class="mt-1.5 flex items-center gap-1.5 text-sm font-bold text-[#8b1538]"
                  >
                    <UIcon name="i-heroicons-exclamation-circle" class="size-4 shrink-0" aria-hidden="true" />
                    {{ t('form.name.required') }}
                  </p>
                </div>

                <div class="flex-[1_1_200px] min-w-0">
                  <label for="poem-present" class="field-label">
                    {{ t('form.present.label') }}
                  </label>
                  <UInput
                    id="poem-present"
                    :maxlength="POEM_INPUT_LIMITS.present"
                    v-model="formData.present"
                    autocomplete="off"
                    :placeholder="t('form.present.placeholder')"
                    size="xl"
                    :disabled="isLoading"
                    class="w-full input-festive"
                    :ui="inputUi"
                  />
                </div>
              </div>

              <div
                role="radiogroup"
                :aria-label="t('form.revealPresent.label')"
                class="flex flex-wrap gap-x-7 gap-y-1"
              >
                <label
                  v-for="option in revealPresentOptions"
                  :key="String(option.value)"
                  class="radio-plain"
                >
                  <input
                    v-model="formData.revealPresent"
                    type="radio"
                    name="poem-reveal"
                    :value="option.value"
                    :disabled="isLoading"
                  />
                  {{ option.label }}
                </label>
              </div>
            </fieldset>

            <!-- Step 2: what makes them special -->
            <fieldset class="form-step">
              <legend class="form-step-legend">
                <span class="step-number" aria-hidden="true">2</span>
                <span>{{ t('form.steps.special') }}</span>
              </legend>

              <div>
                <label for="poem-facts" class="field-label">
                  {{ t('form.funFacts.label') }}
                </label>
                <UTextarea
                  id="poem-facts"
                  :maxlength="POEM_INPUT_LIMITS.funFacts"
                  v-model="formData.funFacts"
                  aria-describedby="poem-facts-help"
                  :placeholder="t('form.funFacts.placeholder')"
                  :rows="7"
                  size="xl"
                  :disabled="isLoading"
                  class="w-full input-festive"
                  :ui="inputUi"
                />
                <p id="poem-facts-help" class="text-sm text-[#5c0f26] mt-1.5">
                  {{ t('form.funFacts.help') }}
                </p>
              </div>
            </fieldset>

            <!-- Step 3: how it should sound -->
            <fieldset class="form-step">
              <legend class="form-step-legend">
                <span class="step-number" aria-hidden="true">3</span>
                <span>{{ t('form.steps.tone') }}</span>
              </legend>

              <fieldset>
                <legend class="field-label">
                  <span class="flex items-center gap-3">
                    <img
                      :key="formData.style"
                      :src="sintStyleAvatar(formData.style)"
                      width="44"
                      height="44"
                      loading="lazy"
                      alt=""
                      class="w-11 h-11 rounded-full object-cover ring-2 ring-[#d4a853]"
                    />
                    {{ t('form.style.label') }}
                  </span>
                </legend>
                <div class="style-choices grid grid-cols-3 gap-2">
                  <label
                    v-for="option in styleOptions"
                    :key="option.value"
                    class="choice"
                  >
                    <input
                      v-model="formData.style"
                      type="radio"
                      name="poem-style"
                      autocomplete="off"
                      :value="option.value"
                      :disabled="isLoading"
                    />
                    <span>
                      <span v-if="splitEmoji(option.label).icon" aria-hidden="true">{{ splitEmoji(option.label).icon }}</span>
                      {{ splitEmoji(option.label).text }}
                    </span>
                  </label>
                </div>
              </fieldset>

              <div class="flex flex-wrap gap-5">
                <fieldset class="flex-[1_1_260px] min-w-0">
                  <legend class="field-label">{{ t('form.rhymeScheme.label') }}</legend>
                  <div class="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    <label
                      v-for="option in rhymeSchemeOptions"
                      :key="option.value"
                      class="choice"
                    >
                      <input
                        v-model="formData.rhymeScheme"
                        type="radio"
                        name="poem-rhyme"
                        :value="option.value"
                        :disabled="isLoading"
                      />
                      <span>{{ option.label }}</span>
                    </label>
                  </div>
                </fieldset>

                <fieldset class="flex-[1_1_200px] min-w-0">
                  <legend class="field-label">{{ t('form.language.label') }}</legend>
                  <div class="grid grid-cols-2 gap-1.5">
                    <label
                      v-for="option in languageOptions"
                      :key="option.value"
                      class="choice"
                    >
                      <input
                        v-model="formData.language"
                        type="radio"
                        name="poem-language"
                        :value="option.value"
                        :disabled="isLoading"
                      />
                      <span class="whitespace-nowrap">
                        <span v-if="splitEmoji(option.label).icon" aria-hidden="true">{{ splitEmoji(option.label).icon }}</span>
                        {{ splitEmoji(option.label).text }}
                      </span>
                    </label>
                  </div>
                </fieldset>
              </div>

              <div>
                <label for="poem-lines" class="field-label">
                  {{ t('form.lines.label') }}:
                  <span class="tabular-nums">{{ formData.lines }}</span>
                </label>
                <div class="relative pt-1">
                  <input
                    id="poem-lines"
                    v-model.number="formData.lines"
                    type="range"
                    :min="sliderMin"
                    :max="POEM_LINES.max"
                    :step="POEM_LINES.step"
                    class="slider-festive w-full"
                    :disabled="isLoading || isLimerick"
                    :aria-describedby="isLimerick ? 'poem-lines-limerick' : undefined"
                  />
                  <div
                    class="flex justify-between text-sm font-bold text-[#5c0f26] mt-2"
                    :class="{ 'opacity-50': isLimerick }"
                  >
                    <span>{{ POEM_LINES.min }} {{ t('form.lines.min') }}</span>
                    <span>{{ POEM_LINES.max }} {{ t('form.lines.max') }}</span>
                  </div>
                </div>
                <p v-if="isLimerick" id="poem-lines-limerick" class="text-sm text-[#5c0f26] mt-2">
                  {{ t('form.lines.limerickNote') }}
                </p>
              </div>

              <!-- "Lieve Patrick," above the poem and "Van Sint & Piet" below it -->
              <div>
                <label class="greeting-switch">
                  <input
                    id="poem-greeting"
                    v-model="formData.greeting"
                    type="checkbox"
                    role="switch"
                    aria-describedby="poem-greeting-help"
                    :disabled="isLoading"
                  />
                  <span class="greeting-track" aria-hidden="true"></span>
                  <span class="font-bold text-[0.9375rem] text-[#8b1538]">{{ t('form.greeting.label') }}</span>
                </label>
                <p id="poem-greeting-help" class="text-sm text-[#5c0f26] mt-1.5">
                  <template v-if="formData.greeting">
                    <span v-if="greetingPreview.greeting" class="font-text italic text-base">{{ greetingPreview.greeting }} … {{ greetingPreview.signature }}</span>
                    <span v-else class="font-text italic text-base">… {{ greetingPreview.signature }}</span>
                    <br>
                    {{ greetingPreview.greeting ? t('form.greeting.help') : t('form.greeting.noName') }}
                  </template>
                  <template v-else>{{ t('form.greeting.off') }}</template>
                </p>
              </div>

              <!-- Optional details -->
              <details class="form-more">
                <summary>{{ t('form.more') }}</summary>
                <div class="space-y-5 pt-4">
                  <div>
                    <label for="poem-written-by" class="field-label">
                      {{ t('form.writtenBy.label') }}
                    </label>
                    <UInput
                      id="poem-written-by"
                      :maxlength="POEM_INPUT_LIMITS.writtenBy"
                      v-model="formData.writtenBy"
                      aria-describedby="poem-written-by-help"
                      :placeholder="t('form.writtenBy.placeholder')"
                      size="xl"
                      :disabled="isLoading"
                      class="w-full input-festive"
                      :ui="inputUi"
                    />
                    <p id="poem-written-by-help" class="text-sm text-[#5c0f26] mt-1.5">
                      {{ t('form.writtenBy.help') }}
                    </p>
                  </div>

                  <div>
                    <label for="poem-audience" class="field-label">
                      {{ t('form.writtenForAudience.label') }}
                    </label>
                    <UInput
                      id="poem-audience"
                      :maxlength="POEM_INPUT_LIMITS.writtenForAudience"
                      v-model="formData.writtenForAudience"
                      aria-describedby="poem-audience-help"
                      :placeholder="t('form.writtenForAudience.placeholder')"
                      size="xl"
                      :disabled="isLoading"
                      class="w-full input-festive"
                      :ui="inputUi"
                    />
                    <p id="poem-audience-help" class="text-sm text-[#5c0f26] mt-1.5">
                      {{ t('form.writtenForAudience.help') }}
                    </p>
                  </div>
                </div>
              </details>
            </fieldset>

            <p
              v-if="showNameHint"
              id="poem-name-hint"
              class="-mb-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.9375rem] font-bold text-[#8b1538]"
            >
              <UIcon name="i-heroicons-exclamation-circle" class="size-5 shrink-0" aria-hidden="true" />
              <span>{{ t('form.name.hint') }}</span>
              <button
                type="button"
                class="underline underline-offset-2 hover:text-[#3d0716] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8b1538] rounded-sm"
                @click="goToNameField"
              >
                {{ t('form.name.hintAction') }}
              </button>
            </p>
            <div class="flex flex-wrap items-center gap-4">
              <button
                type="submit"
                :aria-describedby="showNameHint ? 'poem-name-hint' : undefined"
                :disabled="isLoading || previewWriting"
                class="btn-festive flex-[1_1_280px] min-h-[3.625rem] px-6 text-[1.375rem] disabled:opacity-70 disabled:cursor-wait"
              >
                <span v-if="isLoading || previewWriting" class="flex items-center justify-center gap-3">
                  <svg class="animate-spin h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
                    <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" fill="none" />
                    <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  {{ t('form.submit.generating') }}
                </span>
                <span v-else>{{ t('form.submit.generate') }}</span>
              </button>
              <p class="flex-[1_1_220px] text-[0.9375rem] text-[#5c0f26]">
                <template v-if="mounted && isPaid">{{ accessHint }}</template>
                <template v-else-if="mounted && paymentsUnavailable">{{ t('payment.unavailable.hint') }}</template>
                <template v-else>{{ t('payment.remainingPoems', { count: shownFreePoems }) }}.</template>
                {{ t('form.submit.time') }}
              </p>
            </div>
            <AccessLink v-if="mounted && isPaid && accessPaymentId && paymentStatus !== 'success'" :payment-id="accessPaymentId" class="mt-4" />
          </form>

          <!-- The poem, as a letter -->
          <section
            ref="poemSectionRef"
            aria-labelledby="poem-title"
            class="flex-[1_1_400px] min-w-0 flex flex-col gap-4 scroll-mt-4"
          >
            <p class="sr-only" role="status">{{ poemAnnouncement }}</p>

            <div class="poem-letter">
              <div class="wax-seal" aria-hidden="true">S</div>

              <!-- Rate limit: the upgrade offer -->
              <div
                v-if="isRateLimitError"
                class="flex flex-col items-center text-center py-6"
              >
                <img
                  src="/sint-352.webp"
                  width="176"
                  height="176"
                  loading="lazy"
                  alt=""
                  class="w-36 h-36 rounded-full object-cover ring-4 ring-[#f4cd60] mb-6"
                />
                <template v-if="paymentsUnavailable">
                  <h3 id="poem-title" class="text-2xl font-bold text-[#8b1538] mb-3 font-display">
                    {{ t('payment.unavailable.limitTitle') }}
                  </h3>
                  <p class="text-[#5c0f26] max-w-md font-medium">
                    {{ t('payment.unavailable.limitMessage') }}
                  </p>
                </template>
                <template v-else>
                  <h3 id="poem-title" class="text-2xl font-bold text-[#8b1538] mb-3 font-display">
                    {{ rateLimitReason === 'credits' ? t('payment.creditsUsedTitle', { count: boughtPoems }) : rateLimitReason === 'rewrite' ? t('payment.rewriteUsedTitle') : t('payment.limitReached') }}
                  </h3>
                  <p class="text-[#5c0f26] mb-8 max-w-md font-medium">
                    {{ rateLimitReason === 'credits' ? t('payment.creditsUsedMessage') : rateLimitReason === 'rewrite' ? t('payment.rewriteUsedMessage') : `${t('payment.limitReason')} ${t('payment.description', { gezinPrice: gezinPriceText(locale, salesLeft), fromPrice })}` }}
                  </p>
                  <button
                    type="button"
                    class="btn-festive px-8 py-4 text-lg"
                    @click="openPaymentModal(rateLimitReason === 'credits' ? 'credits' : rateLimitReason === 'rewrite' ? 'rewrite' : 'limit')"
                  >
                    {{ t('payment.unlimitedAccess') }}
                  </button>
                  <button v-if="rateLimitReason !== 'credits'" type="button" class="restore-offer mt-3" @click="openRestore('limit')">
                    {{ t('restore.offer') }}
                  </button>
                </template>
              </div>

              <template v-else>
                <p
                  v-if="!poem && !isLoading && !error && !showingPreview && !previewError"
                  class="text-[0.8125rem] font-bold tracking-[0.06em] uppercase text-[#8b1538]"
                >
                  {{ t('poem.sample') }}
                </p>
                <div class="flex items-start justify-between gap-3">
                  <h3
                    id="poem-title"
                    class="font-display font-bold text-[1.75rem] leading-tight text-[#8b1538] break-words min-w-0"
                  >
                    {{ poem || isLoading || error || showingPreview || previewError ? poemTitle : t('poem.sampleTitle') }}
                  </h3>
                  <button
                    v-if="poem && !isLoading && !error && !editing"
                    ref="editButtonRef"
                    type="button"
                    class="edit-button"
                    @click="startEdit"
                  >
                    <UIcon name="i-heroicons-pencil-square" class="size-[1.125rem]" aria-hidden="true" />
                    {{ t('poem.edit.open') }}
                  </button>
                </div>

                <!-- Writing -->
                <div v-if="(isLoading && !poem) || previewWriting" class="flex flex-col items-center justify-center gap-3 py-6">
                  <PoemWritingAnimation :kind="previewWriting ? 'preview' : writingRewrite ? 'rewrite' : 'new'" />
                  <p v-if="retrying" class="m-0 text-center text-[0.9375rem] font-bold text-[#5c0f26]" role="status">
                    {{ t('poem.retrying') }}
                  </p>
                </div>

                <!-- Opening the poem that was written before payment -->
                <p v-else-if="previewUnlocking" class="m-0 py-6 text-center font-bold text-[#5c0f26]" role="status">
                  {{ t('poem.preview.opening') }}
                </p>

                <!-- Written before payment: the start, and the shape of the rest -->
                <div v-else-if="showingPreview && previewState" class="poem-preview">
                  <pre class="poem-text has-dropcap noselect"><span v-for="(line, index) in previewState.shown" :key="index" class="poem-line">{{ line }}</span></pre>
                  <div class="preview-rest" aria-hidden="true">
                    <span
                      v-for="(length, index) in previewState.hidden"
                      :key="index"
                      class="preview-bar"
                      :class="{ 'preview-gap': !length }"
                      :style="length ? { width: `${Math.min(100, Math.max(30, length * 2.2))}%` } : undefined"
                    />
                  </div>
                  <div class="preview-offer">
                    <p class="sr-only">{{ t('poem.preview.hidden', { count: previewState.hidden.filter(Boolean).length }) }}</p>
                    <p class="m-0 font-display font-bold text-xl text-[#8b1538]">{{ t('poem.preview.title') }}</p>
                    <p class="m-0 text-[#5c0f26]">{{ t('poem.preview.text') }}</p>
                    <button type="button" class="btn-festive px-6 min-h-12 text-lg" @click="openPaymentModal('preview')">
                      {{ t('poem.preview.button') }}
                    </button>
                    <p class="preview-price m-0 text-sm text-[#5c0f26]">{{ t('poem.preview.price', { fromPrice }) }} {{ t('poem.preview.keep') }}</p>
                    <p v-if="gezinSale" class="m-0 font-bold text-[#8b1538]">{{ t('payment.sale.previewLine', salePrices) }}<template v-if="gezinSaleLeft">{{ ' ' }}{{ t('payment.sale.leftLine', gezinSaleLeft) }}</template></p>
                    <button type="button" class="restore-offer" @click="openRestore('preview')">
                      {{ t('restore.offer') }}
                    </button>
                  </div>
                </div>

                <UAlert
                  v-else-if="previewError && !poem"
                  color="warning"
                  variant="subtle"
                  :description="previewError"
                  icon="i-heroicons-exclamation-triangle"
                  class="border-2 border-amber-300 bg-amber-50/80 rounded-xl"
                />

                <!-- Error -->
                <UAlert
                  v-else-if="error"
                  color="error"
                  variant="subtle"
                  :title="t('poem.error')"
                  :description="error"
                  icon="i-heroicons-exclamation-triangle"
                  class="border-2 border-red-300 bg-red-50/80 rounded-xl"
                />

                <!-- Editing the poem, in place and in the same font -->
                <div v-else-if="poem && editing" class="poem-edit">
                  <label for="poem-edit-text" class="sr-only">{{ t('poem.edit.label') }}</label>
                  <textarea
                    id="poem-edit-text"
                    ref="editRef"
                    v-model="editText"
                    class="poem-text poem-edit-text"
                    :rows="editRows"
                    :maxlength="POEM_INPUT_LIMITS.previousPoem"
                    :aria-invalid="editError ? 'true' : undefined"
                    :aria-describedby="editError ? 'poem-edit-hint poem-edit-error' : 'poem-edit-hint'"
                  />
                  <p id="poem-edit-hint" class="m-0 text-sm text-[#5c0f26]">{{ t('poem.edit.hint') }}</p>
                  <p v-if="editError" id="poem-edit-error" class="m-0 text-sm font-bold text-[#8b1538]">{{ editError }}</p>
                  <div class="flex flex-wrap items-center justify-end gap-2">
                    <button
                      v-if="originalPoem && editText.trim() !== originalPoem.trim()"
                      type="button"
                      class="hint-toggle me-auto"
                      @click="revertEdit"
                    >
                      <UIcon name="i-heroicons-arrow-uturn-left" class="size-[1.125rem]" aria-hidden="true" />
                      {{ t('poem.edit.revert') }}
                    </button>
                    <button type="button" class="poem-action justify-center" @click="cancelEdit">
                      {{ t('poem.edit.cancel') }}
                    </button>
                    <button
                      type="button"
                      class="poem-action poem-action-main px-6"
                      :disabled="editSaving"
                      @click="saveEdit"
                    >
                      {{ editSaving ? t('poem.edit.saving') : t('poem.edit.done') }}
                    </button>
                  </div>
                </div>

                <!-- The poem -->
                <pre
                  v-else-if="poem"
                  class="poem-text has-dropcap noselect"
                  :aria-busy="isLoading || undefined"
                ><span v-for="(line, index) in poemLines" :key="index" class="poem-line" :class="{ 'poem-signature': isPoemSignature(index) }">{{ line }}<span v-if="isLoading && index === poemLines.length - 1" class="stream-caret" aria-hidden="true"></span></span></pre>

                <!-- Example -->
                <template v-else>
                  <p class="poem-text has-dropcap">{{ t('poem.sampleText') }}</p>
                  <p v-if="formData.greeting" class="font-text italic text-[1.0625rem] text-[#5c0f26] text-end">
                    {{ t('poem.sampleSignature') }}
                  </p>
                </template>
              </template>
            </div>

            <!-- 👍/👎 for the poem on screen (analytics only). The status line
                 stays in the page, so its thanks is announced. -->
            <p role="status" class="sr-only">{{ editStatus }}</p>
            <p v-if="editNoLink && poem && !isLoading && !editing" class="m-0 text-sm text-center text-[#5c0f26]">
              {{ t('poem.edit.noLink') }}
            </p>
            <div v-if="poem && !isLoading && !error && !isRateLimitError && !editing && !askRatingAfterCopy" class="poem-rating">
              <template v-if="!poemRating">
                <span id="poem-rating-question">{{ t('poem.rating.question') }}</span>
                <span role="group" aria-labelledby="poem-rating-question" class="flex gap-2">
                  <button type="button" class="rating-button" :aria-label="t('poem.rating.up')" @click="ratePoem('up')">
                    <UIcon name="i-heroicons-hand-thumb-up" class="size-5" aria-hidden="true" />
                  </button>
                  <button type="button" class="rating-button" :aria-label="t('poem.rating.down')" @click="ratePoem('down')">
                    <UIcon name="i-heroicons-hand-thumb-down" class="size-5" aria-hidden="true" />
                  </button>
                </span>
              </template>
              <p role="status" class="m-0 text-center">
                <template v-if="poemRating === 'up'">{{ t('poem.rating.thanksUp') }}</template>
                <template v-else-if="poemRating === 'down'">
                  {{ lastRequest ? t('poem.rating.thanksDown') : t('poem.rating.thanksDownNoRewrite') }}
                </template>
              </p>
            </div>

            <!-- Actions: only for a poem on screen, invisible while writing. -->
            <div
              v-if="poem && !isRateLimitError && !error && !editing"
              class="grid grid-cols-[repeat(auto-fill,minmax(12.5rem,1fr))] gap-2"
              :class="{ invisible: isLoading }"
            >
              <!-- Copy is the main action: used 5 times as often as the PDF (Nov 2026). -->
              <div class="col-span-full grid gap-2">
                <button
                  type="button"
                  class="poem-action poem-action-copy"
                  :aria-haspopup="copyLocked ? 'dialog' : undefined"
                  @click="copyToClipboard"
                >
                  <UIcon :name="copyLocked ? 'i-heroicons-lock-closed' : 'i-heroicons-clipboard-document'" class="size-5" aria-hidden="true" />
                  {{ copySuccess ? t('poem.copied') : t('poem.copy') }}
                </button>
                <p v-if="copyLocked" class="copy-gate-note">{{ t('poem.copyGate.note', { price: fromPrice }) }}</p>
                <div v-if="askRatingAfterCopy" class="poem-rating poem-rating-after-copy">
                  <template v-if="!poemRating">
                    <span id="poem-rating-copy-question">{{ t('poem.rating.afterCopy') }}</span>
                    <span role="group" aria-labelledby="poem-rating-copy-question" class="flex gap-2">
                      <button type="button" class="rating-button" :aria-label="t('poem.rating.up')" @click="ratePoem('up')">
                        <UIcon name="i-heroicons-hand-thumb-up" class="size-5" aria-hidden="true" />
                      </button>
                      <button type="button" class="rating-button" :aria-label="t('poem.rating.down')" @click="ratePoem('down')">
                        <UIcon name="i-heroicons-hand-thumb-down" class="size-5" aria-hidden="true" />
                      </button>
                    </span>
                  </template>
                  <p role="status" class="m-0 text-center">
                    <template v-if="poemRating === 'up'">{{ t('poem.rating.thanksUp') }}</template>
                    <template v-else-if="poemRating === 'down'">
                      {{ lastRequest ? t('poem.rating.thanksDown') : t('poem.rating.thanksDownNoRewrite') }}
                    </template>
                  </p>
                </div>
                <p v-if="surveyOffer" class="survey-offer">
                  <a href="/vragen" target="_blank" rel="noopener" class="survey-offer-link" @click="closeSurveyOffer('opened')">
                    {{ t('poem.survey.offer') }} →
                  </a>
                  <button type="button" class="survey-offer-dismiss" @click="closeSurveyOffer('dismissed')">
                    {{ t('poem.survey.dismiss') }}
                  </button>
                </p>
              </div>
              <!-- Order: copy, share, rewrite, then the offer. The Sinterklaasprijs card sat between copy and share
                   and got 4 clicks in 478 shows (5 Dec 2026); sharing is what brings new readers. -->
              <button
                v-if="shareUrl"
                type="button"
                class="poem-action"
                @click="copyShareLink"
              >
                <UIcon name="i-heroicons-link" class="size-[1.125rem]" aria-hidden="true" />
                {{ linkCopied ? t('poem.linkCopied') : t('poem.copyLink') }}
              </button>
              <button
                type="button"
                class="poem-action"
                aria-haspopup="dialog"
                @click="openPdfDialog"
              >
                <UIcon :name="copyLocked ? 'i-heroicons-lock-closed' : 'i-heroicons-arrow-down-tray'" class="size-[1.125rem]" aria-hidden="true" />
                {{ t('poem.savePdf') }}
              </button>
              <button
                v-if="canNativeShare"
                type="button"
                class="poem-action"
                @click="shareNative"
              >
                <UIcon name="i-heroicons-arrow-up-on-square" class="size-[1.125rem]" aria-hidden="true" />
                {{ shareRetry ? t('poem.shareAgain') : t('poem.share') }}
              </button>
              <template v-else>
              <button
                type="button"
                class="poem-action"
                @click="shareViaWhatsApp"
              >
                <svg class="size-[1.125rem] shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
                </svg>
                {{ t('poem.shareWhatsApp') }}
              </button>
              <button
                type="button"
                class="poem-action"
                @click="shareViaEmail"
              >
                <UIcon name="i-heroicons-envelope" class="size-[1.125rem]" aria-hidden="true" />
                {{ t('poem.shareEmail') }}
              </button>
              <button
                type="button"
                class="poem-action"
                @click="shareViaFacebook"
              >
                <svg class="size-[1.125rem] shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                </svg>
                {{ t('poem.shareFacebook') }}
              </button>
              </template>
              <div v-if="lastRequest" class="col-span-full grid gap-2">
                <!-- The wish for the rewrite: above the button that sends it. -->
                <div v-if="hintOpen" class="rewrite-hint">
                  <div class="flex items-center justify-between gap-2">
                    <label for="rewrite-hint-input" class="font-bold text-[#5c0f26]">{{ t('poem.hint.label') }}</label>
                    <button type="button" class="hint-close" :aria-label="t('poem.hint.close')" @click="closeHint">
                      <UIcon name="i-heroicons-x-mark" class="size-5" aria-hidden="true" />
                    </button>
                  </div>
                  <input
                    id="rewrite-hint-input"
                    ref="hintInputRef"
                    v-model="rewriteHint"
                    type="text"
                    class="hint-input"
                    autocomplete="off"
                    enterkeyhint="send"
                    :maxlength="POEM_INPUT_LIMITS.rewriteHint"
                    :placeholder="t('poem.hint.placeholder')"
                    @keydown.enter.prevent="regeneratePoem"
                  >
                  <p v-if="freeRewriteOffered" class="m-0 text-sm text-[#5c0f26]">{{ t('poem.hint.free') }}</p>
                  <div role="group" :aria-label="t('poem.hint.suggestions')" class="flex flex-wrap gap-2">
                    <button
                      v-for="chip in (t('poem.hint.chips') as string[])"
                      :key="chip"
                      type="button"
                      class="hint-chip"
                      :aria-pressed="hasChip(chip)"
                      @click="toggleChip(chip)"
                    >
                      {{ chip }}
                    </button>
                  </div>
                </div>
                <button
                  type="button"
                  class="poem-action poem-action-main"
                  @click="regeneratePoem"
                >
                  <UIcon name="i-heroicons-arrow-path" class="size-5" aria-hidden="true" />
                  {{ rewriteHint.trim() ? t('poem.regenerateWithHint') : freeRewriteOffered ? t('poem.regenerateFree') : t('poem.regenerate') }}
                </button>
                <button
                  v-if="!hintOpen"
                  type="button"
                  class="hint-toggle"
                  aria-expanded="false"
                  @click="openHint"
                >
                  <UIcon name="i-heroicons-pencil-square" class="size-[1.125rem]" aria-hidden="true" />
                  {{ t('poem.hint.open') }}
                </button>
              </div>
              <div v-if="saleOffer && gezinSale" class="sale-offer col-span-full">
                <p class="sale-offer-title">{{ t('payment.sale.offerTitle') }}</p>
                <p class="m-0">{{ t('payment.sale.offerText', salePrices) }}</p>
                <template v-if="gezinSaleLeft">
                  <p class="sale-offer-left">{{ t('payment.sale.leftLine', gezinSaleLeft) }}</p>
                  <SaleMeter v-bind="gezinSaleLeft" />
                </template>
                <p class="sale-offer-actions">
                  <button type="button" class="btn-festive px-5 min-h-11" @click="closeSaleOffer('write')">
                    {{ t('payment.sale.offerWrite') }}
                  </button>
                  <button type="button" class="survey-offer-dismiss sale-offer-open" @click="closeSaleOffer('opened')">
                    {{ t('payment.sale.offerButton') }}
                  </button>
                  <button type="button" class="survey-offer-dismiss" @click="closeSaleOffer('dismissed')">
                    {{ t('payment.sale.offerDismiss') }}
                  </button>
                </p>
              </div>
              <button
                type="button"
                v-if="!(saleOffer && gezinSale)"
                class="poem-action col-span-full"
                @click="startNewPoem"
              >
                <UIcon name="i-heroicons-plus" class="size-[1.125rem]" aria-hidden="true" />
                {{ t('poem.newPoem') }}
              </button>
            </div>

            <!-- Surprise ideas for the poem from the form. Gezin and Hele
                 familie ask for them; others get one idea and the shape of the
                 other two. -->
            <div
              v-if="!isLoading && !error && !isRateLimitError && !editing && !showingPreview && (showSurpriseIdeas || shownTeaser || (poem && lastRequest))"
              ref="surpriseRef"
              class="surprise"
            >
              <section v-if="showSurpriseIdeas" aria-labelledby="surprise-title" class="surprise-ideas">
                <h4 id="surprise-title" class="font-display font-bold text-xl text-[#8b1538]">
                  {{ t('poem.surprise.title', { name: surpriseRecipient || displayedRecipient }) }}
                </h4>
                <ol class="surprise-list">
                  <li v-for="idea in surpriseIdeas" :key="idea.title" class="surprise-idea">
                    <p class="font-bold text-[#3d0716]">{{ idea.title }}</p>
                    <p class="text-[0.9375rem] text-[#3b2a1f]">{{ idea.steps }}</p>
                    <p class="text-sm text-[#5c4a3d]"><strong>{{ t('poem.surprise.materials') }}:</strong> {{ idea.materials }}</p>
                  </li>
                </ol>
              </section>

              <!-- Written before payment: the first idea, and the shape of the others -->
              <section v-else-if="shownTeaser" aria-labelledby="surprise-teaser-title" class="surprise-ideas">
                <h4 id="surprise-teaser-title" class="font-display font-bold text-xl text-[#8b1538]">
                  {{ t('poem.surprise.teaserTitle', { name: shownTeaser.recipient }) }}
                </h4>
                <p class="mt-1 text-sm text-[#5c4a3d]">{{ t('poem.surprise.teaserIntro') }}</p>
                <ol class="surprise-list">
                  <li class="surprise-idea">
                    <p class="font-bold text-[#3d0716]">{{ shownTeaser.idea.title }}</p>
                    <p class="text-[0.9375rem] text-[#3b2a1f]">{{ shownTeaser.idea.steps }}</p>
                    <p class="text-sm text-[#5c4a3d]"><strong>{{ t('poem.surprise.materials') }}:</strong> {{ shownTeaser.idea.materials }}</p>
                  </li>
                  <li v-for="(shape, index) in shownTeaser.hidden" :key="index" class="surprise-idea surprise-locked" aria-hidden="true">
                    <span class="surprise-locked-label">
                      <UIcon name="i-heroicons-lock-closed" class="size-3.5" aria-hidden="true" />
                      {{ t('poem.surprise.lockedLabel', { number: index + 2 }) }}
                    </span>
                    <span class="surprise-bar surprise-bar-title" :style="{ width: `${Math.min(90, Math.max(30, Math.round(shape.title * 1.6)))}%` }" />
                    <span v-for="(width, line) in lockedBars(shape)" :key="line" class="surprise-bar" :style="{ width: `${width}%` }" />
                  </li>
                </ol>
                <div class="surprise-offer">
                  <p class="sr-only">{{ t('poem.surprise.hidden') }}</p>
                  <button type="button" class="btn-festive px-5 min-h-11" aria-haspopup="dialog" @click="openSurpriseOffer">
                    {{ t('poem.surprise.unlock') }}
                  </button>
                  <p class="m-0 text-sm text-[#5c0f26]">{{ t('poem.surprise.unlockNote', { price: gezinPrice }) }}</p>
                  <p v-if="gezinSale" class="m-0 text-sm font-bold text-[#8b1538]">{{ t('payment.sale.previewLine', salePrices) }}<template v-if="gezinSaleLeft">{{ ' ' }}{{ t('payment.sale.leftLine', gezinSaleLeft) }}</template></p>
                </div>
              </section>

              <p v-else-if="teaserWriting" role="status" class="surprise-wait">
                <UIcon name="i-heroicons-arrow-path" class="size-[1.125rem] motion-safe:animate-spin" aria-hidden="true" />
                {{ t('poem.surprise.teaserLoading') }}
              </p>

              <template v-else-if="poem && lastRequest">
                <button
                  type="button"
                  class="poem-action"
                  :disabled="surpriseLoading"
                  :aria-haspopup="hasFeature('surpriseIdeas') ? undefined : 'dialog'"
                  @click="askSurpriseIdeas"
                >
                  <UIcon
                    :name="surpriseLoading ? 'i-heroicons-arrow-path' : hasFeature('surpriseIdeas') ? 'i-heroicons-gift' : 'i-heroicons-lock-closed'"
                    class="size-[1.125rem]"
                    :class="{ 'motion-safe:animate-spin': surpriseLoading }"
                    aria-hidden="true"
                  />
                  {{ surpriseLoading ? t('poem.surprise.loading') : t('poem.surprise.button') }}
                  <span v-if="!hasFeature('surpriseIdeas')" class="surprise-tag">{{ t('payment.tiers.gezin.name') }}</span>
                </button>
                <p v-if="surpriseError" role="alert" class="text-sm font-medium text-[#8b1538]">
                  {{ t('poem.surprise.error') }}
                </p>
              </template>
            </div>

            <p
              v-if="poem && !isLoading && !error && !isRateLimitError && !isPaid && !paymentsUnavailable && remainingFreePoems === 0 && !showingPreview"
              class="text-sm text-[#5c0f26]"
            >
              {{ t('poem.freeComplete') }}
            </p>
            <p v-if="shareUrl && !isLoading" class="text-sm text-[#5c0f26]">
              {{ t('poem.linkPrivacy') }}
            </p>

            <!-- Earlier poems (on-device history) -->
            <button
              v-if="historyEntries.length"
              type="button"
              class="self-start -ml-1 inline-flex items-center gap-1.5 min-h-11 px-1 text-sm font-bold text-[#8b1538] underline decoration-[#d4a853] underline-offset-4 cursor-pointer"
              @click="showHistory = true"
            >
              <UIcon name="i-heroicons-book-open" class="size-4" aria-hidden="true" />
              {{ t('history.previous') }} ({{ historyEntries.length }})
            </button>
          </section>
        </div>
      </div>
    </section>

    <!-- The PDF designs, each with a different example poem -->
    <PdfShowcase @start="startFromShowcase" />

    <!-- Example poems in every style -->
    <ExamplePoems @start="startFromExamples" />

    <!-- Sinterklaas video message -->
    <section class="container mx-auto px-6 py-12 relative z-10">
      <SinterklaasVideo />
    </section>

    <!-- FAQ Section -->
    <section id="faq-section" class="container mx-auto px-6 py-12 relative z-10">
      <div class="sint-card p-6 md:p-8 max-w-4xl mx-auto relative">
        <!-- Decorative ribbon -->
        <div class="ribbon-decoration ribbon-corner-tl"></div>
        <div class="ribbon-decoration ribbon-corner-br"></div>

        <h2
          class="text-2xl md:text-3xl font-bold text-[#8b1538] mb-8 text-center font-display border-b-2 border-[#d4a853]/30 pb-4 flex items-center justify-center gap-3"
        >
          {{ t('faq.title') }}
        </h2>

        <div class="space-y-4">
          <details
            v-for="(faq, index) in t('faq.questions')"
            :key="index"
            class="group border-2 border-[#a08850] rounded-xl overflow-hidden bg-white/80 hover:border-[#d4a853] transition-colors"
          >
            <summary
              class="flex justify-between items-center cursor-pointer px-6 py-4 hover:bg-[#f4cd60]/10 transition-colors"
            >
              <h3
                class="text-base font-bold text-[#8b1538] pr-4 font-display"
              >
                {{ faq.question }}
              </h3>
              <span
                class="w-8 h-8 flex-shrink-0 flex items-center justify-center bg-[#8b1538] rounded-full text-[#f4cd60] group-open:rotate-180 transition-transform"
              >
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M19 9l-7 7-7-7" />
                </svg>
              </span>
            </summary>
            <div
              class="px-6 py-4 bg-gradient-to-r from-[#f4cd60]/5 to-transparent border-t-2 border-[#a08850]"
            >
              <p class="text-gray-700 leading-relaxed">
                {{ faq.answer }}
              </p>
              <NuxtLink
                v-if="faq.link"
                :to="faq.link.to"
                class="inline-flex items-center min-h-11 mt-2 font-bold text-[#8b1538] underline decoration-[#d4a853] underline-offset-4"
              >{{ faq.link.label }} →</NuxtLink>
            </div>
          </details>
        </div>

        <div class="mt-10 border-t-2 border-[#d4a853]/30 pt-6">
          <h2 class="text-xl md:text-2xl font-bold text-[#8b1538] mb-4 font-display">
            {{ t('tips.title') }}
          </h2>
          <ul class="flex flex-col gap-3">
            <li v-for="post in tipPosts" :key="post.slug">
              <NuxtLink
                :to="`/blog/${post.slug}`"
                class="font-bold text-[#8b1538] underline decoration-[#d4a853] underline-offset-4"
              >{{ post.title }}</NuxtLink>
            </li>
          </ul>
          <NuxtLink
            to="/blog"
            class="inline-flex items-center min-h-11 mt-2 text-[#5c0f26] underline underline-offset-4"
          >{{ t('tips.all') }}</NuxtLink>
        </div>
      </div>
    </section>

    <!-- Footer -->
    </main>

    <footer class="festive-footer mt-12 relative z-10">
      <!-- Decorative top medallion -->
      <div
        class="absolute top-0 left-1/2 transform -translate-x-1/2 -translate-y-1/2"
      >
        <div
          class="w-16 h-16 bg-gradient-to-br from-[#8b1538] to-[#5c0f26] border-4 border-[#d4a853] rounded-full flex items-center justify-center shadow-xl"
        >
          <span class="text-2xl">🎁</span>
        </div>
      </div>

      <div
        class="container mx-auto px-6 py-16 text-center text-[#f4cd60]"
      >
        <!-- Decorative icons -->
        <div
          class="flex justify-center gap-10 mb-8 text-4xl opacity-80"
        >
          <span aria-hidden="true"
            >🌙</span
          >
          <span aria-hidden="true"
            >🐴</span
          >
          <span aria-hidden="true"
            >🥕</span
          >
        </div>

        <!-- Contact button -->
        <nav class="mb-8 flex flex-wrap items-center justify-center gap-3" :aria-label="t('footer.nav')">
          <NuxtLink
            to="/blog"
            class="inline-flex items-center min-h-11 px-4 rounded-md border-2 border-[#d4a853] text-[#f4cd60] font-bold hover:bg-[#d4a853]/15"
          >
            {{ t('footer.blog') }}
          </NuxtLink>
          <NuxtLink
            to="/voorbeelden"
            class="inline-flex items-center min-h-11 px-4 rounded-md border-2 border-[#d4a853] text-[#f4cd60] font-bold hover:bg-[#d4a853]/15"
          >
            {{ t('footer.examples') }}
          </NuxtLink>
          <NuxtLink
            to="/lootjes"
            class="inline-flex items-center min-h-11 px-4 rounded-md border-2 border-[#d4a853] text-[#f4cd60] font-bold hover:bg-[#d4a853]/15"
          >
            {{ t('footer.lootjes') }}
          </NuxtLink>
          <!-- English in its own words, also on the Dutch page: it is the English page. -->
          <NuxtLink
            to="/sinterklaas-poem"
            lang="en"
            class="inline-flex items-center min-h-11 px-4 rounded-md border-2 border-[#d4a853] text-[#f4cd60] font-bold hover:bg-[#d4a853]/15"
          >
            Sinterklaas poem in English
          </NuxtLink>
          <NuxtLink
            to="/ai-assistent"
            class="inline-flex items-center min-h-11 px-4 rounded-md border-2 border-[#d4a853] text-[#f4cd60] font-bold hover:bg-[#d4a853]/15"
          >
            {{ t('footer.assistant') }}
          </NuxtLink>
          <NuxtLink
            to="/privacy"
            class="inline-flex items-center min-h-11 px-4 rounded-md border-2 border-[#d4a853] text-[#f4cd60] font-bold hover:bg-[#d4a853]/15"
          >
            {{ t('footer.privacy') }}
          </NuxtLink>
          <NuxtLink
            to="/voorwaarden"
            class="inline-flex items-center min-h-11 px-4 rounded-md border-2 border-[#d4a853] text-[#f4cd60] font-bold hover:bg-[#d4a853]/15"
          >
            {{ t('footer.terms') }}
          </NuxtLink>
          <NuxtLink
            to="/herstel"
            class="inline-flex items-center min-h-11 px-4 rounded-md border-2 border-[#d4a853] text-[#f4cd60] font-bold hover:bg-[#d4a853]/15"
            @click="track('Restore help', { detail: 'footer' })"
          >
            {{ t('footer.restore') }}
          </NuxtLink>
          <UButton
            to="/contact"
            size="lg"
            variant="outline"
            class="border-2 border-[#d4a853] text-[#f4cd60] hover:bg-[#d4a853] hover:text-[#5c0f26] transition rounded-xl"
            icon="i-heroicons-envelope"
          >
            {{ t('footer.contact') }}
          </UButton>
        </nav>

        <!-- Copyright -->
        <p class="font-bold text-lg">
          {{
            t('footer.copyright').replace(
              '{year}',
              new Date().getFullYear().toString()
            )
          }}
        </p>

        <!-- Decorative bottom flourish -->
        <div
          class="flex justify-center items-center gap-4 mt-6 text-[#d4a853]/60"
        >
          <div
            class="w-20 h-0.5 bg-gradient-to-r from-transparent to-[#d4a853]/40"
          ></div>
          <span class="text-xl">✦</span>
          <div
            class="w-20 h-0.5 bg-gradient-to-l from-transparent to-[#d4a853]/40"
          ></div>
        </div>
      </div>
    </footer>

    <!-- Payment Modal -->
    <ClientOnly>
      <RestoreAccessDialog v-model="restoreOpen" :where="restoreWhere" @restored="paymentStatus = 'success'" />
      <PaymentModal
        v-model="showPaymentModal"
        :trigger="paymentTrigger"
        :tier="paymentTier"
        :free-edit="canEditInstead"
        @restored="paymentStatus = 'success'"
        @checkout="saveFormForCheckout"
        @edit="editInstead"
      />
      <PdfDesignDialog
        v-model="pdfDialogOpen"
        :busy="isSavingPdf"
        :failed="pdfFailed"
        :extra-unlocked="hasFeature('extraDesigns')"
        :can-share="canSharePdf"
        :share-retry="pdfShareRetry"
        @save="savePoemPdf"
        @share="sharePoemPdf"
        @prepare="preparePdf"
        @upgrade="upgradeForDesign"
      />
    </ClientOnly>

    <!-- Earlier poems, stored on this device -->
    <ClientOnly>
      <PoemHistoryDrawer
        v-model:open="showHistory"
        :active-id="activeHistoryId"
        @select="openPoemFromHistory"
      />
    </ClientOnly>
  </div>
</template>

<style scoped>
/* Header button that opens the poem history drawer */
.history-trigger {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  border-radius: 10px;
  border: 2px solid #d4a853;
  background: transparent;
  color: #f4cd60;
  font-family: var(--font-sans);
  font-weight: 700;
  font-size: 0.9375rem;
  cursor: pointer;
  transition: background-color 150ms ease-out;
}
@media (hover: hover) {
  .history-trigger:hover {
    background: rgb(212 168 83 / 0.15);
  }
}

/* The three numbered steps of the form */
.form-step {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  margin: 0;
  padding: 1.5rem;
  border: 1px solid #e6d5b0;
  border-radius: 18px;
  background: #fffdf7;
}
@media (max-width: 40rem) {
  .form-step {
    padding: 1.25rem 1rem;
  }
}
/* Floating the legend keeps it inside the padding of the fieldset. */
.form-step-legend {
  float: left;
  width: 100%;
  padding: 0;
  margin-bottom: 0.25rem;
  display: flex;
  align-items: center;
  gap: 0.75rem;
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 1.375rem;
  line-height: 1.2;
  color: #3d0716;
}
.step-number {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2.25rem;
  height: 2.25rem;
  border-radius: 50%;
  background: #5c0f26;
  color: #f4cd60;
  font-size: 1.125rem;
}
.field-label {
  display: block;
  margin-bottom: 0.375rem;
  padding: 0;
  font-weight: 700;
  font-size: 0.9375rem;
  color: #8b1538;
}

/* A plain radio button with its label */
.radio-plain {
  display: flex;
  align-items: center;
  gap: 0.625rem;
  min-height: 2.75rem;
  font-weight: 500;
  font-size: 1.0625rem;
  color: #3d0716;
  cursor: pointer;
}
.radio-plain input {
  flex: none;
  width: 1.25rem;
  height: 1.25rem;
  margin: 0;
  accent-color: #8b1538;
  cursor: pointer;
}
.radio-plain input:focus-visible {
  outline: 2px solid #8b1538;
  outline-offset: 2px;
}

/* A radio button drawn as a button. Selected is filled dark, not only a
   different hue. */
.choice {
  position: relative;
  display: block;
  cursor: pointer;
}
.choice input {
  position: absolute;
  inset: 0;
  opacity: 0;
  margin: 0;
  cursor: pointer;
}
.choice > span {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  column-gap: 0.375rem;
  min-height: 2.75rem;
  padding: 0 0.75rem;
  border: 1.5px solid #d9c49a;
  border-radius: 10px;
  background: #fff;
  font-weight: 700;
  font-size: 0.9375rem;
  color: #8b1538;
  text-align: center;
  transition-property: background-color, border-color, color;
  transition-duration: 150ms;
  transition-timing-function: ease-out;
}
/* Three styles in a row: on a narrow form "🎩 Ouderwets" does not fit on one
   line, so every style puts its emoji above the label, all the same way. */
.style-choices {
  container-type: inline-size;
}
@container (max-width: 26rem) {
  .style-choices .choice > span {
    flex-direction: column;
    row-gap: 0.125rem;
    padding-block: 0.375rem;
  }
}
.choice input:checked + span {
  background: #5c0f26;
  border-color: #5c0f26;
  color: #f4cd60;
}
.choice input:focus-visible + span {
  outline: 2px solid #8b1538;
  outline-offset: 2px;
}
.choice input:disabled + span {
  cursor: not-allowed;
  opacity: 0.7;
}

/* The poem as a letter with a wax seal */
.poem-letter {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 1rem;
  padding: 2.75rem 2.5rem 2.5rem;
  background: #fffaf0;
  border: 1px solid #e6d5b0;
  border-radius: 6px;
  box-shadow:
    0 1px 2px rgb(61 7 22 / 0.08),
    0 24px 48px -20px rgb(61 7 22 / 0.35);
}
@media (max-width: 40rem) {
  .poem-letter {
    padding: 2.5rem 1.25rem 1.75rem;
  }
}
.wax-seal {
  position: absolute;
  top: -1.375rem;
  inset-inline-end: 2rem;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 3.75rem;
  height: 3.75rem;
  border-radius: 50%;
  background: #a3123f;
  box-shadow:
    inset 0 -4px 8px rgb(0 0 0 / 0.25),
    0 4px 10px rgb(61 7 22 / 0.35);
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 1.75rem;
  color: #f4b6c4;
}

/* "Van Sint & Piet" under the poem. */
.poem-signature {
  margin-top: 0.25em;
  text-align: end;
  font-style: italic;
  color: #5c0f26;
}

/* The switch for "Aanhef en ondertekening": a checkbox that looks like a switch. */
.greeting-switch {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 0.625rem;
  min-height: 2.75rem;
  cursor: pointer;
}
.greeting-switch input {
  position: absolute;
  inset: 0;
  opacity: 0;
  margin: 0;
  cursor: pointer;
}
.greeting-track {
  position: relative;
  flex: none;
  width: 2.75rem;
  height: 1.5rem;
  border: 1.5px solid #a08850;
  border-radius: 999px;
  background: #fff;
  transition: background-color 150ms ease, border-color 150ms ease;
}
.greeting-track::after {
  content: '';
  position: absolute;
  top: 50%;
  inset-inline-start: 0.1875rem;
  width: 1.0625rem;
  height: 1.0625rem;
  border-radius: 50%;
  background: #a08850;
  transform: translateY(-50%);
  transition: transform 150ms ease, background-color 150ms ease;
}
.greeting-switch input:checked + .greeting-track {
  background: #5c0f26;
  border-color: #5c0f26;
}
.greeting-switch input:checked + .greeting-track::after {
  background: #f4cd60;
  transform: translate(1.1875rem, -50%);
}
[dir='rtl'] .greeting-switch input:checked + .greeting-track::after {
  transform: translate(-1.1875rem, -50%);
}
.greeting-switch input:focus-visible + .greeting-track {
  outline: 2px solid #8b1538;
  outline-offset: 2px;
}
.greeting-switch input:disabled + .greeting-track {
  opacity: 0.6;
}
@media (prefers-reduced-motion: reduce) {
  .greeting-track,
  .greeting-track::after {
    transition: none;
  }
}

/* A wrapped line hangs under its verse line, so each verse stays recognizable. */
.poem-line {
  display: block;
  min-height: 1lh;
  padding-inline-start: 0.9em;
  text-indent: -0.9em;
}
/* The drop cap needs a plain first line. */
.poem-line:first-child {
  padding-inline-start: 0;
  text-indent: 0;
}
/* A real hanging indent, without padding: the line beside the drop cap then
   starts at the letter, like the first line. The padding trick above pulls
   that line into the letter's space, so browsers without `hanging` give it no
   indent at all. */
@supports (text-indent: 1em hanging) {
  .poem-line {
    padding-inline-start: 0;
    text-indent: 0.9em hanging;
  }
  .poem-line:first-child {
    text-indent: 0;
  }
}
@supports not (text-indent: 1em hanging) {
  .has-dropcap .poem-line:nth-child(2) {
    padding-inline-start: 0;
    text-indent: 0;
  }
}
/* Written before payment: the rest of the poem is only its shape, as soft
   bars (the page never has the text). */
.poem-preview {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}
.preview-rest {
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
  padding-block: 0.25rem;
  mask-image: linear-gradient(to bottom, #000 30%, transparent);
}
.preview-bar {
  display: block;
  height: 0.75rem;
  border-radius: 999px;
  background: color-mix(in srgb, #8b1538 22%, transparent);
  filter: blur(1.5px);
}
.preview-gap {
  height: 0.4rem;
  background: none;
}
.preview-offer {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.6rem;
  text-align: center;
  padding: 1rem;
  border: 2px dashed #d4a853;
  border-radius: 12px;
  background: #fffaf0;
}
/* Shows that the poem is still being written. */
.stream-caret {
  display: inline-block;
  width: 0.09em;
  height: 1em;
  margin-inline-start: 0.08em;
  vertical-align: -0.12em;
  background: #8b1538;
}
@media (prefers-reduced-motion: no-preference) {
  .stream-caret {
    animation: caret-blink 1s steps(2, jump-none) infinite;
  }
}
@keyframes caret-blink {
  from { opacity: 1; }
  to { opacity: 0.25; }
}

/* Buttons under the poem */
.poem-action {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-height: 2.75rem;
  padding: 0 0.875rem;
  border: 1.5px solid #d9c49a;
  border-radius: 10px;
  background: #fff;
  color: #8b1538;
  font-weight: 700;
  font-size: 0.9375rem;
  text-align: start;
  cursor: pointer;
  transition-property: background-color, border-color, scale;
  transition-duration: 150ms;
  transition-timing-function: ease-out;
}
.poem-action-copy {
  justify-content: center;
  min-height: 3.25rem;
  border: 2px solid #8b1538;
  background: #8b1538;
  color: #fff8e7;
  font-size: 1.0625rem;
}
@media (hover: hover) {
  /* Beats the light hover of .poem-action:enabled:hover further down. */
  .poem-action.poem-action-copy:enabled:hover {
    background: #6e1030;
    border-color: #6e1030;
  }
}
.poem-rating-after-copy {
  padding: 0.5rem 0.75rem;
  background: #fffaf0;
  border: 1.5px dashed #d4a853;
  border-radius: 10px;
}
.survey-offer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.25rem 1rem;
  margin: 0;
  padding: 0.5rem 0.75rem;
  background: #fffaf0;
  border: 1.5px dashed #d4a853;
  border-radius: 10px;
  text-align: center;
}
.restore-offer {
  display: inline-flex;
  align-items: center;
  min-height: 2.75rem;
  padding: 0 0.25rem;
  cursor: pointer;
  font-weight: 700;
  color: #8b1538;
  text-decoration: underline;
  text-underline-offset: 3px;
}
.restore-offer:focus-visible {
  outline: 3px solid #8b1538;
  outline-offset: 2px;
}
.sale-offer {
  display: grid;
  gap: 0.375rem;
  padding: 0.875rem 1rem;
  color: #3d2914;
  background: #fffaf0;
  border: 2px solid #d4a853;
  border-radius: 12px;
  text-align: center;
  text-wrap: pretty;
}
.sale-offer-left {
  margin: 0;
  font-weight: 700;
  color: #8b1538;
}

.sale-offer-title {
  margin: 0;
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 1.1875rem;
  color: #8b1538;
}
.sale-offer-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.25rem 1rem;
  margin: 0.25rem 0 0;
}
.survey-offer-link {
  display: inline-flex;
  align-items: center;
  min-height: 2.75rem;
  font-weight: 700;
  color: #8b1538;
  text-decoration: underline;
  text-underline-offset: 3px;
}
.survey-offer-dismiss {
  min-height: 2.75rem;
  padding: 0 0.5rem;
  color: #5c0f26;
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
}
.survey-offer-link:focus-visible,
.survey-offer-dismiss:focus-visible {
  outline: 3px solid #8b1538;
  outline-offset: 2px;
}
.poem-action-main {
  justify-content: center;
  min-height: 3.25rem;
  border: 2px solid #8b1538;
  background: #fffaf0;
  font-size: 1.0625rem;
}

/* Editing the poem in place. */
.edit-button {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  gap: 0.375rem;
  min-height: 2.75rem;
  padding: 0 0.875rem;
  border: 1.5px solid #d9c49a;
  border-radius: 999px;
  background: #fff;
  color: #8b1538;
  font-weight: 700;
}
.poem-edit {
  display: grid;
  gap: 0.75rem;
}
.poem-edit-text {
  width: 100%;
  min-height: 12rem;
  field-sizing: content;
  padding: 0.75rem;
  border: 1.5px solid #b8a274;
  border-radius: 10px;
  background: #fffdf7;
  resize: vertical;
}
@media (hover: hover) {
  .edit-button:hover {
    border-color: #8b1538;
    background: #fdf3dc;
  }
}

/* The wish for a rewrite, and the 👍/👎 row. */
.poem-rating {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.5rem 0.75rem;
  color: #5c0f26;
  font-weight: 600;
}
.rating-button,
.hint-close {
  display: inline-grid;
  place-items: center;
  width: 2.75rem;
  height: 2.75rem;
  border: 1.5px solid #d9c49a;
  border-radius: 999px;
  background: #fff;
  color: #8b1538;
}
.hint-close {
  border-color: transparent;
  background: transparent;
}
.rewrite-hint {
  display: grid;
  gap: 0.625rem;
  padding: 0.875rem;
  border: 1.5px solid #d9c49a;
  border-radius: 12px;
  background: #fffaf0;
}
.hint-input {
  width: 100%;
  min-height: 2.75rem;
  padding: 0 0.75rem;
  border: 1.5px solid #b8a274;
  border-radius: 10px;
  background: #fff;
  color: #2b0a14;
  /* 16px: iOS zooms in on smaller input text. */
  font-size: 1rem;
}
.hint-chip {
  min-height: 2.25rem;
  padding: 0 0.875rem;
  border: 1.5px solid #d9c49a;
  border-radius: 999px;
  background: #fff;
  color: #8b1538;
  font-weight: 600;
  font-size: 0.9375rem;
}
.hint-chip[aria-pressed='true'] {
  border-color: #8b1538;
  background: #8b1538;
  color: #fff;
}
.hint-toggle {
  display: inline-flex;
  align-items: center;
  justify-self: center;
  gap: 0.375rem;
  min-height: 2.75rem;
  padding: 0 0.5rem;
  color: #8b1538;
  font-weight: 700;
  text-decoration: underline;
  text-underline-offset: 0.2em;
}
@media (hover: hover) {
  .rating-button:hover,
  .hint-chip:hover {
    border-color: #8b1538;
    background: #fdf3dc;
  }
  .hint-chip[aria-pressed='true']:hover {
    background: #6f0f2c;
  }
}
@media (hover: hover) {
  .poem-action:enabled:hover {
    background: #fdf3dc;
    border-color: #8b1538;
  }
}
.poem-action:enabled:active {
  scale: 0.96;
}
.poem-action:disabled {
  cursor: not-allowed;
  opacity: 0.6;
}
.poem-action:focus-visible {
  outline: 2px solid #8b1538;
  outline-offset: 2px;
}
/* Surprise ideas */
.surprise {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}
.surprise > .poem-action {
  align-self: flex-start;
}
.surprise-tag {
  padding: 0.0625rem 0.5rem;
  font-size: 0.75rem;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: #f4cd60;
  background: #8b1538;
  border-radius: 999px;
}
.surprise-ideas {
  padding: 1rem 1.125rem;
  background: #fffaf0;
  border: 1.5px solid #d9c49a;
  border-radius: 12px;
}
.surprise-list {
  margin-top: 0.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.875rem;
  list-style: decimal;
  padding-inline-start: 1.25rem;
}
.surprise-idea {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  line-height: 1.45;
}
/* The ideas that come after payment: only their shape */
.surprise-locked {
  gap: 0.5rem;
}
.surprise-locked-label {
  display: flex;
  align-items: center;
  gap: 0.375rem;
  font-size: 0.8125rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: #8b1538;
}
.surprise-bar {
  display: block;
  height: 0.7rem;
  border-radius: 999px;
  background: color-mix(in srgb, #8b1538 20%, transparent);
  filter: blur(1.5px);
}
.surprise-bar-title {
  height: 0.9rem;
  background: color-mix(in srgb, #3d0716 34%, transparent);
}
.surprise-offer {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.5rem;
  margin-top: 1rem;
  padding-top: 1rem;
  border-top: 1px solid #d9c49a;
}
.copy-gate-note {
  margin: 0;
  font-size: 0.875rem;
  color: #5c0f26;
  text-align: center;
}

.surprise-wait {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin: 0;
  font-size: 0.9375rem;
  color: #5c0f26;
}
.history-trigger:focus-visible {
  outline: 2px solid #f4cd60;
  outline-offset: 2px;
}
.history-badge {
  min-width: 1.25rem;
  height: 1.25rem;
  padding: 0 0.3rem;
  border-radius: 9999px;
  background: #f4cd60;
  color: #5c0f26;
  font-size: 0.7rem;
  line-height: 1.25rem;
  text-align: center;
}
/* On the icon-only mobile button, pin the badge to the corner */
.history-trigger.size-11 .history-badge {
  position: absolute;
  top: -0.4rem;
  right: -0.4rem;
}

.text-gold-gradient {
  background: linear-gradient(
    135deg,
    #f4cd60 0%,
    #d4a853 50%,
    #f4cd60 100%
  );
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  -webkit-box-decoration-break: clone;
  box-decoration-break: clone;
  display: inline-block;
  line-height: 1.4;
}

/* Slider styling */
.slider-festive {
  -webkit-appearance: none;
  appearance: none;
  height: 8px;
  background: linear-gradient(90deg, #d4c5a0, #d4a853);
  border-radius: 4px;
  outline: none;
}

.slider-festive::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 28px;
  height: 28px;
  background: linear-gradient(135deg, #8b1538 0%, #b91c4a 100%);
  cursor: pointer;
  border-radius: 50%;
  border: 3px solid #f4cd60;
  box-shadow: 0 4px 10px rgba(139, 21, 56, 0.4);
  transition: transform 0.2s ease;
}

.slider-festive::-webkit-slider-thumb:hover {
  transform: scale(1.1);
}

/* Off for a limerick (always 5 lines) and while a poem is written. */
.slider-festive:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.slider-festive:disabled::-webkit-slider-thumb {
  cursor: not-allowed;
  transform: none;
}
.slider-festive:disabled::-moz-range-thumb {
  cursor: not-allowed;
}

.slider-festive::-moz-range-thumb {
  width: 28px;
  height: 28px;
  background: linear-gradient(135deg, #8b1538 0%, #b91c4a 100%);
  cursor: pointer;
  border-radius: 50%;
  border: 3px solid #f4cd60;
  box-shadow: 0 4px 10px rgba(139, 21, 56, 0.4);
}

/* Poem text styling */
.poem-text {
  font-family: var(--font-text);
  white-space: pre-wrap;
  color: #3d2914;
  line-height: 1.6;
  font-variant-numeric: oldstyle-nums;
  margin: 0;
  /* Small enough on phones that a line of verse stays on one line. */
  font-size: 1.0625rem;
}

@media (min-width: 40rem) {
  .poem-text {
    font-size: 1.25rem;
  }
}

.poem-text.has-dropcap::first-letter {
  font-family: var(--font-display);
  float: left;
  font-size: 4.5rem;
  line-height: 0.7;
  margin: 0.1em 0.15em 0 0;
  color: #8b1538;
  text-shadow: 2px 2px 0px rgba(212, 168, 83, 0.4);
}

/* Where the browser can, it sizes and places the drop cap itself: exactly two
   lines high, its top on the first line. The float above is the fallback. */
@supports (initial-letter: 2) or (-webkit-initial-letter: 2) {
  .poem-text.has-dropcap::first-letter {
    float: none;
    line-height: normal;
    margin: 0 0.15em 0 0;
    -webkit-initial-letter: 2;
    initial-letter: 2;
  }
}

.noselect {
  user-select: none;
  -webkit-user-select: none;
  -ms-user-select: none;
}

/* Days until pakjesavond, above the hero title */
/* The hero photo of a newly picked style fades in. */
.photo-swap {
  animation: photo-swap 250ms ease-out;
}
@keyframes photo-swap {
  from { opacity: 0.3; }
}
@media (prefers-reduced-motion: reduce) {
  .photo-swap { animation: none; }
}

.countdown {
  padding: 0.5rem 1rem;
  border: 2px solid #d4a853;
  border-radius: 12px;
  background: rgb(212 168 83 / 0.12);
  color: #f4cd60;
  font-weight: 700;
  font-size: 1.0625rem;
  line-height: 1.4;
}

/* The space after an emoji looks too narrow in Alegreya Sans. */
.countdown-gift {
  margin-inline-end: 0.45em;
}

/* Hero buttons */
.hero-action {
  min-height: 3rem;
  border-radius: 0.75rem;
  font-weight: 700;
  cursor: pointer;
  /* The two buttons use different fonts, which sit at different heights in
     their line box. Centre on the capitals instead, so both labels look
     centred and their baselines line up. Browsers without text-box keep the
     old look. */
  text-box: trim-both cap alphabetic;
  transition-property: background-color, scale;
  transition-duration: 150ms;
  transition-timing-function: ease-out;
}
.hero-action:active {
  scale: 0.96;
}
.hero-action:focus-visible,
.slider-festive:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: 3px;
}
.slider-festive:focus-visible {
  color: #8b1538;
}

/* Optional form fields */
.form-more summary {
  min-height: 2.75rem;
  padding-block: 0.625rem;
  font-weight: 700;
  color: #8b1538;
  cursor: pointer;
}

/* Rhyme scheme examples */
.rhyme-example {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  font-family: var(--font-text);
  font-size: 0.75rem;
  line-height: 1.2;
}

.rhyme-line-a {
  color: #8b1538;
}

.rhyme-line-b {
  color: #7a5c14;
}
</style>
