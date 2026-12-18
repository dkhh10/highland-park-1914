"""Light pass 37: split a cmp34 band by surface class (path trace Object / Material Index passes, idmap from pt37.py).
Per class: pixels, the class's share of the path trace's day light in the band, runtime / path trace (day, linear, ortho
luminance, the cmp34 inversion), the haze share on each side (runtime 1 - nohaze/f0; path trace Volume passes / Combined),
and for lightmapped runtime pixels the light and colour split: runtime decoded baked L (debug 2, fully covered pixels)
against the path trace's Diffuse Direct + Indirect (E/pi, no camera-ray transmittance), runtime final albedo (debug 7)
against the path trace's Diffuse Color / T (T = camera-ray haze transmittance, from the haze extinction along the ray).
  <blender python> -I split37.py <ptdir> <rtdir> <view> [band] [--by object|material]
band: ceiling (z > 3 m, default), floor_near, floor_mid, floor_far, farwall."""
import json, math, os, sys
import numpy as np
import OpenImageIO as oiio

ROOT = os.getcwd()
PTD, RTD, VIEW = sys.argv[1:4]
BAND = sys.argv[4] if len(sys.argv) > 4 and not sys.argv[4].startswith("--") else "ceiling"
BY = sys.argv[sys.argv.index("--by") + 1] if "--by" in sys.argv else "object"
P = json.load(open(os.path.join(ROOT, "world/src/photo1914.params.json")))
ORTHO = np.array(P["orthochromaticResponse"]["weights_linearRGB"])
REC = np.array([0.2126, 0.7152, 0.0722])
LIGHT = json.load(open(os.path.join(ROOT, "world/lighting/shop_se.json")))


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
    return px


def inv(img, ex):
    m = np.minimum(srgb_dec(img.astype(np.float64) / 255.0), 0.999)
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


def nearest(a, h, w):
    H, Wd = a.shape[:2]
    return a[((np.arange(h) + .5) * H / h).astype(int)][:, ((np.arange(w) + .5) * Wd / w).astype(int)]


def full_cov(a):
    r = a[..., 0].astype(float)
    ok = a[..., 2] >= 254.5
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        ok &= np.abs(np.roll(np.roll(r, dy, 0), dx, 1) - r) <= 6
    return ok


def decodeL(a):
    a = a.astype(float)
    tt = (a[..., 0] + a[..., 1] / 255.0) / 255.0
    return np.where(full_cov(a), 2.0 ** (tt * 24 - 20), np.nan)


d = np.load(os.path.join(PTD, f"pt_{VIEW}_day.npz"))
g3 = lambda k: np.stack([d[f"{k}_R"], d[f"{k}_G"], d[f"{k}_B"]], -1).astype(np.float64)
h, w = d["Combined_R"].shape
cam = d["cam"]
Pp = np.stack([d["Position_X"], d["Position_Y"], d["Position_Z"]], -1)
Nn = np.stack([d["Normal_X"], d["Normal_Y"], d["Normal_Z"]], -1)
mi = d["Material Index_X"]
oi = d["Object Index_X"]
valid = np.abs(Pp).sum(-1) > 1e-6
dist = np.linalg.norm(Pp - cam, axis=-1)
floor = (np.abs(mi - 1) < 0.5) & (np.abs(Pp[..., 2]) < 0.15) & valid
man = np.abs(mi - 900) < 0.5
bands = {"ceiling": valid & ~man & (Pp[..., 2] > 3.0),
         "floor_near": floor & (dist >= 2) & (dist < 6), "floor_mid": floor & (dist >= 6) & (dist < 15), "floor_far": floor & (dist >= 15) & (dist < 40),
         "farwall": valid & ~floor & ~man & (np.abs(Nn[..., 2]) < 0.3) & (dist >= 25) & (Pp[..., 2] < 6.0)}
band = bands[BAND]
idm = json.load(open([os.path.join(PTD, f) for f in os.listdir(PTD) if f.startswith("idmap_")][0]))
oname = {v: k for k, v in idm["object"].items()}
mname = {v: k for k, v in idm["material"].items()}
mname[1] = "floor (wood/concrete)"

pt = g3("Combined")
vol = g3("Volume Direct") + g3("Volume Indirect")
Ldif = g3("Diffuse Direct") + g3("Diffuse Indirect")
Cdif = g3("Diffuse Color")
gl = (g3("Glossy Direct") + g3("Glossy Indirect")) * g3("Glossy Color")
# camera-ray transmittance through the haze (shop_se.json haze: floor below layerSplit, roof up to top; the PT box
# covers the shop's plan, so inside the hall the ray sees these layers only): integrate along the ray, 64 steps
hz = LIGHT["haze"]
ef, er = hz["extinction_per_m"]["floor"], hz["extinction_per_m"]["roof"]
split, top = hz["layerSplit_ft"] * 0.3048, hz["top_ft"] * 0.3048
ts = (np.arange(64) + 0.5) / 64
zs = cam[2] + (Pp[..., 2:3] - cam[2]) * ts
sig = np.where(zs < split, ef, np.where(zs < top, er, 0.0))
T = np.exp(-sig.mean(-1) * dist)

rj = json.load(open(os.path.join(RTD, f"{VIEW}.json")))
ex = rj["exposure"]
# the glazing clips in the colour captures: reconstructed from the glassScale 1/16 and 1/32 captures (cmp37.py)
_g16, _g32 = os.path.join(RTD, f"{VIEW}_bare_f0_glass16.png"), os.path.join(RTD, f"{VIEW}_bare_f0_glass32.png")
_gm = None
if os.path.exists(_g16) and os.path.exists(_g32):
    _b16, _b32 = load_png(_g16).astype(int), load_png(_g32).astype(int)
    _gm = np.abs(_b16 - _b32).max(-1) > 1
    _G16, _G32 = inv(_b16.astype(np.uint8), ex), inv(_b32.astype(np.uint8), ex)
    _fix = _G32 + 32 * (_G16 - _G32) * 31 / 32


def cap(k):
    a = inv(load_png(os.path.join(RTD, f"{VIEW}_{k}.png")), ex)
    if _gm is not None:
        a = np.where(_gm[..., None], _fix, a)
    return down(a, h, w)
rt = cap("bare_f0")
rtnh = cap("bare_f0_nohaze")
rtns = cap("bare_f0_nospec")
Lr = nearest(decodeL(load_png(os.path.join(RTD, f"{VIEW}_bakedL.png"))), h, w)
alb_png = load_png(os.path.join(RTD, f"{VIEW}_albedo.png")).astype(float) / 255.0
alb = nearest(np.power(alb_png, 2.2), h, w)

key = oi if BY == "object" else mi
names = oname if BY == "object" else mname
lum = lambda a, m: float((a[m] @ ORTHO).sum())
tot_pt = lum(pt, band)
tot_rt = lum(rt, band)
print(f"== {VIEW} {BAND} n {int(band.sum())}: RT/PT day {tot_rt / tot_pt:.3f}; PT volume share {lum(vol, band) / tot_pt:.2f}, RT haze share {1 - lum(rtnh, band) / tot_rt:.2f}; "
      f"PT glossy share {lum(gl, band) / tot_pt:.2f}, RT spec share {1 - lum(rtns, band) / tot_rt:.2f}; mean T {float(T[band].mean()):.3f}")
rows = []
for k in np.unique(key[band]):
    m = band & (key == k)
    n = int(m.sum())
    if n < 40:
        continue
    mL = m & np.isfinite(Lr)
    r = {"name": names.get(int(round(k)), f"#{int(k)}"), "n": n, "pt_share": lum(pt, m) / tot_pt, "ratio": lum(rt, m) / max(lum(pt, m), 1e-12),
         "pt_vol": lum(vol, m) / max(lum(pt, m), 1e-12), "rt_haze": 1 - lum(rtnh, m) / max(lum(rt, m), 1e-12),
         "nohaze_ratio": lum(rtnh, m) / max(lum(pt - vol, m), 1e-12),
         "pt_gl": lum(gl, m) / max(lum(pt, m), 1e-12), "rt_spec": 1 - lum(rtns, m) / max(lum(rt, m), 1e-12),
         "nL": int(mL.sum())}
    if mL.sum() > 20:
        r["L_ratio"] = float(np.nansum(Lr[mL]) / (Ldif[mL] @ REC).sum())
        r["alb_ratio"] = float((alb[mL] @ REC).sum() / ((Cdif[mL] @ REC) / T[mL]).sum())
        r["rt_alb"] = float((alb[mL] @ REC).mean())
        r["pt_alb"] = float(((Cdif[mL] @ REC) / T[mL]).mean())
    rows.append(r)
rows.sort(key=lambda r: -r["pt_share"])
f = lambda v: "  -  " if v is None else f"{v:5.2f}"
print(f"{'class':42s} {'n':>6s} {'PTshare':>7s} {'RT/PT':>6s} {'noHz':>5s} | {'PTvol':>5s} {'RThz':>5s} | {'PTgl':>5s} {'RTsp':>5s} | {'nL':>5s} {'L':>5s} {'alb':>5s} {'RTa':>5s} {'PTa':>5s}")
for r in rows:
    print(f"{r['name'][:42]:42s} {r['n']:6d} {r['pt_share']:7.3f} {r['ratio']:6.2f} {r['nohaze_ratio']:5.2f} | {r['pt_vol']:5.2f} {r['rt_haze']:5.2f} | {r['pt_gl']:5.2f} {r['rt_spec']:5.2f} | {r['nL']:5d} {f(r.get('L_ratio'))} {f(r.get('alb_ratio'))} {f(r.get('rt_alb'))} {f(r.get('pt_alb'))}")
json.dump(rows, open(os.path.join(RTD, f"split_{VIEW}_{BAND}_{BY}.json"), "w"), indent=0)
