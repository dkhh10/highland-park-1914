// one-off probe (fe-flash-clear): world box of the obstruction nearest the nominal lamp at R111 and R112
declare const window: any;
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
const REPO = resolve(import.meta.dirname, "../../../../..");
const { buildAndServe, launchChrome } = await import("../../../../../scorer/ui/harness");
const served = await buildAndServe({ skipBuild: true });
const { browser } = await launchChrome();
for (const cam of ["R111", "R112", "R003"]) {
  const cf = JSON.parse(readFileSync(resolve(REPO, "world/cameras", `${cam}.json`), "utf8"));
  const page = await browser.newPage({ viewport: { width: 800, height: 533 } });
  await page.goto(`${served.url}?${new URLSearchParams({ state: cf.state, slice: "magneto", seed: "1", t: "1800", tier: "high", render: "1", matched: cam, photo: "1", diag: "perf" })}`);
  await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.scene().built, null, { timeout: 180000 });
  await page.waitForFunction(() => window.__hp.simNow() >= 1800000, null, { timeout: 180000 });
  await page.evaluate(() => window.__hp.whenIdle(60000));
  await page.waitForFunction(() => window.__hp.lighting().loadStage === "complete", null, { timeout: 300000, polling: 250 });
  await page.evaluate("new Promise((ok) => { let n = 0; const f = () => (++n >= 20 ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })");
  const r = await page.evaluate(() => {
    const L = window.__hpLit; const f = L.flashLamp; const out: any = { lamp: f.world, nominal: f.nominalWorld, name: f.dNominal.name, inst: f.dNominal.instance, cam: null };
    for (const root of L.flashClearRoots) root.traverse((o: any) => {
      if (o.name !== f.dNominal.name) return;
      const g = o.geometry; g.computeBoundingBox();
      const m = o.matrixWorld.clone();
      if (o.isInstancedMesh) { const im = m.clone(); o.getMatrixAt(f.dNominal.instance, im); m.multiply(im); }
      const b = g.boundingBox.clone().applyMatrix4(m);
      out.box = [b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z].map((v: number) => Math.round(v * 1000) / 1000);
      out.parent = o.parent?.name; out.count = o.count;
    });
    return out;
  });
  console.log(cam, JSON.stringify(r));
  await page.close();
}
await browser.close(); await served.close();
