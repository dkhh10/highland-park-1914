"""Light pass 36 item 1: split of the floor's specular, runtime against the path trace, per cmp34 band.

Runtime (rt36diag.ts captures, bare scene, colour mode at held exposure, inverted through the colour curve as cmp34):
  spec   = bare_f0 - bare_f0_nospec              probe specular as drawn (x haze transmittance T)
  spec_u = bare_f0_noocc - bare_f0_nospec        the same without the bake-ratio specular occlusion
  occ    = spec / spec_u
  rough, NdotV from debug 8 (local diagnosis patch, build/p36/diag_patch.diff); FssEss = 0.04 A + B from three's DFG LUT
  R_occ  = spec / FssEss    (the radiance the lobe returns, after occlusion);  R = R_occ / occ
Path trace (pt36 npz): glossy = Glossy Color x (Glossy Direct + Indirect); Gc = Glossy Color; Gl = Direct + Indirect.
All luminance with the orthochromatic weights (cmp34). Pixel means over the band mask (path-trace positions).
  <blender python> -I spec36.py <ptdir> <rtdir> <out.json> VIEW...
"""
import json, math, os, sys
import numpy as np
import OpenImageIO as oiio

ROOT = os.getcwd()
PTD, RTD, OUTJ = sys.argv[1:4]
VIEWS = sys.argv[4:]
P = json.load(open(os.path.join(ROOT, "world/src/photo1914.params.json")))
ORTHO = np.array(P["orthochromaticResponse"]["weights_linearRGB"])


def colour_map():
    c = P["colourPreview"]["displayCurve"]
    s = c["white"]["displaySrgb"]
    m2 = s / 12.92 if s <= 0.04045 else ((s + 0.055) / 1.055) ** 2.4
    mg = c["midGrey"]
    a = (1 / mg["displayLinear"] - 1 / m2) / (1 / mg["x"] - 1 / c["white"]["x"])
    b = 1 / mg["displayLinear"] - a / mg["x"]
    return 1 / a, a / b


GAIN, SHOULDER = colour_map()


def srgb_dec(v):
    return np.where(v <= 0.04045, v / 12.92, np.power((v + 0.055) / 1.055, 2.4))


def load_png(path):
    i = oiio.ImageInput.open(path)
    s = i.spec()
    px = i.read_image(0, 0, 0, s.nchannels, "uint8").reshape(s.height, s.width, s.nchannels)[..., :3]
    i.close()
    return px.astype(np.float64) / 255.0


def inv(img, ex):
    m = np.minimum(srgb_dec(img), 0.999)
    return m / (GAIN - m / SHOULDER) / ex


def down(a, h, w):
    H, Wd = a.shape[:2]
    ys = (np.arange(h) + 0.5) * H / h
    xs = (np.arange(w) + 0.5) * Wd / w
    out = 0
    for dy in (-0.25, 0.25):
        for dx in (-0.25, 0.25):
            yi = np.clip((ys + dy * H / h).astype(int), 0, H - 1)
            xi = np.clip((xs + dx * Wd / w).astype(int), 0, Wd - 1)
            out = out + a[yi][:, xi]
    return out / 4


def half(u16):
    return np.frombuffer(np.array(u16, dtype=np.uint16).tobytes(), dtype=np.float16).astype(np.float64)


def dfg_lut():
    src = open(os.path.join(ROOT, "node_modules/three/src/nodes/functions/BSDF/DFGLUT.js")).read()
    body = src[src.index("new Uint16Array( [") + len("new Uint16Array( ["): src.index("] );")]
    vals = [int(t, 16) for t in body.replace("\n", " ").replace("\t", " ").split(",") if t.strip()]
    return half(vals).reshape(16, 16, 2)       # [row = dotNV, col = roughness, (A, B)]


LUT = dfg_lut()


def lut_sample(r, nv):
    """three's texture(lut, vec2(roughness, dotNV)), bilinear, clamp to edge, texel centres at (i + 0.5) / 16."""
    x = np.clip(r * 16 - 0.5, 0, 15)
    y = np.clip(nv * 16 - 0.5, 0, 15)
    x0, y0 = np.floor(x).astype(int), np.floor(y).astype(int)
    x1, y1 = np.minimum(x0 + 1, 15), np.minimum(y0 + 1, 15)
    fx, fy = (x - x0)[..., None], (y - y0)[..., None]
    a = LUT[y0, x0] * (1 - fx) + LUT[y0, x1] * fx
    b = LUT[y1, x0] * (1 - fx) + LUT[y1, x1] * fx
    return a * (1 - fy) + b * fy


res = {}
for view in VIEWS:
    day = np.load(os.path.join(PTD, f"pt_{view}_day.npz"))
    h, w = day["Combined_R"].shape
    g3 = lambda z, k: np.stack([z[f"{k}_R"], z[f"{k}_G"], z[f"{k}_B"]], -1).astype(np.float64)
    cam = day["cam"]
    Pp = g3(day, "Position") if "Position_R" in day.files else np.stack([day["Position_X"], day["Position_Y"], day["Position_Z"]], -1)
    Nn = np.stack([day["Normal_X"], day["Normal_Y"], day["Normal_Z"]], -1)
    mi = day["Material Index_X"]
    valid = np.abs(Pp).sum(-1) > 1e-6
    dist = np.linalg.norm(Pp - cam, axis=-1)
    floor = (np.abs(mi - 1) < 0.5) & (np.abs(Pp[..., 2]) < 0.15) & valid
    vdir = (cam - Pp) / np.maximum(dist[..., None], 1e-9)
    nv_pt = np.clip((Nn * vdir).sum(-1), 0, 1)
    Gc = g3(day, "Glossy Color") @ ORTHO
    Gl = (g3(day, "Glossy Direct") + g3(day, "Glossy Indirect")) @ ORTHO
    glossy = ((g3(day, "Glossy Direct") + g3(day, "Glossy Indirect")) * g3(day, "Glossy Color")) @ ORTHO
    Dc = g3(day, "Diffuse Color") @ ORTHO
    diff = ((g3(day, "Diffuse Direct") + g3(day, "Diffuse Indirect")) * g3(day, "Diffuse Color")) @ ORTHO
    rj = json.load(open(os.path.join(RTD, f"{view}.json")))
    ex = rj["exposure"]
    cap = lambda k: down(inv(load_png(os.path.join(RTD, f"{view}_{k}.png")), ex), h, w) @ ORTHO
    b0, ns, nocc = cap("bare_f0"), cap("bare_f0_nospec"), cap("bare_f0_noocc")
    rn = down(load_png(os.path.join(RTD, f"{view}_roughnv.png")), h, w)
    alb = down(load_png(os.path.join(RTD, f"{view}_albedo.png")) ** 2.2, h, w) @ ORTHO
    rough, nv_rt = rn[..., 0], rn[..., 1]
    ab = lut_sample(rough, nv_rt)
    fss = 0.04 * ab[..., 0] + ab[..., 1]
    spec, spec_u = b0 - ns, nocc - ns
    rows = {}
    for nm, a, b in (("floor near", 2, 6), ("floor mid", 6, 15), ("floor far", 15, 40)):
        m = floor & (dist >= a) & (dist < b) & (rn[..., 2] > 0.99)   # debug 8 blue = 1 on drawn surfaces
        if m.sum() < 20:
            continue
        mean = lambda x: float(x[m].mean())
        r = {"n": int(m.sum()),
             "rt_spec": mean(spec), "pt_glossy": mean(glossy), "spec_over_glossy": mean(spec) / mean(glossy),
             "rt_total_over_pt": mean(b0) / (mean(glossy) + mean(diff)),
             "rt_nospec_over_pt_diffuse": mean(ns) / mean(diff),
             "pt_glossy_share": mean(glossy) / (mean(glossy) + mean(diff)),
             "rt_occ": mean(spec) / max(mean(spec_u), 1e-12), "rt_spec_unocc_over_glossy": mean(spec_u) / mean(glossy),
             "rt_rough_median": float(np.median(rough[m])), "rt_rough_p10_p90": [float(np.percentile(rough[m], 10)), float(np.percentile(rough[m], 90))],
             "rt_nv_median": float(np.median(nv_rt[m])), "pt_nv_median": float(np.median(nv_pt[m])),
             "rt_FssEss_mean": mean(fss), "pt_glossColor_mean": mean(Gc),
             "rt_R_occ_mean": mean(spec) / mean(fss), "pt_Gl_mean": mean(Gl),
             "rt_albedo_mean": mean(alb), "pt_diffColor_mean": mean(Dc)}
        r["brdf_ratio_rt_over_pt"] = r["rt_FssEss_mean"] / r["pt_glossColor_mean"]
        r["radiance_ratio_rt_over_pt"] = r["rt_R_occ_mean"] / r["pt_Gl_mean"]
        rows[nm] = r
    res[view] = rows
    for nm, r in rows.items():
        print(f"{view:5s} {nm:10s} n {r['n']:6d} spec/gl {r['spec_over_glossy']:.2f} | total {r['rt_total_over_pt']:.2f} diff {r['rt_nospec_over_pt_diffuse']:.2f} "
              f"glshare {r['pt_glossy_share']:.2f} | occ {r['rt_occ']:.2f} unocc/gl {r['rt_spec_unocc_over_glossy']:.2f} | rough {r['rt_rough_median']:.2f} "
              f"nv rt {r['rt_nv_median']:.2f} pt {r['pt_nv_median']:.2f} | Fss {r['rt_FssEss_mean']:.4f} Gc {r['pt_glossColor_mean']:.4f} (x{r['brdf_ratio_rt_over_pt']:.2f}) "
              f"| R {r['rt_R_occ_mean']:.4g} Gl {r['pt_Gl_mean']:.4g} (x{r['radiance_ratio_rt_over_pt']:.2f}) | alb {r['rt_albedo_mean']:.4f} Dc {r['pt_diffColor_mean']:.4f}")
json.dump(res, open(OUTJ, "w"), indent=1)
