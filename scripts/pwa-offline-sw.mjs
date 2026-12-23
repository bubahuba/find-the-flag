import { generateSW } from "workbox-build";
import path from "node:path";

/** @param {import('workbox-build').ManifestEntry[]} entries */
export function transformPrecacheManifest(entries) {
  return entries.map((e) => {
    let url = e.url;
    if (url.endsWith(".html")) {
      if (url === "index.html") url = "/";
      else url = `/${url.replace(/\.html$/, "")}`;
    } else if (!url.startsWith("/")) {
      url = `/${url}`;
    }
    return { ...e, url };
  });
}

/**
 * Precache the static export after adapter-static (HTML exists only then).
 * @param {{ root: string; outDir?: string }} options
 */
export async function generateOfflineServiceWorker({ root, outDir = "build" }) {
  const globDirectory = path.join(root, outDir);
  const swDest = path.join(globDirectory, "sw.js");

  return generateSW({
    swDest,
    globDirectory,
    globPatterns: ["**/*.{js,css,html,ico,png,json,svg,woff2,webmanifest,jpg}"],
    globIgnores: ["**/sw.js", "**/workbox-*.js"],
    navigateFallback: "/",
    navigateFallbackDenylist: [/^\/_/],
    cleanupOutdatedCaches: true,
    skipWaiting: true,
    clientsClaim: true,
    maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
    manifestTransforms: [
      async (entries) => ({ manifest: transformPrecacheManifest(entries) }),
    ],
  });
}