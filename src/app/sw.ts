import { defaultCache } from "@serwist/next/worker";
import type { PrecacheEntry, SerwistGlobalConfig } from "serwist";
import { Serwist } from "serwist";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: WorkerGlobalScope & {
  __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
};

const manifestEntries = self.__SW_MANIFEST ?? [];
const hasOfflineEntry = manifestEntries.some((entry) =>
  typeof entry === "string" ? entry === "/offline" : entry.url === "/offline"
);

// Tie /offline precache revision to the Next.js build manifest so deployments refresh it cleanly
const buildManifestEntry = manifestEntries.find((entry) => {
  const url = typeof entry === "string" ? entry : entry.url;
  return url.includes("_buildManifest.js");
});
const buildManifestUrl =
  typeof buildManifestEntry === "string" ? buildManifestEntry : buildManifestEntry?.url;
const buildIdSegment = buildManifestUrl?.split("/")[3];
const offlineRevision =
  buildIdSegment ||
  (typeof buildManifestEntry === "object" && buildManifestEntry?.revision) ||
  (manifestEntries.length > 0 ? String(manifestEntries.length) : "1");

const serwist = new Serwist({
  precacheEntries: hasOfflineEntry
    ? manifestEntries
    : [...manifestEntries, { url: "/offline", revision: offlineRevision }],
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: defaultCache,
  fallbacks: {
    entries: [
      {
        url: "/offline",
        matcher({ request }) {
          return request.destination === "document";
        },
      },
    ],
  },
});

serwist.addEventListeners();
