---
name: autovaly-content-ops
description: >-
  Runbook for adding new vehicles (EVs, modern sports cars, or timeless classics),
  editorial articles, spotlights, or comparisons to Autovaly without breaking slugs,
  images, or static generation. Use whenever adding or updating automotive content.
---

# Autovaly Content Operations Runbook

Follow these steps to add content cleanly in one pass without guessing schemas.

## 1. Check Current IDs & Assets
1. Read `docs/PROJECT_MAP.md` Section 1 to get the highest existing IDs (`v*`, `a*`, `ev*`, `classic*`, `c*`, `t*`).
2. Save the high-resolution official image locally in:
   - `public/images/vehicles/<slug>.jpg` (vehicles & vehicle-focused articles)
   - `public/images/articles/<slug>.jpg` (general editorial features)
   Never reference remote `unsplash.com` URLs.

## 2. Adding a Vehicle
1. Add a `Vehicle` object (interface in `src/lib/types.ts`) to:
   - `src/lib/data/vehicles-modern.ts` (2024+ models / EVs / supercars)
   - `src/lib/data/vehicles-retro.ts` (classic / heritage models)
2. Required top-level fields: `id`, `slug`, `make`, `model`, `year`, `trim`, `fuelType` (`"BEV" | "PHEV" | "Hybrid" | "Gasoline" | "Diesel"`), `bodyStyle`, `priceEur`, `priceUsd`, `specs`, optional `evSpecs`, `highlights`, `prosAndCons`, `coverGradient`, `coverImage`, `segments`, `featured`, `new2025`.

## 3. Adding an Editorial Article & Spotlights
1. Add an `Article` object to `src/lib/data/articles.ts` with rich multi-section markdown (`##` headings, bullet specs, optional GFM pipe table, and inline `![Caption | Picture courtesy of Make](/images/vehicles/...)`).
2. If featuring the story in `src/lib/data/ev-spotlight.ts`, `src/lib/data/classic-spotlight.ts`, or `src/lib/data/ticker.ts`, ensure the `slug` / `url` matches an existing slug in `articles.ts` (zero 404s).

## 4. Sync & Verify
1. Run `npm run context:sync` to update `docs/PROJECT_MAP.md`.
2. Run `npm run typecheck` and `npm run lint`.
