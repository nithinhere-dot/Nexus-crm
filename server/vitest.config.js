
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    setupFiles: ["./tests/setup/database.setup.js"],
    fileParallelism: false,
    testTimeout: 10000,
    hookTimeout: 30000,
  },
});
