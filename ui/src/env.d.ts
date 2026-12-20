/// <reference types="vite/client" />

declare module "virtual:hp-sources" {
  const ledger: Record<string, { id: string; title: string; body: string; section: string; confidence: string | null; rights: string | null }>;
  export default ledger;
}

/**
 * world/layout/background_se.json without the placements of BG_LATE_ASSETS, the groups only they use and those
 * assets' entries (ui/build/background_split_plugin.ts); that part is at `lateUrl` as { placements, groups, assets },
 * fetched by background.ts loadLate().
 */
declare module "virtual:hp-background-layout" {
  const layout: unknown;
  export default layout;
  export const lateUrl: string;
  /** Light pass 46: the background part of the bake's layout digest (ui/build/background_split_plugin.ts). */
  export const bgLayoutSha: string;
}

/**
 * What the background layer's and the dressing's assets are made of (ui/build/standin_plugin.ts): node tree,
 * meshes with their primitives' vertex layout, materials, manifest bounding box. world/src/standIn.ts reads it.
 */
declare module "virtual:hp-standins" {
  const table: unknown;
  export default table;
}

/** Short commit (7 hex) of the build and whether tracked files were modified (ui/vite.config.ts `define`). */
declare const __HP_BUILD_COMMIT__: string;
declare const __HP_BUILD_DIRTY__: boolean;
