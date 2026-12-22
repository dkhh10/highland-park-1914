// Dev server of the hall alone: npx vite --config world/stage/hall/dev/vite.config.ts
import { createReadStream, existsSync, statSync } from "node:fs";
import { extname, join, normalize, resolve } from "node:path";
import { defineConfig } from "vite";
const REPO = resolve(import.meta.dirname, "../../../..");
const TYPES: Record<string, string> = { ".glb": "model/gltf-binary", ".json": "application/json", ".webp": "image/webp", ".bin": "application/octet-stream" };
export default defineConfig({
  root: import.meta.dirname, publicDir: false, cacheDir: resolve(REPO, "build/vite-hall"),
  server: { fs: { allow: [REPO, resolve(REPO, "../../..")] }, host: "127.0.0.1", port: 5197, strictPort: true, hmr: false },
  plugins: [{ name: "files", configureServer(s) { s.middlewares.use("/files", (q, r) => {
    const f = join(REPO, "assets", normalize(decodeURIComponent((q.url ?? "").split("?")[0])));
    if (!existsSync(f) || !statSync(f).isFile()) { r.statusCode = 404; r.end(); return; }
    r.setHeader("Content-Type", TYPES[extname(f)] ?? "application/octet-stream"); createReadStream(f).pipe(r);
  }); } }],
});
