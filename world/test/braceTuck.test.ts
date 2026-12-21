// Crowd r39 (S382; D235 ruling 5): room behind the trousers' waistband for the tucked brace ends, and the build source
// that tucks them (char_garment_lod.braces, char_resolve). The geometry itself is checked again after the next build.
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { braceTuck } from "../tools/brace_tuck_check";

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");

describe("brace ends behind the waistband (crowd r39)", () => {
  it("every end has room behind the trousers' outer surface at the tuck clearance (shipped lod0, rest)", async () => {
    const rows = await braceTuck();
    expect(rows.length).toBe(20);
    for (const r of rows) expect(r.outer, `${r.body} ${r.end} gap ${r.gapMm} mm`).toBe(true);
    expect(rows.filter((r) => r.facing).length).toBeGreaterThanOrEqual(18);
  }, 120000);
  it("the build source tucks the ends, lays them close and weights them to the trousers", () => {
    const gl = readFileSync(resolve(REPO, "world/blender/char_garment_lod.py"), "utf8");
    expect(gl).toMatch(/BRACE_TUCK = 0\.015/);
    expect(gl).toMatch(/BRACE_TUCK_OFF = 0\.0015/);
    expect(gl).toMatch(/z_front = tz\(x, -1\) - BRACE_TUCK \* s/);
    const rs = readFileSync(resolve(REPO, "world/blender/char_resolve.py"), "utf8");
    expect(rs).toMatch(/BRACE_TUCK_CLEAR = 0\.0015/);
    expect(rs).toMatch(/_brace_waist\(V, P_, F, D, Dn, arm_all, log\)/);
    // the waistcoat's lod0 lip and facing take every border vertex
    expect(gl).toMatch(/if lod == 0 and gid in FACING_MATCH:\n[\s\S]{0,600}nwant = len\(loop\)/);
  });
});
