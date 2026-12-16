/// <reference types="vite/client" />

declare module "virtual:hp-sources" {
  const ledger: Record<string, { id: string; title: string; body: string; section: string; confidence: string | null; rights: string | null }>;
  export default ledger;
}

/**
 * world/layout/background_se.json without the placements of BG_LATE_ASSETS (ui/build/background_split_plugin.ts);
 * those are at `lateUrl` as { placements }, fetched by background.ts loadLate().
 */
declare module "virtual:hp-background-layout" {
  const layout: unknown;
  export default layout;
  export const lateUrl: string;
  /** Asset ids that have late placements. */
  export const lateAssets: string[];
}

/** Short commit (7 hex) of the build and whether tracked files were modified (ui/vite.config.ts `define`). */
declare const __HP_BUILD_COMMIT__: string;
declare const __HP_BUILD_DIRTY__: boolean;
