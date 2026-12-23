import adapter from "@sveltejs/adapter-static";
import { vitePreprocess } from "@sveltejs/vite-plugin-svelte";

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
    adapter: adapter({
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