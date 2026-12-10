/// <reference types="vite/client" />

declare module "virtual:hp-sources" {
  const ledger: Record<string, { id: string; title: string; body: string; section: string; confidence: string | null; rights: string | null }>;
  export default ledger;
}

/** Short commit (7 hex) of the build and whether tracked files were modified (ui/vite.config.ts `define`). */
declare const __HP_BUILD_COMMIT__: string;
declare const __HP_BUILD_DIRTY__: boolean;
