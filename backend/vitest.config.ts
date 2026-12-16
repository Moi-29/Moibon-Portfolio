import { defineConfig } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    // Integration and API tests share one database; run files sequentially.
    fileParallelism: false,
    projects: [
      { extends: true, test: { name: "unit", include: ["tests/unit/**/*.test.ts"], environment: "node" } },
      {
        extends: true,
        test: { name: "integration", include: ["tests/integration/**/*.test.ts"], environment: "node", setupFiles: ["tests/support/setup-integration.ts"], testTimeout: 30_000, hookTimeout: 30_000 },
      },
      {
        extends: true,
        test: { name: "api", include: ["tests/api/**/*.test.ts"], environment: "node", setupFiles: ["tests/support/setup-integration.ts"], testTimeout: 30_000, hookTimeout: 30_000 },
      },
    ],
  },
});
