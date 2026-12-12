"""Vertex counts per garment piece (tested vertices, as pilot_metrics.measure) for both men, so the
penetration counts can be read as rates. blender -b --factory-startup -P build/pilot_cc0/pilot_counts.py"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "..", "world", "blender"))
sys.path.insert(0, HERE)
import numpy as np  # noqa: E402
import char_mh_build as mb  # noqa: E402
import char_rig as cr  # noqa: E402
import pilot_render as prd  # noqa: E402

sk = cr.Skeleton(cr.BODY_TYPES["b1"])
a0 = mb.body_arrays(sk, 0)
P_ = a0["PIECE"]
skin0 = (P_ == cr.PC["body"]) | ((P_ == cr.PC["shirt_rolled"]) & (a0["REG"] == cr.R["forearm_lower"]))
pil = prd.load_pilot(0)
out = {}
for who, arr, skin in (("present", a0, skin0), ("pilot", pil, pil["PIECE"] == cr.PC["body"])):
    out[who] = {g: int(((arr["PIECE"] == cr.PC[g]) & ~skin).sum()) for g in ("shirt_rolled", "trousers", "waistcoat", "apron_long")}
print("COUNTS", json.dumps(out))
