"""Contact sheet of mocap on a man's body: mosheet.py <out.png> <trial>[:from-to] ... (12 samples per row)."""
import sys
from motion import *
from figure import figure
from scipy.spatial.transform import Rotation as Ro
f = figure("A"); J = f["J"]; P = []; rows = sys.argv[2:]; F = f["bf"]
for k, a in enumerate(rows):
    n, _, r = a.partition(":"); p = [os.path.join(DL, d, n + ".bvh") for d in ("cmu", "cmu2", "cmu3", "cmu4")]; R, root = retarget(next(q for q in p if os.path.exists(q)), J); lo, hi = map(int, r.split("-")) if r else (0, len(R)); hi = min(hi, len(R)); print(n, "frames", len(R))
    for i, t in enumerate(np.linspace(lo, hi - 1, 12).astype(int)):
        V = skin(f["V"], f["W"], J, R[t], fk(J, R[t], root[t])); fw = R[lo][0] @ [0, 0, 1.]; M = Ro.from_euler("y", -np.arctan2(fw[0], fw[2]) + .5).as_matrix(); V = (V - [root[t][0], 0, root[t][2]]) @ M.T; V[:, 1] -= V[f["bf"].ravel(), 1].min(); P.append((V + [(i - 5.5) * .95, -k * 1.95, 0], F, (.42, .3, .22)))
h = 1.95 * len(rows); preview(sys.argv[1], P, (0, .9 - h / 2 + .98 + .6, 40), (0, .9 - h / 2 + .98, 0), fov=float(np.degrees(2 * np.arctan(h / 2 / 40))), W=1800, H=int(1800 * h / 11.6), ss=2, nao=2)
