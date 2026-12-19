// Seeded placement variety of the background men (crowd r07; QA round 07: bench men evenly spaced and
// all square to the bench where the plates show them packed and turned). Pure, no three.js.

/** Seeded shift along a bench row (m); bench pitch in the layer is 1.52 m, so two men stay at least 0.92 m apart. */
export const BG_ROW_JITTER_M = 0.3;
/** Seeded shift for men not at a bench row (machines, line, elevator), m. */
export const BG_JITTER_M = 0.08;
/** Seeded turn, deg. */
export const BG_YAW_JITTER_DEG = 8;

function hash01(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967296;
}

/** Seeded shift along the row (m, perpendicular to his facing) and turn (rad) of a background man. */
export function bgJitter(id: string, group: string): { along: number; yaw: number } {
  const a = 2 * hash01(`${id}#along`) - 1;
  const y = 2 * hash01(`${id}#yaw`) - 1;
  // Environment pass env-pistonbench (D199): the old-style piston-and-rod crews (groups *_old, State A) stand 7 to a
  // 14-ft side, about 0.61 m apart; the bench-row shift would let neighbours overlap, so they take the small one.
  const row = /bench/.test(group) && !/_old$/.test(group);
  return { along: a * (row ? BG_ROW_JITTER_M : BG_JITTER_M), yaw: (y * BG_YAW_JITTER_DEG * Math.PI) / 180 };
}
