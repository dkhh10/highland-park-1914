// The men of the stage (StageModule "men"): who is drawn, in which clip and phase, how fine, and who throws a shadow.
// Who a man is: cast.ts. What he does: timing.ts (shared with the sound). Drawing: crowd.ts, crowdMaterial.ts.
import { hyp, hyp3 } from "../core/hyp";
import * as THREE from "three/webgpu";
import type { ManPose, StageContext, StageFrame, StageModule } from "../contract";
import { FT, HALL, JOHN_R } from "../core/plan";
import { SHADOW_LAYER } from "../core/pool";
import { DOWN as BELOW } from "../core/sunshadow";
import { uBulb } from "../hall/sky";
import { castOf, type Cast, type Wardrobe } from "./cast";
import { CLIPS } from "./clipdata";
import { Crowd, KEEP, lodAt, type Placed, type Play } from "./crowd";
import { DOWN, faceOf, LOAD } from "./face";
import { looksFor } from "./looks";
import { feet, plant, sink, standing, type Feet } from "./feet";
import { ARM_BONES } from "./palm";
import { heftPalm, isHefted, type Hefted } from "../heft";
import { lean, reach, reachUp, stoop, type Aim, type Done, type Rest } from "./reach";
import { FREE, holding, pushedTruck, type Palm } from "../handling";
import { plankAt, underFoot } from "../hoist";
import { stride, strideOf, type Stride } from "./stride";
import { loadCrowdTextures } from "./textures";
import { change, left, shares, turn, type Change } from "./change";
import { climb, pivotOf, stance, stand, stepping, type Spot, type Stance } from "./stance";
import { breathe, eyes, face as turnHead, follow, gaze, glance, strain, visitor, type Gaze } from "./gaze";
import { IDLE, phaseOf, Waits } from "./waits";
import { aside, keepStep, settle, settled, shuffles, steps, numberOf, playOf, STILL, walk, type ClipName, type Gait, type Settle, type Shuffle, type Side } from "./timing";

/** Work at the nut of a wheel; how far he goes down for it at most (m) and how fast (time constant, s; estimates). */
const AT_NUT: ReadonlySet<string> = new Set(["wheel_nut", "wheel_wrench", "wheel_fetch", "wheel_draw"]), LOWEST = 0.32, KNEES = 0.22;
interface Man { n: number; cast: Cast; at: Placed; ch: Change; spot: Spot | null; gait: Gait; side: Side; shuffle: Shuffle; show: Settle; st: Stance; slot: number; frame: number; wait: number; plays: Play[]; /** Where his palms lie on a part, in his own axes, and how much of it still shows. */ aim: { L: Aim | null; R: Aim | null }; /** Height of his root when the grips were taken from the part (m). */ held: number; feet: Feet; legs: Stride; /** How far he is down in his knees for a low hub (m). */ low: number; /** What he leaned in the last picture. */ rest: Rest; /** and for a part that lies or goes lower than the clip has it (m). */ bow: number; /** The way he waits, kept for the moment in which he sets off, and where he looks. */ way: ClipName; gaze: Gaze }
/** Men's height the frustum test and the shadow test use. */
const TALL = 1.95, WIDE = 1.1;
/** Inner face of the window wall, and the height below which light can come through it. */
const WALL = HALL.maxX, WINDOW_TOP = JOHN_R.clearHeight * FT;
/** What lies in the hands of a man in this clip; parts that are carried belong to the cars module. */
export const TOOLS: Partial<Record<keyof typeof CLIPS, "wrench" | "hub_wrench" | "nut" | "bolt" | "rag" | "hammer" | "brace">> = { line_wrench: "wrench", frame_low: "wrench", line_low: "wrench", bend_low: "wrench", kneel: "wrench", stand_tool: "wrench", line_hammer: "hammer", line_tap: "hammer", frame_tap: "hammer", line_brace: "brace", wheel_wrench: "hub_wrench", wheel_draw: "hub_wrench", wheel_nut: "nut", line_fit: "bolt", rail_fit: "bolt", frame_fit: "bolt", low_fit: "bolt", stand_wipe: "rag", wait_wipe: "rag" };
/** Grip of the left hand at rest, per body (m; world/blender/stage/men/crew.py tools prints it). */
const GRIP: Record<string, readonly [number, number, number]> = { A: [0.5266, 1.0106, 0.2874], B: [0.5035, 1.0074, 0.2702], C: [0.4896, 1.006, 0.2599], D: [0.5389, 1.0341, 0.294] };
/** The rag hangs: its bone is where the left grip is in this picture, upright, turned with the man. Fixed to the hand it stood out stiffly when the arm hung and looked like a hole in his trousers (F123). */
export function hang(d: Float32Array, o: number, bones: number, body: string, heading: number, size: number): void {
  const h = o + ARM_BONES.L.hand * 12, g = GRIP[body], t = o + (bones - 1) * 12, c = Math.cos(heading) * size, s = Math.sin(heading) * size, at = [0, 4, 8].map((r) => d[h + r] * g[0] + d[h + r + 1] * g[1] + d[h + r + 2] * g[2] + d[h + r + 3]);
  d.set([c, 0, s, at[0], 0, size, 0, at[1], -s, 0, c, at[2]], t);
}
/** Beyond this distance shadows of men are not drawn; nearer than NEAR they come from the finer mesh. */
const SHADOW = 26, NEAR = 7;

/** Loads the crowd file and its maps; also used by the test scene. */
export async function loadCrowd(url: (p: string) => string, shadowLayer: number, gl = false): Promise<Crowd> {
  const h = await Crowd.header(url("stage/men/crowd.bin")), names = (k: string) => h.parts.filter((p) => p.kind === k).map((p) => p.name.replace(/^head_/, ""));
  return Crowd.load(url("stage/men/crowd.bin"), await loadCrowdTextures((n) => url(`stage/men/${n}`), names("outfit"), names("head"), ["neutral"]), looksFor, 620, shadowLayer, gl);
}
/** Quarter of a second from the clip's hand to the grip and back (men; estimate). */
const FADE = 0.25;
/** A hand's place on the part, seen from the man, so that it goes with him while it fades. */
/** So quickly he goes down for it (m/s; up again half as quickly), and at most so far (m). Estimates. */
const BOW = 0.8, DEEPEST = 0.35;
function aimAt(a: Aim | null, p: Palm | null, m: Pick<Placed, "x" | "y" | "z" | "heading">, dt: number, now: boolean): Aim | null {
  const c = Math.cos(m.heading), s = Math.sin(m.heading), own = (x: number, y: number, z: number): [number, number, number] => [c * x - s * z, y, s * x + c * z];
  if (!p) { if (!a) return null; a.w -= dt / FADE; return a.w > 0 && dt > 0 ? a : null; }
  const w = now ? p.w : Math.min(p.w, (a?.w ?? 0) + dt / FADE);
  return { p: own(p.p[0] - m.x, p.p[1] - m.y, p.p[2] - m.z), out: own(...p.out), fingers: own(...p.fingers), w, shift: p.shift && own(...p.shift) };
}
/** Hands on a radiator or a tank of 1913 that one man takes from the floor and brings. */
function onHeft(part: Hefted, u: number, m: Pick<ManPose, "x" | "z" | "heading">, size: number): { left: Palm; right: Palm } {
  const h = heftPalm(part, u, size), c = Math.cos(m.heading), s = Math.sin(m.heading), turned = (v: readonly [number, number, number], k: 1 | -1): [number, number, number] => [c * v[0] * k + s * v[2], v[1], c * v[2] - s * v[0] * k];
  const hand = (k: 1 | -1): Palm => { const p = turned(h.p, k); return { p: [m.x + p[0], p[1], m.z + p[2]], out: turned(h.out, k), fingers: turned(h.fingers, k), thick: 0, w: h.w }; };
  return { left: hand(1), right: hand(-1) };
}
/** A bare frame of 1914 carried or pushed by three men (core/choreoB.ts): the side member beside each of them, seen from the middle of the car (m, as drawn), and how far apart along it his hands lie (estimate). */
const MEMBER = { side: 0.273, low: 0.559, long: 1.2 } as const, SPREAD = 0.3, HIPS = 0.26;
/** Both his hands under the side member next to him: the inner one beside his hip, the outer one before him. */
function onFrame(m: Pick<ManPose, "x" | "z" | "heading">, cars: StageFrame["cars"]): { left: Palm; right: Palm } | null {
  let c: StageFrame["cars"][number] | null = null, d = 1.9; for (const q of cars) { const e = hyp(q.x - m.x, q.z - m.z); if (e < d && (!q.fitted || !q.fitted.length)) { d = e; c = q; } } if (!c) return null;
  const s = Math.sin(c.heading), k = Math.cos(c.heading), dx = m.x - c.x, dz = m.z - c.z, a = dx * s + dz * k, l = dx * k - dz * s, side = Math.sign(l) * MEMBER.side, f = [Math.sin(m.heading), Math.cos(m.heading)], along = Math.sign(f[0] * s + f[1] * k) || 1, y = c.y + MEMBER.low;
  const at = (q: number): [number, number, number] => { const A = Math.max(-MEMBER.long, Math.min(MEMBER.long, a + along * q)); return [c.x + A * s + side * k, y, c.z + A * k - side * s]; }, ahead = (p: readonly number[]): number => (p[0] - m.x) * f[0] + (p[2] - m.z) * f[1], left = (p: readonly number[]): number => (p[0] - m.x) * f[1] - (p[2] - m.z) * f[0];
  // 1: it lies across his way, a hand at each side of him, behind him when he goes ahead of it. 0: it lies along his way, one hand beside his hip and one before him. Round a corner a hand slides from the one hold to the other; where they lie too far apart it lets go and takes hold again
  const e = Math.max(0, Math.min(1, (0.85 - Math.abs(f[0] * s + f[1] * k)) / 0.7)), across = e * e * (3 - 2 * e), foot = [c.x + a * s + side * k, 0, c.z + a * k - side * s], leftIsNear = left(foot) > 0, leftIsBack = along * (s * f[1] - k * f[0]) < 0;
  const palm = (isLeft: boolean): Palm => {
    const A = isLeft === leftIsBack ? -HIPS : HIPS, B = isLeft === leftIsNear ? -0.02 : SPREAD, slides = Math.abs(A - B) < 0.35, p = at(slides ? B + (A - B) * across : across > 0.5 ? A : B), w = slides ? 1 : Math.min(1, 1.6 * Math.abs(2 * across - 1));
    const F = ahead(p) + (Math.max(0.05, ahead(p)) - ahead(p)) * (1 - across), q = left(p) * (0.6 - 0.3 * across), n = hyp(F, q) || 1; return { p, out: [0, 1, 0], fingers: [(f[0] * F + f[1] * q) / n, 0, (f[1] * F - f[0] * q) / n], thick: 0, w };
  };
  return { left: palm(true), right: palm(false) };
}
const world = (a: Aim, h: number): Aim => { const c = Math.cos(h), s = Math.sin(h), out = (v: readonly [number, number, number]): [number, number, number] => [c * v[0] + s * v[2], v[1], c * v[2] - s * v[0]]; return { p: out(a.p), out: out(a.out), fingers: out(a.fingers), w: a.w, shift: a.shift && out(a.shift) }; };

export function wardrobeOf(c: Crowd): Wardrobe { return { outfits: c.parts.filter((p) => p.kind === "outfit").map((p) => ({ body: p.body, foreman: p.foreman, apron: /^apron/.test(p.name), share: p.share, dyes: p.dyes! })), heads: c.parts.filter((p) => p.kind === "head").map((p) => ({ body: p.body, tone: p.tone!, bare: p.bare })) }; }


/** The plant jumped to another moment (a cut in the walk, a scrub, a reset): then every man is set anew, or he would swing over from where he was (F40). A time lapse is no cut, there `speed` rises along. */
export const isCut = (before: number, f: Pick<StageFrame, "t" | "dt" | "speed">): boolean => { const step = f.t - before; return step < 0 || step > Math.max(500, 1.5 * f.speed * f.dt * 1000); };

/** `load` and `dev` are for tests: the crowd from a file on disk, and every man worked out in every frame, seen or not. */
export function createModule(load: (c: StageContext) => Promise<Crowd> = (c) => loadCrowd(c.assetUrl, SHADOW_LAYER, !(c.renderer.backend as any).isWebGPUBackend)): StageModule & { stats(): Record<string, number>; dev: { all: boolean; /** Off only to measure what they cost. */ feet: boolean; hands: boolean; done: ((p: ManPose, side: "L" | "R", w: number, d: Done) => void) | null; readonly crowd: Crowd; slotOf(id: string): { slot: number; body: string; clip: string; st: Stance } | null } } {
  const dev = { all: false, feet: true, hands: true, done: null as ((p: ManPose, side: "L" | "R", w: number, d: Done) => void) | null, get crowd() { return crowd; }, slotOf: (id: string) => { const m = men.get(id); return m && m.frame === crowd.frame ? { slot: m.slot, body: crowd.parts[outfits[m.cast.outfit]].body, clip: m.ch.clip, plays: m.plays, st: m.st, feet: m.feet } : null; } };
  const waits = new Waits(), men = new Map<string, Man>(), fr = new THREE.Frustum(), pv = new THREE.Matrix4(), ball = new THREE.Sphere();
  let ctx: StageContext, crowd: Crowd, outfits: number[] = [], heads: number[] = [], drawn = 0, casters = 0, wall = 0, clock = NaN; let wardrobe: Wardrobe; const face = new Float32Array(12), tools = new Map<string, number>();
  /** Can the sun through the window wall reach this man, near enough to the visitor that his shadow is seen? */
  const lit = (p: ManPose): boolean => { if (uBulb.value.x > 0) return Math.abs(p.x - BELOW.x) < BELOW.w / 2 + 0.4; const s = ctx.sun.direction, d = Math.max(0, WALL - p.x - 0.5) / s.x; return p.x > WALL ? false : d * s.y < WINDOW_TOP; };
  /** A clip the file does not hold yet falls back to the nearest one it has. */
  const have = (body: string, clip: string): string => { const c = crowd.bodies.get(body)!.h.clips; return c[clip] ? clip : Object.keys(c)[0]; };

  return {
    id: "men", dev,
    async init(c: StageContext) {
      ctx = c; crowd = await load(c);
      crowd.parts.forEach((p, i) => (p.kind === "tool" ? tools.set(p.name, i) : (p.kind === "head" ? heads : outfits).push(i))); wardrobe = wardrobeOf(crowd); c.scene.add(crowd.group);
    },
    setYear() { men.clear(); waits.clear(); ctx.scene.traverse((o) => { if ((o as any).isHallAmbientLight) crowd.room = (o as any).hall; }); },
    update(f: StageFrame) {
      drawn = casters = 0; if (f.anew || isCut(clock, f)) { men.clear(); if (f.idle === undefined) waits.clear(); } clock = f.t; if (!f.paused) wall += f.dt; const cam = ctx.camera, e = cam.position, dt = f.paused ? 0 : f.dt;
      cam.updateMatrixWorld(); fr.setFromProjectionMatrix(pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), cam.coordinateSystem); crowd.begin(); const now = crowd.frame;
      const man = (p: ManPose): Man => {
        let m = men.get(p.id); if (m) return m;
        const n = numberOf(p.id), cast = castOf(n, wardrobe, f.year); men.set(p.id, (m = { n, cast, at: { x: 0, y: 0, z: 0, heading: 0, scale: cast.scale, lx: 0, lz: 0, own: cast.own, wide: cast.wide }, ch: change(), spot: null, gait: { clip: "", phase: 0, x: p.x, z: p.z }, st: stance(), side: { across: 0, on: false }, shuffle: { on: false, x: 0, z: 0 }, show: settle(), slot: -1, frame: -9, wait: 0, plays: [], aim: { L: null, R: null }, held: 0, feet: feet(), legs: strideOf(), low: 0, rest: { x: 0, z: 0 }, bow: 0, way: "wait_shift", gaze: gaze() })); return m;
      };
      waits.plan(f.idle === undefined ? f : { ...f, t: f.idle }, (id) => { const c = castOf(numberOf(id), wardrobe, f.year); return { broad: c.scale * c.wide, tall: c.scale, apron: !!wardrobe.outfits[c.outfit].apron }; });
      for (const p of f.men) {
        const m = man(p);
        // men who stand far off are worked out every second or third frame and drawn from their last block in between; who walks or steps moves in every frame
        const d = hyp3(p.x - e.x, p.y + 1.2 - e.y, p.z - e.z), lod = lodAt(d), every = dev.all || crowd.keep === 1 || lod < 3 || p.speed > STILL || m.st.step >= 0 ? 1 : lod < 4 ? 2 : KEEP, part = crowd.parts[outfits[m.cast.outfit]]; m.wait += dt;
        ball.center.set(p.x, p.y + TALL / 2, p.z); ball.radius = WIDE + 0.15; const seen = dev.all || fr.intersectsSphere(ball), cast = d < SHADOW && lit(p), fresh = (now + m.n) % every === 0 || now - m.frame >= every;
        if (!seen && !cast && (now + m.n) % 4) continue;
        let slot = m.slot, before = m.slot;
        if (fresh) {
          const since = m.wait; m.wait = 0; let now_ = settled(m.show, p, playOf(shuffles(m.shuffle, p, p.x - m.gait.x, p.z - m.gait.z, p.heading, since) ? { ...p, speed: 0 } : p, f.year, f.t, f.speed), since * f.speed, now - m.frame > 6);
          // he waits: in which way, where he leans, whom he turns to
          const way = IDLE.has(now_.clip) ? waits.of(p.id) : null; if (way) { m.way = way.clip; now_ = { clip: way.clip, phase: way.phase }; } else if (IDLE.has(now_.clip)) now_ = { clip: m.way, phase: phaseOf(m.way, m.n, f.t) };
          const name = aside(m.side, now_.clip, p.x - m.gait.x, p.z - m.gait.z, p.heading, since), clip = have(part.body, name);
          if (!m.legs.on) m.legs.quick = m.gait.quick = 1; p.quick = m.gait.quick; walk(m.gait, p, name, since, f.speed, steps(m.side)); m.st.air = m.feet.air;
          // the clips at the nut are made for the hubs of 1914 on the platform (0.66 m). In 1913 the car stands on the floor, its hubs 0.28 m lower: he goes down in his knees by that much, else only his arm did, straight down, and hand and wrench were in his thigh (F108)
          const h_ = p.handling, bends = dev.feet && (lod < 3 || dev.all) && name !== "sit" && f.speed <= 2, nut = bends && h_?.both && AT_NUT.has(name) ? holding(h_, p, f.cars.find((c) => c.id === h_.carId) ?? null).y : NaN, deep = nut === nut ? Math.max(0, Math.min(LOWEST, CLIPS.wheel_nut.hand![1] * m.cast.scale + p.y - nut)) : 0;
          // his arms and his place are for the height that is left when he is down: counted twice, he stood 19 cm nearer, his shoulder over the hub (D488)
          stand(m.st, deep > 0 && p.target ? { ...p, target: [p.target[0], p.target[1] + deep, p.target[2]] } : p, name, m.n, since, m.cast.scale, m.cast.wide, way);
          const was = m.ch.clip; if (turn(m.ch, clip, since, now - m.frame <= crowd.keep)) m.spot = name === "sit" || was === "sit" ? { x: m.at.x, y: m.at.y, z: m.at.z, heading: m.at.heading } : null;
          if (!m.ch.from.length) m.spot = null;
          // feet are locked to the way really gone, hands to the clock
          m.ch.phase = CLIPS[name].speed > 0 ? m.gait.phase : now_.phase;
          keepStep(m.ch.from, name, m.gait.phase);
          if ((!seen && !cast) || crowd.full) continue;
          const a = m.at, s = m.st, step = stepping(s, name), own = 1 - (step ? step.w : 0); a.x = s.x; const walks = CLIPS[name].speed > 0; a.y = p.y - (dev.feet && (lod < 3 || dev.all) && !walks ? sink(m.feet, false, since) : 0); a.z = s.z; a.heading = s.h; a.lx = s.lx; a.lz = s.lz; a.lift = Math.abs(s.lift) > 0.01 ? s.lift : 0; [a.sy, a.sz] = pivotOf(name); a.back = CLIPS[name].back; if (m.spot) climb(m.spot, a, left(m.ch), a);
          const plants = bends && !m.spot;
          m.low = !plants ? 0 : now - m.frame > 6 ? deep : m.low + (deep - m.low) * (1 - Math.exp(-since / KNEES)); if (m.low < 5e-4) m.low = 0; a.y -= m.low;
          shares(m.ch, own, m.plays); if (step) m.plays.push({ clip: have(part.body, "walk"), phase: step.phase, w: step.w });
          slot = crowd.put(part.body, outfits[m.cast.outfit], a, m.plays, lod < 2 ? faceOf(m.n, wall, name, face, m.gaze) : null, m.cast.tints, lod < 3 || dev.all); before = now - m.frame <= every ? m.slot : slot; m.slot = slot; const gap = now - m.frame > 6; m.frame = now;
          strain(m.gaze, m.n, p.handling ? (LOAD[p.handling.phase] ?? 0) : 0, since, gap); if (lod < 2) breathe(crowd.data, slot * crowd.stride * 4, crowd.h.bones, m.gaze);
          // the men of the trucks have one way to bend for all parts: what is missing to the grip he goes down in his knees, never quicker than BOW
          const bowed = m.bow; /* who walks goes on from there: his legs carry his height (stride.ts) */
          { const own_ = plants && !walks && h_?.load ? holding(h_, FREE.has(h_.phase) ? a : p, null) : null, w = slot * crowd.stride * 4, g = (e: Palm | null): Aim | null => { const q = aimAt(null, e, a, since, true); return q && world(q, a.heading); }, most = own_ ? Math.min(DEEPEST, stoop(crowd.data, w, part.body, { L: g(own_.left), R: g(own_.right) })) : 0; m.bow = !plants || walks ? 0 : gap ? most : m.bow + Math.max(-0.5 * BOW * since, Math.min(BOW * since, most - m.bow)); if (m.bow > 0) { a.y -= m.bow; crowd.data[w + crowd.h.bones * 12 + 41] -= m.bow; } }
          // the foot that bears him stays where it stands; a man who climbs or sits is left to his clip
          if (plants && walks) {
            const o = slot * crowd.stride * 4, had = (g: Aim | null): Aim | null => { if (!g || gap) return null; const e = world(g, a.heading); return { ...e, p: [e.p[0], e.p[1] + m.held - a.y, e.p[2]] }; }, top = dev.hands && (m.aim.L || m.aim.R) ? reachUp(crowd.data, o, part.body, { L: had(m.aim.L), R: had(m.aim.R) }) : Infinity;
            a.y += stride(crowd.data, o, o + crowd.h.bones * 12 + 40, part.body, m.legs, m.feet, { x: a.x, y: a.y, z: a.z, heading: a.heading, vx: s.walked && !s.tied ? s.ux : s.vx, vz: s.walked && !s.tied ? s.uz : s.vz, v: p.speed, u: m.gait.u ?? 0, step: m.gait.step ?? 0.7, size: a.scale, broad: a.scale * (a.wide ?? 1), clip, dt: since, top, way: p.way, keeps: s.tied, px: p.x, pz: p.z, down: bowed }, gap, f.year === "1914" && underFoot(p.x, p.z, 1) > 0 ? { y: p.y, at: underFoot } : null); m.gait.quick = m.legs.quick;
          } else if (plants) { m.legs.on = false; m.feet.drop += m.low + m.bow; let top = m.plays[0]; for (const q of m.plays) if (q.w > top.w) top = q; const b = crowd.bodies.get(part.body)!, st = standing(b, part.body, crowd.h.bones, top.clip); plant(crowd.data, slot * crowd.stride * 4, part.body, m.feet, a.x, a.z, st[Math.floor(top.phase * st.length) % st.length], since, gap, s.stands ? { rows: b, bones: crowd.h.bones, clip, phase: m.ch.phase, broad: m.cast.scale * (m.cast.wide ?? 1), s } : null, f.year === "1914" && underFoot(p.x, p.z, 1) > 0 ? { y: p.y, at: underFoot } : null); m.feet.drop -= m.low + m.bow; m.feet.air = 0; } else { m.feet.on = m.legs.on = false; m.feet.drop = m.feet.air = 0; }
          const sees = way?.gaze ?? (lod < 2 && !p.handling && p.speed <= STILL && !IDLE.has(name) ? glance(m.n, wall, p, f.men, f.cars, e) : null); follow(m.gaze, sees, a.x, a.z, a.y + (name === "wait_squat" ? 1 : 1.6) * a.scale, a.heading, since, gap); if (lod < 4 || dev.all) { turnHead(crowd.data, slot * crowd.stride * 4, part.body, m.gaze, a.heading); if (lod < 2) visitor(crowd.data, slot * crowd.stride * 4, m.gaze, e.x - a.x, e.z - a.z, d); }
          // his palms on the part: from the one table (handling.ts), after everything else is in his bones
          const q = p.handling, held = q ? holding(q, FREE.has(q.phase) ? a : p, q.carId === null ? null : f.cars.find((c) => c.id === q.carId) ?? null) : name === "push" || name === "push_stand" ? pushedTruck(a, f.trucks) : p.heft ? onHeft(p.heft.part, p.heft.u, p, a.scale) : f.year === "1914" && p.carrying === "frame" ? onFrame(p, f.cars) : f.year === "1913" && isHefted(p.carrying) && p.action !== "push_truck" && p.op?.includes(".op") ? onHeft(p.carrying, 1, p, a.scale) : null;
          // at the nut his hand, and the tool in it, goes from the nut of the clip to the nut on the axle
          if (held?.right?.shift && CLIPS[name].hand) { const c = Math.cos(a.heading), z = Math.sin(a.heading), [hx, hy, hz] = s.hand, n = held.right.p; held.right.shift = [n[0] - a.x - (c * hx + z * hz) - (a.lx ?? 0) * hy, n[1] - a.y - hy, n[2] - a.z - (c * hz - z * hx) - (a.lz ?? 0) * hy]; }
          m.aim.L = aimAt(m.aim.L, held?.left ?? null, a, since, gap); m.aim.R = aimAt(m.aim.R, held?.right ?? null, a, since, gap); m.held = a.y;
          if (dev.hands && (lod < 3 || dev.all)) { const o = slot * crowd.stride * 4, g = { L: m.aim.L && world(m.aim.L, a.heading), R: m.aim.R && world(m.aim.R, a.heading) }; const own_ = q?.both && !gap ? m.rest : null; if (!own_ || !g.L && !g.R) m.rest.x = m.rest.z = 0; if (g.L || g.R) lean(crowd.data, o, crowd.h.bones, part.body, g, undefined, own_, q?.phase === "start" ? since : Infinity /* only when he lets go of the wheel: while he carries it his legs went into it */); for (const side of ["L", "R"] as const) { const e = g[side]; if (!e) continue; const done = reach(crowd.data, o, part.body, side, e, side === "R" ? crowd.h.bones - 1 : -1); dev.done?.(p, side, e.w, done); } }
          if (lod < 2) { m.gaze.light = Math.max(0, Math.sin(a.heading + m.gaze.yaw)) * Math.max(0, 1 - Math.max(0, WALL - a.x - 4) / 14); eyes(crowd.data, slot * crowd.stride * 4, part.body, m.gaze, a, sees ?? (p.handling || (name in DOWN && CLIPS[name].speed <= 0) ? "hands" : null), since, gap); }
        }
        const held = TOOLS[m.ch.clip as ClipName] ?? (m.ch.clip === "wheel_fetch" && p.handling?.phase === "start" ? "nut" : undefined) /* he brings it from his pocket */, tool = held && lod < 3 ? tools.get(held) : undefined; if (tool !== undefined && held === "rag") hang(crowd.data, slot * crowd.stride * 4, crowd.h.bones, part.body, m.at.heading, m.at.scale); if (tool !== undefined && seen) crowd.draw(tool, lod, slot, before);
        for (const q of [outfits[m.cast.outfit], heads[m.cast.head]]) { if (seen) crowd.draw(q, lod, slot, before); if (cast) crowd.draw(q, d < NEAR ? 2 : 3, slot, before, true); }
        if (seen) drawn++; if (cast) casters++;
      }
      crowd.end();
    },
    stats: () => ({ drawn, casters, draws: crowd.draws, triangles: crowd.triangles }),
    dispose() { crowd?.dispose(); },
  };
}
