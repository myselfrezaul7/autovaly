# Data Layer Rules (`src/lib/data/`)

> Applies when adding or editing vehicles, articles, spotlights, comparisons, or ticker items.

## 1. Aggregation & File Placement
- `src/lib/data/vehicles.ts` exports `vehicles = [...existingVehicles, ...modernVehicles, ...retroVehicles]`.
- Put **new modern/EV vehicles (2024+)** in `vehicles-modern.ts`.
- Put **new classic/heritage vehicles (<2015)** in `vehicles-retro.ts`.
- All TypeScript interfaces live in `src/lib/types.ts` (`Vehicle`, `VehicleSpecs`, `EVSpecs`, `Article`, `ComparisonData`, `EVSpotlightItem`, `ClassicSpotlightItem`, `TickerHeadline`).

## 2. ID & Slug Invariants
- Never reuse an existing `id` or `slug`. Check the highest IDs in `docs/PROJECT_MAP.md` (run `npm run context:sync` after edits).
- **Vehicle `fuelType`**: `"BEV" | "PHEV" | "Hybrid" | "Gasoline" | "Diesel"` (there is no `powertrain` field).
- **Vehicle `specs`**: `acceleration060` (seconds), `powerHp`, `torqueNm`, `topSpeedKmh`, `weightKg`, `lengthMm`, `widthMm`, `heightMm`, `wheelbaseMm`, `cargoLiters`, `seatingCapacity`, `drivetrain` (`"FWD" | "RWD" | "AWD"`).
- **Vehicle pricing**: Top-level `priceEur` and `priceUsd` (NOT inside `specs`).
- **Spotlight links**: Every `slug` in `ev-spotlight.ts` and `classic-spotlight.ts` **must** match an existing `slug` in `articles.ts` so homepage/hub cards never 404.
- **Images**: Every `coverImage` must exist on disk under `public/images/vehicles/` or `public/images/articles/`. Never use external `unsplash.com` URLs.

## 3. Cross-Linking
- `src/lib/dossier-links.ts` automatically cross-links articles ↔ vehicle dossiers using slug/model matching—keep vehicle `make`, `model`, and article `slug` clean and descriptive so matching works automatically.
