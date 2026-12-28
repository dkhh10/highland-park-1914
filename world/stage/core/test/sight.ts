// What stands between the eye of a visitor who is on his car and the car itself: every part of the plant as the cars module draws it, and the columns of the hall. For F161 (he stood on top of a platform and saw its boards).
import { readFileSync } from "node:fs";
import * as THREE from "three/webgpu";
import type { CarPose, StageFrame, Year } from "../../contract";
import { parts } from "../../cars/test/parts";
import { Show } from "../../cars/show";
import { local } from "../plan";

const COLUMNS = (JSON.parse(readFileSync("assets/stage/hall/layout.json", "utf8")) as { blockers: Record<Year, number[][]> }).blockers;
/** Of the car: ahead, to the left, height over the car's own floor (m): the frame from the tank to the axle, dash and radiator. */
export const POINTS = [[-0.5, 0, 0.72], [0.1, 0.2, 0.72], [0.1, -0.2, 0.72], [0.7, 0, 0.85], [1.2, 0.25, 0.75], [1.2, -0.25, 0.75]] as const;
interface Thing { part: string; key: string; mesh: THREE.Mesh; centre: THREE.Vector3; r: number }
export class Sight {
  private things: Thing[] = []; private readonly mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); private readonly ray = new THREE.Raycaster(); private readonly show: Show; private z = 0;
  constructor() {
    this.show = new Show(parts, (part, key, m) => {
      const p = parts.get(part); if (!p) return; const centre = p.centre.clone().applyMatrix4(m); if (Math.abs(centre.z - this.z) > 8 + p.radius) return; const mesh = new THREE.Mesh(p.lods[Math.min(1, p.lods.length - 1)] ?? p.lods[0], this.mat); mesh.matrixAutoUpdate = false; mesh.matrix.copy(m); mesh.matrixWorld.copy(m); mesh.updateWorldMatrix = () => undefined;
      this.things.push({ part, key: String(key), mesh, centre, r: p.radius * 1.02 });
    });
  }
  frame(f: StageFrame, eyeZ: number): void { this.things = []; this.z = eyeZ; this.show.frame(f, eyeZ); }
  private first(eye: THREE.Vector3, to: THREE.Vector3, car: number, near = 0): string | null {
    const d = to.clone().sub(eye), L = d.length(); d.divideScalar(L); this.ray.set(eye, d); this.ray.near = near; this.ray.far = L - 0.05; let best = Infinity, what: string | null = null; const q = new THREE.Vector3();
    for (const t of this.things) { if (t.key === String(car) || t.key.startsWith(`${car}/`)) continue; const s = Math.max(0, Math.min(L, q.copy(t.centre).sub(eye).dot(d))); if (q.copy(d).multiplyScalar(s).add(eye).distanceTo(t.centre) > t.r) continue; const h = this.ray.intersectObject(t.mesh, false)[0]; if (h && h.distance < best) { best = h.distance; what = t.part; } }
    return what;
  }
  /** What hides each of the points of the car, null where it is free. */
  hides(at: readonly number[], c: CarPose, year: Year): (string | null)[] {
    const eye = new THREE.Vector3(at[0], at[1], at[2]);
    return POINTS.map(([a, l, y]) => { const [x, z] = local(c.x, c.z, c.heading, a, l), to = new THREE.Vector3(x, c.y + y, z), n = Math.ceil(eye.distanceTo(to) / 0.05); for (let i = 0; i < n; i++) { const q = eye.clone().lerp(to, i / n); if (COLUMNS[year].some((b) => q.x > b[0] && q.x < b[1] && q.z > b[2] && q.z < b[3] && b[1] - b[0] < 0.7 && b[3] - b[2] < 0.7)) return "column"; } return this.first(eye, to, c.id); });
  }
  /** The first thing under his feet (down to 1.2 m under the eye), and right over his head. */
  under(at: readonly number[], car: number): string | null { return this.first(new THREE.Vector3(at[0], at[1], at[2]), new THREE.Vector3(at[0], at[1] - 1.2, at[2]), car); }
}
