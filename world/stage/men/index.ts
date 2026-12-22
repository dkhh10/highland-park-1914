// The men of the stage (StageModule "men"): who is drawn, in which clip and phase, how fine, and who
// throws a shadow. Format and runtime: men.ts, docs/showpiece/men_format.md.
import * as THREE from "three/webgpu";
import type { ManPose, StageContext, StageFrame, StageModule } from "../contract";
import { FT, HALL, JOHN_R } from "../core/plan";
import { SHADOW_LAYER } from "../core/pool";
import { chooseClip, HAVE, STILL, type Clip } from "./clips";
import { looksFor } from "./looks";
import { lodAt, ManType, newMemory, type ManInstance, type ManMemory } from "./men";
import { loadManTextures, mapsFrom } from "./textures";

/** Stable 0..1 from a man's id: his look and habits are the same in every run. */
export function hash(id: string, k: number): number { let h = 2166136261 ^ k; for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13; return (h >>> 0) / 4294967296; }

interface Man { at: ManInstance; mem: ManMemory; clip: Clip | null; phase: number; x: number; z: number; seen: number }
/** A work clip played at the plant's 60x would be a blur; beyond this the hands no longer follow the clock. */
const MAX_RATE = 2.5;
/** Men's height the frustum test and the shadow test use. */
const TALL = 1.95, WIDE = 0.95;
/** Inner face of the window wall, and the height below which light can come through it. */
const WALL = HALL.maxX, WINDOW_TOP = JOHN_R.clearHeight * FT;

export function createModule(): StageModule & { stats(): Record<string, number>; missing(): [string, number][] } {
  const types = {} as Record<Clip, ManType>, men = new Map<string, Man>(), group = new THREE.Group(), missing = new Map<string, number>();
  let ctx: StageContext, frame = 0, drawn = 0, casters = 0;
  const fr = new THREE.Frustum(), pv = new THREE.Matrix4(), ball = new THREE.Sphere();
  group.name = "men";

  /** Can the sun through the window wall reach this man, near enough to the visitor that his shadow is seen? */
  const lit = (p: ManPose, wall: number, top: number): boolean => { const s = ctx.sun.direction, d = Math.max(0, wall - p.x - 0.5) / s.x; return p.x > wall ? false : d * s.y < top; };

  return {
    id: "men",
    async init(c: StageContext) {
      ctx = c; mapsFrom((n) => c.assetUrl(`stage/men/${n}`));
      await Promise.all((Object.entries(HAVE) as [Clip, string][]).map(async ([clip, m]) => { types[clip] = await ManType.load(c.assetUrl(`stage/men/man_${m}.bin`), await loadManTextures(m), looksFor(m), 620, [2, 3], SHADOW_LAYER); group.add(types[clip].group); }));
      c.scene.add(group); c.gap("men: three men with one clip each; a man changes clothes with what he does");
    },
    setYear() { men.clear(); },
    update(f: StageFrame) {
      frame++; drawn = casters = 0; missing.clear();
      const cam = ctx.camera, e = cam.position, rate = f.paused ? 0 : f.dt * Math.min(f.speed, MAX_RATE);
      cam.updateMatrixWorld(); fr.setFromProjectionMatrix(pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), cam.coordinateSystem);
      for (const t of Object.values(types)) t.begin();
      for (const p of f.men) {
        let m = men.get(p.id);
        if (!m) men.set(p.id, (m = { at: { x: 0, y: 0, z: 0, heading: 0, scale: 0.955 + 0.075 * hash(p.id, 1), phase: 0 }, mem: newMemory(), clip: null, phase: hash(p.id, 2), x: p.x, z: p.z, seen: frame }));
        const c = chooseClip(p), t = types[c.clip], gone = Math.hypot(p.x - m.x, p.z - m.z);
        if (c.missing) missing.set(c.missing, (missing.get(c.missing) ?? 0) + 1);
        if (m.clip !== c.clip) { m.clip = c.clip; m.phase = hash(p.id, 3); }
        // feet are locked to the way really gone, hands to the clock
        const loop = t.h.frames / t.h.fps;
        if (c.hold === null) m.phase += t.h.speed > 0 && p.speed > STILL ? Math.min(gone, 2.2 * Math.max(rate, 1e-3)) / (t.h.speed * loop * m.at.scale) : rate / loop;
        m.x = p.x; m.z = p.z; m.seen = frame;
        const a = m.at; a.x = p.x; a.y = p.y; a.z = p.z; a.heading = p.heading; a.phase = c.hold ?? m.phase;
        ball.center.set(p.x, p.y + TALL / 2, p.z); ball.radius = WIDE + 0.15;
        const d = Math.hypot(p.x - e.x, p.y + 1.2 - e.y, p.z - e.z), seen = fr.intersectsSphere(ball), cast = d < 26 && lit(p, WALL, WINDOW_TOP) ? (d < 8 ? 0 : 1) : -1;
        if (!seen && cast < 0) continue;
        if (seen) drawn++; if (cast >= 0) casters++;
        t.add(a, m.mem, frame, seen ? lodAt(d) : -1, cast);
      }
      for (const t of Object.values(types)) t.end();
    },
    stats: () => ({ drawn, casters, triangles: Object.values(types).reduce((a, t) => a + t.triangles(), 0) }),
    missing: () => [...missing].sort((a, b) => b[1] - a[1]),
    dispose() { group.removeFromParent(); },
  };
}
