// The men of the stage (StageModule "men"): who is drawn, in which clip and phase, how fine, and who throws a shadow.
// Who a man is: cast.ts. What he does: timing.ts (shared with the sound). Drawing: crowd.ts, crowdMaterial.ts.
import * as THREE from "three/webgpu";
import type { ManPose, StageContext, StageFrame, StageModule } from "../contract";
import { FT, HALL, JOHN_R } from "../core/plan";
import { SHADOW_LAYER } from "../core/pool";
import { castOf, type Cast, type Wardrobe } from "./cast";
import { CLIPS } from "./clipdata";
import { Crowd, lodAt, type Placed, type Play } from "./crowd";
import { faceOf } from "./face";
import { looksFor } from "./looks";
import { loadCrowdTextures } from "./textures";
import { clipOf, MAX_RATE, numberOf, phaseOf } from "./timing";

interface Man { n: number; cast: Cast; at: Placed; play: Play; from: Play | null; mix: number; x: number; z: number; slot: number; frame: number }
/** Men's height the frustum test and the shadow test use. */
const TALL = 1.95, WIDE = 1.1;
/** Inner face of the window wall, and the height below which light can come through it. */
const WALL = HALL.maxX, WINDOW_TOP = JOHN_R.clearHeight * FT;
/** What lies in the hands of a man in this clip; parts that are carried belong to the cars module. */
export const TOOLS: Partial<Record<keyof typeof CLIPS, "wrench" | "rag">> = { line_wrench: "wrench", frame_low: "wrench", line_low: "wrench", bend_low: "wrench", kneel: "wrench", stand_wipe: "rag" };
/** A change of clip takes this long (s of wall time). */
const FADE = 0.35;
/** Beyond this distance shadows of men are not drawn; nearer than NEAR they come from the finer mesh. */
const SHADOW = 26, NEAR = 7;

/** Loads the crowd file and its maps; also used by the test scene. */
export async function loadCrowd(url: (p: string) => string, shadowLayer: number): Promise<Crowd> {
  const h = await Crowd.header(url("stage/men/crowd.bin")), names = (k: string) => h.parts.filter((p) => p.kind === k).map((p) => p.name.replace(/^head_/, ""));
  return Crowd.load(url("stage/men/crowd.bin"), await loadCrowdTextures((n) => url(`stage/men/${n}`), names("outfit"), names("head"), ["neutral"]), looksFor, 620, shadowLayer);
}
export function wardrobeOf(c: Crowd): Wardrobe { return { outfits: c.parts.filter((p) => p.kind === "outfit").map((p) => ({ body: p.body, foreman: p.foreman, dyes: p.dyes! })), heads: c.parts.filter((p) => p.kind === "head").map((p) => ({ body: p.body, tone: p.tone! })) }; }

export function createModule(): StageModule & { stats(): Record<string, number> } {
  const men = new Map<string, Man>(), fr = new THREE.Frustum(), pv = new THREE.Matrix4(), ball = new THREE.Sphere();
  let ctx: StageContext, crowd: Crowd, outfits: number[] = [], heads: number[] = [], drawn = 0, casters = 0, wall = 0; let wardrobe: Wardrobe; const face = new Float32Array(8), tools = new Map<string, number>();
  /** Can the sun through the window wall reach this man, near enough to the visitor that his shadow is seen? */
  const lit = (p: ManPose): boolean => { const s = ctx.sun.direction, d = Math.max(0, WALL - p.x - 0.5) / s.x; return p.x > WALL ? false : d * s.y < WINDOW_TOP; };
  /** A clip the file does not hold yet falls back to the nearest one it has. */
  const have = (body: string, clip: string): string => { const c = crowd.bodies.get(body)!.h.clips; return c[clip] ? clip : Object.keys(c)[0]; };

  return {
    id: "men",
    async init(c: StageContext) {
      if (!(c.renderer.backend as any).isWebGPUBackend) throw new Error("men need WebGPU (storage buffers in the vertex stage)");
      ctx = c; crowd = await loadCrowd(c.assetUrl, SHADOW_LAYER);
      crowd.parts.forEach((p, i) => (p.kind === "tool" ? tools.set(p.name, i) : (p.kind === "head" ? heads : outfits).push(i))); wardrobe = wardrobeOf(crowd); c.scene.add(crowd.group);
    },
    setYear() { men.clear(); },
    update(f: StageFrame) {
      drawn = casters = 0; if (!f.paused) wall += f.dt; const cam = ctx.camera, e = cam.position, rate = f.paused ? 0 : f.dt * Math.min(f.speed, MAX_RATE);
      cam.updateMatrixWorld(); fr.setFromProjectionMatrix(pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), cam.coordinateSystem); crowd.begin(); const now = crowd.frame;
      for (const p of f.men) {
        let m = men.get(p.id);
        if (!m) { const n = numberOf(p.id), cast = castOf(n, wardrobe); men.set(p.id, (m = { n, cast, at: { x: 0, y: 0, z: 0, heading: 0, scale: cast.scale }, play: { clip: "", phase: 0 }, from: null, mix: 0, x: p.x, z: p.z, slot: -1, frame: -9 })); }
        const part = crowd.parts[outfits[m.cast.outfit]], name = clipOf(p, f.year, f.t), clip = have(part.body, name), made = CLIPS[name].speed, walks = made > 0, gone = Math.hypot(p.x - m.x, p.z - m.z);
        if (m.play.clip !== clip) { if (m.play.clip && m.frame === now - 1) { m.from = { ...m.play }; m.mix = 1; } m.play = { clip, phase: 0.61 * m.n % 1 }; }
        // feet are locked to the way really gone, hands to the clock
        if (walks) m.play.phase += Math.min(gone, 2.2 * Math.max(rate, 1e-3)) / (made * CLIPS[name].seconds * m.at.scale); else m.play.phase = phaseOf(p, f.year, f.t, f.speed);
        if (m.from) { m.mix -= f.dt / FADE; if (m.mix <= 0) m.from = null; }
        m.x = p.x; m.z = p.z; const a = m.at; a.x = p.x; a.y = p.y; a.z = p.z; a.heading = p.heading;
        ball.center.set(p.x, p.y + TALL / 2, p.z); ball.radius = WIDE + 0.15;
        const d = Math.hypot(p.x - e.x, p.y + 1.2 - e.y, p.z - e.z), seen = fr.intersectsSphere(ball), cast = d < SHADOW && lit(p);
        if ((!seen && !cast) || crowd.full) continue;
        const lod = lodAt(d), w = m.mix * m.mix * (3 - 2 * m.mix), slot = crowd.put(part.body, outfits[m.cast.outfit], a, m.play, m.from, m.from ? w : 0, lod < 2 ? faceOf(m.n, wall, name, face) : null, m.cast.tints, lod < 3), before = m.frame === now - 1 ? m.slot : slot;
        m.slot = slot; m.frame = now;
        const tool = TOOLS[name] && lod < 3 ? tools.get(`${TOOLS[name]}_${part.body}`) : undefined; if (tool !== undefined && seen) crowd.draw(tool, lod, slot, before);
        for (const q of [outfits[m.cast.outfit], heads[m.cast.head]]) { if (seen) crowd.draw(q, lod, slot, before); if (cast) crowd.draw(q, d < NEAR ? 2 : 3, slot, before, true); }
        if (seen) drawn++; if (cast) casters++;
      }
      crowd.end();
    },
    stats: () => ({ drawn, casters, draws: crowd.draws, triangles: crowd.triangles }),
    dispose() { crowd?.dispose(); },
  };
}
