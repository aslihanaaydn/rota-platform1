import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  css: {
    preprocessorOptions: {
      scss: {
        // Bootstrap 5 and the inherited Doot theme still expose their public
        // customization API through Sass imports. Keep that legacy boundary
        // isolated until Bootstrap publishes a module-based replacement.
        quietDeps: true,
        silenceDeprecations: [
          "import",
          "if-function",
          "global-builtin",
          "color-functions",
        ],
      },
    },
  },
  server: {
    host: "0.0.0.0",
    port: 5173,
  },
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: ["./src/setupTests.ts"],
    exclude: ["e2e/**", "node_modules/**", "dist/**"],
    fileParallelism: false,
  },
});
