import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // l'application est construite une fois avant tous les tests (voir tests/global-build.ts)
    globalSetup: ["tests/global-build.ts"],
    testTimeout: 60000,
    hookTimeout: 300000,
  },
});
