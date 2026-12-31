// Vite config of the showpiece viewer (world/stage). Files under assets/ are served as files/...
// in dev and copied into the build, so StageContext.assetUrl works in both. Its cache lives in
// build/, because node_modules is shared between worktrees.
import { cpSync, createReadStream, existsSync, mkdirSync, statSync, writeFileSync } from "node:fs";
import { basename, extname, join, normalize, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { defineConfig, type Plugin } from "vite";
import { BAKED, SHIPPED, bakedFits, isBaked, sourceHash } from "../../tools/stage_source.ts";

const REPO = resolve(import.meta.dirname, "..", "..");
const BASIS = resolve(REPO, "node_modules/three/examples/jsm/libs/basis");
const OUT = resolve(REPO, "dist", "stage");
const TYPES: Record<string, string> = { ".glb": "model/gltf-binary", ".json": "application/json", ".ktx2": "image/ktx2", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".js": "text/javascript", ".wasm": "application/wasm", ".bin": "application/octet-stream", ".hdr": "application/octet-stream", ".exr": "application/octet-stream", ".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".ogg": "audio/ogg", ".wav": "audio/wav" };

/** STAGE_FROM="hall=../stage-hall,cars=../stage-cars": run modules straight from other worktrees, read only. */
const FROM: Record<string, string> = Object.fromEntries((process.env.STAGE_FROM ?? "").split(",").filter(Boolean).map((s) => { const [id, dir] = s.split("="); return [id, resolve(REPO, dir)]; }));

function borrowed(): Plugin {
  const id = "virtual:stage-from";
  return {
    name: "stage-from",
    resolveId: (s) => (s === id ? `\0${id}` : null),
    load: (s) => (s === `\0${id}` ? `export default {${Object.entries(FROM).map(([m, dir]) => `${JSON.stringify(m)}: () => import(${JSON.stringify(join(dir, "world/stage", m, "index.ts"))})`).join(",")}};` : null),
  };
}

function files(): Plugin {
  const find = (url: string): string | null => {
    const p = normalize(decodeURIComponent(url.split("?")[0])).replace(/^[/\\]+/, "");
    if (p.startsWith("..")) return null;
    for (const [m, dir] of Object.entries(FROM)) if (p.startsWith(`stage/${m}/`) && existsSync(join(dir, "assets", p))) return join(dir, "assets", p);
    if (isBaked(p)) return bakedFits(REPO) ? join(REPO, BAKED, basename(p)) : null; // played with other code than this: the page plays them itself
    const f = p.startsWith("basis/") ? join(BASIS, p.slice(6)) : join(REPO, "assets", p);
    return existsSync(f) && statSync(f).isFile() ? f : null;
  };
  return {
    name: "stage-files",
    configureServer(server) {
      server.middlewares.use("/files", (req, res) => {
        const f = find(req.url ?? "");
        if (!f) {
          res.statusCode = 404;
          res.end("not found");
          return;
        }
        res.setHeader("Content-Type", TYPES[extname(f)] ?? "application/octet-stream");
        res.setHeader("Content-Length", statSync(f).size);
        res.setHeader("Cache-Control", "no-cache");
        createReadStream(f).pipe(res);
      });
    },
    closeBundle() {
      // only the stage's own assets ship; a module that needs an older asset copies it into assets/stage/
      if (existsSync(join(REPO, "assets/stage"))) cpSync(join(REPO, "assets/stage"), join(OUT, "files/stage"), { recursive: true });
      cpSync(BASIS, join(OUT, "files/basis"), { recursive: true });
      // the plates of the story (tools/stage_bake.ts), when they are of this code and these scenes
      const to = join(OUT, SHIPPED); mkdirSync(to, { recursive: true }); writeFileSync(join(to, "source.txt"), sourceHash(REPO));
      const r = spawnSync(process.execPath, ["--import", "tsx", join(REPO, "tools/stage_bake.ts"), "--copy"], { cwd: REPO, encoding: "utf8" }); console.log(`${r.stdout}${r.stderr}`.trim());
    },
  };
}

export default defineConfig({
  root: import.meta.dirname,
  base: "./",
  publicDir: false,
  cacheDir: resolve(REPO, "build", "vite-stage"),
  plugins: [files(), borrowed()],
  server: { fs: { allow: [REPO, resolve(REPO, "..", "..", "..")] }, host: "127.0.0.1", port: 5191, hmr: process.env.STAGE_NO_HMR ? false : undefined },
  // three as it is, never bundled apart: two copies of it break the node system
  resolve: { dedupe: ["three"] },
  optimizeDeps: { exclude: ["three"], noDiscovery: true, include: [] },
  // the plants' workers reckon with vectors and matrices only: they get three without its renderers
  worker: { format: "es", plugins: () => [{ name: "three-core", enforce: "pre", resolveId: (s: string) => (s === "three/webgpu" ? resolve(REPO, "node_modules/three/build/three.core.js") : null) }] },
  build: { outDir: OUT, emptyOutDir: true, target: "es2022", chunkSizeWarningLimit: 3000 },
});
