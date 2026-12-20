// Vite's virtual modules as world/src reaches them from the tests (the root tsconfig checks world/test; the
// browser build declares them in ui/src/env.d.ts). Tests mock them with vi.mock.
declare module "virtual:hp-standins" {
  const table: unknown;
  export default table;
}
declare module "virtual:hp-background-layout" {
  const layout: unknown;
  export default layout;
  export const lateUrl: string;
  /** Light pass 46: the background part of the bake's layout digest (ui/build/background_split_plugin.ts). */
  export const bgLayoutSha: string;
}
