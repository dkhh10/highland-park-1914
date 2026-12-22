// StageModule "cars": Model T chassis in every stage, stands, trucks, lines, chains, hoists, parts and piles.
import * as THREE from "three/webgpu";
import { KTX2Loader } from "three/examples/jsm/loaders/KTX2Loader.js";
import type { StageContext, StageFrame, StageModule, WalkBlocker, Year } from "../contract";
import { Batch, SHADOW_LAYER, readParts, type Part, type View } from "./batch";
import { GROUPS, HUB_Y, arrivals, groupsOf, spinning, wheelMatrix, wheelsArriving } from "./car";
import { surfaces, type SurfaceSet } from "./surface";

const hash = (n: number): number => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

export function createModule(): StageModule {
  let ctx: StageContext, mats: SurfaceSet, year: Year = "1913", frameNo = 0, cut = true;
  const root = new THREE.Group(); root.name = "cars";
  const batches = new Map<string, Batch>();
  const view: View = { frustum: new THREE.Frustum(), eye: new THREE.Vector3(), focal: 1000, shadowFar: 60, bias: 1 };
  const M = new THREE.Matrix4(), A = new THREE.Matrix4(), B = new THREE.Matrix4(), PV = new THREE.Matrix4(), size = new THREE.Vector2(), eul = new THREE.Euler();
  const roll = new Map<number, number>(), spin = new Map<number, number>();
  let blockers: WalkBlocker[] = [];
  const put = (part: string, key: string | number, m: THREE.Matrix4, seed: number, dirt = 1): void => batches.get(part)?.put(key, m, view, frameNo, seed, dirt, cut);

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
      for (const g of GROUPS) if (has.has(g)) put(g, c.id, M, seed, dirt);
      for (const a of arrivals(c, has)) { B.makeRotationFromEuler(eul.set(a.rx, 0, a.rz)).setPosition(a.x, a.y, a.z).premultiply(M); put(a.group, c.id, B, seed, dirt); }
      const wa = has.has("wheels") ? null : wheelsArriving(c);
      if (has.has("wheels") || wa) for (let i = 0; i < 4; i++) {
        const d = wa ? wa[i] : 0; if (!Number.isFinite(d)) continue;
        let s = spin.get(c.id) ?? 0; if (i === 2 && spinning(c)) spin.set(c.id, (s += dt * 9));
        put(i < 2 ? "wheel_f" : "wheel_r", c.id * 4 + i, wheelMatrix(i, r * (1 + 0.003 * i) + i * 1.7 + seed * 5 + (i > 1 ? s : 0), d, B).premultiply(M), hash(c.id * 4 + i + 0.25), dirt);
      }
      const h = Math.abs(Math.sin(c.heading)) > 0.7 ? [1.75, 0.8] : [0.8, 1.75];
      if (c.y < 1.2) blockers.push({ minX: c.x - h[0], maxX: c.x + h[0], minZ: c.z - h[1], maxZ: c.z + h[1] });
    }
  }

  return {
    id: "cars",
    async init(c) {
      ctx = c;
      const ktx = new KTX2Loader().setTranscoderPath(ctx.assetUrl("basis/")).detectSupport(ctx.renderer as never);
      const tex = async (n: string) => { const t = await ktx.loadAsync(ctx.assetUrl(`stage/cars/${n}.ktx2`)); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace; return t as unknown as THREE.Texture; };
      const [detail, marks, car] = await Promise.all([tex("detail"), tex("marks"), ctx.loadGlb("stage/cars/car.glb")]);
      ktx.dispose();
      mats = surfaces(detail, marks);
      const parts = readParts(car);
      for (const [n, p] of parts) { const b = new Batch(p, mats, n.startsWith("wheel") ? 480 : 220); batches.set(n, b); root.add(b.group); }
      ctx.scene.add(root);
    },
    setYear(y) { year = y; cut = true; roll.clear(); spin.clear(); for (const b of batches.values()) b.forget(); mats.blueWheels.value = y === "1913" ? 1 : 0; },
    update(f) {
      if (f.year !== year) return;
      frameNo++;
      const cam = ctx.camera; cam.updateMatrixWorld();
      view.frustum.setFromProjectionMatrix(PV.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), cam.coordinateSystem, cam.reversedDepth);
      view.eye.setFromMatrixPosition(cam.matrixWorld); ctx.renderer.getDrawingBufferSize(size); view.focal = (size.y / 2) * cam.projectionMatrix.elements[5];
      if (frameNo % 60 === 1) ctx.scene.traverse((o) => { const l = o as THREE.DirectionalLight; if (l.isDirectionalLight && l.castShadow) l.shadow.camera.layers.enable(0), l.shadow.camera.layers.enable(SHADOW_LAYER); });
      blockers = [];
      for (const b of batches.values()) b.begin();
      cars(f);
      for (const b of batches.values()) b.end(frameNo);
      cut = false;
    },
    blockers: () => blockers,
    dispose() { for (const b of batches.values()) b.dispose(); mats?.dispose(); root.removeFromParent(); },
  };
}
export type { Part };
