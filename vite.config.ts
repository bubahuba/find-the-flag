import { sveltekit } from "@sveltejs/kit/vite";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    sveltekit(),
    VitePWA({
      /* Root-absolute paths — relative `./sw.js` breaks on `/world/*` hard refresh. */
      scope: "/",
      buildBase: "/",
      devOptions: { enabled: false },
      registerType: "autoUpdate",
      includeAssets: ["app-icons/*.png", "og-image.jpg"],
      manifest: {
        id: "/",
        name: "Find the flag!",
        short_name: "Find flag",
        description:
          "Pick every flag that matches the clue — colors, crosses, stars, and more.",
        theme_color: "#0f3d91",
        background_color: "#0b1220",
        /* Fallback when fullscreen is unsupported (iOS, desktop); Android may use fullscreen. */
        display: "standalone",
        display_override: ["fullscreen", "standalone"],
        scope: "/",
        start_url: "/",
        icons: [
          {
            src: "/app-icons/icon-192.png",
            sizes: "192x192",
            type: "image/png",
          },
          {
            src: "/app-icons/icon-512.png",
            sizes: "512x512",
            type: "image/png",
          },
          {
            src: "/app-icons/icon-512-maskable.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
      workbox: {
        /* Precache manifest is finalized in svelte.config.js after adapter-static exports HTML. */
        globPatterns: ["**/*.{js,css,html,ico,png,json,svg,woff2,webmanifest,jpg}"],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        navigateFallback: "/",
        navigateFallbackDenylist: [/^\/_/],
      },
    }),
  ],
  server: {
    headers: {
      "Cache-Control": "no-store",
    },
  },
});