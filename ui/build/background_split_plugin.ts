// Build-time split of the background layer (world/layout/background_se.json) into what the first view
// needs and what only the late assets (world/src/bgLate.ts BG_LATE_ASSETS) need, served as the virtual
// module "virtual:hp-background-layout" (D171 second part B).
//
// Why: the layout file is bundled into the main script, so every placement in it is a first-view byte
// whatever its asset does (machinery pass 33: 72 late placements, +1,426 bytes). The module's default
// export is the file without (a) the placements of late assets, (b) the groups only those placements
// use (no early placement, no man) and (c) the late assets' entries. `lateUrl` points to a JSON file
// `{ placements, groups, assets }` with them, which background.ts loadLate() fetches after the first view.
// Light pass 46: `bgLayoutSha` is the background part of the bake's layout digest over every placement of the file
// (early and late); light pass 47: placement fields only (id, asset, state, at, rotZ), no men, no metadata.
// The layout file stays the single truth (make_background.ts writes it; tests and Blender read it whole).
// Production build: the late file is an emitted asset. Dev server: served at /__hp/background_late.json.

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import type { Plugin } from "vite";
import { BG_LATE_ASSETS } from "../../world/src/bgLate.ts";
import { layoutLines, layoutText, type LayoutPlacement } from "../../world/src/lit/layoutDigest.ts";

/**
 * Light pass 46 (D204 ruling 3): the background part of the layout digest (world/src/lit/layoutDigest.ts), over
 * EVERY placement of the layout file, early and late (light pass 47, D206 ruling 1: the same line rule as the bake and
 * the offline check, so only the fields the bake reads: id, asset, state, at.X/Y/Z, rotZ; the men, the placements'
 * metadata and the file's other fields are not hashed). The runtime holds the env and dressing sets in memory but not the late placements before
 * the first view; it takes this value (the export `bgLayoutSha`) for the background part of the digest it compares
 * with the bake record's layout.bakedWith (envBuild.ts).
 */
export function bgLayoutSha(layout: { placements: unknown[] }): string {
  return createHash("sha256").update(layoutText(layoutLines({}, {}, layout.placements as LayoutPlacement[])), "utf8").digest("hex");
}

interface Layout {
  assets: { id: string }[];
  groups: { id: string }[];
  placements: { asset: string; group: string }[];
  men: { group: string }[];
  [k: string]: unknown;
}
export interface LatePart {
  placements: Layout["placements"];
  groups: Layout["groups"];
  assets: Layout["assets"];
}

/** The layout without what only the late assets need, and that part. */
export function splitBackground(layout: Layout, late: ReadonlySet<string>): { early: Layout; late: LatePart } {
  const isLate = (p: { asset: string }) => late.has(p.asset);
  const earlyP = layout.placements.filter((p) => !isLate(p));
  const lateP = layout.placements.filter(isLate);
  const earlyGroups = new Set([...earlyP.map((p) => p.group), ...layout.men.map((m) => m.group)]);
  const lateGroups = new Set(lateP.map((p) => p.group).filter((g) => !earlyGroups.has(g)));
  return {
    early: { ...layout, placements: earlyP, groups: layout.groups.filter((g) => !lateGroups.has(g.id)), assets: layout.assets.filter((a) => !late.has(a.id)) },
    late: { placements: lateP, groups: layout.groups.filter((g) => lateGroups.has(g.id)), assets: layout.assets.filter((a) => late.has(a.id)) },
  };
}

export function backgroundSplitPlugin(file: string): Plugin {
  const id = "virtual:hp-background-layout";
  const resolved = "\0" + id;
  const DEV_URL = "/__hp/background_late.json";
  let build = false;
  const read = () => JSON.parse(readFileSync(file, "utf8")) as Layout;
  const split = () => splitBackground(read(), BG_LATE_ASSETS);
  return {
    name: "hp-background-split",
    configResolved(c) {
      build = c.command === "build";
    },
    configureServer(server) {
      server.middlewares.use(DEV_URL, (_req, res) => {
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify(split().late));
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
      if (build) url = `import.meta.ROLLUP_FILE_URL_${this.emitFile({ type: "asset", name: "background_se.late.json", source: JSON.stringify(late) })}`;
      return `export default ${JSON.stringify(early)};\nexport const lateUrl = ${url};\nexport const bgLayoutSha = ${JSON.stringify(bgLayoutSha(read()))};\n`;
    },
  };
}
