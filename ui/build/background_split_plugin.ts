// Build-time split of the background layer (world/layout/background_se.json) into what the first view
// needs and the placements of the late assets (world/src/bgLate.ts BG_LATE_ASSETS), served as the
// virtual module "virtual:hp-background-layout" (D171 second part, B).
//
// Why: the layout file is bundled into the main script, so every placement in it is a first-view byte
// whatever its asset does (machinery pass 33: 72 late placements, +1,426 bytes). The module's default
// export is the file without the late placements; `lateUrl` points to a JSON file
// `{ "placements": [...] }` with the rest, which background.ts loadLate() fetches after the first view.
// The layout file stays the single truth (make_background.ts writes it; tests and Blender read it whole).
// Production build: the late file is an emitted asset. Dev server: served at /__hp/background_late.json.

import { readFileSync } from "node:fs";
import type { Plugin } from "vite";
import { BG_LATE_ASSETS } from "../../world/src/bgLate.ts";

interface Layout {
  placements: { asset: string }[];
  [k: string]: unknown;
}

/** The layout without the late assets' placements, and those placements. */
export function splitBackground(layout: Layout, late: ReadonlySet<string>): { early: Layout; late: Layout["placements"] } {
  const isLate = (p: { asset: string }) => late.has(p.asset);
  return { early: { ...layout, placements: layout.placements.filter((p) => !isLate(p)) }, late: layout.placements.filter(isLate) };
}

export function backgroundSplitPlugin(file: string): Plugin {
  const id = "virtual:hp-background-layout";
  const resolved = "\0" + id;
  const DEV_URL = "/__hp/background_late.json";
  let build = false;
  const split = () => splitBackground(JSON.parse(readFileSync(file, "utf8")) as Layout, BG_LATE_ASSETS);
  return {
    name: "hp-background-split",
    configResolved(c) {
      build = c.command === "build";
    },
    configureServer(server) {
      server.middlewares.use(DEV_URL, (_req, res) => {
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify({ placements: split().late }));
      });
    },
    resolveId(s) {
      return s === id ? resolved : null;
    },
    load(s) {
      if (s !== resolved) return null;
      this.addWatchFile(file);
      const { early, late } = split();
      let url = JSON.stringify(DEV_URL);
      if (build) url = `import.meta.ROLLUP_FILE_URL_${this.emitFile({ type: "asset", name: "background_se.late.json", source: JSON.stringify({ placements: late }) })}`;
      return `export default ${JSON.stringify(early)};\nexport const lateUrl = ${url};\nexport const lateAssets = ${JSON.stringify([...new Set(late.map((p) => p.asset))])};\n`;
    },
  };
}
