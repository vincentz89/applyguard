import path from "node:path";
import { defineConfig } from "vitest/config";

// Maps '@/*' path alias using import.meta.dirname to satisfy Vite native ESM config loader
export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
    },
  },
});
