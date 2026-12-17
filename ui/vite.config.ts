// Vite config of the visitor app. Root is ui/; the sim worker, the scenario and parameter JSON
// under sim/, the world code under world/ and optional assets under assets/ are pulled in from
// the repository root. docs/sources.md is converted to JSON at build time by a virtual module
// (nothing generated is written under ui/ or world/, so the leakage scan sees only source).

import { defineConfig } from "vite";
import { resolve } from "node:path";
import { execSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { sourcesPlugin } from "./build/sources_plugin.ts";
import { bonesPlugin } from "./build/bones_plugin.ts";
import { backgroundSplitPlugin } from "./build/background_split_plugin.ts";
import { standInPlugin } from "./build/standin_plugin.ts";

const REPO = resolve(import.meta.dirname, "..");

/**
 * Build commit for the ?perf=1 result code (scorer.md v0.5): `git rev-parse --short=7 HEAD` and
 * whether tracked files are modified (`git status --porcelain --untracked-files=no`).
 */
function buildCommit(): { commit: string; dirty: boolean } {
  try {
    const commit = execSync("git rev-parse --short=7 HEAD", { cwd: REPO, encoding: "utf8" }).trim();
    const dirty = execSync("git status --porcelain --untracked-files=no", { cwd: REPO, encoding: "utf8" }).trim() !== "";
    return { commit, dirty };
  } catch {
    return { commit: "0000000", dirty: true };
  }
}
const BUILD = buildCommit();

/**
 * Diagnosis only (fe-first-draws long-frame attribution): with HP_DIAG_LONGLOG_FILE set, the
 * preview server appends every POST to /__hp_longlog (one JSON line per frame over 100 ms, sent by
 * a bundle built with VITE_HP_DIAG_QUERY containing longlog=1) to that file. Off otherwise.
 */
function longLogPlugin(): import("vite").Plugin {
  return {
    name: "hp-longlog",
    configurePreviewServer(server) {
      const file = process.env.HP_DIAG_LONGLOG_FILE;
      if (!file) return;
      server.middlewares.use("/__hp_longlog", (req, res) => {
        let body = "";
        req.on("data", (c: Buffer) => (body += c.toString("utf8")));
        req.on("end", () => {
          appendFileSync(file, body.replace(/\n/g, " ") + "\n");
          res.statusCode = 204;
          res.end();
        });
      });
    },
  };
}

export default defineConfig({
  root: import.meta.dirname,
  base: "./",
  publicDir: false,
  define: { __HP_BUILD_COMMIT__: JSON.stringify(BUILD.commit), __HP_BUILD_DIRTY__: JSON.stringify(BUILD.dirty) },
  plugins: [sourcesPlugin(resolve(REPO, "docs", "sources.md")), bonesPlugin(resolve(REPO, "assets", "char", "char.worker.anim.json")), backgroundSplitPlugin(resolve(REPO, "world", "layout", "background_se.json")), standInPlugin(REPO, [resolve(REPO, "world", "layout", "background_se.json"), resolve(REPO, "world", "layout", "dressing_se.json")]), longLogPlugin()],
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
