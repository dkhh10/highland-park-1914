// The men of the stage (StageModule "men"): who is drawn, in which clip and phase, how fine, and who throws a shadow.
// Who a man is: cast.ts. What he does: timing.ts (shared with the sound). Drawing: crowd.ts, crowdMaterial.ts.
import * as THREE from "three/webgpu";
import type { ManPose, StageContext, StageFrame, StageModule } from "../contract";
import { FT, HALL, JOHN_R } from "../core/plan";
import { SHADOW_LAYER } from "../core/pool";
import { castOf, type Cast, type Wardrobe } from "./cast";
import { CLIPS } from "./clipdata";
import { Crowd, KEEP, lodAt, type Placed, type Play } from "./crowd";
import { faceOf } from "./face";
import { looksFor } from "./looks";
import { loadCrowdTextures } from "./textures";
import { climb, stance, stand, stepping, type Spot, type Stance } from "./stance";
import { numberOf, playOf, STILL, walk, type ClipName, type Gait } from "./timing";

interface Man { n: number; cast: Cast; at: Placed; clip: string; phase: number; from: Play | null; mix: number; spot: Spot | null; gait: Gait; st: Stance; slot: number; frame: number; wait: number; plays: Play[] }
/** Men's height the frustum test and the shadow test use. */
const TALL = 1.95, WIDE = 1.1;
/** Inner face of the window wall, and the height below which light can come through it. */
const WALL = HALL.maxX, WINDOW_TOP = JOHN_R.clearHeight * FT;
/** What lies in the hands of a man in this clip; parts that are carried belong to the cars module. */
export const TOOLS: Partial<Record<keyof typeof CLIPS, "wrench" | "rag" | "hammer" | "brace">> = { line_wrench: "wrench", frame_low: "wrench", line_low: "wrench", bend_low: "wrench", kneel: "wrench", line_hammer: "hammer", line_tap: "hammer", frame_tap: "hammer", line_brace: "brace", stand_wipe: "rag" };
/** A change of clip takes this long (s of wall time): in work, between two ways of waiting, into the seat of a car or out of it. */
const FADE = 0.35, CALM = 0.85, CLIMB = 0.9;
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
      drawn = casters = 0; if (!f.paused) wall += f.dt; const cam = ctx.camera, e = cam.position, dt = f.paused ? 0 : f.dt;
      cam.updateMatrixWorld(); fr.setFromProjectionMatrix(pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), cam.coordinateSystem); crowd.begin(); const now = crowd.frame;
      for (const p of f.men) {
        let m = men.get(p.id);
        if (!m) { const n = numberOf(p.id), cast = castOf(n, wardrobe); men.set(p.id, (m = { n, cast, at: { x: 0, y: 0, z: 0, heading: 0, scale: cast.scale, lx: 0, lz: 0 }, clip: "", phase: 0, from: null, mix: 0, spot: null, gait: { clip: "", phase: 0, x: p.x, z: p.z }, st: stance(), slot: -1, frame: -9, wait: 0, plays: [] })); }
        // men who stand far off are worked out every second or third frame and drawn from their last block in between; who walks or steps moves in every frame
        const d = Math.hypot(p.x - e.x, p.y + 1.2 - e.y, p.z - e.z), lod = lodAt(d), every = lod < 3 || p.speed > STILL || m.st.step >= 0 ? 1 : lod < 4 ? 2 : KEEP, part = crowd.parts[outfits[m.cast.outfit]]; m.wait += dt;
        ball.center.set(p.x, p.y + TALL / 2, p.z); ball.radius = WIDE + 0.15; const seen = fr.intersectsSphere(ball), cast = d < SHADOW && lit(p), fresh = (now + m.n) % every === 0 || now - m.frame >= every;
        if (!seen && !cast && (now + m.n) % 4) continue;
        let slot = m.slot, before = m.slot;
        if (fresh) {
          const since = m.wait; m.wait = 0; const now_ = playOf(p, f.year, f.t, f.speed), name = now_.clip, clip = have(part.body, name);
          walk(m.gait, p, name, since, f.speed); stand(m.st, p, name, m.n, since, m.cast.scale);
          if (m.clip !== clip) { if (m.clip && now - m.frame <= KEEP) { m.from = { clip: m.clip, phase: m.phase, w: 0 }; m.mix = 1; m.spot = name === "sit" || m.clip === "sit" ? { x: m.at.x, y: m.at.y, z: m.at.z, heading: m.at.heading } : null; } m.clip = clip; }
          // feet are locked to the way really gone, hands to the clock
          m.phase = CLIPS[name].speed > 0 ? m.gait.phase : now_.phase;
          if (m.from) { m.mix -= since / (m.spot ? CLIMB : clip.startsWith("stand") && m.from.clip.startsWith("stand") ? CALM : FADE); if (m.mix <= 0) m.from = m.spot = null; }
          if ((!seen && !cast) || crowd.full) continue;
          const a = m.at, s = m.st, step = stepping(s), left = m.from ? m.mix * m.mix * (3 - 2 * m.mix) : 0, own = 1 - (step ? step.w : 0); a.x = s.x; a.y = p.y; a.z = s.z; a.heading = s.h; a.lx = s.lx; a.lz = s.lz; if (m.spot) climb(m.spot, a, left, a);
          m.plays.length = 0; m.plays.push({ clip, phase: m.phase, w: own * (1 - left) }); if (m.from && left > 0.01) { m.from.w = own * left; m.plays.push(m.from); } else m.plays[0].w = own; if (step) m.plays.push({ clip: have(part.body, "walk"), phase: step.phase, w: step.w });
          slot = crowd.put(part.body, outfits[m.cast.outfit], a, m.plays, lod < 2 ? faceOf(m.n, wall, name, face) : null, m.cast.tints, lod < 3); before = now - m.frame <= every ? m.slot : slot; m.slot = slot; m.frame = now;
        }
        const held = TOOLS[m.clip as ClipName], tool = held && lod < 3 ? tools.get(held === "rag" ? `rag_${part.body}` : held) : undefined; if (tool !== undefined && seen) crowd.draw(tool, lod, slot, before);
        for (const q of [outfits[m.cast.outfit], heads[m.cast.head]]) { if (seen) crowd.draw(q, lod, slot, before); if (cast) crowd.draw(q, d < NEAR ? 2 : 3, slot, before, true); }
        if (seen) drawn++; if (cast) casters++;
      }
      crowd.end();
    },
    stats: () => ({ drawn, casters, draws: crowd.draws, triangles: crowd.triangles }),
    dispose() { crowd?.dispose(); },
  };
}
