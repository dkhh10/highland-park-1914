"""Crowd r35: measure the upright bench variant (char_rig VARIANTS['v5'], profile 'up35') on the five bodies.
Crowd r36: --var v6 measures the deep-lean variant (VARIANTS['v6'], profile 'deep35'; HP_DEEP_EXPT for sweeps).

    blender -b --factory-startup -P world/blender/diag_upright.py -- [--out path.json] [--clips a,b] [--var v5]

Per body and clip of char_rig.UPRIGHT_CLIPS (or --clips), at 15 fps over the whole clip:
  - lean_deg: mean over frames of the chest joint's up axis from vertical, from the skinning matrices (the
    measure of world/tools/posture_lean.ts on the bone textures, so the two agree);
  - torso_max_deg: largest pelvis-joint -> neck-joint angle from vertical (check_workers posture_metrics);
  - reach_m: worst grip-point (or tool tip) to declared contact distance over all frames (check 0.02 m);
  - elbow_z: mean and range of the elbow joints' height (m over the floor), hands_z the grip points';
  - front_low_m: how far forward of the ankle midpoint the bare body reaches below the 35 in top
    (0.25 to 0.88 m over the floor; arm, hand and prop vertices left out), max over frames; a bench edge stands 1.25 ft (0.381 m) ahead of the
    root in the background layer (make_background.ts STAND), so this must stay under 0.381 m less the
    clothes' thickness;
  - feet_y: the ankle midpoint's forward step (m) in the work stance;
  - rear_m (crowd r36): how far behind the root the body reaches (arms left out, 0.25 to 1.40 m high), max over frames.
HP_UPRIGHT_EXPT (char_rig) overrides the variant and profile for sweeps. Writes JSON (default
renders/dev/crowd/r35/upright_measure.json) and prints a table.
"""

import json
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import numpy as np  # noqa: E402
from mathutils import Vector  # noqa: E402

import char_bake as cb  # noqa: E402
import char_clips as cc  # noqa: E402
import char_rig as cr  # noqa: E402

REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def arg(name, default=None):
    return argv[argv.index(name) + 1] if name in argv else default


def main():
    out_p = arg("--out", os.path.join(REPO, "renders", "dev", "crowd", "r35", "upright_measure.json"))
    clips_want = tuple(arg("--clips").split(",")) if arg("--clips") else cr.UPRIGHT_CLIPS
    var = arg("--var", "v5")
    bodies = tuple(arg("--bodies", "b1,b2,b3,b4,b5").split(","))
    ctx = cc.build_context()
    chest = cr.BONE_ORDER.index("chest")
    rows = []
    for bid in bodies:
        sk = cr.Skeleton(cr.BODY_TYPES[bid])
        sol = cr.Solver(sk)
        ref = cr.body_arrays(sk, 2)["REF"]
        kk = np.argmax(ref["W"], axis=1)
        dom = np.array([cr.BONE_ORDER[j] for j in ref["J"][np.arange(len(kk)), kk]])
        legs = ~np.isin(dom, [b for b in cr.BONE_ORDER if b.startswith(("upperarm", "forearm", "hand", "fingers", "thumb", "prop"))])
        sk.variant = None if var == "base" else var
        for c in cc.make_clips(sk, ctx):
            if c.name not in clips_want:
                continue
            ts, poses, _, lean_s = cb.sample(sk, sol, c, 15)
            leans, torso, elb, hz, front, rear, reach, worst = [], [], [], [], [], [], 0.0, ""
            for t, P in zip(ts, poses):
                S = cr.skin_matrices(sk, P)
                up = np.asarray(S[chest])[:3, :3] @ np.array([0.0, 0.0, 1.0])
                leans.append(math.degrees(math.acos(max(-1.0, min(1.0, up[2] / np.linalg.norm(up))))))
                hip, neck = P["hips"].translation, P["neck"].translation
                d = neck - hip
                torso.append(math.degrees(math.acos(max(-1.0, min(1.0, d.z / d.length)))))
                for s in "LR":
                    elb.append(P["forearm_" + s].translation.z)
                    hz.append(sol.grip_point(P, s).z)
                X, _ = cr.lbs(ref, S)
                band = X[legs & (X[:, 2] > 0.25) & (X[:, 2] < 0.88)]
                front.append(float(-band[:, 1].min()))
                # crowd r36: how far behind the ankle midpoint the body (arms left out) reaches, 0.25-1.40 m high
                rear.append(float(X[legs & (X[:, 2] > 0.25) & (X[:, 2] < 1.40)][:, 1].max()))
                spec = c.fn(t)
                for who, (label, pnt) in (spec.get("contacts") or {}).items():
                    if who == "tip":
                        got = (P["prop"] @ ctx["tools"][c.prop]["tip"].to_4d()).xyz
                    else:
                        got = sol.grip_point(P, who)
                    if (got - pnt).length > reach:
                        reach, worst = (got - pnt).length, "t=%.2f %s %s" % (t, who, label)
            spec0 = cr.apply_variant(c.fn(0.0), sk, c, 0.0)
            fy = [-f["p"][1] for f in (spec0.get("feet") or {}).values() if "p" in f]
            r = dict(body=bid, clip=c.name, variant=var, lean_deg=round(float(np.mean(leans)), 1),
                     lean_max_deg=round(float(np.max(leans)), 1), torso_max_deg=round(float(np.max(torso)), 1),
                     reach_m=round(reach, 4), reach_worst=worst, elbow_z=[round(float(np.mean(elb)), 3), round(float(np.min(elb)), 3),
                                                       round(float(np.max(elb)), 3)],
                     hands_z=[round(float(np.mean(hz)), 3), round(float(np.min(hz)), 3)],
                     front_low_m=round(float(np.max(front)), 3), rear_m=round(float(np.max(rear)), 3),
                     feet_y=round(float(np.mean(fy)), 3) if fy else None)
            rows.append(r)
            print("%s %-24s %s lean %5.1f (max %5.1f) torso<=%5.1f reach %.4f elbow %.3f [%.3f %.3f] hands %.3f "
                  "front %.3f feet %.3f %s" % (bid, c.name, var, r["lean_deg"], r["lean_max_deg"], r["torso_max_deg"],
                                            r["reach_m"], *r["elbow_z"], r["hands_z"][0], r["front_low_m"],
                                            r["feet_y"] or 0.0, r["reach_worst"]))
        sk.variant = None
    os.makedirs(os.path.dirname(out_p), exist_ok=True)
    with open(out_p, "w") as f:
        json.dump(dict(variant=var, expt=os.environ.get("HP_UPRIGHT_EXPT"), v5=cr.VARIANTS.get("v5"),
                       profile=cr.PROFILES.get("up35"), deep_expt=os.environ.get("HP_DEEP_EXPT"),
                       v6=cr.VARIANTS.get("v6"), deep_profile=cr.PROFILES.get("deep35"), rows=rows), f, indent=1)
    print("worst reach %.4f m; lean max of means %.1f deg; front max %.3f m" % (
        max(r["reach_m"] for r in rows), max(r["lean_deg"] for r in rows), max(r["front_low_m"] for r in rows)))


main()
