"""Texture maps: outfit macro map (seams, stitches, pockets, crumple, dirt, wear) on the flat
panels, hands and arms, and the tiling fabrics (Poly Haven CC0)."""
from sim import *
from heads import noise, lines, s2l, l2s, LOOK, G as blur
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt

N = 2048
FAB = os.path.join(DL, "fabric")


class Atlas:
    """Shelf packing of all flat panels of an outfit into one square map; metres -> texels constant."""
    def __init__(s, m, GS, F):
        s.m, s.GS, s.F = m, GS, F; items = []
        for g in GS:
            for i, p in enumerate(g.panels.values()): lo, hi = p.uv.min(0), p.uv.max(0); items.append((g.name, i, lo, hi - lo))
        pad = .018; rot = lambda w, h: h > .9 and w < .5
        for sc in np.arange(2.2, .9, -.02)[::-1][::-1]:
            pass
        lo_, hi_ = .8, 4.
        def pack(S):
            out = {}; x = y = pad; row = 0
            for n, i, lo, wh in sorted(items, key=lambda q: -q[3][1]):
                if x + wh[0] + pad > S: x = pad; y += row + pad; row = 0
                if y + wh[1] + pad > S or wh[0] + 2 * pad > S: return None
                out[(n, i)] = (np.array([x, y]) - lo); x += wh[0] + pad; row = max(row, wh[1])
            return out
        for _ in range(24):
            mid = (lo_ + hi_) / 2
            if pack(mid): hi_ = mid
            else: lo_ = mid
        s.S = hi_; s.off = pack(hi_)
    def uv2(s, G, uv, pid): o = np.array([s.off[(G.name, i)] for i in range(len(G.panels))]); return (uv + o[pid]) / s.S

    def write(s, path):
        m, F = s.m, s.F; rng = np.random.default_rng(sum(map(ord, m)) * 3); ppm = N / s.S; H = np.zeros((N, N)); D = np.zeros((N, N)); Wr = np.zeros((N, N)); Tn = np.ones((N, N)); own = np.full((N, N), -1)
        cr = [noise(rng, N, q) for q in (4, 9, 20, 60)]; fold = lambda a, b: (lambda q: q / q.std())(blur(rng.normal(size=(N, N)), (a, b), mode='wrap')); wr1, wr2, wr3 = fold(5, 26), fold(9, 40), fold(7, 20); wp1, wp2 = fold(34, 6), fold(60, 15); fine = noise(rng, N, 1.2)
        for G in s.GS:
            uv2 = s.uv2(G, G.uv, G.pid); t, b = raster_uv(uv2, G.F, N, N); has = t >= 0; X = np.zeros((N, N, 3)); Q = np.zeros((N, N, 2)); X[has] = np.einsum("nk,nkj->nj", b[has], G.X0[G.Fs[t[has]]]); Q[has] = np.einsum("nk,nkj->nj", b[has], G.uv[G.F[t[has]]]); own[has] = G.pid[G.F[t[has], 0]]; names = list(G.panels); wool = G.name in ("trousers", "waistcoat", "coat", "bib")
            din = distance_transform_edt(has) / ppm * 1000      # mm to the panel edge
            seamv = np.zeros((N, N), bool); im = Image.new("L", (N, N)); dr = ImageDraw.Draw(im)
            for ia, ib in G.seams:
                for q in (ia, ib): dr.line([tuple(z) for z in uv2[q] * N], fill=255, width=2)
            ds = distance_transform_edt(np.asarray(im) == 0) / ppm * 1000; im = Image.new("L", (N, N)); dr = ImageDraw.Draw(im); bd = boundary_(G)
            for a, c in bd: dr.line([tuple(uv2[a] * N), tuple(uv2[c] * N)], fill=255, width=2)
            df = distance_transform_edt(np.asarray(im) == 0) / ppm * 1000; yy, xx = np.mgrid[0:N, 0:N]; h = np.zeros((N, N)); dash = lambda p: .5 + .5 * np.tanh(3 * np.sin(2 * np.pi * p / 3.4)); al = (xx + yy) / ppm * 1000 * .75
            st = lambda d, at, w=.8: np.exp(-((d - at) / w) ** 2)
            # seams: valley, lap, one or two rows of stitches, puckers beside them
            puck = (cr[0] * .6 + cr[1] * .5) * np.exp(-ds / 14); h += has * (-.9 * np.exp(-(ds / 1.6) ** 2) + .35 * np.exp(-((ds - 5) / 4) ** 2) + .28 * puck); lap = {"shirt": (6.5,), "trousers": (2.2,), "waistcoat": (2.5,), "apron": (), "coat": (3., 8.), "bib": ()}.get(G.name, ())
            for a in lap: h -= has * .30 * st(ds, a) * dash(al)
            hem = {"shirt": 9., "trousers": 32., "waistcoat": 5., "apron": 14., "braces": 3., "coat": 22., "bib": 18.}[G.name]; h += has * (.55 * (df < hem) - .40 * st(df, hem - 1.6) * dash(al) + .3 * np.exp(-df / 12) * cr[1] * .7)
            rect = lambda x, y, w, z, d=None: np.maximum(np.abs(Q[..., 0] - x) - w / 2, np.abs(Q[..., 1] - y) - z / 2) * 1000
            P = lambda n: has & (own == names.index(n)) & np.isin(G.pid[G.F[np.where(has, t, 0), 0]], [names.index(n)])
            def welt(n, x, y, w, z=.016): q = rect(x, y, w, z); nonlocal_h[0] += P(n) * (np.clip(-q / 1.5, 0, 1) * .7 - .8 * np.exp(-((q - .5) / 1.4) ** 2) * (.35 + .65 * (Q[..., 1] > y)) - .3 * st(-q, 2.) * dash(al)); return P(n) * np.exp(-np.maximum(q, 0) / 28)
            nonlocal_h = [h]; hand = np.zeros((N, N)); kn = F.j("shin.L")[1]; X3 = X
            if G.name == "waistcoat":
                for k in "LR": hand += welt("f" + k, .095, F.waist + .035, .115); hand += .5 * welt("f" + k, .085, F.armpit - .055, .085)
            if G.name == "apron": q = rect(.03, F.crotch + .02, .22, .16); nonlocal_h[0] += P("skirt") * (.8 * np.clip(-q / 1.5, 0, 1) * (q < 0) - .25 * st(-q, 3) * dash(al))
            if G.name == "bib": q = rect(0, F.armpit - .055, .13, .115); nonlocal_h[0] += P("skirt") * (.9 * np.clip(-q / 1.5, 0, 1) - .3 * st(-q, 3) * dash(al)); hand += .5 * P("skirt") * np.exp(-np.abs(Q[..., 1] - F.armpit) / .03)
            if G.name == "coat":
                for k in "LR": q = rect(.125, F.waist - .085, .150, .155); nonlocal_h[0] += P("f" + k) * (1.0 * np.clip(-q / 1.5, 0, 1) - .3 * st(-q, 3) * dash(al)); hand += P("f" + k) * np.exp(-np.abs(Q[..., 1] - F.waist + .015) / .03) * np.exp(-np.maximum(np.abs(Q[..., 0] - .125) - .07, 0) / .02)
                q = rect(.108, F.armpit - .075, .105, .115); nonlocal_h[0] += P("fL") * (.9 * np.clip(-q / 1.5, 0, 1) - .3 * st(-q, 3) * dash(al))
            if G.name == "trousers":
                for k in "LR": q = np.abs(Q[..., 0] - .030 - (F.waist + .012 - Q[..., 1]) * .10) * 1000; on = P("f" + k) & (Q[..., 1] > F.waist - .16) & (Q[..., 1] < F.waist - .012); nonlocal_h[0] += on * (-1.3 * np.exp(-(q / 1.3) ** 2) + .5 * np.exp(-((q - 5) / 3) ** 2)); hand += P("f" + k) * np.exp(-q / 40) * np.exp(-(((Q[..., 1] - F.waist + .10) / .10) ** 2))
            if G.name == "shirt":  # placket: a flat lap 32 mm wide, no rows of stitches that would read as a zip
                pn = G.panels["front"]; y1 = pn.uv[pn.edge["slitL"]][-1][1]; q = rect(.012, y1 + .08, .032, .22); nonlocal_h[0] += P("front") * .7 * np.clip(-q / 2., 0, 1)
            h = nonlocal_h[0]
            # crumple: ridged noise, stronger where the body bends
            y = X3[..., 1]; bend = np.zeros((N, N))
            if G.name == "trousers": bend = .30 + .7 * np.exp(-((y - kn) / .10) ** 2) + .6 * np.exp(-((y - F.crotch) / .07) ** 2) + .7 * np.exp(-((y - .10) / .08) ** 2)
            if G.name == "shirt": el = [F.j("forea." + k) for k in "LR"]; bend = .9 * np.exp(-((np.abs(X3[..., 0]) - abs(el[0][0])) / .08) ** 2) + .5 * np.exp(-((y - F.waist - .04) / .06) ** 2) + .25
            if G.name == "apron": bend = .5 + .5 * np.exp(-((y - F.crotch) / .12) ** 2)
            if G.name == "bib": bend = .35 + .4 * np.exp(-((y - F.waist - .04) / .05) ** 2)
            if G.name == "coat": el = abs(F.j("forea.L")[0]); bend = .8 * np.exp(-((np.abs(X3[..., 0]) - el) / .08) ** 2) + .35 * np.exp(-((y - F.waist) / .08) ** 2) + .15
            if G.name == "waistcoat": bend = .25 + .3 * np.exp(-((y - F.waist - .03) / .05) ** 2)
            crease = np.zeros((N, N))
            if G.name in ("trousers", "shirt", "coat"):
                # folds that wear has set in the cloth: every set runs across the way the cloth is squeezed, wanders, and dies out sideways
                ax_ = np.abs(X3[..., 0]); front = np.clip((X3[..., 2] - np.interp(y, F.ys, F.sec[:, 2])) / .05, -1, 1); g_ = lambda v, c, w: np.exp(-((v - c) / w) ** 2)
                def folds(along, gap, where, high, i):   # along: metres across the folds; gap: metres from fold to fold
                    # no two folds of a set are alike: each has its own strength, breadth and length, and many hardly show; equal ones read as ripples in sand
                    ph = along / gap + .95 * cr[3] + .30 * cr[2] + i * .37; q = np.random.default_rng(811 * i + ord(G.name[0])); lo = np.floor(ph).astype(int); k = np.round(ph).astype(int); S_, L_, B_ = q.gamma(1.1, .62, 257).clip(0, 1.5), q.uniform(-.55, .45, 257), q.uniform(.20, .42, 257); f = 1 - 2 * np.abs(ph - k)
                    keep = np.clip(.5 + .75 * np.roll(cr[2], 331 * i, 0) + .3 * np.roll(cr[3], 97 * i, 1) + L_[k % 257], 0, 1); return high * where * keep * (S_[k % 257] * np.exp(-((1 - f) / B_[k % 257]) ** 2) - .275 * (S_[lo % 257] + S_[(lo + 1) % 257]) * np.exp(-(f / .34) ** 2))
                if G.name == "trousers":
                    lx = abs(F.j("shin.L")[0]); back = np.clip(-front, 0, 1); fore = np.clip(front, 0, 1)
                    crease += folds(y - .85 * ax_, .040, fore * g_(y, F.crotch + .01, .075) * (ax_ < .24), 3.2, 1)                                      # whiskers from the crotch up to the hip
                    crease += folds(y + .35 * ax_, .046, back * g_(y, F.crotch - .075, .07), 4.2, 2) + folds(y - .5 * ax_, .06, back * g_(y, F.crotch + .10, .08), 2.4, 3)   # below the seat, and over it
                    crease += folds(y + .25 * np.abs(ax_ - lx), .030, back * g_(y, kn, .075), 4.4, 4) + folds(y - .7 * np.abs(ax_ - lx), .044, fore * g_(y, kn - .03, .10), 2.6, 5)   # behind the knee, and round the kneecap
                    crease += folds(y + .3 * (ax_ - lx), .036, g_(y, .125, .075), 4.6, 6)                                                              # stacked over the boot
                else:
                    ex = abs(F.j("forea.L")[0]); crease += folds(ax_ + .5 * (y - F.j("forea.L")[1]), .030, g_(ax_, ex, .075), 3.4, 1) + folds(ax_ - .6 * (F.sh["L"][1] - y), .036, g_(ax_, F.sh["L"][0] + .02, .06) * (y < F.sh["L"][1]), 2.6, 2)   # elbow, armpit
                crease = blur(crease, 1.6) * has
            ridge = lambda a: np.exp(-np.abs(a) * 1.6); h += crease + has * (.05 + .52 * bend) * (2.0 * ridge(wr1 + .35 * cr[2]) + 2.6 * ridge(wr2 + .4 * cr[2]) + .8 * ridge(wr3) + .18 * cr[1]) * (1.0 if wool else .8); H = np.where(has, h, H)
            # dirt: oil and grime where hands wipe and knees touch, wear on the edges
            pat = np.clip(.55 + .16 * cr[3], .2, 1.); d = .10 + .10 * pat; fr = X3[..., 2] > np.interp(y, F.ys, F.sec[:, 2])
            if G.name == "trousers": d = d + (.55 * np.exp(-((y - kn) / .085) ** 2) + .38 * np.exp(-((y - kn - .22) / .14) ** 2)) * fr * pat + .30 * np.exp(-((y - .06) / .09) ** 2) + .25 * np.exp(-((y - F.crotch - .06) / .08) ** 2) * ~fr * pat; Wr = np.where(has, .5 * np.exp(-((y - kn) / .08) ** 2) * fr + .5 * np.exp(-df / 3), Wr)
            if G.name == "shirt": cf = np.isin(own, [names.index("roll" + k) for k in "LR"]) & has; d = d * .7 + .55 * cf * pat + .30 * np.exp(-((np.abs(X3[..., 0]) - abs(F.j("forea.L")[0])) / .10) ** 2) * pat + .45 * np.exp(-((y - F.neck[1] - .07) / .035) ** 2) + .35 * np.exp(-((y - F.waist - .05) / .10) ** 2) * fr * pat + .28 * np.exp(-(((np.abs(X3[..., 0]) - F.sh["L"][0] + .02) / .06) ** 2 + ((y - F.armpit) / .07) ** 2)); Wr = np.where(has, .4 * np.exp(-df / 3), Wr)
            if G.name == "waistcoat": d = d + .35 * np.exp(-((y - F.waist - .02) / .09) ** 2) * fr * pat; Wr = np.where(has, .5 * np.exp(-df / 3), Wr)
            if G.name == "apron": d = d + .75 * np.exp(-(((y - F.crotch - .03) / .22) ** 2 + (X3[..., 0] / .20) ** 2)) * pat + .22 * pat + .25 * np.exp(-df / 25) * pat; Wr = np.where(has, .5 * np.exp(-df / 4), Wr)
            if G.name == "braces": d = d + .25 * pat; Wr = np.where(has, .6 * np.exp(-df / 2.5), Wr)
            # black grease where hands wipe: strokes of fingers and palms, thick in the middle and dry at the end, no round patches
            wipe = .62 * wp1 + .50 * wp2 + .22 * cr[0] + .55 * cr[3]; smear = .30   # only the place: the stain itself is every man's own (fabrics layer 6, crowdMaterial.ts)
            if G.name == "trousers": d = d + np.exp(-(((y - kn - .27) / .13) ** 2)) * fr * (.35 * pat + .9 * smear); Wr = np.maximum(Wr, has * .7 * np.exp(-((y - kn) / .075) ** 2) * fr)
            if G.name == "trousers":   # hands are wiped at the hips and on the seat; dust and oil climb from the hem
                hip = np.exp(-((y - F.crotch - .05) / .11) ** 2) * np.clip((np.abs(X3[..., 0]) - .07) / .07, 0, 1); d = d + hip * (.40 * pat + 1.1 * smear) + np.exp(-((y - F.crotch - .02) / .13) ** 2) * ~fr * (.22 * pat + .35 * smear) + np.exp(-(y / .20)) * (.30 * pat + .30 * smear) + .5 * smear * np.exp(-((y - kn) / .30) ** 2)
            if G.name == "apron": d = d + np.exp(-(((y - F.crotch - .06) / .20) ** 2 + (X3[..., 0] / .24) ** 2)) * .9 * smear
            if G.name == "shirt":
                wx = np.abs(X3[..., 0]); d = d + np.clip((wx - abs(F.j("foreb.L")[0]) - .05) / .08, 0, 1) * (.35 * pat + .8 * smear); sweat = np.exp(-(((wx - F.sh["L"][0] + .01) / .075) ** 2 + ((y - F.armpit - .01) / .095) ** 2)) + .8 * np.exp(-((X3[..., 0] / .075) ** 2 + ((y - F.armpit - .02) / .15) ** 2)) * ~fr; sweat = np.clip((sweat + .18 * cr[3] + .08 * cr[2] - .42) / .16, 0, 1) * has
            if G.name == "coat": wx = np.abs(X3[..., 0]); d = d + np.clip((wx - abs(F.j("foreb.L")[0]) - .04) / .08, 0, 1) * (.35 * pat + .7 * smear) + .3 * np.exp(-((y - F.waist + .06) / .10) ** 2) * fr * (pat + smear); Wr = np.where(has, .5 * np.exp(-df / 3) + .3 * np.exp(-((wx - abs(F.j("forea.L")[0])) / .05) ** 2), Wr)
            if G.name == "bib": d = d + .25 * pat + .6 * smear * np.exp(-((y - F.waist - .10) / .10) ** 2); Wr = np.where(has, .5 * np.exp(-df / 3), Wr)
            sp = np.zeros((N, N))
            for _ in range({"apron": 90, "shirt": 44, "trousers": 80, "waistcoat": 14, "braces": 0, "coat": 34, "bib": 22}[G.name]):   # drops and finger wipes
                i = rng.integers(0, has.sum()); y_, x_ = np.argwhere(has)[i] if _ == 0 else pts[rng.integers(len(pts))]
                if _ == 0: pts = np.argwhere(has)
                r = rng.gamma(1.6, 3.2) + 1.5; a = rng.uniform(0, np.pi); e = rng.uniform(1, 3.5); R_ = int(r * e * 2.5) + 3; sl = np.s_[max(0, y_ - R_):y_ + R_, max(0, x_ - R_):x_ + R_]; u, v = (xx[sl] - x_) * np.cos(a) + (yy[sl] - y_) * np.sin(a), -(xx[sl] - x_) * np.sin(a) + (yy[sl] - y_) * np.cos(a); sp[sl] = np.maximum(sp[sl], np.clip((1.5 - np.sqrt((u / (r * e)) ** 2 + (v / r) ** 2) + .35 * cr[0][sl]) / 1.5, 0, 1) * rng.uniform(.15, .6))
            if G.name in ("trousers", "shirt", "coat"): d = d + .16 * np.clip(-crease, 0, 2) * pat; Wr = np.where(has, np.maximum(Wr, .12 * np.clip(crease - .8, 0, 1.5)), Wr)   # dust stays in the valleys, the ridges are rubbed pale
            d = 1 - np.exp(-1.1 * np.maximum(d + .5 * hand * pat + sp * .0, 0)); D = np.where(has, d, D); Tn = np.where(has, (1 + .05 * cr[2] + .05 * cr[3]) * np.clip(1 + .10 * crease, .66, 1.05) * (1 - .30 * sweat if G.name == "shirt" else 1), Tn)
        empty = own < 0; ii = distance_transform_edt(empty, return_distances=False, return_indices=True); H, D, Wr, Tn = [q[ii[0], ii[1]] for q in (H, D, Wr, Tn)]; H = blur(H, .6); gy, gx = np.gradient(H); a = .55; im = np.stack([np.clip(.5 - .5 * a * gx, 0, 1), np.clip(.5 - .5 * a * gy, 0, 1), np.clip(D, 0, 1)], -1); Image.fromarray((im * 255 + .5).astype(np.uint8)).save(path + "_mac.png"); cav = np.clip(.75 + .22 * (H - blur(H, 5)), 0, 1); im = np.stack([Wr, np.clip(Tn * .5, 0, 1), cav], -1); Image.fromarray((np.clip(im, 0, 1) * 255 + .5).astype(np.uint8)).save(path + "_mac2.png"); print("  outfit map", s.m, "%.2f mm/px" % (1000 / ppm))


def boundary_(G):
    e = np.concatenate([G.Fs[:, [0, 1]], G.Fs[:, [1, 2]], G.Fs[:, [2, 0]]]); eF = np.concatenate([G.F[:, [0, 1]], G.F[:, [1, 2]], G.F[:, [2, 0]]]); _, inv, c = np.unique(np.sort(e, 1), axis=0, return_inverse=True, return_counts=True); return eF[c[inv.ravel()] == 1]


# ------------------------------------------------------------------ hands, forearms, throat: crops of the MakeHuman layout
CROP = [  # source box in uv (x0, y0, x1, y1), target box in the 1024 map
    ((.355, .005, .775, .200), (0, .54, 1, 1.)),      # both hands
    ((.004, .725, .262, .900), (0, .20, .5, .54)),    # right arm
    ((.505, .725, .760, .900), (.5, .20, 1, .54)),    # left arm
    ((.190, .700, .570, .985), (.0, .0, .30, .20)),   # chest
]


def arm_uv(T):
    out = np.zeros((len(T), 2))
    for (a, b, c, d), (e, f, g, h) in CROP[::-1]:
        m = (T[:, 0] >= a) & (T[:, 0] <= c) & (T[:, 1] >= b) & (T[:, 1] <= d); out[m] = np.stack([e + (T[m, 0] - a) / (c - a) * (g - e), f + (T[m, 1] - b) / (d - b) * (h - f)], 1)
    return out


def arms(m, path, n=1024):
    k = LOOK[m]; rng = np.random.default_rng(sum(map(ord, m))); old = k["old"]; rd = lambda p: s2l(np.asarray(Image.open(os.path.join(MH, "system_assets_cc0/skins", p)).convert("RGB"), float) / 255); A = [rd("middleage_caucasian_male/middleage_lightskinned_male_diffuse.png"), rd("old_caucasian_male/old_lightskinned_male_diffuse.png")]; tone = np.array(k["tone"]); col = np.tile(tone, (n, n, 1)); det = np.zeros((n, n, 3)); has = np.zeros((n, n), bool)
    for (a, b, c, d), (e, f, g, h) in CROP:
        W_, H_ = int(round((g - e) * n)), int(round((h - f) * n)); s = A[0].shape[0]; o = []
        for q in A: im = q[int((1 - d) * s):int((1 - b) * s), int(a * s):int(c * s)]; o.append(np.stack([np.asarray(Image.fromarray(im[..., i].astype(np.float32)).resize((W_, H_), 3)) for i in range(3)], -1))
        im = o[0] * (1 - old) + o[1] * old; im = np.clip(im, .02, 1); lo = np.stack([blur(im[..., i], 40) for i in range(3)], -1); y0 = n - int(round(h * n)); x0 = int(round(e * n)); det[y0:y0 + H_, x0:x0 + W_] = np.log(im / lo)
    base = mh_base(); T = arm_uv(base["T"]); Ft = tri_fan(base["FT"]); Fv = tri_fan(base["F"]); _, W = mh_skel(); aw = sum(W[:, BI[q + "." + s]] for q in ("uparm", "forea", "foreb", "hand") for s in "LR") + sum(W[:, i] for b, i in BI.items() if b[0] == "f" and b[1].isdigit()); ok = aw[Fv].min(1) > .3; t, b = raster_uv(T, Ft[ok], n, n); t, b = t[::-1], b[::-1]; has = t >= 0; f = figure(m if m in "ABCD" else "A"); V = f["V"]; J = f["J"]; Nn = vnormals(V, Fv); X = np.zeros((n, n, 3)); NN = np.zeros((n, n, 3)); fv = Fv[ok]; X[has] = np.einsum("nk,nkj->nj", b[has], V[fv[t[has]]]); NN[has] = np.einsum("nk,nkj->nj", b[has], Nn[fv[t[has]]]); ii = distance_transform_edt(~has, return_distances=False, return_indices=True); X, NN = X[ii[0], ii[1]], NN[ii[0], ii[1]]
    from clips import hand_frame
    side = np.where(X[..., 0] > 0, 0, 1); palm = np.zeros((n, n)); nail = np.zeros((n, n)); crease = np.zeros((n, n)); fing = np.zeros((n, n)); kn = np.zeros((n, n)); wrist = np.zeros((n, n))
    for i, s in enumerate("LR"):
        M, gc = hand_frame(J, s); mm = side == i; hd = J[BI["hand." + s]]; e = J[BI["forea." + s]]; ax = (hd - e) / np.linalg.norm(hd - e); u = (X - hd) @ ax; wrist = np.where(mm, u, wrist); palm = np.where(mm & (u > -.0), np.clip((NN @ M[:, 2]) * 1.6 + .2, 0, 1), palm); tp = tips(V)[s]
        for q in range(1, 6):
            g = [J[BI["f%d%d.%s" % (q, j, s)]] for j in (1, 2, 3)] + [tp[q - 1]]
            for j in (1, 2, 3): d = g[min(j, 3)] - g[min(j, 3) - 1]; d = d / np.linalg.norm(d); c = g[j - 1] if j > 1 else g[0]; z = np.abs((X - c) @ d); near = np.linalg.norm(X - c, axis=2) < .017; crease += mm * near * np.exp(-(z / .0011) ** 2) * (1 if j > 1 else .5); kn += mm * np.exp(-(np.linalg.norm(X - c, axis=2) / .012) ** 2)
            d = g[3] - g[2]; L0 = np.linalg.norm(d); d /= L0; z = (X - g[2]) @ d / L0; dist = np.linalg.norm(X - g[2] - d * (np.clip((X - g[2]) @ d, 0, L0))[..., None], axis=2); back = NN @ (-M[:, 2] if q > 1 else -M[:, 2] * .5 + M[:, 0] * -.8); nail = np.maximum(nail, mm * (dist < .016) * np.clip((z - .45) / .1, 0, 1) * np.clip((back - .55) / .15, 0, 1)); fing += mm * np.exp(-(np.linalg.norm(X - (g[1] + g[2]) / 2, axis=2) / .035) ** 2)
    hand = np.clip((wrist + .01) / .04, 0, 1); d = det * [1., 1.05, 1.1]; col = tone * np.exp(d) * np.exp(noise(rng, n, 30)[..., None] * [.02, .04, .045]); col *= np.exp((palm * .8 + kn * .5)[..., None] * [.10, -.10, -.10]); col *= np.exp(-hand[..., None] * [.03, .10, .10])
    hair = lines(n, [(np.array([[x, y], [x + 5 * np.cos(a), y + 5 * np.sin(a)]]), .7, .5) for x, y, a in zip(rng.uniform(0, n, 5000), rng.uniform(.46 * n, .8 * n, 5000), rng.normal(1.57, .7, 5000))], 1) * (wrist < -.03) * (X[..., 1] > 0); col = col * (1 - .5 * hair[..., None]) + np.array(k["hair"]) * .5 * hair[..., None]
    col = col * (1 - nail[..., None] * .55) + nail[..., None] * .55 * np.array([.50, .30, .23])
    pat = np.clip(.62 + .17 * noise(rng, n, 18) + .14 * noise(rng, n, 4), 0, 1.15); grit = np.clip(noise(rng, n, 1.6) * .5 + .5, 0, 1); gr = hand * (.36 + .46 * palm * pat + .40 * np.clip(fing, 0, 1) * pat + .6 * np.clip(crease, 0, 1)) + .16 * np.exp(-((wrist + .03) / .05) ** 2) * pat + .10 * pat; edge = nail * np.exp(-((nail - .5) / .22) ** 2); gr = np.clip((gr + .6 * edge) * (.75 + .5 * grit) * k["grime"], 0, .82); col = col * (1 - gr[..., None]) + np.array([.030, .024, .019]) * gr[..., None]
    pore = noise(rng, n, 1.1) - .5 * noise(rng, n, 2.8); h = pore * .28 - 1.7 * np.clip(crease, 0, 1) + (lambda q: q - blur(q, 7))(det.mean(-1)) * 3.2 * (.5 + old) + hair * .5 - edge * 1.2; h = np.where(nail > .6, blur(h, 3), h); gy, gx = np.gradient(blur(h, .5)); a = .42; rough = np.clip(.52 + .08 * gr - .14 * nail - .10 * np.clip(noise(rng, n, 22) * .5, 0, 1) * hand + .03 * noise(rng, n, 5), .25, .8)
    Image.fromarray((np.clip(l2s(np.clip(col, .004, 1)), 0, 1) * 255 + .5).astype(np.uint8)).save(path + "_col.png"); Image.fromarray((np.stack([np.clip(.5 - .5 * a * gx, 0, 1), np.clip(.5 + .5 * a * gy, 0, 1), rough], -1) * 255 + .5).astype(np.uint8)).save(path + "_nrm.png"); print("  arm map", m)


def stains(n):
    """What work leaves on cloth, tiling: R soft clouds, G strokes of wiping fingers and palms, B specks. Estimate."""
    r = np.random.default_rng(1913); z = lambda *s: (lambda q: q / q.std())(blur(r.normal(size=(n, n)), s, mode="wrap")); u = lambda q, a, b: np.clip((q - a) / (b - a), 0, 1)
    cloud = u(.7 * z(34, 28) + .5 * z(14, 12) + .22 * z(5, 5), -.9, 2.0); st = .8 * z(30, 5) + .45 * z(44, 11) + .7 * z(40, 36) + .25 * z(3, 1.2); stroke = blur(u(st, .5, 2.6), (3, 1.2), mode="wrap")
    speck = blur((r.uniform(size=(n, n)) < .0011).astype(float), 1.7, mode="wrap") * 14 + blur((r.uniform(size=(n, n)) < .00012).astype(float), 3.6, mode="wrap") * 60; return np.stack([cloud ** 1.2, stroke, np.clip(speck, 0, 1)], -1)


def fabrics(path, n=512):
    """Array of tiling fabrics: R G normal, B height/thread shade, and a colour variation layer in A order. One PNG strip."""
    out = []
    for a, inv in (("rough_linen", 1.), ("poly_wool_herringbone", 1.), ("hessian_380", 1.), ("fabric_leather_02", 1.), ("denim_fabric_06", 1.), ("stretch_poplin", 1.)):
        nr = np.asarray(Image.open(os.path.join(FAB, a + "_nor.jpg")).convert("RGB").resize((n, n), 1), float) / 255; d = s2l(np.asarray(Image.open(os.path.join(FAB, a + "_diff.jpg")).convert("RGB").resize((n, n), 1), float) / 255).mean(-1); d = d / blur(d, 40, mode="wrap") * .5; d = .5 + (d - .5) * np.clip({'fabric_leather_02': 1.}.get(a, 0) or .095 / d.std(), .5, 6); out.append(np.stack([nr[..., 0], nr[..., 1], np.clip(d, 0, 1)], -1)); print("  ", a, "normal std", nr[..., :2].std().round(3), "shade std", d.std().round(3))
    out.append(stains(n)); Image.fromarray((np.concatenate(out, 0) * 255 + .5).astype(np.uint8)).save(path)


if __name__ == "__main__":
    fabrics(os.path.join(CACHE, "fabrics.png"))
    LOOK['neutral'] = dict(LOOK['A'], tone=(.45, .275, .195), old=.25, grime=.62)   # one pair of hands for all; the shader tints them to each face
    for m in sys.argv[1:] or ['neutral']: arms(m, os.path.join(CACHE, "arm_%s" % m))
