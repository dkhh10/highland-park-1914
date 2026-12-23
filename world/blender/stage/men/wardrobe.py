"""The crowd's bodies and outfits (D252, docs/showpiece/facts_workforce.md 2.3) and their simulation on
every clip: wardrobe.py <outfit> [clip ...]; wardrobe.py look <outfit> <clip> writes a preview.
Ten cut patterns; colours, dirt, heads and headwear multiply them in the viewer."""
import sys
from sim import *
import garments as g_

DENIM = dict(rho=.40, ks=1300., kb=170., kappa=4.5e-5)
JUMP = dict(rho=.36, ks=1300., kb=170., kappa=5.5e-5)
SACK = dict(rho=.55, ks=1200., kb=200., kappa=1.1e-4)
TR = dict(rise=.045, brk=.010)
OUTFITS = {   # cut pattern, body it is cut for
    "shirt_a": dict(body="A", trousers=dict(TR), shirt=dict(sleeve="long", slit=.115), braces={}),
    "shirt_d": dict(body="D", trousers=dict(TR), shirt=dict(sleeve="rolled"), belt=True),
    "shirt_c": dict(body="C", trousers=dict(TR, hip=.17), shirt=dict(sleeve="long"), braces=dict(sx=.128)),
    "apron_c": dict(body="C", trousers=dict(TR, hip=.17), shirt=dict(sleeve="long"), apron={}),
    "bib_d": dict(body="D", trousers=dict(TR, hip=.27, knee=.60, hem=.50, denim=True), shirt=dict(sleeve="long"), braces={}, bib={}),
    "jumper_b": dict(body="B", trousers=dict(TR, hip=.26, knee=.60, hem=.50, denim=True), shirt=dict(sleeve="long"), coat=dict(kind="jumper", closed=2)),
    "jacket_a": dict(body="A", trousers=dict(TR), shirt=dict(sleeve="long"), coat=dict(kind="jumper", closed=0)),
    "sack_b": dict(body="B", trousers=dict(TR, hip=.17), shirt=dict(sleeve="long"), coat=dict(kind="sack", closed=0)),
    "vest_d": dict(body="D", trousers=dict(TR), shirt=dict(sleeve="long"), waistcoat={}),
    "vest_b": dict(body="B", trousers=dict(TR, hip=.17), shirt=dict(sleeve="rolled", stud=True), waistcoat={}, tie=True),
}
CLIPS = ["stand_rest", "stand_hips", "stand_fold", "stand_watch", "stand_look", "stand_wipe", "stand_hold", "walk", "push", "push_stand", "frame_low", "bend_low", "kneel", "line_wrench", "line_low", "line_fit"]   # carry, hammer and sit take their folds from the pose (crew.py)


def coat(F, h=.0155, kind="jumper", closed=0):
    """Loose hip-length jacket: two fronts, back, two sleeves. The turn-down collar, pockets and lapels are laid on later."""
    ease = .30 if kind == "jumper" else .25; C2 = (F.girth(F.armpit - .04) + ease) / 2; W2 = C2 / 2; hipg = F.girth(F.crotch + .10) + .20; H2 = max(hipg / 4, W2 * .97); yb = F.waist - (.20 if kind == "jumper" else .24); ya = F.armpit - .055; sx = F.sh["L"][0] + .036; nx = .080; yn = float(F.ridge(np.array([nx]))[0]) + .018; ys = min(F.sh["L"][1] + .042, yn - .022); ov = .022; yv = yn - (.115 if kind == "jumper" else .30)
    arm = lambda sg: curve((sg * W2, ya), (sg * (sx - .018), ya + .095), (sg * sx, ys), n=30); sho = np.array([(sx, ys), (nx, yn)]); na, ns, nsd = seg(plen(arm(1)), h), seg(plen(sho), h), seg(ya - yb, h); P = []; base = F.torso(1, 4 * W2, .030)
    for k in "LR":
        sg = 1 if k == "L" else -1; neck = curve((nx, yn), (nx * .93, yn - .055), (-ov, yv), n=24); e = {"cf": (np.array([(-ov, yv), (-ov, yb - .008)]), seg(yv - yb, h)), "hem": (np.array([(-ov, yb - .008), (H2, yb)]), seg(H2, h)), "side": (np.array([(H2, yb), (W2, ya)]), nsd), "arm": (arm(1), na), "sh": (sho, ns), "neck": (neck, seg(plen(neck), h))}
        def pl(x, y, sg=sg):
            q = base(sg * x, y); q[:, 2] += (.010 if sg > 0 else .002) * (np.abs(x) < .06); return q
        P.append(Panel("f" + k, e, h, pl))
    bn = yn - .020; back = {"hem": (np.array([(-H2, yb), (H2, yb)]), seg(2 * H2, h)), "sideL": (np.array([(H2, yb), (W2, ya)]), nsd), "armL": (arm(1), na), "shL": (sho, ns), "neck": (curve((nx, yn), (nx * .55, bn), (0, bn - .003), (-nx * .55, bn), (-nx, yn)), seg(.17, h)), "shR": (sho[::-1] * [-1, 1], ns), "armR": (arm(-1)[::-1], na), "sideR": (np.array([(-W2, ya), (-H2, yb)]), nsd)}
    P.append(Panel("back", back, h, F.torso(-1, 4 * W2, .030))); seams = [("fL", "side", "back", "sideL"), ("fR", "side", "back", "sideR"), ("fL", "sh", "back", "shL"), ("fR", "sh", "back", "shR")]
    AL = 2 * plen(arm(1)); armL = np.linalg.norm(F.j("forea.L") - F.j("uparm.L")); fore = np.linalg.norm(F.j("hand.L") - F.j("forea.L")); Ls = armL + fore - .012; w0, w1 = AL * .93, .285; lo, hi = 0., .2
    for _ in range(30): hc = (lo + hi) / 2; cap = curve((-w0 / 2, -hc), (-w0 / 4, -hc * .42), (0, 0), (w0 / 4, -hc * .42), (w0 / 2, -hc)); lo, hi = (hc, hi) if plen(cap) < AL else (lo, hc)
    m = len(cap) // 2; nu, nw = seg(Ls - hc, h), seg(w1, h)
    for k in "LR":
        e = {"capF": (cap[m:], na), "underF": (np.array([(w0 / 2, -hc), (w1 / 2, -Ls)]), nu), "cuff": (np.array([(w1 / 2, -Ls), (-w1 / 2, -Ls)]), nw), "underB": (np.array([(-w1 / 2, -Ls), (-w0 / 2, -hc)]), nu), "capB": (cap[:m + 1], na)}
        P.append(Panel("sleeve" + k, e, h, F.limb(["uparm." + k, "forea." + k, "hand." + k], lambda y: np.interp(-y, [hc, Ls], [w0, w1]), .012))); seams += [("sleeve" + k, "underF", "sleeve" + k, "underB"), ("sleeve" + k, "capF", "f" + k, "arm"), ("sleeve" + k, "capB", "back", "arm" + k)]
    def inn(n, c):
        if n in ("fL", "fR", "back"): return np.stack([c[:, 0] * .6, c[:, 1] * .97, np.full(len(c), F.neck[2])], 1)
        k = n[-1]; A, B_, D = F.j("uparm." + k), F.j("forea." + k), F.j("hand." + k); q = [A + (B_ - A) * np.clip(((c - A) @ (B_ - A)) / ((B_ - A) @ (B_ - A)), 0, 1)[:, None], B_ + (D - B_) * np.clip(((c - B_) @ (D - B_)) / ((D - B_) @ (D - B_)), 0, 1)[:, None]]; d = [np.linalg.norm(c - x, axis=1) for x in q]; return np.where((d[0] < d[1])[:, None], q[0], q[1])
    G = Garment("coat", P, seams, dict(JUMP if kind == "jumper" else SACK), inn); G.kind = kind; pf = G.pid[G.F[:, 0]]; G.fabric["stiff"] = np.where(pf > 2, 1.5, 1.); links = []; G.buttons = []
    for i, y in enumerate(np.linspace(yv - .015, yb + .13, 4)):
        a = G.ids("fL")[np.argmin(np.linalg.norm(P[0].uv - [-.008, y], axis=1))]; b = G.ids("fR")[np.argmin(np.linalg.norm(P[1].uv - [.008, y], axis=1))]; G.buttons.append((int(a), int(b)))
        if (i in (1, 2)) if closed else False: links.append((G.part[a], G.part[b], .006))
    G.links = links; G.neckline = ("fL", "neck", "back", "neck", "fR", "neck"); return G


def bib(F, h=.0155):
    """Front of bib overalls: from the waistband to the breast, hung from the two straps."""
    yw = F.waist - .015; yt = F.armpit + .040; bw, ww = .112, .185; e = {"hem": (np.array([(-ww, yw), (ww, yw)]), seg(2 * ww, h)), "sL": (np.array([(ww, yw), (ww, yw + .05)]), 4), "aL": (curve((ww, yw + .05), (ww * .86, yw + .13), (bw + .012, yw + .22), (bw, yt), n=20), seg(yt - yw - .04, h)), "bib": (np.array([(bw, yt), (-bw, yt)]), seg(2 * bw, h)), "aR": (curve((ww, yw + .05), (ww * .86, yw + .13), (bw + .012, yw + .22), (bw, yt), n=20)[::-1] * [-1, 1], seg(yt - yw - .04, h)), "sR": (np.array([(-ww, yw + .05), (-ww, yw)]), 4)}
    base = F.torso(1, None, .055); sk = Panel("skirt", e, h, base); G = Garment("bib", [sk], [], dict(DENIM), lambda n, c: np.stack([c[:, 0] * .3, c[:, 1], np.interp(c[:, 1], F.ys, F.sec[:, 2])], 1)); pt = lambda x, y: G.part[G.ids("skirt")[np.argmin(np.linalg.norm(sk.uv - [x, y], axis=1))]]
    G.fabric["stiff"] = np.ones(len(G.F)) * 1.6; G.foot = np.unique(G.part[np.r_[G.ids("skirt", "hem"), G.ids("skirt", "sL"), G.ids("skirt", "sR")]]); G.hold = [(pt(sg * (bw - .018 - d), yt - q), .026) for sg in (1, -1) for d in (0, .014) for q in (0, .014)]; G.links = []; return G


H = float(os.environ.get("CLOTH_H", ".0118"))     # mesh size of the big garments in the solver, m
g_.SLEEVE = 2.5; g_.SHIRT["kappa"] = 2.6e-6; DENIM["kappa"] = 3e-5; JUMP["kappa"] = 1.8e-5; SACK["kappa"] = 5e-5


def roll(f, clip, settle, trans, pre=45):
    """Rest, move into the clip, the last `pre` frames of the loop as run-up, then the loop once."""
    p, i0, T = timeline(f, clip, settle, trans); n0 = settle + trans; q = min(pre, T); return p[:n0] + p[i0 - q:i0 + T + 1], n0 + q, T


def fitted(name):
    """Rest figure in boots, its fit and the collider mesh of the first frame, the same for simulation, preview and bake."""
    o = OUTFITS[name]; m = o["body"]; keep_ = MEN[m].get("outfit"); MEN[m]["outfit"] = o; f = shod(figure(m), m); MEN[m]["outfit"] = keep_ or {}; used = np.unique(f["CF"]); mp = np.full(len(f["CV"]), -1); mp[used] = np.arange(len(used)); F = Fit(f); F.full = BVH(f["CV"][used].astype(np.float32), i32(mp[f["CF"]])); return o, m, f, F


def suit(o, F):
    """The flat garments of outfit o on fit F, in the order they are put on."""
    o = dict(o); 
    for k, h in (("shirt", H), ("trousers", .0150), ("coat", H * 1.1)):   # finer trousers crumple like bark
        if k in o: o[k] = dict(o[k], h=h)
    t = dict(o["trousers"]); den = t.pop("denim", False); G = [trousers(F, **t)]; 
    if den: G[0].fabric.update(DENIM)
    G.append(shirt(F, **o["shirt"]))
    for k, fn in (("waistcoat", waistcoat), ("braces", braces), ("bib", bib), ("apron", apron), ("coat", coat)):
        if k in o: G.append(fn(F, **o[k]))
    return G


def dress2(name, clip, settle=20, trans=26, log=True):
    o, m, f, F = fitted(name); z = np.load(os.path.join(CACHE, "crowd_%s.npz" % m)); poses, i0, T = roll(f, (z[clip + "_R"], z[clip + "_root"]), settle, trans); bV, bF, used = body_frames(f, poses); lay = Layers(bV, bF); n = len(poses); res, at = {}, {}; seed = sum(map(ord, name)); quiet = "" if log else None
    def keep(G, X): a = len(lay.F); res[G.name] = np.stack(X[i0:i0 + T + 1]).astype(np.float32); lay.add(X, G.Fs); at[G.name] = (a, len(lay.F))
    for G in suit(o, F):
        S = Solver(G); q = G.name
        if q == "trousers": ky = F.j("shin.L")[1]; cr = F.crotch; worn(G, F, .085, .060, seed, [q_ for k in "LR" for q_ in (("f" + k, .13, ky, .085, .17), ("b" + k, .14, ky + .02, .05, .16), ("b" + k, .16, cr - .02, .07, .07), ("f" + k, .20, cr + .01, .045, .06), ("f" + k, .11, F.j("foot.L")[1] + .10, .05, .07))]); S = Solver(G); S.tris(np.full(G.n, .005)); wb = np.unique(G.part[G.ids("wband")]); t, w, d = pin_to(G.X0, bV[0], bF, wb); S.pins(wb, t, w, np.clip(d, .008, .014), np.full(len(wb), 2e-4)); X = run(S, lay, n, log=q, mu=.35, selfT=.006)
        elif q == "shirt":
            worn(G, F, .036, .038, seed + 1, [("sleeve" + k, 0., -.30, .07, .08) for k in "LR"]); S = Solver(G); th = np.full(G.n, .0045)
            for r in ("rollL", "rollR"): th[G.part[G.ids(r)]] = .008
            S.tris(th); hem = np.unique(G.part[np.r_[G.ids("front", "hem"), G.ids("back", "hem")]]); X0 = G.X0.copy(); a, b, c = F.ell(np.full(len(hem), F.waist + .006), None, .006); ph = np.arctan2(X0[hem, 0] / a, (X0[hem, 2] - c) / b); X0[hem] = np.stack([a * np.sin(ph), np.full(len(hem), F.waist + .084), c + b * np.cos(ph)], 1); t, w, d = pin_to(X0, bV[0], bF, hem); S.pins(hem, t, w, np.full(len(hem), .005), np.full(len(hem), 1e-5)); S.links(G.links, 1e-6); X = run(S, lay, n, log=q, mu=.3, selfT=.005)
        elif q == "waistcoat": S.tris(np.full(G.n, .006)); S.links(G.links); X = run(S, lay, n, log=q, mu=.35, selfT=.006)
        elif q == "braces": S.tris(np.full(G.n, .0045)); e = np.unique(np.concatenate([G.part[G.ids(p, r)] for p in ("bL", "bR") for r in ("start", "end")])); t, w, d = pin_to(G.X0, bV[0], bF, e); hv = np.array([x for x, _ in G.hold]); ho = np.array([x for _, x in G.hold]); t2, w2, _ = pin_to(G.X0, bV[0], bF, hv); S.pins(np.r_[e, hv], np.r_[t, t2], np.r_[w, w2], np.r_[np.full(len(e), .011), ho], np.r_[np.full(len(e), 1e-5), np.full(len(hv), 3e-3)]); S.links(G.links, 1e-5); X = run(S, lay, n, it=4, log=q, mu=.35, selfOn=0, warm=24)
        elif q == "bib":
            # sewn to the waistband, hung from the ends of the two straps: both are layers already simulated
            S.tris(np.full(G.n, .005)); hv = np.array([x for x, _ in G.hold]); a0, b0 = at["trousers"]; a1, b1 = at["braces"]; V0 = lay.V[0]
            t, w, d = pin_to(G.X0, V0, lay.F[a0:b0], G.foot); t2, w2, d2 = pin_to(G.X0, V0, lay.F[a1:b1], hv); S.pins(np.r_[G.foot, hv], np.r_[t + a0, t2 + a1], np.r_[w, w2], np.r_[np.full(len(G.foot), .004), np.full(len(hv), .004)], np.r_[np.full(len(G.foot), 2e-5), np.full(len(hv), 1e-5)]); X = run(S, lay, n, log=q, mu=.4, selfT=.006, warm=30)
        elif q == "apron": S.tris(np.full(G.n, .006)); S.links(G.links, 1e-6); hv = np.array([x for x, _ in G.hold]); t, w, d = pin_to(G.X0, bV[0], bF, hv); S.pins(hv, t, w, np.array([x if x < .02 else x + .012 for _, x in G.hold]), np.full(len(hv), 1e-3)); X = run(S, lay, n, log=q, mu=.4, selfT=.007, warm=30)
        elif q == "coat":
            # the fronts are led by the chest while the arms come down, or a sleeve catches them; soft enough to swing
            worn(G, F, .028, .055, seed + 2); S = Solver(G); S.tris(np.full(G.n, .006)); S.links(G.links, 1e-6)
            nk = np.unique(G.part[G.ids("back", "neck")]); fr = np.unique(G.part[np.r_[G.ids("fL", "cf"), G.ids("fR", "cf"), G.ids("fL", "hem")[::2], G.ids("fR", "hem")[::2], G.ids("fL", "side"), G.ids("fR", "side")]]); fr = np.setdiff1d(fr, nk); cu = np.unique(G.part[np.r_[G.ids("sleeveL", "cuff"), G.ids("sleeveR", "cuff")]])
            ids = np.r_[nk, fr, cu]; t, w, d = pin_to(G.X0, bV[0], bF, ids); S.pins(ids, t, w, np.r_[np.clip(d[:-len(cu)], .018, .060), np.full(len(cu), .016)], np.r_[np.full(len(nk), 1e-3), np.full(len(fr), 6e-2), np.full(len(cu), 4e-3)]); X = run(S, lay, n, log=q, mu=.32, selfT=.006, drag=1.5)
        keep(G, X)
    p = os.path.join(CACHE, "wear"); os.makedirs(p, exist_ok=True); np.savez(os.path.join(p, "%s-%s.npz" % (name, clip)), T=T, **res); return res, F


COL = dict(shirt=(.42, .42, .4), trousers=(.1, .095, .09), waistcoat=(.12, .09, .07), apron=(.33, .3, .23), braces=(.2, .1, .07), bib=(.12, .14, .18), coat=(.13, .13, .14))
def look2(name, clip, path):
    o, m, f2, Fi = fitted(name); z = np.load(os.path.join(CACHE, "crowd_%s.npz" % m)); d = np.load(os.path.join(CACHE, "wear", "%s-%s.npz" % (name, clip))); R, r = z[clip + "_R"], z[clip + "_root"]; T = len(R); P = []; GS = suit(o, Fi)
    for k, (i, yaw) in enumerate(((0, .5), (int(T * .25), -.7), (int(T * .5), 1.9), (int(T * .75), 3.6))):
        M = rot((0, 1, 0), yaw); off = [k * .95 - 1.425, 0, 0]; V = skin(f2["CV"], f2["CW"], f2["J"], R[i], fk(f2["J"], R[i], r[i])); P.append((V @ M.T + off, f2["CF"], (.42, .28, .2)))
        for G in GS: P.append((d[G.name][i] @ M.T + off, G.Fs, COL[G.name]))
    preview(path, P, (0, 1.2, 9), (0, .86, 0), fov=12.2, W=1900, H=960, ss=3, nao=6)


from motion import rot
if __name__ == "__main__":
    if sys.argv[1] == "look": look2(sys.argv[2], sys.argv[3], sys.argv[4] if len(sys.argv) > 4 else os.path.join(BUILD, "wear.png"))
    else:
        for c in sys.argv[2:] or CLIPS:
            if not os.path.exists(os.path.join(CACHE, "wear", "%s-%s.npz" % (sys.argv[1], c))) or len(sys.argv) > 2: t0 = time.time(); print(sys.argv[1], c); dress2(sys.argv[1], c); print("  = %.0f s" % (time.time() - t0), flush=True)
