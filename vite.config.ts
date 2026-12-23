import { sveltekit } from "@sveltejs/kit/vite";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    sveltekit(),
    VitePWA({
      devOptions: { enabled: false },
      registerType: "autoUpdate",
      includeAssets: ["app-icons/*.png", "og-image.jpg"],
      manifest: {
        name: "Find the flag!",
        short_name: "Find flag",
        description:
          "Pick every flag that matches the clue — colors, crosses, stars, and more.",
        theme_color: "#0f3d91",
        background_color: "#0b1220",
        display: "fullscreen",
        display_override: ["fullscreen", "standalone"],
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
        globPatterns: ["**/*.{js,css,html,ico,png,json,svg,woff2,webmanifest}"],
      },
    }),
  ],
  server: {
    headers: {
      "Cache-Control": "no-store",
    },
  },
});