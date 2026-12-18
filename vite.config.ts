import adapter from "@sveltejs/adapter-static";
import { vitePreprocess } from "@sveltejs/vite-plugin-svelte";
import { sveltekit } from "@sveltejs/kit/vite";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [
    sveltekit({
      preprocess: vitePreprocess(),
      adapter: adapter({
        pages: "build",
        assets: "build",
        fallback: "404.html",
        precompress: false,
        strict: true,
      }),
    }),
  ],
  build: {
    // vite 8 minifies CSS with Lightning CSS and would emit range media queries
    // (`@media (width>=…)`), which Safari/iOS < 16.4 ignore. Keep the vite 7 CSS baseline.
    cssTarget: ["chrome107", "edge107", "firefox104", "safari16"],
  },
  test: {
    // Unit tests only; the Playwright suite in e2e/ runs via `npm run test:e2e`.
    include: ["src/**/*.test.ts"],
    environment: "node",
    environmentOptions: {
      // DOM tests must never fetch the real tracker: treat script loads as no-op successes.
      happyDOM: {
        settings: {
          disableJavaScriptFileLoading: true,
          handleDisabledFileLoadingAsSuccess: true,
        },
      },
    },
  },
});
