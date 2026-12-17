"""Light pass 35c: attribution of the runtime's decoded baked light against the path trace's diffuse light
(Diffuse Direct + Indirect, Rec.709 luminance; both E/pi in the bake's unit) per band and per asset, for the
tier's LOD bands (auto) and with every environment set forced to lod0, lod1, lod2 (lmdiag.ts).

  <blender python> -I lmattr.py <ptdir> <lmdir> <lightmap.json> <out.json> VIEW [VIEW ...]
Ratios are sum(runtime L) / sum(path-trace L) over the pixels where both are present (and, per asset, where the
pixel's rect code names that asset); 'shell' = baked pixels without an instance rect (shell, floor, bg atlases).
"""
import json, os, sys
import numpy as np
import OpenImageIO as oiio

PTD, LMD, META, OUTJ = sys.argv[1:5]
VIEWS = sys.argv[5:]
REC = np.array([0.2126, 0.7152, 0.0722])
meta = json.load(open(META))
W, H = meta["atlases"]["inst"]["px"]
known = {}
for a, r in meta["instances"].items():
    for i, st in enumerate(r["lightmapST"]):
        known[(round(st[2] * W), round(st[3] * H))] = a


def png(p):
    i = oiio.ImageInput.open(p); s = i.spec()
    px = i.read_image(0, 0, 0, s.nchannels, "uint8").reshape(s.height, s.width, s.nchannels)[..., :3].astype(np.int64)
    i.close(); return px


def decL(px):
    r, g, b = px[..., 0], px[..., 1], px[..., 2]
    t = (r + g / 255.0) / 255.0
    L = np.power(2.0, t * 24 - 20)
    return np.where(b >= 128, L, np.nan)


def pick(a, h, w):
    """value at the 4 sub-positions of each target pixel; median over the valid ones (codes: first)."""
    Hh, Ww = a.shape[:2]
    ys = (np.arange(h) + 0.5) * Hh / h; xs = (np.arange(w) + 0.5) * Ww / w
    out = []
    for dy in (-0.25, 0.25):
        for dx in (-0.25, 0.25):
            yi = np.clip((ys + dy * Hh / h).astype(int), 0, Hh - 1); xi = np.clip((xs + dx * Ww / w).astype(int), 0, Ww - 1)
            out.append(a[yi][:, xi])
    return out


res = {}
for view in VIEWS:
    d = np.load(os.path.join(PTD, f"pt_{view}_day.npz"))
    h, w = d["Combined_R"].shape
    Lpt = sum(np.stack([d[f"Diffuse {k}_R"], d[f"Diffuse {k}_G"], d[f"Diffuse {k}_B"]], -1).astype(np.float64) for k in ("Direct", "Indirect")) @ REC
    Pp = np.stack([d["Position_X"], d["Position_Y"], d["Position_Z"]], -1)
    Nn = np.stack([d["Normal_X"], d["Normal_Y"], d["Normal_Z"]], -1)
    mi = d["Material Index_X"]
    cam = d["cam"]
    valid = np.abs(Pp).sum(-1) > 1e-6
    dist = np.linalg.norm(Pp - cam, axis=-1)
    floor = (np.abs(mi - 1) < 0.5) & (np.abs(Pp[..., 2]) < 0.15) & valid
    man = (np.abs(mi - 900) < 0.5) & valid
    masks = {"far wall": valid & ~floor & ~man & (np.abs(Nn[..., 2]) < 0.3) & (dist >= 25) & (Pp[..., 2] < 6.0),
             "ceiling": valid & ~man & (Pp[..., 2] > 3.0),
             "floor": floor}
    R = {"view": view}
    rj = json.load(open(os.path.join(LMD, f"{view}.json")))
    for k in ("auto", "lod0", "lod1", "lod2"):
        fL = os.path.join(LMD, f"{view}_L_{k}.png")
        if not os.path.exists(fL):
            continue
        Ls = pick(decL(png(fL)), h, w)
        Lrt = np.nanmedian(np.stack(Ls), 0)
        codes = pick(png(os.path.join(LMD, f"{view}_rect_{k}.png")), h, w)
        c = codes[0]
        same = np.all([np.all(cc == c, -1) for cc in codes], 0)   # all four sub-samples on one rect (no edge blend)
        asset = np.full((h, w), "", dtype=object)
        nz = same & (c.sum(-1) > 0)
        ys, xs = np.nonzero(nz)
        for y, x in zip(ys, xs):
            r_, g_, b_ = c[y, x]
            asset[y, x] = known.get((int(r_ + 256 * (b_ & 15)), int(g_ + 256 * (b_ >> 4))), "?rect")
        asset[same & (c.sum(-1) == 0)] = "shell/floor/bg"
        # probe grid: lod per cell
        pr = rj.get(f"probe_{k}", [])
        GX, GY = 160, 90
        lodg = np.full((GY, GX), -1); assg = np.full((GY, GX), "", dtype=object)
        for q, p in enumerate(pr):
            lodg[q // GX, q % GX] = -1 if p["lod"] is None else p["lod"]; assg[q // GX, q % GX] = p["asset"] or ""
        lodpx = lodg[((np.arange(h) + 0.5) * GY / h).astype(int)][:, ((np.arange(w) + 0.5) * GX / w).astype(int)]
        both = np.isfinite(Lrt) & (Lpt > 0)
        KR = {}
        for bn, m in masks.items():
            mm = m & both
            row = {"n": int(mm.sum()), "n_band": int(m.sum()), "ratio": float(Lrt[mm].sum() / max(Lpt[mm].sum(), 1e-12)),
                   "median_log2": float(np.median(np.log2(Lrt[mm] / Lpt[mm]))) if mm.any() else None}
            per = {}
            for a in sorted(set(asset[mm].tolist())):
                if a == "":
                    continue
                am = mm & (asset == a)
                if am.sum() < 20:
                    continue
                lods = {int(l): int(((lodpx == l) & am).sum()) for l in (0, 1, 2) if ((lodpx == l) & am).any()}
                per[a] = {"n": int(am.sum()), "share_of_rt": float(Lrt[am].sum() / max(Lrt[mm].sum(), 1e-12)), "share_of_pt": float(Lpt[am].sum() / max(Lpt[mm].sum(), 1e-12)),
                          "ratio": float(Lrt[am].sum() / max(Lpt[am].sum(), 1e-12)), "lods_probe": lods}
            row["assets"] = per
            KR[bn] = row
        R[k] = KR
        np.save(os.path.join(LMD, f"{view}_ratio_{k}.npy"), np.where(both, Lrt / np.maximum(Lpt, 1e-12), np.nan))
    res[view] = R
json.dump(res, open(OUTJ, "w"), indent=1)
for v, R in res.items():
    for k in ("auto", "lod0", "lod1", "lod2"):
        if k not in R:
            continue
        for bn in ("ceiling", "far wall", "floor"):
            r = R[k][bn]
            top = sorted(r["assets"].items(), key=lambda kv: -kv[1]["share_of_rt"])[:6]
            print(v, k, bn, "n", r["n"], "/", r["n_band"], "ratio %.2f" % r["ratio"], "| " + "; ".join(f"{a} n{x['n']} rt{x['share_of_rt']:.2f} pt{x['share_of_pt']:.2f} r{x['ratio']:.2f} {x['lods_probe']}" for a, x in top))
