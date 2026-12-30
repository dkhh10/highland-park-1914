"""Only the clips in which a wheel is lifted and carried, made anew and put into the crowd's clip file, all others left alone:  wheelonly.py A   (or `A fist`: only the hand on the wrench, `A nut`: the hands from letting go of the wheel to the wrench, after the others; one body a call; then crew.py bodies, packclips.ts).
The same steps as handle.add and soft.py, which make every clip and take twenty minutes."""
import sys, os
M_, FIST, NUT_ = sys.argv[1], "fist" in sys.argv, "nut" in sys.argv; sys.argv = ["x"]
from wheelclips import *
import depth, soft

T_ = depth.tables(); depth.tables = lambda: {"wheel_lift": T_["wheel_lift"]}
V, J = body(MEN[M_]["body"], MEN[M_]["height"]); _, W = mh_skel(); B = Body(V, J, W); B.misses = []; f = os.path.join(CACHE, "crowd_%s.npz" % M_); g = os.path.join(CACHE, "clips_%s.json" % M_); z = dict(np.load(f)); old = json.load(open(g))
if FIST:
    if "fisted" in z: sys.exit("body %s has its fist already" % M_)
    for n in ("wheel_wrench", "wheel_draw"): old_ = z[n + "_R"]; z[n + "_R"] = fist(B, old_, z[n + "_root"]); print("  %s: arm turned by at most %s degrees" % (n, [round(float(np.degrees(np.linalg.norm(rlog(np.einsum("tij,tkj->tik", z[n + "_R"][:, BI[b]], old_[:, BI[b]])), axis=1)).max())) for b in ("uparm.R", "forea.R", "foreb.R", "hand.R")]))
    z["fisted"] = np.array(1); np.savez(f + ".new.npz", **z); os.replace(f + ".new.npz", f); print("FIST", M_); sys.exit()
if NUT_:
    g_ = lambda n: (z[n + "_R"], z[n + "_root"]); nut = start_nut(B, *g_("wheel_nut")); Rf, rf, _ = wheel_pocket(B, nut, (*g_("wheel_wrench"), dict(nut=z["wheel_wrench_nut"], shaft=z["wheel_wrench_shaft"])))[0]; new = {"wheel_nut": nut, "wheel_fetch": (Rf, rf, in_hand(B, Rf, rf, nut))}
    for n in ("wheel_wrench", "wheel_draw"): new[n] = (one_hand(B, *g_(n)), g_(n)[1], {})
    for n in ("wheel_lift_r", "wheel_lift_l"): new[n] = (let_go(B, *g_(n), n), g_(n)[1], {})
    for n, (R, r, d) in new.items():
        if len(R) != len(z[n + "_R"]): sys.exit(n + ": another length")
        z[n + "_R"], z[n + "_root"] = R, r; [z.__setitem__(n + "_" + q, np.asarray(d[q])) for q in ("frame", "at") if q in d]
        turns = [np.degrees(np.linalg.norm(rlog(np.einsum("tji,tjk->tik", R[:-1, BI[b]], R[1:, BI[b]])), axis=1)).max() for k in "LR" for b in ("uparm." + k, "forea." + k, "hand." + k)]; print("  %s: quickest turns of the arms, degrees a picture %s" % (n, np.round(turns)))
    np.savez(f + ".new.npz", **z); os.replace(f + ".new.npz", f); print("NUT", M_); sys.exit()
C = {"wheel_lift_r": wheel_lift(B, wheel_nut(B)), "wheel_carry": wheel_carry(B, M_)}
for q, (R, r, d) in C.items(): R = head_back(B, R, r, d["solid"], q == "wheel_carry"); C[q] = R, r, d
C["wheel_lift_l"] = mirrored(*C["wheel_lift_r"]); depth.heads(B, C); bad = depth.measure(M_, B, C)
if bad or max(B.misses) > .01: sys.exit("body %s: %s, hands miss by %s" % (M_, bad, B.misses))
R, r, d = C["wheel_lift_r"]; R = soft.soften(B, "wheel_lift_r", R, r, soft.grips_of(T_["wheel_lift"][0][1], len(R))); C["wheel_lift_r"] = R, r, d; C["wheel_lift_l"] = mirrored(R, r, d)
for n, (R, r, d) in C.items():
    if len(R) != len(z[n + "_R"]): sys.exit("%s: %d pictures instead of %d" % (n, len(R), len(z[n + "_R"])))
    z[n + "_R"], z[n + "_root"] = R, r; turns = [soft.turn(R[:, BI[b]]).max() for k in "LR" for b in ("uparm." + k, "forea." + k, "hand." + k)]; print("  %s: quickest turns of the arms, degrees a picture %s" % (n, np.round(turns)))
np.savez(f + ".new.npz", **z); os.replace(f + ".new.npz", f); print("WHEEL", M_)
