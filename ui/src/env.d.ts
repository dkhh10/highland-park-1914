/// <reference types="vite/client" />

declare module "virtual:hp-sources" {
  const ledger: Record<string, { id: string; title: string; body: string; section: string; confidence: string | null; rights: string | null }>;
  export default ledger;
}
