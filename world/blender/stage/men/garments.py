"""Period work clothes as cut panels: collarless band shirt, wool trousers, waistcoat, bib apron, braces.
Cut: estimates after the census (docs/research/costume_census.md) and the usual working cut of about 1910."""
from pattern import *
from figure import figure


class Fit:
    """Measures and placement surfaces of one rest body."""
    def __init__(s, f):
        s.J, s.V, s.W = f["J"], f["CV"], f["CW"]; s.F = f["CF"]; j = lambda b: s.J[BI[b]]; s.j = j
        arm = sum(s.W[:, BI[b + "." + k]] for b in ("uparm", "forea", "foreb", "hand") for k in "LR") + sum(s.W[:, i] for b, i in BI.items() if b[0] == "f" and b[1].isdigit()); s.arm = arm
        used = np.zeros(len(s.V), bool); used[s.F.ravel()] = True; s.tor = used & (arm < .35); leg = s.tor & (np.abs(s.V[:, 0]) < .012) & (s.V[:, 1] > .5) & (s.V[:, 1] < 1.0); s.crotch = s.V[leg, 1].min()
        s.H = f["V"][:13380, 1].max(); s.waist = j("spine2")[1] + .015; s.sh = {k: j("uparm." + k) for k in "LR"}; s.armpit = s.sh["L"][1] - .095
        ys = np.arange(s.crotch - .02, s.sh["L"][1] + .09, .012); R = []
        V = s.V[s.tor]
        for y in ys: q = V[np.abs(V[:, 1] - y) < .012]; R.append((np.abs(q[:, 0]).max(), (q[:, 2].max() - q[:, 2].min()) / 2, (q[:, 2].max() + q[:, 2].min()) / 2))
        s.ys = ys; s.sec = gaussian(np.array(R)); tf = s.F[(arm[s.F] < .5).all(1)]; s.bvh = BVH(s.V, tf); s.neck = j("neck")
    def ell(s, y, per=None, ease=.012):
        a, b, c = [np.interp(y, s.ys, s.sec[:, k]) for k in range(3)]; a, b = a + ease, b + ease
        if per is not None: k = np.maximum(1, per / (np.pi * (3 * (a + b) - np.sqrt((3 * a + b) * (a + 3 * b))))); a, b = a * k, b * k
        return a, b, c
    def girth(s, y): a, b, _ = s.ell(y, None, 0); return np.pi * (3 * (a + b) - np.sqrt((3 * a + b) * (a + 3 * b)))
    def ridge(s, x):
        """Height of the shoulder line over |x| (neck side to arm)."""
        if not hasattr(s, "_rx"):
            hw = s.W[:, BI["head"]] + s.W[:, BI["neck2"]] * .7; used = np.zeros(len(s.V), bool); used[s.F.ravel()] = True; q = s.V[used & (hw < .3) & (s.V[:, 1] > s.armpit)]; s._rx = np.arange(.066, s.sh["L"][0] + .05, .012); s._ry = np.array([q[np.abs(np.abs(q[:, 0]) - x) < .012][:, 1].max() for x in s._rx]); from scipy.ndimage import gaussian_filter1d; s._ry = gaussian_filter1d(s._ry, 1., mode="nearest")
        return np.interp(np.abs(x), s._rx, s._ry)
    def torso(s, sgn, per, ease=.014):
        """x along the girth from the middle of the front (sgn 1) or back (-1), y world height."""
        def f(x, y):
            yc = np.minimum(y, s.ridge(np.clip(x, -s.sh["L"][0], s.sh["L"][0])) + .016); a, b, c = s.ell(np.minimum(yc, s.armpit + .06), per(yc) if callable(per) else per, ease); ph = x / np.maximum(a, .05) * np.where(np.abs(x) < 9, 1, 1); ph = np.clip(x * 2 * np.pi / (np.pi * (3 * (a + b) - np.sqrt((3 * a + b) * (a + 3 * b)))), -np.pi / 2 * 1.35, np.pi / 2 * 1.35)
            up = np.clip((yc - s.armpit + .01) / .10, 0, 1); X = a * np.sin(ph) * (1 - up) + np.clip(x, -a * 1.25, a * 1.25) * up; Z0 = b * np.cos(ph); top = s.ridge(np.clip(x, -s.sh["L"][0], s.sh["L"][0])) + .016; fall = np.sqrt(np.clip((top - yc) / .11, 0, 1)); Z1 = b * np.sqrt(np.clip(1 - (x / (a * 1.45)) ** 2, 0, 1)) * fall; zt = s.neck[2] * .5 + c * .5
            return np.stack([X, yc, (c * (1 - up) + zt * up) + sgn * (Z0 * (1 - up) + Z1 * up)], 1)
        return f
    def limb(s, bones, w, start=0., drop=0.):
        """Tube along a joint chain; x across (0 = outer or upper side), distance down the limb = -y."""
        P = np.array([s.j(b) for b in bones]); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
        def f(x, y):
            t = np.clip(-y + start, -.1, 9); c = np.stack([np.interp(t, d, P[:, k]) for k in range(3)], 1); e = np.clip(np.searchsorted(d, t) - 1, 0, len(P) - 2); ax = (P[e + 1] - P[e]); ax /= np.linalg.norm(ax, axis=1)[:, None]; under = t < 0; c[under] += (ax * t[:, None])[under]; over = t > d[-1]; c[over] += (ax * (t - d[-1])[:, None])[over]
            out = np.array([0, 1., 0]) - ax * ax[:, 1:2]; out /= np.linalg.norm(out, axis=1)[:, None]; fw = np.array([0, 0, 1.]) - ax * ax[:, 2:3] - out * (out @ [0, 0, 1.])[:, None]; fw /= np.linalg.norm(fw, axis=1)[:, None]; ww = w(y) if callable(w) else w; th = 2 * np.pi * x / ww; r = ww / (2 * np.pi); return c + (out * np.cos(th)[:, None] + fw * np.sin(th)[:, None]) * np.broadcast_to(r, th.shape)[:, None]
        return f


def gaussian(a):
    from scipy.ndimage import gaussian_filter1d; return gaussian_filter1d(a, 1.5, axis=0, mode="nearest")


def worn(G, F, amp=.022, scale=.05, seed=0, bags=()):
    """Set creases and bagging: smooth random growth of the flat metric plus bulges (panel, x, y, radius, gain)."""
    rng = np.random.default_rng(seed); g = np.ones(len(G.uv)); k = rng.normal(size=(40, 2)) / scale; ph = rng.uniform(0, 6.28, 40)
    for i, p in enumerate(G.panels.values()): m = G.pid == i; g[m] += amp * np.sqrt(2 / 40) * np.cos(G.uv[m] @ k.T + ph + i * 1.7).sum(1)
    for n, x, y, r, a in bags: m = G.pid == list(G.panels).index(n); g[m] += a * np.exp(-(((G.uv[m] - [x, y]) / r) ** 2).sum(1))
    G.grow = g; return G


def seg(L_, h): return max(2, int(round(L_ / h)))
SHIRT = dict(rho=.17, ks=500., kb=45., kappa=4.0e-6)
SLEEVE = 7
WOOL = dict(rho=.42, ks=900., kb=60., kappa=9.0e-6)
VEST = dict(rho=.55, ks=1800., kb=420., kappa=2.0e-4)   # cloth, canvas interlining and lining together (estimate)
DUCK = dict(rho=.38, ks=1500., kb=260., kappa=1.1e-4)
WEB = dict(rho=.45, ks=2500., kb=1500., kappa=8.0e-5)


def shirt(F, h=.0140, sleeve="rolled", ease=.21, slit=.080, stud=False):
    """Pullover work shirt: front with a half placket slit, back, sleeves, neckband. y = world height at the shoulder end."""
    C2 = (F.girth(F.armpit - .04) + ease) / 2; W2 = C2 / 2; yb = F.waist + .046; ya = F.armpit - .035; sx = F.sh["L"][0] + .028; ys = F.sh["L"][1] + .035; nx = .072; yn = float(F.ridge(np.array([nx]))[0]) + .012; ys = min(ys, yn - .025)
    arm = lambda sg: curve((sg * W2, ya), (sg * (sx - .018), ya + .085), (sg * sx, ys), n=30); sho = np.array([(sx, ys), (nx, yn)]); na = seg(plen(arm(1)), h); ns = seg(plen(sho), h); nsd = seg(ya - yb, h); nb = seg(C2, h)
    P = []; 
    fd = yn - .072; g = .0015; ne = seg(.15, h); nslit = seg(slit, h)
    nf = lambda sg: curve((sg * nx, yn), (sg * nx * .86, yn - .045), (sg * g, fd), n=20)
    front = {"hem": (np.array([(-W2, yb), (W2, yb)]), nb), "sideL": (np.array([(W2, yb), (W2, ya)]), nsd), "armL": (arm(1), na), "shL": (sho, ns), "neckL": (nf(1), ne), "slitL": (np.array([(g, fd), (0, fd - slit)]), nslit), "slitR": (np.array([(0, fd - slit), (-g, fd)]), nslit), "neckR": (nf(-1)[::-1], ne), "shR": (sho[::-1] * [-1, 1], ns), "armR": (arm(-1)[::-1], na), "sideR": (np.array([(-W2, ya), (-W2, yb)]), nsd)}
    bd = yn - .018; nbk = seg(.16, h); back = {"hem": (np.array([(-W2, yb), (W2, yb)]), nb), "sideL": (np.array([(W2, yb), (W2, ya)]), nsd), "armL": (arm(1), na), "shL": (sho, ns), "neck": (curve((nx, yn), (nx * .6, bd), (0, bd - .004), (-nx * .6, bd), (-nx, yn)), nbk), "shR": (sho[::-1] * [-1, 1], ns), "armR": (arm(-1)[::-1], na), "sideR": (np.array([(-W2, ya), (-W2, yb)]), nsd)}
    per = 2 * C2; P += [Panel("front", front, h, F.torso(1, per)), Panel("back", back, h, F.torso(-1, per))]
    AL = 2 * plen(arm(1)); seams = [("front", "sideL", "back", "sideL"), ("front", "sideR", "back", "sideR"), ("front", "shL", "back", "shL"), ("front", "shR", "back", "shR")]
    armL = np.linalg.norm(F.j("forea.L") - F.j("uparm.L")); fore = np.linalg.norm(F.j("hand.L") - F.j("forea.L")); Ls = armL + (.05 if sleeve == "rolled" else fore - .040); w0 = AL * .93; w1 = .30 if sleeve == "rolled" else .235
    lo, hi = 0., .2
    for _ in range(30):     # cap height so that the cap seam equals the armhole
        hc = (lo + hi) / 2; cap = curve((-w0 / 2, -hc), (-w0 / 4, -hc * .42), (0, 0), (w0 / 4, -hc * .42), (w0 / 2, -hc)); lo, hi = (hc, hi) if plen(cap) < AL else (lo, hc)
    ws = lambda y: np.interp(-y, [hc, Ls], [w0, w1]); m = len(cap) // 2; nu = seg(Ls - hc, h); nw = seg(w1, h)
    for k in "LR":
        e = {"capF": (cap[m:], na), "underF": (np.array([(w0 / 2, -hc), (w1 / 2, -Ls)]), nu), "cuff": (np.array([(w1 / 2, -Ls), (-w1 / 2, -Ls)]), nw), "underB": (np.array([(-w1 / 2, -Ls), (-w0 / 2, -hc)]), nu), "capB": (cap[:m + 1], na)}
        P.append(Panel("sleeve" + k, e, h, F.limb(["uparm." + k, "forea." + k, "hand." + k], lambda y: np.interp(-y, [hc, Ls], [w0, w1]), .012))); seams += [("sleeve" + k, "underF", "sleeve" + k, "underB"), ("sleeve" + k, "capF", "front", "arm" + k), ("sleeve" + k, "capB", "back", "arm" + k)]
        if sleeve == "rolled":   # two turns of cloth: a stiff, heavy band folded back up the sleeve
            hb = .062; b = {"bot": (np.array([(-w1 / 2, -hb), (w1 / 2, -hb)]) * [1.05, 1], nw), "f": (np.array([(w1 / 2 * 1.05, -hb), (w1 / 2, 0)]), 4), "top": (np.array([(w1 / 2, 0), (-w1 / 2, 0)]), nw), "b": (np.array([(-w1 / 2, 0), (-w1 / 2 * 1.05, -hb)]), 4)}
            P.append(Panel("roll" + k, b, h, F.limb(["uparm." + k, "forea." + k, "hand." + k], w1 * 1.03, Ls + .012))); seams += [("roll" + k, "f", "roll" + k, "b"), ("roll" + k, "top", "sleeve" + k, "cuff")]
        else:
            cw = .225; hb = .065; b = {"bot": (np.array([(-cw / 2, -hb), (cw / 2, -hb)]), nw), "f": (np.array([(cw / 2, -hb), (cw / 2, 0)]), 4), "top": (np.array([(cw / 2, 0), (-cw / 2, 0)]), nw), "b": (np.array([(-cw / 2, 0), (-cw / 2, -hb)]), 4)}
            P.append(Panel("roll" + k, b, h, F.limb(["uparm." + k, "forea." + k, "hand." + k], w1, Ls + .012))); seams += [("roll" + k, "f", "roll" + k, "b"), ("roll" + k, "top", "sleeve" + k, "cuff")]
    # neckband: one strip round the neck, open at the front
    LN = 2 * plen(nf(1)) + plen(back["neck"][0]); hb = .032; r0 = LN / (2 * np.pi); cen = np.array([0, F.neck[2]])
    e1, e2 = plen(nf(1)), plen(back["neck"][0]); top = LN * .955
    def band(x, y):
        th = 2 * np.pi * x / LN; r = .072; yy = np.interp(np.abs(x), [0, e2 / 2, LN / 2], [bd, yn, fd]) + y + .004; return np.stack([np.sin(th) * r, yy, F.neck[2] - np.cos(th) * r * 1.05 + .005], 1)
    b = {"n1": (np.array([(-LN / 2, 0), (-e2 / 2, 0)]), ne), "n2": (np.array([(-e2 / 2, 0), (e2 / 2, 0)]), nbk), "n3": (np.array([(e2 / 2, 0), (LN / 2, 0)]), ne), "e1": (np.array([(LN / 2, 0), (top / 2, hb)]), 2), "top": (np.array([(top / 2, hb), (-top / 2, hb)]), 2 * ne + nbk), "e2": (np.array([(-top / 2, hb), (-LN / 2, 0)]), 2)}
    P.append(Panel("band", b, h, band)); seams += [("band", "n1", "front", "neckR"), ("band", "n2", "back", "neck"), ("band", "n3", "front", "neckL")]
    def inn(n, c):
        if n in ("front", "back"): return np.stack([c[:, 0] * .6, c[:, 1] * .97, np.full(len(c), F.neck[2])], 1)
        if n == "band": return np.stack([np.zeros(len(c)), c[:, 1], np.full(len(c), F.neck[2])], 1)
        k = n[-1]; A, B_, D = F.j("uparm." + k), F.j("forea." + k), F.j("hand." + k); q = [A + (B_ - A) * np.clip(((c - A) @ (B_ - A)) / ((B_ - A) @ (B_ - A)), 0, 1)[:, None], B_ + (D - B_) * np.clip(((c - B_) @ (D - B_)) / ((D - B_) @ (D - B_)), 0, 1)[:, None]]; d = [np.linalg.norm(c - x, axis=1) for x in q]; return np.where((d[0] < d[1])[:, None], q[0], q[1])
    G = Garment("shirt", P, seams, dict(SHIRT), inn); sti = np.ones(len(G.F)); pf = G.pid[G.F[:, 0]]; names = list(G.panels)
    for i, n in enumerate(names):
        if n.startswith("roll"): sti[pf == i] = 14
        if n == "band": sti[pf == i] = 25
        if n.startswith("sleeve") and sleeve != "rolled": sti[pf == i] = SLEEVE   # flannel: too soft a sleeve knots at the raised arm
    G.fabric["stiff"] = sti; rho = np.where(np.isin(pf, [i for i, n in enumerate(names) if n.startswith("roll")]), SHIRT["rho"] * (3 if sleeve == "rolled" else 1.6), SHIRT["rho"]); G.fabric["rho"] = rho; G.waist_pins = ("front", "back"); G.links = []
    if stud:   # collar button done up, the placket below it gapes a little
        a, b = G.ids("band", "e1"), G.ids("band", "e2")[::-1]; G.links = [(G.part[i], G.part[j], .002) for i, j in zip(a, b)]; p = G.panels["front"]; l, r = G.ids("front", "slitL"), G.ids("front", "slitR")[::-1]; G.links += [(G.part[l[q]], G.part[r[q]], .002) for q in range(0, len(l) - 1, 2)]
    return G


def trousers(F, h=.0150, hip=.15, knee=.54, hem=.44, turn=False, rise=0., brk=0.):
    """High-waisted wool trousers: two fronts, two backs, waistband. y = world height."""
    yw = F.waist + .012 + rise; yc = F.crotch - .052; hy = F.crotch + .10; gw = F.girth(F.waist + rise) + .045; gh = F.girth(hy) + hip; ank = F.j("foot.L")[1]; ye = ank - .03 - brk; hipx = F.j("thigh.L")[0]; P, seams = [], []; nl = seg(yc - ye, h * 1.05); no = seg(yw - ye, h); nh = seg(hem / 2, h); nc = seg(yw - yc + .05, h)
    qw, qh = gw / 4, gh / 4; yk = (F.j("shin.L")[1])
    def tl(s): return s
    def place(k, front):
        sg = 1 if k == "L" else -1; sz = 1 if front else -1; chain = np.array([F.j("thigh." + k), F.j("shin." + k), F.j("foot." + k)])
        def f(x, y):   # x: from the side seam (0) towards the middle
            # leg tube
            c = np.stack([np.interp(-y, -chain[:, 1], chain[:, q]) for q in (0, 2)], 1); wl = np.interp(y, [ye, yk, yc], [hem / 2, knee / 2, width_c[front]]); u = np.clip(x / wl, 0, 1.0); th = np.pi * u; r = wl / np.pi; r = np.maximum(r, .062); leg = np.stack([c[:, 0] + sg * r * np.cos(th), y, c[:, 1] + .018 * np.interp(y, [yk, yc], [0, 1]) + sz * r * np.sin(th)], 1)
            a, b, cz = F.ell(y, None, .016); q = np.interp(y, [hy, yw], [qh, qw]); u = np.clip(x / q, 0, 1.); th = np.pi / 2 * u; tor = np.stack([sg * a * np.cos(th), y, cz + sz * b * np.sin(th)], 1); w = np.clip((y - yc + .02) / .09, 0, 1)[:, None]; w = w * w * (3 - 2 * w); return leg * (1 - w) + tor * w
        return f
    width_c = {True: qh + .055, False: qh + .135}
    for k in "LR":
        for front in (True, False):
            n = ("f" if front else "b") + k; wc = width_c[front]; hk = wc - qh; q = qh; dart = 0
            out = curve((0, ye), (0 - (.0 if front else .0), yk), (0, yc), (.004, hy), (qh - qw if False else .012, yw), n=16); mid = curve((q + .012 if False else qw + .012, yw), (q + .0, hy + .03), (q + hk * .22, yc + .035), (wc, yc), n=18); inn_ = curve((wc, yc), ((knee / 2), yk), (hem / 2, ye), n=20)
            e = {"hem": (np.array([(hem / 2, ye), (0, ye)]), nh), "out": (out, no), "waist": (np.array([out[-1], mid[0]]), seg(qw, h)), "mid": (mid, nc), "in": (inn_, nl)}
            P.append(Panel(n, e, h, place(k, front), seed=3))
        seams += [("f" + k, "out", "b" + k, "out"), ("f" + k, "in", "b" + k, "in")]
    seams += [("fL", "mid", "fR", "mid"), ("bL", "mid", "bR", "mid")]
    nq = seg(qw, h); e = {}; X = [-2 * qw, -qw, 0, qw, 2 * qw]; hb = .042
    for i, n in enumerate(("bR", "fR", "fL", "bL")): e["s" + n] = (np.array([(X[i], 0), (X[i + 1], 0)]), nq)
    e["eL"] = (np.array([(2 * qw, 0), (2 * qw, hb)]), 3); e["top"] = (np.array([(2 * qw, hb), (-2 * qw, hb)]), 4 * nq); e["eR"] = (np.array([(-2 * qw, hb), (-2 * qw, 0)]), 3)
    def wb(x, y): a, b, c = F.ell(np.full_like(y, F.waist + rise), None, .014); th = np.pi / 2 * x / qw; return np.stack([a * np.sin(th), yw + y, c + b * np.cos(th)], 1)
    P.append(Panel("wband", e, h, wb)); seams += [("wband", "s" + n, n, "waist") for n in ("bR", "fR", "fL", "bL")] + [("wband", "eL", "wband", "eR")]
    def inn(n, c):
        if n == "wband": return np.stack([np.zeros(len(c)), c[:, 1], np.interp(c[:, 1], F.ys, F.sec[:, 2])], 1)
        k = n[-1]; ch = np.array([F.j("thigh." + k), F.j("shin." + k), F.j("foot." + k)]); q = np.stack([np.interp(-c[:, 1], -ch[:, 1], ch[:, i]) for i in (0, 1, 2)], 1); q[:, 1] = c[:, 1]; up = c[:, 1] > F.crotch + .03; q[up] = np.stack([c[:, 0] * .2, c[:, 1], np.interp(c[:, 1], F.ys, F.sec[:, 2])], 1)[up]; return q
    G = Garment("trousers", P, seams, dict(WOOL), inn); sti = np.ones(len(G.F)); sti[G.pid[G.F[:, 0]] == len(P) - 1] = 8; G.fabric["stiff"] = sti; G.hem = ye; return G


def waistcoat(F, h=.0145, ease=.115):
    """Five-button waistcoat, V opening, pointed fronts, cotton back."""
    C4 = (F.girth(F.armpit - .05) + ease) / 4; ya = F.armpit - .045; yb = F.waist - .055; sx = F.sh["L"][0] - .035; nx = .078; yn = float(F.ridge(np.array([nx]))[0]) + .014; ys = float(F.ridge(np.array([sx]))[0]) + .012; yv = yn - .235; ov = .021
    arm = curve((C4, ya), (sx - .012, ya + .075), (sx, ys), n=30); sho = np.array([(sx, ys), (nx, yn)]); na, ns, nsd = seg(plen(arm), h), seg(plen(sho), h), seg(ya - yb, h); P = []
    base = F.torso(1, 4 * C4, .022)
    for k in "LR":
        sg = 1 if k == "L" else -1; neck = curve((nx, yn), (nx * .93, yn - .07), (-ov, yv), n=24); hemc = np.array([(-ov, yb - .012), (.045, yb - .062), (C4, yb)]); e = {"cf": (np.array([(-ov, yv), (-ov, yb - .012)]), seg(yv - yb, h)), "hem": (hemc, seg(C4 + .05, h)), "side": (np.array([(C4, yb), (C4, ya)]), nsd), "arm": (arm, na), "sh": (sho, ns), "neck": (neck, seg(plen(neck), h))}
        def pl(x, y, sg=sg):
            q = base(sg * x, y); q[:, 2] += (.006 if sg > 0 else 0) * (np.abs(x) < .05); return q
        P.append(Panel("f" + k, e, h, pl))
    bn = yn - .022; back = {"hem": (np.array([(-C4, yb), (0, yb + .012), (C4, yb)]), seg(2 * C4, h)), "sideL": (np.array([(C4, yb), (C4, ya)]), nsd), "armL": (arm, na), "shL": (sho, ns), "neck": (curve((nx, yn), (nx * .55, bn), (0, bn - .003), (-nx * .55, bn), (-nx, yn)), seg(.17, h)), "shR": (sho[::-1] * [-1, 1], ns), "armR": (arm[::-1] * [-1, 1], na), "sideR": (np.array([(-C4, ya), (-C4, yb)]), nsd)}
    P.append(Panel("back", back, h, F.torso(-1, 4 * C4, .022))); seams = [("fL", "side", "back", "sideL"), ("fR", "side", "back", "sideR"), ("fL", "sh", "back", "shL"), ("fR", "sh", "back", "shR")]
    G = Garment("waistcoat", P, seams, dict(VEST), lambda n, c: np.stack([c[:, 0] * .6, c[:, 1] * .97, np.full(len(c), F.neck[2])], 1)); pf = G.pid[G.F[:, 0]]; G.fabric["rho"] = np.where(pf == 2, .3, .55); G.fabric["stiff"] = np.where(pf == 2, .45, 1.)
    # buttons: left over right, four of five done up
    L_, links = plen(P[0].uv[P[0].edge["cf"]]), []; by = np.linspace(yv - .012, yb + .03, 5); G.buttons = []
    for i, y in enumerate(by):
        a = G.ids("fL")[np.argmin(np.linalg.norm(P[0].uv - [-.009, y], axis=1))]; b = G.ids("fR")[np.argmin(np.linalg.norm(P[1].uv - [.009, y], axis=1))]; G.buttons.append(int(a))
        if i < 4: links.append((G.part[a], G.part[b], .005))
    G.links = links; return G


def apron(F, h=.0155, side=.40):
    """Bib apron to the shin, neck loop, ties round the waist to the back."""
    yw = F.waist - .005; yt = F.armpit - .055; ye = F.j("shin.L")[1] - .17; bw, ww = .125, side; e = {"hem": (np.array([(-ww * 1.04, ye), (ww * 1.04, ye)]), seg(2.08 * ww, h)), "sL": (np.array([(ww * 1.04, ye), (ww, yw)]), seg(yw - ye, h)), "aL": (curve((ww, yw), (ww * .62, yw + .055), (bw + .012, yw + .13), (bw, yt), n=20), seg(.45, h)), "bib": (np.array([(bw, yt), (-bw, yt)]), seg(2 * bw, h)), "aR": (curve((ww, yw), (ww * .62, yw + .055), (bw + .012, yw + .13), (bw, yt), n=20)[::-1] * [-1, 1], seg(.45, h)), "sR": (np.array([(-ww, yw), (-ww * 1.04, ye)]), seg(yw - ye, h))}
    per = F.girth(F.crotch + .1) + .30
    def pl(x, y):
        yy = np.maximum(y, F.crotch + .10); a, b, c = F.ell(yy, None, .05); p = np.pi * (3 * (a + b) - np.sqrt((3 * a + b) * (a + 3 * b))); th = 2 * np.pi * x / p; return np.stack([a * np.sin(th), y, c + b * np.cos(th)], 1)
    sk = Panel("skirt", e, h, pl); nw = F.torso(1, None, .03)
    # neck loop: bib corner, over the shoulder by the neck, round the nape
    x0 = bw - .012; up = lambda sg: [nw(np.array([sg * x]), np.array([y]))[0] for x, y in ((x0, yt - .01), (x0 * .98, yt + .05), (.092, yt + .12))]; top = float(F.ridge(np.array([.08]))[0]) + .015; nz = F.neck[2]
    loop_ = up(1) + [np.array([.082, top, nz + .03]), np.array([.074, top + .012, nz - .035]), np.array([.035, top + .012, nz - .083]), np.array([0, top + .010, nz - .092])]; loop_ = np.array(loop_ + [q * [-1, 1, 1] for q in loop_[:-1][::-1]]); n1, _ = strip(F, "loop", curve(*loop_, n=8), .026, h=.013, slack=.86)
    ties = []
    for sg in (1, -1):
        th = np.linspace(2 * np.pi * (ww - .008) / per, np.pi - .02, 14); a, b_, c = F.ell(np.full(14, yw), None, .035); q = np.stack([sg * a * np.sin(th), yw - .008 + .012 * (th - th[0]), c + b_ * np.cos(th)], 1); p, _ = strip(F, "tie" + "LR"[sg < 0], q, .022, h=.013); ties.append(p)
    G = Garment("apron", [sk, n1] + ties, [], dict(DUCK), lambda n, c: np.stack([c[:, 0] * .3, c[:, 1] - (.05 if n == "loop" else 0), np.interp(c[:, 1], F.ys, F.sec[:, 2])], 1))
    pt = lambda x, y: G.ids("skirt")[np.argmin(np.linalg.norm(sk.uv - [x, y], axis=1))]; lk = []
    for end, sg in (("start", 1), ("end", -1)):
        for v, dx in zip(G.ids("loop", end), (-.012, 0, .012)): t = pt(sg * (x0 + dx * -1), yt); lk.append((G.part[v], G.part[t], .004))
    for p, sg in zip(ties, (1, -1)):
        for v, dy in zip(G.ids(p.name, "start"), (-.01, 0, .01)): lk.append((G.part[v], G.part[pt(sg * ww, yw + dy)], .004))
    for u, v in zip(G.ids("tieL", "end"), G.ids("tieR", "end")[::-1]): lk.append((G.part[u], G.part[v], .003))
    # the loop rests on the neck and carries the bib: tethers of fixed length keep the light tape from stretching
    lp = G.panels["loop"]; o, n, m = G.off["loop"], lp.n, lp.m; Y = lp.P[:, 1]; hold = [i for i in range(n) if Y[n * (m // 2) + i] > top - .012]; G.hold = [(G.part[o + j * n + i], .012) for i in hold for j in range(m)]; d = lp.uv[:n, 1]
    for end, first in ((range(0, hold[0]), hold[0]), (range(n - 1, hold[-1], -1), hold[-1])):
        for i in end:
            for j in range(m): lk.append((G.part[o + j * n + i], G.part[o + j * n + first], abs(d[first] - d[i]) * 1.003))
        for x in (-.012, 0, .012): sg = 1 if first == hold[0] else -1; lk.append((G.part[pt(sg * (x0 + x), yt)], G.part[o + n + first], abs(d[first] - d[end[0]]) + .004))
    for p in ties: G.hold += [(G.part[i], .022) for i in G.ids(p.name)]
    G.hold += [(G.part[pt(sg * ww * q, yw)], .026) for sg in (1, -1) for q in (1, .97)]
    G.links = lk; pf = G.pid[G.F[:, 0]]; G.fabric["stiff"] = np.where(pf > 0, 8., 1.); return G


def braces(F, width=.034, off=.045, sx=.124):
    """Button-on web braces crossing at the back (S382); ends run inside the waistband."""
    P = []; yw = F.waist + .088; f, b = F.torso(1, None, off), F.torso(-1, None, off * .8); one = lambda g, x, y: g(np.array([x]), np.array([y]))[0]
    for sg in (1, -1):
        top = float(F.ridge(np.array([sx]))[0]) + off * .55; q = [one(f, sg * .088, yw), one(f, sg * .094, yw + .12), one(f, sg * (sx + .002), F.armpit), one(f, sg * (sx + .004), top - .06), np.array([sg * sx, top, F.neck[2] + .015]), np.array([sg * (sx - .006), top - .012, F.neck[2] - .05]), one(b, sg * .075, top - .09), one(b, sg * .02, F.armpit - .02), one(b, -sg * .035, yw + .10), one(b, -sg * .055, yw)]
        P.append(strip(F, "b" + "LR"[sg < 0], curve(*q, n=8), width, slack=.945)[0])
    G = Garment("braces", P, [], dict(WEB), lambda n, c: np.stack([c[:, 0] * .5, c[:, 1] - .03, np.interp(c[:, 1], F.ys, F.sec[:, 2])], 1))
    G.hold = [];
    for p in P: mid = p.P[p.n:2 * p.n]; k = np.where(mid[:, 1] > mid[:, 1].max() - .05)[0]; G.hold += [(G.part[G.off[p.name] + j * p.n + i], .02) for i in k for j in range(p.m)]
    a, b_ = [p.P[p.n:2 * p.n] for p in P]; D = np.linalg.norm(a[:, None] - b_[None], axis=2); D[a[:, 2] > F.neck[2]] = 9; i, j = np.unravel_index(D.argmin(), D.shape); G.links = [(G.part[G.off["bL"] + P[0].n + i + q], G.part[G.off["bR"] + P[1].n + j + r], .004 + .014 * abs(q - r)) for q in (-1, 0, 1) for r in (-1, 0, 1)]; return G


def strip(F, name, path, width, h=.014, web=WEB, slack=1.0, cross=2):
    """A tape laid along a 3D path (n,3), its width along `side` (n,3) given by the body normal."""
    P = resample(path, max(8, int(plen(path) / h))); n = len(P); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; B = F.full; q, tr, w, _ = B.closest(P); N = P - q; N /= np.maximum(np.linalg.norm(N, axis=1), 1e-6)[:, None]; S = np.cross(T, N); S /= np.linalg.norm(S, axis=1)[:, None]; d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))] * slack; m = cross + 1; X = np.concatenate([P + S * (width * (j / cross - .5)) for j in range(m)]); uv = np.concatenate([np.stack([np.full(n, width * (j / cross - .5)), d], 1) for j in range(m)]); f = []
    for j in range(cross):
        for i in range(n - 1): a, b, c, e = j * n + i, j * n + i + 1, (j + 1) * n + i, (j + 1) * n + i + 1; f += [(a, b, c), (b, e, c)] if (i + j) % 2 else [(a, b, e), (a, e, c)]
    class Q: pass
    p = Q(); p.name = name; p.uv = uv; p.F = np.array(f, np.int32); p.P = X; p.edge = {"start": np.arange(m) * n, "end": np.arange(m) * n + n - 1}; p.n = n; p.m = m; return p, N
