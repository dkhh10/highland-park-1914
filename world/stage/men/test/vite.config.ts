// Neutral test scene of the men; same plugins as the app because the old workers' code is loaded too.
import { defineConfig, mergeConfig } from "vite";
import { resolve } from "node:path";
import ui from "../../../../ui/vite.config";
const REPO = resolve(import.meta.dirname, "../../../..");
export default mergeConfig(ui as any, defineConfig({ root: import.meta.dirname, server: { fs: { allow: [REPO, resolve(REPO, "../../..")] } }, build: { outDir: resolve(REPO, "build/men/site"), emptyOutDir: true } }));
