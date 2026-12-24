import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: { environment: "node", include: ["src/**/*.test.ts"],
    // Each file starts its own database, which is slow on a busy laptop.
    testTimeout: 30_000, hookTimeout: 60_000 },
});
