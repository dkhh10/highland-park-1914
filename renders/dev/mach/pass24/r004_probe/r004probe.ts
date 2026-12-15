// R004 stacks probe (machinery pass 24, item 2): on the DEV server, open R004 (State B, t 1800, colour), find the
// meshes of prop.bg.rack_flywheel, print their runtime material, and screenshot variants that change one thing:
//   base | metal0 (metalness 0 on a clone: diffuse only) | castiron (the line flywheels' runtime material)
// Writes build/p24/r004_<variant>.png and prints JSON.  npx tsx build/p24/r004probe.ts [--url ...] [--photo]
declare const window: any;
import { resolve } from "node:path";
import { launchChrome, REPO } from "../../scorer/ui/harness";
const arg = (n: string, d: string) => { const i = process.argv.indexOf(`--${n}`); return i >= 0 ? process.argv[i + 1] : d; };
const url = arg("url", "http://127.0.0.1:5533/");
const photo = process.argv.includes("--photo");
const { browser } = await launchChrome();
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 845 }, deviceScaleFactor: 1 });
  page.on("pageerror", (e) => console.error("pageerror", e.message));
  await page.addInitScript("window.__name = (f) => f;");
  const q = new URLSearchParams({ state: "B", slice: "magneto", seed: "1", t: "1800", tier: "high", render: "1", matched: "R004" });
  if (photo) q.set("photo", "1");
  await page.goto(`${url}?${q}`);
  await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.scene().built, null, { timeout: 400000 });
  await page.waitForFunction((tt: number) => window.__hp.simNow() >= tt, 1800 * 1000, { timeout: 400000 });
  await page.evaluate(() => window.__hp.whenIdle(60000));
  await page.waitForFunction(() => window.__hp.lighting().loadStage === "complete", null, { timeout: 400000, polling: 250 });
  await page.waitForFunction(() => window.__hp.lighting().pendingTextures === 0, null, { timeout: 180000 });
  const frames = (n: number) => page.evaluate(`new Promise((ok) => { let n = 0; const f = () => (++n >= ${n} ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })`);
  await frames(40);
  await page.waitForFunction(() => window.__hp.lighting().settled, null, { timeout: 60000 });
  await frames(4);
  const info = await page.evaluate(() => {
    const w = window.__hpWorld;
    const out: any[] = [];
    const scene = w.scene ?? w.rig?.scene ?? w.renderer?.scene;
    const root = scene ?? (w as any).roots?.static?.parent;
    root.traverse((o: any) => {
      if (!o.isMesh || !/rack_flywheel|flywheel\.screwsdown16/.test(o.name)) return;
      const m = o.material;
      out.push({ name: o.name, count: o.count, visible: o.visible, mat: m.name, type: m.type, metal: m.metalness, rough: m.roughness, color: m.color?.getHexString?.(), slot: m.userData?.slot, mode: m.userData?.litMode ?? m.userData?.mode, hasST: !!o.geometry.getAttribute("lightmapST") });
    });
    return out;
  });
  console.log(JSON.stringify(info, null, 1));
  const shot = (n: string) => page.locator("canvas#world").screenshot({ path: resolve(REPO, `build/p24/r004_${n}${photo ? "_photo" : ""}.png`) });
  await shot("base");
  // variants: the rack's steel pieces bound with another (slot, mode): separates the material from the lighting mode
  for (const [name, slot, mode] of [["steel_probe", "mat.mach.steel_shaft", "probe"], ["castiron_bg", "mat.cast_iron_machined", "bg"], ["castiron_probe", "mat.cast_iron_machined", "probe"], ["steel_bg", "mat.mach.steel_shaft", "bg"]] as const) {
    const ok = await page.evaluate((a: string[]) => {
      const w = window.__hpWorld; let n = 0;
      w.scene.traverse((o: any) => {
        if (!o.isMesh || !/rack_flywheel/.test(o.name)) return;
        o.userData.__orig ??= o.material;
        if (!/steel_shaft/.test(o.userData.__orig.name)) return;
        o.material = w.lit.bind({ name: a[0], side: o.userData.__orig.side, uuid: "probe-" + a[0] }, a[1]); n++;
      });
      return n;
    }, [slot, mode]);
    await frames(8);
    await shot(name);
    console.log("variant", name, "meshes", ok);
  }
} finally {
  await browser.close();
}
