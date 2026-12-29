"""Only the clips in which a wheel is lifted and carried, made anew and put into the crowd's clip file, all others left alone:  wheelonly.py A   (or `A fist`: only the hand on the wrench; one body a call; then crew.py bodies, packclips.ts).
The same steps as handle.add and soft.py, which make every clip and take twenty minutes."""
import sys, os
M_, FIST = sys.argv[1], "fist" in sys.argv; sys.argv = ["x"]
from wheelclips import *
import depth, soft

T_ = depth.tables(); depth.tables = lambda: {"wheel_lift": T_["wheel_lift"]}
V, J = body(MEN[M_]["body"], MEN[M_]["height"]); _, W = mh_skel(); B = Body(V, J, W); B.misses = []; f = os.path.join(CACHE, "crowd_%s.npz" % M_); g = os.path.join(CACHE, "clips_%s.json" % M_); z = dict(np.load(f)); old = json.load(open(g))
if FIST:
    if "fisted" in z: sys.exit("body %s has its fist already" % M_)
    for n in ("wheel_wrench", "wheel_draw"): old_ = z[n + "_R"]; z[n + "_R"] = fist(B, old_, z[n + "_root"]); print("  %s: arm turned by at most %s degrees" % (n, [round(float(np.degrees(np.linalg.norm(rlog(np.einsum("tij,tkj->tik", z[n + "_R"][:, BI[b]], old_[:, BI[b]])), axis=1)).max())) for b in ("uparm.R", "forea.R", "foreb.R", "hand.R")]))
    z["fisted"] = np.array(1); np.savez(f + ".new.npz", **z); os.replace(f + ".new.npz", f); print("FIST", M_); sys.exit()
C = {"wheel_lift_r": wheel_lift(B, wheel_nut(B)), "wheel_carry": wheel_carry(B, M_)}
for q, (R, r, d) in C.items(): R = head_back(B, R, r, d["solid"], q == "wheel_carry"); C[q] = R, r, d
C["wheel_lift_l"] = mirrored(*C["wheel_lift_r"]); depth.heads(B, C); bad = depth.measure(M_, B, C)
if bad or max(B.misses) > .01: sys.exit("body %s: %s, hands miss by %s" % (M_, bad, B.misses))
R, r, d = C["wheel_lift_r"]; R = soft.soften(B, "wheel_lift_r", R, r, soft.grips_of(T_["wheel_lift"][0][1], len(R))); C["wheel_lift_r"] = R, r, d; C["wheel_lift_l"] = mirrored(R, r, d)
for n, (R, r, d) in C.items():
    if len(R) != len(z[n + "_R"]): sys.exit("%s: %d pictures instead of %d" % (n, len(R), len(z[n + "_R"])))
    z[n + "_R"], z[n + "_root"] = R, r; turns = [soft.turn(R[:, BI[b]]).max() for k in "LR" for b in ("uparm." + k, "forea." + k, "hand." + k)]; print("  %s: quickest turns of the arms, degrees a picture %s" % (n, np.round(turns)))
np.savez(f + ".new.npz", **z); os.replace(f + ".new.npz", f); print("WHEEL", M_)
