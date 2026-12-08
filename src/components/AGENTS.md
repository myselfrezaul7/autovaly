# Component & UI Rules (`src/components/`)

> Applies when creating or modifying React components.

## 1. Design Tokens (`src/app/globals.css`)
- **Theme**: Dark-first (`#111318` background, `#1C1F26` surface, `#2A2D35` border-custom) with full `.light` mode parity (`#F8F9FA` background, `#FFFFFF` surface). Always use semantic tokens (`bg-background`, `bg-surface`, `text-text-light`, `text-text-muted`, `border-border-custom`), never hardcode `#fff`/`#000` where theme switching applies.
- **Accents**: Racing Red `--accent` (`#E8232A`), Heritage Gold `--accent-gold` (`#D4AF37`), Telemetry Cyan `--accent-cyan` (`#00D2D3`).
- **Typography**: `font-heading` (`Barlow Condensed`) for titles/metrics, `font-sans` (`Inter`) for body, `tabular-nums` for all numeric specs and prices.

## 2. Shared Context Hooks (Always Reuse)
- **Pricing**: `<Price eurAmount={v.priceEur} usdAmount={v.priceUsd} />` or `useCurrency()` from `@/lib/currency-context`.
- **Units**: `useUnits()` from `@/lib/units-context` (`units`, `toggleUnits`, `accelLabel`, `speedUnit`, `distanceUnit`, `weightUnit`, `volumeUnit`, `convertSpeed/Distance/Weight/Volume`, `formatSpeed/Distance/Weight/Volume`).
- **Garage**: `useGarage()` from `@/lib/useGarage` (`garage`, `addToGarage`, `removeFromGarage`, `clearGarage`, `isInGarage`, `garageCount`).
- **Theme**: `useTheme()` from `@/lib/theme-context`.

## 3. 120Hz Performance & Mobile Safety
- Use `m` from `framer-motion` (never `motion`) — `Providers.tsx` wraps the tree in `<LazyMotion features={domAnimation}>`.
- Only animate `transform` and `opacity`; use `.hardware-accelerated`, `.gpu-layer`, and `.contain-card` for heavy lists.
- Never nest `<button>` or `<a>` inside `<Link>` (place card bookmark/compare buttons as siblings inside a `relative` wrapper).
- **Mobile Bottom Clearance**: `MobileNav` occupies `h-[58px]` + safe-area at `z-50`. Floating mobile elements must sit at `bottom-[72px]`+ (`bottom-20`) and respect open `[role="dialog"]` modals.
- **Hydration Safety**: Guard `localStorage`, `sessionStorage`, `window`, and `navigator` behind `useEffect` / `mounted` checks.
