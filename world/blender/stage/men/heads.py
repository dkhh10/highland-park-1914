"""Head textures in the ICT UV layout (atlas 2:1, left half face, right half back of the head):
colour from CC0 MakeHuman skins (mottling, wrinkles) under own tone, sun, stubble, brow and grime
painting; normal map from the wrinkles, pores and hair."""
from figure import *
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import gaussian_filter as G, map_coordinates, distance_transform_edt
from scipy.interpolate import RBFInterpolator

N = 1024
LOOK = {   # linear skin tone, ratio of old skin, stubble (density, grey), hair colour linear, moustache, grime
    "A": dict(tone=(.47, .285, .205), old=.0, mid=.35, wr=.35, stub=.22, stubc=(.10, .065, .04), hair=(.075, .042, .022), brow=1.0, grime=.8, red=1.0, seed=3),
    "B": dict(tone=(.43, .262, .185), old=.9, mid=.1, wr=1.15, stub=.55, stubc=(.30, .28, .26), hair=(.20, .18, .16), brow=.9, grime=1.0, red=1.35, seed=7),
    "C": dict(tone=(.385, .225, .150), old=.45, mid=.55, wr=.75, stub=.8, stubc=(.035, .028, .024), hair=(.022, .017, .014), brow=1.25, grime=1.1, red=.9, seed=11),
}
s2l = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
l2s = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 0, None) ** (1 / 2.4) - .055)


def uvs():
    D = ict(); vt = np.zeros((len(D["V"]), 2))
    for f, t in zip(D["F"], D["FT"]):
        m = f >= 0; vt[f[m]] = D["T"][t[m]]
    return vt


PAIRS = {36: (145, 215), 39: (192, 211), 42: (271, 212), 45: (322, 208), 37: (155, 206), 38: (175, 203), 43: (288, 206), 44: (308, 203), 40: (172, 222), 47: (292, 222), 17: (100, 192), 19: (150, 184), 21: (205, 182), 22: (252, 182), 24: (307, 184), 26: (365, 190), 27: (231, 208), 30: (231, 272), 31: (200, 294), 33: (231, 301), 35: (265, 294), 48: (193, 360), 51: (231, 341), 54: (270, 360), 57: (231, 384), 8: (231, 442), 6: (165, 455), 10: (300, 455), 3: (75, 370), 13: (390, 370)}
EXTRA = [((.5, .97), (231, 85)), ((.2, .95), (85, 85)), ((.8, .95), (380, 85)), ((.09, .66), (48, 285)), ((.91, .66), (418, 285)), ((.12, .28), (45, 440)), ((.88, .28), (425, 440)), ((.5, .03), (231, 528)), ((.2, .08), (125, 500)), ((.8, .08), (340, 500))]


def noise(rng, n, s, wrap=None):
    a = G(rng.normal(size=(n, n)), s, mode="wrap"); return a / a.std()


def lines(n, segs, width, blur=0.):
    im = Image.new("L", (n * 2, n * 2), 0); d = ImageDraw.Draw(im)
    for p, w, v in segs: d.line([tuple(q * 2) for q in p], fill=int(v * 255), width=max(1, int(round(w * 2))), joint="curve")
    a = np.asarray(im.resize((n, n), 1), float) / 255; return G(a, blur) if blur else a


def stroke(P, w, xx, yy):
    """A soft line through the points P (pixels) that is widest and deepest in its middle."""
    from scipy.interpolate import CubicSpline
    P = CubicSpline(np.arange(len(P)), P)(np.linspace(0, len(P) - 1, 6 * len(P))); d = np.full(xx.shape, 1e9); u = np.zeros(xx.shape); n = len(P) - 1
    for i in range(n):
        a, b = P[i], P[i + 1]; e = b - a; t = np.clip(((xx - a[0]) * e[0] + (yy - a[1]) * e[1]) / (e @ e), 0, 1); q = np.hypot(xx - a[0] - t * e[0], yy - a[1] - t * e[1]); c = q < d; d[c] = q[c]; u[c] = (i + t[c]) / n
    return np.exp(-(d / w) ** 2) * np.sin(np.pi * np.clip(u, .02, .98)) ** .5


def folds(k, L_, xx, yy):
    """The lines a face has at rest: from the wings of the nose past the mouth, under the lower lids, between the brows, under the lip. 0..1."""
    f = np.zeros(xx.shape); C_ = L_[33]
    for wing, corner, sg in ((31, 48, -1), (35, 54, 1)):
        a, b = L_[wing], L_[corner]; f += stroke(np.array([a + [sg * 14, -20], a + [sg * 40, 14], [b[0] + sg * 34, (a[1] + b[1]) / 2 + 8], b + [sg * 30, 6]]), 6.5, xx, yy) * (.45 + .55 * min(1, k["wr"] + k["mid"]))
    for ids, sg in (((39, 40, 41, 36), -1), ((42, 47, 46, 45), 1)): f += stroke(L_[list(ids)] + [0, 1] * np.array([[10], [27], [27], [14]]), 5., xx, yy) * (.40 + .45 * min(1, k["wr"] + .5 * k["mid"]))
    m = (L_[21] + L_[22]) / 2
    for sg in (-1, 1): f += stroke(np.array([m + [sg * 15, 16], m + [sg * 11, -8], m + [sg * 14, -34]]), 4., xx, yy) * min(1, .8 * k["wr"])
    return f + .5 * stroke(np.array([L_[58] + [-14, 20], L_[57] + [0, 26], L_[56] + [14, 20]]), 9., xx, yy)


def life(a, k, L_, rng, xx, yy):
    """What tells skin from rubber at one to two metres: not pores but patches. Yellow forehead, red nose, cheeks and rims, sallow and dark under the eyes, a grey-blue beard, oil in the lines."""
    v = k["vivid"]; blob = lambda x, y, p, q: np.exp(-(((xx - x) / p) ** 2 + ((yy - y) / q) ** 2)); e = [L_[36:42].mean(0), L_[42:48].mean(0)]; bags = sum(blob(c[0], c[1] + 26, 44, 17) for c in e); lids = sum(blob(c[0], c[1] - 20, 52, 18) for c in e); inner = blob(L_[39][0] + 8, L_[39][1] + 2, 15, 22) + blob(L_[42][0] - 8, L_[42][1] + 2, 15, 22)
    fore = blob(N / 2, L_[19][1] - 75, 250, 70); mouth = blob(L_[57][0], (L_[33][1] + L_[57][1]) / 2, 120, 60); veins = np.clip(noise(rng, N, 2.0) - .7, 0, 2) * (blob(L_[31][0] - 85, L_[30][1] + 18, 75, 45) + blob(L_[35][0] + 85, L_[30][1] + 18, 75, 45) + blob(L_[30][0], L_[30][1] + 8, 36, 30))
    lg = bags[..., None] * np.array([-.20, -.26, -.17]) + lids[..., None] * np.array([-.14, -.24, -.24]) + inner[..., None] * np.array([-.22, -.32, -.28]) + fore[..., None] * np.array([.03, .02, -.07]) + mouth[..., None] * np.array([-.05, -.02, .03]) + veins[..., None] * np.array([.0, -.16, -.13])
    lg = lg + noise(rng, N, 34)[..., None] * np.array([.035, .055, .05]) + noise(rng, N, 12)[..., None] * np.array([.035, .06, .055]) + noise(rng, N, 2.6)[..., None] * np.array([.035, .05, .05]) + noise(rng, N, 1.1)[..., None] * np.array([.04, .055, .055]) - folds(k, L_, xx, yy)[..., None] * np.array([.36, .52, .54]) * (.6 + .5 * k["wr"])
    return a * np.exp(lg * v / 1.5)


from scipy.ndimage import gaussian_filter1d as G1


def calm(a, keep=.45):
    """The red and orange blotches of 3 to 20 mm at cheek and ear: only their colour goes back to this share. Light and dark, pores, lines and spots stay as they are (D445)."""
    q = np.log(np.maximum(a, 1e-4)); hue = q - q.mean(-1, keepdims=True); mid = np.stack([G(hue[..., c], 4) - G(hue[..., c], 45) for c in range(3)], -1); return np.exp(q - (1 - keep) * mid)


def build(m, out):
    k = LOOK[m]; rng = np.random.default_rng(k["seed"]); D = ict(); lm = D["lm"]; uv = uvs(); L_ = uv[lm] * [N, -N] + [0, N]   # pixel, row down
    f = figure(m); X = f["X"][:14062]; src = np.array([uv[lm[i]] for i in PAIRS] + [e[0] for e in EXTRA]); dst = np.array([PAIRS[i] for i in PAIRS] + [e[1] for e in EXTRA], float); yy, xx = np.mgrid[0:N, 0:N]; q = np.stack([(xx.ravel() + .5) / N, 1 - (yy.ravel() + .5) / N], 1)
    w = RBFInterpolator(src, dst, smoothing=1e-5, kernel="thin_plate_spline")(q[(yy.ravel() % 8 == 0) & (xx.ravel() % 8 == 0)]).reshape(N // 8, N // 8, 2); w = np.stack([np.asarray(Image.fromarray(w[..., i].astype(np.float32)).resize((N, N), 3)) for i in (0, 1)], -1)
    def skin_(p): a = np.asarray(Image.open(os.path.join(MH, "system_assets_cc0/skins", p)).convert("RGB"), float) / 255; cx, cy = np.clip(w[..., 0], 4, 470), np.clip(w[..., 1], 60, 520); return s2l(np.stack([map_coordinates(a[..., c], [1289 - cx, 1500 + cy], order=3, mode="nearest") for c in range(3)], -1))
    S = [skin_("young_caucasian_male/young_lightskinned_male_diffuse.png"), skin_("middleage_caucasian_male/middleage_lightskinned_male_diffuse.png"), skin_("old_caucasian_male/old_lightskinned_male_diffuse.png")]; S = [np.clip(a, .02, 1) for a in S]; lo = [np.stack([G(a[..., c], 55) for c in range(3)], -1) for a in S]; R = [np.log(a / b) for a, b in zip(S, lo)]
    wy = 1 - k["old"] - k["mid"]; det = max(0, wy) * R[0] + k["mid"] * R[1] + k["old"] * R[2]; lum = det.mean(-1); wr = k["old"] * R[2].mean(-1) + k["mid"] * R[1].mean(-1)
    poly = lambda ids, off=0: np.asarray(Image.fromarray(_poly(L_[ids], N)), float) / 255
    lips = _poly(np.vstack([L_[48:60]]), N); lipm = G(lips, 3.5); eyes = sum(G(_poly(L_[a:b], N), 7) for a, b in ((36, 42), (42, 48))); eyes = np.clip(eyes * 2.2, 0, 1); lid = np.clip(G(np.clip(_poly(L_[36:42], N) + _poly(L_[42:48], N), 0, 1), 17) * 3.2, 0, 1)
    # MakeHuman paint at lids, nostrils and lips does not register exactly: fade it there
    keep = 1 - np.clip(eyes + .45 * lid + G(lips, 6) * 1.3, 0, 1); nost = np.exp(-(((xx - L_[32][0]) / 34) ** 2 + ((yy - L_[32][1] + 8) / 20) ** 2)) + np.exp(-(((xx - L_[34][0]) / 34) ** 2 + ((yy - L_[34][1] + 8) / 20) ** 2)); keep *= 1 - np.clip(nost, 0, 1); det = det * k.get("vivid", 1.); det = np.minimum(det, .05 + .10 * (k.get("vivid", 1.) - 1) + .6 * np.clip(1 - G(lips, 34)[..., None] * 3.2, 0, 1)); hairline = np.clip((yy - .10 * N) / 60, 0, 1); keep *= .15 + .85 * hairline; det = det * keep[..., None]; wr = wr * keep
    blob = lambda x, y, a, b: np.exp(-(((xx - x) / a) ** 2 + ((yy - y) / b) ** 2)); C_ = L_[33]; red = blob(L_[30][0], L_[30][1] + 6, 60, 46) * .9 + (blob(L_[31][0] - 120, L_[30][1] + 22, 105, 85) + blob(L_[35][0] + 120, L_[30][1] + 22, 105, 85)) * .55 + blob(L_[8][0], L_[8][1] - 34, 90, 40) * .3 + (blob(.04 * N, .60 * N, 90, 160) + blob(.96 * N, .60 * N, 90, 160)) * (.8 if 'vivid' not in k else .5) + G(noise(rng, N, 24), 3) * .10; red *= k["red"] * (1 if 'vivid' not in k else .72)
    tone = np.array(k["tone"]); a = tone * np.exp(det * [1.0, 1.05, 1.1]) ; a = a * np.exp(red[..., None] * np.array([.05, -.27, -.25])); a = a * np.exp(noise(rng, N, 60)[..., None] * np.array([.03, .055, .065]) + noise(rng, N, 22)[..., None] * np.array([.02, .045, .045])); a = a * np.exp(noise(rng, N, 5)[..., None] * [.02, .04, .038] * np.array(k.get("vivid", 1.)))
    up = np.clip((L_[19][1] - 62 - yy) / 46, 0, 1); a = a * (1 + up[..., None] * np.array([.20, .26, .30]) * .8)        # the cap leaves the upper forehead paler
    a = a * (1 - lid[..., None] * np.array([.20, .27, .25]) * (.5 + .4 * k["old"])); neck = np.clip((yy - .75 * N) / 120, 0, 1); a = a * np.exp(neck[..., None] * np.array([.0, -.10, -.10]))
    spots = np.zeros((N, N)); 
    for _ in range(int(60 + 160 * k["old"])): x, y, r = rng.uniform(.08, .92) * N, rng.uniform(.1, .9) * N, rng.gamma(2., .9) + .6; s_ = 6; y0, x0 = int(y), int(x); sl = np.s_[max(0, y0 - s_ * 2):y0 + s_ * 2, max(0, x0 - s_ * 2):x0 + s_ * 2]; spots[sl] = np.maximum(spots[sl], np.exp(-((xx[sl] - x) ** 2 + (yy[sl] - y) ** 2) / (2 * r * r)) * rng.uniform(.1, .5))
    a = a * np.exp(-spots[..., None] * np.array([.45, .75, .9]))
    lc = tone * [.80, .60, .60]; vert = np.abs(np.sin(xx * .55 + 2 * noise(rng, N, 9))) ** 6; seam = np.exp(-((yy - np.interp(xx, L_[[60, 61, 62, 63, 64], 0], (L_[[60, 61, 62, 63, 64], 1] + L_[[60, 67, 66, 65, 64], 1]) / 2)) / 7.) ** 2) * lipm; a = a * (1 - lipm[..., None] * .8) + lipm[..., None] * .8 * lc * np.exp((-.18 * vert + .06 * noise(rng, N, 3))[..., None]); a *= 1 - .45 * seam[..., None]
    rim = np.clip(np.clip(G(_poly(L_[36:42], N) + _poly(L_[42:48], N), 4) * 2, 0, 1), 0, 1); a = a * (1 - rim[..., None] * (np.array([.12, .34, .34]) if "vivid" not in k else np.array([.10, .17, .17])))
    if "vivid" in k: a = calm(life(a, k, L_, rng, xx, yy))
    # beard field: moustache, chin, jaw, upper throat
    jaw = _poly(np.vstack([L_[1] + [4, 0], L_[3], L_[48] + [-46, -30], L_[31] + [-26, 14], L_[33] + [0, 8], L_[35] + [26, 14], L_[54] + [46, -30], L_[13], L_[15] - [4, 0], L_[12] + [30, 60], L_[10] + [30, 130], L_[8] + [0, 150], L_[6] + [-30, 130], L_[4] + [-30, 60]]), N); beard = G(jaw, 14) * (1 - np.clip(G(lips, 3) * 1.4, 0, 1)); beard = np.clip(G(beard, 16) * 1.2 - .05 + .10 * noise(rng, N, 12) * (beard > .05), 0, 1)
    seg = []; cnt = int(30000 * min(1, k["stub"] + .15)); px, py = rng.uniform(0, N, cnt * 3), rng.uniform(0, N, cnt * 3); ok = rng.uniform(size=cnt * 3) < beard[py.astype(int), px.astype(int)] ** 1.5; px, py = px[ok], py[ok]; ln = rng.uniform(1.2, 3.4, len(px)); an = np.pi / 2 + (px - N / 2) / N * 1.4 + rng.normal(0, .35, len(px)); st = lines(N, [(np.array([[x, y], [x + l * np.cos(t), y + l * np.sin(t)]]), .8, .9) for x, y, l, t in zip(px, py, ln, an)], 1); sc = np.array(k["stubc"]); shade = beard * k["stub"]; a = a * (1 - shade[..., None] * (np.array([.30, .24, .16]) * .85 if "vivid" not in k else np.array([.46, .40, .28]))); am = (st * min(1., k["stub"] * 1.1))[..., None] * .75; a = a * (1 - am) + sc * am
    # brows
    bh = np.zeros((N, N)); hc = np.array(k["hair"])
    for ids, sg in (((17, 18, 19, 20, 21), -1), ((26, 25, 24, 23, 22), 1)):
        P = L_[list(ids)] + [0, 8]; sg_ = []
        for _ in range(int(560 * k["brow"])): t = rng.beta(1.25, 1.05) * 4; i = min(3, int(t)); c = P[i] + (P[i + 1] - P[i]) * (t - i); wd = np.interp(t, [0, 1, 3, 4], [3, 9, 15, 11]) * k["brow"] ** .5; y = rng.normal(0, .5) * wd; d = np.interp(t, [0, 2, 4], [.45, .05, -.9]) + rng.normal(0, .25); l = rng.uniform(9, 20); v = np.array([sg * np.cos(d), np.sin(d) if d > 0 else np.sin(d)]) * l; p0 = c + [0, y]; sg_.append((np.array([p0, p0 + v * .55 + [0, -.6], p0 + v]), 1.0, rng.uniform(.5, 1)))
        bh = np.maximum(bh, lines(N, sg_, 1)); a = a * (1 - (G(lines(N, sg_, 1), 5) * .8)[..., None])
    a = a * (1 - bh[..., None] * .86) + hc * bh[..., None] * .86
    # painted hair roots at the temples and above the hairline
    from hair import hair_density
    dn = hair_density(m, f)[1]; FF = f["skinF"]; FF = FF[uv[FF, 0].max(1) <= 1.0005]; tt, tb = raster_uv(uv[:14062], FF, N, N); tt, tb = tt[::-1], tb[::-1]; hs = tt >= 0; hm = np.zeros((N, N)); hm[hs] = np.einsum("nk,nk->n", tb[hs], dn[FF[tt[hs]]]); ii = distance_transform_edt(~hs, return_distances=False, return_indices=True); hm = G(hm[ii[0], ii[1]], 3); hm = np.clip(hm * (1.1 + .25 * noise(rng, N, 10)), 0, 1); hl = L_[19][1] - 160
    hz = np.clip(hm * (1 + (.30 if 'vivid' not in k else .06) * noise(rng, N, 1.2)), 0, 1)[..., None] * k.get('scalp', .80 if m != 'C' else .95); a = a * (1 - hz) + hc * 1.1 * hz
    # grime: machine oil smears and dust in the creases
    gn = np.clip(noise(rng, N, 30) - .9, 0, 2) * np.clip(noise(rng, N, 6) * .5 + .7, 0, 1.5); sm = np.zeros((N, N))
    for _ in range(4): x, y, t = rng.uniform(.25, .75) * N, rng.uniform(.25, .72) * N, rng.uniform(-.9, .9); u, v = (xx - x) * np.cos(t) + (yy - y) * np.sin(t), -(xx - x) * np.sin(t) + (yy - y) * np.cos(t); sm += np.exp(-(u / rng.uniform(26, 60)) ** 2 - (v / rng.uniform(7, 15)) ** 2) * np.clip(.55 + .5 * noise(rng, N, 3) + .3 * noise(rng, N, 12), 0, 1.3)
    gr = np.clip(gn * .10 + sm * .30 + neck * .16 + np.clip(-wr, 0, 1) * .9, 0, .75) * k["grime"] * (1 - .7 * eyes); a = a * (1 - gr[..., None]) + np.array([.035, .028, .022]) * gr[..., None] * 1.2
    # height: wrinkles, pores, hair
    fz = np.clip((hl + 40 - yy) / 30, 0, 1); h = k.get('relief', 1.) * 1.5 * k["wr"] * (wr - G(wr, 9)) * 3.2; fl = np.zeros((N, N))
    for i in range(5): y = L_[19][1] - 34 - i * 21 + rng.normal(0, 2); x = np.arange(N); c = y + 5 * np.sin(x / 90 + i) + 7 * ((x - N / 2) / 260) ** 2 + G(rng.normal(size=N), 14) * 16; fl += np.exp(-((yy - c[None]) / (3.4 + .5 * i)) ** 2) * np.clip(1 - ((xx - N / 2) / 240) ** 4, 0, 1) * rng.uniform(.6, 1) * np.clip(.6 + .8 * G(rng.normal(size=N), 25)[None] * 12, .1, 1.2)
    for cx, cy, sg in ((L_[36][0], L_[36][1], -1), (L_[45][0], L_[45][1], 1)):
        for i in range(5): t = -.55 + i * .28; u = np.clip(sg * (xx - cx) - 16, 0, 85); c = cy + 2 + u * np.tan(t) * .75 + .0016 * u * u * (i - 2); fl += .8 * np.exp(-((yy - c) / 3.) ** 2) * np.clip((sg * (xx - cx) - 14) / 12, 0, 1) * np.clip(1 - (sg * (xx - cx) - 14) / (62 + 10 * (i % 2)), 0, 1)
    h -= fl * k["wr"] * 1.5 * k.get('relief', 1.); h -= 0 if "vivid" not in k else 5.5 * folds(k, L_, xx, yy) * (.5 + .7 * k["wr"]); a = a * np.exp(-(fl * k["wr"])[..., None] * np.array([.09, .13, .14])); pore = noise(rng, N, 1.15) - .55 * noise(rng, N, 2.6); pz = .30 + .7 * np.clip(red / k["red"], 0, 1); h += pore * pz * .55 * (1 - lipm); h -= vert * lipm * 1.3 + 3.2 * seam; h += (st * .9 * k.get('relief', 1.) + bh * 1.6); ny, nx = np.gradient(G(h, .5)); amp = .42 * k.get('relief', 1.) * k.get('vivid', 1.)
    rough = .56 - .08 * np.clip(blob(L_[30][0], L_[30][1], 60, 90) + blob(N / 2, L_[19][1] - 60, 230, 60) * .8, 0, 1) + .10 * beard * k["stub"] - .12 * lipm + .05 * noise(rng, N, 12) + .05 * gr; rough = np.where(hm > .5, .62, rough); rough = rough if "vivid" not in k else rough - .06 - .06 * np.clip(noise(rng, N, 2.2) * .5, -1, 1); rough = np.clip(rough - .16 * np.clip(noise(rng, N, 18) * .5 - .1, 0, 1) * np.clip(blob(N / 2, L_[19][1] - 40, 260, 90) + blob(N / 2, L_[33][1], 200, 60), 0, 1), .22, .8)
    # back of the head: skin at the neck, hair above; same tone
    b = np.tile(tone * [.98, .90, .88], (N, N, 1)) * np.exp(noise(rng, N, 7)[..., None] * [.03, .05, .05] + noise(rng, N, 60)[..., None] * .05)
    FB = f["skinF"]; FB = FB[uv[FB, 0].min(1) >= 1.0]; bt, bb = raster_uv(uv[:14062] - [1, 0], FB, N, N); bt, bb = bt[::-1], bb[::-1]; has = bt >= 0; Pp = np.zeros((N, N, 3)); Pp[has] = np.einsum("nk,nkj->nj", bb[has], X[FB[bt[has]]]); ii = distance_transform_edt(~has, return_distances=False, return_indices=True); Pp = Pp[ii[0], ii[1]]; ear = X[lm[0]][1] - .035; dv = np.zeros((N, N)); dv[has] = np.einsum('nk,nk->n', bb[has], dn[FB[bt[has]]]); hb = G(dv[ii[0], ii[1]], 3); hz = np.clip(hb * (1 + (.3 if 'vivid' not in k else .06) * noise(rng, N, 1.3)), 0, 1)[..., None] * k.get('scalp', .80 if m != 'C' else .94); b = b * (1 - hz) + hc * 1.2 * hz; g2 = np.clip(noise(rng, N, 26) * .1 + .16, 0, .4)[..., None] * k["grime"] * (1 - hz); b = b * (1 - g2) + np.array([.035, .028, .022]) * g2
    if "vivid" in k:   # behind the ears the back of the neck takes the colour the front ends with, row by row; else a step ran down the neck (D451)
        for e_, f_ in ((np.s_[:, -14:-2], np.s_[:, 2:14]), (np.s_[:, 2:14], np.s_[:, -14:-2])):
            wt = np.clip(1 - 3 * np.maximum(hm[e_], hb[f_]), 0, 1).mean(1) + 1e-6; d_ = (np.log(a[e_]) - np.log(b[f_])).mean(1); d_ = np.stack([G1(d_[:, c] * wt, 30) / G1(wt, 30) for c in range(3)], -1); side = np.clip(1 - np.arange(N) / (.5 * N), 0, 1); side = side if f_[1].start == 2 else side[::-1]; b = b * np.exp(d_[:, None] * side[None, :, None] * (1 - hz)); print("seam", m, np.abs(d_).mean().round(3))
    cre = sum(np.exp(-((Pp[..., 1] - (ear - y0) - .003 * np.sin(Pp[..., 0] * 70 + i)) / .0016) ** 2) for i, y0 in enumerate((.035, .052, .066))) * (Pp[..., 2] < f["J"][BI["neck"]][2]) * k["wr"]; b *= 1 - .22 * cre[..., None]; h2 = noise(rng, N, 1.2) * .5 - 2.2 * cre + hz[..., 0] * noise(rng, N, 1.) * 1.0; ny2, nx2 = np.gradient(G(h2, .5)); r2 = np.where(hb > .5, .62, .5)
    col = np.concatenate([a, b], 1); NX, NY = np.concatenate([nx, nx2], 1), np.concatenate([ny, ny2], 1); RG = np.concatenate([rough, r2], 1); Image.fromarray((np.clip(l2s(np.clip(col, .004, 1)), 0, 1) * 255 + .5).astype(np.uint8)).save(out + "_col.png")
    nr = np.stack([np.clip(.5 - .5 * amp * NX, 0, 1), np.clip(.5 + .5 * amp * NY, 0, 1), RG], -1); Image.fromarray((nr * 255 + .5).astype(np.uint8)).save(out + "_nrm.png"); print(m, "head maps", col.mean((0, 1)).round(3))


def _poly(P, n):
    im = Image.new("L", (n * 2, n * 2), 0); ImageDraw.Draw(im).polygon([tuple(p * 2) for p in P], fill=255); return np.asarray(im.resize((n, n), 1), float) / 255


if __name__ == "__main__":
    for m in (sys.argv[1:] or MEN): build(m, os.path.join(CACHE, "head_%s" % m))
