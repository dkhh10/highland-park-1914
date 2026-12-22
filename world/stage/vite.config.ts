// Vite config of the showpiece viewer (world/stage). Files under assets/ are served as files/...
// in dev and copied into the build, so StageContext.assetUrl works in both. Its cache lives in
// build/, because node_modules is shared between worktrees.
import { cpSync, createReadStream, existsSync, statSync } from "node:fs";
import { extname, join, normalize, resolve } from "node:path";
import { defineConfig, type Plugin } from "vite";

const REPO = resolve(import.meta.dirname, "..", "..");
const BASIS = resolve(REPO, "node_modules/three/examples/jsm/libs/basis");
const OUT = resolve(REPO, "dist", "stage");
const TYPES: Record<string, string> = { ".glb": "model/gltf-binary", ".json": "application/json", ".ktx2": "image/ktx2", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".js": "text/javascript", ".wasm": "application/wasm", ".bin": "application/octet-stream", ".hdr": "application/octet-stream", ".exr": "application/octet-stream", ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".wav": "audio/wav" };

function files(): Plugin {
  const find = (url: string): string | null => {
    const p = normalize(decodeURIComponent(url.split("?")[0])).replace(/^[/\\]+/, "");
    if (p.startsWith("..")) return null;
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
    },
  };
}

export default defineConfig({
  root: import.meta.dirname,
  base: "./",
  publicDir: false,
  cacheDir: resolve(REPO, "build", "vite-stage"),
  plugins: [files()],
  server: { fs: { allow: [REPO, resolve(REPO, "..", "..", "..")] }, host: "127.0.0.1", port: 5191, hmr: process.env.STAGE_NO_HMR ? false : undefined },
  // three as it is, never bundled apart: two copies of it break the node system
  resolve: { dedupe: ["three"] },
  optimizeDeps: { exclude: ["three"], noDiscovery: true, include: [] },
  worker: { format: "es" },
  build: { outDir: OUT, emptyOutDir: true, target: "es2022", chunkSizeWarningLimit: 3000 },
});
