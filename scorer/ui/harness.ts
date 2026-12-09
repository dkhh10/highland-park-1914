// Shared harness of the UI checks (check 5 interaction, check 6 performance): builds the app
// with Vite, serves the production bundle on 127.0.0.1 and launches the system Chrome through
// playwright-core (channel "chrome", as the browser-parity subtest of check 3 does).

import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
export const REPO = resolve(HERE, "..", "..");
export const UI_CONFIG = resolve(REPO, "ui", "vite.config.ts");

export interface Served {
  url: string;
  close(): Promise<void>;
  buildMs: number;
  bundleBytes: number;
}

/** Builds the production bundle and serves it with `vite preview`. */
export async function buildAndServe(opts: { skipBuild?: boolean } = {}): Promise<Served> {
  const vite = await import("vite");
  const t0 = Date.now();
  if (!opts.skipBuild) await vite.build({ configFile: UI_CONFIG, logLevel: "error" });
  const buildMs = Date.now() - t0;
  const { readdirSync, statSync } = await import("node:fs");
  let bundleBytes = 0;
  const walk = (d: string) => {
    for (const n of readdirSync(d)) {
      const p = resolve(d, n);
      if (statSync(p).isDirectory()) walk(p);
      else bundleBytes += statSync(p).size;
    }
  };
  walk(resolve(REPO, "dist", "ui"));
  const server = await vite.preview({ configFile: UI_CONFIG, logLevel: "error", preview: { port: 0, host: "127.0.0.1", strictPort: false } });
  const url = server.resolvedUrls?.local[0];
  if (!url) throw new Error("vite preview did not report a URL");
  return {
    url,
    buildMs,
    bundleBytes,
    close: () => new Promise<void>((ok) => server.httpServer.close(() => ok())),
  };
}

export type Browser = import("playwright-core").Browser;

export async function launchChrome(headless = process.env.HP_HEADED !== "1"): Promise<{ browser: Browser; how: string }> {
  const { chromium } = await import("playwright-core");
  const channel = process.env.HP_UI_CHANNEL ?? "chrome";
  const browser = await chromium.launch({ channel, headless, args: ["--enable-unsafe-webgpu", "--enable-features=Vulkan", "--ignore-gpu-blocklist", ...(process.env.HP_CHROME_EXTRA_ARGS ?? "").split(" ").filter(Boolean)] });
  return { browser, how: `playwright-core channel ${channel}, ${headless ? "headless" : "headed"}, Chrome ${browser.version()}` };
}
