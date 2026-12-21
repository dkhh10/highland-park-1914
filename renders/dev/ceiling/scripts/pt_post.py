"""Ceiling diagnosis: the 1914 print step on the linear Cycles renders, and the PT | RT pairs. No Blender, no Cycles.

The print step is world/blender/light_pass.py photo1914() (the project's numpy reference of world/src/photo1914.ts,
same parameters file world/src/photo1914.params.json), executed unchanged with bpy stubbed out. Two prints per view:

  pt/<view>.png         RULE: the exposure is keyed by the same rule the browser applies to its own frame
                        (daylight plates: shadowPercentile of the frame's orthochromatic luminance after vignette at
                        the negative's threshold; flash plates: the flash dose chain from the flash illuminance at the
                        main subject, computed in the Cycles scene exactly as the runtime's lit.ts does), and the
                        print fit from the frame's own percentiles. This is the comparison the critic should use.
  build/.../<view>.rtexp.png   ABSOLUTE: the browser plate's own exposure scale and print fit (sidecar lighting.photo
                        exposure, fitHi, fitLp) applied to the PT radiance (both renderers work in the bake's relative
                        radiance units), to show how much of a tonal difference is the key and how much the light.

Differences of photo1914() from the runtime, as its docstring states: percentiles over every pixel (the runtime
point-samples a 64 x 36 grid) and the grain is a blurred gaussian field (the runtime hashes cells); no GTAO term
(the runtime weights its screen-space AO into the key; a path trace has real occlusion instead).

  /usr/bin/python3 renders/dev/ceiling/scripts/pt_post.py [--views R001,...]
"""
import json
import math
import os
import sys
import types

import numpy as np
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", ".."))
os.chdir(ROOT)
for m in ("bpy", "bmesh", "mathutils"):
    mod = types.ModuleType(m)
    if m == "mathutils":
        mod.Matrix = mod.Vector = object
    sys.modules[m] = mod
src = open(os.path.join(ROOT, "world/blender/light_pass.py")).read().rstrip()
assert src.endswith("main()")
G = {"__name__": "lp", "__file__": os.path.join(ROOT, "world/blender/light_pass.py")}
sys.argv = [sys.argv[0]] + [a for a in sys.argv[1:]]
exec(compile(src[: -len("main()")], "light_pass.py", "exec"), G)

# Grain as the runtime draws it (photo1914.ts: one gaussian value per grain cell of size_w of the width, cells
# floor(px / max(W size_w, 1)), i.e. one independent value per pixel at W = 1600). The numpy reference instead blurs
# a gaussian field by sigma = size_w W and renormalises it, which gives 2 to 3 px blobs: a coarser, mottled grain that
# would separate PT from RT by the print step, not the renderer. Only that one call is replaced: gblur on the grain
# field (identified by its sigma, which no other stage of the chain uses).
_gblur = G["gblur"]


def _gblur_runtime_grain(a, sigma, axes=(0, 1)):
    W_ = a.shape[1] if a.ndim >= 2 else 1
    if a.ndim == 2 and abs(sigma - G["PHOTO"]["grain"]["size_w"] * W_) < 1e-9:
        cell = max(W_ * G["PHOTO"]["grain"]["size_w"], 1.0)
        if cell <= 1.0:
            return a          # one independent gaussian per pixel (the caller renormalises to unit std)
        yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]]
        cy, cx = (yy // cell).astype(int), (xx // cell).astype(int)
        return a[np.minimum(cy, a.shape[0] - 1), np.minimum(cx, a.shape[1] - 1)]
    return _gblur(a, sigma, axes)


G["gblur"] = _gblur_runtime_grain

ARGS = sys.argv[1:]
VIEWS = (ARGS[ARGS.index("--views") + 1] if "--views" in ARGS else "R001,R002,R003,R004,R108,R110,R111,R112").split(",")
STATE = {"R001": "A", "R108": "A"}
PT_DIR = os.path.join(ROOT, "build/ceiling/pt")
RT_DIR = os.path.join(ROOT, "build/ceiling/rt")
OUT_PT = os.path.join(ROOT, "renders/dev/ceiling/pt")
OUT_RT = os.path.join(ROOT, "renders/dev/ceiling/rt")
OUT_PAIR = os.path.join(ROOT, "renders/dev/ceiling/pairs")
for d in (OUT_PT, OUT_RT, OUT_PAIR):
    os.makedirs(d, exist_ok=True)


def photo_fixed(lin, cid, scale, d_hi, lp):
    """photo1914() with the exposure scale and the print fit given (the browser plate's), everything else as there."""
    P, c = G["PHOTO"], G["photo1914_chain"](G["PHOTO"])
    real_pct = np.percentile
    # the reference computes key and fit inline; route its two decisions to the given values
    saved = dict(G["FLASH_SUBJECT_E"])
    try:
        G["FLASH_SUBJECT_E"][cid] = 0.0
        H, W = lin.shape[:2]
        w = np.array(P["orthochromaticResponse"]["weights_linearRGB"], np.float32)
        y = lin[..., :3] @ w
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
        r = np.hypot((xx + 0.5) / W * 2 - 1, ((yy + 0.5) / H * 2 - 1) * H / W) / math.hypot(1, H / W)
        vg = P["vignette"]
        y = y * (1 - vg["strength"] * r ** vg["power"])
        y = y * scale
        ha = P["halation"]
        mid = P["negative"]["midIn"]
        hi = np.clip(y - ha["threshold_rel"] * mid, 0, ha.get("sourceCap_rel", 1e9) * mid)
        y = y + ha["strength"] * G["gblur"](hi, ha["radius_w"] * W)
        v = G["photo1914_paper"](G["photo1914_density"](y, c), d_hi, lp, c)
        gr = P["grain"]
        rng = np.random.default_rng(gr["seed"])
        n = G["gblur"](rng.standard_normal((H, W)).astype(np.float32), gr["size_w"] * W)
        n /= max(float(n.std()), 1e-6)
        wgt = (1 - gr["midtoneWeight"]) + gr["midtoneWeight"] * 4 * v * (1 - v)
        v = v + gr["sigma"] * wgt * n
        rb = P["reproductionBlur"]
        med_name = G["print_medium"](cid)
        cf = json.load(open(os.path.join(ROOT, f"world/cameras/{cid}.json")))
        pn = os.path.basename(cf.get("photoFile", ""))
        sig = rb["byMedium"][med_name]["sigma_w"] if pn else rb["freeCameras"]["sigma_w"]
        for pre, e in rb.get("byPage", {}).items():
            if pn and pn.startswith(pre):
                sig = e["sigma_w"]
        v = np.clip(G["gblur"](v.astype(np.float32), sig * W), 0, 1)
        med = dict(P["printStage"]["media"][med_name])
        for pre, bk in P["printStage"].get("paperBlackByPage", {}).items():
            if pn.startswith(pre):
                med["paperBlack"] = bk
        v = np.clip(med["paperBlack"] + (med["paperWhite"] - med["paperBlack"]) * (v - c["vb"]) / (1 - c["vb"]), 0, 1)
        return v[..., None] * np.array(P["printTone"]["rgb"], np.float32)[None, None, :]
    finally:
        G["FLASH_SUBJECT_E"].clear()
        G["FLASH_SUBJECT_E"].update(saved)
        np.percentile = real_pct


def to_png(a, path):
    Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).save(path)


def label(img, text):
    from PIL import ImageDraw
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, 8 * len(text) + 10, 20], fill=(0, 0, 0))
    d.text((5, 4), text, fill=(255, 255, 255))
    return img


summary = {}
for cid in VIEWS:
    npy = os.path.join(PT_DIR, f"{cid}.npy")
    if not os.path.exists(npy):
        print(cid, "no PT render yet")
        continue
    run = json.load(open(os.path.join(PT_DIR, f"{cid}.run.json")))
    side = json.load(open(os.path.join(RT_DIR, f"{cid}_{STATE.get(cid, 'B')}_t1800_photo1914.json")))
    lin = np.load(npy)
    G["FLASH_SUBJECT_E"][cid] = float(run.get("flashSubjectE", 0.0))
    ph = G["photo1914"](lin, cid)
    to_png(ph, os.path.join(OUT_PT, f"{cid}.png"))
    lp_ = side["lighting"]["photo"]
    fx = photo_fixed(lin, cid, lp_["exposure"], lp_["fitHi"], lp_["fitLp"])
    to_png(fx, os.path.join(PT_DIR, f"{cid}.rtexp.png"))
    col = G["display_color"](lin, cid) if "display_color" in G else None
    rt = Image.open(os.path.join(RT_DIR, f"{cid}_{STATE.get(cid, 'B')}_t1800_photo1914.png")).convert("RGB")
    rt.save(os.path.join(OUT_RT, f"{cid}.png"))
    pt = Image.open(os.path.join(OUT_PT, f"{cid}.png")).convert("RGB")
    assert pt.size == rt.size, (cid, pt.size, rt.size)
    pair = Image.new("RGB", (pt.width * 2 + 8, pt.height), (255, 255, 255))
    pair.paste(label(pt.copy(), f"{cid} PT (Cycles, same assets)"), (0, 0))
    pair.paste(label(rt.copy(), f"{cid} RT (browser, main)"), (pt.width + 8, 0))
    pair.save(os.path.join(OUT_PAIR, f"{cid}_PT_RT.jpg"), quality=92)
    e = G["EXPOSURE_LOG"][cid]
    gy = lambda a: (np.asarray(a, np.float32)[..., :3] @ np.array([0.2126, 0.7152, 0.0722])) / 255.0  # noqa: E731
    summary[cid] = {"ptRule": e["rule"], "ptKey": e["key"], "ptExposure": e["exposureScale"], "ptFit": e["fit"],
                    "rtRule": lp_["rule"], "rtExposure": round(lp_["exposure"], 4), "rtFit": {"dHi": round(lp_["fitHi"], 4), "lp": round(lp_["fitLp"], 4)},
                    "ptFlashE": run.get("flashSubjectE"), "rtFlashE": lp_["flashE"],
                    "meanPrint": {"pt": round(float(gy(pt).mean()), 4), "rt": round(float(gy(rt).mean()), 4), "ptAtRtExposure": round(float(fx.mean()), 4)},
                    "renderS": run["renderS"], "samples": run["samples"], "memPeakGB": run["memPeakGB"]}
    print(cid, json.dumps(summary[cid]))
prev = json.load(open(os.path.join(OUT_PT, "summary.json"))) if os.path.exists(os.path.join(OUT_PT, "summary.json")) else {}
prev.update(summary)
json.dump(prev, open(os.path.join(OUT_PT, "summary.json"), "w"), indent=1)
