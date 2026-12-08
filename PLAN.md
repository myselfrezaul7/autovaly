# Autovaly — Living Engineering Roadmap (`PLAN.md`)

> **For AI Agents**: Start with [`AGENTS.md`](./AGENTS.md) for project rules and [`docs/PROJECT_MAP.md`](./docs/PROJECT_MAP.md) for the live route/component/data map. Run `npm run context:sync` after structural changes to keep the map current.

## Completed Milestones
- **Core Editorial & Vehicle Database**: 96 vehicles (modern, EVs, timeless classics), 65 full-length articles, 19 curated comparisons, 12 EV spotlights, 18 classic spotlights, all backed by local high-resolution assets.
- **120Hz Sleek Telemetry Engine**: Removed Three.js/WebGL overhead; replaced Aero Studio, Drag Battle, and Garage Vault with GPU-composited CSS/SVG telemetry visualizers.
- **Dynamic Real-Time Hubs & Calculators**: Interactive `/evs` Command Center, `/articles`/`/news`/`/reviews` editorial hubs with saved reading lists, `/vehicles` quick-compare dock & mobile filter drawer, Finance/Lease & EV Charging calculators, and bi-directional article ↔ dossier cross-linking.
- **Next-Gen UX & Personalization**: Global Metric/Imperial (`KM | MI`) unit system, upgraded `⌘K` Command Palette, 30-second Car Matchmaker quiz, Editorial Audio Reader (Web Speech TTS) + Lightbox + Markdown Tables + Verdict Polls, 5-Axis SVG Comparison Radar Chart, and Unified Garage + Reading List hub.
- **Google Play Store (TWA) & PWA Compliance**: Serwist `/offline` fallback hub with cached Garage/Recently Viewed, adaptive `maskable` icons & screenshots in `manifest.ts`, validated `twa-manifest.json` (`com.autovaly.twa`), mobile-first `DomainSaleModal` bottom sheet with TWA suppression, and Data Safety JSON export/erasure controls on `/privacy`.

## Future Roadmap Ideas
- **User Accounts / Cloud Sync**: Optional sync for `My Garage` and `Reading List` across devices.
- **Sanity Live Preview & Webhooks**: Connect `/api/revalidate` to Sanity CMS publish webhooks for zero-rebuild editorial publishing.
- **Playwright Expanded Coverage**: Add E2E specs for Car Matchmaker, `KM | MI` unit persistence, and offline fallback.
