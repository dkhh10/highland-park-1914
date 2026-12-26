// Writes world/stage/men/leans.ts: what a waiting man can lean his back on, read from the hall as it is built (kit and layout of the hall): the faces of the columns
// at which nothing hangs or stands, and the stretches of the window sill with nothing on them.   npx tsx tools/men_leans.ts
import { writeFileSync } from "node:fs";
import { COLUMN_X, COLUMN_Z, COLUMN_HALF } from "../world/stage/core/plan";
import { standing } from "../world/stage/hall/test/footprint";

const FLAT = /^(decal|litter|rag|waste|spill|sweep|sawdust|floor|ceiling|lamp|pipe|conduit|yard|street)/, r = (x: number) => Math.round(x * 1000) / 1000;
const out: string[] = [];
for (const year of ["1913", "1914"] as const) {
  const S = await standing(year, 0.05, 1.8, (n) => !FLAT.test(n)), faces: number[][] = [], bay = S.filter((s) => s.part === "east_bay"), rest = S.filter((s) => !/^(east_bay|column|glass|sash|backing)/.test(s.part));
  const near = (x: number, z: number, dx: number, z0: number, z1: number, parts = rest): boolean => parts.some((s) => { for (let k = 0; k < s.cells.length; k += 4) if (Math.abs(s.cells[k] - x) < dx && s.cells[k + 1] > z0 && s.cells[k + 1] < z1) return true; return false; });
  const cols = S.filter((s) => /^column/.test(s.part));
  for (const x of COLUMN_X) for (const z of COLUMN_Z) for (const way of [1, -1]) {
    // the face at the height of his back
    let face = 0; for (const s of cols) for (let k = 0; k < s.cells.length; k += 4) if (Math.abs(s.cells[k] - x) < 0.12 && Math.abs(s.cells[k + 1] - z) < 0.6 && s.cells[k + 2] < 1.4 && s.cells[k + 3] > 0.9) face = Math.max(face, (s.cells[k + 1] - z) * way); if (!face) continue;
    const a = z + way * face, b = a + way * 0.55; if (!near(x, z, 0.3, Math.min(a, b) - 0.02, Math.max(a, b))) faces.push([r(x), r(a), way]);
  }
  // the sill: its edge, in steps of 0.25 m, where the wall has a bay and nothing lies on it within 0.35 m
  const sill: number[] = []; let edge = Infinity, top = 0;
  for (const s of bay) for (let k = 0; k < s.cells.length; k += 4) if (s.cells[k + 3] > 0.8 && s.cells[k + 3] < 1.05 && s.cells[k] > 240 && s.cells[k] < edge) { edge = s.cells[k]; top = s.cells[k + 3]; }
  for (let z = -225; z < -5; z += 0.25) { const has = bay.some((s) => { for (let k = 0; k < s.cells.length; k += 4) if (s.cells[k + 3] > 0.8 && s.cells[k + 3] < 1.05 && Math.abs(s.cells[k] - edge) < 0.04 && Math.abs(s.cells[k + 1] - z) < 0.06) return true; return false; }); if (has && !near(edge, z, 0.35, z - 0.35, z + 0.35, S.filter((s) => s.part !== "east_bay" && !/^(glass|sash|backing)/.test(s.part)))) sill.push(r(z)); }
  console.log(year, "free faces of columns", faces.length, "of", COLUMN_X.length * COLUMN_Z.length * 2, "half depth", COLUMN_HALF, "sill edge", r(edge), "top", r(top), "places", sill.length);
  // stretches [from, to]
  const runs: number[][] = []; for (const z of sill) { const l = runs[runs.length - 1]; if (l && z - l[1] < 0.3) l[1] = z; else runs.push([z, z]); }
  out.push(`  "${year}": { posts: ${JSON.stringify(faces)}, sill: { x: ${r(edge)}, z: ${JSON.stringify(runs.filter((q) => q[1] - q[0] > 0.2))} } },`);
}
writeFileSync(new URL("../world/stage/men/leans.ts", import.meta.url), `// Written by tools/men_leans.ts from the hall as built. What a waiting man can lean on (world, m).
/** \`posts\`: x, z of the middle of a free face of a column, and which way along z it looks; \`sill\`: x of the edge of the window sill, and the stretches of z with nothing on them. */
export const LEANS: Record<"1913" | "1914", { posts: readonly (readonly number[])[]; sill: { x: number; z: readonly (readonly number[])[] } }> = {
${out.join("\n")}
};
`);
