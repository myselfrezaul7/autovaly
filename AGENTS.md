<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Autovaly — Agent Quick-Start Map

> **Token-Saving Rule**: Read this file first (~1k tokens). Do **not** scan the whole repo—open [`docs/PROJECT_MAP.md`](./docs/PROJECT_MAP.md) for the exact route, component, storage key, and dataset inventory, or activate a workspace skill in `.agents/skills/`.

## 1. Project Snapshot
- **What**: **Autovaly** (`https://autovaly.com`) — high-refresh (120Hz) automotive journalism, vehicle specifications database (**96 vehicles**, **65 articles**, **19 comparisons**), interactive telemetry visualizers, and Google Play Store–ready PWA/TWA (`com.autovaly.twa`).
- **Stack**: Next.js `16.2.6` (App Router, `--webpack`), React `19.2.4`, TypeScript `5`, Tailwind CSS `v4`, Framer Motion `12` (`LazyMotion` + `domAnimation`), Zod `v4`, Serwist `9.5` PWA, Sanity CMS studio (`/studio`), Playwright E2E.
- **Official Contact Email**: `info@autovaly.com` (never use personal or placeholder emails).

## 2. Core Commands
| Task | Command | Notes |
| :--- | :--- | :--- |
| Dev server | `npm run dev` | Local Next.js dev server |
| Typecheck | `npm run typecheck` | `tsc --noEmit` — must exit 0 |
| Lint | `npm run lint` | `eslint` — must exit 0 (0 warnings) |
| Production build | `npm run build` | `next build --webpack` (~204 static routes + Serwist `/sw.js`) |
| E2E tests | `npx playwright test` | 9 tests across Chromium, Firefox, WebKit (`tests/*.spec.ts`) |
| Refresh project map | `npm run context:sync` | Regenerates `docs/PROJECT_MAP.md` after adding routes/cars/articles |

## 3. Hard Architecture Rules & Gotchas
1. **No Three.js / WebGL**: Three.js was intentionally removed for 120Hz ProMotion performance. Files in `src/components/3d/` (`AeroStudioCanvas`, `DragBattleCanvas`, `GarageVaultCanvas`) are **GPU-composited CSS/SVG telemetry visualizers**—never re-introduce WebGL render loops.
2. **120Hz Animation Standard**: Import `m` (never full `motion`) from `framer-motion` (wrapped in `<LazyMotion features={domAnimation}>`). Animate only `transform` and `opacity` (never `width`/`height`/`top`/`left`/`margin`).
3. **Fonts (CI Blocker Guard)**: Do **not** import `next/font/google` in `src/app/layout.tsx` (breaks offline/CI webpack builds). Fonts (`Barlow Condensed`, `Inter`) are loaded via `@import` in `src/app/globals.css` with `--font-barlow` and `--font-inter`.
4. **Zero External Image Dependencies**: All vehicle/article photos must live locally in `public/images/vehicles/` or `public/images/articles/`.
5. **Windows `public/sw.js` Guard**: Running `npm run build` on Windows causes Serwist to emit backslash paths (`\images\...`) into `public/sw.js`. Run `git checkout public/sw.js` before committing unless `src/app/sw.ts` changed (CI/Vercel builds on Linux cleanly).
6. **Playwright Selector Contract**: Never break `nav a:has-text("Vehicles")`, `button[aria-label="Search"]`, `input[type="text"][placeholder*="Search vehicles"]`, or `button[aria-label="Toggle Theme"]` (`tests/*.spec.ts`).
7. **Play Store TWA Guard**: `DomainSaleModal.tsx` must never auto-open in standalone PWA / Android TWA mode (`display-mode: standalone` or `android-app://`) or `navigator.webdriver`.

## 4. Where to Look Next (Progressive Disclosure)
- **Full route, component, storage key & dataset map**: [`docs/PROJECT_MAP.md`](./docs/PROJECT_MAP.md)
- **Editing vehicle/article data**: Scoped rules auto-load from [`src/lib/data/AGENTS.md`](./src/lib/data/AGENTS.md)
- **Editing UI components**: Scoped rules auto-load from [`src/components/AGENTS.md`](./src/components/AGENTS.md)
- **Adding a new car or article**: Load skill `.agents/skills/autovaly-content-ops/SKILL.md`
- **Running release & Play Store verification**: Load skill `.agents/skills/autovaly-release-verify/SKILL.md`
