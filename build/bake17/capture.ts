// Light pass 13, task 1 (runtime side): open a matched camera on the DEV server (window.__hpWorld is
// exposed there only), wait as scorer/ui/render.ts does, then
//   --export   write the posed men (near: three's own skinning, CPU; far: the bone-texture skinning
//              of FarCrowdMaterial replicated on the CPU) and every visible flow / crowd-tool mesh
//              within RADIUS m as triangle soups: build/bake17/<cam>_export.json + .bin
//   --variants a,b,...  linear radiance captures: colour mode at fixed exposure brackets, decoded
//              through the inverse of the colour map, written as float32 rgb: build/bake17/<cam>_<variant>.f32
// Variants: each is a comma-free token list joined by '+': base (haze off, gtao on), haze, nogtao,
// nokey, nolamps.  Example: --variants base,base+nogtao,haze
//
//   npx tsx build/bake17/capture.ts --url http://127.0.0.1:5481/ --camera R001 --state A --t 1800 --export --variants base,nogtao
declare const window: any;
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import sharp from "sharp";
import { launchChrome, REPO } from "../../scorer/ui/harness";

const arg = (n: string, d: string | null = null) => {
  const i = process.argv.indexOf(`--${n}`);
  return i >= 0 ? process.argv[i + 1] : d;
};
const url = arg("url", "http://127.0.0.1:5481/")!;
const cam = arg("camera", "R001")!;
const state = arg("state", "A")!;
const t = Number(arg("t", "1800"));
const seed = Number(arg("seed", "1"));
const width = Number(arg("width", "1200"));
const radius = Number(arg("radius", "45"));
const variants = (arg("variants", "") ?? "").split(",").filter(Boolean);
const doExport = process.argv.includes("--export");
const photo = process.argv.includes("--photo");
const OUT = resolve(REPO, process.env.B17OUT ?? "build/bake17");
mkdirSync(OUT, { recursive: true });
const isWay = /^W\d+$/.test(cam);
const cf = JSON.parse(readFileSync(resolve(REPO, isWay ? `build/bake17/cams/${cam}.json` : `world/cameras/${cam}.json`), "utf8"));
const FTm = 0.3048;
const wpose = (() => {
  const p = { x: cf.position.X * FTm, y: cf.position.Z * FTm, z: -cf.position.Y * FTm };
  const q = { x: cf.target.X * FTm, y: cf.target.Z * FTm, z: -cf.target.Y * FTm };
  const dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z;
  return { position: [p.x, p.y, p.z], yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)), hfovDeg: cf.hfov_deg };
})();
const height = Math.round(width / (cf.sensorAspect ?? 1.5));

const { browser } = await launchChrome();
try {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  page.on("pageerror", (e) => console.error("pageerror", e.message));
  await page.addInitScript("window.__name = (f) => f;");
  const q = new URLSearchParams({ state, slice: "magneto", seed: String(seed), t: String(t), tier: "high", render: "1" });
  if (!isWay) q.set("matched", cam);
  if (photo) q.set("photo", "1");
  await page.goto(`${url}?${q}`);
  await page.waitForFunction(() => window.__hp?.getState().load.phase === "ready" && window.__hp.scene().built, null, { timeout: 300000 });
  await page.waitForFunction((tt: number) => window.__hp.simNow() >= tt, t * 1000, { timeout: 300000 });
  await page.evaluate(() => window.__hp.whenIdle(60000));
  // bake 17 emptied-station test: --workers <stationId>:<n> through the what-if control (as check_ui C4a)
  const wk = arg("workers", "");
  if (wk) {
    const [stId, n] = wk.split(":");
    await page.evaluate(() => document.body.classList.remove("render-mode"));
    await page.selectOption(`[data-testid="whatif-workers-target"]`, stId);
    await page.fill(`[data-testid="whatif-workers-value"]`, n);
    await page.click(`[data-testid="whatif-workers-apply"]`);
    await page.evaluate(() => window.__hp.whenIdle(60000));
    await page.evaluate(() => document.body.classList.add("render-mode"));
    console.log("workers set", stId, n, "sim t", await page.evaluate(() => window.__hp.simNow()));
  }
  if (isWay) await page.evaluate((x: { position: number[]; yaw: number; pitch: number; hfovDeg: number }) => window.__hp.setPoseFov(x.position, x.yaw, x.pitch, x.hfovDeg), wpose);
  await page.waitForFunction(() => window.__hp.lighting().loadStage === "complete", null, { timeout: 300000, polling: 250 });
  await page.waitForFunction(() => window.__hp.lighting().pendingTextures === 0, null, { timeout: 180000 });
  const frames = (n: number) => page.evaluate(`new Promise((ok) => { let n = 0; const f = () => (++n >= ${n} ? ok(null) : requestAnimationFrame(f)); requestAnimationFrame(f); })`);
  await frames(40);
  await page.waitForFunction(() => window.__hp.lighting().settled, null, { timeout: 60000 });
  await frames(4);
  const lighting = await page.evaluate(() => window.__hp.lighting());
  const info = { cam, state, t, seed, width, height, simNow: await page.evaluate(() => window.__hp.simNow()), stateHash: await page.evaluate(() => window.__hp.stateHash()), lighting, pose: await page.evaluate(() => window.__hp.cameraPose()) };
  writeFileSync(resolve(OUT, `${cam}_runtime_info.json`), JSON.stringify(info, null, 1));
  console.log("ready", cam, "exposure", (lighting as { exposure: number }).exposure);
  if (process.argv.includes("--stats")) {
    await page.evaluate(() => { window.__hpWorld.occStats = {}; });
    await frames(3);
    console.log("occStats", JSON.stringify(await page.evaluate(() => { const s = window.__hpWorld.occStats; window.__hpWorld.occStats = null; return s; })));
  }

  if (doExport) {
    const ex = await page.evaluate((R: number) => {
      const W = window.__hpWorld;
      const crowd = W.crowd;
      const THREE = (W.scene.constructor as { prototype: unknown }) && null; // not needed
      void THREE;
      const camPos = W.rig.camera.getWorldPosition(W.rig.camera.position.clone());
      const lookData: Float32Array = crowd.lookData;
      const LOOK_W = 32;
      const NREG = 16;
      const objs: { name: string; kind: string; man?: string; material?: string; color?: number[]; nv: number; nt: number; off: number; ioff: number }[] = [];
      const posAll: number[] = [];
      const attAll: number[] = []; // per vertex: r, g, b (linear albedo or 0), region, ao, wear, u, v
      const idxAll: number[] = [];
      const visibleChain = (o: any) => {
        for (let x = o; x; x = x.parent) if (!x.visible) return false;
        return true;
      };
      const V = camPos.clone();
      const M = W.rig.camera.matrixWorld.clone().identity();
      const near: any[] = [];
      const far: any[] = [];
      const other: any[] = [];
      crowd.group.traverse((o: any) => {
        if (!visibleChain(o)) return;
        if (o.isSkinnedMesh && o.name.endsWith("_lod0")) near.push(o);
        else if (o.isInstancedMesh && o.userData.crowdFar && o.count > 0) far.push(o);
        else if (o.isMesh && !o.isSkinnedMesh) other.push(o);
      });
      W.roots.flow.traverse((o: any) => {
        if (visibleChain(o) && o.isMesh) other.push(o);
      });
      const v = V.clone();
      const n0 = V.clone();
      // near men
      let manNo = 0;
      for (const m of near) {
        const g = m.geometry;
        const idx = g.index;
        const uv = g.getAttribute("uv");
        const col = g.getAttribute("color");
        const row = m.userData.lookRow ?? 0;
        m.skeleton.update();
        m.updateMatrixWorld(true);
        const det = m.matrixWorld.determinant();
        const used = new Map<number, number>();
        const base = posAll.length / 3;
        const ioff = idxAll.length;
        let inR = false;
        const order: number[] = [];
        for (let k = 0; k < idx.count; k++) {
          const a = idx.getX(k);
          if (!used.has(a)) {
            used.set(a, order.length);
            order.push(a);
          }
        }
        for (const a of order) {
          m.getVertexPosition(a, v);
          v.applyMatrix4(m.matrixWorld);
          if (v.distanceTo(camPos) < R) inR = true;
          posAll.push(v.x, v.y, v.z);
          const region = Math.min(NREG - 1, Math.floor(uv.getX(a) * NREG));
          const o4 = (row * LOOK_W + region) * 4;
          attAll.push(lookData[o4], lookData[o4 + 1], lookData[o4 + 2], region, uv.getY(a), col && col.itemSize >= 4 ? col.getW(a) : 1, 0, 0);
        }
        for (let k = 0; k < idx.count; k += 3) {
          const a = used.get(idx.getX(k))!, b = used.get(idx.getX(k + 1))!, c = used.get(idx.getX(k + 2))!;
          if (det < 0) idxAll.push(base + a, base + c, base + b);
          else idxAll.push(base + a, base + b, base + c);
        }
        if (!inR) {
          posAll.length = base * 3;
          attAll.length = base * 8;
          idxAll.length = ioff;
          continue;
        }
        let root = m;
        while (root.parent && !String(root.name).startsWith("crowd.near.")) root = root.parent;
        objs.push({ name: m.name, kind: "near", man: `near${manNo++}:${root.name}`, nv: order.length, nt: idx.count / 3, off: base, ioff });
      }
      // far men: FarCrowdMaterial skinning on the CPU
      const bodies = crowd.bodies;
      for (const mesh of far) {
        const id = String(mesh.name).replace(/^crowd\.far\./, "").replace(/\.mirrored$/, "");
        const body = bodies[id];
        const set = body.far.find((f: any) => f.mesh === mesh);
        const anim = set.anim.array as Float32Array;
        const Wb = body.width;
        const B = body.bonesF as Float32Array;
        const g = mesh.geometry;
        const P = g.getAttribute("position"), UV = g.getAttribute("uv"), U1 = g.getAttribute("uv1"), SI = g.getAttribute("skinIndex"), SW = g.getAttribute("skinWeight");
        const idx = g.index;
        const im = mesh.instanceMatrix.array as Float32Array;
        mesh.updateMatrixWorld(true);
        const Mi = W.rig.camera.matrixWorld.clone();
        for (let i = 0; i < mesh.count; i++) {
          const rA = Math.round(anim[i * 4]), rB = Math.round(anim[i * 4 + 1]), bl = anim[i * 4 + 2], row = Math.round(anim[i * 4 + 3]);
          Mi.fromArray(im, i * 16).premultiply(mesh.matrixWorld);
          // whole man within R?
          v.set(0, 1, 0).applyMatrix4(Mi);
          if (v.distanceTo(camPos) > R) continue;
          const base = posAll.length / 3;
          const ioff = idxAll.length;
          const shownPiece = (p: number) => lookData[(row * LOOK_W + NREG + p) * 4] > 0.5;
          const hidden = new Uint8Array(P.count);
          for (let a = 0; a < P.count; a++) {
            const px = P.getX(a), py = P.getY(a), pz = P.getZ(a);
            let x = 0, y = 0, z = 0;
            for (let c = 0; c < 4; c++) {
              const w = SW.getComponent(a, c);
              if (w === 0) continue;
              const j = SI.getComponent(a, c) * 3;
              const out = [0, 0, 0];
              for (let k = 0; k < 3; k++) {
                const oa = (rA * Wb + j + k) * 4, ob = (rB * Wb + j + k) * 4;
                const r0 = B[oa] + (B[ob] - B[oa]) * bl, r1 = B[oa + 1] + (B[ob + 1] - B[oa + 1]) * bl, r2 = B[oa + 2] + (B[ob + 2] - B[oa + 2]) * bl, r3 = B[oa + 3] + (B[ob + 3] - B[oa + 3]) * bl;
                out[k] = r0 * px + r1 * py + r2 * pz + r3;
              }
              x += out[0] * w; y += out[1] * w; z += out[2] * w;
            }
            v.set(x, y, z).applyMatrix4(Mi);
            posAll.push(v.x, v.y, v.z);
            const region = Math.min(NREG - 1, Math.floor(UV.getX(a) * NREG));
            const o4 = (row * LOOK_W + region) * 4;
            attAll.push(lookData[o4], lookData[o4 + 1], lookData[o4 + 2], region, UV.getY(a), U1.getX(a), 0, 0);
            hidden[a] = shownPiece(Math.round(U1.getY(a))) ? 0 : 1;
          }
          let nt = 0;
          for (let k = 0; k < idx.count; k += 3) {
            const a = idx.getX(k), b = idx.getX(k + 1), c = idx.getX(k + 2);
            if (hidden[a] || hidden[b] || hidden[c]) continue;
            idxAll.push(base + a, base + b, base + c);
            nt++;
          }
          objs.push({ name: mesh.name, kind: "far", man: `far:${mesh.name}#${i}`, nv: P.count, nt, off: base, ioff });
        }
      }
      // flow units, tools in hands, anything else: plain triangles with the material name
      for (const mesh of other) {
        const g = mesh.geometry;
        const P = g.getAttribute("position");
        const UV = g.getAttribute("uv");
        if (!P) continue;
        const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
        if (!mat || mat.transparent || mat.visible === false) continue;
        mesh.updateMatrixWorld(true);
        const count = mesh.isInstancedMesh ? mesh.count : 1;
        const idx = g.index;
        const nIdx = idx ? idx.count : P.count;
        const Mi = W.rig.camera.matrixWorld.clone();
        for (let i = 0; i < count; i++) {
          if (mesh.isInstancedMesh) Mi.fromArray(mesh.instanceMatrix.array, i * 16).premultiply(mesh.matrixWorld);
          else Mi.copy(mesh.matrixWorld);
          if (g.boundingSphere === null) g.computeBoundingSphere();
          v.copy(g.boundingSphere.center).applyMatrix4(Mi);
          if (v.distanceTo(camPos) > R) continue;
          if (Mi.elements[0] === 0 && Mi.elements[5] === 0 && Mi.elements[10] === 0) continue; // zero-scaled (hidden) instance
          const base = posAll.length / 3;
          const ioff = idxAll.length;
          for (let a = 0; a < P.count; a++) {
            v.set(P.getX(a), P.getY(a), P.getZ(a)).applyMatrix4(Mi);
            posAll.push(v.x, v.y, v.z);
            attAll.push(0, 0, 0, -1, 1, 1, UV ? UV.getX(a) : 0, UV ? UV.getY(a) : 0);
          }
          const det = Mi.determinant();
          for (let k = 0; k < nIdx; k += 3) {
            const a = idx ? idx.getX(k) : k, b = idx ? idx.getX(k + 1) : k + 1, c = idx ? idx.getX(k + 2) : k + 2;
            if (det < 0) idxAll.push(base + a, base + c, base + b);
            else idxAll.push(base + a, base + b, base + c);
          }
          const c = mat.color ? [mat.color.r, mat.color.g, mat.color.b] : [0.5, 0.5, 0.5];
          objs.push({ name: mesh.name, kind: "mesh", material: mat.name, color: c, nv: P.count, nt: nIdx / 3, off: base, ioff });
        }
      }
      void M; void n0;
      const b64 = (a: ArrayBufferLike) => {
        const u = new Uint8Array(a);
        let s = "";
        for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, Array.from(u.subarray(i, i + 0x8000)));
        return btoa(s);
      };
      return { objs, cam: camPos.toArray(), pos: b64(new Float32Array(posAll).buffer), att: b64(new Float32Array(attAll).buffer), idx: b64(new Uint32Array(idxAll).buffer), regions: null };
    }, radius);
    const pos = Buffer.from(ex.pos, "base64");
    const att = Buffer.from(ex.att, "base64");
    const idx = Buffer.from(ex.idx, "base64");
    writeFileSync(resolve(OUT, `${cam}_export.pos.f32`), pos);
    writeFileSync(resolve(OUT, `${cam}_export.att.f32`), att);
    writeFileSync(resolve(OUT, `${cam}_export.idx.u32`), idx);
    writeFileSync(resolve(OUT, `${cam}_export.json`), JSON.stringify({ cam: ex.cam, frame: "three world (y up, z = -plant Y); metres", attLayout: "r g b (linear albedo, men only) region ao wear u v", objs: ex.objs }, null, 0));
    const kinds: Record<string, number> = {};
    for (const o of ex.objs) kinds[o.kind] = (kinds[o.kind] ?? 0) + 1;
    console.log("export", kinds, "verts", pos.length / 12, "tris", idx.length / 12);
  }

  // Linear radiance: colour mode, exposure brackets, inverse colour map (gain 1.25, shoulder 4).
  const E0 = (lighting as { exposure: number }).exposure;
  const brackets = [E0 / 16, E0, E0 * 16, E0 * 256];
  for (const vname of variants) {
    const toks = vname.split("+");
    await page.evaluate((tk: string[]) => {
      const W = window.__hpWorld;
      W.diag({ haze: tk.includes("haze"), gtao: !tk.includes("nogtao"), key: !tk.includes("nokey"), lamps: !tk.includes("nolamps") });
      W.diag({ flashCharge: tk.includes("noflash") ? 0 : null });
      W.diag({ occluders: !tk.includes("noocc"), occSelf: tk.includes("self0") ? 0 : 1, occStatic: !tk.includes("nostatic"), occMen: !tk.includes("nomenocc"), shellNoShadow: tk.includes("shellns"), occTopM: tk.includes("top4") ? 4 : tk.includes("top3") ? 3 : 2, occNoShell: tk.includes("noshell"), flashNoShadow: tk.includes("noshadow") });
      if (tk.includes("nocrowd")) W.diag({ crowd: false });
      else W.diag({ crowd: true });
      // crowd shading terms, toggled on the live materials (diagnosis only, nothing saved):
      //   nocav    near men's colour without the r11 face cavity factor (colorNode = colour x detail x faceCavity -> its first operand)
      //   nocharao the men's baked per-vertex AO off (aoNode null, near and far)
      const nm = W.crowd.nearMat ?? { colorNode: null, aoNode: null };
      if (!W.crowd.nearMat) console.log("NO NEAR MAT");
      const fars = [];
      for (const b of Object.values(W.crowd.bodies) as any[]) for (const f of b.far) fars.push(f.mesh.material);
      const sv = (window.__p13 ??= { col: nm.colorNode, ao: nm.aoNode, farAo: fars.map((m: any) => m.aoNode) });
      const wantCol = tk.includes("nocav") ? sv.col?.aNode : sv.col;
      if (nm.colorNode !== wantCol) { nm.colorNode = wantCol; nm.needsUpdate = true; }
      const wantAo = tk.includes("nocharao") ? null : sv.ao;
      if (nm.aoNode !== wantAo) { nm.aoNode = wantAo; nm.needsUpdate = true; }
      fars.forEach((m: any, i: number) => {
        const w = tk.includes("nocharao") ? null : sv.farAo[i];
        if (m.aoNode !== w) { m.aoNode = w; m.needsUpdate = true; }
      });
      // bake 17 diagnosis: nolineao = the per-state line AO weight 0 (lit.uLineAO)
      if (tk.includes("nolineao")) W.lit.uLineAO.value = 0;
      // nolp = the line probes' weight 0 (coarse grid only)
      if (W.lit.uLineProbes) W.lit.uLineProbes.value = tk.includes("nolp") ? 0 : 1;
      // nogain = the probe light's gain 0 (lightmapped surfaces keep only the bake; specular gone)
      W.lit.uProbeGain.value = tk.includes("nogain") ? 0 : 1;
    }, toks);
    const lin = new Float32Array(width * height * 3).fill(NaN);
    const best = new Float32Array(width * height).fill(-1);
    for (const e of brackets) {
      await page.evaluate((ex: number) => window.__hp.photoTest({ exposure: ex, grain: false }), e);
      await frames(6);
      const png = await page.locator("canvas#world").screenshot({ type: "png" });
      const { data, info: ii } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      if (ii.width !== width || ii.height !== height) throw new Error(`size ${ii.width}x${ii.height}`);
      for (let p = 0; p < width * height; p++) {
        let mx = 0;
        const x3 = [0, 0, 0];
        for (let c = 0; c < 3; c++) {
          const s = data[p * 3 + c] / 255;
          const m = s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
          mx = Math.max(mx, data[p * 3 + c]);
          x3[c] = m / (1.25 - m / 4) / e;
        }
        // take the highest exposure that is not clipped (max channel < 250)
        if (mx < 250 && mx >= 3) {
          lin[p * 3] = x3[0];
          lin[p * 3 + 1] = x3[1];
          lin[p * 3 + 2] = x3[2];
          best[p] = e;
        } else if (best[p] < 0 && mx >= 250) {
          lin[p * 3] = x3[0];
          lin[p * 3 + 1] = x3[1];
          lin[p * 3 + 2] = x3[2];
        }
      }
      if (e === E0) writeFileSync(resolve(OUT, `${cam}_${vname}_preview.png`), png);
    }
    writeFileSync(resolve(OUT, `${cam}_${vname}.f32`), Buffer.from(lin.buffer));
    console.log("variant", vname, "written", JSON.stringify(await page.evaluate(() => { const o = window.__hpWorld.occluders; return o ? { n: o.n, dropped: o.dropped, overflow: o.overflow } : null; })));
  }
  await page.evaluate(() => window.__hp.photoTest({ exposure: 0, grain: true }));
} finally {
  await browser.close();
}
