declare module "virtual:stage-from" {
  const from: Record<string, () => Promise<{ createModule(): import("../contract").StageModule }>>;
  export default from;
}
