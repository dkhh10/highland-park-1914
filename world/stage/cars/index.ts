// StageModule "cars": Model T chassis in every stage, stands, trucks, lines, chains, hoists, parts and piles.
import * as THREE from "three/webgpu";
import { KTX2Loader } from "three/examples/jsm/loaders/KTX2Loader.js";
import { HALL, A as ROWS, B as LINES, ZONES, standAt } from "../core/plan";
import type { StageContext, StageFrame, StageModule, WalkBlocker, Year } from "../contract";
import { Batch, SHADOW_LAYER, readParts, type Part, type View } from "./batch";
import { AXLE_Z, FITTED, GROUPS, Shares, HUB_Y, arrivals, groupsOf, spinning, wheelMatrix, wheelsArriving } from "./car";
import { CAP } from "./caps";
import { Loads, Plant, componentOf } from "./plant";
import { surfaces, type SurfaceSet } from "./surface";

const hash = (n: number): number => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

/** ?set=carstats writes the cost of this module to the console. */
const REPORT = typeof location !== "undefined" && location.search.includes("carstats");

export function createModule(): StageModule {
  let ctx: StageContext, mats: SurfaceSet, year: Year = "1913", frameNo = 0, cut = true, plant: Plant;
  const root = new THREE.Group(); root.name = "cars";
  const batches = new Map<string, Batch>();
  const view: View = { frustum: new THREE.Frustum(), eye: new THREE.Vector3(), focal: 1000, shadowFar: 60, shadowX: -Infinity, bias: 1 };
  const M = new THREE.Matrix4(), A = new THREE.Matrix4(), B = new THREE.Matrix4(), PV = new THREE.Matrix4(), size = new THREE.Vector2(), eul = new THREE.Euler();
  const shares = new Shares();
  const roll = new Map<number, number>(), spin = new Map<number, number>();
  let blockers: WalkBlocker[] = [];
  const put = (part: string, key: string | number, m: THREE.Matrix4, seed: number, dirt = 1, old?: THREE.Matrix4): void => batches.get(part)?.put(key, m, view, frameNo, seed, dirt, cut, old);
  /** 1913: a part taken from its kit travels to the car in this time (ms of simulated time; estimate). */
  const REACH_MS = 2600, started = new Map<string, number>(), had = new Map<number, ReadonlySet<string>>();
  const P0 = new THREE.Vector3(), P1 = new THREE.Vector3(), Q0 = new THREE.Quaternion(), Q1 = new THREE.Quaternion(), S1 = new THREE.Vector3();
  function onTheWay(f: StageFrame, c: StageFrame["cars"][number], g: string, home: THREE.Matrix4): THREE.Matrix4 {
    const key = `${c.id}/${g}`, before = had.get(c.id);
    if (before && !before.has(g) && !started.has(key) && f.dt * f.speed < 1) started.set(key, f.t);
    const t0 = started.get(key); if (t0 === undefined) return home;
    const k = (f.t - t0) / REACH_MS;
    if (k >= 1 || k < 0) { if (k > 1.5 || k < 0) started.delete(key); return home; }
    const comp = Object.keys(FITTED).find((q) => FITTED[q].includes(g)), row = Math.abs(c.x - standAt(0).x) < 0.2 ? 0 : 1, i = row * ROWS.perRow + Math.round((standAt(row * ROWS.perRow).z - c.z) / (ROWS.pitchFt * 0.3048));
    const kit = plant.kitAt.get(`kit.${i}.${comp}`), it = comp && plant.loads.unit(comp, 0, "kit").find((q) => q[0] === g);
    if (!kit || !it) return home;
    B.multiplyMatrices(kit, it[1]).decompose(P0, Q0, S1); home.decompose(P1, Q1, S1);
    const e = k * k * (3 - 2 * k); P0.lerp(P1, e); P0.y += 0.55 * Math.sin(Math.PI * Math.min(1, k * 1.15)); Q0.slerp(Q1, e);
    return B.compose(P0, Q0, S1);
  }

  function cars(f: StageFrame): void {
    const dt = f.paused ? 0 : f.dt * f.speed;
    for (const c of f.cars) {
      const seed = hash(c.id), has = groupsOf(f.year, c.stage, c.fitted), dirt = 0.75 + 0.6 * hash(c.id + 0.5);
      const r = ((roll.get(c.id) ?? seed * 6.28) + c.rolled / HUB_Y) % (Math.PI * 2000); roll.set(c.id, r);
      M.makeRotationY(c.heading).setPosition(c.x, c.y, c.z);
      if (f.year === "1914" && c.y > 0.02) {
        // on the rails the front beam and the rear tube are the seats: 6.1 and 3.4 cm under the hub line, which is 3 cm above the rail
        const k = Math.min(1, c.y / 0.27); A.makeRotationX(-0.0106 * k).setPosition(0, 0.0175 * k, 0); M.multiply(A);
      }
      if (c.stage === "started") { const t = f.t / 1000; A.makeTranslation(0.0004 * Math.sin(t * 71 + seed * 9), 0.0005 * Math.sin(t * 83), 0); if (!f.paused) M.multiply(A); }
      for (const g of GROUPS) if (has.has(g)) put(g, c.id, f.year === "1913" ? onTheWay(f, c, g, M) : M, seed, dirt);
      for (const a of arrivals(c, has)) { B.makeRotationFromEuler(eul.set(a.rx, 0, a.rz)).setPosition(a.x, a.y, a.z).premultiply(M); put(a.group, c.id, B, seed, dirt); }
      const wa = has.has("wheels") ? null : wheelsArriving(c);
      if (has.has("wheels") || wa) for (let i = 0; i < 4; i++) {
        const d = wa ? wa[i] : 0; if (!Number.isFinite(d)) continue;
        let s = spin.get(c.id) ?? 0; if (i === 2 && spinning(c, LINES.southZ - c.z - AXLE_Z, ZONES[44].mid - AXLE_Z)) spin.set(c.id, (s += dt * 9));
        put(i < 2 ? "wheel_f" : "wheel_r", c.id * 4 + i, wheelMatrix(i, r * (1 + 0.003 * i) + i * 1.7 + seed * 5 + (i > 1 ? s : 0), d, B).premultiply(M), hash(c.id * 4 + i + 0.25), dirt);
      }
      had.set(c.id, has);
      const h = Math.abs(Math.sin(c.heading)) > 0.7 ? [1.75, 0.8] : [0.8, 1.75];
      if (c.y < 1.2) blockers.push({ minX: c.x - h[0], maxX: c.x + h[0], minZ: c.z - h[1], maxZ: c.z + h[1] });
    }
  }

  return {
    id: "cars",
    async init(c) {
      ctx = c;
      view.bias = { high: 2, medium: 2.6, low: 4 }[c.tier]; view.shadowFar = { high: 60, medium: 40, low: 0 }[c.tier];
      const ktx = new KTX2Loader().setTranscoderPath(ctx.assetUrl("basis/")).detectSupport(ctx.renderer as never);
      const tex = async (n: string) => { const t = await ktx.loadAsync(ctx.assetUrl(`stage/cars/${n}.ktx2`)); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace; return t as unknown as THREE.Texture; };
      const [detail, marks, car, gear] = await Promise.all([tex("detail"), tex("marks"), ctx.loadGlb("stage/cars/car.glb"), ctx.loadGlb("stage/cars/plant.glb")]);
      ktx.dispose();
      mats = surfaces(detail, marks);
      const parts = new Map([...readParts(car), ...readParts(gear)]);
      plant = new Plant(new Loads(parts), put);
      for (const [n, p] of parts) { const b = new Batch(p, mats, CAP[n] ?? 220); batches.set(n, b); root.add(b.group); }
      ctx.scene.add(root);
    },
    setYear(y) { year = y; cut = true; roll.clear(); spin.clear(); started.clear(); had.clear(); plant.forget(); shares.forget(); for (const b of batches.values()) b.forget(); mats.blueWheels.value = y === "1913" ? 1 : 0; },
    update(frame) {
      if (frame.year !== year) return;
      const f: StageFrame = { ...frame, cars: shares.apply(frame) };
      frameNo++;
      const cam = ctx.camera; cam.updateMatrixWorld();
      view.frustum.setFromProjectionMatrix(PV.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), cam.coordinateSystem, cam.reversedDepth);
      view.eye.setFromMatrixPosition(cam.matrixWorld); ctx.renderer.getDrawingBufferSize(size); view.focal = (size.y / 2) * cam.projectionMatrix.elements[5];
      // every camera that draws shadows must see the shadow meshes; the core's sun keeps its maps on plain objects
      if (frameNo < 4 || frameNo % 60 === 1) ctx.scene.traverse((o) => { const L = (o as THREE.DirectionalLight).shadow?.camera?.layers; if (L) { L.enable(0); L.enable(SHADOW_LAYER); } });
      const d = ctx.sun.direction; view.shadowX = d.x > 0.05 && d.y > 0.02 ? HALL.maxX - (3.7 * d.x) / d.y - 1 : -Infinity;
      blockers = [];
      for (const b of batches.values()) b.begin();
      cars(f);
      if (f.year === "1913") plant.year1913(f, blockers); else { plant.eyeZ = view.eye.z; plant.year1914(f, blockers); }
      for (const b of batches.values()) b.end(frameNo);
      if (REPORT && frameNo % 20 === 0) {
        const all = [...batches].map(([n, b]) => [n, b.cost()] as const), sum = [0, 1, 2, 3].map((k) => all.reduce((a, q) => a + q[1][k], 0));
        console.info(`cars ${f.year}: triangles ${sum[0]} + shadow ${sum[1]}, draws ${sum[2]} + ${sum[3]}; ${all.sort((a, b) => b[1][0] + b[1][1] - a[1][0] - a[1][1]).slice(0, 16).map(([n, c]) => `${n} ${Math.round(c[0] / 1000)}k+${Math.round(c[1] / 1000)}k`).join(", ")}`);
      }
      cut = false;
    },
    blockers: () => blockers,
    dispose() { for (const b of batches.values()) b.dispose(); mats?.dispose(); root.removeFromParent(); },
  };
}
export type { Part };
