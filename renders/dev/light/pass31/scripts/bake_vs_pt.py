"""Shipped floor lightmap against the path trace's irradiance at the same floor points (the path
trace's own floor pixels, Position pass), per distance band: does the bake carry the light the
path tracer finds? Also the low-res lightmap. Line AO (per-state) is applied as in the runtime.
  <blender python> build/p31/bake_vs_pt.py R004 W04 R111
"""
import json
import os
import sys

import numpy as np
import OpenImageIO as oiio

ROOT = os.getcwd()
FT = 0.3048
W = np.array([0.2126, 0.7152, 0.0722])
M = json.load(open(os.path.join(ROOT, "assets/light/shop_se.lightmap.json")))
A = M["atlases"]["floor"]
pl = A["planar"]


def read(path):
    i = oiio.ImageInput.open(path)
    s = i.spec()
    px = i.read_image(0, 0, 0, s.nchannels, "float").reshape(s.height, s.width, s.nchannels)
    i.close()
    return px


LM = read(os.path.join(ROOT, A["file"]))
H, Wd = LM.shape[:2]
la = M["lineAO"]


def lineao(X, Y, state):
    st = la["states"].get(state) if isinstance(la.get("states"), dict) else None
    if not st or not la.get("use", True):
        return np.ones_like(X)
    f = st.get("file")
    p = st.get("planar") or la.get("planar")
    if not f or not p:
        return np.ones_like(X)
    img = read(os.path.join(ROOT, f))[..., 0]
    u = (X - p["X0_ft"]) / p["W_ft"]
    v = (Y - p["Y0_ft"]) / p["H_ft"]
    ins = (u >= 0) & (u < 1) & (v >= 0) & (v < 1)
    r = np.clip(((1 - v) * img.shape[0]).astype(int), 0, img.shape[0] - 1)
    c = np.clip((u * img.shape[1]).astype(int), 0, img.shape[1] - 1)
    out = np.ones_like(X)
    out[ins] = img[r[ins], c[ins]]
    return out


for view in sys.argv[1:]:
    cf = os.path.join(ROOT, f"world/cameras/{view}.json")
    if not os.path.exists(cf):
        cf = os.path.join(ROOT, "build/p31/cams", f"{view}.json")
    state = json.load(open(cf))["state"][0]
    d = np.load(os.path.join(ROOT, f"build/p31/ref/ref_{view}_s1.npz"))
    cam = d["cam"]
    P = np.stack([d["Position_X"], d["Position_Y"], d["Position_Z"]], -1)
    valid = np.abs(P).sum(-1) > 1e-6
    floor = (np.abs(d["Material Index_X"] - 1) < 0.5) & (np.abs(P[..., 2]) < 0.15) & valid
    dist = np.linalg.norm(P - cam, axis=-1)
    irr = sum(W[i] * (d[f"Diffuse Direct_{c}"] + d[f"Diffuse Indirect_{c}"]) for i, c in enumerate("RGB"))
    X, Y = P[..., 0] / FT, P[..., 1] / FT
    u = (X - pl["X0_ft"]) / pl["W_ft"]
    v = (Y - pl["Y0_ft"]) / pl["H_ft"]
    r = np.clip(((1 - v) * H).astype(int), 0, H - 1)
    c = np.clip((u * Wd).astype(int), 0, Wd - 1)
    texel = LM[r, c, :3]
    L = (np.power(np.clip(texel, 0, 1), 2.2) * A["range"]) @ W
    lao = lineao(X, Y, state)
    print(f"== {view} (state {state}); lineAO files: {json.dumps(la['states'][state])[:160] if state in la.get('states', {}) else 'none'}")
    for name, a, b in (("near", 2, 6), ("mid", 6, 15), ("far", 15, 40)):
        m = floor & (dist >= a) & (dist < b)
        if not m.any():
            continue
        pt, bk, bka = irr[m].mean(), L[m].mean(), (L * lao)[m].mean()
        print(f"  {name:4s} n {m.sum():6d}  PT E/pi {pt:.5f}  bake L {bk:.5f} (bake/PT {bk / pt:.3f})  bake x lineAO {bka:.5f} ({bka / pt:.3f})  floor X {X[m].min():.0f}-{X[m].max():.0f} ft")
