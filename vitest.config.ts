import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["unitTest/**/*.test.ts"],
  },
});
