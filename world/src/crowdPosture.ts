/**
 * Crowd r34 follow-up (D196 ruling 2; QA round 19, D194): working posture by department, as a distribution over the
 * existing posture variants of each clip. Before this, a background man (and a State B line man without a station
 * pattern) took v0, v1 or v2 with a third each (crowd.ts hashVariant), and the State B line men the D015 depth pattern
 * (crowd_stagger.json, read off the scored plates R001 and R108).
 *
 * Source: the historian's count of working posture on the non-scored S001 photographs (hist-caps,
 * docs/research/caps_posture_count.md sections 3.3 and 6.3; ledger "Added by historian (headwear and working
 * posture count)"), 213 men read, the eight scored plates never opened. Shares upright / shallow lean / deep lean:
 * benches and sub-assembly lines 0.50 / 0.41 / 0.08, machine shop 0.68 / 0.30 / 0.02, chassis line 0.57 / 0.27 /
 * 0.10 (each low confidence; upright is an upper bound, the flash exposures stop the work). Elbow on the bench (0 of
 * 213), crouch, seated and in-pit poses (1 each, chassis line) have no clip: their shares are folded into the rest
 * by renormalising (the gap is reported in docs/research/crowd_r34.md).
 *
 * The clips: every at-line clip has three posture variants per body (v0, v1, v2; char_rig.VARIANTS). Their trunk
 * lean is measured on the bone textures (world/tools/posture_lean.ts -> assets/char/char.worker.posture.json). The
 * variants are ranked by that lean, least first; a man's class (upright, shallow, deep) is drawn from his
 * department's shares with his own hash and he plays the variant of that rank. The rank stands for the class: at
 * the 35 in benches every variant leans 7 to 24 deg (the count's "shallow"), so "upright" here means the least-bent
 * of the three, not a trunk within 10 deg of vertical (gap reported). The brace-only variants v3 and v4 (State A
 * brace row, crowd.ts BRACE_ROW) are not ranked.
 *
 * Department of a man (estimate, by what the group's men do; background_se.json groups):
 *  machine shop: machines, far_machines, far_hung_shafting (men at the machines under it), far_block_test
 *    (attendants at the powered test blocks);
 *  benches and sub-assembly: every bench group, the R003 benches, the second pipe line (line2_men), the R006
 *    elevator man, and the simulated magneto line;
 *  chassis line: a transport id containing "chassis" (no chassis man is drawn yet).
 * Appearance and pose only: nothing under sim/ reads this.
 */
import postureRaw from "../../assets/char/char.worker.posture.json";

export type PostureClass = "upright" | "shallow" | "deep";
export type Department = "benches" | "machineShop" | "chassisLine";

export const POSTURE_BY_DEPARTMENT: Record<Department, Record<PostureClass, number>> = {
  benches: { upright: 0.5, shallow: 0.41, deep: 0.08 },
  machineShop: { upright: 0.68, shallow: 0.3, deep: 0.02 },
  chassisLine: { upright: 0.57, shallow: 0.27, deep: 0.1 },
};
export const POSTURE_SOURCE = "S001 non-scored photographs, hist-caps count (docs/research/caps_posture_count.md 3.3, 6.3; D196 ruling 2)";

const MACHINE_GROUPS = new Set(["machines", "far_machines", "far_hung_shafting", "far_block_test", "ff_machines", "ff_block_test"]);

/** Department of a man from his background group (id bg.man.<group>.<nn>) or his line's transport id. */
export function departmentOf(workerId: string, transport?: string): Department {
  const m = /^bg\.man\.(.+)\.\d+$/.exec(workerId);
  if (m) return MACHINE_GROUPS.has(m[1]) ? "machineShop" : "benches";
  if (transport && /chassis/.test(transport)) return "chassisLine";
  return "benches";
}

const POSTURE = postureRaw as unknown as { bodies: Record<string, Record<string, Record<string, number>>> };
const RANKED = ["v0", "v1", "v2"];

/** The clip's variants (v0..v2) on this body ranked by trunk lean, least first; null when the clip has no variants. */
export function rankedVariants(bodyId: string, clip: string, table: { bodies: Record<string, Record<string, Record<string, number>>> } = POSTURE): string[] | null {
  const row = table.bodies[bodyId]?.[clip];
  if (!row) return null;
  const vs = RANKED.filter((v) => row[v] !== undefined);
  if (vs.length === 0) return null;
  return vs.sort((a, b) => row[a] - row[b] || a.localeCompare(b));
}

function fnv1a32(s: string): number {
  let h = 0x811c9dc5;
  for (const b of new TextEncoder().encode(s)) {
    h ^= b;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}
function fmix32(h: number): number {
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

/** His posture draw u = fmix32(fnv1a32(id) ^ 0x2c1b3c6d) / 2^32, in [0, 1). */
export function postureU(workerId: string): number {
  return fmix32((fnv1a32(workerId) ^ 0x2c1b3c6d) >>> 0) / 4294967296;
}

/** The class of a position p in [0, 1) against the department's cumulative shares. */
function classAt(p: number, dept: Department): PostureClass {
  const s = POSTURE_BY_DEPARTMENT[dept];
  const tot = s.upright + s.shallow + s.deep;
  if (p < s.upright / tot) return "upright";
  if (p < (s.upright + s.shallow) / tot) return "shallow";
  return "deep";
}

/**
 * His posture class drawn alone: his own u against the department's cumulative shares. Used for the simulated line
 * men, whose set changes with the run; the background men take backgroundPostureClasses (a quota per department).
 */
export function postureClass(workerId: string, dept: Department): PostureClass {
  return classAt(postureU(workerId), dept);
}

/**
 * Crowd r37 (D205 "upright overshoots"): the classes of a fixed set of men by quota, per department. An independent
 * draw per man (postureClass) realises the shares only up to binomial noise: on main the State B background drew 24 of
 * 44 bench men and 45 of 60 machine-shop men upright (0.545 and 0.75 against 0.50 and 0.68), and every one of them
 * played an upright clip, so the overshoot was the draw itself, not the substitution or the exclusions
 * (docs/research/crowd_r37.md 1). Here the men of each department are ranked by the same u (so the order of men is
 * the old one) and the man of rank i takes the class at the position (i + 0.5) / n: each class gets round(n x
 * cumulative share) men, within half a man of the department's shares.
 */
export function quotaPostureClasses(men: { id: string; dept: Department }[]): Map<string, PostureClass> {
  const out = new Map<string, PostureClass>();
  const by = new Map<Department, { id: string; u: number }[]>();
  for (const m of men) {
    const l = by.get(m.dept) ?? [];
    l.push({ id: m.id, u: postureU(m.id) });
    by.set(m.dept, l);
  }
  for (const [dept, l] of by) {
    l.sort((a, b) => a.u - b.u || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    l.forEach((m, i) => out.set(m.id, classAt((i + 0.5) / l.length, dept)));
  }
  return out;
}

/** The background men of one state ("AB" men are in both), their classes by quotaPostureClasses. */
export function backgroundPostureClasses(men: { id: string; state: string }[], state: "A" | "B"): Map<string, PostureClass> {
  return quotaPostureClasses(men.filter((m) => m.state === "AB" || m.state === state).map((m) => ({ id: m.id, dept: departmentOf(m.id) })));
}

/**
 * Crowd r35 (D198 "upright gap"): the upright variant v5 of the background bench clips (char_rig.py VARIANTS["v5"],
 * UPRIGHT_CLIPS): the man steps in to the bench and works with his trunk within the count's upright class (under
 * 10 deg by the posture_lean.ts measure). It is baked for the background bench clips only, and played only by
 * background men: the simulated line men stand at the magneto line's rails and worker-side troughs, where the step
 * in is not checked, so they keep the ranked variants.
 */
export const UPRIGHT_VARIANT = "v5";

/**
 * Crowd r36 (D204: "deep lean stays missing"): the deep-lean variant v6 of the same background bench clips (char_rig.py
 * VARIANTS["v6"], DEEP_CLIPS): he stands back from the bench and folds at the hips, trunk 35-45 deg by the
 * posture_lean.ts measure. Played by the deep class of background men only, as v5 is by the upright class.
 */
export const DEEP_VARIANT = "v6";

type PostureTable = { bodies: Record<string, Record<string, Record<string, number>>> };

/** True when this body has the upright variant of the clip. */
export function hasUpright(bodyId: string, clip: string, table: PostureTable = POSTURE): boolean {
  return table.bodies[bodyId]?.[clip]?.[UPRIGHT_VARIANT] !== undefined;
}

/** True when this body has the deep variant of the clip. */
export function hasDeep(bodyId: string, clip: string, table: PostureTable = POSTURE): boolean {
  return table.bodies[bodyId]?.[clip]?.[DEEP_VARIANT] !== undefined;
}

/**
 * The posture variant he asks for on this clip (the clip he plays: clipPairing.ts resolvePosturePairing resolves the
 * played clip first, then asks this, then applies the exclusions); null = no variants.
 * Upright: v5 where the clip has it and `background` allows it (background men), else the least-bent ranked variant;
 * shallow: the middle rank; deep: v6 where the clip has it and `background` allows it, else the most-bent rank.
 * `table` (tests): a posture table in place of assets/char/char.worker.posture.json. `cls`: his class when it is
 * already known (background men: backgroundPostureClasses); else his own draw (postureClass).
 */
export function postureVariant(workerId: string, bodyId: string, clip: string, dept: Department, background = false, table: PostureTable = POSTURE, cls?: PostureClass): string | null {
  const r = rankedVariants(bodyId, clip, table);
  if (!r) return null;
  const c = cls ?? postureClass(workerId, dept);
  if (c === "upright" && background && hasUpright(bodyId, clip, table)) return UPRIGHT_VARIANT;
  if (c === "deep" && background && hasDeep(bodyId, clip, table)) return DEEP_VARIANT;
  const k = c === "upright" ? 0 : c === "shallow" ? 1 : 2;
  return r[Math.min(k, r.length - 1)];
}
