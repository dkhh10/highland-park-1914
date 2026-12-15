// fe-dissolve (D137 ruling 3): the stand-in man's generic poses and the clip -> pose table, from the
// shipped clips. Writes world/src/crowdStandInPoses.ts (code, so the first view fetches no file).
//
//   npx tsx world/tools/gen_standin_poses.ts          write the module
//   npx tsx world/tools/gen_standin_poses.ts --check  exit 1 when the module is stale
//
// Per body and clip: each skinning joint posed at every frame of the clip (bone file rows: pose x
// inverse(bind), applied to the joint's bind position from the near glb's node hierarchy), then the
// mean over the frames; positions normalised to the stand-in's modelled stature (1.75 m). The
// orientation of hips, chest and head: the bone's rotation applied to +Y (up) and +Z (forward), the
// bind pose being upright and facing +Z. Clip means are the mean over the five bodies.
//
// Three generic poses (task: bench work, brace, walking or carrying upright), each the mean of its
// seed clips with the hips moved to x = z = 0. Every clip then takes the pose nearest to its own
// mean (mean joint distance, hips aligned), and an offset that puts the stand-in's hips where the
// clip's mean hips are, with the pelvis turned as the clip's. Derived from assets, not a sourced
// parameter: it places a placeholder for the 1 to 5 s before a body file arrives.
import * as fs from "node:fs";
import { pathToFileURL } from "node:url";
import * as THREE from "three";
import { halfToFloat } from "../src/bonesPack";

const ROOT = decodeURIComponent(new URL("../../", import.meta.url).pathname);
const OUT = ROOT + "world/src/crowdStandInPoses.ts";
const STATURE = 1.75;
const cat = JSON.parse(fs.readFileSync(ROOT + "assets/char/char.worker.anim.json", "utf8"));
const JOINTS: string[] = cat.joints;
/** Joints the stand-in is built from (positions), and those whose frame (up, forward) it uses. */
export const POSE_JOINTS = ["hips", "chest", "neck", "head", "upperarm_L", "forearm_L", "hand_L", "upperarm_R", "forearm_R", "hand_R", "thigh_L", "shin_L", "foot_L", "thigh_R", "shin_R", "foot_R"] as const;
const FRAME_JOINTS = ["hips", "chest", "head"] as const;
const POSES: { name: string; seed: RegExp }[] = [
  { name: "bench", seed: /^(work\.generic|place\.small_part|push\.slide|wait|fasten\.geared_driver\.\w+|fasten\.wrench)\.h27(\.v\d)?$/ },
  { name: "brace", seed: /^fasten\.brace\./ },
  { name: "upright", seed: /^(idle\.stand|walk\.loop|carry\.loop)$/ },
];

type V3 = [number, number, number];
interface ClipMean { body?: string; pos: Record<string, THREE.Vector3>; up: Record<string, THREE.Vector3>; fwd: Record<string, THREE.Vector3> }

function bindPositions(body: string): THREE.Vector3[] {
  const b = fs.readFileSync(ROOT + `assets/char/char.worker.${body}.glb`);
  const jl = b.readUInt32LE(12);
  const j = JSON.parse(b.subarray(20, 20 + jl).toString());
  const nodes = j.nodes as { name: string; translation?: number[]; rotation?: number[]; scale?: number[]; children?: number[] }[];
  const parent = new Map<number, number>();
  nodes.forEach((n, i) => n.children?.forEach((c) => parent.set(c, i)));
  const world = (i: number): THREE.Matrix4 => {
    const n = nodes[i];
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...((n.translation ?? [0, 0, 0]) as V3)), new THREE.Quaternion(...((n.rotation ?? [0, 0, 0, 1]) as [number, number, number, number])), new THREE.Vector3(...((n.scale ?? [1, 1, 1]) as V3)));
    const p = parent.get(i);
    return p === undefined ? m : world(p).multiply(m);
  };
  return JOINTS.map((name) => {
    const i = nodes.findIndex((n) => n.name === `char.worker.${body}/${name}`);
    if (i < 0) throw new Error(`${body}: no joint ${name}`);
    return new THREE.Vector3().setFromMatrixPosition(world(i));
  });
}

/** Per clip: mean posed joint positions and frames, per body (normalised to STATURE), frames listed too. */
function clipMeans(): { means: Map<string, ClipMean[]>; frames: Map<string, Record<string, THREE.Vector3>[]> } {
  const means = new Map<string, ClipMean[]>();
  const frames = new Map<string, Record<string, THREE.Vector3>[]>();
  for (const body of Object.keys(cat.bodies)) {
    const info = cat.bodies[body].bones;
    const k = STATURE / cat.bodies[body].stature_m;
    const bind = bindPositions(body);
    const raw = fs.readFileSync(ROOT + info.file);
    const half = new Uint16Array(raw.buffer, raw.byteOffset, raw.byteLength / 2);
    const W = info.width as number;
    for (const [clip, c] of Object.entries(info.clips as Record<string, { row: number; frames: number }>)) {
      const m: ClipMean = { body, pos: {}, up: {}, fwd: {} };
      for (const n of POSE_JOINTS) m.pos[n] = new THREE.Vector3();
      for (const n of FRAME_JOINTS) (m.up[n] = new THREE.Vector3()), (m.fwd[n] = new THREE.Vector3());
      for (let f = 0; f < c.frames; f++) {
        const fr: Record<string, THREE.Vector3> = {};
        for (const n of POSE_JOINTS) {
          const jj = JOINTS.indexOf(n);
          const e: number[] = [];
          for (let r = 0; r < 3; r++) for (let q = 0; q < 4; q++) e.push(halfToFloat(half[((c.row + f) * W + jj * 3 + r) * 4 + q]));
          const p = bind[jj];
          const v = new THREE.Vector3(e[0] * p.x + e[1] * p.y + e[2] * p.z + e[3], e[4] * p.x + e[5] * p.y + e[6] * p.z + e[7], e[8] * p.x + e[9] * p.y + e[10] * p.z + e[11]).multiplyScalar(k);
          m.pos[n].add(v);
          fr[n] = v;
          if ((FRAME_JOINTS as readonly string[]).includes(n)) {
            m.up[n].add(new THREE.Vector3(e[1], e[5], e[9]));
            m.fwd[n].add(new THREE.Vector3(e[2], e[6], e[10]));
          }
        }
        if (body === "b1") (frames.get(clip) ?? frames.set(clip, []).get(clip)!).push(fr);
      }
      for (const n of POSE_JOINTS) m.pos[n].multiplyScalar(1 / c.frames);
      for (const n of FRAME_JOINTS) m.up[n].normalize(), m.fwd[n].normalize();
      (means.get(clip) ?? means.set(clip, []).get(clip)!).push(m);
    }
  }
  return { means, frames };
}

function average(ms: ClipMean[]): ClipMean {
  const o: ClipMean = { pos: {}, up: {}, fwd: {} };
  for (const n of POSE_JOINTS) o.pos[n] = ms.reduce((s, m) => s.add(m.pos[n]), new THREE.Vector3()).multiplyScalar(1 / ms.length);
  for (const n of FRAME_JOINTS) {
    o.up[n] = ms.reduce((s, m) => s.add(m.up[n]), new THREE.Vector3()).normalize();
    o.fwd[n] = ms.reduce((s, m) => s.add(m.fwd[n]), new THREE.Vector3()).normalize();
  }
  return o;
}

/** Heading (rad, about +Y, 0 = facing +Z) of a forward vector. */
const heading = (v: THREE.Vector3) => Math.atan2(v.x, v.z);

/** The clip mean with its hips moved to x = z = 0 and turned so its pelvis faces +Z. */
function aligned(m: ClipMean): ClipMean {
  const h = m.pos.hips;
  const rot = new THREE.Matrix4().makeRotationY(-heading(m.fwd.hips));
  const o: ClipMean = { pos: {}, up: {}, fwd: {} };
  for (const n of POSE_JOINTS) o.pos[n] = m.pos[n].clone().sub(new THREE.Vector3(h.x, 0, h.z)).applyMatrix4(rot);
  for (const n of FRAME_JOINTS) (o.up[n] = m.up[n].clone().applyMatrix4(rot)), (o.fwd[n] = m.fwd[n].clone().applyMatrix4(rot));
  return o;
}

function distance(a: ClipMean, b: ClipMean): number {
  let s = 0;
  for (const n of POSE_JOINTS) s += a.pos[n].distanceTo(b.pos[n]);
  return s / POSE_JOINTS.length;
}

const r3 = (x: number) => Math.round(x * 1000) / 1000;
const v3 = (v: THREE.Vector3): V3 => [r3(v.x), r3(v.y), r3(v.z)];

/**
 * The module text crowdStandInPoses.ts must hold for the shipped clips, with the pose report (b1).
 * world/test/crowdStandInMan.test.ts compares it with the committed module, so a clip whose frames
 * change (not only a clip added or removed) fails the tests until the tool is re-run.
 */
export function standInPosesModule(): { body: string; report: string[]; summary: string[] } {
const { means } = clipMeans();
const BODIES = Object.keys(cat.bodies);
const CLIP_NAMES = [...means.keys()].sort((x, y) => x.localeCompare(y));
// Each pose: the mean over its seed clips and the five bodies of the per-body clip mean, aligned (hips at x = z = 0, facing +Z).
const poses = POSES.map(({ name, seed }) => {
  const members = CLIP_NAMES.filter((c) => seed.test(c));
  if (!members.length) throw new Error(`pose ${name}: no seed clip`);
  return { name, members, mean: average(members.flatMap((c) => means.get(c)!.map(aligned))) };
});
// Per body (the bodies' clips differ: hips up to 0.3 m apart in z for one clip) and clip: the nearest
// pose, the hips (x, z) in cm and the pelvis heading in centiradians, flat, in CLIP_NAMES order.
const place: Record<string, number[]> = {};
const report: string[] = [];
for (const body of BODIES) {
  place[body] = [];
  for (const clip of CLIP_NAMES) {
    // a body without this clip (some posture variants exist on some bodies only) plays the base clip (crowd.ts variantClip)
    const m = means.get(clip)!.find((x) => x.body === body) ?? means.get(clip.replace(/\.v\d$/, ""))!.find((x) => x.body === body)!;
    const d = poses.map((p) => distance(aligned(m), p.mean));
    const best = d.indexOf(Math.min(...d));
    place[body].push(best, Math.round(m.pos.hips.x * 100), Math.round(m.pos.hips.z * 100), Math.round(heading(m.fwd.hips) * 100));
    if (body === "b1") report.push(`${clip.padEnd(34)} ${poses[best].name.padEnd(8)} d=${d.map((x) => x.toFixed(3)).join("/")}`);
  }
}

const body = `// GENERATED by world/tools/gen_standin_poses.ts from the shipped clips (assets/char/char.worker.anim.json, the bone
// files and the near glb bind poses). Do not edit; re-run the tool. fe-dissolve (D137 ruling 3): the stand-in man's
// generic poses and, per clip, the pose nearest to it and where its hips stand (see the tool's header).

/** Joints a pose gives (posed position, m, stand-in frame: root at the ankles' midpoint on the floor, facing +Z, stature 1.75 m). */
export const STANDIN_POSE_JOINTS = ${JSON.stringify(POSE_JOINTS)} as const;
export type StandInPoseJoint = (typeof STANDIN_POSE_JOINTS)[number];

export interface StandInPose {
  name: string;
  /** Mean posed joint positions over the seed clips, hips at x = z = 0, pelvis facing +Z. */
  pos: Record<StandInPoseJoint, [number, number, number]>;
  /** Up (+Y of the bone) and forward (+Z) of hips, chest and head. */
  up: Record<"hips" | "chest" | "head", [number, number, number]>;
  fwd: Record<"hips" | "chest" | "head", [number, number, number]>;
}

export const STANDIN_POSES: readonly StandInPose[] = ${JSON.stringify(
  poses.map((p) => ({
    name: p.name,
    pos: Object.fromEntries(POSE_JOINTS.map((n) => [n, v3(p.mean.pos[n])])),
    up: Object.fromEntries(FRAME_JOINTS.map((n) => [n, v3(p.mean.up[n])])),
    fwd: Object.fromEntries(FRAME_JOINTS.map((n) => [n, v3(p.mean.fwd[n])])),
  })),
)};

/** Clip names, in the order of STANDIN_PLACE's entries. */
export const STANDIN_CLIPS: readonly string[] = ${JSON.stringify(CLIP_NAMES)};

/**
 * Per body, per clip (STANDIN_CLIPS order), four integers: pose index, hips x and z (cm, at 1.75 m
 * stature), pelvis heading (centiradians, 0 = facing +Z); means over the clip's frames.
 */
export const STANDIN_PLACE: Readonly<Record<string, readonly number[]>> = ${JSON.stringify(place)};
`;
const summary = poses.map((p) => `${p.name}: ${p.members.length} seed clips; hips y ${p.mean.pos.hips.y.toFixed(3)}, head ${v3(p.mean.pos.head).join(",")}`);
return { body, report, summary };
}

/** Path of the committed module (for the test). */
export const STANDIN_POSES_MODULE_PATH = OUT;

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const { body, report, summary } = standInPosesModule();
  if (process.argv.includes("--check")) {
    const cur = fs.existsSync(OUT) ? fs.readFileSync(OUT, "utf8") : "";
    if (cur !== body) {
      console.error("world/src/crowdStandInPoses.ts is stale: run npx tsx world/tools/gen_standin_poses.ts");
      process.exit(1);
    }
    console.log("crowdStandInPoses.ts up to date");
  } else {
    fs.writeFileSync(OUT, body);
    console.log(report.join("\n"));
    for (const s of summary) console.log(s);
    console.log(`wrote ${OUT} (${body.length} bytes)`);
  }
}
