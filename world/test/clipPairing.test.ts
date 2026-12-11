// Crowd r07 (Part A item 2): no man is ever given an excluded (body, clip) pair.
import { describe, expect, it } from "vitest";
import { CLIPS, ANIM_MAP, CLIP_EXCLUSIONS, OWN_VARIANT } from "../src/crowd";
import { carryBody, isExcluded, resolvePairing, type PairingCatalogue } from "../src/clipPairing";
import { bgJitter, BG_ROW_JITTER_M } from "../src/background";
import bgRaw from "../layout/background_se.json";

const cat = CLIPS as unknown as PairingCatalogue;
const bodies = Object.keys(CLIPS.bodies);
const opClips = new Set<string>();
for (const e of Object.values(ANIM_MAP.ops) as { clip?: string; segments?: { clip: string }[] }[]) {
  if (e.segments?.length) for (const s of e.segments) opClips.add(s.clip);
  else if (e.clip) opClips.add(e.clip);
}
for (const l of ["h27", "h35"]) for (const s of ["wait.<line>", "idle.stand", "walk.loop", "carry.loop"]) opClips.add(s.replace("<line>", l));

describe("clip-body pairing (clip_exclusions.json)", () => {
  it("every clip an operation or state asks for resolves to a clean pair on every body and variant", () => {
    for (const b of bodies)
      for (const c of opClips)
        for (const v of ["v0", "v1", "v2", (CLIPS.bodies[b] as unknown as { postureVariant: string }).postureVariant ?? OWN_VARIANT]) {
          const bb = carryBody(CLIP_EXCLUSIONS, cat, b, c) ?? b;
          const p = resolvePairing(CLIP_EXCLUSIONS, cat, bb, c, v);
          expect(isExcluded(CLIP_EXCLUSIONS, bb, p.clip), `${b} (${bb}) ${c} ${v} -> ${p.clip}`).toBe(false);
          expect(CLIPS.clips[p.clip], p.clip).toBeTruthy();
          expect((CLIPS.bodies[bb] as unknown as { bones: { clips: Record<string, unknown> } }).bones.clips[p.clip], `${bb} has ${p.clip}`).toBeTruthy();
        }
  });

  it("background men get a clean, looping clip", () => {
    for (const m of (bgRaw as unknown as { men: { id: string; body: string; clip: string }[] }).men) {
      for (const v of ["v0", "v1", "v2"]) {
        const p = resolvePairing(CLIP_EXCLUSIONS, cat, m.body, m.clip, v, true);
        expect(isExcluded(CLIP_EXCLUSIONS, m.body, p.clip), `${m.id} ${m.clip} -> ${p.clip}`).toBe(false);
        expect((CLIPS.clips[p.clip] as unknown as { loop: boolean }).loop, p.clip).toBe(true);
      }
    }
  });

  it("carry clips are never replaced", () => {
    for (const b of bodies) for (const c of opClips) if (/heavy_part|carry/.test(c)) expect(resolvePairing(CLIP_EXCLUSIONS, cat, b, c, "v0").substitutedFrom).toBeNull();
  });

  it("background jitter is seeded and bounded", () => {
    const a = bgJitter("bg.man.piston_bench.01", "piston_bench");
    expect(bgJitter("bg.man.piston_bench.01", "piston_bench")).toEqual(a);
    expect(Math.abs(a.along)).toBeLessThanOrEqual(BG_ROW_JITTER_M);
  });
});
