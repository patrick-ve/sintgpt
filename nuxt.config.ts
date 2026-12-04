import { fileURLToPath } from 'node:url';

// `npm run build:cloudflare` sets this. The Node build for the tests has no
// Durable Objects, so it keeps Nitro's own entry.
const isCloudflareBuild = process.env.NITRO_PRESET?.startsWith('cloudflare') ?? false;

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2026-11-01',

  devtools: { enabled: true },

  // No import map for the entry chunk. With it, every chunk imports the bare
  // name `#entry`, which Safari before 16.4 cannot resolve: the page loads but
  // no script runs ("Module specifier does not start with …", Safari 15.6 on
  // 3 Dec 2026). Chunks now import the entry by its file name.
  experimental: { entryImportMap: false },

  // No source maps in the deploy: Wrangler does not upload them, and each one
  // leaves a sourceMappingURL comment. scripts/strip-comments.ts removes the
  // rest of the comments after the build.
  sourcemap: { server: false, client: false },

  // Template comments never reach the HTML, whatever NODE_ENV the build runs
  // with (the e2e build runs as `test`).
  vue: {
    compilerOptions: { comments: false },
  },

  modules: [
    '@nuxt/image',
    '@vueuse/nuxt',
    '@nuxt/ui',
  ],

  css: ['@/assets/css/main.css'],

  runtimeConfig: {
    // Override at runtime with NUXT_AI_GATEWAY_API_KEY, NUXT_AI_GATEWAY_MODEL,
    // NUXT_DODO_PAYMENTS_API_KEY, NUXT_DODO_PRODUCT_ID (Gezin),
    // NUXT_DODO_PRODUCT_ID_EEN, NUXT_DODO_PRODUCT_ID_DRIE, NUXT_DODO_PRODUCT_ID_FAMILIE,
    // NUXT_DODO_PAYMENTS_WEBHOOK_SECRET and NUXT_ACCESS_COOKIE_SECRET.
    aiGatewayApiKey: '',
    aiGatewayModel: '',
    dodoPaymentsApiKey: '',
    dodoProductId: '',
    dodoProductIdEen: '',
    dodoProductIdDrie: '',
    dodoProductIdFamilie: '',
    dodoPaymentsWebhookSecret: '',
    accessCookieSecret: '',
    // Gift links (?cadeau=<code>), comma-separated. See server/utils/giftAccess.ts.
    // Season codes (NUXT_GIFT_CODES_SEASON) work until the end of
    // giftSeasonEnd, in at most 3 browsers each.
    giftCodes: '',
    giftCodesSeason: '',
    giftSeasonEnd: '2026-12-05',
    // Contact form (server/api/contact.post.ts): Cloudflare Turnstile and the
    // Telegram bot of the alerts. NUXT_TURNSTILE_SECRET_KEY,
    // NUXT_TELEGRAM_BOT_TOKEN, NUXT_TELEGRAM_CHAT_ID and
    // NUXT_PUBLIC_TURNSTILE_SITE_KEY.
    turnstileSecretKey: '',
    telegramBotToken: '',
    telegramChatId: '',
    // The hero's poem counter (server/api/stats/poems.get.ts) reads Analytics
    // Engine with the token of the alerts: NUXT_CLOUDFLARE_ANALYTICS_TOKEN.
    cloudflareAnalyticsToken: '',
    // Kill switches, without a deploy: set NUXT_FREE_REWRITE=off to stop the
    // free visitor's free rewrite (server/utils/freeRewrite.ts), and
    // NUXT_POEM_PREVIEW=off to stop writing poems before payment
    // (server/utils/poemPreview.ts), and NUXT_SURPRISE_TEASER=off to stop
    // writing surprise ideas after a poem (server/utils/surpriseTeaser.ts).
    // All are on when empty.
    freeRewrite: '',
    poemPreview: '',
    surpriseTeaser: '',
    public: {
      turnstileSiteKey: '',
      // Sorry for an outage, above the poem form, without a deploy:
      // NUXT_PUBLIC_OUTAGE_NOTICE="2026-12-02 20:00-21:00 until 2026-12-03"
      // (utils/outageNotice.ts). Empty: no notice.
      outageNotice: '',
      // A/B test copy gate (utils/copyGate.ts): `off` puts every browser in
      // group A without a deploy (NUXT_PUBLIC_COPY_GATE=off).
      copyGate: '',
    },
  },

  fonts: {
    families: [
      { name: 'Texturina', weights: [500, 700], global: true },
      { name: 'Alegreya', weights: [400, 500], styles: ['normal', 'italic'], global: true },
      { name: 'Alegreya Sans', weights: [400, 500, 700], global: true },
    ],
  },

  colorMode: {
    preference: 'light',
  },

  app: {
    head: {
      htmlAttrs: {
        lang: 'nl',
      },
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'theme-color', content: '#7f1d1d' },
      ],
      link: [
        { rel: 'icon', type: 'image/x-icon', href: '/favicon.ico' },
        { rel: 'icon', type: 'image/png', sizes: '16x16', href: '/favicon-16x16.png' },
        { rel: 'icon', type: 'image/png', sizes: '32x32', href: '/favicon-32x32.png' },
        { rel: 'icon', type: 'image/png', sizes: '192x192', href: '/favicon-192x192.png' },
        { rel: 'apple-touch-icon', sizes: '180x180', href: '/apple-touch-icon.png' },
      ],
    },
  },

  // Configure Nuxt UI module
  ui: {
    // Icons are handled by @nuxt/icon module
  },

  // Put the icons in the client bundle, so the browser never asks
  // api.iconify.design (a third party) for them. The scan finds the heroicons
  // in our code; the lucide ones are Nuxt UI's own (select, slideover, loading).
  icon: {
    clientBundle: {
      scan: true,
      icons: ['lucide:check', 'lucide:chevron-down', 'lucide:x', 'lucide:loader-circle'],
    },
  },

  // Files in public/ without a hash in the name: cache for a week, then check.
  // Nitro writes these into Cloudflare's _headers file.
  routeRules: Object.fromEntries(
    [
      '/sint-hero-400.webp', '/sint-hero-600.webp', '/sint-hero-800.webp', '/sint-352.webp', '/sint.png',
      '/sinterklaas_message.mp4', '/og/**', '/pdf/**',
      '/favicon.ico', '/favicon-16x16.png', '/favicon-32x32.png', '/favicon-192x192.png', '/apple-touch-icon.png',
    ].map(path => [path, { headers: { 'cache-control': 'public, max-age=604800, stale-while-revalidate=86400' } }]),
  ),

  hooks: {
    // pdf-lib is about 490 KB. Only people who save a poem should download it.
    'build:manifest': (manifest) => {
      const pdfEntry = manifest['utils/poemPdf.ts'];
      if (pdfEntry) {
        pdfEntry.prefetch = false;
        pdfEntry.preload = false;
      }
    },
  },

  // Used by `npm run build:cloudflare` (NITRO_PRESET=cloudflare_module).
  // Ignored by the default node-server build that the tests run against.
  nitro: {
    // Nitro's Worker entry plus the Durable Object classes, which Cloudflare
    // needs as exports of the Worker.
    ...(isCloudflareBuild
      ? { entry: fileURLToPath(new URL('./server/cloudflare-entry.ts', import.meta.url)) }
      : {}),
    // The share image renderer is WebAssembly. Workers load it as a module.
    experimental: { wasm: true },
    cloudflare: {
      deployConfig: true,
      nodeCompat: true,
      wrangler: {
        name: 'sintgpt',
        observability: { enabled: true },
        // Wrangler bundles the Worker again. Without minify it adds a
        // `// path` comment for every module.
        minify: true,
        // Also stops Wrangler's own source map and its sourceMappingURL comment.
        upload_source_maps: false,
        // Lets the Worker notice a client disconnect and stop poem generation.
        compatibility_flags: ['enable_request_signal'],
        // Stores poems that people share with a short link.
        // Also holds the "payments unavailable" flag (server/utils/paymentsStatus.ts).
        kv_namespaces: [{ binding: 'POEM_LINKS', id: 'bc2a7dcb97274e6b82a18989e89fd04c' }],
        // The global poem limits: one counter per IP or buyer
        // (server/durable/RateLimitCounter.ts). The Free plan supports only
        // SQLite-backed Durable Objects.
        // SALE_COUNTER: the purchases at the sale price, one counter per sale
        // (server/durable/SaleCounter.ts, server/utils/saleCounter.ts).
        durable_objects: {
          bindings: [
            { name: 'RATE_LIMITER', class_name: 'RateLimitCounter' },
            { name: 'SALE_COUNTER', class_name: 'SaleCounter' },
          ],
        },
        migrations: [
          { tag: 'v1', new_sqlite_classes: ['RateLimitCounter'] },
          { tag: 'v2', new_sqlite_classes: ['SaleCounter'] },
        ],
        // Analytics events (server/utils/analytics.ts). Cloudflare creates the
        // dataset on the first write.
        analytics_engine_datasets: [{ binding: 'ANALYTICS', dataset: 'sintgpt_events' }],
        // POEM_BURST: a cheap first check per Cloudflare location against fast
        // repeats, before the Durable Object is asked (server/utils/poemRateLimit.ts).
        // EVENTS_BURST: stops one client from flooding /api/events.
        // Nitro's Wrangler types predate `ratelimits`; Nitro writes it as given.
        ...({
          ratelimits: [
            { name: 'POEM_BURST', namespace_id: '1001', simple: { limit: 1, period: 10 } },
            { name: 'EVENTS_BURST', namespace_id: '1002', simple: { limit: 30, period: 60 } },
            // CLIENT_ERRORS_BURST: at most 3 `Client error` events a minute per
            // IP, so fake ones cannot flood analytics and the alerts.
            // PAYMENT_BURST and LINKS_BURST: routes without a limit of their
            // own (server/middleware/api-guard.ts).
            { name: 'CLIENT_ERRORS_BURST', namespace_id: '1003', simple: { limit: 3, period: 60 } },
            { name: 'PAYMENT_BURST', namespace_id: '1004', simple: { limit: 10, period: 60 } },
            { name: 'LINKS_BURST', namespace_id: '1005', simple: { limit: 60, period: 60 } },
            // MCP_BURST: the public MCP server (server/routes/mcp.ts). Generous,
            // because many users of one assistant share its server IPs.
            { name: 'MCP_BURST', namespace_id: '1006', simple: { limit: 300, period: 60 } },
          ],
        } as Record<string, unknown>),
        // Alerts to Telegram every 10 minutes (server/plugins/alerts.ts; keep
        // in line with ALERT_CRON in server/utils/alerts.ts). Nitro does not
        // write Cron Triggers itself.
        triggers: { crons: ['*/10 * * * *'] },
        // The Worker serves the domain itself. www redirects to the apex in
        // server/middleware/canonical-host.ts.
        routes: [
          { pattern: 'sintgpt.com', custom_domain: true },
          { pattern: 'www.sintgpt.com', custom_domain: true },
        ],
      },
    },
  },

  vite: {
    build: {
      rolldownOptions: {
        output: {
          comments: false,
        },
      },
    },
  },
});