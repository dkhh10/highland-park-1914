"""Crowd r39 (GPU phase, coordinator step 2): the braces posed, at the extreme frames of every clip, with
check_workers.check_penetration (lod0, the same 2 mm threshold and the same frames as the measure):
  braces/shirt_long, braces/shirt_rolled   brace vertices under the shirt they lie on (the r39 waistband weights must
                                           not pull the brace into the shirt);
  trousers/braces                          trousers vertices under the braces: a tucked brace end (char_garment_lod
                                           BRACE_TUCK) that came out through the trousers' cloth;
  braces/trousers                          brace vertices under the trousers: the tucked ends, expected (information).
Writes renders/dev/crowd/r39/checks/brace_pen.json. Run:
  Blender -b --factory-startup -t 4 --python-exit-code 1 -P world/blender/diag_brace_pen_r39.py
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import check_workers as cw  # noqa: E402
import char_clips as cc  # noqa: E402

REPO = os.path.normpath(os.path.join(HERE, "..", ".."))
OUT = os.path.join(REPO, "renders", "dev", "crowd", "r39", "checks", "brace_pen.json")
PAIRS = [("braces", "shirt_long"), ("braces", "shirt_rolled"), ("trousers", "braces"), ("braces", "trousers")]

ctx = cc.build_context()
tot, nfr, byp, rows = cw.check_penetration(ctx, layers=PAIRS, skin_pieces=("braces",))
res = {"frames": nfr, "total": tot, "byPiece": byp, "rows": rows[:40]}
os.makedirs(os.path.dirname(OUT), exist_ok=True)
with open(OUT, "w") as f:
    json.dump(res, f, indent=1, default=str)
print("brace pen: frames %d, by piece %s" % (nfr, json.dumps(byp, default=str)))
