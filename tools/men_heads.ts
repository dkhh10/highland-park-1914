// Writes world/stage/core/heads.ts: where a man's head is in every clip, read from the clips as packed. For the visitor's eyes, which keep away from it (F162).   npx tsx tools/men_heads.ts
import { writeFileSync } from "node:fs";
import { CLIPS } from "../world/stage/men/clipdata";
import { NECK, NECK_BONES } from "../world/stage/men/palm";
import { at } from "../world/stage/men/reach";
import { module_ } from "../world/stage/men/test/quick";

const { crowd } = await module_(), nb = crowd.h.bones, out: string[] = [], r = (v: number) => Math.round(v * 100) / 100;
/** The middle of the head lies so far over the joint on which it turns (m). */
const OVER = 0.09;
for (const clip of Object.keys(CLIPS)) {
  const q: number[][] = Array.from({ length: 4 }, () => [0, 0, 0]); let bodies = 0;
  for (const [name, b] of crowd.bodies) { const c = b.h.clips[clip]; if (!c) continue; bodies++; const from = c.at, n = c.frames; for (let k = 0; k < 4; k++) { const i = from + Math.min(n - 1, Math.floor(((k + 0.5) / 4) * n)), p = at(b.rows, i * nb * 12 + NECK_BONES[2] * 12, NECK[name][2]), row = i * nb * 12 + NECK_BONES[2] * 12, up = [b.rows[row + 1], b.rows[row + 5], b.rows[row + 9]]; for (let j = 0; j < 3; j++) q[k][j] += p[j] + up[j] * OVER; } }
  if (bodies) out.push(`  ${clip}: ${JSON.stringify(q.map((p) => p.map((v) => r(v / bodies))))},`);
}
writeFileSync(new URL("../world/stage/core/heads.ts", import.meta.url), `// Written by tools/men_heads.ts from the clips as packed.
import type { ClipName } from "../men/clipdata";
/** The middle of the head in each quarter of a clip, seen from the man, for one of size 1 (m): to his left, up, ahead. */
export const HEADS: Partial<Record<ClipName, readonly (readonly [number, number, number])[]>> = {
${out.join("\n")}
};
`); console.log(out.length, "clips"); process.exit(0);
