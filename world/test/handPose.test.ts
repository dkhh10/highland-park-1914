// Crowd r39 (D235 ruling 4): relaxed hands in the idle and wait clips (world/src/handPose.ts).
import * as THREE from "three/webgpu";
import { describe, expect, it } from "vitest";
import { HAND_CURL_EXCESS_DEG, HAND_RELAX_CLIPS, limitMidCurl, relaxHandClips } from "../src/handPose";
import { handRelaxReport } from "../tools/hand_relax_report";

const ax = new THREE.Vector3(1, 0, 0);
const qa = (deg: number) => new THREE.Quaternion().setFromAxisAngle(ax, (deg * Math.PI) / 180);
const arr = (...qs: THREE.Quaternion[]) => Float32Array.from(qs.flatMap((q) => [q.x, q.y, q.z, q.w]));
const deg = (x: ArrayLike<number>, i: number) => (2 * Math.acos(Math.min(1, Math.abs(x[i * 4 + 3]))) * 180) / Math.PI;

describe("relaxed hand (crowd r39)", () => {
  it("limits the middle joint to the knuckle plus the excess, and leaves an even curl alone", () => {
    const rest = new THREE.Quaternion();
    const k = arr(qa(20), qa(30)), p = arr(qa(45), qa(35));
    expect(limitMidCurl(k, p, rest, rest)).toBe(1);
    expect(deg(p, 0)).toBeCloseTo(20 + HAND_CURL_EXCESS_DEG, 3);
    expect(deg(p, 1)).toBeCloseTo(35, 3);
  });
  it("only the idle and wait clips are relaxed", () => {
    expect(HAND_RELAX_CLIPS.test("idle.stand")).toBe(true);
    expect(HAND_RELAX_CLIPS.test("wait.h35.v1")).toBe(true);
    for (const n of ["walk.loop", "carry.loop", "fasten.wrench.h27", "place.small_part.h27"]) expect(HAND_RELAX_CLIPS.test(n)).toBe(false);
    const t = (name: string, deg2: number) => new THREE.QuaternionKeyframeTrack(`x${name}.quaternion`, [0], Array.from(arr(qa(deg2))));
    const clips = ["idle.stand", "fasten.wrench.h27"].map((n) => new THREE.AnimationClip(n, 1, [t("fingers_L", 10), t("fingers2_L", 60)]));
    const out = relaxHandClips(clips, () => new THREE.Quaternion());
    expect(out).toEqual({ "idle.stand": 1 });
    expect(deg(clips[1].tracks[1].values, 0)).toBeCloseTo(60, 3);
  });
  it("on the shipped clips: idle and wait end at the limit, every other clip is unchanged", async () => {
    const rows = await handRelaxReport(["b1", "b3"]);
    const relaxed = rows.filter((r) => HAND_RELAX_CLIPS.test(r.clip));
    expect(relaxed.length).toBeGreaterThan(5);
    for (const r of relaxed) expect(r.after).toBeLessThanOrEqual(HAND_CURL_EXCESS_DEG + 0.1);
    expect(relaxed.some((r) => r.before > 15)).toBe(true);
    for (const r of rows.filter((x) => !HAND_RELAX_CLIPS.test(x.clip))) { expect(r.frames).toBe(0); expect(r.after).toBe(r.before); }
  }, 60000);
});
