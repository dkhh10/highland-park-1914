"""Crowd r08 diagnostic: the bit-brace clips (fasten.brace.{bolt,screw}.{h27,h35}) on every body and
posture variant, measured the way the runtime's pairing rule and the hand-to-target check measure them.

Per (body, variant, clip), over frames sampled at --fps (default 10, as diag_face_cover.py):
- face cover: share of frames with a hand (bone tail) / the brace head (grip_head socket) / any tool
  point in the 15 cm box before the face (diag_face_cover.py's exact test; the pairing rule excludes a
  pair when hand or head > 0 %);
- chin clearance: min over frames of (chin z - upper-hand top z), chin = the lowest front point of the
  bare head mesh (REF, rest pose, carried by the head bone); the upper hand's top is the highest of its
  hand-bone head and tail, so > 0 means the hand on the brace head is below the chin;
- grips: worst distance (m) of the hand on the brace head (char_clips.BRACE_HEAD_HAND) to it, the other to the crank, tool tip to the
  fastener (seated frames), as check_workers.check_grips;
- lean: max torso lean (deg, pelvis joint -> neck joint from vertical);
- face height above the brace head (m, min) and lateral offset face - upper hand (m, min |dx|).

Usage: blender -b --factory-startup -P world/blender/diag_brace_r08.py -- [--bodies b1,b3] [--lines h27,h35]
        [--kinds bolt,screw] [--variants v0,v1,v2] [--fps 10] [--set KEY=VAL,...] [--json out.json]
--set overrides char_clips.BRACE_R08[line] keys for a scan, e.g. --set h27.dx=-0.15,h27.flex=12
"""
import json
import copy
import math
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402

import char_bake as cb  # noqa: E402
import char_clips as cc  # noqa: E402
import char_rig as cr  # noqa: E402

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []


def opt(name, default):
    return argv[argv.index(name) + 1] if name in argv else default


BODIES = opt("--bodies", "b1,b2,b3,b4,b5").split(",")
LINES = opt("--lines", "h27").split(",")
KINDS = opt("--kinds", "bolt,screw").split(",")
VARS = opt("--variants", "v0,v1,v2").split(",")
FPS = float(opt("--fps", "10"))
BOX = 0.15
BASE = copy.deepcopy(cc.BRACE_R08)


def apply_set(spec):
    """Reset BRACE_R08 to the file's values, then apply 'line.key=v' / 'line.body.key=v' (a:b:c = tuple)."""
    cc.BRACE_R08.clear()
    cc.BRACE_R08.update(copy.deepcopy(BASE))
    for kv in [x for x in spec.split(",") if x]:
        k, v = kv.split("=")
        parts = k.split(".")
        val = tuple(float(x) for x in v.split(":")) if ":" in v else (v if v.isalpha() else float(v))
        if len(parts) == 3:   # line.body.key or line.variant.key
            grp = "var" if parts[1].startswith("v") else ("cell" if "v" in parts[1] else "body")
            cc.BRACE_R08[parts[0]].setdefault(grp, {}).setdefault(parts[1], {})[parts[2]] = val
        else:
            cc.BRACE_R08[parts[0]][parts[1]] = val


ctx = cc.build_context()
tool = "prop.tool.brace"
S_ = ctx["tools"][tool]


def tool_points():
    pts = [v for k, v in S_.items() if not k.startswith("lod")]
    for a, b in (("tip", "grip_head"), ("grip_head", "grip_crank")):
        n = max(2, int((S_[b] - S_[a]).length / 0.02))
        pts += [S_[a].lerp(S_[b], i / n) for i in range(n + 1)]
    return pts


TP = tool_points()


def chin_offset(sk):
    """Chin point relative to the head bone's head in its rest frame: 7.5 cm forward and 2.5 cm below it
    at 1.70 m stature, scaled with stature (estimate; the head bone head sits at the jaw angle, 0.87 H)."""
    k = sk.H / 1.70
    return Vector((0.0, -0.075 * k, -0.025 * k))


def measure(label):
  rows = []
  for bid in BODIES:
      sk = cr.Skeleton(cr.BODY_TYPES[bid])
      chin_rel = chin_offset(sk)
      for v in VARS:
          sk.variant = v
          sol = cr.Solver(sk)
          clips = [c for c in cc.make_clips(sk, ctx) if c.name.startswith("fasten.brace.")
                   and c.name.split(".")[2] in KINDS and c.name.split(".")[3] in LINES]
          for c in clips:
              t0 = time.time()
              ts, poses, vis, lean = cb.sample(sk, sol, c, FPS)
              hit = {"hand": 0, "head": 0, "tool": 0}
              chin_min, face_above, lat_min, grip = 9.0, 9.0, 9.0, {"L": 0.0, "R": 0.0, "tip": 0.0}
              maxlean = 0.0
              for t, P, shown in zip(ts, poses, vis):
                  S = cr.skin_matrices(sk, P)
                  Sh = Matrix(np.array(S[cr.BONE_ORDER.index("head")]).tolist())
                  h0 = Vector(sk.bones["head"][0])
                  face = Sh @ (h0 + Vector((0, -0.09, 0.02)))
                  chin = Sh @ (h0 + chin_rel)

                  def inbox(pts):
                      return any((d.y < 0.02 and abs(d.x) < BOX and abs(d.z) < BOX) for d in (p - face for p in pts))
                  hands, top = [], {}
                  for hb in ("hand_L", "hand_R"):
                      Sb = Matrix(np.array(S[cr.BONE_ORDER.index(hb)]).tolist())
                      a, b = Sb @ Vector(sk.bones[hb][0]), Sb @ Vector(sk.bones[hb][1])
                      hands.append(b)
                      top[hb] = max(a.z, b.z)
                  hit["hand"] += inbox(hands)
                  ph = P["prop"] @ S_["grip_head"]
                  hit["head"] += bool(shown and inbox([ph]))
                  hit["tool"] += bool(shown and inbox([P["prop"] @ p for p in TP]))
                  # crowd r10: the hand on the brace head (char_clips.BRACE_HEAD_HAND; was always the left)
                  hh = "hand_" + getattr(cc, "BRACE_HEAD_HAND", "L")
                  chin_min = min(chin_min, chin.z - top[hh])
                  face_above = min(face_above, face.z - ph.z)
                  lat_min = min(lat_min, abs(face.x - hands[0 if hh == "hand_L" else 1].x))
                  spec = c.fn(t)
                  for who, (_lab, pnt) in (spec.get("contacts") or {}).items():
                      got = (P["prop"] @ S_["tip"].to_4d()).xyz if who == "tip" else sol.grip_point(P, who)
                      grip[who] = max(grip[who], (got - pnt).length)
                  hip, neck = P["hips"].translation, P["neck"].translation
                  maxlean = max(maxlean, math.degrees((neck - hip).angle(Vector((0, 0, 1)))))
              n = max(1, len(poses))
              r = dict(body=bid, variant=v, clip=c.name, hand=round(100.0 * hit["hand"] / n, 1),
                       head=round(100.0 * hit["head"] / n, 1), tool=round(100.0 * hit["tool"] / n, 1),
                       chin_clear_cm=round(100 * chin_min, 1), face_above_head_cm=round(100 * face_above, 1),
                       lat_min_cm=round(100 * lat_min, 1), grip_cm={k: round(100 * x, 2) for k, x in grip.items()},
                       lean_max=round(maxlean, 1))
              rows.append(r)
              print("R08 [%s] %s %s %-24s hand %5.1f head %5.1f tool %5.1f | chin-clear %5.1f cm | face-above-knob %5.1f | lat %4.1f | grip L %.2f R %.2f tip %.2f cm | lean %4.1f | %.0f s" % (
                  label, bid, v, c.name, r["hand"], r["head"], r["tool"], r["chin_clear_cm"], r["face_above_head_cm"], r["lat_min_cm"],
                  r["grip_cm"]["L"], r["grip_cm"]["R"], r["grip_cm"]["tip"], r["lean_max"], time.time() - t0), flush=True)
      sk.variant = None

  bad = [r for r in rows if r["hand"] > 0 or r["head"] > 0]
  print("R08 SUMMARY [%s] pairs %d, face-covered %d, chin-clear<0 %d, worst grip %.2f cm, max lean %.1f" % (
      label, len(rows), len(bad), sum(1 for r in rows if r["chin_clear_cm"] < 0),
      max([max(r["grip_cm"].values()) for r in rows] or [0]), max([r["lean_max"] for r in rows] or [0])), flush=True)
  return rows


ALL = {}
for i, spec in enumerate((opt("--sets", "") or opt("--set", "")).split("|")):
    apply_set(spec)
    ALL[spec or "file"] = dict(params=copy.deepcopy(cc.BRACE_R08), rows=measure(spec or "file"))
if "--json" in argv:
    with open(opt("--json", ""), "w") as f:
        json.dump(ALL, f, indent=1)
