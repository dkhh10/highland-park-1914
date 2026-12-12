"""Crowd r10 item 1: apron penetration per pair and clip, with the check_workers.check_penetration rules.

Pairs: every garment an apron is worn over in a shipped outfit (char_style.OUTFITS), including the
pairs the measure does not count (apron_half over trousers and over the long shirt), and each apron
against the visible skin. Same frames (check_workers._pose_frames), same 2 mm depth, same layering
rule (heights along the hidden body's normal, 1 cm laterally; sleeveless outer garment against the
inner garment's body faces).

    HP_MAKEHUMAN_DIR=... blender -b --factory-startup -P build/r10/apron_pen.py -- <tag> [b1,b2,...]

Writes build/r10/apron_pen_<tag>.json: {pair: total}, {pair: {clip: count}}, frames.
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
sys.path.insert(0, os.path.join(REPO, "world", "blender"))

import char_clips as cc  # noqa: E402
import char_style as cs  # noqa: E402
import check_workers as cw  # noqa: E402

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
tag = argv[0] if argv else "now"
bodies = tuple(argv[1].split(",")) if len(argv) > 1 else ("b1", "b2", "b3", "b4", "b5")

layers = []
for o in cs.OUTFITS:
    for ap in ("apron_long", "apron_half"):
        if ap in o["pieces"]:
            for inner in o["pieces"]:
                if inner != ap and (ap, inner) not in layers:
                    layers.append((ap, inner))
print("apron pairs:", layers, flush=True)
ctx = cc.build_context()
tot, nfr, byp, rows = cw.check_penetration(ctx, bodies, layers=layers, skin_pieces=("apron_long", "apron_half"))
per = {}
for r in rows:
    if r["piece"].startswith("hidden"):
        continue
    per.setdefault(r["piece"], {})[r["clip"]] = r["count"]
out = {"bodies": bodies, "frames": nfr, "layers": layers,
       "total": {k: v for k, v in byp.items() if not k.startswith("hidden")},
       "perClip": per}
with open(os.path.join(HERE, "apron_pen_%s.json" % tag), "w") as f:
    json.dump(out, f, indent=1)
print("APRON", tag, json.dumps(out["total"]), "frames", nfr, flush=True)
