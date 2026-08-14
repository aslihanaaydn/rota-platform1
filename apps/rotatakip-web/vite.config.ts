import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

const entryChunkBudgetBytes = 500 * 1024;

const enforceEntryChunkBudget = (): Plugin => ({
  name: "enforce-entry-chunk-budget",
  generateBundle(_options, bundle) {
    for (const output of Object.values(bundle)) {
      if (output.type !== "chunk" || !output.isEntry) continue;
      const size = new TextEncoder().encode(output.code).byteLength;
      if (size > entryChunkBudgetBytes) {
        this.error(
          `Entry chunk ${output.fileName} is ${(size / 1024).toFixed(1)} KB; ` +
            "the initial-load budget is 500 KB.",
        );
      }
    }
  },
});

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), enforceEntryChunkBudget()],
  build: {
    // ExcelJS is an optional, lazy-loaded export surface. Its isolated chunk
    // is larger than the default warning limit, while initial entry chunks
    // remain protected by the explicit budget below.
    chunkSizeWarningLimit: 1000,
  },
});
