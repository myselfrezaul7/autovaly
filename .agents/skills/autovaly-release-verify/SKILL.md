---
name: autovaly-release-verify
description: >-
  End-to-end verification runbook for Autovaly before committing or releasing to
  production and Google Play Store (TWA). Use when verifying builds, Playwright E2E
  tests, Serwist service worker cleanliness on Windows, or Bubblewrap TWA manifests.
---

# Autovaly Release & Play Store Verification Runbook

## 1. Static Checks & Production Build
Run in `autovaly/`:
1. `npm run typecheck` (`tsc --noEmit`) — must exit `0`.
2. `npm run lint` (`eslint`) — must exit `0` with `0` warnings.
3. `npm run build` (`next build --webpack`) — verify all static/SSG routes (including `/offline` and `/manifest.webmanifest`) prerender cleanly.

## 2. Windows `public/sw.js` Hygiene
- On Windows, `@serwist/next` writes backslash paths (`\images\...`) into `public/sw.js`.
- Check `git status --short`. If only `public/sw.js` changed as a build side-effect (and `src/app/sw.ts` was not edited), run:
  `git checkout public/sw.js`
  (Linux CI / Vercel regenerates clean forward-slash `/sw.js` at deploy time.)

## 3. Playwright E2E Verification
- Run `npx playwright test` (verifies `navigation.spec.ts`, `search.spec.ts`, `theme.spec.ts` across Chromium, Firefox, and WebKit — 9/9 tests).
- If port `3000` is occupied locally, start `npx next start -p 3099` and point Playwright at that base URL.

## 4. Google Play Store (TWA) Manifest Check
- Validate `twa-manifest.json` using `@bubblewrap/core` (`TwaManifest.fromFile('./twa-manifest.json').validate()` and `validatePackageId('com.autovaly.twa')` must both return `null`).
- Verify `src/app/manifest.ts` outputs separate `purpose: "any"` and `purpose: "maskable"` icons, shortcut icons, and wide/narrow `screenshots`.

## 5. Refresh Context Map
- If routes, components, or datasets changed, run `npm run context:sync` so `docs/PROJECT_MAP.md` stays accurate for future sessions.
