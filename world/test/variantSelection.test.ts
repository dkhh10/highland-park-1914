// Crowd r36 (D204 ruling 4, D203): the played clip is resolved first (exclusions, substitution), then the posture
// variant is drawn from that clip's own posture row (clipPairing.ts resolvePosturePairing). Adding or dropping a variant
// of any clip may only change the men who play that clip.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { departmentOf, postureVariant } from "../src/crowdPosture";
import { playedBase, resolvePairing, resolvePosturePairing, type ClipExclusions, type PairingCatalogue } from "../src/clipPairing";

const REPO = resolve(__dirname, "..", "..");
const json = (p: string) => JSON.parse(readFileSync(resolve(REPO, p), "utf8"));
type Table = { bodies: Record<string, Record<string, Record<string, number>>> };
const POSTURE = json("assets/char/char.worker.posture.json") as Table;
const ANIM = json("assets/char/char.worker.anim.json") as PairingCatalogue;
const EXCL = json("world/layout/clip_exclusions.json") as ClipExclusions;
const MEN = (json("world/layout/background_se.json") as { men: { id: string; body: string; clip: string; state: string }[] }).men;
const base = (clip: string) => clip.replace(/\.v\d$/, "");

/** The posture table with variant v of clip c added (lean `lean`) on every body, or dropped when lean is null. */
function withVariant(t: Table, c: string, v: string, lean: number | null): Table {
  const bodies: Table["bodies"] = {};
  for (const [b, clips] of Object.entries(t.bodies)) {
    bodies[b] = { ...clips };
    if (!clips[c]) continue;
    const row = { ...clips[c] };
    if (lean === null) delete row[v];
    else row[v] = lean;
    bodies[b][c] = row;
  }
  return { bodies };
}

/** The catalogue with variant v of clip c dropped on every body (as a re-bake without it would ship). */
function catWithout(cat: PairingCatalogue, c: string, v: string): PairingCatalogue {
  const name = `${c}.${v}`;
  const bodies: PairingCatalogue["bodies"] = {};
  for (const [b, x] of Object.entries(cat.bodies)) {
    const cv = { ...(x.clipVariants ?? {}) };
    if (cv[c]) { cv[c] = { ...cv[c] }; delete cv[c][v]; }
    const clips = { ...x.bones.clips };
    delete clips[name];
    bodies[b] = { ...x, clipVariants: cv, bones: { ...x.bones, clips } };
  }
  const clips = { ...cat.clips };
  delete clips[name];
  return { clips, bodies };
}

const played = (t: Table, cat: PairingCatalogue) =>
  new Map(MEN.map((m) => [m.id, resolvePosturePairing(EXCL, cat, m.body, m.clip, (c) => postureVariant(m.id, m.body, c, departmentOf(m.id), true, t) ?? "v0", true).clip]));
const playedOld = (t: Table, cat: PairingCatalogue) =>
  new Map(MEN.map((m) => [m.id, resolvePairing(EXCL, cat, m.body, m.clip, postureVariant(m.id, m.body, m.clip, departmentOf(m.id), true, t) ?? "v0", true).clip]));

describe("variant selection: played clip first (crowd r36)", () => {
  it("dropping any extra variant (v5, v6) of any clip changes only the men who play that clip", () => {
    const ref = played(POSTURE, ANIM);
    const pairs = new Set<string>();
    for (const clips of Object.values(POSTURE.bodies))
      for (const [c, row] of Object.entries(clips)) for (const v of ["v5", "v6"]) if (row[v] !== undefined) pairs.add(`${c}|${v}`);
    expect(pairs.size).toBeGreaterThan(0);
    for (const p of pairs) {
      const [c, v] = p.split("|");
      const got = played(withVariant(POSTURE, c, v, null), catWithout(ANIM, c, v));
      for (const m of MEN) if (base(ref.get(m.id)!) !== c) expect(got.get(m.id), `${m.id} (plays ${ref.get(m.id)}) after dropping ${c}.${v}`).toBe(ref.get(m.id));
    }
  });

  it("adding an upright variant to a clip nobody plays (fasten.brace.screw.h35.v5) changes no man; the old rule moved men", () => {
    const c = "fasten.brace.screw.h35";
    const t2 = withVariant(POSTURE, c, "v5", 5.0);
    const a = played(POSTURE, ANIM), b = played(t2, ANIM);
    for (const m of MEN) expect(b.get(m.id), m.id).toBe(a.get(m.id));
    // the bug of crowd r35 (docs/research/crowd_r35.md): the variant asked for on the layout clip, carried to the substitute
    const oa = playedOld(POSTURE, ANIM), ob = playedOld(t2, ANIM);
    const moved = MEN.filter((m) => oa.get(m.id) !== ob.get(m.id));
    expect(moved.length).toBeGreaterThan(0);
    for (const m of moved) expect(m.clip).toBe(c);
  });

  it("the played base clip does not depend on the variant asked for", () => {
    for (const m of MEN) {
      const pb = playedBase(EXCL, ANIM, m.body, m.clip, true);
      for (const w of ["v0", "v1", "v2", "v5", "v6"]) {
        const r = resolvePosturePairing(EXCL, ANIM, m.body, m.clip, () => w, true);
        expect(base(r.clip), `${m.id} ${w}`).toBe(pb.base);
      }
    }
  });

  it("men who play their layout clip get the same clip as before the fix", () => {
    for (const m of MEN) {
      const want = postureVariant(m.id, m.body, m.clip, departmentOf(m.id), true) ?? "v0";
      const old = resolvePairing(EXCL, ANIM, m.body, m.clip, want, true);
      if (old.substitutedFrom) continue;
      const neu = resolvePosturePairing(EXCL, ANIM, m.body, m.clip, (c) => postureVariant(m.id, m.body, c, departmentOf(m.id), true) ?? "v0", true);
      expect(neu.clip, m.id).toBe(old.clip);
    }
  });
});
