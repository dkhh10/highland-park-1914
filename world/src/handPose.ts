// Crowd r39 (D235 ruling 4, "claw-like hands"). The near rig has two finger bones per hand, shared by the four
// fingers: fingers_ (knuckle to middle joint) and fingers2_ (middle joint to tip). Measured on the shipped clips
// (relative to the bind pose): in idle.stand the middle joint bends 43 deg against the knuckle's 22 (+22), in every
// wait.* clip and posture variant 46 against 30 (+16). A middle joint bent much further than the knuckle with the
// fingers otherwise open is the hooked "claw". A relaxed hand flexes its finger joints a little and about evenly
// (sources.md crowd-r39.handCurl, `estimate`), so in the idle and wait clips the middle joint is limited to the
// knuckle's curl plus HAND_CURL_EXCESS_DEG, keyframe by keyframe, about its own axis. Work clips (grips on tools and
// parts) keep their curl. The far crowd has no finger joints (its bone texture stores the first 22 joints), so this is
// near-rig data only. Deterministic; no sim input.
import * as THREE from "three/webgpu";

export const HAND_CURL_EXCESS_DEG = 10;
/** Clips treated as a relaxed hand (name prefix). */
export const HAND_RELAX_CLIPS = /^(idle\.|wait\.)/;

const angleOf = (q: THREE.Quaternion) => 2 * Math.acos(Math.min(1, Math.abs(q.w)));

/**
 * Limits the middle-joint curl of one finger chain over aligned keyframes (xyzw per frame). restK/restP: the bind-pose
 * local rotations of fingers_ and fingers2_. Returns the number of frames changed; `mid` is changed in place.
 */
export function limitMidCurl(knuckle: ArrayLike<number>, mid: Float32Array | number[], restK: THREE.Quaternion, restP: THREE.Quaternion, excessDeg = HAND_CURL_EXCESS_DEG): number {
  const nK = knuckle.length / 4, nP = mid.length / 4;
  const iK = restK.clone().invert(), iP = restP.clone().invert();
  const q = new THREE.Quaternion(), r = new THREE.Quaternion(), id = new THREE.Quaternion();
  const ex = (excessDeg * Math.PI) / 180;
  let changed = 0;
  for (let i = 0; i < nP; i++) {
    const k = Math.min(i, nK - 1);
    const a1 = angleOf(q.set(knuckle[k * 4], knuckle[k * 4 + 1], knuckle[k * 4 + 2], knuckle[k * 4 + 3]).premultiply(iK).normalize());
    r.set(mid[i * 4], mid[i * 4 + 1], mid[i * 4 + 2], mid[i * 4 + 3]).premultiply(iP).normalize();
    if (r.w < 0) r.set(-r.x, -r.y, -r.z, -r.w);
    const a2 = angleOf(r);
    if (a2 <= a1 + ex) continue;
    r.copy(id.clone().slerp(r, (a1 + ex) / a2));
    q.copy(restP).multiply(r).normalize();
    mid[i * 4] = q.x; mid[i * 4 + 1] = q.y; mid[i * 4 + 2] = q.z; mid[i * 4 + 3] = q.w;
    changed++;
  }
  return changed;
}

/** Applies limitMidCurl to the relaxed-hand clips of a loaded body. rest: bind-pose quaternion per bone name suffix
 * ("fingers_L" etc.). Returns {clipName: frames changed} for the clips that changed. */
export function relaxHandClips(clips: THREE.AnimationClip[], rest: (bone: string) => THREE.Quaternion | null): Record<string, number> {
  const out: Record<string, number> = {};
  for (const clip of clips) {
    if (!HAND_RELAX_CLIPS.test(clip.name)) continue;
    let n = 0;
    for (const s of ["L", "R"]) {
      const tk = clip.tracks.find((t) => t.name.endsWith(`fingers_${s}.quaternion`));
      const tp = clip.tracks.find((t) => t.name.endsWith(`fingers2_${s}.quaternion`));
      const rk = rest(`fingers_${s}`), rp = rest(`fingers2_${s}`);
      if (!tk || !tp || !rk || !rp) continue;
      n += limitMidCurl(tk.values, tp.values as Float32Array, rk, rp);
    }
    if (n) out[clip.name] = n;
  }
  return out;
}
