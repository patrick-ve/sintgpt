---
name: deploy
description: Deploy SintGPT to Cloudflare Workers. Checks, tests and builds the app, then has the user run `! npx wrangler --cwd .output deploy`, then checks the live site. Use when the user asks to deploy, redeploy, ship or release sintgpt.com.
---

# Deploy SintGPT to Cloudflare

The user runs the deploy command; you prepare and verify. Auto mode blocks a
production deploy run by you, and a deploy is the user's decision.

## Never

- Never run `wrangler deploy` (or `npm run deploy`) yourself. Hand the command to the user.
- Never pass `--secrets-file .env`: `.env` holds the **test** Dodo key and test product. Live secrets are Worker secrets only.
- Never open, print or cat `.env` or `.env.analytics`. The checks below print names only.
- Never add a `wrangler.jsonc`/`wrangler.toml`. The config is generated from `nuxt.config.ts` into `.output/server/wrangler.json`.
- Never deploy a build that failed a step below. Stop and report.

## 1. Check what goes out

1. `git status --short` and `git log --oneline origin/master..HEAD`.
2. Uncommitted changes or unpushed commits: tell the user what they are and ask whether to commit and push first. The build uses the working tree, so a dirty tree ships code that is not in git.

## 2. Test

Run both; stop on a failure and show the output.

```sh
npm run typecheck
npm run test:unit
```

Run `npm run test:e2e` (about 10 minutes) only when the user asks, or when the change touches pages, the payment flow or server routes and it has not run since.

## 3. Build and check

```sh
npm run build:cloudflare
node scripts/predeploy-check.mjs
```

- The build ends with `strip-comments: … 0 with comments left`. Anything else fails the build.
- The check must end with `ok`. It fails when a value from `.env` or `.env.analytics` is in `.output`, when an env file was copied into it, or when `.env` holds a live Dodo key.

## 4. Hand over the deploy

Tell the user the build is ready and ask them to run:

```
! npx wrangler --cwd .output deploy
```

Then wait for the output. Do not continue without it.

## 5. Verify the live site

From the user's deploy output, note `Current Version ID` and the bindings. The list must still have `RATE_LIMITER`, `SALE_COUNTER`, `POEM_LINKS`, `ANALYTICS`, `POEM_BURST`, `EVENTS_BURST`, `CLIENT_ERRORS_BURST`, `PAYMENT_BURST`, `LINKS_BURST`, `MCP_BURST` and `ASSETS`. The trigger list must have the cron `*/10 * * * *` (alerts). A missing binding is a failure to report.

```sh
bash scripts/smoke-test.sh
```

- When DNS fails locally, use `SMOKE_IP=104.21.83.254 bash scripts/smoke-test.sh`.
- The smoke test is read-only: it writes no analytics events, poems or links.
- When the deploy changed pages, links or the sitemap, also run `node scripts/link-check.mjs` (about 30 s, read-only). It must end with "No problems"; report each line it prints. Right after a deploy, a failure can be the rollout: run it again before you report it.
- Also check what this deploy changed, with `curl` or a browser. For example: new text on a page, a new file, a fixed bug.
- In a browser, mock `**/api/poem/generate` and `**/api/events` (Playwright `page.route`), so the check costs no AI Gateway call and adds no analytics data.

## 6. Tell search engines (IndexNow)

Only when the smoke test passed and this deploy changed public pages (text, a new page, a new blog post). Bing, Yandex and the other IndexNow engines then crawl them soon. Google does not use IndexNow.

1. List the changed pages: `git diff --stat <previous deploy commit>..HEAD -- pages components locales utils/blogPosts.ts public/sitemap.xml`. The previous deploy commit is in the last deploy report or in `ISSUES.md`; if you do not know it, ask.
2. A new or changed page needs a current `<lastmod>` in `public/sitemap.xml`. If it is old, say so; fix it in the next commit (the sitemap that is live now is what the engines read).
3. Dry run, then send:

```sh
npx tsx scripts/indexnow.ts https://sintgpt.com/<path> ...
npx tsx scripts/indexnow.ts https://sintgpt.com/<path> ... --send
```

- `--since YYYY-MM-DD` takes the sitemap pages with that `<lastmod>` or later instead of a list.
- The script first checks that the key file `https://sintgpt.com/<key>.txt` is live. 200 or 202 is a success.
- Send each URL once per change, not on every deploy: the engines ignore sites that send too often.

## 7. Report

- Version ID, commit (`git log --oneline -1`), and whether the commit is on GitHub.
- The result of each step, with failures first. Say which checks did not run.
- If the live site fails: `! npx wrangler --cwd .output rollback` goes back to the previous version. That is again the user's command to run.
