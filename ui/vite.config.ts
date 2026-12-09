// Vite config of the visitor app. Root is ui/; the sim worker, the scenario and parameter JSON
// under sim/, the world code under world/ and optional assets under assets/ are pulled in from
// the repository root. docs/sources.md is converted to JSON at build time by a virtual module
// (nothing generated is written under ui/ or world/, so the leakage scan sees only source).

import { defineConfig } from "vite";
import { resolve } from "node:path";
import { sourcesPlugin } from "./build/sources_plugin.ts";

const REPO = resolve(import.meta.dirname, "..");

export default defineConfig({
  root: import.meta.dirname,
  base: "./",
  publicDir: false,
  plugins: [sourcesPlugin(resolve(REPO, "docs", "sources.md"))],
  oxc: { jsx: { runtime: "automatic", importSource: "preact" } },
  server: { fs: { allow: [REPO] }, host: "127.0.0.1" },
  worker: { format: "es" },
  build: {
    outDir: resolve(REPO, "dist", "ui"),
    emptyOutDir: true,
    target: "es2022",
    reportCompressedSize: false,
    chunkSizeWarningLimit: 2000,
    // HP_NO_MINIFY=1: readable function names in CPU profiles (scorer/ui/perf_profile.ts); never for a scored build.
    minify: process.env.HP_NO_MINIFY ? false : undefined,
  },
});
