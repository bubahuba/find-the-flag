import adapter from "@sveltejs/adapter-static";
import { vitePreprocess } from "@sveltejs/vite-plugin-svelte";
import { generateOfflineServiceWorker } from "./scripts/pwa-offline-sw.mjs";

/** adapter-static runs after Vite; HTML is on disk only then — rebuild SW with full precache. */
function adapterStaticWithOfflinePwa(options) {
  const base = adapter(options);
  return {
    ...base,
    async adapt(builder) {
      await base.adapt(builder);
      const result = await generateOfflineServiceWorker({
        root: process.cwd(),
        outDir: options.pages ?? "build",
      });
      builder.log.info(
        `Offline PWA: precached ${result.count} files (${Math.round(result.size / 1024)} KiB)`,
      );
      for (const warning of result.warnings ?? []) {
        builder.log.minor(warning);
      }
    },
  };
}

/** @type {import('@sveltejs/kit').Config} */
const config = {
  preprocess: vitePreprocess(),
  onwarn(warning, handler) {
    if (
      warning.code === "const_tag_deprecated" &&
      warning.filename?.includes(".svelte-kit/generated/root.svelte")
    ) {
      return;
    }
    handler(warning);
  },
  kit: {
    adapter: adapterStaticWithOfflinePwa({
      pages: "build",
      assets: "build",
      fallback: undefined,
      precompress: false,
      strict: true,
    }),
    files: {
      assets: "public",
    },
  },
};

export default config;